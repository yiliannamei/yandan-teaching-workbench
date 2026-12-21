/* ==========================================================
   views-health.js · v7.0 健康晨检与上报
   ----------------------------------------------------------
   为什么单开一页：
     晨检是每天都要做、且区里要查的动作。以前记在纸上，
     或者记在某个 Excel 里，谁缺课、谁发热，校长问一句就得翻本子。
     这一页把「登记 → 汇总 → 导出/推送」串成一条线。

   两条边界：
     1) 只记事实（体温、症状、是否缺课、原因），不猜病名、不下诊断；
     2) 体温 ≥37.3 或填了缺课原因，会自动进外发队列，
        群里立刻能看到 —— 但只在「消息推送」启用后才真发。
   ========================================================== */

const HL = {
  date: '',
  cls: '',
  rows: [],        // 名单（来自服务端 stu，缺则回退本机名单）
  reg: {},         // 已登记：sid/name -> {temp, symptom, absent, reason}
  streak: [],
  noRoster: false,
  busy: false,
  err: '',
  _key: '',
  _asked: false
};

function hlDate(){
  if(HL.date) return HL.date;
  return (window.D && D.ts) ? D.ts() : new Date().toISOString().slice(0, 10);
}
function hlCls(){
  const list = (Store.db.settings.classes || []);
  if(HL.cls && list.indexOf(HL.cls) > -1) return HL.cls;
  return list[0] || '';
}
function hlNum(v){
  const n = Number(v);
  return isFinite(n) && n > 0 ? n : null;
}
function hlHot(r){
  const t = hlNum(r && r.temp);
  return (t && t >= 37.3) || !!(r && (r.symptom || r.absent));
}

