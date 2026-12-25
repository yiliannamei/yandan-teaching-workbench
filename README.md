# 燕丹学校 · nhj 与全学科教学工作台 v32.0 精品智能论坛版（七套主题 · 淡粉校园零高光默认 · 回复时间排序 · AI 智能色彩顾问 · AI 教研洞察 · 45 分区论坛 · 离线可用）

> **当前交付版本 v32.0 精品智能论坛版·修订 313（2026-12-25）**：三端地址——**校内日常 / 领导演示主推零警告固定地址 `http://10.130.50.92:5173`**（限校内同一网络 / WiFi）；本机调试 `http://127.0.0.1:5173`；校外评审 / 手机临时查看 `https://stainless-underfoot-sift.ngrok-free.dev`（ngrok 免费固定域名，1 GB/月流量、2 万次请求/月，每月 1 号重置；**不主推 Cloudflare 隧道**，`cloudflared.exe` 仅作备用工具）。公网首访若出现 ngrok 提示页 `ERR_NGROK_6024`，点「Visit to continue」写入 7 天 Cookie 免打扰，站内 API 自带 `ngrok-skip-browser-warning` 跳过头；遇 `ERR_NGROK_9009` 多为代理环境变量触发，清代理后恢复。前端静态资源统一 `?v=313`，`sw.js` 缓存键 `yandan-v32.0-313`，`/api/health` 返回 `ver=32.0`（所有对外 version 常量统一驱动，含 `/api/export/meta`）。**313 修订**：全站默认「最后回复时间优先」、回复正序/倒序与楼层编号、统一帖子流 `/api/forum/threads`、配色区 22 套机械验证色板 + AI 色彩顾问 + 图片取色 + 实用案例、工作台第 2 套 T3「彩色分区 · 静白内容」主题，详见下方「v32.0 修订 313」。**302–309 修订**：影音列表种子态自动恢复、「我的主页」合并本人全量话题并支持编辑/删除、窄屏与「我的成长」页补齐退出/切换账号入口、SW 首访稳定化；306–308 完成全链路数据闭环审计（全站搜索覆盖社区话题/回帖/影音、我的主页合并社区回帖与收藏/影音、影音作者自操作与回收站恢复、发帖即时可见与实时广播风暴治理、自动备份时间戳一致性）；309 补齐**任何注册老师在所有社区的行内编辑/删除、我的回复编辑/删除、管理员按发布者汇总与代发/编辑/删除**，并修复评论框恒只读缺陷，详见下方「v32.0 修订 309」与「v32.0 修订 306–308」。
>
> **v31 重点（历史）**：首页实时在线人数 + 论坛最新动态流（`js/v31-live.js` / `css/v31-live.css`，广播增量局部重绘）；后端 `VERSION 31.0` 口径统一、新增 `POST /api/mod/backfill-zones`（默认 dry_run、仅管理员、写 audit）、`h_kv_set` 新建 social post 默认 zone 映射、修复 `/api/notices/unread` 与 `/api/subs` 仅统计 legacy posts 缺陷、`_social_notify` 补齐 social 话题/评论 @提及与回复提醒；全站零渐变、WCAG AA。生产数据基线：posts 13 / replies 12 / social_topics 75 / social_comments 152 / locked 0 / deleted 0 / pending_audit 0 / orphan_attachments 0 / demo.enabled=false / media assets approved 5 / `PRAGMA integrity_check=ok`；`test_public` 20/20、`test_v31_closed_loop` 82/82、全量回归 527+ 全绿。演示前 1 分钟三步：**「演示前预检 → 一键就绪 → 结束清理」**（依次双击 `tools/演示前预检.bat`、`tools/领导演示一键就绪.bat`、`tools/领导演示结束清理.bat`；预检只读、不打印任何口令 / token）。**开机自启需用户在本机双击 `tools/安装开机自启与看门狗.bat` 自行安装**（受管终端沙箱拦截 `schtasks.exe`，无法代为注册；支持 `/uninstall` 与 `/check`，未安装前重启后手动双击 `公网访问.bat`）。详见 `docs/v31-封闭论坛运行与推广说明.md`；本地留存速查见 `地址与账号速查.txt`（不入公开仓库）、`发布说明.txt`。下方 v30 / v29.0 / v26.1 及更早章节为历史版本更新记录。

### v32.0 精品智能论坛版 · 六套主题（淡粉校园零高光默认）+ 离线 AI 教研洞察 + 全程数据验证

> 诉求：全程数据验证、功能完整无错误、实用好用爱用、有特色智能 AI、配色舒服美工一流、超强论坛、推广部署应用。

- **视觉与主题**（`css/v32-polish.css`、`js/v32-polish.js`、`js/discuss.js`）：六套机械验证主题，默认「淡粉校园 · 樱粉胶囊 · 纸白净面 · 零高光」，1:1 复刻用户最爱的「校园业务」胶囊：淡粉底 `#FFE7E6` + 樱粉描边 `#F2A3C0` + 莓红文字 `#831D48`、近白微粉底 `#FFFCFD`、纯白卡片 `#FFFFFF` + 1px `#F2C9DA` 细边、薄荷绿小图标 `#DDF6EC`/`#196A57` 点睛、主按钮 `#B0356E` 白字、辅助文字 `#8E4562`、侧栏选中底 `#FFE7E6` + 3px 樱粉光脊 `#F2A3C0`；「发帖」小胶囊 `#FFE7E6`/`#831D48`/`#F2A3C0`，`.reply`/`.attach`/`.poll` 保持湖青/薄荷/奶油纯色低饱和；顶栏调色盘一键切换并持久化（`v32_theme_v5` 保证老用户升级即见定板），另保留「玫瑰珠光 / 樱粉·素雅 / 青瓷·清雅 / 墨蓝·沉稳 / 暖杏·柔和」可一键切回）。**真实质感来自干净色阶分层 + 清晰低饱和细边，而非人工高光**：零亮边、零白色光带、零内底反光、零内暗边、零斜面、零文字阴影、零 `box-shadow`（仅留 `:focus-visible` 焦点环）；11 色多彩图标块与侧栏 `.ni` 实色无影、分区胶囊统一粉底粉边莓红字而图标块保留 11 色（薄荷领衔），hover 不浮动。**WCAG 2.2 AA/AAA 机械校验**：莓红字对胶囊底 7.98:1 AAA、对白 9.40:1 AAA；辅助文字对白 6.61:1、对胶囊底 5.61:1 AA；主按钮白字 5.87:1 AA；薄荷图标 5.70:1 AA，全部 ≥4.5:1；0 紫蓝渐变、0 人工高光；45/45 NAV 路由零横向溢出。
- **特色 AI 与论坛智能**（`server.py`、`js/v32-ai-forum.js`、`js/discuss.js`）：新增 `GET /api/ai/forum-insights`（真实 45 分区活跃度、热词 Top12、待解答话题、近 7 日趋势与教研建议 + 一键生成/发布周报）、`POST /api/ai/post-assist`（推荐分区/标签、相似话题防重、标题与结构建议，20–23 ms）、`GET /api/ai/forum-ask`（带真实帖子引用的离线问答，无匹配不编造）；新增话题收藏与「我的收藏」筛选，以及管理员行内/管理台编辑他人帖入口（v31.2）。
- **验收与口径**：`tests/test_v32_fullchain.py` 全链路 304 项（全 45 路由 × 双视口、81 个只读接口、数据一致性、权限闭环、静态资源与全量 JS 语法）与 `tests/test_v32_ai_forum.py` 61 项全绿；CI 升级为 `v32 full regression`。上线与推广路线见 `docs/v32-精品智能论坛上线与推广手册.md`。

### v32.0 修订 313 · 论坛回复时间排序 + 配色区 AI 色彩顾问 + T3 彩色分区·静白内容（2026-12-25）

按「回复应该靠前排、时间应该有个排序」的标准对全站论坛排序与内容互动能力做系统补齐，并丰富配色区实用性与智能色彩应用：

* **全站排序体系**（`server.py`、`js/community.js`、`js/discuss.js`、`js/net.js`、`js/views-mediahub.js`、`js/views-home.js`、`js/net-plus.js`）：旧版互动教研论坛、45 区主社区、45 区本页讨论区、光影社区影音、首页「社区新鲜事」、我的主页与开放只读接口统一改为**默认「最后回复时间优先」**，可切换「最新发布 / 热度 / 回复数 / 点赞」；帖子卡片显示最后回复人、时间与摘要，新回复带标记；回复列表显式按时间正序/倒序切换并标注 `#N 楼`、支持楼层深链与发表后自动滚动定位；新增话题时间筛选与统一帖子流 `GET /api/forum/threads`（汇总旧版帖 + 社区话题 + 影音条目，支持 `board/q/sort/since/page/limit`）。
* **配色区升级**（`js/views-colorlab.js`、`css/colorlab-pro.css`）：策展灵感墙由 10 套扩至 **22 套经 `palette_forge.py` 机械验证的色板**（含 WCAG 对比度、色盲分离度、AI-slop 检测）；新增**本地 AI 色彩顾问**（HSL/OKLCH 谐和、二分压暗校正对比度、色盲分离度评分、一键套用、PS `.aco` 导出），新增 **6 个实用借鉴案例**、**Canvas K-Means 本地图片取色**、色盲安全 6 色图表数据；默认打开 AI 工作台。
* **T3 主题**（`css/v32-polish.css`、`js/v32-polish.js`）：工作台区主题菜单第 2 项新增 **「T3 · 彩色分区 · 静白内容」**，保留 S3 多彩分区与分区导航 / 入口胶囊 11 色马卡龙，内容卡片全部纯白 + 中性边 `#E7E4E8`、静止态零阴影，仅 hover 给轻微粉光反馈；S3 可一键切回，主题持久化 `v32_theme_v6`（兼容读取旧 `v5`）。
* **访客只读净化**：社区详情 KV 同步与影音待审核提示仅在登录后请求，消除访客浏览时的无意义 403。
* **验收**：修订 313 专项 `tests/test_v313_browser.py` **39 PASS / 0 FAIL**（含统一帖子流 API 与真浏览器）、生产全链路 `tests/test_v32_fullchain.py` **304 PASS / 0 FAIL**、312 作者自操作与管理员治理回归 **23 PASS / 0 FAIL**；静态资源 `?v=313` / `sw.js` 缓存键 `yandan-v32.0-313`，本机与公网一致、0 JS 异常。

### v32.0 修订 312 · 全站按钮入口系统审计与 23 项漏项修复（2026-12-25）

按「右上角账号按钮」同一标准对全站 924 个 `data-act`、45 条路由与全部内容/账号/管理入口做前后端双线审计，修复 23 项真实漏项：

* **账号与我的内容**：改资料改名时同事务迁移全命名空间 KV 身份字段与 `u_`/`dm|` 键，改名后帖子、回帖、影音、评论不丢且仍可编辑删除；「我的收藏」并入光影影音收藏；AI 教研论坛收藏改与 `#/me` 同源；「我的成长」补齐旧版教研帖、回复/评论区块与「待审核」标记（保留 311 DOM 契约）。
* **跨文件 Action 覆盖死按钮**：`#/mod` 筛选/刷新（与 `v23-roles` 分离）、`#/campus` 签到/删除（与社区打卡分离）、`#/inbox` 通知打开/分页（与通知中心分离）三组真实冲突全部消除。
* **管理员治理**：修回收站影音「一键恢复」必失败、`#/mod` 漏旧版归档帖且编辑清空正文、审核队列待审旧版回帖 500、恢复社区回帖不清 `deleted`、学校管理员权限 403、代发帖写入非法 `board` 导致作者无法编辑、清空/删除账号只清旧版表、硬删单条评论误删同话题其他评论附件、影音评论不进回收站、全站搜索漏影音评论、`archived` 影音过滤与自操作非空/敏感词校验；`#/adminhub` 帖子补编辑/恢复；补 `Realtime.on('forum')` 实时刷新。
* **验收**：312 专项 `_test_v32_312_audit.py` **34 PASS / 0 FAIL**；隔离 API **23 PASS**、隔离浏览器 **21 PASS**、成长页专项 **10 PASS**、生产全链路 `test_v32_fullchain.py` **304 PASS**，合计 **392 PASS / 0 FAIL**；静态资源 `?v=312` / `sw.js` 缓存键 `yandan-v32.0-312`。

### v32.0 修订 311 · 右上角账号按钮直达统一主页 + 成长页补齐影音管理（2026-12-25）
- **问题**：右上角「张丽娟」按钮原先跳到「我的成长」`#/profile`，该页只统计社区话题，不显示光影社区的音乐，也没有编辑/删除按钮，导致教师误以为自己发的音乐丢失、无法管理。
- **修复**：
  - `js/v15.js`：`#v15-user` 登录后直达「我的主页」`#/me`（统一汇总旧版帖 + 45 区话题 + 光影影音 + 全部回复，22 条内容含 4 首 `Dj elynzoo` 音乐，每行均可编辑/删除）；
  - `js/community.js`：「我的成长」`#/profile` 新增「我的影音（音乐 / 视频）」区块（读取 `kv(ns=multimedia)` 本人真实条目，7 条含音乐），「我的话题」与「我的影音」每行新增「编辑 / 删除」，顶部新增「我的帖子与回复（含影音）」直达 `#/me`；
  - `js/net-plus.js`： `#/me` 顶部新增「我的成长」入口；`me-post-edit` 支持从其他页面直接点编辑时自动补齐内容缓存；
  - `css/v32-polish.css`：新增零高光淡粉行内操作样式。
- **验证**：`_test_v32_311_profile.py` **10 PASS / 0 FAIL**（右上角跳转、4 首音乐可见、22 条编辑/删除、成长页 7 条影音与 6 条话题编辑/删除、直接从成长页改名并软删音乐持久化、0 JS 异常）；隔离 API 23 PASS、浏览器 21 PASS、生产全链路 304 PASS；静态资源 `?v=312`、`yandan-v32.0-312`。

### v32.0 修订 310 · 公网「我的主页」加载稳定性加固（2026-12-25）
- **问题**：免费公网隧道偶发单连接挂起时，`meLoad()` 的 `Promise.all` 或 `await notiLoad(true)` 会让「我的主页」长时间停在「加载中 / 0 条」，教师会误以为自己发的帖子消失。
- **修复**（`js/net-plus.js`）：给 `me/home` + `kv?ns=social` + `kv?ns=multimedia` 三路并发请求加 4.5 秒超时并自动重试一次，超时后给出「刷新重试」中文提示且重置加载态；站内提醒 `notiLoad(true)` 改为不阻塞首屏渲染，帖子与回复先显示、提醒徽标随后更新。
- **验证**：隔离库接口 23 PASS / 0 FAIL、浏览器 21 PASS / 0 FAIL、生产全链路 304 PASS / 0 FAIL；公网重复登录实测「我的帖子」22 条（编辑/删除各 22）、「我的回复」33 条（编辑/删除各 33）、光影作者编辑/删除 3/3、管理台「发布者数据」与「＋ 添加帖子」可见，0 JS 异常；静态资源 `?v=312`、`sw.js` 缓存键 `yandan-v32.0-312`。

### v32.0 修订 309 · 全社区作者自操作与管理员按发布者治理（2026-12-25）
- **后端新增 4 类接口**（`server.py`）：
  - `POST /api/reply/self-op`：作者本人（或管理员）编辑 / 软删除自己的回复，统一覆盖社区话题评论 `social cmt_*`、光影影音评论 `multimedia cmt_*` 与旧版回帖 `replies`，服务端按 `author` / `uid` 强校验，越权 403，写审计与实时广播；
  - `GET /api/mod/authors`（`?author=` 可选）：管理员按发布者汇总全校帖子 / 话题 / 回复 / 影音 / 待审 / 最近活跃，并按指定作者返回其全部内容条目（含已删除项）；
  - `POST /api/mod/add-post`：管理员代发 / 添加话题到指定发布者与 45 区（可设 approved / pending），写审计与广播；
  - 扩展 `h_post_op` 允许作者本人软删旧版帖；扩展 `h_mod_act` 支持 `media_comment` 编辑/删除/恢复、`comment` 编辑与 legacy 恢复清 `deleted`；`h_me_home` 新增 `media_replies` 并保留待审本人回复，作者在「我的主页」能看到自己全部发布与回复（含「待审核」标记）。
- **前端全入口补齐**：
  - `#/me`「我的帖子」按 `legacy/social/media` 分流编辑与删除；「我的回复」新增「编辑 / 删除」按钮（含影音评论）；
  - `#/community` 列表卡片行尾、话题详情、评论行均显示作者/管理员「编辑 / 删除」；评论「编辑」走 `reply/self-op`；
  - 45 区讨论区行内保持作者「编辑 / 删除」与管理员「编辑 / 锁定 / 置顶 / 删除」；
  - `#/mediahub` 卡片与详情新增作者/管理员「编辑 / 删除（软删进回收站）」，管理员另保留「彻底删除」；影音评论新增「编辑」并改为软删除；
  - `#/mod` 新增「发布者数据」标签与「＋ 添加帖子」按钮，作者列可点击直达其全部内容并逐条编辑/删除/恢复；管理台行内支持评论与影音评论编辑。
- **修复真实缺陷**：`js/community.js` 评论框 `readonly=""` 恒为只读，导致所有老师无法回帖；改为仅锁定话题时 `readonly`。
- **验证**：隔离库接口验收 **23 PASS / 0 FAIL**；隔离库 Playwright 真浏览器全场景验收 **21 PASS / 0 FAIL / 0 JS 异常**（新注册教师跨区发帖 → 我的主页可见 → 编辑 → 回帖 → 我的回复编辑 → 管理员发布者数据与代发 → 光影社区作者自编辑/软删 → 管理员回收站可见）；`tests/test_v32_fullchain.py` **304 PASS / 0 FAIL**；公网 `?v=312` 与 `yandan-v32.0-312` 生效，0 JS 异常。

### v32.0 修订 306–308 · 全链路数据闭环审计、全站搜索补齐与广播风暴治理（2026-12-25）

> 诉求：所有帖子都应该显示出来；发帖完能及时看到；排查同类错误、补足不具备的功能与服务、跑通全链路数据服务并闭环。

- **修订 306（`?v=306`）「我的主页」合并光影社区影音 + 作者自操作闭环**：`js/net-plus.js` 的 `meLoad()` 并行读取 `kv(ns=multimedia)`，将本人发布的音乐/视频带「影音」标签并入「我的帖子」；服务端新增 `POST /api/media/self-op`（作者本人编辑标题/简介、软删除，强校验 author 并写审计）；`h_mod_act` 的 `restore` 同步清 `deleted`、`h_mod_trash` 增加 `media` 列表，管理台回收站可一键恢复影音。张丽娟 4 首 `Dj elynzoo` 音乐在「我的帖子」可见、可编辑、可打开播放。
- **修订 307（`?v=307`）全站搜索与「我的回复 / 收藏」统一口径**：新增 `_search_social_media_groups()`，`GET /api/search` 与 `/api/search/pro` 统一覆盖社区话题（110）、社区回帖（95）、光影影音（19），支持拼音、同义词、高亮与先审后发权限；`/api/me/home` 新增 `topic_replies`（本人社区回帖）、`topic_bookmarks`（社区收藏）、`media`（本人影音），前端合并进「我的回复」「我的收藏」「我的帖子」，并支持社区收藏取消。旧版发帖入口 `sf-new` / 论坛 Pro 发帖统一写入现行社区话题库，不再往旧版归档表新增造成孤岛；管理台「帖子管理台」并入光影影音；讨论区订阅实时 `kv` 广播。
- **修订 308（`?v=308`）发帖即时可见与稳定性治理**：`array`/`app.js` 路由切换自动关闭残留弹窗；`afterWrite` 写后同步服务器补齐 `zone` 与审核状态；服务端 `h_kv_set` 对值未变化的幂等回写不广播、`Social._persistSeed()` 只补写缺失键，彻底切断「种子回写 → 广播 → 重载 → 再回写」风暴；「我的主页」去掉定时重绘，改为首次进入 / 换号 / 实时广播失效后刷新，消除点击按钮时 DOM 被重建的竞态；`_auto_backup_once()` 让备份文件名与 `auto_backup_at` 共用同一时间戳。
- **端到端闭环验证**：浏览器实测「讨论区发帖 → 本页即时可见 → 切「我的主页」即时可见 → 编辑 → 删除 → 管理员回收站可见 → 一键恢复 → 全站搜索命中」7 步全通过、0 JS 异常；`#/me` 8 秒 0 次冗余请求；`tests/test_v32_fullchain.py` **304 PASS / 0 FAIL**；公网 `?v=308` 实测张丽娟 22 条本人帖子（含 4 首 Dj elynzoo）、31 条本人回复，搜索命中「光影影音」。

### v32.0 修订 302–305 · 账号切换、我的主页自操作、影音同步自愈与 SW 首访稳定（2026-12-24 下午）

> 诉求：教师登录后能方便退出并换账号；作者能一眼找到并删除自己发的帖子；公网上传的音乐必须与本机一致、不再停在离线示例。

- **`?v=302` 影音种子态自动恢复**（`js/views-mediahub.js`、`js/v23-forum.js`）：公网首访偶发被 ngrok 网关拦截页打断 `/api/kv?ns=multimedia`，旧版代码读到空列表就降级显示 14 条内置种子示例且不再重拉。新增 `resyncFromServer()`（服务器模式下最多 3 次递增重试，成功后替换种子并重绘），并**禁止把种子示例回写服务器**；Service Worker 增加主动 `reg.update()` 与 `controllerchange` 一次性重载，避免旧缓存长期驻留。模拟拦截复现：第 2 秒 0 首 → 第 6 秒自动恢复 4 首，零 JS 异常。
- **`?v=303` 「我的主页」合并本人全量话题 + 编辑/删除**（`js/net-plus.js`）：原 `/api/me/home` 只读旧版 `posts` 表的 5 条演示帖，完全不含 45 区 / 社区 `kv(ns=social)` 中的本人话题，且行尾只有「打开」按钮。现并行读取 `/api/kv?ns=social`，合并作者本人未删话题（映射字段、统计回帖、时间倒序），每行新增 **「编辑」「删除」「打开」** 三个按钮；编辑/删除走 `POST /api/social/self-op`，保留审核状态与编辑历史、删除进回收站可恢复；点「打开」正确跳到 `#/community` 话题详情。实测张丽娟登录 `#/me` 显示 18 条本人帖子，编辑→保存→删除闭环通过。
- **修订 304（`?v=304`）窄屏与「我的成长」页退出/切换账号**（`js/v15.js`、`js/community.js`、`js/net.js`、`css/v32-polish.css`）：`@media(max-width:860px)` 隐藏 `.side` 后侧栏「退出」一并消失，移动端顶栏与 `#/profile` 亦无退出入口。现移动端顶栏新增 `#v15-logout`、「我的成长」页右上角新增「退出 / 切换账号」；退出后自动弹出登录框，直接填下一位教师姓名密码即可切换；≤560px 收起顶栏次要图标避免横向溢出。390px 张丽娟→退出→李伟登录全流程实测通过，零 JS 异常、零横向溢出。
- **数据运维**：按「先审后发」策略审核放行张丽娟 5 条待审文字帖，补齐 1 条音乐条目的 `status=approved`，其余作者 8 条待审帖未擅动。当前生产口径：`posts 13 / replies 12 / social_topics 110 / social_comments 187 / pending_audit 8 / locked 0 / deleted 0 / media_assets_approved 5 / integrity_check=ok`；本机与公网 `/api/kv?ns=multimedia` 逐字节一致（9880 B，SHA256 `bc3d9c2e0f85…`），张丽娟 4 首 `Dj elynzoo-…` 音乐双端可见可播。
- **修订 305（`?v=305`）Service Worker 首访稳定化**（`js/v23-forum.js`）：原 `controllerchange` 无条件 reload，首次安装 SW 时会打断首屏渲染与自动化巡检（全链路出现 1 项 `.dz-bar` 计数 0）。现仅在检测到**新 SW 已安装且旧 SW 正在控制页面**时才标 `SKIP_WAITING` 并延迟 400ms 重载一次，首次安装不再重载。
- **回归**：`tests/test_v32_fullchain.py` **304 PASS / 0 FAIL**；全站静态资源 `?v=305`、缓存键 `yandan-v32.0-305`。

### v31.1 修复 · 作者编辑/删除与管理锁帖/删帖一眼可见

> 诉求：发帖人发完帖无法编辑/删除、管理员找不到锁帖/删帖入口。

- **服务端**（`server.py`）：新增 `POST /api/social/self-op`（作者编辑/删除自己话题，服务端强校验身份、写编辑历史与审计、软删除可恢复）；`_social_perm_gate` 收紧已存在话题写权限，禁止越权改他人帖子及篡改 `locked/pinned/essence/status` 管理字段；修复 `_mod_stamp_post` 作者编辑已通过审核的帖子被打回 `pending` 导致「编辑后帖子消失」的问题。
- **前端**（`js/discuss.js`、`js/app.js`、`css/v29-mod.css`）：所有讨论区话题行尾直接显示作者「编辑 / 删除」与管理员「锁定 / 解锁」「置顶 / 取消置顶」「删除」；侧栏新增一级入口「帖子与数据管理」（仅管理员可见）；全站缓存 bump 到 `?v=305` / `yandan-v32.0-305`。
- **验证**：新增 `tests/test_v31_self_mod.py`（12 组断言，隔离库）并纳入 CI；Playwright 管理员/教师双端实测通过，全量回归 614 PASS / 0 FAIL。操作指引见 `docs/v30-帖子管理与配色坊说明.md` 第六节。

### v31 更新 · 封闭论坛闭环、实时在线与最新动态流

> 诉求：把「发帖—审核—提醒—统计—治理」链路补齐为封闭闭环，并让首页即时呈现在线人数与论坛最新动态。

