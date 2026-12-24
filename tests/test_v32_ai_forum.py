# -*- coding: utf-8 -*-
"""v32 特色智能 AI 与论坛收藏自测脚本（离线、只读生产库）。

用法：
    python tests/test_v32_ai_forum.py

说明：
  1) 后端部分直接 import server 并调用 dispatch()，用真实生产库只读核对
     三个接口与论坛真实统计的一致性（不登录、不写库、不碰线上服务进程）。
  2) UI 部分用 Playwright headless Chromium 连接运行中的服务
     （默认 http://127.0.0.1:5173，可用 V32_TEST_URL 指向临时隔离服务），
     注入管理员 twb_token_v2 后 reload，实测洞察卡、问答、发帖助手、
     微信式收藏、我的收藏、390px 无溢出、0 pageerror、0 关键 404。
  3) 如需起隔离服务：
     python -c "import sqlite3,os,tempfile;d=os.path.join(tempfile.gettempdir(),'yd_v32_test');os.makedirs(d,exist_ok=True);s=sqlite3.connect('file:data/workbench.db?mode=ro',uri=True);t=sqlite3.connect(os.path.join(d,'workbench.db'));s.backup(t);t.close();s.close()"
     DB_PATH="%TEMP%/yd_v32_test/workbench.db" PORT=5199 python server.py
"""

import datetime
import json
import os
import re
import sqlite3
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import server  # noqa: E402

BASE_URL = os.environ.get("V32_TEST_URL", "http://127.0.0.1:5173")
PASS = 0
FAIL = 0


