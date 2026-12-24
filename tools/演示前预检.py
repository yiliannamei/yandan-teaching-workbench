# -*- coding: utf-8 -*-
"""Read-only pre-demo health check for Yandan School Workbench (v29 / v30 / v31).

Never modifies data, starts/stops processes, or prints any password / token.
"""
import json
import os
import shutil
import socket
import sqlite3
import sys
import urllib.error
import urllib.request

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_HEADER = {"ngrok-skip-browser-warning": "1"}
PROXY_KEYS = ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY",
              "http_proxy", "https_proxy", "all_proxy")
LAN_IP = "10.130.50.92"
MIN_VER = (29, 0)

results = []


def mark(state, name, detail):
    results.append((state, name, detail))
    print("[%s] %s: %s" % (state, name, detail))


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


def get_json(url, headers=None, timeout=8):
    req = urllib.request.Request(url, headers=dict(headers or {}))
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def get_raw(url, headers=None, timeout=8):
    req = urllib.request.Request(url, headers=dict(headers or {}))
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read().decode("utf-8", "replace")


def check_local(p):
    try:
        d = get_json("http://127.0.0.1:%d/api/health" % p, timeout=6)
        ok = bool(d.get("ok") and ver_ok(d.get("ver")))
        h = d.get("health") or {}
        info = ("ver=%s status=%s schemaVer=%s dbMB=%s"
                % (d.get("ver"), d.get("status"), h.get("schemaVer"), h.get("dbMB")))
        mark("OK" if ok else "FAIL", "5173 local service",
             "http://127.0.0.1:%d/api/health  %s" % (p, info))
        return ok
    except Exception as e:
        mark("FAIL", "5173 local service", "unreachable (%s)" % type(e).__name__)
        return False


def check_lan(p):
    try:
        d = get_json("http://%s:%d/api/ping" % (LAN_IP, p), timeout=6)
        ok = bool(d.get("ok") and d.get("mode") == "server")
        mark("OK" if ok else "WARN", "LAN address",
             "http://%s:%d  reachable, ver=%s, mode=%s"
             % (LAN_IP, p, d.get("version"), d.get("mode")))
    except Exception as e:
        mark("WARN", "LAN address",
             "http://%s:%d not reachable from this host (%s); check campus network / firewall"
             % (LAN_IP, p, type(e).__name__))
    try:
        s = socket.gethostbyname(socket.gethostname())
        mark("INFO", "Host IPv4", s)
    except Exception:
        pass


def check_tunnel(p):
    try:
        d = get_json("http://127.0.0.1:4040/api/tunnels", timeout=5)
    except Exception as e:
        mark("FAIL", "ngrok inspect API", "127.0.0.1:4040 unreachable (%s)" % type(e).__name__)
        return None
    tunnels = [t for t in d.get("tunnels", [])
               if t.get("proto") == "https"
               and str(t.get("config", {}).get("addr", "")).endswith(str(p))]
    if not tunnels:
        mark("FAIL", "ngrok tunnel", "no https tunnel pointing to port %d" % p)
        return None
    url = tunnels[0].get("public_url") or ""
    mark("OK", "ngrok tunnel", "%s -> 127.0.0.1:%d" % (url, p))
    try:
        h = get_json(url + "/api/health", SKIP_HEADER, timeout=12)
        ok = bool(h.get("ok") and ver_ok(h.get("ver")))
        mark("OK" if ok else "FAIL", "Public health",
             "%s/api/health  ver=%s status=%s"
             % (url, h.get("ver"), h.get("status")))
    except Exception as e:
        mark("FAIL", "Public health", "request failed (%s)" % type(e).__name__)
    # Probe the raw first-visit behavior (no skip header). Never print page body.
    try:
        code, body = get_raw(url + "/", timeout=12)
        is_app = ("\u71d5\u4e39" in body or "Yandan" in body)
        warning = ("ERR_NGROK_6024" in body or "Visit Site" in body
                   or ("ngrok-skip-browser-warning" in body and not is_app)
                   or code in (403, 404, 451))
        if warning:
            mark("INFO", "ERR_NGROK_6024 warning",
                 "ngrok interstitial detected (HTTP %s); click 'Visit to continue' / "
                 "'Visit Site' to store the 7-day cookie" % code)
        else:
            mark("OK", "ERR_NGROK_6024 warning",
                 "no interstitial on this probe (HTTP %s); a first browser visit on a new "
                 "device can still show the ngrok warning - click 'Visit to continue' for "
                 "the 7-day cookie" % code)
    except Exception as e:
        mark("WARN", "ERR_NGROK_6024 warning", "probe failed (%s)" % type(e).__name__)
    return url


def check_proxy():
    set_keys = [k for k in PROXY_KEYS if (os.environ.get(k) or "").strip()]
    if set_keys:
        mark("WARN", "Proxy env vars",
             "set: %s (values masked); may trigger ERR_NGROK_9009 - clear them before launching"
             % ", ".join(set_keys))
    else:
        mark("OK", "Proxy env vars", "none (no ERR_NGROK_9009 risk in this process)")


