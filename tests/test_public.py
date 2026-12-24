#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
公网访问冒烟测试：从「外网地址」走一遍 打开首页 → 管理员登录 → 发帖 → 回帖 → 管理接口 → 清理测试贴。

用法：
    python tests/test_public.py https://xxxx.app.lhr.life
    python tests/test_public.py https://你的域名 管理员口令
不传口令时自动读取 data/admin_code.txt。
"""
import io
import json
import os
import sys
import urllib.error
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OK = 0
BAD = 0


def check(name, cond, extra=""):
    global OK, BAD
    if cond:
        OK += 1
        print("  [PASS] " + name + ((" · " + str(extra)) if extra else ""))
    else:
        BAD += 1
        print("  [FAIL] " + name + ((" · " + str(extra)) if extra else ""))


def req(base, path, method="GET", body=None, token=""):
    data = None
    headers = {"Accept": "application/json"}
    if body is not None:
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if token:
        headers["X-Token"] = token
    r = urllib.request.Request(base.rstrip("/") + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=25) as resp:
            raw = resp.read()
            try:
                return resp.status, json.loads(raw.decode("utf-8"))
            except Exception:
                return resp.status, raw.decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw.decode("utf-8"))
        except Exception:
            return e.code, raw.decode("utf-8", "replace")


def main():
    if len(sys.argv) < 2:
        print("用法：python tests/test_public.py https://你的公网地址 [管理员口令]")
        return 2
    base = sys.argv[1].strip()
    if not base.startswith("http"):
        base = "https://" + base
    code = sys.argv[2].strip() if len(sys.argv) > 2 else ""
    if not code:
        p = os.path.join(BASE_DIR, "data", "admin_code.txt")
        if os.path.exists(p):
            code = io.open(p, encoding="utf-8").read().strip()
    print("== 公网访问冒烟：%s ==" % base)

    st, html = req(base, "/")
    check("首页可打开（200）", st == 200, st)
    check("首页是 v31.0 封闭论坛完善版", isinstance(html, str) and "v31.0 封闭论坛完善版" in html)

    st, ping = req(base, "/api/ping")
    check("/api/ping 正常", st == 200 and isinstance(ping, dict) and ping.get("ok") is True, st)
    check("服务端版本 31.0", isinstance(ping, dict) and ping.get("version") == "31.0",
          ping.get("version") if isinstance(ping, dict) else ping)

    # —— AI 助教（重点环节）：未登录访客也必须能问、能答、带出处 ——
    st, aic = req(base, "/api/ai/config")
    check("AI 助教配置可读（小丹）", st == 200 and isinstance(aic, dict) and aic.get("ok") is True
          and aic.get("name") == "小丹", st)
    st, aia = req(base, "/api/ai/ask", "POST", {"q": "课后服务到几点？有哪些内容？"})
    ok_ai = (st == 200 and isinstance(aia, dict) and aia.get("ok") is True
             and bool(str(aia.get("answer") or "").strip()))
    check("未登录访客可向 AI 助教提问（200 + 有回答）", ok_ai, st)
    check("访客提问被标记为访客且回答带出处",
          isinstance(aia, dict) and aia.get("guest") is True and len(aia.get("cites") or []) >= 1,
          len(aia.get("cites") or []) if isinstance(aia, dict) else "")

    st, lg = req(base, "/api/auth/login", "POST", {"name": "管理员", "pwd": code})
    check("管理员登录成功", st == 200 and isinstance(lg, dict) and lg.get("ok") is True, st)
    token = lg.get("token") if isinstance(lg, dict) else ""
    check("拿到会话令牌", bool(token))

    title = "公网联调测试贴（可删）"
    st, np = req(base, "/api/posts", "POST", {
        "title": title, "body": "从公网地址发帖验证：数据写入学校服务器 SQLite。", "board": "教学研讨"
    }, token)
    pid = (np.get("post") or {}).get("id") if isinstance(np, dict) else ""
    check("公网发帖成功", st == 200 and isinstance(np, dict) and np.get("ok") is True and bool(pid), st)

    st, rp = req(base, "/api/posts/%s/reply" % pid, "POST", {"body": "公网回帖验证：回帖也能落库。"}, token)
    check("公网回帖成功（登录教师）", st == 200 and isinstance(rp, dict) and rp.get("ok") is True, st)

    st, gr = req(base, "/api/posts/%s/reply" % pid, "POST",
                 {"body": "公网回帖验证：不登录的访客默认只读。", "guestName": "访客家长"})
    check("未登录访客回帖被拒 403（v24 访客默认只读）", st == 403, st)

    st, rl = req(base, "/api/roles")
    check("九类角色矩阵可读（v24.0）", st == 200 and isinstance(rl, dict) and len(rl.get("roles") or []) == 9, st)

    st, one = req(base, "/api/posts/%s" % pid)
    post = one.get("post") if isinstance(one, dict) else None
    reps = post.get("replyList") if isinstance(post, dict) else None
    check("帖子详情能读到新帖", st == 200 and isinstance(post, dict) and bool(post.get("id")), st)
    check("回帖已入库（登录 1 条）", isinstance(reps, list) and len(reps) >= 1,
          len(reps) if isinstance(reps, list) else reps)

    st, v22 = req(base, "/api/v22")
    check("/api/v22 融合模块可读", st == 200 and isinstance(v22, dict) and v22.get("ok") is True, st)

    st, us = req(base, "/api/admin/users", "GET", None, token)
    check("管理员可读用户列表（数据管理）", st == 200 and isinstance(us, dict) and us.get("ok") is True, st)

    st, bk = req(base, "/api/backups", "GET", None, token)
    check("管理员可读备份列表", st == 200 and isinstance(bk, dict) and bk.get("ok") is True, st)

    st, op = req(base, "/api/posts/%s/op" % pid, "POST", {"op": "del"}, token)
    check("清理测试贴成功", st == 200 and isinstance(op, dict) and op.get("ok") is True, st)
    st, one2 = req(base, "/api/posts/%s" % pid)
    check("测试贴已删除", st == 404, st)

    print("================ 公网冒烟结果：%d / %d 通过 ================" % (OK, OK + BAD))
    return 0 if BAD == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
