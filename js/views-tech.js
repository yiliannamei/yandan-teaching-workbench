/* ==========================================================
   views-tech.js · 教学技术分享
   工具清单 + 三步上手 + 避坑提示 + 关联微课/讨论
   掌握状态存在 settings.tech（本机）
   ========================================================== */

const TOOLS = [
  { k: 'shoot', cat: '拍摄录课', n: '手机固定机位拍实验', lv: 1,
    use: '把“看不清”的实验变成能反复看的片段，一节课只拍 30 秒关键现象',
    steps: ['用夹子把手机固定在台灯臂或书立上，俯拍垫两本书让镜头与桌面平行', '关顶灯，白纸当反光板放在器材对侧，颜色变化立刻出来', '只掐头去尾，不加转场不配乐——课堂看现象，不看片子'],
    tip: '别用广角拍量杯，边缘会拉伸导致刻度不准；有长焦档就用 2 倍。',
    video: 'v-water', tag: '拍摄' },
  { k: 'screen', cat: '拍摄录课', n: '系统自带录屏做微课', lv: 1,
    use: '讲清一个操作步骤，比现场演示十遍都省时间',
    steps: ['Windows 按 Win+G，Mac 按 Shift+Cmd+5，不用装软件', '先写好 3 句话的脚本，一段不超过 90 秒', '录完直接存 mp4，拖进「微课视频」的本机视频里'],
    tip: '录屏时关掉消息通知，否则弹窗会留在视频里。',
    tag: '录屏' },
  { k: 'edit', cat: '拍摄录课', n: '剪映只做三件事', lv: 1,
    use: '微课剪辑越简单越稳，学生注意力在内容上',
    steps: ['掐头去尾，去掉准备和收拾的空白', '需要快进的地方设 1.5—2 倍速', '只加字幕不加花字，字号调到手机上也看得清'],
    tip: '不要用自动踩点音乐，节奏一乱学生就分心。',
    tag: '剪辑' },

  { k: 'seewo', cat: '课件互动', n: '希沃白板做课堂活动', lv: 2,
    use: '把“举手回答”变成全员参与，30 秒能收齐全班判断',
    steps: ['用“分组竞争”做概念辨析，两组各答 5 题', '用“知识配对”做连线，适合低年级词语与图像对应', '活动结束截图存进课堂记录，作为过程性证据'],
    tip: '活动不超过 5 分钟，否则会挤掉真正的探究时间。',
    tag: '互动课件' },
  { k: 'ppt', cat: '课件互动', n: 'PPT 动画做“逐步呈现”', lv: 1,
    use: '一次只给一条信息，避免学生先看结论',
    steps: ['用“出现”动画，按讲解顺序逐条出现', '关键图用“擦除”从左到右，模拟观察过程', '结论页单独一页，前面不提前透露'],
    tip: '动画只用于控制信息量，不要加飞入旋转。',
    tag: '课件' },
  { k: 'qr', cat: '课件互动', n: '二维码收作品与问卷', lv: 1,
    use: '学生作品、课堂投票 1 分钟收齐，不用挨个传',
    steps: ['用在线表单建 3 个字段：姓名、班级、作品照片', '生成二维码贴在实验台，学生扫码提交', '课后导出表格，直接进「学情与评价」'],
    tip: '收集表不要问家庭住址等敏感信息；姓名可只填学号后两位。',
    tag: '收集表' },

  { k: 'aiq', cat: 'AI 辅助', n: 'AI 出题与改题', lv: 2,
    use: '把一道题改成三个难度，用于分层作业',
    steps: ['把原题和自己的要求一起给 AI：改出一道基础题、一道变式、一道拓展', '必须自己先做一遍，删掉不符合课标的题', '题干里的数据要替换成本班学生熟悉的情境'],
    tip: 'AI 会编造不存在的实验数据，凡是数字必须核对。',
    tag: 'AI 出题' },
  { k: 'aii', cat: 'AI 辅助', n: 'AI 生成教学示意图', lv: 2,
    use: '课本上没有的示意图（如磁感线、微观粒子），一分钟出一张',
    steps: ['描述要写清：画什么、什么风格、不要什么', '生成后放大检查科学性，错的地方用标注改', '打印成 A4 贴在实验室，比投影更清楚'],
    tip: '示意图要标注“模型示意”，避免学生当成真实照片。',
    tag: 'AI 图示' },
  { k: 'ail', cat: 'AI 辅助', n: 'AI 帮写家长沟通话术', lv: 1,
    use: '把“要说的三件事”整理成得体的一段话',
    steps: ['先写事实：时间、情境、具体行为，不写评价性形容词', '让 AI 改成“先讲一件好事 + 再讲需改进 + 给一个当晚能做的小配合”', '发送前删掉学生全名与电话，只留“孩子”'],
    tip: '绝不把成绩单、身份证号、家长电话贴进任何在线工具。',
    tag: '家校沟通' },

  { k: 'xls', cat: '数据效率', n: '三个函数管一个班', lv: 2,
    use: '从 48 份记录单到一张统计表，3 分钟搞定',
    steps: ['COUNTIF 统计“有记录的人数”', 'COUNTIFS 按维度 + 等级交叉计数，直接得四维分布', 'TEXTJOIN + IF 一次拼出未交名单，贴群里催'],
    tip: '等级列一定做下拉验证，手打的“优 ”带空格会统计不到。',
    tag: '表格' },
  { k: 'print', cat: '数据效率', n: '一页 A4 排版', lv: 1,
    use: '把分析结果排成能直接交给教导处的纸',
    steps: ['先定纸张：A4 纵向，页边距 10mm', '字号：正文 9—10pt，表格 8.5pt，标题 14pt', '打印预览里确认是 1 页，超了先删字不缩字号'],
    tip: '浏览器打印会带上页眉页脚，勾掉“页眉和页脚”再打。',
    tag: '打印' },
  { k: 'photo', cat: '数据效率', n: '批量整理学生作品照片', lv: 2,
    use: '一个班 40 张照片，5 分钟按学号命名归档',
    steps: ['手机相册先按“时间”筛出这节课的照片', '用系统批量重命名，改成“班级-学号-序号”', '按班级建文件夹，期末直接打包进学生档案'],
    tip: '照片里有学生正脸的，对外分享前先征得家长同意。',
    tag: '归档' },

  { k: 'cast', cat: '硬件投屏', n: '无线投屏讲评作业', lv: 1,
    use: '学生作品当场投到大屏，讲评比口头描述有效十倍',
    steps: ['电脑与投影接同一网络，用系统“投影”功能连接', '手机拍完直接投，不用先传到电脑', '讲评时用手写笔在投屏上圈画，学生看得见改在哪'],
    tip: '投屏前关掉微信、邮件通知，避免弹窗泄露信息。',
    tag: '投屏' },
  { k: 'cam', cat: '硬件投屏', n: '实物展台（高拍仪）', lv: 1,
    use: '把 2cm 的叶子、电路板放大到全屏，全班都看得清',
    steps: ['镜头对准实物，先调焦距再调亮度', '做对比观察时，把两件实物并排放在同一画面里', '拍下关键画面存进课堂记录，作为观察证据'],
    tip: '玻璃器皿反光时垫一张深色卡纸，细节会清楚很多。',
    tag: '展台' }
];

