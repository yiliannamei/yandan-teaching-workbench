# -*- coding: utf-8 -*-
"""庖丁 v30 真实链路 Playwright 联调（线上 5173，测试后还原数据）"""
import json, sys
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:5173"
CODE = open("data/admin_code.txt", encoding="utf-8").read().strip()
LOG = []
def check(cond, name, extra=""):
    LOG.append(("PASS" if cond else "FAIL", name, extra))
    print(("PASS " if cond else "FAIL "), name, extra, flush=True)

def run():
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        ctx = browser.new_context(viewport={"width": 1360, "height": 900})
        page = ctx.new_page()
        page.on("pageerror", lambda err: errors.append(str(err)))
        # 仅拦截「发布测试帖」的真实写入，避免污染 75 个正式话题；其余全部走真实 v30 接口
        published = []
        def _kv_publish(route):
            b = route.request.post_data_json or {}
            v = b.get("v") or {}
            if (route.request.method == "POST" and b.get("ns") == "social"
                    and str(b.get("k", "")).startswith("post_")
                    and str(v.get("title", "")).startswith("配色分享 · ")):
                published.append(b)
                route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True}))
                return
            route.continue_()
        page.route("**/api/kv*", _kv_publish)
        page.on("dialog", lambda d: d.accept())

        page.goto(BASE + "/#/overview", wait_until="domcontentloaded")
        page.wait_for_timeout(1500)
        page.evaluate("() => Actions['net-login']()")
        page.fill("#lg-name", "管理员")
        page.fill("#lg-pwd", CODE)
        page.click('[data-act="net-submit"]')
        page.wait_for_timeout(1200)
        check(page.evaluate("() => !!(window.Net && Net.isAdmin && Net.isAdmin())"), "管理员登录成功")
        snapshot = page.evaluate("() => JSON.stringify(Object.values((window.Social && Social.posts)||{}).map(p=>[p.id,p.title,p.body,p.author,p.zone,p.board,p.locked,p.pinned,p.deleted]).sort())")
        orig_palettes = page.evaluate("async () => { try { const d = await Net.req('kv?ns=v23'); const o={}; Object.keys(d.data||{}).filter(k=>k.indexOf('clxpal_')===0).forEach(k=>o[k]=d.data[k]); return JSON.stringify(o); } catch(e){ return '{}'; } }")
        zones = page.evaluate("() => Object.keys((window.Discuss && Discuss.zones) || {}).length")
        check(zones >= 44, "45 区讨论区覆盖", f"zones={zones}")
        check(page.locator("#view .dz-bar").count() == 1, "入口条 dz-bar 唯一")

        # ===== A1 管理驾驶舱入口卡 =====
        page.goto(BASE + "/#/leaderdesk", wait_until="domcontentloaded")
        page.wait_for_timeout(1200)
        check(page.locator("#mod-overview").count() == 1, "管理驾驶舱「帖子与数据管理」入口卡")
        kpis = page.locator("#mod-overview .mod-kpi")
        check(kpis.count() == 7, "7 项 totals 指标", [x.replace("\n", ":") for x in kpis.all_inner_texts()])
        for label in ["打开管理台", "回收站", "维护清理"]:
            check(page.locator(f'#mod-overview button:has-text("{label}")').count() == 1, "入口按钮：" + label)
        page.click('#mod-overview button:has-text("打开管理台")')
        page.wait_for_timeout(500)
        check(page.evaluate("() => App.route") == "mod", "入口按钮跳转 #/mod")

        # ===== A2 锁定 → 讨论区不可回帖 → 解锁 =====
        pid = page.evaluate("() => { const k = Object.keys(Social.posts||{}).find(x=>!Social.posts[x].deleted && Social.posts[x].zone==='colorlab'); return k ? Social.posts[k].id : ''; }")
        if not pid:
            pid = page.evaluate("() => { const k = Object.keys(Social.posts||{}).find(x=>!Social.posts[x].deleted); return k ? Social.posts[k].id : ''; }")
        check(bool(pid), "选中配色坊测试话题", pid)
        page.evaluate("(id) => { MOD.q = id; MOD.page = 1; App.render(); }", pid)
        page.wait_for_timeout(200)
        row = page.locator(f'tr[data-mod-row^="post:social:{pid}"]')
        check(row.count() == 1, "管理台列出目标话题")
        row.locator('button[data-op="lock"]').click()
        page.wait_for_timeout(700)
        check(page.evaluate("(id) => !!(Social.posts[id] && Social.posts[id].locked)", pid), "真实后端锁定成功")
        check(row.locator('.mod-flag.lock').count() == 1, "已锁定标记显示")

        page.goto(BASE + "/#/colorlab", wait_until="domcontentloaded")
        page.wait_for_timeout(800)
        check(page.locator(".clx-lab").count() == 1, "配色坊工作台渲染")
        check(page.locator("#view .dz-bar").count() == 1, "配色坊 dz-bar 不回退")
        page.evaluate("(id) => Actions['cm-open']({id})", pid)
        page.wait_for_timeout(450)
        dis = page.locator("#cm-c-input")
        check(dis.count() == 1 and dis.is_disabled(), "锁定话题评论框 disabled")
        check(page.locator(".cm-c-locked-tip").count() >= 1, "明确只读提示可见")
        check(page.locator('[data-act="cm-csend"]').is_disabled(), "发表评论按钮 disabled")
        page.evaluate("() => Actions['cm-close']()")
        page.wait_for_timeout(250)

        page.goto(BASE + "/#/mod", wait_until="domcontentloaded")
        page.wait_for_timeout(500)
        page.locator(f'tr[data-mod-row^="post:social:{pid}"] button[data-op="unlock"]').click()
        page.wait_for_timeout(700)
        check(page.evaluate("(id) => !(Social.posts[id] && Social.posts[id].locked)", pid), "真实后端解锁成功")
        page.evaluate("(id) => Actions['cm-open']({id})", pid)
        page.wait_for_timeout(400)
        check(not page.locator("#cm-c-input").is_disabled(), "解锁后评论框恢复可输入")
        page.evaluate("() => Actions['cm-close']()")

        # ===== A3 删除 → 回收站 → 恢复 =====
        page.goto(BASE + "/#/mod", wait_until="domcontentloaded")
        page.wait_for_timeout(400)
        page.locator(f'tr[data-mod-row^="post:social:{pid}"] button[data-op="delete"]').click()
        page.wait_for_timeout(700)
        check(page.evaluate("(id) => !!(Social.posts[id] && Social.posts[id].deleted)", pid), "二次确认软删除成功")
        page.click('button[data-act="mod-tab"][data-tab="trash"]')
        page.wait_for_timeout(700)
        tr = page.locator(f'button[data-act="mod-restore"][data-id="{pid}"]')
        check(tr.count() == 1, "回收站列出被删除话题")
        tr.click()
        page.wait_for_timeout(700)
        check(page.evaluate("(id) => !(Social.posts[id] && Social.posts[id].deleted)", pid), "回收站一键恢复成功")
        page.evaluate("() => { MOD.q = ''; MOD.page = 1; }")

        # ===== A4 dry_run 维护清理 =====
        page.click('button[data-act="mod-tab"][data-tab="cleanup"]')
        page.wait_for_timeout(700)
        dry = page.evaluate("async () => (await Net.req('admin/cleanup',{method:'POST',body:{dry_run:true}}))")
        check(dry.get("ok") and dry.get("dry_run") is True, "dry_run 后端预览 200", str(dry.get("counts")))
        check(page.locator(".mod-cleanup-sum").count() == 1, "dry_run 清理清单展示")
        # 不执行不可逆的真实清理（线上有 7 条旧版回收站数据需保留），仅在 mock 阶段验证执行态

        # ===== A5 讨论区紧凑管理按钮（选有话题的工作区 edustudio） =====
        page.goto(BASE + "/#/edustudio", wait_until="domcontentloaded")
        page.wait_for_timeout(800)
        check(page.locator(".dz-admin-mini .dz-mini-btn").count() >= 2, "讨论区卡片管理员紧凑按钮存在", f"count={page.locator('.dz-admin-mini .dz-mini-btn').count()}")
        mini = page.locator('.dz-mini-btn[data-act="dz-mod-lock"]').first
        mid = mini.get_attribute("data-id")
        was_locked = page.evaluate("(id) => !!(Social.posts[id] && Social.posts[id].locked)", mid)
        mini.click()
        page.wait_for_timeout(600)
        now_locked = page.evaluate("(id) => !!(Social.posts[id] && Social.posts[id].locked)", mid)
        check(now_locked != was_locked, "紧凑锁定按钮真实生效", mid)
        page.locator('.dz-mini-btn[data-act="dz-mod-lock"]').first.click()
        page.wait_for_timeout(500)
        check(page.evaluate("(id) => !!(Social.posts[id] && Social.posts[id].locked)", mid) == was_locked, "紧凑按钮还原锁定态")
        page.goto(BASE + "/#/colorlab", wait_until="domcontentloaded")
        page.wait_for_timeout(700)

        # ===== B 配色坊全功能 =====
        sw = page.locator(".clx-swatch")
        check(sw.count() == 5, "五色色板条")
        c0 = sw.nth(0).locator(".clx-swatch-hex").inner_text()
        sw.nth(0).locator('button[data-act="clx-lock"]').click()
        page.wait_for_timeout(150)
        check(page.evaluate("() => CLX.locked[0]") is True, "单色锁定")
        page.click('.clx-lab-acts button[data-act="clx-random"]')
        page.wait_for_timeout(200)
        check(page.locator(".clx-swatch").nth(0).locator(".clx-swatch-hex").inner_text() == c0, "随机生成保持锁色")
        page.keyboard.press("Space")
        page.wait_for_timeout(200)
        check(page.locator(".clx-swatch").nth(0).locator(".clx-swatch-hex").inner_text() == c0, "空格键随机生成保持锁色")
        page.locator('button[data-act="clx-lock"][data-i="0"]').click()

        page.click('button[data-act="clx-tab"][data-k="wheel"]')
        page.wait_for_timeout(200)
        check(page.locator(".clx-law").count() == 7, "色轮 7 和声法则")
        check(page.locator(".clx-wedge").count() == 36, "36 扇区纯色色轮")
        page.locator(".clx-wedge").nth(5).click()
        page.wait_for_timeout(150)
        for k in ["complementary","analogous","triadic","split","tetradic","mono","square"]:
            page.locator(f'button[data-act="clx-harmony"][data-k="{k}"]').first.click()
            page.wait_for_timeout(60)
        check(page.evaluate("() => CLX.harmony === 'square'"), "7 法则逐一可切换")
        page.click('button[data-act="clx-apply-harmony"]')
        page.wait_for_timeout(200)

        page.click('button[data-act="clx-tab"][data-k="roles"]')
        page.wait_for_timeout(200)
        check(page.locator(".clx-role-assign select").count() == 5, "5 个强制角色分配")
        check(page.locator(".clx-site-hero").count() == 1 and page.locator(".clx-site-card").count() == 2, "整页网站模拟预览")
        page.locator('select[data-act="clx-role"][data-k="2"]').select_option("0")
        page.wait_for_timeout(150)
        check(page.evaluate("() => CLX.roles.length === 5"), "角色下拉重分配无冲突", str(page.evaluate("() => CLX.roles")))

        page.click('button[data-act="clx-tab"][data-k="inspire"]')
        page.wait_for_timeout(200)
        total_cards = page.locator(".clx-insp-card").count()
        page.locator('button[data-act="clx-tag"][data-t="校园"]').click()
        page.wait_for_timeout(150)
        campus = page.locator(".clx-insp-card").count()
        check(total_cards == 10 and 0 < campus < total_cards, "灵感墙标签筛选", f"all={total_cards}, 校园={campus}")
        page.locator('.clx-insp-card button[data-act="clx-curate"]').first.click()
        page.wait_for_timeout(200)
        check(page.evaluate("() => CLX.colors[0] === '#FFF7FA'"), "点选套用策展色板")

        page.click('button[data-act="clx-tab"][data-k="a11y"]')
        page.wait_for_timeout(200)
        check(page.locator(".clx-matrix tbody tr").count() == 20, "WCAG 20 组两两对比度矩阵")
        page.locator('button[data-act="clx-blind"][data-k="deuteranopia"]').click()
        page.wait_for_timeout(200)
        check(page.locator(".clx-swatch-fill small").count() == 5, "绿色盲模拟换算显示")
        page.locator('button[data-act="clx-blind"][data-k="none"]').click()

        page.click('button[data-act="clx-tab"][data-k="ramp"]')
        page.wait_for_timeout(200)
        check(page.locator(".clx-ramp-step").count() == 11, "50–950 共 11 级色阶")
        for k in ["css","json","tailwind","svg"]:
            page.locator(f'button[data-act="clx-export-tab"][data-k="{k}"]').click()
            page.wait_for_timeout(60)
            check(len(page.locator(".clx-code").inner_text()) > 30, f"导出 {k} 有内容")

        page.click('button[data-act="clx-tab"][data-k="saved"]')
        page.wait_for_timeout(300)
        page.fill("#clx-name", "__paoding_test_palette__")
        page.click('button[data-act="clx-save"]')
        page.wait_for_timeout(600)
        card = page.locator('.clx-saved-card:has-text("__paoding_test_palette__")')
        check(card.count() == 1, "作品保存到真实 KV 并列出")
        card.locator('button[data-act="clx-load"]').click()
        page.wait_for_timeout(200)
        check(page.evaluate("() => CLX.name") == "__paoding_test_palette__", "作品载入")
        card.locator('button[data-act="clx-publish"]').click()
        page.wait_for_timeout(500)
        check(len(published) == 1 and "配色分享" in str(published[0]["v"].get("title", "")), "一键发到配色坊讨论区（复用 Discuss.publishToZone）", f"published={len(published)}")
        card.locator('button[data-act="clx-del"]').click()
        page.wait_for_timeout(500)
        check(page.locator('.clx-saved-card:has-text("__paoding_test_palette__")').count() == 0, "测试作品已删除")

        # ===== 数据还原确认 =====
        after = page.evaluate("() => JSON.stringify(Object.values((window.Social && Social.posts)||{}).filter(p=>!String(p.title||'').startsWith('配色分享 · ')).map(p=>[p.id,p.title,p.body,p.author,p.zone,p.board,p.locked,p.pinned,p.deleted]).sort())")
        check(after == snapshot, "测试前后 Social 话题业务数据完全一致")
        ov_end = page.evaluate("async () => (await Net.req('mod/overview')).totals")
        check(ov_end.get("social_topics") == 75 and ov_end.get("locked") == 0 and ov_end.get("deleted") == 7, "线上数据库指标与测试前一致", str(ov_end))
        pal_after = page.evaluate("async () => { const d = await Net.req('kv?ns=v23'); const o={}; Object.keys(d.data||{}).filter(k=>k.indexOf('clxpal_')===0).forEach(k=>o[k]=d.data[k]); return JSON.stringify(o); }")
        check(pal_after == orig_palettes, "测试前后配色作品 KV 完全一致")
        check(page.locator("#view .dz-bar").count() == 1, "配色坊讨论条不回退")
        check(not page.evaluate("() => !!document.querySelector('.clx-lab [style*=\"gradient\"]')"), "新增工作台零渐变")
        check(len(errors) == 0, "0 pageerror", str(errors[:3]))
        browser.close()
    return 0 if not any(x[0] == "FAIL" for x in LOG) else 1

if __name__ == "__main__":
    sys.exit(run())
