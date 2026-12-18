/* ==========================================================
   views-science.js · 科学教学 / 素养评价 / 专业成长
   ========================================================== */

const EXP_STATUS = ['待开展', '已完成', '已补做'];
const EXP_TYPES = ['演示实验', '分组实验', '实践活动'];
const LIT_SCENES = ['课堂观察', '实验操作', '观察记录', '项目成果', '单元测评'];
const PRO_TYPES = ['听课', '公开课', '培训', '课题', '论文', '荣誉'];

/* 兼容旧数据：把 "1年级" 规范成 "一年级" */
function expGrade(e){
  const g = String(e.grade || gradeName(e.classId));
  const m = g.match(/^(\d)/);
  return m ? ('一二三四五六'[Number(m[1]) - 1] || g) + '年级' : g;
}
function expStatusTone(s){ return s === '已完成' ? 'g' : s === '已补做' ? 'p' : 'w'; }
function stuOptions(sel, cls){
  const list = Q.students(cls).slice().sort((a, b) => (a.classId < b.classId ? -1 : a.classId > b.classId ? 1 : (a.no || '') < (b.no || '') ? -1 : 1));
  return list.map(s => ({ v: s.id, t: `${s.classId} ${s.name}` }));
}
/* 学期科学课时（按每班周课时 × 18 周估算） */
function termPeriods(){
  const perClass = {};
  Store.all('courses').filter(c => c.subject === '科学').forEach(c => {
    perClass[c.classId] = (perClass[c.classId] || 0) + 1;
  });
  const week = Object.values(perClass).reduce((a, b) => a + b, 0);
  return { perClass, week, term: week * 18 };
}
function cite(txt){
  return `<div class="cite">依据：${txt}</div>`;
}

/* ==========================================================
   科学教学
   ========================================================== */
Views.science = () => {
  const tab = S.tab.science || 'exp';
  const tabs = [['exp', '实验教学'], ['equip', '器材准备'], ['project', '跨学科主题']];
  const body = tab === 'exp' ? sciExp() : tab === 'equip' ? sciEquip() : sciProject();
  const head = {
    exp: '演示与分组实验台账、开出率与安全提示；实验未开出不代表没上，但台账要能经得起检查',
    equip: '按待开展实验自动汇总器材清单，备料时逐项勾掉，避免临上课缺件',
    project: '新课标要求各学科用不少于 10% 的课时开展跨学科主题学习'
  }[tab];
  return `
  <div class="page-head">
    <div><h1 class="page-title">科学教学</h1><div class="page-sub">${head}</div></div>
    <div class="head-acts">
      ${tab === 'exp' ? `<button class="btn primary" data-act="exp-add">+ 登记实验</button>` : ''}
      ${tab === 'project' ? `<button class="btn primary" data-act="proj-add">+ 主题学习</button>` : ''}
    </div>
  </div>
  <div class="tabs">${tabs.map(([k, t]) => `<button class="tab ${tab === k ? 'on' : ''}" data-act="tab" data-view="science" data-tab="${k}">${t}</button>`).join('')}</div>
  ${body}`;
};

