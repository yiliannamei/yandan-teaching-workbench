#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v31.0 封闭论坛全链路闭环自测（纯标准库，隔离 DB / 临时端口）。

覆盖：版本口径 → 登录鉴权与角色边界 → 发帖(带 zone/附件) → 回帖/评论 →
附件上传与 Range 206 播放 → 搜索(FTS5+拼音) → 编辑历史 Diff → 投票 →
锁定后禁回帖(403) → 解锁 → 软删除/回收站/恢复 → 审核联动 KV →
数据总览与 cleanup dry_run → 归属补齐 dry_run/执行/幂等 →
演示样例 seed/clear 无损还原 → 实时在线 presence(WS/SSE) 与未读/@提醒接口。

绝不触碰生产库 data/workbench.db、share_files 媒体、线上服务 PID 19992 与 ngrok 隧道。
"""
import base64
import datetime
import json
import os
import socket
import sqlite3
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADMIN_CODE = "YD-V31CLOSEDLOOP"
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


def req(base, path, method="GET", body=None, token=None, raw=None, ctype=None, headers=None):
    hs = dict(headers or {})
    data = None
    if raw is not None:
        data = raw
        hs["Content-Type"] = ctype or "application/octet-stream"
    elif body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        hs["Content-Type"] = "application/json"
    if token:
        hs["X-Token"] = token
    r = urllib.request.Request(base + "/api" + path, data=data, headers=hs, method=method)
    try:
        with urllib.request.urlopen(r, timeout=30) as resp:
            content = resp.read()
            try:
                return resp.status, json.loads(content.decode("utf-8"))
            except Exception:
                return resp.status, content
    except urllib.error.HTTPError as e:
        content = e.read()
        try:
            return e.code, json.loads(content.decode("utf-8"))
        except Exception:
            return e.code, content


def raw_get(base, path, token=None, headers=None):
    hs = dict(headers or {})
    if token:
        hs["X-Token"] = token
    # 文件名含空格时按 URL 规范转义（?inline=1 等查询串保留）
    parts = path.split("?", 1)
    safe_path = urllib.parse.quote(parts[0], safe="/%")
    full = base + safe_path + ("?" + parts[1] if len(parts) > 1 else "")
    r = urllib.request.Request(full, headers=hs, method="GET")
    try:
        with urllib.request.urlopen(r, timeout=15) as resp:
            return resp.status, dict(resp.headers), resp.read()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers), e.read()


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


def iso_now():
    return datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S")


def social_post(pid, author, title="v31 闭环验证话题", body="v31 封闭论坛闭环正文",
                board="edu", zone="teaching", attaches=None):
    d = {"id": pid, "title": title, "body": body, "author": author, "board": board,
         "tags": ["v31"], "likes": [], "reacts": {}, "views": 0, "at": iso_now()}
    if zone is not None:
        d["zone"] = zone
    if attaches is not None:
        d["attaches"] = attaches
    return d


def kv_get(base, key, token=None):
    st, r = req(base, "/kv?ns=social", token=token)
    return (r.get("data") or {}).get(key) if isinstance(r, dict) else None


def upload(base, name, payload, token, ctype="application/octet-stream"):
    return req(base, "/share/file?name=" + urllib.parse.quote(name), "POST",
               token=token, raw=payload, ctype=ctype)


class MiniWS(object):
    """最小 RFC6455 客户端：仅用于验证 /ws 握手、presence 与广播。"""

    def __init__(self, base, name, route="overview"):
        u = urllib.parse.urlparse(base)
        self.sock = socket.create_connection((u.hostname, u.port), timeout=6)
        key = base64.b64encode(os.urandom(16)).decode("ascii")
        hs = ("GET /ws HTTP/1.1\r\nHost: %s:%d\r\nUpgrade: websocket\r\n"
              "Connection: Upgrade\r\nSec-WebSocket-Key: %s\r\n"
              "Sec-WebSocket-Version: 13\r\n\r\n" % (u.hostname, u.port, key))
        self.sock.sendall(hs.encode("ascii"))
        buf = b""
        while b"\r\n\r\n" not in buf:
            buf += self.sock.recv(4096)
        self.handshake = buf.split(b"\r\n\r\n", 1)[0].decode("latin-1")
        self.sock.settimeout(4)
        self.send({"type": "hello", "name": name, "route": route})

    def send(self, obj):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        mask = os.urandom(4)
        head = bytearray([0x81])
        n = len(data)
        if n < 126:
            head.append(0x80 | n)
        elif n < 65536:
            head.append(0x80 | 126)
            head += struct.pack("!H", n)
        else:
            head.append(0x80 | 127)
            head += struct.pack("!Q", n)
        payload = bytes(data[i] ^ mask[i % 4] for i in range(n))
        self.sock.sendall(bytes(head) + mask + payload)

    def _read_exact(self, n):
        buf = b""
        while len(buf) < n:
            chunk = self.sock.recv(n - len(buf))
            if not chunk:
                raise ConnectionError("closed")
            buf += chunk
        return buf

    def read_events(self, want=None, timeout=4):
        self.sock.settimeout(timeout)
        out, deadline = [], time.time() + timeout
        while time.time() < deadline:
            try:
                b1, b2 = self._read_exact(2)
            except (socket.timeout, ConnectionError):
                break
            op = b1 & 0x0F
            ln = b2 & 0x7F
            if ln == 126:
                ln = struct.unpack("!H", self._read_exact(2))[0]
            elif ln == 127:
                ln = struct.unpack("!Q", self._read_exact(8))[0]
            payload = self._read_exact(ln) if ln else b""
            if op == 0x8:
                break
            if op != 0x1:
                continue
            try:
                out.append(json.loads(payload.decode("utf-8")))
            except Exception:
                continue
            if want and any(x.get("type") == want for x in out):
                break
        return out

    def close(self):
        try:
            self.sock.close()
        except Exception:
            pass


def read_sse(base, name, route, want, timeout=8):
    """打开 SSE 流，返回握手状态与收集到的事件列表。"""
    events = []

    def worker():
        try:
            u = base + "/api/stream?name=" + urllib.parse.quote(name) + "&route=" + urllib.parse.quote(route)
            with urllib.request.urlopen(u, timeout=timeout) as r:
                status[0] = r.status
                ctype[0] = r.headers.get("Content-Type", "")
                deadline = time.time() + timeout
                while time.time() < deadline:
                    line = r.readline()
                    if not line:
                        break
                    s = line.decode("utf-8", "ignore").strip()
                    if s.startswith("data: "):
                        try:
                            events.append(json.loads(s[6:]))
                        except Exception:
                            pass
                        if want and any(x.get("type") == want for x in events):
                            break
        except Exception:
            pass

    status, ctype = [0], [""]
    t = threading.Thread(target=worker, daemon=True)
    t.start()
    return t, status, ctype, events


def main():
    print("== v31.0 封闭论坛全链路闭环自测 ==")
    with tempfile.TemporaryDirectory() as tmp:
        proc, base = start(tmp)
        try:
            # ---------- 0. 版本口径 ----------
            st, ping = req(base, "/ping")
            check("GET /api/ping version=32.0", st == 200 and ping.get("version") == "32.0", ping.get("version"))
            st, h = req(base, "/health")
            check("GET /api/health ver=32.0", st == 200 and h.get("ver") == "32.0", h.get("ver"))
            st, hz = req(base, "/healthz")
            check("GET /api/healthz ver=32.0", st == 200 and hz.get("ver") == "32.0", hz.get("ver"))
            st, fs = req(base, "/forum/stats")
            check("GET /api/forum/stats version=32.0", st == 200 and fs.get("version") == "32.0", fs.get("version"))
            st, om = req(base, "/open/meta")
            check("GET /api/open/meta version=32.0", st == 200 and om.get("version") == "32.0", om.get("version"))
            st, em = req(base, "/export/meta")
            check("GET /api/export/meta 游客 403", st == 403 and not em.get("ok"), st)

            # ---------- 1. 登录鉴权与角色边界 ----------
            st, r = req(base, "/auth/login", "POST", {"name": "管理员", "pwd": ADMIN_CODE})
            admin = r.get("token") if st == 200 and r.get("ok") else None
            st, r = req(base, "/auth/register", "POST",
                        {"name": "V31教师甲", "pwd": "Test12345", "role": "teacher", "code": ADMIN_CODE})
            teacher = r.get("token") if st == 200 and r.get("ok") else None
            st, r = req(base, "/auth/register", "POST",
                        {"name": "V31教师乙", "pwd": "Test12345", "role": "teacher", "code": ADMIN_CODE})
            teacher2 = r.get("token") if st == 200 and r.get("ok") else None
            check("管理员登录 + 双教师注册", bool(admin and teacher and teacher2))
            st, em = req(base, "/export/meta", token=admin)
            check("GET /api/export/meta version=32.0", st == 200 and em.get("version") == "32.0", em.get("version"))

            st, guest_posts = req(base, "/posts")
            st2, guest_kv = req(base, "/kv?ns=social")
            check("游客只读：帖子与 social KV 可读", st == 200 and guest_posts.get("ok")
                  and st2 == 200 and guest_kv.get("ok"))
            for label, path, body in (
                ("发帖", "/posts", {"title": "游客禁发", "body": "x"}),
                ("social 写", "/kv", {"ns": "social", "k": "post_p_guest", "v": social_post("p_guest", "游客")}),
                ("治理", "/social/op", {"kind": "post", "id": "p_x", "op": "lock"}),
                ("归属补齐", "/mod/backfill-zones", {"dry_run": True}),
            ):
                s, rr = req(base, path, "POST", body)
                check("游客禁%s（403）" % label, s == 403 and not rr.get("ok"), s)
            for label, path, body in (
                ("治理", "/social/op", {"kind": "post", "id": "p_x", "op": "lock"}),
                ("归属补齐", "/mod/backfill-zones", {"dry_run": True}),
                ("清理", "/admin/cleanup", {"dry_run": True}),
            ):
                s, rr = req(base, path, "POST", body, teacher)
                check("教师禁%s（403）" % label, s == 403 and not rr.get("ok"), s)
            s, rr = req(base, "/posts", "POST", {"title": "教师投稿", "body": "合法内容"}, teacher)
            check("教师可投稿 legacy 帖子", s == 200 and rr.get("ok"), rr.get("error"))
            legacy_pid = rr.get("post", {}).get("id") if rr.get("ok") else ""

            # ---------- 2. 附件上传与 Range 206 播放 ----------
            png = (b"\x89PNG\r\n\x1a\n" + b"\x00" * 16 + b"IEND\xaeB`\x82" + b"v31" * 20)
            mp3 = b"ID3\x03\x00\x00\x00\x00\x00\x10" + bytes(range(256)) * 2
            st, up_png = upload(base, "v31 closed img.png", png, teacher, "image/png")
            st2, up_mp3 = upload(base, "v31 closed audio.mp3", mp3, teacher, "audio/mpeg")
            check("教师上传 PNG 附件", st == 200 and up_png.get("ok"), up_png.get("error"))
            check("教师上传 MP3 附件", st2 == 200 and up_mp3.get("ok"), up_mp3.get("error"))
            png_url = up_png.get("url") or "/share_files/v31 closed img.png"
            mp3_url = up_mp3.get("url") or "/share_files/v31 closed audio.mp3"
            st, atts = req(base, "/attachments", token=admin)
            for a in atts.get("items", []):
                if a.get("name") in ("v31 closed img.png", "v31 closed audio.mp3") and a.get("status") != "approved":
                    req(base, "/attachments/audit", "POST", {"id": a["id"], "op": "approve"}, admin)
            st, hd, body = raw_get(base, mp3_url, admin, {"Range": "bytes=0-15"})
            cr = hd.get("Content-Range") or hd.get("content-range") or ""
            check("附件 Range 206 分段播放", st == 206 and len(body) == 16 and cr.endswith("/%d" % len(mp3)),
                  (st, cr, len(body)))
            st, hd, body = raw_get(base, mp3_url + "?inline=1", admin)
            check("附件 inline 播放返回音频 MIME", st == 200 and "audio/mpeg" in (hd.get("Content-Type") or ""),
                  hd.get("Content-Type"))

            # ---------- 3. 带 zone/附件的发帖、回帖/评论 ----------
            attach_meta = [{"name": "v31 closed img.png", "size": len(png), "type": "image/png", "url": png_url}]
            st, lp = req(base, "/posts", "POST", {
                "title": "燕丹封闭论坛科学实验课例 kxsy",
                "body": "v31 闭环验证：科学实验教学设计，含附件与编辑历史。",
                "board": "小学科学课例", "tags": ["v31", "科学实验"], "attach": attach_meta,
            }, teacher)
            check("legacy 发帖带附件", st == 200 and lp.get("ok") and len(lp["post"].get("attach") or []) == 1,
                  lp.get("error"))
            legacy_pid = lp.get("post", {}).get("id") or legacy_pid
            req(base, "/mod/act", "POST", {"type": "legacy_post", "id": legacy_pid, "op": "approve"}, admin)
            st, lr = req(base, "/posts/" + legacy_pid + "/reply", "POST",
                         {"body": "教师乙回帖：实验材料清单已核对", "attach": attach_meta}, teacher2)
            check("legacy 回帖（含附件）", st == 200 and lr.get("ok"), lr.get("error"))
            if lr.get("ok"):
                req(base, "/mod/act", "POST", {"type": "legacy_reply", "id": lr["reply"]["id"],
                                               "op": "approve"}, admin)

            st, r = req(base, "/kv", "POST", {"ns": "social", "k": "post_p_v31_topic1", "v": social_post(
                "p_v31_topic1", "V31教师甲", "【教学工坊】封闭论坛科学实验复盘",
                "科学实验分组观察与证据链记录，@V31教师乙 请补充建议。", attaches=attach_meta)}, teacher)
            check("social 发帖带 zone + 附件", st == 200 and r.get("ok"), r.get("error"))
            pv = kv_get(base, "post_p_v31_topic1", admin)
            check("social 新帖 zone 与附件均入库", pv.get("zone") == "teaching" and len(pv.get("attaches") or []) == 1,
                  (pv.get("zone"), len(pv.get("attaches") or [])))
            check("新帖按审核策略进入 pending", pv.get("status") == "pending", pv.get("status"))
            req(base, "/mod/act", "POST", {"type": "post", "id": "p_v31_topic1", "op": "approve"}, admin)
            pv = kv_get(base, "post_p_v31_topic1", admin)
            check("管理员审核通过联动 KV 状态", pv.get("status") == "approved", pv.get("status"))
            st, r = req(base, "/kv", "POST", {"ns": "social", "k": "post_p_v31_defaultzone", "v": social_post(
                "p_v31_defaultzone", "V31教师甲", "默认归属检验话题", board="wb", zone=None)}, teacher)
            dv = kv_get(base, "post_p_v31_defaultzone", admin)
            check("新建 social post 无 zone 按 board 默认归属", dv.get("zone") == "aiwork", dv.get("zone"))
            st, r = req(base, "/kv", "POST", {"ns": "social", "k": "cmt_p_v31_topic1", "v": [
                {"id": "c_v31_1", "author": "V31教师乙", "text": "已核对器材清单，@V31教师甲 可补充安全预案",
                 "at": iso_now(), "likes": []}]}, teacher2)
            check("social 评论写入", st == 200 and r.get("ok"), r.get("error"))
            req(base, "/mod/act", "POST", {"type": "comment", "id": "c_v31_1",
                                           "pid": "p_v31_topic1", "op": "approve"}, admin)

            # ---------- 4. 搜索（FTS5 + 拼音） ----------
            st, sp = req(base, "/search/pro?q=" + urllib.parse.quote("燕丹封闭论坛科学实验课例"), token=admin)
            check("FTS5 中文检索命中", st == 200 and sp.get("total", 0) >= 1
                  and "fts5" in str(sp.get("engine")), (sp.get("engine"), sp.get("total")))
            st, spp = req(base, "/search/pro?q=kxsy", token=admin)
            check("拼音首字母检索命中", st == 200 and spp.get("total", 0) >= 1
                  and "py" in str(spp.get("engine")), (spp.get("engine"), spp.get("total")))

            # ---------- 5. 编辑历史 Diff ----------
            st, ed = req(base, "/posts/" + legacy_pid, "PUT", {
                "title": "燕丹封闭论坛科学实验课例 kxsy（修订版）",
                "body": "v31 闭环验证：科学实验教学设计，补充安全预案与观察记录表。",
                "tags": ["v31", "科学实验", "修订"],
            }, teacher)
            check("编辑 legacy 帖子", st == 200 and ed.get("ok"), ed.get("error"))
            st, revs = req(base, "/posts/" + legacy_pid + "/revs", token=teacher)
            check("编辑历史版本列表可读", st == 200 and len(revs.get("revs") or []) >= 1,
                  len(revs.get("revs") or []))
            if revs.get("revs"):
                rv = revs["revs"][-1]["rev"]
                st, one = req(base, "/posts/%s/revs/%s" % (legacy_pid, rv), token=teacher)
                check("编辑历史 Diff 可读", st == 200 and bool(one.get("diff")), (rv, len(one.get("diff") or "")))

            # ---------- 6. 投票 ----------
            poll = {"id": "pl_v31_1", "postId": "p_v31_topic1", "q": "科学实验分组人数建议？",
                    "opts": ["3 人一组", "4 人一组"], "multi": False, "anon": False,
                    "votes": {}, "author": "V31教师甲", "at": iso_now()}
            st, r = req(base, "/kv", "POST", {"ns": "social", "k": "pl_pl_v31_1", "v": poll}, teacher)
            check("发起投票", st == 200 and r.get("ok"), r.get("error"))
            poll["votes"] = {"V31教师乙": [1]}
            st, r = req(base, "/kv", "POST", {"ns": "social", "k": "pl_pl_v31_1", "v": poll}, teacher2)
            check("教师乙参与投票", st == 200 and r.get("ok"), r.get("error"))
            pv2 = kv_get(base, "pl_pl_v31_1", admin)
            check("投票结果落库", (pv2 or {}).get("votes", {}).get("V31教师乙") == [1])

            # ---------- 7. 锁定后禁回帖(403) → 解锁 ----------
            st, r = req(base, "/social/op", "POST", {"kind": "post", "id": "p_v31_topic1", "op": "lock"}, admin)
            check("管理员锁定 social 话题", st == 200 and r.get("ok") and r["item"].get("locked"), r.get("error"))
            cmts = kv_get(base, "cmt_p_v31_topic1", admin) or []
            cmts2 = cmts + [{"id": "c_v31_locked", "author": "V31教师乙", "text": "锁定后试图回帖",
                             "at": iso_now(), "likes": []}]
            st, r = req(base, "/kv", "POST", {"ns": "social", "k": "cmt_p_v31_topic1", "v": cmts2}, teacher2)
            check("锁定后新增 social 评论被拒 403", st == 403 and not r.get("ok"), (st, r.get("error")))
            st, r = req(base, "/social/op", "POST", {"kind": "post", "id": "p_v31_topic1", "op": "unlock"}, admin)
            check("管理员解锁 social 话题", st == 200 and r.get("ok") and not r["item"].get("locked"))
            st, r = req(base, "/kv", "POST", {"ns": "social", "k": "cmt_p_v31_topic1", "v": cmts2}, teacher2)
            check("解锁后可继续评论", st == 200 and r.get("ok"), r.get("error"))
            req(base, "/mod/act", "POST", {"type": "comment", "id": "c_v31_locked",
                                           "pid": "p_v31_topic1", "op": "approve"}, admin)
            st, r = req(base, "/posts/" + legacy_pid + "/op", "POST", {"op": "lock"}, admin)
            check("管理员锁定 legacy 帖子", st == 200 and r.get("ok"))
            st, r = req(base, "/posts/" + legacy_pid + "/reply", "POST", {"body": "锁定后回帖"}, teacher2)
            check("锁定后 legacy 回帖被拒 403", st == 403 and not r.get("ok"), st)
            st, r = req(base, "/posts/" + legacy_pid + "/op", "POST", {"op": "unlock"}, admin)
            check("管理员解锁 legacy 帖子", st == 200 and r.get("ok"))

            # ---------- 8. 软删除 / 回收站 / 恢复 ----------
            st, r = req(base, "/social/op", "POST",
                        {"kind": "post", "id": "p_v31_topic1", "op": "delete", "reason": "闭环回收站测试"}, admin)
            check("social 话题软删除", st == 200 and r.get("ok") and r["item"].get("deleted"), r.get("error"))
            st, trash = req(base, "/mod/trash", token=admin)
            check("回收站列出已删 social 话题", st == 200 and any(
                x.get("id") == "p_v31_topic1" for x in trash.get("social", [])))
            st, r = req(base, "/social/op", "POST", {"kind": "post", "id": "p_v31_topic1", "op": "restore"}, admin)
            check("social 话题恢复", st == 200 and r.get("ok") and not r["item"].get("deleted"))
            st, r = req(base, "/social/op", "POST",
                        {"kind": "comment", "id": "c_v31_locked", "pid": "p_v31_topic1", "op": "delete"}, admin)
            check("social 评论软删除", st == 200 and r.get("ok") and r["item"].get("deleted"), r.get("error"))
            st, r = req(base, "/social/op", "POST",
                        {"kind": "comment", "id": "c_v31_locked", "pid": "p_v31_topic1", "op": "restore"}, admin)
            check("social 评论恢复", st == 200 and r.get("ok") and not r["item"].get("deleted"))
            st, r = req(base, "/posts/" + legacy_pid + "/op", "POST", {"op": "delete"}, admin)
            check("legacy 帖子软删除", st == 200 and r.get("ok"))
            st, trash = req(base, "/mod/trash", token=admin)
            check("回收站列出已删 legacy 帖子", any(x.get("id") == legacy_pid for x in trash.get("posts", [])))
            st, r = req(base, "/posts/" + legacy_pid + "/op", "POST", {"op": "restore"}, admin)
            check("legacy 帖子恢复", st == 200 and r.get("ok"))

            # ---------- 9. 数据总览、cleanup dry_run、归属补齐 ----------
            st, ov = req(base, "/mod/overview", token=admin)
            check("数据总览可读", st == 200 and ov.get("ok") and "totals" in ov and "byzone" in ov)
            st, cl = req(base, "/admin/cleanup", "POST", {"dry_run": True}, admin)
            check("cleanup dry_run 只出清单", st == 200 and cl.get("ok") and cl.get("dry_run") is True,
                  cl.get("counts"))
            # 在隔离库中模拟两条历史 zone 缺失数据（入口已杜绝新建留空）
            db_file = os.path.join(tmp, "data", "workbench.db")
            c0 = sqlite3.connect(db_file, timeout=10)
            c0.execute("PRAGMA journal_mode=WAL")
            for k in ("post_p_v31_topic1", "post_p_v31_defaultzone"):
                row = c0.execute("SELECT v FROM kv WHERE ns='social' AND k=?", (k,)).fetchone()
                if row:
                    d = json.loads(row[0])
                    d.pop("zone", None)
                    c0.execute("UPDATE kv SET v=? WHERE ns='social' AND k=?",
                               (json.dumps(d, ensure_ascii=False), k))
            c0.commit()
            c0.close()
            st, bf = req(base, "/mod/backfill-zones", "POST", {"dry_run": True}, admin)
            check("归属补齐 dry_run 返回 plan", st == 200 and bf.get("ok")
                  and bf.get("dry_run") is True and len(bf.get("plan") or []) == 2
                  and bf["counts"]["updated"] == 0, bf.get("counts"))
            check("dry_run 不改库（待补 zone 仍在）",
                  not (kv_get(base, "post_p_v31_topic1", admin) or {}).get("zone"))
            st, bf2 = req(base, "/mod/backfill-zones", "POST", {"dry_run": False}, admin)
            updated = bf2.get("updated") or []
            check("归属补齐执行态返回已更新清单", st == 200 and bf2.get("ok")
                  and bf2.get("dry_run") is False and len(updated) == 2, bf2.get("counts"))
            check("归属补齐仅补 zone、不改正文与标题", all(
                (kv_get(base, "post_" + x["id"], admin) or {}).get("zone") == x["to"]
                and (kv_get(base, "post_" + x["id"], admin) or {}).get("title") == x["title"]
                and str((kv_get(base, "post_" + x["id"], admin) or {}).get("body") or "") == "科学实验分组观察与证据链记录，@V31教师乙 请补充建议。"
                for x in updated if x["id"] == "p_v31_topic1"))
            st, bf3 = req(base, "/mod/backfill-zones", "POST", {"dry_run": False}, admin)
            check("归属补齐幂等（二次执行 0 更新）", st == 200 and len(bf3.get("updated") or []) == 0,
                  bf3.get("counts"))
            st, audit_rows = req(base, "/admin/sql?q=" + urllib.parse.quote(
                "SELECT * FROM audit WHERE action='话题归属补齐'"), token=admin)
            check("归属补齐写 audit", st == 200 and len(audit_rows.get("rows") or []) >= 1)

            # ---------- 10. 未读 / @提醒链路（含 social 评论与话题） ----------
            st, r = req(base, "/boards/visit", "POST", {"board": "教学研讨"}, teacher)
            check("进入版块打点", st == 200 and r.get("ok"))
            st, un0 = req(base, "/notices/unread", token=teacher)
            check("未读接口返回 notices / boards", st == 200 and un0.get("ok")
                  and "notices" in un0 and "boards" in un0, un0.get("boards"))
            st, r = req(base, "/kv", "POST", {"ns": "social", "k": "post_p_v31_unread", "v": social_post(
                "p_v31_unread", "V31教师乙", "教学研讨新话题触发未读", board="edu", zone="teaching")}, teacher2)
            check("教师乙发布 social 新话题", st == 200 and r.get("ok"))
            req(base, "/mod/act", "POST", {"type": "post", "id": "p_v31_unread", "op": "approve"}, admin)
            st, un1 = req(base, "/notices/unread", token=teacher)
            check("social 新话题使订阅版块未读 +1", un1.get("boards", {}).get("教学研讨", 0)
                  > un0.get("boards", {}).get("教学研讨", 0),
                  (un0.get("boards", {}).get("教学研讨"), un1.get("boards", {}).get("教学研讨")))
            st, sb = req(base, "/subs", token=teacher)
            check("/api/subs 计数同步覆盖 social 话题", st == 200 and any(
                b["name"] == "教学研讨" and b["n"] >= 1 for b in sb.get("boards", [])))
            # 教师甲发起话题，教师乙评论并 @教师甲 → 同时产生「被回复提醒 + @提醒」
            st, r = req(base, "/kv", "POST", {"ns": "social", "k": "post_p_v31_replytarget", "v": social_post(
                "p_v31_replytarget", "V31教师甲", "教师甲的话题等待回复", board="edu", zone="teaching")}, teacher)
            check("教师甲发起待回复话题", st == 200 and r.get("ok"))
            req(base, "/mod/act", "POST", {"type": "post", "id": "p_v31_replytarget", "op": "approve"}, admin)
            st, r = req(base, "/kv", "POST", {"ns": "social", "k": "cmt_p_v31_replytarget", "v": [
                {"id": "c_v31_reply_mention", "author": "V31教师乙",
                 "text": "@V31教师甲 请看这条回复与提醒", "at": iso_now(), "likes": []}]}, teacher2)
            check("social 评论带 @提及", st == 200 and r.get("ok"))
            req(base, "/mod/act", "POST", {"type": "comment", "id": "c_v31_reply_mention",
                                           "pid": "p_v31_replytarget", "op": "approve"}, admin)
            st, un2 = req(base, "/notices/unread", token=teacher)
            check("未读数随 social 回帖与 @提醒增加",
                  un2.get("notices", 0) >= un1.get("notices", 0) + 2 and un2.get("mention", 0) >= 1,
                  (un1.get("notices"), un2.get("notices"), un2.get("mention")))
            st, nl = req(base, "/notices?kind=mention", token=teacher)
            check("@提醒文案带可读话题标题且无内部编号", st == 200 and any(
                "教师甲的话题等待回复" in (x.get("text") or "") and "posts#" not in (x.get("text") or "")
                for x in nl.get("list", [])), nl.get("unread"))

            # ---------- 11. 实时 presence（WS / SSE） ----------
            st, pres = req(base, "/presence?doc=overview", token=teacher)
            check("GET /api/presence 可读（协作文档在线成员）",
                  st == 200 and pres.get("ok") and "members" in pres, pres.get("error"))
            ws = MiniWS(base, "V31教师甲", "overview")
            evs = ws.read_events("welcome", timeout=4)
            check("WebSocket 握手 101 + welcome(ws)",
                  "101" in ws.handshake and any(x.get("type") == "welcome"
                                                and x.get("transport") == "ws" for x in evs),
                  ws.handshake.splitlines()[0])
            evs_p = ws.read_events(None, timeout=2)
            online_evs = [x for x in (evs + evs_p) if x.get("type") in ("welcome", "presence")]
            check("HUB.online() 真实计入登录在线成员", any(
                any(u.get("name") == "V31教师甲" for u in (x.get("online") or []))
                for x in online_evs), [x.get("online") for x in online_evs])
            st, r = req(base, "/kv", "POST", {"ns": "social", "k": "post_p_v31_rt", "v": social_post(
                "p_v31_rt", "V31教师乙", "实时广播验证话题", board="edu", zone="teaching")}, teacher2)
            evs2 = ws.read_events("kv", timeout=4)
            check("WS 收到社交写入广播 kv", any(x.get("type") == "kv"
                                              and x.get("k") == "post_p_v31_rt" for x in evs2))
            ws.close()
            time.sleep(0.3)
            evs3 = MiniWS(base, "V31教师丙", "overview").read_events("welcome", timeout=4)
            check("WS 断开后在线成员清除", all(
                all(u.get("name") != "V31教师甲" for u in (x.get("online") or []))
                for x in evs3 if x.get("type") in ("welcome", "presence")), evs3[:1])

            t_sse, s_status, s_ctype, s_events = read_sse(base, "V31教师乙", "community", "presence", timeout=6)
            t_sse.join(timeout=6)
            check("SSE 降级通道返回 text/event-stream + welcome(sse)",
                  s_status[0] == 200 and "text/event-stream" in s_ctype[0]
                  and any(x.get("type") == "welcome" and x.get("transport") == "sse" for x in s_events),
                  (s_status[0], s_ctype[0]))
            check("SSE presence 计数真实", any(x.get("type") == "presence"
                                             for x in s_events))

            # ---------- 12. 演示样例 seed/clear 无损还原 ----------
            st, b_status = req(base, "/demo/status", token=admin)
            check("演示样例状态可读", st == 200 and b_status.get("ok"), b_status.get("error"))
            before = b_status.get("counts") or {}
            st, sd = req(base, "/demo/seed", "POST", None, admin)
            check("演示样例 seed 成功", st == 200 and sd.get("ok"), sd.get("error"))
            st, af = req(base, "/demo/status", token=admin)
            check("seed 后真实主题未被覆盖", (af.get("counts") or {}).get("topics", 0)
                  >= before.get("topics", 0) + (sd.get("added") or {}).get("zone_posts", 0))
            st, cl = req(base, "/demo/clear", "POST", None, admin)
            check("演示样例 clear 成功", st == 200 and cl.get("ok"), cl.get("error"))
            st, af2 = req(base, "/demo/status", token=admin)
            check("clear 后计数无损还原", (af2.get("counts") or {}).get("topics") == before.get("topics")
                  and (af2.get("counts") or {}).get("users") == before.get("users"),
                  ((af2.get("counts") or {}).get("topics"), before.get("topics")))
            check("真实业务话题在 seed/clear 后完整保留",
                  (kv_get(base, "post_p_v31_topic1", admin) or {}).get("title")
                  == "【教学工坊】封闭论坛科学实验复盘")

            print("\n================ v31.0 闭环测试结果：%d PASS / %d FAIL ================" % (OK, BAD))
            return 0 if BAD == 0 else 1
        finally:
            try:
                proc.terminate()
                proc.wait(timeout=6)
            except Exception:
                try:
                    proc.kill()
                except Exception:
                    pass


if __name__ == "__main__":
    sys.exit(main())
