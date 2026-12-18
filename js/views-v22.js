/* ==========================================================
   views-v22.js · v22.0 融合模块（v19 完整包 + v21.0 能力）
   ----------------------------------------------------------
   校园生活五个新页面（数据落服务端 /api/v22，kv ns='v22'）：
     classrank  班级评比 · 流动红旗
     stuexpo    学生展评
     canteen    食堂菜谱
     survey     问卷调研（多题问卷）
     copyright  版权登记
   全部离线可用：只连本站 /api/v22，不请求任何外网资源。
   ========================================================== */
const V22 = {
  ready: false, loading: false, data: null, err: '', token: '',
  canManage: false, canRecord: false, me: '',
  expoKind: '全部',
  svDraft: null
};

function v22Load(force){
  if(typeof Net === 'undefined' || Net.mode !== 'server' || !Net.token){ V22.ready = true; V22.data = null; return; }
  if(V22.loading) return;
  /* 换账号 / 换 token 后必须重新拉取，避免看到上一个账号的缓存数据 */
  if(V22.ready && V22.data && !force && V22.token === Net.token) return;
  V22.loading = true;
  Net.req('v22').then(d => {
    V22.loading = false;
    if(d && d.ok){
      V22.data = d.data; V22.canManage = !!d.canManage; V22.canRecord = !!d.canRecord;
      V22.me = d.me || ''; V22.err = ''; V22.ready = true; V22.token = Net.token;
    } else { V22.ready = true; V22.err = (d && d.error) || '读取失败'; }
    App.render();
  }).catch(() => { V22.loading = false; V22.ready = true; App.render(); });
}

async function v22Refresh(){
  const g = await Net.req('v22');
  if(g && g.ok){
    V22.data = g.data; V22.canManage = !!g.canManage; V22.canRecord = !!g.canRecord;
    V22.me = g.me || ''; V22.ready = true; V22.token = Net.token;
  }
}

async function v22Act(body, msg){
  if(typeof Net === 'undefined' || Net.mode !== 'server' || !Net.token){ toast('请先登录后操作'); return null; }
  const d = await Net.req('v22/act', { method: 'POST', body: body });
  if(!d.ok){ toast(d.error || '操作失败'); return null; }
  if(msg) toast(msg);
  await v22Refresh();
  App.render();
  return d;
}

function v22D(){ return V22.data || {}; }
function v22Meta(){ return v22D().meta || { items: [], kinds: [], meals: [], licenses: [], week: '' }; }

/* 页面外壳：标题 + 说明 + 右侧动作区 */
function v22Head(title, sub, ico, acts){
  return `<div class="page-head v22-head">
    <div class="v22-head-t">
      <span class="v22-head-ico">${icon(ico || 'star')}</span>
      <div><h1 class="page-title">${esc(title)} <span class="v22-chip">v22 融合</span></h1>
        <div class="page-sub">${esc(sub)}</div></div>
    </div>
    <div class="head-acts">${acts || ''}</div>
  </div>`;
}

function v22Gate(){
  return `<div class="card"><div class="empty" style="padding:40px;line-height:2">
    <b>该模块的数据保存在学校服务器，登录后使用</b><br>
    <span class="sp-dim">班级评比、学生展评与问卷涉及在校师生信息，按最小必要原则不对未登录访客开放</span>
    <div style="margin-top:14px"><button class="btn primary" data-act="net-login">登录 / 注册</button></div>
  </div></div>`;
}

function v22Frame(title, sub, ico, acts, body){
  const head = v22Head(title, sub, ico, acts);
  if(typeof Net === 'undefined' || Net.mode !== 'server' || !Net.token){
    return `<div class="page v22-page">${head}${v22Gate()}</div>`;
  }
  if(!V22.ready || !V22.data){
    return `<div class="page v22-page">${head}<div class="card"><div class="empty" style="padding:40px">正在读取融合模块数据…</div></div></div>`;
  }
  return `<div class="page v22-page">${head}${body}</div>`;
}

function v22RoleChip(){
  if(typeof Net === 'undefined' || !Net.me) return '';
  const g = V22.canManage ? '主理人 / 领航教师' : (V22.canRecord ? '教师' : '只读');
  return `<span class="v22-role">${icon('shield')}${esc(g)}</span>`;
}

/* ==========================================================
   1. 班级评比 · 流动红旗
   ========================================================== */