/* ---------- 实验教学 ---------- */
function sciExp(){
  const st = Q.expStat();
  const cls = S.q.expCls || '';
  const status = S.q.expStatus || '全部';
  let list = Q.exps(cls);
  if(status !== '全部') list = list.filter(e => e.status === status);
  list = list.slice().sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);

  const grades = ['一年级', '二年级', '三年级'];
  const byGrade = grades.map(g => {
    const s2 = Q.expStat(Store.all('experiments').filter(e => expGrade(e) === g));
    return { g, ...s2 };
  }).filter(x => x.total > 0);

  const classes = Store.db.settings.classes;

  return `
  <div class="card">
    <div class="card-h"><div class="card-t">实验开出情况 <small>本学期累计</small></div>
      <span class="tag ${st.reqRate >= 100 ? 'g' : st.reqRate >= 80 ? 'p' : 'w'}">必做实验 ${st.reqDone}/${st.reqTotal}</span></div>
    <div class="exp-top">
      ${donut(st.rate, '总开出率', 'var(--primary)')}
      <div class="exp-kpis">
        <div><b>${st.total}</b><span>应开实验（项）</span></div>
        <div><b>${st.done}</b><span>已开出（项）</span></div>
        <div><b>${st.groups}</b><span>分组实验组次</span></div>
        <div><b class="${st.pending ? 'warn' : ''}">${st.pending}</b><span>待开展（项）</span></div>
      </div>
      <div class="exp-grades">
        ${byGrade.map(x => `
          <div style="margin-bottom:9px">
            <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px">
              <span style="color:var(--ink-2)">${esc(x.g)}</span>
              <span style="color:var(--muted);font-variant-numeric:tabular-nums">${x.done}/${x.total} · ${x.rate}%</span>
            </div>
            ${progress(x.rate, x.rate >= 80 ? 'g' : 'w')}
          </div>`).join('')}
      </div>
    </div>
    ${cite('教育部《中小学实验教学基本目录》与义务教育科学课程标准（2022 年版）关于实验教学、探究实践的要求。实验名称与单元归属请按本校使用教材核对调整。')}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h">
      <div class="card-t">实验台账 <small>${list.length} 条</small></div>
      <button class="btn sm primary" data-act="exp-add">+ 登记</button>
    </div>
    <div class="toolbar">
      <select data-act="exp-filter" data-k="cls" style="max-width:150px">
        <option value="">全部班级</option>
        ${classes.map(c => `<option value="${esc(c)}" ${cls === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
      </select>
      ${['全部', ...EXP_STATUS].map(s => `<button class="tab ${status === s ? 'on' : ''}" data-act="exp-filter" data-k="status" data-f="${s}" style="font-size:12px">${s}</button>`).join('')}
    </div>
    <div class="tbl-wrap">
      <table id="exp-tbl">
        <thead><tr><th style="width:56px">日期</th><th>实验名称</th><th>班级</th><th class="hide-sm">类型</th>
          <th class="hide-sm num">分组</th><th style="width:76px">状态</th><th class="hide-sm">器材</th><th></th></tr></thead>
        <tbody>
        ${list.length ? list.map(e => `<tr>
          <td style="color:var(--muted);font-size:12px;white-space:nowrap">${esc(D.md(e.date))}</td>
          <td><div style="font-weight:600;font-size:13px">${esc(e.name)}</div>
            <div style="font-size:11px;color:var(--muted)">${esc(e.unit || '')}${e.required ? '' : ' · 拓展'}</div></td>
          <td>${tag(e.classId, 'p')}</td>
          <td class="hide-sm" style="font-size:12.5px">${esc(e.type || '')}</td>
          <td class="hide-sm num">${e.groups || '—'}</td>
          <td><button class="tag ${expStatusTone(e.status)}" data-act="exp-cycle" data-id="${e.id}" title="点击切换状态" style="border:none;cursor:pointer">${esc(e.status)}</button></td>
          <td class="hide-sm" style="font-size:11.5px;color:var(--muted);max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(e.equip || '')}</td>
          <td style="text-align:right"><button class="btn xs ghost" data-act="exp-edit" data-id="${e.id}">编辑</button></td>
        </tr>`).join('') : `<tr><td colspan="8" class="tbl-empty">这一栏没有实验记录</td></tr>`}
        </tbody>
      </table>
    </div>
    <div class="note" style="margin-top:11px">
      <b>怎么用：</b>上课前把状态从「待开展」点一下改成「已完成」；因故没做成、后来补做的记「已补做」。检查看的是台账与实物是否对得上，别只在期末补填。
    </div>
  </div>`;
}

/* ---------- 器材准备 ---------- */
function sciEquip(){
  const pending = Store.all('experiments').filter(e => !Q.expDone(e))
    .sort((a, b) => (a.date || '') < (b.date || '') ? -1 : 1);
  const soon = pending.filter(e => e.date && D.diff(D.ts(), e.date) <= 10 && D.diff(D.ts(), e.date) >= -14);
  const list = soon.length ? soon : pending;
  const prepared = list.filter(e => e.prepared).length;

  return `
  <div class="card">
    <div class="card-h"><div class="card-t">器材准备清单 <small>${list.length} 项待备，已备 ${prepared} 项</small></div>
      <button class="btn sm ghost" data-act="exp-add">+ 登记实验</button></div>
    ${progLine(list.length ? prepared / list.length * 100 : 0, `${prepared}/${list.length}`, prepared === list.length && list.length ? 'g' : 'w')}
    <div class="stack" style="margin-top:14px;gap:11px">
      ${list.length ? list.map(e => {
        const n = e.date ? D.diff(D.ts(), e.date) : 0;
        const late = n < 0;
        return `<div class="prep ${e.prepared ? 'ok' : ''}">
          <div class="prep-h">
            <button class="chk ${e.prepared ? 'on' : ''}" data-act="exp-prep" data-id="${e.id}" aria-label="标记已备">${e.prepared ? icon('check') : ''}</button>
            <div class="row-main">
              <div class="row-t" style="font-size:13.5px;font-weight:600">${esc(e.name)}</div>
              <div class="row-s">
                ${tag(e.classId, 'p')}${tag(e.type || '')}
                <span>${esc(D.md(e.date))} · ${late ? `<b style="color:var(--danger-d)">已过 ${-n} 天</b>` : esc(D.rel(e.date))}</span>
              </div>
            </div>
            <button class="btn xs ghost" data-act="exp-edit" data-id="${e.id}">改</button>
          </div>
          <div class="prep-b">
            <div><span class="lbl">器材</span>${esc(e.equip || '（未填写）')}</div>
            ${e.safety ? `<div><span class="lbl">安全</span>${esc(e.safety)}</div>` : ''}
          </div>
        </div>`;
      }).join('') : emptyBox('近期没有待备器材', '所有实验都已开出，或有新实验时再来')}
    </div>
    <div class="note" style="margin-top:12px">
      勾选只表示“器件已到位”。耗材（食盐、纸巾、冰块等）建议前一天下午再确认一次，尤其是需要提前冻冰、提前接热水的实验。
    </div>
  </div>`;
}

/* ---------- 跨学科主题学习 ---------- */
function sciProject(){
  const list = Store.all('projects').slice().sort((a, b) => (a.start || '') < (b.start || '') ? -1 : 1);
  const tp = termPeriods();
  const used = list.reduce((n, p) => n + (Number(p.periods) || 0), 0);
  const pct = tp.term ? Math.round(used / tp.term * 1000) / 10 : 0;
  const need = Math.ceil(tp.term * 0.1);
  const gap = Math.max(0, need - used);

  return `
  <div class="card">
    <div class="card-h"><div class="card-t">课时占比 <small>课标要求 ≥ 10%</small></div>
      <span class="tag ${pct >= 10 ? 'g' : 'w'}">${pct}%</span></div>
    <div class="exp-top">
      ${donut(pct, '课时占比', pct >= 10 ? 'var(--good)' : 'var(--warn)', Math.min(100, pct / 10 * 100))}
      <div class="exp-kpis">
        <div><b>${used}</b><span>主题学习课时</span></div>
        <div><b>${tp.term}</b><span>学期科学课时（估算）</span></div>
        <div><b>${need}</b><span>达标需 ≥ 课时</span></div>
        <div><b class="${gap ? 'warn' : ''}">${gap}</b><span>还差（课时）</span></div>
      </div>
      <div class="exp-grades" style="font-size:12.5px;color:var(--ink-2);line-height:1.7">
        ${gap ? `还差 <b>${gap}</b> 课时。可在本学期再安排 1 个 4—6 课时的小主题，或把现有主题延展 2 课时（增加一次成果展示与互评）。` : `已达标。建议把主题学习的<b>过程性材料</b>（任务单、观察记录、成果照片、评价表）整理成一份夹子，检查与展示时可直接用。`}
        <div style="margin-top:6px;color:var(--muted);font-size:11.5px">学期课时按「每班周课时 × 18 周」估算，如校历有调整请自行修正。</div>
      </div>
    </div>
    ${cite('义务教育课程方案（2022 年版）要求各学科用不少于 10% 的课时设计跨学科主题学习。')}
  </div>

  <div class="grid g2" style="margin-top:14px">
    ${list.length ? list.map(p => `<div class="card">
      <div class="card-h" style="margin-bottom:8px">
        <div class="card-t" style="font-size:14px">${esc(p.title)}</div>
        <button class="tag ${p.status === '已完成' ? 'g' : p.status === '实施中' ? 'p' : 'w'}" data-act="proj-cycle" data-id="${p.id}" style="border:none;cursor:pointer">${esc(p.status)}</button>
      </div>
      <div class="row-s" style="margin-bottom:9px">
        ${tag(p.grades || '')}${tag(p.subjects || '', 'a')}<span>${p.periods} 课时</span>
        <span>${esc(D.md(p.start))} — ${esc(D.md(p.end))}</span>
      </div>
      ${p.note ? `<div style="font-size:12.5px;color:var(--ink-2);line-height:1.6;margin-bottom:7px">驱动问题：${esc(p.note)}</div>` : ''}
      ${p.outcome ? `<div style="font-size:12.5px;color:var(--muted);line-height:1.6">成果：${esc(p.outcome)}</div>` : ''}
      <div style="margin-top:10px;display:flex;gap:6px">
        <button class="btn xs ghost" data-act="proj-edit" data-id="${p.id}">编辑</button>
      </div>
    </div>`).join('') : `<div class="card">${emptyBox('还没有设计跨学科主题', '点右上角「+ 主题学习」开始')}</div>`}
  </div>`;
}

/* ==========================================================
   素养评价
   ========================================================== */
Views.literacy = () => {
  const tab = S.tab.literacy || 'matrix';
  const tabs = [['matrix', '四维素养'], ['record', '过程性记录']];
  const body = tab === 'matrix' ? litMatrix() : litRecord();
  return `
  <div class="page-head">
    <div><h1 class="page-title">科学素养评价</h1>
      <div class="page-sub">按课标四维记录过程性表现；一、二年级以等级呈现，不做纸笔打分</div></div>
    <div class="head-acts"><button class="btn primary" data-act="lit-add">+ 记录一次评价</button></div>
  </div>
  <div class="tabs">${tabs.map(([k, t]) => `<button class="tab ${tab === k ? 'on' : ''}" data-act="tab" data-view="literacy" data-tab="${k}">${t}</button>`).join('')}</div>
  ${body}`;
};

function litMatrix(){
  const classes = Store.db.settings.classes;
  const cls = S.q.litCls || classes[0];
  const roster = Q.roster(cls);
  const avg = Q.litClassAvg(cls);
  const all = Q.litClassAvg('');
  const recorded = roster.filter(s => Q.litOf(s.id).length).length;

  const series = [];
  if(avg) series.push({ name: cls, color: '#4E8C7A', values: avg, fill: 0.18 });
  if(all && roster.length) series.push({ name: '全部任教班级', color: '#C98D6F', values: all, fill: 0.08 });

  const dimAvg = DIMS.map(d => ({ t: d.t, v: avg ? avg[d.k] : 0 }));

  return `
  <div class="card">
    <div class="card-h">
      <div class="card-t">班级四维画像 <small>1—4 星</small></div>
      <select data-act="lit-pick-cls" style="max-width:140px">
        ${classes.map(c => `<option value="${esc(c)}" ${cls === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
      </select>
    </div>
    ${avg ? `<div class="split" style="gap:10px">
      <div class="lit-radar">${radarChart({ axes: DIMS, series, max: 4, size: 300 })}</div>
      <div style="display:flex;flex-direction:column;justify-content:center;gap:9px">
        ${dimAvg.map(d => `<div>
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px">
            <span style="color:var(--ink-2)">${esc(d.t)}</span>
            <span style="color:var(--muted);font-variant-numeric:tabular-nums">${d.v.toFixed(2)}</span>
          </div>
          ${progress(d.v / 4 * 100, d.v >= 3 ? 'g' : d.v >= 2 ? '' : 'w')}
        </div>`).join('')}
        <div style="font-size:11.5px;color:var(--muted);line-height:1.6;margin-top:2px">
          已评价 ${recorded}/${roster.length} 人。${roster.length - recorded > 0 ? `<b style="color:var(--warn-d)">还有 ${roster.length - recorded} 人本学期没有记录</b>，期末写评语时会没依据。` : '全员都有记录。'}
        </div>
      </div>
    </div>` : emptyBox('这个班还没有素养记录', '点「+ 记录一次评价」，或在下方表格里直接点星星')}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">学生四维表现 <small>点星星即可修改，自动保存</small></div>
      <button class="btn sm ghost" data-act="lit-add" data-cls="${esc(cls)}">+ 批量记录</button></div>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>姓名</th>${DIMS.map(d => `<th class="hide-sm" style="text-align:center">${esc(d.t)}</th>`).join('')}
          <th style="text-align:center">综合</th><th class="hide-sm">最近记录</th><th></th></tr></thead>
        <tbody>
        ${roster.length ? roster.map(s => {
          const dims = Q.litDims(s.id);
          const recs = Q.litOf(s.id);
          const last = recs[recs.length - 1];
          const lv = last ? last.level : '';
          return `<tr>
            <td style="font-weight:600;white-space:nowrap">${esc(s.name)}</td>
            ${DIMS.map(d => `<td class="hide-sm" style="text-align:center">${starPick(dims ? dims[d.k] : 0, 'lit-star', { s: s.id, k: d.k })}</td>`).join('')}
            <td style="text-align:center">${levelTag(lv) || '<span style="color:var(--muted);font-size:12px">—</span>'}</td>
            <td class="hide-sm" style="font-size:11.5px;color:var(--muted);white-space:nowrap">${last ? esc(D.md(last.date)) + ' ' + esc(last.scene) : '—'}</td>
            <td style="text-align:right"><button class="btn xs ghost" data-act="lit-stu" data-s="${s.id}">详情</button></td>
          </tr>`;
        }).join('') : `<tr><td colspan="7" class="tbl-empty">这个班还没有学生</td></tr>`}
        </tbody>
      </table>
    </div>
    ${cite('义务教育科学课程标准（2022 年版）核心素养：科学观念、科学思维、探究实践、态度责任。星级对应：4 优秀、3 良好、2 合格、1 待努力。')}
  </div>`;
}

function litRecord(){
  const list = Store.all('literacy').slice().sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1).slice(0, 60);
  const scene = S.q.litScene || '全部';
  const filtered = scene === '全部' ? list : list.filter(x => x.scene === scene);

  return `
  <div class="card">
    <div class="card-h"><div class="card-t">过程性评价记录 <small>最近 ${filtered.length} 条</small></div>
      <button class="btn sm primary" data-act="lit-add">+ 记录</button></div>
    <div class="toolbar">
      ${['全部', ...LIT_SCENES].map(s => `<button class="tab ${scene === s ? 'on' : ''}" data-act="lit-scene" data-f="${s}" style="font-size:12px">${s}</button>`).join('')}
    </div>
    <div class="stack" style="gap:0">
      ${filtered.length ? filtered.map(r => {
        const st = Q.student(r.studentId);
        const avg = Q.litAvg(r);
        return `<div class="row" style="align-items:flex-start">
          <div style="flex:0 0 44px;text-align:center;font-size:11px;color:var(--muted);line-height:1.35;padding-top:2px">
            <b style="display:block;color:var(--ink-2);font-size:13px">${esc(D.md(r.date).split('/')[1])}</b>${esc(D.md(r.date).split('/')[0])}月
          </div>
          <div class="row-main">
            <div class="row-t" style="font-size:13.5px">
              <b>${esc(st ? st.name : '（已删除）')}</b>
              <span style="color:var(--muted);font-weight:400;font-size:11.5px">· ${esc(st ? st.classId : '')}</span>
            </div>
            <div class="row-s" style="margin-top:4px">
              ${tag(r.scene || '课堂观察', 'p')}${levelTag(r.level)}
              ${DIMS.map(d => `<span style="font-size:11px;color:var(--muted)">${esc(d.t.slice(2))}${esc(String((r.dims || {})[d.k] || '-'))}</span>`).join('')}
            </div>
            ${r.note ? `<div style="font-size:12.5px;color:var(--ink-2);line-height:1.55;margin-top:5px">${esc(r.note)}</div>` : ''}
          </div>
          <div class="row-acts">
            <button class="btn xs ghost" data-act="lit-edit" data-id="${r.id}">改</button>
          </div>
        </div>`;
      }).join('') : emptyBox('还没有记录', '建议每节课末用 1 分钟记 2—3 个典型表现，比期末凭印象写评语准得多')}
    </div>
  </div>`;
}

/* ==========================================================
   专业成长
   ========================================================== */
Views.pro = () => {
  const st = Q.proStat();
  const type = S.q.proType || '全部';
  const list = Store.all('pro').slice()
    .filter(p => type === '全部' || p.type === type)
    .sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);
  const refl = Store.all('reflections').slice().sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);

  return `
  <div class="page-head">
    <div><h1 class="page-title">专业成长</h1>
      <div class="page-sub">听课、公开课、培训、课题与教学反思；写总结时不用再翻笔记本</div></div>
    <div class="head-acts">
      <button class="btn" data-act="pro-summary">生成学期小结</button>
      <button class="btn primary" data-act="pro-add">+ 新增记录</button>
    </div>
  </div>

  <div class="grid g4 keep">
    ${statCard('听课', st.listen, '节')}
    ${statCard('培训学时', st.hours, '学时')}
    ${statCard('公开课', st.open, '节')}
    ${statCard('课题 / 论文', st.topic + ' / ' + st.paper, '项')}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">成长记录 <small>${list.length} 条</small></div>
      <button class="btn sm ghost" data-act="pro-add">+ 新增</button></div>
    <div class="toolbar">
      ${['全部', ...PRO_TYPES].map(t => `<button class="tab ${type === t ? 'on' : ''}" data-act="pro-filter" data-f="${t}" style="font-size:12px">${t}</button>`).join('')}
    </div>
    <div class="stack" style="gap:0">
      ${list.length ? list.map(p => `<div class="row">
        <div style="flex:0 0 50px;text-align:center;font-size:11px;color:var(--muted);line-height:1.35">
          <b style="display:block;color:var(--ink-2);font-size:13px">${esc(D.md(p.date).split('/')[1])}</b>${esc(D.md(p.date).split('/')[0])}月
        </div>
        <div class="row-main">
          <div class="row-t" style="font-size:13.5px">${esc(p.title)}</div>
          <div class="row-s">
            ${tag(p.type, p.type === '公开课' ? 'g' : p.type === '培训' ? 'p' : p.type === '课题' ? 'a' : '')}
            ${p.org ? `<span>${esc(p.org)}</span>` : ''}
            ${p.hours ? `<span>${p.hours} 学时</span>` : ''}
            ${p.role ? `<span>${esc(p.role)}</span>` : ''}
          </div>
          ${p.note ? `<div style="font-size:12px;color:var(--muted);margin-top:3px">${esc(p.note)}</div>` : ''}
        </div>
        <div class="row-acts"><button class="btn xs ghost" data-act="pro-edit" data-id="${p.id}">改</button></div>
      </div>`).join('') : emptyBox('暂无记录')}
    </div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">教学反思 <small>${refl.length} 条</small></div>
      <button class="btn sm ghost" data-act="refl-add">+ 写一条</button></div>
    <div class="stack" style="gap:11px">
      ${refl.length ? refl.map(r => `<div class="refl">
        <div class="refl-h"><b>${esc(r.lesson)}</b><span>${esc(D.md(r.date))} · ${esc(D.ago(r.date))}</span></div>
        <div class="refl-b">
          <div><span class="lbl">现象</span>${esc(r.what)}</div>
          <div><span class="lbl">归因</span>${esc(r.why)}</div>
          <div><span class="lbl">下次</span>${esc(r.next)}</div>
        </div>
        <div style="margin-top:7px;display:flex;gap:6px"><button class="btn xs ghost" data-act="refl-edit" data-id="${r.id}">编辑</button></div>
      </div>`).join('') : emptyBox('还没有反思记录', '一条好的反思只有三句话：发生了什么、为什么、下次怎么做')}
    </div>
    <div class="note" style="margin-top:12px">
      反思写「现象—归因—下次」三段，比写感想有用。<b>下次</b>那一句要具体到动作（站哪儿、先说什么、发什么材料），否则下学期还会踩同一个坑。
    </div>
  </div>`;
};

