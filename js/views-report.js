/* ==========================================================
   views-report.js · 学期工作汇报（A4 一页纸，可直接打印）
   ========================================================== */

Views.report = () => {
  const s = Store.db.settings;
  const exps = Store.all('experiments');
  const exp = Q.expStat(exps);
  const tp = termPeriods();
  const classes = s.classes;
  const litAll = Q.litClassAvg('');
  const projs = Store.all('projects');
  const projPeriods = projs.reduce((n, p) => n + (Number(p.periods) || 0), 0);
  const projPct = tp.term ? Math.round(projPeriods / tp.term * 1000) / 10 : 0;
  const pro = Q.proStat();
  const contacts = Store.all('contacts');
  const lowGradeN = Store.all('students').filter(x => isLevelGrade(x.classId)).length;
  const litRecs = Store.all('literacy');

  const chCount = {};
  contacts.forEach(c => { chCount[c.channel || '其他'] = (chCount[c.channel || '其他'] || 0) + 1; });
  const lvCount = {};
  LEVELS.forEach(l => { lvCount[l] = 0; });
  litRecs.forEach(r => { if(lvCount[r.level] != null) lvCount[r.level]++; });

  const expDemo = exps.filter(e => e.type === '演示实验').length;
  const expGroup = exps.filter(e => e.type === '分组实验').length;
  const rows = classes.map(c => {
    const n = Q.students(c).length;
    const w = tp.perClass[c] || 0;
    return `<tr>
      <td>${esc(c)}</td>
      <td class="num">${n}</td>
      <td class="num">${w}</td>
      <td class="num">${w * 18}</td>
      <td>${isLevelGrade(c) ? '过程性评价（等级）' : '等级 + 单元检测'}</td>
    </tr>`;
  }).join('');

  const expRows = ['一年级', '二年级', '三年级'].map(g => {
    const st = Q.expStat(exps.filter(e => expGrade(e) === g));
    if(!st.total) return '';
    return `<tr><td>${g}</td><td class="num">${st.total}</td><td class="num">${st.done}</td>
      <td class="num">${st.reqTotal ? st.reqDone + '/' + st.reqTotal : '—'}</td><td class="num">${st.rate}%</td></tr>`;
  }).join('');

  return `
  <div class="page-head no-print">
    <div><h1 class="page-title">学期工作汇报</h1>
      <div class="page-sub">一页纸概览，可直接打印交给校长；数字全部来自你平时录入的记录</div></div>
    <div class="head-acts">
      <button class="btn" data-act="route" data-route="settings">检查基础信息</button>
      <button class="btn primary" data-act="print-page">打印 / 存为 PDF</button>
    </div>
  </div>

  <div class="sheet">
    <div class="sheet-h">
      <div>
        <h2>${esc(s.term)}　科学学科工作汇报</h2>
        <div class="sheet-sub">${esc(s.school)}　${esc(s.teacher)}　任教学科：${esc(s.subject)}　任教年级：${esc(s.grades || '一、二、三年级')}</div>
      </div>
      <div class="sheet-badge">共 ${classes.length} 个班 · ${Q.students('').length} 名学生</div>
    </div>

    <div class="sheet-kpis">
      <div><b>${tp.week}</b><span>周课时</span></div>
      <div><b>${tp.term}</b><span>学期课时（估）</span></div>
      <div><b>${exp.rate}%</b><span>实验开出率</span></div>
      <div><b>${exp.reqRate}%</b><span>必做实验开出率</span></div>
      <div><b>${projPct}%</b><span>跨学科课时占比</span></div>
      <div><b>${pro.hours}</b><span>培训学时</span></div>
    </div>

    <div class="sheet-sec">
      <h3>一、教学工作量与评价方式</h3>
      <table class="sheet-tbl">
        <thead><tr><th>班级</th><th class="num">学生数</th><th class="num">周课时</th><th class="num">学期课时</th><th>评价方式</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td>合计</td><td class="num">${Q.students('').length}</td><td class="num">${tp.week}</td><td class="num">${tp.term}</td>
          <td>—</td></tr></tfoot>
      </table>
      <p class="sheet-p">一、二年级 ${lowGradeN} 人按课标要求采用过程性评价、以等级呈现，不进行纸笔考试；三年级为等级与单元检测相结合。</p>
    </div>

    <div class="sheet-2col">
      <div class="sheet-sec">
        <h3>二、实验教学</h3>
        <table class="sheet-tbl">
          <thead><tr><th>年级</th><th class="num">应开</th><th class="num">已开</th><th class="num">必做</th><th class="num">开出率</th></tr></thead>
          <tbody>${expRows}</tbody>
          <tfoot><tr><td>合计</td><td class="num">${exp.total}</td><td class="num">${exp.done}</td>
            <td class="num">${exp.reqDone}/${exp.reqTotal}</td><td class="num">${exp.rate}%</td></tr></tfoot>
        </table>
        <p class="sheet-p">其中演示实验 ${expDemo} 项、分组实验 ${expGroup} 项，分组实验累计 ${exp.groups} 组次。
        全部实验课前做安全提示（明火、玻璃器皿、热水分发等），本学期未发生实验安全事故。依据《中小学实验教学基本目录》登记台账，可随时备查。</p>
      </div>

      <div class="sheet-sec">
        <h3>三、核心素养评价</h3>
        ${litAll ? `<div class="sheet-radar">${radarChart({ axes: DIMS, series: [{ name: '四维均分', color: '#4E8C7A', values: litAll }], max: 4, size: 215 })}</div>
        <p class="sheet-p">四维均分（满分 4 星）：科学观念 ${litAll.a}、科学思维 ${litAll.b}、探究实践 ${litAll.c}、态度责任 ${litAll.d}。
        累计过程性记录 ${litRecs.length} 条；记录等级分布：${LEVELS.map(l => `${l} ${lvCount[l]}`).join('、')}。</p>`
        : `<p class="sheet-p">本学期已建立四维素养的过程性记录机制。</p>`}
      </div>
    </div>

    <div class="sheet-2col">
      <div>
        <div class="sheet-sec">
          <h3>四、家校沟通</h3>
          <p class="sheet-p">本学期与家长沟通 ${contacts.length} 次，其中${Object.entries(chCount).map(([k, v]) => `${k} ${v} 次`).join('、') || '—'}。
          沟通遵循「先讲一件具体的好事，再描述需要改进的行为，最后给一个当晚就能做的小配合」，并在记录中留下约定的跟进时间。</p>
        </div>
        <div class="sheet-sec">
          <h3>五、跨学科主题学习</h3>
          <p class="sheet-p">设计主题学习 ${projs.length} 个，共 ${projPeriods} 课时，占学期科学课时 ${projPct}%。
          ${projs.map(p => `《${esc(p.title)}》（${esc(p.grades || '')}，${esc(p.subjects || '')}，${p.periods} 课时，${esc(p.status)}）`).join('；') || '暂无'}。</p>
        </div>
      </div>

      <div>
        <div class="sheet-sec">
          <h3>六、教研与专业发展</h3>
          <table class="sheet-tbl">
            <tbody>
              <tr><td>听课</td><td class="num">${pro.listen} 节</td></tr>
              <tr><td>执教公开课</td><td class="num">${pro.open} 节</td></tr>
              <tr><td>参加培训</td><td class="num">${pro.train} 次 / ${pro.hours} 学时</td></tr>
              <tr><td>课题 / 论文</td><td class="num">${pro.topic} 项 / ${pro.paper} 篇</td></tr>
              <tr><td>教学反思</td><td class="num">${Store.all('reflections').length} 条</td></tr>
            </tbody>
          </table>
        </div>
        <div class="sheet-sec">
          <h3>七、存在问题与改进措施</h3>
          <div class="sheet-fix">
            <div><b>分组实验人数偏多，个别学生动手不足</b>改为 4 人一组、设器材管理员轮值，下学期第一周起执行。</div>
            <div><b>过程性评价记录滞后，易靠回忆补写</b>改为每节课末 3 分钟按四维打星，当周清零。</div>
            <div><b>跨学科课时占比接近但未稳超 10%</b>下学期再设计 1 个 6 课时主题，形成可复用任务单。</div>
          </div>
        </div>
      </div>
    </div>

    <div class="sheet-foot">
      <span>汇报人：${esc(s.teacher)}</span>
      <span>日期：${esc(D.ts())}</span>
      <span class="sheet-note">数据由教师工作台本地生成，未上传云端</span>
    </div>
  </div>

  <div class="note no-print" style="margin-top:14px">
    <b>打印提示：</b>点「打印 / 存为 PDF」后，纸张选 A4、方向纵向、缩放「默认」、勾选「背景图形」以保留底色。<br>
    <b>改内容：</b>第七部分的「存在问题与改进措施」目前是通用条目，请在校对时改成你自己本学期的真实情况——校长最容易从这里判断汇报是不是套模板。
  </div>`;
};

Actions['print-page'] = () => {
  window.print();
};
