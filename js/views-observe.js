/* ==========================================================
   views-observe.js · 听评课
   一句话定位：听课不再只用一本纸本子 —— 有量表、有分数、有改进跟进。
   ========================================================== */

/* ---------- 量表库（三套，覆盖三类课） ---------- */
const OBS_SCALES = {
  inquiry: {
    n: '科学探究课观察量表', hint: '看学生有没有真动手、真思考，而不是看老师讲得顺不顺',
    dims: [
      { k: 's1', t: '情境与问题', d: '是否从真实现象出发，学生自己提出可探究的问题' },
      { k: 's2', t: '探究设计', d: '学生是否参与设计步骤、选择方法，而不是照单执行' },
      { k: 's3', t: '材料与操作', d: '材料够不够、好不好用，人人有动手机会' },
      { k: 's4', t: '证据与记录', d: '有没有留下可回看的观察记录、数据或作品' },
      { k: 's5', t: '交流与表达', d: '学生能否用自己的话说清发现，同伴间有真实质疑' },
      { k: 's6', t: '目标达成', d: '本节课的核心概念是否落地，多数学生是否达成' }
    ]
  },
  lecture: {
    n: '常规讲授课观察量表', hint: '看结构、看节奏、看有没有把话说到学生心里',
    dims: [
      { k: 'l1', t: '目标清晰', d: '开课时学生知道这节课要学什么、学到什么程度' },
      { k: 'l2', t: '内容结构', d: '环节之间有没有逻辑推进，重点是否突出' },
      { k: 'l3', t: '讲练结合', d: '讲多久、练多久，练的题是否对准本课重点' },
      { k: 'l4', t: '关注差异', d: '是否照顾到学困生与学优生，提问有没有分层' },
      { k: 'l5', t: '课堂管理', d: '秩序、节奏、突发情况的处理' }
    ]
  },
  lab: {
    n: '实验操作课观察量表', hint: '先看安全，再看人人动手，最后看有没有记录',
    dims: [
      { k: 'e1', t: '安全规范', d: '风险点是否提前讲清，防护与应急处置是否到位' },
      { k: 'e2', t: '分组组织', d: '组额是否合理，是否有角色分工（操作/记录/汇报）' },
      { k: 'e3', t: '操作指导', d: '关键动作是否示范到位，巡视是否覆盖到每组' },
      { k: 'e4', t: '记录指导', d: '记录单是否当堂完成，数据是否可追溯' },
      { k: 'e5', t: '器材管理', d: '领用、归还、损耗与清点是否有闭环' }
    ]
  }
};

function obsScale(key){ return OBS_SCALES[key] || OBS_SCALES.inquiry; }

function obsTotal(rec){
  const sc = obsScale(rec.scale);
  const vals = sc.dims.map(d => Number(rec.scores && rec.scores[d.k]) || 0);
  const sum = vals.reduce((a, b) => a + b, 0);
  return Math.round(sum / (sc.dims.length * 5) * 100);
}
function obsLevel(t){
  return t >= 90 ? '优秀' : t >= 80 ? '良好' : t >= 70 ? '合格' : '待改进';
}
function obsTone(t){
  return t >= 90 ? 'g' : t >= 80 ? '' : t >= 70 ? 'w' : 'd';
}
function obsAvg(){
  const list = Store.all('observe');
  if(!list.length) return 0;
  return Math.round(list.reduce((n, r) => n + obsTotal(r), 0) / list.length * 10) / 10;
}

