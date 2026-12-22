#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
燕丹学校 · 教学工作台 v26.1 —— 公网访问一键脚本（Cloudflare 固定域名隧道优先）

做四件事：
  1. 确认本地服务在跑（没跑就自动开一个服务窗口）
  2. 通过隧道把本机端口映射到公网：填好 data/cloudflare_token.txt 与 data/固定地址.txt 后，
     只用 Cloudflare 命名隧道（固定域名、免费、不受临时隧道 429 影响）；
     未配置固定地址时才依次尝试 Tunnelmole → localhost.run / pinggy → cloudflared 临时通道
  3. 打印公网 https 地址，写进 data/公网地址.txt，并复制到剪贴板
  4. 隧道掉线或地址被轮换时，自动重连（固定模式绝不静默降级到临时地址、绝不谎报地址）

用法：
    python 公网访问.py                     # 自动选择通道（有固定配置则只走 Cloudflare 固定隧道）
    python 公网访问.py --port 5173
    python 公网访问.py --backend cfnamed   # 强制 Cloudflare 固定域名隧道
    python 公网访问.py --check             # 离线自检（不联网、不消耗 token，逐项 PASS/FAIL）
    python 公网访问.py --no-open           # 不自动打开浏览器
    python 公网访问.py --allow-fallback    # 显式允许固定通道失败时降级到临时通道（默认禁止）

停止：在本窗口按 Ctrl+C，公网地址立即失效。

