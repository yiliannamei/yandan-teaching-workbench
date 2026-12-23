#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""_DB_LOCK 不可重入自锁回归（纯标准库，临时端口 + 临时 DATA_DIR）。

回归点：h_post_new / h_post_reply 曾在 `with _DB_LOCK, conn() as c:` 内调用
_attach_list(body)，其内部 attach_cfg() 再次 `with _DB_LOCK` 导致永久自锁，
整站所有后续请求（含 /api/ping）全部超时。

覆盖：
  1. POST /api/posts 带 attach: []
  2. POST /api/posts 带真实附件列表
  3. POST /api/posts/<id>/reply 带 attach: []
  4. POST /api/posts/<id>/reply 带真实附件列表
每个请求后立即 /api/ping 证明未死锁，并核对附件落库（posts/replies.attach、
attachments、attachment_links）。
"""
import json
import os
import shutil
import socket
import sqlite3
import struct
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zlib

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADMIN_CODE = "YD-LOCKTEST"
OK = 0
BAD = 0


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


def api(base, path, method="GET", body=None, token=None, raw=None, headers=None, timeout=6):
    hs = dict(headers or {})
    data = raw if raw is not None else (json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None)
    if data is not None and raw is None:
        hs["Content-Type"] = "application/json"
    if token:
        hs["X-Token"] = token
    r = urllib.request.Request(base + "/api" + path, data=data, headers=hs, method=method)
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            blob = resp.read()
            hdr = dict(resp.headers)
            st = resp.status
    except urllib.error.HTTPError as e:
        blob, hdr, st = e.read(), dict(e.headers), e.code
    try:
        d = json.loads(blob.decode("utf-8"))
    except Exception:
        d = {}
    is_json = "json" in hdr.get("Content-Type", "").lower()
    return st, d, is_json


def ping_ok(base, label):
    try:
        st, d, is_json = api(base, "/ping", timeout=4)
        check(label + " 后 /api/ping 立即成功（无死锁）", st == 200 and d.get("ok") and is_json, st)
    except Exception as e:
        check(label + " 后 /api/ping 立即成功（无死锁）", False, e)


def png_bytes():
    def chunk(t, d):
        c = t + d
        return struct.pack(">I", len(d)) + c + struct.pack(">I", zlib.crc32(c) & 0xffffffff)
    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(b"\x00\x1a\x3b\x5c"))
            + chunk(b"IEND", b""))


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
                raise RuntimeError("服务启动失败：" + p.stdout.read(3000).decode("utf-8", "ignore"))
            time.sleep(0.1)
    raise RuntimeError("服务启动超时")


def main():
    global OK, BAD
    print("=== _DB_LOCK 重入死锁回归 ===")
    tmp = tempfile.mkdtemp(prefix="lockreent_")
    proc, base = start(tmp)
    try:
        st, d, is_json = api(base, "/auth/login", "POST", {"name": "管理员", "pwd": ADMIN_CODE})
        check("管理员登录", st == 200 and d.get("ok") and is_json, st)
        token = d.get("token") or ""
        check("拿到会话令牌", len(token) >= 32)

        # 真实附件上传（走 /api/share/file，供发帖/回帖引用）
        png = png_bytes()
        st, up, is_json = api(base, "/share/file?name=lock_p1.png", "POST", token=token, raw=png)
        check("上传发帖附件 PNG", st == 200 and up.get("ok") and is_json, up.get("name"))
        att1 = {"name": up["name"], "size": up["size"], "type": "image/png", "url": up["url"], "key": ""}
        st, up2, is_json = api(base, "/share/file?name=lock_r1.png", "POST", token=token, raw=png)
        check("上传回帖附件 PNG", st == 200 and up2.get("ok") and is_json, up2.get("name"))
        att2 = {"name": up2["name"], "size": up2["size"], "type": "image/png", "url": up2["url"], "key": ""}

        # 1) 发帖 attach: []
        st, p1, is_json = api(base, "/posts", "POST", {
            "title": "锁重入回归-空附件数组", "body": "attach=[] 不得死锁", "board": "教学研讨", "attach": []}, token=token)
        check("POST /api/posts attach=[] 成功", st == 200 and p1.get("ok") and is_json, st)
        ping_ok(base, "发帖 attach=[]")
        pid1 = (p1.get("post") or {}).get("id")

        # 2) 发帖带真实附件列表
        st, p2, is_json = api(base, "/posts", "POST", {
            "title": "锁重入回归-真实附件", "body": "带 PNG 附件发帖", "board": "教学研讨", "attach": [att1]}, token=token)
        check("POST /api/posts 带真实附件成功", st == 200 and p2.get("ok") and is_json, st)
        ping_ok(base, "发帖带真实附件")
        pid2 = (p2.get("post") or {}).get("id")
        atts = (p2.get("post") or {}).get("attach") or []
        check("发帖返回附件元信息", isinstance(atts, list) and len(atts) == 1 and atts[0].get("url") == up["url"], atts)

        # 3) 回帖 attach: []
        st, r1, is_json = api(base, "/posts/%s/reply" % pid1, "POST",
                              {"body": "回帖 attach=[] 不得死锁", "attach": []}, token=token)
        check("POST /reply attach=[] 成功", st == 200 and r1.get("ok") and is_json, st)
        ping_ok(base, "回帖 attach=[]")

        # 4) 回帖带真实附件列表
        st, r2, is_json = api(base, "/posts/%s/reply" % pid2, "POST",
                              {"body": "回帖带 PNG 附件", "attach": [att2]}, token=token)
        check("POST /reply 带真实附件成功", st == 200 and r2.get("ok") and is_json, st)
        ping_ok(base, "回帖带真实附件")
        ratt = (r2.get("reply") or {}).get("attach") or []
        if isinstance(ratt, str):   # 回帖 POST 响应沿用历史字符串形态，GET /posts/<id> 返回数组
            try:
                ratt = json.loads(ratt)
            except Exception:
                ratt = []
        check("回帖返回附件元信息", isinstance(ratt, list) and len(ratt) == 1 and ratt[0].get("url") == up2["url"], ratt)

        st, detail, is_json = api(base, "/posts/" + pid2, token=token)
        reps = ((detail.get("post") or {}).get("replyList")) or []
        check("GET /posts/<id> 含带附件回帖", st == 200 and is_json and any(
            (x.get("attach") or [{}])[0].get("url") == up2["url"] for x in reps if x.get("attach")), len(reps))

        # 数据库落库复核
        db = os.path.join(tmp, "data", "workbench.db")
        con = sqlite3.connect("file:" + db + "?mode=ro", uri=True)
        con.row_factory = sqlite3.Row
        a1 = json.loads(con.execute("SELECT attach FROM posts WHERE id=?", (pid2,)).fetchone()["attach"] or "[]")
        b1 = json.loads(con.execute("SELECT attach FROM replies WHERE post_id=? ORDER BY created_at DESC LIMIT 1",
                                    (pid2,)).fetchone()["attach"] or "[]")
        check("posts.attach 落库", len(a1) == 1 and a1[0]["url"] == up["url"], a1)
        check("replies.attach 落库", len(b1) == 1 and b1[0]["url"] == up2["url"], b1)
        names = [r["name"] for r in con.execute("SELECT name FROM attachments").fetchall()]
        check("attachments 台账含两张图", up["name"] in names and up2["name"] in names, names)
        links = con.execute("SELECT target_type,target_id FROM attachment_links").fetchall()
        check("attachment_links 含 post 与 comment 关联",
              any(x["target_type"] == "post" and x["target_id"] == pid2 for x in links)
              and any(x["target_type"] == "comment" for x in links), len(links))
        check("integrity_check=ok", con.execute("PRAGMA integrity_check").fetchone()[0] == "ok")
        con.close()
    finally:
        try:
            proc.terminate()
            proc.wait(timeout=5)
        except Exception:
            try:
                proc.kill()
            except Exception:
                pass
        shutil.rmtree(tmp, ignore_errors=True)
    print("结果：%d PASS / %d FAIL" % (OK, BAD))
    return 1 if BAD else 0


if __name__ == "__main__":
    sys.exit(main())
