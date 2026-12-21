/* ==========================================================
   views-work.js · 班级事务 / 教学资源 / 每周复盘
   ========================================================== */

/* ---------- 行为建议规则引擎 ---------- */
const ADVICE = {
  '课堂表现': '与其约定一个「课堂信号」（如老师走到桌边＝请停止讲话），避免当众点名升级对抗；把座位调到便于关注的前排或过道侧；每节课至少给 1 次明确的展示机会，用"能做到的小任务"换回课堂参与感。',
  '作业': '建立作业自查清单（带齐—完成—订正三项），放学前由同桌互查签字；把大任务拆成当天能完成的小步，连续 3 天按时完成就给一次具体表扬（说清"你今天自己核对了两遍"）。',
  '纪律': '和学生共同制定不超过 3 条可执行的课堂约定，写在桌角卡片上；每周五自评打勾，做到 4 天以上兑现一个小约定（如当一天器材管理员）。',
  '合作': '安排一次需要分工的小组任务，给他一个明确角色（记录员/材料员）；课后单独聊 5 分钟，只问"这周你和谁配合得最顺"，把注意力引到具体行为上。',
  '劳动': '把劳动任务固定成岗位（如实验台管理员），职责写清楚、每周轮换；在班会上描述具体行为而非贴标签（"他今天把六个烧杯都冲洗干净了"）。',
  '同伴关系': '近期安排一次同桌或小组调整，避开高频冲突的组别；每周一次 5 分钟个别谈话，聚焦"遇到不舒服时可以怎么说"，给出可直接套用的句式。',
  '其他': '先用一周时间做简单记录（发生时间、情境、前后发生了什么），找到规律再定对策，避免凭印象处理。'
};

function behaviorAdvice(sid){
  const t = D.ts();
  const ago = d => D.diff(d, t); // 距今天数
  const list = Store.all('behaviors').filter(b => b.studentId === sid);
  const recent = list.filter(b => { const n = ago(b.date); return n >= 0 && n <= 30; });
  const bad = recent.filter(b => b.type === 'bad');
  const good = recent.filter(b => b.type === 'good');
  const out = [];
  if(!recent.length){
    return [{ t: '暂无足够记录', b: '近 30 天没有行为记录。建议先在课堂上做一周的低负担观察记录（每天 1 条即可），再据此制定针对性措施，避免凭印象判断。' }];
  }
  const byTag = {};
  bad.forEach(b => { byTag[b.tag] = (byTag[b.tag] || 0) + 1; });
  const top = Object.entries(byTag).sort((a, b) => b[1] - a[1])[0];
  if(top){
    out.push({
      t: `优先处理：${top[0]}（近 30 天 ${top[1]} 次）`,
      b: ADVICE[top[0]] || ADVICE['其他']
    });
  }
  if(bad.length >= 4){
    out.push({ t: '降低触发频率', b: '同一类问题反复出现，通常说明当前策略「提醒—批评」已经失效。改为「事前预告 + 事后复盘」：上课前用一句话说明期望，课后用 2 分钟只复盘一个具体环节，不追究全部。' });
  }
  if(good.length >= 2){
    const gTag = good[0].tag;
    out.push({ t: `把优点变成岗位（${gTag} ${good.length} 次）`, b: '给他一个稳定的班级角色（记录员、材料员、领读员），把偶发的好行为固化成每周责任；表扬时说行为不说性格，其他学生才知道可以学什么。' });
  }
  const hasContact = Store.all('contacts').some(c => {
    if(c.studentId !== sid) return false;
    const n = ago(c.date);
    return n >= 0 && n <= 30;
  });
  if(bad.length >= 2 && !hasContact){
    out.push({ t: '建议 3 日内与家长沟通一次', b: '目前近 30 天没有家校沟通记录。沟通时先讲一件具体的好事，再描述需要改进的行为（时间＋情境＋影响），最后提出一个家长当晚就能做的小配合，并把约定写进沟通记录。' });
  }
  const lastTwo = bad.filter(b => { const n = ago(b.date); return n >= 0 && n <= 14; }).length;
  const before = bad.filter(b => { const n = ago(b.date); return n > 14 && n <= 28; }).length;
  if(before > 0 && lastTwo < before){
    out.push({ t: '改进有效，保持反馈节奏', b: `近两周需改进记录 ${lastTwo} 次，较前两周（${before} 次）下降。此时最容易松懈，建议保持每周一次的具体肯定，连续 3 周后再逐步撤掉额外关注。` });
  }
  return out;
}