Views.classrank = function(){
  v22Load();
  const acts = `<button type="button" class="btn sm primary" data-act="v22-cr-add">+ 登记评比</button>`
    + (V22.canManage ? `<button type="button" class="btn sm ghost" data-act="v22-cr-flag">授予流动红旗</button>` : '');
  return v22Frame('班级评比 · 流动红旗',
    '纪律 · 卫生 · 两操 · 礼仪 · 学习 · 安全 · 就餐 · 路队 · 课堂 —— 日常加减分自动汇总成本周排名，流动红旗由规则派生，不写死名单',
    'award', acts + v22RoleChip(), crBody());
};

function crBody(){
  const d = v22D();
  const rank = d.rank || { classes: [], flags: [], week: '' };
  const cr = d.classrank || { records: [], flags: [] };
  const classes = rank.classes || [];
  const recs = cr.records || [];
  const manual = cr.flags || [];
  const flagSet = {};
  manual.forEach(f => { flagSet[f.cls] = { cls: f.cls, reason: f.reason, manual: true, id: f.id }; });
  (rank.flags || []).forEach(f => { if(!flagSet[f.cls]) flagSet[f.cls] = { cls: f.cls, reason: '本周得分 ' + f.score + ' 分（≥95）', manual: false }; });
  const flags = Object.keys(flagSet).map(k => flagSet[k]);
  const podium = classes.slice(0, 3);

  const stats = `<div class="grid g3 v22-stats">
    ${statCard('本周评比记录', recs.filter(r => (r.week || '') === rank.week).length, '条')}
    ${statCard('参与排名班级', classes.length, '个')}
    ${statCard('流动红旗', flags.length, '面')}
  </div>`;

  const flagBar = flags.length
    ? `<div class="v22-flags">${flags.map(f => `<span class="v22-flag">${icon('award')}<b>${esc(f.cls)}</b><small>${esc(f.reason || '')}</small>${(V22.canManage && f.manual) ? `<button type="button" class="v22-x" data-act="v22-cr-flagdel" data-id="${esc(f.id)}" title="撤销">×</button>` : ''}</span>`).join('')}</div>`
    : `<div class="v22-flags v22-flags-empty">本周暂无班级达到流动红旗标准（折算分 ≥ 95 分，即加减分合计 ≥ +5）</div>`;

  const podiumHtml = podium.length
    ? `<div class="v22-podium">${podium.map((c, i) => `<div class="v22-pod v22-pod-${i + 1}">
        <div class="v22-pod-rank">${i + 1}</div>
        <div class="v22-pod-cls">${esc(c.cls)}</div>
        <div class="v22-pod-score">${c.score}<small>分</small></div>
        <div class="v22-pod-sub">本周 ${c.total >= 0 ? '+' : ''}${c.total} 分 · ${c.count} 条记录</div>
      </div>`).join('')}</div>`
    : `<div class="empty" style="padding:26px">本周还没有评比记录，点右上角「登记评比」开始</div>`;

  const dimsOf = c => Object.keys(c.dims || {}).map(k => {
    const v = c.dims[k];
    return `<span class="v22-dim ${v >= 0 ? 'pos' : 'neg'}">${esc(k)} ${v >= 0 ? '+' : ''}${v}</span>`;
  }).join('') || '<span class="adm-sub">—</span>';

  const table = classes.length ? `<div class="db-wrap"><table class="adm-tb v22-tb"><thead><tr>
      <th>名次</th><th>班级</th><th>本周得分</th><th>加减分</th><th>记录</th><th>维度明细</th>
    </tr></thead><tbody>${classes.map(c => `<tr>
      <td><span class="v22-rk v22-rk-${c.rank <= 3 ? c.rank : 'n'}">${c.rank}</span></td>
      <td><b>${esc(c.cls)}</b>${flagSet[c.cls] ? ' <span class="tag">流动红旗</span>' : ''}</td>
      <td><b>${c.score}</b></td>
      <td><span class="v22-delta ${c.total >= 0 ? 'pos' : 'neg'}">${c.total >= 0 ? '+' : ''}${c.total}</span></td>
      <td class="adm-sub">${c.count} 条</td>
      <td>${dimsOf(c)}</td>
    </tr>`).join('')}</tbody></table></div>` : '';

  const recRows = recs.slice(0, 40).map(r => `<div class="v22-row">
      <div class="v22-row-b">
        <div class="v22-row-t"><b>${esc(r.cls)}</b>
          <span class="v22-dim">${esc(r.item)}</span>
          <span class="v22-delta ${Number(r.delta) >= 0 ? 'pos' : 'neg'}">${Number(r.delta) >= 0 ? '+' : ''}${Number(r.delta)}</span>
          ${r.seed ? '<span class="tag">示范数据</span>' : ''}</div>
        <div class="v22-row-m">${esc(r.note || '')}</div>
        <div class="adm-sub">${esc(r.by || '')} · ${esc(r.at || '')}</div>
      </div>
      ${V22.canManage ? `<div class="v22-row-a"><button type="button" class="btn xs ghost" data-act="v22-cr-del" data-id="${esc(r.id)}">删</button></div>` : ''}
    </div>`).join('');

  return `${stats}${flagBar}${podiumHtml}
    <div class="card" style="margin-top:14px">
      <div class="card-h"><div class="card-t">本周排行榜 <small>${esc(rank.week || '')} · 从明细记录实时派生</small></div></div>
      ${table || '<div class="empty" style="padding:20px">暂无排名数据</div>'}
      <div class="note" style="margin-top:12px">计分规则：基础 90 分，按「纪律 / 卫生 / 两操 / 礼仪 / 学习 / 安全 / 就餐 / 路队 / 课堂」逐项加减分（每次 −5 至 +5），
        折算分 ≥ 95 的班级自动获得流动红旗（最多 3 个）；主理人 / 领航教师也可手动授予或撤销。</div>
    </div>
    <div class="card" style="margin-top:14px">
      <div class="card-h"><div class="card-t">评比记录 <small>最近 ${Math.min(recs.length, 40)} 条 / 共 ${recs.length} 条</small></div></div>
      <div class="v22-list">${recRows || '<div class="empty" style="padding:24px">还没有评比记录</div>'}</div>
    </div>`;
}

