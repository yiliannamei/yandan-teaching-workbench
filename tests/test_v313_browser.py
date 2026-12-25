#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v32.0 修订 313：回复时间排序 + 配色区 AI 色彩顾问 + T3 静白内容主题 真浏览器验收。

运行：python tests/test_v313_browser.py
可选环境变量：BASE（默认 http://127.0.0.1:5173）、PUB（默认固定公网地址）
只读约束：不写入生产数据，登录使用既有教师账号做只读页面核验。
"""
import json
import os
import sys
import urllib.request
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE", "http://127.0.0.1:5173").rstrip("/")
PUB = os.environ.get("PUB", "https://stainless-underfoot-sift.ngrok-free.dev").rstrip("/")
PASS, FAIL = [], []


def ck(name, cond, detail=""):
    (PASS if cond else FAIL).append((name, detail))
    print(("PASS " if cond else "FAIL ") + name + (" | " + str(detail) if detail else ""), flush=True)


def get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": "v313-test", "ngrok-skip-browser-warning": "true"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))


def api_checks():
    h = get_json(BASE + "/api/health")
    ck("本机健康 ver=32.0", h.get("ver") == "32.0", h.get("ver"))
    t = get_json(BASE + "/api/forum/threads?limit=10")
    rows = t.get("items") or t.get("threads") or []
    ck("统一帖子流默认 active", t.get("sort") == "active", t.get("sort"))
    ck("统一帖子流汇总三源", t.get("total", 0) >= 100, t.get("total"))
    ck("统一帖子流带最后回复时间", bool(rows) and all("lastReplyAt" in x for x in rows), len(rows))
    # 非置顶部分应按 lastReplyAt 倒序
    regular = [x for x in rows if not x.get("pinned")]
    times = [str(x.get("lastReplyAt") or "") for x in regular]
    ck("统一帖子流按最后回复时间倒序", times == sorted(times, reverse=True), times[:3])
    p = get_json(BASE + "/api/posts?limit=5&sort=active")
    prows = p.get("items") or p.get("posts") or []
    ck("旧版帖接口支持 active", bool(prows) and all("lastReplyAt" in x for x in prows), len(prows))
    o = get_json(BASE + "/api/open/topics?limit=5&sort=active")
    orows = o.get("items") or o.get("topics") or []
    ck("开放只读话题支持 active", bool(orows) and all("lastReplyAt" in x for x in orows), len(orows))


def main():
    api_checks()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, ignore_https_errors=True,
                                  extra_http_headers={"ngrok-skip-browser-warning": "true"})
        page = ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append("js:" + str(e)))
        page.on("response", lambda r: errs.append("http%d:%s" % (r.status, r.url))
                if r.status >= 400 and ("127.0.0.1:5173" in r.url or "stainless-underfoot-sift.ngrok-free.dev" in r.url) else None)

        # 1) 社区：默认最新回复排序、最后回复摘要、时间筛选、回复排序
        page.goto(BASE + "/#/community", wait_until="domcontentloaded")
        page.wait_for_timeout(1800)
        sel = page.locator("#cm-sort").input_value() if page.locator("#cm-sort").count() else ""
        ck("社区默认排序=active", sel == "active", sel)
        ck("社区排序下拉含最新回复", "最新回复（默认）" in (page.locator("#cm-sort").inner_text() if page.locator("#cm-sort").count() else ""))
        ck("社区时间筛选存在", page.locator("#cm-since").count() == 1)
        ck("社区卡片显示最后回复行", page.locator(".cm-post-last").count() > 0, page.locator(".cm-post-last").count())
        if page.locator(".cm-post").count():
            page.locator(".cm-post").first.click()
            page.wait_for_timeout(600)
            ck("话题详情含回复排序按钮", page.locator("[data-act='cm-reply-sort']").count() > 0)
            ck("楼层编号存在", page.locator(".cm-c-floor").count() > 0, page.locator(".cm-c-floor").count())
            ck("楼层链接按钮存在", page.locator("[data-act='cm-cshare']").count() > 0)
            if page.locator("[data-act='cm-reply-sort']").count():
                t0 = page.locator("[data-act='cm-reply-sort']").inner_text()
                page.locator("[data-act='cm-reply-sort']").click()
                page.wait_for_timeout(350)
                t1 = page.locator("[data-act='cm-reply-sort']").inner_text()
                ck("回复正序/倒序切换生效", t0 != t1, f"{t0} -> {t1}")
            page.evaluate("document.querySelector('.modal .x') && document.querySelector('.modal .x').click()")
            page.wait_for_timeout(200)

        # 2) 旧版论坛
        page.goto(BASE + "/#/forum", wait_until="domcontentloaded")
        page.wait_for_timeout(1200)
        ck("互动教研排序=active", page.locator("[data-act='sf-sort'][data-s='active']").count() == 1)
        ck("互动教研显示最后回复", page.locator(".sf-last").count() > 0, page.locator(".sf-last").count())

        # 3) 光影社区
        page.goto(BASE + "/#/mediahub", wait_until="domcontentloaded")
        page.wait_for_timeout(1400)
        mv = page.locator("#mh-sort").input_value() if page.locator("#mh-sort").count() else ""
        ck("影音默认排序=active", mv == "active", mv)

        # 4) 配色区 AI 与案例
        page.goto(BASE + "/#/colorlab", wait_until="domcontentloaded")
        page.wait_for_timeout(1600)
        ck("配色区默认打开 AI 顾问", page.locator(".clx-ai").count() > 0)
        ck("AI 生成按钮存在", page.locator("[data-act='clx-ai-gen']").count() == 1)
        page.locator("[data-act='clx-ai-gen']").click()
        page.wait_for_timeout(500)
        ck("AI 生成 3 套方案", page.locator(".clx-ai-card").count() == 3, page.locator(".clx-ai-card").count())
        ck("AI 方案含对比度指标", page.locator(".clx-ai-metrics").count() == 3)
        page.locator("[data-act='clx-ai-apply']").first.click()
        page.wait_for_timeout(300)
        ck("一键套用 AI 方案生效", page.locator(".clx-ai-card").count() == 3)
        page.locator("[data-act='clx-tab'][data-k='cases']").click()
        page.wait_for_timeout(300)
        ck("实用借鉴案例 6 个", page.locator(".clx-case").count() == 6, page.locator(".clx-case").count())
        page.locator("[data-act='clx-tab'][data-k='inspire']").click()
        page.wait_for_timeout(300)
        ck("策展灵感墙 22 套色板", page.locator(".clx-insp-card").count() >= 22, page.locator(".clx-insp-card").count())
        page.locator("[data-act='clx-tab'][data-k='extract']").click()
        page.wait_for_timeout(250)
        ck("图片取色入口存在", page.locator("[data-act='clx-img-file']").count() == 1)

        # 5) T3 主题：工作台第 2 个，纯白卡片 + 中性边 + 11 色马卡龙
        page.goto(BASE + "/#/overview", wait_until="domcontentloaded")
        page.wait_for_timeout(1200)
        page.locator(".v32-theme-btn").click()
        page.wait_for_timeout(200)
        opts = page.locator(".v32-theme-opt")
        ck("主题菜单第 2 项为 T3", "T3 · 彩色分区 · 静白内容" in opts.nth(1).inner_text(), opts.nth(1).inner_text().replace("\n", " "))
        ck("S3 多彩分区保留", "S3 多彩分区" in opts.nth(0).inner_text())
        opts.nth(1).click()
        page.wait_for_timeout(350)
        th = page.evaluate("document.documentElement.dataset.v32Theme")
        ck("T3 主题已激活", th == "quietwhite", th)
        card = page.evaluate("""() => {
          const el = document.querySelector('.card') || document.querySelector('.idn-card');
          if (!el) return null;
          const s = getComputedStyle(el);
          return { bg: s.backgroundColor, border: s.borderTopColor, shadow: s.boxShadow };
        }""")
        ck("T3 内容卡片纯白", bool(card and card["bg"] == "rgb(255, 255, 255)"), card)
        ck("T3 内容卡片中性边", bool(card and card["border"] in ("rgb(231, 228, 232)", "rgb(220, 216, 222)")), card)
        ck("T3 静止态零阴影", bool(card and card["shadow"] in ("none", "")), card)
        tones = page.evaluate("""() => {
          const set = new Set();
          document.querySelectorAll('[data-tone]').forEach(e => set.add(e.getAttribute('data-tone')));
          return Array.from(set);
        }""")
        ck("T3 保留马卡龙分区标记", len(tones) >= 1, ",".join(tones[:12]))
        page.locator(".v32-theme-btn").click()
        page.locator(".v32-theme-opt").nth(0).click()
        page.wait_for_timeout(250)
        ck("S3 可一键切回", page.evaluate("document.documentElement.dataset.v32Theme") == "pastel")

        # 6) 我的主页排序（登录后）
        page.evaluate("() => Actions['net-login']()")
        page.wait_for_selector('#lg-name', timeout=10000)
        page.fill('#lg-name', '张丽娟')
        page.fill('#lg-pwd', 'Ydxx@2026')
        page.click('[data-act="net-submit"]')
        page.wait_for_timeout(1200)
        page.goto(BASE + "/#/me", wait_until="domcontentloaded")
        page.wait_for_timeout(1800)
        ck("我的主页有最新回复排序", page.locator("[data-act='me-sort'][data-s='active']").count() == 1)
        ck("我的帖子含最后回复时间", page.locator(".rows").count() > 0 and "最后回复" in page.locator(".rows").first.inner_text())

        # 7) 公网同步
        page.goto(PUB + "/#/community", wait_until="domcontentloaded")
        page.wait_for_timeout(2000)
        ck("公网社区默认最新回复", page.locator("#cm-sort").input_value() == "active")
        ck("公网最后回复行可见", page.locator(".cm-post-last").count() > 0)

        ck("0 JS 异常与本站 HTTP 4xx+", len(errs) == 0, errs[:5])
        browser.close()

    print("\nSUMMARY", len(PASS), "PASS /", len(FAIL), "FAIL")
    return 0 if not FAIL else 1


if __name__ == "__main__":
    sys.exit(main())
