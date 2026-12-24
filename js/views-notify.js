/* ==========================================================
   views-notify.js · v5.0 消息中心
   ----------------------------------------------------------
   为什么补这个页面：
   服务端早就在发站内提醒（被回复、被 @、答案被采纳、举报有结果），
   但前端一直没有「看提醒的地方」——提醒躺在数据库里没人知道。
   这个文件把这条回路补完：
     1) 消息中心页：按类型分 tab、分页、标已读、按类清空
     2) 点一条提醒直接跳到对应帖子（#/forum?in=<pid> 深链）
     3) 左侧「消息中心」的未读徽标，30 秒轻量轮询一次
     4) 我订阅的版块：一键订阅/取消，版块有新帖时显示「N 新」
   不改 net.js / app.js 一行：全部用 Views 覆盖 + 渲染后钩子。
   ========================================================== */

const NT = {
  kind: 'all',
  page: 1,
  limit: 20,
  data: null,      // 最近一次 /notices 返回
  list: [],
  loaded: false,
  loading: false,
  unread: 0,
  boards: {},      // {版块名: 新帖数}，来自 /notices/unread
  subs: null,      // /subs 返回
  _in: '',         // 已处理的深链 pid，避免重复打开
  _subsAsked: false,
  _lastTok: '',
  _poll: 0,
  _kicked: false
};

const NT_TIP = {
  mention: '有人在帖子里 @ 了你，通常需要你回一句',
  reply: '你发起的话题有新回复',
  accept: '你的回答被采纳为最佳答案',
  report: '你提交的举报管理员已处理',
  info: '管理员或系统发出的通知'
};

function ntKinds(){
  const m = (NT.data && NT.data.kindsMeta) || [];
  if(m.length) return m;
  return [
    { k: 'mention', t: '@提及', d: NT_TIP.mention },
    { k: 'reply', t: '回复', d: NT_TIP.reply },
    { k: 'accept', t: '采纳', d: NT_TIP.accept },
    { k: 'report', t: '举报', d: NT_TIP.report },
    { k: 'info', t: '系统', d: NT_TIP.info }
  ];
}
function ntKindName(k){
  const hit = ntKinds().find(x => x.k === k);
  return hit ? hit.t : (k || '通知');
}
function ntKindIcon(k){
  return { mention: 'users', reply: 'msg', accept: 'check',
           report: 'shield', info: 'bell' }[k] || 'bell';
}

