#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
燕丹学校 · 教学工作台 v22.0 —— 公网访问一键脚本

做三件事：
  1. 确认本地服务在跑（没跑就自动开一个服务窗口）
  2. 通过 SSH 隧道（localhost.run，免注册）或 cloudflared 把本机端口映射到公网
  3. 打印公网 https 地址，写进 data/公网地址.txt，并复制到剪贴板

用法：
    python 公网访问.py                 # 自动选择通道（优先 ssh 免下载）
    python 公网访问.py --port 5173
    python 公网访问.py --backend cloudflared
    python 公网访问.py --no-open       # 不自动打开浏览器
停止：在本窗口按 Ctrl+C，公网地址立即失效。
"""
import argparse
import io
import os
import re
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.request

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, "data")
IS_WIN = os.name == "nt"

RE_LHR = re.compile(r"https://[a-z0-9]+\.app\.lhr\.life")
RE_CF = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com")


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
    """ssh 不可用时，尝试下载 cloudflared（约 56MB，仅一次）。"""
    if not IS_WIN:
        return ""
    dst = os.path.join(BASE, "tools", "cloudflared.exe")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    url = "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe"
    say("  · 未找到 ssh，正在下载 cloudflared（约 56MB，只需一次）...")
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
    if backend == "lhr":
        # known_hosts 放到 data/ 下，避免在项目根目录生成杂文件，也避免每次提示指纹
        try:
            os.makedirs(DATA, exist_ok=True)
        except Exception:
            pass
        kh = os.path.join(DATA, "known_hosts")
        return ["ssh", "-o", "StrictHostKeyChecking=accept-new", "-o", "UserKnownHostsFile=" + kh,
                "-o", "ConnectTimeout=12", "-o", "ServerAliveInterval=30", "-o", "ServerAliveCountMax=3",
                "-o", "ExitOnForwardFailure=yes", "-R", "80:127.0.0.1:%d" % port,
                "nokey@localhost.run"], RE_LHR
    exe = find_cloudflared()
    if not exe:
        exe = download_cloudflared()
    if not exe:
        return None, None
    return [exe, "tunnel", "--url", "http://127.0.0.1:%d" % port, "--no-autoupdate"], RE_CF


def announce(url, port):
    say("")
    say("  ============================================================")
    say("     公网地址已就绪（别人用手机 / 电脑都能打开）")
    say("")
    say("        " + url)
    say("")
    say("     本机管理后台仍可打开：http://127.0.0.1:%d" % port)
    say("     管理员登录：姓名「管理员」+ 口令见 data/admin_code.txt")
    say("     把这个窗口最小化就行，不要关闭 —— 关掉后公网地址立即失效。")
    say("  ============================================================")
    say("")
    try:
        os.makedirs(DATA, exist_ok=True)
        with io.open(os.path.join(DATA, "公网地址.txt"), "w", encoding="utf-8") as f:
            f.write("%s\n%s\n" % (url, time.strftime("%Y-%m-%d %H:%M:%S")))
    except Exception:
        pass
    copy_clip(url)
    say("  （地址已复制到剪贴板，并写入 data/公网地址.txt）")


def main():
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument("--port", type=int, default=0)
    ap.add_argument("--backend", choices=["auto", "lhr", "cloudflared"], default="auto")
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
        input("  按回车键退出...")
        return 1

    backend = args.backend
    if backend == "auto":
        backend = "lhr" if shutil.which("ssh") else "cloudflared"
    cmd, pat = build_cmd(backend, port)
    if not cmd:
        say("  没有可用的通道：既没有 ssh，也下载不到 cloudflared。")
        say("  办法：Windows 设置 → 应用 → 可选功能 → 安装「OpenSSH 客户端」，然后重试。")
        input("  按回车键退出...")
        return 1

    say("  · 正在建立公网隧道（%s，通常 5–15 秒）..." % ("SSH 免注册通道" if backend == "lhr" else "Cloudflare 临时通道"))
    say("    隧道日志会持续输出；看到下面的方框出现公网地址即成功。")
    say("")
    kwargs = dict(stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, cwd=BASE)
    if IS_WIN:
        kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0x08000000)
    try:
        proc = subprocess.Popen(cmd, **kwargs)
    except Exception as e:
        say("  隧道启动失败：%s" % e)
        input("  按回车键退出...")
        return 1

    found = {"url": ""}
    failed = {"why": ""}

    def reader():
        try:
            for raw in iter(proc.stdout.readline, b""):
                line = raw.decode("utf-8", "replace").rstrip("\r\n")
                if not found["url"]:
                    m = pat.search(line)
                    if m:
                        found["url"] = m.group(0)
                        announce(m.group(0), port)
                        if not args.no_open:
                            try:
                                import webbrowser
                                webbrowser.open(m.group(0))
                            except Exception:
                                pass
                        continue
                low = line.lower()
                if any(k in low for k in ("429", "provisioning failed", "permission denied",
                                          "connection refused", "could not request", "failed to connect",
                                          "no such host", "timed out")):
                    failed["why"] = line.strip()[:200]
                if line.strip() and not line.startswith("="):
                    say("  [隧道] " + line[:160])
        except Exception:
            pass

    t = threading.Thread(target=reader, daemon=True)
    t.start()
    try:
        while proc.poll() is None:
            time.sleep(0.5)
            if failed["why"] and not found["url"] and proc.poll() is not None:
                break
        t.join(timeout=2)
    except KeyboardInterrupt:
        pass
    finally:
        try:
            if proc.poll() is None:
                proc.terminate()
        except Exception:
            pass

    if not found["url"]:
        say("")
        say("  隧道没有建立成功。")
        if failed["why"]:
            say("  原因线索：" + failed["why"])
        say("  可以这样处理：")
        say("   1) 换一个通道重试：python 公网访问.py --backend cloudflared")
        say("   2) 检查网络能否访问 localhost.run / trycloudflare.com")
        say("   3) 固定公网地址请用「公网访问说明.html」里的命名隧道或服务器部署方案")
    else:
        say("")
        say("  公网隧道已断开。重新运行本脚本会得到一个新的公网地址。")
    try:
        input("  按回车键退出...")
    except Exception:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
