/* ==========================================================
   subjects.js · 全学科模板
   同一套工作台骨架，换掉「素养维度 / 评价方式 / 专属模块 / 关键指标」
   即可迁到语文、数学、英语……体现中小学一贯制的可复制性。
   ========================================================== */

const SUBJECTS = [
  {
    k: 'chinese', name: '语文', stage: 'primary', tone: 'p',
    dims: [
      { n: '文化自信', d: '对中华文化的认同与热爱' },
      { n: '语言运用', d: '积累与运用，说写得体' },
      { n: '思维能力', d: '联想想象、分析比较' },
      { n: '审美创造', d: '感受美、表现美' }
    ],
    eval: '等级制 + 过程性（朗读、书写、习作档案）',
    modules: [
      { n: '整本书阅读', d: '阅读计划、进度打卡、读书笔记与分享会' },
      { n: '习作档案', d: '每篇两稿，留修改痕迹，看进步而非看分数' },
      { n: '朗读与书写', d: '每月一次音频留档，书写按星级记录' }
    ],
    lessons: ['识字课', '阅读课', '习作课', '口语交际', '整本书交流'],
    cross: '与科学（观察日记）、美术（诗配画）、道法（传统文化）',
    kpi: ['课外阅读量（万字）', '习作篇数', '朗读达标率', '书写星级']
  },
  {
    k: 'math', name: '数学', stage: 'primary', tone: 'a',
    dims: [
      { n: '数感', d: '对数量、运算结果的直观感悟' },
      { n: '量感', d: '对长度、面积、时间的合理估计' },
      { n: '推理意识', d: '说清“为什么是这样”' },
      { n: '应用意识', d: '用数学解决真实问题' }
    ],
    eval: '等级制 + 单元过关（计算与解决问题分开记录）',
    modules: [
      { n: '错题归因', d: '按“看错 / 算错 / 不会 / 没读懂”四类归因，找出真问题' },
      { n: '操作与测量', d: '动手操作与估测记录，支撑量感评价' },
      { n: '口算过关', d: '每周一次 5 分钟，记录速度与正确率两条线' }
    ],
    lessons: ['新授', '练习', '整理复习', '实践作业讲评'],
    cross: '与科学（测量与数据）、体育（计时与统计）、美术（图形）',
    kpi: ['计算正确率', '解决问题得分率', '错题归因分布', '操作达标率']
  },
  {
    k: 'english', name: '英语', stage: 'primary', tone: 'g',
    dims: [
      { n: '语言能力', d: '听、说、读、写的实际运用' },
      { n: '文化意识', d: '对中外文化的理解与比较' },
      { n: '思维品质', d: '比较、推断、表达观点' },
      { n: '学习能力', d: '开口习惯与自主学习' }
    ],
    eval: '等级制 + 表现性评价（口语录音、课本剧）',
    modules: [
      { n: '口语录音档案', d: '每月一段录音，纵向对比发音与流利度' },
      { n: '绘本共读', d: '分级绘本清单与阅读记录' },
      { n: '课本剧', d: '小组表演，评“敢开口”而不是“说得准”' }
    ],
    lessons: ['听说课', '读写课', '复习课', '绘本课'],
    cross: '与音乐（英文歌）、美术（单词卡）、科学（英文科普短片）',
    kpi: ['开口人次', '录音达标率', '绘本阅读本数', '词汇过关率']
  },
  {
    k: 'science', name: '科学', stage: 'primary', tone: '', on: true,
    dims: [
      { n: '科学观念', d: '对自然现象的基本认识' },
      { n: '科学思维', d: '比较、分类、推理、论证' },
      { n: '探究实践', d: '提出问题、设计实验、动手操作' },
      { n: '态度责任', d: '好奇、实事求是、爱护环境' }
    ],
    eval: '一、二年级等级制 + 过程性；三年级等级与单元检测结合',
    modules: [
      { n: '实验教学台账', d: '按《中小学实验教学基本目录》登记，算开出率' },
      { n: '器材准备', d: '自动汇总待开实验的器材与安全提示' },
      { n: '四维素养评价', d: '点星即存，雷达图看班级与个人画像' },
      { n: '跨学科主题', d: '课时占比统计，对标不少于 10% 的要求' }
    ],
    lessons: ['观察课', '实验课', '工程实践', '户外考察'],
    cross: '与语文（观察日记）、数学（测量与图表）、美术（自然笔记）、劳动（种植养护）',
    kpi: ['实验开出率', '必做实验完成数', '四维均分', '跨学科课时占比']
  },
  {
    k: 'morality', name: '道德与法治', stage: 'primary', tone: 'w',
    dims: [
      { n: '政治认同', d: '对国家与集体的认同' },
      { n: '道德修养', d: '日常行为中的规则与善意' },
      { n: '法治观念', d: '知道规则从哪来、为什么守' },
      { n: '责任意识', d: '在班级与家庭中承担' }
    ],
    eval: '等级制 + 行为观察（不纸笔测验为主）',
    modules: [
      { n: '行为观察记录', d: '好的与待改进的分开记，生成个别化建议' },
      { n: '班级议事', d: '议题、讨论、决议、执行四步留痕' },
      { n: '社会实践', d: '社区服务、劳动岗位与反思' }
    ],
    lessons: ['情境体验', '议题讨论', '实践活动', '班会'],
    cross: '与语文（演讲与辩论）、劳动（岗位实践）、科学（环境议题）',
    kpi: ['行为记录条数', '议事决议落实率', '实践参与率']
  },
  {
    k: 'pe', name: '体育与健康', stage: 'primary', tone: 'g',
    dims: [
      { n: '运动能力', d: '体能、技能的实际水平' },
      { n: '健康行为', d: '锻炼习惯、作息与饮食' },
      { n: '体育品德', d: '规则、合作、抗挫' }
    ],
    eval: '体质健康测试 + 技能等级 + 课堂表现',
    modules: [
      { n: '体质健康档案', d: '每学期一次测试，与国家标准对标' },
      { n: '技能晋级', d: '跳绳、球类等按等级记录，鼓励自我超越' },
      { n: '运动打卡', d: '家庭锻炼记录，关注坚持天数' }
    ],
    lessons: ['体能课', '技能课', '游戏课', '测试课'],
    cross: '与数学（数据统计）、科学（运动与心率）、音乐（韵律）',
    kpi: ['体质优良率', '技能达标率', '周锻炼时长']
  },
  {
    k: 'art', name: '艺术（音乐·美术）', stage: 'primary', tone: 'a',
    dims: [
      { n: '审美感知', d: '发现与感受美' },
      { n: '艺术表现', d: '唱、奏、画、做的能力' },
      { n: '创意实践', d: '有自己的想法并做出来' },
      { n: '文化理解', d: '知道作品背后的文化' }
    ],
    eval: '作品档案袋 + 展演表现（不排名）',
    modules: [
      { n: '作品档案袋', d: '每单元留一件，纵向看变化' },
      { n: '展演与策展', d: '班级微展、校园画廊，学生自己写说明' },
      { n: '名作欣赏', d: '每月一件，记录“我看到了什么”' }
    ],
    lessons: ['欣赏课', '技法课', '创作课', '展评课'],
    cross: '与语文（诗配画）、科学（自然笔记）、劳动（手工制作）',
    kpi: ['作品件数', '展演参与率', '创作说明完成率']
  },
  {
    k: 'labor', name: '劳动', stage: 'primary', tone: 'w',
    dims: [
      { n: '劳动观念', d: '愿意劳动、尊重劳动' },
      { n: '劳动能力', d: '会使用工具、会做完整的事' },
      { n: '劳动习惯', d: '坚持、有条理' },
      { n: '劳动品质', d: '负责、合作、惜物' }
    ],
    eval: '任务清单 + 过程记录 + 成果展示',
    modules: [
      { n: '劳动任务清单', d: '校内岗位 + 家务清单，按周打卡' },
      { n: '项目实践', d: '种植、烹饪、木工等完整项目留痕' },
      { n: '成果展评', d: '实物 + 过程照片 + 自我评价' }
    ],
    lessons: ['任务指导', '实践操作', '成果展评'],
    cross: '与科学（种植与观察）、美术（手工）、数学（成本核算）',
    kpi: ['任务完成率', '项目数', '家务打卡天数']
  },
  {
    k: 'it', name: '信息科技', stage: 'primary', tone: 'p',
    dims: [
      { n: '信息意识', d: '知道数据从哪来、能做什么' },
      { n: '计算思维', d: '分解问题、找规律、定步骤' },
      { n: '数字化学习', d: '用工具解决问题' },
      { n: '信息社会责任', d: '安全、合规、尊重隐私' }
    ],
    eval: '作品评价 + 过程记录（重在上机实践）',
    modules: [
      { n: '作品集', d: '每个单元一个可运行的作品' },
      { n: '算法思维训练', d: '不插电活动 + 流程图，先想清楚再上机' },
      { n: '数字安全', d: '密码、隐私、网络礼仪的情景判断' }
    ],
    lessons: ['原理课', '上机课', '项目课'],
    cross: '与数学（算法与统计）、科学（传感器与数据）、美术（界面设计）',
    kpi: ['作品数', '上机任务完成率', '安全情境测评']
  },
  {
    k: 'history', name: '历史', stage: 'middle', tone: 'a',
    dims: [
      { n: '唯物史观', d: '用发展的眼光看历史' },
      { n: '时空观念', d: '把事件放回时间与地图' },
      { n: '史料实证', d: '用材料说话' },
      { n: '历史解释', d: '说出因果与影响' }
    ],
    eval: '等级制 + 材料分析题 + 小论文',
    modules: [
      { n: '史料研读', d: '一手材料与二手材料的区分训练' },
      { n: '时间轴与地图', d: '时空对应，避免“背年代”' },
      { n: '小论文', d: '观点—证据—结论三段式' }
    ],
    lessons: ['新授', '材料研读', '单元复习', '活动课'],
    cross: '与语文（文言材料）、地理（历史地图）、道法（法治演进）',
    kpi: ['材料题得分率', '时空定位正确率', '小论文完成数']
  },
  {
    k: 'geography', name: '地理', stage: 'middle', tone: 'g',
    dims: [
      { n: '人地协调观', d: '人与环境的关系判断' },
      { n: '综合思维', d: '多要素一起考虑' },
      { n: '区域认知', d: '区域特征与差异' },
      { n: '地理实践力', d: '观测、调查、制图' }
    ],
    eval: '等级制 + 实践作业 + 读图测评',
    modules: [
      { n: '读图训练', d: '等高线、气候图、人口图逐类过关' },
      { n: '野外与实践', d: '校园气象观测、社区调查' },
      { n: '区域案例库', d: '一个区域一套材料，积累可比对的案例' }
    ],
    lessons: ['新授', '读图课', '实践课', '复习课'],
    cross: '与科学（天气与气候）、数学（比例与统计）、历史（区域变迁）',
    kpi: ['读图正确率', '实践作业完成率', '区域案例数']
  },
  {
    k: 'physics', name: '物理', stage: 'middle', tone: '',
    dims: [
      { n: '物理观念', d: '力、电、光、热的核心概念' },
      { n: '科学思维', d: '建模、推理、质疑' },
      { n: '实验探究', d: '设计、操作、处理数据' },
      { n: '科学态度', d: '严谨、合作、安全' }
    ],
    eval: '等级制 + 实验操作考查 + 单元检测',
    modules: [
      { n: '实验台账', d: '演示 / 分组分开记，算开出率与分组组次' },
      { n: '错题与模型', d: '按模型归类错题，而不是按题号' },
      { n: '实验操作考查', d: '评分量表 + 视频留档' }
    ],
    lessons: ['概念课', '实验课', '习题课', '单元复习'],
    cross: '与数学（函数与图像）、信息科技（传感器与数据处理）、化学（能量）',
    kpi: ['实验开出率', '操作考查合格率', '模型掌握度']
  },
  {
    k: 'chemistry', name: '化学', stage: 'middle', tone: 'w',
    dims: [
      { n: '化学观念', d: '微粒观、元素观、变化观' },
      { n: '科学思维', d: '宏微符三重表征' },
      { n: '探究与实践', d: '实验设计、安全操作' },
      { n: '态度责任', d: '安全、环保、诚信' }
    ],
    eval: '等级制 + 实验考查 + 单元检测',
    modules: [
      { n: '实验安全档案', d: '危化品使用、事故预案、每次课前提示' },
      { n: '三重表征训练', d: '宏观现象—微观模型—符号表达对应练习' },
      { n: '探究报告', d: '完整报告：问题、假设、方案、数据、结论' }
    ],
    lessons: ['概念课', '实验课', '计算课', '复习课'],
    cross: '与物理（能量）、生物（代谢）、地理（资源与环境）',
    kpi: ['实验开出率', '安全零事故', '探究报告数']
  },
  {
    k: 'biology', name: '生物学', stage: 'middle', tone: 'g',
    dims: [
      { n: '生命观念', d: '结构与功能、稳态与适应' },
      { n: '科学思维', d: '归纳、演绎、模型建构' },
      { n: '探究实践', d: '显微观察、对照实验' },
      { n: '态度责任', d: '健康生活、生态责任' }
    ],
    eval: '等级制 + 实验考查 + 项目作业',
    modules: [
      { n: '显微与观察', d: '装片制作、绘图规范，逐次记录' },
      { n: '对照实验', d: '单一变量原则的反复训练' },
      { n: '生态项目', d: '校园生物多样性调查与报告' }
    ],
    lessons: ['概念课', '实验课', '调查课', '复习课'],
    cross: '与化学（物质与能量）、地理（生态系统）、劳动（种植养殖）',
    kpi: ['实验开出率', '绘图规范率', '项目报告数']
  }
];

