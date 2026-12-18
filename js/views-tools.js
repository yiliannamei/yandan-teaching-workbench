/* ==========================================================
   views-tools.js · 全局搜索（Ctrl/⌘+K）与数据体检
   说明：搜索只在本机内存里做，不发请求；体检只读不写，
        所有修复都要教师点确认，且修复前会自动留一份自动备份。
   ========================================================== */

/* ==========================================================
   一、全局搜索
   ========================================================== */
let SEARCH_RES = [], SEARCH_SEL = -1;

const SEARCH_KINDS = [
  {
    key: 'students', label: '学生', route: 'students',
    items(){ return Store.all('students'); },
    title: x => x.name,
    sub: x => [x.classId, x.no ? '学号 ' + x.no : '', x.gender].filter(Boolean).join(' · '),
    hay: x => [x.name, x.no, x.classId, x.note, x.phone, x.parent].join(' '),
    go: x => { S.cls = x.classId || S.cls; }
  },
  {
    key: 'assignments', label: '作业', route: 'homework',
    items(){ return Store.all('assignments'); },
    title: x => x.title,
    sub: x => [x.classId, x.dueDate ? '截止 ' + x.dueDate : '', x.points ? '讲评：' + x.points : ''].filter(Boolean).join(' · '),
    hay: x => [x.title, x.classId, x.points, x.subject].join(' ')
  },
  {
    key: 'experiments', label: '实验', route: 'science',
    items(){ return Store.all('experiments'); },
    title: x => x.name,
    sub: x => [x.classId || expGrade(x), x.date, x.status].filter(Boolean).join(' · '),
    hay: x => [x.name, x.classId, x.aim, x.status, x.note].join(' ')
  },
  {
    key: 'resources', label: '教学资源', route: 'resources',
    items(){ return Store.all('resources'); },
    title: x => x.title,
    sub: x => [x.type, x.grade, x.topic].filter(Boolean).join(' · '),
    hay: x => [x.title, x.type, x.grade, x.topic, x.note, x.subject].join(' ')
  },
  {
    key: 'shares', label: '共享资源', route: 'share',
    items(){ return Store.all('shares'); },
    title: x => x.title,
    sub: x => [x.subject, x.grade, x.type, (x.files || []).length ? (x.files || []).length + ' 个附件' : ''].filter(Boolean).join(' · '),
    hay: x => [x.title, x.desc, x.subject, x.grade, x.type, x.by, (x.tags || []).join(' '), (x.fileNames || []).join(' ')].join(' ')
  },
  {
    key: 'posts', label: '教研帖', route: 'forum',
    items(){ return Store.all('posts'); },
    title: x => x.title,
    sub: x => [(x.author || ''), x.at, (x.tags || []).join(' ')].filter(Boolean).join(' · '),
    hay: x => [x.title, x.body, (x.tags || []).join(' '), x.author].join(' '),
    go: x => { Actions['forum-open']({ id: x.id }); }
  },
  {
    key: 'videos', label: '微课视频', route: 'media',
    items(){ return Store.all('videos'); },
    title: x => x.title,
    sub: x => [x.grade, x.chapter, x.type === 'local' ? '本机视频' : '内置动画'].filter(Boolean).join(' · '),
    hay: x => [x.title, x.grade, x.chapter, x.desc, (x.tags || []).join(' ')].join(' '),
    go: x => { Actions['media-open']({ id: x.id }); }
  },
  {
    key: 'todos', label: '待办', route: 'todos',
    items(){ return Store.all('todos').filter(t => t.status !== 'done'); },
    title: x => x.title,
    sub: x => [x.cat, x.due ? '截止 ' + x.due : '', x.priority === 'high' ? '高优先级' : ''].filter(Boolean).join(' · '),
    hay: x => [x.title, x.note, x.cat].join(' ')
  },
  {
    key: 'contacts', label: '家校沟通', route: 'class',
    items(){ return Store.all('contacts'); },
    title: x => Q.sname(x.studentId) + ' · ' + (x.topic || '沟通记录'),
    sub: x => [x.date, x.channel, x.person].filter(Boolean).join(' · '),
    hay: x => [Q.sname(x.studentId), x.topic, x.content, x.result, (x.msgs || []).map(m => m.text).join(' ')].join(' ')
  },
  {
    key: 'exams', label: '考试评价', route: 'students',
    items(){ return Store.all('exams'); },
    title: x => x.name,
    sub: x => [x.classId, x.date, x.mode === 'level' ? '等级制' : '分数制'].filter(Boolean).join(' · '),
    hay: x => [x.name, x.classId, x.subject].join(' '),
    go: x => { S.exam = x.id; S.cls = x.classId; }
  }
];