- **后端**（`server.py`）：`VERSION 31.0` 统一所有对外 version 常量（补 `/api/export/meta` 的 `version`）；新增 `POST /api/mod/backfill-zones`（默认 `dry_run`，仅管理员，写 `audit` 留痕），修复历史 social 话题 zone 缺失；`h_kv_set` 新建 social post 时写入默认 zone 映射；修复 `/api/notices/unread` 与 `/api/subs` 仅统计 legacy posts 的缺陷；`_social_notify` 补齐 social 话题/评论 @提及与回复提醒，提醒文案回填 social 标题。
- **前端**（16 文件）：新增 `js/v31-live.js`、`css/v31-live.css`（首页实时在线 + 论坛最新动态流，广播增量局部重绘，不整页刷新）；改 `index.html`、`sw.js`、`js/views-notify.js`、`js/discuss.js`、`js/app.js`、`js/ai-dashboard.js`、`js/edu-studio.js`、`js/v23-ai.js`、`js/v23-collab.js`、`js/v23-datacenter.js`、`js/views-agreement.js`、`js/views-forum-pro.js`、`js/views-home.js`、`js/views-help.js`；全站 `?v=305`、缓存键 `yandan-v32.0-305`、零渐变、WCAG AA。
- **运维与测试**：新增 `tools/watchdog.py`、`tools/demo_ready.py`、`tools/安装开机自启与看门狗.bat`、`tools/演示前预检.py`、`tools/演示前预检.bat`；CI 升级为 `v31 full regression`，追加 v29 媒体审核联动 / v30 帖子治理 / v31 封闭论坛闭环 3 个隔离测试步骤；`tests/test_v22.py`、`tests/test_public.py` 断言同步 31.0 / `yandan-v32.0-305`，新增 `tests/test_v31_closed_loop.py`（82 项全链路闭环，隔离 DB / 临时端口）。运行与推广口径详见 `docs/v31-封闭论坛运行与推广说明.md`。

### v30 更新 · 帖子与数据管理台 + 配色坊深度增强

> 诉求：管理员要能在一个地方按区治理全校帖子且误删可恢复；配色坊要从简单取色工具升级为可离线完成「生成—校验—导出—分享」的专业工作台。

- **后端统一治理接口**（`server.py`）：新增 `POST /api/social/op`（`lock/unlock/delete/restore/pin/unpin`，统一返回 `{ok, kind, id, op, item, audit}`）、`GET /api/mod/trash`（legacy 帖子/回复 + social 话题/评论四类软删除项）、`GET /api/mod/overview`（分区帖数 / 锁定 / 删除 / 孤儿附件总览）、`POST /api/admin/cleanup`（默认 `dry_run=true` 只出清单；`false` 仅清理孤儿附件登记与超过 30 天的过期回收站项，**绝不删除 `share_files/` 物理文件，尤其音频**）；重写 `h_post_op` 补 `restore / unlock` 与统一返回；`_social_perm_gate` 对 `cmt_*` 强制检查所属话题 `locked`，锁定后绕过前端直调接口也返回 403。隔离测试 `tests/test_v30_moderation.py` 45 项全过。
- **管理台**（`js/views-mod.js`、`css/v29-mod.css`）：`#/leaderdesk` 顶部「帖子与数据管理」卡 → `#/mod`；三页签「帖子管理台 / 回收站 / 维护清理」，支持按讨论区、类型、状态筛选，删除均二次确认且为软删除可一键恢复；45 区讨论区卡片行尾提供管理员紧凑「锁定 / 删除」按钮；`#/admin` 维护备份区新增「维护清理（dry_run 预览）」快捷入口。
- **配色坊**（`js/views-colorlab.js` 36KB → 73KB、`css/colorlab-pro.css`）：纯前端、零外部请求、离线全功能；7 页签覆盖随机与锁色、36 扇区色轮 + 7 和声法则、5 角色整页实时预览、10 套策展灵感墙 + 标签筛选、WCAG 20 组对比度矩阵 + 红绿/蓝黄色盲模拟（Viénot / Brettel 矩阵）、50–950 色阶 + CSS/JSON/Tailwind/SVG/`.aco` 导出、作品 KV 保存与一键发到配色坊讨论区。
- **美学机械验证**：10 套策展色板均经 `palette_forge.py score/contrast/blind/slop` 校验——score **18–19/20**、CB-SAFETY ≥2/4、最小关键对比度 **4.64–5.35:1**、slop **CLEAN**、零渐变；`lint_page` **P0=0、P1=0**。
- **版本与测试**：全站 `?v=292`、缓存键 `yandan-v29.0-292`；`tests/test_v22.py` 两处断言同步；Playwright 实测见 `tests/_paoding_v29_playwright.py`、`tests/_paoding_v30_real.py`。

> 历史版本 **v26.1**：在 v22.0 融合版之上新增「附件中心」——单附件 ≤100MB、白名单含办公文档 / 音视频 / 压缩包、魔数校验防伪装、4MB 分片过隧道；38 个讨论区发帖均可带附件；家长可发帖、学生可上传；办公文档 / 音视频 / 外链一律人工审核；新增 `#/attachments` 后台（台账 / 审核 / 分类 / 清理 / 策略 / 统计）；整包备份（DB + 附件 + manifest）与定期清理。详见 `docs/v26-附件中心.md`。
>
> **v26.1 新增「德育与校园活动」** `#/moral`：十一类活动（升旗仪式 / 主题班会 / 文明礼仪 / 安全教育 / 心理健康 / 劳动教育 / 志愿服务 / 少先队活动 / 运动会 / 艺术节 / 研学实践），每条含主题、时间、地点、参与年级、活动介绍、照片视频附件、教育目标、活动总结、学生反馈；教师 / 校领导可发布，家长学生只读；图片自动放行、音视频人工审核；后台统计报表与 CSV 导出。详见 `docs/v26.1-德育与校园活动.md`。

面向中小学一体化的**教师智慧校园工作台**：把「备课—教研—课堂—作业—评价—校务—家校」放进同一个平台，
用一套**岗位分级权限**管住「谁能发、谁能看、能传多大附件」，让任课老师一天的工作清清楚楚，
让管理者看到可追溯的过程数据，让家长看到学校该公开的日常。

- 纯 Python 标准库 + SQLite，**零第三方依赖**，一台电脑就能跑
- 同一套代码三种形态：本机单机版 / 校内局域网共享版 / 公网发布版
- 论坛专业检索：SQLite **FTS5 trigram** 中文全文索引 + BM25 相关度 + 片段高亮 + 语法注入防护
- 6 档岗位权限组，**附件大小按岗位分级**，服务端强制校验，不是界面装饰
- v4.0：**手绘简笔画图标 + 手绘分隔符**、**真实重力物理**（粉笔屑 / 便签墙）、
  便签墙与帮助中心两个新页面，论坛补楼层号 · 引用回复 · 草稿自动保存
- v5.0：**消息中心**（站内提醒分类 / 分页 / 一键已读 / 点一条直跳帖子）、
  **版块订阅与「N 新」角标**、**附件在线预览**（图片 / PDF / 音视频 / 文本，支持拖进度条）、
  **@ 提及自动补全**；同时修掉「提醒文案露内部编号」「上传附件别人点不开」两个老问题
- v6.0：**数据导出与归档**（11 类记录 → CSV / A4 打印页，范围按岗位收紧、导出留痕），
  帖子 · 考勤 · 签到 · 投票 · 表现 · 互评 · 文档 · 资源 · 成员 · 留痕一次导齐
- v9–v10：**光影社区**（专业自绘播放器 / 倍速 / 画中画 / 波形 / 播放列表 / 迷你播放器 /
  表情回应 / 收藏），从「能看能评」升级为专业影音论坛
- v11.0：**nhj**（发帖 · 楼中楼 · 投票 · 表情回应 · 信任等级与徽章 · 私信 ·
  WebSocket/SSE/轮询三级实时推送）、**WorkBuddy 社区**独立入口、**办公中心**
  （Word / Excel / PPT 在线编辑与导出）、**教学百宝箱**（点名 · 计时 · 分组 ·
  口算 · 积分 · 转盘）、**我的成长**（徽章墙与贡献榜）
- v14.0：**简洁导航**（3 组 11 项，教学页面镶嵌进工作区）、**教学百宝箱 12 个工具**
  （新增投票 · 白板 · 闪卡 · 朗读 · 古诗 · 评语）、**家校实时同步**（家长端自动刷新）、
  **论坛相关话题推荐**（对标 Discourse suggested topics）
- v22.0：**v21.0 能力全部并入 v19.0 完整包** —— 校园生活五个新模块（班级评比 · 流动红旗 / 学生展评 /
  食堂菜谱 / 问卷调研（多题）/ 版权登记）、**离线二维码**（去掉外网接口）、**本地规则 AI 摘要与自动分类**、
  **古诗词飞花令 / 文本处理 / 图片加水印**四件新工具；配色统一为 v21.0「樱雾花漾」令牌并重排版面

### v25.3 论坛升级 · 发帖 / 回帖支持任意类型多附件（音频 / 视频 / 图片 / Office 文档 / 压缩包）

> 诉求：所有帖子都应该能带附件——音频、视频、图片、办公文档都行；回帖也能带；论坛要具备真正论坛的能力。

- **附件中心** `js/forum-attach.js`（`window.FA`）：发帖、回帖统一的多附件队列（每帖 / 每条回帖最多 9 个），支持多选、拖拽到弹窗、Ctrl+V 粘贴截图；逐项显示类型色标 / 文件名 / 大小 / 上传进度 / 失败原因，可移除；图片自动 OCR 并可一键把识别文字插入正文。
- **类型全覆盖**：图片（png/jpg/gif/webp/svg/heic…）、音频（mp3/m4a/wav/flac/aac/ogg）、视频（mp4/webm/mov/mkv）、文档（pdf/doc/docx/xls/xlsx/ppt/pptx/wps/txt/md/csv）、压缩包与其他任意文件；危险类型（html/js/exe/bat…）服务端继续拦截。
- **帖内渲染**：图片画廊（多图网格、点击看原图、图片文字识别可展开）、音频 / 视频内置播放器（支持 Range 拖动、下载）、文档卡片（类型角标 + 大小 + 打开 / 下载）；回帖同样按类型渲染。
- **数据与校验**：`post.attaches` / `comment.attaches = [{name,url,size,type,kind,ocrText?,ocrConf?,ocrAt?}]`，同时保留 `post.attach = attaches[0]` 兼容旧数据；`server.py` 新增 `_attach_list_ok()`（≤9 个、地址合法、大小不超硬顶），非作者不可改 `attaches`。
- **浏览与检索**：帖子卡片显示「附件 N」角标；工具栏新增「按附件看」筛选（全部 / 图片 / 音频 / 视频 / 文档）；搜索覆盖附件文件名与图片识别文字。
- **兼容小丹**：`js/xiaodan.js` 的「图片识别 → 去发帖」改为把原图 + OCR 结果送入附件队列（不再走旧的单图 OCR 框）。
- **验收**：单帖同时带 MP3 + MP4 + DOCX + PDF + 图片（5 附件）：队列正确、图片 OCR 154 字、发布成功；详情渲染 `img=1 / audio=1（duration 3s, readyState 4）/ video=1（readyState 4）/ 文档 2 张`；回帖带 MP3 正常；附件筛选命中正确；`tests/test_v22.py` 216 / 216、`tests/test_public.py` 20 / 20；详见 `docs/v25.3-论坛附件与多类型发帖.md`。

### v25.2 修复 · 公网隧道下大文件（音频 / 视频 / 课件）无法上传（HTTP 413）

> 现象：在光影社区上传 6–10MB 的 MP3，两条都提示「失败：上传失败（HTTP 413）」，但页面写着单文件上限 2048MB。

- 原因：本机直传正常（实测 7MB → 200），413 来自公网隧道（Tunnelmole）对**单次请求体约 5MB 的上限**（2/4/5MB 通过，6MB 起 413），不是工作台容量或权限限制。
- 修复：① 服务端新增 `POST /api/share/chunk?id=&i=&n=&name=&size=` 分片上传接口（`server.py` `_upload_share_chunk`）：第 0 片做权限 / 格式黑名单 / 单文件上限 / 岗位总配额 / 磁盘安全线校验，逐片追加到 `share_files/.part_<id>`，最后一片校验总大小后落盘并记入 `attach_log`，返回与直传一致的 `{ok,name,size,url}`；超 1 小时的残片自动清理；② 前端 `Net.upload()` / `Net.uploadXhr()`（`js/net.js`）对 **>3MB** 的文件自动切 3MB 一片顺序上传并汇总进度，直传遇到 413 也自动回退分片；所有上传入口（影音社区、帖子附件、资源库）统一受益。
- 实测：经公网隧道上传 6.7MB MP3（影音社区真实流程）与 7.3MB 音频均成功落盘，`Range` 请求返回 206，可在线播放；`tests/test_v22.py` 216 / 216、`tests/test_public.py` 20 / 20 保持通过。

### v25.0 更新 · 小丹多模态智能助教（图片识字 / 智能理解 / 豆包式语音聊天 / 发帖附件识字）

> 用户诉求：小丹要能看图识字、发帖附件能识别图里文字、智能识别、还能像豆包一样语音聊天，功能要强、要丰富。

- **图片识别 · 图片变文字**（AI 助教页 →「图片识别」）：拖入 / 选择 / Ctrl+V 粘贴 / 手机拍照 / 内置示例；OCR 引擎（Tesseract.js + 中英文语言包）部署在 `js/vendor/tesseract/`，**浏览器本地识别、离线可用、图片不出校**；识别文字可编辑，点「重新分析」重新判断。
- **智能理解**：自动判断图片类型（试卷 / 作文 / 通知 / 表格）、学科与年级，抽取题目；数学题分步解答（`ast` 自建解析器，不用 `eval`），作文给点评与修改建议，通知 / 表格给要点摘要，引用古诗与成语一并识别；结果可「发给小丹」继续追问或「去发帖」（去发帖会把识别用的本机原图一并带入帖子附件，原图 + OCR 文字随帖保存）。
- **豆包式语音聊天**（`js/xiaodan-voice.js`）：全屏语音面板，点一下说话、实时显示识别文字、语音朗读回答、随时打断、连续对话、语音回答开关，底部可打字；浏览器不支持识别时自动降级为打字 + 朗读。
- **发帖 / 回帖附件识字**：选择图片附件自动 OCR 填入「图片文字识别」框（可改、可插入正文、可删除重识别），随帖保存 `attach.ocrText`；帖子详情可展开原文并复制，全站搜索也能搜到图里的字。
- **新增文件**：`js/xiaodan.js`、`js/xiaodan-ocr.js`、`js/xiaodan-voice.js`、`css/v25.css`、`js/vendor/tesseract/*`、`assets/demo/ocr-demo-*.png`、`docs/v25-小丹多模态.md`；修改 `server.py`（`/api/ai/capabilities`、`/api/ai/vision/analyze`、`/api/ai/vision/history`、`/api/ai/chat`、`/api/ai/chat/clear` + 离线分析/解题引擎）、`js/views-ai.js`（页签、标题、使用说明）、`js/community.js`（发帖 OCR / 详情 / 搜索）、`js/ui.js`（新图标）、`index.html`。
- **测试**：`tests/test_v22.py` 216 / 216、`tests/test_public.py` 20 / 20 保持通过；`_shots/v25/qa_flow.py` 全链路（示例试卷识别 → 改字重算 → 发给小丹分步解答 → 语音飞花令 → 发帖附件识别 → 详情展开）无 JS 报错；`_shots/v25/qa_extra.py` 覆盖使用说明、通知示例、粘贴图片、去发帖预填、语音开关。

### v24.1 数据同步与三种上线方式（GitHub Pages 静态演示 / Render 动态部署 / 本机 + 公网隧道）

> 用户诉求：数据要同步；能在 GitHub 中访问；要一个可公网访问、数据可维护管理的地址。

**一、数据同步（本机为唯一数据源）**

- 数据库：`data/workbench.db`（SQLite，含 10 个账号、13 篇示范帖、166 条 KV、审核与日志）；`python build_full_package.py` 前会 `PRAGMA wal_checkpoint(TRUNCATE)` 并把最新库打进 `完整包.zip`；`build_github_package.py` 自动剔除 `data/*.db`、`data/admin_code.txt`、`backups/`、`share_files/`（密钥与数据不进仓库）。
- 本机与公网隧道访问的是**同一个库**：浏览器里注册、发帖、审核、改权限、上传附件都即时落库；后台「校务管理 → 维护备份」可一键备份 / 下载整库；「数据中台」可筛选 / 脱敏 / 导出 CSV·Excel·JSON。

> **已上线地址（v24.3）**
> - GitHub 仓库：https://github.com/yiliannamei/yandan-teaching-workbench
> - GitHub Pages（静态演示，自动降级本地演示模式）：https://yiliannamei.github.io/yandan-teaching-workbench/
> - Render 一键部署：仓库根目录已有 `render.yaml`，New → Blueprint 选该仓库即可
> - 本机公网隧道（动态论坛，含真实数据库）：https://cdc5hl-ip-111-202-248-77.tunnelmole.net

**二、GitHub 上传（三步，仓库已备好 CI）**

```bash
cd yandan-v22
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin master
```

- 仓库已含 `.github/workflows/ci.yml`（每次 push 自动跑 `python tests/test_v22.py` 216 项）、`Dockerfile`、`render.yaml`、`Procfile`、`.nojekyll`。
- **GitHub Pages（静态演示）**：仓库 Settings → Pages → Source 选 `master` / `root` → 得到 `https://<用户名>.github.io/<仓库名>/`。GitHub Pages 只能托管静态文件，没有 Python 后端时前端会自动降级为**浏览器本地演示模式**（数据存在浏览器 localStorage，可浏览全部页面、演示数据、AI 工具与角色矩阵，但注册 / 发帖不落服务器库）。
- **动态论坛（完整后端 + SQLite）**：GitHub Pages 跑不了 `server.py`，需要能运行 Python 的托管：
  - **Render 一键部署**：New → Blueprint → 选该仓库（读取 `render.yaml`，启动命令 `python server.py`，自动注入 `PORT`）；或 New → Web Service，Build `python -m py_compile server.py`，Start `python server.py`。
  - **Railway / Zeabur / Fly.io**：直接用 `Procfile` 或 `Dockerfile`（`CMD ["python", "server.py"]`，监听 `0.0.0.0:$PORT`）。
  - 注意：Render 免费实例磁盘是临时的，重启 / 重新部署会回到仓库状态（仓库不含数据库）——请定期在后台「维护备份」下载备份；要长期保存数据请挂持久盘，或改用本机 + 隧道 / 云服务器。
- **本机 + 公网隧道（当前即用）**：`python 公网访问.py --port 5173`（或双击 `公网访问.bat`），当前地址写入 `data/公网地址.txt` 与左侧栏「公网地址」；Tunnelmole 会话内地址不换，重启会换新地址；固定地址需自备 Cloudflare 命名隧道 / ngrok token（见《公网访问说明.html》）。

**四、GitHub 上能不能直接跑这个动态论坛？**

| 方式 | 能跑动态论坛吗 | 说明 |
|---|---|---|
| GitHub 代码仓库（只存放代码） | ❌ 不执行 | 仓库只存源码，不会运行 `server.py`，也没有数据库进程 |
| GitHub Pages | ❌ 只能静态 | 没有 Python 后端与写接口；本项目前端探测不到 `api/ping` 会自动降级为**浏览器本地演示模式**（可看全部页面与演示数据，不能多人共享发帖） |
| **GitHub Codespaces**（仓库页 Code → Codespaces） | ✅ 临时运行 | 仓库已带 `.devcontainer/devcontainer.json`：打开后自动执行 `python server.py`，在 Ports 面板把 5173 端口设为 **Public** 即得临时公网地址；**停止 / 休眠 Codespace 即失效**，适合演示试玩，不适合长期论坛 |
| **Render**（连接 GitHub 仓库） | ✅ 正式运行 | New → Blueprint（读取 `render.yaml`）或 Web Service：Build `python -m py_compile server.py`，Start `python server.py`，固定 `https://xxx.onrender.com`；`ADMIN_CODE` 在控制台填写（不填则首次启动随机生成并打印在日志）；免费实例磁盘临时，重启回仓库初始状态，需定期在后台下载备份或挂持久盘 |
| **Railway / Zeabur / Fly.io / 云服务器** | ✅ 正式运行 | 用 `Procfile` 或 `Dockerfile`；云服务器可挂载磁盘长期保存 `data/workbench.db` 与附件 |
| **本机 + 公网隧道**（当前即用） | ✅ 即用 | 本机 `python server.py` + `python 公网访问.py --port 5173`；公网与本地共用同一 SQLite 库，数据即时落库；本机关机 / 隧道重启后地址失效 |

> 结论：**动态论坛（注册 / 登录 / 发帖 / 回帖 / 审核 / 后台数据管理）需要 Python 进程 + SQLite，GitHub 仓库本身和 GitHub Pages 都不执行后端**；正确姿势是「源码放 GitHub → 用 Render / Railway / 云服务器从 GitHub 部署运行」，或「GitHub Codespaces 临时运行演示」，或「本机运行 + 隧道公网访问」。
>
> 云平台首次启动是空库：自动创建管理员 `管理员 / <ADMIN_CODE 或日志里的管理口令>` 与 1 篇欢迎帖；要带示范数据上线，可在本机用完整包生成备份，再在线上后台「维护备份 → 恢复」导入（或直接部署云服务器并拷贝本机 `data/workbench.db`）。

**三、数据维护入口（管理员登录后）**

| 需求 | 入口 |
|---|---|
| 审核待审帖 / 评论 / 影音，退回填原因，下架 / 置顶 / 加精 / 删除 | 校园管理 → 审核中心 `#/modqueue`「待审内容」 |
| **v30/v31 帖子统一治理：按区筛选、锁定/解锁/置顶/删除/恢复、回收站、dry_run 维护清理、zone 归属补齐** | 管理驾驶舱 `#/leaderdesk` 顶部「帖子与数据管理」卡 → `#/mod`；45 区卡片行尾紧凑「锁定/删除」；`POST /api/mod/backfill-zones` 默认 dry_run、仅管理员、写 audit |
| 筛选 / 脱敏 / 导出数据（CSV·Excel·JSON·打印） | 校园管理 → 数据中台 `#/datacenter` |
| 账号角色、岗位权限组、能力矩阵 | 校园管理 → 用户与权限 / 角色与权限 `#/roles` |
| 整库备份 / 下载 / 恢复、自动备份（每 6 小时） | 校务管理 → 维护备份 |
| 审核策略（先审后发 / 先发后审 / 信誉阈值） | 审核中心 → 策略卡（仅超级管理员可改） |

### v24.0 更新 · 九类角色 × 先审后发审核流 × 审核中心（待审队列 / 审核策略 / 全量操作日志）

> 用户诉求：系统需要设置超级管理员 / 学校管理员 / 学校领导 / 教委领导 / 教师 / 家长 / 学生 / 技术爱好者 / 访客九类角色；所有用户发布的帖子、图片、视频、音频、文档、评论、回复、投票、工具链接和附件默认进入待审核；审核流程 7 条（提交 → 学校管理员或栏目负责人审核 → 通过公开 → 不通过填写原因退回 → 已发布可编辑 / 下架 / 置顶 / 加精 / 归档 / 删除 → 评论先审后发或按信誉自动放行 → 所有审核 / 删除 / 置顶 / 编辑 / 权限变更 / 文件下载写操作日志）。

**一、九类角色与默认能力矩阵**（`server.py` `ROLES` / `ROLE_CN` / `ROLE_DESC` / `ROLE_ALIAS` / `DEFAULT_PERMS` / `PERM_GROUPS` / `ROLE_GROUP`；`GET /api/roles`；左侧「校园管理 → 角色与权限」`#/roles` 可视化）

| 角色 | 键 | 岗位组 | 发帖 | 回帖 | 上传 | 协作 | 下载 | 检索 | 审核策略 |
|---|---|---|---|---|---|---|---|---|---|
| 超级管理员 | `admin` | `forum_admin` | 1 | 1 | 1 | 1 | 1 | 1 | 免审直接发布；唯一可改审核策略 / 版块权限矩阵 |
| 学校管理员 | `schooladmin` | `school_admin` | 1 | 1 | 1 | 1 | 1 | 1 | 免审直接发布；审核队列 / 用户与栏目管理（不可动 admin / schooladmin / leader / bureau 账号） |
| 学校领导 | `leader` | `grade_leader` | 1 | 1 | 1 | 1 | 1 | 1 | 先发后审 / 信誉自动放行；可看全校统计与发布通知批示 |
| 教委领导 | `bureau` | `bureau_view` | 0 | 0 | 0 | 0 | 1 | 1 | 默认只读，不直接修改学校内部数据；提交内容一律先审 |
| 教师 | `teacher` | `subject_teacher` | 1 | 1 | 1 | 1 | 1 | 1 | 先发后审 / 信誉自动放行 |
| 技术爱好者 | `tech` | `subject_teacher` | 1 | 1 | 1 | 1 | 1 | 1 | 先发后审 / 信誉自动放行；仅可在锅巴 / 电脑技术 / 配色坊等技术栏目发帖 |
| 家长 | `family` | `family_member` | 0 | 1 | 1 | 0 | 1 | 0 | 先发后审 / 信誉自动放行 |
| 学生 | `student` | `student` | 0 | 1 | 0 | 0 | 1 | 0 | 一律先审后发；**不允许自行注册**（须管理口令创建） |
| 访客 | `guest` | `guest` | 0 | 0 | 0 | 0 | 0 | 0 | 只读，仅看公开新闻 / 活动 / 资源 / 工具说明 |

- 角色别名归一化：`superadmin / root → admin`、`parent → family`、`visitor → guest`、`technician → tech` 及中文别名；
- 注册限制：`student` 与 `admin / schooladmin / leader / bureau` 必须携带管理口令（`data/admin_code.txt`），否则 403；`teacher / tech / family / guest` 可自助注册；同 IP 10 分钟最多注册 5 个；
- 岗位权限组 6 → 10：新增 `school_admin`（校务管理，附件 1024 MB）、`bureau_view`（教委督导只读，仅 download/search）、`family_member`（家长，附件 64 MB）、`student`（学生，附件 32 MB），`guest` 更名「访客」六项全 0；
- 服务端强制校验：`POST /api/kv` 社区新帖需 `can(me,"post")`、新评论需 `can(me,"reply")`（访客 / 学生发帖 403）；`tech` 限技术类栏目；旧版 `/api/posts` 发帖回帖需 `post / reply` 能力，未登录访客回帖 403（**访客策略由「可匿名回帖」改为默认只读，超级管理员可在后台权限矩阵调整**）。

**二、审核流程 7 条落点**

