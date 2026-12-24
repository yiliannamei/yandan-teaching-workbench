# -*- coding: utf-8 -*-
"""ASCII-only demo readiness helper for v29.0 review.

--seed  : check local service + ngrok tunnel, then POST /api/demo/seed as admin
--clear : check local service, then POST /api/demo/clear as admin

The admin code is read from data/admin_code.txt in memory and never printed.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_HEADER = {"ngrok-skip-browser-warning": "1"}
JSON_HEADER = {"Content-Type": "application/json"}


def port():
    try:
        with open(os.path.join(ROOT, "data", "port.txt"), encoding="ascii") as f:
            return int(f.read().strip())
    except Exception:
        return 5173


def get_json(url, headers=None, timeout=10):
    h = dict(headers or {})
    req = urllib.request.Request(url, headers=h)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def post_json(url, body, headers=None, timeout=20):
    h = dict(JSON_HEADER)
    h.update(headers or {})
    data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=h, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def ver_ok(v):
    try:
        parts = [int(x) for x in str(v or "").split(".")[:2]]
        return len(parts) == 2 and tuple(parts) >= (29, 0)
    except Exception:
        return False


def check_local(p):
    d = get_json("http://127.0.0.1:%d/api/health" % p)
    assert d.get("ok") and ver_ok(d.get("ver")), ("BAD_LOCAL_HEALTH", d)
    print("[OK] Local service: http://127.0.0.1:%d  ver=%s" % (p, d.get("ver")))
    return d


def check_tunnel(p):
    try:
        d = get_json("http://127.0.0.1:4040/api/tunnels", timeout=5)
    except Exception as e:
        print("[FAIL] ngrok inspect API 127.0.0.1:4040 unreachable:", e)
        return None
    tunnels = [t for t in d.get("tunnels", [])
               if t.get("proto") == "https" and str(t.get("config", {}).get("addr", "")).endswith(str(p))]
    if not tunnels:
        print("[FAIL] No https ngrok tunnel pointing to port %d" % p)
        return None
    url = tunnels[0]["public_url"]
    try:
        h = get_json(url + "/api/health", SKIP_HEADER, timeout=15)
        assert h.get("ok") and ver_ok(h.get("ver")), ("BAD_PUBLIC_HEALTH", h)
        print("[OK] Public tunnel: %s  ver=%s" % (url, h.get("ver")))
        return url
    except Exception as e:
        print("[FAIL] Public health check failed:", e)
        return None


def admin_token(p):
    path = os.path.join(ROOT, "data", "admin_code.txt")
    with open(path, encoding="utf-8") as f:
        code = f.read().strip()
    assert code, "Empty admin code"
    d = post_json("http://127.0.0.1:%d/api/auth/login" % p,
                  {"name": "\u7ba1\u7406\u5458", "pwd": code})
    assert d.get("ok") and d.get("token"), ("LOGIN_FAILED", d.get("error"))
    return d["token"]


def show_guide(url):
    print("")
    print("=== FIRST-VISIT GUIDANCE (read aloud to leaders) ===")
    if url:
        print("URL: " + url)
    print("If the ngrok warning page appears on first open, click 'Visit to continue'.")
    print("Free plan quota: 1 GB/month traffic, 20000 requests/month, resets on the 1st.")
    print("6-stop route: #/overview -> #/aiwork -> #/edustudio -> #/aidash -> #/leaderdesk -> #/moral")
    print("AI positioning: offline school-based RAG, zero API key, student data stays on site.")
    print("Metrics: 50-question self-test is regression scope; dashboard main metrics are real usage.")
    print("====================================================")


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "--seed"
    assert mode in ("--seed", "--clear"), mode
    print("=== v29.0 DEMO READY ===" if mode == "--seed" else "=== v29.0 DEMO CLEANUP ===")
    p = port()
    check_local(p)
    url = check_tunnel(p) if mode == "--seed" else None
    if mode == "--seed" and not url:
        print("[FAIL] Public tunnel is not healthy. Start the public access launcher first.")
        return 2
    tok = admin_token(p)
    endpoint = "/api/demo/seed" if mode == "--seed" else "/api/demo/clear"
    try:
        res = post_json("http://127.0.0.1:%d%s" % (p, endpoint), {}, {"X-Token": tok}, timeout=60)
    except urllib.error.HTTPError as e:
        print("[FAIL] %s -> HTTP %s" % (endpoint, e.code))
        return 3
    assert res.get("ok"), ("DEMO_API_FAILED", res)
    if mode == "--seed":
        print("[OK] Demo sample loaded: seeded_at=%s" % res.get("seeded_at"))
        print("COUNTS_BEFORE " + json.dumps(res.get("counts_before") or {}, ensure_ascii=False))
        print("COUNTS_AFTER " + json.dumps(res.get("counts_after") or {}, ensure_ascii=False))
        show_guide(url)
    else:
        print("[OK] Demo sample cleared; real baseline restored.")
        print("baseline_match=%s rows_deleted=%s kv_deleted=%s kv_restored=%s"
              % (res.get("baseline_match"), res.get("rows_deleted"),
                 res.get("kv_deleted"), res.get("kv_restored")))
        print("COUNTS_AFTER " + json.dumps(res.get("counts_after") or {}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