Actions['v22-cr-add'] = () => {
  if(!V22.canRecord){ toast('当前身份没有登记班级评比的权限'); return; }
  formModal({
    title: '登记班级评比',
    fields: [
      { k: 'cls', label: '班级', req: true, ph: '例如：三(1)班' },
      { k: 'item', label: '评比项目', type: 'select', options: v22Meta().items || ['纪律'] },
      { k: 'delta', label: '加减分（−5 至 +5）', type: 'number', value: 1, min: -5, max: 5, req: true },
      { k: 'note', label: '写实记录', type: 'textarea', span: true, ph: '写清具体行为与证据，例如「教室地面整洁、黑板槽无粉笔灰」' }
    ],
    submitText: '保存记录',
    onSave: v => v22Act({ act: 'classrank-add', cls: v.cls, item: v.item, delta: v.delta, note: v.note })
  });
};
Actions['v22-cr-del'] = ds => {
  if(!window.confirm('确定删除这条评比记录吗？')) return;
  v22Act({ act: 'classrank-del', id: ds.id }, '已删除');
};
Actions['v22-cr-flag'] = () => {
  const cls = (v22D().rank && v22D().rank.classes || []).map(c => c.cls);
  formModal({
    title: '授予流动红旗',
    fields: [
      { k: 'cls', label: '班级', req: true, ph: '例如：三(1)班', hint: cls.length ? '本周已参与评比：' + cls.join('、') : '' },
      { k: 'reason', label: '授予理由', span: true, ph: '例如：本周卫生、两操、课堂三项全优' }
    ],
    submitText: '授予',
    onSave: v => v22Act({ act: 'classrank-flag', cls: v.cls, reason: v.reason })
  });
};
Actions['v22-cr-flagdel'] = ds => v22Act({ act: 'classrank-flag-del', id: ds.id }, '已撤销');

/* ==========================================================
   2. 学生展评
   ========================================================== */
Views.stuexpo = function(){
  v22Load();
  const acts = `<button type="button" class="btn sm primary" data-act="v22-ex-add">+ 发布作品</button>`;
  return v22Frame('学生展评',
    '优秀作业 · 绘画书法 · 手工制作 · 科学实验 · 劳动实践 · 才艺展示 · 阅读分享 · 体育健康 —— 把孩子的作品摆上墙，点赞来自全校师生',
    'star', acts + v22RoleChip(), exBody());
};

