/* ==========================================================
   views-data.js · 学情与成绩 / 设置与备份
   ========================================================== */

/* ---------- 成绩辅助 ---------- */
function examScores(examId){
  return Store.all('scores').filter(s => s.examId === examId);
}
function sortedExams(subject, classId){
  return Store.all('exams')
    .filter(e => (!subject || e.subject === subject) && (!classId || e.classId === classId))
    .sort((a, b) => (a.date || '') < (b.date || '') ? -1 : 1);
}
function prevExam(exam){
  const list = sortedExams(exam.subject, exam.classId).filter(e => (e.date || '') < (exam.date || ''));
  return list.length ? list[list.length - 1] : null;
}
function levelOf(score, full){
  const p = score / full;
  if(p >= 0.9) return ['优秀', 'g'];
  if(p >= 0.8) return ['良好', 'p'];
  if(p >= 0.6) return ['及格', ''];
  return ['待提高', 'd'];
}

function buildReport(exam){
  if((exam.mode || evalModeOf(exam.classId)) === 'level') return buildLevelReport(exam);
  const cls = Store.db.settings.classes.includes(exam.classId) ? exam.classId : exam.classId;
  const list = examScores(exam.id).map(s => ({ ...s, name: Q.sname(s.studentId) }))
    .sort((a, b) => b.score - a.score);
  if(!list.length) return '这次考试还没有录入成绩，先在「成绩录入」里填分数。';
  const st = examStats(list, exam.full || 100);
  const bands = scoreBands(list);
  const prev = prevExam(exam);
  let cmp = '';
  const warnings = [];
  if(prev){
    const pList = examScores(prev.id);
    const pSt = examStats(pList, prev.full || 100);
    if(pSt){
      const dAvg = Math.round((st.avg - pSt.avg) * 10) / 10;
      const dPass = Math.round((st.passRate - pSt.passRate) * 10) / 10;
      const dGood = Math.round((st.goodRate - pSt.goodRate) * 10) / 10;
      const fmt = n => n === 0 ? '持平' : (n > 0 ? '+' + n : String(n));
      cmp = `与上次（${prev.name}，${prev.date}）相比：平均分 ${fmt(dAvg)} 分，及格率 ${fmt(dPass)} 个百分点，优秀率 ${fmt(dGood)} 个百分点。`;
      const pMap = {};
      pList.forEach(s => { pMap[s.studentId] = Number(s.score); });
      list.forEach(s => {
        const pv = pMap[s.studentId];
        if(pv != null && pv - Number(s.score) >= 8) warnings.push(`${s.name}：${pv} → ${s.score}（下降 ${pv - s.score} 分）`);
      });
    }
  }
  const low = list.filter(s => Number(s.score) < (exam.full || 100) * 0.6).map(s => s.name);
  const watch = warnings.concat(low.map(n => `${n}：低于及格线，建议优先做补偿性练习`));
  const advice = [];
  if(st.sd >= 12) advice.push('班内差异较大（标准差 ' + st.sd + '），建议下一阶段按层次布置 2 档任务：基础巩固组做课本例题变式，拓展组做开放性实验设计。');
  if(low.length) advice.push('低于及格线 ' + low.length + ' 人（' + low.join('、') + '），建议利用课后 10 分钟做一对一错题重做，优先处理概念性错误而不是计算失误。');
  if(st.excRate < 30) advice.push('优秀率 ' + st.excRate + '%，可通过「一题多解」和实验设计题训练，把中间段学生往上带。');
  if(prev){
    const pSt = examStats(examScores(prev.id), prev.full || 100);
    if(pSt && st.avg < pSt.avg) advice.push('平均分较上次下降，建议先用 10 分钟课堂时间复盘共性错题，再决定是否推进新课。');
  }
  if(!advice.length) advice.push('整体表现稳定，可把讲评重点放在实验探究题的规范表述上。');

  return [
    `【${exam.classId} · ${exam.subject} · ${exam.name}】成绩分析`,
    `考试日期：${exam.date}　参考人数：${st.n}`,
    `平均分 ${st.avg}　最高 ${st.max}　最低 ${st.min}　标准差 ${st.sd}`,
    `及格率 ${st.passRate}%　优秀率 ${st.goodRate}%（≥85）　90 分以上占比 ${st.excRate}%`,
    `分数段：` + bands.map(b => `${b.label} ${b.count} 人`).join('｜'),
    cmp,
    watch.length ? `\n需要关注：\n- ` + watch.join('\n- ') : '',
    `\n教学建议：\n` + advice.map((a, i) => `${i + 1}. ${a}`).join('\n'),
    `\n（报告由工作台按录入数据自动生成，具体归因请结合课堂观察与作业情况判断。）`
  ].filter(Boolean).join('\n');
}