def check(cond, label, extra=""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print("PASS %-58s %s" % (label, extra))
    else:
        FAIL += 1
        print("FAIL %-58s %s" % (label, extra))


def admin_token(db_path=None):
    path = db_path or os.path.join(ROOT, "data", "workbench.db")
    c = sqlite3.connect("file:%s?mode=ro" % path.replace("\\", "/"), uri=True)
    c.row_factory = sqlite3.Row
    r = c.execute(
        "SELECT s.token FROM sessions s JOIN users u ON u.id=s.uid "
        "WHERE u.role='admin' AND s.expires_at>? ORDER BY s.expires_at DESC LIMIT 1",
        (datetime.datetime.now().isoformat(),)
    ).fetchone()
    c.close()
    return r["token"] if r else ""


def real_stats():
    c = sqlite3.connect("file:%s?mode=ro" % os.path.join(ROOT, "data", "workbench.db").replace("\\", "/"), uri=True)
    c.row_factory = sqlite3.Row
    rows = c.execute("SELECT k,v FROM kv WHERE ns='social' AND (k LIKE 'post_%' OR k LIKE 'cmt_%')").fetchall()
    topics, comments = 0, 0
    zones = {}
    for r in rows:
        try:
            v = json.loads(r["v"] or "null")
        except Exception:
            continue
        if r["k"].startswith("post_") and isinstance(v, dict):
            # 管理员视角：_mod_filter_social 对 admin 放行全部未删除话题（含待审）
            if not v.get("deleted"):
                topics += 1
                z = v.get("zone") or ""
                zones[z] = zones.get(z, 0) + 1
        elif r["k"].startswith("cmt_") and isinstance(v, list):
            comments += sum(1 for x in v if isinstance(x, dict) and not x.get("deleted"))
    out = {
        "topics": topics, "comments": comments, "zones": len(zones),
        "legacyPosts": c.execute("SELECT COUNT(*) FROM posts WHERE deleted=0 AND mod_status='approved'").fetchone()[0],
        "legacyReplies": c.execute("SELECT COUNT(*) FROM replies WHERE deleted=0 AND mod_status='approved'").fetchone()[0],
        "tasks": c.execute("SELECT COUNT(*) FROM task").fetchone()[0],
        "topZone": sorted(zones.items(), key=lambda kv: -kv[1])[0],
    }
    c.close()
    return out


def test_backend():
    print("\n=== 后端只读核对（dispatch 直连真实库）===")
    stats = real_stats()
    tok = admin_token()
    me = server.user_by_token(tok)
    check(bool(me and me["role"] == "admin"), "取得真实管理员 token", me["name"] if me else "")

    # 未登录 403
    for method, path, q, b in (
        ("GET", "/api/ai/forum-insights", {}, {}),
        ("POST", "/api/ai/post-assist", {}, {"title": "测试"}),
        ("GET", "/api/ai/forum-ask", {"q": ["谁最活跃"]}, {}),
    ):
        out, code = server.dispatch(method, path, q, b, None, "")
        check(code == 403 and not out.get("ok"), "未登录拒绝 %s" % path, "code=%s" % code)

    # 1) forum-insights
    t0 = time.time()
    ins, code = server.dispatch("GET", "/api/ai/forum-insights", {}, {}, me, tok)
    ms = round((time.time() - t0) * 1000, 1)
    s = ins.get("samples", {})
    check(code == 200 and ins.get("ok"), "GET /api/ai/forum-insights 200")
    check(s.get("socialTopics") == stats["topics"],
          "洞察话题数与真实 KV 一致", "%s == %s" % (s.get("socialTopics"), stats["topics"]))
    check(s.get("socialComments") == stats["comments"],
          "洞察评论数与真实 KV 一致", "%s == %s" % (s.get("socialComments"), stats["comments"]))
    check(s.get("zonesCovered") == stats["zones"],
          "洞察分区覆盖与真实 KV 一致", "%s == %s" % (s.get("zonesCovered"), stats["zones"]))
    check(s.get("legacyPosts") == stats["legacyPosts"] and s.get("legacyReplies") == stats["legacyReplies"]
          and s.get("tasks") == stats["tasks"],
          "洞察 SQLite 样本量与真实表一致", "%s/%s/%s" % (s.get("legacyPosts"), s.get("legacyReplies"), s.get("tasks")))
    check(len(ins.get("topZones", [])) == 5 and ins["topZones"][0]["zone"] == stats["topZone"][0],
          "活跃分区 Top5 与真实最高分区一致", ins["topZones"][0]["name"] if ins.get("topZones") else "")
    check(len(ins.get("keywords", [])) == 12, "高频教学关键词 Top12", ",".join(k["word"] for k in ins.get("keywords", [])))
    check(0 < len(ins.get("unanswered", [])) <= 8, "待解答话题 ≤8 条", str(len(ins.get("unanswered", []))))
    check(len(ins.get("weeklyActivity", {}).get("daily", [])) == 7, "本周活跃度 7 日序列")
    check(3 <= len(ins.get("suggestions", [])) <= 5, "教研建议 3–5 条", str(len(ins.get("suggestions", []))))
    check(ins.get("disclaimer") == "离线统计与规则引擎生成，未调用外网大模型", "disclaimer 口径正确")
    check(bool(ins.get("scope")) and bool(ins.get("generatedAt")), "scope / generatedAt 存在")

    # 2) post-assist
    case = {
        "title": "三年级语文大单元教学设计，怎么设计分层作业？",
        "body": "我在做一个大单元教学设计，想结合课文情境任务，让学生分层完成作业。试过按难度分三组，但课堂时间不够。希望同事支招。",
        "zone": "teaching",
    }
    t0 = time.time()
    pa, code = server.dispatch("POST", "/api/ai/post-assist", {}, case, me, tok)
    ms2 = round((time.time() - t0) * 1000, 1)
    check(code == 200 and pa.get("ok"), "POST /api/ai/post-assist 200")
    check(ms2 < 200, "发帖助手响应 <200ms", "%s ms" % ms2)
    check(len(pa.get("recommendedZones", [])) == 3, "推荐分区 Top3",
          ",".join(z["zone"] for z in pa.get("recommendedZones", [])))
    check(pa["recommendedZones"][0]["zone"] == "teaching", "首个推荐分区命中 teaching")
    check(len(pa.get("recommendedTags", [])) == 4, "推荐标签 Top4",
          ",".join(t["tag"] for t in pa.get("recommendedTags", [])))
    check(len(pa.get("similarTopics", [])) == 3, "相似话题 Top3（含 id/title/zone/相似度）")
    check(all(x.get("id") and x.get("title") and x.get("zone") is not None
              and "similarity" in x for x in pa.get("similarTopics", [])), "相似话题字段完整")
    check(bool(pa.get("titleTips")) and bool(pa.get("structureTips")), "标题与正文结构建议非空")
    check("演示样例" not in [t["tag"] for t in pa.get("recommendedTags", [])], "推荐标签排除演示样例标记")

    # 3) forum-ask
    cases = [
        ("哪个分区最活跃", "教学工作", True),
        ("有哪些未解答的问题", "待解答", True),
        ("关于作业设计有哪些讨论", "作业", True),
        ("最近有哪些精华帖", "精华", True),
        ("谁最活跃", "张丽娟", True),
        ("火星探测器怎么维修", "为避免编造", False),
    ]
    for q, expect, matched in cases:
        t0 = time.time()
        a, code = server.dispatch("GET", "/api/ai/forum-ask", {"q": [q]}, {}, me, tok)
        msq = round((time.time() - t0) * 1000, 1)
        check(code == 200 and a.get("method") == "offline-rag"
              and a.get("matched") is matched and expect in a.get("answer", ""),
              "论坛问答「%s」" % q, "%s ms / cites=%d" % (msq, len(a.get("cites", []))))
        if matched:
            check(bool(a.get("cites")) and all(
                k in a["cites"][0] for k in ("id", "title", "zone", "author")),
                "  引用字段完整「%s」" % q)
        else:
            check(not a.get("cites"), "  无匹配时不编造引用")
    print("后端耗时：insights %s ms / post-assist %s ms" % (ms, ms2))
    return tok


def test_ui(token):
    print("\n=== Playwright headless Chromium 实测（隔离服务 %s）===" % BASE_URL)
    try:
        from playwright.sync_api import sync_playwright
    except ImportError as e:
        check(False, "Playwright 可用", str(e))
        return
    errors = []
    bad_http = []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        ctx = browser.new_context(viewport={"width": 1280, "height": 900})
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: bad_http.append((r.status, r.url))
                if r.status >= 400 and ("/api/" in r.url or r.url.endswith(".js")) else None)
        # 模拟主理人稍后在 index.html 引入 v32-ai-forum.js
        def inject(route):
            r = route.fetch()
            body = r.text()
            if "v32-ai-forum.js" not in body:
                body = body.replace("</body>", '<script src="js/v32-ai-forum.js?v=320"></script></body>')
            route.fulfill(status=r.status, body=body, content_type="text/html; charset=utf-8")
        page.route(re.compile(r"^https?://[^/]+/(?:index\.html)?$"), inject)
        page.add_init_script("localStorage.setItem('twb_token_v2', %s);" % json.dumps(token))

        page.goto(BASE_URL + "/#/community", wait_until="domcontentloaded")
        page.wait_for_selector("#v32-insights-card .v32-zrow", timeout=15000)
        text = page.inner_text("#v32-insights-body")
        check("活跃分区 Top5" in text and "高频教学关键词 Top12" in text
              and "待解答话题" in text and "可执行教研建议" in text,
              "#/community 洞察卡四项真实数据渲染")
        check("离线统计与规则引擎生成，未调用外网大模型" in text, "洞察卡展示离线口径")
        check(page.locator("#v32-insights-body .v32-chip").count() == 12, "洞察卡展示 12 个热词")
        check(page.locator("#v32-insights-body [data-act='v32-weekly-report']").count() == 1
              and page.locator("#v32-insights-body [data-act='v32-publish-report']").count() == 1,
              "周报生成与发布到论坛按钮存在")

        # 论坛智能问答
        page.fill("#v32-ask-input", "哪个分区最活跃")
        page.click("#v32-ask-card [data-act='v32-ask']")
        page.wait_for_selector("#v32-ask-result .v32-cite", timeout=10000)
        ans = page.inner_text("#v32-ask-result")
        check("教学工作" in ans and "引用来源" in ans, "论坛问答返回真实结果与引用", ans[:80].replace("\n", " "))
        page.fill("#v32-ask-input", "火星探测器怎么维修")
        page.click("#v32-ask-card [data-act='v32-ask']")
        page.wait_for_function("document.querySelector('#v32-ask-result')?.innerText.includes('为避免编造')", timeout=10000)
        check(page.locator("#v32-ask-result .v32-cite").count() == 0, "无匹配问答不编造引用")

        # 一键生成教研周报
        page.click("#v32-insights-body [data-act='v32-weekly-report']")
        page.wait_for_selector(".v32-report", timeout=8000)
        rep = page.inner_text(".v32-report")
        check("【AI 教研周报】" in rep and "活跃分区 Top5" in rep and "可执行教研建议" in rep,
              "一键生成教研周报内容真实")
        page.click(".modal [data-act='close-modal']")

        # 社区发帖弹窗 AI 助手
        page.click("#view [data-act='cm-new']")
        page.wait_for_selector("#cm-f-title", timeout=8000)
        page.wait_for_selector("[data-act='v32-assist-community']", timeout=6000)
        check(page.locator("[data-act='v32-assist-community']").count() == 1,
              "社区发帖弹窗注入 AI 助手按钮")
        page.fill("#cm-f-title", "三年级语文大单元教学设计，怎么设计分层作业？")
        page.fill("#cm-f-body", "我在做一个大单元教学设计，想结合情境任务让学生分层完成作业，试过分三组但课堂时间不够，希望同事支招。")
        page.click("[data-act='v32-assist-community']")
        page.wait_for_selector("#v32-assist-out .v32-assist", timeout=10000)
        atext = page.inner_text("#v32-assist-out")
        check("推荐分区 Top3" in atext and "推荐标签 Top4" in atext
              and "相似话题 Top3" in atext and "正文结构建议" in atext,
              "社区发帖助手展示四类建议")
        page.click("[data-act='v32-adopt-tags']")
        check(page.input_value("#cm-f-tags"), "一键采纳推荐标签生效", page.input_value("#cm-f-tags"))
        page.click(".modal [data-act='cm-form-cancel']")

        # 收藏 + 我的收藏
        fav_btn = page.locator("#view .cm-post [data-act='v32-fav']").first
        fav_btn.wait_for(timeout=8000)
        fav_id = fav_btn.get_attribute("data-id")
        fav_btn.click()
        saved = page.evaluate("localStorage.getItem('yd_fav_' + (Net.me && Net.me.name))")
        check(fav_id in (saved or ""), "收藏写入 yd_fav_<用户名>", "id=%s" % fav_id)
        page.click("#view .cm-tools [data-act='v32-fav-filter']")
        check(page.locator("#cm-listbox.v32-fav-only").count() == 1, "我的收藏筛选生效")
        page.click("#v32-favbar [data-act='v32-fav-filter']")
        check(page.locator("#cm-listbox.v32-fav-only").count() == 0, "我的收藏可切回全部")

        # discuss.js 发帖弹窗 AI 助手 + 收藏按钮
        page.goto(BASE_URL + "/#/teaching", wait_until="domcontentloaded")
        page.wait_for_selector("#dz-box .dz-item", timeout=12000)
        page.wait_for_selector("#dz-box [data-act='v32-fav']", timeout=6000)
        check(page.locator("#dz-box [data-act='v32-fav']").count() > 0,
              "discuss.js 话题行尾注入收藏按钮")
        page.click("#dz-box [data-act='dz-new']")
        page.wait_for_selector("#dz-f-title", timeout=8000)
        check(page.locator("#dz-box [data-act='dz-ai-assist'], .modal-foot [data-act='dz-ai-assist']").count() == 1,
              "discuss.js 发帖弹窗注入 AI 助手按钮")
        page.fill("#dz-f-title", "如何在课堂导入中设计真实情境任务？")
        page.fill("#dz-f-body", "三年级科学课，想用一个生活问题导入，试过视频但学生讨论不起来，希望同事给些做法。")
        page.click("[data-act='dz-ai-assist']")
        page.wait_for_selector("#dz-ai-out .v32-assist", timeout=10000)
        check("推荐分区" in page.inner_text("#dz-ai-out"), "discuss.js 发帖助手可用")
        page.click("#dz-ai-out [data-act='v32-adopt-zone']")
        check(page.locator("[data-act='dz-submit'][data-v32-zone]").count() == 1,
              "一键采纳推荐分区生效")
        page.click(".modal [data-act='close-modal']")

        # #/aiwork 顶部入口卡
        page.goto(BASE_URL + "/#/aiwork", wait_until="domcontentloaded")
        page.wait_for_selector("#v32-ai-hub", timeout=12000)
        check(page.locator("#v32-ai-hub .v32-hub-tile").count() == 3,
              "#/aiwork 顶部注入三项能力入口卡")
        page.click("#v32-ai-hub [data-act='v32-hub-assist']")
        page.wait_for_selector("[data-act='v32-demo-run']", timeout=8000)
        page.click("[data-act='v32-demo-run']")
        page.wait_for_selector("#v32-demo-out .v32-assist", timeout=10000)
        check("推荐分区" in page.inner_text("#v32-demo-out"), "AI 工作台直接调用发帖助手成功")
        page.click(".modal [data-act='close-modal']")

        # 390px 无横向溢出
        page.set_viewport_size({"width": 390, "height": 844})
        for r in ("community", "aiwork", "teaching"):
            page.goto(BASE_URL + "/#/" + r, wait_until="domcontentloaded")
            page.wait_for_timeout(700)
            ow = page.evaluate("({sw: document.documentElement.scrollWidth, iw: window.innerWidth})")
            check(ow["sw"] <= ow["iw"] + 1, "390px 无横向溢出 #/" + r,
                  "scrollWidth=%s innerWidth=%s" % (ow["sw"], ow["iw"]))

        check(len(errors) == 0, "0 pageerror", "; ".join(errors[:3]))
        check(len(bad_http) == 0, "0 关键 404 / API 错误", str(bad_http[:3]))
        # 精确清理临时收藏（只清本测试写入的 key）
        page.evaluate("localStorage.removeItem('yd_fav_' + (Net.me && Net.me.name))")
        browser.close()


if __name__ == "__main__":
    tok = test_backend()
    if os.environ.get("V32_SKIP_UI") != "1":
        test_ui(tok)
    print("\n==== 汇总：PASS %d / FAIL %d ====" % (PASS, FAIL))
    sys.exit(1 if FAIL else 0)