1. **提交即待审**：`_mod_stamp_post` / `_mod_stamp_comments` / `_mod_stamp_media`、`h_post_new`、`h_post_reply`、`h_share_push` 统一打 `pending`（覆盖帖子 / 图片 / 视频 / 音频 / 文档 / 评论 / 回复 / 投票 / 工具链接 / 附件 / 旧版帖与回复）；
2. **学校管理员或栏目负责人审核**：左侧「校园管理 → 审核中心」`#/modqueue` →「待审内容」标签页（策略卡 + 类型筛选 chips + 待审条目）；接口 `GET /api/mod/queue` 仅 `admin / schooladmin` 可读（教师 / 领导 / 访客 403）；
3. **通过后公开**：`POST /api/mod/act` `op=approve` → `status=approved`，读取端过滤解除；
4. **不通过填原因退回**：`op=reject` 必填 `reason`（空原因 400「退回修改必须填写原因」），作者端社区卡片显示「已退回：原因」；
5. **已发布可编辑 / 下架 / 置顶 / 加精 / 归档 / 删除**：`op=edit / takedown / pin / unpin / essence / archive / delete / restore`，`h_mod_act` 统一处理 6 类内容；
6. **评论先审后发 / 信誉自动放行**：审核策略 `modpolicy`（`config` 表）—— `posts` / `comments` 各可选 `pre`（先审后发，默认）或 `post`（先发后审），`autoPass` 信誉阈值默认 3（已通过帖子 + 评论数）；admin / schooladmin 免审，guest / bureau / student 不免审；
7. **全量操作日志**：审核（`审核:通过 / 退回 / 下架 / 置顶 / 加精 / 归档 / 删除 / 编辑`）、删除、置顶、编辑、权限变更、改审核策略、文件下载（`下载文件`）全部写入 `audit` 表，并站内通知作者（`kind=mod`）。

**三、读取端过滤**：社区 / 影音 KV 由 `_mod_filter_social` / `_mod_filter_media` 过滤（`pending / rejected / taken_down / archived` 仅审核人与作者可见）；旧版 `/api/posts` 列表与详情仅返回 `approved` 或本人内容，回复列表按角色过滤；`/api/share` 非管理员只返回 `approved` 或本人提交。

**四、新增接口**

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| GET | `/api/roles` | 公开 | 九类角色（键 / 中文名 / 说明 / 岗位组 / 六项能力）+ 当前审核策略 |
| GET | `/api/mod/queue` | admin / schooladmin | 待审队列（帖子 / 评论 / 影音 / 旧版帖与回复 / 共享工具）+ 计数 + 策略 |
| POST | `/api/mod/act` | admin / schooladmin | 审核动作：approve / reject（必填原因）/ takedown / restore / pin / unpin / essence / archive / delete / edit |
| GET | `/api/mod/policy` | 登录的 admin / schooladmin / leader / teacher | 读审核策略 |
| POST | `/api/mod/policy` | admin | 改审核策略（写审计「改审核策略」） |

**五、数据库与文件**：`posts` / `replies` 新增 `mod_status`、`mod_reason`；`share_items` 新增 `mod_status`；`config` 新增 `modpolicy`（`_migrate` 自动迁移，旧库平滑升级）。新增 `js/v23-roles.js`（审核中心 `MOD23` + 九类角色矩阵）、`docs/v24-角色与审核.md`；修改 `server.py`、`js/net.js`（注册弹窗 9 角色 / 角色标签）、`js/identity.js`（教委领导只读身份）、`js/community.js`（待审 / 退回 / 下架徽标）、`js/views-gov.js`（待审内容标签页）、`index.html`、`css/v23.css`。

- 测试：`tests/test_v22.py` 新增 14 项静态 + 41 项运行回归（9g），**216 / 216 通过**；`_shots/qa_v24.py` 无头浏览器巡检 **30 / 30 通过**；`_shots/qa_v23.py` 37 / 37、`_shots/audit_discuss.py` 80 / 80 保持通过；`tests/test_public.py` 已适配「访客默认只读」。
- 文档：`docs/v24-角色与审核.md`（角色矩阵 / 权限组 / 审核流程 / 日志范围 / 接口一览 / 前端入口 / 验收）；`docs/v23-架构设计.md` 增补第 12 节。

### v23.0 更新 · 樱雾·青瓷配色 × 弹力物理动效 × AI 工作台（22 工具）× 协作文档中心 × 数据中台 × 论坛增强

> 用户诉求：配色要专业审美；论坛动效要有弹力物理感；对比优秀论坛补齐差距并跑通发帖回帖；AI 要覆盖各科教师与家长；支持教师学电脑技术、课件小工具、Photoshop 与配色设计、合规音视频；先给功能架构 / 角色权限矩阵 / 数据库 / 页面结构 / 存储 / 审核 / 备份 / 报表 / 分阶段计划，再给可本地运行的代码；支持多人协作文档与统一数据管理。

**一、专业配色体系（`css/v23.css` 最后加载，全量令牌重定义，WCAG 2.1 实算）**

| 角色 | 令牌 | 色值 | 白底对比度 | 用途 |
|---|---|---|---|---|
| 底色 | `--bg` | `#FAF6F3` | — | 暖纸底（径向渐变叠加，避免纯白刺眼） |
| 主色 | `--primary` | `#A83B63` | 6.05 : 1（AA） | 主按钮、选中态、品牌强调 |
| 深主 | `--primary-d` | `#8C2E50` | 8.01 : 1（AAA） | 标题强调、hover、深色描边 |
| 青瓷 | `--teal` | `#0E5E6E` | 7.38 : 1（AAA） | 信息、链接、次要强调（与主色冷暖平衡） |
| 金 | `--gold` | `#8A5A12` | 5.91 : 1（AA） | 徽章、提醒、装饰线 |
| 成功 | `--ok` | `#1B6B52` | 6.42 : 1（AA） | 通过、已保存、已发布 |
| 危险 | `--bad` | `#B3261E` | 6.54 : 1（AA） | 删除、驳回、错误 |
| 正文 | `--ink` | `#221A20` | 15.8 : 1（AAA） | 正文 |
| 次要 | `--ink2` | `#5B4A56` | 7.64 : 1（AAA） | 说明、辅助 |
| 弱化 | `--ink3` | `#7C6A76` | 4.67 : 1（AA） | 占位、时间戳 |
| AI 语义 | `--ai` | `#5B4FA8` | 6.3 : 1（AA） | AI 功能统一识别色 |

- 60-30-10 角色分配：60% 暖纸底与白面、30% 正文与分隔、10% 主色 + 青瓷 + 金点缀；主色不再大面积铺底，避免「一眼 AI 紫蓝渐变」
- 深色模式 `html[data-theme="dark"]` 同步重算：底 `#1D171C`、面 `#261E24`、正文 `#F3E8EE`、主 `#F0A9C2`、AI `#8ED3DF`、成功 `#A9E0CF`、金 `#F3C46B`
- 统一 `.card / .btn / input / select / textarea / :focus-visible / .side / .topbar / .nav-item` 圆角、描边、阴影与焦点环；新增通用 `.v23-chip / .v23-kbd / .v23-sec / .v23-empty`

**二、弹力物理动效引擎（`js/v23-spring.js`，`window.Spring23`）**

- 真弹簧积分而非缓动曲线：每帧 `a = (-k·dx - c·v) / m; v += a·dt; cur += v·dt`，默认 `k=0.16 / c=0.78 / m=1`（与 CSS `--sp-stiff / --sp-damp` 一致），自然出现过冲与回弹
- API：`Spring23.to(el, target, opt)`、`enter / pop / shake / flip / mount / reveal / reduced / config`
- 全局微交互：点击涟漪 `.s23-ripple`、指针按压缩放、`.btn.primary` 磁吸、`.aw-tool / .dc-stat / .card` 指针高光与轻倾斜、`IntersectionObserver` 驱动 `.s23-reveal` 逐块弹入、`App.render` 后前 10 个卡片错峰弹入（34ms 递增）
- 只动 `transform / opacity`，不触发布局重排；`prefers-reduced-motion` 全部降级为静态

**三、AI 工作台（`js/v23-ai.js`，`Views.aiwork`，左侧「教学教研 → AI 工作台」，路由 `#aiwork`）**

22 个本地规则 AI 工具（离线可用、无需外部 Key），按 5 组归类，表单填写即出结构化结果（可复制 / 打印 / 重跑 / 历史记录 `twb_aiwork_hist_v1` 最多 20 条，`Ctrl/⌘+Enter` 生成）：

| 分组 | 工具 |
|---|---|
| 教学（6） | 教案生成 · 分层作业 · 试卷命题/双向细目表 · 课件大纲 · 课堂提问设计（布鲁姆六层）· 跨学科项目 |
| 育人（4） | 五育评语（联动古诗词库配诗句）· 家长沟通话术（8 场景 × 4 家长类型）· 主题班会 · 学生谈话提纲（4 性格） |
| 家校（3） | 通知撰写 · 家长会方案 · 学期成长报告 |
| 成长（5） | 听课记录与评课 · 教研总结 · 学习/复习计划 · 成绩分析建议 · AI 提问优化 |
| 创意（4） | 配色方案生成（5 情绪色板 + WCAG 对比度 + 可复制 CSS 变量）· Photoshop 操作助手（7 类任务）· 音视频合规检查 · 活动方案 |

**四、协作文档中心（`js/v23-collab.js`，`Views.collabdocs`，左侧「校园管理 → 协作文档」，路由 `#collabdocs`）**

- 5 种文档：Word 文档（contenteditable 富文本）· 表格（可增删行列的单元格表）· 演示（幻灯片列表 + 备注）· 文本 · Markdown
- 12 个模板：空白 · 教案 · 听课记录 · 教研总结 · 家长会方案 · 活动方案 · 请假单（表）· 学生评价表（表）· 会议纪要 · Markdown · 演示文稿 · 值班安排（表）
- 多人协作：4 秒心跳（`ns=v23p`，15 秒过期）显示在线成员头像与当前光标段落；每 5 轮心跳拉取远端更新，`rev` 递增 + 3 秒防抖自动保存 + `beforeunload` 兜底
- 版本：每次保存快照，保留最近 20 版；查看、与当前对比（LCS 行级 `.add / .del / .same` 差异）、一键恢复
- 评论批注（可解决 / 删除）、任务分配（指派给成员、可勾完成）、修订建议
- 权限：查看（全员 / 组内 / 私有）、编辑（全员 / 教师 / 仅创建者）、评论、下载、打印；共享组支持「语文组,五年级组」这类教师组 / 教研组 / 年级组 / 班级组合
- 导出 CSV / TXT / MD、打印；服务器模式写 `/api/kv?ns=v23`（键 `doc_<id>`），单机模式回落 `localStorage: twb_v23_collab_v1`

**五、数据中台（`js/v23-datacenter.js`，`Views.datacenter`，左侧「校园管理 → 数据中台」，路由 `#datacenter`）**

- 聚合 7 类数据：帖子 · 评论 · 影音 · 文档 · 论坛帖 · 资源 · 校园（并行读取 `kv ns=social/multimedia/v23/v22`、`/api/posts`、`/api/share`、`/api/v22`）
- 筛选：类型 / 时间范围（7·30·90 天）/ 作者 / 栏目 / 审核状态 / 关键词 / 文件类型；表格最多展示 300 行
- 脱敏开关：一键把手机号、身份证号、银行卡号替换为 `138****1234` 形式（正则实算），配合访问控制
- 导出：CSV（Excel 可开）· Excel（`.xls` HTML 表）· JSON · 打印（PDF）
- 4 个标签：数据表 / 统计报表（按类型、近 14 天活跃、Top 作者、待审、重复、大文件、总占用）/ 内容体检（待审、重复、超大、敏感）/ 审计说明

**六、论坛增强（`js/v23-forum.js`，`window.FM23`，对标 Discourse / Flarum 补齐差距）**

- 键盘快捷键：`?` 帮助、`/` 聚焦搜索、`n` 发新帖、`j / k` 上下选帖、`Enter` 打开（capture 阶段拦截，避免与全局快捷键冲突）
- AI 一句话摘要（帖子详情 `.fm-summary`：一句话 / 最佳答案 / 回帖要点 / 还没解决的疑问，本地抽取，按钮注入带 `data-fm-btn` 防重复）
- 详情阅读进度条 `.fm-progress`、草稿自动保存提示 `.fm-draft`、排序条 `.fm-sort` 与结果计数 `.fm-count`
- PWA：`manifest.webmanifest` + `icon.svg` + `sw.js`（缓存 `yandan-v23.0`；`/api/*` 不缓存；导航网络优先回落 `index.html`；静态 stale-while-revalidate），可「添加到主屏幕」
- 服务端 `server.py`：`KV_NS` 增 `v23 / v23p`，静态白名单放行 `/sw.js`、`/manifest.webmanifest`、`/icon.svg`

**七、功能架构（分层）**

```
表现层   index.html + css/v15·wucai·blush·v22·v23.css + 40 个 js 模块（Views.* / Actions{}）
路由层   js/app.js  NAV 38 项（6 组）→ App.go(route) / App.render()，被 net-plus / v23-spring / v23-forum 依次包装
业务层   教学教研（学科 AI 15 科 · 古诗词 · AI 工作台 · 资源 · 题库）· 德育成长（班级评比 · 学生展评 · 问卷）
         校园管理（协作文档 · 数据中台 · 办公 · 排课 · 后勤）· 家校（家长会 · 食堂 · 通知）· 社区（论坛 · 讨论区）
数据层   SQLite workbench.db：kv(ns,k,v,ts) 通用文档库 + users / posts / comments / files / audit 等表
         KV 命名空间：social（帖子/评论/投票）· multimedia（影音）· v22（校园日常）· v23（协作文档）· v23p（在线状态）
存储层   data/share_files/ 本地附件目录（按日期分片）→ 可平滑迁移对象存储（接口收敛在 /api/share）
接入层   server.py（ThreadingHTTPServer + 标准库）· 公网访问.py（Cloudflare 命名隧道 / ngrok / tunnelmole）
```

**八、角色权限矩阵（服务端强制校验，非界面装饰）**

| 能力 | 管理员 admin | 教师 teacher | 学生 student | 家长 family | 访客 guest |
|---|---|---|---|---|---|
| 浏览全部页面 / 讨论区 | ✔ | ✔ | ✔ | ✔ | ✔（只读） |
| 发帖 / 回帖 | ✔ | ✔ | ✔ | ✔ | ✘ |
| 上传附件 | ✔ 不限 | ✔ 按岗位上限 | ✔ 小附件 | ✔ 图片 | ✘ |
| 班级评比登记 | ✔ | ✔ | ✘ | ✘ | ✘ |
| 删除他人内容 / 审核 | ✔ | 仅本人 | ✘ | ✘ | ✘ |
| 协作文档创建 / 编辑 | ✔ | ✔ | 按权限 | 按权限 | 仅查看公开 |
| 文档版本恢复 / 权限设置 | ✔ | 仅本人创建 | ✘ | ✘ | ✘ |
| AI 工作台 / AI 助教 | ✔ | ✔ | ✔ | ✔ | 试问 |
| 数据中台导出 / 脱敏 | ✔ | 可看不可导 | ✘ | ✘ | ✘ |
| 备份 / 恢复 / 迁移 | ✔ | ✘ | ✘ | ✘ | ✘ |

**九、数据库设计（SQLite `data/workbench.db`）**

- `kv(ns TEXT, k TEXT, v TEXT, ts REAL, PRIMARY KEY(ns,k))`：通用文档库（值 JSON，单值 ≤ 200000 字节，写需登录）
  - `ns=social`：`post_<id>` / `cmt_<postid>`（数组）/ `poll_<id>` / `best_<id>`
  - `ns=multimedia`：影音条目；`ns=v22`：rank / showcase / menu / survey / copyright 等
  - `ns=v23`：`doc_<id>`（协作文档含 versions / comments / tasks / perm）；`ns=v23p`：`p_<docid>_<name>`（在线心跳，15 秒过期）
- 关系表：`users(id,name,pwd_hash,role,subject,cls,created_at)`、`posts`、`comments`、`files`、`audit_log`、`backups`（列表仅管理员可读）
- 索引：FTS5 trigram 中文全文索引 + BM25 相关度；`kv(ns)` 前缀检索
- 迁移：`python server.py --migrate` 幂等建表；`sqlite3` 备份采用 `VACUUM INTO` 在线热备

**十、页面结构（NAV 38 项，6 组）**

教学教研（总览 · 学科工具 15 科 · 古诗词 · AI 工作台 · 教学工具 · 资源 · 教研）· 德育成长（班级评比 · 学生展评 · 问卷 · 成长）· 校园管理（协作文档 · 数据中台 · 办公 · 校务 · 后勤）· 家校（家长 · 食堂 · 通知）· 社区（论坛 · 全站讨论区 38 区）· 系统（管理 · 备份 · 帮助 · 搜索 · 我的）

**十一、文件存储方案**

- 本地：`data/share_files/<YYYYMM>/<id>_<safe_name>`，附件元数据入 `kv ns=share`；上传校验扩展名白名单 + 大小上限（按角色）
- 迁移对象存储：读写收敛在 `/api/share`（GET 列表 / POST 上传 / DELETE），替换存储适配层即可切换 S3 / COS / OSS；前端 URL 不变
- 图片压缩 / 缩略图：前端 Canvas 压缩后上传；视频转码作为可选外部工具（ffmpeg）后置处理，不阻塞主流程
- 去重：按内容 SHA-256 前 16 位建 `files.hash` 索引，重复上传直接复用已有地址；存储统计由数据中台「统计报表」汇总

**十二、审核流程**

发帖 / 回帖 → AI 本地自动分类（`/api/ai/classify`）→ 命中敏感词或待审关键词进入 `modqueue`（待审队列）→ 版主 / 管理员通过或驳回（留审计日志）→ 发布到对应版块 / 讨论区；协作文档的评论与任务由文档拥有者或管理员处理；AI 助教回答经 `/api/ai/qas/<id>/review` 审核后才公开。

**十三、数据备份方案**

- 自动：`server.py` 启动时 + 每日首次请求触发 `VACUUM INTO data/backups/workbench-<日期>.db`，保留最近 14 份
- 手动：管理员「备份」页一键备份 / 下载 / 恢复（恢复前先自动备份当前库）；备份列表仅管理员可读（未登录 403）
- 迁移：整库文件拷贝 + `data/share_files/` 目录；`build_*.py` 打包时自动 `wal_checkpoint(TRUNCATE)` 输出干净快照
- 校验：每次备份后 `PRAGMA integrity_check`

**十四、统计报表方案**

数据中台「统计报表」：总量按类型分布、近 14 天每日活跃、Top 作者、待审数量、重复文件、超大文件、存储占用；支持按时间 / 作者 / 栏目筛选后导出 CSV / Excel / JSON / 打印 PDF；首页与工作台卡片复用同一统计口径。

**十五、分阶段开发计划**

| 阶段 | 内容 | 状态 |
|---|---|---|
| 一期 | 配色令牌 + 弹力动效 + 论坛增强 + PWA | ✅ v23.0 已完成 |
| 二期 | AI 工作台 22 工具 + 协作文档中心 + 数据中台 | ✅ v23.0 已完成 |
| 三期 | 真实对象存储 / 视频转码 / 外部大模型接入（可配置） | 规划中 |
| 四期 | 移动端 App 壳（PWA 已具备条件）/ 区级多校联邦 | 规划中 |

**十六、文件清单（v23.0 新增 / 修改）**

- 新增：`css/v23.css`、`js/v23-spring.js`、`js/v23-ai.js`、`js/v23-collab.js`、`js/v23-datacenter.js`、`js/v23-forum.js`、`manifest.webmanifest`、`icon.svg`、`sw.js`、`docs/v23-架构设计.md`
- 修改：`index.html`（v23.css 与 6 个脚本）、`js/app.js`（NAV 3 项）、`js/discuss.js`（ZONES 3 项 → 38 区 / 80 路由）、`server.py`（KV_NS v23/v23p、PWA 白名单）
- 测试：`tests/test_v22.py` 适配 38 / 80 口径并新增 v23 静态 + 运行回归；`_shots/qa_v23.py` 无头浏览器巡检 37 / 37 通过

### v22.5 更新 · 古诗词 · 成语 AI（173 首诗词 · 208 条成语 · 35 类场景）+ 中小学全学科在线 AI 工具（15 学科）

> 用户反馈：朗朗上口的成语用词与关键古诗词使用说明没有入口；需要「什么场景用什么古诗词」的大量 AI 应用；中小学一体化学校各学科都要有本学科在线 AI 与工具。

**一、新页面「古诗词 · 成语」（左侧「教学教研 → 古诗词 · 成语」，路由 `#poetry`）**

- 三个数据文件：`js/poetry-poems.js`（**173 首**，小学必背 + 初中诗词 / 文言，每首含 题目 / 作者 / 朝代 / 学段 / 诗句 / **白话译文** / **场景标签** / **怎么用**）、
  `js/poetry-idioms.js`（**208 条**成语，含 拼音 / 释义 / 场景 / 例句 / 近义 / 反义 / 易错·出处）、`js/views-poetry.js`（页面与匹配引擎）
- **白话文 → 诗句 / 成语 AI**（页面顶部 `.pt-ai` 卡片）：直接输入一句白话（如「今晚月亮真圆，想家了」「马上毕业了舍不得老师」「孩子这次进步很大」），
  选「都要 / 只要诗句 / 只要成语」三种模式，返回「AI 理解」+ 推荐诗句（原句高亮、白话译文、场景、怎么用、复制 / 朗读 / 收藏）+ 推荐成语（拼音、释义、例句、近义反义）
- **9 种文体应用示例**：评语 / 毕业寄语 / 作文开头 / 作文结尾 / 升旗发言 / 家长会 / 主题班会 / 课堂开场 / 祝福语，一键切换文体重写示例，可复制、可朗读
- **35 类场景速查**：课堂 · 读书 · 校园 · 思乡 · 亲情 · 友情 · 送别 · 春天 · 夏天 · 秋天 · 冬天 · 山水 · 田园 · 边塞 · 明月 · 哲理 · 励志 · 爱国 · 节日 · 童年 · 惜时 · 感恩 · 乐观 · 安静 · 作文 · 评语 · 升旗 · 毕业 · 家长会 · 班会 · 祝福 · 劳动 · 科学 · 运动 · 通用；
  点场景即出该场景诗词与成语；「使用说明」弹窗内含三步用法与 12 行场景速查表
- **诗词库 / 成语库 / 我的摘抄** 三个标签：关键词搜索（标题 / 作者 / 诗句 / 白话 / 释义）、学段筛选（全部 / 小学 / 初中）、
  **成语接龙**（末字接首字，可自动接一条）、收藏与最近查询（`localStorage: twb_poetry_fav_v1`）、一键复制、中文朗读（`speechSynthesis` zh-CN）
- **全站讨论区**：`js/discuss.js` 新增 `poetry` 区（顶层页 35 个），发帖 / 回帖走同一套 `social` 数据

**二、教学工具扩至 15 个学科（每个学科都有本学科在线 AI + 随堂小工具）**

- 新增 `js/subject-ai.js`（`window.SJX`，15 科 AI 规则 + 通用渲染 + 10 个小工具），`js/views-subject.js` 改造为 15 个标签 + 学段筛选（全部 / 小学 / 初中 / 九年一贯）
- 学科清单：语文 · 数学 · 英语 · 科学 · 道德与法治 · 美术 · 音乐 · 体育与健康 · 劳动 · 信息技术（以上小学—初中）+ 物理 · 化学 · 生物学 · 历史 · 地理（初中）
- **每科在线 AI**（输入问题即得结构化答案，全部本地规则运算，离线可用）：
  语文（作文点评：亮点 / 建议 / 升格示例，自动配诗句成语；阅读题给答题支架）· 数学（直接算算式；行程 / 价格 / 面积 / 分数百分数 / 方程 / 统计 / 直角三角形 / 立体图形 / 因数倍数 9 类应用题给思路步骤）·
  英语（中文场景给 5 类常用句型；英文句子纠错 a/an、I am、三单、标点）· 道德与法治（10 个主题要点）· 科学（10 个主题探究框架 + 记录表 + 安全提示）·
  美术（作品点评）· 音乐（简谱数字转唱名、拍号建议、合唱队形）· 体育（心率区间表 + 热身 / 主体 / 放松三段）· 劳动（5 类任务单：目标 / 材料 / 步骤 / 安全 / 评价量表）·
  信息技术（8 个概念解释 + 任务拆解伪代码）· 物理（12 个考点公式与步骤）· 化学（8 个常见反应 + 26 种元素）· 生物学（9 个主题要点口诀）·
  历史（15 个事件 + 14 个朝代时间轴）· 地理（7 个考点 + 34 个省级简称省会）
- **随堂小工具**：口算生成器（可出题 / 看答案）· 速度单位换算 · 节拍器（Web Audio，可开关）· 随机分组 · 安全自查清单（`localStorage: twb_sj_chk_v1`）· 各科速查卡（易错读音 / 公式 / 元素化学式 / 省级简称等）
- 样式：`css/v22.css` 第 13 节新增 `.pt-*`、`.sj-stages/.sj-stage/.sj-stage-tag`、`.sj-ai-*`、`.sj-calc-*`、`.sj-notes`，含深色模式与 900px / 720px 两档移动端适配
- 测试：`tests/test_v22.py` 新增 12 项静态 + 6 项运行回归（9e），**134 / 134 通过**；`_shots/qa_poetry_subject.py` 无头浏览器巡检 **39 / 39 通过**；
  讨论区覆盖 35 个顶层页，全站 77 个可访问路由（77 / 77）

### v22.4 更新 · AI 助教使用说明 · 使用证据导读 · 固定地址支持（Cloudflare 命名隧道 / ngrok）

> 用户反馈：AI 助教「没有入口和说明」、使用证据页「不明白怎么用」、隧道地址会变、要求发布应用并出说明文件。

- **AI 助教入口与说明**：顶栏右侧新增「✨ 问小丹」按钮（任何页面都能点）；AI 页标题下新增「使用说明」按钮与「第一次用？三步搞定」引导条；
  新增《AI 助教 · 小丹 使用说明》弹窗（三个入口 / 三步用法 / 能问什么 / 不能问什么 / 登录与不登录区别 / 教师审核台 / 管理员开关）；
  首页 AI 入口条加「使用说明」按钮
- **使用证据页导读**：页首新增「怎么用这一页（3 步看懂四本账）」卡片，写明先看结论 → 再看明细 → 补两笔数据，
  带「去记录时间账 / 去提交反馈原话」按钮（`ev-goto` 平滑滚动并聚焦表单）；两个表单加 `id` 锚点
