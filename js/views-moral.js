/* ==========================================================
   views-moral.js · v26.1 德育与校园活动
   ----------------------------------------------------------
   独立页面 #/moral：十类活动 + 结构化字段 + 附件 + 审核 + 统计
   数据落服务端 /api/moral；教师/校领导可发布，家长/学生只读。
   ========================================================== */
const MORAL = { ready: false, loading: false, items: [], cats: [], grades: [],
  canPublish: false, me: '', cat: '全部', grade: '全部', kw: '', tab: 'wall', stats: null, token: '' };
function moralIsAdmin(){
  return !!(window.Net && ((typeof Net.isAdmin === 'function' && Net.isAdmin()) || Net.isForumAdmin));
}

const MORAL_CAT_ICON = {
  '升旗仪式': 'star', '主题班会': 'users', '文明礼仪': 'heart', '安全教育': 'shield',
  '心理健康': 'heart', '劳动教育': 'spark', '志愿服务': 'star', '少先队活动': 'award',
  '运动会': 'chart', '艺术节': 'palette', '研学实践': 'book'
};
/* 图标名兜底：ICONS 未收录的替换为已存在的图标 */
function moralIcon(n){ return ['flag','run','book','tool'].indexOf(n) >= 0
  ? ({ flag: 'star', run: 'chart', book: 'doc', tool: 'spark' }[n]) : n; }

function moralLoad(force){
  if(typeof Net === 'undefined' || Net.mode !== 'server' || !Net.token){ MORAL.ready = true; MORAL.items = []; return; }
  if(MORAL.loading) return;
  if(MORAL.ready && !force && MORAL.token === Net.token && MORAL.tab === 'wall') return;
  MORAL.loading = true;
  const qs = 'moral?category=' + encodeURIComponent(MORAL.cat)
    + '&grade=' + encodeURIComponent(MORAL.grade) + '&q=' + encodeURIComponent(MORAL.kw);
  Net.req(qs).then(d => {
    MORAL.loading = false;
    if(d && d.ok){
      MORAL.items = d.items || []; MORAL.cats = d.categories || []; MORAL.grades = d.grades || [];
      MORAL.canPublish = !!d.canPublish; MORAL.me = (Net.me && Net.me.name) || '';
      MORAL.err = ''; MORAL.ready = true; MORAL.token = Net.token;
    } else { MORAL.ready = true; MORAL.err = (d && d.error) || '读取失败'; }
    App.render();
  }).catch(() => { MORAL.loading = false; MORAL.ready = true; App.render(); });
}

async function moralStats(){
  const d = await Net.req('moral/stats');
  if(d && d.ok){ MORAL.stats = d.stats; MORAL.tab = 'stats'; App.render(); }
  else toast((d && d.error) || '统计加载失败');
}

async function moralAct(path, body, msg){
  const d = await Net.req(path, { method: 'POST', body: body || {} });
  if(!d.ok){ toast(d.error || '操作失败'); return null; }
  if(msg) toast(msg);
  MORAL.ready = false; moralLoad(true);
  return d;
}

function moralGate(){
  return `<div class="card"><div class="empty" style="padding:40px;line-height:2">
    <b>德育与校园活动数据保存在学校服务器，登录后查看</b><br>
    <span class="sp-dim">活动照片、视频与学生反馈涉及在校师生信息，按最小必要原则不对未登录访客开放</span>
    <div style="margin-top:14px"><button class="btn primary" data-act="net-login">登录 / 注册</button></div>
  </div></div>`;
}

Views.moral = function(){
  moralLoad();
  const acts = (MORAL.canPublish ? `<button class="btn sm primary" data-act="moral-new">+ 发布活动</button>` : '')
    + `<button class="btn sm ghost" data-act="moral-stats">统计报表</button>`;
  const head = `<div class="page-head v22-head">
    <div class="v22-head-t"><span class="v22-head-ico">${icon('heart')}</span>
      <div><h1 class="page-title">德育与校园活动</h1>
        <div class="page-sub">升旗仪式 · 主题班会 · 文明礼仪 · 安全教育 · 心理健康 · 劳动教育 · 志愿服务 · 少先队活动 · 运动会 · 艺术节 · 研学实践</div></div></div>
    <div class="head-acts">${acts}</div></div>`;
  if(typeof Net === 'undefined' || Net.mode !== 'server' || !Net.token)
    return `<div class="page v22-page">${head}${moralGate()}</div>`;
  if(MORAL.tab === 'stats') return `<div class="page v22-page">${head}${moralStatsBody()}</div>`;
  if(!MORAL.ready || MORAL.err)
    return `<div class="page v22-page">${head}<div class="card"><div class="empty" style="padding:40px">${esc(MORAL.err || '正在读取德育活动…')}</div></div></div>`;
  return `<div class="page v22-page">${head}${moralWall()}</div>`;
};

