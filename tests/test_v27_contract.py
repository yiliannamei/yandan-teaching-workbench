#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v27.0 后端契约冒烟测试（纯标准库，隔离 DB，绝不触碰真实数据）。

覆盖：影音进度/统计/字幕、教学任务+家长端双写、学生频道脱敏、
AI 评测看板/provider 密钥不出接口、用量治理、schema 10 与真实库副本升级零损伤。
"""
import json
import os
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

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADMIN_CODE = "YD-V27TEST"
OK = BAD = 0


def check(name, cond, extra=""):
    global OK, BAD
    if cond:
        OK += 1
        print("  [PASS] %s" % name + ((" · " + str(extra)) if extra else ""))
    else:
        BAD += 1
        print("  [FAIL] %s" % name + ((" · " + str(extra)) if extra else ""))


def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p


def req(base, path, method="GET", body=None, token=None, headers=None):
    hs = dict(headers or {})
    data = None
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        hs["Content-Type"] = "application/json"
    if token:
        hs["X-Token"] = token
    r = urllib.request.Request(base + "/api" + path, data=data, headers=hs, method=method)
    try:
        with urllib.request.urlopen(r, timeout=40) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode("utf-8"))
        except Exception:
            return e.code, {}


def start(tmp, extra_env=None, db=None):
    port = free_port()
    env = dict(os.environ)
    env.update({
        "PORT": str(port), "ADMIN_CODE": ADMIN_CODE,
        "DATA_DIR": os.path.join(tmp, "data"),
        "BACKUP_DIR": os.path.join(tmp, "backups"),
        "UPLOAD_DIR": os.path.join(tmp, "files"),
        "THUMBS_DIR": os.path.join(tmp, "thumbs"),
    })
    if db:
        env["DATABASE_URL"] = "sqlite:///" + db
    for k, v in (extra_env or {}).items():
        env[k] = v
    p = subprocess.Popen([sys.executable, os.path.join(BASE_DIR, "server.py")],
                         cwd=BASE_DIR, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    base = "http://127.0.0.1:%d" % port
    for _ in range(150):
        try:
            with urllib.request.urlopen(base + "/api/ping", timeout=1) as r:
                if json.loads(r.read().decode("utf-8")).get("ok"):
                    return p, base
        except Exception:
            if p.poll() is not None:
                break
            time.sleep(0.1)
    raise RuntimeError("服务未启动：" + (p.stdout.read(3000).decode("utf-8", "ignore") if p.poll() is not None else "timeout"))


def login(base, name, pwd):
    st, r = req(base, "/auth/login", "POST", {"name": name, "pwd": pwd})
    return r.get("token") if st == 200 and r.get("ok") else None


def reg(base, name, role):
    # 学生 / 家长账号按服务端规则需管理口令，由管理员代为创建
    st, r = req(base, "/auth/register", "POST",
                {"name": name, "pwd": "Test12345", "role": role, "code": ADMIN_CODE})
    return r.get("token") if st == 200 and r.get("ok") else None


def run_main():
    with tempfile.TemporaryDirectory() as tmp:
        proc, base = start(tmp)
        try:
            dbp = os.path.join(tmp, "data", "workbench.db")
            con = sqlite3.connect(dbp)
            sv = con.execute("SELECT v FROM meta WHERE k='schema_ver'").fetchone()
            con.close()
            check("schema 升级到 10", bool(sv) and int(sv[0]) == 10, sv)
            admin = login(base, "管理员", ADMIN_CODE)
            teacher = reg(base, "v27教师", "teacher")
            student = reg(base, "v27学生", "student")
            family = reg(base, "v27家长", "family")
            check("三类账号登录", bool(admin and teacher and student and family))

            # ---------- 影音学习闭环 ----------
            con = sqlite3.connect(dbp)
            con.execute("INSERT OR REPLACE INTO media_asset(id,name,url,cover,duration,size,board,status,owner,created_at) "
                        "VALUES('m1','微课示例','/share_files/a.mp4','/api/thumb?name=a.mp4',120,1024,'edu','approved','v27教师',datetime('now'))")
            con.execute("INSERT OR REPLACE INTO stu(id,name,cls,status) VALUES('s1','欧阳小明','一(1)班',1)")
            con.commit(); con.close()
            st, r = req(base, "/media/assets")
            check("GET /media/assets", st == 200 and any(x["id"] == "m1" for x in r.get("list", [])), len(r.get("list", [])))
            st, r = req(base, "/media/progress", "POST",
                        {"media_id": "m1", "pos": 45.5, "duration": 120, "done": False}, student)
            check("POST /media/progress", st == 200 and r.get("pos") == 45.5, r)
            st, r = req(base, "/media/progress?media_id=m1", token=student)
            check("GET /media/progress", st == 200 and r.get("pos") == 45.5 and not r.get("done"), r)
            st, r = req(base, "/media/stats?media_id=m1")
            check("GET /media/stats", st == 200 and r.get("views") == 1 and r.get("plays") == 1, r)
            vtt = "WEBVTT\n\n00:00:01.000 --> 00:00:03.000\n同学们好"
            st, r = req(base, "/media/subtitle", "POST", {"media_id": "m1", "vtt": vtt}, admin)
            check("POST /media/subtitle 管理员", st == 200, r)
            st, r = req(base, "/media/subtitle?media_id=m1")
            check("GET /media/subtitle", st == 200 and "同学们好" in r.get("vtt", ""), r)
            st, r = req(base, "/media/subtitle", "POST",
                        {"media_id": "../../etc/passwd", "vtt": "WEBVTT"}, admin)
            check("字幕路径穿越被拒", st in (400, 404), st)
            st, r = req(base, "/media/progress", "POST", {"media_id": "m1", "pos": 1}, student)
            check("学生重复提交进度幂等", st == 200 and r.get("pos") == 1.0, r)

            # ---------- 教学任务 + 通知双写 ----------
            st, r = req(base, "/tasks", "POST",
                        {"title": "周四实践任务", "body": "观察记录", "board": "edu",
                         "deadline": "2026-12-30", "assignee": "v27家长"}, teacher)
            check("POST /tasks", st == 200 and r.get("ok"), r)
            tid = (r.get("task") or {}).get("id") or ""
            st, r = req(base, "/tasks", token=student)
            found = [x for x in r.get("list", []) if x["id"] == tid]
            check("GET /tasks 契约字段", st == 200 and bool(found) and
                  all(k in found[0] for k in ("receipts", "deadline", "created_by")), found[:1])
            st, r = req(base, "/kv?ns=family", token=teacher)
            notices = (((r.get("data") or {}).get("all") or {}).get("notices") or [])
            check("任务双写家长端通知", any(n.get("from_task") == tid for n in notices), len(notices))
            st, r = req(base, "/tasks/%s/receipt" % tid, "POST", {"status": "done"}, family)
            check("POST /tasks/<id>/receipt", st == 200 and
                  (r.get("task") or {}).get("receipts", {}).get("done") == 1, r)
            st, r = req(base, "/tasks/" + tid, "PUT", {"title": "周四实践任务（改）"}, teacher)
            check("PUT /tasks/<id>", st == 200 and "改" in (r.get("task") or {}).get("title", ""), r)
            st, r = req(base, "/tasks/" + tid, "DELETE", token=teacher)
            check("DELETE /tasks/<id>", st == 200 and r.get("deleted"), r)
            st, r = req(base, "/kv?ns=family", token=teacher)
            notices = (((r.get("data") or {}).get("all") or {}).get("notices") or [])
            check("删除任务同步摘除通知", not any(n.get("from_task") == tid for n in notices))
            st, r = req(base, "/campus/notice", "POST",
                        {"title": "班级通知：秋游安排", "content": "周五秋游", "classId": "一(1)班"}, teacher)
            check("POST /campus/notice 班级通知双写", st == 200 and r.get("ok"), r)
            nid = r.get("id") or ""
            st, r = req(base, "/kv?ns=family", token=teacher)
            notices = (((r.get("data") or {}).get("all") or {}).get("notices") or [])
            check("班级通知已进入家长端通道", any(n.get("from_task") == nid for n in notices))

            # ---------- 脱敏学生频道 ----------
            st, r = req(base, "/moral/save", "POST",
                        {"title": "升旗仪式：诚实守信", "category": "升旗仪式",
                         "at_date": "2026-12-25", "place": "操场",
                         "intro": "学生张三，欧阳小明，家长电话 13812345678，住址：朝阳区某路 1 号"}, teacher)
            check("创建德育活动", st == 200 and r.get("ok"), r)
            st, r = req(base, "/campus/events", token=student)
            check("GET /campus/events 学生可读", st == 200 and len(r.get("list", [])) >= 1, len(r.get("list", [])))
            joined = json.dumps(r.get("list", []), ensure_ascii=False)
            check("活动日历已脱敏", "13812345678" not in joined and "朝阳区某路" not in joined
                  and "欧阳小明" not in joined)
            st, r = req(base, "/campus/feed?board=edu", token=student)
            check("GET /campus/feed 学生可读", st == 200 and isinstance(r.get("list"), list), len(r.get("list", [])))
            st, r = req(base, "/campus/feed", token=student)
            joined = json.dumps(r.get("list", []), ensure_ascii=False)
            check("Feed 无手机号/住址/学生全名", "13812345678" not in joined and
                  "朝阳区某路" not in joined and "欧阳小明" not in joined)
            st, r = req(base, "/campus/subscribe", "POST", {"board": "edu", "tags": ["科学", "德育"]}, student)
            check("POST /campus/subscribe", st == 200 and r.get("board") == "edu", r)
            st, r = req(base, "/campus/subscribe", token=student)
            check("GET /campus/subscribe", st == 200 and r.get("tags") == ["科学", "德育"], r)

            # ---------- AI 评测 / provider / chat ----------
            st, r = req(base, "/ai/eval", token=student)
            check("GET /ai/eval 可复现评测集", st == 200 and r.get("total", 0) >= 50,
                  {k: r.get(k) for k in ("total", "hit_rate", "citation_rate", "hallucination_rate", "blocked_rate")})
            check("评测率值合法", all(0 <= float(r.get(k) or 0) <= 1 for k in
                                  ("hit_rate", "citation_rate", "hallucination_rate", "blocked_rate")))
            st, r = req(base, "/ai/eval", token=teacher)
            check("评测缓存可复现", st == 200 and r.get("cached"), r.get("cached"))
            st, r = req(base, "/ai/provider", token=student)
            check("provider 非管理员拒绝", st == 403, st)
            st, r = req(base, "/ai/provider", "POST",
                        {"enabled": True, "base_url": "https://example.com/v1", "model": "gpt-x",
                         "consent": False, "api_key": "SECRET-SHOULD-NOT-STORE"}, admin)
            check("未授权出校拒绝开启", st == 400, r)
            st, r = req(base, "/ai/provider", "POST",
                        {"enabled": False, "base_url": "https://example.com/v1",
                         "model": "gpt-x", "consent": True}, admin)
            check("POST /ai/provider", st == 200 and r.get("ok"), r)
            st, r = req(base, "/ai/provider", token=admin)
            joined = json.dumps(r, ensure_ascii=False)
            check("密钥绝不入库/回显", st == 200 and "SECRET-SHOULD-NOT-STORE" not in joined and
                  "key" not in joined.replace("key_present", ""), joined[:160])
            st, r = req(base, "/ai/chat", "POST", {"question": "周四是不是没有书面作业？"}, student)
            check("POST /ai/chat question 契约", st == 200 and r.get("engine") in ("rules", "llm") and
                  isinstance(r.get("cites"), list), {k: r.get(k) for k in ("engine", "cites")})
            st, r = req(base, "/ai/chat", "POST", {"text": "你好"}, student)
            check("旧版 chat 字段零回归", st == 200 and bool(r.get("reply")), r.get("intent"))

            # ---------- 用量治理 ----------
            st, r = req(base, "/usage")
            check("GET /usage 契约字段", st == 200 and r.get("bytes_out", 0) > 0 and
                  r.get("requests", 0) > 0 and r.get("warn_level") in ("ok", "yellow", "red"), r)
            con = sqlite3.connect(dbp)
            check("integrity_check=ok", con.execute("PRAGMA integrity_check").fetchone()[0] == "ok")
            check("v27 新表齐备", all(con.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (t,)).fetchone()
                                 for t in ("media_asset", "media_play_event", "learning_progress", "task", "task_result")))
            con.close()
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.kill()

    # ---------- 真实库副本升级：13 帖 / 12 回复零损伤 ----------
    real = os.path.join(BASE_DIR, "data", "workbench.db")
    if not os.path.isfile(real):
        print("  [SKIP] 真实库副本升级（未找到 data/workbench.db）")
        return
    with tempfile.TemporaryDirectory() as tmp:
        dst = os.path.join(tmp, "copy.db")
        src = sqlite3.connect("file:" + real.replace("\\", "/") + "?mode=ro", uri=True)
        out = sqlite3.connect(dst)
        src.backup(out); out.close(); src.close()
        con = sqlite3.connect(dst)
        before = (con.execute("SELECT COUNT(*) FROM posts").fetchone()[0],
                  con.execute("SELECT COUNT(*) FROM replies").fetchone()[0])
        con.close()
        proc, base = start(tmp, db=dst)
        try:
            con = sqlite3.connect(dst)
            sv = con.execute("SELECT v FROM meta WHERE k='schema_ver'").fetchone()
            after = (con.execute("SELECT COUNT(*) FROM posts").fetchone()[0],
                     con.execute("SELECT COUNT(*) FROM replies").fetchone()[0])
            integ = con.execute("PRAGMA integrity_check").fetchone()[0]
            con.close()
            check("真实库副本升级后帖子/回复零变化", before == after, "%s → %s" % (before, after))
            check("真实库副本 integrity_check=ok", integ == "ok", integ)
            check("真实库副本 schemaVer=10", bool(sv) and int(sv[0]) == 10, sv)
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.kill()


if __name__ == "__main__":
    run_main()
    print("\nv27 contract: %d passed, %d failed" % (OK, BAD))
    sys.exit(1 if BAD else 0)
