#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
v22.0 融合版冒烟测试（纯标准库，零依赖）
----------------------------------------------------------
用法：
    python tests/test_v22.py

做的事：
  1. 静态检查：版本号、路由、主题令牌、离线二维码、导航入口、脚本加载顺序；
  2. 起一个临时数据目录的服务实例（不影响 data/workbench.db）；
  3. 用管理口令注册测试管理员 / 教师 / 访客，逐项验证：
       班级评比 · 流动红旗 / 学生展评 / 食堂菜谱 / 问卷调研（多题）/
       版权登记 / AI 摘要与自动分类 / 权限与越权拦截。
退出码 0 表示全部通过。
"""
import io
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PASSED = []
FAILED = []


def check(name, cond, detail=""):
    if cond:
        PASSED.append(name)
        print("  [PASS] %s" % name)
    else:
        FAILED.append((name, detail))
        print("  [FAIL] %s  %s" % (name, detail))


def read(rel):
    with io.open(os.path.join(BASE_DIR, rel), encoding="utf-8") as f:
        return f.read()


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


def call(base, method, path, body=None, token=None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["X-Token"] = token
    req = urllib.request.Request(base + "/api" + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", "ignore")
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {"raw": raw}


def get_text(base, path):
    req = urllib.request.Request(base + path, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, r.read().decode("utf-8", "ignore")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "ignore")


def start_server():
    tmp = tempfile.mkdtemp(prefix="v22test_")
    data = os.path.join(tmp, "data")
    # 隔离运行态密钥与本地大模型配置，避免测试误触发慢速本地/云端推理
    src_data = os.path.join(BASE_DIR, "data")
    if not os.path.isdir(src_data):
        # 公开源码仓库不含运行态 data/（.gitignore 忽略），CI 下直接建空目录
        os.makedirs(src_data, exist_ok=True)
    shutil.copytree(src_data, data, ignore=shutil.ignore_patterns(
        "ai_key.txt", "cloudflare_token.txt", "ngrok_token.txt", "admin_code.txt",
        "workbench.db", "workbench.db-wal", "workbench.db-shm", "port.txt", "*.db*"))
    port = free_port()
    env = dict(os.environ)
    env.update({
        "PORT": str(port),
        "DATA_DIR": data,
        "BACKUP_DIR": os.path.join(tmp, "backups"),
        "UPLOAD_DIR": os.path.join(tmp, "files"),
    })
    proc = subprocess.Popen([sys.executable, os.path.join(BASE_DIR, "server.py")],
                            cwd=BASE_DIR, env=env,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    base = "http://127.0.0.1:%d" % port
    for _ in range(80):
        try:
            with urllib.request.urlopen(base + "/api/ping", timeout=1) as r:
                if json.loads(r.read().decode("utf-8")).get("ok"):
                    return proc, base, tmp, data
        except Exception:
            if proc.poll() is not None:
                break
            time.sleep(0.25)
    out = ""
    try:
        if proc.poll() is not None:
            out = proc.stdout.read(4000).decode("utf-8", "ignore")
    except Exception:
        pass
    raise RuntimeError("服务未能启动：\n" + out)


def main():
    print("== 1. 静态检查 ==")
    srv = read("server.py")
    idx = read("index.html")
    tb = read("js/views-toolbox.js")
    qr = read("js/qr.js")
    appjs = read("js/app.js")
    v22css = read("css/v22.css")

    check("server.py 版本号为 31.0", 'VERSION = "31.0"' in srv)
    check("server.py 注册 /v22 与 /v22/act", 'p == "/v22"' in srv and 'p == "/v22/act"' in srv)
    check("server.py 注册 /ai/summarize 与 /ai/classify",
          'p == "/ai/summarize"' in srv and 'p == "/ai/classify"' in srv)
    check("server.py KV 命名空间包含 v22", '"social", "office", "v22"' in srv)
    check("index.html 加载 css/v15.css（内含 v22.css 合并层，原层叠顺序保留）",
          idx.find("app.css") < idx.find("css/v15.css") > 0
          and "[bundle] v22.css" in read("css/v15.css"))
    check("index.html 加载 js/qr.js / views-v22.js / v22-tools.js",
          all(x in idx for x in ("js/qr.js", "js/views-v22.js", "js/v22-tools.js")))
    check("index.html 在 views-toolbox.js 之前加载 qr.js",
          0 < idx.find("js/qr.js") < idx.find("js/views-toolbox.js"))
    check("views-toolbox.js 已移除外网二维码接口", "api.qrserver.com" not in tb)
    check("views-toolbox.js 改用本地 QR 编码器", "QR.toDataURL" in tb and "QR.toSvg" in tb)
    check("js/qr.js 提供 toSvg 与 toDataURL", "function toSvg" in qr and "QR.toDataURL" in qr)
    check("百宝箱新增 4 件工具入口",
          all(("k: '%s'" % k) in tb for k in ("feihua", "ai", "text", "watermark")))
    check("导航新增「校园生活」组与 5 个入口",
          "'校园生活'" in appjs and all(("r: '%s'" % r) in appjs
                                       for r in ("classrank", "stuexpo", "canteen", "survey", "copyright")))
    check("v22.css 对齐 v21 令牌（--primary:#B84570 / --btn-a:#FFD9E6）",
          "--primary:#B84570" in v22css and "--btn-a:#FFD9E6" in v22css and "--btn-b:#FFC2D8" in v22css)
    check("v22.css 含深色模式与移动端适配",
          'html[data-theme="dark"]' in v22css and "@media (max-width:600px)" in v22css)
    # v22.0 公网访问加固
    netjs = read("js/net.js")
    check("前端不再硬编码管理员口令", "YD-LCGZ-" not in netjs and "p.value = 'YD-" not in netjs)
    check("公网访问文件齐全（脚本 / 说明 / 公网冒烟）",
          all(os.path.exists(os.path.join(BASE_DIR, x)) for x in
              ("公网访问.py", "公网访问.bat", "公网访问说明.html", "tests/test_public.py")))
    check("server.py 支持反代真实 IP（CF-Connecting-IP / X-Forwarded-For）",
          "CF-Connecting-IP" in srv and "X-Forwarded-For" in srv and "def _client_ip" in srv)
    check("备份列表仅管理员可读", "仅管理员可查看备份列表" in srv)
    # v22.1 AI 助教（重点打造）
    aijs = read("js/views-ai.js")
    homejs = read("js/views-home.js")
    check("AI 助教断线自动重连 + 离线兜底页",
          "function scheduleRetry" in aijs and "function aiOfflineHtml" in aijs and "ai-retry" in aijs)
    check("AI 助教未登录可直接试问", "AI.prefill" in aijs and "未登录也能直接试问" in aijs)
    check("AI 能力中心整合入口", "function aiCapStrip" in aijs and "toolbox?tool=ai" in aijs and "lessonai" in aijs)
    check("首页新增 AI 助教入口条", "ai-home" in homejs and "home-ai-ask" in homejs)
    check("v22.css 含 AI 助教样式", ".ai-home{" in v22css and ".ai-cap-grid{" in v22css)
    # v22.2 公网可用性修复
    check("旧帖 pinned/essence 0/1 字段服务端归一化为布尔",
          'if ns == "social" and k.startswith("post_") and isinstance(v_raw, dict):' in srv and 'v_raw[_f] = bool' in srv)
    check("新增 /api/public-url 并在侧栏显示当前公网地址",
          'p == "/public-url"' in srv and "def h_public_url" in srv and "pub-url" in appjs and "public-url" in appjs)
    check("v22.css 修复手机端社区标签条溢出（cm-tabs 跟随主容器内边距）",
          ".cm-tabs{margin-left:-13px" in v22css and ".cm-tabs{margin-left:-18px" in v22css)

    # v22.3 全站发帖/回帖全覆盖
    dzjs = read("js/discuss.js")
    helpjs = read("js/views-help.js")
    zone_keys = set(re.findall(r"^\s{4}([a-z]+):\s*\{ t:", dzjs, re.M))
    need_zones = {"overview", "teaching", "toolbox", "resourcehub", "colorlab", "familyhub", "growth",
                  "officehub", "adminhub", "inbox", "impact", "evidence", "roles", "teacherspace",
                  "leaderdesk", "familyzone", "visitorguide", "ai", "notices", "lessonai", "subjecttools",
                  "classrank", "stuexpo", "canteen", "survey", "copyright", "modqueue", "trust",
                  "apidocs", "govconfig", "search", "me", "todos", "multimedia", "poetry",
                  "aiwork", "collabdocs", "datacenter"}
    # v27.1：前端可为附件/学生频道/教学任务等新增顶层 zone，属功能增量而非回归。
    # 只要求「原有 38 个一个不少」，新增 zone 不再误判失败（早期写死 ==38 会误伤）。
    check("讨论区覆盖 38 个顶层页（v22.5 35 页 + v23.0 AI 工作台 / 协作文档 / 数据中台）",
          need_zones.issubset(zone_keys) and len(zone_keys) >= 38,
          "缺：%s" % sorted(need_zones - zone_keys) + ("；现有 %d" % len(zone_keys)))
    check("讨论区包装可重复执行（后注册视图也挂载）",
          "function wrapZones" in dzjs and "__dzWrapped" in dzjs and "DOMContentLoaded" in dzjs and "setTimeout(wrapZones" in dzjs)
    check("讨论区入口条按身份如实显示状态",
          "登录后可发帖回帖" in dzjs and "能发帖 · 能回帖" in dzjs and "Net.can('post')" in dzjs)
    check("互动教研页未登录时给出登录发帖入口",
          "登录后发起讨论" in netjs and 'data-act="net-login"' in netjs)
    check("帮助页覆盖率口径与全站路由一致（含互动教研与遗漏清单）",
          "hpForumCoverage" in helpjs and "'forum'" in helpjs and "miss" in helpjs and "cov.miss" in helpjs)
    check("README 记录 v22.3 全站发帖回帖全覆盖", "v22.3" in read("README.md"))

    # v22.4 使用说明与固定地址
    ai19js = read("js/views-ai19.js")
    v15js = read("js/v15.js")
    tunnelpy = read("公网访问.py")
    check("AI 助教新增使用说明入口（顶栏问小丹 + 三步引导条 + 说明弹窗）",
          "tb15-ai" in v15js and "ai-guide-strip" in aijs and "Actions['ai-guide']" in aijs and "使用说明" in aijs)
    check("首页 AI 入口条带使用说明按钮", "data-act=\"ai-guide\"" in homejs)
    check("使用证据页新增三步导读卡与定位按钮",
          "function evGuide" in ai19js and "ev-guide-steps" in ai19js and "Actions['ev-goto']" in ai19js and 'id="ev-time-form"' in ai19js)
    check("v22.css 含使用说明 / 导读卡样式", ".tb15-ai{" in v22css and ".ai-guide-strip{" in v22css and ".ev-guide{" in v22css)
    check("公网脚本支持固定地址（Cloudflare 命名隧道 / ngrok）",
          "def fixed_backend" in tunnelpy and "cloudflare_token.txt" in tunnelpy
          and "ngrok_token.txt" in tunnelpy and "固定地址.txt" in tunnelpy and "RE_NGROK" in tunnelpy)
    check("README 记录 v22.4 使用说明与固定地址", "v22.4" in read("README.md"))

    # v22.5 古诗词 · 成语 AI + 中小学全学科在线 AI 工具
    ptjs = read("js/views-poetry.js")
    ptp = read("js/poetry-poems.js")
    pti = read("js/poetry-idioms.js")
    sjx = read("js/subject-ai.js")
    sjj = read("js/views-subject.js")
    check("新增古诗词 · 成语 AI 页面并注册路由与导航",
          "Views.poetry" in ptjs and "r: 'poetry'" in appjs and "js/views-poetry.js" in idx)
    check("脚本加载顺序：诗库 → 引擎 → 学科扩展 → 学科工具 → app.js",
          0 < idx.find("js/poetry-poems.js") < idx.find("js/poetry-idioms.js") < idx.find("js/views-poetry.js")
          < idx.find("js/subject-ai.js") < idx.find("js/views-subject.js") < idx.find("js/app.js"))
    poem_n = len([l for l in ptp.split("\n") if l.count("|") >= 7])
    idiom_n = len([l for l in pti.split("\n") if l.count("|") >= 7])
    check("诗库不少于 150 首、成语库不少于 180 条", poem_n >= 150 and idiom_n >= 180, "%d / %d" % (poem_n, idiom_n))
    check("诗库含白话译文 / 场景标签 / 怎么用，并提供成语接龙与检索",
          "parsePoems" in ptjs and "PT_POEMS_RAW" in ptjs and "function idiomChainNext" in ptjs
          and "function searchPoems" in ptjs and "function searchIdioms" in ptjs)
    check("场景速查不少于 30 类并含评语 / 升旗 / 毕业 / 课堂 / 作文",
          len(re.findall(r"\{ k: '[^']+', d: '", ptjs)) >= 30
          and all(("k: '%s'" % s2) in ptjs for s2 in ("春天", "秋天", "送别", "思乡", "爱国", "励志", "读书", "评语", "毕业", "课堂", "作文")))
    check("白话 → 诗句 / 成语 AI（recommend / 应用示例 / 朗读 / 收藏 / 说明弹窗）",
          "function recommend" in ptjs and "function applyText" in ptjs and "speakZh" in ptjs
          and "twb_poetry_fav_v1" in ptjs and "Actions['pt-run']" in ptjs and "Actions['pt-guide']" in ptjs)
    check("讨论区新增「古诗词 · 成语」顶层页并更新路由口径（v23.0 为 80 路由）",
          "poetry:      { t: '古诗词 · 成语'" in dzjs and "80 个可访问路由" in dzjs)
    check("学科工具扩展为 15 个学科（新增 11 科，每科带本学科 AI）",
          "SJX.subjects" in sjx
          and len(re.findall(r"k: '(chinese|math|morality|pe|music|labor|physics|chem|bio|history|geo)'", sjx)) == 11
          and all(("AI.%s = {" % k) in sjx for k in ("chinese", "math", "eng", "morality", "sci", "it", "pe", "music", "art", "labor", "physics", "chem", "bio", "history", "geo")))
    check("学科工具支持学段筛选与动态计数", "sj-stages" in sjj and "Actions['sj-stage']" in sjj and "SJX.aiPanelHtml" in sjj)
    check("学科小工具：口算 / 公式换算 / 节拍器 / 随机分组 / 安全自查 / 省级简称 / 朝代时间轴",
          "sj-calc-gen" in sjx and "sj-phy-conv" in sjx and "sj-beat-toggle" in sjx and "sj-group2" in sjx
          and "sj-chk" in sjx and "PROVINCES" in sjx and "DYNASTY" in sjx)
    check("v22.css 含古诗词 / 成语卡片 / 学科 AI 样式与深色、移动端适配",
          ".pt-pcard{" in v22css and ".pt-icard{" in v22css and ".pt-ai{" in v22css and ".sj-ai-card{" in v22css
          and 'html[data-theme="dark"] .pt-pcard' in v22css and "@media (max-width:720px)" in v22css)
    check("README 记录 v22.5 古诗词成语 AI 与全学科在线 AI", "v22.5" in read("README.md"))

    # v23.0 配色 · 弹力动效 · AI 工作台 · 协作文档 · 数据中台 · 论坛增强
    css23 = read("css/v23.css")
    sp23 = read("js/v23-spring.js")
    ai23 = read("js/v23-ai.js")
    cd23 = read("js/v23-collab.js")
    dc23 = read("js/v23-datacenter.js")
    fm23 = read("js/v23-forum.js")
    sw23 = read("sw.js") if os.path.exists(os.path.join(BASE_DIR, "sw.js")) else ""
    mf23 = read("manifest.webmanifest") if os.path.exists(os.path.join(BASE_DIR, "manifest.webmanifest")) else ""
    check("v23.css 最后加载并重定义配色令牌（含深色与 WCAG 注释）",
          0 < idx.find("css/v15.css") < idx.find("css/v23.css")
          and "--primary:#A83B63" in css23.replace(" ", "")
          and 'html[data-theme="dark"]' in css23 and "WCAG" in css23 and "prefers-reduced-motion" in css23)
    check("v23.css 含弹力曲线 / 磁吸 / 涟漪 / 揭示动效与三新页样式",
          "--sp-bounce" in css23 and ".s23-ripple" in css23 and ".s23-reveal" in css23
          and ".aw-hero{" in css23 and ".cd-layout{" in css23 and ".dc-hero{" in css23 and ".fm-summary{" in css23)
    check("弹力引擎 Spring23：k/c/m 物理积分 + enter/pop/shake/flip/reduced",
          "window.Spring23" in sp23 and "(-k * dx - c * v" in sp23
          and all(x in sp23 for x in ("function enter", "function pop", "function shake", "function flip", "REDUCE")) and "App.render" in sp23)
    check("AI 工作台：22 个工具 / 5 个分组 / 历史记录 / 教案·评语·配色·PS·合规检查",
          "Views.aiwork" in ai23 and "window.AIWORK" in ai23
          and all(("k: '%s'" % k) in ai23 for k in ("lesson", "homework", "exam", "courseware", "question", "project",
                                                    "comment", "parent", "classmeeting", "talk", "notice", "parenthub",
                                                    "growth", "observe", "research", "plan", "score", "prompt",
                                                    "palette", "ps", "media", "activity"))
          and "twb_aiwork_hist_v1" in ai23 and "WCAG" in ai23 and "Actions['aw-run']" in ai23)
    check("协作文档中心：5 种文档 / 12 模板 / 版本 / 评论 / 任务 / 权限 / 在线心跳 / 差异对比",
          "Views.collabdocs" in cd23 and "window.COLLAB23" in cd23
          and all(("'%s'" % t) in cd23 for t in ("blank", "lesson", "observe", "research", "parenthub", "activity",
                                                 "leave", "evaluate", "duty", "minutes", "md", "ppt"))
          and "function canEdit" in cd23 and "function lineDiff" in cd23 and "startPresence" in cd23
          and "scheduleSave" in cd23 and "versions" in cd23 and "comments" in cd23 and "tasks" in cd23
          and "kvAll('v23')" in cd23 and "kvSet('v23p'" in cd23 and "kv?ns=" in cd23
          and "Actions['cd-ver-diff']" in cd23 and "Actions['cd-perm-save']" in cd23)
    check("数据中台：7 类数据聚合 / 筛选 / 脱敏 / CSV·Excel·JSON·打印 / 统计与体检",
          "Views.datacenter" in dc23 and "window.DATACENTER23" in dc23
          and all(("'%s'" % t) in dc23 for t in ("帖子", "评论", "影音", "文档", "论坛帖", "资源", "校园"))
          and "function maskText" in dc23 and "function computeStats" in dc23
          and "Actions['dc-export']" in dc23 and "Actions['dc-mask']" in dc23 and "Actions['dc-print']" in dc23)
    check("论坛增强：快捷键 / AI 摘要 / 阅读进度 / PWA 注册",
          "window.FM23" in fm23 and "function extractSummary" in fm23 and "MutationObserver" in fm23
          and "fm-ai-btn" in fm23 and "fm-progress" in fm23 and "serviceWorker" in fm23 and "manifest.webmanifest" in fm23)
    sw_cache = (re.search(r"var CACHE = '([^']+)'", sw23) or [None, ""])[1]
    check("PWA 文件齐全（sw.js / manifest / icon）且服务端白名单放行",
          bool(sw_cache) and sw_cache in sw23 and "req.mode === 'navigate'" in sw23 and "caches.match" in sw23 and "start_url" in mf23 and "#A83B63" in mf23
          and os.path.exists(os.path.join(BASE_DIR, "icon.svg"))
          and '"/sw.js"' in srv and '"/manifest.webmanifest"' in srv and '".webmanifest"' in srv)
    check("服务端 KV 新增 v23 / v23p 命名空间",
          '"v23"' in srv and '"v23p"' in srv and "KV_NS" in srv)
    check("导航新增 AI 工作台 / 协作文档 / 数据中台 三项",
          "r: 'aiwork'" in appjs and "r: 'collabdocs'" in appjs and "r: 'datacenter'" in appjs)
    check("index.html 在 app.js 之后按序加载 v23 五个脚本（spring → ai → collab → datacenter → forum）",
          0 < idx.find("js/app.js") < idx.find("js/v23-spring.js") < idx.find("js/v23-ai.js") < idx.find("js/v23-collab.js")
          < idx.find("js/v23-datacenter.js") < idx.find("js/v23-forum.js"))
    check("README 记录 v23.0", "v23.0" in read("README.md"))


    print("== 1b. v24.0 静态检查（九类角色 / 先审后发 / 审核中心）==")
    roles24 = read("js/v23-roles.js")
    net24 = read("js/net.js")
    iden24 = read("js/identity.js")
    comm24 = read("js/community.js")
    gov24 = read("js/views-gov.js")
    css24 = read("css/v23.css")
    check("服务端定义九类角色与中文名 / 归一化",
          'ROLES = ("admin", "schooladmin", "leader", "bureau", "teacher", "tech", "family", "student", "guest")' in srv
          and all(x in srv for x in ("超级管理员", "学校管理员", "学校领导", "教委领导", "技术爱好者", "家长", "学生", "访客"))
          and "def norm_role" in srv and "ROLE_ALIAS" in srv)
    check("默认权限矩阵覆盖九角色（教委领导只读 / 访客全 0）",
          '"bureau":     {"post": 0, "reply": 0, "attach": 0, "collab": 0, "download": 1, "search": 1}' in srv
          and '"guest":      {"post": 0, "reply": 0, "attach": 0, "collab": 0, "download": 0, "search": 0}' in srv)
    check("岗位权限组新增校务管理 / 教委督导 / 家长 / 学生",
          all(g in srv for g in ('"school_admin"', '"bureau_view"', '"family_member"', '"student"')))
    check("审核引擎：策略 / 免审 / 打标 / 读取过滤 / 写入门禁 / 队列 / 动作",
          all(fn in srv for fn in ("def get_modpolicy", "def set_modpolicy", "def _mod_exempt", "def _mod_stamp_post",
                                   "def _mod_stamp_comments", "def _mod_stamp_media", "def _mod_filter_social",
                                   "def _mod_filter_media", "def _social_perm_gate", "def h_mod_queue", "def h_mod_act",
                                   "def h_roles"))
          and 'MOD_POLICY_DEFAULT = {"posts": "pre", "comments": "pre", "autoPass": 3}' in srv)
    check("审核路由：/roles /mod/queue /mod/act /mod/policy",
          'p == "/roles"' in srv and 'p == "/mod/queue"' in srv and 'p == "/mod/act"' in srv and 'p == "/mod/policy"' in srv)
    check("审核 / 下载 / 权限变更写入审计日志",
          '"审核:" + _MOD_OP_CN' in srv and '"下载文件"' in srv and '"改审核策略"' in srv)
    check("学生不可自行注册 / 校管注册需管理口令",
          "学生账号不能自行注册" in srv and "def h_register" in srv)
    check("审核中心脚本 v23-roles.js 存在且 index.html 在 v23-forum.js 之后加载",
          "window.MOD23" in roles24 and "v24-roles-page" in roles24 and "Actions['mod-approve']" in roles24
          and "Actions['mod-reject-submit']" in roles24 and "mod-policy-save" in roles24
          and 0 < idx.find("js/v23-forum.js") < idx.find("js/v23-roles.js"))
    check("注册弹窗提供九类角色选项",
          all(('value="%s"' % r) in net24 for r in ("admin", "schooladmin", "leader", "bureau", "teacher", "tech", "family", "student", "guest"))
          and all(cn in net24 for cn in ("超级管理员", "学校管理员", "学校领导", "教委领导", "技术爱好者", "家长", "学生", "访客")))
    check("身份门户新增教委领导只读身份", "bureau: {" in iden24 and "教委领导" in iden24 and "'bureau'" in iden24)
    check("社区显示待审 / 退回标识", "cm-flag pend" in comm24 and "cm-flag rej" in comm24)
    check("审核中心接入待审内容标签页", "pending" in gov24 and "MOD23" in gov24)
    check("v24 样式：审核策略卡 / 待审条目 / 待审徽标 / 角色矩阵",
          ".mod-policy" in css24 and ".mod-item" in css24 and ".cm-flag.pend" in css24 and ".v24-roles" in css24)
    check("README 记录 v24.0", "v24.0" in read("README.md"))

    # v26.0 附件中心
    srv26 = read("server.py")
    fa26 = read("js/forum-attach.js")
    dz26 = read("js/discuss.js")
    va26 = read("js/views-attach.js")
    css26 = read("css/v26.css")
    idx26 = read("index.html")
    check("v26 单附件 100MB 硬顶", "MAX_UPLOAD = 100 * 1024 * 1024" in srv26)
    check("v26 白名单含办公文档 / 音视频", ".docx" in srv26 and ".mp3" in srv26 and ".mp4" in srv26 and "UPLOAD_ALLOW_DEFAULT" in srv26)
    check("v26 魔数校验拦截改名伪装文件", "attach_magic_ok" in srv26 and "_MAGIC" in srv26)
    check("v26 附件四表 + 管理接口", all(t in srv26 for t in ("CREATE TABLE IF NOT EXISTS attachments",
          "CREATE TABLE IF NOT EXISTS attachment_links", "CREATE TABLE IF NOT EXISTS attachment_ops",
          "CREATE TABLE IF NOT EXISTS cleanup_runs")) and "/attachments/audit" in srv26 and "/attachments/cleanup" in srv26)
    check("v26 整包备份含附件 manifest", "def backup_full" in srv26 and "manifest.json" in srv26)
    check("v26 家长发帖 / 学生上传权限", '"family":     {"post": 1' in srv26 and '"student":    {"post": 0, "reply": 1, "attach": 1' in srv26)
    check("v26 讨论区发帖带附件（dz scope）", "dz-f-slot" in dz26 and "FA.uploadAll('dz')" in dz26 and "registerScope('dz'" in dz26)
    check("v26 附件管理后台六标签页", all(t in va26 for t in ("附件台账", "审核队列", "分类管理", "清理中心", "策略配置", "统计报表")))
    check("v26 外链卡片渲染 + 100MB 前端预检", "externalBlock" in fa26 and "100 * 1048576" in fa26)
    check("v26 样式与脚本已引入", "[bundle] v26.css" in read("css/v23.css") and "js/views-attach.js" in idx26 and "att-row" in css26)

    print("== 2. 启动临时服务 ==")
    proc, base, tmp, data = start_server()
    try:
        st, ping = call(base, "GET", "/ping")
        check("GET /api/ping 返回 31.0", st == 200 and ping.get("version") == "31.0", str(ping))
        st, _bk = call(base, "GET", "/backups")
        check("未登录读备份列表被拒 403", st == 403, st)

        print("== 3. 账号与权限 ==")
        code = ""
        with io.open(os.path.join(data, "admin_code.txt"), encoding="utf-8") as f:
            code = f.read().strip()
        st, r = call(base, "POST", "/auth/register",
                     {"name": "测试管理员", "pwd": "test123456", "role": "admin", "code": code})
        check("管理口令注册管理员", st == 200 and r.get("ok"), str(r))
        admin = r.get("token")
        st, r = call(base, "POST", "/auth/register",
                     {"name": "测试教师", "pwd": "test123456", "role": "teacher", "subject": "数学"})
        check("注册教师账号", st == 200 and r.get("ok"), str(r))
        teacher = r.get("token")
        st, r = call(base, "POST", "/auth/register",
                     {"name": "测试访客", "pwd": "test123456", "role": "guest"})
        check("注册访客账号", st == 200 and r.get("ok"), str(r))
        guest = r.get("token")

        st, _ = call(base, "GET", "/v22")
        check("未登录可读 /api/v22（只读，不暴露敏感写权限）", st == 200)
        st, _ = call(base, "POST", "/v22/act", {"act": "classrank-add", "cls": "五(1)班", "delta": 1})
        check("未登录写入被拒 403", st == 403)
        st, r = call(base, "POST", "/v22/act", {"act": "classrank-add", "cls": "五(1)班", "delta": 1}, guest)
        check("访客写入被拒 403", st == 403, str(r))
        st, r = call(base, "GET", "/v22", token=teacher)
        check("教师读 /api/v22：canRecord=True, canManage=False",
              st == 200 and r.get("canRecord") is True and r.get("canManage") is False, str(r.get("canManage")))
        st, r = call(base, "GET", "/v22", token=admin)
        check("管理员读 /api/v22：canManage=True", st == 200 and r.get("canManage") is True)

        print("== 4. 班级评比 · 流动红旗 ==")
        # 先取基线：演示库里可能已有五(1)班的历史记录，按增量断言更稳
        st, r0 = call(base, "GET", "/v22", token=teacher)
        base_cls = next((c for c in ((r0.get("data") or {}).get("rank") or {}).get("classes", [])
                         if c["cls"] == "五(1)班"), None)
        base_total = base_cls["total"] if base_cls else 0
        st, r = call(base, "POST", "/v22/act",
                     {"act": "classrank-add", "cls": "五(1)班", "item": "卫生", "delta": 3, "note": "地面整洁"}, teacher)
        check("教师登记班级评比", st == 200 and r.get("ok"), str(r))
        st, r = call(base, "POST", "/v22/act",
                     {"act": "classrank-add", "cls": "五(1)班", "item": "两操", "delta": 2, "note": "队列整齐"}, teacher)
        st, r = call(base, "POST", "/v22/act",
                     {"act": "classrank-add", "cls": "五(1)班", "item": "卫生", "delta": 0}, teacher)
        check("加减分为 0 被拒 400", st == 400, str(r))
        st, r = call(base, "GET", "/v22", token=teacher)
        rank = (r.get("data") or {}).get("rank") or {}
        cls = next((c for c in (rank.get("classes") or []) if c["cls"] == "五(1)班"), None)
        want_total = base_total + 5
        check("排名由明细派生：五(1)班 本周 +5 分（折算 %d 分）" % min(100, 90 + want_total),
              bool(cls) and cls["total"] == want_total and cls["score"] == min(100, 90 + want_total), str(cls))
        check("规则派生流动红旗包含五(1)班",
              any(f["cls"] == "五(1)班" for f in (rank.get("flags") or [])), str(rank.get("flags")))
        rid = next((x["id"] for x in (r["data"]["classrank"]["records"]) if x.get("by") == "测试教师"), "")
        st, r = call(base, "POST", "/v22/act", {"act": "classrank-del", "id": rid}, teacher)
        check("教师删除评比记录被拒 403", st == 403, str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "classrank-flag", "cls": "五(2)班", "reason": "综合优秀"}, teacher)
        check("教师授予流动红旗被拒 403", st == 403, str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "classrank-flag", "cls": "五(2)班", "reason": "综合优秀"}, admin)
        check("管理员授予流动红旗", st == 200 and r.get("ok"), str(r))
        st, r = call(base, "GET", "/v22", token=admin)
        flags = r["data"]["classrank"].get("flags") or []
        fid = flags[0]["id"] if flags else ""
        check("手动流动红旗入库", any(f["cls"] == "五(2)班" for f in flags), str(flags))
        st, r = call(base, "POST", "/v22/act", {"act": "classrank-flag-del", "id": fid}, admin)
        check("管理员撤销流动红旗", st == 200, str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "classrank-del", "id": rid}, admin)
        check("管理员删除评比记录", st == 200, str(r))

        print("== 5. 学生展评 ==")
        st, r = call(base, "POST", "/v22/act",
                     {"act": "showcase-add", "title": "会转的纸风车", "student": "李小明", "cls": "三(1)班",
                      "kind": "科学实验", "desc": "用纸杯和吸管做的风力装置"}, teacher)
        check("发布学生展评作品", st == 200 and r.get("ok"), str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "showcase-add", "title": "", "student": "李小明"}, teacher)
        check("缺少标题被拒 400", st == 400, str(r))
        st, r = call(base, "GET", "/v22", token=admin)
        ex = (r["data"]["showcase"] or [{}])[0]
        exid = ex.get("id")
        check("展评作品入库且作者/类型正确", ex.get("student") == "李小明" and ex.get("kind") == "科学实验", str(ex))
        st, r = call(base, "POST", "/v22/act", {"act": "showcase-like", "id": exid}, admin)
        check("管理员点赞", st == 200, str(r))
        st, r = call(base, "GET", "/v22", token=admin)
        ex = next(x for x in r["data"]["showcase"] if x["id"] == exid)
        check("点赞计数为 1", len(ex.get("likes") or []) == 1, str(ex.get("likes")))
        st, r = call(base, "POST", "/v22/act", {"act": "showcase-like", "id": exid}, admin)
        st, r = call(base, "GET", "/v22", token=admin)
        ex = next(x for x in r["data"]["showcase"] if x["id"] == exid)
        check("再次点赞取消（计数回到 0）", len(ex.get("likes") or []) == 0, str(ex.get("likes")))
        st, r = call(base, "POST", "/v22/act", {"act": "showcase-del", "id": exid}, admin)
        check("管理员删除展评作品", st == 200, str(r))

        print("== 6. 食堂菜谱 ==")
        st, r = call(base, "POST", "/v22/act",
                     {"act": "menu-set", "date": "2026-12-18", "meal": "午餐",
                      "dishes": "宫保鸡丁、清炒西兰花、番茄炒蛋", "staple": "米饭", "soup": "紫菜蛋花汤",
                      "note": "含花生，过敏学生请留意"}, teacher)
        check("教师公示菜谱", st == 200 and r.get("ok"), str(r))
        st, r = call(base, "GET", "/v22", token=teacher)
        mn = next((x for x in r["data"]["menu"] if x["date"] == "2026-12-18"), None)
        check("菜谱按顿号拆成 3 道菜", bool(mn) and len(mn.get("dishes") or []) == 3, str(mn))
        st, r = call(base, "POST", "/v22/act", {"act": "menu-set", "date": "2026-12-18", "dishes": ""}, teacher)
        check("空菜品被拒 400", st == 400, str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "menu-del", "id": mn["id"]}, teacher)
        check("教师删除菜谱被拒 403", st == 403, str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "menu-del", "id": mn["id"]}, admin)
        check("管理员删除菜谱", st == 200, str(r))

        print("== 7. 问卷调研（多题） ==")
        qs = [
            {"q": "你最喜欢哪门拓展课？", "type": "single", "options": ["合唱", "书法", "编程"]},
            {"q": "你希望增加哪些课后服务？", "type": "multi", "options": ["足球", "绘画", "科学实验", "阅读"]},
        ]
        st, r = call(base, "POST", "/v22/act",
                     {"act": "survey-new", "title": "课后服务满意度调查", "desc": "匿名填写", "anonymous": True, "questions": qs}, teacher)
        check("发布多题问卷", st == 200 and r.get("ok"), str(r))
        st, r = call(base, "POST", "/v22/act",
                     {"act": "survey-new", "title": "坏问卷", "questions": [{"q": "只有一个选项", "type": "single", "options": ["A"]}]}, teacher)
        check("选项不足 2 个被拒 400", st == 400, str(r))
        st, r = call(base, "GET", "/v22", token=admin)
        sv = (r["data"]["survey"] or [{}])[0]
        svid = sv.get("id")
        check("问卷含 2 道题且初始 0 票", len(sv.get("questions") or []) == 2 and sv.get("total") == 0, str(sv.get("title")))
        st, r = call(base, "POST", "/v22/act", {"act": "survey-cast", "id": svid, "answers": [[0], [0, 2]], "text": "希望多开科学实验"}, teacher)
        check("教师提交问卷（单选 + 多选）", st == 200 and r.get("ok"), str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "survey-cast", "id": svid, "answers": [[0], [1]]}, teacher)
        check("重复提交被拒 409", st == 409, str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "survey-cast", "id": svid, "answers": [[0], []]}, admin)
        check("漏答被拒 400", st == 400, str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "survey-cast", "id": svid, "answers": [[0, 1], [1]]}, admin)
        check("单选题多选被拒 400", st == 400, str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "survey-cast", "id": svid, "answers": [[1], [1, 3]]}, admin)
        check("管理员提交问卷", st == 200, str(r))
        st, r = call(base, "GET", "/v22", token=teacher)
        sv = next(x for x in r["data"]["survey"] if x["id"] == svid)
        c0 = sv["stats"][0]["counts"]
        c1 = sv["stats"][1]["counts"]
        check("逐题统计正确：第1题 [1,1,0]", c0 == [1, 1, 0], str(c0))
        check("逐题统计正确：第2题 [1,1,1,1]", c1 == [1, 1, 1, 1], str(c1))
        check("已提交用户 voted=True 且文字建议保留", sv.get("voted") is True and "希望多开科学实验" in (sv.get("texts") or []), str(sv.get("texts")))
        st, r = call(base, "POST", "/v22/act", {"act": "survey-close", "id": svid}, teacher)
        check("发布人可截止问卷", st == 200, str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "survey-cast", "id": svid, "answers": [[0], [0]]}, guest)
        check("已截止问卷不可提交（访客 403 / 教师 400）", st in (400, 403), str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "survey-del", "id": svid}, teacher)
        check("教师删除问卷被拒 403", st == 403, str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "survey-del", "id": svid}, admin)
        check("管理员删除问卷", st == 200, str(r))

        print("== 8. 版权登记 ==")
        st, r = call(base, "POST", "/v22/act",
                     {"act": "copyright-add", "title": "《会转的纸风车》科学微课", "author": "测试教师",
                      "kind": "微课视频", "license": "CC BY 4.0（署名）", "scope": "仅限本校课堂教学使用"}, teacher)
        check("新增版权登记", st == 200 and r.get("ok"), str(r))
        st, r = call(base, "POST", "/v22/act", {"act": "copyright-add", "title": ""}, teacher)
        check("缺少作品名被拒 400", st == 400, str(r))
        st, r = call(base, "GET", "/v22", token=teacher)
        cp = (r["data"]["copyright"] or [{}])[0]
        check("版权登记入库字段完整", cp.get("license") == "CC BY 4.0（署名）" and cp.get("author") == "测试教师", str(cp))
        st, r = call(base, "POST", "/v22/act", {"act": "copyright-del", "id": cp.get("id")}, admin)
        check("管理员删除版权登记", st == 200, str(r))

        print("== 9. 本地规则 AI 摘要 / 分类 ==")
        st, r = call(base, "POST", "/ai/summarize", {"text": "测试", "maxLen": 60})
        check("未登录 AI 摘要被拒 401", st == 401, str(r))
        text = ("今天下午学校召开全体教师会议，部署期末复习与考试安排。会议决定下周三进行数学单元测试，"
                "请各位老师提前准备好试卷与答题卡。安全提醒：放学时段请值班老师到岗，护送学生有序离校。")
        st, r = call(base, "POST", "/ai/summarize", {"text": text, "maxLen": 60}, teacher)
        check("AI 摘要返回摘要与关键词",
              st == 200 and r.get("ok") and r.get("summary") and len(r.get("keywords") or []) >= 1 and r.get("method") == "local-extractive", str(r))
        st, r = call(base, "POST", "/ai/summarize", {"text": "   "}, teacher)
        check("空文本摘要被拒 400", st == 400, str(r))
        st, r = call(base, "POST", "/ai/classify", {"text": "食堂下周午餐菜谱公示：宫保鸡丁、番茄炒蛋，注意花生过敏。"}, teacher)
        check("AI 自动分类命中「食堂与健康」", st == 200 and r.get("kind") == "canteen" and r.get("label") == "食堂与健康", str(r))
        st, r = call(base, "POST", "/ai/classify", {"text": "网络交换机端口故障，机房打印机无法共享，请排查驱动。", "candidates": ["电脑技术专区", "食堂与健康", "学生展评"]}, teacher)
        check("AI 候选分类选中「电脑技术专区」", st == 200 and r.get("label") == "电脑技术专区", str(r))
        st, r = call(base, "POST", "/ai/classify", {"text": "a"}, teacher)
        check("过短文本分类被拒 400", st == 400, str(r))

        print("== 9b. AI 助教 · 小丹（重点打造）==")
        st, r = call(base, "GET", "/ai/config")
        check("AI 助教配置可读（免登录）", st == 200 and r.get("ok") and r.get("name") == "小丹", str(r)[:120])
        check("校内知识库有条目", (r.get("kb") or {}).get("total", 0) > 0, str(r.get("kb")))
        st, r = call(base, "GET", "/ai/qas?status=published&demo=1&limit=80")
        check("已公开问答可读", st == 200 and r.get("ok") and isinstance(r.get("list"), list), st)
        st, r = call(base, "GET", "/ai/stats")
        check("AI 统计可读", st == 200 and r.get("ok") and "real" in r, st)
        st, r = call(base, "POST", "/ai/ask", {"q": "孩子发烧要请假，需要怎么和老师说？", "as": "parent"})
        gqa = (r.get("qa") or {}) if isinstance(r, dict) else {}
        check("未登录访客可直接问 AI 助教",
              st == 200 and r.get("ok") and r.get("guest") is True and bool(gqa.get("answer")), str(r)[:160])
        check("访客回答带出处引用", len(gqa.get("cites") or []) >= 1, str(gqa.get("cites"))[:120])
        st, r = call(base, "POST", "/ai/ask", {"q": "周四为什么没有书面作业？", "as": "parent"}, teacher)
        tqa = (r.get("qa") or {}) if isinstance(r, dict) else {}
        check("教师登录提问成功（进入审核）",
              st == 200 and r.get("ok") and tqa.get("status") in ("pending", "escalated"), str(r)[:160])
        tqid = tqa.get("id")
        st, r = call(base, "POST", "/ai/ask", {"q": "短"}, teacher)
        check("过短问题被拒 400", st == 400, st)
        st, r = call(base, "POST", "/ai/preview", {"q": "课后服务到几点？"}, teacher)
        check("教师试答台可用", st == 200 and r.get("ok") and bool(r.get("answer")), st)
        st, r = call(base, "POST", "/ai/qas/%s/review" % tqid, {"op": "publish", "note": "测试发布"}, admin)
        check("管理员审核发布 AI 回答", st == 200 and r.get("ok"), str(r)[:160])
        st, r = call(base, "GET", "/ai/qas?status=published&demo=1&limit=100")
        ids = [x.get("id") for x in (r.get("list") or [])] if isinstance(r, dict) else []
        check("审核后的回答出现在已公开问答", tqid in ids, str(ids)[:160])

        print("== 9c. 公网可用性回归（v22.2）==")
        st, r = call(base, "GET", "/public-url")
        check("GET /api/public-url 可读（无公网地址时返回空串）",
              st == 200 and r.get("ok") is True and "url" in r, str(r)[:120])
        st, r = call(base, "POST", "/kv", {
            "ns": "social", "k": "post_p_legacy_int",
            "v": {"id": "p_legacy_int", "board": "edu", "author": "测试管理员",
                  "at": "2026-12-15T10:00:00", "title": "旧帖整型状态回归", "body": "验证 pinned / essence 为 0/1 时可写回。",
                  "pinned": 1, "essence": 0, "views": 1}}, admin)
        check("旧示例帖 pinned/essence 为 0/1 时写回成功（不再 400）", st == 200 and r.get("ok"), str(r)[:160])
        st, r = call(base, "GET", "/kv?ns=social&k=post_p_legacy_int", token=admin)
        pv = ((r.get("data") or {}).get("post_p_legacy_int") or {}) if isinstance(r, dict) else {}
        check("写回后状态字段统一为布尔值", pv.get("pinned") is True and pv.get("essence") is False, str(pv)[:160])

        print("== 9d. 全站讨论区回归（v22.3）==")
        st, r = call(base, "POST", "/kv", {
            "ns": "social", "k": "post_p_zone_loop",
            "v": {"id": "p_zone_loop", "board": "edu", "zone": "ai", "author": "测试管理员",
                  "at": "2026-12-18T10:00:00", "title": "讨论区落库回归", "body": "验证 zone 字段与回帖写入。",
                  "tags": [], "likes": [], "reacts": {}, "views": 0, "pinned": False, "essence": False,
                  "locked": False, "deleted": False}}, admin)
        check("讨论区话题带 zone 字段写入成功", st == 200 and r.get("ok"), str(r)[:160])
        st, r = call(base, "POST", "/kv", {
            "ns": "social", "k": "cmt_p_zone_loop",
            "v": [{"id": "c_zone_1", "author": "测试管理员", "at": "2026-12-18T10:01:00",
                   "text": "讨论区回帖落库回归", "parent": "", "likes": [], "reacts": {}}]}, admin)
        check("讨论区回帖写入成功", st == 200 and r.get("ok"), str(r)[:160])
        st, r = call(base, "GET", "/kv?ns=social&k=post_p_zone_loop", token=admin)
        pv = ((r.get("data") or {}).get("post_p_zone_loop") or {}) if isinstance(r, dict) else {}
        check("讨论区话题读回 zone=ai", pv.get("zone") == "ai", str(pv)[:160])
        st, r = call(base, "GET", "/kv?ns=social&k=cmt_p_zone_loop", token=admin)
        cv = ((r.get("data") or {}).get("cmt_p_zone_loop") or []) if isinstance(r, dict) else []
        check("讨论区回帖读回 1 条且内容一致",
              isinstance(cv, list) and len(cv) == 1 and cv[0].get("text") == "讨论区回帖落库回归", str(cv)[:160])

        print("== 9e. 古诗词成语与全学科 AI 回归（v22.5）==")
        st, body = get_text(base, "/js/poetry-poems.js")
        check("诗库脚本可访问且含 150+ 首诗", st == 200 and body.count("|") >= 150 * 7, "%s %d" % (st, body.count("|")))
        st, body = get_text(base, "/js/poetry-idioms.js")
        check("成语库脚本可访问且含 180+ 条成语", st == 200 and body.count("|") >= 180 * 7, "%s %d" % (st, body.count("|")))
        st, body = get_text(base, "/js/views-poetry.js")
        check("古诗词页面脚本可访问且注册 Views.poetry", st == 200 and "Views.poetry" in body and "PT_POEMS_RAW" in body, st)
        st, body = get_text(base, "/js/subject-ai.js")
        check("全学科 AI 脚本可访问且含各学科 AI 规则",
              st == 200 and "AI.chinese" in body and "AI.geo" in body and "AI.pe" in body and "AI.music" in body, st)
        st, r = call(base, "POST", "/kv", {
            "ns": "social", "k": "post_p_poetry_loop",
            "v": {"id": "p_poetry_loop", "board": "edu", "zone": "poetry", "author": "测试管理员",
                  "at": "2026-12-18T10:10:00", "title": "古诗词页面讨论区落库回归", "body": "验证古诗词页讨论区可发帖回帖。",
                  "tags": [], "likes": [], "reacts": {}, "views": 0, "pinned": False, "essence": False,
                  "locked": False, "deleted": False}}, admin)
        check("古诗词页讨论区话题（zone=poetry）写入成功", st == 200 and r.get("ok"), str(r)[:160])
        st, r = call(base, "GET", "/kv?ns=social&k=post_p_poetry_loop", token=admin)
        pv = ((r.get("data") or {}).get("post_p_poetry_loop") or {}) if isinstance(r, dict) else {}
        check("古诗词页话题读回 zone=poetry", pv.get("zone") == "poetry", str(pv)[:160])

        print("== 9f. v23.0 新能力回归（AI 工作台 / 协作文档 / 数据中台 / PWA）==")
        for path, kw in (("/js/v23-spring.js", "Spring23"), ("/js/v23-ai.js", "Views.aiwork"),
                         ("/js/v23-collab.js", "Views.collabdocs"), ("/js/v23-datacenter.js", "Views.datacenter"),
                         ("/js/v23-forum.js", "FM23"), ("/css/v23.css", "--sp-bounce"),
                         ("/sw.js", sw_cache), ("/manifest.webmanifest", "start_url"), ("/icon.svg", "<svg")):
            st, body = get_text(base, path)
            check("静态资源可访问 %s" % path, st == 200 and kw in body, "%s %s" % (st, body[:60]))
        st, r = call(base, "POST", "/kv", {
            "ns": "v23", "k": "doc_regress_v23",
            "v": {"id": "doc_regress_v23", "title": "回归测试协作文档", "type": "doc", "owner": "测试管理员",
                  "at": "2026-12-18T10:20:00", "rev": 2, "body": "<p>协作正文</p>",
                  "versions": [{"rev": 1, "by": "测试管理员", "at": "2026-12-18T10:19:00", "body": "<p>初稿</p>"}],
                  "comments": [{"id": "c1", "by": "测试管理员", "at": "2026-12-18T10:20:00", "text": "建议补充学情分析", "done": False}],
                  "tasks": [{"id": "t1", "by": "测试管理员", "to": "测试教师", "text": "补充作业分层", "done": False}],
                  "perm": {"view": "all", "edit": "teacher", "comment": "all", "download": True, "print": True},
                  "group": "语文组,五年级组"}}, admin)
        check("v23 命名空间写入协作文档成功", st == 200 and r.get("ok"), str(r)[:160])
        st, r = call(base, "GET", "/kv?ns=v23&k=doc_regress_v23", token=admin)
        dv = ((r.get("data") or {}).get("doc_regress_v23") or {}) if isinstance(r, dict) else {}
        check("协作文档读回：rev=2 / 1 个历史版本 / 1 条批注 / 1 个任务 / 共享组",
              dv.get("rev") == 2 and len(dv.get("versions") or []) == 1 and len(dv.get("comments") or []) == 1
              and len(dv.get("tasks") or []) == 1 and dv.get("group") == "语文组,五年级组", str(dv)[:160])
        st, r = call(base, "POST", "/kv", {
            "ns": "v23p", "k": "p_doc_regress_v23_测试教师",
            "v": {"name": "测试教师", "doc": "doc_regress_v23", "at": "2026-12-18T10:21:00", "cursor": "第 2 段"}}, teacher)
        check("v23p 命名空间写入在线心跳成功", st == 200 and r.get("ok"), str(r)[:160])
        st, r = call(base, "GET", "/kv?ns=v23p&k=p_doc_regress_v23_%E6%B5%8B%E8%AF%95%E6%95%99%E5%B8%88", token=admin)
        pv = (r.get("data") or {}) if isinstance(r, dict) else {}
        check("在线心跳读回含光标位置", any(isinstance(v, dict) and v.get("cursor") == "第 2 段" for v in pv.values()), str(pv)[:160])
        st, r = call(base, "POST", "/kv", {"ns": "v23", "k": "x" * 5, "v": {"a": 1}}, guest)
        check("访客（guest）也能写 v23 命名空间（协作无额外门槛）", st == 200, st)

        print("== 9g. v24.0 九类角色与先审后发审核流 ==")
        st, r = call(base, "POST", "/auth/register", {"name": "测试学生", "pwd": "test123456", "role": "student"})
        check("学生账号无管理口令不能自行注册（403）", st == 403, str(r)[:120])
        def _reg(path, body, ip):
            data = json.dumps(body).encode("utf-8")
            rq = urllib.request.Request(base + "/api" + path, data=data, method="POST",
                                        headers={"Content-Type": "application/json", "X-Forwarded-For": ip})
            try:
                with urllib.request.urlopen(rq, timeout=15) as rr:
                    return rr.status, json.loads(rr.read().decode("utf-8"))
            except urllib.error.HTTPError as e:
                try:
                    return e.code, json.loads(e.read().decode("utf-8"))
                except Exception:
                    return e.code, {}
        st, r = _reg("/auth/register", {"name": "测试学生", "pwd": "test123456", "role": "student", "code": code}, "10.9.0.1")
        check("学生在管理口令下可注册且标签为「学生」",
              st == 200 and r.get("ok") and (r.get("user") or {}).get("roleLabel") == "学生", str(r)[:160])
        student = r.get("token")
        st, r = _reg("/auth/register", {"name": "测试校管", "pwd": "test123456", "role": "schooladmin"}, "10.9.0.2")
        check("学校管理员注册需要管理口令（403）", st == 403, str(r)[:120])
        st, r = _reg("/auth/register", {"name": "测试校管", "pwd": "test123456", "role": "schooladmin", "code": code}, "10.9.0.2")
        check("学校管理员带口令注册成功且标签正确",
              st == 200 and (r.get("user") or {}).get("roleLabel") == "学校管理员", str(r)[:160])
        schooladmin = r.get("token")
        st, r = _reg("/auth/register", {"name": "测试家长", "pwd": "test123456", "role": "parent"}, "10.9.0.3")
        check("家长角色别名 parent 归一化为 family",
              st == 200 and r.get("ok") and (r.get("user") or {}).get("role") == "family", str(r)[:160])

        st, r = call(base, "GET", "/roles")
        roles = {x["k"]: x for x in (r.get("roles") or [])} if isinstance(r, dict) else {}
        check("/api/roles 返回九类角色与审核策略",
              st == 200 and len(roles) == 9
              and all(k in roles for k in ("admin", "schooladmin", "leader", "bureau", "teacher", "tech", "family", "student", "guest"))
              and roles.get("admin", {}).get("cn") == "超级管理员" and roles.get("bureau", {}).get("cn") == "教委领导"
              and (r.get("policy") or {}).get("posts") == "pre", str(r)[:200])
        check("教委领导默认只读（不可发帖回帖上传协作，可下载检索）",
              roles.get("bureau", {}).get("caps", {}).get("post") == 0
              and roles.get("bureau", {}).get("caps", {}).get("reply") == 0
              and roles.get("bureau", {}).get("caps", {}).get("download") == 1)
        check("访客默认只读（六项能力全 0）",
              all(v == 0 for v in (roles.get("guest", {}).get("caps") or {}).values()))
        check("学生不能发帖但可回帖 / 上传（v26 开放上传）",
              roles.get("student", {}).get("caps", {}).get("post") == 0
              and roles.get("student", {}).get("caps", {}).get("reply") == 1
              and roles.get("student", {}).get("caps", {}).get("attach") == 1)
        check("家长可发帖 / 回帖 / 上传（v26 开放发帖）",
              roles.get("family", {}).get("caps", {}).get("post") == 1
              and roles.get("family", {}).get("caps", {}).get("reply") == 1
              and roles.get("family", {}).get("caps", {}).get("attach") == 1)

        st, r = call(base, "POST", "/posts", {"title": "v24待审回归帖", "body": "教师发帖默认先审后发。", "board": "教学研讨"}, teacher)
        pid1 = ((r.get("post") or {}).get("id") or "") if isinstance(r, dict) else ""
        check("教师发帖进入待审（pending=True）",
              st == 200 and r.get("ok") and r.get("pending") is True and bool(pid1), str(r)[:160])
        st, r = call(base, "GET", "/posts/%s" % pid1)
        check("匿名读不到待审帖（404）", st == 404, st)
        st, r = call(base, "GET", "/posts/%s" % pid1, token=teacher)
        check("作者本人可读待审帖且 modStatus=pending",
              st == 200 and (r.get("post") or {}).get("modStatus") == "pending", str(r)[:160])
        st, r = call(base, "GET", "/posts?limit=60")
        ids = [x.get("id") for x in ((r.get("posts") or []) if isinstance(r, dict) else [])]
        check("匿名帖子列表不含待审帖", pid1 not in ids, str(ids)[:80])
        st, r = call(base, "GET", "/mod/queue", token=teacher)
        check("教师读审核队列被拒 403", st == 403, st)
        st, r = call(base, "GET", "/mod/queue", token=schooladmin)
        ql = (r.get("list") or []) if isinstance(r, dict) else []
        check("学校管理员待审队列含新帖",
              st == 200 and any(x.get("id") == pid1 and x.get("type") == "legacy_post" for x in ql), str(r)[:160])
        st, r = call(base, "POST", "/mod/act", {"type": "legacy_post", "id": pid1, "op": "approve"}, schooladmin)
        check("学校管理员审核通过", st == 200 and r.get("ok"), str(r)[:160])
        st, r = call(base, "GET", "/posts/%s" % pid1)
        check("通过后匿名可读", st == 200 and (r.get("post") or {}).get("id") == pid1, st)

        st, r = call(base, "POST", "/posts", {"title": "v24退回回归帖", "body": "退回测试。", "board": "德育园地"}, teacher)
        pid2 = ((r.get("post") or {}).get("id") or "") if isinstance(r, dict) else ""
        st, r = call(base, "POST", "/mod/act", {"type": "legacy_post", "id": pid2, "op": "reject"}, schooladmin)
        check("退回不填原因被拒 400", st == 400, str(r)[:120])
        st, r = call(base, "POST", "/mod/act", {"type": "legacy_post", "id": pid2, "op": "reject", "reason": "请补充活动安全预案"}, schooladmin)
        check("退回填写原因成功", st == 200 and r.get("ok"), str(r)[:160])
        st, r = call(base, "GET", "/posts/%s" % pid2, token=teacher)
        p2 = (r.get("post") or {}) if isinstance(r, dict) else {}
        check("作者可见退回状态与原因",
              p2.get("modStatus") == "rejected" and "安全预案" in (p2.get("modReason") or ""), str(p2)[:160])
        st, r = call(base, "GET", "/posts/%s" % pid2)
        check("退回帖匿名不可见（404）", st == 404, st)
        st, r = call(base, "POST", "/mod/act", {"type": "legacy_post", "id": pid2, "op": "takedown", "reason": "违规下架"}, schooladmin)
        check("已发布内容可下架", st == 200 and r.get("ok"), str(r)[:120])

        st, r = call(base, "POST", "/posts/%s/reply" % pid1, {"body": "教师回帖待审回归"}, teacher)
        rid1 = ((r.get("reply") or {}).get("id") or "") if isinstance(r, dict) else ""
        check("教师回帖进入待审（pending=True）",
              st == 200 and r.get("pending") is True and bool(rid1), str(r)[:160])
        st, r = call(base, "GET", "/posts/%s" % pid1)
        reps = (r.get("post") or {}).get("replyList") or []
        check("待审回帖不对外显示", all(x.get("id") != rid1 for x in reps), str(reps)[:100])
        st, r = call(base, "GET", "/mod/queue", token=admin)
        check("审核队列含待审回帖",
              any(x.get("id") == rid1 and x.get("type") == "legacy_reply" for x in ((r.get("list") or []) if isinstance(r, dict) else [])),
              str(r)[:120])
        st, r = call(base, "POST", "/mod/act", {"type": "legacy_reply", "id": rid1, "op": "approve"}, admin)
        st, r = call(base, "GET", "/posts/%s" % pid1)
        reps = (r.get("post") or {}).get("replyList") or []
        check("回帖通过后公开显示", any(x.get("id") == rid1 for x in reps), str(reps)[:100])
        st, r = call(base, "POST", "/posts/%s/reply" % pid1, {"body": "匿名访客回帖应被拒", "guestName": "访客"})
        check("未登录访客回帖被拒 403（访客默认只读）", st == 403, st)
        st, r = call(base, "POST", "/posts/%s/reply" % pid1, {"body": "学生回帖待审"}, student)
        check("学生可回帖但同样先审后发", st == 200 and r.get("pending") is True, str(r)[:160])
        st, r = call(base, "POST", "/posts/%s/reply" % pid1, {"body": "访客越权回帖"}, guest)
        check("访客账号回帖被拒 403", st == 403, st)

        st, r = call(base, "POST", "/kv", {"ns": "social", "k": "post_p_guest_v24",
                                           "v": {"id": "p_guest_v24", "board": "edu", "zone": "tech", "author": "测试访客",
                                                 "at": "2026-12-30T10:00:00", "title": "访客越权帖", "body": "x",
                                                 "tags": [], "likes": [], "reacts": {}, "views": 0}}, guest)
        check("访客写社区新帖被服务端拒绝 403", st == 403, str(r)[:120])
        st, r = call(base, "POST", "/kv", {"ns": "social", "k": "post_p_stu_v24",
                                           "v": {"id": "p_stu_v24", "board": "edu", "zone": "tech", "author": "测试学生",
                                                 "at": "2026-12-30T10:00:00", "title": "学生越权帖", "body": "x",
                                                 "tags": [], "likes": [], "reacts": {}, "views": 0}}, student)
        check("学生写社区新帖被拒绝 403", st == 403, str(r)[:120])
        st, r = call(base, "POST", "/kv", {"ns": "social", "k": "post_p_tech_v24",
                                           "v": {"id": "p_tech_v24", "board": "tech", "zone": "tech", "author": "测试教师",
                                                 "at": "2026-12-30T10:00:00", "title": "v24社区待审帖", "body": "技术区发帖先审。",
                                                 "tags": [], "likes": [], "reacts": {}, "views": 0, "pinned": False,
                                                 "essence": False, "locked": False, "deleted": False}}, teacher)
        check("教师社区发帖成功", st == 200 and r.get("ok"), str(r)[:160])
        st, r = call(base, "GET", "/kv?ns=social&k=post_p_tech_v24")
        check("匿名读不到待审社区帖（服务端过滤）",
              "post_p_tech_v24" not in ((r.get("data") or {}) if isinstance(r, dict) else {}), str(r)[:120])
        st, r = call(base, "GET", "/kv?ns=social&k=post_p_tech_v24", token=admin)
        pv = ((r.get("data") or {}).get("post_p_tech_v24") or {}) if isinstance(r, dict) else {}
        check("管理员可读到待审社区帖且 status=pending", pv.get("status") == "pending", str(pv)[:120])
        st, r = call(base, "GET", "/mod/queue", token=schooladmin)
        check("审核队列含社区待审帖",
              any(x.get("id") == "p_tech_v24" and x.get("type") == "post" for x in ((r.get("list") or []) if isinstance(r, dict) else [])),
              str(r)[:160])
        st, r = call(base, "POST", "/mod/act", {"type": "post", "id": "p_tech_v24", "op": "approve"}, schooladmin)
        st, r = call(base, "GET", "/kv?ns=social&k=post_p_tech_v24")
        pv = ((r.get("data") or {}).get("post_p_tech_v24") or {}) if isinstance(r, dict) else {}
        check("社区帖通过后匿名可读", pv.get("status") == "approved", str(pv)[:120])

        st, r = call(base, "GET", "/mod/policy", token=teacher)
        check("教师可读审核策略（默认先审后发）", st == 200 and (r.get("policy") or {}).get("posts") == "pre", str(r)[:120])
        st, r = call(base, "POST", "/mod/policy", {"posts": "post", "comments": "pre", "autoPass": 3}, teacher)
        check("教师改审核策略被拒 403", st == 403, st)
        st, r = call(base, "POST", "/mod/policy", {"posts": "post", "comments": "pre", "autoPass": 3}, admin)
        check("超级管理员改审核策略成功", st == 200 and r.get("ok"), str(r)[:160])
        st, r = call(base, "GET", "/mod/policy", token=admin)
        check("策略读回 posts=post", st == 200 and (r.get("policy") or {}).get("posts") == "post", str(r)[:120])
        st, r = call(base, "POST", "/mod/policy", {"posts": "pre", "comments": "pre", "autoPass": 3}, admin)
        st, r = call(base, "GET", "/mod/policy", token=admin)
        check("策略可恢复为先审后发", st == 200 and (r.get("policy") or {}).get("posts") == "pre", str(r)[:120])

        st, r = call(base, "GET", "/admin/rows?t=audit&limit=60", token=admin)
        rows = (r.get("rows") or []) if isinstance(r, dict) else []
        check("审核操作写入审计日志（审核:通过 / 审核:退回）",
              any("审核:" in str(x.get("action") or "") for x in rows), str(rows)[:120])

        print("== 9.5 v26 附件中心 ==")
        st, r = call(base, "GET", "/attach/config", token=admin)
        cfg = (r.get("config") or {}) if isinstance(r, dict) else {}
        check("v26 附件策略：100MB 硬顶 + 白名单含办公文档 / 音视频",
              st == 200 and cfg.get("max_size") == 104857600
              and ".docx" in (cfg.get("allow_ext") or [])
              and ".mp3" in (cfg.get("allow_ext") or [])
              and ".mp4" in (cfg.get("allow_ext") or [])
              and ".zip" in (cfg.get("allow_ext") or [])
              and cfg.get("office_media_manual") is True, str(cfg)[:160])
        check("v26 白名单默认不含可执行 / 脚本类型",
              ".exe" not in (cfg.get("allow_ext") or [])
              and ".html" not in (cfg.get("allow_ext") or [])
              and ".js" not in (cfg.get("allow_ext") or []))
        # 白名单 / 魔数：直接发二进制上传一个改名 exe 的 jpg
        def raw_upload(path_name, payload, token):
            req = urllib.request.Request(base + "/api/share/file?name=" + path_name,
                                         data=payload, method="POST",
                                         headers={"Content-Type": "application/octet-stream", "X-Token": token})
            try:
                with urllib.request.urlopen(req, timeout=15) as rp:
                    return rp.status, json.loads(rp.read().decode("utf-8"))
            except urllib.error.HTTPError as e:
                try:
                    return e.code, json.loads(e.read().decode("utf-8"))
                except Exception:
                    return e.code, {}
        st, r = raw_upload("bad.jpg", b"MZfake-exe-as-jpg", admin)
        check("v26 魔数校验：改名的 exe 以 .jpg 上传被拒",
              not r.get("ok") if isinstance(r, dict) else False, str(r)[:120])
        st, r = raw_upload("bad.exe", b"MZfake-exe", admin)
        check("v26 白名单：.exe 上传被拒",
              not r.get("ok") if isinstance(r, dict) else False, str(r)[:120])
        st, r = call(base, "GET", "/attachments", token=admin)
        check("v26 附件台账接口可读（管理员）", st == 200 and r.get("ok") and isinstance(r.get("items"), list))
        st, r = call(base, "GET", "/attachments")
        check("v26 附件台账接口拒绝未登录", st == 403)
        st, r = call(base, "GET", "/attachments/stats", token=admin)
        check("v26 附件统计报表可读（管理员）", st == 200 and r.get("ok") and isinstance(r.get("stats"), dict))
        st, r = call(base, "GET", "/attachments/stats", token=teacher)
        check("v26 附件统计报表拒绝教师", st == 403)
        st, r = call(base, "POST", "/attachments/audit", {"id": "none", "op": "reject"}, admin)
        check("v26 附件退回必须填原因", st == 400)
        st, r = call(base, "POST", "/attachments/external",
                     {"url": "https://192.168.1.1/x", "name": "内网"}, teacher)
        check("v26 外链拒绝内网地址", st == 400 and not r.get("ok"))
        st, r = call(base, "POST", "/attachments/cleanup", {"op": "preview"}, admin)
        check("v26 清理预览可用", st == 200 and r.get("preview") is True)

        # ---- v26.1 德育与校园活动 ----
        st, r = call(base, "GET", "/moral")
        check("v26.1 德育列表拒绝未登录", st == 403)
        st, r = call(base, "GET", "/moral", token=admin)
        check("v26.1 德育列表可读且返回 11 类", st == 200 and r.get("ok")
              and len(r.get("categories", [])) == 11)
        st, r = call(base, "GET", "/moral", token=teacher)
        check("v26.1 教师可发布德育活动", r.get("canPublish") is True)
        # 家长只读（用独立 IP 规避同 IP 注册限流）
        st, r = _reg("/auth/register", {"name": "德育家长A", "pwd": "test123456", "role": "family"}, "10.9.4.1")
        fam = r.get("token")
        check("v26.1 家长注册成功", st == 200 and bool(fam), str(r)[:120])
        st, r = call(base, "GET", "/moral", token=fam)
        check("v26.1 家长不可发布德育活动", st == 200 and r.get("canPublish") is False, str(r)[:120])
        st, r = call(base, "POST", "/moral/save", {"title": "家长越权", "category": "升旗仪式"}, fam)
        check("v26.1 家长发布被拒 403", st == 403)
        # 纯图片活动自动放行
        st, r = call(base, "POST", "/moral/save",
                     {"title": "诚信主题班会", "category": "主题班会", "at_date": "2026-12-20",
                      "place": "教室", "grades": "五年级", "intro": "诚信教育", "goal": "培养诚信",
                      "summary": "参与积极", "feedback": "有收获",
                      "attaches": [{"name": "p.png", "url": "/share_files/p.png", "size": 10, "kind": "image"}]}, teacher)
        check("v26.1 纯图片活动自动放行", st == 200 and r.get("status") == "approved", str(r)[:120])
        mid = r.get("id")
        # 含视频活动待审
        st, r = call(base, "POST", "/moral/save",
                     {"title": "运动会纪实", "category": "运动会",
                      "attaches": [{"name": "v.mp4", "url": "/share_files/v.mp4", "size": 10, "kind": "video"}]}, teacher)
        check("v26.1 含视频活动人工审核", st == 200 and r.get("status") == "pending")
        vid = r.get("id")
        # 字段完整性
        st, r = call(base, "GET", "/moral/get?id=" + mid, token=admin)
        it = r.get("item", {})
        check("v26.1 九字段齐全", all(k in it for k in
              ("title", "category", "at_date", "place", "grades", "intro", "goal", "summary", "feedback", "attaches")))
        # 审核
        st, r = call(base, "POST", "/moral/audit", {"id": vid, "op": "reject"}, admin)
        check("v26.1 退回必填原因", st == 400)
        st, r = call(base, "POST", "/moral/audit", {"id": vid, "op": "approve"}, admin)
        check("v26.1 管理员审核通过", st == 200 and r.get("status") == "approved")
        st, r = call(base, "POST", "/moral/audit", {"id": mid, "op": "approve"}, teacher)
        check("v26.1 教师不能审核", st == 403)
        # 统计
        st, r = call(base, "GET", "/moral/stats", token=admin)
        check("v26.1 统计报表可读", st == 200 and isinstance(r.get("stats", {}).get("byCategory"), dict))
        st, r = call(base, "GET", "/moral/stats", token=fam)
        check("v26.1 家长可读统计（只读报表）", st == 200)

        print("== 9b. v26.2 管理员数据维护（概览 + 硬删除）==")
        st, r = call(base, "GET", "/admin/overview", token=admin)
        check("v26.2 概览管理员可读", st == 200 and isinstance(r.get("overview", {}).get("kv"), dict), str(r)[:120])
        st, r = call(base, "GET", "/admin/overview", token=teacher)
        check("v26.2 概览拒绝教师", st == 403, str(st))
        # 造一条光影条目再硬删
        st, r = call(base, "POST", "/kv", {"ns": "multimedia", "k": "item_purge_t1", "v": {
            "id": "purge_t1", "title": "待删除测试影音", "author": "测试管理员", "src": "link",
            "url": "https://example.com/x.mp4", "kind": "short", "status": "approved"}}, token=admin)
        check("v26.2 造测试影音条目", st == 200 and r.get("ok"), str(r)[:120])
        st, r = call(base, "POST", "/admin/purge", {"ns": "multimedia", "k": "item_purge_t1", "reason": "测试"}, token=admin)
        check("v26.2 硬删影音条目", st == 200 and r.get("deleted"), str(r)[:120])
        st, r = call(base, "GET", "/kv?ns=multimedia", token=admin)
        check("v26.2 影音条目确实消失", "item_purge_t1" not in (r.get("data") or {}), str(r)[:120])
        # 造一条社区帖子 + 评论，硬删帖子应连带评论
        st, r = call(base, "POST", "/kv", {"ns": "social", "k": "post_purge_t1", "v": {
            "id": "purge_t1", "title": "待删测试帖", "author": "测试管理员", "board": "edu",
            "body": "x", "status": "approved"}}, token=admin)
        check("v26.2 造测试帖子", st == 200 and r.get("ok"), str(r)[:120])
        st, r = call(base, "POST", "/kv", {"ns": "social", "k": "cmt_purge_t1", "v": [
            {"id": "c1", "author": "测试管理员", "text": "评论1", "status": "approved"}]}, token=admin)
        check("v26.2 造测试评论", st == 200 and r.get("ok"), str(r)[:120])
        st, r = call(base, "POST", "/admin/purge", {"ns": "social", "k": "post_purge_t1", "reason": "测试"}, token=admin)
        check("v26.2 硬删帖子", st == 200 and r.get("deleted"), str(r)[:120])
        st, r = call(base, "GET", "/kv?ns=social", token=admin)
        _d = r.get("data") or {}
        check("v26.2 帖子连带评论一起删除", ("post_purge_t1" not in _d) and ("cmt_purge_t1" not in _d))
        # 单条评论硬删（cmt_id）
        st, r = call(base, "POST", "/kv", {"ns": "social", "k": "cmt_purge_t2", "v": [
            {"id": "c1", "author": "测试管理员", "text": "保留待删", "status": "approved"},
            {"id": "c2", "author": "测试管理员", "text": "另一条", "status": "approved"}]}, token=admin)
        check("v26.2 造双评论", st == 200 and r.get("ok"), str(r)[:120])
        st, r = call(base, "POST", "/admin/purge", {"ns": "social", "k": "cmt_purge_t2", "cmt_id": "c1", "reason": "测试"}, token=admin)
        check("v26.2 按 cmt_id 硬删单条评论", st == 200 and r.get("deleted"), str(r)[:120])
        st, r = call(base, "GET", "/kv?ns=social&k=cmt_purge_t2", token=admin)
        _arr = (r.get("data") or {}).get("cmt_purge_t2") or []
        check("v26.2 单条评论删除后只留一条", len(_arr) == 1 and _arr[0].get("id") == "c2", str(_arr)[:120])
        # 权限拦截
        st, r = call(base, "POST", "/admin/purge", {"ns": "multimedia", "k": "item_x"}, token=teacher)
        check("v26.2 硬删拒绝教师", st == 403, str(st))
        st, r = call(base, "POST", "/admin/purge", {"ns": "social", "k": "dm|secret"})
        check("v26.2 私信数据拒绝硬删", st in (400, 401, 403), str(st))

        print("== 10. 既有能力回归 ==")
        st, r = call(base, "GET", "/campus", token=teacher)
        check("v19 校园日常接口仍可用", st == 200 and r.get("ok"), str(r)[:120])
        st, r = call(base, "GET", "/posts?limit=3")
        check("v19 帖子列表接口仍可用", st == 200 and r.get("ok"), str(r)[:120])
        st, r = call(base, "GET", "/healthz")
        check("健康检查 /api/healthz 正常", st == 200 and r.get("ok"), str(r)[:120])
    finally:
        try:
            proc.terminate()
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
        shutil.rmtree(tmp, ignore_errors=True)

    total = len(PASSED) + len(FAILED)
    print("\n================ v22.0 冒烟测试结果：%d / %d 通过 ================" % (len(PASSED), total))
    if FAILED:
        for n, d in FAILED:
            print("  失败：%s  %s" % (n, d))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