/* ==========================================================
   班级事务
   ========================================================== */
Views.class = () => {
  const tab = S.tab.class || 'notice';
  const tabs = [
    ['notice', '通知'], ['contact', '家校沟通'], ['meeting', '教研与活动'], ['behavior', '行为记录']
  ];
  const body = {
    notice: classNotice, contact: classContact, meeting: classMeeting, behavior: classBehavior
  }[tab]();
  return `
  <div class="page-head">
    <div><h1 class="page-title">班级事务</h1>
      <div class="page-sub">通知、家校沟通、教研与社团活动、日常行为，一处留痕</div></div>
    <div class="head-acts" id="class-acts"></div>
  </div>
  <div class="tabs">${tabs.map(([k, t]) => `<button class="tab ${tab === k ? 'on' : ''}" data-act="tab" data-view="class" data-tab="${k}">${t}</button>`).join('')}</div>
  ${body}`;
};

function classNotice(){
  const list = Store.all('notices').slice().sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);
  return `
  <div class="card">
    <div class="card-h"><div class="card-t">已发通知 <small>${list.length} 条</small></div>
      <button class="btn sm primary" data-act="notice-add">+ 新增通知</button></div>
    ${list.length ? list.map(n => `
      <div class="row" style="align-items:flex-start">
        <div class="row-main">
          <div class="row-t">${n.important ? tag('重要', 'd') + ' ' : ''}${esc(n.title)}</div>
          <div class="row-s">${esc(n.classId)} · ${esc(n.channel || '微信群')} · ${esc(D.md(n.date))}</div>
          <div style="font-size:13px;color:var(--ink-2);margin-top:5px;line-height:1.6">${nl2br(n.content)}</div>
        </div>
        <div class="row-acts"><button class="btn xs ghost" data-act="notice-edit" data-id="${n.id}">编辑</button></div>
      </div>`).join('') : emptyBox('还没有通知记录')}
  </div>
  <div class="note" style="margin-top:12px">通知正文里避免出现学生全名＋成绩、家长手机号等组合信息；群里发布建议用「学号后两位」代替姓名。</div>`;
}

/* 沟通往来：家长留言 → 我回复，可多轮 */
const WHO_LABEL = { pa: '家长', me: '我回复', stu: '学生', col: '同事' };
function pendingOf(c){
  const m = (c.msgs || []).slice().sort((a, b) => (a.at || '') < (b.at || '') ? -1 : 1);
  if(!m.length) return false;
  return m[m.length - 1].who !== 'me';
}
function threadOf(c){
  const list = (c.msgs || []).slice().sort((a, b) => (a.at || '') < (b.at || '') ? -1 : 1);
  if(!list.length) return '';
  return `<div class="thread">${list.map(m => `
    <div class="tm ${m.who === 'me' ? 'me' : (m.who === 'pa' ? 'pa' : '')}">
      <span class="tm-w">${esc(WHO_LABEL[m.who] || '记录')}</span>
      <div class="tm-b">${nl2br(m.text)}<span class="tm-t">${esc(D.md(m.at || ''))}</span></div>
    </div>`).join('')}</div>
    ${pendingOf(c) ? '<div class="tm-pend">最后一条是对方说的，还没回复</div>' : ''}`;
}

function classContact(){
  const list = Store.all('contacts').slice().sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);
  const fups = list.filter(c => c.followUp && !c.done && c.followUp <= D.ts());
  return `
  ${fups.length ? `<div class="banner d">有 ${fups.length} 条沟通记录到了约定的回访时间，建议今天处理。
    <button class="btn sm" data-act="tab" data-view="class" data-tab="contact">我已了解</button></div>` : ''}
  <div class="card">
    <div class="card-h">
      <div class="card-t">沟通记录 <small>${list.length} 条</small></div>
      <button class="btn sm primary" data-act="contact-add">+ 记录一次沟通</button>
    </div>
    <div class="toolbar">
      <div class="search">${icon('search')}<input placeholder="搜学生姓名、主题或内容…" data-filter="#contact-list"></div>
    </div>
    <div id="contact-list">
      ${list.length ? list.map(c => `
        <div class="row" data-name="${esc(Q.sname(c.studentId) + ' ' + (c.topic || '') + ' ' + (c.content || ''))}" style="align-items:flex-start">
          <div class="row-main">
            <div class="row-t">${esc(Q.sname(c.studentId))}
              <span style="font-weight:400;color:var(--muted);font-size:12px"> · ${esc(c.person || '家长')} · ${esc(c.channel)}</span>
              ${c.done ? tag('已跟进', 'g') : (c.followUp ? tag('待回访 ' + D.md(c.followUp), 'w') : '')}
            </div>
            <div class="row-s">${esc(D.md(c.date))} · ${esc(c.topic || '')}
              ${telLink(Q.sphone(c.studentId))}</div>
            <div style="font-size:13px;color:var(--ink-2);margin-top:4px;line-height:1.6">${nl2br(c.content)}</div>
            ${c.result ? `<div style="font-size:12.5px;color:var(--primary-d);margin-top:4px">结果：${esc(c.result)}</div>` : ''}
            ${threadOf(c)}
          </div>
          <div class="row-acts">
            <button class="btn xs ghost" data-act="contact-msg" data-id="${c.id}">${pendingOf(c) ? '回复' : '往来'}</button>
            <button class="btn xs ghost" data-act="contact-edit" data-id="${c.id}">编辑</button>
          </div>
        </div>`).join('') : emptyBox('还没有沟通记录', '第一次沟通建议先讲一件具体的好事')}
    </div>
  </div>`;
}