function moralWall(){
  const cats = ['全部'].concat(MORAL.cats || []);
  const grades = ['全部'].concat(MORAL.grades || []);
  const catChips = cats.map(c => `<button class="moral-chip ${MORAL.cat === c ? 'on' : ''}" data-act="moral-cat" data-v="${esc(c)}">${esc(c)}</button>`).join('');
  const gradeSel = `<label class="moral-filter">年级 <select data-act="moral-grade">${grades.map(g => `<option value="${esc(g)}" ${MORAL.grade === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label>`;
  const search = `<label class="moral-filter"><input type="search" placeholder="搜索主题 / 地点 / 介绍" value="${esc(MORAL.kw)}" data-act="moral-search"></label>`;
  const items = MORAL.items || [];
  const cards = items.length ? items.map(moralCard).join('')
    : `<div class="card"><div class="empty" style="padding:40px">这里还没有活动记录${MORAL.canPublish ? '，点右上角「发布活动」开始' : ''}</div></div>`;
  return `<div class="moral-tools">${catChips}</div>
    <div class="moral-filters">${gradeSel}${search}<span class="moral-count">共 ${items.length} 条</span></div>
    <div class="moral-grid">${cards}</div>`;
}

function moralCard(a){
  const cover = a.cover ? `<div class="moral-cover"><img src="${esc(a.cover)}" alt="${esc(a.title)}" loading="lazy"></div>`
    : `<div class="moral-cover noimg">${icon(moralIcon(MORAL_CAT_ICON[a.category] || 'heart'))}</div>`;
  const n = (a.attaches || []).length;
  const badge = a.status === 'pending' ? '<span class="moral-badge wait">待审</span>'
    : a.status === 'rejected' ? '<span class="moral-badge rej">已退回</span>' : '';
  const own = MORAL.canPublish && (a.owner === MORAL.me || moralIsAdmin());
  const actions = own ? `<div class="moral-card-acts">
      <button class="btn sm ghost" data-act="moral-edit" data-id="${esc(a.id)}">编辑</button>
      <button class="btn sm ghost danger" data-act="moral-del" data-id="${esc(a.id)}">删除</button></div>` : '';
  return `<article class="moral-card">
    ${cover}
    <div class="moral-card-b">
      <div class="moral-card-top"><span class="moral-cat">${esc(a.category)}</span>${badge}</div>
      <h3 class="moral-card-title">${esc(a.title)}</h3>
      <div class="moral-meta">${esc(a.at_date || '时间待定')} · ${esc(a.place || '地点待定')}</div>
      <div class="moral-meta">参与年级：${esc(a.grades || '全学段')}</div>
      ${n ? `<div class="moral-att">附件 ${n} 个</div>` : ''}
      <div class="moral-card-foot"><button class="btn sm primary" data-act="moral-open" data-id="${esc(a.id)}">查看详情</button>${actions}</div>
    </div>
  </article>`;
}

function moralStatsBody(){
  const s = MORAL.stats || {};
  const byCat = s.byCategory || {};
  const cats = Object.keys(byCat);
  const max = Math.max(1, ...cats.map(k => byCat[k]));
  const bars = cats.map(k => `<div class="moral-bar-row"><span class="moral-bar-l">${esc(k)}</span>
    <div class="moral-bar-track"><div class="moral-bar-fill" style="width:${Math.round(byCat[k] / max * 100)}%"></div></div>
    <span class="moral-bar-n">${byCat[k]}</span></div>`).join('');
  const byStatus = s.byStatus || {};
  const byGrade = s.byGrade || {};
  const gradeLines = Object.keys(byGrade).map(k => `${esc(k)} ${byGrade[k]} 次`).join(' · ') || '暂无';
  return `<div class="grid g3 moral-stat-cards">
    ${statCard('活动总数', s.total || 0, '条')}
    ${statCard('已通过', byStatus.approved || 0, '条')}
    ${statCard('待审核', byStatus.pending || 0, '条')}
  </div>
  <div class="card moral-stats-card"><h3>按活动类别</h3>${bars || '<div class="empty">暂无数据</div>'}</div>
  <div class="card moral-stats-card"><h3>按参与年级</h3><p class="moral-grade-lines">${gradeLines}</p></div>
  <div class="moral-stats-back"><button class="btn ghost" data-act="moral-back">返回活动列表</button>
    <button class="btn ghost" data-act="moral-export">导出 CSV</button></div>`;
}

/* ---------- 发布 / 编辑表单 ---------- */
function moralForm(item){
  item = item || {};
  const isEdit = !!item.id;
  const catOpts = (MORAL.cats || []).map(c => `<option value="${esc(c)}" ${item.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('');
  const gradeOpts = (MORAL.grades || []).map(g => `<option value="${esc(g)}" ${(item.grades || '全学段') === g ? 'selected' : ''}>${esc(g)}</option>`).join('');
  const h = `<div class="modal-head"><h3>${isEdit ? '编辑' : '发布'}德育活动</h3><button class="x" data-act="close-modal">×</button></div>
    <form id="moral-form" class="moral-form">
      <div class="form-grid">
        <label class="mf-f"><span>活动主题 <b>*</b></span><input name="title" maxlength="80" required value="${esc(item.title || '')}" placeholder="如：诚信教育主题班会"></label>
        <label class="mf-f"><span>活动类别 <b>*</b></span><select name="category">${catOpts}</select></label>
        <label class="mf-f"><span>时间</span><input name="at_date" type="date" value="${esc(item.at_date || '')}"></label>
        <label class="mf-f"><span>地点</span><input name="place" maxlength="80" value="${esc(item.place || '')}" placeholder="如：操场 / 多功能厅"></label>
        <label class="mf-f span2"><span>参与年级</span><select name="grades">${gradeOpts}</select></label>
        <label class="mf-f span2"><span>活动介绍</span><textarea name="intro" rows="3" maxlength="4000" placeholder="活动的背景、流程与亮点">${esc(item.intro || '')}</textarea></label>
        <label class="mf-f span2"><span>教育目标</span><textarea name="goal" rows="2" maxlength="2000" placeholder="希望通过活动达成的育人目标">${esc(item.goal || '')}</textarea></label>
        <label class="mf-f span2"><span>活动总结</span><textarea name="summary" rows="3" maxlength="4000" placeholder="活动成效、经验与不足">${esc(item.summary || '')}</textarea></label>
        <label class="mf-f span2"><span>学生反馈</span><textarea name="feedback" rows="2" maxlength="4000" placeholder="学生感想、评价摘录">${esc(item.feedback || '')}</textarea></label>
        <div class="mf-f span2"><span>照片 / 视频（可选 · 图片自动放行，视频人工审核 · 最多 9 个，单个 ≤100MB）</span>
          <div class="fa-picker"><input id="moral-f-file" type="file" multiple hidden aria-label="添加附件">
            <button type="button" class="btn sm" data-act="moral-fa-pick">${icon('upload')} 添加附件</button>
            <span class="dz-tip">可拖拽到弹窗，或 Ctrl+V 粘贴截图；超 100MB 请传网盘贴链接</span></div>
          <div id="moral-f-slot"></div></div>
      </div>
      <div class="modal-foot"><button type="button" class="btn" data-act="close-modal">取消</button>
        <button class="btn primary" type="submit">${isEdit ? '保存修改' : '发布活动'}</button></div>
    </form>`;
  openModal(h, true);
  if(window.FA){
    FA.registerScope('moral', { slotId: 'moral-f-slot', inputId: 'moral-f-file' });
    FA.clear('moral');
    // 编辑时回填已上传附件：标记为 done 并带 _att，uploadAll 会收集而不重新上传
    (item.attaches || []).forEach(a => {
      const att = { name: a.name || '附件', url: a.url, size: a.size || 0, type: a.type || '', kind: a.kind || 'doc' };
      FA.add('moral', [{ name: att.name, size: att.size, type: att.type, kind: att.kind }]);
      const q = FA.list('moral');
      if(q.length){
        const last = q[q.length - 1];
        last.status = 'done'; last.url = att.url; last._att = att; last.pct = 100;
      }
    });
    FA.render('moral');
  }
  const form = document.getElementById('moral-form');
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const fd = new FormData(form);
    const base = { title: fd.get('title'), category: fd.get('category'), at_date: fd.get('at_date'),
      place: fd.get('place'), grades: fd.get('grades'), intro: fd.get('intro'), goal: fd.get('goal'),
      summary: fd.get('summary'), feedback: fd.get('feedback') };
    if(isEdit) base.id = item.id;
    const finish = atts => {
      base.attaches = atts;
      const btn = form.querySelector('button[type=submit]'); if(btn) btn.disabled = true;
      moralAct('moral/save', base, isEdit ? '已保存' : '已提交').then(d => {
        if(d){ closeModal(); MORAL.tab = 'wall'; }
        else if(btn) btn.disabled = false;
      });
    };
    const q = window.FA ? FA.list('moral') : [];
    if(!q.length){ finish([]); return; }
    const btn = form.querySelector('button[type=submit]'); if(btn) btn.disabled = true;
    FA.uploadAll('moral').then(r => {
      if(!r || !r.ok){ if(btn) btn.disabled = false; toast((r && r.error) || '附件上传失败'); return; }
      finish(r.attaches || []);
    });
  });
}