/* ==========================================================
   动作：实验
   ========================================================== */
const expFields = () => [
  { k: 'name', label: '实验名称', req: true, span: true, ph: '例如：加快溶解的方法' },
  { k: 'classId', label: '班级', type: 'select', options: Store.db.settings.classes },
  { k: 'type', label: '实验类型', type: 'select', options: EXP_TYPES },
  { k: 'unit', label: '单元 / 课题', ph: '第一单元 水' },
  { k: 'date', label: '上课日期', type: 'date' },
  { k: 'status', label: '开出状态', type: 'select', options: EXP_STATUS },
  { k: 'groups', label: '分组数', type: 'number', ph: '分组实验填组数' },
  { k: 'equip', label: '器材清单', type: 'textarea', span: true, ph: '烧杯 ×10、食盐、搅拌棒…' },
  { k: 'safety', label: '安全提示', type: 'textarea', span: true, ph: '明火操作、玻璃器皿、热水分发等' },
  { k: 'required', label: '必做实验（基本目录）', type: 'checkbox', span: true },
  { k: 'note', label: '备注', type: 'textarea', span: true }
];
Actions['exp-add'] = () => {
  formModal({
    title: '登记实验', fields: expFields(), wide: true,
    values: { classId: Store.db.settings.classes[0], type: '分组实验', status: '待开展', date: D.ts(), required: true, groups: 10 },
    onSave: v => { Store.add('experiments', Object.assign({ grade: gradeName(v.classId), prepared: false }, v)); toast('已登记实验'); }
  });
};
Actions['exp-edit'] = ds => {
  const e = Store.get('experiments', ds.id); if(!e) return;
  formModal({
    title: '编辑实验', fields: expFields(), values: e, wide: true,
    extra: `<button type="button" class="btn sm danger" data-act="exp-del" data-id="${e.id}">删除这条</button>`,
    onSave: v => { Store.update('experiments', e.id, Object.assign({ grade: gradeName(v.classId) }, v)); toast('已保存'); }
  });
};
Actions['exp-del'] = ds => {
  if(confirmDo('删除这条实验记录？台账会少一条，期末统计会变。')) { Store.remove('experiments', ds.id); closeModal(); toast('已删除'); }
};
Actions['exp-cycle'] = ds => {
  const e = Store.get('experiments', ds.id); if(!e) return;
  const i = EXP_STATUS.indexOf(e.status);
  e.status = EXP_STATUS[(i + 1) % EXP_STATUS.length];
  if(e.status !== '待开展') e.prepared = true;
  Store.save();
  toast(`已标记「${e.status}」`);
};
Actions['exp-prep'] = ds => {
  const e = Store.get('experiments', ds.id); if(!e) return;
  e.prepared = !e.prepared;
  Store.save();
};
Actions['exp-filter'] = (ds, el) => {
  if(ds.k === 'status') S.q.expStatus = ds.f;
  else {
    const v = el.tagName === 'SELECT' ? el.value : ds.f;
    S.q.expCls = v;
  }
  App.render();
};