function classMeeting(){
  const list = Store.all('meetings').slice().sort((a, b) => (a.date || '') < (b.date || '') ? 1 : -1);
  const plan = list.filter(m => m.status !== '已完成');
  const done = list.filter(m => m.status === '已完成');
  const row = m => `
    <div class="row" style="align-items:flex-start">
      <div style="flex:0 0 48px;text-align:center;font-size:11.5px;color:var(--muted)">
        <b style="display:block;color:var(--ink-2);font-size:14px">${esc(D.md(m.date).split('/')[1])}</b>${esc(D.md(m.date).split('/')[0])}月
      </div>
      <div class="row-main">
        <div class="row-t">${esc(m.title)} ${tag(m.type, m.type === '教研' || m.type === '班会' ? 'p' : 'a')}</div>
        <div class="row-s">${esc(D.cn(m.date))} · ${esc(m.place || '')} · ${m.date >= D.ts() ? esc(D.rel(m.date)) : '已结束'}</div>
        ${m.agenda ? `<div style="font-size:12.5px;color:var(--ink-2);margin-top:4px;line-height:1.6">${nl2br(m.agenda)}</div>` : ''}
      </div>
      <div class="row-acts">
        ${m.status === '已完成' ? '' : `<button class="btn xs ghost" data-act="meeting-done" data-id="${m.id}">已完成</button>`}
        <button class="btn xs ghost" data-act="meeting-edit" data-id="${m.id}">编辑</button>
      </div>
    </div>`;
  return `
  <div class="card">
    <div class="card-h"><div class="card-t">待开展 <small>${plan.length} 项</small></div>
      <button class="btn sm primary" data-act="meeting-add">+ 新增活动</button></div>
    ${plan.length ? plan.map(row).join('') : emptyBox('暂无待开展的教研或活动')}
  </div>
  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">已完成 <small>${done.length}</small></div></div>
    ${done.length ? done.slice(0, 8).map(row).join('') : emptyBox('还没有完成的记录')}
  </div>`;
}