function moralDetail(a){
  const atts = a.attaches || [];
  let media = '';
  const imgs = atts.filter(x => x.kind === 'image');
  if(imgs.length) media += `<div class="moral-d-gallery">${imgs.map(x => `<img src="${esc(x.url)}" alt="${esc(x.name)}" loading="lazy">`).join('')}</div>`;
  const rest = atts.filter(x => x.kind !== 'image');
  if(rest.length) media += `<div class="moral-d-files">${rest.map(x => `<a class="moral-d-file" href="${esc(x.url)}" target="_blank" rel="noopener">${icon('doc')} ${esc(x.name || '附件')}</a>`).join('')}</div>`;
  const badge = a.status === 'pending' ? '<span class="moral-badge wait">待审</span>' : a.status === 'rejected' ? '<span class="moral-badge rej">已退回</span>' : '';
  const own = MORAL.canPublish && a.owner === MORAL.me;
  const h = `<div class="modal-head"><h3>${esc(a.title)} ${badge}</h3><button class="x" data-act="close-modal">×</button></div>
    <div class="moral-detail">
      <div class="moral-d-tags"><span class="moral-cat">${esc(a.category)}</span><span>${esc(a.at_date || '时间待定')}</span><span>${esc(a.place || '地点待定')}</span><span>${esc(a.grades || '全学段')}</span></div>
      ${media}
      ${a.intro ? `<section><h4>活动介绍</h4><p>${esc(a.intro)}</p></section>` : ''}
      ${a.goal ? `<section><h4>教育目标</h4><p>${esc(a.goal)}</p></section>` : ''}
      ${a.summary ? `<section><h4>活动总结</h4><p>${esc(a.summary)}</p></section>` : ''}
      ${a.feedback ? `<section><h4>学生反馈</h4><p>${esc(a.feedback)}</p></section>` : ''}
      <div class="moral-d-by">发布：${esc(a.owner || '')}</div>
    </div>
    <div class="modal-foot"><button class="btn" data-act="close-modal">关闭</button>
      ${own ? `<button class="btn ghost" data-act="moral-edit" data-id="${esc(a.id)}">编辑</button>` : ''}
      ${(moralIsAdmin() && a.status === 'pending') ? `<button class="btn primary" data-act="moral-approve" data-id="${esc(a.id)}">通过</button><button class="btn ghost danger" data-act="moral-reject" data-id="${esc(a.id)}">退回</button>` : ''}
    </div>`;
  openModal(h, true);
}

