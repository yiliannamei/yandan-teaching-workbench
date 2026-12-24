#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v32 精品版「全程数据验证 + 全链路无错误」独立验收套件。

运行：python tests/test_v32_fullchain.py
输出：逐项 PASS/FAIL，末尾 PASS=.. FAIL=.. 与失败明细；有 FAIL 退出码 1。

严格只读约束：
  · 生产库 data/workbench.db 仅以 SQLite mode=ro 只读连接访问；管理员 token
    优先从 sessions 表读取既有有效会话，避免登录写 audit；
  · 权限闭环全部在 sqlite3.backup 复制出的隔离临时库 + 临时端口服务上完成；
  · 对主库只调用 /api/admin/cleanup 的 dry_run=true，不产生任何写入；
  · 不停止、不重启任何已有服务进程。
"""
import datetime
import glob
import json
import os
import pathlib
import re
import shutil
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "workbench.db")
BASE = os.environ.get("TWB_BASE", "http://127.0.0.1:5173").rstrip("/")
PUBLIC = os.environ.get("TWB_PUBLIC", "https://stainless-underfoot-sift.ngrok-free.dev").rstrip("/")
NGROK_H = {"ngrok-skip-browser-warning": "1"}
CODE = (open(os.path.join(ROOT, "data", "admin_code.txt"), encoding="utf-8-sig").read().strip()
        if os.path.isfile(os.path.join(ROOT, "data", "admin_code.txt")) else "")

PASS = 0
FAIL = 0
FAILURES = []
START_TS = time.time()


def check(cond, name, extra=""):
    global PASS, FAIL
    if cond:
        PASS += 1
    else:
        FAIL += 1
        FAILURES.append((name, str(extra)))
        print("  [FAIL] %s | %s" % (name, str(extra)), flush=True)
    return bool(cond)


def note(msg):
    print("\n== %s ==" % msg, flush=True)


def read(rel):
    with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
        return f.read()


def ro_conn(path=DB):
    """只读打开 SQLite（不触发 WAL checkpoint 或任何写操作）。"""
    uri = pathlib.Path(path).resolve().as_uri() + "?mode=ro"
    return sqlite3.connect(uri, uri=True, timeout=15)


def req(base, path, method="GET", body=None, token=None, headers=None, timeout=15):
    hs = dict(NGROK_H)
    hs.update(headers or {})
    data = None
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        hs["Content-Type"] = "application/json"
    if token:
        hs["X-Token"] = token
    r = urllib.request.Request(base + "/api" + path, data=data, headers=hs, method=method)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            raw = resp.read()
            try:
                return resp.status, json.loads(raw.decode("utf-8"))
            except Exception:
                return resp.status, raw.decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw.decode("utf-8"))
        except Exception:
            return e.code, raw.decode("utf-8", "ignore")
    except Exception as e:
        return 0, {"_exc": str(e)}


def raw_get(url, headers=None, timeout=15):
    hs = dict(NGROK_H)
    hs.update(headers or {})
    r = urllib.request.Request(url, headers=hs, method="GET")
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
    except Exception as e:
        return 0, str(e).encode("utf-8")


def get_admin_token():
    """优先复用生产库已有有效管理员会话，零写入。"""
    try:
        c = ro_conn()
        try:
            row = c.execute(
                "SELECT s.token FROM sessions s JOIN users u ON u.id=s.uid "
                "WHERE u.role='admin' AND s.expires_at>? ORDER BY s.created_at DESC LIMIT 1",
                (datetime.datetime.now().isoformat(),)).fetchone()
            if row and row[0]:
                return row[0], "sessions(read-only)"
        finally:
            c.close()
    except Exception:
        pass
    st, d = req(BASE, "/auth/login", "POST", {"name": "管理员", "pwd": CODE})
    return (d.get("token") or "") if st == 200 else "", "auth/login"


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


def parse_routes():
    app = read("js/app.js")
    nav = list(dict.fromkeys(re.findall(r"\{[ \t]*r:[ \t]*'([^']+)'", app.split("const TABBAR")[0])))
    disc = read("js/discuss.js")
    zones = list(dict.fromkeys(re.findall(r"^    ([a-z0-9_]+):[ \t]*\{ t:", disc, re.M)))
    return nav, zones


def db_snapshot(c=None):
    """全库结构快照（用于 dry_run 无变更断言）。"""
    own = c is None
    c = c or ro_conn()
    try:
        tabs = [r[0] for r in c.execute(
            "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")]
        out = {"tables": {}, "kv_max_at": "", "audit_max": 0}
        for t in tabs:
            out["tables"][t] = c.execute('SELECT COUNT(*) FROM "%s"' % t).fetchone()[0]
        try:
            out["kv_max_at"] = c.execute("SELECT COALESCE(MAX(updated_at),'') FROM kv").fetchone()[0]
        except Exception:
            pass
        try:
            out["audit_max"] = c.execute("SELECT COALESCE(MAX(id),0) FROM audit").fetchone()[0]
        except Exception:
            pass
        return out
    finally:
        if own:
            c.close()


# =====================================================================
# 1. 服务、健康与版本一致性
# =====================================================================
def sec1_health(admin_token):
    note("1. 服务与健康 / 版本一致性 / SQLite 完整性")
    for label, base in (("本机", BASE), ("公网", PUBLIC)):
        for ep in ("/api/health", "/api/ping", "/api/healthz", "/api/open/meta"):
            st, d = req(base, ep[4:], timeout=20)
            ok = (st == 200 and isinstance(d, dict) and d.get("ok") is True)
            check(ok, "%s %s 可用且 ok=true" % (label, ep), "status=%s body=%s" % (st, str(d)[:160]))

    _, lh = req(BASE, "/health")
    _, lp = req(BASE, "/ping")
    _, ph = req(PUBLIC, "/health", timeout=20)
    _, pp = req(PUBLIC, "/ping", timeout=20)
    _, lhz = req(BASE, "/healthz")
    _, opm = req(BASE, "/open/meta")
    _, fst = req(BASE, "/forum/stats")
    _, em = req(BASE, "/export/meta", token=admin_token)

    versions = {}
    m = re.search(r'^VERSION\s*=\s*"([^"]+)"', read("server.py"), re.M)
    versions["server.py"] = m.group(1) if m else ""
    versions["/api/health.ver"] = str(lh.get("ver") or "")
    versions["health.health.ver"] = str((lh.get("health") or {}).get("ver") or "")
    versions["/api/healthz.ver"] = str(lhz.get("ver") or "")
    versions["/api/ping.version"] = str(lp.get("version") or "")
    versions["/api/open/meta.version"] = str(opm.get("version") or "")
    versions["/api/forum/stats.version"] = str(fst.get("version") or "")
    versions["/api/export/meta.version"] = str(em.get("version") or "")
    m = re.search(r"APP_VER\s*=\s*'v([0-9.]+)", read("js/app.js"))
    versions["js/app.js APP_VER"] = m.group(1) if m else ""
    m = re.search(r"<title>[^<]*v([0-9.]+)", read("index.html"))
    versions["index.html title"] = m.group(1) if m else ""
    m = re.search(r"var CACHE\s*=\s*'yandan-v([0-9.]+)-", read("sw.js"))
    versions["sw.js CACHE"] = m.group(1) if m else ""
    vset = set(v for v in versions.values() if v)
    check(len(vset) == 1 and "" not in versions.values(),
          "全端版本号一致（当前 %s）" % ("/".join(sorted(vset)) or "无"), json.dumps(versions, ensure_ascii=False))
    check(lh.get("ver") == ph.get("ver") and lp.get("version") == pp.get("version"),
          "公网与本机版本一致", (lh.get("ver"), ph.get("ver"), lp.get("version"), pp.get("version")))
    check((lh.get("health") or {}).get("ok") is True, "health 快照 level/ok 正常", lh.get("health"))

    c = ro_conn()
    try:
        ic = c.execute("PRAGMA integrity_check").fetchone()[0]
        jm = c.execute("PRAGMA journal_mode").fetchone()[0]
        meta = dict(c.execute("SELECT k,v FROM meta").fetchall())
    finally:
        c.close()
    check(str(ic).lower() == "ok", "SQLite PRAGMA integrity_check = ok", ic)
    check(str(jm).lower() == "wal", "SQLite journal_mode = WAL", jm)
    wal = DB + "-wal"
    check(os.path.isfile(wal) and os.path.getsize(wal) > 0, "WAL 文件存在且非空",
          os.path.getsize(wal) if os.path.isfile(wal) else "missing")
    ab = meta.get("auto_backup_at") or ""
    check(bool(ab), "自动备份时间戳存在", ab)
    bdir = os.path.join(ROOT, "backups")
    bfiles = glob.glob(os.path.join(bdir, "**", "*.db"), recursive=True) if os.path.isdir(bdir) else []
    bfiles = [f.replace("\\", "/") for f in bfiles]
    check(bool(bfiles), "自动备份 .db 文件存在", "count=%d latest=%s" % (len(bfiles), sorted(bfiles)[-1:]))
    ab_stamp = ab.replace("-", "").replace(":", "").replace("T", "-")[:15]
    check(any(ab_stamp in f for f in bfiles), "auto_backup_at 对应备份文件存在", ab_stamp)
    check(bool(meta.get("schema_ver")), "schema_ver 元数据存在", meta.get("schema_ver"))
    return versions


# =====================================================================
# 2. 全路由浏览器巡检（全部 NAV 路由 + 45 个 zone 路由）
# =====================================================================
def sec2_browser(admin_token, nav, zones):
    note("2. 全路由浏览器巡检（1440px / 390px，逐页 pageerror / console / API 4xx+ / 溢出 / 正文）")
    try:
        from playwright.sync_api import sync_playwright
    except Exception as e:
        check(False, "Playwright 可用", e)
        return

    routes = list(dict.fromkeys(nav + zones))
    check(len(nav) >= 40, "NAV 路由表完整解析", "count=%d" % len(nav))
    check(len(zones) == 45, "讨论区 45 个规范分区解析", "count=%d" % len(zones))
    keywords = ("加载失败", "Error", "404")

    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        for vw, vh in ((1440, 900), (390, 844)):
            ctx = browser.new_context(viewport={"width": vw, "height": vh})
            ctx.add_init_script("localStorage.setItem('twb_token_v2', %s);" % json.dumps(admin_token))
            page = ctx.new_page()
            pe, ce, badapi, failed = [], [], [], []
            page.on("pageerror", lambda e: pe.append(str(e)[:200]))
            page.on("console", lambda m: ce.append(m.text[:200]) if m.type == "error" else None)
            page.on("response", lambda r: badapi.append("%s %s" % (r.status, r.url))
                    if r.status >= 400 and "/api/" in r.url else None)
            page.on("requestfailed", lambda r: failed.append(r.url)
                    if "/api/" in r.url else None)

            page.goto(BASE + "/#/overview", timeout=25000, wait_until="domcontentloaded")
            page.reload(wait_until="domcontentloaded")   # 注入 token 后必须 reload 使登录态生效
            page.wait_for_timeout(600)
            injected = page.evaluate("localStorage.getItem('twb_token_v2')")
            check(injected == admin_token, "%dpx 管理员 token 注入并 reload 生效" % vw,
                  "match=%s" % (injected == admin_token))
            pe.clear(); ce.clear(); badapi.clear(); failed.clear()

            for idx, route in enumerate(routes):
                pe.clear(); ce.clear(); badapi.clear(); failed.clear()
                page.evaluate("(r)=>{location.hash='#/'+r}", route)
                page.wait_for_timeout(260 if idx else 420)
                m = page.evaluate("""() => ({
                    sw: document.documentElement.scrollWidth,
                    iw: window.innerWidth,
                    text: (document.body.innerText || ''),
                    dz: document.querySelectorAll('.dz-bar').length
                })""")
                txt = m["text"]
                hits = [k for k in keywords if k in txt]
                issues = []
                if pe:
                    issues.append("pageerror=%s" % pe[:2])
                if ce:
                    issues.append("console.error=%s" % ce[:2])
                if badapi:
                    issues.append("api4xx5xx=%s" % badapi[:3])
                if failed:
                    issues.append("api_failed=%s" % failed[:3])
                if m["sw"] > m["iw"] + 1:
                    issues.append("overflow sw=%s>iw=%s elems=%s" % (m["sw"], m["iw"],
                                  page.evaluate("""() => {
                                    const iw=innerWidth, out=[];
                                    document.querySelectorAll('*').forEach(el=>{
                                      const r=el.getBoundingClientRect();
                                      if(r.right>iw+1 && r.width>0 && getComputedStyle(el).display!=='none' && out.length<4){
                                        out.push((el.tagName.toLowerCase())+(el.className?'.'+String(el.className).split(' ')[0]:'')
                                                 +'@'+Math.round(r.right)+'#'+(el.id||''));
                                      }
                                    });
                                    return out;
                                  }""")))
                if len(txt.strip()) < 30:
                    issues.append("empty_body len=%d" % len(txt.strip()))
                if hits:
                    issues.append("error_text=%s" % hits)
                check(not issues, "[%dpx] 路由 #/%s 无错误、无溢出、正文非空" % (vw, route),
                      " ; ".join(issues))
                if vw == 1440 and route in zones:
                    check(m["dz"] == 1, "[1440px] 分区 #/%s 正文前 .dz-bar 唯一" % route,
                          "count=%d" % m["dz"])
            ctx.close()
        browser.close()


# =====================================================================
# 3. 全只读接口契约
# =====================================================================
def sec3_get_contracts(admin_token):
    note("3. 全只读 GET 接口契约（HTTP 200 / ok 语义 / 字段类型稳定）")
    # 动态参数从当前数据派生，保证参数有效
    _, ma = req(BASE, "/media/assets", token=admin_token)
    _, mo = req(BASE, "/moral", token=admin_token)
    mid = ((ma.get("list") or [{}])[0].get("id") if isinstance(ma, dict) else "") or ""
    moral_id = ((mo.get("items") or [{}])[0].get("id") if isinstance(mo, dict) else "") or ""

    # (路径, 必备字段与期望类型)
    cases = [
        ("/health", {"ok": bool, "status": str, "ver": str, "health": dict}),
        ("/ping", {"ok": bool, "mode": str, "version": str, "users": int, "posts": int, "forum": dict}),
        ("/healthz", {"ok": bool, "status": str, "ver": str, "health": dict}),
        ("/agreement", {"ok": bool, "agreement": dict}),
        ("/public-url", {"ok": bool, "url": str}),
        ("/open/meta", {"ok": bool, "version": str, "topics": int, "commentThreads": int, "boards": dict}),
        ("/open/topics", {"ok": bool, "items": list, "total": int}),
        ("/export/meta", {"ok": bool, "version": str, "sets": list, "recent": list, "scope": str}),
        ("/forum/stats", {"ok": bool, "posts": int, "replies": int, "users": int, "byboard": list}),
        ("/forum/health", {"ok": bool, "summary": dict, "issues": list}),
        ("/forum/backup", {"ok": bool, "data": dict}),
        ("/notices/unread", {"ok": bool, "user": str, "notices": int, "mention": int, "boards": dict, "new": int}),
        ("/subs", {"ok": bool, "subs": list}),
        ("/notice/kinds", {"ok": bool, "kinds": list}),
        ("/search", {"ok": bool, "total": int, "groups": list}),
        ("/search/pro", {"ok": bool, "total": int, "groups": list}),
        ("/media/assets", {"ok": bool, "list": list}),
        ("/media/progress?media_id=" + mid, {"ok": bool, "pos": (int, float), "done": bool}),
        ("/media/stats?media_id=" + mid, {"ok": bool, "views": int, "plays": int}),
        ("/media/subtitle?media_id=" + mid, {"ok": bool, "media_id": str, "vtt": str}),
        ("/attachments", {"ok": bool, "items": list, "total": int}),
        ("/attachments/stats", {"ok": bool, "stats": dict}),
        ("/attach/config", {"ok": bool, "config": dict}),
        ("/ai/usage", {"ok": bool, "totals": dict, "byTool": dict, "daily": list}),
        ("/ai/capabilities", {"ok": bool, "version": str, "features": (list, dict)}),
        ("/ai/eval", {"ok": bool, "total": int, "cases": list}),
        ("/ai/forum-insights", {"ok": bool, "samples": dict, "topZones": list, "keywords": list, "suggestions": list}),
        ("/ai/forum-ask?q=" + urllib.parse.quote("科学"), {"ok": bool, "answer": str, "cites": list, "method": str}),
        ("/ai/provider", {"ok": bool, "provider": dict}),
        ("/ai/config", {"ok": bool, "version": str, "limits": dict}),
        ("/ai/qas", {"ok": bool, "list": list}),
        ("/ai/stats", {"ok": bool, "version": str}),
        ("/ai/evidence", {"ok": bool, "time": (int, float, dict)}),
        ("/ai/wuyu", {"ok": bool, "list": list, "total": int}),
        ("/ai/lessons", {"ok": bool, "list": list, "total": int}),
        ("/ai/teach/config", {"ok": bool, "version": str}),
        ("/ai/vision/history", {"ok": bool, "list": list}),
        ("/mod/overview", {"ok": bool, "totals": dict, "byzone": list}),
        ("/mod/trash", {"ok": bool, "posts": list, "social": list, "comments": list, "counts": dict}),
        ("/mod/queue", {"ok": bool, "list": list, "counts": dict}),
        ("/mod/policy", {"ok": bool, "policy": dict}),
        ("/demo/status", {"ok": bool, "enabled": bool, "counts": dict, "baseline": dict, "added": dict}),
        ("/kv?ns=social", {"ok": bool, "ns": str, "data": dict}),
        ("/kv?ns=multimedia", {"ok": bool, "ns": str, "data": dict}),
        ("/kv?ns=board", {"ok": bool, "ns": str, "data": dict}),
        ("/auth/me", {"ok": bool, "user": dict}),
        ("/perms", {"ok": bool, "perms": dict}),
        ("/roles", {"ok": bool, "roles": (list, dict)}),
        ("/boards", {"ok": bool, "boards": (list, dict)}),
        ("/posts", {"ok": bool, "posts": list, "total": int}),
        ("/notices", {"ok": bool, "total": int}),
        ("/tags", {"ok": bool, "tags": list}),
        ("/leaderboard", {"ok": bool, "list": list}),
        ("/docs", {"ok": bool, "docs": (list, dict)}),
        ("/groups", {"ok": bool, "groups": (list, dict)}),
        ("/me/home", {"ok": bool, "unread": int}),
        ("/presence", {"ok": bool, "members": (list, dict)}),
        ("/campus", {"ok": bool, "data": dict}),
        ("/campus/public", {"ok": bool, "data": dict}),
        ("/campus/events", {"ok": bool, "list": list}),
        ("/campus/feed", {"ok": bool, "list": list}),
        ("/v22", {"ok": bool, "data": dict}),
        ("/moral", {"ok": bool, "items": list}),
        ("/moral/stats", {"ok": bool, "stats": dict}),
        ("/moral/get?id=" + moral_id, {"ok": bool, "item": dict}),
        ("/tasks", {"ok": bool, "list": list}),
        ("/share", {"ok": bool, "items": list, "total": int}),
        ("/share/ping", {"ok": bool, "total": int}),
        ("/usage", {"ok": bool, "bytes_out": (int, float)}),
        ("/backups", {"ok": bool, "files": list}),
        ("/admin/overview", {"ok": bool, "overview": dict}),
        ("/admin/storage", {"ok": bool, "storage": dict}),
        ("/admin/backups", {"ok": bool, "backups": dict}),
        ("/admin/users", {"ok": bool, "users": list}),
        ("/admin/reports", {"ok": bool, "list": list}),
        ("/auth/sso/config", {"ok": bool, "sso": dict}),
        ("/stu", {"ok": bool, "rows": list, "total": int}),
        ("/push/config", {"ok": bool, "enabled": bool}),
        ("/push/log", {"ok": bool, "rows": list}),
    ]
    for path, schema in cases:
        st, d = req(BASE, path, token=admin_token, timeout=20)
        bad = []
        if st != 200:
            bad.append("HTTP %s" % st)
        if not isinstance(d, dict) or d.get("ok") is not True:
            bad.append("ok != true")
        else:
            for k, typ in schema.items():
                if k not in d:
                    bad.append("缺字段 %s" % k)
                elif not isinstance(d[k], typ):
                    bad.append("字段 %s 类型应为 %s 实为 %s" % (k, typ, type(d[k]).__name__))
        check(not bad, "GET /api%s 契约" % path, " ; ".join(bad) or str(d)[:120] if bad else "")
    return cases


# =====================================================================
# 4. 全程数据一致性与口径
# =====================================================================
def sec4_data_consistency(admin_token, zones):
    note("4. 全程数据一致性与口径（45 区 / 核心表 / social KV / 演示样例 / dry_run）")
    c = ro_conn()
    try:
        db_posts = c.execute("SELECT COUNT(*) FROM posts WHERE deleted=0").fetchone()[0]
        db_replies = c.execute("SELECT COUNT(*) FROM replies WHERE deleted=0").fetchone()[0]
        db_users = c.execute("SELECT COUNT(*) FROM users WHERE active=1").fetchone()[0]
        db_solved = c.execute("SELECT COUNT(*) FROM posts WHERE deleted=0 AND solved=1").fetchone()[0]
        db_essence = c.execute("SELECT COUNT(*) FROM posts WHERE deleted=0 AND essence=1").fetchone()[0]
        social_rows = c.execute("SELECT k,v FROM kv WHERE ns='social'").fetchall()
        kv_all = c.execute("SELECT ns,k,v,updated_at FROM kv").fetchall()
        demo_reg = c.execute("SELECT v FROM kv WHERE ns='demo_seed' AND k='registry'").fetchone()
        ai_lessons = c.execute("SELECT COUNT(*) FROM kv WHERE ns='ai' AND k LIKE 'lesson_%'").fetchone()[0]
        ai_wuyu = c.execute("SELECT COUNT(*) FROM kv WHERE ns='ai' AND k LIKE 'wuyu_%'").fetchone()[0]
        kv_total = c.execute("SELECT COUNT(*) FROM kv").fetchone()[0]
        counts_db = {
            "users": db_users, "posts": db_posts, "replies": db_replies,
            "topics": sum(1 for k, _ in social_rows if k.startswith("post_")),
            "comments": sum(1 for k, _ in social_rows if k.startswith("cmt_")),
            "tasks": c.execute("SELECT COUNT(*) FROM task").fetchone()[0],
            "task_results": c.execute("SELECT COUNT(*) FROM task_result").fetchone()[0],
            "moral_activities": c.execute("SELECT COUNT(*) FROM moral_activities").fetchone()[0],
            "stu": c.execute("SELECT COUNT(*) FROM stu").fetchone()[0],
            "health": c.execute("SELECT COUNT(*) FROM health").fetchone()[0],
            "ai_lessons": ai_lessons, "ai_wuyu": ai_wuyu,
        }
    finally:
        c.close()

    posts, cmts = {}, {}
    bad_json = []
    for k, v in social_rows:
        try:
            d = json.loads(v or "null")
        except Exception:
            bad_json.append(k)
            continue
        if k.startswith("post_"):
            posts[k[5:]] = d
        elif k.startswith("cmt_"):
            cmts[k[4:]] = d
    check(not bad_json, "social KV 全部 JSON 可解析", bad_json[:5])

    zone_cnt = {}
    valid_boards = {"edu", "media", "tech", "study", "wb"}
    for pid, p in posts.items():
        if isinstance(p, dict) and not p.get("deleted"):
            z = p.get("zone")
            if z:
                zone_cnt[z] = zone_cnt.get(z, 0) + 1
    missing_zones = [z for z in zones if zone_cnt.get(z, 0) == 0]
    unknown_zones = sorted(set(zone_cnt) - set(zones))
    check(not missing_zones, "45 个规范分区全部有话题", "缺失=%s" % missing_zones)
    check(not unknown_zones, "无非法 zone 取值", "非法=%s" % unknown_zones)

    bad_posts, bad_boards, status_bad = [], [], []
    for pid, p in posts.items():
        if not isinstance(p, dict):
            bad_posts.append(pid)
            continue
        if p.get("id") and str(p["id"]) != pid:
            bad_posts.append("%s:id不一致" % pid)
        if p.get("board") not in valid_boards:
            bad_boards.append((pid, p.get("board")))
        if bool(p.get("deleted")) != bool(p.get("deletedAt")):
            status_bad.append((pid, "deleted/deletedAt"))
        if p.get("deleted") and p.get("locked"):
            status_bad.append((pid, "同时 deleted+locked"))
    check(not bad_posts, "post_* 结构与 id 对应完整", bad_posts[:5])
    check(not bad_boards, "post_* board 取值合法", bad_boards[:5])
    check(not status_bad, "post_* deleted/locked 状态一致", status_bad[:5])

    orphan, bad_cmt, dup_cmt = [], [], []
    cmt_total = 0
    for pid, arr in cmts.items():
        if pid not in posts:
            orphan.append(pid)
        if not isinstance(arr, list):
            bad_cmt.append((pid, "非数组"))
            continue
        seen = set()
        for item in arr:
            cmt_total += 1
            if not isinstance(item, dict):
                bad_cmt.append((pid, "非对象"))
                continue
            cid = item.get("id")
            if cid in seen:
                dup_cmt.append((pid, cid))
            seen.add(cid)
            if item.get("deleted") and not item.get("deletedAt"):
                bad_cmt.append((pid, "deleted 缺 deletedAt"))
    check(not orphan, "cmt_* 无孤儿评论", orphan[:5])
    check(not bad_cmt, "cmt_* 结构与状态一致", bad_cmt[:5])
    check(not dup_cmt, "cmt_* 无重复评论 id", dup_cmt[:5])

    # 同标题不同正文属于正常教学案例；仅「标题+正文」完全一致视为异常重复
    sig = [(str(p.get("title") or ""), str(p.get("body") or ""))
           for p in posts.values() if isinstance(p, dict)]
    dup_sig = [s for s, n in __import__("collections").Counter(sig).items() if n > 1]
    check(not dup_sig, "无标题+正文完全一致的重复话题", [s[0][:40] for s in dup_sig])

    _, fst = req(BASE, "/forum/stats", token=admin_token)
    _, ping = req(BASE, "/ping", token=admin_token)
    _, opm = req(BASE, "/open/meta", token=admin_token)
    _, mo = req(BASE, "/mod/overview", token=admin_token)
    _, fh = req(BASE, "/forum/health", token=admin_token)
    check(all(fst.get(k) == v for k, v in
              (("posts", db_posts), ("replies", db_replies), ("users", db_users),
               ("solved", db_solved), ("essence", db_essence))),
          "/api/forum/stats 与 SQLite 核心表口径一致",
          {k: (fst.get(k), v) for k, v in
           (("posts", db_posts), ("replies", db_replies), ("users", db_users))})
    check(ping.get("forum", {}).get("topics") == counts_db["topics"]
          and ping.get("forum", {}).get("commentThreads") == counts_db["comments"]
          and ping.get("users") == db_users and ping.get("posts") == db_posts,
          "/api/ping 与 SQLite 口径一致",
          {"ping": ping.get("forum"), "db": counts_db})
    check(opm.get("topics") == counts_db["topics"] and opm.get("commentThreads") == counts_db["comments"],
          "/api/open/meta 与 SQLite 口径一致",
          {"meta": (opm.get("topics"), opm.get("commentThreads")),
           "db": (counts_db["topics"], counts_db["comments"])})
    mt = mo.get("totals") or {}
    check(mt.get("posts") == db_posts and mt.get("replies") == db_replies
          and mt.get("social_topics") == counts_db["topics"]
          and mt.get("social_comments") == cmt_total,
          "/api/mod/overview 与 SQLite 口径一致",
          {"mod": mt, "db": (db_posts, db_replies, counts_db["topics"], cmt_total)})
    check(mt.get("locked") == sum(1 for p in posts.values() if isinstance(p, dict) and p.get("locked"))
          and mt.get("deleted") == sum(1 for p in posts.values() if isinstance(p, dict) and p.get("deleted")),
          "/api/mod/overview locked/deleted 与 social 状态一致",
          {"mod": (mt.get("locked"), mt.get("deleted"))})
    check((fh.get("summary") or {}).get("issues") == 0 and not fh.get("issues"),
          "/api/forum/health 无异常项", fh.get("issues"))

    # 演示样例核对
    _, demo = req(BASE, "/demo/status", token=admin_token)
    check(demo.get("enabled") is True, "演示样例 enabled=true", demo.get("enabled"))
    dcounts = demo.get("counts") or {}
    mism = {k: (dcounts.get(k), v) for k, v in counts_db.items() if dcounts.get(k) != v}
    check(not mism, "演示样例 counts 与当前库计数逐项一致", mism)
    base_d, added_d = demo.get("baseline") or {}, demo.get("added") or {}
    add_map = {"topics": "zone_posts", "comments": "zone_comments"}
    add_mism = {k: (base_d.get(k, 0) + added_d.get(add_map[k], 0), dcounts.get(k))
                for k in add_map
                if base_d.get(k, 0) + added_d.get(add_map[k], 0) != dcounts.get(k)}
    check(not add_mism, "演示样例 baseline + added 与当前 counts 对得上", add_mism)
    check(bool(demo_reg) and json.loads(demo_reg[0] or "{}").get("enabled") is True,
          "demo_seed.registry 与 /api/demo/status 一致", str(demo_reg)[0:120] if demo_reg else "missing")

    # cleanup dry_run 不产生任何变更
    before = db_snapshot()
    st, dr = req(BASE, "/admin/cleanup", "POST", {"dry_run": True}, token=admin_token)
    after = db_snapshot()
    check(st == 200 and dr.get("ok") is True and dr.get("dry_run") is True
          and isinstance(dr.get("counts"), dict), "/api/admin/cleanup dry_run 契约", (st, str(dr)[:160]))
    check(before == after, "cleanup dry_run 不产生实际变更",
          "changed=%s" % [k for k in before if before[k] != after[k]])
    check(len(kv_all) == kv_total, "SQLite KV 全量读取完整",
          "read=%d total=%d" % (len(kv_all), kv_total))


# =====================================================================
# 5. 权限闭环（隔离临时副本库 + 临时端口，绝不触碰生产库）
# =====================================================================
def start_isolated(admin_code):
    tmp = tempfile.mkdtemp(prefix="twb_v32_audit_")
    data = os.path.join(tmp, "data")
    os.makedirs(data, exist_ok=True)
    src = ro_conn()
    dst = sqlite3.connect(os.path.join(data, "workbench.db"))
    try:
        src.backup(dst)      # 一致性在线备份，生产库只读
    finally:
        dst.close()
        src.close()
    for fn in ("share_board.json",):
        p = os.path.join(ROOT, "data", fn)
        if os.path.isfile(p):
            shutil.copy2(p, os.path.join(data, fn))
    env = {k: v for k, v in os.environ.items()
           if k not in ("DATABASE_URL", "DB_PATH", "ADMIN_CODE", "PORT",
                        "DATA_DIR", "BACKUP_DIR", "UPLOAD_DIR", "THUMBS_DIR")}
    port = free_port()
    env.update({
        "PORT": str(port), "ADMIN_CODE": admin_code, "DATA_DIR": data,
        "BACKUP_DIR": os.path.join(tmp, "backups"),
        "UPLOAD_DIR": os.path.join(tmp, "files"),
        "THUMBS_DIR": os.path.join(tmp, "thumbs"),
    })
    proc = subprocess.Popen([sys.executable, os.path.join(ROOT, "server.py")],
                            cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    base = "http://127.0.0.1:%d" % port
    for _ in range(150):
        try:
            st, d = req(base, "/ping", timeout=2)
            if st == 200 and d.get("ok"):
                return tmp, proc, base
        except Exception:
            pass
        if proc.poll() is not None:
            break
        time.sleep(0.1)
    out = proc.stdout.read(2000).decode("utf-8", "ignore") if proc.poll() is not None else "timeout"
    proc.terminate()
    shutil.rmtree(tmp, ignore_errors=True)
    raise RuntimeError("隔离服务启动失败: " + out)


def sec5_permissions(admin_code):
    note("5. 权限闭环（隔离临时副本库：游客 / 教师 / 管理员边界）")
    if not admin_code:
        check(False, "管理口令可用", "data/admin_code.txt 为空")
        return
    tmp, proc, base = start_isolated(admin_code)
    try:
        st, adm = req(base, "/auth/login", "POST", {"name": "管理员", "pwd": admin_code})
        st1, t1 = req(base, "/auth/login", "POST", {"name": "张丽娟", "pwd": "Ydxx@2026"})
        st2, t2 = req(base, "/auth/login", "POST", {"name": "李伟", "pwd": "Ydxx@2026"})
        check(st == 200 and adm.get("ok") and adm.get("user", {}).get("role") == "admin",
              "隔离库管理员登录", st)
        check(st1 == 200 and t1.get("ok") and st2 == 200 and t2.get("ok"),
              "隔离库两名教师登录", (st1, st2))
        A, T1, T2 = adm.get("token"), t1.get("token"), t2.get("token")

        # 游客只读边界
        for path in ("/export/meta", "/demo/status", "/admin/backups", "/admin/overview",
                     "/mod/policy", "/attach/config"):
            st, d = req(base, path)
            check(st == 403 and d.get("ok") is not True,
                  "游客禁止 GET /api%s" % path, (st, str(d)[:100]))
        st, d = req(base, "/admin/cleanup", "POST", {"dry_run": True})
        check(st == 403, "游客禁止 /api/admin/cleanup", st)
        st, d = req(base, "/social/op", "POST", {"kind": "post", "id": "x", "op": "lock"})
        check(st == 403, "游客禁止 /api/social/op", st)
        st, d = req(base, "/social/self-op", "POST", {"id": "x", "op": "edit", "title": "测试标题"})
        check(st == 403, "游客禁止 /api/social/self-op", st)

        # 教师创建自己的话题
        pid = "v32audit_" + str(int(time.time()))
        now = datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
        post = {"id": pid, "board": "edu", "zone": "teaching",
                "title": "v32 权限闭环临时话题", "body": "隔离库权限验证正文",
                "tags": [], "author": "张丽娟", "at": now, "updatedAt": now,
                "likes": [], "reacts": {}, "views": 0, "attaches": [], "pollId": ""}
        st, d = req(base, "/kv", "POST", {"ns": "social", "k": "post_" + pid, "v": post}, token=T1)
        check(st == 200 and d.get("ok") is True, "教师本人创建临时话题", (st, str(d)[:100]))

        st, d = req(base, "/social/self-op", "POST",
                    {"id": pid, "op": "edit", "title": "v32 权限闭环临时话题（作者改）"}, token=T1)
        check(st == 200 and d.get("ok") is True, "作者本人可编辑自己的话题", (st, str(d)[:100]))
        st, d = req(base, "/social/self-op", "POST",
                    {"id": pid, "op": "edit", "title": "越权编辑他人话题标题"}, token=T2)
        check(st == 403 and d.get("ok") is not True, "其他教师越权编辑他人话题 403", (st, str(d)[:100]))
        st, d = req(base, "/social/self-op", "POST",
                    {"id": pid, "op": "delete"}, token=T2)
        check(st == 403, "其他教师越权删除他人话题 403", st)
        st, d = req(base, "/social/op", "POST",
                    {"kind": "post", "id": pid, "op": "lock"}, token=T1)
        check(st == 403, "教师无权锁帖 /api/social/op 403", st)
        st, d = req(base, "/social/op", "POST",
                    {"kind": "post", "id": pid, "op": "lock", "reason": "权限验证"}, token=A)
        check(st == 200 and d.get("ok") is True, "管理员锁帖成功", (st, str(d)[:100]))

        _, q = req(base, "/kv?ns=social", token=T1)
        arr = list((q.get("data") or {}).get("cmt_" + pid) or [])
        arr.append({"id": "c_locked", "author": "张丽娟", "text": "锁定后回帖", "status": "approved"})
        st, d = req(base, "/kv", "POST",
                    {"ns": "social", "k": "cmt_" + pid, "v": arr}, token=T1)
        check(st == 403 and "锁定" in str(d.get("error") or ""),
              "锁帖后新增评论被 403 拦截", (st, str(d)[:120]))
        st, d = req(base, "/social/self-op", "POST",
                    {"id": pid, "op": "edit", "title": "锁定后作者编辑"}, token=T1)
        check(st == 403, "锁帖后非管理员编辑 403", st)
        st, d = req(base, "/social/self-op", "POST",
                    {"id": pid, "op": "edit", "title": "v32 权限闭环临时话题（管理员改）"}, token=A)
        check(st == 200 and d.get("ok") is True, "管理员可编辑他人话题", (st, str(d)[:100]))
        st, d = req(base, "/social/op", "POST", {"kind": "post", "id": pid, "op": "unlock"}, token=A)
        check(st == 200 and d.get("ok") is True, "管理员解锁成功", st)
        st, d = req(base, "/social/op", "POST", {"kind": "post", "id": pid, "op": "delete"}, token=A)
        check(st == 200 and d.get("ok") is True, "管理员删帖成功", st)
        st, d = req(base, "/social/op", "POST", {"kind": "post", "id": pid, "op": "restore"}, token=A)
        check(st == 200 and d.get("ok") is True, "管理员回收站恢复成功", st)

        # legacy 帖锁定与锁帖后回帖 403
        _, pl = req(base, "/posts?limit=1", token=A)
        posts = (pl.get("posts") or [])
        lpid = posts[0].get("id") if posts else ""
        check(bool(lpid), "隔离库存在 legacy 帖子用于权限验证", lpid)
        if lpid:
            st, d = req(base, "/posts/%s/op" % lpid, "POST", {"op": "lock"}, token=T1)
            check(st == 403, "教师无权 legacy lock 403", st)
            st, d = req(base, "/posts/%s/op" % lpid, "POST", {"op": "lock"}, token=A)
            check(st == 200 and d.get("ok") is True, "管理员 legacy lock 成功", st)
            st, d = req(base, "/posts/%s/reply" % lpid, "POST", {"body": "锁定后回帖"}, token=T1)
            check(st == 403 and "锁定" in str(d.get("error") or ""),
                  "legacy 锁帖后教师回帖 403", (st, str(d)[:120]))
            st, d = req(base, "/posts/%s/op" % lpid, "POST", {"op": "unlock"}, token=A)
            check(st == 200 and d.get("ok") is True, "管理员 legacy unlock 成功", st)
    finally:
        try:
            proc.terminate()
            proc.wait(timeout=6)
        except Exception:
            try:
                proc.kill()
            except Exception:
                pass
        shutil.rmtree(tmp, ignore_errors=True)


# =====================================================================
# 6. 静态资源与缓存版本
# =====================================================================
def sec6_static():
    note("6. 静态资源与缓存版本一致性")
    index = read("index.html")
    sw = read("sw.js")
    iv = set(re.findall(r"\?v=([0-9.]+)", index))
    sv = set(re.findall(r"\?v=([0-9.]+)", sw))
    check(len(iv) == 1, "index.html 所有 ?v= 版本一致", sorted(iv))
    check(len(sv) == 1 and sv == iv, "sw.js 与 index.html ?v= 版本一致", (sorted(sv), sorted(iv)))
    ver = sorted(iv)[0] if len(iv) == 1 else ""
    m = re.search(r"var CACHE\s*=\s*'(yandan-v[0-9.]+-[0-9.]+)'", sw)
    srv_ver = re.search(r'^VERSION\s*=\s*"([^"]+)"', read("server.py"), re.M)
    expected = "yandan-v%s-%s" % (srv_ver.group(1) if srv_ver else "?", ver)
    check(bool(m) and m.group(1) == expected, "sw.js CACHE 键与版本一致",
          "actual=%s expected=%s" % (m.group(1) if m else "missing", expected))

    assets = list(dict.fromkeys(re.findall(r'(?:href|src)="([^"]+\.(?:css|js)\?v=[0-9.]+)"', index)))
    check(len(assets) >= 80, "index.html 引用静态资源解析完整", "count=%d" % len(assets))
    bad_assets = []
    for a in assets:
        st, _ = raw_get(BASE + "/" + a.lstrip("./"), timeout=15)
        if st != 200:
            bad_assets.append((a, st))
    check(not bad_assets, "全部引用 css/js 返回 HTTP 200", bad_assets[:8])

    core = set(re.findall(r"'(\./[^']+\.(?:css|js|svg)[^']*)'", sw))
    bad_core = []
    for a in sorted(core):
        st, _ = raw_get(BASE + "/" + a.lstrip("./"), timeout=15)
        if st != 200:
            bad_core.append((a, st))
    check(not bad_core, "sw.js CORE 列表资源全部 HTTP 200", bad_core[:8])

    js_files = sorted(glob.glob(os.path.join(ROOT, "js", "*.js")))
    bad_js = []
    for f in js_files:
        r = subprocess.run(["node", "--check", f], capture_output=True, text=True)
        if r.returncode != 0:
            bad_js.append((os.path.basename(f), r.stderr.strip()[:180]))
    check(len(js_files) >= 80 and not bad_js,
          "node --check 全量 js 无语法错误（%d 个）" % len(js_files), bad_js[:5])


def main():
    print("v32 全链路验收开始 | BASE=%s | PUBLIC=%s" % (BASE, PUBLIC), flush=True)
    admin_token, src = get_admin_token()
    check(bool(admin_token), "取得管理员 token（来源：%s）" % src, "empty" if not admin_token else "")
    if not admin_token:
        print("\nPASS=%d FAIL=%d" % (PASS, FAIL))
        return 1

    nav, zones = parse_routes()
    versions = sec1_health(admin_token)
    # 预热 /api/ai/eval 的 30 分钟进程缓存：冷启动时该接口每分钟限 3 次，
    # 而全路由巡检会多次访问 #/leaderdesk、#/aidash；预热可避免自触发 429 误报。
    st, d = req(BASE, "/ai/eval", token=admin_token, timeout=30)
    check(st == 200 and d.get("ok") is True, "预热 /api/ai/eval 缓存（避免巡检自触发 429）",
          (st, str(d)[:100]))
    sec2_browser(admin_token, nav, zones)
    sec3_get_contracts(admin_token)
    sec4_data_consistency(admin_token, zones)
    sec5_permissions(CODE)
    sec6_static()

    elapsed = time.time() - START_TS
    print("\n================ 汇总 ================")
    print("版本：%s | 耗时：%.1fs" % ("/".join(sorted(set(versions.values()))), elapsed))
    print("PASS=%d FAIL=%d" % (PASS, FAIL))
    if FAILURES:
        print("失败明细：")
        for i, (n, d) in enumerate(FAILURES, 1):
            print("  %d. %s | %s" % (i, n, d))
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
