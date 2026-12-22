#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
v26.1 增量功能冒烟测试（纯标准库，零依赖）
----------------------------------------------------------
覆盖：
  1. POST /api/backup 严格管理员令牌门禁
  2. PUT /api/posts/<id> 编辑历史 + /revs 列表/单版本 diff
  3. GET /api/thumb 图片缩略图 / 视频封面 / 路径安全 / 尺寸钳制
  4. /api/search 与 /api/search/pro 全拼 + 首字母 + 安全高亮

全程使用隔离临时 DATA_DIR / UPLOAD_DIR / THUMBS_DIR / BACKUP_DIR 与随机端口，
绝不触碰交付包里的 data/workbench.db。
"""
import json
import os
import socket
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
OK = 0
BAD = 0
ADMIN_CODE = "YD-261TEST"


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


def req(base, path, method="GET", body=None, token=None, headers=None, raw=False):
    data = None
    hs = dict(headers or {})
    if body is not None:
        if isinstance(body, bytes):
            data = body
        else:
            data = json.dumps(body, ensure_ascii=False).encode("utf-8")
            hs["Content-Type"] = "application/json"
    if token:
        hs["X-Token"] = token
    r = urllib.request.Request(base + path, data=data, headers=hs, method=method)
    try:
        with urllib.request.urlopen(r, timeout=20) as resp:
            blob = resp.read()
            if raw:
                return resp.status, dict(resp.headers), blob
            try:
                return resp.status, json.loads(blob.decode("utf-8"))
            except Exception:
                return resp.status, blob.decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        blob = e.read()
        if raw:
            return e.code, dict(e.headers), blob
        try:
            return e.code, json.loads(blob.decode("utf-8"))
        except Exception:
            return e.code, {"raw": blob.decode("utf-8", "replace")}


def api(base, method, path, body=None, token=None, headers=None):
    return req(base, "/api" + path, method, body, token, headers)


def start_server(tmp):
    # 交付包内默认随机端口；临时 e2e 驱动可用 V261_PORT 指定（如 5201）
    port = int(os.environ.get("V261_PORT") or 0) or free_port()
    env = dict(os.environ)
    env.update({
        "PORT": str(port), "ADMIN_CODE": ADMIN_CODE,
        "DATA_DIR": os.path.join(tmp, "data"),
        "BACKUP_DIR": os.path.join(tmp, "backups"),
        "UPLOAD_DIR": os.path.join(tmp, "files"),
        "THUMBS_DIR": os.path.join(tmp, "thumbs"),
    })
    proc = subprocess.Popen(
        [sys.executable, os.path.join(BASE_DIR, "server.py")],
        cwd=BASE_DIR, env=env,
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    base = "http://127.0.0.1:%d" % port
    for _ in range(120):
        try:
            with urllib.request.urlopen(base + "/api/ping", timeout=1) as r:
                if json.loads(r.read().decode("utf-8")).get("ok"):
                    return proc, base, env
        except Exception:
            if proc.poll() is not None:
                break
            time.sleep(0.2)
    out = ""
    try:
        if proc.poll() is not None:
            out = proc.stdout.read(4000).decode("utf-8", "ignore")
    except Exception:
        pass
    raise RuntimeError("服务未能启动：\n" + out)


def login(base, name, pwd):
    st, r = api(base, "POST", "/auth/login", {"name": name, "pwd": pwd})
    return r.get("token") if st == 200 and r.get("ok") else None


def register(base, name, role="teacher"):
    st, r = api(base, "POST", "/auth/register",
                {"name": name, "pwd": "Test12345", "role": role})
    return r.get("token") if st == 200 and r.get("ok") else None


def make_png(w, h):
    """标准库生成真 PNG：RGB 渐变，足够 PIL / 魔数校验识别。"""
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            raw += bytes(((x * 3) % 256, (y * 5) % 256, ((x + y) * 2) % 256))

    def chunk(tag, data):
        return (struct.pack("!I", len(data)) + tag + data +
                struct.pack("!I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    return (b"\x89PNG\r\n\x1a\n" +
            chunk(b"IHDR", struct.pack("!IIBBBBB", w, h, 8, 2, 0, 0, 0)) +
            chunk(b"IDAT", zlib.compress(bytes(raw), 6)) +
            chunk(b"IEND", b""))


def jpeg_size(data):
    """从 JPEG SOF 段读宽高，避免测试依赖 Pillow。"""
    i = 2
    while i + 9 < len(data):
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        i += 2
        if marker in (0xD8, 0xD9) or 0xD0 <= marker <= 0xD7:
            continue
        if marker == 0xDA:
            break
        if i + 2 > len(data):
            break
        ln = struct.unpack("!H", data[i:i + 2])[0]
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA):
            h = struct.unpack("!H", data[i + 3:i + 5])[0]
            w = struct.unpack("!H", data[i + 5:i + 7])[0]
            return w, h
        i += ln
    return None


def upload(base, token, name, data):
    st, r = req(base, "/api/share/file?name=" + urllib.parse.quote(name),
                "POST", data, token)
    return st, r


def main():
    print("== v26.1 增量功能冒烟 ==")
    tmp = tempfile.mkdtemp(prefix="v261test_")
    proc, base, env = start_server(tmp)
    try:
        admin = login(base, "管理员", ADMIN_CODE)
        check("管理员初始账号可登录", bool(admin))
        teacher = register(base, "测试教师甲")
        other = register(base, "测试教师乙")
        check("两名教师注册成功", bool(teacher and other))

        print("\n== 1. 备份门禁 ==")
        st, r = api(base, "POST", "/backup", {"data": {"t": 1}})
        check("无令牌备份 403", st == 403 and r.get("error") == "仅管理员可写入服务器备份", st)
        st, r = api(base, "POST", "/backup", {"data": {"t": 1}},
                    headers={"Origin": base})
        check("跨站/同源 Origin 无令牌仍 403", st == 403 and r.get("error") == "仅管理员可写入服务器备份", st)
        st, r = api(base, "POST", "/backup", {"data": {"t": 1}}, token=teacher)
        check("普通教师令牌备份 403", st == 403 and r.get("error") == "仅管理员可写入服务器备份", st)
        st, r = api(base, "POST", "/backup", {"data": {"t": 1}}, token=admin)
        check("管理员令牌备份 200", st == 200 and r.get("ok") and bool(r.get("file")), r)

        print("\n== 2. 帖子编辑历史 ==")
        st, r = api(base, "POST", "/posts", {
            "title": "一体机故障记录", "body": "初始正文：投影没有声音\n第二行",
            "tags": "设备", "board": "教学研讨"}, teacher)
        pid = r.get("post", {}).get("id") if st == 200 else ""
        check("教师发帖成功", bool(pid), st)
        st, r = api(base, "PUT", "/posts/%s" % pid,
                    {"body": "更新正文：量子黑板与一体机都能用\n第二行"}, other)
        check("非作者编辑 403", st == 403, st)
        st, r = api(base, "PUT", "/posts/%s" % pid, {"body": "  "}, teacher)
        check("空正文编辑 400", st == 400, st)
        st, r = api(base, "PUT", "/posts/%s" % pid, {
            "title": "一体机已修好", "body": "更新正文：量子黑板与一体机都能用\n第二行",
            "tags": ["设备", "已解决"], "board": "电脑技术与信息化"}, teacher)
        check("作者编辑成功 rev=1", st == 200 and r.get("rev") == 1 and r.get("diff_add", 0) > 0, st)
        check("diff 使用 rev 0/1 文件头", "--- rev 0" in (r.get("diff") or "") and
              "+++ rev 1" in (r.get("diff") or ""), (r.get("diff") or "")[:80])
        st, r = api(base, "GET", "/search/pro?q=" + urllib.parse.quote("量子黑板"), token=teacher)
        check("编辑后 FTS 可搜到新内容", st == 200 and r.get("total", 0) > 0,
              r.get("total"))
        st, r = api(base, "PUT", "/posts/%s" % pid,
                    {"body": "管理员补充：新增一行说明"}, admin)
        check("管理员可编辑 rev=2", st == 200 and r.get("rev") == 2, st)
        st, r = api(base, "GET", "/posts/%s/revs" % pid, token=teacher)
        revs = r.get("revs") or []
        check("版本列表 2 条且不含基线 0", st == 200 and
              [x.get("rev") for x in revs] == [1, 2], revs)
        check("版本列表字段完整", all(set(("rev", "at", "by_name", "diff_add", "diff_del", "title"))
                                <= set(x) for x in revs), revs[:1])
        check("当前内容与可编辑标记", st == 200 and
              r.get("current", {}).get("title") == "一体机已修好" and
              r.get("editable") is True, r.get("current"))
        st, r = api(base, "GET", "/posts/%s/revs/1" % pid, token=teacher)
        check("rev1 before 是初始标题", st == 200 and
              r.get("before", {}).get("title") == "一体机故障记录" and
              r.get("after", {}).get("title") == "一体机已修好", st)
        st, r = api(base, "GET", "/posts/%s/revs/0" % pid, token=teacher)
        check("rev0 返回初始版本且 diff 为空", st == 200 and r.get("rev") == 0 and
              r.get("diff") == "" and r.get("before", {}).get("title") == "一体机故障记录", st)
        st, r = api(base, "GET", "/posts/%s/revs/999" % pid, token=teacher)
        check("越界版本 404", st == 404, st)

        print("\n== 3. 缩略图与视频封面 ==")
        png_name = "v261-photo.png"
        st, r = upload(base, admin, png_name, make_png(800, 600))
        check("上传真实 PNG 成功", st == 200 and r.get("ok"), r)
        st, headers, blob = req(base, "/api/thumb?url=%s&w=320&h=240" %
                                urllib.parse.quote(r.get("url", ""), safe=""),
                                "GET", token=admin, raw=True)
        size = jpeg_size(blob) if st == 200 else None
        check("PNG 缩略图 200 + pillow + 等比尺寸", st == 200 and
              headers.get("X-Thumb-Source") == "pillow" and
              size is not None and size[0] <= 320 and size[1] <= 240 and
              abs(size[0] / float(size[1]) - 800.0 / 600) < 0.05, (st, size, headers.get("X-Thumb-Source")))
        check("缩略图缓存头", st == 200 and
              headers.get("Cache-Control") == "public, max-age=3600", headers.get("Cache-Control"))
        st, headers, blob = req(base, "/api/thumb?url=%s&w=10&h=9999" %
                                urllib.parse.quote(r.get("url", ""), safe=""),
                                "GET", token=admin, raw=True)
        size2 = jpeg_size(blob) if st == 200 else None
        check("w/h 钳制到 64..640", st == 200 and size2 is not None and
              size2[0] == 64 and size2[1] <= 64, size2)
        st, _, _ = req(base, "/api/thumb?url=%s" % urllib.parse.quote(r.get("url", ""), safe=""),
                       "GET", raw=True)
        check("缩略图沿用下载门禁（访客 403）", st == 403, st)
        for bad in ("/share_files/../server.py", "/share_files/.part_chunk123",
                    "/share_files/.secret.png", "/etc/passwd"):
            st, _, _ = req(base, "/api/thumb?url=" + urllib.parse.quote(bad, safe=""),
                           "GET", token=admin, raw=True)
            check("路径拦截 %s" % bad, st == 404, st)
        # 造一个 magic 合法但无有效视频流的 mp4；ffmpeg 失败应降级 SVG
        fake_mp4 = (b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom"
                    b"\x00\x00\x00\x08freebroken")
        st, vr = upload(base, admin, "v261-clip.mp4", fake_mp4)
        if st == 200 and vr.get("ok"):
            st, headers, blob = req(base, "/api/thumb?url=%s" %
                                    urllib.parse.quote(vr.get("url", ""), safe=""),
                                    "GET", token=admin, raw=True)
            src = headers.get("X-Thumb-Source") or ""
            ctype = (headers.get("Content-Type") or "").split(";")[0]
            ok_video = (st == 200 and src in ("ffmpeg", "svg") and
                        ((src == "svg" and ctype == "image/svg+xml" and
                          blob.lstrip().startswith(b"<svg")) or
                         (src == "ffmpeg" and ctype == "image/jpeg")))
            check("视频封面 ffmpeg 或 SVG 降级", ok_video, (st, src, ctype))
        else:
            check("视频样例上传", False, vr)

        print("\n== 4. 搜索拼音与安全高亮 ==")
        body_xss = "一体机课堂记录 <script>alert(1)</script> 仅供检索验证"
        st, r = api(base, "POST", "/posts", {
            "title": "拼音检索样本", "body": body_xss,
            "tags": "检索", "board": "教学研讨"}, teacher)
        check("拼音检索样本发帖", st == 200, st)
        st, r = api(base, "GET", "/search?q=" + urllib.parse.quote("一体机"), token=teacher)
        blob = json.dumps(r, ensure_ascii=False)
        check("基础搜索中文 <mark> 命中", st == 200 and "<mark>一体机</mark>" in blob, st)
        check("基础搜索 XSS 被转义", "<script>" not in blob and "&lt;script&gt;" in blob, "")
        for q in ("yitiji", "ytj"):
            st, r = api(base, "GET", "/search/pro?q=" + q, token=teacher)
            blob = json.dumps(r, ensure_ascii=False)
            check("专业搜索全拼/首字母 %s 命中并高亮汉字" % q,
                  st == 200 and r.get("total", 0) > 0 and
                  "<mark>一体机</mark>" in blob, r.get("total"))
            check("专业搜索 %s expansions.pinyin 有描述" % q,
                  r.get("expansions", {}).get("pinyin", "").startswith("full+initials:"),
                  r.get("expansions"))
        st, r = api(base, "GET", "/search/pro?q=" + urllib.parse.quote("一体机"), token=teacher)
        blob = json.dumps(r, ensure_ascii=False)
        check("专业搜索中文 XSS 被转义", st == 200 and "<script>" not in blob and
              "&lt;script&gt;" in blob, "")
        st, r = api(base, "GET", "/search?q=" + urllib.parse.quote("新增一行说明"), token=teacher)
        check("编辑后基础搜索可搜到最终内容", st == 200 and r.get("total", 0) > 0,
              r.get("total"))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
    print("\n================ v26.1 增量测试结果：%d / %d 通过 ================" %
          (OK, OK + BAD))
    return 0 if not BAD else 1


if __name__ == "__main__":
    sys.exit(main())
