#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
燕丹学校 · 教学工作台 v22.0 —— 公网访问一键脚本

做四件事：
  1. 确认本地服务在跑（没跑就自动开一个服务窗口）
  2. 通过隧道把本机端口映射到公网：Tunnelmole（需 Node.js，最稳）→ localhost.run / pinggy（SSH 免注册）→ cloudflared
  3. 打印公网 https 地址，写进 data/公网地址.txt，并复制到剪贴板
  4. 隧道掉线或地址被轮换时，自动重连 / 自动更新地址（每 3 秒重试，失败自动换下一条通道）

用法：
    python 公网访问.py                 # 自动选择通道（tmole → localhost.run → pinggy → cloudflared）
    python 公网访问.py --port 5173
    python 公网访问.py --backend tmole        # 指定通道：tmole / lhr / pinggy / cloudflared
    python 公网访问.py --no-open       # 不自动打开浏览器
停止：在本窗口按 Ctrl+C，公网地址立即失效。

说明（免费通道的脾气）：
  · Tunnelmole：装了 Node.js（npx）时首选 —— 打开即用无提示页、本次会话内地址不轮换；需要 npx（首次会自动下载小工具）。
  · localhost.run：SSH 免注册，打开即用无提示页；约 10 分钟轮换一次地址、免费层会限速，脚本自动跟随新地址。
  · pinggy：备用通道，单条约 60 分钟；免费层浏览器首次打开会有一个安全提示页（点 Continue 即可）。
  · cloudflared：临时隧道，可能被 Cloudflare 限流（429）。
  · 想要固定不变、不限速的地址：请看「公网访问说明.html」的方案 B（命名隧道）或方案 C（云服务器）。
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

RE_LHR = re.compile(r"https://[a-z0-9]+\.app\.lhr\.life")
RE_PINGGY = re.compile(r"https://[a-z0-9-]+\.(?:run\.pinggy-free\.link|free\.pinggy\.net|free\.pinggy\.link|pinggy\.link)")
RE_TMOLE = re.compile(r"https://[a-z0-9-]+\.tunnelmole\.net")
RE_CF = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com")

LABELS = {
    "tmole": "Tunnelmole 通道（需 Node.js）",
    "pinggy": "Pinggy 免注册通道",
    "lhr": "localhost.run 免注册通道",
    "cloudflared": "Cloudflare 临时通道",
}

BAD_HINTS = ("429", "provisioning failed", "permission denied", "connection refused",
             "could not request", "failed to connect", "no such host", "timed out",
             "remote port forwarding failed", "administratively prohibited", "kex_exchange_identification")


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
            t = io.open(pf, encoding="utf-8").read().strip()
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
    cands = [
        os.path.join(BASE, "tools", "cloudflared.exe" if IS_WIN else "cloudflared"),
        shutil.which("cloudflared") or "",
    ]
    for c in cands:
        if c and os.path.exists(c):
            return c
    return ""


def download_cloudflared():
    """cloudflared 不在本地时尝试下载（约 56MB，仅一次）。"""
    if not IS_WIN:
        return ""
    dst = os.path.join(BASE, "tools", "cloudflared.exe")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    url = "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe"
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
    """返回 (启动命令, 地址匹配正则)；不可用时返回 (None, None)。"""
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


def announce(url, port, rotated=False):
    say("")
    if rotated:
        say("  ============================================================")
        say("     公网地址已更新（旧地址已失效，请把新地址发给别人）")
        say("")
        say("        " + url)
        say("")
        say("     本机管理后台仍可打开：http://127.0.0.1:%d" % port)
        say("     这个窗口不要关闭 —— 关掉后公网地址立即失效。")
        say("  ============================================================")
        say("")
    else:
        say("  ============================================================")
        say("     公网地址已就绪（别人用手机 / 电脑都能打开）")
        say("")
        say("        " + url)
        say("")
        say("     本机管理后台仍可打开：http://127.0.0.1:%d" % port)
        say("     管理员登录：姓名「管理员」+ 口令见 data/admin_code.txt")
        say("     AI 助教：未登录也能直接试问；页面右上角「登录」后可保存记录。")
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


def monitor(proc, pat, state, no_open, port):
    """读取隧道输出直到进程退出。返回 (本次是否拿到过地址, 失败线索)。"""
    seen = {"ok": False, "why": "", "fatal": False}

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
                    seen["fatal"] = True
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
            time.sleep(0.5)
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


def channel_order(backend):
    if backend != "auto":
        return [backend]
    order = []
    if shutil.which("npx") or shutil.which("npx.cmd"):
        order.append("tmole")
    if shutil.which("ssh"):
        order += ["lhr", "pinggy"]
    order.append("cloudflared")
    return order


def main():
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument("--port", type=int, default=0)
    ap.add_argument("--backend", choices=["auto", "tmole", "pinggy", "lhr", "cloudflared"], default="auto")
    ap.add_argument("--no-open", action="store_true")
    args = ap.parse_args()

    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

    port = local_port(args.port or None)
    say("")
    say("  燕丹学校 · 教学工作台 v22.0 —— 公网访问")
    say("  ------------------------------------------------------------")
    if not ensure_server(port):
        try:
            input("  按回车键退出...")
        except Exception:
            pass
        return 1

    order = channel_order(args.backend)
    state = {"url": ""}
    rounds_failed = 0

    try:
        while True:
            any_ok = False
            for backend in order:
                quick_drops = 0
                while True:
                    cmd, pat = build_cmd(backend, port)
                    if not cmd:
                        if backend == "cloudflared":
                            say("  · Cloudflare 通道不可用（未找到 cloudflared 且下载失败）")
                        elif backend == "tmole":
                            say("  · 未找到 npx（Node.js），跳过 Tunnelmole 通道")
                        elif not shutil.which("ssh"):
                            say("  · 未找到 ssh，跳过 %s" % LABELS.get(backend, backend))
                        break
                    say("  · 正在建立公网隧道（%s，通常 5–15 秒）..." % LABELS.get(backend, backend))
                    say("    隧道日志会持续输出；看到下面的方框出现公网地址即成功。")
                    t0 = time.time()
                    proc = spawn(cmd)
                    if not proc:
                        break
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
            if rounds_failed >= 2:
                say("")
                say("  所有公网通道都没有建立成功。可以这样处理：")
                say("   1) 换一个通道重试：python 公网访问.py --backend lhr  （或 tmole / pinggy / cloudflared）")
                say("   2) 检查网络能否访问 tunnelmole.net / localhost.run / a.pinggy.io / trycloudflare.com")
                say("   3) 固定公网地址请用「公网访问说明.html」里的命名隧道或服务器部署方案")
                say("   （本机 http://127.0.0.1:%d 不受影响，仍可正常使用）" % port)
                break
            say("")
            say("  · 本轮通道都没连上，5 秒后再试一次 ...")
            time.sleep(5)
    except KeyboardInterrupt:
        say("")
        say("  已停止公网隧道。重新运行本脚本会得到一个新的公网地址。")

    try:
        if sys.stdin and sys.stdin.isatty():
            input("  按回车键退出...")
    except Exception:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
