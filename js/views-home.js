/* ==========================================================
   views-home.js · 今日校园 / 课表日程 / 作业反馈
   ========================================================== */

/* ---------- 公共计算 ---------- */
function hwStatus(a){
  const total = Q.total(a), sub = Q.sub(a), gr = Q.graded(a);
  if(total > 0 && gr >= total) return '已完成';
  const passed = a.dueDate && a.dueDate < D.ts();  // 已过截止
  if(gr > 0 || passed) return '批改中';
  return '待提交';
}
function hwTone(st){ return st === '已完成' ? 'g' : st === '批改中' ? 'w' : ''; }

function todaysCourses(){
  const wd = new Date().getDay() || 7;
  return Store.all('courses').filter(c => Number(c.day) === wd).sort((a, b) => a.period - b.period);
}
function nowPeriod(){
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const ps = Store.db.settings.periods || [];
  for(let i = 0; i < ps.length; i++){
    const m = String(ps[i]).match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
    if(!m) continue;
    const a = +m[1] * 60 + +m[2], b = +m[3] * 60 + +m[4];
    if(mins >= a && mins <= b) return i + 1;
  }
  return -1;
}

/* ---------- 今日聚焦：候选项打分 ---------- */
function focusItems(){
  const t = D.ts();
  const out = [];
  Store.all('todos').filter(x => x.status !== 'done').forEach(x => {
    let score = 45, why = '待办', tone = '';
    if(x.due){
      const n = D.diff(t, x.due);
      if(n < 0){ score = 100; why = `已逾期${-n}天`; tone = 't-danger'; }
      else if(n === 0){ score = 92; why = '今天截止'; tone = 't-warn'; }
      else if(n <= 3){ score = 68; why = `${n}天后截止`; tone = ''; }
    }
    if(x.priority === 'high') score += 7;
    out.push({ score, kind: 'todo', id: x.id, title: x.title, why, tone, meta: x.cat || '待办' });
  });
  Store.all('assignments').forEach(a => {
    const wait = Q.sub(a) - Q.graded(a);
    if(wait > 0){
      const late = a.dueDate && D.diff(a.dueDate, t) > 0;
      out.push({ score: 86 + Math.min(wait, 8) + (late ? 6 : 0), kind: 'hw', id: a.id,
        title: `批改「${a.title}」`, why: `待批 ${wait} 份${late ? ' · 已过截止' : ''}`, tone: 't-warn', meta: a.classId });
    }
  });
  Store.all('contacts').filter(c => c.followUp && !c.done).forEach(c => {
    const n = D.diff(t, c.followUp);
    out.push({ score: n < 0 ? 96 : n === 0 ? 90 : 60, kind: 'contact', id: c.id,
      title: `跟进 ${Q.sname(c.studentId)} 家长沟通`, why: n < 0 ? `跟进已逾期${-n}天` : n === 0 ? '约定今天跟进' : `${n}天后跟进`,
      tone: n <= 0 ? 't-danger' : 't-warn', meta: c.topic || '家校' });
  });
  (Store.all('events') || []).filter(e => e.date === t).forEach(e => {
    out.push({ score: 70, kind: 'event', id: e.id, title: e.title, why: '今日日程', tone: 't-good', meta: e.place || '日程' });
  });
  /* 待开出的实验：上课前备器材是最容易漏、又最影响课堂的一件事 */
  Store.all('experiments').filter(e => !Q.expDone(e)).forEach(e => {
    const n = e.date ? D.diff(t, e.date) : 99;
    if(n < -14 || n > 2) return;
    out.push({
      score: n < 0 ? 94 : n === 0 ? 91 : n === 1 ? 86 : 71, kind: 'exp', id: e.id,
      title: `准备实验：${e.name}`,
      why: n < 0 ? `已过 ${-n} 天，实验还没开出` : n === 0 ? '今天上课，器材要备齐' : `${n} 天后上课`,
      tone: n <= 0 ? 't-danger' : 't-warn', meta: `${e.classId} · ${e.type || '分组实验'}`
    });
  });
  // 排序后做一次「类型均衡」：同一类最多占两席，让三件事覆盖不同类型的活
  const sorted = out.sort((a, b) => b.score - a.score);
  const picked = [], cnt = {};
  sorted.forEach(it => {
    if((cnt[it.kind] || 0) >= 2) return;
    cnt[it.kind] = (cnt[it.kind] || 0) + 1;
    picked.push(it);
  });
  return picked;
}


