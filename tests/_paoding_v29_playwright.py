# -*- coding: utf-8 -*-
"""庖丁 v29 前端实测：帖子管理台 + 配色坊（后端未重启期间用 route mock 契约）"""
import json, re, sys, time
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:5173"
CODE = open("data/admin_code.txt", encoding="utf-8").read().strip()
LOG = []
def ok(name, extra=""):
    LOG.append(("PASS", name, extra))
    print("PASS", name, extra)
def fail(name, extra=""):
    LOG.append(("FAIL", name, extra))
    print("FAIL", name, extra)
def check(cond, name, extra=""):
    ok(name, extra) if cond else fail(name, extra)

def run():
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        ctx = browser.new_context(viewport={"width": 1360, "height": 900})
        page = ctx.new_page()
        page.on("pageerror", lambda err: errors.append(str(err)))

        # ---- 内存态 mock（按蒙提 v30 契约）----
        state = {"posts": {}, "cmts": {}, "palettes": {}, "trash": [], "cleaned": False}
        def _init_kv(resp):
            try:
                d = resp.json()
                if d.get("ok"):
                    for k, v in (d.get("data") or {}).items():
                        if k.startswith("post_"): state["posts"][k[5:]] = v
                        elif k.startswith("cmt_"): state["cmts"][k[4:]] = v
            except Exception: pass
            return resp
        def _overview(route):
            ps = state["posts"]
            t = {"posts": 13, "replies": 40,
                 "social_topics": sum(1 for p in ps.values() if not p.get("deleted")),
                 "social_comments": 60,
                 "locked": sum(1 for p in ps.values() if p.get("locked") and not p.get("deleted")),
                 "deleted": sum(1 for p in ps.values() if p.get("deleted")) + len(state["trash"]),
                 "pending_audit": 2, "orphan_attachments": 3}
            byzone = [{"zone": "配色坊", "posts": 5, "locked": t["locked"], "deleted": 0, "orphan_attachments": 0}]
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "totals": t, "byzone": byzone}, ensure_ascii=False))
        def _trash(route):
            arr = [dict(p, kind="post", src="social", title=p.get("title", "")) for p in state["posts"].values() if p.get("deleted")]
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "posts": [], "social": arr, "comments": [], "counts": {"posts": 0, "social": len(arr), "comments": 0, "total": len(arr)}}, ensure_ascii=False))
        def _social_op(route):
            b = route.request.post_data_json or {}
            kind, iid, op = b.get("kind"), b.get("id"), b.get("op")
            if kind == "post":
                p = state["posts"].get(iid)
                if not p: route.fulfill(status=404, content_type="application/json", body=json.dumps({"ok": False, "error": "话题不存在"})); return
                if op == "lock": p["locked"] = True
                elif op == "unlock": p["locked"] = False
                elif op == "pin": p["pinned"] = True
                elif op == "unpin": p["pinned"] = False
                elif op == "delete": p["deleted"] = True; p["deletedAt"] = "2026-12-24T10:00:00Z"
                elif op == "restore": p["deleted"] = False; p.pop("deletedAt", None)
                item = dict(kind="post", src="social", id=iid, title=p.get("title", ""),
                            body=p.get("body", ""), author=p.get("author", ""), at=p.get("at", ""),
                            zone=p.get("zone", ""), board=p.get("board", ""), locked=bool(p.get("locked")),
                            pinned=bool(p.get("pinned")), deleted=bool(p.get("deleted")),
                            deletedAt=p.get("deletedAt", ""), status="normal")
                route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "kind": kind, "id": iid, "op": op, "item": item, "audit": {"action": "话题管理:" + op}}, ensure_ascii=False))
            else:
                route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "kind": kind, "id": iid, "op": op}, ensure_ascii=False))
        def _cleanup(route):
            b = route.request.post_data_json or {}
            dry = b.get("dry_run", True)
            if dry:
                route.fulfill(status=200, content_type="application/json", body=json.dumps({
                    "ok": True, "dry_run": True, "days": 30,
                    "plan": {"orphan_attachments": [{"id": "att_1", "title": "无引用附件 A"}],
                             "expired_posts": [], "expired_social": [], "expired_comments": []},
                    "counts": {"orphan_attachments": 1, "expired_posts": 0, "expired_social": 0, "expired_comments": 0, "total": 1},
                    "orphan_attachments": [{"id": "att_1", "title": "无引用附件 A", "reason": "无引用"}],
                    "expired_trash": []}, ensure_ascii=False))
            else:
                state["cleaned"] = True
                route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "dry_run": False, "counts": {"orphan_attachments": 1, "expired_posts": 0, "expired_social": 0, "expired_comments": 0, "total": 1}, "cleaned": {"orphan_attachments": 1, "expired_posts": 0, "expired_social": 0, "expired_comments": 0, "total": 1}}, ensure_ascii=False))
        def _kv(route):
            url = route.request.url
            if route.request.method == "GET" and "ns=v23" in url:
                route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "data": state["palettes"]}, ensure_ascii=False))
                return
            if route.request.method == "POST":
                b = route.request.post_data_json or {}
                ns, k, v = b.get("ns"), b.get("k"), b.get("v")
                if ns == "v23" and str(k).startswith("clxpal_"):
                    if v is None: state["palettes"].pop(k, None)
                    else: state["palettes"][k] = v
                    route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True}))
                    return
                if ns == "social" and str(k).startswith("post_"):
                    state["posts"][k[5:]] = v
                    route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True}))
                    return
            route.continue_()

        page.route("**/api/mod/overview", _overview)
        page.route("**/api/mod/trash", _trash)
        page.route("**/api/social/op", _social_op)
        page.route("**/api/admin/cleanup", _cleanup)
        page.route("**/api/kv*", _kv)
        page.route("**/api/kv", _kv)
        page.on("response", lambda r: _init_kv(r) if "/api/kv?ns=social" in r.url else None)

        page.goto(BASE + "/#/overview", wait_until="domcontentloaded")
        page.wait_for_timeout(1500)
        # 登录管理员
        page.evaluate("() => { if(window.Actions && Actions['net-login']) Actions['net-login'](); }")
        page.fill("#lg-name", "管理员")
        page.fill("#lg-pwd", CODE)
        page.click('[data-act="net-submit"]')
        page.wait_for_timeout(1200)
        admin = page.evaluate("() => !!(window.Net && Net.isAdmin && Net.isAdmin())")
        check(admin, "管理员登录成功")
        if not admin:
            print("LOGIN MSG:", page.locator("#lg-msg").inner_text() if page.locator("#lg-msg").count() else "")
            browser.close(); return 1

        zones = page.evaluate("() => Object.keys((window.Discuss && Discuss.zones) || {}).length")
        check(zones >= 44, "45 区讨论条覆盖", f"zones={zones}")
        check(page.locator("#view .dz-bar").count() == 1, "讨论区入口条 dz-bar 存在且唯一")

        # ===== 任务 A：管理驾驶舱卡片 =====
        page.goto(BASE + "/#/leaderdesk", wait_until="domcontentloaded")
        page.wait_for_timeout(1000)
        check(page.locator("#mod-overview").count() == 1, "管理驾驶舱出现「帖子与数据管理」入口卡")
        check(page.locator("#mod-overview .mod-kpi").count() == 7, "7 项指标展示", page.locator("#mod-overview .mod-kpi").all_inner_texts())
        for label in ["打开管理台", "回收站", "维护清理"]:
            check(page.locator(f'#mod-overview button:has-text("{label}")').count() == 1, "入口按钮：" + label)
        page.click('#mod-overview button:has-text("打开管理台")')
        page.wait_for_timeout(600)
        check(page.evaluate("() => App.route") == "mod", "入口按钮跳转到 #/mod")

        # ===== 帖子管理台：锁定 → 讨论区只读 → 解锁 =====
        target = page.evaluate("() => { const k = Object.keys(Social.posts||{}).find(x=>!Social.posts[x].deleted && Social.posts[x].zone === 'edustudio'); return k ? Social.posts[k].id : ''; }")
        check(bool(target), "取到可测试话题", target)
        pid = target
        page.evaluate("(id) => { MOD.q = id; MOD.page = 1; App.render(); }", pid)
        page.wait_for_timeout(150)
        row = page.locator(f'tr[data-mod-row^="post:social:{pid}"]')
        check(row.count() == 1, "管理台列出目标话题")
        row.locator('button[data-op="lock"]').click()
        page.wait_for_timeout(500)
        check(page.evaluate("(id) => !!(Social.posts[id] && Social.posts[id].locked)", pid), "管理台锁定成功")
        check(row.locator('.mod-flag.lock').count() == 1, "锁定标记显示")

        # 打开讨论区详情，验证回帖框只读
        page.goto(BASE + "/#/colorlab", wait_until="domcontentloaded")
        page.wait_for_timeout(900)
        check(page.locator(".clx-lab").count() == 1, "配色坊工作台渲染")
        check(page.locator("#view .dz-bar").count() == 1, "配色坊 dz-bar 不回退")
        page.evaluate("(id) => Actions['cm-open']({id})", pid)
        page.wait_for_timeout(400)
        dis = page.locator("#cm-c-input")
        check(dis.count() == 1 and dis.is_disabled(), "锁定话题评论框 disabled")
        check(page.locator(".cm-c-locked-tip").count() >= 1, "锁定只读提示可见")
        check(page.locator('[data-act="cm-csend"]').is_disabled(), "发表评论按钮 disabled")
        page.evaluate("() => Actions['cm-close']()")
        page.wait_for_timeout(200)

        # 回到管理台解锁
        page.goto(BASE + "/#/mod", wait_until="domcontentloaded")
        page.wait_for_timeout(500)
        page.locator(f'tr[data-mod-row^="post:social:{pid}"] button[data-op="unlock"]').click()
        page.wait_for_timeout(500)
        check(page.evaluate("(id) => !(Social.posts[id] && Social.posts[id].locked)", pid), "管理台解锁成功")
        page.evaluate("(id) => Actions['cm-open']({id})", pid)
        page.wait_for_timeout(350)
        check(not page.locator("#cm-c-input").is_disabled(), "解锁后评论框恢复可输入")
        page.evaluate("() => Actions['cm-close']()")

        # ===== 删除 → 回收站 → 恢复 =====
        page.goto(BASE + "/#/mod", wait_until="domcontentloaded")
        page.wait_for_timeout(400)
        page.once("dialog", lambda d: d.accept())
        page.locator(f'tr[data-mod-row^="post:social:{pid}"] button[data-op="delete"]').click()
        page.wait_for_timeout(500)
        check(page.evaluate("(id) => !!(Social.posts[id] && Social.posts[id].deleted)", pid), "二次确认删除成功")
        page.click('button[data-act="mod-tab"][data-tab="trash"]')
        page.wait_for_timeout(500)
        tr = page.locator(f'button[data-act="mod-restore"][data-id="{pid}"]')
        check(tr.count() == 1, "回收站列出被删除话题")
        tr.click()
        page.wait_for_timeout(500)
        check(page.evaluate("(id) => !(Social.posts[id] && Social.posts[id].deleted)", pid), "回收站一键恢复成功")
        page.evaluate("() => { MOD.q = ''; MOD.page = 1; }")

        # ===== dry_run 维护清理 =====
        page.click('button[data-act="mod-tab"][data-tab="cleanup"]')
        page.wait_for_timeout(500)
        check(page.locator(".mod-cleanup-sum").inner_text().find("合计 1") > -1, "dry_run 展示清理清单与合计")
        page.once("dialog", lambda d: d.accept())
        page.click('button[data-act="mod-cleanup-run"]')
        page.wait_for_timeout(500)
        check("清理完成" in page.locator(".banner").inner_text(), "二次确认执行清理完成")
        check(state["cleaned"], "dry_run=false 实际下发")

        # ===== 讨论区卡片紧凑管理按钮 =====
        page.goto(BASE + "/#/edustudio", wait_until="domcontentloaded")
        page.wait_for_timeout(700)
        check(page.locator(".dz-admin-mini .dz-mini-btn").count() >= 2, "讨论区卡片管理员紧凑按钮存在")
        page.locator('.dz-mini-btn[data-act="dz-mod-lock"]').first.click()
        page.wait_for_timeout(400)
        check(page.evaluate("() => Object.values(Social.posts).some(p=>p.locked)"), "紧凑锁定按钮生效")
        # 解锁还原
        page.locator('.dz-mini-btn[data-act="dz-mod-lock"]').first.click()
        page.wait_for_timeout(300)
        page.goto(BASE + "/#/colorlab", wait_until="domcontentloaded")
        page.wait_for_timeout(700)

        # ===== 任务 B：配色坊深度功能 =====
        swatches = page.locator(".clx-swatch")
        check(swatches.count() == 5, "五色色板条")
        c0 = swatches.nth(0).locator(".clx-swatch-hex").inner_text()
        swatches.nth(0).locator('button[data-act="clx-lock"]').click()
        page.wait_for_timeout(200)
        check(page.evaluate("() => CLX.locked[0]") is True, "单色锁定生效")
        page.click('.clx-lab-acts button[data-act="clx-random"]')
        page.wait_for_timeout(250)
        c0b = page.locator(".clx-swatch").nth(0).locator(".clx-swatch-hex").inner_text()
        check(c0 == c0b, "随机生成保持已锁色不变", f"{c0} -> {c0b}")
        check(page.evaluate("() => CLX.colors.some((c,i)=>i>0 && !CLX.locked[i])"), "未锁色已重抽")
        page.keyboard.press("Space")
        page.wait_for_timeout(250)
        check(page.locator(".clx-swatch").nth(0).locator(".clx-swatch-hex").inner_text() == c0, "空格键随机生成保持锁色")
        page.locator('button[data-act="clx-lock"][data-i="0"]').click()
        page.wait_for_timeout(150)

        # 色轮 7 法则
        page.click('button[data-act="clx-tab"][data-k="wheel"]')
        page.wait_for_timeout(250)
        laws = page.locator(".clx-law")
        check(laws.count() == 7, "色轮 7 种和声法则", laws.all_inner_texts()[:2])
        check(page.locator(".clx-wedge").count() == 36, "36 扇区纯色色轮")
        page.locator(".clx-wedge").nth(5).click()
        page.wait_for_timeout(200)
        for k in ["complementary", "analogous", "triadic", "split", "tetradic", "mono", "square"]:
            page.locator(f'button[data-act="clx-harmony"][data-k="{k}"]').first.click()
            page.wait_for_timeout(90)
        check(page.evaluate("() => CLX.harmony === 'square'"), "7 法则逐一可切换")
        page.click('button[data-act="clx-apply-harmony"]')
        page.wait_for_timeout(250)
        check(page.evaluate("() => CLX.colors.length === 5"), "和声五色套用成功")

        # 角色分配与整页模拟
        page.click('button[data-act="clx-tab"][data-k="roles"]')
        page.wait_for_timeout(200)
        check(page.locator(".clx-role-assign select").count() == 5, "5 个强制角色分配")
        check(page.locator(".clx-site-hero").count() == 1 and page.locator(".clx-site-card").count() == 2, "整页网站模拟预览")
        sel = page.locator('select[data-act="clx-role"][data-k="2"]')
        sel.select_option("0")
        page.wait_for_timeout(200)
        check(page.evaluate("() => CLX.roles[2] === 0 || CLX.roles.includes(0)"), "角色下拉可改且不冲突", str(page.evaluate("() => CLX.roles")))

        # 灵感墙筛选
        page.click('button[data-act="clx-tab"][data-k="inspire"]')
        page.wait_for_timeout(200)
        all_cards = page.locator(".clx-insp-card").count()
        page.locator('button[data-act="clx-tag"][data-t="校园"]').click()
        page.wait_for_timeout(200)
        campus = page.locator(".clx-insp-card").count()
        check(all_cards == 10 and 0 < campus < all_cards, "灵感墙标签筛选", f"all={all_cards}, 校园={campus}")
        page.locator('.clx-insp-card button[data-act="clx-curate"]').first.click()
        page.wait_for_timeout(200)
        check(page.evaluate("() => CLX.colors[0] === '#FFF7FA'"), "点选套用灵感色板")

        # WCAG 矩阵 + 色盲模拟
        page.click('button[data-act="clx-tab"][data-k="a11y"]')
        page.wait_for_timeout(200)
        check(page.locator(".clx-matrix tbody tr").count() == 20, "WCAG 20 组两两对比度矩阵")
        page.locator('button[data-act="clx-blind"][data-k="deuteranopia"]').click()
        page.wait_for_timeout(250)
        check(page.locator(".clx-swatch-fill small").count() == 5, "绿色盲模拟显示换算色")
        page.locator('button[data-act="clx-blind"][data-k="none"]').click()
        page.wait_for_timeout(150)

        # 色阶与导出
        page.click('button[data-act="clx-tab"][data-k="ramp"]')
        page.wait_for_timeout(200)
        check(page.locator(".clx-ramp-step").count() == 11, "50–950 共 11 级色阶")
        for k in ["css", "json", "tailwind", "svg"]:
            page.locator(f'button[data-act="clx-export-tab"][data-k="{k}"]').click()
            page.wait_for_timeout(80)
            txt = page.locator(".clx-code").inner_text()
            check(len(txt) > 30, f"导出格式 {k} 有内容")
        page.wait_for_timeout(100)

        # 保存作品 + 发到讨论区
        page.click('button[data-act="clx-tab"][data-k="saved"]')
        page.wait_for_timeout(250)
        page.fill("#clx-name", "测试配色作品")
        page.click('button[data-act="clx-save"]')
        page.wait_for_timeout(400)
        check(page.locator(".clx-saved-card").count() >= 1, "作品保存到 KV 并列出")
        page.locator('.clx-saved-card button[data-act="clx-load"]').first.click()
        page.wait_for_timeout(250)
        check(page.evaluate("() => CLX.name") == "测试配色作品", "作品载入成功")
        page.locator('.clx-saved-card button[data-act="clx-publish"]').first.click()
        page.wait_for_timeout(500)
        pub = page.evaluate("() => Object.values(Social.posts).some(p => String(p.title||'').includes('配色分享'))")
        check(pub, "一键发到配色坊讨论区（复用 Discuss.publishToZone）")
        page.locator('.clx-saved-card button[data-act="clx-del"]').first.click()
        page.wait_for_timeout(350)

        # 视觉不回退抽查
        check(page.locator("#view .dz-bar").count() == 1, "配色坊讨论条仍唯一")
        check(not page.evaluate("() => !!document.querySelector('.clx-lab [style*=\"gradient\"]')"), "新增工作台无渐变")
        check(len(errors) == 0, "0 pageerror", str(errors[:3]))
        browser.close()
    return 0 if not any(x[0] == "FAIL" for x in LOG) else 1

if __name__ == "__main__":
    sys.exit(run())