def check_disk():
    try:
        u = shutil.disk_usage(ROOT)
        free_mb = u.free / (1024.0 * 1024.0)
        total_mb = u.total / (1024.0 * 1024.0)
        state = "OK" if free_mb >= 1024 else ("WARN" if free_mb >= 200 else "FAIL")
        mark(state, "Disk free space", "%.1f MB free / %.1f MB total" % (free_mb, total_mb))
    except Exception as e:
        mark("WARN", "Disk free space", "unavailable (%s)" % type(e).__name__)


def check_db():
    db = os.path.join(ROOT, "data", "workbench.db")
    if not os.path.isfile(db):
        mark("FAIL", "Database integrity", "not found: data/workbench.db")
        return
    size_mb = os.path.getsize(db) / (1024.0 * 1024.0)
    wal = db + "-wal"
    wal_mb = (os.path.getsize(wal) / (1024.0 * 1024.0)) if os.path.isfile(wal) else 0.0
    try:
        # Strictly read-only URI: no WAL mode switch, no writes.
        uri = "file:%s?mode=ro" % db.replace("\\", "/")
        c = sqlite3.connect(uri, uri=True, timeout=5)
        try:
            qc = c.execute("PRAGMA quick_check").fetchone()[0]
            counts = {}
            for name in ("users", "posts", "replies", "audit"):
                try:
                    counts[name] = c.execute("SELECT COUNT(*) FROM %s" % name).fetchone()[0]
                except sqlite3.Error:
                    counts[name] = "n/a"
            ok = str(qc).lower() == "ok"
            mark("OK" if ok else "FAIL", "Database integrity",
                 "quick_check=%s size=%.2fMB wal=%.2fMB rows=%s"
                 % (qc, size_mb, wal_mb, json.dumps(counts, ensure_ascii=False)))
        finally:
            c.close()
    except Exception as e:
        mark("FAIL", "Database integrity", "read-only open failed (%s: %s)"
             % (type(e).__name__, str(e)[:120]))


def check_demo_status(p):
    code_path = os.path.join(ROOT, "data", "admin_code.txt")
    if not os.path.isfile(code_path):
        mark("WARN", "Demo sample switch", "admin code file missing; status unknown")
        return
    try:
        with open(code_path, encoding="utf-8") as f:
            secret = f.read().strip()
        if not secret:
            raise ValueError("empty admin code")
        login = json.dumps({"name": "\u7ba1\u7406\u5458", "pwd": secret}).encode("utf-8")
        req = urllib.request.Request(
            "http://127.0.0.1:%d/api/auth/login" % p, data=login,
            headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=8) as r:
            tok = json.loads(r.read().decode("utf-8", "replace")).get("token") or ""
        if not tok:
            raise ValueError("login did not return a token")
        d = get_json("http://127.0.0.1:%d/api/demo/status" % p,
                     {"X-Token": tok}, timeout=8)
        enabled = bool(d.get("enabled"))
        mark("INFO", "Demo sample switch",
             "enabled=%s seeded_at=%s (run '领导演示一键就绪.bat' before demo, "
             "'领导演示结束清理.bat' after)" % (enabled, d.get("seeded_at") or "-"))
    except Exception as e:
        mark("WARN", "Demo sample switch", "status query failed (%s)" % type(e).__name__)


def guide(p, url):
    print("")
    print("=== ONE-CLICK OPEN ADDRESSES ===")
    print("Local : http://127.0.0.1:%d" % p)
    print("Campus: http://%s:%d   (zero-warning fixed address, campus LAN only)" % (LAN_IP, p))
    if url:
        print("Public: %s   (7-day cookie after first warning page)" % url)
    print("")
    print("=== 1-MINUTE PRE-DEMO STEPS ===")
    print("1. Run tools/演示前预检.bat (this script); all core items must be [OK].")
    print("2. Run tools/领导演示一键就绪.bat once to load tagged demo samples.")
    print("3. Open the campus address above in Edge; if using the public address,")
    print("   click 'Visit to continue' once so the 7-day warning cookie is stored.")
    print("4. After the demo, run tools/领导演示结束清理.bat to restore the real baseline.")
    print("")
    print("=== LAUNCHERS ===")
    print("Autostart/watchdog setup: tools/安装开机自启与看门狗.bat  (/uninstall to remove)")
    print("Public access launcher  : 公网访问.bat  (--check for offline self-check)")
    print("================================")


def main():
    print("=== Yandan Workbench v31 - READ-ONLY PRE-DEMO CHECK ===")
    p = port()
    check_proxy()
    check_local(p)
    check_lan(p)
    url = check_tunnel(p)
    check_disk()
    check_db()
    check_demo_status(p)
    fails = sum(1 for s, _, _ in results if s == "FAIL")
    warns = sum(1 for s, _, _ in results if s == "WARN")
    oks = sum(1 for s, _, _ in results if s == "OK")
    print("")
    print("SUMMARY: %d OK / %d WARN / %d FAIL" % (oks, warns, fails))
    guide(p, url)
    return 0 if fails == 0 else 2


if __name__ == "__main__":
    sys.exit(main())