function classBehavior(){
  const sid = S.q.bsid || '';
  const all = Store.all('behaviors').slice().sort((a, b) => (b.date || '') < (a.date || '') ? -1 : 1);
  const list = sid ? all.filter(b => b.studentId === sid) : all;
  const students = Store.all('students');
  const goodN = all.filter(b => b.type === 'good').length;
  const badN = all.filter(b => b.type === 'bad').length;
  const tagCount = {};
  all.filter(b => b.type === 'bad').forEach(b => { tagCount[b.tag] = (tagCount[b.tag] || 0) + 1; });
  const topTags = Object.entries(tagCount).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const advice = sid ? behaviorAdvice(sid) : null;

  return `
  <div class="grid g4 keep" style="margin-bottom:14px">
    ${statCard('记录总数', all.length, '条')}
    ${statCard('好的方面', goodN, '条')}
    ${statCard('需改进', badN, '条')}
    ${statCard('涉及学生', new Set(all.map(b => b.studentId)).size, '人')}
  </div>
  ${topTags.length ? `<div class="card tight" style="margin-bottom:14px">
    <div class="card-t" style="margin-bottom:8px">需改进问题分布</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${topTags.map(([k, v]) => `<span class="tag w">${esc(k)} ${v} 次</span>`).join('')}</div>
  </div>` : ''}

  <div class="card">
    <div class="card-h">
      <div class="card-t">行为记录 <small>${list.length} 条</small></div>
      <button class="btn sm primary" data-act="behavior-add">+ 记录一条</button>
    </div>
    <div class="toolbar">
      <select data-act="bsid-filter" style="max-width:180px">
        <option value="">全部学生</option>
        ${students.map(s => `<option value="${s.id}" ${s.id === sid ? 'selected' : ''}>${esc(s.name)}（${esc(s.classId)}）</option>`).join('')}
      </select>
      <span style="font-size:12px;color:var(--muted)">选择学生可生成针对性管理建议</span>
    </div>
    <div class="stack">
      ${list.length ? list.slice(0, 40).map(b => `
        <div class="row" style="align-items:flex-start">
          <div class="row-main">
            <div class="row-t">${esc(Q.sname(b.studentId))}
              ${b.type === 'good' ? tag('好', 'g') : tag('需改进', 'd')} ${tag(b.tag, b.type === 'good' ? '' : 'w')}
            </div>
            <div class="row-s">${esc(D.md(b.date))} · ${esc(D.ago(b.date))}</div>
            <div style="font-size:13px;color:var(--ink-2);margin-top:4px;line-height:1.6">${nl2br(b.desc)}</div>
            ${b.action ? `<div style="font-size:12.5px;color:var(--primary-d);margin-top:4px">处理：${esc(b.action)}</div>` : ''}
          </div>
          <div class="row-acts"><button class="btn xs ghost" data-act="behavior-edit" data-id="${b.id}">编辑</button></div>
        </div>`).join('') : emptyBox('还没有记录', '点「记录一条」开始，好的方面也值得记')}
    </div>
  </div>

  ${advice ? `<div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">${esc(Q.sname(sid))} 的管理建议 <small>基于近 30 天记录自动生成</small></div></div>
    <div class="stack">
      ${advice.map(a => `<div>
        <div style="font-size:13.5px;font-weight:600;color:var(--primary-d);margin-bottom:2px">${esc(a.t)}</div>
        <div style="font-size:13px;color:var(--ink-2);line-height:1.7">${esc(a.b)}</div>
      </div>`).join('')}
    </div>
    <div class="note" style="margin-top:12px">建议是规则化的初步判断，具体措施请结合学生实际与家长情况调整；涉及学生隐私的内容不要发到公开群。</div>
  </div>` : ''}`;
}

/* ==========================================================
   教学资源
   ========================================================== */
Views.resources = () => {
  const type = S.tab.res || '全部';
  const all = Store.all('resources').slice().sort((a, b) => (a.star === b.star ? ((b.updatedAt || '') < (a.updatedAt || '') ? -1 : 1) : (a.star ? -1 : 1)));
  const list = type === '全部' ? all : all.filter(r => r.type === type);
  const types = ['全部', '教案', '课件', '讲义', '题库', '其他'];
  const icCls = { '教案': '', '课件': 'k', '讲义': 'j', '题库': 't', '其他': 'o' };
  const icTxt = { '教案': '案', '课件': '件', '讲义': '义', '题库': '题', '其他': '他' };

  return `
  <div class="page-head">
    <div><h1 class="page-title">教学资源</h1>
      <div class="page-sub">教案、课件、讲义与题库的索引；大文件建议放网盘，这里只存链接</div></div>
    <div class="head-acts"><button class="btn primary" data-act="res-add">+ 添加资源</button></div>
  </div>
  <div class="tabs">${types.map(t => `<button class="tab ${type === t ? 'on' : ''}" data-act="res-tab" data-t="${t}">${t}</button>`).join('')}</div>
  <div class="card">
    <div class="toolbar">
      <div class="search">${icon('search')}<input placeholder="搜标题、知识点…" data-filter="#res-list"></div>
      <span style="font-size:12px;color:var(--muted)">共 ${list.length} 项</span>
    </div>
    <div id="res-list">
      ${list.length ? list.map(r => `
        <div class="res" data-name="${esc(r.title + ' ' + (r.topic || '') + ' ' + (r.subject || ''))}">
          <div class="res-ic ${icCls[r.type] || 'o'}">${icTxt[r.type] || '他'}</div>
          <div class="row-main">
            <div class="row-t" style="font-weight:600">
              ${r.star ? '<span style="color:var(--accent-d)">★</span> ' : ''}${esc(r.title)}
            </div>
            <div class="row-s">
              ${tag(r.type)}${r.grade ? tag(r.grade) : ''}${r.subject ? tag(r.subject) : ''}
              <span>更新 ${esc(D.md(r.updatedAt))}</span>
            </div>
            ${r.note || r.topic ? `<div style="font-size:12.5px;color:var(--ink-2);margin-top:3px">${esc(r.topic || '')}${r.note ? ' · ' + esc(r.note) : ''}</div>` : ''}
          </div>
          <div class="row-acts">
            ${r.link ? `<a class="btn xs" href="${esc(r.link)}" target="_blank" rel="noopener">打开</a>` : ''}
            <button class="btn xs ghost" data-act="res-star" data-id="${r.id}" title="收藏">${r.star ? '取消星标' : '星标'}</button>
            <button class="btn xs ghost" data-act="res-edit" data-id="${r.id}">编辑</button>
          </div>
        </div>`).join('') : emptyBox('这个分类还没有资源', '点「添加资源」先建一条索引')}
    </div>
  </div>`;
};

