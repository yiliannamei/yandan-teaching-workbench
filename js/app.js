/* ==========================================================
   app.js · 导航、路由、全局交互
   ========================================================== */
const APP_VER = 'v32.0 精品智能论坛版';
window.APP_VER = APP_VER;
const NAV = [
  /* v16.3 导航：4 组 13 项，配色坊独立成页（直接挂在「教学教研」组）：
       首页        —— 今日校园（打开就知道学校今天发生了什么）
       交流分享    —— nhj · WorkBuddy 社区 · 光影社区 · 家校共育 · 消息中心
       教学教研    —— 教学工作 · 教学百宝箱 · 资源库 · 配色坊
       校园管理    —— 成长学院 · 协同办公 · 校务管理 */
  { r: 'overview',    t: '今日校园',   i: 'home',   g: '首页' },
  { r: 'impact',      t: '效果看板',   i: 'chart',  g: '首页' },
  { r: 'evidence',    t: '使用证据',   i: 'doc',    g: '首页' },
  { r: 'roles',        t: '身份门户',     i: 'users',  g: '身份专区' },
  { r: 'teacherspace', t: '教师发展中心', i: 'doc',    g: '身份专区' },
  { r: 'leaderdesk',   t: '管理驾驶舱',   i: 'shield', g: '身份专区' },
  { r: 'familyzone',   t: '家长通道',     i: 'heart',  g: '身份专区' },
  { r: 'visitorguide', t: '访客导览',     i: 'eye',    g: '身份专区' },
  { r: 'studentzone',  t: '学生频道',     i: 'users',  g: '身份专区' },
  { r: 'ai',          t: 'AI 助教小丹', i: 'bulb', g: '交流分享' },
  { r: 'aidash',      t: 'AI 能力大屏', i: 'chart', g: '交流分享' },
  { r: 'community',   t: 'nhj',   i: 'msg',    g: '交流分享' },
  { r: 'wbcommunity', t: 'WorkBuddy 社区', i: 'star', g: '交流分享' },
  { r: 'mediahub',    t: '光影社区',   i: 'video',  g: '交流分享' },
  { r: 'familyhub',   t: '家校共育',   i: 'users',  g: '交流分享' },
  { r: 'inbox',       t: '消息中心',   i: 'bell',   g: '交流分享' },
  { r: 'notices',     t: '通知中心',   i: 'bell',   g: '交流分享' },
  { r: 'teaching',    t: '教学工作',   i: 'doc',    g: '教学教研' },
  { r: 'toolbox',     t: '教学百宝箱', i: 'bulb',   g: '教学教研' },
  { r: 'edustudio',   t: '教学工坊',   i: 'bulb',   g: '教学教研' },
  { r: 'lessonai',    t: 'AI 备课讲评', i: 'edit',   g: '教学教研' },
  { r: 'tasks',       t: '教学任务',   i: 'task',   g: '教学教研' },
  { r: 'aiwork',      t: 'AI 工作台',   i: 'bulb',   g: '教学教研' },
  { r: 'poetry',      t: '古诗词 · 成语', i: 'star', g: '教学教研' },
  { r: 'subjecttools', t: '学科工具',  i: 'flask',  g: '教学教研' },
  { r: 'resourcehub', t: '资源库',     i: 'cloud',  g: '教学教研' },
  { r: 'colorlab',    t: '配色坊',     i: 'palette', g: '教学教研' },
  /* v22.0 校园生活组：融合 v21.0 的五个校园模块 */
  { r: 'classrank',   t: '班级评比',   i: 'award',  g: '校园生活' },
  { r: 'stuexpo',     t: '学生展评',   i: 'star',   g: '校园生活' },
  { r: 'canteen',     t: '食堂菜谱',   i: 'heart',  g: '校园生活' },
  { r: 'survey',      t: '问卷调研',   i: 'task',   g: '校园生活' },
  { r: 'copyright',   t: '版权登记',   i: 'shield', g: '校园生活' },
  { r: 'moral',       t: '德育与校园活动', i: 'heart', g: '校园生活' },
  { r: 'modqueue',    t: '审核与申诉', i: 'check',  g: '治理与开放' },
  { r: 'trust',       t: '信任等级',   i: 'award',  g: '治理与开放' },
  { r: 'apidocs',     t: '开放接口',   i: 'cloud',  g: '治理与开放' },
  { r: 'govconfig',   t: '治理设置',   i: 'gear',   g: '治理与开放' },
  { r: 'agreement',   t: '服务与安全协议', i: 'shield', g: '治理与开放' },
  { r: 'growth',      t: '成长学院',   i: 'award',  g: '校园管理' },
  { r: 'officehub',   t: '协同办公',   i: 'doc',    g: '校园管理' },
  { r: 'collabdocs',  t: '协作文档',   i: 'edit',   g: '校园管理' },
  { r: 'datacenter',  t: '数据中台',   i: 'chart',  g: '校园管理' },
  { r: 'attachments', t: '附件管理',   i: 'folder', g: '校园管理' },
  { r: 'mod',         t: '帖子与数据管理', i: 'shield', g: '校园管理' },
  { r: 'adminhub',    t: '校务管理',   i: 'shield', g: '校园管理' }
];
/* 移动端底栏：只留最常用的四个 + 更多 */
const TABBAR = ['overview', 'toolbox', 'community', 'mediahub'];
const TAB_SHORT = { overview: '总览', toolbox: '工具箱', community: '论坛', mediahub: '影音' };

