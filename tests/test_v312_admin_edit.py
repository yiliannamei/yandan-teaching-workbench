#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v31.2 管理员编辑他人帖子（讨论区行内 + 帖子管理台）Playwright 实测。

线上 5173 实测：管理员 token 注入 localStorage，教师视角权限边界，
390px 横向溢出、0 pageerror、0 关键 404。
测试数据仅创建 1 条临时帖，结束时按精确 key 从 kv 与 audit 表还原删除，
不改动任何演示样例数据。
"""
import datetime
import json
import os
import sqlite3
import sys
import time
import urllib.error
import urllib.request

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:5173"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB = os.path.join(ROOT, "data", "workbench.db")
CODE = open(os.path.join(ROOT, "data", "admin_code.txt"), encoding="utf-8").read().strip()
TMP_ID = "p_v312_selftest_" + str(int(time.time()))
RESULTS = []


def check(cond, name, extra=""):
    RESULTS.append((bool(cond), name, extra))
    print(("PASS " if cond else "FAIL ") + name + ((" | " + str(extra)) if extra else ""), flush=True)


def api(path, body=None, token=None):
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    h = {"Content-Type": "application/json", "ngrok-skip-browser-warning": "1"}
    if token:
        h["X-Token"] = token
    r = urllib.request.Request(BASE + "/api" + path, data=data, headers=h,
                               method="POST" if body is not None else "GET")
    try:
        with urllib.request.urlopen(r, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode("utf-8"))
        except Exception:
            return e.code, {}


def snapshot():
    c = sqlite3.connect(DB, timeout=10)
    try:
        return {
            "audit_max": c.execute("SELECT COALESCE(MAX(id),0) FROM audit").fetchone()[0],
            "kv_count": c.execute("SELECT COUNT(*) FROM kv WHERE ns='social'").fetchone()[0],
            "post_exists": bool(c.execute(
                "SELECT 1 FROM kv WHERE ns='social' AND k=?", ("post_" + TMP_ID,)).fetchone()),
        }
    finally:
        c.close()


def cleanup(before):
    c = sqlite3.connect(DB, timeout=10)
    try:
        c.execute("DELETE FROM kv WHERE ns='social' AND k=?", ("post_" + TMP_ID,))
        c.execute("DELETE FROM audit WHERE id>? AND (target LIKE ? OR detail LIKE ?)",
                  (before["audit_max"], "%" + TMP_ID + "%", "%" + TMP_ID + "%"))
        c.commit()
        after = {
            "audit_max": c.execute("SELECT COALESCE(MAX(id),0) FROM audit").fetchone()[0],
            "kv_count": c.execute("SELECT COUNT(*) FROM kv WHERE ns='social'").fetchone()[0],
            "post_exists": bool(c.execute(
                "SELECT 1 FROM kv WHERE ns='social' AND k=?", ("post_" + TMP_ID,)).fetchone()),
        }
    finally:
        c.close()
    check(after["kv_count"] == before["kv_count"] and not after["post_exists"]
          and after["audit_max"] == before["audit_max"],
          "临时帖与审计精确还原", {"before": before, "after": after})


def kv_post(token):
    st, d = api("/kv?ns=social", token=token)
    return (d.get("data") or {}).get("post_" + TMP_ID)


def main():
    st, adm = api("/auth/login", {"name": "管理员", "pwd": CODE})
    assert st == 200 and adm.get("ok"), adm
    st, tea = api("/auth/login", {"name": "张丽娟", "pwd": "Ydxx@2026"})
    assert st == 200 and tea.get("ok"), tea
    admin_token, teacher_token = adm["token"], tea["token"]
    before = snapshot()   # 登录审计已落库，此后快照作为精确还原基线
    check(not before["post_exists"], "临时帖 key 初始不存在", TMP_ID)

    now = datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
    post = {
        "id": TMP_ID, "board": "edu", "zone": "overview",
        "title": "v312 临时自测话题初始标题", "body": "v312 临时自测话题初始正文",
        "tags": [], "author": "张丽娟", "at": now, "updatedAt": now,
        "likes": [], "reacts": {}, "views": 0, "attach": None, "attaches": [], "pollId": ""
    }
    st, r = api("/kv", {"ns": "social", "k": "post_" + TMP_ID, "v": post}, teacher_token)
    assert st == 200 and r.get("ok"), (st, r)
    cur = kv_post(admin_token)
    if str(cur.get("status") or "") != "approved":
        st, r = api("/kv", {"ns": "social", "k": "post_" + TMP_ID,
                            "v": dict(cur, status="approved")}, admin_token)
        assert st == 200 and r.get("ok"), (st, r)

    errors, not_found = [], []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)

            def make_ctx(token, width=1360, height=900):
                ctx = browser.new_context(viewport={"width": width, "height": height})
                ctx.add_init_script("localStorage.setItem('twb_token_v2', " + json.dumps(token) + ");")
                page = ctx.new_page()
                page.on("pageerror", lambda err: errors.append(str(err)))
                page.on("response", lambda res: not_found.append(res.url)
                        if res.status == 404 and "/api/" in res.url and "favicon" not in res.url
                        else None)
                return ctx, page

            actx, page = make_ctx(admin_token)
            page.goto(BASE + "/#/overview", wait_until="domcontentloaded")
            page.wait_for_selector('.dz-box [data-act="dz-mod-edit"][data-id="%s"]' % TMP_ID,
                                   timeout=15000)
            check(page.evaluate("() => !!(window.Net && Net.isAdmin && Net.isAdmin())"),
                  "管理员 token 注入登录成功")
            check(page.locator('.dz-box [data-act="dz-mod-edit"][data-id="%s"]' % TMP_ID).count() == 1,
                  "讨论区行内出现管理员「编辑」按钮")
            dup = page.evaluate("""() => Array.from(document.querySelectorAll('.dz-row')).filter(r =>
                r.querySelectorAll('[data-act="dz-self-edit"],[data-act="dz-mod-edit"]').length > 1).length""")
            check(dup == 0, "讨论区每行至多一个编辑按钮（无重复入口）", dup)

            # A. 讨论区行内编辑他人帖
            page.click('.dz-box [data-act="dz-mod-edit"][data-id="%s"]' % TMP_ID)
            page.wait_for_selector("#cm-f-title", timeout=8000)
            page.fill("#cm-f-title", "v312 讨论区编辑后的标题")
            page.fill("#cm-f-body", "v312 讨论区编辑后的正文内容")
            page.click('[data-act="cm-submit"]')
            page.wait_for_selector("#cm-f-title", state="detached", timeout=12000)
            page.wait_for_timeout(900)
            cur = kv_post(admin_token)
            check(cur.get("title") == "v312 讨论区编辑后的标题"
                  and cur.get("body") == "v312 讨论区编辑后的正文内容",
                  "讨论区编辑已写入服务端")
            check(len(cur.get("history") or []) >= 1, "讨论区编辑写入 history",
                  len(cur.get("history") or []))
            check(str(cur.get("status") or "") == "approved", "讨论区编辑保留原审核状态",
                  cur.get("status"))
            check(page.evaluate("() => App.route") == "overview", "讨论区保存后停留在 #/overview")
            check(page.locator('.dz-box [data-act="dz-open"][data-id="%s"]' % TMP_ID).inner_text()
                  .find("v312 讨论区编辑后的标题") >= 0, "讨论区列表已刷新显示新标题")

            # B. 帖子管理台表格编辑
            page.goto(BASE + "/#/mod", wait_until="domcontentloaded")
            page.wait_for_selector('[data-act="mod-edit"][data-id="%s"]' % TMP_ID, timeout=15000)
            check(page.locator('[data-act="mod-edit"]').count() >= 1,
                  "管理台表格出现「编辑」按钮")
            page.click('[data-act="mod-edit"][data-id="%s"]' % TMP_ID)
            page.wait_for_selector("#cm-f-title", timeout=8000)
            page.fill("#cm-f-title", "v312 管理台编辑后的标题")
            page.fill("#cm-f-body", "v312 管理台编辑后的正文内容")
            page.click('[data-act="cm-submit"]')
            page.wait_for_selector("#cm-f-title", state="detached", timeout=12000)
            page.wait_for_timeout(900)
            cur = kv_post(admin_token)
            check(cur.get("title") == "v312 管理台编辑后的标题"
                  and cur.get("body") == "v312 管理台编辑后的正文内容",
                  "管理台编辑已写入服务端")
            check(len(cur.get("history") or []) >= 2, "管理台编辑继续追加 history",
                  len(cur.get("history") or []))
            check(page.evaluate("() => App.route") == "mod", "管理台保存后停留在 #/mod")
            check(page.locator('tr[data-mod-row^="post:"]').filter(
                  has_text="v312 管理台编辑后的标题").count() >= 1, "管理台表格已刷新显示新标题")

            # C. 行数据不在 Social.posts 时的兜底加载
            page.evaluate("id => { delete window.Social.posts[id]; }", TMP_ID)
            page.click('[data-act="mod-edit"][data-id="%s"]' % TMP_ID)
            page.wait_for_selector("#cm-f-title", timeout=12000)
            check(page.input_value("#cm-f-title") == "v312 管理台编辑后的标题",
                  "缓存缺失时按需从 /api/kv?ns=social 加载并打开编辑表单")
            page.click('[data-act="cm-form-cancel"]')

            # D. 教师视角权限边界
            tctx, tpage = make_ctx(teacher_token)
            tpage.goto(BASE + "/#/overview", wait_until="domcontentloaded")
            tpage.wait_for_function("() => !!(window.Net && Net.me && Net.me.name === '张丽娟')",
                                    timeout=15000)
            tpage.wait_for_selector('.dz-box [data-act="dz-self-edit"][data-id="%s"]' % TMP_ID,
                                    timeout=15000)
            check(tpage.locator('[data-act="dz-mod-edit"]').count() == 0,
                  "教师视角不出现管理员编辑按钮")
            check(tpage.locator('.dz-box [data-act="dz-self-edit"][data-id="%s"]' % TMP_ID).count() == 1,
                  "教师仅对自己帖有编辑按钮",
                  tpage.locator('.dz-box .dz-row').filter(has_text=TMP_ID).count())
            tpage.goto(BASE + "/#/mod", wait_until="domcontentloaded")
            tpage.wait_for_timeout(600)
            check(tpage.locator('[data-act="mod-edit"]').count() == 0,
                  "教师视角管理台不出现编辑按钮")
            tctx.close()

            # E. 390px 移动端无横向溢出
            mctx, mpage = make_ctx(admin_token, 390, 844)
            mpage.goto(BASE + "/#/overview", wait_until="domcontentloaded")
            mpage.wait_for_selector('.dz-box [data-act="dz-mod-edit"]', timeout=15000)
            mpage.wait_for_timeout(400)
            ov = mpage.evaluate("""() => ({
                doc: document.documentElement.scrollWidth, win: window.innerWidth,
                mini: Math.max.apply(null, Array.from(document.querySelectorAll('.dz-admin-mini'))
                    .map(x => x.scrollWidth - x.clientWidth).concat([0]))
            })""")
            check(ov["doc"] <= ov["win"] + 1 and ov["mini"] <= 1, "390px 讨论区无横向溢出", ov)
            mpage.goto(BASE + "/#/mod", wait_until="domcontentloaded")
            mpage.wait_for_selector('[data-act="mod-edit"]', timeout=15000)
            mpage.wait_for_timeout(400)
            ov2 = mpage.evaluate("() => ({doc: document.documentElement.scrollWidth, win: window.innerWidth})")
            check(ov2["doc"] <= ov2["win"] + 1, "390px 帖子管理台无页面横向溢出", ov2)
            mctx.close()

            check(len(errors) == 0, "0 pageerror", errors[:3])
            check(len(not_found) == 0, "0 关键 API 404", not_found[:3])
            actx.close()
            browser.close()
    finally:
        cleanup(before)

    passed = sum(1 for ok, _, _ in RESULTS if ok)
    print("\n==== v31.2 实测结果：%d / %d 通过 ====" % (passed, len(RESULTS)), flush=True)
    return 0 if passed == len(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