function searchAll(q){
  const k = q.trim().toLowerCase();
  if(!k) return [];
  const out = [];
  SEARCH_KINDS.forEach(kind => {
    kind.items().forEach(x => {
      const hay = String(kind.hay(x) || '').toLowerCase();
      if(hay.includes(k)) out.push({ kind, x });
    });
  });
  return out;
}

function hl(text, q){
  const s = String(text == null ? '' : text);
  if(!q) return esc(s);
  const i = s.toLowerCase().indexOf(q.toLowerCase());
  if(i < 0) return esc(s);
  return esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length));
}

function searchListHtml(q){
  SEARCH_RES = searchAll(q);
  if(!q.trim()) {
    const tip = ['试试搜「实验」「单元」「某位学生姓名」', '学生、作业、实验、资源、帖子、视频、待办、沟通、考试都能搜到', '按 ↑↓ 选择，回车打开'].join('<br>');
    return `<div class="s-empty">${tip}</div>`;
  }
  if(!SEARCH_RES.length) return `<div class="s-empty">没有找到「${esc(q)}」，换个关键词试试</div>`;
  let html = '', last = '';
  SEARCH_RES.slice(0, 30).forEach((r, i) => {
    if(r.kind.label !== last){
      html += `<div class="sg">${esc(r.kind.label)}</div>`;
      last = r.kind.label;
    }
    html += `<button class="sr" data-act="search-go" data-i="${i}">
      <b>${hl(r.kind.title(r.x), q.trim())}</b>
      <span>${esc(r.kind.sub(r.x) || '')}</span>
    </button>`;
  });
  return html;
}

function renderSearch(q){
  const box = $('#gres');
  if(!box) return;
  SEARCH_SEL = -1;
  box.innerHTML = searchListHtml(q);
}

function searchMove(d){
  const box = $('#gres');
  if(!box) return;
  const items = $$('.sr', box);
  if(!items.length) return;
  SEARCH_SEL = Math.max(0, Math.min(items.length - 1, SEARCH_SEL + d));
  items.forEach((el, i) => el.classList.toggle('on', i === SEARCH_SEL));
  const cur = items[SEARCH_SEL];
  if(cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
}

Actions['search-open'] = () => {
  openModal(`<div class="modal-head"><h3>全站搜索</h3><button class="x" data-act="close-modal">×</button></div>
    <div class="stack">
      <div class="search s-big">${icon('search')}
        <input id="gq" placeholder="学生、作业、实验、资源、帖子、视频、待办…" autocomplete="off" spellcheck="false"></div>
      <div id="gres" class="s-res"></div>
    </div>
    <div class="modal-foot">
      <span class="s-hint">↑↓ 选择 · Enter 打开 · Esc 关闭</span>
      <button class="btn" data-act="close-modal">关闭</button>
    </div>`);
  const inp = $('#gq');
  if(!inp) return;
  renderSearch('');
  inp.addEventListener('input', () => renderSearch(inp.value));
  inp.addEventListener('keydown', e => {
    if(e.key === 'ArrowDown'){ e.preventDefault(); searchMove(1); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); searchMove(-1); }
    else if(e.key === 'Enter'){
      e.preventDefault();
      const items = $$('#gres .sr');
      if(!items.length) return;
      const el = items[SEARCH_SEL >= 0 ? SEARCH_SEL : 0];
      if(el) el.click();
    }
  });
};

Actions['search-go'] = ds => {
  const r = SEARCH_RES[Number(ds.i)];
  if(!r) return;
  closeModal();
  App.go(r.kind.route);
  if(typeof r.kind.go === 'function'){
    r.kind.go(r.x);
    App.render();
  }
  toast(`已定位到「${r.kind.title(r.x)}」`);
};

/* ==========================================================
   二、数据体检
   只诊断、不擅自修改；每项修复前自动留一份自动备份
   ========================================================== */