/* ==========================================================
   动作：跨学科主题
   ========================================================== */
const projFields = () => [
  { k: 'title', label: '主题名称', req: true, span: true, ph: '例如：校园里的秋天' },
  { k: 'grades', label: '涉及年级', ph: '一年级' },
  { k: 'subjects', label: '涉及学科', ph: '科学 + 语文 + 美术' },
  { k: 'periods', label: '课时数', type: 'number' },
  { k: 'status', label: '进度', type: 'select', options: ['设计中', '实施中', '已完成'] },
  { k: 'start', label: '开始', type: 'date' },
  { k: 'end', label: '结束', type: 'date' },
  { k: 'note', label: '驱动问题', type: 'textarea', span: true, ph: '用一个学生能听懂的问题把整件事串起来' },
  { k: 'outcome', label: '预期成果', type: 'textarea', span: true, ph: '观察册、模型、设计图、展示…' }
];
Actions['proj-add'] = () => {
  formModal({
    title: '设计跨学科主题学习', fields: projFields(), wide: true,
    values: { status: '设计中', periods: 6, grades: '', subjects: '科学 + ' },
    onSave: v => { Store.add('projects', v); toast('已添加主题'); }
  });
};
Actions['proj-edit'] = ds => {
  const p = Store.get('projects', ds.id); if(!p) return;
  formModal({
    title: '编辑主题学习', fields: projFields(), values: p, wide: true,
    extra: `<button type="button" class="btn sm danger" data-act="proj-del" data-id="${p.id}">删除</button>`,
    onSave: v => { Store.update('projects', p.id, v); toast('已保存'); }
  });
};
Actions['proj-del'] = ds => {
  if(confirmDo('删除这个主题学习？相关课时统计会变。')) { Store.remove('projects', ds.id); closeModal(); toast('已删除'); }
};
Actions['proj-cycle'] = ds => {
  const p = Store.get('projects', ds.id); if(!p) return;
  const S2 = ['设计中', '实施中', '已完成'];
  p.status = S2[(S2.indexOf(p.status) + 1) % 3];
  Store.save(); toast(`已标记「${p.status}」`);
};

