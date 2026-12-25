/* ==========================================================
   views-campus.js · v3.0 校园日常管理（校务 · 教务 · 评价 · 家校）
   ----------------------------------------------------------
   对标智慧校园示范校评估框架，覆盖学校日常工作：
     作息与放学时间公示 / 考勤（迟到早退请假）/ 签到与投票 /
     课上与在校表现（伴随式记录）/ 师生互评 / 家校可见口径
   数据全部落服务端 kv(ns='campus')，按身份分级授权，
   投票与签到在服务端做「一人一次」去重，访客不可读。
   这套结构是通用模板：换学校只需改作息与班级口径，六类数据结构不变。
   ========================================================== */
const CM = { tab: 'schedule', data: null, loading: false, ready: false, source: '' };

const CM_TABS = [
  ['schedule', '作息与放学', '校务'],
  ['attend',   '考勤 · 迟到早退', '校务'],
  ['checkin',  '签到与投票', '教务'],
  ['perf',     '课上 / 在校表现', '评价'],
  ['eval',     '师生互评', '评价']
];
const CM_DIMS = ['品德发展', '学业水平', '身心发展', '审美素养', '劳动实践',
                 '科学观念', '科学思维', '探究实践', '态度责任'];
const CM_STATUS = ['到校', '迟到', '早退', '请假'];

function cmLoad(){
  if(typeof Net === 'undefined' || Net.mode !== 'server' || !Net.token){
    if(!CM.ready){ CM.ready = true; CM.source = 'local'; CM.data = null; }
    return;
  }
  if(CM.loading || (CM.ready && CM.source === 'server')) return;
  CM.loading = true;
  Net.req('campus').then(d => {
    CM.loading = false;
    if(d && d.ok){ CM.data = d.data; CM.ready = true; CM.source = 'server'; }
    else { CM.ready = true; CM.source = 'local'; }
    App.render();
  }).catch(() => { CM.loading = false; CM.ready = true; CM.source = 'local'; App.render(); });
}

async function cmAct(body, msg){
  if(typeof Net === 'undefined' || Net.mode !== 'server' || !Net.token){
    toast('校园日常数据需在服务器模式下登录使用'); return null;
  }
  const d = await Net.req('campus/act', { method: 'POST', body: body });
  if(!d.ok){ toast(d.error || '操作失败'); return null; }
  CM.data = d.data; CM.ready = true; CM.source = 'server';
  App.render();
  if(msg) toast(msg);
  return d;
}
function cmD(){ return CM.data || {}; }
function cmArr(k){ return cmD()[k] || []; }

function cmStats(){
  const a = cmArr('attend'), ck = cmArr('checkin'), v = cmArr('vote'),
        p = cmArr('perf'), e = cmArr('eval');
  const late = a.filter(x => x.status === '迟到' || x.status === '早退').length;
  const me = (Net.me && Net.me.name) || '';
  const todo = ck.filter(x => !(x.signed || []).includes(me)).length;
  const open = v.filter(x => x.open !== false && !(x.voted || []).includes(me)).length;
  return [['今日考勤记录', a.length, '条'], ['迟到 / 早退', late, '人次'],
          ['待我签到', todo, '项'], ['待我投票', open, '项'],
          ['表现记录', p.length, '条'], ['互评记录', e.length, '条']];
}