/* ==========================================================
   学情与成绩
   ========================================================== */
Views.students = () => {
  const tab = S.tab.students || 'profile';
  const tabs = [['profile', '学生档案'], ['input', '评价录入'], ['analysis', '评价分析']];
  const cls = S.cls || '';
  const body = tab === 'profile' ? stuProfile(cls) : tab === 'input' ? stuInput() : stuAnalysis();
  return `
  <div class="page-head">
    <div><h1 class="page-title">学情与评价</h1>
      <div class="page-sub">一二年级用等级制，三年级用分数＋等级；${(window.Net && Net.mode === 'server') ? '名单与评价跟着服务器走，换电脑也在' : '数据保存在本机'}</div></div>
    <div class="head-acts">
      ${tab === 'profile' ? `<button class="btn" data-act="stu-import">导入名单</button><button class="btn primary" data-act="stu-add">+ 学生</button>` : ''}
      ${tab === 'input' ? `<button class="btn primary" data-act="exam-add">+ 新建评价</button>` : ''}
      ${tab === 'analysis' ? `<button class="btn" data-act="report-gen">生成分析报告</button>` : ''}
    </div>
  </div>
  <div class="tabs">${tabs.map(([k, t]) => `<button class="tab ${tab === k ? 'on' : ''}" data-act="tab" data-view="students" data-tab="${k}">${t}</button>`).join('')}</div>
  ${body}`;
};

function stuProfile(cls){
  const list = Q.students(cls).slice().sort((a, b) => (a.no || '') < (b.no || '') ? -1 : 1);
  const classes = Store.db.settings.classes;
  return `
  ${(typeof rosterBar === 'function') ? rosterBar() : ''}
  <div class="card">
    <div class="toolbar">
      <select data-act="cls-filter" style="max-width:150px">
        <option value="">全部班级（${Store.all('students').length} 人）</option>
        ${classes.map(c => `<option value="${esc(c)}" ${cls === c ? 'selected' : ''}>${esc(c)}（${Q.students(c).length} 人）</option>`).join('')}
      </select>
      <div class="search">${icon('search')}<input placeholder="搜姓名、学号…" data-filter="#stu-tbl tbody"></div>
    </div>
    <div class="tbl-wrap">
      <table id="stu-tbl">
        <thead><tr><th>姓名</th><th>学号</th><th>班级</th><th>家长</th><th class="hide-sm">联系方式</th><th class="hide-sm">备注</th><th></th></tr></thead>
        <tbody>
        ${list.length ? list.map(s => `<tr data-name="${esc(s.name + ' ' + (s.no || '') + ' ' + (s.classId || ''))}">
          <td style="font-weight:600">${esc(s.name)}</td>
          <td>${esc(s.no || '')}</td>
          <td>${tag(s.classId, 'p')}</td>
          <td>${esc(s.parent || '')}</td>
          <td class="hide-sm">${esc(s.phone || '')}</td>
          <td class="hide-sm" style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted)">${esc(s.note || '')}</td>
          <td style="text-align:right"><button class="btn xs ghost" data-act="stu-edit" data-id="${s.id}">编辑</button></td>
        </tr>`).join('') : `<tr><td colspan="7" class="tbl-empty">还没有学生，点右上角「+ 学生」或「导入名单」</td></tr>`}
        </tbody>
      </table>
    </div>
  </div>
  <div class="note" style="margin-top:12px">
    <b>隐私提醒：</b>姓名、学号、家长手机号属于敏感信息。需要发给他人（如教研组、校外机构）时，请先删掉联系方式列或改用学号代替姓名；本工作台的数据只在这台设备的浏览器里，不会上传。
  </div>`;
}