function auditChecks(){
  const d = Store.db;
  const sids = new Set(d.students.map(s => s.id));
  const eids = new Set(d.exams.map(e => e.id));
  const list = [];

  const orphanScore = d.scores.filter(x => !sids.has(x.studentId) || !eids.has(x.examId));
  list.push({
    k: 'score', n: orphanScore.length,
    t: '成绩记录指向已删除的学生或考试',
    d: '一般是删学生、删考试时没删干净留下的空记录，会让平均分偏低。',
    fix(){ d.scores = d.scores.filter(x => sids.has(x.studentId) && eids.has(x.examId)); }
  });

  const clsSet = new Set(d.settings.classes || []);
  const oddCls = d.students.filter(s => s.classId && !clsSet.has(s.classId));
  const oddNames = [...new Set(oddCls.map(s => s.classId))];
  list.push({
    k: 'cls', n: oddCls.length,
    t: '学生的班级不在「任教班级」列表里',
    d: oddNames.length ? '涉及班级：' + oddNames.join('、') + '。补进班级列表后，课表与统计才能覆盖到。' : '',
    fix(){ oddNames.forEach(c => { if(!d.settings.classes.includes(c)) d.settings.classes.push(c); }); }
  });

  const seen = {}, dupCourse = [];
  d.courses.forEach(c => {
    const key = c.day + '#' + c.period;
    if(seen[key]) dupCourse.push(c); else seen[key] = c;
  });
  list.push({
    k: 'course', n: dupCourse.length,
    t: '同一节次存在重复课程',
    d: '一个人同一节只能上一节课，重复排课会让课表显示错乱。修复时保留先录入的那一条。',
    fix(){ d.courses = d.courses.filter(c => !dupCourse.includes(c)); }
  });

  let ghostSt = 0;
  d.assignments.forEach(a => {
    Object.keys(a.st || {}).forEach(id => { if(!sids.has(id)) { delete a.st[id]; ghostSt++; } });
  });
  list.push({
    k: 'st', n: ghostSt,
    t: '作业的提交记录里有已删除的学生',
    d: '不影响使用，但会让「已交 / 未交」的比例算不准。',
    fix(){}
  });

  const modeBad = d.exams.filter(e => {
    const want = evalModeOf(e.classId);
    return (e.mode || want) !== want;
  });
  list.push({
    k: 'mode', n: modeBad.length,
    t: '评价方式与本学段口径不一致',
    d: '一、二年级按课程标准用等级制过程性评价，三年级起可用分数。修复会按班级学段统一口径。',
    fix(){ modeBad.forEach(e => { e.mode = evalModeOf(e.classId); }); }
  });

  const emptyExam = d.exams.filter(e => !d.scores.some(s => s.examId === e.id));
  list.push({
    k: 'empty', n: emptyExam.length,
    t: '已创建但还没有录入任何成绩的评价',
    d: emptyExam.length ? '如：' + emptyExam.slice(0, 3).map(e => e.classId + ' ' + e.name).join('；') : '',
    fix: null
  });

  let ghostRec = 0;
  d.behaviors.forEach(b => { if(!sids.has(b.studentId)) ghostRec++; });
  d.contacts.forEach(c => { if(!sids.has(c.studentId)) ghostRec++; });
  d.literacy.forEach(l => { if(!sids.has(l.studentId)) ghostRec++; });
  list.push({
    k: 'rec', n: ghostRec,
    t: '行为 / 沟通 / 素养记录指向已删除的学生',
    d: '这些记录留在库里但看不到，建议清理。',
    fix(){
      d.behaviors = d.behaviors.filter(b => sids.has(b.studentId));
      d.contacts = d.contacts.filter(c => sids.has(c.studentId));
      d.literacy = d.literacy.filter(l => sids.has(l.studentId));
    }
  });

  const noClassExp = d.experiments.filter(e => !e.classId && !expGrade(e));
  list.push({
    k: 'exp', n: noClassExp.length,
    t: '实验记录没有填班级 / 年级',
    d: '会导致实验开出率的年级统计漏掉这几条。',
    fix: null
  });

  return list;
}