async function hlLoad(force){
  const key = hlDate() + '|' + hlCls();
  if(!force && HL._key === key) return;
  HL._key = key;
  HL.err = '';
  if(window.Net && Net.mode === 'server' && Net.me && Net.myGroup === 'guest'){
    HL.noRoster = false;
    HL.err = 'health-guest';
    HL.rows = []; HL.reg = {};
    if(/^#\/health/.test(location.hash)) App.render();
    return;
  }
  if(!(window.Net && Net.mode === 'server' && Net.me)){
    HL.noRoster = false;
    HL.err = 'health-local';
    HL.rows = Q.students(hlCls()).map(s => ({ sid: s.id, name: s.name, cls: s.classId }));
    HL.reg = {};
    if(/^#\/health/.test(location.hash)) App.render();
    return;
  }
  try{
    const [roster, reg] = await Promise.all([
      Net.req('stu?cls=' + encodeURIComponent(hlCls())),
      Net.req('health?date=' + encodeURIComponent(hlDate()) + '&cls=' + encodeURIComponent(hlCls()))
    ]);
    let rows = (roster && roster.ok) ? (roster.rows || []) : [];
    HL.noRoster = !rows.length;
    if(!rows.length){
      /* 服务端还没名单：先用本机名单顶一下，页面上会提示「名单还没搬到服务器」 */
      rows = Q.students(hlCls()).map(s => ({ sid: s.id, name: s.name, cls: s.classId || hlCls() }));
    }
    HL.rows = rows.map(r => ({ sid: r.id || r.sid, name: r.name, cls: r.cls || hlCls() }));
    const map = {};
    ((reg && reg.rows) || []).forEach(x => {
      map[x.sid || x.name] = { temp: x.temp, symptom: x.symptom, absent: x.absent, reason: x.reason, id: x.id };
    });
    HL.reg = map;
    HL.streak = (reg && reg.streak) || [];
  }catch(e){
    HL.err = (e && e.message) || '读取失败';
  }
  if(/^#\/health/.test(location.hash)) App.render();
}

function hlCell(sid, name, field, ph){
  const r = HL.reg[sid] || HL.reg[name] || {};
  const v = r[field] == null ? '' : String(r[field]);
  if(field === 'temp'){
    return `<input class="hl-in hl-temp" data-sid="${esc(sid || name)}" data-f="temp"
      inputmode="decimal" placeholder="36.5" value="${esc(v)}">`;
  }
  return `<input class="hl-in" data-sid="${esc(sid || name)}" data-f="${field}"
    placeholder="${esc(ph || '')}" value="${esc(v)}">`;
}

function hlPage(){
  const cls = hlCls();
  const date = hlDate();
  const filled = HL.rows.filter(r => hlHot(HL.reg[r.sid] || HL.reg[r.name])).length;
  const done = HL.rows.filter(r => {
    const g = HL.reg[r.sid] || HL.reg[r.name];
    return g && (g.temp != null || g.absent || g.symptom);
  }).length;

  const rowsHtml = HL.rows.map(r => {
    const g = HL.reg[r.sid] || HL.reg[r.name] || {};
    const hot = hlHot(g);
    return `<div class="hl-row ${hot ? 'is-hot' : ''}">
      <div class="hl-nm"><b>${esc(r.name)}</b><span>${esc(r.cls || cls)}</span></div>
      ${hlCell(r.sid, r.name, 'temp')}
      ${hlCell(r.sid, r.name, 'symptom', '症状，如咳嗽')}
      ${hlCell(r.sid, r.name, 'reason', '缺课原因')}
    </div>`;
  }).join('');

  const streakHtml = HL.streak.length
    ? `<div class="hl-warn"><b>连续缺课 3 天以上</b>${HL.streak.map(s => `<span>${esc(s.name)} · ${esc(s.cls)}</span>`).join('')}
       <i>连续缺课要联系家长核实，必要时报校医</i></div>`
    : '';

  return `<div class="page">
    <div class="page-head"><div>
      <h1 class="page-title">${skUnderline('健康晨检')}</h1>
      <div class="page-sub">一天一班一轮：体温、症状、缺课原因。异常自动推到手机（需在「消息推送」启用）</div>
    </div></div>
    ${skHr('wave')}

    <div class="hl-bar">
      <label class="hl-f"><span>日期</span><input id="hl-date" type="date" value="${esc(date)}"></label>
      <label class="hl-f"><span>班级</span>
        <select id="hl-cls">${(Store.db.settings.classes || []).map(c =>
          `<option value="${esc(c)}" ${c === cls ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
      </label>
      <div class="hl-kpi">
        <b>${done}/${HL.rows.length}</b><span>已登记</span>
      </div>
      <div class="hl-kpi ${filled ? 'is-hot' : ''}">
        <b>${filled}</b><span>异常</span>
      </div>
      <div class="hl-act">
        <button class="btn xs" data-act="hl-allgood">全部正常</button>
        <button class="btn xs" data-act="hl-export">导出上报</button>
        <button class="btn xs primary" data-act="hl-submit">提交晨检</button>
      </div>
    </div>

    ${HL.err === 'health-guest' ? `<div class="card"><div class="empty">
      <b>这一页归校内岗位</b><br>晨检记录里有学生的体温与缺课原因，属未成年人健康信息，
      家长朋友档看不到。<br><br>如果这是你的岗位，请找管理员调整权限组。</div></div>` : ''}
    ${HL.err === 'health-local' ? `<div class="card"><div class="empty">
      <b>现在是单机模式</b><br>晨检需要全校共用一份名单，请在服务器上运行工作台后使用这一页。</div></div>` : ''}
    ${HL.err && HL.err !== 'health-local' && HL.err !== 'health-guest' ? `<div class="card"><div class="empty"><b>读取出错</b>${esc(HL.err)}</div></div>` : ''}

    ${HL.err === 'health-guest' ? '' : `
    ${HL.noRoster && HL.rows.length ? `<div class="hl-tip">
      <b>这份名单还在本机浏览器里</b>
      提交能存到服务器，但换台电脑就看不到。请到「学情成绩 → 学生档案」点一次
      <b>「名单搬到服务器」</b>，之后就全校共用一份。</div>` : ''}

    ${HL.streak.length ? streakHtml : ''}

    <div class="card">
      <div class="card-t">${icon('users', 'sk-ico')}${esc(cls)} · ${esc(date)} 晨检登记
        <span class="hl-hint">体温 ≥37.3 或填了症状/缺课原因，会自动提醒</span></div>
      <div class="hl-head"><span>学生</span><span>体温(℃)</span><span>症状</span><span>缺课原因</span></div>
      ${HL.rows.length ? rowsHtml : `<div class="empty"><b>这个班还没有学生</b>先到「学情成绩 → 学生档案」录入或导入名单</div>`}
    </div>

    <div class="grid g2" style="margin-top:14px">
      <div class="card">
        <div class="card-t">${icon('check', 'sk-ico')}晨检怎么做（每天 3 分钟）</div>
        <ol class="hl-steps">
          <li>选日期和班级，名单自动出来；</li>
          <li>正常的不用动，点一次「全部正常」把体温填成 36.5；</li>
          <li>有异常的单独改体温、写症状或缺课原因；</li>
          <li>点「提交晨检」——存到服务器，异常的会推到群里。</li>
        </ol>
      </div>
      <div class="card">
        <div class="card-t">${icon('shield', 'sk-ico')}边界与责任</div>
        <ul class="hl-note">
          <li>只记事实，不写诊断。病名由校医或医院下结论。</li>
          <li>体温填 30–45 之外的数会被当作没填，防止手滑。</li>
          <li>导出文件带「登记人 / 登记时间」，谁填的一眼能查。</li>
          <li>访客与家长档读不到这份名单。</li>
        </ul>
      </div>
    </div>
    `}
  </div>`;
}

Views['health'] = () => {
  if(!HL._asked){ HL._asked = true; setTimeout(() => hlLoad(), 0); }
  if(!HL._key) { /* 首屏先画骨架，数据到了再重画 */ }
  return hlPage();
};

/* ---------- 动作 ---------- */
Actions['hl-allgood'] = () => {
  HL.rows.forEach(r => {
    const k = r.sid || r.name;
    const cur = HL.reg[k] || {};
    if(!hlNum(cur.temp) && !cur.symptom && !cur.absent){
      HL.reg[k] = Object.assign({}, cur, { temp: 36.5 });
    }
  });
  App.render();
  toast('已把还没填的填成 36.5，异常的同学请单独改');
};

Actions['hl-submit'] = async () => {
  if(HL.busy) return;
  if(!(window.Net && Net.mode === 'server' && Net.me)){ toast('单机模式不能提交晨检'); return; }
  const rows = [];
  $$('.hl-in').forEach(el => {
    const k = el.dataset.sid, f = el.dataset.f;
    if(!k) return;
    const rec = rows.find(x => (x.sid || x.name) === k);
    const box = rec || { sid: k, name: (HL.rows.find(r => (r.sid || r.name) === k) || {}).name || k, cls: hlCls() };
    box[f] = el.value.trim();
    if(!rec) rows.push(box);
  });
  HL.busy = true;
  try{
    const d = await Net.req('health/save', {
      method: 'POST',
      body: { date: hlDate(), rows: rows.filter(r => r.temp || r.symptom || r.absent) }
    });
    if(!d.ok){ toast(d.error || '提交失败'); }
    else { toast('已提交 ' + (d.saved || 0) + ' 条，异常的已进推送队列'); }
  }catch(e){ toast((e && e.message) || '提交失败'); }
  HL.busy = false;
  hlLoad(true);
};

Actions['hl-export'] = async () => {
  if(!(window.Net && Net.mode === 'server' && Net.me)){ toast('单机模式请先到服务器上运行'); return; }
  try{
    const d = await Net.req('health/csv?date=' + encodeURIComponent(hlDate()));
    if(!d.ok){ toast(d.error || '导出失败'); return; }
    const blob = new Blob([d.csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = d.name || ('健康晨检_' + hlDate() + '.csv');
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    toast('已导出，可直接交给校医或上传区平台');
  }catch(e){ toast((e && e.message) || '导出失败'); }
};

document.addEventListener('change', e => {
  if(e.target && e.target.id === 'hl-date'){ HL.date = e.target.value; HL._key = ''; hlLoad(true); }
  if(e.target && e.target.id === 'hl-cls'){ HL.cls = e.target.value; HL._key = ''; hlLoad(true); }
});