const TOOL_CATS = ['全部', '拍摄录课', '课件互动', 'AI 辅助', '数据效率', '硬件投屏'];
const MASTERY = [['none', '未学'], ['trying', '在用'], ['good', '熟练']];

function techState(){
  const s = Store.db.settings;
  if(!s.tech || typeof s.tech !== 'object') s.tech = {};
  S.tech = Object.assign({ cat: '全部', q: '' }, S.tech || {});
  return S.tech;
}
const masteryOf = k => (Store.db.settings.tech || {})[k] || 'none';

Views.tech = () => {
  const st = techState();
  const list = TOOLS.filter(t =>
    (st.cat === '全部' || t.cat === st.cat) &&
    (!st.q || (t.n + t.use + t.tag).toLowerCase().includes(st.q.toLowerCase()))
  );
  const stat = TOOLS.reduce((o, t) => { const m = masteryOf(t.k); o[m] = (o[m] || 0) + 1; return o; }, {});
  const cats = TOOL_CATS.map(c => ({ c, n: c === '全部' ? TOOLS.length : TOOLS.filter(t => t.cat === c).length }));

  return `
  <div class="page-head">
    <div><h1 class="page-title">技术分享</h1>
      <div class="page-sub">14 个真正用得上的教学技术，每个都写清三步和一处坑</div></div>
    <div class="head-acts">
      <button class="btn sm ghost" data-act="route" data-route="media">看技术微课</button>
      <button class="btn sm" data-act="route" data-route="community">去论坛提问</button>
    </div>
  </div>

  <div class="grid g4 keep" style="margin-bottom:14px">
    ${statCard('工具条目', TOOLS.length, '个')}
    ${statCard('已熟练', stat.good || 0, '个')}
    ${statCard('在用', stat.trying || 0, '个')}
    ${statCard('待尝试', stat.none || 0, '个')}
  </div>

  <div class="toolbar" style="margin:0 0 12px">
    <div class="seg sm">
      ${cats.map(x => `<button class="seg-b ${st.cat === x.c ? 'on' : ''}" data-act="tech-cat" data-cat="${esc(x.c)}">${esc(x.c)} <i>${x.n}</i></button>`).join('')}
    </div>
    <div class="search" style="max-width:220px">${icon('search')}<input placeholder="搜工具…" value="${esc(st.q)}" data-act-change="tech-search"></div>
  </div>

  <div class="tools">
    ${list.map(t => {
      const m = masteryOf(t.k);
      return `<article class="tool ${m === 'good' ? 'good' : m === 'trying' ? 'trying' : ''}">
        <div class="tl-head">
          <div>
            <div class="tl-cat">${esc(t.cat)}</div>
            <h3 class="tl-t">${esc(t.n)}</h3>
          </div>
          <div class="tl-lv" title="上手难度">
            ${[1, 2, 3].map(i => `<i class="${i <= t.lv ? 'on' : ''}"></i>`).join('')}
          </div>
        </div>
        <p class="tl-use">${esc(t.use)}</p>
        <ol class="tl-steps">${t.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        <div class="tl-tip"><b>避坑</b>${esc(t.tip)}</div>
        <div class="tl-foot">
          <div class="mastery">
            ${MASTERY.map(([k, n]) => `<button class="ms ${m === k ? 'on' : ''}" data-act="tech-mastery" data-k="${t.k}" data-v="${k}">${n}</button>`).join('')}
          </div>
          <div class="tl-acts">
            ${t.video ? `<button class="btn xs ghost" data-act="media-open-jump" data-id="${t.video}">看演示</button>` : ''}
            <button class="btn xs ghost" data-act="forum-tag-jump" data-tag="${esc(t.tag)}">相关讨论</button>
          </div>
        </div>
      </article>`;
    }).join('') || emptyBox('没有匹配的工具', '换个分类或关键词')}
  </div>

  <div class="card" style="margin-top:16px">
    <div class="card-h"><div class="card-t">给学校的三条建议</div>
      <span class="card-sub">先说清“为教学解决什么”，再谈设备</span></div>
    <div class="steps">
      <div class="step"><i>1</i><b>先解决“看不清”</b><span>一个夹子 + 一部手机 + 一张白纸，比买设备更快见效</span></div>
      <div class="step"><i>2</i><b>再解决“收不齐”</b><span>二维码收集表 + 三个函数，把课后统计时间压到 3 分钟</span></div>
      <div class="step"><i>3</i><b>最后解决“传不开”</b><span>微课与讨论放进同一个入口，好经验才留得下来</span></div>
    </div>
    <div class="note" style="margin-top:12px">所有工具都标注了隐私边界：涉及学生姓名、成绩、家长联系方式的操作，一律不进在线工具；本系统内的数据只保存在本机。</div>
  </div>`;
};

Actions['tech-cat'] = ds => { techState().cat = ds.cat; App.render(); };
Actions['tech-mastery'] = ds => {
  const s = Store.db.settings;
  s.tech = s.tech || {};
  s.tech[ds.k] = ds.v;
  Store.persist();
  App.render();
};
Actions['media-open-jump'] = ds => {
  mediaState().id = ds.id;
  App.go('media');
};
Actions['forum-tag-jump'] = ds => {
  /* v14：跳到 nhj 并按该标签检索（原实现跳的是旧版 forum 视图） */
  if(typeof window.CmOpenTag === 'function'){
    if(App.route === 'community') window.CmOpenTag(ds.tag);
    else { window.__cmPendingTag = ds.tag; App.go('community'); }
  }else{
    App.go('community');
  }
};
document.addEventListener('change', e => {
  const el = e.target.closest('[data-act-change="tech-search"]');
  if(!el) return;
  techState().q = el.value.trim();
  App.render();
  const again = $('[data-act-change="tech-search"]');
  if(again){ again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
});
