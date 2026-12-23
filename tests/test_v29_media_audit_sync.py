#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v29.0 音频附件审核态 ⇄ kv('multimedia') 联动回归（纯标准库，隔离 DB / 临时端口）。

覆盖：
  教师上传 mp3 → 附件 pending（安全策略不变）→ 管理员 approve →
  /api/media/assets 与 kv('multimedia') 同时可见 → 播放量回写不丢 status →
  reject 后两处同时隐藏、审核/审计记录保留 → restore 后两处同时恢复。
"""
import json
import os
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
ADMIN_CODE = "YD-V29AUDITTEST"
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


def req(base, path, method="GET", body=None, token=None, raw=None, ctype=None):
    hs = {}
    data = raw
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        hs["Content-Type"] = "application/json"
    elif ctype:
        hs["Content-Type"] = ctype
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


def kv_items(base, url, token=None):
    st, r = req(base, "/kv?ns=multimedia", token=token)
    return [v for k, v in (r.get("data") or {}).items()
            if k.startswith("item_") and isinstance(v, dict) and v.get("url") == url]


def main():
    with tempfile.TemporaryDirectory() as tmp:
        proc, base = start(tmp)
        try:
            st, r = req(base, "/auth/login", "POST", {"name": "管理员", "pwd": ADMIN_CODE})
            admin = r.get("token") if st == 200 and r.get("ok") else None
            st, r = req(base, "/auth/register", "POST",
                        {"name": "音频教师", "pwd": "Test12345", "role": "teacher", "code": ADMIN_CODE})
            teacher = r.get("token") if st == 200 and r.get("ok") else None
            check("管理员与教师登录", bool(admin and teacher))

            fname = "Dj test-audio.mp3"
            payload = b"ID3\x03\x00\x00\x00\x00\x00\x10" + b"\x00" * 1024
            st, up = req(base, "/share/file?name=" + urllib.parse.quote(fname),
                         "POST", token=teacher, raw=payload, ctype="audio/mpeg")
            check("教师上传 mp3 成功", st == 200 and up.get("ok"), up)
            url = up.get("url") or ("/share_files/" + fname)
            st, atts = req(base, "/attachments", token=teacher)
            mine = [x for x in atts.get("items", []) if x.get("name") == fname]
            check("非管理员音视频仍须人工审核（pending）",
                  len(mine) == 1 and mine[0]["status"] == "pending" and mine[0]["kind"] == "media", mine)
            aid = mine[0]["id"] if mine else ""
            st, assets = req(base, "/media/assets")
            check("pending 时 /media/assets 不可见", not any(x.get("url") == url for x in assets.get("list", [])))
            check("pending 时 kv('multimedia') 不可见", len(kv_items(base, url)) == 0)

            st, r = req(base, "/attachments/audit", "POST", {"id": aid, "op": "approve"}, teacher)
            check("教师无审核权限", st == 403 and not r.get("ok"), st)
            st, r = req(base, "/attachments/audit", "POST", {"id": aid, "op": "approve"}, admin)
            check("管理员 approve 成功", st == 200 and r.get("status") == "approved", r)
            st, assets = req(base, "/media/assets")
            vis = [x for x in assets.get("list", []) if x.get("url") == url]
            items = kv_items(base, url)
            check("approve 后 /api/media/assets 可见", len(vis) == 1, vis)
            check("approve 后 kv('multimedia') 同步且字段对齐",
                  len(items) == 1 and items[0].get("status") == "approved"
                  and items[0].get("src") == "upload" and items[0].get("kind") == "music"
                  and items[0].get("author") == "音频教师" and items[0].get("title") == "Dj test-audio",
                  items)

            # 教师回写播放量（不带 status）不得自抬为 approved，也不得抹掉审核态
            it = dict(items[0])
            it["plays"] = 3
            it.pop("status", None)
            st, r = req(base, "/kv", "POST", {"ns": "multimedia", "k": "item_" + it["id"], "v": it}, teacher)
            after = kv_items(base, url, admin)
            check("非免审教师回写回到 pending 而非抹掉 status", st == 200 and len(after) == 1
                  and after[0].get("status") == "pending" and after[0].get("plays") == 3, after)
            check("pending 条目对访客不可见", len(kv_items(base, url)) == 0)
            # 免审管理员回写播放量（不带 status）须补默认 approved
            st, r = req(base, "/attachments/audit", "POST", {"id": aid, "op": "restore"}, admin)
            it = dict(kv_items(base, url)[0])
            it["plays"] = 5
            it.pop("status", None)
            st, r = req(base, "/kv", "POST", {"ns": "multimedia", "k": "item_" + it["id"], "v": it}, admin)
            after = kv_items(base, url)
            check("免审回写不抹掉 status", st == 200 and len(after) == 1
                  and after[0].get("status") == "approved" and after[0].get("plays") == 5, after)

            st, r = req(base, "/attachments/audit", "POST",
                        {"id": aid, "op": "reject", "reason": "内容复核"}, admin)
            check("管理员 reject 成功", st == 200 and r.get("status") == "rejected", r)
            st, assets = req(base, "/media/assets")
            check("reject 后 /api/media/assets 隐藏", not any(x.get("url") == url for x in assets.get("list", [])))
            check("reject 后 kv('multimedia') 下架", len(kv_items(base, url)) == 0)
            con = sqlite3.connect(os.path.join(tmp, "data", "workbench.db"))
            na = con.execute("SELECT COUNT(*) FROM audit WHERE action='审核附件:退回' AND target=?",
                             ("attachments#" + aid,)).fetchone()[0]
            no = con.execute("SELECT COUNT(*) FROM attachment_ops WHERE attach_id=? AND op LIKE '审核:%'",
                             (aid,)).fetchone()[0]
            con.close()
            check("审核与操作日志未受影响", na >= 1 and no >= 2, (na, no))

            st, r = req(base, "/attachments/audit", "POST", {"id": aid, "op": "restore"}, admin)
            check("管理员 restore 成功", st == 200 and r.get("status") == "approved", r)
            st, assets = req(base, "/media/assets")
            check("restore 后两处同时恢复",
                  any(x.get("url") == url for x in assets.get("list", [])) and len(kv_items(base, url)) == 1)
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.kill()
    print("  RESULT: %d passed, %d failed" % (OK, BAD))
    return 0 if BAD == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