/* ---------- 页面 ---------- */
Views.observe = () => {
  const all = Store.all('observe').slice().sort((a, b) => (a.date || '') < (b.date || '') ? 1 : -1);
  const byScale = Object.keys(OBS_SCALES).map(k => ({ k, n: OBS_SCALES[k].n, c: all.filter(r => (r.scale || 'inquiry') === k).length }));
  const subj = [...new Set(all.map(r => r.subject).filter(Boolean))];

  return `
  <div class="page-head">
    <div>
      <h1 class="page-title">听评课</h1>
      <div class="page-sub">${all.length} 节听课记录 · 平均 ${obsAvg()} 分 · 覆盖 ${subj.length} 个学科 · 量表 3 套</div>
    </div>
    <div class="page-actions">
      <button class="btn sm" data-act="observe-scale-lib">量表说明</button>
      <button class="btn sm primary" data-act="observe-new">+ 记一节听课</button>
    </div>
  </div>

  <div class="grid g4" style="margin-bottom:14px">
    ${statCard('听课节数', all.length, '节')}
    ${statCard('平均得分', obsAvg(), '分')}
    ${statCard('优秀课', all.filter(r => obsTotal(r) >= 90).length, '节')}
    ${statCard('待跟进', all.filter(r => r.follow && !r.followDone).length, '项')}
  </div>

  <div class="card">
    <div class="card-h">
      <div class="card-t">听课记录 <small>共 ${all.length} 条</small></div>
      <div class="search" style="max-width:220px">${icon('search')}<input placeholder="搜授课人、课题、意见…" data-filter="#obs-list"></div>
    </div>
    ${all.length ? `<div class="rows" id="obs-list">${all.map(r => {
      const t = obsTotal(r), sc = obsScale(r.scale);
      return `<div class="row" data-act="observe-open" data-id="${r.id}" data-name="${esc([r.teacher, r.topic, r.classId, r.light, r.advice, r.subject].join(' '))}" style="cursor:pointer">
        <div class="row-main">
          <div class="row-t">${esc(r.topic)} ${tag(obsLevel(t), obsTone(t))} ${r.follow && !r.followDone ? tag('待跟进', 'w') : ''}</div>
          <div class="row-s">${esc(r.date)} · ${esc(r.classId)} · 授课 ${esc(r.teacher)} · ${esc(sc.n.replace('观察量表', ''))} · <b>${t}</b> 分</div>
          ${r.light ? `<div style="font-size:12.5px;color:var(--ink-2);margin-top:3px">亮点：${esc(r.light)}</div>` : ''}
        </div>
        <div class="row-act">
          <button class="btn xs" data-act="observe-open" data-id="${r.id}">查看</button>
          <button class="btn xs ghost" data-act="observe-edit" data-id="${r.id}">编辑</button>
        </div>
      </div>`;
    }).join('')}</div>` : emptyBox('还没有听课记录。点右上角「+ 记一节听课」，选一套量表，5 分钟填完')}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">量表使用情况</div></div>
    <div class="grid g3">
      ${byScale.map(b => `<div>
        <div style="font-size:13px;font-weight:600;margin-bottom:4px">${esc(b.n)}</div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:6px">${esc(OBS_SCALES[b.k].hint)}</div>
        ${progLine(b.c ? Math.round(b.c / Math.max(1, all.length) * 100) : 0)}
        <div style="font-size:11.5px;color:var(--muted);margin-top:3px">已用 ${b.c} 次 · ${OBS_SCALES[b.k].dims.length} 个维度</div>
      </div>`).join('')}
    </div>
  </div>

  <div class="note" style="margin-top:14px">
    用法建议：一学期每位老师至少被听 1 节、听别人 2 节。量表打分不是给老师排队，是给「下次改哪一处」提供依据 ——
    所以每节课都必须写一条「改进建议」，否则分数没有意义。
  </div>`;
};

/* ---------- 新建 / 编辑 ---------- */
function observeForm(rec){
  const isEdit = !!rec;
  const base = rec || { date: D.ts(), scale: 'inquiry', classId: (Store.db.settings.classes || [''])[0], teacher: '', topic: '', subject: Store.db.settings.subject || '科学' };

  const scaleOpts = Object.keys(OBS_SCALES).map(k => ({ v: k, t: OBS_SCALES[k].n }));
  const fields = [
    { k: 'date', label: '听课日期', type: 'date', req: true },
    { k: 'scale', label: '使用量表', type: 'select', options: scaleOpts },
    { k: 'teacher', label: '授课教师', req: true, ph: '例如：李老师' },
    { k: 'classId', label: '班级', type: 'select', options: (Store.db.settings.classes || []).map(c => ({ v: c, t: c })) },
    { k: 'subject', label: '学科', ph: '科学' },
    { k: 'topic', label: '课题', req: true, span: true, ph: '例如：《观察一棵植物》第一课时' }
  ];

  const sc = obsScale(base.scale);
  const dimFields = sc.dims.map(d => ({
    k: 'd_' + d.k, label: d.t + '（1-5 分）', type: 'select',
    options: [1, 2, 3, 4, 5].map(n => ({ v: n, t: n + ' 分' })),
    value: (base.scores && base.scores[d.k]) || 4
  }));

  formModal({
    title: isEdit ? '编辑听课记录' : '记一节听课',
    wide: true,
    fields: fields.concat(dimFields).concat([
      { k: 'light', label: '课堂亮点（写具体动作，不写形容词）', type: 'textarea', span: true, ph: '例如：学生自己发现「杯壁上的水珠不是漏出来的」，老师没有直接给答案，而是让孩子摸杯壁对比。' },
      { k: 'advice', label: '改进建议（一条就够，要可执行）', type: 'textarea', span: true, ph: '例如：分组实验时先发记录单再发材料，避免孩子一拿到器材就玩。' },
      { k: 'follow', label: '下次跟进时间（可留空）', type: 'date' },
      { k: 'followDone', label: '已跟进', type: 'checkbox' }
    ]),
    values: Object.assign({}, base, { followDone: base.followDone }),
    onSave(v){
      const scores = {};
      sc.dims.forEach(d => { scores[d.k] = Number(v['d_' + d.k]) || 0; });
      const payload = {
        date: v.date, scale: v.scale, teacher: v.teacher, classId: v.classId,
        subject: v.subject, topic: v.topic, scores,
        light: v.light, advice: v.advice, follow: v.follow || '', followDone: !!v.followDone
      };
      if(isEdit) Store.update('observe', rec.id, payload);
      else Store.add('observe', Object.assign({}, payload, { at: D.ts() }));
    }
  });
}