- **固定地址支持**：`公网访问.py` 新增 `cfnamed`（Cloudflare 命名隧道：`data/cloudflare_token.txt` + `data/固定地址.txt`）
  与 `ngrok`（`data/ngrok_token.txt` + `data/ngrok_domain.txt`，首次自动下载 `tools/ngrok.exe`）两条通道；
  `auto` 模式检测到配置即优先使用，配置一次永久固定；《公网访问说明.html》方案 B 改写为面板 token 式 3 步图文
- **发布说明文件**：新增 `交付/燕丹学校-教学工作台-v22.0-发布说明.html` 与 `.txt`（访问网址、管理员账号与口令、
  AI 助教用法、使用证据用法、固定地址步骤、全站发帖回帖、数据备份、自检命令）
- **说明**：本次会话 WorkBuddy「发布应用」工具不可用，无法直接生成 `*.app.workbuddy.host` 固定链接；
  固定地址需按方案 B 用本人 Cloudflare / ngrok 账号配置一次（脚本已支持）
- `tests/test_v22.py`：**116 / 116 通过**（新增 6 项静态回归：AI 说明入口、首页说明按钮、证据导读、样式、固定地址支持、README）

### v22.3 更新 · 全站发帖 / 回帖入口全覆盖（逐页查证 76 个路由 · 补齐 24 个顶层页讨论区 · 互动教研登录引导）

> 用户追问「各个网页能否发帖回帖 请查证」。用无头浏览器逐页打开全站 **76 个路由**做双通道审计
> （访客态 + 管理员登录态），查出 26 个页面缺发帖入口，全部补齐并跑通发帖→回帖闭环。

**一、逐页查证结果（修复前 → 修复后）**

| 页面类型 | 数量 | 入口形式 | 修复前 | 修复后 |
| --- | --- | --- | --- | --- |
| 原生论坛 | 4 | nhj（`cm-new`）/ WorkBuddy 社区 / 光影社区（`mh-new`）/ 互动教研（`sf-new`） | 3 个有按钮，互动教研访客态无按钮 | 访客可见入口，登录后可发帖；互动教研未登录显示「登录后发起讨论」 |
| 顶层页讨论区 | 34 | 页头入口条「发起话题」+ 页尾话题列表（复用 nhj 详情弹窗：回帖 / 楼中楼 / 点赞 / 最佳答案） | 10 个 | **34 个**（补齐 24 个） |
| 工作区子页 | 38 | 经所属工作区的讨论区（`HUB_OF` 归并），与 nhj 共用 `social` 数据 | 38 个 | 38 个 |

- 双通道审计：访客有可见入口 **76/76**，登录后可发帖 **76/76**，缺入口 **0**；仅「互动教研」需登录发帖（访客可回帖，与权限矩阵一致）
- 闭环实测 41/41 通过：`#/overview`、`#/ai`、`#/classrank`、`#/search`、`#/help` 五页讨论区「发起话题 → 自动打开详情 → 回帖 → 列表回显」，
  帖子带 `zone` 落库 `social/post_*`、回帖落库 `social/cmt_*`；`#/forum` 互动教研「发起讨论 → 发帖 → 回帖」；
  `#/community` nhj 社区「发帖 → 回帖」；`#/mediahub` 光影社区「分享影音 → 评论」

**二、代码改动**

- `js/discuss.js`：`ZONES` 由 10 个扩到 **34 个**（新增 `impact / evidence / roles / teacherspace / leaderdesk / familyzone /
  visitorguide / ai / notices / lessonai / subjecttools / classrank / stuexpo / canteen / survey / copyright /
  modqueue / trust / apidocs / govconfig / search / me / todos / multimedia`）；包装函数改为可重复执行
  （`__dzWrapped` 标记 + `DOMContentLoaded` / 0ms / 300ms 补挂），修掉 `discuss.js` 先于 `net-plus.js` 加载时
  `search / me / todos` 后注册视图漏挂讨论区的问题；入口条状态文案按身份如实显示
  （未登录「登录后可发帖回帖」，登录后「能发帖 · 能回帖」）
- `js/net.js`：`#/forum` 未登录时在「访客可回帖」徽章旁新增「登录后发起讨论」按钮（`data-act="net-login"`）
- `js/views-help.js`：`hpForumCoverage()` 改为按全站路由逐条统计（导航 + 38 子页 + 搜索/我的/待办/多媒体/互动教研），
  帮助中心「数据服务自检」卡显示「合计覆盖 76/76 页，无遗漏」
- 巡检脚本：`_shots/audit_discuss.py`（访客 + 登录双通道逐页审计）、`_shots/qa_discuss_loop.py`（登录态真实发帖回帖闭环）
- `tests/test_v22.py`：**110 / 110 通过**（新增 6 项静态 + 4 项运行回归：34 个 ZONES、包装可重复、入口条文案、
  互动教研登录引导、覆盖率口径、讨论区 zone/回帖落库）
- `公网访问.py`：识别 Tunnelmole 官方服务重启（日志出现「The Tunnelmole Service has restarted / need to reconnect /
  No matching tunnelmole domain」）后立即结束当前隧道进程并自动重连，拿到新地址后打印「公网地址已更新」、写回 `data/公网地址.txt` 与剪贴板（当前公网地址：`https://dsbt2y-ip-111-202-248-77.tunnelmole.net`）

### v22.2 修复 · 公网地址打不开的根因修复 + 全站巡检（Tunnelmole 通道 · 旧帖写回 400 · 手机端溢出 · 数据体检）

> 用户反馈「公网地址打开不了」。排查结论：**不是代码坏了，而是免费隧道 localhost.run 每约 8–10 分钟就轮换地址 + 限速**，
> 之前发出去的链接 10 分钟后必然 502；另外巡检还查出 3 个真 Bug。本轮一起修掉并补了自动化巡检。

**一、公网隧道：首选 Tunnelmole（本次会话内地址不轮换、无提示页）**

- `公网访问.py` 新增 `tmole` 通道（`npx -y tunnelmole <port>`，需 Node.js；Windows 上 npx 是脚本文件，已统一经系统命令解释器启动）；
  `auto` 顺序改为 **`tmole → lhr → pinggy → cloudflared`**，`--backend` 可选 `tmole / lhr / pinggy / cloudflared`
- 实测：cloudflared quick tunnel 仍 429（IP 级限流），serveo / pyjam.as 不可用（前者超时、后者要公钥），
  localhost.run 轮换太快（约 8 分钟换一次），**Tunnelmole 最稳**（当前公网地址：`https://dsbt2y-ip-111-202-248-77.tunnelmole.net`）
- 服务端新增 `GET /api/public-url`（读 `data/公网地址.txt`）；前端侧栏底部新增「公网地址：xxx」一行（可点击 / 自动更新），
  本机打开 `http://127.0.0.1:5173` 就能随时看到最新公网链接，不用翻文件

**二、巡检发现并修复的 3 个真 Bug**

| 问题 | 现象 | 修复 |
| --- | --- | --- |
| 旧示例帖 `pinned/essence` 存的是 `0/1` 整数 | 点开这 25 篇 v15 老帖时前端回写（浏览数 +1 / 点赞 / 回复）被服务端 `400 帖子状态字段格式不正确` 拒绝，控制台报错、浏览数不涨 | `h_kv_set` 对 `post_*` 的 `pinned/essence/locked/deleted` 统一归一化为布尔再校验入库；并把库里 25 条旧数据迁移成布尔 |
| 手机端社区标签条横向溢出 | 390px 屏上 `#/community` 页面宽 395px（`.cm-tabs` 用了 -18px 负边距，而窄屏 `.main` 内边距是 13px） | `css/v22.css` 断点内把 `.cm-tabs` 的负边距 / 内边距对齐 `.main`（960 → 18px，600 → 13px） |
| 悬空的最佳答案 | `best_p_v15_study2` 指向不存在的评论 `c_v15_study2_3`，社区数据体检报 1 个问题 | 删除该悬空记录，`/api/forum/health` 现为 `issues: 0` |

**三、数据与页面巡检结果（全部经公网地址实测）**

- 数据库：`PRAGMA integrity_check = ok`，无外键异常，`kv` 178 条 JSON 全部可解析，38 张表，论坛体检 0 问题；清理了测试残留（10 篇软删测试贴 + 16 条回帖 + 多余 AI 待审记录）
- 页面：无头浏览器逐页打开 **45 个路由 / 工具页**（33 个导航页 + 6 个百宝箱工具 + 移动端抽查），
  控制台报错 0、4xx/5xx 请求 0、无第三方外链请求、无横向溢出（此前 `#/community` 手机端 395>390 已修）
- 浏览器闭环 13 项全过：访客点首页快捷问题 → AI 页出回答 → 未登录直接提问 → 管理员登录 → 论坛打开话题详情 → 登录后 AI 审核台 + 能力中心 → 外链 0 / 报错 0 / 4xx 0
- `tests/test_v22.py`：**100 / 100 通过**（新增 3 项静态 + 4 项运行回归：旧帖 0/1 写回 200 且入库为布尔、`/api/public-url`、`cm-tabs` 断点样式）
- `tests/test_public.py`：**20 / 20 通过**

### v22.1 更新 · AI 助教「小丹」重点打造（访客可问 · 断线自动重连与离线兜底 · 首页入口 · 能力中心）

> 背景：用户反馈「AI 助教失效、提示失去服务器」。排查结论有四个：
> ① 免费公网隧道被限速 / 每约 10 分钟轮换地址，旧地址 502，前端网络失败直接报错、无重连；
> ② 未登录访客提问被 `h_ai_ask` 403 拒绝，演示时十有八九没登录；
> ③ AI 助教与站内其它 AI 能力（AI 备课讲评 / 五育评语 / AI 摘要分类 / 飞花令）彼此割裂；
> ④ 首页没有 AI 入口，找不到。以下四处一起重做。

**一、访客直接可问（服务端 `h_ai_ask` 重写）**

- 未登录访客不再被 403：按来源 IP 限流（`_TLS.ip`，每分钟 5 次），记录 `asker='访客'`、`askRole='guest'`、返回 `guest=true`，身份默认按 `parent` 回答（家长 / 学生口径），同样走校内检索增强、带 `cites` 与出处
- 登录用户仍按账号限流（每分钟 12 次）；问题过短（<4 字）400、命中敏感词转人工，逻辑不变
- 访客提问同样进入「教师审核台」（`status=pending`），审核后出现在「已公开问答」

**二、前端不再「一断就白屏」（`js/views-ai.js`）**

- `loadAll()` 把网络失败 / 5xx / 404 统一判为不可用 → 显示**断线兜底页**（黄色横幅「正在重新连接校内服务…每 5 秒自动重连」+「立即重试」按钮），而不是错误页
- `scheduleRetry()`：每 5 秒自动重试，恢复后自动清横幅、清定时器、加载知识库与问答；`Actions['ai-retry']` 手动立即重试
- 断线期间仍可用 `LOCAL_FAQ`（6 条本地离线知识）+ `localAnswer()` 直接回答，`Actions['ai-ask']` 在 `__status===0 / ≥500 / 404` 时自动降级为本地回答并 toast 提示
- 单文件演示版（`file://`，无服务端）走 `aiOfflineHtml('single')`，照样能问答、能看能力中心

**三、首页 AI 入口条 + AI 能力中心（把散落的 AI 串成一条线）**

- 首页 `#/overview` 顶部新增「AI 助教 · 小丹」入口条（`js/views-home.js` 的 `aiStrip`）：说明 + 3 个高频快捷问题（`data-act="home-ai-ask"`，点了直接带问题跳到 AI 页）+ 「问小丹」「AI 备课讲评」「五育评语」三个按钮
- AI 助教页新增 **AI 能力中心**（`aiCapStrip()`，在线 / 断线 / 单文件三种状态都渲染）：4 张卡直达 `#/lessonai`（AI 备课讲评）、`#/toolbox?tool=comment`（五育评语）、`#/toolbox?tool=ai`（AI 摘要分类）、`#/toolbox?tool=feihua`（古诗词飞花令）
- 提问面板去掉「未登录不可用」的禁用态：始终显示身份选择（教师显示「当前身份：教师」）、「问小丹」与可选的「登录（可选）」，并提示访客限流规则；`AI.prefill` 支持从首页带问题进来
- 样式：`css/v22.css` 第 10 节（`.ai-home / .ai-home-chips / .ai-banner-warn / .ai-cap-grid` 等，960 / 600 两档断点 + 深色模式）；同时修复 `.gov-note > svg` 图标被拉伸的问题

**四、公网脚本不再「一断就退」（`公网访问.py` 重写）**

- 新增 **Pinggy 通道**（`ssh -4 -p 443 -R0:127.0.0.1:PORT a.pinggy.io`，约 60 分钟，浏览器首次打开有安全提示页点 Continue 即可），`auto` 顺序改为 `lhr → pinggy → cloudflared`
- 隧道输出里**每次**匹配到新地址都会更新：打印「公网地址已更新」、重写 `data/公网地址.txt`、刷新剪贴板 —— 跟上 localhost.run 的地址轮换
- 掉线后 3 秒自动重连同一通道（连上即掉连续 3 次则换下一条）；所有通道连续两轮失败才提示退出；`--backend` 可选 `auto / pinggy / lhr / cloudflared`

**五、校验**

- `tests/test_v22.py`：**94 / 94 通过**（新增 AI 助教 11 项运行测试 + 5 项静态检查：访客可问 200 且 `guest=true`、cites≥1、教师提问进待审、过短 400、审核发布后进已公开列表、`scheduleRetry` / `aiOfflineHtml` / `aiCapStrip` / 首页 `home-ai-ask` 等）
- `tests/test_public.py`：**20 / 20 通过**（新增「AI 助教配置可读」「未登录访客可向 AI 助教提问」「访客提问带 guest 标记与出处」3 项，经公网地址实测）
- 浏览器实测（1440×900 / 390×844 无头 Chromium）：首页 AI 入口条、AI 助教页（能力中心 + 访客提问 + 回答带出处）、手机端、断线兜底页（拦截 `/api/ai/*` 模拟断网）均正常，无横向溢出

### v22.0 融合版 · 把 v21.0 的能力并进 v19.0 完整包（配色以 v21.0「樱雾花漾」为主，全程离线可用）

> 背景：v21.0 是「零依赖单文件版」，能力新但功能面窄，且学校断网 / 内网环境访问不了外网接口；
> v19.0 完整包功能全（论坛 · 教学 · 办公 · 校务 · 家校 · 影音），但二维码走外网服务、缺问卷 / 评比 / 展评 / 菜谱等。
> v22.0 以 **v19.0 完整包为底座**，把 v21.0 的全部增量能力移植进来，配色与排版统一按 v21.0 的「樱雾花漾」重做，
> 所有新能力**只连本站 `/api/*`，不请求任何外网资源**，断网机房 / 校园内网照常使用。

**一、校园生活五个新模块（导航新增「校园生活」组，数据落 `kv ns='v22'`，旧库零迁移）**

| 模块 | 入口 | 能力 |
| --- | --- | --- |
| 班级评比 · 流动红旗 | `#/classrank` | 9 个评比项（纪律 / 卫生 / 两操 / 礼仪 / 学习 / 安全 / 就餐 / 路队 / 课堂）逐条登记加减分（−5 至 +5）→ 服务端按周汇总排名；折算分 = 90 + 加减分合计，≥95 自动派生流动红旗（最多 3 个），主理人 / 领航教师可手动授予或撤销；首次打开带 6 条**示范数据**（可删） |
| 学生展评 | `#/stuexpo` | 8 类作品（优秀作业 / 绘画书法 / 手工制作 / 科学实验 / 劳动实践 / 才艺展示 / 阅读分享 / 体育健康），按类型筛选、全校师生点赞（一人一次，可取消）、发布人 / 管理员可删 |
| 食堂菜谱 | `#/canteen` | 按日期 + 餐次（午餐 / 晚餐 / 加餐）公示菜品（顿号或换行分隔）、主食、汤品与过敏 / 营养提示；同一天同一餐次覆盖更新，按日期倒序展示，今天高亮 |
| 问卷调研（多题） | `#/survey` | 多题问卷构建器（1–12 题，单选 / 多选混合，每题 2–10 个选项），匿名 / 实名统计；**一人一次服务端去重（重复提交 409）**；逐题选项票数 + 百分比条形图 + 文字建议；发布人可截止，管理员可删 |
| 版权登记 | `#/copyright` | 教案 / 课件 / 微课 / 学生作品等的作品名、作者、类型、授权方式（校内使用 / CC 系列 / 保留所有权利 / 公有领域）、使用范围与备注登记，作为成果申报与资源引用的过程性留痕 |

接口：`GET /api/v22`（登录后返回 `data + canManage + canRecord`）、`POST /api/v22/act`（动作：`classrank-add / classrank-del / classrank-flag / classrank-flag-del / showcase-add / showcase-like / showcase-del / menu-set / menu-del / survey-new / survey-cast / survey-close / survey-del / copyright-add / copyright-del`）。
权限与 v19 校园日常一致：主理人 / 领航教师可管理，教师岗位组可登记，访客与未登录只能看或直接 403；所有写操作写审计日志（`融合模块·xxx`）。

**二、离线二维码（替换 v19 的外网接口）**

- 新增 `js/qr.js`：纯 JS 二维码编码器（GF(256) 0x11D · Reed-Solomon · 8 掩码罚分 · BCH 格式位，Byte 模式 · 纠错等级 M · 版本 1–10，约 213 字节），与 v21.0 同一份实现
- `js/views-toolbox.js` 的 `qrUrl()` 改为 `QR.toDataURL()` 本机生成，**彻底去掉外网二维码接口**；工具页显示「版本 / 掩码 / 格数」，支持「下载 SVG」矢量图，提示文案同步改为「不访问任何外网，断网机房也能用」

**三、本地规则 AI：摘要与自动分类（离线，零依赖）**

- 后端 `POST /api/ai/summarize`（`{text, maxLen}` 30–200，默认 80）：中文 2-gram + 英文数字词、去虚词，句子按词频得分（首句加权），按原文顺序拼接到约 `maxLen` 字，返回 `summary / keywords / sentenceCount / method=local-extractive`
- 后端 `POST /api/ai/classify`（`{text, candidates?}`）：无候选时按内置 12 类词典（校园通知 / 教学资源 / 日常教学 / 德育活动 / 学生展评 / 食堂与健康 / 家校联系 / WorkBuddy 专区 / 电脑技术专区 / 配色坊 / 娱乐与兴趣分享 / 综合讨论）命中计分；传候选分类时在候选里选最匹配项（候选名能对上内置类别时叠加该类别关键词命中）
- 前端「教学百宝箱 → AI 摘要分类」：登录后走服务端接口，未登录 / 单机自动降级为**浏览器本地同算法实现**（`v22LocalSummarize / v22LocalClassify`），保证离线可用

**四、教学百宝箱新增 4 件工具（共 20 件）**

- **古诗词飞花令**：内置 88 首小学—初中必背古诗（366 句），任选令字（花 / 月 / 风 / 雨 / 雪 / 山 / 水 / 春 / 江 / 日 / 云 / 夜 …或自定一字），你说一句 AI 接一句；校验是否含令字、是否重复、是否在诗库中，提供「AI 提示」「AI 认输」与计分
- **AI 摘要分类**：见上
- **文本处理**：字数统计（含空白 / 汉字 / 英文数字词 / 标点 / 行数）、按行去重、升序 / 降序（中文排序）、去空行、去首尾空格、转大写 / 小写、全角转半角、复制结果 —— 全部在浏览器完成，文字不上传
- **图片加水印**：浏览器 canvas 本地处理，文字水印支持右下角 / 居中大字 / 全图平铺 / 左上角，可调不透明度与字号，输出 JPG 并下载 —— 图片不上传

**五、配色与排版（以 v21.0 为主）**

- 新增 `css/v22.css`（最后加载）：把 v21.0 令牌精确对齐到 v19 变量名（`--primary:#B84570`、`--primary-d:#9E3560`、`--primary-soft:#FFE3EE`、`--btn-a:#FFD9E6`、`--btn-b:#FFC2D8`、`--btn-c:#FFD7C6`、`--btn-ink:#7E2247`、`--btn-line:#F09DBD`、`--ai / --ai-soft / --ai-line / --ai-deep`、`--mint / --sky / --violet / --gold` 等），与既有 `css/blush.css`「樱雾花漾」层叠加生效；深色模式同步补齐
- 重新设计排版：侧栏加宽至 244px、品牌块与分组标题（字距 1.6px）层级更清晰、导航项 36px 高并带悬停位移；页头统一「图标块 + 标题 + 说明 + 动作区」；卡片圆角 20px、悬停轻抬与柔光阴影；统计卡渐变底；标签页 / 表格 / 表单 / 弹窗统一圆角与分隔线；窄屏（≤960 / ≤600）单列重排
- 新路由图标色沿用 11 色马卡龙（评比-奶油、展评-樱粉、菜谱-蜜桃、问卷-湖青、版权-云雾）

**六、校验**

- `tests/test_v22.py`（纯标准库）：静态检查 14 项 + 起临时数据目录服务实测 59 项，**73 / 73 通过**（含越权 403、重复提交 409、漏答 / 单选多选 400、逐题统计计数、已截止不可提交、v19 校园 / 帖子 / 健康接口回归）
- 浏览器实测（1440×1100 无头 Edge 截图）：`#/overview` `#/classrank` `#/stuexpo` `#/canteen` `#/survey` `#/copyright` `#/toolbox?tool=feihua|ai|qr|text` 均正常渲染，无外网请求

### v19.0 旗舰版 · AI 备课与讲评 + 五育评语 + 真实使用证据（四本账）

**一、AI 备课与讲评 `#/lessonai`（导航「教学教研」组）：照片 → 高频错题 → 讲评提纲 + 分层练习 → 教师修改入库**

- 三步表单：① 上传作业 / 试卷照片（前端 canvas 压缩到 1280px / ≤3MB，`POST /api/ai/lessons/photo`；未开启视觉模型时只在校内 `share_files/` 留档并提示老师手动填错题表，数据不出校）；② 可编辑错题表（题号 / 知识点 / 错因 6 类 / 错人数 / 总人数 / 备注，错误率 ≥ 30% 自动列为高频，`_ai_lesson_calc`）；③ 课题信息 + 使用前耗时（默认 40 分钟）
- 生成 `POST /api/ai/lessons/gen`：学情概述 + 分步骤讲评提纲（数据回顾 → 典型错例 → 错因归纳 → 变式分层 → 当堂检测，含分钟分配）+ 基础 / 提高 / 拓展三层练习 + 课后作业；提示词 `LESSON_PROMPT`（角色、6 条约束、few-shot、拒答、离线降级）在页面折叠公开
- **教师修改后入资源库**：草稿所有字段可改 →「审核入库」`POST /api/ai/lessons/<id>/approve` 以教师版本为准，`edited` 逐字段比对标记「老师修订 / 原文采纳」，记录审核人、时间、修改说明与终审内容 SHA1 前 10 位；入库后出现在「已入资源库」页签、`#/resources`「AI 讲评」区块，并保留「AI 生成」标识；「驳回」`POST /api/ai/lessons/<id>/reject` 不入库
- 离线降级：本地讲评模板按「错因策略卡」（`_AI_ERR_TYPES`：概念不清 / 计算错误 / 审题不清 / 表达不规范 / 方法不熟 / 粗心大意，各含归因、讲评要点与三层练习句式）生成提纲与练习框架，`mode=offline` 并在界面标注

**二、五育评语（教学百宝箱 · 评语，由「评语助手」升级）**

- 五育 5 维 30 标签（`WUYU_DIMS`：德 · 智 · 体 · 美 · 劳，各 6 个观察标签）+ 学生代号 / 化名 + 1—2 条补充观察 + 风格（温暖鼓励 / 简洁规范）→ `POST /api/ai/wuyu` 生成 160—260 字个性化评语草稿
- 提示词 `WUYU_PROMPT` 公开：只写代号不写真实姓名、不排名次、不评价外貌与家庭、未勾选维度不编造、**少于 2 个标签且无补充观察直接拒答**；内容过滤 `_bad_word`；限流 30 次/分
- **教师终审 + 留痕入库**：教师逐字修改后 `POST /api/ai/wuyu/<id>/approve`（≥20 字），记录审核人、时间、是否修订、修订说明与终审哈希，写入治理日志 `ai_wuyu_approve`；已入库评语在面板下方「已终审入库的评语」列出，带「AI 生成」「老师修订 / 原文采纳」标签
- 离线降级 `_ai_wuyu_gen_local`（前端 `wyLocalGen` 同逻辑），单文件演示版也能勾标签 → 出评语 → 终审留痕（仅本机）

**三、真实使用证据 `#/evidence`（导航「首页」组）：四本账一张对比表**

- `GET /api/ai/evidence` 实时聚合：**时间账**（讲评 / 评语终审时填写的使用前 / 后耗时自动记 `tlog_*`，也可 `POST /api/ai/evidence/time` 手工补记；按场景输出平均使用前 → 使用后与节省分钟）、**参与账**（参与人数、话题数、回复数、题目解决率、家长阅读量、通知触达率 = 已回执 ÷ 应回执、共享文档）、**AI 账**（五育评语 / AI 讲评 / 小丹问答 三组：生成数、终审入库数、采纳率、修改率、平均响应 ms、在线 / 本地降级条数、tokens 与成本估算）、**反馈账**（教师 / 家长 / 学生原话，`POST /api/ai/evidence/voice` 必须 `consent=true`，署名自动匿名化为「某数学教师」「某五年级家长」「某五年级学生」）
- 页面：4 张 KPI 卡 + 一张分组对比表（指标 / 数值 / 口径与来源）+ 时间账与反馈原话录入表单 + 数据口径与隐私说明；支持打印 A4（`@media print` 隐藏表单与说明）；`h_campus_public` 在家长 / 访客访问公开页时计入 `stat_family_view`（教师预览不计）
- 离线单文件版使用内置「离线演示数据 · 非真实统计」示例，明确标注不与真实数据混用

**四、共用底座（三项功能一致）**

- 提示词公开可查：`GET /api/ai/teach/config` 下发五育 / 讲评提示词（角色、约束、few-shot、拒答规则、离线降级）与 6 类错因；管理页「治理设置 → AI 助教设置」的「数据是否出校」开关同时对三项生效（关闭即全部走本地模板，成本≈0）
- AI 生成标识（`AI 生成` 胶囊）、人工终审（教师 / 管理员白名单）、内容过滤（`_bad_word`）、限流（评语 30 / 照片 20 / 讲评 20 / 时间账 40 / 反馈 10 次每分）、调用耗时 `ms` 与 `tokensIn/tokensOut` 全部落库；治理日志新增 `ai_wuyu_approve` / `ai_lesson_approve` / `ai_lesson_reject` / `ai_time_log` / `ai_voice` 标签，开放接口页补 12 条 `/api/ai/*` 说明
- 环境变量：`AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL`（对话），`AI_VISION_MODEL`（照片识别，未配置则只留档不识别）