function exBody(){
  const d = v22D();
  const all = d.showcase || [];
  const kinds = ['全部'].concat(v22Meta().kinds || []);
  const list = V22.expoKind === '全部' ? all : all.filter(x => x.kind === V22.expoKind);
  const students = {};
  let likes = 0;
  all.forEach(x => { students[x.student] = 1; likes += (x.likes || []).length; });
  const stats = `<div class="grid g3 v22-stats">
    ${statCard('展评作品', all.length, '件')}
    ${statCard('参与学生', Object.keys(students).length, '人')}
    ${statCard('累计点赞', likes, '次')}
  </div>`;
  const tabs = `<div class="v22-tabs">${kinds.map(k => `<button type="button" class="v22-tab ${V22.expoKind === k ? 'on' : ''}" data-act="v22-ex-kind" data-k="${esc(k)}">${esc(k)}</button>`).join('')}</div>`;
  const cards = list.length ? `<div class="v22-exgrid">${list.map(x => {
    const liked = (x.likes || []).includes(V22.me);
    const canDel = V22.canManage || x.by === V22.me;
    return `<article class="v22-excard">
      <div class="v22-ex-top"><span class="v22-ex-kind">${esc(x.kind)}</span><span class="adm-sub">${esc(x.at || '')}</span></div>
      <h3 class="v22-ex-title">${esc(x.title)}</h3>
      <div class="v22-ex-who">${icon('users')}<b>${esc(x.student)}</b>${x.cls ? `<span>${esc(x.cls)}</span>` : ''}</div>
      <p class="v22-ex-desc">${esc(x.desc || '')}</p>
      <div class="v22-ex-foot">
        <button type="button" class="v22-like ${liked ? 'on' : ''}" data-act="v22-ex-like" data-id="${esc(x.id)}">${icon('heart')}<b>${(x.likes || []).length}</b></button>
        <span class="adm-sub">发布人 ${esc(x.by || '')}</span>
        ${canDel ? `<button type="button" class="btn xs ghost" data-act="v22-ex-del" data-id="${esc(x.id)}">删</button>` : ''}
      </div>
    </article>`;
  }).join('')}</div>` : `<div class="card"><div class="empty" style="padding:34px">${all.length ? '这个分类下还没有作品' : '还没有展评作品，点右上角「发布作品」摆上第一件'}</div></div>`;
  return `${stats}${tabs}${cards}`;
}

Actions['v22-ex-kind'] = ds => { V22.expoKind = ds.k || '全部'; App.render(); };
Actions['v22-ex-add'] = () => formModal({
  title: '发布学生展评作品',
  fields: [
    { k: 'title', label: '作品标题', req: true, span: true, ph: '例如：会转的纸风车 · 科学小制作' },
    { k: 'student', label: '学生姓名', req: true, ph: '例如：李小明' },
    { k: 'cls', label: '班级', ph: '例如：三(1)班' },
    { k: 'kind', label: '作品类型', type: 'select', options: v22Meta().kinds || ['优秀作业'] },
    { k: 'desc', label: '作品说明', type: 'textarea', span: true, ph: '介绍创作思路、亮点或老师评语，150 字以内' }
  ],
  submitText: '发布',
  onSave: v => v22Act({ act: 'showcase-add', title: v.title, student: v.student, cls: v.cls, kind: v.kind, desc: v.desc }, '展评作品已发布')
});
Actions['v22-ex-like'] = ds => v22Act({ act: 'showcase-like', id: ds.id });
Actions['v22-ex-del'] = ds => {
  if(!window.confirm('确定删除这件展评作品吗？')) return;
  v22Act({ act: 'showcase-del', id: ds.id }, '已删除');
};

/* ==========================================================
   3. 食堂菜谱
   ========================================================== */
Views.canteen = function(){
  v22Load();
  const acts = `<button type="button" class="btn sm primary" data-act="v22-mn-set">+ 公示菜谱</button>`;
  return v22Frame('食堂菜谱',
    '每周午餐 / 晚餐 / 加餐公示 —— 菜品、主食、汤品与营养提示，家长和老师打开就能看到今天吃什么',
    'heart', acts + v22RoleChip(), mnBody());
};