/* ==========================================================
   动作：素养评价
   ========================================================== */
Actions['lit-pick-cls'] = (ds, el) => { S.q.litCls = el.value; App.render(); };
Actions['lit-scene'] = ds => { S.q.litScene = ds.f; App.render(); };
Actions['lit-star'] = ds => {
  const v = Number(ds.v);
  let recs = Q.litOf(ds.s);
  let rec = recs[recs.length - 1];
  if(!rec){
    rec = Store.add('literacy', { studentId: ds.s, date: D.ts(), scene: '课堂观察', dims: { a: 2, b: 2, c: 2, d: 2 }, level: '合格', note: '' });
  }
  rec.dims = Object.assign({ a: 2, b: 2, c: 2, d: 2 }, rec.dims || {});
  rec.dims[ds.k] = v;
  rec.level = starName(Q.litAvg(rec));
  Store.save();
};
Actions['lit-stu'] = ds => {
  const st = Q.student(ds.s); if(!st) return;
  const recs = Q.litOf(ds.s).slice().reverse();
  const dims = Q.litDims(ds.s);
  textModal({
    title: `${st.name} · ${st.classId} 素养记录`,
    wide: true,
    html: `${dims ? `<div style="text-align:center">${radarChart({ axes: DIMS, series: [{ name: '最近一次', color: '#4E8C7A', values: dims }], max: 4, size: 260 })}</div>` : ''}
      ${recs.length ? `<div class="stack" style="gap:0;margin-top:10px">${recs.map(r => `
        <div class="row" style="align-items:flex-start">
          <div style="flex:0 0 44px;font-size:11px;color:var(--muted);padding-top:2px">${esc(D.md(r.date))}</div>
          <div class="row-main">
            <div class="row-s" style="margin-top:0">${tag(r.scene || '', 'p')}${levelTag(r.level)}
              ${DIMS.map(d => `<span style="font-size:11px;color:var(--muted)">${esc(d.t.slice(2))}${esc(String((r.dims || {})[d.k] || '-'))}</span>`).join('')}</div>
            ${r.note ? `<div style="font-size:12.5px;color:var(--ink-2);margin-top:4px;line-height:1.55">${esc(r.note)}</div>` : ''}
          </div>
          <button class="btn xs ghost" data-act="lit-edit" data-id="${r.id}">改</button>
        </div>`).join('')}</div>` : emptyBox('还没有记录')}`,
  });
};
const litFields = () => [
  { k: 'studentId', label: '学生', type: 'select', options: stuOptions(), req: true },
  { k: 'date', label: '日期', type: 'date' },
  { k: 'scene', label: '评价情境', type: 'select', options: LIT_SCENES },
  { k: 'a', label: '科学观念（1—4 星）', type: 'select', options: [1, 2, 3, 4].map(v => ({ v, t: `${v} 星 · ${STAR_NAME[v]}` })) },
  { k: 'b', label: '科学思维（1—4 星）', type: 'select', options: [1, 2, 3, 4].map(v => ({ v, t: `${v} 星 · ${STAR_NAME[v]}` })) },
  { k: 'c', label: '探究实践（1—4 星）', type: 'select', options: [1, 2, 3, 4].map(v => ({ v, t: `${v} 星 · ${STAR_NAME[v]}` })) },
  { k: 'd', label: '态度责任（1—4 星）', type: 'select', options: [1, 2, 3, 4].map(v => ({ v, t: `${v} 星 · ${STAR_NAME[v]}` })) },
  { k: 'note', label: '具体表现（写事实，不写评价词）', type: 'textarea', span: true, ph: '例如：能自己想到用扇闻法，但说不清为什么不能直接闻' }
];
function litSave(v, id){
  const dims = { a: Number(v.a) || 2, b: Number(v.b) || 2, c: Number(v.c) || 2, d: Number(v.d) || 2 };
  const level = starName(DIMS.reduce((n, d) => n + dims[d.k], 0) / DIMS.length);
  const patch = { studentId: v.studentId, date: v.date, scene: v.scene, dims, level, note: v.note };
  if(id) Store.update('literacy', id, patch);
  else Store.add('literacy', patch);
}
Actions['lit-add'] = ds => {
  const cls = ds && ds.cls ? ds.cls : (S.q.litCls || Store.db.settings.classes[0]);
  const first = Q.roster(cls)[0];
  formModal({
    title: '记录一次素养表现', fields: litFields(), wide: true,
    values: { studentId: first ? first.id : '', date: D.ts(), scene: '课堂观察', a: 3, b: 3, c: 3, d: 3 },
    submitText: '保存记录',
    onSave: v => { litSave(v); toast('已记录'); }
  });
};
Actions['lit-edit'] = ds => {
  const r = Store.get('literacy', ds.id); if(!r) return;
  const d = r.dims || {};
  formModal({
    title: '修改评价记录', fields: litFields(),
    values: Object.assign({}, r, { a: d.a, b: d.b, c: d.c, d: d.d }), wide: true,
    extra: `<button type="button" class="btn sm danger" data-act="lit-del" data-id="${r.id}">删除</button>`,
    onSave: v => { litSave(v, r.id); toast('已保存'); }
  });
};
Actions['lit-del'] = ds => {
  if(confirmDo('删除这条评价记录？')) { Store.remove('literacy', ds.id); closeModal(); toast('已删除'); }
};