/* ---------- 交互动作 ---------- */
Actions['moral-cat'] = ds => { MORAL.cat = ds.v; MORAL.ready = false; moralLoad(true); };
Actions['moral-grade'] = ds => { MORAL.grade = ds.v; MORAL.ready = false; moralLoad(true); };
Actions['moral-search'] = ds => {
  MORAL.kw = ds.v || ''; MORAL.ready = false;
  clearTimeout(MORAL._st); MORAL._st = setTimeout(() => moralLoad(true), 300);
};
Actions['moral-new'] = () => moralForm(null);
Actions['moral-fa-pick'] = () => { const el = document.getElementById('moral-f-file'); if(el) el.click(); };
Actions['moral-open'] = ds => {
  const a = (MORAL.items || []).find(x => x.id === ds.id);
  if(a) moralDetail(a);
  else Net.req('moral/get?id=' + encodeURIComponent(ds.id)).then(d => { if(d && d.ok) moralDetail(d.item); });
};
Actions['moral-edit'] = ds => {
  Net.req('moral/get?id=' + encodeURIComponent(ds.id)).then(d => { if(d && d.ok) moralForm(d.item); });
};
Actions['moral-del'] = ds => {
  if(confirmDo('删除这条德育活动？')) moralAct('moral/delete', { id: ds.id }, '已删除');
};
Actions['moral-approve'] = ds => { moralAct('moral/audit', { id: ds.id, op: 'approve' }, '已通过'); closeModal(); };
Actions['moral-reject'] = ds => {
  const reason = prompt('退回原因：'); if(!reason) return;
  moralAct('moral/audit', { id: ds.id, op: 'reject', reason: reason }, '已退回'); closeModal();
};
Actions['moral-stats'] = () => moralStats();
Actions['moral-back'] = () => { MORAL.tab = 'wall'; App.render(); };
Actions['moral-export'] = () => {
  if(!MORAL.stats) return;
  const s = MORAL.stats;
  const rows = [['指标', '值']].concat(Object.keys(s.byCategory || {}).map(k => [k, s.byCategory[k]]));
  const csv = rows.map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(',')).join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = '德育活动统计.csv'; a.click(); URL.revokeObjectURL(a.href);
};
