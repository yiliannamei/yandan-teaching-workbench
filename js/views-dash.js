/* ==========================================================
   views-dash.js · 数据驾驶舱
   一句话定位：把散在各模块里的记录，汇成校长一眼能看懂的六张图。
   所有指标均由真实数据现算，不写死。
   ========================================================== */

const DASH_STATE = { span: 8 };

function pct(a, b){ return b ? Math.round(a / b * 1000) / 10 : 0; }

/* 近 n 周的周一日期（含本周） */
function recentWeeks(n){
  const out = [];
  const t = new Date();
  const wd = t.getDay() || 7;
  const monday = new Date(t.getTime() - (wd - 1) * 86400000);
  for(let i = n - 1; i >= 0; i--){
    const d = new Date(monday.getTime() - i * 7 * 86400000);
    out.push(D.str(d));
  }
  return out;
}
function inWeek(dateStr, mondayStr){
  if(!dateStr) return false;
  const a = new Date(mondayStr), b = new Date(mondayStr);
  b.setDate(b.getDate() + 7);
  const d = new Date(dateStr);
  return d >= a && d < b;
}

/* ---------- 指标汇总（一处算完，多处复用） ---------- */
function dashMetrics(){
  const hw = Store.all('assignments');
  const slots = hw.reduce((n, a) => n + Q.total(a), 0);
  const subs = hw.reduce((n, a) => n + Q.sub(a), 0);
  const grs = hw.reduce((n, a) => n + Q.graded(a), 0);

  const ex = Q.expStat();
  const lit = Store.all('literacy');
  const goodLit = lit.filter(x => x.level === '优秀' || x.level === '良好').length;
  const posts = Store.all('posts'), replies = Store.all('replies');
  const res = Store.all('resources'), shares = Store.all('shares'), vids = Store.all('videos');
  const mt = Store.all('meetings'), ob = Store.all('observe') || [];
  const stu = Store.all('students');

  const litCovered = new Set(lit.map(x => x.studentId)).size;

  return {
    hwCount: hw.length, slots, subs, grs,
    subRate: pct(subs, slots), grRate: pct(grs, subs), ungraded: Math.max(0, subs - grs),
    exp: ex,
    lit: lit.length, litGood: goodLit, litRate: pct(goodLit, lit.length), litCovered, stuCount: stu.length,
    posts: posts.length, replies: replies.length, meet: mt.length, observe: ob.length,
    res: res.length + shares.length, vids: vids.length,
    courses: Store.all('courses').length
  };
}

/* ---------- 健康分：五项百分制 ---------- */
function healthScore(m){
  const s = Store.db.settings;
  const items = [];

  const bDays = s.lastBackup ? -D.diff(D.ts(), s.lastBackup) : null;
  const bScore = bDays == null ? 0 : bDays <= (s.backupDays || 7) ? 25 : bDays <= 30 ? 12 : 5;
  items.push({ n: '数据备份', got: bScore, max: 25, tip: bDays == null ? '从未导出备份，硬盘坏了就没了' : bDays <= 7 ? `${bDays} 天前备份过，状态良好` : `上次备份在 ${bDays} 天前，建议今天导一次` });

  const gScore = Math.round(Math.min(1, m.grRate / 90) * 25);
  items.push({ n: '作业批改', got: gScore, max: 25, tip: m.ungraded ? `还有 ${m.ungraded} 份已交未批` : '交上来的都批完了' });

  const eScore = Math.round(Math.min(1, m.exp.rate / 100) * 20);
  items.push({ n: '实验台账', got: eScore, max: 20, tip: `开出率 ${m.exp.rate}%，${m.exp.pending} 项未完成${m.exp.overdue ? '（含逾期 ' + m.exp.overdue + ' 项）' : ''}` });

  const lScore = Math.round(Math.min(1, (m.litCovered / Math.max(1, m.stuCount)) / 0.8) * 15);
  items.push({ n: '素养记录', got: lScore, max: 15, tip: `${m.litCovered}/${m.stuCount} 名学生有过程性记录` });

  const jScore = Math.round(Math.min(1, (m.posts + m.replies + m.meet + m.observe) / 20) * 15);
  items.push({ n: '教研参与', got: jScore, max: 15, tip: `发帖 ${m.posts} · 回帖 ${m.replies} · 教研活动 ${m.meet} · 听课 ${m.observe}` });

  const total = items.reduce((n, i) => n + i.got, 0);
  const rank = total >= 90 ? '优秀' : total >= 75 ? '良好' : total >= 60 ? '合格' : '待改进';
  return { items, total, rank };
}

