# -*- coding: utf-8 -*-
"""ASCII-only health watchdog for v29.0 (optional, never auto-installed).

Checks local /api/health (ver=29.0) and ngrok tunnel on 127.0.0.1:4040.
If either is down, launches the public access launcher once and logs the event.
Run manually or register via the optional autostart setup .bat.
"""
import datetime
import json
import os
import subprocess
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOG = os.path.join(ROOT, "tools", "watchdog.log")
LAUNCHER = os.path.join(ROOT, "\u516c\u7f51\u8bbf\u95ee.bat")


def port():
    try:
        with open(os.path.join(ROOT, "data", "port.txt"), encoding="ascii") as f:
            return int(f.read().strip())
    except Exception:
        return 5173


def get_json(url, timeout=6):
    with urllib.request.urlopen(url, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def log(msg):
    line = "%s %s" % (datetime.datetime.now().isoformat(timespec="seconds"), msg)
    with open(LOG, "a", encoding="ascii") as f:
        f.write(line + "\n")
    print(line)


def relaunch(reason):
    log("RELAUNCH reason=%s" % reason)
    flags = 0
    if os.name == "nt":
        flags = subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.DETACHED_PROCESS
    subprocess.Popen(["cmd", "/c", LAUNCHER], cwd=ROOT,
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                     stderr=subprocess.DEVNULL, creationflags=flags)


def main():
    p = port()
    local_ok = False
    try:
        d = get_json("http://127.0.0.1:%d/api/health" % p)
        local_ok = bool(d.get("ok") and d.get("ver") == "29.0")
    except Exception as e:
        log("LOCAL_DOWN " + type(e).__name__)
    if not local_ok:
        relaunch("local_service_down")
        return 0
    tunnel_ok = False
    try:
        d = get_json("http://127.0.0.1:4040/api/tunnels", timeout=5)
        tunnel_ok = any(
            t.get("proto") == "https" and str(t.get("config", {}).get("addr", "")).endswith(str(p))
            for t in d.get("tunnels", [])
        )
    except Exception as e:
        log("TUNNEL_INSPECT_DOWN " + type(e).__name__)
    if not tunnel_ok:
        relaunch("ngrok_tunnel_down")
        return 0
    log("OK local=%d tunnel=https" % p)
    return 0


if __name__ == "__main__":
    sys.exit(main())