Actions['observe-new'] = () => {
  if(!canWrite()) return toast('访客视角只能看，切回管理员再操作');
  observeForm(null);
};
Actions['observe-edit'] = ds => {
  if(!canWrite()) return toast('访客视角只能看');
  const r = Store.get('observe', ds.id);
  if(r) observeForm(r);
};
Actions['observe-del'] = ds => {
  if(!canWrite()) return toast('访客视角只能看');
  if(!confirmDo('删除这条听课记录？（可在校务管理回收站恢复）')) return;
  Store.remove('observe', ds.id);
  closeModal();
  toast('已删除，可在回收站恢复');
};

/* ---------- 详情 ---------- */
Actions['observe-open'] = ds => {
  const r = Store.get('observe', ds.id);
  if(!r) return;
  const sc = obsScale(r.scale);
  const t = obsTotal(r);
  const vals = sc.dims.map(d => Number(r.scores && r.scores[d.k]) || 0);
  const weak = sc.dims.map((d, i) => ({ t: d.t, v: vals[i] })).sort((a, b) => a.v - b.v)[0];

  textModal({
    title: '听课记录：' + r.topic, wide: true,
    html: `
      <div style="font-size:12.5px;color:var(--muted);margin-bottom:8px">
        ${esc(r.date)} · ${esc(r.classId)} · 授课 ${esc(r.teacher)} · ${esc(r.subject || '')} · 量表：${esc(sc.n)}
      </div>
      <div class="grid g2" style="align-items:start">
        <div>
          ${radarChart({ axes: sc.dims.map(d => ({ k: d.k, t: d.t })), series: [{ name: '本课得分', values: r.scores || {}, color: '#7FB3A0' }], max: 5, size: 300 })}
          <div style="text-align:center;font-size:13px;margin-top:-6px">
            总分 <b style="font-size:20px;color:var(--primary-d)">${t}</b> 分 ${tag(obsLevel(t), obsTone(t))}
          </div>
        </div>
        <div style="font-size:13px;line-height:1.8">
          ${sc.dims.map((d, i) => `<div style="margin-bottom:6px">
            <div style="display:flex;justify-content:space-between"><span>${esc(d.t)}</span><span>${vals[i]} / 5</span></div>
            ${progLine(vals[i] / 5 * 100)}
          </div>`).join('')}
        </div>
      </div>
      <div class="card tight" style="margin-top:10px">
        <div style="font-size:13px;line-height:1.8">
          <p><b>课堂亮点</b><br>${nl2br(r.light || '（未填写）')}</p>
          <p><b>改进建议</b><br>${nl2br(r.advice || '（未填写）')}</p>
          <p style="color:var(--muted);font-size:12px">
            最弱一项：<b>${esc(weak ? weak.t : '—')}</b>（${weak ? weak.v : 0}/5）。下次听课优先看这一项是否改善。
            ${r.follow ? `<br>约定跟进：${esc(r.follow)} ${r.followDone ? '（已跟进）' : '（未跟进）'}` : ''}
          </p>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
        <button class="btn sm" data-act="observe-print" data-id="${r.id}">打印/存 PDF</button>
        <button class="btn sm ghost" data-act="observe-edit" data-id="${r.id}">编辑</button>
        <button class="btn sm danger" data-act="observe-del" data-id="${r.id}">删除</button>
      </div>`
  });
};