Views.campus = () => {
  cmLoad();
  const head = `
  <div class="page-head">
    <div><h1>校园日常管理 <span class="srv-chip">校务协同</span></h1>
      <div class="page-sub">校务 · 教务 · 评价 · 家校 四类日常工作一体化 —— 作息放学、考勤签到、投票议事、在校表现、师生互评</div></div>
    <div class="page-act">
      ${Net.mode === 'server' && Net.me ? `<span class="role-badge r-teacher">${esc(Net.groupName ? Net.groupName() : Net.roleLabel())}</span>` : ''}
    </div>
  </div>`;

  if(Net.mode !== 'server' || !Net.token){
    return `<div class="page">${head}
      <div class="card"><div class="empty" style="padding:40px;line-height:2">
        <b>校园日常数据仅在学校服务器模式下对登录教师开放</b><br>
        <span class="sp-dim">涉及学生考勤、在校表现与评价，按最小必要原则不对访客开放</span>
        <div style="margin-top:14px"><button class="btn primary" data-act="net-login">登录 / 注册</button></div>
      </div></div></div>`;
  }
  if(!CM.ready || !CM.data){
    return `<div class="page">${head}<div class="card"><div class="empty" style="padding:40px">正在读取全校共享数据…</div></div></div>`;
  }

  return `<div class="page">${head}
    <div class="cm-privacy">${icon('shield')} 学生考勤、在校表现与互评数据仅登录教师可见，
      不进全站搜索；家长可见内容统一走「家校联系」页，避免敏感信息外泄。</div>
    <div class="grid g3" style="grid-auto-rows:auto;margin-bottom:14px">
      ${cmStats().slice(0,3).map(([t,v,u]) => statCard(t, v, u)).join('')}
    </div>
    <div class="adm-tabs cm-tabs">
      ${CM_TABS.map(([k,t,g]) => `<button class="adm-tab ${CM.tab === k ? 'on' : ''}"
        data-act="cm-tab" data-t="${k}">${t}<i>${g}</i></button>`).join('')}
    </div>
    ${CM.tab === 'schedule' ? cmSchedule() : ''}
    ${CM.tab === 'attend' ? cmAttend() : ''}
    ${CM.tab === 'checkin' ? cmCheckin() : ''}
    ${CM.tab === 'perf' ? cmPerf() : ''}
    ${CM.tab === 'eval' ? cmEval() : ''}
    ${cmTemplateCard()}
  </div>`;
};

function cmSchedule(){
  const s = cmArr('schedule');
  return `<div class="card">
    <div class="card-h"><div class="card-t">作息与放学时间公示 <small>中小学一体化 · 分学部</small></div>
      <button class="btn xs ghost" data-act="cm-schedule">编辑公示</button></div>
    <div class="cm-sch">${s.map(x => `<div class="cm-sch-c">
      <div class="cm-sch-t">${esc(x.part)}</div>
      <div class="cm-sch-time"><b>${esc(x.start)}</b><span>到校</span>
        <i>→</i><b>${esc(x.end)}</b><span>放学</span></div>
      <div class="cm-sch-n">${esc(x.note || '')}</div></div>`).join('')}</div>
    <div class="note" style="margin-top:12px">放学时间与课后服务安排由主理人或领航教师公示，
      公示后全校教师与「家校联系」页可同步引用，避免各班口径不一致。</div>
  </div>`;
}

function cmAttend(){
  const a = cmArr('attend');
  const by = {};
  a.forEach(x => { by[x.status] = (by[x.status] || 0) + 1; });
  return `<div class="card">
    <div class="card-h"><div class="card-t">考勤登记 <small>迟到 / 早退 / 请假 · 共 ${a.length} 条</small></div>
      <button class="btn xs primary" data-act="cm-attend">+ 登记考勤</button></div>
    <div class="cm-chips">${CM_STATUS.map(s => `<span class="cm-chip ${s === '迟到' || s === '早退' ? 'w' : ''}">${s} <b>${by[s] || 0}</b></span>`).join('')}</div>
    <div class="db-wrap"><table class="adm-tb"><thead><tr>
      <th>日期</th><th>班级</th><th>学生</th><th>状态</th><th>登记人</th><th>时间</th>
      ${Net.isForumAdmin ? '<th>操作</th>' : ''}</tr></thead><tbody>
      ${a.length ? a.slice(0, 40).map(x => `<tr>
        <td class="nw">${esc(x.date)}</td><td>${esc(x.cls)}</td><td><b>${esc(x.name)}</b></td>
        <td><span class="tag ${x.status === '迟到' || x.status === '早退' ? 'w' : ''}">${esc(x.status)}</span></td>
        <td>${esc(x.by || '')}</td><td class="adm-sub">${esc(x.at || '')}</td>
        ${Net.isForumAdmin ? `<td><button class="btn xs ghost" data-act="cm-campus-del" data-key="attend" data-id="${esc(x.id)}">删</button></td>` : ''}
      </tr>`).join('') : `<tr><td colspan="7" class="adm-dim">暂无考勤记录</td></tr>`}
    </tbody></table></div>
  </div>`;
}