**五、校验与改动**

- `server.py`（`VERSION=19.0`，新增 v19.0 模块约 900 行与 12 个接口）、`js/views-ai19.js`（新增，约 72KB：五育评语 / 讲评页 / 使用证据页 / 资源库 AI 评区块）、`js/views-toolbox.js`（评语助手 → 五育评语入口）、`js/app.js`（导航加「使用证据」「AI 备课讲评」）、`js/views-gov.js`（5 个动作标签 + 12 条接口）、`index.html`（引入 `views-ai19.js`）、`css/blush.css`（第 16 节 + 深色 + 窄屏 + 打印）、`about.html`、`faq.html`、`README.md`
- 接口实测（本地 testenv）：配置 / 五育生成（本地模板 3ms）→ 审核入库（短文本 400、修订留痕）→ 评语列表；照片上传（PNG → 压缩 JPG 留档、未开视觉返回 offline 提示）→ 错题表生成（高频 2 道：45% / 30%）→ 修改后审核入库（`edited=true`、哈希、`tlog_*`）→ `ai/lessons?status=approved`；时间账 / 反馈原话（未同意 400、署名「某数学教师」）→ `/api/ai/evidence` 四本账聚合（时间平均 28.3 → 7 分钟、通知触达率 91%）；治理日志出现 4 条新动作
- 浏览器实测（1440×900 / 390×844 / 深色）：`#/evidence`（28 行对比表 / 4 KPI / 2 表单）、`#/toolbox?tool=comment`（30 标签 / 生成 / 终审入库 / 评语库 +1）、`#/lessonai`（真实照片上传 → 生成 → 修改 → 入库 → 已入资源库展开）、`#/resources` 出现「AI 讲评」区块、`#/ai` / `#/impact` / `#/govconfig` 回归正常，控制台 0 报错

### v18.0 旗舰版 · AI 助教「小丹」+ 效果证据 + 一条主线故事

**一、AI 应用深度：不是「勾选项拼句」，而是可解释、可审核、可留痕的校内检索增强助教**

- 新增「AI 助教 · 小丹」页 `#/ai`（导航「交流分享」组首项），面向家长 / 学生 / 老师回答校内日常问题：请假、接送、作业、午餐、课后服务、家长会、收费、转学、安全、AI 使用规范等
- **校本知识库（只读校内公开内容）**：14 条常见问题（可用 `data/ai_kb.json` 覆盖/追加）+ 学校通知 + 作业安排 + 教研 / 社区话题 + 作息表，共 80+ 条；检索用中文二元切分 + 停用词 + 同义扩展（复用 `_SEARCH_SYNONYMS`）+ 口语关键词命中，输出匹配置信度
- **每条回答带出处与「AI 生成」标识**：引用通知 / 常见问题 / 话题 / 作息条目（含类型、标题、片段、跳转链接），未命中不编造、直接转人工并提示「已转交老师」
- **敏感问题转人工**：涉及学生安全、隐私、健康与心理危机（欺凌、自伤、家暴等关键词 + 安全规则）不自动回答，直接进入「已转人工」并站内通知教师；家长也可点「转人工」请老师确认
- **教师审核后才公开**：回答先进入「教师审核台」（`#/ai` 第 3 个页签），教师可修改后发布（标记「老师修订」）、转人工、驳回；另有「试答台」供老师先试再决定是否补知识库
- **提示词公开可解释**：`AI_PROMPT`（角色、6 条约束、few-shot、拒答规则、降级说明、temperature 0.2）通过 `/api/ai/config` 下发给前端展示；外部模型仅接受 OpenAI 兼容 `/chat/completions`（`AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL`）
- **默认数据不出校 + 离线降级**：未配置环境变量或管理员未开启「外部模型」时，走本地检索增强（只把校内资料原文最相关句子拼成答案）；外部调用失败自动降级，家长看不到报错；管理员可在「治理设置」页开关并改欢迎语 / 联系方式；开关状态与模型名在 AI 页如实展示
- **留痕与限流**：提问 12 次/分 / 人、内容敏感词过滤、长度 4–300 字；审核、转人工、配置变更同时写入 SQLite `audit` 表与 `social / audit_*` 治理日志（`ai_qa_publish` / `ai_qa_reject` / `ai_qa_escalate` / `ai_escalate_auto` / `ai_escalate_req` / `ai_cfg`，前端 `actLabelOf` 已加标签），只增不改
- **效果统计**：`GET /api/ai/stats` 输出真实提问量、已发布 / 待审核 / 转人工 / 驳回数、自动解决率（已发布且未转人工 ÷ 已发布 + 已转人工）、转人工率、平均响应 ms、满意度（有帮助 ÷ 有帮助 + 没帮助）、近 14 天趋势、回答依据来源分布、提问身份分布、知识库规模；示例数据单独计算并标注「示例」，且仅在还没有真实问答时用于公开区演示（有真实问答后自动隐藏）
- **接口**：`GET /api/ai/config`、`GET /api/ai/qas?status=published|pending|escalated|rejected|all`、`GET /api/ai/stats`、`POST /api/ai/ask`、`POST /api/ai/preview`（教师试答）、`POST /api/ai/qas/<id>/review`、`POST /api/ai/qas/<id>/feedback`、`POST /api/ai/qas/<id>/escalate`、`POST /api/ai/config`（管理员）；公开问答对提问人脱敏（`王**`），审核态与真实姓名仅教师 / 本人可见
- 单文件离线版内置 6 条示例知识演示「提问 → 带出处作答」完整交互

**二、效果证据：新增「效果看板」页 `#/impact`（导航「首页」组）**

- **一条主线故事（4 步）**：真实痛点 → 我们的做法（校内可运行、零依赖）→ AI 做了什么（只查校内资料、老师终审）→ 证据与治理
- **真实数据卡**：教师与成员账号数、论坛话题数 / 回帖数 / 已解决率 / 本周新帖（来自 `/api/ping`、`/api/forum/stats`）、AI 提问量 / 自动解决率 / 转人工率 / 满意度 / 平均响应（来自 `/api/ai/stats`，真实与示例严格分开）
- **使用前后对比（定性）**：通知查看、日常答复、教研沉淀、治理申诉、数据隐私 5 个场景「以前 vs 现在」
- **AI 使用合规说明（一页版）**：数据不出校、未成年人信息保护与脱敏、AI 生成内容标识、人工终审与转人工、日志留存可追溯、成本与耗时记录、提示词与边界；支持 `打印 / 导出 PDF`（`@media print` 隐藏侧栏与操作区）
- 治理设置页新增「三、AI 助教设置」：外部模型开关 + 环境变量状态 + 欢迎语 / 联系方式 + 知识库规模；`ACTIONS['gc-ai-save']` 保存即写治理日志
- 开放接口页 `#/apidocs` 补充 6 条 `/api/ai/*` 接口说明；`about.html` / `faq.html` 同步 v18.0 与 AI 助教说明

**三、校验**

- `node --check js/*.js` 全部通过、`python -m py_compile server.py` 通过、`build_single.py` 重新生成单文件演示版
- 接口实测：家长提问 → 待审核 → 家长无权审核 403 → 管理员发布 → 公开列表（提问人脱敏 `测**`）→ 满意度反馈 → 转人工 → 治理日志出现 `ai_qa_publish`；敏感问题自动 `escalated + sensitive`；敏感词 400；短问题 400；试答台仅教师；配置仅管理员；未登录提问 403
- 浏览器实测（1440×900 / 390×844 / 深色）：`#/ai` 提问 / 已公开问答 / 教师审核台（发布并修订）/ 效果统计、`#/impact`、`#/govconfig` AI 设置卡均正常，控制台 0 报错
- 改动：`server.py`（`VERSION=18.0`，新增 v18.0 AI 模块约 600 行与 9 个接口）、`js/views-ai.js`（新增）、`index.html`（引入 `views-ai.js`）、`js/app.js`（导航加「效果看板」「AI 助教小丹」）、`js/views-gov.js`（治理动作标签 + AI 设置卡 + 接口文档）、`css/blush.css`（第 15 节 AI 页 / 效果看板 / 深色 / 打印）、`about.html`、`faq.html`、`README.md`

### v17.0 旗舰版 · 阶段二收官 + 阶段三启动：治理留痕 · 审核申诉闭环 · 学科工具 · 无障碍 · 开放接口

**一、身份与治理留痕**

- **教师实名与区级统一身份认证对接**：`GET /api/auth/sso/config` 返回 OIDC 对接状态（提供方 / Issuer / 回调地址 / 已实名人数）；部署时设置 `SSO_ISSUER / SSO_CLIENT_ID / SSO_CLIENT_SECRET / SSO_AUTHORIZE_URL` 即接入，未配置时为演示模式，由管理员在审核队列「实名认证」页签为教师标记「已实名」。前台新增绿色 `已实名` 徽章（话题卡片 / 详情 / 回帖 / 最佳答案 / 贡献榜 / 治理页）；服务端强制：本人不可自行勾选 `realname`，非管理员修改返回 403「实名认证状态只能由管理员或区级统一身份认证写入」
- **版主操作与删改移帖审计日志**：新增 `social / audit_*` 治理日志（只增不改、仅管理员可读、仅管理员可写）。自动记录：置顶 / 取消置顶、加精 / 取消精华、锁定 / 解除锁定、**移动板块（新增「移动板块」功能，电脑技术板块联动选择二级分类）**、删除话题、举报处理（已处理 / 忽略 / 删除违规内容）、回收站恢复话题 / 评论、申诉复核（成立 / 驳回）、实名校验。每条含操作人、角色、时间、对象标题、变更前 → 变更后与说明；修改日志返回 409「治理审计日志只增不改」，普通用户写入返回 403
- **举报 → 处置 → 申诉 → 复核闭环**：
  - 新增「审核队列 · 举报与申诉」专用页 `#/modqueue`（左侧导航「治理与开放」组；论坛侧栏与话题详情版务条均可进入）
  - 管理员五个页签：待处理举报 / 申诉复核 / 已处理举报 / 治理日志 / 实名认证，页头三项实时计数
  - 作者端同页显示「我的申诉」：列出自己被删除的话题与评论，可一键「我要申诉」填写理由（≥ 5 字）；申诉记录 `social / appeal_*` 仅登录可读、仅管理员可复核；申诉成立自动恢复被删内容并写入日志，驳回保留原处理并记录说明
  - 服务端校验：非管理员改申诉状态 403、不能对自己提交的举报申诉 403、申诉原始信息不可改 400

**二、二级分区与标签导航**（在 v16.9 四个二级分类基础上增强）

- 电脑技术二级分类维持 v16.9 已交付的 **编程开发 / 网络运维 / 办公技巧 / AI 工具**（可平滑改名为「编程·开源 / 网络·安全 / 系统·硬件 / 软件·AI」，只需改 `TECH_SUBS` 与 `_TECH_SUBS` 两处）；新增深链接 `#/community?board=tech&sub=code` 直达分类（v16.9 已上线），访客导览四个分类标签可点击直达
- 开放接口 `GET /api/open/topics` 内置与前台一致的二级分类归类（旧帖未存 `sub` 时按标题 + 标签 → 正文关键词推断），`?board=tech&sub=code` 过滤与 `/api/open/meta` 的 `techSubs` 统计均按归类结果返回

**三、信任等级与自动晋升**

- 新增「信任等级」页 `#/trust`：TL0 新苗（0）→ TL1 青芽（6）→ TL2 小树（24）→ TL3 栋梁（70）→ TL4 领航（150）五级阶梯；当前等级、积分进度条、距下一级差多少分、积分构成（发帖 +6 / 回帖 +2 / 获赞 +2 / 获表情回应 +1 / 发起投票 +3）、贡献榜（自动等级 + 已实名标记）
- 等级与徽章按积分自动计算、自动晋升，无需人工审批；治理权限仍由岗位身份决定，不由等级授予

**四、API 文档与开放接口**

- 新增「开放接口」页 `#/apidocs`：Base URL、跨域说明、接口一览（9 个）、curl 示例、**在线试调**（三个按钮直接请求并展示 JSON）、SSO 对接状态、使用条款
- 新增公开只读接口（允许 `Access-Control-Allow-Origin: *`，无需 Token）：
  - `GET /api/open/meta`：版本 / 话题总数 / 各板块数量 / 电脑技术各二级分类数量 / 端点列表
  - `GET /api/open/topics?limit=1..50&board=&sub=&sort=new|hot`：公开话题摘要（id / title / board / sub / tags / author / at / views / likes / comments / pinned / essence / locked / url），`hot` 按点赞 ×3 + 浏览 + 评论 ×2 排序
  - `GET /api/auth/sso/config`：区级统一身份认证对接状态
- 开放接口数据源只读公开话题与评论计数，不含私信、举报、申诉、审计日志与成员隐私

**五、不同学科专属工具**（新增「学科工具」页 `#/subjecttools`，挂在「教学教研」组）

- **美术**：配色卡生成器（色相环互补自动生成主色 / 辅色 / 对比色 / 点缀 / 深色 5 色，点击复制 HEX 与 RGB）、构图辅助线（三分线 / 对角线 / 中心线 / 黄金分割，投屏示范）、课堂点评话术（6 条鼓励式点评随机抽取 + 一键复制）
- **英语**：单词闪卡（8 个内置词，点击翻面看音标 / 释义 / 例句，可朗读单词与例句）、英语朗读器（自填句子，语速 0.65× / 0.85× / 1.0×，浏览器语音合成 en-US）
- **科学**：实验安全自查清单（8 项，勾选状态存本机，进度条）、常用单位速查 + ℃↔℉ 换算、随机实验分组（按人数尽量均分，2–6 组）
- **信息科技**：十进制 / 二进制 / 八进制 / 十六进制互转、ASCII 常用字符速查（点击回填）
- 全部工具纯前端实现，不登录、断网、单文件演示版均可用；不采集学生个人信息

**六、无障碍（WCAG 2.1 AA 自评增强）与多语言**

- 新增 `js/a11y.js`：键盘 Tab 第一下出现「跳到主要内容」跳转链接；右下角「无障碍」悬浮按钮打开设置面板——**大字号（整体放大 12%）/ 高对比度（黑白高对比变量覆盖）/ 减少动效**，本机记忆；面板内含无障碍声明（键盘可达、读屏适配、对比度、不依赖颜色、动态效果）
- 全局 `:focus-visible` 聚焦描边；遵循系统 `prefers-reduced-motion`；`role="main"`、`aria-label`、`role="progressbar"` + `aria-valuenow`、`aria-live="polite"` 等语义标注
- 多语言：本版完成繁体/英文扩展所需的文案集中基础（新页面字符串独立可替换），完整中英切换列入阶段三后续

**七、旧 posts/replies 表与 KV 双数据体系收敛**

- v16.9 已将旧表 13 帖 + 12 回帖一次性迁移进 `social` KV 并标记 `origin:legacy`（前台「旧版归档」），旧表自 v16.9 起只读、不再写入；v17.0 治理日志、申诉、实名均直接落在 `social` KV，旧表零新增。管理驾驶舱「治理待办」与后台「帖文治理」页显示归档条数与口径

**八、证据材料与交付**

- `交付输出/燕丹学校-教学工作台-v17.0-市级样板申报与证据材料.html`：并发压测报告（20 / 50 / 100 并发实测 RPS、P50 / P95 / P99、错误率；写入场景与限流说明）、数据库备份与恢复演练记录（备份 → 完整性校验 → 恢复实例校验）、用户手册与培训视频分镜脚本、合规与数据安全清单、阶段一路线图
- 修改：`server.py`（`VERSION=17.0`、审计日志 / 申诉 / 实名 / 开放接口 / SSO 配置 / 二级分类推断）、`js/community.js`、`js/app.js`（导航 + 表单 change 事件委托）、`index.html`、`css/v15.css`、`README.md`
- 新增：`js/views-gov.js`（审核队列 / 信任等级 / 开放接口）、`js/views-subject.js`（学科工具）、`js/a11y.js`（无障碍）
- 校验：`node --check` 全部 JS 通过、`python -m py_compile server.py` 通过；服务端接口 14 项权限与闭环检查全部符合预期；浏览器实测审核队列五个页签、治理日志、移帖、实名标记、信任等级、开放接口在线试调、学科工具交互、无障碍面板，控制台 0 报错
- 部署：项目 `yandan-workbench-y70d`，线上 `https://yandan-workbench-y70d.largyun.com/`（本地演示库已执行 v17.0 启动迁移，线上首次启动自动完成）

### v17.1 旗舰版 · 对标优秀论坛整改：版主名单后台可配 · 通知中心聚合 · 中文检索增强 · 权限矩阵可视化

**一、治理设置页 `#/govconfig`（版主名单 + 身份权限矩阵后台可配）**

- 新增 `Views.govconfig`（`js/views-gov.js`），左侧导航「治理与开放 › 治理设置」、管理驾驶舱快捷入口均可进入；仅管理领导可用，教师 / 家长 / 访客进入显示身份门禁
- **版主名单**：按 教育教学 / 影音分享 / 电脑技术 / WorkBuddy 社区 四个板块增删版主（下拉选成员或手输姓名，每板块最多 8 人，点 × 移除，可一键恢复默认）；保存后写入 `KV(ns=board) / mods`，`window.BOARD_MODS` 即时同步，论坛卡片、侧栏、话题详情「版主」徽章与治理页版主名单立即更新
- **身份权限矩阵**：9 项能力 × 4 类身份（管理领导 / 认证教师 / 学生家长 / 业余浏览者）共 36 个开关，勾选即预览并提示「有未保存的更改」、「保存权限矩阵」后生效；管理领导的驾驶舱与审核、浏览者的发帖 / 审核 / 驾驶舱 / 家长通道 / 教师中心为安全底线，锁定不可关闭
- **服务端强制**：`POST /api/kv` 写 `ns=board` 的 `mods` / `perm_matrix` 仅管理员可写（教师写入返回 403「仅管理员可修改版主名单与权限矩阵」），并校验板块名、人数上限、姓名格式与矩阵底线（领导失去驾驶舱 / 访客获得发帖等返回 400）；`GET /api/kv?ns=board` 对访客只读
- **留痕**：每次增删版主、保存权限矩阵、恢复默认配置都会写入治理日志（`mods_config` / `perm_matrix`），在 `#/modqueue`「治理日志」页签可看到操作人、变更前 → 变更后与时间
- **加载修复**：`js/identity.js` 等待 `Net.probe()` 探测完成后再拉取服务端配置（避免异步探测未完成时漏载），并把服务端配置缓存到 `localStorage(twb_board_cfg_v1)` 供离线与单文件版使用

**二、通知中心 `#/notices`（互动收件箱聚合 + 分页）**

- 新增 `js/views-notices.js`：从作者视角聚合四类互动 —— 回复我的话题、@我的（含楼中楼回复）、我的回复被采纳为最佳答案、关注的话题有新回复（`watch` 列表）
- 五个页签带实时计数：全部 / 回复我的话题 / @我的 / 被采纳 / 关注的话题；按时间倒序，每页 10 条，带「上一页 / 页码 / 下一页」与「共 N 条 · 第 x / y 页」
- 未读规则：未见过且时间晚于上次已读时间；未读条目有色条、圆点与加粗；「全部标为已读」写入 `ntfReadAt`；点开任意一条写入 `ntfSeen` 并直达对应话题与楼层；已读记录保存在本人资料（`u_<name>`），服务端校验数组长度 ≤ 2000、单条 ≤ 80 字
- 通知为「计算式」：不额外存副本，由话题 / 回帖 / 最佳答案 / 关注列表实时计算，防伪造且不会漏同步；未登录访客显示登录引导
- 入口：左侧导航「交流分享 › 通知中心」；话题详情弹窗底部保留并新增「查看全部通知 →」

**三、中文检索增强（同义词 + 拼音首字母）**

- `h_search_pro` 新增 `_SEARCH_SYNONYMS` 约 24 组校内常用同义词（一体机 / 班班通 / 触控大屏 / 希沃 / 智慧黑板 / 电子白板；备课 / 教案 / 教学设计 / 备课笔记；ai / 人工智能 / 大模型 / 提示词 / 智能体；微课 / 录屏 …），同义词组内 OR、跨组 AND，命中同义词同样高亮并计入相关度
- 新增 GB2312 区间拼音首字母表与 `_py_initials`：查询全为 2–10 位英文字母时按拼音首字母匹配标题 / 正文（如 `ytj` → 一体机…、`jsytj` → 教室一体机…、`bkj` → 班集体…）
- 返回新增 `expansions: { synonyms, pinyin }` 与 `engine`（如 `fts5+syn` / `like+py` / `like+py+syn`）；检索页汇总条显示「FTS5 全文索引 · BM25 相关度 + 同义词扩展 / 拼音首字母」，并展示「已自动扩展」的同义词与拼音提示

**四、举报审核队列与治理审计（v17.0 已交付，本版复核并补充）**

- `#/modqueue` 五个页签（待处理举报 / 申诉复核 / 已处理举报 / 治理日志 / 实名认证）与举报 → 处置 → 申诉 → 复核闭环在 v17.0 已上线，本版补充治理日志动作标签（版主名单 / 权限矩阵）并复核全部链路
- 旧 posts / replies 表自 v16.9 起只读归档；本版所有治理配置均落在 `KV(ns=board)`，不新增旧表写入

**五、校验与部署**

- 接口自检 31 项全部通过：检索同义词 / 拼音命中与 `expansions`、访客检索门禁 403、教师写 `mods` / `perm_matrix` 403、非法板块 / 超员 / 非法姓名 400、矩阵底线拦截 400、配置持久化与公开可读
- 浏览器实测（1440×900）：管理驾驶舱快捷入口与版本 17.1、`#/govconfig` 四板块版主卡片与 36 个开关、界面添加 / 移除版主、权限勾选 → 保存 → KV 生效、治理日志出现 `mods_config` / `perm_matrix` 记录、恢复默认、`#/notices` 页签计数与分页、全部已读、点开通知直达楼层并写 `ntfSeen`、检索页同义词与拼音首字母扩展提示、教师 / 访客身份门禁，控制台 0 报错
- 修改：`server.py`（`VERSION=17.1`、`board` 治理配置校验、`ntfSeen` 字段、检索同义词与拼音首字母）、`js/identity.js`（配置层与加载时序）、`js/views-gov.js`（治理设置页 + 日志标签）、`js/net-plus.js`（扩展提示）、`js/app.js`（导航）、`js/views-identity.js`（驾驶舱入口）、`index.html`、`app.css`、`css/v15.css`、`README.md`；新增：`js/views-notices.js`
- 部署：项目 `yandan-workbench-y70d`，线上 `https://yandan-workbench-y70d.largyun.com/`

### v17.2 旗舰版 · 全站配色重做：参考图「雾彩四色」主题（替换 v16.0「花信」玫红）

**一、配色依据（按参考图取色，四组粉彩「浅底 + 略深描边 + 深墨字」）**

| 色组 | 浅底（填充） | 描边 | 深墨字（文字） | 语义用途 |
|---|---|---|---|---|
| 雾蓝 | `#E3EEFA` | `#A1C8EF` | `#2C4A66` | 信息 · 链接 · 流程起点 |
| 雾紫 | `#EDECFA` | `#B9B3E3` | `#443C6B` | 平台 · 规则 · 中间层 |
| 雾青 | `#DFF1EB` | `#95D1BE` | `#235246` | 服务 · 成功 · 对外触达 |
| 雾绿 | `#E9F0E0` | `#A7C583` | `#3B5226` | 容器 · 汇总 · 内嵌层级 |

- 主按钮「胶囊」：底 `#D6E3C5` / 描边 `#A7C583` / 字 `#3B5226`（hover `#CBDDBA` / `#8FB86A` / `#2F441D`），不再用玫红→青绿渐变胶囊
- 正文墨色 `#3B3340`，次级 `#655C6E`，弱化 `#706778`；纸面底 `#F7FAF9` + 22px 点阵纸纹（淡墨点 `rgba(59,51,64,.085)`）；点缀标签用莓红 `#A23B57`（仅用于 kicker 小标签与危险操作）
- 深色模式同步换为冷调墨绿：`--bg:#1B1F22`、`--card:#252C2E`、`--primary:#8FD6C2`、`--btn-a:#2F5147`、四组雾彩各自给深色底 / 浅墨字

**二、改动方式（令牌 + 主题层，不改页面结构）**

- `css/v15.css`：`:root` 与 `html[data-theme="dark"]` 两套令牌整块替换为雾彩四色（新增 `--mist-blue / --mist-purple / --mist-teal / --mist-green` 系列与 `--berry`）；文件内原有玫红 / 樱粉色值按色相统一转到青绿族，玫红 `rgba()` 同步替换；页面布局、组件类名一律不动
- 新增 `css/wucai.css`（`index.html` 中置于 `v15.css` 之后，最后加载）：依次覆盖 ① 纸面点阵底与四色雾化底纹 ② `.tone-*` 语义色重映射 ③ 侧边导航选中态（雾绿胶囊 + 深绿字 + 左侧竖条） ④ 顶栏半透白与头像雾青 ⑤ 卡片去阴影去悬浮位移、按钮 / 徽章 / 页签选中态改雾绿胶囊 ⑥ 论坛首页英雄区（雾蓝→雾紫→雾青三段渐变 + 点阵）、数据统计四色循环、话题卡片 / 侧栏 / 投票 / 签到 / 最佳答案 ⑦ 身份与治理页英雄区与四色统计块、身份卡与角色徽章（管理领导雾蓝 / 教师雾青 / 学生家长雾绿 / 版主雾紫） ⑧ 首页欢迎区、影音 / 学科 / 展示页英雄区 ⑨ 进度条 / 通知未读 / 治理设置开关 / 页签 ⑩ 聚焦描边与输入聚焦环
- `index.html`：`theme-color` 改 `#F7FAF9`，favicon 底 `#D6E3C5` / 字 `#3B5226`，引入 `css/wucai.css`
- 配套文案与残留清理：`js/views-colorlab.js`（配色坊试配台预设：雾彩四色=本站当前主题、雾蓝备选、青简、暮青夜色；换色相「樱粉」改「藕荷」；方法卡 60-30-10 与三段阶梯图示改雾蓝 / 雾青）、`app.css` 板报 `.ph-note.rose` 改雾紫渐变、`js/a11y.js` 无障碍声明主题名、`about.html` / `faq.html` 静态页配色令牌与页脚版本、`README.md`
- `server.py`：`VERSION = "17.2"`（版本号经 `/api/health`、`/api/ping`、`/api/open/meta` 返回）

