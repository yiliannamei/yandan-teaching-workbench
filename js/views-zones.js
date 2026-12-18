/* ==========================================================
   views-zones.js · 三个新专区
   WorkBuddy 专区 / 多媒体技术专区 / 家校联系
   两种模式都可用：服务器模式走 /api/kv 共享；单机模式走 Store.db 本地库。
   ========================================================== */

/* ---------------- 通用小工具 ---------------- */
const ZN = {
  copy(txt){
    try{
      if(navigator.clipboard && window.isSecureContext){
        navigator.clipboard.writeText(txt).then(() => toast('已复制，可以直接粘贴使用'));
      }else{
        const ta = document.createElement('textarea');
        ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
        toast('已复制，可以直接粘贴使用');
      }
    }catch(e){ toast('复制失败，请手动选中文字'); }
  },
  card(kicker, title, desc, extra = ''){
    return `<article class="zn-card">${kicker ? `<div class="zn-kicker">${esc(kicker)}</div>` : ''}
      <h3>${esc(title)}</h3><p>${desc}</p>${extra}</article>`;
  }
};

/* ==========================================================
   一、WorkBuddy 专区
   ========================================================== */
const WB_CAPS = [
  { k: '备课与文档', i: 'doc', color: 'g', items: [
    { t: '教案 / 说课稿 / 单元设计', d: '给学段学科与课时，产出目标—活动—评价一致的设计草稿，含板书与分层作业。', p: '帮我做一份小学科学三年级《水》单元的完整教案，45分钟，含核心素养目标、探究活动、板书与分层作业。' },
    { t: 'Word / PPT / Excel 成品', d: '直接生成可打开的 .docx / .pptx / .xlsx，不是文字建议。', p: '把上面的教案做成一份可下发的 Word 文档，标题用学校名，正文小四宋体。' },
    { t: '资料检索与整理', d: '跨平台找课件、论文、课例，筛掉低质量来源并给出出处。', p: '检索近三年小学科学「跨学科主题学习」的公开课例与论文，列 5 条并注明出处。' }
  ]},
  { k: '教学设计与课件', i: 'bulb', color: 'a', items: [
    { t: '互动课件 / 3D 动画', d: '单文件 HTML，可离线、可投屏，把抽象概念做成可拖动的模型。', p: '做一个单文件 HTML 互动课件：小学科学「水的三态变化」，要有可拖动的温度滑块和状态动画。' },
    { t: '一题多案', d: '同一课题并行给项目式 / 情境式 / 探究式 / 跨学科多套方案与对比卡。', p: '用一题多案法给《校园里的测量》出 3 套教学方案，标注各自课标依据与适合班情。' },
    { t: '专家与技能', d: '100+ 领域专家、教学设计专家、动效库、配色库按需加载。', p: '调用创意教学设计专家，按 2022 年版课标核对这份设计的素养锚点与内容要求。' }
  ]},
  { k: '数据与评价', i: 'chart', color: 'p', items: [
    { t: '学情分析', d: '成绩、作业、素养评价多维统计，出图与诊断建议。', p: '根据这份成绩表做学情分析：找出薄弱知识点、分层学生名单和下一步教学建议。' },
    { t: '量规与评价表', d: '素养立意的分层量规，量表先行、指向具体改进动作。', p: '为小组探究活动设计一份 4 维 4 级评价量规，含自评互评师评。' },
    { t: '表格与台账', d: '实验台账、听评课记录、课时统计自动汇总。', p: '把实验台账整理成一张可筛选的表格，按年级统计开出率。' }
  ]},
  { k: '协同与发布', i: 'cloud', color: 'w', items: [
    { t: '网站 / 应用', d: '把教学设计做成能跑的网页或工具，可发布成分享链接。', p: '把这个教学设计做成一个单文件网页，能离线打开，并发布成可分享的链接。' },
    { t: '论坛与协作', d: '注册会员、全站检索、多人协作稿与版本回滚。', p: '在本工作台的互动教研里发一条关于分层作业的讨论帖，并搜一下已有的相关回复。' },
    { t: '图片 / 视频 / 音频', d: '配图、微课短片、配音与背景音乐按场景生成。', p: '为《水的三态变化》课件生成一张同配色的封面图，风格清爽、适合小学课堂投屏。' }
  ]}
];

const WB_SKILLS = [
  ['创意教学设计专家', '一题多案 / 课标溯源', '教案、单元设计、跨学科'],
  ['workbuddy-pptx', '生成与改 PPT', '做PPT、改PPT'],
  ['workbuddy-docx', '专业 Word 排版', '写文档、排版'],
  ['workbuddy-sheetagent', '表格统一入口', '统计、对账、台账'],
  ['interactive-courseware-builder', '单文件交互课件', '互动课件、HTML课件'],
  ['edu-3d-studio', '3D 教学模型', '3D课件、拆解模型'],
  ['motion-lab', '160 个前端动效', '动效、动画效果'],
  ['aesthete-agent', '配色实证库', '配色、调色板'],
  ['agent-reach', '14 平台检索', '搜一下、全网搜索'],
  ['发布为应用', '上线分享链接', '发布、上线'],
  ['intranet-tunnel', '内网穿透', '外网访问、远程访问'],
  ['workbuddy-guide', '功能与排障', '怎么用、连不上']
];

