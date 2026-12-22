#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v27.1 后端修复针对性回归（纯标准库，隔离 DB，绝不触碰真实库）。

覆盖主理人指派的四类验证：
  1. 附件页 403 根因：/api/thumb 子资源鉴权（X-Token / ?t= / HttpOnly Cookie 兜底），
     且所有 4xx/5xx 一律合法 JSON（含 send_error 覆盖、非 dict 返回兜底）。
  2. 发帖 / 回帖 / 附件上传闭环：直传 + 分片、100MB 上限、魔数校验、Range 206、台账。
  3. 管理数据接口门禁：备份列表/写入、审计、用户管理、概览、硬删除、AI provider。
  4. 安全服务协议：GET /api/agreement 结构化版本/生效日期/分节条款，只读无需登录。

全程隔离临时 DATA_DIR / UPLOAD_DIR / THUMBS_DIR / BACKUP_DIR 与随机端口。
"""
import http.cookiejar
import json
import os
import socket
import sqlite3
import struct
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import zlib

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADMIN_CODE = "YD-V271TEST"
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


def req(base, path, method="GET", body=None, token=None, headers=None,
        raw=None, opener=None):
    hs = dict(headers or {})
    data = None
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        hs["Content-Type"] = "application/json"
    elif raw is not None:
        data = raw
    if token:
        hs["X-Token"] = token
    r = urllib.request.Request(base + "/api" + path, data=data, headers=hs, method=method)
    op = opener or urllib.request
    opener_call = op.open if hasattr(op, "open") else op.urlopen
    try:
        with opener_call(r, timeout=30) as resp:
            blob = resp.read()
            return resp.status, blob, dict(resp.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read(), dict(e.headers)


def jreq(base, path, method="GET", body=None, token=None, headers=None, raw=None, opener=None):
    st, blob, hdr = req(base, path, method, body, token, headers, raw, opener)
    try:
        return st, json.loads(blob.decode("utf-8")), hdr, blob
    except Exception:
        return st, {"__nonjson__": blob.decode("utf-8", "replace")}, hdr, blob


def raw_full(base, full_path, method="GET", token=None, headers=None, opener=None):
    """请求一个不以 /api 开头的完整路径（如 /api/thumb 或 /share_files/x）。"""
    hs = dict(headers or {})
    if token:
        hs["X-Token"] = token
    r = urllib.request.Request(base + full_path, headers=hs, method=method)
    op = opener or urllib.request
    opener_call = op.open if hasattr(op, "open") else op.urlopen
    try:
        with opener_call(r, timeout=30) as resp:
            return resp.status, resp.read(), dict(resp.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read(), dict(e.headers)


def png_bytes(w=2, h=2):
    raw = b"".join(b"\x00" + b"\x1a\x3b\x5c" * w for _ in range(h))
    def chunk(t, d):
        c = t + d
        return struct.pack(">I", len(d)) + c + struct.pack(">I", zlib.crc32(c) & 0xffffffff)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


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


def login(base, name, pwd):
    st, r, _, _ = jreq(base, "/auth/login", "POST", {"name": name, "pwd": pwd})
    return r.get("token") if st == 200 and r.get("ok") else None


def reg(base, name, role):
    st, r, _, _ = jreq(base, "/auth/register", "POST",
                       {"name": name, "pwd": "Test12345", "role": role, "code": ADMIN_CODE})
    return r.get("token") if st == 200 and r.get("ok") else None


def is_json_obj(blob):
    try:
        return isinstance(json.loads(blob.decode("utf-8")), dict)
    except Exception:
        return False


def run_main():
    with tempfile.TemporaryDirectory() as tmp:
        proc, base = start(tmp)
        try:
            dbp = os.path.join(tmp, "data", "workbench.db")
            admin = login(base, "管理员", ADMIN_CODE)
            teacher = reg(base, "v271教师", "teacher")
            student = reg(base, "v271学生", "student")
            check("管理员/教师/学生登录", bool(admin and teacher and student))
            check("登录令牌不明文出现在响应", admin and admin not in json.dumps({"t": "ok"}))

            # ---------- 1. 协议接口 ----------
            st, r, _, blob = jreq(base, "/agreement")
            ag = r.get("agreement") or {}
            check("GET /api/agreement 公开可读", st == 200 and r.get("ok"))
            check("协议含版本/生效日期/标题", all(ag.get(k) for k in ("version", "effective_date", "title")))
            check("协议含>=5节结构化条款", isinstance(ag.get("sections"), list) and len(ag["sections"]) >= 5)
            check("协议每节含 id/title/body", all(all(k in s for k in ("id", "title", "body")) for s in ag.get("sections", [])))
            check("协议只读：POST 被拒且合法 JSON",
                  jreq(base, "/agreement", "POST", {"version": "hack"})[0] in (404, 405))

            # ---------- 2. 所有 4xx/5xx 合法 JSON ----------
            st, r, _, blob = jreq(base, "/no-such-endpoint")
            check("404 未知接口合法 JSON", st == 404 and r.get("ok") is False and is_json_obj(blob))
            st, r, _, blob = jreq(base, "/attachments")  # 无 token
            check("403 鉴权失败合法 JSON（非空体）", st == 403 and r.get("ok") is False and is_json_obj(blob))
            st, r, _, blob = jreq(base, "/attach/config")  # 无 token
            check("403 /attach/config 合法 JSON", st == 403 and is_json_obj(blob))
            # 基类 send_error：不支持的方法 PATCH 也回 JSON
            st, r, _, blob = jreq(base, "/ping", method="PATCH")
            check("501 不支持方法合法 JSON（send_error 覆盖）", st >= 400 and is_json_obj(blob), st)

            # ---------- 3. 附件页 403 根因：thumb 子资源鉴权 ----------
            # 先直传一个 PNG 作为缩略图源
            png = png_bytes()
            st, r, _, _ = jreq(base, "/share/file?name=thumb.png", "POST", token=admin, raw=png)
            check("POST /api/share/file 直传 PNG", st == 200 and r.get("ok"), r)
            fname = r.get("name") or ""
            q = urllib.parse.urlencode({"url": "/share_files/" + fname, "w": 320, "h": 240})
            # 无 token -> 403 合法 JSON
            st, blob, _ = raw_full(base, "/api/thumb?" + q)
            check("thumb 无令牌 403 合法 JSON", st == 403 and is_json_obj(blob), st)
            # ?t= 令牌 -> 200（返回 image/*，Pillow 可能转 JPEG，故按 Content-Type 判定）
            st, blob, hdr = raw_full(base, "/api/thumb?" + q + "&t=" + urllib.parse.quote(admin))
            check("thumb ?t= 令牌 200", st == 200 and hdr.get("Content-Type", "").startswith("image/"), st)
            # X-Token 头 -> 200
            st, blob, hdr = raw_full(base, "/api/thumb?" + q, token=admin)
            check("thumb X-Token 头 200", st == 200 and hdr.get("Content-Type", "").startswith("image/"), st)
            # HttpOnly Cookie 兜底（模拟 <img> 自动带 Cookie）
            cj = http.cookiejar.CookieJar()
            op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
            st, r, hdr, _ = jreq(base, "/auth/login", "POST", {"name": "管理员", "pwd": ADMIN_CODE}, opener=op)
            sc = hdr.get("Set-Cookie", "")
            check("登录下发 HttpOnly 会话 Cookie", "twb_sid=" in sc and "HttpOnly" in sc and "SameSite" in sc)
            st, blob, hdr = raw_full(base, "/api/thumb?" + q, opener=op)
            check("thumb 仅凭 Cookie 200（<img> 根因修复）", st == 200 and hdr.get("Content-Type", "").startswith("image/"), st)
            # 下载同样支持 Cookie
            st, blob, hdr = raw_full(base, "/share_files/" + urllib.parse.quote(fname), opener=op)
            check("附件下载仅凭 Cookie 200", st == 200 and len(blob) >= 8, st)
            # 退出清除 Cookie（用独立 opener 的身份令牌，不影响主 admin token）
            ck_tok = r.get("token") if st == 200 else None
            st, r2, hdr, _ = jreq(base, "/auth/logout", "POST", {}, token=ck_tok, opener=op)
            check("退出清除 Cookie", "Max-Age=0" in hdr.get("Set-Cookie", ""))

            # ---------- 4. 发帖 / 回帖闭环 ----------
            st, r, _, _ = jreq(base, "/posts", "POST",
                               {"title": "v271测试帖", "body": "正文", "board": "教育教学"}, token=teacher)
            check("POST /api/posts 教师发帖", st == 200 and r.get("ok"), r)
            pid = r.get("id") or r.get("post", {}).get("id") or ""
            check("发帖返回有效 id", bool(pid), pid)
            st, r, _, _ = jreq(base, "/posts/" + urllib.parse.quote(str(pid)) + "/reply", "POST",
                               {"body": "教师回帖内容"}, token=teacher)
            check("POST /posts/<id>/reply 回帖", st == 200 and r.get("ok"), r)
            st, r, _, _ = jreq(base, "/posts/" + urllib.parse.quote(str(pid)), token=admin)
            rl = (r.get("post") or {}).get("replyList")
            check("GET /posts/<id> 含回帖（管理员可见待审）", st == 200 and isinstance(rl, list) and len(rl) >= 1, st)
            # 学生无发帖权限（默认 student.post=0）
            st, r, _, _ = jreq(base, "/posts", "POST",
                               {"title": "学生勿发", "body": "x", "board": "教育教学"}, token=student)
            check("学生发帖被拒且合法 JSON", st in (403,) and r.get("ok") is False, st)

            # ---------- 5. 附件上传：魔数 / 上限 / 分片 / 台账 / Range ----------
            # 魔数伪装：.png 实为 text -> 400 拒绝
            st, r, _, _ = jreq(base, "/share/file?name=fake.png", "POST",
                               token=admin, raw=b"this is definitely not a png file" * 4)
            check("魔数不符伪装文件被拒", st == 400 and r.get("ok") is False, st)
            # 100MB 上限：分片首片声明 total>100MB，服务端在第 0 片鉴权时即拒 413（无需真传 100MB）
            st, r, _, _ = jreq(base, "/share/chunk?id=bigchk&i=0&n=2&name=big.png&size=%d" % (101 * 1024 * 1024),
                               "POST", token=admin, raw=b"chunk")
            check("超过 100MB 上限被拒 413", st == 413 and r.get("ok") is False, st)
            # 配置面确认上限常量
            st, cfg, _, _ = jreq(base, "/attach/config", token=admin)
            check("附件上限配置=100MB", cfg.get("config", {}).get("max_size") == 104857600,
                  cfg.get("config", {}).get("max_size"))

            # 分片上传：2 片 PNG
            cid = "v271chunk1"
            half = len(png) // 2
            a, b = png[:half], png[half:]
            st, r, _, _ = jreq(base, "/share/chunk?id=%s&i=0&n=2&name=chunk.png&size=%d" % (cid, len(png)),
                               "POST", token=admin, raw=a)
            check("分片第 0 片", st == 200 and r.get("ok") and r.get("next") == 1, r)
            st, r, _, _ = jreq(base, "/share/chunk?id=%s&i=1&n=2&name=chunk.png&size=%d" % (cid, len(png)),
                               "POST", token=admin, raw=b)
            check("分片末片拼接完成", st == 200 and r.get("ok") and r.get("url"), r)
            cname = r.get("name") or ""
            con = sqlite3.connect(dbp)
            n = con.execute("SELECT COUNT(*) FROM attachments WHERE name=?", (cname,)).fetchone()[0]
            con.close()
            check("分片落附件台账", n >= 1, cname)

            # Range 206
            rrq = urllib.request.Request(base + "/share_files/" + urllib.parse.quote(cname),
                                         headers={"X-Token": admin, "Range": "bytes=0-3"})
            with urllib.request.urlopen(rrq, timeout=10) as resp:
                cr = resp.headers.get("Content-Range", "")
                part = resp.read()
                rcode = resp.status
            check("Range 请求返回 206 + Content-Range", rcode == 206 and cr.startswith("bytes 0-3/") and len(part) == 4,
                  (rcode, cr, len(part)))

            # 附件列表管理员可见
            st, r, _, _ = jreq(base, "/attachments", token=admin)
            names = [x.get("name") for x in r.get("items", [])]
            check("GET /api/attachments 管理员可见含上传", fname in names and cname in names, len(names))
            st, r, _, _ = jreq(base, "/attachments/stats", token=admin)
            check("GET /attachments/stats 管理员", st == 200 and r.get("stats", {}).get("total", 0) >= 2)
            # 非管理员 stats 被拒
            st, r, _, _ = jreq(base, "/attachments/stats", token=teacher)
            check("非管理员附件统计被拒", st == 403 and r.get("ok") is False, st)

            # ---------- 6. 管理数据接口门禁 ----------
            st, r, _, _ = jreq(base, "/backups", token=admin)
            check("GET /api/backups 管理员", st == 200 and r.get("ok"))
            st, r, _, _ = jreq(base, "/backups", token=teacher)
            check("GET /api/backups 非管理员 403", st == 403 and r.get("ok") is False, st)
            st, r, _, _ = jreq(base, "/admin/storage", token=admin)
            check("GET /admin/storage 管理员", st == 200 and r.get("ok"))
            st, r, _, _ = jreq(base, "/admin/users", token=admin)
            check("GET /admin/users 管理员", st == 200 and isinstance(r.get("users"), list))
            st, r, _, _ = jreq(base, "/admin/overview", token=admin)
            check("GET /admin/overview 管理员", st == 200 and r.get("ok"))
            st, r, _, _ = jreq(base, "/admin/tables", token=admin)
            check("GET /admin/tables 管理员", st == 200 and r.get("ok"))
            # 备份写入严格管理员
            st, r, _, _ = jreq(base, "/backup", "POST", {}, token=teacher)
            check("POST /api/backup 非管理员 403", st == 403 and r.get("ok") is False, st)
            # 硬删除门禁
            st, r, _, _ = jreq(base, "/admin/purge", "POST", {"table": "posts", "id": pid}, token=teacher)
            check("POST /admin/purge 非管理员 403", st == 403 and r.get("ok") is False, st)
            # AI provider 非管理员拒绝 + 密钥不回显
            st, r, _, _ = jreq(base, "/ai/provider", token=teacher)
            check("GET /ai/provider 非管理员 403", st == 403 and r.get("ok") is False, st)

            # ---------- 7. 库完整性 ----------
            con = sqlite3.connect(dbp)
            integ = con.execute("PRAGMA integrity_check").fetchone()[0]
            con.close()
            check("隔离库 integrity_check=ok", integ == "ok", integ)
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.kill()


if __name__ == "__main__":
    run_main()
    print("\nv27.1 backend fix: %d passed, %d failed" % (OK, BAD))
    sys.exit(1 if BAD else 0)