/* ---------- 总览页 · 社区新鲜事（让论坛内容在首页就能被看见） ---------- */
function communityPeekHtml(){
  if(!window.Social || !Social.load) return '';
  if(!Social.loaded){
    Social.load().then(function(){ if(window.App && App.route === 'overview') App.render(); }, function(){});
    return '';
  }
  var BMAP = { edu: '教育教学', media: '影音分享', tech: '电脑技术', study: '教育教学', wb: 'WorkBuddy' };
  var posts = Object.keys(Social.posts).map(function(id){ return Social.posts[id]; })
    .filter(function(p){ return p && !p.deleted && !(Social.isBlocked && Social.isBlocked(p.author)); });
  if(!posts.length) return '';
  function lastAt(p){
    var arr = (Social.cmts[p.id] || []).filter(function(c){ return c && !c.deleted; });
    var last = String(p.at || '');
    arr.forEach(function(c){ if(String(c.at || '') > last) last = String(c.at || ''); });
    return last;
  }
  /* v32.0 修订 313：首页社区新鲜事按「最后回复时间」优先，置顶/精华加权 */
  posts.sort(function(a, b){
    if(!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
    var sa = (a.essence ? 1 : 0), sb = (b.essence ? 1 : 0);
    if(sb !== sa) return sb - sa;
    return lastAt(b).localeCompare(lastAt(a)) || String(b.at || '').localeCompare(String(a.at || ''));
  });
  var top = posts.slice(0, 4);
  function when(iso){
    var t = new Date(iso).getTime(); if(isNaN(t)) return '';
    var d = Date.now() - t;
    if(d < 3600000) return Math.max(1, Math.floor(d / 60000)) + ' 分钟前';
    if(d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
    return Math.floor(d / 86400000) + ' 天前';
  }
  return `<section class="card v15-peek" style="margin-top:14px">
    <div class="card-h">
      <div class="card-t">${icon('msg')} 社区新鲜事 <small>来自 nhj · 大家正在聊</small></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn xs ghost" data-act="route" data-route="mediahub">${icon('video')} 光影社区</button>
        <button class="btn xs soft" data-act="route" data-route="community">去 nhj →</button>
      </div>
    </div>
    <div class="v15-peek-list">
      ${top.map(function(p){
        var n = (Social.cmts[p.id] || []).filter(function(c){ return c && !c.deleted; }).length;
        return `<button type="button" class="v15-peek-item" data-act="cm-open" data-id="${esc(p.id)}">
          <span class="v15-peek-board">${esc(BMAP[p.board] || '话题')}</span>
          <span class="v15-peek-main"><b>${esc(p.title)}</b><small>${esc(p.author || '')} · ${when(p.at)} · ${n} 条讨论 · ${p.views || 0} 次浏览</small></span>
          ${p.essence ? '<span class="v15-peek-tag">精华</span>' : ''}
        </button>`;
      }).join('')}
    </div>
  </section>`;
}

/* ==========================================================
   今日校园
   ========================================================== */
Views.overview = () => {
  const s = Store.db.settings, t = D.ts();
  const now = new Date();
  const hour = now.getHours();
  /* v29：按当前登录角色与时段动态生成问候，不再固定「中午好，宁老师」 */
  const idn = (window.Identity && typeof Identity.current === 'function') ? Identity.current() : null;
  const me = (window.Net && Net.mode === 'server' && Net.me) ? Net.me : null;
  const who = me ? (me.name || '老师') : (idn ? idn.name : (s.teacher || '老师'));
  const roleWord = idn ? idn.short : (me ? (me.role === 'admin' ? '管理领导' : '教师') : '访客');
  const greet = hour < 6 ? '夜深了' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好';
  const greetLine = (me || idn) ? `${greet}，${who} · ${roleWord}` : `${greet}，${who}`;
  const courses = todaysCourses();
  const cur = nowPeriod();
  const focus = focusItems().slice(0, 3);
  const openTodos = Q.openTodos().sort((a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : 1);
  const hwList = Q.hwTodo();
  const waitCount = hwList.reduce((n, a) => n + (Q.sub(a) - Q.graded(a)), 0);
  const expSt = Q.expStat();
  const overdue = openTodos.filter(x => x.due && D.diff(t, x.due) < 0);
  const soon = openTodos.filter(x => x.due && D.diff(t, x.due) >= 0 && D.diff(t, x.due) <= 3);
  const fups = Q.followUps().filter(c => c.followUp <= t);
  const backupDays = s.backupDays || 7;
  const sinceBackup = s.lastBackup ? -D.diff(t, s.lastBackup) : 999;
  /* 服务器模式下数据集中保存在服务器，不再提示「本机未备份」 */
  const needBackup = !(window.Net && Net.mode === 'server') && sinceBackup >= backupDays;
  /* v16.9：身份专区入口条 —— 不同访问者从这里进入各自的专属页面 */
  const idnStrip = idn ? `<section class="idn-strip" aria-label="身份专区入口">
    <div class="idn-strip-l"><span class="idn-strip-ico">${icon(idn.icon)}</span>
      <div><b>当前身份：${esc(idn.name)}</b><small>${esc(idn.desc)}</small></div></div>
    <div class="idn-strip-r">
      <button type="button" class="btn sm primary" data-act="route" data-route="${idn.home}">${icon('home')}进入${esc(idn.page)}</button>
      <button type="button" class="btn sm ghost" data-act="route" data-route="roles">${icon('users')}四类身份与权限</button>
    </div>
  </section>` : '';

  const focusHtml = focus.length ? `<div class="focus">${focus.map((f, i) => `
    <div class="focus-card ${f.tone}">
      <div class="focus-rank">0${i + 1}</div>
      <div class="focus-t">${esc(f.title)}</div>
      <div class="focus-why">${esc(f.why)}</div>
      <div class="focus-acts">
        ${f.kind === 'todo' ? `<button class="btn xs soft" data-act="todo-done" data-id="${f.id}">标为完成</button>
          <button class="btn xs ghost" data-act="todo-edit" data-id="${f.id}">查看</button>` : ''}
        ${f.kind === 'hw' ? `<button class="btn xs soft" data-act="route" data-route="homework">去批改</button>` : ''}
        ${f.kind === 'contact' ? `<button class="btn xs soft" data-act="contact-done" data-id="${f.id}">已完成跟进</button>
          <button class="btn xs ghost" data-act="contact-edit" data-id="${f.id}">记录</button>` : ''}
        ${f.kind === 'event' ? `<button class="btn xs soft" data-act="route" data-route="schedule">查看日程</button>` : ''}
        ${f.kind === 'exp' ? `<button class="btn xs soft" data-act="route" data-route="science">去准备</button>
          <button class="btn xs ghost" data-act="exp-cycle" data-id="${f.id}">已开出</button>` : ''}
      </div>
      <div class="focus-meta" style="font-size:11.5px;color:var(--muted);margin-top:8px">${esc(f.meta)}</div>
    </div>`).join('')}</div>`
    : `<div class="card" style="margin-bottom:14px">${emptyBox('今天没有紧急事项', '可以先看看课表，或提前准备一节实验课')}</div>`;

  /* v22.1：AI 助教 · 小丹 首页入口条（重点打造环节：打开首页就能直接问） */
  const aiStrip = `<section class="ai-home" aria-label="AI 助教 · 小丹">
    <div class="ai-home-l">
      <span class="ai-home-ico">${icon('bulb')}</span>
      <div>
        <b>AI 助教 · 小丹 <span class="ai-home-tag">AI 生成 · 标注出处 · 老师审核</span></b>
        <small>问校内日常（请假 / 放学 / 作业 / 课后服务），小丹查校内资料作答；教师可用 AI 备课讲评与五育评语。</small>
        <div class="ai-home-chips">
          <button type="button" class="ai-chip" data-act="home-ai-ask" data-q="孩子发烧要请假，需要怎么和老师说？">孩子发烧怎么请假？</button>
          <button type="button" class="ai-chip" data-act="home-ai-ask" data-q="课后服务到几点？有哪些内容？">课后服务到几点？</button>
          <button type="button" class="ai-chip" data-act="home-ai-ask" data-q="周四为什么没有书面作业？">周四为什么没书面作业？</button>
        </div>
      </div>
    </div>
    <div class="ai-home-r">
      <button type="button" class="btn primary" data-act="route" data-route="ai">${icon('bulb')}问小丹</button>
      <button type="button" class="btn ghost" data-act="route" data-route="lessonai">AI 备课讲评</button>
      <button type="button" class="btn ghost" data-act="route" data-route="toolbox?tool=comment">五育评语</button>
      <button type="button" class="btn ghost sm" data-act="ai-guide">使用说明</button>
    </div>
  </section>`;

  const demoRouteStrip = `<section class="demo-route" aria-label="领导演示路线">
    <div class="demo-route-h"><b>领导演示路线 · 6 站</b>
      <span>今日校园 → 安全协议 → AI 工作台 → 教学工坊 → 教学任务驾驶舱 → AI 能力大屏</span></div>
    <div class="demo-route-acts">
      <button type="button" class="btn sm primary" data-act="demo-route-start">查看 6 站路线</button>
      <button type="button" class="btn sm" data-act="demo-route-next">下一站 →</button>
      <span class="demo-route-tip">公网首访提示：首次打开点 Visit Site，之后 7 天免打扰</span>
    </div>
  </section>`;

  return `
  <div class="page-head">
    <div>
      <h1 class="page-title">今日校园</h1>
      <div class="page-sub">${esc(D.cn(t))} · 你的教学一天，从这里开始</div>
    </div>
    <div class="head-acts">
      <button class="btn" data-act="todo-add">+ 待办</button>
      <button class="btn primary" data-act="event-add">+ 日程</button>
    </div>
  </div>

  ${demoRouteStrip}

  ${idnStrip}

  ${aiStrip}

  <section class="hero-welcome" aria-label="今日工作概览">
    <div class="hw-top">
      <span class="hw-emoji">${icon('star')}</span>
      <div>
        <div class="hw-title">${esc(greetLine)} <span class="hw-badge">✦ 今日状态</span></div>
        <div class="hw-sub">${esc(D.cn(t))} · ${expSt.pending ? `有 ${expSt.pending} 项实验待准备` : '教学安排已就绪'} · 一步一个脚印，今天也加油</div>
      </div>
      <div class="hw-count"><b>${courses.length}</b><span>今日课程</span></div>
    </div>
    <div class="hw-stats">
      <div class="hw-stat">${badgeIconTone('task', 'orange')}<div><b>${openTodos.length} 项</b><small>待办事项</small></div></div>
      <div class="hw-stat">${badgeIconTone('doc', 'blue')}<div><b>${waitCount} 份</b><small>待批作业</small></div></div>
      <div class="hw-stat">${badgeIconTone('msg', 'mint')}<div><b>${fups.length} 位</b><small>待回访家长</small></div></div>
      <div class="hw-stat">${badgeIconTone('flask', 'teal')}<div><b>${expSt.pending || 0} 项</b><small>待开实验</small></div></div>
    </div>
    <div class="hw-quick">
      <button class="hw-pill hp-primary" data-act="todo-add">${icon('plus')}记待办</button>
      <button class="hw-pill" data-act="route" data-route="homework">${icon('task')}去批改</button>
      <button class="hw-pill" data-act="route" data-route="science">${icon('flask')}实验台账</button>
      <button class="hw-pill hp-warm" data-act="route" data-route="community">${icon('msg')}nhj</button>
      <button class="hw-pill" data-act="dz-new" data-zone="overview">${icon('plus')}发起话题</button>
      <button class="hw-pill" data-act="dz-attach" data-zone="overview">${icon('upload')}上传附件</button>
      <button class="hw-pill" data-act="route" data-route="mediahub">${icon('video')}光影社区</button>
    </div>
  </section>

  ${needBackup ? `<div class="banner">数据只存在这台设备上，${s.lastBackup ? `已 ${sinceBackup} 天未备份` : '还没有做过备份'}，建议现在导出一份 JSON 存到网盘或U盘。
      <button class="btn sm" data-act="export-json">立即备份</button></div>` : ''}

  ${focusHtml}

  <div class="split">
    <div class="stack">
      <div class="card">
        <div class="card-h">
          <div class="card-t">今日课表 <small>${courses.length} 节</small></div>
          <button class="btn xs ghost" data-act="route" data-route="schedule">周课表</button>
        </div>
        ${courses.length ? `<div class="stack" style="gap:0">${courses.map(c => `
          <div class="row" style="padding:9px 0">
            <div style="flex:0 0 74px;font-size:10.8px;color:var(--muted);line-height:1.4;white-space:nowrap">
              <b style="display:block;color:var(--ink-2);font-size:12px">第${c.period}节</b>${esc((s.periods || [])[c.period - 1] || '')}
            </div>
            <div class="row-main">
              <div class="row-t">${esc(c.classId)} · ${esc(c.subject)}</div>
              <div class="row-s">${esc(c.room || '')}</div>
            </div>
            ${cur === c.period ? tag('正在上', 'p') : tag('待上', '')}
            <button class="btn xs ghost" data-act="course-edit" data-id="${c.id}" data-day="${c.day}" data-period="${c.period}">改</button>
          </div>`).join('')}</div>` : emptyBox('今天没有课', '可能是调休，检查一下校历吧')}
      </div>

      <div class="card">
        <div class="card-h">
          <div class="card-t">待办清单 <small>${openTodos.length} 项未完成</small></div>
          <button class="btn xs ghost" data-act="todo-add">+ 新增</button>
        </div>
        ${openTodos.length ? `<div class="stack" style="gap:0">${openTodos.slice(0, 6).map(x => {
          const n = x.due ? D.diff(t, x.due) : null;
          const tone = n === null ? '' : n < 0 ? 'd' : n === 0 ? 'w' : '';
          return `<div class="row">
            <button class="chk" data-act="todo-done" data-id="${x.id}" aria-label="标记完成"></button>
            <div class="row-main">
              <div class="row-t">${esc(x.title)}</div>
              <div class="row-s">
                ${x.due ? `<span>${esc(D.md(x.due))} · ${esc(D.rel(x.due))}</span>` : '<span>无截止</span>'}
                ${x.cat ? tag(x.cat) : ''}
                ${x.priority === 'high' ? tag('高优先', 'd') : ''}
              </div>
            </div>
            <div class="row-acts">
              <button class="btn xs ghost" data-act="todo-edit" data-id="${x.id}">编辑</button>
            </div>
          </div>`;
        }).join('')}</div>` : emptyBox('待办都清空了', '休息一下，或者提前备下周的课')}
        ${openTodos.length > 6 ? `<div style="text-align:center;margin-top:10px"><button class="btn sm ghost" data-act="route" data-route="todos">查看全部 ${openTodos.length} 项</button></div>` : ''}
      </div>
    </div>

    <div class="stack">
      <div class="card">
        <div class="card-h">
          <div class="card-t">待批改 <small>${waitCount} 份</small></div>
          <button class="btn xs ghost" data-act="route" data-route="homework">全部</button>
        </div>
        ${hwList.length ? `<div class="stack" style="gap:12px">${hwList.slice(0, 4).map(a => {
          const sub = Q.sub(a), gr = Q.graded(a), total = Q.total(a) || 1;
          return `<div>
            <div class="row-t" style="font-size:13.5px">${esc(a.title)}</div>
            <div class="row-s" style="margin:2px 0 5px">${esc(a.classId)} · 截止 ${esc(D.md(a.dueDate))} · 待批 ${sub - gr} 份</div>
            ${progLine(gr / total * 100, `已批 ${gr}/${total}`, 'w')}
          </div>`;
        }).join('')}</div>` : emptyBox('没有待批作业', '收上来的都批完了')}
      </div>

      <div class="card">
        <div class="card-h"><div class="card-t">近期提醒</div></div>
        <div class="stack" style="gap:0">
          ${overdue.length ? overdue.slice(0, 3).map(x => `
            <div class="row" style="padding:8px 0">
              <span class="dot" style="color:var(--danger-d)"></span>
              <div class="row-main"><div class="row-t" style="font-size:13.5px">${esc(x.title)}</div>
                <div class="row-s">${esc(D.rel(x.due))} · ${esc(D.md(x.due))}</div></div>
              ${tag('逾期', 'd')}
            </div>`).join('') : ''}
          ${soon.length ? soon.slice(0, 3).map(x => `
            <div class="row" style="padding:8px 0">
              <span class="dot" style="color:var(--warn-d)"></span>
              <div class="row-main"><div class="row-t" style="font-size:13.5px">${esc(x.title)}</div>
                <div class="row-s">${esc(D.rel(x.due))} · ${esc(D.md(x.due))}</div></div>
              ${tag('临期', 'w')}
            </div>`).join('') : ''}
          ${fups.length ? fups.slice(0, 3).map(c => `
            <div class="row" style="padding:8px 0">
              <span class="dot" style="color:var(--accent-d)"></span>
              <div class="row-main"><div class="row-t" style="font-size:13.5px">回访 ${esc(Q.sname(c.studentId))} 家长</div>
                <div class="row-s">${esc(c.topic || '沟通跟进')} · 约定 ${esc(D.md(c.followUp))}</div></div>
              <button class="btn xs" data-act="contact-edit" data-id="${c.id}">记录</button>
            </div>`).join('') : ''}
          ${!overdue.length && !soon.length && !fups.length ? emptyBox('近三天没有临期事项') : ''}
        </div>
      </div>

      <div class="card tight">
        <div class="card-h" style="margin-bottom:9px"><div class="card-t">本周节奏</div>
          <button class="btn xs ghost" data-act="route" data-route="report">学期汇报</button></div>
        <div class="grid g2" style="gap:8px">
          <div class="stat" style="border:none;background:var(--bg-soft)"><div class="stat-l">周课时</div><div class="stat-v">${Store.all('courses').filter(c => c.subject === '科学').length}<small>节</small></div></div>
          <div class="stat" style="border:none;background:var(--bg-soft)"><div class="stat-l">待开实验</div><div class="stat-v" ${expSt.pending ? 'style="color:var(--warn-d)"' : ''}>${expSt.pending}<small>项</small></div></div>
          <div class="stat" style="border:none;background:var(--bg-soft)"><div class="stat-l">待批作业</div><div class="stat-v">${waitCount}<small>份</small></div></div>
          <div class="stat" style="border:none;background:var(--bg-soft)"><div class="stat-l">实验开出率</div><div class="stat-v">${expSt.rate}<small>%</small></div></div>
        </div>
      </div>
    </div>
  </div>
  ${communityPeekHtml()}`;
};

/* ==========================================================
   课表与日程
   ========================================================== */
Views.schedule = () => {
  const tab = S.tab.schedule || 'week';
  const body = tab === 'week' ? weekTimetable() : tab === 'agenda' ? dayAgenda() : Views.todos();
  return `
  <div class="page-head">
    <div><h1 class="page-title">课表与日程</h1>
      <div class="page-sub">周课表、校历与个人日程，点格子即可修改</div></div>
    <div class="head-acts">
      <button class="btn" data-act="todo-add">+ 待办</button>
      <button class="btn primary" data-act="event-add">+ 日程</button>
    </div>
  </div>
  <div class="tabs">
    <button class="tab ${tab === 'week' ? 'on' : ''}" data-act="tab" data-view="schedule" data-tab="week">周课表</button>
    <button class="tab ${tab === 'agenda' ? 'on' : ''}" data-act="tab" data-view="schedule" data-tab="agenda">日程与校历</button>
    <button class="tab ${tab === 'todo' ? 'on' : ''}" data-act="tab" data-view="schedule" data-tab="todo">全部待办</button>
  </div>
  ${body}`;
};

function weekTimetable(){
  const s = Store.db.settings;
  const periods = s.periods || [];
  const days = ['周一', '周二', '周三', '周四', '周五'];
  const cur = nowPeriod(), todayWd = new Date().getDay();
  const rows = periods.map((time, i) => {
    const p = i + 1;
    const cells = days.map((_, di) => {
      const day = di + 1;
      const c = Store.all('courses').find(x => Number(x.day) === day && Number(x.period) === p);
      const isNow = cur === p && todayWd === day;
      if(!c) return `<td class="empty-cell" data-act="course-add" data-day="${day}" data-period="${p}" title="点击添加"></td>`;
      return `<td data-act="course-edit" data-id="${c.id}" data-day="${day}" data-period="${p}">
        <div class="cell ${isNow ? 'now' : ''}"><b>${esc(c.classId)}</b><span>${esc(c.subject)}${c.room ? ' · ' + esc(c.room) : ''}</span></div></td>`;
    }).join('');
    return `<tr><td class="t-period"><b>第${p}节</b>${esc(time)}</td>${cells}</tr>`;
  }).join('');

  const total = Store.all('courses').length;
  const byClass = {};
  Store.all('courses').forEach(c => { byClass[c.classId] = (byClass[c.classId] || 0) + 1; });

  return `
  <div class="card">
    <div class="card-h">
      <div class="card-t">本周课表 <small>共 ${total} 节 · 点击空白格添加</small></div>
      <div class="hide-sm" style="display:flex;gap:8px">
        <button class="btn sm" data-act="periods-edit">节次时间</button>
        <button class="btn sm" data-act="print-timetable">打印课表</button>
        <button class="btn sm primary" data-act="course-add">+ 课程</button>
      </div>
    </div>
    <div class="tbl-wrap">
      <table class="timetable">
        <thead><tr><th style="width:82px"></th>${days.map(d => `<th>${d}</th>`).join('')}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div class="legend">${Object.entries(byClass).map(([k, v]) => `<span>${esc(k)}：${v} 节/周</span>`).join('')}</div>
  </div>
  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">教学工作量小计</div></div>
    <div class="grid g4 keep">
      ${Object.entries(byClass).map(([k, v]) => statCard(k, v, '节/周')).join('')}
      ${statCard('合计', total, '节/周')}
    </div>
    <div class="note" style="margin-top:12px">按每周 5 天排课统计，不含临时调课。若要记录调课，可在日程里新增一条「调课」事件。</div>
  </div>`;
}

function dayAgenda(){
  const sel = S.selDate || D.ts();
  const m = D.month(sel);
  const offset = S.month || 0;
  const base = new Date(m.y, m.m + offset, 1);
  const y = base.getFullYear(), mo = base.getMonth();
  const first = new Date(y, mo, 1);
  const startPad = (first.getDay() + 6) % 7;
  const dim = D.daysInMonth(y, mo);
  const events = Store.all('events');
  const evOn = d => events.filter(e => e.date === d);

  let cells = '';
  for(let i = 0; i < startPad; i++){
    const d = new Date(y, mo, 1 - (startPad - i));
    cells += `<div class="day mute">${d.getDate()}</div>`;
  }
  for(let d = 1; d <= dim; d++){
    const ds = `${y}-${D.pad(mo + 1)}-${D.pad(d)}`;
    const ev = evOn(ds);
    const cls = ['day'];
    if(ds === D.ts()) cls.push('today');
    if(ds === sel) cls.push('sel');
    cells += `<div class="${cls.join(' ')}" data-act="day-pick" data-date="${ds}">
      ${d}<div class="evd">${ev.slice(0, 3).map(e => `<i class="${e.type === 'personal' ? 'b' : ''}"></i>`).join('')}</div></div>`;
  }
  const tail = (7 - ((startPad + dim) % 7)) % 7;
  for(let i = 1; i <= tail; i++) cells += `<div class="day mute">${i}</div>`;

  const dayEvents = evOn(sel);
  const upcoming = events.filter(e => e.date >= D.ts()).sort((a, b) => a.date < b.date ? -1 : 1).slice(0, 8);
  const dayTodos = Store.all('todos').filter(x => x.due === sel);

  return `
  <div class="split">
    <div class="card">
      <div class="card-h">
        <div class="card-t">${y} 年 ${mo + 1} 月</div>
        <div style="display:flex;gap:4px">
          <button class="btn xs ghost" data-act="month-move" data-d="-1">上月</button>
          <button class="btn xs ghost" data-act="month-move" data-d="0">本月</button>
          <button class="btn xs ghost" data-act="month-move" data-d="1">下月</button>
        </div>
      </div>
      <div class="month">
        ${['一', '二', '三', '四', '五', '六', '日'].map(w => `<div class="wd">${w}</div>`).join('')}
        ${cells}
      </div>
      <div class="legend"><span><i style="background:var(--primary-l)"></i>学校安排</span><span><i style="background:var(--accent)"></i>个人日程</span></div>
    </div>

    <div class="stack">
      <div class="card">
        <div class="card-h">
          <div class="card-t">${esc(D.cn(sel))}</div>
          <button class="btn xs ghost" data-act="event-add" data-date="${sel}">+ 添加</button>
        </div>
        ${dayEvents.length ? `<div class="stack" style="gap:0">${dayEvents.map(e => `
          <div class="row">
            <span class="dot" style="color:${e.type === 'personal' ? 'var(--accent)' : 'var(--primary-l)'}"></span>
            <div class="row-main">
              <div class="row-t">${esc(e.title)}</div>
              <div class="row-s">${esc(e.place || '')}${e.note ? ' · ' + esc(e.note) : ''}</div>
            </div>
            <div class="row-acts">
              <button class="btn xs ghost" data-act="event-edit" data-id="${e.id}">改</button>
            </div>
          </div>`).join('')}</div>` : `<div class="empty" style="padding:16px 0;font-size:12.5px">这天没有日程</div>`}
        ${dayTodos.length ? `<hr class="hr" style="margin:12px 0"><div class="card-t" style="font-size:13px;margin-bottom:8px">当天到期待办</div>
          ${dayTodos.map(x => `<div class="row" style="padding:6px 0">
            <button class="chk ${x.status === 'done' ? 'on' : ''}" data-act="todo-done" data-id="${x.id}">${x.status === 'done' ? icon('check') : ''}</button>
            <div class="row-main"><div class="row-t ${x.status === 'done' ? 'done' : ''}" style="font-size:13.5px">${esc(x.title)}</div></div>
          </div>`).join('')}` : ''}
      </div>

      <div class="card">
        <div class="card-h"><div class="card-t">接下来的安排</div></div>
        ${upcoming.length ? `<div class="stack" style="gap:0">${upcoming.map(e => `
          <div class="row" style="padding:8px 0">
            <div style="flex:0 0 46px;font-size:11.5px;color:var(--muted);text-align:center">
              <b style="display:block;color:var(--ink-2);font-size:13px">${esc(D.md(e.date).split('/')[1])}</b>${esc(D.md(e.date).split('/')[0])}月
            </div>
            <div class="row-main">
              <div class="row-t" style="font-size:13.5px">${esc(e.title)}</div>
              <div class="row-s">${esc(D.rel(e.date))} · ${esc(e.place || '')}</div>
            </div>
            ${e.type === 'personal' ? tag('个人', 'a') : tag('学校', 'p')}
          </div>`).join('')}</div>` : emptyBox('近两周暂无安排')}
      </div>
    </div>
  </div>`;
}

Views.todos = () => {
  const list = Store.all('todos');
  const open = list.filter(x => x.status !== 'done');
  const done = list.filter(x => x.status === 'done');
  const row = x => `
    <div class="row">
      <button class="chk ${x.status === 'done' ? 'on' : ''}" data-act="todo-done" data-id="${x.id}">${x.status === 'done' ? icon('check') : ''}</button>
      <div class="row-main">
        <div class="row-t ${x.status === 'done' ? 'done' : ''}">${esc(x.title)}</div>
        <div class="row-s">
          ${x.due ? `<span>${esc(D.mdw(x.due))} · ${esc(D.rel(x.due))}</span>` : '<span>无截止日期</span>'}
          ${x.cat ? tag(x.cat) : ''}${x.priority === 'high' ? tag('高优先', 'd') : ''}
        </div>
      </div>
      <div class="row-acts"><button class="btn xs ghost" data-act="todo-edit" data-id="${x.id}">编辑</button></div>
    </div>`;
  return `
  <div class="page-head">
    <div><h1 class="page-title">全部待办</h1><div class="page-sub">${open.length} 项进行中 · ${done.length} 项已完成</div></div>
    <div class="head-acts"><button class="btn primary" data-act="todo-add">+ 新增待办</button></div>
  </div>
  <div class="card">
    <div class="card-h"><div class="card-t">进行中</div></div>
    ${open.length ? open.sort((a, b) => (a.due || '9999') < (b.due || '9999') ? -1 : 1).map(row).join('') : emptyBox('没有进行中的待办')}
  </div>
  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">已完成 <small>${done.length}</small></div>
      ${done.length ? `<button class="btn xs ghost" data-act="todos-clear-done">清空已完成</button>` : ''}</div>
    ${done.length ? done.slice(0, 20).map(row).join('') : emptyBox('还没有完成的待办')}
  </div>`;
};

/* ==========================================================
   作业反馈
   ========================================================== */
/* ---------- v16.5 批改升级：等级 / 评语 / 优秀名单 / 订正跟踪 ---------- */
const HW_GRADES = ['优秀', '良好', '合格', '待提高'];
const HW_SHORT = { '优秀': '优', '良好': '良', '合格': '合', '待提高': '待' };
function hwExList(a){
  const g = a.grade || {};
  return Q.roster(a.classId).filter(s => g[s.id] === '优秀').map(s => s.name);
}
function hwFixNeed(a){
  const f = a.fix || {};
  return Q.roster(a.classId).filter(s => f[s.id] === 1).map(s => s.name);
}
function hwFixDone(a){
  const f = a.fix || {};
  return Q.roster(a.classId).filter(s => f[s.id] === 2).length;
}

Views.homework = () => {
  const filter = S.q.hw || '全部';
  const all = Store.all('assignments').slice().sort((a, b) => (b.dueDate || '') < (a.dueDate || '') ? -1 : 1);
  const list = filter === '全部' ? all : all.filter(a => hwStatus(a) === filter);
  const counts = {
    '全部': all.length,
    '待提交': all.filter(a => hwStatus(a) === '待提交').length,
    '批改中': all.filter(a => hwStatus(a) === '批改中').length,
    '已完成': all.filter(a => hwStatus(a) === '已完成').length
  };
  const waitGrade = all.reduce((n, a) => n + Math.max(0, Q.sub(a) - Q.graded(a)), 0);
  const exCount = all.reduce((n, a) => n + hwExList(a).length, 0);
  const needFix = all.reduce((n, a) => n + hwFixNeed(a).length, 0);
  return `
  <div class="page-head">
    <div><h1 class="page-title">作业反馈</h1>
      <div class="page-sub">布置、收交、批改一条线；展开名单点学生名字切换「未交 / 已交 / 已批」，点「批改登记」记等级、评语和订正</div></div>
    <div class="head-acts"><button class="btn primary" data-act="hw-add">+ 布置作业</button></div>
  </div>
  <div class="grid g4 keep" style="margin-bottom:14px">
    ${statCard('作业总数', all.length, '份')}
    ${statCard('待批改', waitGrade, '份')}
    ${statCard('优秀人次', exCount, '人')}
    ${statCard('待订正', needFix, '人')}
  </div>
  <div class="tabs">
    ${['全部', '待提交', '批改中', '已完成'].map(f => `<button class="tab ${filter === f ? 'on' : ''}" data-act="hw-filter" data-f="${f}">${f} ${counts[f]}</button>`).join('')}
  </div>
  ${list.length ? list.map(hwCard).join('') : `<div class="card">${emptyBox('这一栏没有作业', '点右上角「布置作业」新增一条')}</div>`}`;
};

function hwCard(a){
  const st = hwStatus(a), roster = Q.roster(a.classId);
  const sub = Q.sub(a), gr = Q.graded(a), total = roster.length;
  const open = S.open['hw' + a.id];
  const late = a.dueDate && D.diff(D.ts(), a.dueDate) < 0 && st !== '已完成';
  const grades = a.grade || {}, fixes = a.fix || {}, comments = a.comment || {};
  const ex = hwExList(a), need = hwFixNeed(a), fdone = hwFixDone(a);
  const gdist = HW_GRADES.map(k => [k, roster.filter(s => grades[s.id] === k).length]).filter(x => x[1] > 0);
  return `
  <div class="hw">
    <div class="hw-h">
      <div>
        <div class="hw-t">${esc(a.title)}</div>
        <div class="hw-meta">
          ${tag(a.classId, 'p')}${tag(a.subject || '科学')}
          <span>布置 ${esc(D.md(a.assignDate))}</span>
          <span>截止 ${esc(D.md(a.dueDate))}</span>
          ${late ? `<span style="color:var(--danger-d)">已过截止</span>` : ''}
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:6px">
        ${tag(st, hwTone(st))}
        <button class="btn xs ghost" data-act="hw-edit" data-id="${a.id}">编辑</button>
      </div>
    </div>
    <div class="hw-body">
      ${progLine(total ? sub / total * 100 : 0, `已交 ${sub}/${total}`, sub >= total ? 'g' : '')}
      ${progLine(sub ? gr / sub * 100 : 0, `已批 ${gr}/${sub || 0}`, 'w')}
    </div>
    ${(gdist.length || ex.length || need.length || fdone) ? `<div class="hw-sum">
      ${gdist.length ? `<div class="hw-sum-row"><b>等级分布</b><span class="hw-gd">${gdist.map(x => tag(x[0] + ' ' + x[1] + ' 人', x[0] === '优秀' ? 'g' : x[0] === '待提高' ? 'd' : x[0] === '良好' ? 'p' : '')).join('')}</span></div>` : ''}
      ${ex.length ? `<div class="hw-sum-row"><b>优秀名单</b><span class="hw-names">${ex.map(esc).join('、')}</span><button class="btn xs ghost hw-copy-ex" data-act="hw-copy-ex" data-id="${a.id}">复制名单</button></div>` : ''}
      ${(need.length || fdone) ? `<div class="hw-sum-row"><b>订正跟踪</b>${need.length ? `${tag('待订正 ' + need.length + ' 人', 'd')}<span class="hw-names">${need.map(esc).join('、')}</span>` : tag('订正全部完成', 'g')}${fdone ? `<span class="hw-fixdone">已订正 ${fdone} 人</span>` : ''}</div>` : ''}
    </div>` : ''}
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:11px;gap:8px;flex-wrap:wrap">
      <button class="btn sm ghost" data-act="hw-toggle" data-id="${a.id}">${open ? '收起名单' : '展开名单'}</button>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn sm soft" data-act="hw-grade" data-id="${a.id}">批改登记</button>
        <button class="btn sm soft" data-act="hw-batch" data-id="${a.id}">一键全批</button>
      </div>
    </div>
    ${open ? `<div class="roster">
      ${roster.map(s => {
        const v = (a.st || {})[s.id] || 0;
        const g = grades[s.id] || '';
        const gs = HW_SHORT[g] || '';
        const fx = fixes[s.id];
        const tip = '点击切换状态' + (g ? ' · 等级：' + g : '') + (comments[s.id] ? ' · 评语：' + comments[s.id] : '');
        return `<button class="chip ${v === 1 ? 's1' : v === 2 ? 's2' : ''}" data-act="hw-cycle" data-a="${a.id}" data-s="${s.id}" title="${esc(tip)}">${esc(s.name)}${gs ? `<i>${esc(gs)}</i>` : ''}${fx === 1 ? '<u class="hw-fixdot" title="需订正"></u>' : fx === 2 ? '<u class="hw-fixdot ok" title="已订正"></u>' : ''}</button>`;
      }).join('')}
      <div class="legend" style="width:100%">
        <span><i style="background:#fff;border:1px solid var(--line)"></i>未交</span>
        <span><i style="background:#FAF1E3"></i>已交待批</span>
        <span><i style="background:#E9F3EE"></i>已批</span>
        <span>名字后的 优 / 良 / 合 / 待 = 等级；橙点 = 需订正，绿点 = 已订正</span>
      </div>
    </div>` : ''}
    ${a.points ? `<div class="note" style="margin-top:11px"><b>讲评要点：</b>${nl2br(a.points)}</div>` : ''}
  </div>`;
}

/* ========== v16.5 批改登记弹窗 ========== */
function hwCopy(txt, okMsg){
  const done = () => toast(okMsg);
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove();
      if(ok) done(); else toast('当前浏览器不允许自动复制，请手动复制');
    } catch(e){ toast('当前浏览器不允许自动复制，请手动复制'); }
  };
  if(navigator.clipboard && window.isSecureContext && navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(done).catch(fallback);
  } else fallback();
}

Actions['hw-grade'] = ds => {
  const a = Store.get('assignments', ds.id); if(!a) return;
  const roster = Q.roster(a.classId);
  const st = a.st || {}, gr = a.grade || {}, cm = a.comment || {}, fx = a.fix || {};
  const opts = (arr, cur) => arr.map(o => `<option value="${esc(o)}" ${o === cur ? 'selected' : ''}>${esc(o)}</option>`).join('');
  const rows = roster.map(s => {
    const v = st[s.id] || 0;
    const stTxt = v >= 2 ? '已批' : v === 1 ? '已交待批' : '未交';
    const fxTxt = fx[s.id] === 1 ? '需订正' : fx[s.id] === 2 ? '已订正' : '无需订正';
    return `<tr>
      <td class="hw-gname">${esc(s.name)}</td>
      <td><select data-hw-st="${s.id}">${opts(['未交', '已交待批', '已批'], stTxt)}</select></td>
      <td><select data-hw-gr="${s.id}">${opts(['—'].concat(HW_GRADES), gr[s.id] || '—')}</select></td>
      <td><select data-hw-fx="${s.id}">${opts(['无需订正', '需订正', '已订正'], fxTxt)}</select></td>
      <td><input data-hw-cm="${s.id}" value="${esc(cm[s.id] || '')}" placeholder="一句话评语 / 错在哪 / 订正要求"></td>
    </tr>`;
  }).join('');
  openModal(`<div class="modal-head"><h3>批改登记 · ${esc(a.title)}</h3><button class="x" data-act="close-modal">×</button></div>
    <div class="note" style="margin:0 0 10px">逐人登记交批状态、等级、订正与评语；等级选「优秀」会自动进入优秀名单。可以只填一部分，点「保存批改」即可。</div>
    ${roster.length
      ? `<div class="tbl-wrap hw-gwrap"><table class="hw-gtbl">
          <thead><tr><th>学生</th><th>交批状态</th><th>等级</th><th>订正跟踪</th><th>评语（可发家长）</th></tr></thead>
          <tbody>${rows}</tbody></table></div>`
      : emptyBox('这个班还没有学生名单', '先到「学情成绩 → 学生名单」里添加学生，再来登记批改')}
    <div class="modal-foot">
      <button type="button" class="btn" data-act="close-modal">取消</button>
      <button type="button" class="btn primary" data-act="hw-grade-save" data-id="${a.id}">保存批改</button>
    </div>`, true);
};

Actions['hw-grade-save'] = ds => {
  const a = Store.get('assignments', ds.id); if(!a) return;
  const st = Object.assign({}, a.st || {});
  const gr = {}, cm = {}, fx = {};
  document.querySelectorAll('#modal-host [data-hw-st]').forEach(el => {
    const sid = el.getAttribute('data-hw-st');
    st[sid] = el.value === '已批' ? 2 : (el.value === '已交待批' ? 1 : 0);
  });
  document.querySelectorAll('#modal-host [data-hw-gr]').forEach(el => {
    const sid = el.getAttribute('data-hw-gr');
    if(el.value && el.value !== '—') gr[sid] = el.value;
  });
  document.querySelectorAll('#modal-host [data-hw-fx]').forEach(el => {
    const sid = el.getAttribute('data-hw-fx');
    if(el.value === '需订正') fx[sid] = 1; else if(el.value === '已订正') fx[sid] = 2;
  });
  document.querySelectorAll('#modal-host [data-hw-cm]').forEach(el => {
    const sid = el.getAttribute('data-hw-cm');
    const v = (el.value || '').trim();
    if(v) cm[sid] = v;
  });
  Store.update('assignments', a.id, { st, grade: gr, comment: cm, fix: fx });
  closeModal(); toast('批改已保存');
};

Actions['hw-copy-ex'] = ds => {
  const a = Store.get('assignments', ds.id); if(!a) return;
  const names = hwExList(a);
  if(!names.length){ toast('还没有标为「优秀」的学生'); return; }
  hwCopy(`${a.title}（${a.classId}）优秀名单：${names.join('、')}`, '优秀名单已复制，可直接发到班级群');
};

/* v29：领导演示路线 6 站一键导览（投屏顺序） */
const DEMO_ROUTE = [
  { r: 'overview', t: '今日校园', d: '一屏看课表、待办、作业、实验与 AI 助教' },
  { r: 'agreement', t: '安全协议', d: '未成年人保护、隐私脱敏、数据不出校、AI 使用边界' },
  { r: 'aiwork', t: 'AI 工作台', d: '22 个本地工具，按学科课型生成并可教师修订后发帖' },
  { r: 'edustudio', t: '教学工坊', d: '11 类可亲手操作的评奖级成品，一键下载或发布到讨论区' },
  { r: 'leaderdesk', t: '教学任务驾驶舱', d: '真实 AI 使用统计、任务闭环与演示样例一键开关' },
  { r: 'aidash', t: 'AI 能力大屏', d: '50 题离线规则自测口径清晰标注，与真实成效分离' }
];
Actions['demo-route-start'] = () => {
  const html = `<div style="font-size:13px;line-height:1.85">
    <p style="margin:0 0 10px;color:var(--muted)">按下列顺序投屏演示，点任一站直达；也可点首页「下一站 →」逐站推进。</p>
    ${DEMO_ROUTE.map((s, i) => `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line)">
      <b style="min-width:26px;color:var(--primary-d)">0${i + 1}</b>
      <div style="flex:1"><b>${esc(s.t)}</b><div style="font-size:12px;color:var(--muted)">${esc(s.d)}</div></div>
      <button type="button" class="btn xs primary" data-act="dr-go" data-r="${esc(s.r)}">前往</button>
    </div>`).join('')}
    <p style="margin:12px 0 0;padding:8px 10px;border-radius:8px;background:var(--bg-soft);font-size:12px">
      <b>公网首访提示：</b>首次打开点 Visit Site，之后 7 天免打扰（ngrok 免费域名浏览器提示页）。
    </p>
  </div>`;
  textModal({ title: '领导演示路线 · 6 站导览', html, wide: true });
};
Actions['dr-go'] = ds => {
  closeModal();
  const idx = DEMO_ROUTE.findIndex(s => s.r === ds.r);
  if(window.Actions && Actions['route']) Actions['route']({ route: ds.r });
  if(idx >= 0) toast(`领导演示路线：第 ${idx + 1}/6 站 · ${DEMO_ROUTE[idx].t}`);
};
Actions['demo-route-next'] = () => {
  const cur = (window.App && App.route) ? App.route : 'overview';
  const idx = DEMO_ROUTE.findIndex(s => s.r === cur);
  const next = DEMO_ROUTE[(idx + 1) % DEMO_ROUTE.length];
  Actions['dr-go']({ r: next.r });
};