/* ==========================================================
   动作：专业成长
   ========================================================== */
const proFields = () => [
  { k: 'type', label: '类型', type: 'select', options: PRO_TYPES },
  { k: 'title', label: '名称', req: true, span: true, ph: '课题名、课程名、公开课课题…' },
  { k: 'date', label: '日期', type: 'date' },
  { k: 'org', label: '组织单位', ph: '区教师发展中心' },
  { k: 'hours', label: '学时', type: 'number' },
  { k: 'role', label: '角色', ph: '执教 / 学习者 / 主持 / 独著' },
  { k: 'note', label: '备注', type: 'textarea', span: true }
];
Actions['pro-add'] = () => {
  formModal({
    title: '新增专业成长记录', fields: proFields(), wide: true,
    values: { type: '听课', date: D.ts(), role: '学习者' },
    onSave: v => { Store.add('pro', v); toast('已添加'); }
  });
};
Actions['pro-edit'] = ds => {
  const p = Store.get('pro', ds.id); if(!p) return;
  formModal({
    title: '编辑记录', fields: proFields(), values: p, wide: true,
    extra: `<button type="button" class="btn sm danger" data-act="pro-del" data-id="${p.id}">删除</button>`,
    onSave: v => { Store.update('pro', p.id, v); toast('已保存'); }
  });
};
Actions['pro-del'] = ds => {
  if(confirmDo('删除这条记录？')) { Store.remove('pro', ds.id); closeModal(); toast('已删除'); }
};
Actions['pro-filter'] = ds => { S.q.proType = ds.f; App.render(); };