const App = {
  route: 'overview',
  go(r){
    if(location.hash === '#/' + r) this.render();
    else location.hash = '#/' + r;
  },
  render(){
    const raw = (location.hash || '').replace(/^#\/?/, '');
    /* 支持 #/share?in=xxx 这类带参数的地址（分享链接用） */
    const qi = raw.indexOf('?');
    const path = qi > -1 ? raw.slice(0, qi) : raw;
    S.query = qi > -1 ? raw.slice(qi + 1) : '';
    const next = path || 'overview';
    /* v14.0：直接打开工作区地址（如 #/teaching、#/familyhub）时落到第一个子标签，
       让 App.route 始终是具体页面，各页面内部按 App.route 的刷新逻辑都成立；
       侧栏高亮仍通过 HUB_OF 归到工作区。 */
    const hubSelf = window.HUBS && window.HUBS[next];
    if(hubSelf && !(window.HUB_OF && window.HUB_OF[next])){
      const first = hubSelf.tabs[0][0];
      /* 注意用精确比较：'#/adminhub' 的前缀也是 '#/admin'，用 indexOf 会漏掉重定向 */
      const want = '#/' + first;
      if(location.hash.split('?')[0] !== want){ location.replace(want); return; }
    }
    const changed = next !== this.route;
    this.route = next;
    /* v14.0：叶子路由（如 schedule / homework / family）自动归入所属工作区，
       打开后仍显示工作区标题与子标签；单独访问 #/schedule 也兼容。 */
    const hub = (window.HUB_OF && window.HUB_OF[this.route]) || '';
    const target = hub || this.route;
    const fn = Views[target] || Views.overview;
    const host = $('#view');
    if(!host) return;
    try {
      host.innerHTML = fn();
    } catch(err){
      console.error(err);
      host.innerHTML = `<div class="card"><div class="empty"><b>这个页面加载出错了</b>${esc(err.message)}<br><br>
        <button class="btn" onclick="location.hash='#/overview';location.reload()">回到首页</button></div></div>`;
      return;
    }
    this.markNav();
    this.sideMeta();
    /* 数据体检卡里的附件核对是异步的，渲染完再触发 */
    const probe = $('#audit-attach');
    if(probe && probe.textContent === '…') setTimeout(auditAttachProbe, 0);
    /* 页面转场：仅换页时播放，避免每次点按钮整页闪一下 */
    host.classList.remove('page-in');
    if(changed){
      void host.offsetWidth;
      host.classList.add('page-in');
      setTimeout(animateCounts, 20);
    }
    if(changed) window.scrollTo(0, 0);
    /* v25.0：多模态小丹页面的渲染后钩子（滚动到底、绑定拖拽/粘贴、绘制文字框） */
    if(window.XD && XD.afterRender){ try{ XD.afterRender(); }catch(e){} }
  },
  markNav(){
    const hub = (window.HUB_OF && window.HUB_OF[this.route]) || '';
    const active = hub || this.route;
    $$('.nav-item, .tb').forEach(el => {
      el.classList.toggle('on', el.dataset.route === active);
    });
  },
  sideMeta(){
    /* v31.1：管理员身份变化后刷新侧栏，让「帖子与数据管理」入口准确出现 */
    const adm = isModNav();
    if(window.__navIsAdmin !== adm){ window.__navIsAdmin = adm; renderNav(); this.markNav(); }
    const s = Store.db.settings;
    const role = (typeof currentRole === 'function') ? currentRole() : 'admin';
    document.body.classList.toggle('is-guest', role === 'guest');
    const sub = $('#brand-sub');
    if(sub){
      /* 服务器模式下不能再说「本地存储」，否则和实际状态矛盾 */
      if(window.Net && Net.mode === 'server'){
        sub.innerHTML = `<span style="color:var(--primary-d);font-weight:600">● 服务器共享</span>`
          + (Net.me ? ` · ${esc(Net.me.name)}` : ' · 未登录');
      }else{
        sub.textContent = role === 'guest' ? `${s.teacher} · 访客只读` : `${s.teacher} · ${s.subject} · 本地存储`;
      }
    }
    const serverMode = !!(window.Net && Net.mode === 'server');
    const bs = $('#backup-state');
    if(bs){
      if(serverMode){
        bs.className = 'bs ok';
        bs.innerHTML = '数据保存在服务器 · <b>管理员可导出备份</b>';
      }else{
        const days = s.lastBackup ? -D.diff(D.ts(), s.lastBackup) : null;
        const warn = days == null || days >= (s.backupDays || 7);
        bs.className = 'bs' + (warn ? ' warn' : '');
        bs.innerHTML = days == null ? '还没有备份过，<b>建议今天导出一次</b>' : `上次备份 <b>${days} 天前</b>${warn ? '，该备份了' : ''}`;
      }
    }
    /* v22.2：侧栏底部显示「当前公网地址」（读服务器 data/公网地址.txt），随时转发最新链接 */
    if(serverMode && bs && window.Net && Net.req){
      let el = document.getElementById('pub-url');
      if(!el){
        el = document.createElement('div');
        el.id = 'pub-url'; el.className = 'bs pub-url';
        bs.parentNode.insertBefore(el, bs.nextSibling);
      }
      if(window.__pubUrl === undefined){
        el.textContent = '公网地址：查询中…';
        Net.req('public-url').then(r => {
          window.__pubUrl = (r && r.ok && r.url) ? r.url : '';
          try{ App.sideMeta(); }catch(e){}
        });
      }else if(window.__pubUrl){
        el.innerHTML = '公网地址：<a href="' + esc(window.__pubUrl) + '" target="_blank" rel="noopener">'
          + esc(String(window.__pubUrl).replace(/^https?:\/\//, '')) + '</a>';
        el.title = window.__pubUrl + '（点击打开，可复制转发）';
      }else if(el.parentNode){
        el.parentNode.removeChild(el);
      }
    }
    /* v29：全站版本标识统一（标题与页脚同步，避免 v26.1 / V28.0 混用） */
    if(document.title.indexOf(APP_VER) < 0){
      document.title = document.title.replace(/v\d+\.\d+[^|]*/, APP_VER + ' | ');
    }
    const footVer = document.querySelector('.site-foot > span');
    if(footVer) footVer.textContent = '北京市昌平区燕丹学校 · 教学工作台 ' + APP_VER;
    const wait = Q.hwTodo().reduce((n, a) => n + (Q.sub(a) - Q.graded(a)), 0);
    $$('.nav-item').forEach(el => {
      const old = el.querySelector('.badge');
      if(old) old.remove();
      if((el.dataset.route === 'homework' || el.dataset.route === 'teaching') && wait > 0){
        const b = document.createElement('span');
        b.className = 'badge'; b.textContent = wait;
        el.appendChild(b);
      }
    });
  }
};
window.App = App;

/* ---------- 数字滚动（仅换页时，从 0 滚到目标值） ---------- */
function animateCounts(){
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce) return;
  $$('#view .stat-v').forEach(el => {
    const node = el.firstChild;
    if(!node || node.nodeType !== 3) return;
    const txt = node.nodeValue || '';
    const m = /^\s*(\d+(?:\.\d+)?)(?!\d)(?!\s*\/)/.exec(txt);
    if(!m) return;
    const target = parseFloat(m[1]);
    if(!isFinite(target) || target <= 0 || target > 99999) return;
    const decimals = (m[1].split('.')[1] || '').length;
    const start = performance.now(), dur = 560;
    const tick = ts => {
      const p = Math.min(1, (ts - start) / dur);
      const v = target * (1 - Math.pow(1 - p, 3));
      node.nodeValue = txt.replace(m[1], decimals ? v.toFixed(decimals) : String(Math.round(v)));
      if(p < 1) requestAnimationFrame(tick);
      else node.nodeValue = txt;
    };
    requestAnimationFrame(tick);
  });
}

/* ---------- 导航渲染 ---------- */
function isModNav(){
  return !(window.Net && Net.mode === 'server')
    || !!(window.Net && typeof Net.isAdmin === 'function' && Net.isAdmin());
}
function renderNav(){
  const nav = $('#nav');
  let html = '', lastG = '';
  NAV.filter(n => n.r !== 'mod' || isModNav()).forEach(n => {
    if(n.g !== lastG){ html += `<div class="nav-g">${esc(n.g)}</div>`; lastG = n.g; }
    html += `<button class="nav-item" data-act="route" data-route="${n.r}">${badgeIcon(n.i)}<span>${n.t}</span></button>`;
  });
  nav.innerHTML = html;
  const tb = $('#tabbar');
  tb.innerHTML = TABBAR.map(r => {
    const n = NAV.find(x => x.r === r);
    return `<button class="tb" data-act="route" data-route="${n.r}">${badgeIcon(n.i)}<span>${TAB_SHORT[r] || n.t.slice(0, 4)}</span></button>`;
  }).join('') + `<button class="tb" data-act="more">${badgeIcon('more')}<span>更多</span></button>`;
}

/* ---------- 路由动作 ---------- */
Actions['route'] = ds => { closeModal(); App.go(ds.route); };
Actions['more'] = () => {
  const rest = NAV.filter(n => !TABBAR.includes(n.r) && (n.r !== 'mod' || isModNav()));
  let list = '', lastG = '';
  rest.forEach(n => {
    if(n.g !== lastG){ list += `<div class="sheet-g">${esc(n.g)}</div>`; lastG = n.g; }
    list += `<button class="nav-item" data-act="route" data-route="${n.r}">${icon(n.i)}<span>${n.t}</span></button>`;
  });
  openModal(`<div class="modal-head"><h3>全部模块</h3><button class="x" data-act="close-modal">×</button></div>
    <div class="sheet-list">
      <button class="nav-item" data-act="search-open">${icon('search')}<span>全站搜索</span></button>
      ${list}
      <div class="sheet-g">其他</div>
      <button class="nav-item" data-act="route" data-route="todos">${icon('task')}<span>全部待办</span></button>
      <button class="nav-item" data-act="route" data-route="search">${icon('search')}<span>站内搜索（服务器）</span></button>
    </div>
    <div class="modal-foot"><button class="btn" data-act="close-modal">关闭</button></div>`);
};
Actions['tab'] = ds => { S.tab[ds.view] = ds.tab; App.render(); };

/* ---------- 统一事件委托 ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if(!el || el.tagName === 'SELECT' || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
  const fn = Actions[el.dataset.act];
  if(!fn) return;
  e.preventDefault();
  try {
    fn(el.dataset, el);
  } catch(err){
    console.error(err);
    toast('操作出错：' + err.message);
  }
});
/* 表单控件（复选框 / 下拉 / 输入框）的 data-act 走 change 事件；v17.0 安全自查清单等 */
document.addEventListener('change', e => {
  const el = e.target.closest('[data-act]');
  if(!el || !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return;
  const fn = Actions[el.dataset.act];
  if(!fn) return;
  try {
    fn(el.dataset, el);
  } catch(err) {
    console.error(err);
    toast('操作出错：' + err.message);
  }
});
document.addEventListener('keydown', e => {
  /* Ctrl/⌘ + K：全站搜索；在输入框里也生效，方便随时找人 */
  if((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')){
    e.preventDefault();
    /* 服务器模式直接进站内搜索页（能搜全校内容）；单机模式还是弹本机搜索 */
    if(window.Net && Net.mode === 'server' && Views.search) App.go('search');
    else Actions['search-open']();
    return;
  }
  if(e.key === 'Escape' && $('#modal-host') && $('#modal-host').innerHTML) closeModal();
});

/* ==========================================================
   待办
   ========================================================== */
const todoFields = () => [
  { k: 'title', label: '事项', req: true, span: true, ph: '例如：批改三(1)班单元卷' },
  { k: 'due', label: '截止日期', type: 'date' },
  { k: 'priority', label: '优先级', type: 'select', options: [{ v: 'high', t: '高' }, { v: 'mid', t: '中' }, { v: 'low', t: '低' }] },
  { k: 'cat', label: '分类', type: 'select', options: ['教学', '班级', '家校', '其他'] },
  { k: 'note', label: '备注', type: 'textarea', span: true }
];
Actions['todo-add'] = () => {
  formModal({
    title: '新增待办', fields: todoFields(),
    values: { due: D.ts(), priority: 'mid', cat: '教学' },
    onSave: v => { Store.add('todos', Object.assign({ status: 'todo' }, v)); toast('已添加待办'); }
  });
};
Actions['todo-edit'] = ds => {
  const x = Store.get('todos', ds.id); if(!x) return;
  formModal({
    title: '编辑待办', fields: todoFields(), values: x,
    extra: `<button type="button" class="btn sm danger" data-act="todo-del" data-id="${x.id}">删除这条</button>`,
    onSave: v => { Store.update('todos', x.id, v); toast('已保存'); }
  });
};
Actions['todo-del'] = ds => {
  if(confirmDo('确定删除这条待办？删除后不可恢复。')){
    closeModal(); Store.remove('todos', ds.id); toast('已删除');
  }
};
Actions['todo-done'] = ds => {
  const x = Store.get('todos', ds.id); if(!x) return;
  const done = x.status !== 'done';
  Store.update('todos', x.id, { status: done ? 'done' : 'todo', doneAt: done ? D.ts() : '' });
  toast(done ? '已完成，下一条' : '已恢复为待办');
};
Actions['todos-clear-done'] = () => {
  if(!confirmDo('清空所有已完成的待办？此操作不可撤销。')) return;
  Store.db.todos = Store.db.todos.filter(t => t.status !== 'done');
  Store.save(); toast('已清空');
};

/* ==========================================================
   日程
   ========================================================== */
const eventFields = () => [
  { k: 'title', label: '标题', req: true, span: true, ph: '例如：科学组集体备课' },
  { k: 'date', label: '日期', type: 'date', req: true },
  { k: 'type', label: '类型', type: 'select', options: [{ v: 'school', t: '学校安排' }, { v: 'personal', t: '个人日程' }] },
  { k: 'place', label: '地点' },
  { k: 'note', label: '备注', type: 'textarea', span: true }
];
Actions['event-add'] = ds => {
  formModal({
    title: '新增日程', fields: eventFields(),
    values: { date: ds.date || D.ts(), type: 'school' },
    onSave: v => { Store.add('events', v); toast('已添加日程'); }
  });
};
Actions['event-edit'] = ds => {
  const e = Store.get('events', ds.id); if(!e) return;
  formModal({
    title: '编辑日程', fields: eventFields(), values: e,
    extra: `<button type="button" class="btn sm danger" data-act="event-del" data-id="${e.id}">删除这条</button>`,
    onSave: v => { Store.update('events', e.id, v); toast('已保存'); }
  });
};
Actions['event-del'] = ds => {
  if(confirmDo('确定删除这条日程？')){ closeModal(); Store.remove('events', ds.id); toast('已删除'); }
};
Actions['day-pick'] = ds => { S.selDate = ds.date; App.render(); };
Actions['month-move'] = ds => {
  const d = Number(ds.d);
  S.month = d === 0 ? 0 : (S.month || 0) + d;
  if(d === 0) S.selDate = D.ts();
  App.render();
};

/* ==========================================================
   课表
   ========================================================== */
function courseFields(){
  const s = Store.db.settings;
  return [
    { k: 'day', label: '星期', type: 'select', options: [1, 2, 3, 4, 5].map(d => ({ v: d, t: '周' + '一二三四五'[d - 1] })) },
    { k: 'period', label: '节次', type: 'select', options: (s.periods || []).map((t, i) => ({ v: i + 1, t: `第${i + 1}节 ${t}` })) },
    { k: 'classId', label: '班级', type: 'select', options: s.classes },
    { k: 'subject', label: '科目', value: s.subject },
    { k: 'room', label: '地点' }
  ];
}
Actions['course-add'] = ds => {
  formModal({
    title: '添加课程', fields: courseFields(),
    values: { day: Number(ds.day) || 1, period: Number(ds.period) || 1, classId: Store.db.settings.classes[0], subject: Store.db.settings.subject },
    onSave: v => {
      const dup = Store.all('courses').find(c => Number(c.day) === Number(v.day) && Number(c.period) === Number(v.period));
      if(dup) Store.update('courses', dup.id, v); else Store.add('courses', v);
      toast('已保存课程');
    }
  });
};
Actions['course-edit'] = ds => {
  const c = Store.get('courses', ds.id); if(!c) return;
  formModal({
    title: '修改课程', fields: courseFields(), values: c,
    extra: `<button type="button" class="btn sm danger" data-act="course-del" data-id="${c.id}">删除这节</button>`,
    onSave: v => { Store.update('courses', c.id, v); toast('已保存'); }
  });
};
Actions['course-del'] = ds => {
  if(confirmDo('删除这节课？')){ closeModal(); Store.remove('courses', ds.id); toast('已删除'); }
};
/* ---------- 打印课表（A4 横向，给讲台/办公室贴一份） ---------- */
function timetablePrintHtml(){
  const s = Store.db.settings;
  const periods = s.periods || [];
  const days = ['周一', '周二', '周三', '周四', '周五'];
  const courses = Store.all('courses');
  const cell = (day, p) => {
    const c = courses.find(x => Number(x.day) === day && Number(x.period) === p);
    if(!c) return '';
    return `<b>${esc(c.classId)}</b><i>${esc(c.subject)}${c.room ? ' · ' + esc(c.room) : ''}</i>`;
  };
  const byClass = {};
  courses.forEach(c => { byClass[c.classId] = (byClass[c.classId] || 0) + 1; });
  const rows = periods.map((t, i) =>
    `<tr><th>第${i + 1}节<br><span>${esc(t)}</span></th>${days.map((_, di) => `<td>${cell(di + 1, i + 1)}</td>`).join('')}</tr>`
  ).join('');
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(s.teacher || '')}老师 课表</title>
<style>
  @page{size:A4 landscape;margin:10mm}
  *{box-sizing:border-box}
  body{margin:0;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#2B3A35}
  h1{font-size:16pt;margin:0 0 3px;letter-spacing:.5px}
  .sub{font-size:9pt;color:#6B7A75;margin-bottom:9px}
  table{width:100%;border-collapse:collapse;font-size:9.5pt;table-layout:fixed}
  th,td{border:1px solid #CFDCD6;padding:4px 6px;vertical-align:middle;height:46px}
  thead th{background:#EEF4F0;font-size:10pt;padding:6px}
  tbody th{width:15%;background:#F7FAF8;text-align:center;font-weight:600;line-height:1.35}
  tbody th span{font-weight:400;font-size:8.4pt;color:#6B7A75}
  td b{display:block;font-size:10pt}
  td i{display:block;font-style:normal;font-size:8.5pt;color:#5C6E68;margin-top:1px}
  .legend{margin-top:9px;font-size:9pt;color:#5C6E68}
  .legend span{display:inline-block;margin-right:14px}
  .foot{margin-top:10px;font-size:8.4pt;color:#8C9C96;display:flex;justify-content:space-between}
</style></head><body>
<h1>${esc(s.school || '')}　${esc(s.teacher || '')} 老师 课表</h1>
<div class="sub">${esc(s.term || '')}　任教学科：${esc(s.subject || '')}　任教班级：${(s.classes || []).join('、')}　每周 ${courses.length} 节</div>
<table><thead><tr><th style="width:15%">节次 / 时间</th>${days.map(d => `<th>${d}</th>`).join('')}</tr></thead>
<tbody>${rows}</tbody></table>
<div class="legend">${Object.entries(byClass).map(([k, v]) => `<span>${esc(k)}：${v} 节/周</span>`).join('')}</div>
<div class="foot"><span>燕丹学校 · 全学科教学工作台</span><span>打印日期：${D.ts()}</span></div>
</body></html>`;
}

Actions['print-timetable'] = () => {
  const f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true');
  f.style.cssText = 'position:fixed;left:-9999px;top:0;width:1000px;height:700px;border:0';
  document.body.appendChild(f);
  const done = () => { if(f.parentNode) f.remove(); };
  try {
    const d = f.contentWindow.document;
    d.open(); d.write(timetablePrintHtml()); d.close();
  } catch(e){
    toast('生成打印页失败：' + e.message); done(); return;
  }
  setTimeout(() => {
    try {
      f.contentWindow.focus();
      f.contentWindow.onafterprint = done;
      f.contentWindow.print();
    } catch(e){ toast('打印失败：' + e.message); }
    setTimeout(done, 60000);
  }, 150);
};

/* 课表页右上角「节次时间」：只调节次，不动班级与课程 */
Actions['periods-edit'] = () => {
  const s = Store.db.settings;
  const n = Store.all('courses').reduce((m, c) => Math.max(m, Number(c.period) || 0), 0);
  formModal({
    title: '编辑节次时间', wide: true,
    fields: [
      { k: 'periods', label: '每行一节，格式如 08:00-08:40', type: 'textarea', span: true,
        hint: `当前课表用到的最大节次是第 ${n} 节；删掉的节次如果还有课程，课表会留空` }
    ],
    values: { periods: (s.periods || []).join('\n') },
    onSave: v => {
      const rows = String(v.periods || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
      if(!rows.length){ toast('至少要保留一节'); return; }
      if(rows.length < n && !confirmDo(`课表里有第 ${n} 节的课，但现在只留了 ${rows.length} 节。\n继续保存这些课会看不到，确定吗？`)) return;
      rows.forEach((t, i) => {
        if(!/^\d{1,2}[:：]\d{2}/.test(t)) toast(`第 ${i + 1} 节格式可能不对：${t}`);
      });
      Store.db.settings.periods = rows;
      Store.save(); toast('节次时间已更新');
    }
  });
};

/* ==========================================================
   作业
   ========================================================== */
function hwFields(){
  return [
    { k: 'title', label: '作业名称', req: true, span: true },
    { k: 'classId', label: '班级', type: 'select', options: Store.db.settings.classes },
    { k: 'subject', label: '科目', value: Store.db.settings.subject },
    { k: 'assignDate', label: '布置日期', type: 'date' },
    { k: 'dueDate', label: '截止日期', type: 'date' },
    { k: 'points', label: '讲评重点', type: 'textarea', span: true, ph: '例如：第 4 题错误集中，实验步骤排序需再讲一遍' }
  ];
}
Actions['hw-add'] = () => {
  formModal({
    title: '布置作业', fields: hwFields(),
    values: { classId: Store.db.settings.classes[0], assignDate: D.ts(), dueDate: D.add(D.ts(), 2), subject: Store.db.settings.subject },
    onSave: v => { Store.add('assignments', Object.assign({ st: {} }, v)); toast('已布置，记得回收后点学生名字标记提交'); }
  });
};
Actions['hw-edit'] = ds => {
  const a = Store.get('assignments', ds.id); if(!a) return;
  formModal({
    title: '编辑作业', fields: hwFields(), values: a,
    extra: `<button type="button" class="btn sm danger" data-act="hw-del" data-id="${a.id}">删除这项作业</button>`,
    onSave: v => { Store.update('assignments', a.id, v); toast('已保存'); }
  });
};
Actions['hw-del'] = ds => {
  if(confirmDo('删除这项作业及其提交记录？')){ closeModal(); Store.remove('assignments', ds.id); toast('已删除'); }
};
Actions['hw-toggle'] = ds => { S.open['hw' + ds.id] = !S.open['hw' + ds.id]; App.render(); };
Actions['hw-cycle'] = ds => {
  const a = Store.get('assignments', ds.a); if(!a) return;
  const cur = a.st[ds.s] || 0;
  a.st[ds.s] = (cur + 1) % 3;
  Store.persist(); App.render();
};
Actions['hw-batch'] = ds => {
  const a = Store.get('assignments', ds.id); if(!a) return;
  if(!confirmDo('把这份作业的所有学生标为「已批」？')) return;
  const roster = Q.roster(a.classId);
  roster.forEach(s => { if((a.st[s.id] || 0) >= 1) a.st[s.id] = 2; });
  Store.save(); toast('已全部标为已批');
};
Actions['hw-filter'] = ds => { S.q.hw = ds.f; App.render(); };

/* ==========================================================
   通知 / 家校 / 教研活动 / 行为
   ========================================================== */
const noticeFields = () => [
  { k: 'title', label: '标题', req: true, span: true },
  { k: 'classId', label: '班级', type: 'select', options: Store.db.settings.classes },
  { k: 'channel', label: '发布渠道', type: 'select', options: ['微信群', '班级板报', '纸质通知', '口头告知'] },
  { k: 'date', label: '日期', type: 'date' },
  { k: 'important', label: '重要', type: 'checkbox', label2: '标为重要（首页与列表高亮）' },
  { k: 'content', label: '内容', type: 'textarea', span: true, req: true }
];
Actions['notice-add'] = () => {
  formModal({
    title: '新增通知', fields: noticeFields(),
    values: { classId: Store.db.settings.classes[0], date: D.ts(), channel: '微信群', important: false },
    onSave: v => { Store.add('notices', v); toast('已记录通知'); }
  });
};
Actions['notice-edit'] = ds => {
  const n = Store.get('notices', ds.id); if(!n) return;
  formModal({
    title: '编辑通知', fields: noticeFields(), values: n,
    extra: `<button type="button" class="btn sm danger" data-act="notice-del" data-id="${n.id}">删除这条</button>`,
    onSave: v => { Store.update('notices', n.id, v); toast('已保存'); }
  });
};
Actions['notice-del'] = ds => {
  if(confirmDo('删除这条通知？')){ closeModal(); Store.remove('notices', ds.id); toast('已删除'); }
};

function contactFields(){
  const students = Store.all('students').slice().sort((a, b) => (a.classId || '') < (b.classId || '') ? -1 : 1);
  return [
    { k: 'studentId', label: '学生', type: 'select', req: true, options: students.map(s => ({ v: s.id, t: `${s.name}（${s.classId}）` })) },
    { k: 'date', label: '沟通日期', type: 'date', req: true },
    { k: 'channel', label: '方式', type: 'select', options: ['电话', '微信', '面谈', '家访', '其他'] },
    { k: 'person', label: '沟通对象', type: 'select', options: ['妈妈', '爸爸', '爷爷', '奶奶', '外婆', '外公', '其他'] },
    { k: 'topic', label: '主题', ph: '例如：作业完成情况' },
    { k: 'content', label: '沟通内容', type: 'textarea', span: true, req: true },
    { k: 'result', label: '达成共识', type: 'textarea', span: true },
    { k: 'followUp', label: '约定回访日期', type: 'date' },
    { k: 'done', label: '已跟进', type: 'checkbox', label2: '这件事已经处理完' }
  ];
}
Actions['contact-add'] = () => {
  const st = Store.all('students')[0];
  if(!st){ toast('先添加学生再记录沟通'); return; }
  formModal({
    title: '记录一次家校沟通', fields: contactFields(), wide: true,
    values: { studentId: st.id, date: D.ts(), channel: '电话', person: '妈妈', done: false },
    onSave: v => { Store.add('contacts', v); toast('已记录，可在首页看到回访提醒'); }
  });
};
Actions['contact-edit'] = ds => {
  const c = Store.get('contacts', ds.id); if(!c) return;
  formModal({
    title: '编辑沟通记录', fields: contactFields(), values: c, wide: true,
    extra: `<button type="button" class="btn sm danger" data-act="contact-del" data-id="${c.id}">删除这条记录</button>`,
    onSave: v => { Store.update('contacts', c.id, v); toast('已保存'); }
  });
};
/* 家校沟通 · 往来（家长留言 → 我回复，可多轮） */
const WHO = { pa: '家长', me: '我回复', stu: '学生', col: '同事' };
Actions['contact-msg'] = ds => {
  const c = Store.get('contacts', ds.id);
  if(!c){ toast('找不到这条沟通记录'); return; }
  const last = (c.msgs || []).slice(-1)[0];
  formModal({
    title: '往来记录 · ' + Q.sname(c.studentId),
    fields: [
      { k: 'who', label: '谁说的', type: 'select',
        options: [{ v: 'pa', t: '家长' }, { v: 'me', t: '我回复' }, { v: 'stu', t: '学生' }, { v: 'col', t: '同事' }] },
      { k: 'at', label: '日期', type: 'date', req: true },
      { k: 'text', label: '内容', type: 'textarea', span: true, req: true,
        ph: '家长说：孩子昨晚发烧，作业没写完\n我说：先休息，明天到校我单独补 10 分钟' }
    ],
    values: { who: last && last.who !== 'me' ? 'me' : 'pa', at: D.ts() },
    wide: true,
    onSave: v => {
      c.msgs = c.msgs || [];
      c.msgs.push({ id: uid(), who: v.who, text: v.text, at: v.at });
      if(v.who === 'me') c.done = true;      /* 我回复过，回访任务算完成 */
      Store.persist();
      App.render();
      toast('已记入往来 · 共 ' + c.msgs.length + ' 条');
    }
  });
};
Actions['contact-done'] = ds => {
  Store.update('contacts', ds.id, { done: true }); toast('已标记为跟进完成');
};
Actions['contact-del'] = ds => {
  if(confirmDo('删除这条沟通记录？')){ closeModal(); Store.remove('contacts', ds.id); toast('已删除'); }
};

const meetingFields = () => [
  { k: 'title', label: '主题', req: true, span: true },
  { k: 'date', label: '日期', type: 'date', req: true },
  { k: 'type', label: '类型', type: 'select', options: ['教研', '社团', '活动', '家长会', '班会'] },
  { k: 'place', label: '地点' },
  { k: 'status', label: '状态', type: 'select', options: ['计划', '已完成'] },
  { k: 'agenda', label: '议程 / 要点', type: 'textarea', span: true, ph: '1. …\n2. …' }
];
Actions['meeting-add'] = () => {
  formModal({
    title: '新增教研 / 活动', fields: meetingFields(),
    values: { date: D.ts(), type: '教研', status: '计划' },
    onSave: v => { Store.add('meetings', v); toast('已添加'); }
  });
};
Actions['meeting-edit'] = ds => {
  const m = Store.get('meetings', ds.id); if(!m) return;
  formModal({
    title: '编辑', fields: meetingFields(), values: m,
    extra: `<button type="button" class="btn sm danger" data-act="meeting-del" data-id="${m.id}">删除这条</button>`,
    onSave: v => { Store.update('meetings', m.id, v); toast('已保存'); }
  });
};
Actions['meeting-done'] = ds => { Store.update('meetings', ds.id, { status: '已完成' }); toast('已标记完成'); };
Actions['meeting-del'] = ds => {
  if(confirmDo('删除这条记录？')){ closeModal(); Store.remove('meetings', ds.id); toast('已删除'); }
};

function behaviorFields(){
  const students = Store.all('students').slice().sort((a, b) => (a.classId || '') < (b.classId || '') ? -1 : 1);
  return [
    { k: 'studentId', label: '学生', type: 'select', req: true, options: students.map(s => ({ v: s.id, t: `${s.name}（${s.classId}）` })) },
    { k: 'date', label: '日期', type: 'date', req: true },
    { k: 'type', label: '类别', type: 'select', options: [{ v: 'good', t: '好的方面' }, { v: 'bad', t: '需改进' }] },
    { k: 'tag', label: '维度', type: 'select', options: ['课堂表现', '作业', '纪律', '合作', '劳动', '同伴关系', '其他'] },
    { k: 'desc', label: '具体描述', type: 'textarea', span: true, req: true, ph: '写具体行为：时间、情境、他做了什么（不要写评价性标签）' },
    { k: 'action', label: '当时的处理 / 跟进', type: 'textarea', span: true }
  ];
}
Actions['behavior-add'] = () => {
  const st = Store.all('students')[0];
  if(!st){ toast('先添加学生'); return; }
  formModal({
    title: '记录一条行为', fields: behaviorFields(), wide: true,
    values: { studentId: S.q.bsid || st.id, date: D.ts(), type: 'good', tag: '课堂表现' },
    onSave: v => { Store.add('behaviors', v); toast('已记录'); }
  });
};
Actions['behavior-edit'] = ds => {
  const b = Store.get('behaviors', ds.id); if(!b) return;
  formModal({
    title: '编辑行为记录', fields: behaviorFields(), values: b, wide: true,
    extra: `<button type="button" class="btn sm danger" data-act="behavior-del" data-id="${b.id}">删除这条</button>`,
    onSave: v => { Store.update('behaviors', b.id, v); toast('已保存'); }
  });
};
Actions['behavior-del'] = ds => {
  if(confirmDo('删除这条行为记录？')){ closeModal(); Store.remove('behaviors', ds.id); toast('已删除'); }
};
Actions['bsid-filter'] = ds => {};
document.addEventListener('change', e => {
  const sel = e.target.closest('#view select[data-act="bsid-filter"]');
  if(sel){ S.q.bsid = sel.value; App.render(); }
});

/* ==========================================================
   资源
   ========================================================== */
function resFields(){
  return [
    { k: 'title', label: '标题', req: true, span: true },
    { k: 'type', label: '类型', type: 'select', options: ['教案', '课件', '讲义', '题库', '其他'] },
    { k: 'grade', label: '年级', type: 'select', options: ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'] },
    { k: 'subject', label: '学科', value: Store.db.settings.subject },
    { k: 'topic', label: '知识点 / 单元' },
    { k: 'note', label: '说明', type: 'textarea', span: true },
    { k: 'link', label: '链接或本地路径', span: true, ph: '网盘链接、共享盘路径，可留空' }
  ];
}
Actions['res-add'] = () => {
  formModal({
    title: '添加教学资源', fields: resFields(),
    values: { type: '教案', grade: '三年级', updatedAt: D.ts() },
    onSave: v => { Store.add('resources', Object.assign({ updatedAt: D.ts(), star: false }, v)); toast('已添加'); }
  });
};
Actions['res-edit'] = ds => {
  const r = Store.get('resources', ds.id); if(!r) return;
  formModal({
    title: '编辑资源', fields: resFields(), values: r,
    extra: `<button type="button" class="btn sm danger" data-act="res-del" data-id="${r.id}">删除这条</button>`,
    onSave: v => { Store.update('resources', r.id, Object.assign({ updatedAt: D.ts() }, v)); toast('已保存'); }
  });
};
Actions['res-del'] = ds => {
  if(confirmDo('删除这条资源索引？（不会删除你电脑上的文件）')){ closeModal(); Store.remove('resources', ds.id); toast('已删除'); }
};
Actions['res-star'] = ds => {
  const r = Store.get('resources', ds.id); if(!r) return;
  Store.update('resources', r.id, { star: !r.star });
};
Actions['res-tab'] = ds => { S.tab.res = ds.t; App.render(); };

/* ==========================================================
   复盘
   ========================================================== */
Actions['week-move'] = ds => { S.week = (S.week || 0) + Number(ds.d); App.render(); };
Actions['review-edit'] = ds => {
  const weekStart = ds.week;
  const rec = Store.all('reviews').find(r => r.weekStart === weekStart) || {};
  formModal({
    title: `每周复盘 · ${weekStart} 起`, wide: true,
    fields: [
      { k: 'done', label: '本周完成事项（一行一条）', type: 'textarea', span: true },
      { k: 'problems', label: '存在问题', type: 'textarea', span: true },
      { k: 'actions', label: '改进措施', type: 'textarea', span: true },
      { k: 'next', label: '下周计划', type: 'textarea', span: true }
    ],
    values: rec,
    onSave: v => {
      if(rec.id) Store.update('reviews', rec.id, v);
      else Store.add('reviews', Object.assign({ weekStart }, v));
      toast('复盘已保存');
    }
  });
};

/* ==========================================================
   学生与成绩
   ========================================================== */
function stuFields(){
  return [
    { k: 'name', label: '姓名', req: true },
    { k: 'no', label: '学号' },
    { k: 'classId', label: '班级', type: 'select', options: Store.db.settings.classes },
    { k: 'gender', label: '性别', type: 'select', options: ['女', '男'] },
    { k: 'parent', label: '家长称谓', type: 'select', options: ['妈妈', '爸爸', '爷爷', '奶奶', '外婆', '外公', '其他'] },
    { k: 'phone', label: '联系电话' },
    { k: 'note', label: '备注（学习特点、注意事项）', type: 'textarea', span: true }
  ];
}
Actions['stu-add'] = () => {
  formModal({
    title: '添加学生', fields: stuFields(),
    values: { classId: S.cls || Store.db.settings.classes[0], gender: '女', parent: '妈妈' },
    onSave: v => { Store.add('students', v); toast('已添加'); }
  });
};
Actions['stu-edit'] = ds => {
  const s = Store.get('students', ds.id); if(!s) return;
  formModal({
    title: '编辑学生', fields: stuFields(), values: s,
    extra: `<button type="button" class="btn sm danger" data-act="stu-del" data-id="${s.id}">删除这名学生</button>`,
    onSave: v => { Store.update('students', s.id, v); toast('已保存'); }
  });
};
Actions['stu-del'] = ds => {
  if(!confirmDo('删除学生会同时删除其成绩、行为与沟通记录，确定吗？')) return;
  closeModal();
  Store.db.students = Store.db.students.filter(x => x.id !== ds.id);
  Store.db.scores = Store.db.scores.filter(x => x.studentId !== ds.id);
  Store.db.behaviors = Store.db.behaviors.filter(x => x.studentId !== ds.id);
  Store.db.contacts = Store.db.contacts.filter(x => x.studentId !== ds.id);
  Store.save(); toast('已删除');
};
Actions['cls-filter'] = () => {};
document.addEventListener('change', e => {
  const sel = e.target.closest('#view select[data-act="cls-filter"]');
  if(sel){ S.cls = sel.value; App.render(); }
});

/* v7.0 名单导入：支持「上传区里模板」与「粘贴表格」两种，
   连服务器时先算差异再写库 —— 不能点一下就把全校名单改乱 */
const SI = { text: '', prev: null, busy: false, name: '' };

function siReadFile(file){
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => {
      const buf = fr.result;
      let txt = new TextDecoder('utf-8', { fatal: false }).decode(buf);
      /* 区里导出的 CSV 常是 GBK：UTF-8 解出满屏替换字符时改用 GBK 再解一次 */
      if((txt.match(/\uFFFD/g) || []).length > 3){
        try{ txt = new TextDecoder('gbk').decode(buf); }catch(e){}
      }
      res(txt.replace(/^\uFEFF/, ''));
    };
    fr.onerror = () => rej(new Error('文件读不出来'));
    fr.readAsArrayBuffer(file);
  });
}

Actions['stu-import'] = () => {
  SI.text = ''; SI.prev = null; SI.name = '';
  const cls = Store.db.settings.classes[0];
  const online = !!(window.Net && Net.mode === 'server' && Net.me);
  openModal(`<div class="modal-head"><h3>导入学生名单</h3><button class="x" data-act="close-modal">×</button></div>
    <div class="stack">
      <div class="note">两种方式任选：<b>① 上传区里发的 CSV 模板</b>（推荐，表头会自动认）；
      <b>② 从 Excel 复制粘贴</b>。<br>
      列顺序建议：<b>姓名, 学籍号, 班级, 家长, 电话, 备注</b>，缺的列可以不放。${online ? '' : '（当前是单机模式，只写本机）'}</div>
      <div class="field"><label>选 CSV 文件</label>
        <input id="stu-file" type="file" accept=".csv,.txt,text/csv"></div>
      <div class="field"><label>或粘贴内容</label>
        <textarea id="stu-paste" style="min-height:130px" placeholder="林一诺,202301,三(1)班,妈妈,13800000001&#10;陈思远,202302,三(1)班,爸爸,13800000002"></textarea></div>
      <div id="stu-prev"></div>
    </div>
    <div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>
      <button class="btn" data-act="stu-import-prev">先看差异</button>
      <button class="btn primary" data-act="stu-import-do">确认导入</button></div>`);
  setTimeout(() => {
    const f = $('#stu-file');
    if(f) f.addEventListener('change', async () => {
      const file = f.files && f.files[0];
      if(!file) return;
      try{
        SI.text = await siReadFile(file);
        SI.name = file.name;
        SI.prev = null;
        const pv = $('#stu-prev');
        if(pv) pv.innerHTML = `<div class="note">已读取 <b>${esc(file.name)}</b>（${(file.size / 1024).toFixed(1)} KB）。点「先看差异」核对一下再导入。</div>`;
      }catch(e){ toast(e.message || '读取失败'); }
    });
  }, 30);
};

Actions['stu-import-prev'] = async () => {
  const raw = SI.text || (($('#stu-paste') || {}).value || '');
  if(!raw.trim()){ toast('先选文件或粘贴内容'); return; }
  const box = $('#stu-prev');
  if(!(window.Net && Net.mode === 'server' && Net.me)){
    if(box) box.innerHTML = `<div class="note">单机模式不做差异预览，直接导入即可。</div>`;
    return;
  }
  SI.busy = true;
  try{
    const d = await Net.req('stu/csv', { method: 'POST', body: { text: raw, dry: true } });
    if(!d.ok){ if(box) box.innerHTML = `<div class="note" style="color:var(--danger-d)">${esc(d.error || '解析失败')}</div>`; return; }
    SI.prev = d;
    const adds = (d.add || []).slice(0, 6).map(a => `<li>新增：${esc(a.name)} · ${esc(a.cls || '未填班级')}${a.sno ? ' · ' + esc(a.sno) : ''}</li>`).join('');
    const chgs = (d.change || []).slice(0, 6).map(c => `<li>更新：${esc(c.name)} — ${Object.keys(c.diff).map(k =>
      `${esc({ phone: '电话', guardian: '家长', cls: '班级', sno: '学籍号' }[k] || k)} ${esc(c.diff[k][0] || '空')} → ${esc(c.diff[k][1])}`).join('；')}</li>`).join('');
    if(box) box.innerHTML = `<div class="si-prev">
      <div class="si-prev-h">这一份文件里：<b>新增 ${(d.add || []).length}</b> · <b>更新 ${(d.change || []).length}</b> · 无变化 ${d.same || 0} · 共 ${d.rows} 行</div>
      <div class="si-prev-map">认出的列：${Object.entries(d.mapped || {}).map(([k, v]) =>
        `<span>${esc(k)} → ${esc({ sno: '学籍号', name: '姓名', cls: '班级', sex: '性别', birth: '出生日期',
          guardian: '监护人', phone: '电话', note: '备注', status: '状态' }[v] || v)}</span>`).join('')}</div>
      <ul>${adds}${chgs}</ul>
      ${(d.bad || []).length ? `<div class="note">跳过 ${d.bad.length} 行：${esc(d.bad.join('；'))}</div>` : ''}
    </div>`;
  }catch(e){ toast((e && e.message) || '解析失败'); }
  SI.busy = false;
};

Actions['stu-import-do'] = async () => {
  const raw = SI.text || (($('#stu-paste') || {}).value || '');
  if(!raw.trim()){ toast('没有内容'); return; }
  if(window.Net && Net.mode === 'server' && Net.me){
    SI.busy = true;
    try{
      const d = await Net.req('stu/csv', { method: 'POST', body: { text: raw, dry: false } });
      if(!d.ok){ toast(d.error || '导入失败'); SI.busy = false; return; }
      const a = d.applied || {};
      toast(`导入完成：新增 ${a.add || 0} 人，更新 ${a.update || 0} 人`);
      closeModal();
      if(typeof rsLoad === 'function'){ await rsLoad(true); await rsPull(true); }
      App.render();
    }catch(e){ toast((e && e.message) || '导入失败'); }
    SI.busy = false;
    return;
  }
  /* 单机模式：保持原来的纯本地导入 */
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if(!lines.length){ toast('没有内容'); return; }
  let n = 0;
  lines.forEach((line, i) => {
    if(i === 0 && /姓名/.test(line)) return;   /* 跳过表头 */
    const c = line.split(/[\t,，;；]+/).map(x => x.trim());
    if(!c[0] || c[0] === '姓名') return;
    Store.db.students.push({
      id: uid(), name: c[0], no: c[1] || '', classId: c[2] || Store.db.settings.classes[0],
      parent: c[3] || '', phone: c[4] || '', note: c[5] || '', gender: ''
    });
    n++;
  });
  Store.persist(); closeModal(); App.render();
  toast(`已导入 ${n} 名学生`);
};

Actions['exam-add'] = () => {
  const first = S.cls || Store.db.settings.classes[0];
  formModal({
    title: '新建评价 / 考试', fields: [
      { k: 'name', label: '名称', req: true, span: true, ph: '例如：第二单元过程性评价' },
      { k: 'subject', label: '科目', value: Store.db.settings.subject },
      { k: 'classId', label: '班级', type: 'select', options: Store.db.settings.classes },
      { k: 'date', label: '日期', type: 'date', req: true },
      { k: 'mode', label: '评价方式', type: 'select', options: [
        { v: 'level', t: '等级制（过程性，一二年级）' },
        { v: 'score', t: '分数制（有纸笔检测）' }
      ], hint: '一二年级按课标用等级制；选错了也能在「修改信息」里改' },
      { k: 'full', label: '满分', type: 'number', value: 100 }
    ],
    values: { date: D.ts(), full: 100, classId: first, subject: Store.db.settings.subject, mode: evalModeOf(first) },
    onSave: v => { const e = Store.add('exams', v); S.exam = e.id; toast(v.mode === 'level' ? '已创建，可以录等级了' : '已创建，可以录分数了'); }
  });
};
Actions['exam-edit'] = ds => {
  const ex = Store.get('exams', ds.id); if(!ex) return;
  formModal({
    title: '修改评价信息', fields: [
      { k: 'name', label: '名称', req: true, span: true },
      { k: 'subject', label: '科目' },
      { k: 'classId', label: '班级', type: 'select', options: Store.db.settings.classes },
      { k: 'date', label: '日期', type: 'date' },
      { k: 'mode', label: '评价方式', type: 'select', options: [{ v: 'level', t: '等级制（过程性）' }, { v: 'score', t: '分数制' }] },
      { k: 'full', label: '满分', type: 'number' }
    ],
    values: Object.assign({ mode: 'score' }, ex),
    extra: `<button type="button" class="btn sm danger" data-act="exam-del" data-id="${ex.id}">删除这次评价</button>`,
    onSave: v => { Store.update('exams', ex.id, v); toast('已保存'); }
  });
};
Actions['exam-del'] = ds => {
  if(!confirmDo('删除这次考试及其全部成绩？')) return;
  closeModal();
  Store.db.exams = Store.db.exams.filter(x => x.id !== ds.id);
  Store.db.scores = Store.db.scores.filter(x => x.examId !== ds.id);
  Store.save(); toast('已删除');
};
Actions['exam-pick'] = () => {};
document.addEventListener('change', e => {
  const sel = e.target.closest('#view select[data-act="exam-pick"]');
  if(sel){ S.exam = sel.value; App.render(); }
});

Actions['score-import'] = () => {
  const ex = Store.get('exams', S.exam);
  if(!ex) return;
  const roster = Q.roster(ex.classId);
  openModal(`<div class="modal-head"><h3>粘贴导入分数</h3><button class="x" data-act="close-modal">×</button></div>
    <div class="stack">
      <div class="note">两种写法都行：<br>
      ① 每行「姓名,分数」（可从 Excel 直接粘贴两列）<br>
      ② 只填分数，每行一个，按名单顺序对应（${roster.length} 人）</div>
      <div class="field"><label>粘贴内容</label>
        <textarea id="score-paste" style="min-height:150px" placeholder="林一诺,92&#10;陈思远,85"></textarea></div>
    </div>
    <div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>
      <button class="btn primary" data-act="score-import-do" data-exam="${ex.id}">导入</button></div>`);
};
Actions['score-import-do'] = ds => {
  const ex = Store.get('exams', ds.exam); if(!ex) return;
  const raw = ($('#score-paste') || {}).value || '';
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const roster = Q.roster(ex.classId);
  let n = 0, order = 0;
  lines.forEach(line => {
    const c = line.split(/[\t,，]+/).map(x => x.trim()).filter(x => x !== '');
    let sid = null, val = null;
    if(c.length >= 2 && isNaN(Number(c[0]))){ 
      const s = roster.find(x => x.name === c[0]);
      if(s){ sid = s.id; val = Number(c[1]); }
    } else if(c.length === 1 && !isNaN(Number(c[0]))){
      const s = roster[order]; order++;
      if(s){ sid = s.id; val = Number(c[0]); }
    }
    if(sid && !isNaN(val)){
      const old = Store.db.scores.find(x => x.examId === ex.id && x.studentId === sid);
      if(old) old.score = val;
      else Store.db.scores.push({ id: uid(), examId: ex.id, studentId: sid, score: val });
      n++;
    }
  });
  Store.persist(); closeModal(); App.render();
  toast(`已导入 ${n} 条分数`);
};

Actions['report-gen'] = () => {
  const ex = Store.get('exams', S.exam) || Store.all('exams')[0];
  if(!ex){ toast('还没有考试数据'); return; }
  const text = buildReport(ex);
  textModal({
    title: `${ex.classId} · ${ex.name} 分析报告`, wide: true,
    html: `<textarea id="report-text" style="min-height:340px;font-size:12.5px;line-height:1.8">${esc(text)}</textarea>
      <div class="inline">
        <button class="btn primary" data-act="report-copy">复制全文</button>
        <span style="font-size:12px;color:var(--muted)">可直接粘贴到 Word 或教研记录里</span>
      </div>`
  });
};
Actions['report-copy'] = () => {
  const t = $('#report-text'); if(!t) return;
  t.select();
  try {
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(t.value).then(() => toast('已复制'), () => { document.execCommand('copy'); toast('已复制'); });
    } else { document.execCommand('copy'); toast('已复制'); }
  } catch(e){ toast('复制失败，请手动选中复制'); }
};

/* 等级即时保存（一二年级） */
document.addEventListener('change', e => {
  const sel = e.target.closest('[data-level]');
  if(!sel) return;
  const examId = sel.dataset.exam, sid = sel.dataset.level, v = sel.value;
  const old = Store.db.scores.find(x => x.examId === examId && x.studentId === sid);
  if(!v){ if(old) Store.db.scores = Store.db.scores.filter(x => x !== old); }
  else if(old){ old.level = v; delete old.score; }
  else { Store.db.scores.push({ id: uid(), examId, studentId: sid, level: v }); }
  Store.persist();
  const td = sel.closest('tr').children[3];
  if(td) td.textContent = v ? (LEVEL_DESC[v] || '') : '';
});

/* 分数即时保存 */
document.addEventListener('change', e => {
  const inp = e.target.closest('[data-score]');
  if(!inp) return;
  const examId = inp.dataset.exam, sid = inp.dataset.score;
  const ex = Store.get('exams', examId);
  const v = inp.value === '' ? null : Number(inp.value);
  const old = Store.db.scores.find(x => x.examId === examId && x.studentId === sid);
  if(v == null || isNaN(v)){
    if(old) Store.db.scores = Store.db.scores.filter(x => x !== old);
  } else if(old){ old.score = v; }
  else { Store.db.scores.push({ id: uid(), examId, studentId: sid, score: v }); }
  Store.persist();
  const td = inp.closest('tr').children[3];
  if(td){
    if(v == null || isNaN(v)) td.innerHTML = '';
    else { const lv = levelOf(v, (ex && ex.full) || 100); td.innerHTML = `<span class="tag ${lv[1]}">${lv[0]}</span>`; }
  }
});

/* ==========================================================
   设置与数据
   ========================================================== */
Actions['settings-edit'] = () => {
  const s = Store.db.settings;
  formModal({
    title: '编辑基本信息', wide: true,
    fields: [
      { k: 'teacher', label: '姓名', req: true },
      { k: 'subject', label: '任教学科' },
      { k: 'school', label: '学校' },
      { k: 'term', label: '学期' },
      { k: 'role', label: '身份', type: 'select', options: ['科学教师（科任）', '班级导师', '科任教师', '班级导师兼科任'] },
      { k: 'grades', label: '任教年级', ph: '一、二、三年级' },
      { k: 'mainGrades', label: '主教年级', ph: '一、二年级' },
      { k: 'backupDays', label: '备份提醒间隔（天）', type: 'number' },
      { k: 'classes', label: '任教班级（用逗号分隔）', span: true, ph: '三(1)班, 三(2)班' },
      { k: 'periods', label: '节次时间（一行一节）', type: 'textarea', span: true, ph: '08:00-08:40' }
    ],
    values: Object.assign({}, s, { classes: (s.classes || []).join('，'), periods: (s.periods || []).join('\n') }),
    onSave: v => {
      const classes = String(v.classes || '').split(/[,，、\s]+/).map(x => x.trim()).filter(Boolean);
      const periods = String(v.periods || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
      Store.db.settings = Object.assign({}, Store.db.settings, {
        teacher: v.teacher, subject: v.subject, school: v.school, term: v.term, role: v.role,
        backupDays: Number(v.backupDays) || 7,
        classes: classes.length ? classes : ['三(1)班'],
        periods: periods.length ? periods : Store.db.settings.periods
      });
      Store.save(); toast('已保存');
    }
  });
};

Actions['export-json'] = () => {
  Store.db.settings.lastBackup = D.ts();
  Store.persist();
  const data = JSON.stringify(Store.db, null, 2);
  const name = `教师工作台备份_${D.ts()}.json`;
  const blob = new Blob([data], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  toast('已导出 ' + name);
  App.render();
};

Actions['import-json'] = () => {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => {
    const f = inp.files && inp.files[0];
    if(!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if(!d || typeof d !== 'object' || (!d.settings && !d.students)) throw new Error('不是工作台的备份文件');
        if(!confirmDo('导入会覆盖当前全部数据（先自动留一份备份），确定继续？')) return;
        LS.setItem(KEY_AUTO, JSON.stringify(Store.db));
        Store.db = d; Store.ensure(); Store.persist();
        toast('导入成功');
        App.go('overview'); App.render();
      } catch(err){
        toast('导入失败：' + err.message);
      }
    };
    r.readAsText(f, 'utf-8');
  };
  inp.click();
};

Actions['backup-server'] = async () => {
  try {
    const res = await fetch('/api/backup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Token': Net.token || '' },
      body: JSON.stringify({ at: new Date().toISOString(), data: Store.db })
    });
    if(res.status === 403){
      toast('仅管理员可写入服务器备份，请先用管理员账号登录');
      return;
    }
    if(!res.ok){ toast('服务器备份失败：HTTP ' + res.status); return; }
    const j = await res.json().catch(() => ({}));
    Store.db.settings.lastBackup = D.ts(); Store.persist(); App.render();
    toast('已备份到 backups/ ' + (j.file || ''));
  } catch(e){
    /* 只有网络层异常（fetch 抛 TypeError）才认定「没连上本地服务」；
       HTTP 403/500 是服务端明确拒绝，不能静默改走本地下载，否则用户会误以为已备份。 */
    if(e instanceof TypeError){
      toast('未连接本地服务，改用下载备份');
      Actions['export-json']();
    }else{
      toast('备份失败：' + ((e && e.message) || '未知错误'));
    }
  }
};

Actions['restore-auto'] = () => {
  const raw = LS.getItem(KEY_AUTO);
  if(!raw){ toast('没有找到自动备份（只在导入前会自动生成）'); return; }
  if(!confirmDo('用上次导入前的自动备份覆盖当前数据？')) return;
  try {
    Store.db = JSON.parse(raw); Store.ensure(); Store.persist();
    toast('已恢复'); App.render();
  } catch(e){ toast('恢复失败：' + e.message); }
};

Actions['clear-demo'] = () => {
  if(!confirmDo('清除全部示例数据（学生、成绩、作业等）？你的教师信息与班级设置会保留，清除前建议先导出备份。')) return;
  const s = Store.db.settings;
  Store.db = {
    meta: { version: DB_VERSION, createdAt: new Date().toISOString() },
    settings: Object.assign({}, s, { seeded: false }),
    students: [], courses: [], events: [], todos: [], assignments: [],
    notices: [], contacts: [], meetings: [], exams: [], scores: [],
    behaviors: [], resources: [], reviews: [],
    experiments: [], literacy: [], pro: [], projects: [], reflections: []
  };
  Store.ensure();
  Store.save(); toast('已清空，可以从导入名单开始');
};

/* ---------- 搜索过滤（不重渲染，保持输入焦点） ---------- */
document.addEventListener('input', e => {
  const box = e.target.closest('[data-filter]');
  if(!box) return;
  const q = box.value.trim().toLowerCase();
  const scope = document.querySelector(box.dataset.filter);
  if(!scope) return;
  Array.from(scope.children).forEach(el => {
    const name = (el.dataset.name || '').toLowerCase();
    el.style.display = (!q || name.includes(q)) ? '' : 'none';
  });
});

/* ---------- 启动 ---------- */
window.addEventListener('error', ev => {
  console.error(ev.error || ev.message);
});

(function boot(){
  Store.load();
  /* 听评课示例：只在从来没有听课记录时补一次，不覆盖真实数据 */
  if(typeof seedObserve === 'function') seedObserve();
  renderNav();
  if(!location.hash) location.hash = '#/overview';
  App.render();
  /* v32.4：切换页面时关闭上一个页面残留的详情 / 表单弹窗，
     避免「发帖后自动打开话题详情 → 点左侧我的主页仍被旧弹窗盖住」。 */
  let _lastRouteKey = (location.hash || '').split('?')[0];
  window.addEventListener('hashchange', () => {
    const rk = (location.hash || '').split('?')[0];
    if (rk !== _lastRouteKey) {
      _lastRouteKey = rk;
      if (typeof closeModal === 'function') closeModal();
    }
    App.render();
  });
  /* 示例附件第一次运行时生成真实文件，保证演示点得开（失败不影响使用） */
  if(typeof seedDemoFiles === 'function') setTimeout(seedDemoFiles, 500);
  /* 服务器模式：探测后端，连上了就切共享模式并弹登录 */
  if(window.Net) setTimeout(() => Net.afterBoot(), 60);
})();