function cmCheckin(){
  const ck = cmArr('checkin'), v = cmArr('vote');
  const me = (Net.me && Net.me.name) || '';
  return `
  <div class="card">
    <div class="card-h"><div class="card-t">会议 / 活动签到 <small>一人一次，服务端去重</small></div>
      <button class="btn xs ghost" data-act="cm-new-checkin">+ 发起签到</button></div>
    <div class="cm-list">${ck.length ? ck.map(x => {
      const signed = (x.signed || []).includes(me);
      return `<div class="cm-row">
        <div class="cm-row-b"><div class="cm-row-t">${esc(x.title)}</div>
          <div class="cm-row-m">${esc(x.at)} · 发起人 ${esc(x.by || '')} · 已签到 <b>${(x.signed || []).length}</b> 人</div>
          <div class="cm-who">${(x.signed || []).slice(0, 10).map(n => `<span>${esc(n)}</span>`).join('')}</div></div>
        <div class="cm-row-a"><button class="btn xs ${signed ? 'ghost' : 'primary'}"
          data-act="cm-campus-checkin" data-id="${esc(x.id)}" ${signed ? 'disabled' : ''}>${signed ? '已签到' : '签到'}</button></div>
      </div>`;
    }).join('') : '<div class="empty" style="padding:26px">还没有签到活动</div>'}</div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">议事投票 <small>一人一票 · 实时统计</small></div>
      <button class="btn xs ghost" data-act="cm-new-vote">+ 发起投票</button></div>
    <div class="cm-votes">${v.length ? v.map(x => {
      const voted = (x.voted || []).includes(me);
      const total = (x.options || []).reduce((s, o) => s + (Number(o.n) || 0), 0);
      return `<div class="cm-vote">
        <div class="cm-vote-h"><b>${esc(x.title)}</b>
          <span class="tag ${x.open === false ? 'w' : ''}">${x.open === false ? '已结束' : '进行中'}</span>
          <span class="adm-sub">${esc(x.at)} · ${total} 票</span>
          ${Net.groups && (Net.myGroup === 'forum_admin' || Net.myGroup === 'grade_leader') && x.open !== false
            ? `<button class="btn xs ghost" data-act="cm-vote-close" data-id="${esc(x.id)}">结束</button>` : ''}</div>
        ${(x.options || []).map((o, i) => {
          const pct = total ? Math.round((Number(o.n) || 0) * 100 / total) : 0;
          return `<div class="cm-opt"><div class="cm-opt-t">${esc(o.t)}<span>${o.n || 0} 票 · ${pct}%</span></div>
            <div class="fam-bar"><i style="width:${pct}%"></i></div>
            ${x.open !== false && !voted ? `<button class="btn xs ghost" data-act="cm-vote" data-id="${esc(x.id)}" data-opt="${i}">投这一项</button>` : ''}
          </div>`;
        }).join('')}
        ${voted ? '<div class="cm-voted">✓ 你已投票，感谢参与</div>' : ''}
      </div>`;
    }).join('') : '<div class="empty" style="padding:26px">还没有投票</div>'}</div>
  </div>`;
}