上传上限：单附件 / 单请求 100MB（与论坛 server.py 硬顶、Cloudflare 免费隧道上限一致）。
"""
import argparse
import io
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import urllib.request

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, "data")
IS_WIN = os.name == "nt"
VERSION = "v26.1"

RE_LHR = re.compile(r"https://[a-z0-9]+\.app\.lhr\.life")
RE_PINGGY = re.compile(r"https://[a-z0-9-]+\.(?:run\.pinggy-free\.link|free\.pinggy\.net|free\.pinggy\.link|pinggy\.link)")
RE_TMOLE = re.compile(r"https://[a-z0-9-]+\.tunnelmole\.net")
RE_CF = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com")
RE_NGROK = re.compile(r"https://[a-z0-9-]+\.ngrok(?:-free)?\.(?:app|dev|io)")
RE_NEVER = re.compile(r"(?!x)x")

# cloudflared 命名隧道真实连接成功标志（v2020+ 与新版本日志均覆盖）
RE_CF_REGISTERED = re.compile(
    r"(?:registered\s+tunnel\s+connection|connection\s+\S+\s+registered|"
    r"registered\s+connIndex|tunnel\s+connection\s+registered|registration\s+succeeded)",
    re.I,
)
# 硬致命错误：token / 授权 / 隧道配置错误，cloudflared 无法建立隧道，出现即判失败
RE_CF_FATAL_HARD = re.compile(
    r"(?:invalid\s+tunnel\s+token|invalid\s+token|malformed\s+token|"
    r"couldn'?t\s+start\s+cloudflared|could\s+not\s+start\s+cloudflared|"
    r"unable\s+to\s+parse|failed\s+to\s+parse\s+token|"
    r"authentication\s+failed|failed\s+to\s+authenticate|unauthorized|"
    r"not\s+authorized|tunnel\s+not\s+found|does\s+not\s+exist|"
    r"permission\s+denied|access\s+denied|bad\s+token|token\s+is\s+invalid)",
    re.I,
)
# 网络 / 配额类错误：允许短暂重试，若在宽限期内始终没有注册成功则判失败
RE_CF_FATAL_NET = re.compile(
    r"(?:unable\s+to\s+connect|failed\s+to\s+connect\s+to\s+cloudflare|"
    r"failed\s+to\s+establish\s+connection|no\s+such\s+host|connection\s+refused|"
    r"dial\s+tcp|could\s+not\s+resolve|rate\s+limit|\b429\b|timed?\s+out)",
    re.I,
)
# token 基本形态：Cloudflare tunnel token 为 40 位以上 base64url/JWT 字符串
RE_CF_TOKEN = re.compile(r"[A-Za-z0-9_\-\.=+/]{40,}")
# 固定公网地址：必须是带 https:// 的完整域名（可带端口/路径）
RE_FIXED_URL = re.compile(
    r"^https://([A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?"
    r"(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+)"
    r"(?::\d{1,5})?(/[^#\s]*)?$"
)

LABELS = {
    "tmole": "Tunnelmole 通道（需 Node.js）",
    "pinggy": "Pinggy 免注册通道",
    "lhr": "localhost.run 免注册通道",
    "cloudflared": "Cloudflare 临时通道",
    "cfnamed": "Cloudflare 命名隧道（固定域名）",
    "ngrok": "ngrok 固定域名",
}

BAD_HINTS = ("429", "provisioning failed", "permission denied", "connection refused",
             "could not request", "failed to connect", "no such host", "timed out",
             "remote port forwarding failed", "administratively prohibited", "kex_exchange_identification")

CF_GRACE_SECONDS = 12.0


def say(msg=""):
    print(msg, flush=True)


def local_port(arg_port=None):
    if arg_port:
        return int(arg_port)
    env = (os.environ.get("PORT") or "").strip()
    if env.isdigit():
        return int(env)
    pf = os.path.join(DATA, "port.txt")
    if os.path.exists(pf):
        try:
            t = read_cfg("port.txt")
            if t.isdigit():
                return int(t)
        except Exception:
            pass
    return 5173


def ping(port, timeout=1.5):
    try:
        with urllib.request.urlopen("http://127.0.0.1:%d/api/ping" % port, timeout=timeout) as r:
            return r.status == 200
    except Exception:
        return False


def ensure_server(port):
    if ping(port):
        say("  · 本地服务已在运行：http://127.0.0.1:%d" % port)
        return True
    say("  · 本地服务未运行，正在启动（会新开一个黑色窗口，请勿关闭）...")
    env = dict(os.environ, PORT=str(port))
    kwargs = dict(cwd=BASE, env=env)
    if IS_WIN:
        kwargs["creationflags"] = getattr(subprocess, "CREATE_NEW_CONSOLE", 0x00000010)
    else:
        kwargs["start_new_session"] = True
    try:
        subprocess.Popen([sys.executable, os.path.join(BASE, "server.py")], **kwargs)
    except Exception as e:
        say("  启动失败：%s" % e)
        return False
    for _ in range(40):
        time.sleep(0.5)
        if ping(port):
            say("  · 本地服务已就绪")
            return True
    say("  本地服务启动超时：请直接双击 start.bat 看报错")
    return False


def find_cloudflared():
    """优先 CLOUDFLARED_EXE 环境变量（测试 / 自定义可执行文件路径），其次包内工具，最后 PATH。"""
    override = os.environ.get("CLOUDFLARED_EXE", "").strip().strip('"')
    cands = [
        override,
        os.path.join(BASE, "tools", "cloudflared.exe" if IS_WIN else "cloudflared"),
        shutil.which("cloudflared") or "",
    ]
    for c in cands:
        if c and os.path.isfile(c):
            return c
    return ""


def read_cfg(name):
    """读取 data/ 下的单行配置，兼容 UTF-8 / UTF-8 BOM / GBK(GB18030)，去掉 BOM 与首尾空白。"""
    p = os.path.join(DATA, name)
    if not os.path.exists(p):
        return ""
    try:
        raw = io.open(p, "rb").read()
    except Exception:
        return ""
    text = ""
    for enc in ("utf-8-sig", "gb18030", "gbk", "latin-1"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    if not text:
        text = raw.decode("utf-8", "replace")
    text = text.lstrip("\ufeff\ufffe").replace("\x00", "")
    for line in text.splitlines():
        t = line.strip().strip("\ufeff").strip()
        if t and not t.startswith("#"):
            return t
    return ""


def valid_cf_token(tok):
    """返回 (是否合法, 原因)。只校验基本形态，不联网、不消耗 token。"""
    if not tok:
        return False, "data/cloudflare_token.txt 未填写"
    low = tok.lower()
    if any(k in low for k in ("你的token", "你的 token", "粘贴", "占位", "placeholder", "xxxx")):
        return False, "内容仍是模板占位文字，不是真实 token"
    if len(tok) < 40:
        return False, "token 长度不足（Cloudflare tunnel token 通常 100 位以上）"
    if not RE_CF_TOKEN.fullmatch(tok):
        return False, "token 含非法字符或不是一整串（只允许字母、数字、- _ . + / =）"
    return True, ""


def valid_fixed_url(url):
    """返回 (是否合法, 规范化 URL, 原因)。"""
    if not url:
        return False, "", "data/固定地址.txt 未填写"
    if url.startswith("http://"):
        return False, "", "固定地址必须使用 https://，不能是 http://"
    if "://" not in url:
        return False, "", "固定地址必须写完整网址（以 https:// 开头），例如 https://jiaoxue.你的域名"
    m = RE_FIXED_URL.match(url)
    if not m:
        return False, "", "固定地址格式不合法，应为 https://子域名.你的域名（不含中文、空格或引号）"
    host = m.group(1).lower()
    if any(k in host for k in ("你的域名", "yourdomain", "xxx", "占位")):
        return False, "", "固定地址仍是模板占位域名，请改成 Cloudflare 面板中的真实 Public Hostname"
    if host.endswith(".trycloudflare.com"):
        return False, "", "trycloudflare.com 是临时地址，不是固定域名；请填 Cloudflare 命名隧道的 Public Hostname"
    return True, "https://" + host + ((m.group(2) or "").rstrip("/")), ""


def diagnose_cf_config():
    """汇总 Cloudflare 固定隧道配置状态：返回 (token, url, ok, problems)。"""
    tok = read_cfg("cloudflare_token.txt")
    url_raw = read_cfg("固定地址.txt")
    tok_ok, tok_err = valid_cf_token(tok)
    url_ok, url, url_err = valid_fixed_url(url_raw)
    problems = []
    if not tok_ok:
        problems.append(("token", tok_err))
    if not url_ok:
        problems.append(("url", url_err))
    return tok, url, (tok_ok and url_ok), problems


def fixed_backend():
    """data/ 里只要出现 Cloudflare token（或 ngrok 凭据），就锁定固定通道，绝不静默降级临时隧道。"""
    if read_cfg("cloudflare_token.txt"):
        return "cfnamed"
    if read_cfg("ngrok_token.txt") or read_cfg("ngrok_domain.txt"):
        return "ngrok"
    return ""


def find_ngrok():
    cands = [
        os.path.join(BASE, "tools", "ngrok.exe" if IS_WIN else "ngrok"),
        shutil.which("ngrok") or "",
    ]
    for c in cands:
        if c and os.path.exists(c):
            return c
    return ""


def download_ngrok():
    """ngrok 不在本地时尝试下载（约 12MB，仅一次）。"""
    if not IS_WIN:
        return ""
    dst = os.path.join(BASE, "tools", "ngrok.exe")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    url = "https://bin.equinox.io/c/bNyj1mQVY4c/ngrok-v3-stable-windows-amd64.zip"
    say("  · 未找到 ngrok，正在下载（约 12MB，只需一次）...")
    try:
        import zipfile
        tmp = dst + ".zip"
        urllib.request.urlretrieve(url, tmp)
        with zipfile.ZipFile(tmp) as z:
            z.extract("ngrok.exe", os.path.dirname(dst))
        try:
            os.remove(tmp)
        except Exception:
            pass
        return dst if os.path.exists(dst) and os.path.getsize(dst) > 5 * 1024 * 1024 else ""
    except Exception as e:
        say("  下载失败：%s" % e)
        return ""


def download_cloudflared():
    """cloudflared 不在本地时尝试下载（约 56MB，仅一次；--check 模式绝不调用）。"""
    if not IS_WIN:
        return ""
    dst = os.path.join(BASE, "tools", "cloudflared.exe")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    url = "https://gh-proxy.com/https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe"  # 镜像加速，原直链国内很慢
    say("  · 未找到 cloudflared，正在下载（约 56MB，只需一次）...")
    try:
        urllib.request.urlretrieve(url, dst)
        return dst if os.path.exists(dst) and os.path.getsize(dst) > 10 * 1024 * 1024 else ""
    except Exception as e:
        say("  下载失败：%s" % e)
        return ""


def copy_clip(text):
    try:
        if IS_WIN:
            subprocess.run("clip", input=text.encode("utf-8"), shell=True, timeout=5)
        else:
            for cmd in (["pbcopy"], ["xclip", "-selection", "clipboard"], ["xsel", "-ib"]):
                if shutil.which(cmd[0]):
                    subprocess.run(cmd, input=text.encode("utf-8"), timeout=5)
                    break
    except Exception:
        pass


def build_cmd(backend, port):
    """返回 (启动命令, 地址/成功标志正则)；不可用时返回 (None, None)。"""
    try:
        os.makedirs(DATA, exist_ok=True)
    except Exception:
        pass
    kh = os.path.join(DATA, "known_hosts")
    if backend == "tmole":
        npx = shutil.which("npx") or shutil.which("npx.cmd") or ""
        if not npx:
            return None, None
        return [npx, "-y", "tunnelmole", str(port)], RE_TMOLE
    if backend == "cfnamed":
        tok, _, cfg_ok, _ = diagnose_cf_config()
        if not cfg_ok:
            return None, None
        exe = find_cloudflared()
        if not exe:
            exe = download_cloudflared()
        if not exe:
            return None, None
        # 命名隧道的本地转发目标由 Zero Trust 面板 Public Hostname 的 Service 决定；
        # 这里只运行 cloudflared 守护进程，日志出现 "Connection ... registered" 才算连上。
        return [exe, "tunnel", "--no-autoupdate", "--loglevel", "info", "run", "--token", tok], RE_CF_REGISTERED
    if backend == "ngrok":
        tok = read_cfg("ngrok_token.txt")
        dom = read_cfg("ngrok_domain.txt").replace("https://", "").replace("http://", "").strip("/")
        if not tok:
            return None, None
        exe = find_ngrok()
        if not exe:
            exe = download_ngrok()
        if not exe:
            return None, None
        # 免费版只需 Authtoken：ngrok 会自动使用账号绑定的固定 dev domain（重启不变）；
        # ngrok_domain.txt 可选，仅当用户显式指定自己账号下的固定域名时才加 --url。
        cmd = [exe, "http", str(port), "--authtoken", tok,
               "--log", "stdout", "--log-format", "logfmt"]
        if dom:
            cmd += ["--url", "https://" + dom]
        return cmd, RE_NGROK
    if backend == "lhr":
        if not shutil.which("ssh"):
            return None, None
        return ["ssh", "-o", "StrictHostKeyChecking=accept-new", "-o", "UserKnownHostsFile=" + kh,
                "-o", "ConnectTimeout=12", "-o", "ServerAliveInterval=30", "-o", "ServerAliveCountMax=3",
                "-o", "ExitOnForwardFailure=yes", "-R", "80:127.0.0.1:%d" % port,
                "nokey@localhost.run"], RE_LHR
    if backend == "pinggy":
        if not shutil.which("ssh"):
            return None, None
        return ["ssh", "-4", "-p", "443",
                "-o", "StrictHostKeyChecking=accept-new", "-o", "UserKnownHostsFile=" + kh,
                "-o", "ConnectTimeout=12", "-o", "ServerAliveInterval=30", "-o", "ServerAliveCountMax=3",
                "-o", "ExitOnForwardFailure=yes", "-R0:127.0.0.1:%d" % port,
                "a.pinggy.io"], RE_PINGGY
    exe = find_cloudflared()
    if not exe:
        exe = download_cloudflared()
    if not exe:
        return None, None
    return [exe, "tunnel", "--url", "http://127.0.0.1:%d" % port, "--no-autoupdate"], RE_CF


def write_addr(url):
    try:
        os.makedirs(DATA, exist_ok=True)
        with io.open(os.path.join(DATA, "公网地址.txt"), "w", encoding="utf-8") as f:
            f.write("%s\n%s\n" % (url, time.strftime("%Y-%m-%d %H:%M:%S")))
    except Exception:
        pass


def announce(url, port, rotated=False, fixed=False):
    say("")
    say("  ============================================================")
    if rotated:
        say("     公网地址已更新（旧地址已失效，请把新地址发给别人）")
    elif fixed:
        say("     Cloudflare 固定地址已连通（隧道注册成功，地址永久不变）")
    else:
        say("     公网地址已就绪（别人用手机 / 电脑都能打开）")
    say("")
    say("        " + url)
    say("")
    say("     本机管理后台仍可打开：http://127.0.0.1:%d" % port)
    if not rotated:
        say("     管理员登录：姓名「管理员」+ 口令见 data/admin_code.txt")
        say("     AI 助教：未登录也能直接试问；页面右上角「登录」后可保存记录。")
        say("     单附件 / 单请求上限 100MB（与 Cloudflare 免费隧道及论坛一致）。")
    say("     把这个窗口最小化就行，不要关闭 —— 关掉后公网地址立即失效。")
    say("  ============================================================")
    say("")
    write_addr(url)
    copy_clip(url)
    say("  （地址已复制到剪贴板，并写入 data/公网地址.txt）")


def spawn(cmd):
    kwargs = dict(stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, cwd=BASE)
    if IS_WIN:
        kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
        # npx 在 Windows 上是 .cmd 脚本，需要经 cmd.exe 启动
        if cmd and str(cmd[0]).lower().endswith((".cmd", ".bat")):
            cmd = [os.environ.get("COMSPEC", "cmd.exe"), "/c"] + cmd
    try:
        return subprocess.Popen(cmd, **kwargs)
    except Exception as e:
        say("  隧道启动失败：%s" % e)
        return None


def cf_troubleshoot(text, port=5173):
    """按 cloudflared 日志关键字给出精确中文排查指引。"""
    low = (text or "").lower()
    if any(k in low for k in ("invalid tunnel token", "invalid token", "malformed token",
                              "bad token", "token is invalid", "couldn't start cloudflared",
                              "could not start cloudflared", "unable to parse", "failed to parse token")):
        return ("token 无效或格式不对：请到 Cloudflare Zero Trust → Networks → Tunnels → 对应隧道 → Configure，"
                "重新复制完整 tunnel token（一长串，不含空格/换行/引号），覆盖保存 data/cloudflare_token.txt"
                "（记事本另存为 UTF-8），再双击 公网访问.bat。")
    if any(k in low for k in ("unauthorized", "not authorized", "authentication failed",
                              "failed to authenticate", "tunnel not found", "does not exist",
                              "permission denied", "access denied")):
        return ("隧道未授权或已被删除：确认该 token 来自当前 Cloudflare 账号下状态正常的隧道（Zero Trust → "
                "Networks → Tunnels），且 Public Hostname 已配置；必要时重建隧道并替换 data/cloudflare_token.txt。")
    if "429" in low or "rate limit" in low:
        return ("Cloudflare 返回 429 限流：请确认用的是自己账号的命名隧道 token（不是公共临时隧道），"
                "稍等几分钟后重试；自己账号的命名隧道通常不受 quick tunnel 公共配额影响。")
    if any(k in low for k in ("unable to connect", "failed to connect to cloudflare",
                              "no such host", "dial tcp", "could not resolve", "timed out", "timeout")):
        return ("网络无法连接 Cloudflare 边缘节点：检查本机能否正常上网、是否被代理 / 防火墙拦截"
                "（可在系统设置里临时关闭代理），再重试；也可运行 python 公网访问.py --check 自检。")
    return ("cloudflared 未能完成隧道注册（未出现 \"Connection ... registered\" 成功日志）。"
            "请核对：① data/cloudflare_token.txt 与 data/固定地址.txt 是否为同一条隧道且格式正确；"
            "② Zero Trust 面板该隧道 Public Hostname 的 Service 是否为 HTTP 127.0.0.1:%d；"
            "③ 本机服务是否在运行（http://127.0.0.1:%d）。" % (port, port))


def monitor(proc, pat, state, no_open, port):
    """临时通道：读取隧道输出直到进程退出。返回 (本次是否拿到过地址, 失败线索)。"""
    seen = {"ok": False, "why": ""}

    def reader():
        try:
            for raw in iter(proc.stdout.readline, b""):
                line = raw.decode("utf-8", "replace").rstrip("\r\n")
                m = pat.search(line)
                if m:
                    u = m.group(0)
                    if u != state["url"]:
                        rotated = bool(state["url"])
                        state["url"] = u
                        seen["ok"] = True
                        announce(u, port, rotated=rotated)
                        if not no_open and not rotated:
                            try:
                                import webbrowser
                                webbrowser.open(u)
                            except Exception:
                                pass
                    continue
                low = line.lower()
                # Tunnelmole 免费随机子域名在官方服务重启后会被回收，进程却不一定退出：
                # 一旦日志出现这些提示，立即结束本进程，交给主循环重连拿新地址
                if ("tunnelmole service has restarted" in low
                        or "need to reconnect" in low
                        or "no matching tunnelmole domain" in low):
                    seen["why"] = "Tunnelmole 服务重启，旧地址已失效，正在重连"
                    try:
                        if proc.poll() is None:
                            proc.terminate()
                    except Exception:
                        pass
                    continue
                if any(k in low for k in BAD_HINTS):
                    seen["why"] = line.strip()[:200]
                if line.strip() and not line.startswith("="):
                    say("  [隧道] " + line[:160])
        except Exception:
            pass

    t = threading.Thread(target=reader, daemon=True)
    t.start()
    try:
        while proc.poll() is None:
            time.sleep(0.4)
    except KeyboardInterrupt:
        try:
            if proc.poll() is None:
                proc.terminate()
        except Exception:
            pass
        raise
    finally:
        t.join(timeout=2)
        try:
            if proc.poll() is None:
                proc.terminate()
        except Exception:
            pass
    return seen["ok"], seen["why"]


def monitor_cfnamed(proc, fixed_url, state, no_open, port):
    """Cloudflare 命名隧道严格监控：只有在日志出现真实注册成功且无致命错误时才 announce 固定地址。

    返回 (是否成功注册, 中文失败原因)。绝不按时间猜测地址、绝不谎报就绪。
    """
    seen = {"registered": False, "hard_fatal": "", "net_fatal": "", "why": "", "lines": [], "announced": False}
    t_start = time.time()

    def reader():
        try:
            for raw in iter(proc.stdout.readline, b""):
                line = raw.decode("utf-8", "replace").rstrip("\r\n")
                if line.strip():
                    seen["lines"].append(line.strip()[:240])
                    if len(seen["lines"]) > 80:
                        del seen["lines"][0]
                low = line.lower()
                if RE_CF_FATAL_HARD.search(low):
                    if not seen["hard_fatal"]:
                        seen["hard_fatal"] = line.strip()[:240]
                        seen["why"] = cf_troubleshoot(low, port)
                        say("  [cloudflared 错误] " + line[:200])
                    continue
                if RE_CF_REGISTERED.search(low):
                    if not seen["registered"]:
                        seen["registered"] = True
                        say("  [cloudflared] " + line[:180])
                    continue
                if RE_CF_FATAL_NET.search(low) and not seen["net_fatal"]:
                    seen["net_fatal"] = line.strip()[:240]
                    say("  [cloudflared 警告] " + line[:180])
                    continue
                if line.strip() and not line.startswith("="):
                    say("  [cloudflared] " + line[:160])
        except Exception:
            pass

    t = threading.Thread(target=reader, daemon=True)
    t.start()
    try:
        while proc.poll() is None:
            if seen["hard_fatal"]:
                # 出现 token/授权等致命错误，立即终止进程，不再等待
                try:
                    proc.terminate()
                except Exception:
                    pass
                break
            if seen["registered"] and not seen["announced"]:
                seen["announced"] = True
                state["url"] = fixed_url
                announce(fixed_url, port, rotated=False, fixed=True)
                if not no_open:
                    try:
                        import webbrowser
                        webbrowser.open(fixed_url)
                    except Exception:
                        pass
            if (seen["net_fatal"] and not seen["registered"]
                    and time.time() - t_start > CF_GRACE_SECONDS):
                seen["why"] = cf_troubleshoot(seen["net_fatal"], port)
                try:
                    proc.terminate()
                except Exception:
                    pass
                break
            time.sleep(0.2)
    except KeyboardInterrupt:
        try:
            if proc.poll() is None:
                proc.terminate()
        except Exception:
            pass
        raise
    finally:
        t.join(timeout=2)
        try:
            if proc.poll() is None:
                proc.terminate()
        except Exception:
            pass

    if seen["hard_fatal"]:
        return False, seen["why"] or cf_troubleshoot(seen["hard_fatal"], port)
    if seen["registered"]:
        return True, ""
    # 未注册成功：进程崩溃 / 立即退出 / 网络类错误超时
    why = seen["why"] or cf_troubleshoot(seen["net_fatal"], port)
    if not seen["net_fatal"] and not seen["lines"]:
        why = ("cloudflared 进程立即退出（退出码 %s），未输出任何隧道日志。"
               "请检查 tools/cloudflared.exe 是否完整可用、data/cloudflare_token.txt 是否为真实 token，"
               "并运行 python 公网访问.py --check 自检。" % proc.returncode)
    return False, why


def channel_order(backend, allow_fallback=False):
    if backend != "auto":
        return [backend]
    fb = fixed_backend()
    if fb:
        # 固定地址模式：默认绝不降级到临时通道，避免地址变化 / 撞上 429
        return [fb] + (["tmole", "lhr", "pinggy", "cloudflared"] if allow_fallback else [])
    order = []
    if shutil.which("npx") or shutil.which("npx.cmd"):
        order.append("tmole")
    if shutil.which("ssh"):
        order += ["lhr", "pinggy"]
    order.append("cloudflared")
    return order


def print_fixed_config_help(problems):
    """给出配置缺失 / 非法的清晰指引，尤其是「只填 token 未填固定地址」。"""
    say("  ------------------------------------------------------------")
    say("  【Cloudflare 固定域名隧道配置未就绪】")
    for kind, msg in problems:
        say("  · %s" % msg)
    say("")
    say("  只需准备好两个文件，再双击「公网访问.bat」即可自动走固定地址：")
    say("    1) data\\cloudflare_token.txt —— 一行，粘贴隧道 token（不要带空格 / 引号）")
    say("    2) data\\固定地址.txt        —— 一行，写完整 https:// 固定网址")
    say("")
    say("  如何查看固定地址（Public Hostname）：")
    say("    打开 Cloudflare 控制台 → Zero Trust → Networks → Tunnels → 你的隧道")
    say("    → Public Hostname 标签页，查看已配置的完整域名（如 https://jiaoxue.你的域名），")
    say("    并把该 https:// 地址一行写入 data\\固定地址.txt（记事本保存为 UTF-8）。")
    say("    若尚未配置 Public Hostname：点 Add a public hostname，Subdomain 填 jiaoxue，")
    say("    Domain 选自己的域名，Service 选 HTTP 并填 127.0.0.1:5173，保存后再填固定地址。")
    say("")
    say("  详细步骤见 data\\固定地址配置模板.txt 与「公网访问说明.html」。")
    say("  运行 python 公网访问.py --check 可离线逐项自检；")
    say("  固定配置未就绪时脚本不会静默改用随机临时地址。")
    say("  ------------------------------------------------------------")


def check_cf_exe():
    """返回 (是否通过, 说明)。仅执行 --version，不联网、不消耗 token。"""
    exe = find_cloudflared()
    if not exe:
        return False, "未找到 tools\\cloudflared.exe（包内应自带，无需下载）"
    if not os.access(exe, os.X_OK):
        return False, "文件存在但没有执行权限：%s" % exe
    ver = ""
    try:
        p = subprocess.run([exe, "--version"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                           timeout=5, cwd=BASE)
        ver = p.stdout.decode("utf-8", "replace").strip().splitlines()
        ver = ver[0][:80] if ver else ""
        if p.returncode != 0 and not ver:
            return False, "cloudflared 无法执行（退出码 %s）：%s" % (p.returncode, exe)
    except Exception as e:
        return False, "cloudflared 无法执行：%s（%s）" % (e, exe)
    return True, "%s%s" % (exe, ("（" + ver + "）") if ver else "（可执行）")


def run_check(port):
    """离线自检：逐项 PASS/FAIL + 修复建议；不联网、不消耗 token、不启动服务。"""
    say("")
    say("  ============================================================")
    say("  %s 燕丹学校 · 教学工作台 —— 公网访问自检（离线，不联网、不消耗 token）" % VERSION)
    say("  ------------------------------------------------------------")
    results = []

    seq = [0]
    def item(title, ok, detail, fix=""):
        seq[0] += 1
        results.append(ok)
        say("  [%s] %d. %s：%s" % ("PASS" if ok else "FAIL", seq[0], title.split(". ", 1)[-1], detail))
        if not ok and fix:
            say("         → 修复：%s" % fix)

    exe_ok, exe_msg = check_cf_exe()
    item("1. cloudflared 程序", exe_ok, exe_msg,
         "确认 tools\\cloudflared.exe 存在且未损坏；或设置环境变量 CLOUDFLARED_EXE 指向可执行文件。")

    ng_tok = read_cfg("ngrok_token.txt")
    ng_mode = bool(ng_tok or read_cfg("ngrok_domain.txt"))
    if ng_mode:
        say("  [跳过] Cloudflare 凭据项：已选择 ngrok 免费固定域名（全程 ¥0，无需自有域名）")
        m = (ng_tok[:6] + "***" + ng_tok[-4:]) if len(ng_tok) >= 14 else ("（已填写，长度 %d）" % len(ng_tok))
        item("2. data/ngrok_token.txt", bool(ng_tok),
             ("格式合法（%s）" % m) if ng_tok else "未填写",
             "在 ngrok 官网免费注册后复制 Authtoken，一行写入 data\\ngrok_token.txt（不带空格 / 引号）。")
    else:
        tok = read_cfg("cloudflare_token.txt")
        tok_ok, tok_err = valid_cf_token(tok)
        masked = (tok[:6] + "***" + tok[-4:]) if len(tok) >= 14 else ("（已填写，长度 %d）" % len(tok))
        item("2. data/cloudflare_token.txt", tok_ok,
             ("格式合法（%s）" % masked) if tok_ok else tok_err,
             "在 Cloudflare Zero Trust → Networks → Tunnels → 对应隧道 → Configure 复制完整 token，"
             "一行写入 data\\cloudflare_token.txt（记事本保存为 UTF-8，不带空格 / 引号）。")

        url_raw = read_cfg("固定地址.txt")
        url_ok, url, url_err = valid_fixed_url(url_raw)
        item("3. data/固定地址.txt", url_ok,
             ("格式合法（%s）" % url) if url_ok else url_err,
             "在 Cloudflare Zero Trust → Networks → Tunnels → 对应隧道 → Public Hostname 查看完整域名，"
             "把 https:// 开头的完整网址一行写入 data\\固定地址.txt。")

    port_ok = ping(port)
    item("4. 本地服务端口 %d" % port, port_ok,
         "http://127.0.0.1:%d/api/ping 可访问" % port if port_ok else "http://127.0.0.1:%d/api/ping 无响应" % port,
         "双击 start.bat 启动本地服务，或检查 data/port.txt / 命令行 --port 是否与实际端口一致。")

    npass, nfail = sum(results), len(results) - sum(results)
    say("  ------------------------------------------------------------")
    say("  自检结果：%d PASS / %d FAIL" % (npass, nfail))
    if nfail == 0:
        if ng_mode:
            say("  全部通过：现在双击「公网访问.bat」即可使用 ngrok 免费固定域名（全程 ¥0，地址永久不变）。")
        else:
            say("  全部通过：现在双击「公网访问.bat」即可使用 Cloudflare 固定域名（单请求上限 100MB）。")
    else:
        say("  请先按上面的修复建议补齐，再双击「公网访问.bat」；")
        say("  配置未就绪时脚本不会静默降级为随机临时地址。")
    say("  ============================================================")
    say("")
    return 0 if nfail == 0 else 1


def write_cfg(name, value):
    """以无 BOM 的 UTF-8 写入 data/ 下单行配置，避免记事本编码问题。"""
    os.makedirs(DATA, exist_ok=True)
    p = os.path.join(DATA, name)
    with io.open(p, "w", encoding="utf-8", newline="\n") as f:
        f.write(value.strip() + "\n")
    return p


def run_setup_ngrok(port):
    """极简向导：只需粘贴 ngrok 免费 Authtoken，自动写入 data/ 并自检。"""
    say("")
    say("  ============================================================")
    say("  %s 燕丹学校 · 教学工作台 —— ngrok 免费固定域名配置向导（全程 ¥0）" % VERSION)
    say("  ------------------------------------------------------------")
    say("  只需 1 样东西，不用买域名、不用信用卡：")
    say("   1) 打开 https://dashboard.ngrok.com/signup 用邮箱免费注册")
    say("   2) 打开 https://dashboard.ngrok.com/authtokens 复制 Your Authtoken")
    say("   3) 粘贴到下面回车（只写入本机 data\\ngrok_token.txt，不外发）")
    say("  ------------------------------------------------------------")

    try:
        tok = input("  请粘贴 Authtoken（Ctrl+V 后回车）：").strip().strip('"').strip("'")
    except (EOFError, KeyboardInterrupt):
        say("")
        say("  已取消配置。")
        return 1
    if len(tok) < 20 or any(ch.isspace() for ch in tok):
        say("  [FAIL] Authtoken 看起来不对（应为无空格的一长串字符，通常 30 位以上）。")
        return 1
    p = write_cfg("ngrok_token.txt", tok)
    say("  [PASS] 已写入 %s（%s，不显示完整内容）" % (p, tok[:6] + "***" + tok[-4:]))
    say("")
    say("  配置已就绪，正在做离线自检 ...")
    rc = run_check(port)
    if rc == 0:
        say("  下一步：双击「公网访问.bat」，看到 ngrok 固定域名方框即成功。")
        say("  地址形如 https://xxx.ngrok-free.app，永久不变，校外手机直接打开即可。")
    return rc


def run_setup(port):
    """交互式向导：粘贴一次 token 与固定域名，自动写入配置并自检。"""
    say("")
    say("  ============================================================")
    say("  %s 燕丹学校 · 教学工作台 —— Cloudflare 固定地址配置向导" % VERSION)
    say("  ------------------------------------------------------------")
    say("  只需两样来自你自己 Cloudflare 账号的值（本脚本不联网、不上传，只写到本机 data\\）：")
    say("  1) Tunnel token：Cloudflare 控制台 → Zero Trust → Networks → Tunnels")
    say("     → Create a tunnel（Cloudflared）→ 命名如 yandan-school → Configure 页复制完整 token")
    say("  2) 固定域名：同隧道 Public Hostname 页添加")
    say("     Subdomain=jiaoxue，Domain=你的域名，Service=HTTP，URL=127.0.0.1:5173，保存")
    say("     然后复制该页显示的完整 https:// 网址")
    say("  ------------------------------------------------------------")

    try:
        tok = input("  请粘贴 Tunnel token（直接 Ctrl+V 后回车）：").strip().strip('"').strip("'")
    except (EOFError, KeyboardInterrupt):
        say("")
        say("  已取消配置。")
        return 1
    ok, why = valid_cf_token(tok)
    if not ok:
        say("  [FAIL] token 校验未通过：%s" % why)
        say("  请确认复制的是隧道 Configure 页的完整 token（不是 API Token，也不是空行）。")
        return 1
    p1 = write_cfg("cloudflare_token.txt", tok)
    say("  [PASS] 已写入 %s（%s，不显示完整内容）" % (p1, tok[:6] + "***" + tok[-4:]))

    try:
        url = input("  请粘贴固定域名（如 https://jiaoxue.你的域名）：").strip().strip('"').strip("'")
    except (EOFError, KeyboardInterrupt):
        say("")
        say("  已保存 token；可稍后重新运行本向导补填固定域名。")
        return 1
    if url and "://" not in url:
        url = "https://" + url
    ok, url, why = valid_fixed_url(url)
    if not ok:
        say("  [FAIL] 固定地址校验未通过：%s" % why)
        say("  token 已保存；请到面板 Public Hostname 页复制完整 https 网址后重跑本向导。")
        return 1
    p2 = write_cfg("固定地址.txt", url)
    say("  [PASS] 已写入 %s（%s）" % (p2, url))

    say("")
    say("  配置已就绪，正在做离线自检 ...")
    rc = run_check(port)
    if rc == 0:
        say("  下一步：双击「公网访问.bat」，看到「Cloudflare 固定地址已连通」即成功。")
        say("  提示：面板 Service 端口须与本机 data\\port.txt 一致（默认 5173），否则会 502。")
    return rc


def main():
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument("--port", type=int, default=0)
    ap.add_argument("--backend", choices=["auto", "tmole", "pinggy", "lhr", "cloudflared", "cfnamed", "ngrok"], default="auto")
    ap.add_argument("--no-open", action="store_true")
    ap.add_argument("--check", action="store_true", help="离线自检：cloudflared / 配置 / 固定地址 / 本地端口，逐项 PASS/FAIL")
    ap.add_argument("--setup", action="store_true", help="交互式配置向导：粘贴 token 与固定域名，自动写入 data/ 并自检")
    ap.add_argument("--setup-ngrok", action="store_true", help="ngrok 免费固定域名向导：只需粘贴 Authtoken，全程 ¥0")
    ap.add_argument("--allow-fallback", action="store_true", help="固定通道失败时允许降级到临时通道（默认禁止）")
    args = ap.parse_args()

    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

    port = local_port(args.port or None)
    if args.setup_ngrok:
        return run_setup_ngrok(port)
    if args.setup:
        return run_setup(port)
    if args.check:
        return run_check(port)

    say("")
    say("  %s 燕丹学校 · 教学工作台 —— 公网访问（Cloudflare 固定域名隧道优先）" % VERSION)
    say("  ------------------------------------------------------------")
    say("  上传上限：单附件 / 单请求 100MB；用户只需填好两个配置文件，然后双击「公网访问.bat」。")

    fb = fixed_backend()
    explicit_cf = (args.backend == "cfnamed")
    if fb == "ngrok":
        tok = read_cfg("ngrok_token.txt")
        masked = (tok[:6] + "***" + tok[-4:]) if len(tok) >= 14 else ("长度 %d" % len(tok))
        say("  · 已启用 ngrok 免费固定域名（%s）：永久固定地址，无需自有域名，全程 ¥0" % masked)
        say("  · 免费额度：1GB/月流量、2 万次 HTTP 请求/月；浏览器首次访问点一下「Visit to continue」即可。")
        if not args.allow_fallback:
            say("  · 固定通道失败时不会静默降级到临时地址；如需临时通道请显式指定 --backend tmole / lhr 等。")
    elif fb or explicit_cf:
        tok, url, cfg_ok, problems = diagnose_cf_config()
        if not cfg_ok:
            print_fixed_config_help(problems)
            try:
                if sys.stdin and sys.stdin.isatty():
                    input("  按回车键退出...")
            except Exception:
                pass
            return 1
        say("  · 已启用 Cloudflare 固定域名隧道（%s）：地址永久不变，不受临时隧道 429 影响" % url)
        if not args.allow_fallback:
            say("  · 固定通道失败时不会静默降级到临时地址；如需临时通道请显式指定 --backend tmole / lhr 等。")
    else:
        say("  · 未检测到固定地址配置：想要永久不变的网址，按 data\\固定地址配置模板.txt")
        say("    方式一（全程 ¥0）：ngrok 官网免费注册 → 把 Authtoken 一行写入 data\\ngrok_token.txt；")
        say("    方式二（自有域名）：填好 data\\cloudflare_token.txt 与 data\\固定地址.txt，再双击「公网访问.bat」。")
        say("    （暂无固定配置时走免费临时通道，每次重启地址会变化）")

    if not ensure_server(port):
        try:
            input("  按回车键退出...")
        except Exception:
            pass
        return 1

    order = channel_order(args.backend, allow_fallback=args.allow_fallback)
    state = {"url": ""}
    rounds_failed = 0
    fixed_mode = bool(fb) and not args.allow_fallback

    try:
        while True:
            any_ok = False
            for backend in order:
                quick_drops = 0
                while True:
                    cmd, pat = build_cmd(backend, port)
                    if not cmd:
                        if backend == "cfnamed":
                            say("  · Cloudflare 固定通道不可用：cloudflared 缺失或配置未就绪")
                        elif backend == "cloudflared":
                            say("  · Cloudflare 通道不可用（未找到 cloudflared 且下载失败）")
                        elif backend == "tmole":
                            say("  · 未找到 npx（Node.js），跳过 Tunnelmole 通道")
                        elif not shutil.which("ssh"):
                            say("  · 未找到 ssh，跳过 %s" % LABELS.get(backend, backend))
                        break
                    say("  · 正在建立公网隧道（%s，通常 5–15 秒）..." % LABELS.get(backend, backend))
                    if backend == "cfnamed":
                        say("    以日志出现 \"Connection ... registered\" 为连接成功依据，未注册前不会公布地址。")
                    else:
                        say("    隧道日志会持续输出；看到下面的方框出现公网地址即成功。")
                    t0 = time.time()
                    proc = spawn(cmd)
                    if not proc:
                        break
                    if backend == "cfnamed":
                        _, fx, _, _ = diagnose_cf_config()
                        got, why = monitor_cfnamed(proc, fx, state, args.no_open, port)
                    else:
                        got, why = monitor(proc, pat, state, args.no_open, port)
                    dur = time.time() - t0
                    if got:
                        any_ok = True
                        rounds_failed = 0
                        if dur < 8:
                            quick_drops += 1
                        else:
                            quick_drops = 0
                        if quick_drops >= 3:
                            say("  · 该通道连上后很快又断开，换下一条通道 ...")
                            break
                        say("")
                        say("  · 隧道已断开（%s）。3 秒后自动重连，稍等 ..." % LABELS.get(backend, backend))
                        time.sleep(3)
                        continue
                    if why:
                        say("  · %s 没连上：%s" % (LABELS.get(backend, backend), why))
                    else:
                        say("  · %s 已退出" % LABELS.get(backend, backend))
                    break
            if any_ok:
                # 走到这里说明重连时该通道暂时不可用，换下一轮继续
                continue
            rounds_failed += 1
            if fixed_mode:
                say("")
                if fb == "ngrok":
                    say("  【ngrok 免费固定域名未连通，已停止重试（不会改用随机临时地址）】")
                    say("   1) 运行 python 公网访问.py --check 检查本地服务与 ngrok token")
                    say("   2) 确认 data/ngrok_token.txt 为 ngrok 官网 Authtoken（不带空格 / 引号）")
                    say("   3) 若填了 data/ngrok_domain.txt，确认是账号自动分配的 xxx.ngrok-free.app；留空则自动使用")
                    say("   4) 若确实需要临时地址应急，请显式运行 python 公网访问.py --backend tmole（或加 --allow-fallback）")
                    say("   （本机 http://127.0.0.1:%d 不受影响，仍可正常使用）" % port)
                else:
                    say("  【Cloudflare 固定域名隧道未连通，已停止重试（不会改用随机临时地址）】")
                    say("   1) 运行 python 公网访问.py --check 逐项检查 cloudflared / 配置 / 本地端口")
                    say("   2) 核对 data/cloudflare_token.txt 与 data/固定地址.txt 是否属于同一条隧道")
                    say("   3) 核对 Zero Trust 面板 Public Hostname 的 Service 为 HTTP 127.0.0.1:%d" % port)
                    say("   4) 若确实需要临时地址应急，请显式运行 python 公网访问.py --backend tmole（或加 --allow-fallback）")
                    say("   （本机 http://127.0.0.1:%d 不受影响，仍可正常使用）" % port)
                break
            if rounds_failed >= 2:
                say("")
                say("  所有公网通道都没有建立成功。可以这样处理：")
                say("   1) 换一个通道重试：python 公网访问.py --backend lhr  （或 tmole / pinggy / cloudflared）")
                say("   2) 检查网络能否访问 tunnelmole.net / localhost.run / a.pinggy.io / trycloudflare.com")
                say("   3) 固定公网地址请按 data\\固定地址配置模板.txt 填 Cloudflare 固定域名隧道")
                say("   （本机 http://127.0.0.1:%d 不受影响，仍可正常使用）" % port)
                break
            say("")
            say("  · 本轮通道都没连上，5 秒后再试一次 ...")
            time.sleep(5)
    except KeyboardInterrupt:
        say("")
        say("  已停止公网隧道。重新运行本脚本会重新连接。")

    try:
        if sys.stdin and sys.stdin.isatty():
            input("  按回车键退出...")
    except Exception:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
