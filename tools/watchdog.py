# -*- coding: utf-8 -*-
"""ASCII-only health watchdog for Yandan Workbench (v29 / v30 / v31).

Checks local /api/health (ver >= 29.0) and the ngrok tunnel on 127.0.0.1:4040.
If either is down, launches the public access launcher once (with proxy vars
cleared) and logs the event. Never prints credentials or command lines.

Usage:
  python tools/watchdog.py             # scheduled mode: may relaunch once
  python tools/watchdog.py --check     # read-only health check, never relaunches
"""
import datetime
import json
import os
import socket
import subprocess
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOG = os.path.join(ROOT, "tools", "watchdog.log")
LAST = os.path.join(ROOT, "tools", "watchdog_last_relaunch.txt")
LAUNCHER = os.path.join(ROOT, "\u516c\u7f51\u8bbf\u95ee.bat")
MIN_VER = (29, 0)
COOLDOWN_SEC = 300
PROXY_KEYS = ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY",
              "http_proxy", "https_proxy", "all_proxy")


def port():
    try:
        with open(os.path.join(ROOT, "data", "port.txt"), encoding="ascii") as f:
            return int(f.read().strip())
    except Exception:
        return 5173


def ver_ok(v):
    try:
        parts = [int(x) for x in str(v or "").split(".")[:2]]
        return len(parts) == 2 and tuple(parts) >= MIN_VER
    except Exception:
        return False


def get_json(url, timeout=6, headers=None):
    req = urllib.request.Request(url, headers=dict(headers or {}))
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def log(msg):
    line = "%s %s" % (datetime.datetime.now().isoformat(timespec="seconds"), msg)
    try:
        # Simple rotation: cap at ~1 MB (Windows has no pm2-logrotate equivalent).
        if os.path.isfile(LOG) and os.path.getsize(LOG) > 1024 * 1024:
            bak = LOG + ".1"
            if os.path.isfile(bak):
                os.remove(bak)
            os.replace(LOG, bak)
        with open(LOG, "a", encoding="ascii") as f:
            f.write(line + "\n")
    except OSError:
        pass
    print(line)


def port_open(p):
    try:
        with socket.create_connection(("127.0.0.1", p), timeout=1.5):
            return True
    except OSError:
        return False


def proxy_free_env():
    env = dict(os.environ)
    for k in PROXY_KEYS:
        env.pop(k, None)
    return env


def cooldown_ok():
    try:
        with open(LAST, encoding="ascii") as f:
            ts = float(f.read().strip())
        return (time.time() - ts) >= COOLDOWN_SEC
    except Exception:
        return True


def relaunch(reason, dry_run=False):
    if not cooldown_ok():
        log("SKIP_COOLDOWN reason=%s window=%ds" % (reason, COOLDOWN_SEC))
        return False
    if dry_run:
        log("CHECK_ONLY_WOULD_RELAUNCH reason=%s" % reason)
        return False
    try:
        with open(LAST, "w", encoding="ascii") as f:
            f.write("%.0f\n" % time.time())
    except OSError:
        pass
    log("RELAUNCH reason=%s" % reason)
    flags = 0
    if os.name == "nt":
        flags = subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.DETACHED_PROCESS
    subprocess.Popen(["cmd", "/c", LAUNCHER], cwd=ROOT,
                     env=proxy_free_env(),
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                     stderr=subprocess.DEVNULL, creationflags=flags)
    return True


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode not in ("", "--check", "--dry-run"):
        print("usage: watchdog.py [--check|--dry-run]")
        return 2
    dry = mode in ("--check", "--dry-run")
    p = port()
    local_ok = False
    try:
        d = get_json("http://127.0.0.1:%d/api/health" % p)
        local_ok = bool(d.get("ok") and ver_ok(d.get("ver")))
        if not local_ok:
            log("LOCAL_BAD_VER ver=%s" % d.get("ver"))
    except Exception as e:
        log("LOCAL_DOWN %s" % type(e).__name__)
    if not local_ok:
        busy = port_open(p)
        log("LOCAL_UNHEALTHY port=%d port_open=%s" % (p, busy))
        if busy:
            # Port is held by a foreign/unhealthy process: never blindly add a duplicate.
            log("SKIP_CONFLICT port_in_use_but_unhealthy")
            return 1
        relaunch("local_service_down", dry)
        return 1 if dry else 0
    tunnel_ok = False
    try:
        d = get_json("http://127.0.0.1:4040/api/tunnels", timeout=5)
        tunnel_ok = any(
            t.get("proto") == "https" and str(t.get("config", {}).get("addr", "")).endswith(str(p))
            for t in d.get("tunnels", [])
        )
    except Exception as e:
        log("TUNNEL_INSPECT_DOWN %s" % type(e).__name__)
    if not tunnel_ok:
        relaunch("ngrok_tunnel_down", dry)
        return 1 if dry else 0
    log("OK local=%d tunnel=https check_only=%s" % (p, dry))
    return 0


if __name__ == "__main__":
    sys.exit(main())