const WB_FAQ = [
  ['提示词要写多长？', '一句话说清「学段 + 学科 + 课题 + 要什么产出」即可。缺信息时它会先追问或明确标注假设，不会替你编课标原文和教材页码。'],
  ['生成的内容能直接用吗？', '是设计草稿。学科事实（史实、反应原理、生物学机制）与本校学情适配仍需教师审核，课标依据可溯源到章节但不要当终局判断。'],
  ['离线教室能用吗？', '单文件 HTML 课件、单文件演示版工作台不依赖外网；云端能力需要联网。'],
  ['怎么和本工作台配合？', '在这边复制提示词 → 生成教案/课件 → 传到「教学资源」「微课视频」→ 在「互动教研」发帖研讨 → 用「协同编辑」多人磨稿。']
];

const WB = { cat: '全部', open: -1 };

Views.workbuddy = () => {
  const cats = ['全部'].concat(WB_CAPS.map(x => x.k));
  const caps = WB.cat === '全部' ? WB_CAPS : WB_CAPS.filter(x => x.k === WB.cat);
  let n = 0; caps.forEach(c => n += c.items.length);
  return `
  <div class="page-head">
    <div><h1 class="page-title">WorkBuddy 专区</h1>
      <div class="page-sub">把「能用 AI 做什么」写成能直接复制的句子 —— ${WB_CAPS.length * 3} 个能力、${WB_SKILLS.length} 个技能入口</div></div>
    <div class="head-acts">
      <button class="btn sm ghost" data-act="wb-faq">常见疑问</button>
      <button class="btn sm" data-act="route" data-route="community">去论坛提问</button>
    </div>
  </div>

  <div class="zn-hero">
    <div class="zn-hero-t">一句话交给它，回来的是能用的东西</div>
    <div class="zn-hero-s">不是聊天记录，是教案、课件、表格、网页、视频、可分享的链接</div>
    <div class="zn-hero-acts">
      <button class="btn sm primary" data-act="wb-copy" data-txt="帮我做一份小学科学三年级《水》单元教案，45分钟，含核心素养目标、探究活动、板书与分层作业。">复制第一条提示词</button>
      <button class="btn sm ghost" data-act="route" data-route="search">搜工作台里的成品</button>
      <button class="btn sm ghost" data-act="route" data-route="colorlab">去配色坊看方法</button>
    </div>
    <div class="zn-orbit" aria-hidden="true"><i></i><i></i><i></i></div>
  </div>

  <div class="grid g4 keep" style="margin:14px 0">
    ${statCard('能力条目', n, '项')}
    ${statCard('技能入口', WB_SKILLS.length, '个')}
    ${statCard('提示词模板', WB_CAPS.length * 3, '条')}
    ${statCard('离线可用', '单文件', '')}
  </div>

  <div class="toolbar zn-bar">
    <div class="seg sm">${cats.map(c => `<button class="seg-b ${WB.cat === c ? 'on' : ''}" data-act="wb-cat" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <span class="zn-hint">点「复制提示词」→ 粘贴到对话框即可，按需替换学段与课题</span>
  </div>

  ${caps.map(c => `
    <section class="zn-sec">
      <div class="zn-sec-h"><span class="zn-ico ${c.color}">${icon(c.i)}</span>
        <div><h2>${esc(c.k)}</h2><div class="zn-sec-s">${c.items.length} 项能力 · 每项都配一条可复制的提示词</div></div></div>
      <div class="zn-grid">
        ${c.items.map(it => `<article class="zn-card">
          <h3>${esc(it.t)}</h3><p>${esc(it.d)}</p>
          <div class="zn-prompt">${esc(it.p)}</div>
          <div class="zn-card-f"><button class="btn xs" data-act="wb-copy" data-txt="${esc(it.p)}">复制提示词</button></div>
        </article>`).join('')}
      </div>
    </section>`).join('')}

  <section class="zn-sec">
    <div class="zn-sec-h"><span class="zn-ico p">${icon('grid')}</span>
      <div><h2>专家与技能索引</h2><div class="zn-sec-s">按需加载，不必先装一堆东西</div></div></div>
    <div class="card"><table class="adm-tb"><thead><tr><th>名称</th><th>能做什么</th><th>什么时候叫它</th></tr></thead>
      <tbody>${WB_SKILLS.map(s => `<tr><td><b>${esc(s[0])}</b></td><td>${esc(s[1])}</td><td class="adm-dim">${esc(s[2])}</td></tr>`).join('')}</tbody></table></div>
  </section>

  <section class="zn-sec">
    <div class="zn-sec-h"><span class="zn-ico a">${icon('msg')}</span>
      <div><h2>常见疑问</h2><div class="zn-sec-s">点击展开，都是实际使用时会卡住的点</div></div></div>
    <div class="zn-faq">${WB_FAQ.map((f, i) => `
      <div class="zn-faq-i ${WB.open === i ? 'on' : ''}">
        <button class="zn-faq-q" data-act="wb-faq-i" data-i="${i}"><span>${esc(f[0])}</span><b>${WB.open === i ? '−' : '+'}</b></button>
        ${WB.open === i ? `<div class="zn-faq-a">${esc(f[1])}</div>` : ''}
      </div>`).join('')}</div>
  </section>`;
};

Actions['wb-cat'] = ds => { WB.cat = ds.c; WB.open = -1; App.render(); };
Actions['wb-copy'] = ds => ZN.copy(ds.txt || '');
Actions['wb-faq-i'] = ds => { WB.open = WB.open === +ds.i ? -1 : +ds.i; App.render(); };
Actions['wb-faq'] = () => {
  openModal(`<div class="modal-head"><h3>WorkBuddy 使用要点</h3><button class="x" data-act="close-modal">×</button></div>
    ${WB_FAQ.map(f => `<div style="padding:10px 18px;border-bottom:1px solid var(--line)"><b>${esc(f[0])}</b><div class="row-s" style="margin-top:4px">${esc(f[1])}</div></div>`).join('')}
    <div class="modal-foot"><button class="btn" data-act="close-modal">知道了</button></div>`);
};

/* ==========================================================
   二、多媒体技术专区
   ========================================================== */
const MM_STEPS = [
  ['1', '定目标', '先写清「学生看完要会做什么」，再决定时长，小学微课建议 5–8 分钟。', '选题卡'],
  ['2', '写脚本', '按「情境—问题—演示—小结」四段写，每段一句话，配画面说明。', '脚本表'],
  ['3', '采集素材', '录屏 / 实物拍摄 / 动画 / 图片，统一分辨率与帧率，避免后期拉伸。', '素材清单'],
  ['4', '剪辑合成', '掐掉停顿与口误，重点处加放大与标注，音量统一到 -16 ~ -12 LUFS。', '剪辑工程'],
  ['5', '字幕与标注', '字幕每行不超过 15 字，关键词与结论用高亮，方便投屏与静音观看。', 'SRT / 外挂字幕'],
  ['6', '发布与复盘', '导出 H.264 + AAC 的 MP4，登记到「微课视频」，用观看与反馈数据迭代。', '发布记录']
];

const MM_FORMATS = [
  ['视频', 'MP4 (H.264 + AAC)', '课件嵌入、平台上传、投屏', '通用性最好；码率 2–4 Mbps 足够 1080p 课堂使用'],
  ['视频', 'WebM (VP9)', '网页内嵌、体积敏感', 'Chrome/Edge 好，Safari 兼容差，别作为唯一格式'],
  ['动图', 'GIF / APNG', '短动作示意、步骤循环', 'GIF 只支持 256 色，超过 3 秒建议改用短视频'],
  ['音频', 'MP3 / M4A', '配音、听力材料、背景音乐', '人声 128 kbps 起；背景音乐比人声低 12 dB 以上'],
  ['图片', 'PNG', '截图、板书、带文字图示', '无损，文字锐利；照片类体积大'],
  ['图片', 'JPG / WebP', '实拍照片、课件配图', 'WebP 体积小但个别老旧一体机不支持'],
  ['矢量', 'SVG', '流程图、机制图、可缩放图示', '可无损缩放、可被 CSS 控制，适合互动课件'],
  ['文档', 'PDF', '下发讲义、家长通知', '字体嵌入后再导出，避免别的电脑乱码'],
  ['字幕', 'SRT / VTT', '无障碍与静音观看', 'VTT 用于网页 video 标签，SRT 用于剪辑软件']
];

const MM_TOOLS = [
  ['录屏', 'OBS Studio', '免费开源，可同时录屏幕+摄像头+麦克风', '★★☆'],
  ['录屏', '系统自带录屏', '最快上手，适合临时补一段演示', '★☆☆'],
  ['剪辑', '剪映 / 必剪', '字幕自动识别、模板多，适合日常微课', '★☆☆'],
  ['剪辑', 'DaVinci Resolve', '免费版足够做调色与降噪', '★★★'],
  ['动画', '单文件 HTML 课件', '可拖动、可投屏、可离线，本工作台主推', '★★☆'],
  ['动画', 'PPT 平滑切换', '已有课件直接升级，不用重做', '★☆☆'],
  ['图片', '截图 + 标注', '重点处放大、箭头、马赛克保护隐私', '★☆☆'],
  ['音频', 'Audacity', '降噪、裁剪、响度统一', '★★☆'],
  ['字幕', '自动字幕 + 人工校对', '先自动后人工，专有名词必须改', '★☆☆'],
  ['检测', '格式与体积检查', '发布前确认能在本校一体机播放', '★☆☆']
];

const MM = { cat: '全部', demo: false };

Views.multimedia = () => {
  const cats = ['全部', '录屏', '剪辑', '动画', '图片', '音频', '字幕', '检测'];
  const list = MM.cat === '全部' ? MM_TOOLS : MM_TOOLS.filter(t => t[0] === MM.cat);
  return `
  <div class="page-head">
    <div><h1 class="page-title">多媒体技术专区</h1>
      <div class="page-sub">从选题到下发的 6 步流程、${MM_FORMATS.length} 条格式对照、${MM_TOOLS.length} 个工具，附一处物理动效演示</div></div>
    <div class="head-acts">
      <button class="btn sm ghost" data-act="route" data-route="media">看微课视频</button>
      <button class="btn sm" data-act="route" data-route="resources">教学资源</button>
    </div>
  </div>

  <div class="mm-demo" id="mm-demo">
    <canvas id="mm-gravity" aria-label="重力弹跳物理演示"></canvas>
    <div class="mm-demo-txt">
      <div class="zn-kicker">物理特效演示 · 弹力与重力</div>
      <h3>看得见的「弹簧与阻尼」</h3>
      <p>点一下画面放一颗球：它受重力下落、碰地反弹、能量逐次衰减，最后静止。课件里讲「能量转化」「阻尼振动」可以直接用这个当引子。</p>
      <div class="zn-hero-acts">
        <button class="btn sm primary" data-act="mm-drop">放一颗球</button>
        <button class="btn sm ghost" data-act="mm-demo-off">关掉演示</button>
      </div>
      <div class="zn-hint">参数：重力 0.42 · 弹性 0.78 · 摩擦 0.995；已尊重系统「减少动态效果」设置</div>
    </div>
  </div>

  <section class="zn-sec">
    <div class="zn-sec-h"><span class="zn-ico g">${icon('video')}</span>
      <div><h2>微课制作 6 步</h2><div class="zn-sec-s">每一步都有明确产出，做完就能进「微课视频」模块</div></div></div>
    <div class="mm-flow">${MM_STEPS.map(s => `<div class="mm-step">
      <div class="mm-step-n">${s[0]}</div><h4>${esc(s[1])}</h4><p>${esc(s[2])}</p>
      <div class="mm-step-out">产出：${esc(s[3])}</div></div>`).join('')}</div>
  </section>

  <section class="zn-sec">
    <div class="zn-sec-h"><span class="zn-ico p">${icon('folder')}</span>
      <div><h2>格式对照与踩坑</h2><div class="zn-sec-s">选错格式最常见的后果：一体机打不开、投屏糊、体积大到传不动</div></div></div>
    <div class="card"><div class="db-wrap"><table class="adm-tb"><thead><tr><th>类别</th><th>推荐格式</th><th>适用场景</th><th>要注意什么</th></tr></thead>
      <tbody>${MM_FORMATS.map(f => `<tr><td><span class="tag">${esc(f[0])}</span></td><td><b>${esc(f[1])}</b></td><td>${esc(f[2])}</td><td class="adm-dim">${esc(f[3])}</td></tr>`).join('')}</tbody></table></div></div>
  </section>

  <section class="zn-sec">
    <div class="zn-sec-h"><span class="zn-ico a">${icon('bulb')}</span>
      <div><h2>工具矩阵</h2><div class="zn-sec-s">按「够用就好」挑，别为了炫技换掉全校都会用的工具</div></div></div>
    <div class="toolbar zn-bar"><div class="seg sm">${cats.map(c => `<button class="seg-b ${MM.cat === c ? 'on' : ''}" data-act="mm-cat" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>
    <div class="zn-grid">${list.map(t => `<article class="zn-card">
      <div class="zn-kicker">${esc(t[0])} · 上手难度 ${t[3]}</div><h3>${esc(t[1])}</h3><p>${esc(t[2])}</p>
      <div class="zn-card-f"><button class="btn xs ghost" data-act="mm-copy" data-txt="用${esc(t[1])}帮我做一段小学微课：${esc(t[2])}">生成提示词</button></div>
    </article>`).join('')}</div>
  </section>

  <section class="zn-sec">
    <div class="zn-sec-h"><span class="zn-ico w">${icon('shield')}</span>
      <div><h2>发布前自检</h2><div class="zn-sec-s">三分钟检查，省掉课堂上一次尴尬</div></div></div>
    <div class="card" style="padding:16px 20px">
      ${['在学校的那台一体机上实际播放一次（不要只在自己电脑上试）',
         '关掉声音看一遍字幕，确认静音也能看懂',
         '学生姓名、家长联系方式、成绩截图一律打码后再发布',
         '体积超过 100MB 就重新导出，别让家长用流量下载',
         '在「互动教研」发帖收集同事反馈，再迭代下一版'].map((x, i) =>
        `<label class="mm-check"><input type="checkbox"><span>${esc(x)}</span></label>`).join('')}
    </div>
  </section>`;
};

Actions['mm-cat'] = ds => { MM.cat = ds.c; App.render(); };
Actions['mm-copy'] = ds => ZN.copy(ds.txt || '');
Actions['mm-drop'] = () => { if(window.Motion) Motion.burstGravity(6); else toast('动效模块未加载'); };
Actions['mm-demo-off'] = () => { const el = $('#mm-demo'); if(el) el.style.display = 'none'; if(window.Motion) Motion.stopGravity(); };

/* ==========================================================
   三、家校联系
   ========================================================== */
const FAM = {
  tab: 'notices', ready: false, loading: false,
  source: '',       // 'server' | 'local'：区分数据来源，防止刷新后回退到本机旧数据
  data: { notices: [], homework: [], contacts: [], receipts: {} },
  pub: null, pubLoading: false   // 家长/访客公开信息（/api/campus/public）
};

/* ---------- 家长视角：只拿学校对外该公开的那一屏 ---------- */
function famPublicLoad(){
  if(FAM.pubLoading) return;
  if(FAM.pub && FAM.pubAt){
    // 数据已拿到，但仍允许 30 秒后静默刷新一次，避免老师刚改完作息家长看不到；
    // pubAt 为 0 表示被主动失效（刷新按钮 / 实时事件 / 轮询），必须立即重新拉取。
    const now = Date.now();
    if(now - FAM.pubAt < 30000) return;
  }
  FAM.pubLoading = true;
  if(typeof Net === 'undefined' || Net.mode !== 'server'){
    FAM.pubLoading = false; FAM.pub = { off: true };
    return;
  }
  Net.req('campus/public').then(d => {
    FAM.pubLoading = false;
    /* v14：内容没变就不重绘，避免家长端每 20 秒自动刷新时页面闪一下 */
    var changed = !FAM.pub || JSON.stringify(FAM.pub.data || null) !== JSON.stringify((d && d.data) || null) || !!(FAM.pub.err);
    FAM.pub = (d && d.ok) ? d : { err: (d && d.error) || '读取失败' };
    FAM.pubAt = Date.now();
    if(changed && App.route === 'family') App.render();
  }).catch(() => {
    FAM.pubLoading = false;
    FAM.pub = { err: '网络不可用' };
    if(App.route === 'family') App.render();
  });
}

function famPublicView(){
  const d = (FAM.pub && FAM.pub.data) || {};
  const sch = d.schedule || [], no = d.notices || [], hw = d.homework || [], vt = d.vote || [];
  if(!FAM.pub) return `<div class="card"><div class="empty" style="padding:40px">正在读取学校公开信息…</div></div>`;
  if(FAM.pub.err) return `<div class="card"><div class="empty" style="padding:40px">
    <b>公开信息暂时读不到</b><br><span class="sp-dim">${esc(FAM.pub.err)}</span>
    <div style="margin-top:14px"><button class="btn sm" data-act="fam-pub-refresh">重试</button></div></div></div>`;

  const schHtml = sch.length ? sch.map(s => `
    <div class="cm-sch-c">
      <div class="cm-sch-t">${esc(s.part || '')}</div>
      <div class="cm-sch-time"><b>${esc(s.start || '')}</b><span>到校</span><i>→</i><b>${esc(s.end || '')}</b><span>放学</span></div>
      <div class="cm-sch-n">${esc(s.note || '')}</div>
    </div>`).join('') : '<div class="empty" style="padding:20px">学校还没有公示作息</div>';

  const noHtml = no.length ? no.slice(0, 6).map(n => {
    const need = Number(n.need) || 0, got = Number(n.got) || 0;
    const pct = need ? Math.min(100, Math.round(got / need * 100)) : 0;
    return `<div class="fam-row">
      <div class="fam-row-b"><div class="fam-row-t">${esc(n.title || '')} <span class="tag">${esc(n.cls || '')}</span></div>
        <div class="row-s">${esc(n.body || '')}</div>
        <div class="fam-row-m">${esc(n.at || '')} · 应回执 ${need} 人 · 已回执 ${got} 人（${pct}%）</div>
        <div class="fam-bar"><i style="width:${pct}%"></i></div></div>
    </div>`;
  }).join('') : '<div class="empty" style="padding:20px">暂无对外通知</div>';

  const hwHtml = hw.length ? hw.slice(0, 8).map(h => `
    <div class="fam-row"><div class="fam-row-b">
      <div class="fam-row-t">${esc(h.title || '')} <span class="tag p">${esc(h.type || '常规')}</span></div>
      <div class="row-s">${esc(h.note || '')}</div>
      <div class="fam-row-m">${esc(h.cls || '')} · 截止 ${esc(h.due || '')}</div></div></div>`).join('')
    : '<div class="empty" style="padding:20px">暂无作业公示</div>';

  const vtHtml = vt.length ? vt.map(v => {
    const total = (v.options || []).reduce((s, o) => s + (Number(o.n) || 0), 0);
    return `<div class="cm-vote">
      <div class="cm-vote-h"><b>${esc(v.title || '')}</b>
        <span class="tag ${v.open === false ? 'w' : ''}">${v.open === false ? '已结束' : '进行中'}</span>
        <span class="adm-sub">${esc(v.at || '')} · ${total} 票</span></div>
      ${(v.options || []).map(o => {
        const n = Number(o.n) || 0, pct = total ? Math.round(n * 100 / total) : 0;
        return `<div class="cm-opt"><div class="cm-opt-t">${esc(o.t || '')}
          <span>${n} 票 · ${pct}%</span></div>
          <div class="fam-bar"><i style="width:${pct}%"></i></div></div>`;
      }).join('')}
      <div class="cm-voted" style="color:var(--muted);font-weight:400">结果公开，投票人名单不公开</div>
    </div>`;
  }).join('') : '<div class="empty" style="padding:20px">暂无投票</div>';

  return `
  <div class="fam-privacy">${icon('shield')} 家长可见：作息与放学时间、通知公告、作业公示、投票结果。
    学生个人考勤、课堂表现与师生互评仅教师登录后可见，不会出现在此页。
    <span class="fam-live">${icon('loop')} 本页自动同步，老师更新后几秒内刷新</span></div>
  <div class="card" style="margin-bottom:14px">
    <div class="card-h"><div class="card-t">作息与放学时间 <small>分学部公示</small></div></div>
    <div class="cm-sch">${schHtml}</div>
  </div>
  <div class="split">
    <div class="stack">
      <div class="card"><div class="card-h"><div class="card-t">通知公告 <small>含回执进度</small></div></div>${noHtml}</div>
      <div class="card"><div class="card-h"><div class="card-t">作业公示 <small>一、二年级不布置书面作业</small></div></div>${hwHtml}</div>
    </div>
    <div class="stack">
      <div class="card"><div class="card-h"><div class="card-t">投票结果 <small>匿名汇总</small></div></div>${vtHtml}</div>
    </div>
  </div>
  <div class="page-head" style="margin-top:14px"><div><div class="page-sub">
    想了解孩子个人的在校情况？请联系班级导师，或由教师登录后在「校园日常 · 在校表现」中记录与沟通。</div></div>
    <div class="head-acts"><button class="btn sm" data-act="net-login">教师登录</button></div></div>`;
}

Actions['fam-pub-refresh'] = () => { FAM.pub = null; FAM.pubAt = 0; famPublicLoad(); App.render(); };

function famSeed(){
  const t = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  return {
    notices: [
      { id: 'n1', title: '本周五家长会通知', body: '本周五 15:30 在一(1)班教室召开家长会，请一位家长到场。', cls: '一(1)班', at: t(2), need: 28 },
      { id: 'n2', title: '周四无书面实践日', body: '本周四不布置书面作业，改为听说操练、亲子共读等实践性任务。', cls: '一(1)班', at: t(6), need: 28 },
      { id: 'n3', title: '秋季实践活动同意书', body: '请家长阅读并回执，是否同意学生参加下周的校园测量实践活动。', cls: '全年级', at: t(10), need: 96 }
    ],
    homework: [
      { id: 'h1', title: '科学：观察一杯水三天的变化', cls: '一(1)班', due: t(-2), type: '实践', note: '用图画记录，不要求写字' },
      { id: 'h2', title: '语文：亲子共读 15 分钟', cls: '一(1)班', due: t(-1), type: '实践', note: '家长签字即可' },
      { id: 'h3', title: '数学：口算练习（选做）', cls: '一(2)班', due: t(-3), type: '分层', note: '按孩子情况选择 A/B 组' }
    ],
    contacts: [
      { id: 'c1', who: '王同学家长', way: '电话', topic: '近期课堂专注度', at: t(1), result: '约定家校一致用鼓励式提醒，两周后回访', done: true },
      { id: 'c2', who: '李同学家长', way: '面谈', topic: '实践活动同意书', at: t(4), result: '已说明活动安全预案，家长同意', done: true },
      { id: 'c3', who: '张同学家长', way: '微信', topic: '作业量反馈', at: t(0), result: '待回复：确认分层作业是否合适', done: false }
    ],
    receipts: { n1: 24, n2: 27, n3: 88 }
  };
}

function famLocal(){
  try{
    if(!Store.db.family) { Store.db.family = famSeed(); Store.persist(); }
    FAM.data = Store.db.family;
    FAM.ready = true;
  }catch(e){ FAM.data = famSeed(); FAM.ready = true; }
}

function famLoad(){
  const srv = !!(window.Net && Net.mode === 'server' && Net.token);
  /* 后端探测比首屏渲染晚约 60ms：若刷新时正好停在家校页，首屏会先落一份本机数据。
     探测完成后必须再拉一次服务端 KV，否则看起来像"共享数据回退了"。 */
  if(srv){
    if(FAM.loading || (FAM.source === 'server' && FAM.ready)) return;
  }else{
    if(FAM.source === 'server'){ FAM.ready = false; FAM.source = 'local'; }
    if(FAM.ready || FAM.loading) return;
    famLocal(); App.render(); return;
  }
  FAM.loading = true;
  Net.req('kv?ns=family').then(d => {
    FAM.loading = false;
    if(d && d.ok && d.data && famNormalize(d.data).notices){
      FAM.data = famNormalize(d.data);
    }else{
      FAM.data = famSeed();
      famSave(true);          // 服务端还没有这份数据时，初始化一次
    }
    FAM.ready = true; FAM.source = 'server';
    App.render();
  }).catch(() => {
    FAM.loading = false; FAM.source = 'local';
    famLocal(); App.render();
  });
}

function famSave(silent){
  if(window.Net && Net.mode === 'server' && Net.token){
    const payload = { ns: 'family', k: 'all', v: famNormalize(FAM.data) };
    /* kv 表按 k 存整包，读的时候展开 */
    Net.req('kv', { method: 'POST', body: payload }).catch(() => {});
    return;
  }
  try{ Store.db.family = FAM.data; Store.persist(); }catch(e){}
  if(!silent) toast('已保存到本机');
}

/* 读取时兼容"整包存 k=all"与"分键存"两种形态 */
function famNormalize(d){
  if(d && d.all) return d.all;
  return d;
}

Views.family = () => {
  /* 隐私边界：家校数据访客不可读（服务端 /api/kv?ns=family 同样 403）。
     但家长应该能了解学校日常工作 —— 走 /api/campus/public 的公开子集：
     作息放学、通知公告、作业公示、投票结果；学生个人数据一律不出现。 */
  if(Net.mode === 'server' && !Net.token){
    famPublicLoad();
    return `<div class="page-head"><div><h1 class="page-title">家校联系 · 家长可见</h1>
        <div class="page-sub">作息放学 · 通知公告 · 作业公示 · 投票结果</div></div>
      <div class="head-acts"><button class="btn sm ghost" data-act="fam-pub-refresh">刷新</button><button class="btn sm primary" data-act="net-login">教师登录</button></div></div>
      ${famPublicView()}`;
  }
  famLoad();
  if(!FAM.ready) return `<div class="page-head"><div><h1 class="page-title">家校联系</h1>
    <div class="page-sub">正在读取共享数据…</div></div></div><div class="empty" style="padding:40px">读取中…</div>`;
  const D = famNormalize(FAM.data);
  D.notices = D.notices || []; D.homework = D.homework || [];
  D.contacts = D.contacts || []; D.receipts = D.receipts || {};
  const tabs = [['notices', '通知公告'], ['homework', '作业公示'], ['contacts', '沟通记录'], ['stats', '回执统计']];
  const totalNeed = D.notices.reduce((s, n) => s + (Number(n.need) || 0), 0);
  const totalGot = D.notices.reduce((s, n) => s + (Number(D.receipts[n.id]) || 0), 0);
  const rate = totalNeed ? Math.round(totalGot / totalNeed * 100) : 0;

  return `
  <div class="page-head">
    <div><h1 class="page-title">家校联系</h1>
      <div class="page-sub">通知公告 · 作业公示 · 对话交流 · 回执统计 —— 数据${Net.mode === 'server' ? '存在服务器，同事可共享' : '保存在本机浏览器'}</div></div>
    <div class="head-acts"><button class="btn sm ghost" data-act="fam-share-link">${icon('cloud')} 复制家长端链接</button><button class="btn sm primary" data-act="fam-add">+ 新增</button></div>
  </div>

  <div class="grid g4 keep" style="margin-bottom:14px">
    ${statCard('通知公告', D.notices.length, '条')}
    ${statCard('作业公示', D.homework.length, '条')}
    ${statCard('沟通记录', D.contacts.length, '条')}
    ${statCard('整体回执率', rate, '%')}
  </div>

  <div class="fam-privacy">${icon('shield')} 家长姓名与沟通内容不进全站搜索、不开放给访客；${Net.mode === 'server' ? '仅登录教师可见' : '仅本机可见'}</div>

  <div class="adm-tabs">
    ${tabs.map(([k, t]) => `<button class="adm-tab ${FAM.tab === k ? 'on' : ''}" data-act="fam-tab" data-t="${k}">${t}</button>`).join('')}
  </div>

  ${FAM.tab === 'notices' ? `
    <div class="card"><div class="card-h"><div class="card-t">通知公告 <small>发布后同步到家长端，可登记回执</small></div></div>
      ${D.notices.length ? D.notices.map(n => {
        const got = Number(D.receipts[n.id]) || 0, need = Number(n.need) || 0;
        const pct = need ? Math.min(100, Math.round(got / need * 100)) : 0;
        return `<div class="fam-row">
          <div class="fam-row-b"><div class="fam-row-t">${esc(n.title)} <span class="tag">${esc(n.cls || '')}</span></div>
            <div class="row-s">${esc(n.body || '')}</div>
            <div class="fam-row-m">${esc(n.at || '')} · 应回执 ${need} 人 · 已回执 ${got} 人</div>
            <div class="fam-bar"><i style="width:${pct}%"></i></div></div>
          <div class="fam-row-a"><button class="btn xs" data-act="fam-receipt" data-id="${esc(n.id)}">+1 回执</button>
            <button class="btn xs ghost" data-act="fam-del" data-t="notices" data-id="${esc(n.id)}">删除</button></div>
        </div>`;
      }).join('') : '<div class="empty" style="padding:30px">还没有通知，点右上角「+ 新增」发一条</div>'}
    </div>` : ''}

  ${FAM.tab === 'homework' ? `
    <div class="card"><div class="card-h"><div class="card-t">作业公示 <small>一、二年级不布置书面作业，以实践性、分层任务为主</small></div></div>
      ${D.homework.length ? D.homework.map(h => `<div class="fam-row">
        <div class="fam-row-b"><div class="fam-row-t">${esc(h.title)} <span class="tag p">${esc(h.type || '常规')}</span></div>
          <div class="row-s">${esc(h.note || '')}</div>
          <div class="fam-row-m">${esc(h.cls || '')} · 截止 ${esc(h.due || '')}</div></div>
        <div class="fam-row-a"><button class="btn xs ghost" data-act="fam-del" data-t="homework" data-id="${esc(h.id)}">删除</button></div>
      </div>`).join('') : '<div class="empty" style="padding:30px">还没有作业公示</div>'}
    </div>` : ''}

  ${FAM.tab === 'contacts' ? `
    <div class="card"><div class="card-h"><div class="card-t">对话交流 <small>沟通留痕，闭环后才算完成</small></div></div>
      ${D.contacts.length ? D.contacts.map(c => `<div class="fam-row">
        <div class="fam-row-b"><div class="fam-row-t">${esc(c.who)} <span class="tag ${c.done ? '' : 'w'}">${c.done ? '已闭环' : '待跟进'}</span></div>
          <div class="row-s">${esc(c.topic)} · ${esc(c.result || '')}</div>
          <div class="fam-row-m">${esc(c.way || '')} · ${esc(c.at || '')}</div></div>
        <div class="fam-row-a"><button class="btn xs" data-act="fam-done" data-id="${esc(c.id)}">${c.done ? '重新打开' : '标记闭环'}</button>
          <button class="btn xs ghost" data-act="fam-del" data-t="contacts" data-id="${esc(c.id)}">删除</button></div>
      </div>`).join('') : '<div class="empty" style="padding:30px">还没有沟通记录</div>'}
    </div>` : ''}

  ${FAM.tab === 'stats' ? `
    <div class="grid g2 keep">
      <div class="card" style="padding:18px"><div class="card-t" style="margin-bottom:12px">回执进度分布</div>
        ${D.notices.map(n => {
          const got = Number(D.receipts[n.id]) || 0, need = Number(n.need) || 0;
          const pct = need ? Math.min(100, Math.round(got / need * 100)) : 0;
          return `<div style="margin-bottom:14px"><div class="row-s" style="display:flex;justify-content:space-between">
            <span>${esc(n.title)}</span><b>${pct}%</b></div>
            <div class="fam-bar" style="margin-top:6px"><i style="width:${pct}%"></i></div>
            <div class="fam-row-m">${got} / ${need} 人${pct < 80 ? ' · 建议二次触达' : ' · 已达标'}</div></div>`;
        }).join('') || '<div class="empty">暂无数据</div>'}
      </div>
      <div class="card" style="padding:18px"><div class="card-t" style="margin-bottom:12px">下一步动作</div>
        <div class="zn-card"><h3>回执率低于 80% 的通知</h3>
          <p>先私聊提醒，再在班级群发一次汇总，避免重复打扰同一位家长。</p>
          <div class="zn-card-f"><button class="btn xs" data-act="fam-tab" data-t="notices">去登记回执</button></div></div>
        <div class="zn-card"><h3>未闭环的沟通</h3>
          <p>${D.contacts.filter(c => !c.done).length} 条待跟进。约定回访时间并记进「沟通记录」，形成闭环。</p>
          <div class="zn-card-f"><button class="btn xs" data-act="fam-tab" data-t="contacts">去看记录</button></div></div>
      </div></div>` : ''}
  `;
};

Actions['fam-tab'] = ds => { FAM.tab = ds.t; App.render(); };
Actions['fam-receipt'] = ds => {
  const D = famNormalize(FAM.data); D.receipts = D.receipts || {};
  const n = (D.notices || []).find(x => x.id === ds.id);
  const need = Number(n && n.need) || 0;
  const cur = Number(D.receipts[ds.id]) || 0;
  if(need && cur >= need){ toast('回执已收齐'); return; }
  D.receipts[ds.id] = cur + 1; famSave(); App.render();
};
Actions['fam-done'] = ds => {
  const D = famNormalize(FAM.data);
  const c = (D.contacts || []).find(x => x.id === ds.id);
  if(c){ c.done = !c.done; famSave(); App.render(); }
};
Actions['fam-del'] = ds => {
  const D = famNormalize(FAM.data);
  D[ds.t] = (D[ds.t] || []).filter(x => x.id !== ds.id);
  famSave(); App.render(); toast('已删除');
};
Actions['fam-share-link'] = () => {
  var sc = '';
  try{ sc = new URLSearchParams(location.search).get('sharecode') || ''; }catch(e){}
  var link = location.origin + location.pathname + (sc ? '?sharecode=' + encodeURIComponent(sc) : '') + '#/family';
  ZN.copy(link);
};
/* v14：家长端自动同步 —— 每 20 秒静默检查一次；老师端/家长端都监听 kv 事件即时刷新 */
setInterval(function(){
  if(App.route !== 'family') return;
  if(!window.Net || Net.mode !== 'server') return;
  if(Net.token) return;                      /* 教师端靠实时事件，不轮询 */
  FAM.pubAt = 0; famPublicLoad();
}, 20000);
/* 注意：views-zones.js 比 realtime.js 先加载，不能在脚本顶层直接取 Realtime，
   等页面 load 后再绑定（否则监听器永远注册不上）。 */
function bindFamRealtime(){
  if(window.__famRtBound || !window.Realtime || !Realtime.on) return;
  window.__famRtBound = true;
  Realtime.on('kv', function(ev){
    if(!ev || ev.ns !== 'family') return;
    if(App.route !== 'family') return;
    if(Net.token){
      if(ev.by && Net.me && ev.by === Net.me.name) return;   /* 自己改的已在本地更新 */
      FAM.ready = false; FAM.source = ''; famLoad();
    }else{
      FAM.pubAt = 0; famPublicLoad();
    }
  });
}
window.addEventListener('load', bindFamRealtime);
setTimeout(bindFamRealtime, 600);
Actions['fam-add'] = () => {
  const t = FAM.tab === 'homework' ? 'homework' : FAM.tab === 'contacts' ? 'contacts' : 'notices';
  const fields = t === 'notices' ? [
    { k: 'title', label: '通知标题', req: true, span: true },
    { k: 'body', label: '通知内容', type: 'textarea', span: true },
    { k: 'cls', label: '班级', ph: '例如：一(1)班' },
    { k: 'need', label: '应回执人数', type: 'number', ph: '28' }
  ] : t === 'homework' ? [
    { k: 'title', label: '作业内容', req: true, span: true },
    { k: 'note', label: '说明', type: 'textarea', span: true },
    { k: 'cls', label: '班级', ph: '一(1)班' },
    { k: 'due', label: '截止日期', type: 'date' },
    { k: 'type', label: '类型', type: 'select', options: ['实践', '分层', '常规', '亲子'] }
  ] : [
    { k: 'who', label: '家长 / 学生', req: true },
    { k: 'way', label: '沟通方式', type: 'select', options: ['电话', '微信', '面谈', '家访'] },
    { k: 'topic', label: '沟通主题', req: true, span: true },
    { k: 'result', label: '结果与约定', type: 'textarea', span: true }
  ];
  formModal({ title: t === 'notices' ? '新增通知公告' : t === 'homework' ? '新增作业公示' : '新增沟通记录',
    fields, submitText: '保存', onSave: v => {
      const D = famNormalize(FAM.data);
      const obj = Object.assign({ id: uid(), at: new Date().toISOString().slice(0, 10), done: false }, v);
      if(t === 'notices'){ obj.need = Number(v.need) || 28; D.receipts = D.receipts || {}; D.receipts[obj.id] = 0; }
      D[t] = D[t] || []; D[t].unshift(obj);
      famSave(); App.render(); toast('已新增');
    }});
};