function stuInput(){
  const exams = Store.all('exams').slice().sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);
  if(!exams.length){
    return `<div class="card">${emptyBox('还没有考试记录', '点右上角「+ 新建考试」，再录入分数')}</div>`;
  }
  let exam = exams.find(e => e.id === S.exam) || exams[0];
  S.exam = exam.id;
  if((exam.mode || evalModeOf(exam.classId)) === 'level') return stuInputLevel(exam);
  const roster = Q.roster(exam.classId);
  const scores = {};
  examScores(exam.id).forEach(s => { scores[s.studentId] = s.score; });
  const filled = roster.filter(s => scores[s.id] != null && scores[s.id] !== '').length;

  return `
  <div class="card">
    <div class="toolbar">
      <select data-act="exam-pick" style="max-width:260px">
        ${exams.map(e => `<option value="${e.id}" ${e.id === exam.id ? 'selected' : ''}>${esc(e.date)} ${esc(e.name)}（${esc(e.subject)}）</option>`).join('')}
      </select>
      <button class="btn sm" data-act="exam-edit" data-id="${exam.id}">修改考试信息</button>
      <button class="btn sm ghost" data-act="score-import">粘贴导入分数</button>
      <span style="font-size:12px;color:var(--muted);margin-left:auto">已录入 ${filled}/${roster.length}</span>
    </div>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>学号</th><th>姓名</th><th class="num">分数（满分 ${exam.full || 100}）</th><th>等级</th></tr></thead>
        <tbody>
        ${roster.length ? roster.map(s => {
          const v = scores[s.id];
          const lv = (v != null && v !== '') ? levelOf(Number(v), exam.full || 100) : null;
          return `<tr>
            <td style="color:var(--muted)">${esc(s.no || '')}</td>
            <td style="font-weight:600">${esc(s.name)}</td>
            <td class="num"><input type="number" min="0" max="${exam.full || 100}" value="${v != null ? esc(v) : ''}" data-score="${s.id}" data-exam="${exam.id}"
              style="width:86px;text-align:right;padding:6px 8px" placeholder="—"></td>
            <td>${lv ? tag(lv[0], lv[1]) : ''}</td>
          </tr>`;
        }).join('') : `<tr><td colspan="4" class="tbl-empty">${esc(exam.classId)} 还没有学生</td></tr>`}
        </tbody>
      </table>
    </div>
    <div class="note" style="margin-top:12px">输入后自动保存，无需点保存。留空表示缺考，不参与平均分统计。</div>
  </div>`;
}