**三、校验**

- 对比度实测（WCAG 2.x）：正文 `#3B3340` / 底 `#F7FAF9` 11.54:1；莓红标签 / 纸底 5.93:1；胶囊字 `#3B5226` / 底 `#D6E3C5` 6.47:1；四组「深墨字 / 浅底」7.57–8.54:1；深色模式各组 ≥ 6.66:1，全部达到 AA 及以上
- 浏览器实测（1440×900）：`app.css → v15.css → wucai.css` 三层加载顺序正确；主按钮计算样式 `background rgb(214,227,197)`、`color rgb(59,82,38)`、`border rgb(167,197,131)`；通知中心统计块四色循环；首页 / 论坛 / 身份 / 治理 / 通知 / 影音 / 检索等 60 余路由扫描无玫红色块（仅保留危险按钮描边与配色坊教学色板），高饱和背景 0 处；深色模式与 390×844 移动端无溢出，控制台 0 报错
- 构建：`node --check` 全部 JS 通过、`python -m py_compile server.py` 通过、`build_single.py` 单文件演示版内联 `wucai.css` 成功

### v17.3.1 · 选中态再减淡：从「樱花粉胶囊」退到「一层薄粉」

- 侧栏选中项 `.nav-item.on`：渐变胶囊（`#FFE6F0 → #FFD9E7 → #FFE9DE`）改为近白粉底 `linear-gradient(120deg,#FFF9FB 0%,#FFF2F8 55%,#FFF8FA 100%)`，描边由 `#F3A6C2` 淡到 `#FADDE9`，字色由 `#8E2E56` 柔到 `#96506F`（对比 5.29:1）；左侧竖条改为细淡粉（`#F7B9CF → #FFD9E6`，不透明度 .75）
- 选中项图标：白底 + 各自马卡龙色（不再统一染深玫红）+ 一圈极淡内描边 `#FBE4EE` + 同色柔光；未选中图标保持彩色圆角色块，选中与未选中只差「底变白、字变淡」
- 页签 / 胶囊 / 分页 / 主帖分栏 / 通知页签的选中态同步减淡：`linear-gradient(180deg,#FFF9FB,#FFEFF6)` + 描边 `#F8D6E4` + 字色 `#96506F`；未读条目底色 `#FFF4F8`、当前身份卡 `#FFF6FA` 收尾
- 角标数字底色压深到 `#BE4576 → #C24C7C`，白字对比 4.88:1 仍达标
- 深色模式：选中态改为 `#30222B → #2C2027` 一层雾粉 + 描边 `#4E3542` + 字色 `#F5C6D8`，图标底 `#382932`
- 改动：`css/blush.css` 第 14 节、`server.py`（`VERSION=17.3.1`）、`README.md`；浏览器实测选中态计算样式与深色模式，控制台 0 报错

### v17.3 旗舰版 · 配色升级：「樱雾花漾」—— 淡粉底色 + 柔光晕染 + 马卡龙多彩图标

**一、设计判断（回应「雾彩四色太素雅、要淡粉底、图标要多彩、女性视角」）**

- v17.2 的参考图色组是「素雅教学示范」：四组低饱和雾彩 + 大量留白，适合做汇报幻灯片，但作为每天用的工作台缺少情绪与辨识度；
- v17.3 保留「浅底 + 深墨字」的柔和关系，把底色换成**带粉调的雾面白** `#FFF7FA`（不是粉红墙），再用 4 处大半径低透明度的径向柔光把粉 / 紫 / 桃 / 薄荷晕开；底色越安静，前景马卡龙图标越鲜亮；
- 图标不再统一色相：**11 色马卡龙**（樱粉 / 珊瑚 / 蜜桃 / 奶油 / 薄荷 / 湖青 / 天空 / 丁香 / 梅紫 / 抹茶 / 云雾），侧栏 24 个入口逐一配色（相邻不撞色），配色坊入口用四色渐变；图标色块外发光（同色系柔光），选中项为樱花粉渐变胶囊 + 白底图标；
- 柔光三件套：① hero 区多层径向柔光 + 缓慢流动的 aurora（减少动效偏好下停）；② 卡片粉调光晕阴影（`rgba(214,120,160,.55)` 大半径低透明度）；③ 按钮 / 胶囊 / 图标同色系柔光投影。

**二、令牌（`css/blush.css` 覆盖 v15.css / wucai.css，最后加载）**

| 角色 | 浅色 | 深色（粉紫夜色） |
|---|---|---|
| 画布底 | `#FFF7FA` + 四处柔光 | `#221A20` + 低透明粉紫光晕 |
| 卡片 / 纸面 | `#FFFFFF` / `#FCEFF5` | `#2C2229` / `#2C2128` |
| 墨 / 次墨 / 弱化 | `#4A3340` / `#7A6272` / `#7C6674` | `#F8EFF4` / `#CDB9C5` / `#B49DAC` |
| 分隔线 | `#F4DFE8` | `#41303A` |
| 主色（链接 / 悬停） | `#B84570`（深 `#9E3560`） | `#F2A0C0` |
| 主按钮胶囊 | 渐变 `#FFD9E6 → #FFC2D8 → #FFD7C6`，描边 `#F09DBD`，字 `#7E2247` | 渐变 `#8A4466 → #7A3A5C → #8A4E46`，描边 `#A85C80`，字 `#FFE4EE` |
| 导航选中 | 渐变 `#FFE6F0 → #FFD9E7 → #FFE9DE`，描边 `#F3A6C2`，字 `#8E2E56` | 渐变 `#4A2838 → #472838 → #3E2C2A`，描边 `#7A4260`，字 `#FFC6DA` |
| 点缀标签（莓红） | `#B8406F` | `#F0A3BE` |
| 危险 | `#C2455F` / 浅 `#FFE3E8` | `#D46A85` / 浅 `#45242E` |

**马卡龙 11 色图标色（浅底 / 深字，对比度均 ≥ 5.2:1）**

| 色名 | 浅底 | 深字 | 对比度 | 色名 | 浅底 | 深字 | 对比度 |
|---|---|---|---|---|---|---|---|
| 樱粉 | `#FFE3EE` | `#A33160` | 5.52 | 天空 | `#E3EFFF` | `#2B56A0` | 6.14 |
| 珊瑚 | `#FFE4E4` | `#A63A3A` | 5.31 | 丁香 | `#EFE7FF` | `#5B3A9B` | 6.95 |
| 蜜桃 | `#FFE8DB` | `#9A4A22` | 5.28 | 梅紫 | `#F3E4F2` | `#7A3A6E` | 6.47 |
| 奶油 | `#FFF3CF` | `#7D5A10` | 5.68 | 抹茶 | `#EAF5D9` | `#4F6B1F` | 5.37 |
| 薄荷 | `#DDF6EC` | `#196A57` | 5.70 | 云雾 | `#F0EEF6` | `#5A5568` | 6.23 |
| 湖青 | `#DDF3F6` | `#176277` | 5.98 | | | | |

**三、改动范围**

- 新增 `css/blush.css`（13 节，`index.html` 中置于 `wucai.css` 之后）：令牌覆盖、淡粉柔光画布与樱粉点阵、11 色图标色与逐路由配色、侧栏 / 顶栏 / 卡片 / 按钮 / 胶囊柔光化、论坛与身份 / 治理 / 影音 / 学科 / 欢迎卡 / 展示横幅 hero 重染、欢迎卡与统计块四色渐变、通知未读 / 开关 / 聚焦环、工具箱「随机点名」舞台改樱雾、深色模式「粉紫夜色」全套
- `index.html`：`theme-color` `#FFF7FA`，favicon 底 `#FFD3E2` / 字 `#8E2E56`，引入 `css/blush.css`
- `js/views-mediahub.js`：6 组封面渐变改樱粉 / 雾蓝紫 / 蜜桃 / 奶油 / 丁香 / 湖青
- `js/views-colorlab.js`：试配台预设改为 樱雾花漾（本站当前主题）/ 雾彩四色（参考图同款 · 素雅）/ 青简 / 暮青夜色
- `about.html` / `faq.html`：静态说明页令牌、页脚同步 v17.3；`server.py`：`VERSION = "17.3"`；`README.md` 本段

**四、校验**

- 对比度（WCAG 2.x）：正文 `#4A3340` / 底 10.84、/ 卡 11.42；次墨 5.50；弱化 5.24（底 4.97 / 柔光底 4.69）；链接 `#B84570` / 卡 5.09；莓红 `#B8406F` / 白 5.25；主按钮 `#7E2247` / 渐变两端 7.10–7.15；导航选中 6.10；11 色图标 5.28–6.95；深色模式正文 15.08、次墨 8.29、主色 7.72、主按钮 5.67、导航选中 8.68，全部 ≥ AA
- 浏览器实测（1440×900）：四层样式 `app.css → v15.css → wucai.css → blush.css` 顺序正确；首页 / 论坛 / 身份 / 通知 / 工具箱 / 影音 / 配色坊 / 深色 / 390×844 移动端截图核对；侧栏 24 个入口图标色相逐一不同；22 个路由大色块扫描：青绿残留仅剩统计第 4 格（薄荷）与配色坊参考色卡（内容本身），全部符合预期；控制台 0 报错
- 构建：`node --check` 全部 JS 通过、`python -m py_compile server.py` 通过、`build_single.py` 单文件内联 `blush.css`

### v16.9 旗舰版 · 阶段二：四类身份专属页面 + 版主徽章 + 电脑技术二级导航 + 影音上传体验 + 旧帖归档

**一、四类身份与五个专属页面（版式由本版统一设计）**

- 新增 `js/identity.js`（身份与权限矩阵）与 `js/views-identity.js`（页面），左侧导航新增「身份专区」一组，首页顶部增加身份条
- 四类身份与权限（界面与服务端双重约束：界面按身份隐藏入口，接口仍以服务端岗位权限为准）

  | 身份 | 对应账号 | 可进入页面 | 可做什么 |
  |---|---|---|---|
  | 管理领导 | 管理领导 / 管理员（需管理口令） | 管理驾驶舱 + 全部页面 | 全局数据、板块健康度、治理待办、成员与权限管理、数据导出、审核 |
  | 认证教师 | 认证教师（teacher） | 教师发展中心 + 论坛与教学页面 | 发帖回帖、上传资源、教研协作、我的待跟进话题 |
  | 学生家长 | 学生家长 / 家长朋友（guest） | 家长通道 + 论坛浏览与回帖 | 查看校园速览与家校通知、回帖、上传作品、查看成长与影音 |
  | 业余浏览者 | 未登录访客 | 校园开放日导览 + 论坛只读 | 浏览精选话题、了解三大支柱与参观路线，发帖需先登录 |

- **身份门户 `#/roles`**：当前身份条（进入我的专属页面 / 切换账号）、四张身份卡片（当前身份高亮、能力清单、"可进入 / 需 X 身份"）、9 项能力对照表（管理员 / 认证教师 / 同学家长 / 访客四列 + ✓）、徽章图例
- **教师发展中心 `#/teacherspace`**（需教师及以上）：教学工作 / 教学百宝箱 / 资源库 / 配色坊 / 我的成长 / 协同办公 快捷入口；我的待跟进话题、今日推荐参与、教研同行（成员目录）、岗位权限（发帖 / 回帖 / 附件大小 / 检索 / 协作）、最近的教育教学话题
- **管理驾驶舱 `#/leaderdesk`**（需管理领导）：成员总数 / 话题总数 / 讨论总数 / 最佳答案 / 影音资源 五项 KPI；板块健康度（教育教学 · 电脑技术 · 影音分享 · WorkBuddy 的话题数与占比、对应版主）；治理待办（待处理举报、未采纳最佳答案、旧版归档帖数、板块版主）；系统健康（实时读取 `/api/health`：运行状态 · 版本 · 数据库体积 · 磁盘剩余）；校务管理 / 数据导出 / 系统自检 / 数据看板 / 通知 / 帮助 入口
- **家长通道 `#/familyzone`**（需学生家长及以上）：今日校园速览（最新教育教学话题）、家长贴士、推荐话题、家长常见问答、隐私安全提示，入口覆盖家校共育 / 我的成长 / 学生成果 / 光影社区 / 讨论区 / 帮助
- **校园开放日 · 访客导览 `#/visitorguide`**（公开，无需登录）：三大支柱（教育教学 / 多媒体视频分享 / 电脑技术专业论坛，含电脑技术四个二级分类）、精选话题、四步参观路线、访客常见问答、登录或查看身份门户入口
- 非对应身份直接访问专属页面时显示「门禁卡」：说明当前身份与所需身份，可一键切换账号、查看身份门户或先去访客导览

**二、前台身份徽章与版主名单**

- 四个板块各设版主：教育教学 **张丽娟** / 影音分享 **李伟** / 电脑技术 **赵磊** / WorkBuddy 社区 **王芳**（`window.BOARD_MODS`，可改一处全站生效）
- 版主标识 `版主` 显示在：话题卡片作者旁、话题详情、回帖头像旁、最佳答案处（与 `管理员 / 认证教师 / 同学` 徽章并列不冲突）
- 论坛侧栏新增「版主名单」卡片，点击任一板块直达对应版块；板块工具条显示"本版版主：xxx"与「版主职责」弹窗（名单 + 职责说明）
- 电脑技术板块的每个话题卡片与详情标题旁显示二级分类旗标（编程开发 / 网络运维 / 办公技巧 / AI 工具）

**三、电脑技术二级导航**

- 电脑技术板块工具条下方新增二级导航： `全部 15 · 编程开发 2 · 网络运维 3 · 办公技巧 9 · AI 工具 1`（数字为该分类公开话题数，由现有话题实时归类；点击切换时同步更新说明文字）
- 分类判定：优先取话题 `sub` 字段（新发 / 编辑时必选），历史话题按标题与标签关键词归类（如 Python/脚本/开源 → 编程开发；打印机/一体机/备份/路由 → 网络运维；Word/Excel/PPT/报修/纪要 → 办公技巧；AI/提示词/大模型 → AI 工具）
- 发帖表单选择「电脑技术」时出现"电脑技术 · 二级分类"必选行（编程开发 / 网络运维 / 办公技巧 / AI 工具），切换其他板块自动隐藏；服务端 `_social_check` 校验 `sub` 必须是四个值之一，否则返回 400「电脑技术二级分类不正确」；编辑旧帖时若未带 `sub` 则自动带出归类值
- 列表 / 详情卡片同时显示二级分类旗标，筛选与搜索、排序、分页互不影响
- 支持深链接：`#/community?board=tech&sub=code`（sub 取 `code / net / office / ai`）可直接打开对应板块与二级分类；访客导览页「电脑技术专业论坛」支柱上的四个分类标签可点击直达对应筛选结果

**四、影音上传体验（光影社区）**

- 上传区新增格式提示：MP4 / MOV / WebM / MKV / MP3 / M4A / WAV / FLAC / AAC / OGG 胶囊标签 + 说明「视频优先 MP4（H.264+AAC）、音频优先 MP3 / M4A…AVI、RMVB、WMA 等老格式请先转换」，文件选择框 `accept` 同步限定
- 改为 `XMLHttpRequest` 上传（`Net.uploadXhr`），逐个文件显示：文件名、大小、**进度条与百分比**、状态（等待 / 上传中 / 已完成 / 失败原因）
- 单个文件失败不影响其余文件；失败项保留原因（如「不支持的格式，请先转为 MP4 / WebM / MP3 / M4A 等」）与「重试失败项」按钮，可重新上传；全部成功后自动发布影音条目
- 前端预检扩展名（`UPLOAD_EXT`），明显不支持的格式立即标红，不发无效请求

**五、旧版数据一次性迁移与归档**

- 启动时 `migrate_legacy_forum()` 自动执行（幂等，meta `legacy_forum_migrated` 记录时间与条数）：旧版 `posts / replies` 中未删除的 13 条帖子与 12 条回帖并入现行论坛（`post_<id>` / `cmt_<pid>`），旧板块名按映射表归入 教育教学 / 电脑技术 / 影音分享 / WorkBuddy 社区，电脑技术旧帖归入「网络运维」
- 迁移帖与回帖带 `origin:"legacy"`，前台显示「旧版归档」标记，写入人记为 `legacy_migration`
- 旧表自本版起只作只读归档，不再新增内容；管理驾驶舱「治理待办」与后台「帖文治理」页均标明归档条数与口径；v16.9 演示库迁移后为 60 个公开话题

**六、实现与部署**

- 修改：`server.py`（`VERSION=16.9`、`_TECH_SUBS` 校验与校验冻结字段、`migrate_legacy_forum`）、`js/community.js`、`js/views-mediahub.js`、`js/net.js`、`js/app.js`、`js/views-home.js`、`js/views-admin.js`、`css/v15.css`、`index.html`
- 新增：`js/identity.js`、`js/views-identity.js`
- 校验：`node --check` 全部 JS 通过、`python -m py_compile server.py` 通过、端到端 9/9 通过；本地实测游客 / 管理员（管理领导）两种视角页面与权限门禁
- 部署：仍为项目 `yandan-workbench-y70d`，线上 `https://yandan-workbench-y70d.largyun.com/`（启动时自动完成旧帖迁移，无需重新导入数据）

### v16.8 旗舰版 · 治理标识 + 数据口径（阶段一：样板工程质量底座）

- **身份徽章全站可见**：话题卡片、话题详情、回帖、最佳答案四处统一显示角色标识——`管理员`（盾牌 · 深红）/ `认证教师`（对勾 · 青绿）/ `同学`（双人 · 暖金），数据取自成员目录 `/api/members`（仅登录可见），未登录访客不暴露成员名单；首次进入讨论区自动补拉成员目录，不必刷新
- **版主署名**：讨论区列表页头自动写明「本版版主：管理员」（取自成员目录中 `role=admin` 的成员），避免"找不到责任人"
- **活跃数字带时间与口径**：讨论区头部的 话题 / 讨论 / 最佳答案 三项数字下方新增一行小字「数据实时取自校园服务器 · HH:MM 更新 · 仅统计公开话题」，数字不再是"来历不明的固定值"
- **口径说明落地两处**：
  - 校务管理 › 帖文治理页顶部说明：本页治理的是**旧版帖文库**（posts / replies 表，仅作历史归档），现行论坛（nhj / 光影社区 / 各工作区讨论区）的话题与评论保存在社区文档库（KV · social）
  - 帮助中心 › 数据服务自检卡：话题 = 未删除的 post_ 记录；回帖线程 = 有评论的 cmt_ 记录；旧版帖文库仅作历史归档，不计入此处
- **字号再提一档**：标签 11.5→12px、话题列表元信息 12→12.5px、详情页时间 11.5→12px、列表副标题 12→12.5px；新增身份徽章 11px 加粗胶囊，深浅主题各有配色
- **云托管就绪（为参赛演示上线）**：`server.py` 支持 `DATABASE_URL / DATA_DIR / BACKUP_DIR / UPLOAD_DIR` 环境变量指向持久化卷（不设时仍为原目录布局），新增 `GET /api/health` 返回 200 JSON；版本号升至 16.8，接口与数据结构不变
- **部署文件**：新增 `Dockerfile`（平台 `python-3.12` 基础镜像、运行阶段 `USER 10001`）、`.dockerignore`（本地库 / 口令 / 备份 / 上传目录不入镜像）、`deploy.manifest.json`（SQLite + `/app/data` `/app/uploads` `/app/backups` 三个持久卷、`backupBeforeDeploy: true`）
- **线上演示**：已部署至 `https://yandan-workbench-y70d.largyun.com/`（项目 ID `yandan-workbench-y70d`），首次上线已迁移本地演示数据（10 位成员 / 47 话题 / 45 组评论 / 14 条影音）

### v16.7 旗舰版 · 专业论坛体验打磨（内部标签中文化 + 影音互动补全 + 阅读舒适度）

- **讨论区标签中文化**：工作区种子话题的标签原为内部路由名（`toolbox` / `officehub` / `adminhub` / `inbox` 等），
  前台现在统一翻译为「教学百宝箱 / 协同办公 / 校务管理 / 消息中心」等中文标签；筛选仍走原值，不影响历史数据与搜索
- **影音社区互动补全**：完整包补齐 14 条影音资源（原仅 4 条）、清理 1 条空测试残留（`item_m_test_001`），
  并补充影音评论 6 条（4 个视频条目）、表情回应 4 组，打开光影社区即可看到「可播放 · 可评论 · 可回应」的完整演示
- **阅读舒适度**：论坛话题摘要 13→14px、评论正文 13.5→14.5px、评论输入框 13.5→14.5px，投屏与手机阅读更清楚
- **图标补齐**：补上被工具页引用但缺失的 `edit` 图标（此前「生成评语」按钮图标为空白）
- **零外链**：移除 `index.html` 的第三方统计脚本，断网离线演示更干净
- **文档口径校正**：现行论坛为 47 话题 / 131 条讨论 / 23 个最佳答案 / 10 位成员（此前文档中的 29/117 为早期版本数字）

### v16.6 旗舰版 · 全站论坛功能补齐（配色坊可发帖回帖 + 数据服务自检）

- **逐页审计 44 个可访问页面**（v16.6 当时口径）：3 个原生论坛（nhj / WorkBuddy 社区 / 光影社区）+ 10 个本页讨论区，覆盖当时全部 44 页；唯一遗漏的「配色坊」已补上（v22.3 已扩至 76 个路由 76/76 全覆盖）
- **配色坊讨论区**：页头新增「发起话题」按钮，页尾挂「配色坊 · 讨论区」话题列表——可发帖、点开话题回帖 / 楼中楼、点赞、表情回应、采纳最佳答案；话题带 `zone=colorlab`，与其余 9 个工作区共用 `social` 命名空间数据，一处发布、全站可见，并同时出现在 nhj 主论坛
- **讨论区入口更直白**：入口条的「查看讨论」改为「查看 / 回帖」；话题列表底部明确提示可回帖、点赞
- **帮助中心新增「讨论区与数据服务」自检卡**：现场读取 `/api/ping` 与 `/api/kv?ns=social`，显示服务模式、版本、话题数、回帖线程数、当前身份与发帖 / 回帖权限，以及全站讨论区覆盖数；「重新检测」可随时复测，服务是否正常一眼可见
- **服务端排障说明**：帮助 FAQ 补充「配色坊发不了帖怎么办」——先看自检卡的身份与权限，游客须先登录，无发帖权限由管理员调岗
- **实现**：`js/discuss.js` 增 `colorlab` 板块并暴露 `Discuss.ZONES`；`js/views-colorlab.js` 加发帖入口；`js/views-help.js` 增自检逻辑与动作；`css/v15.css` 追加 `.hp-svc-*`（纯色分层、深浅主题与手机端适配）；`server.py` 版本升至 16.6，接口与数据结构不变

### v16.5 旗舰版 · 教学工作补齐第二批（批改升级 + 调课代课 + 命题细目表）

- **「教学工作」从 9 栏扩到 11 栏**：课表日程 / 备课教案 / 教学进度 / 作业反馈 / 辅导记录 / **调课代课** / 学情成绩 / 单元设计 / **命题细目表** / 科学教学 / 素养评价
- **作业批改升级（普通型）**
  - **批改登记弹窗**：逐个学生登记交批状态、等级（优秀 / 良好 / 合格 / 待提高）、订正跟踪（无需订正 / 需订正 / 已订正）和评语，可只填一部分
  - **优秀名单**：等级为「优秀」自动进入名单，卡片上直接显示并可「一键复制名单」发班级群
  - **订正跟踪**：名单展开后每个学生名字后显示等级小字与订正圆点（橙 = 需订正，绿 = 已订正），卡片汇总等级分布、优秀名单、待订正与已订正人数
  - **顶部统计**：作业总数 / 待批改份数 / 优秀人次 / 待订正人数
  - 旧作业数据自动兼容（等级 / 评语 / 订正按需存在作业的 `grade / comment / fix` 字段，不动原有 `st`）
- **调课代课（普通型）**：调课 / 代课 / 停课 / 补课留一条记录——原上课日期与节次、班级学科、原任课与代课教师、调整后日期节次、原因、状态；待确认可一键「确认」，顶部统计总数 / 本月 / 待确认 / 已完成
- **命题双向细目表（专业型）**：一张表管一份卷——新建细目表（名称、学科年级、类型、满分、日期、状态、命题说明），逐题录入题号 / 考查内容 / 题型 / 认知层次（记忆·理解·应用·综合）/ 难度（易·中·难）/ 分值；自动算分值合计与「还差 / 超出满分」，按认知层次、题型、难度三类自动汇总题数、分值与占比，并附经验比例提示；支持打印 / 存 PDF
- **实现**：`js/views-teaching.js` 新增 `Views.swap`、`Views.spec`（含细目表详情与分布统计）；`js/views-home.js` 作业卡片与批改弹窗升级；`js/store.js` 新增 `swaps / specs / specItems` 三个本机集合；`views-hub.js` 教学工作增两栏；`css/v15.css` 追加 `.hw-sum / .hw-gtbl / .sp-*` 样式，深浅主题与手机端适配

### v16.4 旗舰版 · 教学工作补齐日常功能（普通型 + 专业型）

- **「教学工作」从 5 栏扩到 9 栏**：课表日程 / **备课教案** / **教学进度** / 作业反馈 / **辅导记录** / 学情成绩 / **单元设计** / 科学教学 / 素养评价
- **普通型（每天/每周用，3 分钟记完）**
  - **备课教案**：课题、课型、教学目标（可对标核心素养）、重难点、教学准备、教学过程、板书、作业布置（含分层）、课后反思；「填入教案框架」一键补过程/板书/作业骨架；支持复制一份当新教案；列表可展开/收起
  - **教学进度**：按周排单元与课题、计划课时、状态（未开始/进行中/已完成），一键推进状态，自动算计划课时、已完成课时与完成率
  - **辅导记录**：培优 / 补差 / 个别辅导 / 心理疏导 / 竞赛辅导，记学生、时长、效果、下次跟进日期，到期自动提醒「今天要跟进」，可标记跟进完成