/* 打印单页（新窗口，可直接 Ctrl+P 存 PDF） */
Actions['observe-print'] = ds => {
  const r = Store.get('observe', ds.id);
  if(!r) return;
  const sc = obsScale(r.scale);
  const t = obsTotal(r);
  const rows = sc.dims.map(d => {
    const v = Number(r.scores && r.scores[d.k]) || 0;
    return `<tr><td style="width:22%">${d.t}</td><td style="width:10%;text-align:center">${v}/5</td>
      <td style="color:#555">${d.d}</td></tr>`;
  }).join('');
  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>听课记录单</title>
  <style>
    body{font-family:"Microsoft YaHei",sans-serif;max-width:760px;margin:28px auto;color:#1c2b26;line-height:1.8}
    h1{font-size:20px;margin:0 0 4px} .meta{color:#666;font-size:13px;margin-bottom:14px}
    table{width:100%;border-collapse:collapse;font-size:13px}
    th,td{border:1px solid #cfd8d3;padding:7px 9px;text-align:left;vertical-align:top}
    th{background:#f2f6f4}
    .box{border:1px solid #cfd8d3;border-radius:6px;padding:10px 12px;margin-top:12px;font-size:13px}
    .foot{margin-top:18px;font-size:12px;color:#888;display:flex;justify-content:space-between}
    @media print{ body{margin:0} .noprint{display:none} }
  </style></head><body>
    <h1>课堂观察记录单</h1>
    <div class="meta">${esc(Store.db.settings.school || '')} · ${esc(r.subject || '')} · ${esc(sc.n)}</div>
    <table>
      <tr><th>授课教师</th><td>${esc(r.teacher)}</td><th>班级</th><td>${esc(r.classId)}</td></tr>
      <tr><th>课题</th><td colspan="3">${esc(r.topic)}</td></tr>
      <tr><th>听课日期</th><td>${esc(r.date)}</td><th>总分</th><td><b>${t} 分（${obsLevel(t)}）</b></td></tr>
    </table>
    <table style="margin-top:12px">
      <thead><tr><th>观察维度</th><th>得分</th><th>观察要点</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="box"><b>课堂亮点</b><br>${nl2br(r.light || '—')}</div>
    <div class="box"><b>改进建议</b><br>${nl2br(r.advice || '—')}</div>
    <div class="foot"><span>听课人：${esc(Store.db.settings.teacher || '')}</span><span>${esc(D.ts())}</span></div>
    <div class="noprint" style="margin-top:20px"><button onclick="window.print()" style="padding:8px 18px;font-size:14px;cursor:pointer">打印 / 另存为 PDF</button></div>
  </body></html>`;
  const w = window.open('', '_blank');
  if(!w) return toast('浏览器拦截了新窗口，请允许弹窗后重试');
  w.document.write(html); w.document.close();
};

/* ---------- 量表说明 ---------- */
Actions['observe-scale-lib'] = () => {
  textModal({
    title: '量表说明与打分口径', wide: true,
    html: `<div style="font-size:13px;line-height:1.85">
      <p style="color:var(--muted)">三套量表都按 1—5 分打，总分换算成百分制：<b>总分 = 各项之和 ÷ (项数×5) × 100</b>。
      5 分＝这一项做得完整且有亮点；4 分＝做到位；3 分＝基本做到但有明显缺口；2 分＝勉强；1 分＝基本没做。</p>
      ${Object.entries(OBS_SCALES).map(([k, s]) => `
        <div class="card tight" style="margin-top:10px">
          <div style="font-weight:600;margin-bottom:2px">${esc(s.n)}</div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:6px">${esc(s.hint)}</div>
          ${s.dims.map(d => `<div style="font-size:12.5px;margin-top:3px"><b>${esc(d.t)}</b> — <span style="color:var(--muted)">${esc(d.d)}</span></div>`).join('')}
        </div>`).join('')}
      <p style="color:var(--muted);font-size:12px;margin-top:10px">
        为什么用 1—5 而不是打分制百分制？维度少、判断快，听完课 5 分钟内能填完；分数只用于横向对照和自我追踪，不建议用于考核排名。
      </p>
    </div>`
  });
};

/* ---------- 首次种子：5 条听课示例（只补一次，不覆盖真实数据） ---------- */
function seedObserve(){
  const db = Store.db;
  if(!Array.isArray(db.observe)) db.observe = [];
  if(db.observe.length) return;
  if(!(db.settings && db.settings.seeded)) return;

  const t = D.ts();
  const rows = [
    { date: D.add(t, -6), classId: '三(1)班', teacher: '李老师', subject: '科学',
      topic: '《观察一棵植物》第一课时', scale: 'inquiry',
      scores: { s1: 5, s2: 4, s3: 5, s4: 4, s5: 4, s6: 4 },
      light: '开课没讲概念，直接搬了一盆蔫了的绿萝进来问「它怎么了」，全班 38 人举手。学生自己提出「是不是缺水」「是不是晒太少」，问题是从现象里长出来的。',
      advice: '观察记录单发得太晚，小组已经开始摸了才发下来，导致一半学生只画了叶子没写描述。下次先把记录单和材料一起摆上桌，让孩子「边看边记」。',
      follow: D.add(t, 7), followDone: false },

    { date: D.add(t, -11), classId: '一(2)班', teacher: '王老师', subject: '科学',
      topic: '《用感官观察一杯水》', scale: 'lab',
      scores: { e1: 5, e2: 4, e3: 4, e4: 3, e5: 4 },
      light: '「扇闻法」示范了三遍，还让一个学生上来做错一次再纠正，一年级孩子记得住。器材按组分盒，标签贴得清楚，收的时候没人拿错。',
      advice: '记录环节几乎没时间了，最后 3 分钟匆匆收场，好几张记录单是空的。建议把「尝」这一项直接删掉，省下的时间留给记录。',
      follow: D.add(t, 3), followDone: true },

    { date: D.add(t, -15), classId: '二(1)班', teacher: '张老师', subject: '科学',
      topic: '《材料的特点》', scale: 'lecture',
      scores: { l1: 4, l2: 4, l3: 3, l4: 3, l5: 4 },
      light: '板书结构清楚，四类材料用四种颜色写，学生一眼能看出对比关系。',
      advice: '讲授占了 28 分钟，学生动手只有 6 分钟，且只有前三排摸到了材料。建议切成「讲 10 分钟 + 摸 8 分钟 + 说 8 分钟」三段，材料每桌一盒。',
      follow: D.add(t, 10), followDone: false },

    { date: D.add(t, -19), classId: '三(1)班', teacher: '陈老师', subject: '科学',
      topic: '《我们来做「热气球」》', scale: 'inquiry',
      scores: { s1: 5, s2: 5, s3: 4, s4: 5, s5: 5, s6: 4 },
      light: '塑料袋升不起来的那一组，老师没有上手帮忙，而是问「你们觉得是哪里漏气」，孩子自己找到是袋口没粘牢。这个「忍住不帮」很关键。',
      advice: '安全提示只在开头说了一次，后面有学生拿打火机靠近纸袋，建议每组设一个「安全员」轮值，并把风险点写在黑板角落。',
      follow: '', followDone: false },

    { date: D.add(t, -24), classId: '二(2)班', teacher: '赵老师', subject: '科学',
      topic: '《神奇的纸》', scale: 'lecture',
      scores: { l1: 5, l2: 4, l3: 4, l4: 4, l5: 5 },
      light: '一上课就发了一张「今天要比什么」的小纸条，学生带着任务听，注意力明显不一样。',
      advice: '提问集中在举手的 8 个孩子身上，后排有 3 人全程没说话。建议用「抽签筒」随机点人，并把简单问题留给后排。',
      follow: '', followDone: false }
  ];

  db.observe = rows.map((r, i) => Object.assign({ id: 'obs' + (i + 1), at: r.date }, r));

  /* 审计日志补几条历史痕迹：让人第一次打开就看到"有留痕"这件事本身 */
  if(!Array.isArray(db.audit)) db.audit = [];
  const ago = h => new Date(Date.now() - h * 3600000).toISOString();
  const who = (db.settings.teacher || '我');
  [
    { h: 2, action: '导入', coll: 'observe', label: '初始化 ' + rows.length + ' 条听课示例' },
    { h: 26, action: '新增', coll: 'posts', label: '【第 14 周】科学组集体备课：低年级“观察与描述”专题' },
    { h: 30, action: '修改', coll: 'experiments', label: '开出一杯水 · 状态改为已完成（status、note）' },
    { h: 52, action: '新增', coll: 'literacy', label: '课堂观察 · 一年级 6 名学生四维打星' },
    { h: 76, action: '修改', coll: 'assignments', label: '科学单元练习（三） 批改进度更新（st）' },
    { h: 100, action: '删除', coll: 'todos', label: '已过期的重复待办' },
    { h: 124, action: '新增', coll: 'shares', label: '共享资源：低年级观察记录单模板' }
  ].forEach(a => db.audit.push({
    id: uid(), at: ago(a.h), action: a.action, coll: a.coll, id: '', label: a.label, who, role: 'admin'
  }));

  try { LS.setItem(KEY_DB, JSON.stringify(db)); } catch(e){}
}