const reflFields = () => [
  { k: 'lesson', label: '课题', req: true, span: true },
  { k: 'date', label: '日期', type: 'date' },
  { k: 'what', label: '现象（发生了什么，写事实）', type: 'textarea', span: true },
  { k: 'why', label: '归因（我认为为什么）', type: 'textarea', span: true },
  { k: 'next', label: '下次怎么做（具体到动作）', type: 'textarea', span: true }
];
Actions['refl-add'] = () => {
  formModal({
    title: '写一条教学反思', fields: reflFields(), wide: true, values: { date: D.ts() },
    onSave: v => { Store.add('reflections', v); toast('已记录'); }
  });
};
Actions['refl-edit'] = ds => {
  const r = Store.get('reflections', ds.id); if(!r) return;
  formModal({
    title: '编辑反思', fields: reflFields(), values: r, wide: true,
    extra: `<button type="button" class="btn sm danger" data-act="refl-del" data-id="${r.id}">删除</button>`,
    onSave: v => { Store.update('reflections', r.id, v); toast('已保存'); }
  });
};
Actions['refl-del'] = ds => {
  if(confirmDo('删除这条反思？')) { Store.remove('reflections', ds.id); closeModal(); toast('已删除'); }
};

/* 学期专业发展小结（自动生成，可复制） */
Actions['pro-summary'] = () => {
  const st = Q.proStat();
  const s = Store.db.settings;
  const exp = Q.expStat();
  const lit = Q.litClassAvg('');
  const refl = Store.all('reflections').length;
  const projs = Store.all('projects');
  const tp = termPeriods();
  const projPeriods = projs.reduce((n, p) => n + (Number(p.periods) || 0), 0);
  const lowGradeN = Store.all('students').filter(x => isLevelGrade(x.classId)).length;

  const txt = [
    `${s.term}　个人专业发展小结`,
    `${s.school}　${s.teacher}　任教学科：${s.subject}　任教班级：${s.classes.join('、')}`,
    '',
    '一、教学工作量',
    `本学期承担 ${s.classes.length} 个班科学教学，周课时 ${tp.week} 节，累计约 ${tp.term} 课时；其中一、二年级 ${lowGradeN} 人按课标以过程性评价为主，不做纸笔考试。`,
    '',
    '二、实验教学',
    `登记在册实验 ${exp.total} 项，已开出 ${exp.done} 项，开出率 ${exp.rate}%；其中基本目录必做实验 ${exp.reqDone}/${exp.reqTotal} 项（${exp.reqRate}%）。分组实验累计 ${exp.groups} 组次。全部实验均做安全提示，未发生实验安全事故。`,
    '',
    '三、核心素养评价',
    lit ? `按科学观念、科学思维、探究实践、态度责任四个维度对学生进行星级记录，覆盖 ${lit.n} 条过程性记录。四维均分：科学观念 ${lit.a}、科学思维 ${lit.b}、探究实践 ${lit.c}、态度责任 ${lit.d}（满分 4 星）。` : '本学期已启动四维素养的过程性记录。',
    '',
    '四、跨学科主题学习',
    `设计并实施跨学科主题 ${projs.length} 个，累计 ${projPeriods} 课时，占学期科学课时的 ${tp.term ? Math.round(projPeriods / tp.term * 1000) / 10 : 0}%${projPeriods >= Math.ceil(tp.term * 0.1) ? '，达到课标 10% 的要求' : `（课标要求不少于 10%，约 ${Math.ceil(tp.term * 0.1)} 课时）`}。`,
    '',
    '五、教研与专业发展',
    `听课 ${st.listen} 节，执教公开课 ${st.open} 节，参加培训 ${st.train} 次共 ${st.hours} 学时，主持或参与课题 ${st.topic} 项，撰写论文 ${st.paper} 篇。撰写教学反思 ${refl} 条。`,
    '',
    '六、下学期打算',
    `1. 把四维素养记录从“抽查”改为“每单元全覆盖”，为期末评语提供依据。`,
    `2. 补齐实验台账中尚未开出的项目，重点解决器材与课时冲突。`,
    `3. 延续跨学科主题学习，形成一套可复用的低年级任务单。`
  ].join('\n');

  openModal(`<div class="modal-head"><h3>学期专业发展小结</h3><button class="x" data-act="close-modal">×</button></div>
    <div class="stack">
      <textarea id="sum-txt" style="min-height:320px;font-size:13px;line-height:1.8;font-family:inherit">${esc(txt)}</textarea>
      <div class="note">内容由工作台按已录入的数据自动生成。请核对数字后，把“下学期打算”改成你自己的真实想法——这一部分最容易被看出是不是套模板。</div>
    </div>
    <div class="modal-foot">
      <button class="btn" data-act="copy-sum">复制全文</button>
      <button class="btn primary" data-act="close-modal">关闭</button>
    </div>`, true);
};
Actions['copy-sum'] = () => {
  const ta = $('#sum-txt'); if(!ta) return;
  ta.select();
  try {
    if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value);
    else document.execCommand('copy');
    toast('已复制，可粘贴到 Word');
  } catch(e){ toast('复制失败，请手动全选复制'); }
};