- **专业型（教研 / 公开课 / 交材料）**
  - **单元设计**：大单元教学设计——大概念 / 驱动问题、素养目标、课时任务链、评价任务（表现性证据）、资源与器材、实施状态
- 新增 `js/views-teaching.js`（`.tp-*` 样式追加在 `css/v15.css` 末尾，纯色分层、深浅主题与手机端适配）；`store.js` 新增 `plans / progress / tutors / units` 四个本机集合，旧数据自动兼容、无需迁移

### v16.3 旗舰版 · 配色坊独立成页 + PS 调色术

- **独立页面**：配色坊从「协同办公」子标签改为一级页面，挂在左侧「教学教研」组（4 组 13 项，新增调色盘图标），直达地址仍是 `#/colorlab`；顶部面包屑显示「配色坊 · 教学教研」；页面顶部新增本页目录（雾彩四色 / 六个配色方法 / PS 调色术 / 试配台·对比度），点一下平滑跳转
- **新增「PS 调色术」区块**：从参考图吸色到导出成稿的完整链路，给做课件封面、班级海报、文化墙的老师照着点
  - **四步取色**：吸管 I 与取样大小（3×3 / 5×5 平均）→ 读懂 HSB → 窗口「色板」新建色板组 → 纯色填充 / 形状 / 文字三层落地
  - **PS 色板文件下载**：纯前端生成 `.aco`（v1 + v2 命名块），含 12 个按「底 / 线 / 字」命名的色块，PS「色板 → 载入色板」即用；页头与色板卡各有一个下载按钮
  - **拾色器 HSB 对照表**：四组色 × 底 / 线 / 字 的十六进制与 H/S/B 实测值（如雾蓝底 H211 S9 B98、字 H209 S57 B40）
  - **换色相小工具**：固定 S/B（10/95、32/85、55/35）只动 H，六种色相（雾蓝 / 藤紫 / 薄荷 / 苔绿 / 樱粉 / 蜜杏）一键预览三段色，可复制色值
  - **六个调色手段**：色相 / 饱和度、渐变映射、可选颜色、色彩平衡、纯色 + 柔光罩色、黑白 / 色盲校对，每个都写清「什么时候用 + 具体参数」
  - **快捷键小抄 + 导出前检查三件事**：sRGB 转换、PNG-24 / JPG 80、灰度与色盲复核
- **实现**：`js/views-colorlab.js` 重写（新增 PS 区块、ACO 生成、换色相与目录跳转），`css/v15.css` 末尾追加 `.cl-subnav / .cl-ps / .cl-hsb / .cl-hue / .cl-trick / .cl-cheat` 等样式（仍为纯色分层、不用渐变，深浅主题均适配，手机端单列排布）

### v16.2 旗舰版 · 新增「配色坊」专区

- **新专区「配色坊」**：放在「协同办公」工作区最后一个标签（深链接 `#/colorlab`，帮助中心「模块地图」与 WorkBuddy 专区首屏也可进入）
- **参考柔和粉彩「雾彩四色」**：雾蓝 `#E3EEFA` / 藤紫 `#EDECFA` / 薄荷 `#DFF1EB` / 苔绿 `#E9F0E0`，按「高亮底 + 略深描边 + 深墨字」三段式配出，深字 / 浅底对比度均在 6.4:1 以上；用一张教学流程示意图复刻参考图的粉彩便签风
- **六个配色方法**：60-30-10 角色法、一个色相三个明度、粉彩三段公式、颜色要有同伴（色盲冗余）、对比度先过关、深色模式不反相；每个方法都配小图示与一句话要点
- **两件上手工具**：试配台（雾彩 / 花信 / 青简 / 暮紫夜色四套预设，一键换肤预览整张卡片并实时显示三组对比度）；对比度小工具（输入任意文字色与底色，按 WCAG 2.2 给出 AAA / AA 判定），色板色值点一下即可复制
- **配套入口**：色板全套 CSS 变量一键复制；配色六步流程；四个常见配色误区；深浅主题均适配，手机端流程示意图自动改为纵向排列
- **实现**：新增 `js/views-colorlab.js`，样式追加在 `css/v15.css` 末尾（`.cl-` 前缀，纯色分层不用渐变，不改动全局主题令牌）

### v16.1 旗舰版 · 称呼体系与专业对标

- **岗位称呼更友好**：主理人（原论坛管理员）/ 领航教师（教研组长·年级组长）/ 学科导师（学科教师）/
  班级导师（班主任）/ 新芽教师（见习·新任教师）/ 家长朋友（访客·家长）；权限与额度不变
- **导航命名更统一**：首页「今日校园」；交流分享「nhj · WorkBuddy 社区 · 光影社区 · 家校共育 · 消息中心」；
  教学教研「教学工作 · 教学百宝箱 · 资源库」；校园管理「成长学院 · 协同办公 · 校务管理」
- **对外群体称呼**：光影记录者（小视频分享者）、技术分享官（技术分享者）、校务领航者（教学管理领导）、家长朋友、同行教师、同学们
- **帮助页额度同步**：静态岗位表与 FAQ 的附件额度更新为 2048 / 1024 / 512 / 512 / 256 / 64 MB
- **检查报告增补**：对标专业论坛 12 维度差距清单、P0/P1/P2 三阶段升级路线图、数据与免费托管速查

### v16.0 旗舰版 · 清新淡雅改版「nhj · 花信」

- **全新配色「nhj · 花信」**：奶油白底 `#FDFBF8` × 樱粉 `#D25E7C` × 薄荷 `#5FB8A2` × 蜜杏 `#DDA05C`，
  侧栏、论坛 Hero、卡片、标签、投票、表单、灯箱、工具箱、光影社区全部改为浅色柔光；
  深色模式同步改为「梅紫夜色」（侧栏 / Hero / 卡片全套深色变量，不再是墨绿深青）
- **导航更简洁**：4 组 12 项 —— 首页（今日校园）/ 社区分享（nhj · WorkBuddy 社区 · 光影社区 · 家校共育 · 消息）/
  教学工作（教学工作 · 教学百宝箱 · 资源库）/ 校园管理（成长学院 · 协同办公 · 校务管理），社区优先
- **论坛板块精简为 4 个**：教育教学（合并原「学习互助」）/ 影音分享 / 电脑技术 / WorkBuddy；
  旧数据里的 `study` 板块自动映射归入「教育教学」，历史帖子、计数、筛选、徽章都不丢
- **教学百宝箱 12 → 16 个工具**，新增「在线软件工具」分类：
  - **软件导航**：24 款精选免费软件与在线工具（办公文档 / 图片设计 / 音视频 / 教学互动 / AI 助手），分类筛选、卡片直达
  - **图片压缩**：浏览器本机 Canvas 压缩，可选最长边与画质，显示压缩前后尺寸与节省比例，一键下载
  - **文本对比**：行级 LCS 差异对比，绿色为新增行、红色为删除行，教案与通知改稿一目了然
  - **二维码生成**：网址、报名链接、通知文字一键生成二维码，可下载或复制图片地址
- **上传容量对齐**：校务管理岗位「单附件上限」输入框上限由 500MB 放宽到 2048MB，与后端 `MAX_UPLOAD = 2GB` 一致；
  完整容量表与上传建议见下方「容量与上传」
- **校务管理内容治理**：区分「nhj 话题（47 个话题 · 131 条讨论）」与旧版帖文库，新增一键进入 nhj
- **缺陷修复**：深色模式侧栏 / 论坛 Hero / 影音 Hero 仍为浅底导致文字看不清；工具箱深链接 `?tool=` 切换工具不生效；
  板块合并后筛选、计数、发帖默认板块、导师徽章同步；管理页单附件上限与后端不一致
- **验收**：15 条路由 0 报错、论坛端到端 11/11 通过、影音播放（视频 / 音频 / 外链 iframe）正常、工具箱 4 个新工具实测可用

### v15.0 旗舰版 · 新增与修复

- **全新视觉体系「nhj · 青简」**：宣纸暖白底 × 松墨深青侧栏 × 朱砂金铜点缀，衬线标题（宋体系）+ 无衬线正文，
  深浅双主题一键切换（右上角月亮/太阳按钮），全站变量级重绘
- **全局顶栏**：面包屑标题 + 全站搜索（`Ctrl/⌘ K` 或 `/` 唤起）+ 实时在线人数 + 消息 + 账号
- **论坛首页重做**：深青极光 Hero、板块分类胶囊、话题卡片（悬停浮起 / 金线扫入）、骨架屏、
  分页、右侧公约 / 签到 / 看板 / 热门 / 标签
- **话题详情升级**：阅读面板（衬线标题、约 N 分钟读完、顶部阅读进度条、代码块一键复制、图片灯箱）、
  投票 / 楼中楼 / 表情回应 / 最佳答案 / 相关话题保持可用
- **动效**：Hero 极光缓动、卡片交错入场、滚动揭示、数字滚动、按钮回弹；遵循 `prefers-reduced-motion`
- **移动端**：悬浮毛玻璃底栏、横向滑动板块、全屏话题阅读，详情打开自动回到标题（不再被评论框带到底部）
- **总览页新增「社区新鲜事」**：首页即可看到论坛热门话题，一键进入 nhj / 光影社区
- **内容种子**：47 个真实可用话题（含 10 个工作区讨论区种子话题）、
  131 条讨论、3 个投票、23 个最佳答案、10 位成员（教师 + 学生账号）
- **缺陷修复**：投票帖打开详情崩溃（`myName is not defined`）；演示账号口令与文档不一致；
  `messages.js` 启动竞态；右上角实时浮标遮挡顶栏；非首页隐藏 SEO 折叠块
- **验收**：发帖 / 回帖 / 点赞 / 投票 / 最佳答案 / 旧版帖子接口 端到端测试全部通过（见 `tools/e2e_forum.py`）

> 在线演示：<https://yandan-teaching-workbench-21514.app.workbuddy.host/?sharecode=JZFK224WLA>
> （公网沙箱无持久卷，重新发布会覆盖线上演示库；正式使用请按下方「部署」把数据放在校内）

---

## 一、它解决什么问题

| 角色 | 以前 | 现在 |
|---|---|---|
| 任课教师 | 课表在 Excel、作业在微信群、教案在 U 盘、研讨在口头 | 一个入口看清今天几节课、待批多少作业、哪条通知要回执、哪个实验要准备 |
| 领航教师 | 好课例散落在个人电脑，新人找不到 | 版块 + 学段 + 学科 + 标签，课例带**发帖提纲**，可检索、可加精、可采纳答案 |
| 学校管理者 | 过程数据看不见，检查靠翻材料 | 论坛健康度、答疑解决率、活跃教师、考勤与签到投票汇总，全部留痕可审计 |
| 家长 | 只知道「今天作业是什么」 | 公开页看作息与放学时间、通知公告、作业公示、投票结果；学生个人数据不公开 |

---

## 二、核心功能

### 1. 教学与教研
- **今日校园**：问候语 + 今天几节课 + 待批作业 + 待开实验 + 家长待回访 + 待办清单
- **课表日程 / 作业反馈 / 学情成绩 / 素养评价**：过程性记录，支持分层作业与星级评价
- **互动教研论坛**：10 个规范版块，按「小学 1–6 年级 / 初中 7–9 年级 / 全学段」分组
- **专业检索**：全站搜索、高级筛选（版块/标签/作者/时间/排序）、帖内搜索、热搜标签云、教研贡献榜
- **问答闭环**：标记已解决 → 采纳最佳答案 → 对方收到站内提醒
- **协同编辑**：多人改同一份稿子，版本号乐观锁，可回滚、可看历史

### 2. 小学科学特色（可复制的学科样板）
- 内置「前概念—探究任务—证据链—器材安全—效果反思」**五段式发帖提纲**
- 学段覆盖 1–2 / 3–4 / 5–6 / 7–9 年级，专设「初中理科教研」承接小初衔接
- 科学四维核心素养（科学观念 / 科学思维 / 探究实践 / 态度责任）与五育维度并存的表现记录
- 实验开出跟踪、观察记录、微课视频与动画播放器

### 3. 电脑技术探讨
- 「技术求助」强制五段式：环境版本 → 现象 → 完整报错 → 已试步骤 → 最终解法
- 解决后标记已解决并采纳答案，沉淀成**可检索的技术知识库**
- 一体机、课件播放、网络、打印等常见故障有现成排查模板

### 4. 校务与班级日常
- **作息与放学**（分学部公示）、**考勤**（迟到/早退/请假）、**签到**（一人一次去重）、**投票**（实名去重、结果匿名汇总）
- **课上/在校表现**：五育维度 + 科学素养、写实评语、伴随式记录
- **师生互评**：教师互评 / 学生评议 / 同学互评 + 星级
- **班级事务**：值日、座位、活动、通知
- **听评课**：雷达图观察表、评课记录
- **学期汇报 / 每周复盘**：自动汇总成可交材料

### 5. 家校联系（含家长公开页）
- 通知公告（含回执进度）、作业公示、沟通记录、回执统计
- **家长/访客公开子集**：`/api/campus/public` 只返回作息、通知、作业、投票结果
- 学生考勤明细、课堂表现、师生互评**不进公开接口**，也不进全站搜索

### 6. 资源共享（课件 / 教案 / 试卷）
- 资源类型：课件、教案、**试卷**、学习单、习题、视频、图片、观察记录、模板
- 三种通道：链接分享（离线可用）/ 共享包（.json 互传）/ 校内共享盘（服务端真文件）
- 附件按岗位限额，且统一受 **100MB 全局硬顶**约束（与 Cloudflare 免费隧道请求体上限一致）：管理员 / 领航教师 / 学科导师 / 班级导师 / 新芽教师 / 访客均 ≤100MB
- 超限由服务端返回 413 并提示当前身份与上限，前端也会预检（详见「容量与上传」）

---

## 三、权限矩阵（服务端强制）

| 岗位 | 发帖 | 回帖 | 检索 | 协作 | 单附件上限 | 治理能力 |
|---|---|---|---|---|---|---|
| 主理人 | ✓ | ✓ | ✓ | ✓ | 100 MB · 总量不限 | 版块/用户/权限组/举报/整库备份 |
| 领航教师 | ✓ | ✓ | ✓ | ✓ | 100 MB · 总量 50 GB | 加精置顶、公示作息、发起投票 |
| 学科导师 | ✓ | ✓ | ✓ | ✓ | 100 MB · 总量 20 GB | 日常教研 |
| 班级导师 | ✓ | ✓ | ✓ | ✓ | 100 MB · 总量 15 GB | 班级日常记录 |
| 新芽教师 | — | ✓ | — | ✓ | 100 MB · 总量 10 GB | 只看只回，暂不开新话题 |
| 家长朋友 | — | ✓ | — | — | 100 MB · 总量 1 GB | 只看公开页 |

> 双重校验：角色布尔矩阵 × 岗位权限组上限，两者都放行才算有权限；改岗位后旧登录立刻失效。

> **v24.0 增补**：角色体系已扩展为九类（超级管理员 / 学校管理员 / 学校领导 / 教委领导 / 教师 / 技术爱好者 / 家长 / 学生 / 访客），默认能力矩阵、注册口令限制、先审后发审核流与操作日志见下文「v24.0 更新」与 `docs/v24-角色与审核.md`；原六档岗位权限组保留为附件容量与后台治理分组，并新增 `school_admin / bureau_view / family_member / student` 四组。



---

## 四、快速开始

### 公网访问（v31.0 现网 · ngrok 免费固定域名）

> **现状纠偏**：现网实际使用 ngrok 免费固定域名 `https://stainless-underfoot-sift.ngrok-free.dev`，由 `tools/ngrok.exe` 与 `data/ngrok_token.txt` 驱动，全程 ¥0、地址永久不变；**不主推 Cloudflare 隧道**，`tools/cloudflared.exe` 仅作备用工具，`--check` 中出现的 cloudflared 行只是工具存在性检查。校内日常与领导演示主推零警告固定地址 `http://10.130.50.92:5173`。关机重启后如需开机自启，请在本机双击 `tools/安装开机自启与看门狗.bat` 安装（受管终端沙箱拦截 `schtasks.exe`，无法代为注册）；未安装前手动双击 `公网访问.bat` 一次。演示前 1 分钟三步：`tools/演示前预检.bat` → `tools/领导演示一键就绪.bat` → `tools/领导演示结束清理.bat`。以下 Cloudflare 步骤属于可选的未启用方案，勿按现网说明操作。

数据仍然存在你自己的电脑里（`data/workbench.db`），通过 ngrok 把本机 5173 端口映射到永久不变的 https 固定域名：

```text
双击  公网访问.bat          → 3 PASS 自检；已在线时复用服务与隧道，不重复起进程
双击  tools/领导演示一键就绪.bat → 自检 + 载入【演示样例】+ 打印首访话术
演示结束双击 tools/领导演示结束清理.bat → 精确还原真实基线
```

- 免费额度：1 GB/月流量、2 万次请求/月，每月 1 号重置；首访浏览器若出现 `ERR_NGROK_6024` 提示页，点「Visit to continue」写入 7 天 Cookie 免打扰，前端站内请求已带 `ngrok-skip-browser-warning` 跳过头；遇 `ERR_NGROK_9009` 多为代理环境变量触发，清除代理后恢复。用量条见页面右上角，`tools/usage_guard.bat` 可留快照。
- 如需评估 Cloudflare 命名隧道（需自有域名，产生域名注册费），见 `docs/ngrok切换Cloudflare清单.md`；离线自检运行 `公网访问.bat --check`。
- **只有真实捕获 ngrok 隧道就绪日志后才会宣布地址就绪**并复制到剪贴板、写入 `data/公网地址.txt`；token 无效或隧道未授权会给出精确排查指引，不会谎报成功，也不会静默降级为随机临时地址。
- **掉线自动重连**，固定域名始终不变；**窗口不要关**，关掉隧道即失效。
- **随时看到当前公网地址**：本机打开后看左侧栏底部「公网地址：…」（数据来自 `GET /api/public-url`，读 `data/公网地址.txt`）。
- 应急临时通道需显式指定，如 `python 公网访问.py --backend tmole`；也可把整包放到云服务器 `python server.py`（包内已带 Dockerfile）或在学校路由器做端口映射。
- 公网安全已处理：管理员口令不再写死在前端（登录框只帮填姓名，口令看 `data/admin_code.txt`）；
  `/data/*`、`/server.py`、`/backups/` 等敏感路径公网访问一律 404；备份列表仅管理员可读；
  登录连续错 5 次冷却 60 秒、同一 IP 10 分钟最多注册 5 个号（按 `CF-Connecting-IP` / `X-Forwarded-For` 识别真实来源）。
- 公网联调脚本：`python tests/test_public.py https://你的公网地址`（首页 → AI 助教访客提问 → 登录 → 发帖 → 回帖 → 管理接口 → 清理测试贴，20 项）。
- **AI 助教在公网下**：未登录也能直接问（每分钟 5 次，记录标记「访客」）；隧道断了页面会自动显示「正在重新连接」并每 5 秒重连，期间可用本地离线知识问答。
- 公开演示请勿存放真实师生隐私数据；正式使用建议用源码包空库启动（首次启动自动生成新口令）。

### 环境
- Python **3.9+**（Windows / macOS / Linux 均可，无需 pip install）
- 浏览器：Edge / Chrome / 360 等现代浏览器

### 本机运行
```bash
cd teacher-workbench
python server.py
# 打开 http://127.0.0.1:5173
```
Windows 也可双击 `start.bat`。

### 校内局域网共享（推荐日常使用）
```bash
PORT=8080 python server.py
# 同事访问 http://<你的内网IP>:8080
```
首次启动会自动建库并生成管理口令，见 `data/admin_code.txt`。

### 公网访问（固定地址方案）
见上文「公网访问（v26.1 · Cloudflare 固定域名隧道正式方案）」与 `公网访问说明.html`：
1. **固定域名（推荐，正式方案）**：填好 `data/cloudflare_token.txt` 与 `data/固定地址.txt` 后双击 `公网访问.bat`；
   内置 `tools/cloudflared.exe`，地址永久不变、不受 429 影响、单附件/请求体上限 100MB；
2. **云服务器**：把整包放到服务器 `PORT=<端口> python server.py`，前面加 Nginx/HTTPS（包内带 Dockerfile）；
3. **临时应急**：`python 公网访问.py --backend tmole`（显式指定，不会自动替代固定隧道）。

### 账号
- 管理员：姓名 `管理员`，密码见 `data/admin_code.txt`（首次启动自动生成，**别外传**）
- 教师：点「注册」，填姓名 + 学科 + 密码（≥6 位），选「教师」
- 演示库账号（仅演示）：张丽娟 / 李伟 / 陈晓 / 王芳 / 赵磊 / 刘敏 / 周航（教师）、林小雨 / 陈一鸣（学生访客）；口令为演示库随机口令，正式使用前请在「校务管理 → 用户与权限」停用或重置
- v19.0 三个新功能入口：`#/evidence`（使用证据四本账，公开只读）、`#/lessonai`（AI 备课与讲评，教师/管理员）、`#/toolbox?tool=comment`（五育评语，教师/管理员）

### 容量与上传（v26.1 核对）

| 项目 | 数值 | 说明 |
|---|---|---|
| 单个附件硬顶 | **100 MB** | `server.py` 的 `MAX_UPLOAD`，与 Cloudflare 免费隧道请求体上限一致，超过返回 413 |
| JSON 接口请求体 | 8 MB | 纯文字元数据（发帖、评论、协作文档） |
| 磁盘安全线 | 剩余 < 2 GB 停止接收 | `DISK_RESERVE`，避免把磁盘写满 |
| 数据库文件 | 约 0.5 MB（47 话题 / 131 评论 / 10 成员） | 文字只占极小空间，真正占地方的是视频 |
| 自动备份 | 每 6 小时一次，保留 14 份 | `backups/auto/` 里的 `.db` 快照，不含附件 |

岗位附件额度（校务管理 →「用户与权限」可改，改完立即生效）：

| 岗位 | 单文件上限 | 总空间 |
|---|---|---|
| 主理人 | 100 MB | 不限 |
| 领航教师 | 100 MB | 50 GB |
| 学科导师 | 100 MB | 20 GB |
| 班级导师 | 100 MB | 15 GB |
| 新芽教师 | 100 MB | 10 GB |
| 家长朋友 | 100 MB | 1 GB |

**上传大视频的建议**
- 1080P MP4（H.264 + AAC）最通用，1 分钟约 30–60 MB；单文件控制在 512 MB 以内，手机与老旧电脑都能流畅拖动进度条
- 更长的课堂录像先压到 720P，或上传到 B 站 / 腾讯视频后把链接贴进「光影社区」，站内以 iframe 播放，不占本地空间
- 总空间按岗位累计（`attach_log` 台账），后台「维护备份 → 容量看板」可随时查看已用 / 剩余
- 本机磁盘 477 GB、可用约 117 GB，足够存放数百节 40 分钟 1080P 课程录像；换机器时只需拷贝 `data/` 与 `share_files/`

### 上传 GitHub 与免费域名（v16.0 说明）

先给结论：**GitHub Pages 只能托管纯静态网页，跑不了 `server.py`（Python 后端 + SQLite + 上传）**。

- **只想要展示页 / 作品集**：把 `index.html`、`app.css`、`css/`、`js/`、`about.html`、`faq.html` 推到 GitHub 仓库，
  在仓库 Settings → Pages 选分支开启，得到 `https://<用户名>.github.io/<仓库名>/`。
  此时网站自动降级为「单机模式」：数据存浏览器 localStorage，换电脑不同步，不能发帖到全校 —— 适合做宣传页，不适合做真论坛。
- **想要真正的动态论坛**：源码照常放 GitHub 做版本管理，部署选支持 Python 的托管：
  | 平台 | 免费额度 | 注意 |
  |---|---|---|
  | Render（Web Service） | 免费实例 750 小时/月 | 15 分钟无访问会休眠，冷启动约 1 分钟；免费实例磁盘是临时的，**重启会丢数据**，需挂持久盘或定期下载备份 |
  | Zeabur / Railway | 有试用额度 | 部署简单，务必绑定持久卷 |
  | Hugging Face Spaces（Docker） | 免费 CPU | 适合演示，重启会重置部分文件 |
  | 校内常开电脑 + 内网穿透 / 学校小服务器 | 最稳 | 数据留在校内，推荐日常使用 |
  启动命令 `python server.py`；平台会注入 `PORT` 环境变量，代码已读取 `PORT`；首次启动自动建库并生成 `data/admin_code.txt` 管理口令。
- **免费域名**：`*.onrender.com`、`*.zeabur.app`、`*.hf.space` 等子域名自带免费 HTTPS；
  想要自己的域名可买一个（.com/.cn 通常几十元/年）再用 CNAME 指过去。
- **上传前必看**：不要把 `data/workbench.db`、`data/admin_code.txt`、`share_files/`、`backups/` 推到公开仓库
  （里面有真实账号哈希、学生信息与上传文件）。仓库已带 `.gitignore`；打 GitHub 源码包用
  `python build_github_package.py`（自动剔除数据库、口令、备份与附件）。

---

## 五、目录结构

```
teacher-workbench/
├── server.py              # 后端：HTTP 服务、SQLite、权限、FTS5、全部接口
├── index.html             # 单页入口
├── app.css                # 全站基础样式
├── css/v15.css            # v16 覆盖主题「nhj · 花信」（清新淡雅，深浅双主题）
├── js/
│   ├── app.js             # 导航、路由、事件委托
│   ├── net.js             # 服务器模式网络层与论坛/后台接管
│   ├── net-plus.js        # 专业检索、会员中心
│   ├── views-*.js         # 各业务页面
│   └── motion.js          # 弹力/重力动效引擎
├── data/
│   ├── workbench.db       # SQLite 数据库（首次运行自动创建）
│   └── admin_code.txt     # 管理员口令（首次运行自动生成）
├── build_single.py        # 生成单文件离线演示版（单文件演示版.html）
└── build_github_package.py# 打 GitHub 源码包（不含数据库、口令、备份与附件）
```

---

## 六、数据与安全

- **数据在哪**：全部在 `data/workbench.db` 一个文件里，SQLite 事务 + 外键 + 审计表
- **备份**：后台「数据库表 → 下载整库备份」用 SQLite `backup()` 生成一致性快照
- **密码**：PBKDF2 加盐哈希存储，后台与 SQL 查询都只显示掩码
- **限流**：登录连续失败会锁定，防暴力猜解
- **敏感路径**：`server.py`、`data/workbench.db`、`data/admin_code.txt` 不可通过网址下载
- **学生数据**：校园日常全量接口要求登录；公开接口只给学校该公开的四类信息
- **无外链**：页面不依赖 CDN、字体或第三方接口，断网也能用（统计脚本可删除）