function stuAnalysis(){
  const exams = Store.all('exams').slice().sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);
  if(!exams.length) return `<div class="card">${emptyBox('还没有成绩数据', '先新建考试并录入分数')}</div>`;
  const exam = exams.find(e => e.id === S.exam) || exams[0];
  S.exam = exam.id;
  if((exam.mode || evalModeOf(exam.classId)) === 'level') return stuAnalysisLevel(exam);
  const list = examScores(exam.id).map(s => ({ ...s, name: Q.sname(s.studentId) })).sort((a, b) => b.score - a.score);
  const st = examStats(list, exam.full || 100);

  if(!st) return `<div class="card">${emptyBox('这次考试还没有分数', '去「成绩录入」填一下')}</div>`;

  const prev = prevExam(exam);
  const pSt = prev ? examStats(examScores(prev.id), prev.full || 100) : null;
  const pMap = {};
  if(prev) examScores(prev.id).forEach(s => { pMap[s.studentId] = Number(s.score); });
  const bands = scoreBands(list);

  /* 趋势：同科目同班级所有考试 */
  const trendExams = sortedExams(exam.subject, exam.classId).filter(e => examScores(e.id).length);
  const trendLines = [{ name: '平均分', color: '#4E8C7A', values: trendExams.map(e => (examStats(examScores(e.id), e.full || 100) || {}).avg) }];

  /* 各科最近一次对比 */
  const subjects = Array.from(new Set(Store.all('exams').filter(e => e.classId === exam.classId).map(e => e.subject)));
  const latest = subjects.map(sub => {
    const es = sortedExams(sub, exam.classId);
    const e = es[es.length - 1];
    const s2 = examStats(examScores(e.id), e.full || 100);
    return { sub, avg: s2 ? s2.avg : 0 };
  }).filter(x => x.avg > 0);

  return `
  <div class="card">
    <div class="toolbar">
      <select data-act="exam-pick" style="max-width:260px">
        ${exams.map(e => `<option value="${e.id}" ${e.id === exam.id ? 'selected' : ''}>${esc(e.date)} ${esc(e.name)}（${esc(e.subject)}）</option>`).join('')}
      </select>
      <span style="font-size:12px;color:var(--muted)">${esc(exam.classId)} · ${esc(exam.subject)} · 满分 ${exam.full || 100}</span>
    </div>
    <div class="grid g4 keep">
      ${statCard('平均分', st.avg, '分', pSt ? Math.round((st.avg - pSt.avg) * 10) / 10 : null)}
      ${statCard('及格率', st.passRate, '%', pSt ? Math.round((st.passRate - pSt.passRate) * 10) / 10 : null)}
      ${statCard('优秀率', st.goodRate, '%')}
      ${statCard('最高 / 最低', st.max + ' / ' + st.min, '')}
    </div>
    <div class="grid g2" style="margin-top:14px">
      <div>
        <div class="card-t" style="margin-bottom:8px">分数段分布</div>
        ${barChart({ labels: bands.map(b => b.label), values: bands.map(b => b.count) })}
      </div>
      <div>
        <div class="card-t" style="margin-bottom:8px">平均分趋势 <small style="font-weight:400;color:var(--muted);font-size:11.5px">同科目同班级</small></div>
        ${trendExams.length > 1 ? lineChart({ labels: trendExams.map(e => e.name.slice(0, 4)), series: trendLines }) : `<div class="empty" style="padding:26px 0;font-size:12.5px">至少需要两次考试才能看趋势</div>`}
      </div>
    </div>
    ${latest.length > 1 ? `<div style="margin-top:14px">
      <div class="card-t" style="margin-bottom:8px">各科最近一次平均分对比</div>
      <div style="max-width:480px">${barChart({ labels: latest.map(x => x.sub), values: latest.map(x => x.avg), tone: '#C98A6D' })}</div>
    </div>` : ''}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">学生明细 <small>${list.length} 人</small></div>
      <button class="btn sm" data-act="report-gen">生成分析报告</button></div>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>排名</th><th>姓名</th><th class="num">分数</th><th class="num">较上次</th><th>等级</th></tr></thead>
        <tbody>
        ${list.map((s, i) => {
          const lv = levelOf(Number(s.score), exam.full || 100);
          const pv = pMap[s.studentId];
          const d = pv != null ? Math.round((Number(s.score) - pv) * 10) / 10 : null;
          return `<tr>
            <td style="color:var(--muted)">${i + 1}</td>
            <td style="font-weight:600">${esc(s.name)}</td>
            <td class="num" style="font-weight:600">${s.score}</td>
            <td class="num" style="color:${d == null ? 'var(--muted)' : d > 0 ? 'var(--good)' : d < 0 ? 'var(--danger)' : 'var(--muted)'}">${d == null ? '—' : (d > 0 ? '+' : '') + d}</td>
            <td>${tag(lv[0], lv[1])}</td>
          </tr>`;
        }).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

/* ==========================================================
   设置与备份
   ========================================================== */
Views.settings = () => {
  const s = Store.db.settings;
  const used = (() => {
    try { return ((LS.getItem(KEY_DB) || '').length / 1024).toFixed(1); } catch(e){ return '0'; }
  })();
  const lastB = s.lastBackup ? `${s.lastBackup}（${-D.diff(D.ts(), s.lastBackup)} 天前）` : '从未备份';

  return `
  <div class="page-head">
    <div><h1 class="page-title">设置与备份</h1><div class="page-sub">改班级、改节次、导出或导入数据</div></div>
    <div class="head-acts"><button class="btn primary" data-act="settings-edit">编辑基本信息</button></div>
  </div>

  <div class="card">
    <div class="card-h"><div class="card-t">基本信息</div></div>
    <div class="kv"><span>教师</span><b>${esc(s.teacher)}</b></div>
    <div class="kv"><span>任教学科</span><b>${esc(s.subject)}</b></div>
    <div class="kv"><span>学校</span><b>${esc(s.school || '—')}</b></div>
    <div class="kv"><span>学期</span><b>${esc(s.term || '—')}</b></div>
    <div class="kv"><span>身份</span><b>${esc(s.role || '—')}</b></div>
    <div class="kv"><span>任教年级</span><b>${esc(s.grades || '—')}</b>${s.mainGrades ? `<span style="color:var(--muted);font-size:11.5px">（主教 ${esc(s.mainGrades)}）</span>` : ''}</div>
    <div class="kv"><span>任教班级</span><b>${s.classes.map(c => esc(c)).join('、')}</b></div>
    <div class="kv"><span>评价方式</span><b>${s.classes.map(c => `${esc(c)}：${isLevelGrade(c) ? '等级' : '分数'}`).join('　')}</b></div>
    <div class="kv"><span>节次时间</span><b>${(s.periods || []).length} 节</b></div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">数据与备份</div><span class="tag p">本地存储 ${used} KB</span></div>
    <div class="stack">
      <div class="kv"><span>上次备份</span><b style="${s.lastBackup && -D.diff(D.ts(), s.lastBackup) >= (s.backupDays || 7) ? 'color:var(--warn-d)' : ''}">${esc(lastB)}</b></div>
      <div class="inline">
        <button class="btn primary" data-act="export-json">导出 JSON 备份</button>
        <button class="btn" data-act="import-json">从 JSON 导入</button>
        <button class="btn" data-act="backup-server">备份到本机文件夹</button>
      </div>
      <div class="inline">
        <button class="btn" data-act="restore-auto">恢复上次导入前的自动备份</button>
        <button class="btn danger" data-act="clear-demo">清除示例数据</button>
      </div>
      <div class="note">
        <b>数据在哪：</b>这台设备的浏览器 localStorage。换浏览器、清缓存或换设备都会看不到旧数据，所以务必定期导出 JSON。<br>
        <b>手机和电脑不同步：</b>两边各自一份数据，需要同步时在电脑导出、在手机导入（反之亦然）。<br>
        <b>备份提醒：</b>超过 ${s.backupDays || 7} 天未备份，首页会出现提醒条。
      </div>
    </div>
  </div>

  ${auditCard()}

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">隐私与安全</div></div>
    <div class="stack" style="font-size:13px;color:var(--ink-2);line-height:1.75">
      <div>1. 本工作台没有后端服务，不会把任何数据发到网络；断网也能用。</div>
      <div>2. 学生姓名、学号、成绩、家长电话都在本地，但导出的 JSON 里是明文，转发前请先脱敏或加密压缩。</div>
      <div>3. 若要给别人看（公开分享、投屏演示），先删掉手机号与备注，或改用「示例数据」模式。</div>
      <div>4. 删除操作都会二次确认；覆盖导入前会自动保留一份自动备份。</div>
    </div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">使用小贴士</div></div>
    <div class="stack" style="font-size:13px;color:var(--ink-2);line-height:1.75">
      <div>· 首页「三件事」是按逾期、截止、待批改、待回访自动排序的，做完点一下就会顺延下一条。</div>
      <div>· 作业名单里点学生名字可在「未交 → 已交 → 已批」之间切换，手机上也能快速批。</div>
      <div>· 行为记录选到某个学生后，会自动给出针对性管理建议（规则化建议，需你结合实际情况调整）。</div>
      <div>· 成绩录入是即时保存的，输完直接关掉即可。</div>
      <div>· 新增班级、改节次时间都在「编辑基本信息」里改，改完课表格子会自动适配。</div>
    </div>
  </div>`;
};

/* ==========================================================
   一、二年级：等级制过程性评价（不做纸笔考试）
   依据：义务教育科学课程标准（2022 年版）以核心素养为评价维度；
   教育部关于义务教育学校考试管理的规定，小学一、二年级不进行纸笔考试。
   ========================================================== */
const LEVEL_DESC = {
  '优秀': '能独立完成探究任务，并说清自己的理由',
  '良好': '能在提示下完成，过程较完整',
  '合格': '基本达成学习目标，个别环节需帮助',
  '待努力': '需要更多支持与重复练习'
};
function levelCount(list){
  const out = {};
  LEVELS.forEach(l => { out[l] = 0; });
  list.forEach(x => { if(x.level && out[x.level] != null) out[x.level]++; });
  return out;
}
function levelIdx(lv){ return LEVELS.indexOf(lv); }
function levelExams(cls, subject){
  return Store.all('exams')
    .filter(e => (e.mode || evalModeOf(e.classId)) === 'level' && e.classId === cls && (!subject || e.subject === subject))
    .sort((a, b) => (a.date || '') < (b.date || '') ? -1 : 1);
}
function goodRateOf(list){
  const c = levelCount(list);
  const n = LEVELS.reduce((a, l) => a + c[l], 0) || 1;
  return Math.round((c['优秀'] + c['良好']) / n * 1000) / 10;
}

function stuInputLevel(exam){
  const roster = Q.roster(exam.classId);
  const recs = {};
  examScores(exam.id).forEach(s => { recs[s.studentId] = s; });
  const filled = roster.filter(s => recs[s.id] && recs[s.id].level).length;
  const exams = Store.all('exams').slice().sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);

  return `
  <div class="card">
    <div class="toolbar">
      <select data-act="exam-pick" style="max-width:280px">
        ${exams.map(e => `<option value="${e.id}" ${e.id === exam.id ? 'selected' : ''}>${esc(e.date)} ${esc(e.name)}（${esc(e.classId)}）</option>`).join('')}
      </select>
      <button class="btn sm" data-act="exam-edit" data-id="${exam.id}">修改信息</button>
      <span class="tag p">等级制</span>
      <span style="font-size:12px;color:var(--muted);margin-left:auto">已评 ${filled}/${roster.length}</span>
    </div>
    <div class="note" style="margin-bottom:12px;background:var(--primary-soft);border-color:transparent;color:var(--primary-d)">
      一、二年级科学按课标要求采用过程性评价，用等级呈现，不进行纸笔考试。等级以本学期课堂观察、实验操作、观察记录等记录为依据，请对照「科学素养评价」里的四维记录来定档。
    </div>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th style="width:88px">学号</th><th>姓名</th><th style="width:132px">等级</th><th class="hide-sm">该等级的含义</th></tr></thead>
        <tbody>
        ${roster.length ? roster.map(s => {
          const cur = (recs[s.id] || {}).level || '';
          return `<tr>
            <td style="color:var(--muted)">${esc(s.no || '')}</td>
            <td style="font-weight:600">${esc(s.name)}</td>
            <td><select data-level="${s.id}" data-exam="${exam.id}" style="padding:5px 8px;font-size:12.5px">
              <option value="">未评</option>
              ${LEVELS.map(l => `<option value="${l}" ${cur === l ? 'selected' : ''}>${l}</option>`).join('')}
            </select></td>
            <td class="hide-sm" style="font-size:11.5px;color:var(--muted)">${esc(LEVEL_DESC[cur] || '')}</td>
          </tr>`;
        }).join('') : `<tr><td colspan="4" class="tbl-empty">${esc(exam.classId)} 还没有学生</td></tr>`}
        </tbody>
      </table>
    </div>
    <div class="note" style="margin-top:12px">选择后自动保存。等级不是给学生排名用，而是为了让家长知道“孩子现在处在哪一步、下一步做什么”。</div>
  </div>`;
}

function stuAnalysisLevel(exam){
  const list = examScores(exam.id).filter(s => s.level).map(s => ({ ...s, name: Q.sname(s.studentId) }));
  if(!list.length) return `<div class="card">${emptyBox('这次评价还没有等级', '去「评价录入」选一下等级')}</div>`;
  const c = levelCount(list);
  const n = list.length;
  const good = Math.round((c['优秀'] + c['良好']) / n * 1000) / 10;
  const pass = Math.round((n - c['待努力']) / n * 1000) / 10;

  const exams = levelExams(exam.classId, exam.subject);
  const trend = exams.filter(e => examScores(e.id).length > 0);

  const prevList = exams.filter(e => (e.date || '') < (exam.date || ''));
  const prev = prevList.length ? prevList[prevList.length - 1] : null;
  const pMap = {};
  if(prev) examScores(prev.id).forEach(s => { pMap[s.studentId] = s.level; });
  const pGood = prev ? goodRateOf(examScores(prev.id)) : null;

  const sorted = list.slice().sort((a, b) => levelIdx(a.level) - levelIdx(b.level));

  return `
  <div class="card">
    <div class="toolbar">
      <select data-act="exam-pick" style="max-width:280px">
        ${Store.all('exams').slice().sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1).map(e => `<option value="${e.id}" ${e.id === exam.id ? 'selected' : ''}>${esc(e.date)} ${esc(e.name)}（${esc(e.classId)}）</option>`).join('')}
      </select>
      <span class="tag p">等级制 · 不排名</span>
      <span style="font-size:12px;color:var(--muted)">${esc(exam.classId)} · 参评 ${n} 人</span>
    </div>
    <div class="grid g4 keep">
      ${statCard('优秀率', c['优秀'] ? Math.round(c['优秀'] / n * 1000) / 10 : 0, '%')}
      ${statCard('良好及以上', good, '%', pGood != null ? Math.round((good - pGood) * 10) / 10 : null)}
      ${statCard('合格及以上', pass, '%')}
      ${statCard('待努力', c['待努力'], '人')}
    </div>
    <div class="grid g2" style="margin-top:14px">
      <div>
        <div class="card-t" style="margin-bottom:8px">等级分布</div>
        ${barChart({ labels: LEVELS, values: LEVELS.map(l => c[l]) })}
      </div>
      <div>
        <div class="card-t" style="margin-bottom:8px">良好及以上比例趋势 <small style="font-weight:400;color:var(--muted);font-size:11.5px">同班同科</small></div>
        ${trend.length > 1
          ? lineChart({ labels: trend.map(e => e.name.slice(0, 4)), series: [{ name: '良好及以上', color: '#4E8C7A', values: trend.map(e => goodRateOf(examScores(e.id))) }], unit: '%' })
          : `<div class="empty" style="padding:26px 0;font-size:12.5px">至少两次评价才能看趋势</div>`}
      </div>
    </div>
    <div class="note" style="margin-top:12px">等级制下不看平均分与排名，看的是<b>每个孩子在四个维度上分别走到哪一步</b>。下面按等级排序，只为方便集中辅导，不建议向学生或家长公布顺序。</div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">学生明细 <small>${n} 人</small></div>
      <button class="btn sm" data-act="report-gen">生成分析报告</button></div>
    <div class="tbl-wrap">
      <table>
        <thead><tr><th>姓名</th><th>等级</th><th>较上次</th><th class="hide-sm">下一步建议</th></tr></thead>
        <tbody>
        ${sorted.map(s => {
          const ci = levelIdx(s.level), pi = pMap[s.studentId] != null ? levelIdx(pMap[s.studentId]) : null;
          const d = pi == null ? null : pi - ci;
          const arrow = d == null ? '<span style="color:var(--muted)">—</span>'
            : d > 0 ? `<span style="color:var(--good-d)">↑ 提升${d > 1 ? ' ' + d + ' 档' : ''}</span>`
            : d < 0 ? `<span style="color:var(--danger-d)">↓ 下降${d < -1 ? ' ' + (-d) + ' 档' : ''}</span>`
            : '<span style="color:var(--muted)">持平</span>';
          const nextStep = { '优秀': '给开放任务，鼓励提出新问题', '良好': '在表达与证据上再进一步', '合格': '多一次动手操作的机会', '待努力': '拆小步骤，配同伴助手' }[s.level] || '';
          return `<tr>
            <td style="font-weight:600">${esc(s.name)}</td>
            <td>${levelTag(s.level)}</td>
            <td>${arrow}</td>
            <td class="hide-sm" style="font-size:12px;color:var(--muted)">${esc(nextStep)}</td>
          </tr>`;
        }).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

function buildLevelReport(exam){
  const list = examScores(exam.id).filter(s => s.level).map(s => ({ ...s, name: Q.sname(s.studentId) }));
  if(!list.length) return '这次评价还没有录入等级，先在「评价录入」里选一下。';
  const c = levelCount(list);
  const n = list.length;
  const pct = v => Math.round(v / n * 1000) / 10;
  const good = pct(c['优秀'] + c['良好']);
  const pass = pct(n - c['待努力']);
  const prev = levelExams(exam.classId, exam.subject).filter(e => (e.date || '') < (exam.date || ''));
  const p = prev.length ? prev[prev.length - 1] : null;
  let cmp = '';
  if(p && examScores(p.id).length){
    const d = Math.round((good - goodRateOf(examScores(p.id))) * 10) / 10;
    cmp = `与上次（${p.name}，${p.date}）相比：良好及以上比例${d === 0 ? '持平' : (d > 0 ? '上升 ' + d : '下降 ' + (-d))} 个百分点。`;
  }
  const weak = list.filter(s => s.level === '待努力').map(s => s.name);
  const advice = [];
  if(c['待努力'] / n >= 0.15) advice.push(`「待努力」占 ${pct(c['待努力'])}%，超过 15%。建议先排查是“听不懂”还是“没机会动手”：把这几名学生排在实验小组的前排，每次给一个明确的单一任务（如只负责记录），先建立成功体验。`);
  if(c['优秀'] / n < 0.2) advice.push(`「优秀」仅 ${pct(c['优秀'])}%。低年级不宜靠加题量提高，建议增加开放性提问（如“你还能用什么办法证明”），把会做的孩子从“完成”推向“说明理由”。`);
  if(pass >= 95) advice.push('合格及以上已达 ' + pass + '%，整体达成度好。下一阶段的重点不在补差，而在把“动手热闹”变成“说得清楚”，多让学生用“我先……然后……发现……”的句式汇报。');
  if(!advice.length) advice.push('整体分布较为合理，建议按四维素养记录做个别化跟进，重点关注记录中「探究实践」偏低的学生。');

  return [
    `【${exam.classId} · ${exam.subject} · ${exam.name}】等级评价分析`,
    `评价日期：${exam.date}　参评人数：${n}　评价方式：等级制（过程性评价，不进行纸笔考试）`,
    `等级分布：` + LEVELS.map(l => `${l} ${c[l]} 人（${pct(c[l])}%）`).join('｜'),
    `良好及以上 ${good}%　合格及以上 ${pass}%`,
    cmp,
    weak.length ? `\n需要关注（待努力）：\n- ` + weak.map(x => `${x}：需拆解任务、增加动手机会，并在四维记录中持续跟踪`).join('\n- ') : '',
    `\n教学建议：\n` + advice.map((a, i) => `${i + 1}. ${a}`).join('\n'),
    `\n（本报告依据等级记录与素养评价生成。等级用于描述发展状态，不作为学生排名依据。）`
  ].filter(Boolean).join('\n');
}