function subjectState(){
  S.subj = Object.assign({ stage: 'primary', k: 'science' }, S.subj || {});
  return S.subj;
}

const STAGE_NAME = { primary: '小学（1—6 年级）', middle: '初中（7—9 年级）' };

Views.subjects = () => {
  const st = subjectState();
  const pool = SUBJECTS.filter(s => s.stage === st.stage);
  const cur = pool.find(s => s.k === st.k) || pool[0] || SUBJECTS[0];
  if(cur) st.k = cur.k;

  const totalModules = SUBJECTS.reduce((n, s) => n + s.modules.length, 0);
  const dims = new Set();
  SUBJECTS.forEach(s => s.dims.forEach(d => dims.add(d.n)));

  return `
  <div class="page-head">
    <div><h1 class="page-title">全学科模板</h1>
      <div class="page-sub">一套骨架，换维度就换学科 —— 中小学一贯制可复制的教研工作台</div></div>
    <div class="head-acts">
      <button class="btn sm ghost" data-act="route" data-route="report">看科学学科汇报样例</button>
      <button class="btn primary no-print" onclick="window.print()">打印这一页</button>
    </div>
  </div>

  <div class="card intro-card">
    <div class="intro-ico">${icon('folder')}</div>
    <div>
      <h2 class="intro-t">这不是一套“科学专用软件”，而是一套学科无关的教学工作台</h2>
      <p class="intro-p">系统的数据模型只认四件事：<b>素养维度</b>、<b>评价方式</b>、<b>业务模块</b>、<b>关键指标</b>。
      科学是已经落地运行的实例；把下面任一学科的这四项替换进去，课表、作业、家校、档案、复盘、汇报这些通用能力可以原样复用。
      对学校来说，这意味着一次建设、全校推广，不必为每个学科各买一套系统。</p>
    </div>
  </div>

  <div class="grid g4 keep" style="margin:14px 0">
    ${statCard('可迁移学科', SUBJECTS.length, '个')}
    ${statCard('素养维度条目', dims.size, '条')}
    ${statCard('学科专属模块', totalModules, '个')}
    ${statCard('已落地实例', 1, '个')}
  </div>

  <div class="toolbar" style="margin:0 0 12px">
    <div class="seg">
      ${[['primary', '小学 1—6'], ['middle', '初中 7—9']].map(([k, t]) =>
        `<button class="seg-b ${st.stage === k ? 'on' : ''}" data-act="subj-stage" data-stage="${k}">${t}</button>`).join('')}
    </div>
    <span style="margin-left:auto;font-size:12px;color:var(--muted)">当前学段 ${pool.length} 个学科</span>
  </div>

  <div class="subj-grid">
    ${pool.map(s => `
      <button class="subj-card ${s.k === cur.k ? 'on' : ''}" data-act="subj-pick" data-k="${s.k}">
        <div class="sc-top"><b>${esc(s.name)}</b>${s.on ? `<span class="sc-on">已落地</span>` : ''}</div>
        <div class="sc-dims">${s.dims.slice(0, 4).map(d => `<span>${esc(d.n)}</span>`).join('')}</div>
        <div class="sc-foot">${s.modules.length} 个专属模块 · ${s.eval.split('+')[0].trim()}</div>
      </button>`).join('')}
  </div>

  ${cur ? `
  <div class="card subj-detail" style="margin-top:14px">
    <div class="sd-head">
      <div>
        <h2 class="sd-t">${esc(cur.name)}</h2>
        <p class="sd-s">${STAGE_NAME[cur.stage]} · ${esc(cur.eval)}</p>
      </div>
      ${cur.on ? `<span class="tag p">本工作台当前实例</span>` : `<span class="tag a">可迁移模板</span>`}
    </div>

    <div class="sd-cols">
      <div>
        <h3 class="sd-h">核心素养维度（4 条，用于雷达图与评语）</h3>
        <div class="dims-list">
          ${cur.dims.map((d, i) => `<div class="dim-row"><span class="dim-n">${i + 1}</span>
            <div><b>${esc(d.n)}</b><em>${esc(d.d)}</em></div></div>`).join('')}
        </div>

        <h3 class="sd-h" style="margin-top:14px">典型课型</h3>
        <div class="chips">${cur.lessons.map(l => `<span class="chip-t">${esc(l)}</span>`).join('')}</div>

        <h3 class="sd-h" style="margin-top:14px">跨学科锚点</h3>
        <p class="sd-p">${esc(cur.cross)}</p>
      </div>

      <div>
        <h3 class="sd-h">学科专属模块（替换后即可运行）</h3>
        <div class="mods">
          ${cur.modules.map(m => `<div class="mod"><b>${esc(m.n)}</b><span>${esc(m.d)}</span></div>`).join('')}
        </div>
        <h3 class="sd-h" style="margin-top:14px">关键指标（汇报页取数口径）</h3>
        <div class="kpi-list">${cur.kpi.map(k => `<span class="kpi-t">${esc(k)}</span>`).join('')}</div>
      </div>
    </div>
  </div>` : ''}

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">迁移到本校的四步</div>
      <span class="card-sub">按这个顺序做，一天能上线一个学科</span></div>
    <div class="steps">
      <div class="step"><i>1</i><b>换学科与学段</b><span>设置里改学科、年级、班级；一、二年级自动切等级制</span></div>
      <div class="step"><i>2</i><b>换素养维度</b><span>把四维名称与说明替换为本学科课标表述，雷达图自动跟着变</span></div>
      <div class="step"><i>3</i><b>换专属模块</b><span>科学是实验台账；语文换成整本书阅读，数学换成错题归因</span></div>
      <div class="step"><i>4</i><b>换指标口径</b><span>汇报页六个指标按学科重取，其余结构不动</span></div>
    </div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">模块复用对照表</div>
      <span class="card-sub">左列是系统能力，右列是它在各学科里的叫法</span></div>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>系统能力</th><th>科学</th><th>语文</th><th>数学</th><th>体育</th></tr></thead>
        <tbody>
          <tr><td><b>过程性记录</b></td><td>四维素养打星</td><td>朗读 / 书写星级</td><td>操作与口算记录</td><td>技能晋级</td></tr>
          <tr><td><b>专属台账</b></td><td>实验教学台账</td><td>整本书阅读档案</td><td>错题归因表</td><td>体质健康档案</td></tr>
          <tr><td><b>成果档案</b></td><td>观察记录单</td><td>习作两稿</td><td>实践作业</td><td>运动打卡</td></tr>
          <tr><td><b>评价方式</b></td><td>低年级等级制</td><td>等级 + 档案袋</td><td>等级 + 单元过关</td><td>测试 + 表现</td></tr>
          <tr><td><b>汇报指标</b></td><td>实验开出率</td><td>阅读量 / 习作数</td><td>计算正确率</td><td>体质优良率</td></tr>
        </tbody>
      </table>
    </div>
    <div class="note" style="margin-top:12px">这张表是给管理层看的：<b>通用能力只做一次，学科差异集中在这四行里</b>，所以推广成本低、培训量小。</div>
  </div>`;
};

Actions['subj-stage'] = ds => { const s = subjectState(); s.stage = ds.stage; s.k = ''; App.render(); };
Actions['subj-pick'] = ds => { subjectState().k = ds.k; App.render(); };