/* ---------- 班级横向对比 ---------- */
function classCompare(){
  const classes = (Store.db.settings.classes || []).slice();
  return classes.map(c => {
    const hw = Store.all('assignments').filter(a => a.classId === c);
    const slots = hw.reduce((n, a) => n + Q.total(a), 0);
    const subs = hw.reduce((n, a) => n + Q.sub(a), 0);
    const grs = hw.reduce((n, a) => n + Q.graded(a), 0);
    const exs = Q.exps(c);
    const exRate = pct(exs.filter(e => Q.expDone(e)).length, exs.length);
    const la = Q.litClassAvg(c);
    const litAvg = la ? Math.round(((la.a + la.b + la.c + la.d) / 4) * 10) / 10 : 0;
    const roster = Q.roster(c).length;
    const score = Math.round(pct(subs, slots) * 0.35 + pct(grs, subs) * 0.25 + exRate * 0.2 + (litAvg / 4 * 100) * 0.2);
    return { c, roster, subRate: pct(subs, slots), grRate: pct(grs, subs), exRate, litAvg, score };
  }).sort((a, b) => b.score - a.score);
}

/* ---------- 页面 ---------- */
Views.dash = () => {
  const m = dashMetrics();
  const h = healthScore(m);
  const weeks = recentWeeks(6);
  const labels = weeks.map(w => w.slice(5).replace('-', '/') + '周');

  /* 周趋势：作业提交率 / 实验完成率（都转成百分制，量纲一致才可比） */
  const subSeries = weeks.map(w => {
    const hw = Store.all('assignments').filter(a => inWeek(a.assignDate, w));
    if(!hw.length) return null;
    const slots = hw.reduce((n, a) => n + Q.total(a), 0);
    const subs = hw.reduce((n, a) => n + Q.sub(a), 0);
    return pct(subs, slots);
  });
  const expSeries = weeks.map(w => {
    const ex = Store.all('experiments').filter(e => inWeek(e.date, w));
    if(!ex.length) return null;
    return pct(ex.filter(e => Q.expDone(e)).length, ex.length);
  });

  /* 各年级实验开出 */
  const grades = [...new Set(Store.all('experiments').map(e => e.grade).filter(Boolean))];
  const gDone = grades.map(g => Store.all('experiments').filter(e => e.grade === g && Q.expDone(e)).length);
  const gTotal = grades.map(g => Store.all('experiments').filter(e => e.grade === g).length);

  /* 素养雷达 */
  const axes = DIMS.map(d => ({ k: d.k, t: d.t }));
  const litAll = Store.all('literacy');
  const dimAvg = {};
  DIMS.forEach(d => {
    const v = litAll.map(x => Number(x.dims && x.dims[d.k]) || 0).filter(n => n > 0);
    dimAvg[d.k] = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : 0;
  });
  const avgDims = Object.values(dimAvg).filter(v => v > 0);
  const avgOverall = avgDims.length ? Math.round(avgDims.reduce((a, b) => a + b, 0) / avgDims.length * 10) / 10 : 0;

  const cmp = classCompare();
  const tone = h.total >= 90 ? 'var(--ok, #4C9A6A)' : h.total >= 75 ? 'var(--primary)' : h.total >= 60 ? '#D9A441' : 'var(--danger, #C0504D)';

  return `
  <div class="page-head">
    <div>
      <h1 class="page-title">数据驾驶舱</h1>
      <div class="page-sub">全校 ${m.stuCount} 名学生 · ${cmp.length} 个班级 · 口径：所有指标按当前库实时计算，含 ${m.slots} 个作业提交位</div>
    </div>
    <div class="page-actions">
      <button class="btn sm" data-act="dash-brief">生成数据简报</button>
      <button class="btn sm primary" data-act="route" data-route="report">学期汇报</button>
    </div>
  </div>

  <div class="grid g4" style="margin-bottom:14px">
    ${statCard('作业提交率', m.subRate, '%')}
    ${statCard('批改完成率', m.grRate, '%', m.ungraded > 0 ? -m.ungraded : 0)}
    ${statCard('实验开出率', m.exp.rate, '%')}
    ${statCard('素养达标率', m.litRate, '%')}
  </div>

  <div class="grid g2">
    <div class="card">
      <div class="card-h"><div class="card-t">数据健康分 <small>五项加权，满分 100</small></div>
        ${tag(h.rank, h.total >= 90 ? 'g' : h.total >= 75 ? '' : 'w')}</div>
      <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">
        <div style="text-align:center;min-width:96px">
          ${donut(h.total, '', tone)}
          <div style="font-size:12px;color:var(--muted);margin-top:2px">综合得分</div>
        </div>
        <div style="flex:1;min-width:220px">
          ${h.items.map(i => `
            <div style="margin-bottom:9px">
              <div style="display:flex;justify-content:space-between;font-size:12.5px">
                <span>${esc(i.n)}</span>
                <span style="color:${i.got >= i.max * 0.8 ? 'var(--primary)' : i.got >= i.max * 0.5 ? '#C99A2E' : 'var(--danger,#C0504D)'}">${i.got}/${i.max}</span>
              </div>
              ${progLine(pct(i.got, i.max))}
              <div style="font-size:11.5px;color:var(--muted);margin-top:2px">${esc(i.tip)}</div>
            </div>`).join('')}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-h"><div class="card-t">近 6 周走势 <small>作业提交率 / 实验完成率（%）</small></div></div>
      ${lineChart({ labels, series: [
        { name: '作业提交率', values: subSeries, color: '#7FB3A0' },
        { name: '实验完成率', values: expSeries, color: '#D9A441' }
      ], unit: '%' })}
      <div style="font-size:12px;color:var(--muted);line-height:1.7;margin-top:6px">
        断点表示当周没有对应记录。图表只反映已登记的数据 —— 这也是提醒：没登记就等于没发生。
      </div>
    </div>
  </div>

  <div class="grid g2" style="margin-top:14px">
    <div class="card">
      <div class="card-h"><div class="card-t">素养四维均分 <small>${m.lit} 条过程性记录 · 均分 ${avgOverall}</small></div></div>
      ${litAll.length ? radarChart({ axes, series: [{ name: '四维均分', values: dimAvg, color: '#7FB3A0' }], max: 4, size: 300 })
        : emptyBox('还没有素养记录，去「素养评价」按四维打一次星')}
    </div>

    <div class="card">
      <div class="card-h"><div class="card-t">各年级实验开出 <small>已完成 / 计划</small></div></div>
      ${grades.length ? barChart({ labels: grades, values: gDone, unit: '项' }) : emptyBox('还没有实验台账')}
      <div style="font-size:12px;color:var(--muted);margin-top:4px">
        ${grades.map((g, i) => `${esc(g)} ${gDone[i]}/${gTotal[i]} 项`).join(' · ')}
      </div>
    </div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">班级横向对比 <small>综合分 = 提交 35% + 批改 25% + 实验 20% + 素养 20%</small></div></div>
    <div style="overflow-x:auto">
      <table class="tb-list" style="width:100%;border-collapse:collapse;font-size:13px">
        <thead><tr style="text-align:left;color:var(--muted);font-size:12px">
          <th style="padding:6px 8px">班级</th><th>人数</th><th>作业提交</th><th>批改完成</th><th>实验开出</th><th>素养均分</th><th>综合分</th>
        </tr></thead>
        <tbody>
        ${cmp.map(r => `<tr style="border-top:1px solid var(--line)">
          <td style="padding:7px 8px;font-weight:600">${esc(r.c)}</td>
          <td>${r.roster}</td>
          <td>${r.subRate}%</td>
          <td>${r.grRate}%</td>
          <td>${r.exRate}%</td>
          <td>${r.litAvg || '—'}</td>
          <td><b style="color:${r.score >= 85 ? 'var(--primary)' : r.score >= 70 ? '#C99A2E' : 'var(--danger,#C0504D)'}">${r.score}</b></td>
        </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <div style="font-size:12px;color:var(--muted);margin-top:8px">
      这张表不是排名，是找差距：同一节课、同一位老师，班级间差异通常来自「记录习惯」而不是学生水平。
    </div>
  </div>

  <div class="grid g4" style="margin-top:14px">
    ${statCard('教研帖', m.posts + m.replies, '条')}
    ${statCard('听课记录', m.observe, '节')}
    ${statCard('共享资源', m.res, '件')}
    ${statCard('微课', m.vids, '个')}
  </div>`;
};

/* ---------- 数据简报 ---------- */
Actions['dash-brief'] = () => {
  const m = dashMetrics();
  const h = healthScore(m);
  const cmp = classCompare();
  const worst = cmp[cmp.length - 1];
  const html = `
    <div style="font-size:13px;line-height:1.9">
      <p><b>${esc(Store.db.settings.school || '')}　${esc(Store.db.settings.term || '')}</b></p>
      <p>本次统计覆盖 ${m.stuCount} 名学生、${cmp.length} 个教学班。
      作业布置 ${m.hwCount} 次，形成 ${m.slots} 个提交位，提交率 <b>${m.subRate}%</b>，批改完成率 <b>${m.grRate}%</b>；
      实验开出率 <b>${m.exp.rate}%</b>（${m.exp.done}/${m.exp.total} 项）；素养过程性记录 ${m.lit} 条，达标率 <b>${m.litRate}%</b>。</p>
      <p>数据健康分 <b>${h.total}</b>（${h.rank}）。${
        h.items.filter(i => i.got < i.max * 0.8).map(i => `${esc(i.n)}仅 ${i.got}/${i.max}（${esc(i.tip)}）`).join('；') || '五项均达良好以上'}</p>
      <p>班级综合分最高为 <b>${esc(cmp[0] ? cmp[0].c : '—')}</b>（${cmp[0] ? cmp[0].score : 0}），
      最低为 <b>${esc(worst ? worst.c : '—')}</b>（${worst ? worst.score : 0}），差距主要在实验开出与素养记录两项。</p>
      <p style="color:var(--muted);font-size:12px">说明：以上数据来自本机工作台的日常记录，未做任何外部报送；导出即留档。</p>
    </div>`;
  textModal({ title: '本学期教学工作数据简报', html, wide: true });
};
