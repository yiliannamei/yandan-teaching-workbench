#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v30.0 管理员帖子 / 话题治理回归（纯标准库，隔离 DB / 临时端口）。

覆盖：
  权限（仅 role=admin）· social 锁定后禁止新增评论 · 软删除与恢复 ·
  legacy posts restore / unlock / delete 与旧开关兼容 · 回收站 ·
  数据健康度总览 · dry_run 清理与审计留痕 · 现有审核/KV 协议不破坏。
绝不触碰生产库 data/workbench.db 与 share_files 音频。
"""
import datetime
import json
import os
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADMIN_CODE = "YD-V30MODTEST"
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
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


def req(base, path, method="GET", body=None, token=None):
    hs = {}
    data = None
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        hs["Content-Type"] = "application/json"
    if token:
        hs["X-Token"] = token
    r = urllib.request.Request(base + "/api" + path, data=data, headers=hs, method=method)
    try:
        with urllib.request.urlopen(r, timeout=30) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode("utf-8"))
        except Exception:
            return e.code, {}


def start(tmp):
    port = free_port()
    env = dict(os.environ)
    env.update({
        "PORT": str(port), "ADMIN_CODE": ADMIN_CODE,
        "DATA_DIR": os.path.join(tmp, "data"),
        "BACKUP_DIR": os.path.join(tmp, "backups"),
        "UPLOAD_DIR": os.path.join(tmp, "files"),
        "THUMBS_DIR": os.path.join(tmp, "thumbs"),
    })
    p = subprocess.Popen([sys.executable, os.path.join(BASE_DIR, "server.py")],
                         cwd=BASE_DIR, env=env,
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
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
    raise RuntimeError("服务未启动：" + (
        p.stdout.read(3000).decode("utf-8", "ignore") if p.poll() is not None else "timeout"))


def days_ago(n):
    return (datetime.datetime.now() - datetime.timedelta(days=n)).strftime("%Y-%m-%dT%H:%M:%S")


def social_post(pid, author, title="v30 测试话题"):
    return {"id": pid, "title": title, "body": "这是 v30 治理测试正文，保留原内容",
            "author": author, "board": "edu", "tags": ["v30"], "likes": [],
            "reacts": {}, "views": 0, "at": days_ago(1)}


def main():
    with tempfile.TemporaryDirectory() as tmp:
        proc, base = start(tmp)
        try:
            st, r = req(base, "/auth/login", "POST", {"name": "管理员", "pwd": ADMIN_CODE})
            admin = r.get("token") if st == 200 and r.get("ok") else None
            st, r = req(base, "/auth/register", "POST",
                        {"name": "V30教师", "pwd": "Test12345", "role": "teacher", "code": ADMIN_CODE})
            teacher = r.get("token") if st == 200 and r.get("ok") else None
            check("管理员与教师登录/注册", bool(admin and teacher), (st, r.get("error")))
            if not (admin and teacher):
                return 1

            # ---------- 1. 权限边界 ----------
            for label, method, path, body in (
                ("social/op", "POST", "/social/op", {"kind": "post", "id": "p_x", "op": "lock"}),
                ("mod/trash", "GET", "/mod/trash", None),
                ("mod/overview", "GET", "/mod/overview", None),
                ("admin/cleanup", "POST", "/admin/cleanup", {"dry_run": True}),
            ):
                st, r = req(base, path, method, body, teacher)
                check("教师无权访问 /api/%s" % label, st == 403 and not r.get("ok"), (st, r.get("error")))
            st, r = req(base, "/social/op", "POST",
                        {"kind": "post", "id": "p_none", "op": "lock"})
            check("未登录无权访问 /api/social/op", st == 403 and not r.get("ok"), st)

            # ---------- 2. 建立 social 话题与评论（沿用现有 /api/kv 写入格式） ----------
            st, r = req(base, "/kv", "POST",
                        {"ns": "social", "k": "post_p_v30_t1", "v": social_post("p_v30_t1", "V30教师")}, teacher)
            check("现有 /api/kv 发帖写入格式不变", st == 200 and r.get("ok") is True and r.get("ns") == "social", r)
            st, q = req(base, "/kv?ns=social", token=admin)
            created = (q.get("data") or {}).get("post_p_v30_t1") or {}
            check("非免审教师新帖按既有策略进入待审", created.get("status") == "pending", created.get("status"))
            st, r = req(base, "/mod/act", "POST", {"type": "post", "id": "p_v30_t1", "op": "approve"}, admin)
            check("既有 /api/mod/act 审核通过仍可用", st == 200 and r.get("ok"), r)

            arr = [{"id": "c_v30_1", "author": "V30教师", "text": "第一条评论", "at": days_ago(1), "likes": []}]
            st, r = req(base, "/kv", "POST",
                        {"ns": "social", "k": "cmt_p_v30_t1", "v": arr}, teacher)
            check("话题未锁定时教师可发评论", st == 200 and r.get("ok"), r)

            # ---------- 3. social 锁定 / 禁止回帖评论 / 解锁 ----------
            st, r = req(base, "/social/op", "POST",
                        {"kind": "post", "id": "p_v30_t1", "op": "lock", "reason": "争议话题暂时冻结"}, admin)
            ok_lock = (st == 200 and r.get("ok") and r.get("kind") == "post"
                       and r.get("id") == "p_v30_t1" and r.get("op") == "lock"
                       and (r.get("item") or {}).get("locked") is True
                       and bool(r.get("audit")))
            check("/api/social/op lock 返回统一契约", ok_lock, r)
            st, q = req(base, "/kv?ns=social", token=teacher)
            check("前端可通过 post.locked 看到「已锁定」",
                  bool(((q.get("data") or {}).get("post_p_v30_t1") or {}).get("locked")), st)

            new_arr = arr + [{"id": "c_v30_blocked", "author": "V30教师",
                              "text": "锁定后试图发表", "at": days_ago(0), "likes": []}]
            st, r = req(base, "/kv", "POST",
                        {"ns": "social", "k": "cmt_p_v30_t1", "v": new_arr}, teacher)
            blocked = (st == 403 and not r.get("ok") and "锁定" in str(r.get("error") or ""))
            check("锁定后禁止新增评论并返回明确中文提示", blocked, (st, r.get("error")))

            st, r = req(base, "/social/op", "POST",
                        {"kind": "post", "id": "p_v30_t1", "op": "unlock"}, admin)
            check("/api/social/op unlock 成功",
                  st == 200 and (r.get("item") or {}).get("locked") is False, r)
            st, r = req(base, "/kv", "POST",
                        {"ns": "social", "k": "cmt_p_v30_t1", "v": arr}, teacher)
            check("解锁后可继续编辑评论数组", st == 200 and r.get("ok"), r)

            st, r = req(base, "/social/op", "POST",
                        {"kind": "post", "id": "p_v30_t1", "op": "pin"}, admin)
            check("/api/social/op pin 置顶成功",
                  st == 200 and (r.get("item") or {}).get("pinned") is True, r)

            # ---------- 4. social 软删除与恢复（话题 + 评论） ----------
            st, r = req(base, "/social/op", "POST",
                        {"kind": "post", "id": "p_v30_t1", "op": "delete", "reason": "误发"}, admin)
            check("social 话题软删除成功",
                  st == 200 and (r.get("item") or {}).get("deleted") is True, r)
            st, q = req(base, "/kv?ns=social", token=admin)
            kept = (q.get("data") or {}).get("post_p_v30_t1") or {}
            check("软删除保留原内容不误删",
                  kept.get("deleted") is True and kept.get("body") == social_post("p_v30_t1", "V30教师")["body"],
                  kept.get("body"))

            st, r = req(base, "/social/op", "POST",
                        {"kind": "comment", "id": "c_v30_1", "op": "delete"}, admin)
            check("social 评论仅凭 id 软删除成功",
                  st == 200 and (r.get("item") or {}).get("deleted") is True
                  and (r.get("item") or {}).get("pid") == "p_v30_t1", r)

            st, trash = req(base, "/mod/trash", token=admin)
            s_ids = [x["id"] for x in trash.get("social", [])]
            c_ids = [x["id"] for x in trash.get("comments", [])]
            check("回收站包含 social 软删除话题与评论",
                  st == 200 and "p_v30_t1" in s_ids and "c_v30_1" in c_ids
                  and trash.get("counts", {}).get("total", 0) >= 2,
                  trash.get("counts"))

            st, r = req(base, "/social/op", "POST",
                        {"kind": "post", "id": "p_v30_t1", "op": "restore"}, admin)
            check("social 话题从回收站恢复成功",
                  st == 200 and (r.get("item") or {}).get("deleted") is False, r)
            st, r = req(base, "/social/op", "POST",
                        {"kind": "comment", "id": "c_v30_1", "op": "restore"}, admin)
            check("social 评论从回收站恢复成功",
                  st == 200 and (r.get("item") or {}).get("deleted") is False, r)
            st, trash = req(base, "/mod/trash", token=admin)
            check("恢复后回收站不再包含已恢复项",
                  "p_v30_t1" not in [x["id"] for x in trash.get("social", [])]
                  and "c_v30_1" not in [x["id"] for x in trash.get("comments", [])],
                  trash.get("counts"))

            # ---------- 5. legacy posts 统一操作 + 向后兼容 ----------
            st, r = req(base, "/posts", "POST",
                        {"title": "v30 legacy 测试帖", "body": "legacy 内容", "board": "教学研讨"}, teacher)
            pid = (r.get("post") or {}).get("id") or ""
            check("legacy 发帖仍正常", st == 200 and bool(pid), r)
            st, r = req(base, "/mod/act", "POST",
                        {"type": "legacy_post", "id": pid, "op": "approve"}, admin)
            check("legacy 审核通过仍正常", st == 200 and r.get("ok"), r)
            st, r = req(base, "/posts/%s/op" % pid, "POST", {"op": "lock"}, admin)
            check("legacy lock 返回 {ok, op, item}",
                  st == 200 and r.get("op") == "lock" and (r.get("item") or {}).get("locked") is True, r)
            st, r = req(base, "/posts/%s/reply" % pid, "POST", {"body": "锁定后回帖"}, teacher)
            check("legacy 锁定后禁止回帖",
                  st == 403 and "锁定" in str(r.get("error") or ""), (st, r.get("error")))
            st, r = req(base, "/posts/%s/op" % pid, "POST", {"op": "unlock"}, admin)
            check("legacy unlock 成功",
                  st == 200 and r.get("op") == "unlock" and (r.get("item") or {}).get("locked") is False, r)
            st, r = req(base, "/posts/%s/op" % pid, "POST", {"op": "lock"}, admin)
            st, r2 = req(base, "/posts/%s/op" % pid, "POST", {"op": "lock"}, admin)
            check("legacy lock 旧开关语义向后兼容",
                  (r.get("item") or {}).get("locked") is True
                  and (r2.get("item") or {}).get("locked") is False, (r.get("item"), r2.get("item")))
            st, r = req(base, "/posts/%s/op" % pid, "POST", {"op": "delete"}, admin)
            check("legacy delete 软删除返回 item",
                  st == 200 and r.get("op") == "delete" and (r.get("item") or {}).get("deleted") is True, r)
            st, one = req(base, "/posts/%s" % pid)
            check("legacy 软删除后详情不可见", st == 404, st)
            st, trash = req(base, "/mod/trash", token=admin)
            check("legacy 软删除帖进入回收站",
                  pid in [x["id"] for x in trash.get("posts", [])], trash.get("counts"))
            st, r = req(base, "/posts/%s/op" % pid, "POST", {"op": "restore"}, teacher)
            check("非管理员不能 restore legacy 帖", st == 403 and not r.get("ok"), st)
            st, r = req(base, "/posts/%s/op" % pid, "POST", {"op": "restore"}, admin)
            check("legacy restore 恢复成功",
                  st == 200 and r.get("op") == "restore" and (r.get("item") or {}).get("deleted") is False, r)
            st, one = req(base, "/posts/%s" % pid)
            check("legacy 恢复后详情可见且内容保留",
                  st == 200 and (one.get("post") or {}).get("body") == "legacy 内容", st)

            # ---------- 6. 数据健康度总览 ----------
            st, ov = req(base, "/mod/overview", token=admin)
            totals = ov.get("totals") or {}
            need_keys = ("posts", "replies", "social_topics", "social_comments",
                         "locked", "deleted", "pending_audit", "orphan_attachments")
            check("/api/mod/overview totals 字段齐全", st == 200 and all(k in totals for k in need_keys), totals)
            check("overview 统计到 social 主题/评论与 legacy 帖",
                  totals.get("social_topics", 0) >= 1 and totals.get("social_comments", 0) >= 1
                  and totals.get("posts", 0) >= 1, totals)
            byzone = ov.get("byzone") or []
            check("byzone 含帖数/锁定/删除/孤儿附件字段",
                  bool(byzone) and all(all(k in z for k in
                                       ("zone", "posts", "locked", "deleted", "orphan_attachments"))
                                       for z in byzone), byzone[:2])

            # ---------- 7. dry_run 清理 + 审计留痕 ----------
            db = os.path.join(tmp, "data", "workbench.db")
            fake_audio = "Dj keep-this-audio.mp3"
            with open(os.path.join(tmp, "files", fake_audio), "wb") as f:
                f.write(b"ID3\x03\x00" + b"\x00" * 64)
            expired_pid = "p_v30_expired"
            expired = social_post(expired_pid, "V30教师", title="v30 过期回收站话题")
            expired["deleted"] = True
            expired["deletedAt"] = days_ago(40)
            con = sqlite3.connect(db)
            con.execute("INSERT INTO kv(ns,k,v,updated_at,by_name) VALUES('social',?,?,?,?)",
                        ("post_" + expired_pid, json.dumps(expired, ensure_ascii=False),
                         days_ago(40), "管理员"))
            con.execute("INSERT INTO attachments(id,name,path,url,size,status,ref_count,storage,created_at) "
                        "VALUES(?,?,?,?,?,?,?,?,?)",
                        ("v30_orphan", fake_audio, "/share_files/" + fake_audio,
                         "/share_files/" + fake_audio, 68, "approved", 0, "local", days_ago(45)))
            con.commit()
            con.close()

            st, ov2 = req(base, "/mod/overview", token=admin)
            check("overview 检出孤儿附件登记与软删除项",
                  (ov2.get("totals") or {}).get("orphan_attachments", 0) >= 1
                  and (ov2.get("totals") or {}).get("deleted", 0) >= 1,
                  ov2.get("totals"))

            st, dry = req(base, "/admin/cleanup", "POST", {}, admin)
            check("默认 dry_run=true 只返回清单",
                  st == 200 and dry.get("dry_run") is True
                  and (dry.get("counts") or {}).get("orphan_attachments", 0) >= 1
                  and (dry.get("counts") or {}).get("expired_social", 0) >= 1,
                  dry.get("counts"))
            con = sqlite3.connect(db)
            still = con.execute("SELECT COUNT(*) FROM attachments WHERE id='v30_orphan'").fetchone()[0]
            still_exp = con.execute("SELECT COUNT(*) FROM kv WHERE ns='social' AND k='post_p_v30_expired'").fetchone()[0]
            con.close()
            check("dry_run 不实际删除任何数据", still == 1 and still_exp == 1, (still, still_exp))

            st, run = req(base, "/admin/cleanup", "POST", {"dry_run": False}, admin)
            check("dry_run=false 执行清理并返回审计",
                  st == 200 and run.get("dry_run") is False and bool(run.get("audit")), run)
            con = sqlite3.connect(db)
            gone = con.execute("SELECT COUNT(*) FROM attachments WHERE id='v30_orphan'").fetchone()[0]
            gone_exp = con.execute("SELECT COUNT(*) FROM kv WHERE ns='social' AND k='post_p_v30_expired'").fetchone()[0]
            acts = [r[0] for r in con.execute("SELECT action FROM audit ORDER BY id DESC LIMIT 60").fetchall()]
            con.close()
            check("过期回收站与孤儿登记已清理", gone == 0 and gone_exp == 0, (gone, gone_exp))
            check("share_files 音频文件未被触碰",
                  os.path.isfile(os.path.join(tmp, "files", fake_audio)))
            check("审计表记录话题管理/legacy 操作/数据清理",
                  any("话题管理:lock" == a for a in acts)
                  and any("操作:restore" == a for a in acts)
                  and any("数据清理" == a for a in acts),
                  sorted(set(a for a in acts if a.startswith(("话题管理", "操作", "数据清理")))))
            print("  RESULT: %d passed, %d failed" % (OK, BAD))
            return 0 if BAD == 0 else 1
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.kill()


if __name__ == "__main__":
    sys.exit(main())