/* 「3 分钟前 / 2 小时前 / 3 天前」——提醒看的是新鲜度，绝对时间反而要算 */
function ntWhen(at){
  if(!at) return '';
  const t = new Date(String(at).replace(' ', 'T')).getTime();
  if(!isFinite(t)) return String(at).slice(5, 16).replace('T', ' ');
  const d = Math.max(0, Date.now() - t);
  if(d < 60000) return '刚刚';
  if(d < 3600000) return Math.floor(d / 60000) + ' 分钟前';
  if(d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
  if(d < 86400000 * 7) return Math.floor(d / 86400000) + ' 天前';
  return String(at).slice(0, 10);
}

/* ---------- 数据 ---------- */
NT.load = async function(kind, page){
  if(Net.mode !== 'server' || !Net.token) return;
  NT.loading = true;
  const k = kind || NT.kind;
  const pg = page || NT.page;
  const d = await Net.req('notices?kind=' + encodeURIComponent(k) +
                          '&page=' + pg + '&limit=' + NT.limit);
  NT.loading = false;
  if(!d.ok){
    NT.loaded = true;
    NT.data = null;
    if(d.error) toast(d.error);
  }else{
    NT.kind = d.kind || k;
    NT.page = d.page || pg;
    NT.data = d;
    NT.list = d.list || [];
    NT.unread = d.unread || 0;
    NT.loaded = true;
  }
  if(typeof ntPaintBadge === 'function') ntPaintBadge();
  /* v31：提醒读完后立刻用轻量接口对齐 /notices/unread，避免角标滞后到下一轮 30 秒轮询 */
  NT.badge();
  App.render();
};

NT.loadSubs = async function(force){
  if(Net.mode !== 'server' || !Net.token) return;
  if(NT._subsAsked && !force) return;
  NT._subsAsked = true;
  const d = await Net.req('subs');
  if(d.ok) NT.subs = d;
  else NT.subs = { boards: [], subs: [], new: 0 };   /* 失败也要落一个空壳，避免反复重试 */
};

/* ---------- 铃铛徽标 ---------- */
function ntPaintBadge(){
  const n = NT.unread || 0;
  document.querySelectorAll('.nav-item[data-route="inbox"], .hub-tab[data-route="notify"], .tb[data-route="inbox"]')
    .forEach(el => {
      const old = el.querySelector('.badge');
      if(!n){ if(old) old.remove(); el.classList.remove('has-unread'); return; }
      el.classList.add('has-unread');
      if(old){ old.textContent = n > 99 ? '99+' : n; return; }
      const b = document.createElement('span');
      b.className = 'badge';
      b.textContent = n > 99 ? '99+' : n;
      el.appendChild(b);
    });
}

NT.badge = async function(){
  if(Net.mode !== 'server' || !Net.token) return;
  const d = await Net.req('notices/unread');
  if(!d || !d.ok) return;
  NT.unread = d.notices || 0;
  NT.boards = d.boards || {};
  ntPaintBadge();
};

/* 启动：只跑一次；页面在后台时不轮询，省电也省数据库 */
function ntKick(){
  if(NT._kicked) return;
  NT._kicked = true;
  NT._poll = setInterval(() => {
    if(document.hidden) return;
    NT.badge();
  }, 30000);
}

/* 每次渲染后看一眼「当前登录的是谁」：刚登录 / 换了账号就把未读和订阅重取一遍。
   之前只在首屏取了一次，导致登录后要等 30 秒轮询才看到红点。 */
async function ntAuto(){
  if(typeof Net === 'undefined' || Net.mode !== 'server' || !Net.token) return;
  if(NT._lastTok === Net.token) return;
  NT._lastTok = Net.token;
  NT._subsAsked = false;
  NT.subs = null;
  ntKick();
  await NT.badge();
  await NT.loadSubs();
  if(/^#\/(notify|forum)/.test(location.hash)) App.render();
}

/* ---------- 深链：#/forum?in=<pid> 直接打开那篇帖子 ---------- */
function ntDeepLink(){
  if(Net.mode !== 'server') return;
  if((location.hash || '').indexOf('#/forum') !== 0) return;
  const m = /(?:^|&)in=([\w-]+)/.exec(S.query || '');
  if(!m){ NT._in = ''; return; }
  const pid = m[1];
  if(NT._in === pid) return;
  NT._in = pid;
  if(SF && SF.detail && SF.detail.id === pid) return;
  if(typeof SF !== 'undefined' && SF.open) SF.open(pid);
}

/* ---------- 页面 ---------- */
Views.notify = () => {
  if(Net.mode !== 'server'){
    return `<div class="page">
      <div class="page-head"><div>
        <h1 class="page-title">${skUnderline('消息中心')}</h1>
        <div class="page-sub">站内提醒：谁 @ 了你、哪条回复被采纳</div>
      </div></div>
      ${skHr('wave')}
      <div class="card"><div class="empty">
        <b>单机模式下没有站内提醒</b><br>
        消息中心读的是服务器里的提醒记录；单机版所有数据都在本机，没有别人给你发提醒。<br><br>
        <button class="btn" data-act="route" data-route="help">看帮助中心</button>
      </div></div>
    </div>`;
  }
  if(!Net.me){
    return `<div class="page">
      <div class="page-head"><div>
        <h1 class="page-title">${skUnderline('消息中心')}</h1>
        <div class="page-sub">登录后看自己的提醒与订阅</div>
      </div></div>
      ${skHr('wave')}
      <div class="card"><div class="empty">
        <b>还没登录</b><br>站内提醒是「发给某个人」的，需要先登录才能看到。<br><br>
        <button class="btn primary" data-act="net-login">登录 / 注册</button>
      </div></div>
    </div>`;
  }
  if(!NT.loaded && !NT.loading) NT.load(NT.kind, NT.page);
  if(!NT.subs && !NT.loading) NT.loadSubs().then(() => App.render());

  const d = NT.data || { total: 0, kinds: {}, unread: 0 };
  const kinds = ntKinds();
  const kc = d.kinds || {};
  const pages = Math.max(1, Math.ceil((d.total || 0) / NT.limit));
  const tabs = [{ k: 'all', t: '全部', n: null }].concat(kinds.map(x => ({ k: x.k, t: x.t, n: x.k })));

  const tabHtml = tabs.map(t => {
    const info = t.n ? (kc[t.n] || {}) : null;
    const n = t.k === 'all' ? (d.total || 0) : ((info && info.n) || 0);
    const un = t.k === 'all' ? (d.unread || NT.unread || 0) : ((info && info.unread) || 0);
    return `<button class="nt-tab ${NT.kind === t.k ? 'on' : ''}" data-act="nt-kind" data-kind="${t.k}"
      title="${esc(t.k === 'all' ? '所有站内提醒' : (NT_TIP[t.k] || ''))}">
      ${t.t}<i>${n}</i>${un ? `<u class="nt-dot">${un}</u>` : ''}</button>`;
  }).join('');

  const listHtml = (NT.list || []).length ? NT.list.map(x => `
    <div class="nt-item ${x.read ? 'read' : 'unread'}" data-act="nt-open" data-id="${esc(x.id)}"
         data-pid="${esc(x.pid || '')}" title="${esc(x.read ? '已读，点开看看' : '未读，点开即标为已读')}">
      <span class="nt-ico nt-i-${esc(x.kind || 'info')}">${icon(ntKindIcon(x.kind))}</span>
      <div class="nt-body">
        <div class="nt-text">${esc(x.text || '')}</div>
        <div class="nt-meta">
          <span class="nt-k">${esc(ntKindName(x.kind))}</span>
          ${x.ptitle && String(x.text || '').indexOf(x.ptitle) < 0
            ? `<span class="nt-pt">《${esc(x.ptitle)}》</span>` : ''}
          <span class="nt-at">${esc(ntWhen(x.at))}</span>
        </div>
      </div>
      ${x.read ? '' : '<span class="nt-new" title="未读">●</span>'}
      ${x.pid ? `<span class="nt-go">去看 →</span>` : ''}
    </div>`).join('')
    : `<div class="empty nt-empty">
        ${NT.kind === 'all' ? '还没有任何站内提醒。<br>别人回复你的帖子、@ 你、采纳你的答案时，这里会有记录。'
          : '这一类暂时没有提醒。'}
      </div>`;

  const pager = pages > 1 ? `<div class="nt-pager">
      <button class="btn sm ghost" data-act="nt-page" data-page="${Math.max(1, NT.page - 1)}"
        ${NT.page <= 1 ? 'disabled' : ''}>上一页</button>
      <span>第 ${NT.page} / ${pages} 页 · 共 ${d.total || 0} 条</span>
      <button class="btn sm ghost" data-act="nt-page" data-page="${Math.min(pages, NT.page + 1)}"
        ${NT.page >= pages ? 'disabled' : ''}>下一页</button>
    </div>` : '';

  /* 订阅区：让老师把关心的版块钉在这里，有新帖就显示「N 新」 */
  const sb = NT.subs;
  const boardHtml = sb ? sb.boards.map(b => `
    <button class="nt-board ${b.sub ? 'on' : ''}" data-act="nt-sub" data-board="${esc(b.name)}"
      title="${b.sub ? '已订阅，再点取消' : '订阅这个版块'}">
      <span class="nt-b-t">${esc(b.name)}</span>
      <span class="nt-b-n">${b.n} 帖</span>
      ${b.new ? `<u class="nt-b-new">${b.new} 新</u>` : ''}
      <span class="nt-b-star">${b.sub ? '★ 已订阅' : '☆ 订阅'}</span>
    </button>`).join('') : '<div class="nt-dim">正在读取订阅…</div>';

  return `<div class="page nt-page">
    <div class="page-head">
      <div>
        <h1 class="page-title">${skUnderline('消息中心')}</h1>
        <div class="page-sub">谁 @ 了你 · 哪篇帖子有新回复 · 哪条答案被采纳 —— 一条都不漏</div>
      </div>
      <div class="nt-tools">
        <button class="btn sm ghost" data-act="nt-refresh">刷新</button>
        <button class="btn sm" data-act="nt-allread" ${NT.unread ? '' : 'disabled'}>
          全部标为已读${NT.unread ? '（' + NT.unread + '）' : ''}</button>
      </div>
    </div>

    ${skHr('wave')}

    <div class="nt-tabs">${tabHtml}</div>

    <div class="nt-wrap">
      <div class="card nt-list-card">
        <div class="card-h">
          <div class="card-t">${icon('bell')} 站内提醒
            <small>${NT.kind === 'all' ? '全部类型' : ntKindName(NT.kind)} · 共 ${d.total || 0} 条</small></div>
          ${NT.kind !== 'all' ? `<button class="btn xs ghost" data-act="nt-clear" data-kind="${esc(NT.kind)}"
            title="把这一类全部标为已读，不删除记录">这一类全标已读</button>` : ''}
        </div>
        <div class="nt-list">${listHtml}</div>
        ${pager}
      </div>

      <div class="nt-side">
        <div class="card">
          <div class="card-h"><div class="card-t">${icon('star')} 我订阅的版块</div></div>
          <div class="nt-boards">${boardHtml}</div>
          <div class="nt-dim nt-sub-note">订阅只是把版块「钉」在这里方便看，
            不会因此多收提醒；未读数按你上次进入该版块的时间算。</div>
        </div>

        <div class="card nt-help">
          <div class="card-h"><div class="card-t">${icon('bulb')} 提醒是怎么来的</div></div>
          <ul class="nt-why">
            <li><b>@提及</b>：在帖子里写 <code>@姓名</code>，对方立刻收到</li>
            <li><b>回复</b>：有人回你的帖子，发给你（不是发给所有人）</li>
            <li><b>采纳</b>：你的回答被标记为最佳答案</li>
            <li><b>举报</b>：管理员处理完你提交的举报</li>
          </ul>
          <div class="nt-dim">提醒只发给相关人，不进全站搜索、不进家长公开页；学生隐私相关内容不会出现在这里。</div>
        </div>
      </div>
    </div>
  </div>`;
};

/* ---------- 动作 ---------- */
Actions['nt-kind'] = ds => {
  NT.kind = ds.kind || 'all';
  NT.page = 1;
  NT.load(NT.kind, 1);
};
Actions['nt-page'] = ds => {
  const p = parseInt(ds.page, 10) || 1;
  if(p === NT.page) return;
  NT.load(NT.kind, p);
};
Actions['nt-refresh'] = () => { NT.load(NT.kind, NT.page); toast('已刷新'); };
Actions['nt-allread'] = async () => {
  const d = await Net.req('notices/read', { method: 'POST', body: { all: 1 } });
  if(!d.ok) return toast(d.error || '操作失败');
  toast('已全部标为已读');
  NT.unread = d.unread || 0;
  NT.load(NT.kind, NT.page);
};
Actions['nt-clear'] = async ds => {
  const d = await Net.req('notices/read', { method: 'POST', body: { kind: ds.kind } });
  if(!d.ok) return toast(d.error || '操作失败');
  toast('「' + ntKindName(ds.kind) + '」已全部标为已读');
  NT.unread = d.unread || 0;
  NT.load(NT.kind, NT.page);
};
Actions['nt-open'] = async ds => {
  /* 点开即已读：先把本地那条改成已读，界面立刻有反馈，再发请求 */
  const item = (NT.list || []).find(x => x.id === ds.id);
  if(item && !item.read){
    item.read = true;
    NT.unread = Math.max(0, (NT.unread || 0) - 1);
    ntPaintBadge();
    Net.req('notices/read', { method: 'POST', body: { ids: [ds.id] } });
  }
  if(ds.pid){
    closeModal();
    location.hash = '#/forum?in=' + encodeURIComponent(ds.pid);
    App.render();
  }else{
    App.render();
  }
};
Actions['nt-sub'] = async ds => {
  const d = await Net.req('subs', { method: 'POST', body: { board: ds.board } });
  if(!d.ok) return toast(d.error || '操作失败');
  toast(d.sub ? '已订阅「' + ds.board + '」' : '已取消订阅「' + ds.board + '」');
  await NT.loadSubs(true);
  App.render();
};

/* ---------- 挂到渲染后钩子（本文件比 app.js 先加载，不能直接包 App.render） ---------- */
window.__afterRender = window.__afterRender || [];
window.__afterRender.push(ntPaintBadge);
window.__afterRender.push(ntDeepLink);
window.__afterRender.push(ntAuto);

/* v31：实时通道来新帖 / 回帖 / @提及广播时，立刻复核未读角标（游客态 NT.badge 内部有 token 守卫，不报 403） */
(function(){
  var badgeTimer = null;
  function scheduleBadge(){
    if(Net.mode !== 'server' || !Net.token) return;
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(function(){
      NT.badge();
      /* 正在看消息中心时，同步刷新提醒列表 */
      if(/^#\/notify|^#\/inbox/.test(location.hash)) NT.load(NT.kind, NT.page);
    }, 260);
  }
  ['kv', 'forum', 'attach'].forEach(function(t){
    window.addEventListener('rt:' + t, scheduleBadge);
  });
})();