function mnBody(){
  const d = v22D();
  const all = (d.menu || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if(!all.length){
    return `<div class="card"><div class="empty" style="padding:40px;line-height:2">
      <b>还没有公示菜谱</b><br><span class="sp-dim">点右上角「公示菜谱」填写今天的午餐 / 晚餐 / 加餐，公示后全校可见</span></div></div>`;
  }
  const byDate = {};
  all.forEach(x => { (byDate[x.date] = byDate[x.date] || []).push(x); });
  const dates = Object.keys(byDate).sort().reverse();
  const today = new Date().toISOString().slice(0, 10);
  const cards = dates.map(dt => `<div class="card v22-day ${dt === today ? 'v22-day-today' : ''}">
    <div class="card-h"><div class="card-t">${esc(dt)} <small>${dt === today ? '今天' : (dt > today ? '预告' : '已公示')} · ${byDate[dt].length} 餐</small></div></div>
    <div class="v22-meals">${byDate[dt].map(m => `<div class="v22-meal">
      <div class="v22-meal-h"><b>${esc(m.meal)}</b><span class="adm-sub">${esc(m.by || '')} · ${esc(m.at || '')}</span>
        ${V22.canManage ? `<button type="button" class="btn xs ghost" data-act="v22-mn-del" data-id="${esc(m.id)}">删</button>` : ''}</div>
      <div class="v22-dishes">${(m.dishes || []).map(x => `<span class="v22-dish">${esc(x)}</span>`).join('')}</div>
      <div class="v22-meal-meta">
        ${m.staple ? `<span><b>主食</b>${esc(m.staple)}</span>` : ''}
        ${m.soup ? `<span><b>汤品</b>${esc(m.soup)}</span>` : ''}
        ${m.note ? `<span><b>提示</b>${esc(m.note)}</span>` : ''}
      </div>
    </div>`).join('')}</div>
  </div>`).join('');
  return `${cards}<div class="note v22-note">菜谱由教师账号公示，主理人 / 领航教师可删除；过敏原与营养提示请写在「提示」栏，方便家长核对。</div>`;
}

Actions['v22-mn-set'] = () => {
  if(!V22.canRecord){ toast('当前身份没有维护菜谱的权限'); return; }
  formModal({
    title: '公示食堂菜谱',
    fields: [
      { k: 'date', label: '日期', type: 'date', value: new Date().toISOString().slice(0, 10), req: true },
      { k: 'meal', label: '餐次', type: 'select', options: v22Meta().meals || ['午餐'] },
      { k: 'dishes', label: '菜品（每行一个，或用顿号分隔）', type: 'textarea', span: true, req: true, ph: '例如：\n宫保鸡丁\n清炒西兰花\n番茄炒蛋' },
      { k: 'staple', label: '主食', ph: '例如：米饭 / 馒头' },
      { k: 'soup', label: '汤品', ph: '例如：紫菜蛋花汤' },
      { k: 'note', label: '营养 / 过敏提示', span: true, ph: '例如：含花生，过敏学生请留意' }
    ],
    submitText: '公示',
    onSave: v => v22Act({ act: 'menu-set', date: v.date, meal: v.meal, dishes: v.dishes, staple: v.staple, soup: v.soup, note: v.note }, '菜谱已公示')
  });
};
Actions['v22-mn-del'] = ds => {
  if(!window.confirm('确定删除这份菜谱吗？')) return;
  v22Act({ act: 'menu-del', id: ds.id }, '已删除');
};

/* ==========================================================
   4. 问卷调研（多题问卷）
   ========================================================== */
Views.survey = function(){
  v22Load();
  const acts = `<button type="button" class="btn sm primary" data-act="v22-sv-new">+ 发布问卷</button>`;
  return v22Frame('问卷调研',
    '多题问卷 · 单选 / 多选混合 · 一人一次服务端去重 · 逐题实时统计（v21.0 融合能力）',
    'task', acts + v22RoleChip(), svBody());
};

function svBody(){
  const list = (v22D().survey || []);
  if(!list.length){
    return `<div class="card"><div class="empty" style="padding:40px;line-height:2">
      <b>还没有问卷</b><br><span class="sp-dim">点右上角「发布问卷」，可添加多道单选 / 多选题，发布后全校教师登录即可作答</span></div></div>`;
  }
  return list.map(sv => {
    const open = sv.open !== false;
    const canClose = open && (V22.canManage || sv.mine);
    const canDel = V22.canManage;
    const head = `<div class="card-h"><div class="card-t">${esc(sv.title)}
        <span class="tag ${open ? '' : 'w'}">${open ? '进行中' : '已截止'}</span>
        ${sv.anonymous ? '<span class="tag">匿名统计</span>' : '<span class="tag">实名统计</span>'}</div>
      <div class="v22-sv-acts">
        <span class="adm-sub">${sv.total} 人已提交</span>
        ${canClose ? `<button type="button" class="btn xs ghost" data-act="v22-sv-close" data-id="${esc(sv.id)}">截止</button>` : ''}
        ${canDel ? `<button type="button" class="btn xs ghost" data-act="v22-sv-del" data-id="${esc(sv.id)}">删</button>` : ''}
      </div></div>
      ${sv.desc ? `<div class="v22-sv-desc">${esc(sv.desc)}</div>` : ''}
      <div class="adm-sub" style="margin-bottom:10px">发布人 ${esc(sv.by || '')} · ${esc(sv.at || '')} · 共 ${(sv.questions || []).length} 题</div>`;

    const showForm = open && !sv.voted;
    const qsHtml = (sv.questions || []).map((q, qi) => {
      const st = (sv.stats || [])[qi] || { counts: [], answered: 0 };
      const total = (q.options || []).reduce((s, _, oi) => s + (Number(st.counts[oi]) || 0), 0);
      const opts = (q.options || []).map((o, oi) => {
        const n = Number(st.counts[oi]) || 0;
        const pct = total ? Math.round(n * 100 / total) : 0;
        if(showForm){
          const type = q.type === 'multi' ? 'checkbox' : 'radio';
          return `<label class="v22-opt v22-opt-pick"><input type="${type}" name="svq-${esc(sv.id)}-${qi}" value="${oi}"><span class="v22-opt-t">${esc(o)}</span></label>`;
        }
        return `<div class="v22-opt"><div class="v22-opt-t">${esc(o)}<span>${n} 票 · ${pct}%</span></div><div class="v22-bar"><i style="width:${pct}%"></i></div></div>`;
      }).join('');
      return `<div class="v22-q"><div class="v22-q-t"><b>${qi + 1}.</b> ${esc(q.q)}
          <span class="tag">${q.type === 'multi' ? '多选' : '单选'}</span>
          ${showForm ? '' : `<small>${st.answered} 人作答</small>`}</div>${opts}</div>`;
    }).join('');

    const formTail = showForm
      ? `<div class="v22-sv-text"><label>补充建议（可选）</label><textarea id="svt-${esc(sv.id)}" rows="2" placeholder="还有什么想说的？"></textarea></div>
         <div class="v22-sv-submit"><button type="button" class="btn primary" data-act="v22-sv-cast" data-id="${esc(sv.id)}">提交问卷</button>
         <span class="adm-sub">提交后不可修改，同一账号只计一次</span></div>`
      : '';
    const votedTip = sv.voted ? `<div class="v22-voted">✓ 你已提交这份问卷，下面是实时统计结果</div>` : '';
    const texts = (sv.texts || []).length
      ? `<div class="v22-sv-texts"><b>文字建议（${sv.texts.length} 条）</b>${sv.texts.map(t => `<p>${esc(t)}</p>`).join('')}</div>` : '';
    return `<div class="card v22-sv">${head}${votedTip}${qsHtml}${formTail}${(!showForm && texts) ? texts : ''}</div>`;
  }).join('');
}

function svDraftInit(){
  V22.svDraft = { title: '', desc: '', anonymous: true, questions: [{ q: '', type: 'single', options: '' }] };
}

function svBuilderOpen(){
  const d = V22.svDraft;
  const rows = d.questions.map((q, i) => `<div class="v22-qb-row">
      <div class="v22-qb-h"><b>第 ${i + 1} 题</b>
        <select id="svb-t-${i}"><option value="single"${q.type === 'single' ? ' selected' : ''}>单选</option><option value="multi"${q.type === 'multi' ? ' selected' : ''}>多选</option></select>
        ${d.questions.length > 1 ? `<button type="button" class="btn xs ghost" data-act="v22-sv-delq" data-i="${i}">删除本题</button>` : ''}
      </div>
      <input type="text" id="svb-q-${i}" placeholder="题干，例如：你最喜欢哪一门拓展课？" value="${esc(q.q)}">
      <textarea id="svb-o-${i}" rows="3" placeholder="选项，每行一个（2–10 个）">${esc(q.options)}</textarea>
    </div>`).join('');
  openModal(`<div class="modal-head"><h3>发布问卷 · 多题问卷</h3><button class="x" data-act="close-modal">×</button></div>
    <div class="v22-qb">
      <div class="field"><label>问卷标题 <i>*</i></label><input type="text" id="svb-title" value="${esc(d.title)}" placeholder="例如：课后服务课程满意度调查"></div>
      <div class="field"><label>说明（可选）</label><input type="text" id="svb-desc" value="${esc(d.desc)}" placeholder="一句话说明填写目的与截止时间"></div>
      <div class="field"><label>统计方式</label><select id="svb-anon">
        <option value="1"${d.anonymous ? ' selected' : ''}>匿名统计（只显示票数，不显示谁填的）</option>
        <option value="0"${!d.anonymous ? ' selected' : ''}>实名统计</option></select></div>
      <div class="v22-qb-list">${rows}</div>
      <button type="button" class="btn sm ghost" data-act="v22-sv-addq">+ 添加一题（最多 12 题）</button>
    </div>
    <div class="modal-foot">
      <button type="button" class="btn" data-act="close-modal">取消</button>
      <button type="button" class="btn primary" data-act="v22-sv-submit">发布问卷</button>
    </div>`, true);
}

function svDraftRead(){
  const d = V22.svDraft;
  if(!d) return;
  const t = $('#svb-title'); if(t) d.title = t.value.trim();
  const ds = $('#svb-desc'); if(ds) d.desc = ds.value.trim();
  const an = $('#svb-anon'); if(an) d.anonymous = an.value === '1';
  d.questions.forEach((q, i) => {
    const qe = $('#svb-q-' + i); if(qe) q.q = qe.value.trim();
    const te = $('#svb-t-' + i); if(te) q.type = te.value;
    const oe = $('#svb-o-' + i); if(oe) q.options = oe.value;
  });
}

Actions['v22-sv-new'] = () => { svDraftInit(); svBuilderOpen(); };
Actions['v22-sv-addq'] = () => {
  svDraftRead();
  if(V22.svDraft.questions.length >= 12){ toast('最多 12 题'); return; }
  V22.svDraft.questions.push({ q: '', type: 'single', options: '' });
  svBuilderOpen();
};
Actions['v22-sv-delq'] = ds => {
  svDraftRead();
  V22.svDraft.questions.splice(Number(ds.i), 1);
  if(!V22.svDraft.questions.length) V22.svDraft.questions.push({ q: '', type: 'single', options: '' });
  svBuilderOpen();
};
Actions['v22-sv-submit'] = async () => {
  svDraftRead();
  const d = V22.svDraft || {};
  const qs = (d.questions || []).map(q => ({
    q: q.q, type: q.type,
    options: String(q.options || '').split(/\n+/).map(x => x.trim()).filter(Boolean)
  })).filter(q => q.q && q.options.length >= 2);
  if(!d.title){ toast('请填写问卷标题'); return; }
  if(!qs.length){ toast('每道题都需要题干和至少 2 个选项'); return; }
  if(qs.some(q => q.options.length > 10)){ toast('每道题最多 10 个选项'); return; }
  closeModal();
  await v22Act({ act: 'survey-new', title: d.title, desc: d.desc, anonymous: d.anonymous, questions: qs }, '问卷已发布');
};
Actions['v22-sv-cast'] = async ds => {
  const sv = (v22D().survey || []).find(x => x.id === ds.id);
  if(!sv){ toast('问卷不存在'); return; }
  const answers = (sv.questions || []).map((q, qi) => {
    const els = $$('input[name="svq-' + ds.id + '-' + qi + '"]:checked');
    return els.map(el => Number(el.value));
  });
  const miss = answers.findIndex(a => !a.length);
  if(miss >= 0){ toast('第 ' + (miss + 1) + ' 题还没有作答'); return; }
  const bad = answers.findIndex((a, i) => sv.questions[i].type !== 'multi' && a.length > 1);
  if(bad >= 0){ toast('第 ' + (bad + 1) + ' 题是单选题，只能选一项'); return; }
  const te = $('#svt-' + ds.id);
  await v22Act({ act: 'survey-cast', id: ds.id, answers: answers, text: te ? te.value.trim() : '' }, '问卷已提交，感谢参与');
};
Actions['v22-sv-close'] = ds => {
  if(!window.confirm('截止后不能再提交，确定截止这份问卷吗？')) return;
  v22Act({ act: 'survey-close', id: ds.id }, '问卷已截止');
};
Actions['v22-sv-del'] = ds => {
  if(!window.confirm('删除问卷会同时删除全部作答记录，确定吗？')) return;
  v22Act({ act: 'survey-del', id: ds.id }, '已删除');
};

/* ==========================================================
   5. 版权登记
   ========================================================== */
Views.copyright = function(){
  v22Load();
  const acts = `<button type="button" class="btn sm primary" data-act="v22-cp-add">+ 新增登记</button>`;
  return v22Frame('版权登记',
    '教案、课件、微课、学生作品的权属与授权范围登记 —— 作品名称、作者、许可方式与使用范围一目了然',
    'shield', acts + v22RoleChip(), cpBody());
};

function cpBody(){
  const list = v22D().copyright || [];
  const authors = {};
  list.forEach(x => { authors[x.author] = 1; });
  const stats = `<div class="grid g3 v22-stats">
    ${statCard('登记作品', list.length, '件')}
    ${statCard('登记作者', Object.keys(authors).length, '人')}
    ${statCard('校内教学使用', list.filter(x => x.license === '校内教学使用').length, '件')}
  </div>`;
  if(!list.length){
    return `${stats}<div class="card"><div class="empty" style="padding:40px;line-height:2">
      <b>还没有版权登记记录</b><br><span class="sp-dim">点右上角「新增登记」，为教案、课件或学生作品登记权属与授权范围</span></div></div>`;
  }
  const rows = list.map(x => `<div class="v22-cp">
      <div class="v22-cp-main">
        <div class="v22-cp-t"><b>${esc(x.title)}</b><span class="tag">${esc(x.kind || '')}</span><span class="tag v22-lic">${esc(x.license || '')}</span></div>
        <div class="v22-cp-m">作者：${esc(x.author || '')}${x.scope ? ' · 使用范围：' + esc(x.scope) : ''}</div>
        ${x.note ? `<div class="v22-cp-m">${esc(x.note)}</div>` : ''}
        <div class="adm-sub">登记人 ${esc(x.by || '')} · ${esc(x.at || '')}</div>
      </div>
      ${(V22.canManage || x.by === V22.me) ? `<div class="v22-row-a"><button type="button" class="btn xs ghost" data-act="v22-cp-del" data-id="${esc(x.id)}">删</button></div>` : ''}
    </div>`).join('');
  return `${stats}<div class="card"><div class="card-h"><div class="card-t">登记清单 <small>共 ${list.length} 件</small></div></div>
    <div class="v22-list">${rows}</div>
    <div class="note" style="margin-top:12px">版权登记是校内过程性留痕：记录创作人、完成时间与授权方式，便于成果申报、资源引用与纠纷说明；
      不替代国家版权登记机关的正式登记。</div></div>`;
}

Actions['v22-cp-add'] = () => formModal({
  title: '新增版权登记',
  fields: [
    { k: 'title', label: '作品名称', req: true, span: true, ph: '例如：《会转的纸风车》科学微课' },
    { k: 'author', label: '作者', value: V22.me || '', req: true, ph: '姓名 / 教研组' },
    { k: 'kind', label: '作品类型', type: 'select', options: ['教学资源', '教案', '课件', '微课视频', '学生作品', '校本课程', '摄影作品', '其他'] },
    { k: 'license', label: '授权方式', type: 'select', options: v22Meta().licenses || ['校内教学使用'] },
    { k: 'scope', label: '使用范围', span: true, ph: '例如：仅限本校课堂教学使用，转载需署名' },
    { k: 'note', label: '备注', type: 'textarea', span: true, ph: '创作时间、合作者、已发表情况等' }
  ],
  submitText: '保存登记',
  onSave: v => v22Act({ act: 'copyright-add', title: v.title, author: v.author, kind: v.kind, license: v.license, scope: v.scope, note: v.note }, '版权登记已保存')
});
Actions['v22-cp-del'] = ds => {
  if(!window.confirm('确定删除这条版权登记吗？')) return;
  v22Act({ act: 'copyright-del', id: ds.id }, '已删除');
};

/* 页面刷新时清空融合模块缓存，保证切换账号后看到最新数据 */
(function(){
  if(typeof window === 'undefined') return;
  window.addEventListener('hashchange', function(){
    if(window.App && /^(classrank|stuexpo|canteen|survey|copyright)$/.test(App.route)) v22Load();
  });
})();