function cmPerf(){
  const p = cmArr('perf');
  const by = {};
  p.forEach(x => { by[x.dim] = (by[x.dim] || 0) + 1; });
  return `<div class="card">
    <div class="card-h"><div class="card-t">课上 / 在校表现 <small>伴随式记录 · 五育并举 + 科学四维素养</small></div>
      <button class="btn xs primary" data-act="cm-perf">+ 记录表现</button></div>
    <div class="cm-chips">${Object.keys(by).map(k => `<span class="cm-chip">${esc(k)} <b>${by[k]}</b></span>`).join('') || '<span class="adm-sub">暂无记录</span>'}</div>
    <div class="cm-list">${p.length ? p.slice(0, 30).map(x => `<div class="cm-row">
      <div class="cm-row-b"><div class="cm-row-t">${esc(x.cls)} · ${esc(x.name)}
        <span class="tag ${Number(x.delta) > 0 ? '' : 'w'}">${esc(x.dim)} ${Number(x.delta) > 0 ? '+' : ''}${esc(x.delta)}</span></div>
        <div class="cm-row-m">${esc(x.note || '')}</div>
        <div class="adm-sub">${esc(x.by || '')} · ${esc(x.at || '')}</div></div>
      ${Net.isForumAdmin ? `<div class="cm-row-a"><button class="btn xs ghost" data-act="cm-campus-del" data-key="perf" data-id="${esc(x.id)}">删</button></div>` : ''}
    </div>`).join('') : '<div class="empty" style="padding:26px">还没有表现记录</div>'}</div>
  </div>`;
}

function cmEval(){
  const e = cmArr('eval');
  const avg = e.length ? (e.reduce((s, x) => s + (Number(x.score) || 0), 0) / e.length).toFixed(1) : '—';
  return `<div class="card">
    <div class="card-h"><div class="card-t">教师互评 / 学生评议 <small>多元立体评价 · 平均 ${avg} 分</small></div>
      <button class="btn xs primary" data-act="cm-eval">+ 新增评价</button></div>
    <div class="cm-list">${e.length ? e.slice(0, 30).map(x => `<div class="cm-row">
      <div class="cm-row-b"><div class="cm-row-t">${esc(x.target)}
        <span class="tag">${esc(x.kind)}</span><span class="cm-stars">${'★'.repeat(Number(x.score) || 0)}</span></div>
        <div class="cm-row-m">${esc(x.dim)} · ${esc(x.note || '')}</div>
        <div class="adm-sub">${esc(x.by || '')} · ${esc(x.at || '')}</div></div>
      ${Net.isForumAdmin ? `<div class="cm-row-a"><button class="btn xs ghost" data-act="cm-campus-del" data-key="eval" data-id="${esc(x.id)}">删</button></div>` : ''}
    </div>`).join('') : '<div class="empty" style="padding:26px">还没有评价记录</div>'}</div>
  </div>`;
}

function cmTemplateCard(){
  return `<div class="cm-tpl">
    <div class="cm-tpl-h">通用模板说明 <small>可作为全区 / 全校推广的校务管理骨架</small></div>
    <div class="cm-tpl-g">
      <div><b>六类数据结构</b><br>作息公示 · 考勤记录 · 签到活动 · 议事投票 · 表现记录 · 互评记录；
        换一所学校只需改学部与班级口径，结构不用动。</div>
      <div><b>权限与隐私</b><br>按岗位分级授权，学生数据仅登录教师可见，不进全站搜索；
        签到与投票在服务端做一人一次去重，全程审计留痕。</div>
      <div><b>评价导向</b><br>五育并举 + 科学课标四维核心素养双维度，
        过程性、伴随式记录，可生成班级与学生成长画像的数据底座。</div>
    </div>
  </div>`;
}

/* ---------------- 动作 ---------------- */
Actions['cm-tab'] = ds => { CM.tab = ds.t || 'schedule'; App.render(); };
Actions['cm-campus-checkin'] = ds => cmAct({ act: 'checkin', id: ds.id }, '签到成功');
Actions['cm-vote'] = ds => cmAct({ act: 'vote', id: ds.id, opt: Number(ds.opt) }, '投票成功');
Actions['cm-vote-close'] = ds => cmAct({ act: 'vote-close', id: ds.id }, '投票已结束');
Actions['cm-campus-del'] = ds => cmAct({ act: 'del', key: ds.key, id: ds.id }, '已删除');

Actions['cm-attend'] = () => formModal({
  title: '登记考勤（迟到 / 早退 / 请假）',
  fields: [
    { k: 'cls', label: '班级', req: true, ph: '例如：一(1)班 / 七(2)班' },
    { k: 'name', label: '学生', req: true, ph: '姓名' },
    { k: 'status', label: '状态', type: 'select', options: CM_STATUS },
    { k: 'date', label: '日期', type: 'date', value: new Date().toISOString().slice(0, 10) }
  ],
  submitText: '登记',
  onSave: v => cmAct({ act: 'attend', cls: v.cls, name: v.name, status: v.status, date: v.date }, '考勤已登记')
});

