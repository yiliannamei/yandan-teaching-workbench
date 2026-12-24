#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v31.1 作者编辑/删除 + 管理员锁帖/删帖权限闭环自测（隔离 DB / 临时端口）。

覆盖：作者本人编辑保留审核状态与历史 → 越权编辑/删除他人帖子 403 →
篡改锁定/置顶等管理字段 403 → 管理员锁帖后作者禁改 → 解锁 →
作者软删除 → 回收站恢复 → 管理员删除/恢复。绝不触碰生产库与线上服务。
"""
import datetime
import json
import os
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADMIN_CODE = "YD-V31SELFMOD"


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


def req(base, path, method="GET", body=None, token=None):
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json", "ngrok-skip-browser-warning": "1"}
    if token:
        headers["X-Token"] = token
    r = urllib.request.Request(base + "/api" + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=8) as resp:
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


def iso():
    return datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S")


def kv_post(base, token, post):
    return req(base, "/kv", "POST", {"ns": "social", "k": "post_" + post["id"], "v": post}, token)


def kv_get(base, token, pid):
    st, r = req(base, "/kv?ns=social", token=token)
    return (r.get("data") or {}).get("post_" + pid)


def main():
    tmp = tempfile.mkdtemp(prefix="v31selfmod_")
    p, base = start(tmp)
    try:
        st, a = req(base, "/auth/login", "POST", {"name": "管理员", "pwd": ADMIN_CODE})
        assert st == 200 and a.get("ok"), a
        adm = a["token"]
        st, b = req(base, "/auth/register", "POST", {"name": "作者甲", "pwd": "Test12345", "role": "teacher"})
        assert st == 200 and b.get("ok"), b
        ta = b["token"]
        st, c = req(base, "/auth/register", "POST", {"name": "作者乙", "pwd": "Test12345", "role": "teacher"})
        assert st == 200 and c.get("ok"), c
        tb = c["token"]

        pid = "p_selftest_01"
        post = {"id": pid, "title": "作者编辑闭环测试帖", "body": "初始正文",
                "author": "作者甲", "board": "edu", "zone": "teaching",
                "tags": [], "likes": [], "reacts": {}, "views": 0, "at": iso()}
        st, r = kv_post(base, ta, post)
        assert st == 200 and r.get("ok"), (st, r)
        cur = kv_get(base, ta, pid)
        assert cur and cur["author"] == "作者甲", cur
        # 隔离环境默认先审后发 → 管理员审核通过，再验证作者编辑不会打回待审核
        st, r = kv_post(base, adm, dict(cur, status="approved"))
        assert st == 200 and r.get("ok"), (st, r)
        cur = kv_get(base, adm, pid)
        assert cur.get("status") == "approved", cur

        # 1. 作者编辑：保留审核状态、写入历史
        st, r = req(base, "/social/self-op", "POST",
                    {"id": pid, "op": "edit", "title": "作者编辑闭环测试帖（已改）", "body": "修改后的正文"}, ta)
        assert st == 200 and r.get("ok"), (st, r)
        cur = kv_get(base, ta, pid)
        assert cur["title"].endswith("（已改）") and cur["body"] == "修改后的正文"
        assert str(cur.get("status") or "approved") == "approved", ("编辑不应降级为 pending", cur.get("status"))
        assert len(cur.get("history") or []) == 1, cur.get("history")

        # 2. 他人越权：self-op 与 kv 覆盖均 403
        st, r = req(base, "/social/self-op", "POST",
                    {"id": pid, "op": "edit", "title": "他人篡改标题", "body": "篡改"}, tb)
        assert st == 403 and not r.get("ok"), (st, r)
        st, r = req(base, "/social/self-op", "POST", {"id": pid, "op": "delete"}, tb)
        assert st == 403 and not r.get("ok"), (st, r)
        evil = dict(cur, title="他人通过 kv 篡改", body="篡改")
        st, r = kv_post(base, tb, evil)
        assert st == 403 and not r.get("ok"), (st, r)

        # 3. 作者不能篡改管理字段
        evil = dict(cur, locked=True, pinned=True)
        st, r = kv_post(base, ta, evil)
        assert st == 403 and not r.get("ok"), (st, r)

        # 4. 管理员锁帖 → 作者禁改/禁删 → 解锁
        st, r = req(base, "/social/op", "POST", {"kind": "post", "id": pid, "op": "lock"}, adm)
        assert st == 200 and r.get("ok"), (st, r)
        st, r = req(base, "/social/self-op", "POST",
                    {"id": pid, "op": "edit", "title": "锁定后仍想改", "body": "x"}, ta)
        assert st == 403 and not r.get("ok"), (st, r)
        st, r = req(base, "/social/op", "POST", {"kind": "post", "id": pid, "op": "unlock"}, adm)
        assert st == 200 and r.get("ok"), (st, r)

        # 5. 作者自删 → 回收站可见 → 管理员恢复
        st, r = req(base, "/social/self-op", "POST", {"id": pid, "op": "delete"}, ta)
        assert st == 200 and r.get("ok"), (st, r)
        cur = kv_get(base, adm, pid)
        assert cur and cur.get("deleted") is True, cur
        st, tr = req(base, "/mod/trash", token=adm)
        assert st == 200 and any(x.get("id") == pid for x in tr.get("social", [])), tr
        st, r = req(base, "/social/op", "POST", {"kind": "post", "id": pid, "op": "restore"}, adm)
        assert st == 200 and r.get("ok"), (st, r)
        assert kv_get(base, adm, pid).get("deleted") is False

        # 6. 管理员删帖 → 回收站 → 恢复
        st, r = req(base, "/social/op", "POST", {"kind": "post", "id": pid, "op": "delete"}, adm)
        assert st == 200 and r.get("ok"), (st, r)
        assert kv_get(base, adm, pid).get("deleted") is True
        st, r = req(base, "/social/op", "POST", {"kind": "post", "id": pid, "op": "restore"}, adm)
        assert st == 200 and r.get("ok"), (st, r)
        assert kv_get(base, adm, pid).get("deleted") is False
        print("PASS: v31.1 作者编辑/删除与管理员锁帖/删帖权限闭环全部通过（12 项断言组）")
    finally:
        p.terminate()
        try:
            p.wait(timeout=5)
        except Exception:
            p.kill()


if __name__ == "__main__":
    main()
