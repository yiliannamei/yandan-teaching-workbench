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
  aiuEnsure();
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
  </div>
  ${aiDemoBarHtml()}
  ${aiUsageHtml()}`;
};

/* ---------- v29：AI 使用与成效（真实使用统计 / 50题离线规则自测 双口径分离） ---------- */
const AIU = window.AIU = { data: null, eval: null, demo: null, tasks: null, loading: false, loaded: false };
function aiuReq(path, opt){
  if(!window.Net || typeof Net.req !== 'function') return Promise.resolve(null);
  return Net.req(path, opt || { method: 'GET' }).catch(() => null);
}
function aiuEnsure(force){
  if(AIU.loading || (AIU.loaded && !force)) return Promise.resolve(AIU);
  AIU.loading = true;
  return Promise.all([
    aiuReq('ai/usage'),
    aiuReq('ai/eval'),
    aiuReq('demo/status'),
    aiuReq('tasks')
  ]).then(([u, e, d, t]) => {
    AIU.data = u && u.ok ? u : null;
    AIU.eval = e && e.ok ? e : null;
    AIU.demo = d && d.ok !== false ? d : null;
    AIU.tasks = t && t.ok && Array.isArray(t.list) ? t.list : null;
    AIU.loading = false;
    AIU.loaded = true;
    if(window.App && /^(dash|leaderdesk|adminhub|admin)$/.test(App.route)) App.render();
    return AIU;
  });
}
function aiuPct(x){ return Math.round((Number(x) || 0) * 100); }
function aiuIsAdmin(){
  if(!window.Net || !Net.me) return false;
  return typeof Net.isAdmin === 'function' ? !!Net.isAdmin() : Net.me.role === 'admin';
}
function aiuTaskStat(){
  const list = AIU.tasks || [];
  const today = (typeof D !== 'undefined' && D.str) ? D.str(new Date()) : new Date().toISOString().slice(0, 10);
  let done = 0, overdue = 0, recDone = 0, recTotal = 0;
  list.forEach(t => {
    const rc = t.receipts || {};
    const d = Number(rc.done) || 0, tot = Number(rc.total) || 0;
    recDone += d; recTotal += tot;
    if(t.status === 'done' || d > 0) done++;
    if(t.status === 'open' && t.deadline && String(t.deadline).slice(0, 10) < today) overdue++;
  });
  return { total: list.length, done, overdue, recDone, recTotal, rate: recTotal ? Math.round(recDone * 100 / recTotal) : 0 };
}
function aiuTrendSvg(daily){
  const rows = (daily || []).slice(-14);
  if(!rows.length) return emptyBox('暂无按日使用记录');
  const w = 340, h = 126, pad = { l: 26, r: 10, t: 14, b: 24 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const max = Math.max(1, ...rows.map(r => Number(r.count) || 0));
  const bw = iw / rows.length;
  const bars = rows.map((r, i) => {
    const v = Number(r.count) || 0, bh = ih * v / max;
    const x = pad.l + i * bw + bw * 0.2, y = pad.t + ih - bh;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw * 0.6).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="#0E5E6E" opacity="${v ? 1 : .22}"/>`
      + (v > 0 ? `<text x="${(x + bw * 0.3).toFixed(1)}" y="${(y - 3).toFixed(1)}" text-anchor="middle" font-size="10" fill="#5B4A56">${v}</text>` : '');
  }).join('');
  const labs = [0, Math.floor(rows.length / 2), rows.length - 1].filter((v, i, a) => a.indexOf(v) === i)
    .map(i => `<text x="${(pad.l + i * bw + bw / 2).toFixed(1)}" y="${h - 7}" text-anchor="middle" font-size="10" fill="#6B5663">${esc(String(rows[i].date || '').slice(5))}</text>`).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="AI 按日使用趋势"><line x1="${pad.l}" y1="${pad.t + ih}" x2="${w - pad.r}" y2="${pad.t + ih}" stroke="#E7D8E0"/>${bars}${labs}</svg>`;
}
function aiUsageHtml(){
  const u = AIU.data, tot = (u && u.totals) || {}, daily = (u && u.daily) || [], byTool = (u && u.byTool) || {};
  const ev = AIU.eval || {};
  const m = ev.metrics || ev;
  const evLabel = ev.label || (ev.scope === 'self_test_50' ? '50题离线规则自测' : '离线规则自测');
  const evScope = ev.scope || 'self_test_50';
  const tools = Object.keys(byTool).map(k => [k, Number(byTool[k]) || 0]).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const maxTool = Math.max(1, ...tools.map(x => x[1]));
  const ts = aiuTaskStat();
  const realSource = u && u.source === 'real' ? '真实使用统计' : '真实使用统计（暂未同步）';
  return `<div class="card aiu-card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">AI 使用与成效 <small>双口径严格区分 · 不把自测包装成教学成效</small></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn xs" data-act="aiu-refresh">刷新</button>
        <button class="btn xs primary" data-act="aiu-csv">导出 CSV</button>
      </div></div>
    <div class="aiu-block aiu-real">
      <div class="aiu-legend"><span class="aiu-pill real">${esc(realSource)}</span><small>来自 /api/ai/usage · 真实会话与生成记录</small></div>
      <div class="grid g4" style="margin:10px 0">
        ${statCard('使用会话', tot.sessions || 0, '次')}
        ${statCard('生成成品', tot.generations || 0, '份')}
        ${statCard('AI 助力发帖', tot.posts || 0, '篇')}
        ${statCard('启用工具', tools.length, '类')}
      </div>
      <div class="grid g2">
        <div><div class="aiu-sub">按日使用趋势（近 ${daily.length} 天）</div>${aiuTrendSvg(daily)}</div>
        <div><div class="aiu-sub">按工具分布</div>${tools.length ? tools.map(([k, v]) => `
          <div style="display:flex;align-items:center;gap:8px;margin:6px 0;font-size:12.5px">
            <span style="min-width:88px;color:#5B4A56">${esc(k)}</span>
            <div style="flex:1;height:8px;border-radius:8px;background:#F4DFE8;overflow:hidden"><i style="display:block;height:100%;width:${Math.round(v * 100 / maxTool)}%;background:#0E5E6E"></i></div>
            <b style="min-width:26px;text-align:right">${v}</b>
          </div>`).join('') : emptyBox('暂无按工具统计')}</div>
      </div>
      ${(u && u.demo && u.demo.enabled) ? `<div class="aiu-note">当前含演示样例数据（载入于 ${esc(u.demo.seeded_at || '—')}），正式汇报前请清除演示样例。</div>` : ''}
    </div>
    <div class="aiu-block aiu-selftest">
      <div class="aiu-legend"><span class="aiu-pill selftest">${esc(evLabel)}</span><small>scope=${esc(evScope)} · 离线规则评测集，非真实教学成效</small></div>
      <div class="grid g4" style="margin-top:10px">
        ${statCard('命中率', m.hit_rate != null ? aiuPct(m.hit_rate) + '%' : '—', '离线自测')}
        ${statCard('幻觉率', m.hallucination_rate != null ? aiuPct(m.hallucination_rate) + '%' : '—', '离线自测')}
        ${statCard('出处引用率', m.citation_rate != null ? aiuPct(m.citation_rate) + '%' : '—', '离线自测')}
        ${statCard('敏感拦截率', m.blocked_rate != null ? aiuPct(m.blocked_rate) + '%' : '—', '离线自测')}
      </div>
      <div class="aiu-note">口径提醒：以上百分比仅反映「${esc(evLabel)}」（${esc(evScope)}）在固定题目上的表现；真实教学价值请看上方「真实使用统计」与教师修订、回帖记录。</div>
    </div>
    <div class="aiu-block aiu-tasks">
      <div class="aiu-legend"><span class="aiu-pill tasks">任务闭环</span><small>下发 / 已回执 / 逾期 · 来自 /api/tasks</small></div>
      <div class="grid g3" style="margin:10px 0">
        ${statCard('已下发', ts.total, '项任务')}
        ${statCard('已回执', ts.done, '项有进度')}
        ${statCard('已逾期', ts.overdue, '项待跟进')}
      </div>
      <div class="aiu-task-bar" role="img" aria-label="任务闭环状态条：已下发 ${ts.total}，已回执 ${ts.done}，逾期 ${ts.overdue}">
        <i class="ok" style="width:${ts.total ? Math.round(ts.done * 100 / ts.total) : 0}%"></i>
        <i class="warn" style="width:${ts.total ? Math.round(ts.overdue * 100 / ts.total) : 0}%"></i>
      </div>
      <div class="aiu-note">回执明细：${ts.recDone}/${ts.recTotal} 人已回应（${ts.rate}%）· 绿色=已回执，橙色=逾期</div>
    </div>
  </div>`;
}
function aiDemoBarHtml(){
  if(!aiuIsAdmin()) return '';
  const d = AIU.demo || {};
  const on = !!d.enabled;
  return `<div class="aiu-demo-bar">
    <span class="aiu-pill ${on ? 'selftest' : 'real'}">${on ? '演示样例已载入' : '演示样例未载入'}</span>
    <small>${on ? '载入时间：' + esc(d.seeded_at || '—') : '一键载入 45 区示例帖与真实口径演示数据，演示结束后可一键清除'}</small>
    <div style="display:flex;gap:6px;margin-left:auto">
      <button class="btn xs primary" data-act="demo-seed">载入演示样例</button>
      <button class="btn xs ghost" data-act="demo-clear">清除演示样例</button>
    </div>
  </div>`;
}
Actions['aiu-refresh'] = () => { aiuEnsure(true); toast('正在刷新 AI 使用与成效数据'); };
Actions['aiu-csv'] = () => {
  const u = AIU.data;
  if(!u){ toast('真实使用统计尚未同步，请稍后重试'); return; }
  const lines = ['日期,使用次数'];
  (u.daily || []).forEach(r => lines.push((r.date || '') + ',' + (Number(r.count) || 0)));
  lines.push('', '工具,使用次数');
  Object.keys(u.byTool || {}).forEach(k => lines.push('"' + String(k).replace(/"/g, '""') + '",' + (Number(u.byTool[k]) || 0)));
  lines.push('', '口径说明,真实使用统计（来源 /api/ai/usage）；50题离线规则自测不属于真实教学成效');
  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '燕丹学校-AI使用统计-' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('已导出真实使用统计 CSV');
};
/* 演示样例载入/清除后同步刷新社区帖、讨论区计数与驾驶舱数据 */
function aiuReloadAll(){
  if(window.Social && typeof Social.load === 'function'){
    Social.loaded = false;
    Social.load(true).then(function(){ aiuEnsure(true); }, function(){ aiuEnsure(true); });
  }else{
    aiuEnsure(true);
  }
}
Actions['demo-seed'] = () => {
  aiuReq('demo/seed', { method: 'POST', body: {} }).then(d => {
    if(!d || !d.ok){ toast((d && d.error) || '载入演示样例失败'); return; }
    toast('演示样例已载入，页面数据已刷新');
    aiuReloadAll();
  });
};
Actions['demo-clear'] = () => {
  if(!(window.confirmDo ? confirmDo('确定清除全部演示样例？正式汇报前建议清除，此操作不影响真实数据。') : confirm('确定清除全部演示样例？此操作不影响真实数据。'))) return;
  aiuReq('demo/clear', { method: 'POST', body: {} }).then(d => {
    if(!d || !d.ok){ toast((d && d.error) || '清除演示样例失败'); return; }
    toast('演示样例已清除，页面数据已刷新');
    aiuReloadAll();
  });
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