---

## 七、各学科怎么用（通用模板）

平台不绑定具体学科：版块、学段、学科、评价维度都是配置项。

| 学科 | 建议主版块 | 发帖提纲要点 |
|---|---|---|
| 科学 | 小学科学课例 / 实验教学 | 前概念 → 探究任务 → 证据链 → 器材安全 → 效果反思 |
| 语文 | 教学研讨 | 文本解读 → 任务群设计 → 语言实践 → 评价证据 |
| 数学 | 教学研讨 / 跨学科项目 | 情境 → 问题串 → 变式 → 思维外显 |
| 英语 | 教学研讨 | 主题语境 → 语篇 → 交际任务 → 输出评价 |
| 物理 / 化学 / 生物 | 初中理科教研 / 实验教学 | 现象 → 假设 → 方案 → 数据 → 结论 → 误差分析 |
| 历史 / 地理 / 道法 | 教学研讨 / 班级管理与德育 | 史料/情境 → 问题链 → 论证 → 现实联结 |
| 信息科技 | 电脑技术与信息化 | 环境版本 → 现象 → 报错 → 已试步骤 → 解法 |
| 音乐 / 美术 / 体育 | 跨学科项目 / 班级管理与德育 | 任务 → 示范 → 练习 → 展评 |

**推广三步**：先在一个学科组跑通「每周一课例」→ 把版块与评价维度改成本校口径 → 全校按岗位开账号。

---

## 八、教师的一天（演示脚本）

1. **07:50** 打开「今日校园」：今天 3 节课、2 份作业待批、1 条家长会通知要回执
2. **08:20** 「课表日程」看班级与教室，点开课例参考上节课的反思
3. **10:00** 「互动教研」发一条课例帖，按五段式提纲填，附件上传课件与试卷
4. **12:30** 「作业反馈」批改并登记分层作业完成情况
5. **14:00** 「校园日常」登记一名学生迟到，给一条课堂表现写实记录
6. **15:20** 「家校联系」发作业公示，家长在公开页看到；回执数实时更新
7. **16:30** 「每周复盘」看一眼本周答疑解决率与活跃教师，决定下周教研主题

---

## 九、常见问题

**Q：端口被占用？**
`PORT=8080 python server.py` 换一个端口；或先关掉占用 5173 的程序。

**Q：同事打不开？**
确认在同一网段、防火墙放行端口；用 `http://内网IP:端口` 而不是 `127.0.0.1`。

**Q：能不能直接放公网？**
可以，但请先改管理员口令、开启 HTTPS、定期下载整库备份；学生数据建议只在校内网可见。

**Q：数据库损坏怎么办？**
服务端已用 SQLite `backup()` 做快照下载；恢复时停服务，用备份文件替换 `data/workbench.db`。

**Q：要装什么依赖？**
零依赖，Python 标准库即可。FTS5 若系统 SQLite 未编译，会自动降级为 LIKE 扫描，搜索不失效。

---

## 十、说明

- 本仓库是**可运行、可验证的工程实现 + 教学设计骨架**，具体校情、账号分工、评价口径需学校审核确定
- 演示数据仅用于展示，正式使用前请删除或替换演示账号
- 不替代学科导师的专业判断（史实、反应原理、生物机制等以教材与教研组结论为准）
- 跨学科主题学习建议不少于本学科总课时的 **10%**（义务教育课程方案通用要求）

---

---

## 十一、v4.0 新增（视觉 · 物理 · 补页）

| 变化 | 说明 | 在哪看 |
|---|---|---|
| 手绘图标 | 28 个图标重绘为线条不直、起收笔出头的手绘风，叠 SVG 位移滤镜做抖动；描边 1.55px 保证大屏可读 | 左侧 29 项导航、页签 |
| 手绘分隔符 | wave / brush / dash 三种，另有带标签分隔标题与标题手绘下划线 | 便签墙、帮助中心、各页章节之间 |
| 重力 · 粉笔屑 | canvas 逐帧：重力 0.075、地面反弹 -0.34、横向摩擦 0.86；点横幅可撒一把 | 互动教研品牌横幅 |
| 重力 · 便签墙 | DOM + transform：重力 0.5、反弹 0.28、便签互相碰撞分离；可拖拽、可甩出、可修改取下 | 管理 → 便签墙 |
| 卡片入场 | CSS 两次回弹（0.58s），只作用于统计卡/重点卡 | 今日校园 |
| 帮助中心 | 28 个入口的模块地图、六档岗位权限表（读真实配置）、快捷键、8 条 FAQ | 设置 → 帮助中心 |
| 论坛三补 | 楼层号 #1#2#3、引用回复（带作者、最多 4 行）、草稿按帖保存；Ctrl/⌘+Enter 直接发 | 帖子详情 |
| 无持久化负担 | 便签存 `kv?ns=board`，无新表、无迁移；关重力不影响功能；遵循 reduced-motion | — |

---

## 十二、v5.0 新增（把提醒的回路接上）

v4.0 之后最明显的短板不是版面，而是**回路**：系统一直在写站内提醒，老师却看不到。
v5.0 补齐这条链路，并顺手补掉四个日常会碰到的缺口。

| 变化 | 说明 | 在哪看 |
|---|---|---|
| 消息中心 | 六个分类页签（全部 / @提及 / 回复 / 采纳 / 举报 / 系统）、分页、分类计数、未读圆点；点一条即标已读并跳到对应帖子 | 教研 → 消息中心 `#/notify` |
| 未读徽标 | 左侧导航显示未读数；30 秒轻量轮询一次，页面在后台时不请求 | 左侧导航 |
| 版块订阅 | 消息中心右侧一键订阅 / 取消，状态存数据库；订阅过的版块卡标题后带 ★ | 消息中心 · 论坛版块卡 |
| 「N 新」角标 | 按「上次进入该版块的时间」算新帖；没进过的版块不显示，自己发的不算；进版块自动打点 | 论坛版块体系 |
| 附件在线预览 | 图片 / PDF / 视频 / 音频 / 文本在页面内直接看，视频支持拖进度条（206 分段） | 帖子与回复的附件旁「预览」 |
| 内联安全边界 | 只有白名单类型内联；html / svg / docx / zip 仍走下载；内联带 nosniff + 严格 CSP | 服务端 `inline_mime()` |
| @ 提及补全 | 输入 @ 弹同事候选，↑↓ 选择、Enter 插入；只读姓名与学科，不含管理信息 | 回复框 / 发帖正文 |
| 老问题修复 | ① 提醒文案不再出现 `posts#…` 内部编号② 上传附件的 URL 不再被丢弃，别人点得开，且只接受本站共享盘路径③ 同秒发帖不再漏算「N 新」 | — |

新增两张小表（主键去重，无迁移负担）：`sub(uid, board, at)`、`board_seen(uid, board, at)`。

---

## 十三、v6.0 新增（让记录交得出去）

前几版把记录做全了，但记录只能「在网页上看」：老师要交材料抄不出来，学校要报表凑不齐，
学期末要归档搬不走。v6.0 把这一步接上。

| 能力 | 说明 | 入口 |
|---|---|---|
| 11 类记录导出 | 帖子 · 回帖 · 考勤 · 签到 · 投票 · 表现 · 互评 · 成员 · 文档 · 资源 · 留痕 | 治理 → 数据导出 `#/export` |
| CSV 直接进 Excel | UTF-8 BOM + CRLF，双击就开，中文不乱码；时间统一成「日期 时分」 | 每行「下载 CSV」 |
| A4 打印视图 | 学校抬头 + 行数 + 导出人 + 签字栏，横向，Ctrl/⌘+P 直接进档案盒 | 每行「打印视图」 |
| 范围按岗位收紧 | 管理员/领航教师全校；其他老师只看本人（自己发的帖、自己记的考勤与表现） | 服务端 `export_pack()` |
| 导出留痕 | 每次导出写一条：谁、什么时候、导了哪类、多少行 | 操作留痕 / 导出页右侧 |
| 整库归档 | 一键下整库 `.db`，换机器、重装、上级检查前留底 | 导出页右侧（仅管理员） |

**批判性设计**：不做 .xlsx 生成。带格式的 xlsx 要引第三方库，与「纯标准库、整个文件夹搬走就能跑」
冲突；CSV 在 Excel 里另存一下即可，图表也更自由。这条边界写在说明文档里，不含糊。

**版本**：v6.0 · 2026-12
**技术栈**：Python 标准库 HTTPServer + SQLite（含 FTS5）+ 原生 HTML/CSS/JS

---

## 十四、v6.1 新增（把「用久了会出事」的地方补上）

v6.0 解决了数据出得去；v6.1 解决数据**留得住、看得清、不会把盘撑爆**。
这一版没有新页面，只有后台「维护备份」多了一张卡，和四个默认在跑的后台动作。

| 能力 | 做法 | 阈值 / 频率 |
|---|---|---|
| 自动备份 | SQLite 官方 backup 接口做一致性快照，备份前 `PRAGMA quick_check` | 每 6 小时 · 保留 14 份 |
| 日志保留期 | 只删日志类数据，不碰内容与账号 | 审计 365 天 / 检索词 90 天 / 已读提醒 180 天 / 在线状态 2 天 |
| 容量看板 | 库 + WAL + 附件 + 备份 + 磁盘，按真实字节；含最大的 5 个附件 | 后台 → 维护备份 |
| 岗位总空间配额 | 超限回 507，带「已用多少、再传多少会超」 | 后台可调，立即生效 |
| 磁盘安全线 | 剩余低于 2GB 暂停收附件，避免写满崩溃 | 2GB |
| 单文件硬顶 | 无论什么岗位，一律不超过 200MB | HTTP 413 |
| 健康检查 | `/api/healthz` 无需登录，返回 ok/warn/danger | 交给网管做监控 |
| 附件台账 | `attach_log` 记谁传的、多大、何时；配额与占用都靠它 | 新表，旧文件单列"未纳入台账" |

**结构版本**：`meta.schema_ver = 7`。以后每次加表/加列都 +1，升级后首次启动会写一条
「数据结构升级 x → y」的审计记录 —— 三台机器分别升到第几版，一查就知道。

**边界**：不做 .xlsx、不做云同步、不自动删附件（删不可逆，改成列出来由人决定）、
不做个人级权限覆盖（一人一岗，40～80 人规模够用）。这些取舍都写在
`v6.1后期维护说明.txt` 里，含《数据维护制度》与《数据字典与接口约定》两份建议稿。

**版本**：v6.1 · 2026-12
**技术栈**：Python 标准库 HTTPServer + SQLite（含 FTS5）+ 原生 HTML/CSS/JS

---

## 十五、v7.0 新增（对外交换：手机通知 / 学籍与区平台 / 健康晨检）

v6.x 把"自己用"这条线做完了；v7.0 补的是"对外"这条线。

| 能力 | 做法 | 说明 |
|---|---|---|
| 学生主数据上服务器 | 新表 `stu` + `/api/stu`，前端名单改"服务器权威 + 本地缓存" | 这是所有对接的地基：没有全校名单，学籍与健康都没有落点 |
| 手机通知 | 企业微信群机器人，`outbox` 队列 + 5 秒合并 + 4 次重试 | 网页发不了 Web Push，借企业微信是唯一现实路径 |
| 学籍/区平台交换 | CSV 模板双向，表头自动识别（含别名），导入先看差异 | 多数区县只给模板，不给 API；给 API 时再加适配层 |
| 健康晨检 | 新表 `health`，一天一班一轮，异常自动提醒，可导出上报 | 体温 ≥37.3 或填了缺课原因即触发 |
| 名单导入升级 | 支持上传 CSV（自动探 GBK）+ 粘贴，先算差异再写库 | 只改文件里真的有值的字段，不会清空其他列 |

**结构版本**：`meta.schema_ver = 8`；新增 `stu` / `health` / `outbox` 三张表，不动旧表。

**三条硬边界**（写在代码注释与说明文档里）：
1. 网页不能直接发手机推送，必须借企业微信（且服务器要能出外网）；
2. 对接以"标准表 + 模板"为主，不是万能对接器，接口要等对方给文档；
3. 名单与晨检属未成年人信息，家长朋友档一律读不到。

**版本**：v7.0 · 2026-12

---

## 十六、v11.0 新增（nhj · 办公中心 · 教学百宝箱）

v10 把光影社区打磨成专业影音论坛；v11 补齐「论坛 + 办公 + 教学工具」三块拼图。

| 模块 | 入口 | 关键能力 |
|---|---|---|
| nhj | `#/community` | 4 大板块、标签筛选 / 搜索 / 排序 / 分页；话题详情带投票（可多选 / 匿名 / 截止）、6 种表情回应、收藏、举报；**楼中楼**任意层嵌套评论，评论可点赞、可回应、可 @ |
| 信任与徽章 | `#/profile` | 成长值 = 发帖×6 + 评论×2 + 获赞×2 + 获回应 + 投票×3；TL0 新苗 → TL4 领航；10 枚徽章，解锁即弹提示并放彩带；社区贡献榜 |
| 私信 | `#/messages` | 一对一会话、未读数、正在输入提示、Enter 发送、草稿保存；服务端只允许会话双方读写（写别人的会话回 403） |
| 实时推送 | 全站右上角胶囊 | WebSocket `/ws` → SSE `/api/stream` → 8 秒轮询 三级降级；在线人数与成员所在页面；新帖 / 回帖 / 点赞 / 投票 / 私信免刷新到达 |
| WorkBuddy 社区 | `#/wbcommunity` | 只显示 WorkBuddy 版块；与 WorkBuddy 专区（能力手册）配合，发帖互动规则同 nhj |
| 办公中心 | `#/office` | 文档：富文本 + 模板 + 导入 .docx / 导出 .doc / 打印；表格：公式 SUM/AVERAGE/MAX/MIN/COUNT + 单元格引用、改数整表重算、导入导出 CSV/.xls/.xlsx；演示：多页 + 5 套主题 + 全屏放映 + 导出 .pptx / HTML 课件；登录后 KV `office` 同步 |
| 教学百宝箱 | `#/toolbox` | 随机点名（不重复）、课堂计时（环形倒计时 + 提示音）、随机分组（均衡分配）、口算练习（按学段与运算出题，可打印）、小组积分、幸运转盘（Canvas）；名单与积分只存本机 |

**数据**：不改旧表结构。社区存 `kv(ns=social)`：`post_` / `cmt_` / `pl_` / `u_` /
`report_` / `dm|甲|乙` / `dmread|姓名`；办公存 `kv(ns=office)`。
服务端 `KV_NS` 增加 `social`、`office`，并对 `dm|` 键做归属校验。

**新增接口**：`GET /api/members`、`POST /api/typing`、`GET /ws`（WebSocket）、
`GET /api/stream`（SSE）；`/api/ping` 返回 `version: "11.0"`。

**新增脚本**：`js/realtime.js`、`js/community.js`、`js/messages.js`、
`js/views-office.js`、`js/views-toolbox.js`。详细说明与验证记录见
`v11.0 社区与教学百宝箱说明.txt`。

**版本**：v11.0 · 2026-12

---

## 十七、v12.0 新增（论坛专业增强 · 数据安全与治理）

按 Discourse / Flarum / NodeBB / 校园社区能力矩阵补齐「长期可运营」能力。

| 方向 | 能力 | 说明 |
|---|---|---|
| 数据校验 | 服务端逐键校验 `social` | 话题 / 评论 / 投票 / 资料 / 举报 / 私信均有 schema、长度、取值与权限校验；改包、冒名、伪造他人点赞或投票返回 403，敏感词与非法结构返回 400 |
| 写入限流 | 分桶滑动窗口 | 发帖 / 评论 / 投票 / 举报 / 资料各自限额，超限 429；单键 200KB、单话题 3000 评论、单会话 5000 私信 |
| 内容治理 | 审核中心 + 回收站 | 管理员：举报列表（查看 / 已处理 / 忽略 / 删除违规内容）、已删话题与评论恢复、编辑历史保留最近 5 版 |
| 数据维护 | 体检 + 备份 | `GET /api/forum/health` 检查 JSON 与引用关系；`GET /api/forum/backup` 导出社区 JSON（自动排除私信）；`/api/ping` 返回 `forum` 统计 |
| 互动增强 | 提醒 / 关注 / 草稿 / 编辑器 / 图片 / 屏蔽 / 签到 | 互动提醒（回复 / @ / 关注话题）、关注话题、本地草稿箱、Markdown（代码块 / 列表 / 引用 / 链接 / 图片）、正文图片上传、屏蔽用户、编辑历史、每日签到（累计 3 天解锁「坚持打卡」徽章） |
| 修复 | 搜索与排序 | 搜索框输入即筛（跨全部板块且不丢焦点）、排序下拉生效；从 WorkBuddy 社区返回不再停留在 wb 版块 |

**接口**：`GET /api/forum/health`、`GET /api/forum/backup`（仅管理员）。
**响应头**：页面新增 `X-Frame-Options`、`Referrer-Policy`；JSON 增加 `X-Content-Type-Options`、`Referrer-Policy`。
**验证**：API 安全用例 53/53 通过；浏览器交互与移动端 7 页无溢出；线上 `version: "12.0"`。

**版本**：v12.0 · 2026-12-15

---

## 十八、v13.0 新增（nhj 升级 · 最佳答案 · Atom 订阅 · 安全加固）

| 方向 | 能力 | 说明 |
|---|---|---|
| 品牌更名 | 青禾 → nhj | 导航、标题、Hero、公约、私信与分享文案统一为「nhj」 |
| 说明去重 | 首页摘要 + about/faq | 首页折叠块只留定义、摘要与入口；`about.html`、`faq.html` 更新到 v13.0 真实功能 |
| 最佳答案 | 采纳 / 取消采纳 | 话题作者或管理员采纳评论；话题显示「已解决」，评论区顶部展示最佳答案卡片；排序新增「只看已解决 / 只看待解决」；新徽章「解惑达人」（共 12 枚）；服务端校验引用与权限 |
| 订阅 | Atom 源 `/feed.xml` | 最新 30 个公开话题，排除已删除/私信/举报；自动发现链接，分享码透传 |
| 发现 | 热门话题榜 | 侧栏按浏览、点赞、回应、回复、精华综合排序取前 5 |
| 安全 | CORS / CSP | 接口仅对同源 Origin 回显 ACAO；页面响应增加 Content-Security-Policy（object-src 'none'、base-uri 'self'、frame-ancestors 'self' 等） |
| 隐私 | 读取隔离 | `dmread|姓名` 仅本人可读；`report_*` 仅管理员可读 |
| 上传 | 扩展名黑名单 | 拒绝 .html/.htm/.svg/.js/.php/.exe/.bat 等 30 类危险后缀，返回 400 |
| 防灌水 | 重复标题拦截 | 同账号 5 分钟内重复标题发帖返回 429 |
| 修复 | 深链路打开 | `#/community?post=xxx` 刷新后数据未就绪自动重试；新组件 SVG 图标尺寸约束 |

**接口**：新增 `GET /feed.xml`（Atom）；`/api/kv` 的 `best_<话题id>` 校验；`GET /api/forum/health` 增加 `bestAnswers` 与引用校验。
**验证**：`verify_v13/test_v13.py` 38/38 通过；浏览器（桌面 + 390 移动端）实测通过，无横向溢出、控制台无报错；线上 `/api/ping` 返回 `version: "13.0"`。

**版本**：v13.0 · 2026-12-16

---

## 十九、v14.0 新增（简洁导航 · 教学工作区 · 12 个教学工具 · 家校实时同步）

| 方向 | 能力 | 说明 |
|---|---|---|
| 导航 | 3 组 11 项 | 左侧栏由 36 项平铺收敛为「日常教学 / 分享交流 / 协作管理」三组；作业、成绩、学生、科学、识字、分享、班级等不再单列，镶嵌进所属工作区 |
| 工作区 | 7 个容器 + 子标签 | 教学工作 / 资源库 / 家校共育 / 成长学院 / 协同办公 / 校务管理 / 消息中心统一「图标 + 标题 + 说明 + 标签栏」；旧深链接（`#/homework`、`#/family` 等）自动归位并高亮子标签；工作区地址自动跳到首个子页面 |
| 教学百宝箱 | 6 → 12 个工具 | 新增课堂投票（应答器）、电子白板（Canvas 书写 + 导出 PNG）、单词闪卡、朗读助手、古诗赏析（6 首）、评语生成器；按「全部 / 课堂互动 / 学科工具 / 教师助手」分类，选择记忆在本机 |
| 家校共育 | 家长端实时同步 | 修复 `h_campus_public` 整包未展开、实时监听绑定时机、节流 `pubAt=0` 早退三处缺陷；教师端新增「复制家长端链接」，家长端新增「刷新」与自动同步提示，20 秒兜底刷新；实测 3 秒内自动出现新通知 |
| 论坛 | 相关话题推荐 | 帖子详情底部按「同标签 +3 / 同板块 +2 / 精华 +1」取前 4，过滤屏蔽与已删；无命中回退「更多话题」按热度补位；Hero 区收紧；技术分享「相关讨论」按标签检索进入 nhj |
| 修复 | 自查清单 | 服务器模式不再误报「本机未备份」；`#/adminhub` 前缀误判修正；跨视图旧 `forum` 入口全部改 `community`；移动端 390px 工作区标签自动换行、11 页无横向溢出 |
| 文案 | 说明同步 | `about.html`、`faq.html`、`index.html`、`先看我`、使用说明网页、本 README 全部更新到 v14.0（12 工具、3 组 11 项、家校实时同步） |

**新增文件**：`js/views-hub.js`（工作区容器，约 140 行）；`v14.0 简洁导航与教学百宝箱升级说明.txt`。
**验证**：桌面 1440×1000 与移动端 390×844 实测；33 个旧路由全部可渲染无报错；6 个新工具逐项交互通过；`verify_v14` 隔离环境（端口 5250）不影响线上数据。
**版本**：v14.0 · 2026-12-16


---

## 二十、v16.0 新增（清新淡雅「花信」主题 · 4 板块 · 16 个教学工具 · 容量与部署说明）

| 方向 | 能力 | 说明 |
|---|---|---|
| 配色 | 「nhj · 花信」清新淡雅 | 奶油白底 × 樱粉主色 × 薄荷辅助 × 蜜杏点缀；侧栏、Hero、卡片、标签、投票、表单、灯箱、工具箱、光影社区整体换色；深色模式为「梅紫夜色」，侧栏 / Hero 全套深色变量，文字对比度达标 |
| 导航 | 4 组 12 项，社区优先 | 首页 / 社区分享（nhj · WorkBuddy 社区 · 光影社区 · 家校共育 · 消息）/ 教学工作（教学工作 · 教学百宝箱 · 资源库）/ 校园管理（成长学院 · 协同办公 · 校务管理） |
| 论坛 | 板块精简为 4 个 | 教育教学（合并原学习互助）/ 影音分享 / 电脑技术 / WorkBuddy；`study` 旧数据自动映射到 `edu`，旧帖仍显示、可筛选、可计数 |
| 工具箱 | 12 → 16 个工具 | 新增「在线软件工具」分类：软件导航（24 款，6 类筛选）、图片压缩（Canvas 本机压缩、前后体积对比、下载）、文本对比（行级 LCS）、二维码生成（在线接口，可复制图片地址） |
| 容量 | 前端与后端上限对齐 | 校务管理单附件输入上限 500 → 2048MB；岗位额度表、总空间、磁盘安全线、自动备份策略写入 README「容量与上传」 |
| 部署 | GitHub 与免费域名说明 | 明确 GitHub Pages 仅静态、动态论坛需 Python 托管；新增 `build_github_package.py` 一键打源码包（剔除数据库与口令） |
| 修复 | 深色模式与深链接 | 深色侧栏 / 论坛 Hero / 影音 Hero 浅底浅字不可读；`#/toolbox?tool=xxx` 在同一页面内切换工具不生效；校务管理内容治理区分旧版帖文库与论坛话题 |
| 验证 | 自动化 | `tools/smoke_routes.py` 15 路由 0 报错；`tools/e2e_forum.py` 11/11；`tools/check_play2.py` 视频 / 音频 / iframe 正常；`tools/shot_v16.py` 工具箱 4 个新工具实测（压缩 450KB→131KB、对比 7 行差异、二维码 220×220、导航 24 张卡片） |

**版本**：v16.0 · 2026-12-16

---

## 二十一、v16.1 补丁：全站讨论区（每个页面都能发帖、能回帖）

按「每一项导航是否都能发帖 / 回帖」逐页审计后补齐。原先只有 nhj、WorkBuddy 社区、光影社区三处有真正的论坛发帖回帖，其余工作区只有业务表单（添加资源、添加日程、添加通知）。

**新增**：`js/discuss.js`（约 260 行）+ `app.css` 末尾 `.dz-*` 样式。9 个工作区页面（今日校园、教学工作、教学百宝箱、资源库、家校共育、成长学院、协同办公、校务管理、消息中心）现在都有：

- 顶部「讨论区入口条」：显示本区话题数，直接带「发起话题」按钮
- 页尾「本页讨论区」：话题列表、作者、日期、回复数、点赞数，点开即 nhj 的话题详情弹窗
- 完整复用论坛能力：回帖、楼中楼、点赞、表情回应、最佳答案、Markdown、图片、敏感词、权限与频率限制
- 话题同步出现在 nhj 主论坛对应板块，不形成信息孤岛；资源库 5 个子标签共用同一讨论区，切换标签话题不丢

**技术实现**：帖子沿用 `Social` 的 `post_` / `cmt_` 键与 `kv` 接口，增加 `zone` 字段标记所属页面，板块取服务端白名单内合法值，`_social_check` 全套校验原样生效；社区数据统一等 `Net.afterBoot()` 探测结束后再加载，避免过早走本地分支。

**验证**：12 个导航页渲染 0 报错；资源库「发帖 → 详情回帖 → 列表刷新 → nhj 主论坛同步」闭环通过；验收测试帖已清理，数据库保持 29 话题 / 10 成员。

**版本**：v16.1 补丁 · 2026-12-16

**补登体验修复（同日）**：游客打开不再自动弹全屏登录框，可先自由浏览全部内容与讨论区；点「发起话题 / 回帖」时才引导登录，登录后自动续接刚才想发的话题，登录面板提供「一键填入演示账号」。修改文件：`js/net.js`、`js/discuss.js`、`app.css`。
