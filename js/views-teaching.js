/* ==========================================================
   views-teaching.js · v16.4 教学工作补充（普通型 + 专业型）
   ----------------------------------------------------------
   普通型（每天/每周都用，3 分钟能记完）：
     Views.plan       备课教案   —— 课题、目标、重难点、过程、板书、作业、反思
     Views.progress   教学进度   —— 周次、单元、课时、状态，自动算完成率
     Views.tutor      辅导记录   —— 培优 / 补差 / 个别辅导，含下次跟进提醒
   专业型（教研 / 公开课 / 新课标对标）：
     Views.unit       单元设计   —— 大概念、素养目标、课时任务链、评价任务
   数据仍走 Store（本机 localStorage），新增 plans / progress / tutors / units 四个集合
   ========================================================== */
(function(){
  'use strict';
  if(typeof Views === 'undefined') return;

  var TS = { pcls: '', ttype: '', stype: '', specId: '' };
  var SUBJ = ['科学','语文','数学','英语','道德与法治','体育与健康','艺术','劳动','信息科技','其他'];
  function clsList(){ return (Store.db.settings.classes || []); }
  function subj(){ return Store.db.settings.subject || '科学'; }
  function curTerm(){ return Store.db.settings.term || ''; }
  function byDateDesc(a, b){ return (b.date || '') < (a.date || '') ? -1 : 1; }
  function clip(s, n){ s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; }
  function weekStart(){ return D.mon(D.ts()); }

  /* ==========================================================
     1. 备课教案（普通型）
     ========================================================== */
  function planFields(){
    return [
      { k: 'date', label: '上课日期', type: 'date', req: true },
      { k: 'classId', label: '班级', type: 'select', options: clsList(), req: true },
      { k: 'subject', label: '学科', type: 'select', options: SUBJ },
      { k: 'lessonType', label: '课型', type: 'select', options: ['新授课', '实验课', '复习课', '练习课', '讲评课', '跨学科主题'] },
      { k: 'topic', label: '课题', req: true, span: true, ph: '例如：用感官观察一杯水' },
      { k: 'objectives', label: '教学目标（可对标核心素养）', type: 'textarea', span: true, ph: '科学观念… 科学思维… 探究实践… 态度责任…' },
      { k: 'keyPoints', label: '重点 / 难点', type: 'textarea', span: true, ph: '重点：…\n难点：…' },
      { k: 'prep', label: '教学准备', span: true, ph: '器材、课件、学习单、分组安排…' },
      { k: 'process', label: '教学过程', type: 'textarea', span: true, ph: '一、导入（3′）…\n二、探究（20′）…\n三、研讨（10′）…\n四、小结与作业（7′）…' },
      { k: 'board', label: '板书设计', type: 'textarea', span: true, ph: '课题居中，左侧要点、右侧图示…' },
      { k: 'homework', label: '作业布置（含分层）', span: true, ph: '基础题（人人必做）／提高题（选做）／实践题' },
      { k: 'reflection', label: '课后反思', type: 'textarea', span: true, ph: '课后 5 分钟写三句：哪步顺、哪步卡、下次改什么' }
    ];
  }
  var TPL = {
    process: '一、导入（3′）：\n二、探究（20′）：\n三、研讨（10′）：\n四、小结与作业（7′）：',
    board: '课题：\n要点：\n图示/记录：',
    homework: '基础（必做）：\n提高（选做）：\n实践（一周内）：'
  };
  function planModal(values, title, id){
    formModal({
      title: title, wide: true, fields: planFields(), values: values,
      extra: (id ? '<div style="margin:-4px 0 6px"><button type="button" class="btn sm danger" data-act="plan-del" data-id="' + id + '">删除这份教案</button></div>' : '')
        + '<div class="note" style="margin:0 0 10px">教案留白栏可只写关键词；点「填入教案框架」自动补上教学过程 / 板书 / 作业的骨架，再按需改。</div>'
        + '<div style="margin:-4px 0 8px"><button type="button" class="btn sm soft" data-act="plan-tpl">填入教案框架</button></div>',
      onSave: function(v){
        if(id){ Store.update('plans', id, v); toast('教案已保存'); }
        else { Store.add('plans', Object.assign({ term: curTerm() }, v)); toast('已保存教案'); }
      }
    });
  }
  Views.plan = function(){
    var all = Store.all('plans').slice().sort(byDateDesc);
    var list = TS.pcls ? all.filter(function(p){ return p.classId === TS.pcls; }) : all;
    var ws = weekStart();
    var thisWeek = all.filter(function(p){ return p.date && p.date >= ws && p.date <= D.add(ws, 6); }).length;
    var hasRefl = all.filter(function(p){ return p.reflection && p.reflection.trim(); }).length;
    var classes = {};
    all.forEach(function(p){ if(p.classId) classes[p.classId] = 1; });
    var cards = list.length ? list.map(function(p){
      return '<div class="card tp-card">'
        + '<div class="tp-head"><div>'
        + '<div class="tp-title">' + esc(p.topic || '未命名教案') + '</div>'
        + '<div class="tp-meta">' + tag(p.classId || '未填班级', 'p') + tag(p.lessonType || '新授课') + tag(p.subject || '') + '<span>' + esc(D.mdw(p.date)) + '</span>'
        + (p.reflection && p.reflection.trim() ? tag('已写反思', 'g') : '') + '</div></div>'
        + '<div class="tp-acts"><button class="btn xs ghost" data-act="plan-edit" data-id="' + p.id + '">编辑</button>'
        + '<button class="btn xs ghost" data-act="plan-dup" data-id="' + p.id + '">复制一份</button></div></div>'
        + (p.objectives ? '<div class="tp-line"><b>目标</b><span>' + nl2br(p.objectives) + '</span></div>' : '')
        + (p.keyPoints ? '<div class="tp-line"><b>重难点</b><span>' + nl2br(p.keyPoints) + '</span></div>' : '')
        + (p.prep ? '<div class="tp-line"><b>准备</b><span>' + nl2br(p.prep) + '</span></div>' : '')
        + ((p.process || p.board || p.homework || p.reflection)
            ? '<details class="tp-more"><summary>展开教学过程 / 板书 / 作业 / 反思</summary>'
              + (p.process ? '<div class="tp-line"><b>过程</b><span>' + nl2br(p.process) + '</span></div>' : '')
              + (p.board ? '<div class="tp-line"><b>板书</b><span>' + nl2br(p.board) + '</span></div>' : '')
              + (p.homework ? '<div class="tp-line"><b>作业</b><span>' + nl2br(p.homework) + '</span></div>' : '')
              + (p.reflection ? '<div class="tp-line"><b>反思</b><span>' + nl2br(p.reflection) + '</span></div>' : '')
              + '</details>'
            : '')
        + '</div>';
    }).join('') : '<div class="card">' + emptyBox('这一栏还没有教案', '点右上角「+ 新建教案」，3 分钟记一份简案') + '</div>';

    return '<div class="page-head">'
      + '<div><h1 class="page-title">备课教案</h1>'
      + '<div class="page-sub"><span class="tag p">普通型</span> 每课一页：课题、目标、重难点、过程、板书、作业、反思；想写详案就多填几栏，想记简案只写课题和过程也行</div></div>'
      + '<div class="head-acts"><button class="btn primary" data-act="plan-add">+ 新建教案</button></div>'
      + '</div>'
      + '<div class="grid g4 keep" style="margin-bottom:14px">'
      + statCard('教案总数', all.length, '份') + statCard('本周教案', thisWeek, '份') + statCard('已写反思', hasRefl, '份') + statCard('覆盖班级', Object.keys(classes).length, '个')
      + '</div>'
      + '<div class="card">'
      + '<div class="toolbar"><select data-act="tp-pcls" style="max-width:180px"><option value="">全部班级（' + all.length + ' 份）</option>'
      + clsList().map(function(c){ return '<option value="' + esc(c) + '" ' + (TS.pcls === c ? 'selected' : '') + '>' + esc(c) + '</option>'; }).join('')
      + '</select><div class="note" style="margin:0">按上课日期倒序 · 数据保存在本机，可在「设置备份」里导出</div></div>'
      + '</div>'
      + '<div class="tp-list">' + cards + '</div>';
  };
  Actions['tp-pcls'] = function(){};
  document.addEventListener('change', function(e){
    var sel = e.target.closest && e.target.closest('#view select[data-act="tp-pcls"]');
    if(sel){ TS.pcls = sel.value; App.render(); }
    var sel2 = e.target.closest && e.target.closest('#view select[data-act="tp-ttype"]');
    if(sel2){ TS.ttype = sel2.value; App.render(); }
    var sel3 = e.target.closest && e.target.closest('#view select[data-act="tp-stype"]');
    if(sel3){ TS.stype = sel3.value; App.render(); }
  });
  Actions['plan-add'] = function(){
    planModal({ date: D.ts(), classId: clsList()[0] || '', subject: subj(), lessonType: '新授课' }, '新建教案');
  };
  Actions['plan-edit'] = function(ds){
    var p = Store.get('plans', ds.id); if(!p) return;
    planModal(p, '编辑教案', p.id);
  };
  Actions['plan-del'] = function(ds){
    if(confirmDo('确定删除这份教案？删除后不可恢复。')){ closeModal(); Store.remove('plans', ds.id); toast('已删除'); }
  };
  Actions['plan-dup'] = function(ds){
    var p = Store.get('plans', ds.id); if(!p) return;
    var v = Object.assign({}, p); delete v.id; delete v.createdAt;
    v.date = D.ts();
    planModal(v, '复制为新教案（改一下日期和课题即可）');
  };
  Actions['plan-tpl'] = function(){
    ['process', 'board', 'homework'].forEach(function(k){
      var el = document.querySelector('#mform [name="' + k + '"]');
      if(el && !el.value.trim()) el.value = TPL[k];
    });
    toast('已填入教案框架，可按需修改');
  };

  /* ==========================================================
     2. 教学进度（普通型）
     ========================================================== */
  function progFields(){
    return [
      { k: 'week', label: '周次', type: 'number', req: true, min: 1, max: 30, ph: '第几周' },
      { k: 'unit', label: '单元', req: true, ph: '例如：第一单元 观察与测量' },
      { k: 'topic', label: '课题 / 内容', req: true, span: true },
      { k: 'hours', label: '计划课时', type: 'number', req: true, min: 1, max: 20 },
      { k: 'status', label: '状态', type: 'select', options: ['未开始', '进行中', '已完成'] },
      { k: 'note', label: '备注', type: 'textarea', span: true, ph: '实验安排、器材、调整原因…' }
    ];
  }
  function progTone(s){ return s === '已完成' ? 'g' : s === '进行中' ? 'p' : ''; }
  Views.progress = function(){
    var all = Store.all('progress').slice().sort(function(a, b){
      return (Number(a.week) - Number(b.week)) || ((a.unit || '') < (b.unit || '') ? -1 : 1);
    });
    var planned = all.reduce(function(n, p){ return n + (Number(p.hours) || 0); }, 0);
    var doneH = all.filter(function(p){ return p.status === '已完成'; }).reduce(function(n, p){ return n + (Number(p.hours) || 0); }, 0);
    var doing = all.filter(function(p){ return p.status === '进行中'; }).length;
    var pct = planned ? Math.round(doneH / planned * 100) : 0;
    var rows = all.map(function(p){
      var next = p.status === '未开始' ? '开始' : p.status === '进行中' ? '标记完成' : '重置';
      return '<tr>'
        + '<td style="white-space:nowrap"><b>第' + esc(p.week) + '周</b></td>'
        + '<td><div style="font-weight:600;color:var(--ink)">' + esc(p.unit) + '</div>'
        + '<div style="font-size:12.5px;color:var(--ink-2);margin-top:2px">' + esc(p.topic) + (p.note ? ' · ' + esc(clip(p.note, 40)) : '') + '</div></td>'
        + '<td style="white-space:nowrap">' + esc(p.hours) + ' 课时</td>'
        + '<td>' + tag(p.status || '未开始', progTone(p.status)) + '</td>'
        + '<td style="white-space:nowrap;text-align:right">'
        + '<button class="btn xs soft" data-act="prog-next" data-id="' + p.id + '" title="点一下推进状态">' + next + '</button> '
        + '<button class="btn xs ghost" data-act="prog-edit" data-id="' + p.id + '">编辑</button></td>'
        + '</tr>';
    }).join('');
    return '<div class="page-head">'
      + '<div><h1 class="page-title">教学进度</h1>'
      + '<div class="page-sub"><span class="tag p">普通型</span> ' + esc(curTerm()) + ' 学期教学计划与进度：按周排单元，点「开始 / 标记完成」自动算进度</div></div>'
      + '<div class="head-acts"><button class="btn primary" data-act="prog-add">+ 添加进度</button></div>'
      + '</div>'
      + '<div class="grid g4 keep" style="margin-bottom:14px">'
      + statCard('计划课时', planned, '节') + statCard('已完成', doneH, '节') + statCard('完成率', pct, '%') + statCard('进行中', doing, '项')
      + '</div>'
      + '<div class="card"><div class="card-h"><div class="card-t">学期进度表 <small>共 ' + all.length + ' 条</small></div></div>'
      + (all.length
          ? '<div style="margin-bottom:12px">' + progLine(pct, '已完成 ' + doneH + ' / ' + planned + ' 课时', pct >= 100 ? 'g' : 'w') + '</div>'
            + '<div class="tbl-wrap"><table><thead><tr><th>周次</th><th>单元 / 课题</th><th>课时</th><th>状态</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
          : emptyBox('还没有进度记录', '点右上角「+ 添加进度」，按周把本学期的单元排进来'))
      + '</div>'
      + '<div class="note" style="margin-top:12px">义务教育课程方案要求科学课总课时占比 ≥ 10%，排完可对照课表里的每周节数核一下；临时调整直接在备注里写明原因。</div>';
  };
  Actions['prog-add'] = function(){
    var maxW = Store.all('progress').reduce(function(n, p){ return Math.max(n, Number(p.week) || 0); }, 0);
    formModal({
      title: '添加教学进度', fields: progFields(),
      values: { week: maxW ? maxW + 1 : 1, hours: 1, status: '未开始' },
      onSave: function(v){ Store.add('progress', v); toast('已添加进度'); }
    });
  };
  Actions['prog-edit'] = function(ds){
    var p = Store.get('progress', ds.id); if(!p) return;
    formModal({
      title: '编辑教学进度', fields: progFields(), values: p,
      extra: '<div style="margin:-4px 0 6px"><button type="button" class="btn sm danger" data-act="prog-del" data-id="' + p.id + '">删除这条</button></div>',
      onSave: function(v){ Store.update('progress', p.id, v); toast('已保存'); }
    });
  };
  Actions['prog-del'] = function(ds){
    if(confirmDo('确定删除这条进度记录？')){ closeModal(); Store.remove('progress', ds.id); toast('已删除'); }
  };
  Actions['prog-next'] = function(ds){
    var p = Store.get('progress', ds.id); if(!p) return;
    var next = p.status === '未开始' ? '进行中' : p.status === '进行中' ? '已完成' : '未开始';
    Store.update('progress', p.id, { status: next });
    toast('第' + p.week + '周 · ' + p.unit + ' → ' + next);
  };

  /* ==========================================================
     3. 辅导记录（普通型）
     ========================================================== */
  function tutorFields(){
    return [
      { k: 'date', label: '辅导日期', type: 'date', req: true },
      { k: 'type', label: '类型', type: 'select', options: ['培优', '补差', '个别辅导', '心理疏导', '竞赛辅导'] },
      { k: 'student', label: '学生姓名', req: true, ph: '可填 1—3 人' },
      { k: 'classId', label: '班级', type: 'select', options: clsList() },
      { k: 'subject', label: '学科', type: 'select', options: SUBJ },
      { k: 'duration', label: '时长（分钟）', type: 'number', min: 1, max: 240 },
      { k: 'effect', label: '本次效果', type: 'select', options: ['明显提升', '基本达标', '需持续跟进'] },
      { k: 'followUp', label: '下次跟进日期', type: 'date' },
      { k: 'content', label: '辅导内容', type: 'textarea', span: true, req: true, ph: '练了什么、卡在哪、用了什么方法…' },
      { k: 'note', label: '备注', type: 'textarea', span: true, ph: '与家长沟通情况、需要的材料等' }
    ];
  }
  Views.tutor = function(){
    var all = Store.all('tutors').slice().sort(byDateDesc);
    var list = TS.ttype ? all.filter(function(t){ return t.type === TS.ttype; }) : all;
    var mins = all.reduce(function(n, t){ return n + (Number(t.duration) || 0); }, 0);
    var names = {}; all.forEach(function(t){ if(t.student) names[t.student] = 1; });
    var pending = all.filter(function(t){ return t.followUp && t.followUp <= D.ts() && !t.done; });
    var items = list.length ? list.map(function(t){
      var pend = t.followUp && t.followUp <= D.ts() && !t.done;
      return '<div class="row" style="align-items:flex-start">'
        + '<div class="row-main">'
        + '<div class="row-t">' + tag(t.type || '个别辅导', t.type === '培优' ? 'g' : t.type === '补差' ? 'w' : 'p') + ' ' + esc(t.student || '') + (t.classId ? ' <small style="font-weight:400;color:var(--muted)">' + esc(t.classId) + '</small>' : '') + '</div>'
        + '<div class="row-s">' + esc(D.md(t.date)) + ' · ' + esc(t.subject || '') + ' · ' + esc(t.duration || 0) + ' 分钟 · 效果：' + esc(t.effect || '—') + '</div>'
        + '<div style="font-size:13px;color:var(--ink-2);margin-top:5px;line-height:1.65">' + nl2br(t.content || '') + '</div>'
        + (t.note ? '<div style="font-size:12px;color:var(--muted);margin-top:4px">备注：' + esc(t.note) + '</div>' : '')
        + (t.followUp ? '<div style="margin-top:6px">' + (t.done ? tag('已跟进', 'g') : (pend ? tag('待跟进 · ' + D.rel(t.followUp) + '（' + D.md(t.followUp) + '）', 'd') : tag('下次跟进 ' + D.md(t.followUp), ''))) + '</div>' : '')
        + '</div>'
        + '<div class="row-acts">'
        + ((t.followUp && !t.done) ? '<button class="btn xs soft" data-act="tutor-done" data-id="' + t.id + '">跟进完成</button> ' : '')
        + '<button class="btn xs ghost" data-act="tutor-edit" data-id="' + t.id + '">编辑</button></div>'
        + '</div>';
    }).join('') : '<div class="card">' + emptyBox('还没有辅导记录', '点右上角「+ 新增辅导」，培优、补差、个别谈心都能记') + '</div>';

    return '<div class="page-head">'
      + '<div><h1 class="page-title">辅导记录</h1>'
      + '<div class="page-sub"><span class="tag p">普通型</span> 培优补差、个别辅导、心理疏导一次一条；填了「下次跟进日期」会自动提醒</div></div>'
      + '<div class="head-acts"><button class="btn primary" data-act="tutor-add">+ 新增辅导</button></div>'
      + '</div>'
      + '<div class="grid g4 keep" style="margin-bottom:14px">'
      + statCard('辅导次数', all.length, '次') + statCard('累计时长', mins, '分钟') + statCard('覆盖学生', Object.keys(names).length, '人') + statCard('待跟进', pending.length, '项')
      + '</div>'
      + (pending.length ? '<div class="note" style="margin:0 0 12px;border-left:3px solid var(--danger-d)"><b>今天要跟进：</b>'
          + pending.slice(0, 5).map(function(t){ return esc(t.student) + '（' + esc(D.md(t.followUp)) + '）'; }).join('、') + '</div>' : '')
      + '<div class="card"><div class="toolbar"><select data-act="tp-ttype" style="max-width:170px"><option value="">全部类型（' + all.length + ' 条）</option>'
      + ['培优', '补差', '个别辅导', '心理疏导', '竞赛辅导'].map(function(t){ return '<option value="' + t + '" ' + (TS.ttype === t ? 'selected' : '') + '>' + t + '</option>'; }).join('')
      + '</select></div></div>'
      + '<div class="card" style="margin-top:0">' + items + '</div>';
  };
  Actions['tutor-add'] = function(){
    formModal({
      title: '新增辅导记录', fields: tutorFields(), wide: true,
      values: { date: D.ts(), type: '补差', classId: clsList()[0] || '', subject: subj(), duration: 20, effect: '基本达标' },
      onSave: function(v){ Store.add('tutors', v); toast('已记录'); }
    });
  };
  Actions['tutor-edit'] = function(ds){
    var t = Store.get('tutors', ds.id); if(!t) return;
    formModal({
      title: '编辑辅导记录', fields: tutorFields(), wide: true, values: t,
      extra: '<div style="margin:-4px 0 6px"><button type="button" class="btn sm danger" data-act="tutor-del" data-id="' + t.id + '">删除这条</button></div>',
      onSave: function(v){ Store.update('tutors', t.id, v); toast('已保存'); }
    });
  };
  Actions['tutor-del'] = function(ds){
    if(confirmDo('确定删除这条辅导记录？')){ closeModal(); Store.remove('tutors', ds.id); toast('已删除'); }
  };
  Actions['tutor-done'] = function(ds){
    Store.update('tutors', ds.id, { done: true }); toast('已标记跟进完成');
  };

  /* ==========================================================
     4. 单元设计（专业型 · 大单元教学设计）
     ========================================================== */
  function unitFields(){
    return [
      { k: 'title', label: '单元主题', req: true, span: true, ph: '例如：第一单元《观察与测量》' },
      { k: 'subject', label: '学科', type: 'select', options: SUBJ },
      { k: 'grade', label: '年级', type: 'select', options: ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'] },
      { k: 'periods', label: '课时数', type: 'number', min: 1, max: 40 },
      { k: 'status', label: '实施状态', type: 'select', options: ['设计中', '实施中', '已实施'] },
      { k: 'bigIdea', label: '大概念 / 驱动问题', type: 'textarea', span: true, ph: '学生学完这一单元，应该能回答的一个大问题…' },
      { k: 'goals', label: '单元目标（对标核心素养）', type: 'textarea', span: true, ph: '科学观念 / 科学思维 / 探究实践 / 态度责任，各写 1—2 条' },
      { k: 'tasks', label: '课时任务链', type: 'textarea', span: true, ph: '第 1 课时：…\n第 2 课时：…\n第 3 课时：…' },
      { k: 'assess', label: '评价任务 / 表现性证据', type: 'textarea', span: true, ph: '这件事做出来，就算学会了：…' },
      { k: 'resources', label: '资源与器材', span: true, ph: '实验器材、学习单、校外资源…' }
    ];
  }
  function unitTone(s){ return s === '已实施' ? 'g' : s === '实施中' ? 'p' : ''; }
  Views.unit = function(){
    var all = Store.all('units').slice().sort(function(a, b){ return (b.createdAt || '') < (a.createdAt || '') ? -1 : 1; });
    var periods = all.reduce(function(n, u){ return n + (Number(u.periods) || 0); }, 0);
    var doing = all.filter(function(u){ return u.status === '实施中'; }).length;
    var done = all.filter(function(u){ return u.status === '已实施'; }).length;
    var cards = all.length ? all.map(function(u){
      return '<div class="card tp-card">'
        + '<div class="tp-head"><div>'
        + '<div class="tp-title">' + esc(u.title || '未命名单元') + '</div>'
        + '<div class="tp-meta">' + tag(u.subject || '') + tag(u.grade || '') + tag(u.status || '设计中', unitTone(u.status)) + '<span>' + esc(u.periods || 0) + ' 课时</span></div></div>'
        + '<div class="tp-acts"><button class="btn xs ghost" data-act="unit-edit" data-id="' + u.id + '">编辑</button></div></div>'
        + (u.bigIdea ? '<div class="tp-line"><b>大概念</b><span>' + nl2br(u.bigIdea) + '</span></div>' : '')
        + (u.goals ? '<div class="tp-line"><b>目标</b><span>' + nl2br(u.goals) + '</span></div>' : '')
        + ((u.tasks || u.assess || u.resources)
            ? '<details class="tp-more"><summary>展开课时任务链 / 评价任务 / 资源</summary>'
              + (u.tasks ? '<div class="tp-line"><b>任务链</b><span>' + nl2br(u.tasks) + '</span></div>' : '')
              + (u.assess ? '<div class="tp-line"><b>评价</b><span>' + nl2br(u.assess) + '</span></div>' : '')
              + (u.resources ? '<div class="tp-line"><b>资源</b><span>' + nl2br(u.resources) + '</span></div>' : '')
              + '</details>'
            : '')
        + '</div>';
    }).join('') : '<div class="card">' + emptyBox('还没有单元设计', '点右上角「+ 新建单元」，按大概念 → 目标 → 任务链 → 评价四步写') + '</div>';

    return '<div class="page-head">'
      + '<div><h1 class="page-title">单元设计</h1>'
      + '<div class="page-sub"><span class="tag d">专业型</span> 大单元教学设计：大概念 / 驱动问题 → 素养目标 → 课时任务链 → 评价任务，教研、公开课、区里交材料直接打印这一页</div></div>'
      + '<div class="head-acts"><button class="btn primary" data-act="unit-add">+ 新建单元</button></div>'
      + '</div>'
      + '<div class="grid g4 keep" style="margin-bottom:14px">'
      + statCard('单元数', all.length, '个') + statCard('覆盖课时', periods, '节') + statCard('实施中', doing, '个') + statCard('已实施', done, '个')
      + '</div>'
      + '<div class="tp-list">' + cards + '</div>'
      + '<div class="note" style="margin-top:12px">写单元设计的小顺序：先用一句话写下「学完能回答的大问题」，再把课标里对应的素养目标抄成 2—4 条，然后把每一课时写成一个学生要做的事（不是老师要讲的点），最后想一件事证明学生真的学会了。</div>';
  };
  Actions['unit-add'] = function(){
    formModal({
      title: '新建单元设计', fields: unitFields(), wide: true,
      values: { subject: subj(), grade: '二年级', periods: 4, status: '设计中' },
      onSave: function(v){ Store.add('units', v); toast('已保存单元设计'); }
    });
  };
  Actions['unit-edit'] = function(ds){
    var u = Store.get('units', ds.id); if(!u) return;
    formModal({
      title: '编辑单元设计', fields: unitFields(), wide: true, values: u,
      extra: '<div style="margin:-4px 0 6px"><button type="button" class="btn sm danger" data-act="unit-del" data-id="' + u.id + '">删除这个单元</button></div>',
      onSave: function(v){ Store.update('units', u.id, v); toast('已保存'); }
    });
  };
  Actions['unit-del'] = function(ds){
    if(confirmDo('确定删除这个单元设计？')){ closeModal(); Store.remove('units', ds.id); toast('已删除'); }
  };

  /* ==========================================================
     5. 调课代课（普通型 · 临时调整留痕）
     ========================================================== */
  function swapFields(){
    var n = Math.max(8, (Store.db.settings.periods || []).length);
    var pds = []; for(var i = 1; i <= n; i++) pds.push('第' + i + '节');
    return [
      { k: 'date', label: '原上课日期', type: 'date', req: true },
      { k: 'period', label: '节次', type: 'select', options: pds },
      { k: 'classId', label: '班级', type: 'select', options: clsList() },
      { k: 'subject', label: '学科', type: 'select', options: SUBJ },
      { k: 'type', label: '类型', type: 'select', options: ['调课', '代课', '停课', '补课'] },
      { k: 'fromTeacher', label: '原任课教师', ph: '自己上的课填自己名字' },
      { k: 'toTeacher', label: '代课教师 / 调课对象', ph: '谁来上 / 和谁换' },
      { k: 'newDate', label: '调整后日期', type: 'date', hint: '调课、补课填新时间；代课可不填' },
      { k: 'newPeriod', label: '调整后节次', type: 'select', options: [{ v: '', t: '（不变）' }].concat(pds.map(function(p){ return { v: p, t: p }; })) },
      { k: 'status', label: '状态', type: 'select', options: ['待确认', '已确认', '已完成'] },
      { k: 'reason', label: '原因', span: true, ph: '外出培训 / 病假 / 学校活动冲突 / 器材占用…' },
      { k: 'note', label: '备注', type: 'textarea', span: true, ph: '通知了谁、作业怎么衔接、调课是否已报教务处…' }
    ];
  }
  function swapTypeTone(t){ return t === '调课' ? 'p' : t === '代课' ? 'w' : t === '停课' ? 'd' : 'g'; }
  function swapStatTone(s){ return s === '已完成' ? 'g' : s === '已确认' ? 'p' : 'w'; }
  Views.swap = function(){
    var all = Store.all('swaps').slice().sort(byDateDesc);
    var list = TS.stype ? all.filter(function(x){ return x.type === TS.stype; }) : all;
    var month = D.ts().slice(0, 7);
    var thisMonth = all.filter(function(x){ return (x.date || '').slice(0, 7) === month; }).length;
    var pending = all.filter(function(x){ return (x.status || '待确认') === '待确认'; }).length;
    var done = all.filter(function(x){ return x.status === '已完成'; }).length;
    var rows = list.map(function(x){
      return '<tr>'
        + '<td style="white-space:nowrap"><b>' + esc(D.md(x.date)) + '</b><div style="font-size:12px;color:var(--muted)">' + esc(x.period || '') + '</div></td>'
        + '<td>' + tag(x.type || '调课', swapTypeTone(x.type)) + '</td>'
        + '<td><div style="font-weight:600;color:var(--ink)">' + esc(x.classId || '') + ' · ' + esc(x.subject || '') + '</div>'
        + '<div style="font-size:12.5px;color:var(--ink-2);margin-top:2px">' + esc(x.fromTeacher || '我') + ' → ' + esc(x.toTeacher || '待定')
        + (x.newDate ? ' · 改到 ' + esc(D.md(x.newDate)) + (x.newPeriod ? ' ' + esc(x.newPeriod) : '') : '') + '</div></td>'
        + '<td style="font-size:12.5px;color:var(--ink-2);line-height:1.65">' + esc(x.reason || '—')
        + (x.note ? '<div style="font-size:12px;color:var(--muted);margin-top:2px">' + esc(clip(x.note, 34)) + '</div>' : '') + '</td>'
        + '<td>' + tag(x.status || '待确认', swapStatTone(x.status)) + '</td>'
        + '<td style="white-space:nowrap;text-align:right">'
        + ((x.status || '待确认') === '待确认' ? '<button class="btn xs soft" data-act="swap-ok" data-id="' + x.id + '">确认</button> ' : '')
        + '<button class="btn xs ghost" data-act="swap-edit" data-id="' + x.id + '">编辑</button></td>'
        + '</tr>';
    }).join('');
    return '<div class="page-head">'
      + '<div><h1 class="page-title">调课代课</h1>'
      + '<div class="page-sub"><span class="tag p">普通型</span> 谁和谁换课、谁替谁上、停课补课都记一条；点「确认」留痕，月底交教务处或算代课量时直接看这页</div></div>'
      + '<div class="head-acts"><button class="btn primary" data-act="swap-add">+ 记录调代课</button></div>'
      + '</div>'
      + '<div class="grid g4 keep" style="margin-bottom:14px">'
      + statCard('调代课记录', all.length, '条') + statCard('本月', thisMonth, '条') + statCard('待确认', pending, '条') + statCard('已完成', done, '条')
      + '</div>'
      + '<div class="card"><div class="toolbar"><select data-act="tp-stype" style="max-width:170px"><option value="">全部类型（' + all.length + ' 条）</option>'
      + ['调课', '代课', '停课', '补课'].map(function(t){ return '<option value="' + t + '" ' + (TS.stype === t ? 'selected' : '') + '>' + t + '</option>'; }).join('')
      + '</select><div class="note" style="margin:0">按原上课日期倒序 · 调课和代课要提前和对方、班主任、家长确认好</div></div></div>'
      + '<div class="card" style="margin-top:0">'
      + (all.length
          ? '<div class="tbl-wrap"><table><thead><tr><th>原上课时间</th><th>类型</th><th>班级 / 调整去向</th><th>原因与备注</th><th>状态</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
          : emptyBox('还没有调课代课记录', '点右上角「+ 记录调代课」，临时调整留个痕，避免漏课或课时对不上'))
      + '</div>'
      + '<div class="note" style="margin-top:12px">小提醒：代课尽量提前一天说好并写明作业如何衔接；调课涉及两个班时间，确认后再记录，状态改为「已确认」。</div>';
  };
  Actions['swap-add'] = function(){
    formModal({
      title: '记录调课代课', fields: swapFields(), wide: true,
      values: { date: D.ts(), period: '第1节', classId: clsList()[0] || '', subject: subj(), type: '代课', status: '待确认', newPeriod: '' },
      onSave: function(v){ Store.add('swaps', v); toast('已记录调代课'); }
    });
  };
  Actions['swap-edit'] = function(ds){
    var x = Store.get('swaps', ds.id); if(!x) return;
    formModal({
      title: '编辑调代课记录', fields: swapFields(), wide: true, values: x,
      extra: '<div style="margin:-4px 0 6px"><button type="button" class="btn sm danger" data-act="swap-del" data-id="' + x.id + '">删除这条</button></div>',
      onSave: function(v){ Store.update('swaps', x.id, v); toast('已保存'); }
    });
  };
  Actions['swap-del'] = function(ds){
    if(confirmDo('确定删除这条调代课记录？')){ closeModal(); Store.remove('swaps', ds.id); toast('已删除'); }
  };
  Actions['swap-ok'] = function(ds){
    Store.update('swaps', ds.id, { status: '已确认' }); toast('已确认，相关老师都知情了吗？');
  };

  /* ==========================================================
     6. 命题双向细目表（专业型 · 命题 / 审题 / 交材料）
     ========================================================== */
  var LEVELS = ['记忆', '理解', '应用', '综合'];
  var QTYPES = ['选择题', '填空题', '判断题', '实验探究', '简答', '计算', '综合'];
  var DIFFS = ['易', '中', '难'];
  var GRADES = ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'];
  function specFields(){
    return [
      { k: 'title', label: '试卷 / 检测名称', req: true, span: true, ph: '例如：三年级上册 第一单元《观察与测量》单元检测' },
      { k: 'subject', label: '学科', type: 'select', options: SUBJ },
      { k: 'grade', label: '年级', type: 'select', options: GRADES },
      { k: 'examType', label: '类型', type: 'select', options: ['单元测验', '期中考试', '期末考试', '月考', '随堂小测'] },
      { k: 'totalScore', label: '满分', type: 'number', req: true, min: 10, max: 200 },
      { k: 'date', label: '考试日期', type: 'date' },
      { k: 'status', label: '状态', type: 'select', options: ['命题中', '已审校', '已使用'] },
      { k: 'note', label: '命题说明', type: 'textarea', span: true, ph: '考查范围、课标依据、命题意图、难度预设…' }
    ];
  }
  function specItemFields(){
    return [
      { k: 'no', label: '题号', req: true, ph: '1 / 二.3' },
      { k: 'type', label: '题型', type: 'select', options: QTYPES },
      { k: 'level', label: '认知层次', type: 'select', options: LEVELS },
      { k: 'difficulty', label: '难度', type: 'select', options: DIFFS },
      { k: 'score', label: '分值', type: 'number', req: true, min: 1, max: 100 },
      { k: 'content', label: '考查内容 / 知识点', req: true, span: true, ph: '例如：用扇闻法观察气味；能用感官描述物体特征' },
      { k: 'note', label: '备注', span: true, ph: '对应课标条目、易错点、改编来源…' }
    ];
  }
  function specStatTone(s){ return s === '已使用' ? 'g' : s === '已审校' ? 'p' : ''; }
  function itemNo(i){ var m = String(i.no || '').match(/\d+(\.\d+)?/); return m ? parseFloat(m[0]) : 999; }
  function specItems(sid){
    return Store.all('specItems').filter(function(i){ return i.specId === sid; }).slice().sort(function(a, b){
      return (itemNo(a) - itemNo(b)) || ((a.createdAt || '') < (b.createdAt || '') ? -1 : 1);
    });
  }
  function sumScore(items){ return items.reduce(function(n, i){ return n + (Number(i.score) || 0); }, 0); }
  function distRow(label, n, sc, total){
    var pct = total ? Math.round(sc / total * 100) : 0;
    return '<div class="sp-drow"><span class="sp-dk">' + esc(label) + '</span>'
      + '<span class="sp-dbar"><i style="width:' + pct + '%"></i></span>'
      + '<span class="sp-dv">' + n + ' 题 · ' + sc + ' 分 · ' + pct + '%</span></div>';
  }
  function spDist(items, key, keys){
    var total = sumScore(items);
    return keys.map(function(k){
      var arr = items.filter(function(i){ return i[key] === k; });
      var sc = sumScore(arr);
      return { k: k, n: arr.length, sc: sc, pct: total ? Math.round(sc / total * 100) : 0 };
    });
  }

  Views.spec = function(){
    var specs = Store.all('specs').slice().sort(function(a, b){ return (b.date || '') < (a.date || '') ? -1 : 1; });
    if(TS.specId){
      var cur = Store.get('specs', TS.specId);
      if(cur) return specDetail(cur);
      TS.specId = '';
    }
    var totalItems = 0, ready = 0;
    var cards = specs.map(function(s){
      var items = specItems(s.id), sum = sumScore(items);
      totalItems += items.length;
      if(s.status === '已审校' || s.status === '已使用') ready++;
      var ok = Number(s.totalScore) === sum && sum > 0;
      return '<div class="card tp-card">'
        + '<div class="tp-head"><div>'
        + '<div class="tp-title">' + esc(s.title || '未命名细目表') + '</div>'
        + '<div class="tp-meta">' + tag(s.subject || '') + tag(s.grade || '') + tag(s.examType || '') + tag(s.status || '命题中', specStatTone(s.status)) + '<span>' + esc(D.md(s.date)) + '</span></div></div>'
        + '<div class="tp-acts"><button class="btn xs soft" data-act="spec-open" data-id="' + s.id + '">查看细目表</button>'
        + '<button class="btn xs ghost" data-act="spec-edit" data-id="' + s.id + '">编辑</button></div></div>'
        + '<div class="tp-line"><b>进度</b><span>' + items.length + ' 道题 · 合计 ' + sum + ' 分 / 满分 ' + esc(s.totalScore) + ' 分 '
        + (sum === 0 ? tag('还没录题', '') : (ok ? tag('分值对得上', 'g') : (Number(s.totalScore) - sum > 0 ? tag('还差 ' + (Number(s.totalScore) - sum) + ' 分', 'w') : tag('超出 ' + (sum - Number(s.totalScore)) + ' 分', 'w')))) + '</span></div>'
        + (s.note ? '<div class="tp-line"><b>说明</b><span>' + nl2br(s.note) + '</span></div>' : '')
        + '</div>';
    }).join('');
    return '<div class="page-head">'
      + '<div><h1 class="page-title">命题双向细目表</h1>'
      + '<div class="page-sub"><span class="tag d">专业型</span> 内容 × 认知层次双向细目表：逐题登记题型、层次、难度和分值，自动汇总分值分布，命题、审题、交材料都用它</div></div>'
      + '<div class="head-acts"><button class="btn primary" data-act="spec-add">+ 新建细目表</button></div>'
      + '</div>'
      + '<div class="grid g4 keep" style="margin-bottom:14px">'
      + statCard('细目表', specs.length, '份') + statCard('覆盖题目', totalItems, '道') + statCard('已审校 / 已用', ready, '份') + statCard('命题中', specs.length - ready, '份')
      + '</div>'
      + '<div class="tp-list">' + (specs.length ? cards : '<div class="card">' + emptyBox('还没有细目表', '点右上角「+ 新建细目表」，先建一份，再逐题往里加') + '</div>') + '</div>'
      + '<div class="note" style="margin-top:12px">双向细目表的「双向」：横着看是认知层次（记忆 / 理解 / 应用 / 综合），竖着看是知识点 / 单元内容。先把要考的知识点列全，再给每个点分配层次和分值，最后对照分值合计是否等于满分。</div>';
  };

  function specDetail(spec){
    var items = specItems(spec.id);
    var sum = sumScore(items);
    var total = Number(spec.totalScore) || 0;
    var diff = total - sum;
    var rows = items.map(function(i){
      return '<tr>'
        + '<td style="white-space:nowrap"><b>' + esc(i.no || '') + '</b></td>'
        + '<td><div style="font-weight:600;color:var(--ink)">' + esc(i.content || '') + '</div>'
        + (i.note ? '<div style="font-size:12px;color:var(--muted);margin-top:2px">' + esc(i.note) + '</div>' : '') + '</td>'
        + '<td>' + tag(i.type || '', 'p') + '</td>'
        + '<td>' + tag(i.level || '', '') + '</td>'
        + '<td>' + tag(i.difficulty || '', i.difficulty === '难' ? 'd' : i.difficulty === '中' ? 'w' : 'g') + '</td>'
        + '<td style="white-space:nowrap"><b>' + esc(i.score) + '</b> 分</td>'
        + '<td style="white-space:nowrap;text-align:right">'
        + '<button class="btn xs ghost" data-act="specitem-edit" data-id="' + i.id + '">编辑</button> '
        + '<button class="btn xs ghost" data-act="specitem-del" data-id="' + i.id + '">删</button></td>'
        + '</tr>';
    }).join('');
    var lv = spDist(items, 'level', LEVELS);
    var tp = spDist(items, 'type', QTYPES).filter(function(x){ return x.n > 0; });
    var df = spDist(items, 'difficulty', DIFFS);
    return '<div class="sp-top">'
      + '<button class="btn sm ghost" data-act="spec-back">← 返回细目表列表</button>'
      + '<h1 class="page-title">' + esc(spec.title || '未命名细目表') + '</h1>'
      + '<div class="page-sub">' + tag(spec.subject || '') + tag(spec.grade || '') + tag(spec.examType || '') + tag(spec.status || '命题中', specStatTone(spec.status)) + ' 考试日期 ' + esc(D.md(spec.date)) + '</div>'
      + '<div class="sp-top-acts"><button class="btn ghost" data-act="spec-print">打印 / 存 PDF</button>'
      + '<button class="btn primary" data-act="specitem-add" data-id="' + spec.id + '">+ 添加题目</button></div>'
      + '</div>'
      + '<div class="grid g4 keep" style="margin-bottom:14px">'
      + statCard('题目数', items.length, '道') + statCard('分值合计', sum, '分') + statCard('满分', total, '分') + statCard(diff === 0 ? '分值校验' : diff > 0 ? '还差' : '超出满分', diff === 0 ? '正好' : Math.abs(diff), diff === 0 ? '' : '分')
      + '</div>'
      + '<div class="card"><div class="card-h"><div class="card-t">分值校验</div></div>'
      + (items.length
          ? progLine(total ? Math.min(100, sum / total * 100) : 0, '已分配 ' + sum + ' / ' + total + ' 分' + (diff === 0 ? ' · 正好' : diff > 0 ? ' · 还差 ' + diff + ' 分' : ' · 超出 ' + (-diff) + ' 分'), diff === 0 ? 'g' : 'w')
          : emptyBox('还没有题目', '点右上角「+ 添加题目」，一道题一行，录完自动汇总'))
      + '</div>'
      + (spec.note ? '<div class="note" style="margin-top:12px"><b>命题说明：</b>' + nl2br(spec.note) + '</div>' : '')
      + '<div class="card" style="margin-top:14px"><div class="card-h"><div class="card-t">双向细目表 <small>' + items.length + ' 道题 · ' + sum + ' 分</small></div></div>'
      + (items.length
          ? '<div class="tbl-wrap"><table><thead><tr><th>题号</th><th>考查内容 / 知识点</th><th>题型</th><th>认知层次</th><th>难度</th><th>分值</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
          : '<div class="note" style="margin:0">先把题目逐道加进来，下面的认知层次、题型、难度分布会自动统计。</div>')
      + '</div>'
      + (items.length ? '<div class="sp-grid">'
          + '<div class="card sp-panel"><div class="card-h"><div class="card-t">按认知层次</div></div>' + lv.map(function(x){ return distRow(x.k, x.n, x.sc, sum); }).join('')
          + '<div class="sp-tip">经验参考（小学单元测验）：记忆 + 理解 ≥ 50%，应用约 30%—40%，综合 ≤ 20%；具体比例按学科和教研组要求调整。</div></div>'
          + '<div class="card sp-panel"><div class="card-h"><div class="card-t">按题型</div></div>' + (tp.length ? tp.map(function(x){ return distRow(x.k, x.n, x.sc, sum); }).join('') : '<div class="note">暂无题型</div>')
          + '<div class="card-h" style="margin-top:14px"><div class="card-t">按难度</div></div>' + df.map(function(x){ return distRow(x.k, x.n, x.sc, sum); }).join('')
          + '<div class="sp-tip">经验参考：易 : 中 : 难 ≈ 7 : 2 : 1（单元测验）；期末可略提高中等题比例。难度按命题人预估填写。</div></div>'
          + '</div>' : '')
      + '';
  }

  Actions['spec-add'] = function(){
    formModal({
      title: '新建命题双向细目表', fields: specFields(), wide: true,
      values: { subject: subj(), grade: '三年级', examType: '单元测验', totalScore: 100, date: D.add(D.ts(), 7), status: '命题中' },
      onSave: function(v){ var s = Store.add('specs', v); TS.specId = s.id; App.render(); toast('已新建，下一步：逐题添加'); }
    });
  };
  Actions['spec-edit'] = function(ds){
    var s = Store.get('specs', ds.id); if(!s) return;
    formModal({
      title: '编辑细目表信息', fields: specFields(), wide: true, values: s,
      extra: '<div style="margin:-4px 0 6px"><button type="button" class="btn sm danger" data-act="spec-del" data-id="' + s.id + '">删除这份细目表（含题目）</button></div>',
      onSave: function(v){ Store.update('specs', s.id, v); toast('已保存'); }
    });
  };
  Actions['spec-del'] = function(ds){
    if(!confirmDo('删除这份细目表及其中所有题目？删除后不可恢复。')) return;
    Store.all('specItems').filter(function(i){ return i.specId === ds.id; }).forEach(function(i){ Store.remove('specItems', i.id); });
    closeModal(); TS.specId = ''; Store.remove('specs', ds.id); toast('已删除');
  };
  Actions['spec-open'] = function(ds){ TS.specId = ds.id; App.render(); };
  Actions['spec-back'] = function(){ TS.specId = ''; App.render(); };
  Actions['spec-print'] = function(){ window.print(); };
  Actions['specitem-add'] = function(ds){
    var sid = ds.id;
    var items = specItems(sid);
    formModal({
      title: '添加题目', fields: specItemFields(), wide: true,
      values: { no: String(items.length + 1), type: '选择题', level: '理解', difficulty: '易', score: 2 },
      onSave: function(v){ Store.add('specItems', Object.assign({ specId: sid }, v)); toast('已添加，可继续添加下一题'); }
    });
  };
  Actions['specitem-edit'] = function(ds){
    var it = Store.get('specItems', ds.id); if(!it) return;
    formModal({
      title: '编辑题目', fields: specItemFields(), wide: true, values: it,
      extra: '<div style="margin:-4px 0 6px"><button type="button" class="btn sm danger" data-act="specitem-del" data-id="' + it.id + '">删除这道题</button></div>',
      onSave: function(v){ Store.update('specItems', it.id, v); toast('已保存'); }
    });
  };
  Actions['specitem-del'] = function(ds){
    if(confirmDo('删除这道题？')){ Store.remove('specItems', ds.id); closeModal(); toast('已删除'); }
  };

})();