/* ==========================================================
   每周复盘
   ========================================================== */
function weekRange(offset){
  const start = D.add(D.mon(D.ts()), (offset || 0) * 7);
  return { start, end: D.add(start, 6) };
}

Views.review = () => {
  const off = S.week || 0;
  const { start, end } = weekRange(off);
  const rec = Store.all('reviews').find(r => r.weekStart === start);
  const inWeek = d => d && d >= start && d <= end;

  const todosDone = Store.all('todos').filter(x => x.status === 'done' && (!x.doneAt || inWeek(x.doneAt)));
  const contacts = Store.all('contacts').filter(c => inWeek(c.date));
  const behaviors = Store.all('behaviors').filter(b => inWeek(b.date));
  const hw = Store.all('assignments').filter(a => inWeek(a.dueDate));
  const expWeek = Store.all('experiments').filter(e => inWeek(e.date));
  const expDone = expWeek.filter(e => Q.expDone(e)).length;
  const litWeek = Store.all('literacy').filter(r => inWeek(r.date));
  const past = Store.all('reviews').slice().sort((a, b) => (b.weekStart || '') < (a.weekStart || '') ? -1 : 1);

  return `
  <div class="page-head">
    <div><h1 class="page-title">每周复盘</h1>
      <div class="page-sub">${esc(start)} 至 ${esc(end)} · 已完成、有问题、有下一步</div></div>
    <div class="head-acts">
      <button class="btn" data-act="week-move" data-d="-1">上一周</button>
      <button class="btn" data-act="week-move" data-d="1">下一周</button>
    </div>
  </div>

  <div class="grid g3 keep" style="margin-bottom:14px">
    ${statCard('完成待办', todosDone.length, '项')}
    ${statCard('实验开出', expWeek.length ? expDone + '/' + expWeek.length : '0', '项')}
    ${statCard('素养记录', litWeek.length, '条')}
    ${statCard('家校沟通', contacts.length, '次')}
    ${statCard('行为记录', behaviors.length, '条')}
    ${statCard('涉及作业', hw.length, '份')}
  </div>

  <div class="card">
    <div class="card-h">
      <div class="card-t">${off === 0 ? '本周复盘' : esc(start) + ' 那一周'} <small>${rec ? '已保存' : '未填写'}</small></div>
      <button class="btn sm primary" data-act="review-edit" data-week="${start}">${rec ? '编辑' : '开始填写'}</button>
    </div>
    ${rec ? `<div class="grid g2">
      ${[['本周完成事项', rec.done], ['存在问题', rec.problems], ['改进措施', rec.actions], ['下周计划', rec.next]].map(([t, v]) => `
        <div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:5px;letter-spacing:.4px">${t}</div>
          <div style="font-size:13px;color:var(--ink-2);line-height:1.75">${v ? nl2br(v) : '<span style="color:var(--muted)">—</span>'}</div>
        </div>`).join('')}
    </div>` : emptyBox('这一周还没有复盘', '四条各写一句就够了，重点是能对上下周的动作')}
  </div>

  ${past.length ? `<div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">历史复盘 <small>${past.length} 周</small></div></div>
    ${past.map(r => `<div class="row">
      <div style="flex:0 0 90px;font-size:12.5px;color:var(--muted)">${esc(r.weekStart)}</div>
      <div class="row-main"><div class="row-t" style="font-size:13.5px">${esc((r.done || '').split('\n')[0] || '（无记录）')}</div>
        <div class="row-s">${esc((r.actions || '').split('\n')[0] || '')}</div></div>
      <div class="row-acts"><button class="btn xs ghost" data-act="review-edit" data-week="${r.weekStart}">查看</button></div>
    </div>`).join('')}
  </div>` : ''}`;
};