Actions['cm-perf'] = () => formModal({
  title: '记录课上 / 在校表现',
  fields: [
    { k: 'cls', label: '班级', req: true, ph: '例如：一(1)班' },
    { k: 'name', label: '学生', req: true },
    { k: 'dim', label: '评价维度', type: 'select', options: CM_DIMS },
    { k: 'delta', label: '加减分', type: 'number', value: 1, min: -5, max: 5 },
    { k: 'note', label: '写实记录', type: 'textarea', span: true,
      ph: '写清具体行为与证据，例如「能用图画记录一杯水三天的变化」' }
  ],
  submitText: '保存记录',
  onSave: v => cmAct({ act: 'perf', cls: v.cls, name: v.name, dim: v.dim,
                       delta: v.delta, note: v.note }, '表现记录已保存')
});

Actions['cm-eval'] = () => formModal({
  title: '新增教师互评 / 学生评议',
  fields: [
    { k: 'target', label: '评价对象', req: true, ph: '例如：张老师 / 五(2)班 第3小组', span: true },
    { k: 'kind', label: '类型', type: 'select', options: ['教师互评', '学生评议', '同学互评', '领导评议'] },
    { k: 'dim', label: '维度', type: 'select',
      options: ['课堂提问设计', '探究活动组织', '合作与交流', '证据与表达', '班级常规', '信息技术应用'] },
    { k: 'score', label: '评分（1–5）', type: 'number', value: 5, min: 1, max: 5 },
    { k: 'note', label: '具体评语', type: 'textarea', span: true, ph: '写清观察到的行为与可改进之处' }
  ],
  submitText: '提交评价',
  onSave: v => cmAct({ act: 'eval', target: v.target, kind: v.kind, dim: v.dim,
                       score: v.score, note: v.note }, '评价已提交')
});

Actions['cm-new-checkin'] = () => formModal({
  title: '发起签到活动',
  fields: [{ k: 'title', label: '活动名称', req: true, span: true, ph: '例如：周三教研例会' },
           { k: 'at', label: '时间', value: new Date().toISOString().slice(0, 10) + ' 15:50' }],
  submitText: '发起',
  onSave: v => cmAct({ act: 'new-checkin', title: v.title, at: v.at }, '签到已发起')
});

Actions['cm-new-vote'] = () => formModal({
  title: '发起议事投票',
  fields: [{ k: 'title', label: '投票主题', req: true, span: true },
           { k: 'o1', label: '选项 1', req: true }, { k: 'o2', label: '选项 2', req: true },
           { k: 'o3', label: '选项 3' }, { k: 'o4', label: '选项 4' }],
  submitText: '发起',
  onSave: v => cmAct({ act: 'new-vote', title: v.title,
                       options: [v.o1, v.o2, v.o3, v.o4].filter(Boolean) }, '投票已发起')
});

Actions['cm-schedule'] = () => {
  const s = cmArr('schedule');
  const fields = [];
  for(let i = 0; i < 3; i++){
    const x = s[i] || {};
    fields.push({ k: 'p' + i, label: '学部 / 年级 ' + (i + 1), value: x.part || '' });
    fields.push({ k: 's' + i, label: '到校', value: x.start || '' });
    fields.push({ k: 'e' + i, label: '放学', value: x.end || '' });
    fields.push({ k: 'n' + i, label: '备注', value: x.note || '' });
  }
  formModal({
    title: '编辑作息与放学时间公示', wide: true, fields: fields, submitText: '公示到全校',
    onSave: v => {
      const items = [];
      for(let i = 0; i < 3; i++){
        if(v['p' + i]) items.push({ id: (s[i] && s[i].id) || ('s' + i),
          part: v['p' + i], start: v['s' + i], end: v['e' + i], note: v['n' + i] });
      }
      if(items.length) cmAct({ act: 'schedule', items: items }, '作息已公示');
    }
  });
};