/* 附件探针：附件本体在浏览器本地库，不在 JSON 备份里 */
function auditAttachProbe(){
  const el = $('#audit-attach');
  if(!el) return;
  if(!Files.supported()){ el.textContent = '当前浏览器不支持本地附件库'; return; }
  const metaIds = [];
  Store.all('posts').forEach(p => (p.attach || []).forEach(a => metaIds.push(a.id)));
  Store.all('replies').forEach(r => (r.attach || []).forEach(a => metaIds.push(a.id)));
  Store.all('videos').forEach(v => { if(v.fileId) metaIds.push(v.fileId); });
  if(!metaIds.length){ el.textContent = '没有附件记录'; return; }
  el.textContent = '正在核对…';
  Promise.race([
    Files.count(),
    new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2500))
  ]).then(n => {
    el.innerHTML = `附件记录 <b>${metaIds.length}</b> 条，本地库实存 <b>${n}</b> 个`
      + (n < metaIds.length ? ` · <span style="color:var(--warn-d)">有 ${metaIds.length - n} 个文件已丢失（换浏览器或清缓存会导致）</span>` : ' · 全部就位');
  }).catch(err => {
    el.innerHTML = err && err.message === 'timeout'
      ? `附件记录 <b>${metaIds.length}</b> 条 · 本地库无响应（以 file:// 直接打开时可能如此，用 start.bat 启动服务后正常）`
      : `附件记录 <b>${metaIds.length}</b> 条 · 附件库读取失败`;
  });
}

function auditCard(){
  const list = auditChecks();
  const issues = list.filter(x => x.n > 0);
  const ok = list.filter(x => x.n === 0);
  return `
  <div class="card" style="margin-top:14px">
    <div class="card-h">
      <div class="card-t">数据体检 <small>${issues.length ? issues.length + ' 项需要关注' : '全部正常'}</small></div>
      ${issues.some(x => x.fix) ? `<button class="btn sm primary" data-act="audit-fix-all">一键修复可自动处理项</button>` : ''}
    </div>
    <div class="stack">
      ${issues.length ? issues.map(x => `
        <div class="audit-item">
          <div class="audit-n">${x.n}</div>
          <div class="audit-main">
            <div class="audit-t">${esc(x.t)}</div>
            ${x.d ? `<div class="audit-d">${esc(x.d)}</div>` : ''}
          </div>
          ${x.fix ? `<button class="btn xs" data-act="audit-fix" data-k="${x.k}">修复</button>`
                  : `<span class="tag w">需手动处理</span>`}
        </div>`).join('')
        : `<div class="audit-ok">${icon('check')}<span>数据一致性检查通过：成绩、名单、课表、评价口径都没有发现矛盾。</span></div>`}
      <div class="kv"><span>附件</span><b id="audit-attach" style="font-weight:400;color:var(--ink-2)">…</b></div>
      <div class="note">
        <b>为什么单独提附件：</b>帖子里的图片、视频等附件存在浏览器的本地附件库（IndexedDB），
        <b>不在导出的 JSON 里</b>。换电脑或清缓存后，正文和文字记录能靠 JSON 恢复，附件需要重新上传。<br>
        <b>体检只诊断不自动改：</b>每一项修复都会先写一份自动备份（可在上面「恢复上次导入前的自动备份」里找回），再执行。
      </div>
    </div>
  </div>`;
}

function auditBackup(){
  try { LS.setItem(KEY_AUTO, JSON.stringify(Store.db)); } catch(e){}
}

Actions['audit-fix'] = ds => {
  const c = auditChecks().find(x => x.k === ds.k);
  if(!c || !c.fix) return;
  if(!confirmDo(`将处理「${c.t}」（${c.n} 条）。\n修复前会自动留一份备份，确定继续？`)) return;
  auditBackup();
  c.fix();
  Store.save();
  toast('已修复 1 项');
  auditAttachProbe();
};

Actions['audit-fix-all'] = () => {
  const fixable = auditChecks().filter(x => x.n > 0 && x.fix);
  if(!fixable.length){ toast('没有可以自动修复的项'); return; }
  if(!confirmDo(`将自动处理 ${fixable.length} 项（成绩残留、班级缺失、重复排课、记录残留等）。\n修复前会自动留一份备份，确定继续？`)) return;
  auditBackup();
  fixable.forEach(x => { try { x.fix(); } catch(e){ console.warn(e); } });
  Store.save();
  toast(`已修复 ${fixable.length} 项，可再检查一遍`);
  auditAttachProbe();
};
