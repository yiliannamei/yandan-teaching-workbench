/* ==============================================================
   net-plus.js · v2.1 会员能力
   --------------------------------------------------------------
   1. 站内搜索中心（会员专享）：全文检索帖子/回复/协作稿/资源/会员
   2. 我的主页：我的帖子、我的回复、我的收藏、站内通知
   3. 站内提醒铃铛：@提及、被回复、举报处理结果
   4. 会员资料：改姓名、改学科、改密码
   全部通过包装方式接入，服务器模式用远端接口；
   单机模式回落到本机数据搜索，界面不白屏。
   ============================================================== */

/* ---------------- 状态 ---------------- */
const SP = {
  q: '', scope: 'all', res: null, loading: false, hist: [],
  hot: null, _hotOnce: false,
  _t: null, _seq: 0,
  /* v2.2 专业检索：相关度排序 / 版块 / 标签 / 作者 / 时间 / 帖内搜索 */
  sort: 'relevance', board: 'all', tag: '', author: '', since: '', inpost: '',
  boards: [], tags: [], engine: '',
  leaders: null, levels: [], _leadOnce: false
};

const ME = {
  tab: 'posts', sort: 'active', data: null, loading: false, noti: null, at: 0
};

const NOTI = { unread: 0, list: [], _timer: null, open: false };

const SCOPES = [
  { k: 'all', t: '全部' },
  { k: 'post', t: '帖子' },
  { k: 'topic', t: '话题' },
  { k: 'reply', t: '回复' },
  { k: 'media', t: '影音' },
  { k: 'doc', t: '协作稿' },
  { k: 'file', t: '资源' },
  { k: 'user', t: '会员' }
];

const SCOPE_ICON = { post: 'msg', reply: 'msg', topic: 'msg', topic_reply: 'msg',
  media: 'video', doc: 'doc', file: 'cloud', user: 'users' };

/* v17.1 检索增强：引擎标签（FTS5 / 短词匹配 + 同义词 + 拼音首字母） */
function spEngineLabel(e) {
  e = String(e || '');
  const base = e.indexOf('fts5') === 0 ? 'FTS5 全文索引 · BM25 相关度' : '短词逐字匹配';
  const ext = [];
  if (e.indexOf('+py') >= 0) ext.push('拼音首字母');
  if (e.indexOf('+syn') >= 0) ext.push('同义词扩展');
  return ext.length ? base + ' + ' + ext.join(' + ') : base;
}
function spExpHint(res) {
  const ex = (res && res.expansions) || {};
  const syns = ex.synonyms || {};
  const keys = Object.keys(syns).filter(k => (syns[k] || []).length);
  const parts = [];
  if (ex.pinyin) parts.push(`<span class="sp-exp-i"><b>拼音首字母</b> ${esc(ex.pinyin)}</span>`);
  keys.forEach(k => {
    parts.push(`<span class="sp-exp-i"><b>${esc(k)}</b> 同义词：${syns[k].slice(0, 6).map(s => `<em>${esc(s)}</em>`).join('、')}</span>`);
  });
  if (!parts.length) return '';
  return `<div class="sp-exp"><span class="sp-exp-l">已自动扩展</span>${parts.join('')}</div>`;
}

/* 搜索历史存本机，最多 8 条 */
function spHist() {
  try { return JSON.parse(localStorage.getItem('twb_search_hist') || '[]').slice(0, 8); }
  catch (e) { return []; }
}
function spHistPush(q) {
  q = String(q || '').trim();
  if (!q) return;
  const arr = spHist().filter(x => x !== q);
  arr.unshift(q);
  try { localStorage.setItem('twb_search_hist', JSON.stringify(arr.slice(0, 8))); } catch (e) {}
}

/* 关键词高亮：先转义再标 <mark>，避免把 HTML 当内容 */
function spHl(text, terms) {
  let s = esc(String(text == null ? '' : text));
  (terms || []).forEach(t => {
    if (!t) return;
    const re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
    s = s.replace(re, '<mark>$1</mark>');
  });
  return s;
}

/* 服务端已用 snippet()/hl() 标好 <mark>：按标签切开逐段转义再拼回。
   直接 spHl 会把 <mark> 转义成字面文本；直接 innerHTML 又有注入风险。 */
function spSnip(text, terms) {
  const s = String(text == null ? '' : text);
  if (/<\/?mark>/i.test(s)) {
    return s.split(/(<mark>|<\/mark>)/i).map(part =>
      /^<\/?mark>$/i.test(part) ? part.toLowerCase() : esc(part)).join('');
  }
  return spHl(s, terms);
}

function spFilterQS() {
  const p = [];
  if (SP.sort && SP.sort !== 'relevance') p.push('sort=' + encodeURIComponent(SP.sort));
  if (SP.board && SP.board !== 'all') p.push('board=' + encodeURIComponent(SP.board));
  if (SP.tag) p.push('tag=' + encodeURIComponent(SP.tag));
  if (SP.author) p.push('author=' + encodeURIComponent(SP.author));
  if (SP.since) p.push('since=' + encodeURIComponent(SP.since));
  if (SP.inpost) p.push('in=' + encodeURIComponent(SP.inpost));
  return p.length ? '&' + p.join('&') : '';
}

function spHasFilter() {
  return !!(SP.sort !== 'relevance' || SP.board !== 'all' || SP.tag || SP.author || SP.since || SP.inpost);
}

/* 教研贡献榜：信任等级 TL0–TL4 / 积分 / 徽章，全部由后端实时统计 */
async function spLeaders() {
  if (Net.mode !== 'server') return;
  const d = await Net.req('leaderboard') || {};
  if (d.ok) { SP.leaders = d.list || []; SP.levels = d.levels || []; App.render(); }
}
function leadCard() {
  if (!SP.leaders) return `<div class="card" style="margin-top:12px"><div class="empty">正在读取教研贡献榜…</div></div>`;
  if (!SP.leaders.length) return '';
  return `<div class="card" style="margin-top:12px">
    <div class="card-h"><div class="card-t">教研贡献榜 <small>发帖 / 回复 / 协作 / 获赞 / 被采纳实时统计</small></div></div>
    <div class="sp-leaders">
      ${SP.leaders.slice(0, 6).map((u, i) => `
        <div class="sp-lead">
          <span class="sp-lead-n">${i + 1}</span>
          <div class="sp-lead-m">
            <b>${esc(u.name)}</b> <span class="sp-lv lv${u.level}">${esc(u.levelName)}</span>
            <div class="sp-lead-s">${esc(u.subject || '')} · ${u.points} 积分 · 帖 ${u.posts} / 回 ${u.replies} / 采纳 ${u.accepted}</div>
            ${(u.badges || []).length ? `<div class="sp-lead-b">${u.badges.map(b => `<i>${esc(b)}</i>`).join('')}</div>` : ''}
          </div>
        </div>`).join('')}
    </div>
  </div>`;
}

/* 本地模式：直接扫本机数据（学生/作业/资源/帖子/视频…） */
function spLocal(q) {
  if (typeof searchAll !== 'function') return { total: 0, groups: [], terms: _spTerms(q), took: 0 };
  const terms = _spTerms(q);
  const rows = searchAll(q) || [];
  const items = rows.slice(0, 40).map(r => ({
    type: r.kind.route === 'forum' ? 'post' : 'file',
    id: r.x.id, title: r.kind.title(r.x),
    sub: r.kind.sub(r.x) || '', snippet: '',
    local: r.kind.route, at: r.x.at || r.x.date || ''
  }));
  return {
    q: q, total: rows.length, terms: terms, took: 0, hot: [],
    groups: items.length ? [{ key: 'local', label: '本机数据', n: rows.length, items: items }] : []
  };
}

function _spTerms(q) {
  return String(q || '').split(/[\s,，、;；/]+/).map(s => s.trim()).filter(Boolean).slice(0, 5);
}

/* ---------------- 搜索页 ---------------- */
Views.search = () => {
  const server = (typeof Net !== 'undefined' && Net.mode === 'server');
  /* 结果和输入框对不上就丢掉 —— 免得出现「上次搜的词、这次的结果」 */
  if(SP.res && String(SP.res.q || '').trim() !== String(SP.q || '').trim()) SP.res = null;
  const can = server ? Net.can('search') : true;
  const res = SP.res;
  const q = SP.q;

  const head = `
  <div class="page-head">
    <div>
      <h1>站内搜索 <span class="srv-chip">${server ? '全校检索' : '本机检索'}</span></h1>
      <div class="page-sub">${server
        ? '一次搜完帖子、回复、协作稿、共享资源、会员 —— 会员专享'
        : '当前是单机模式，只搜这台电脑上的数据；连上校内服务器后能搜全校内容'}</div>
    </div>
    <div class="page-act">
      ${server && Net.me ? `<span class="role-badge r-${esc(Net.me.role)}">${esc(Net.roleLabel())}</span>` : ''}
    </div>
  </div>`;

  if (server && !can) {
    return `<div class="page">${head}
      <div class="card"><div class="empty">
        <div style="font-size:15px;font-weight:600;margin-bottom:8px">登录后解锁全站检索</div>
        <div style="line-height:1.9">
          注册会员可以：<b>全文搜帖子与回复</b> · <b>搜协作稿</b> · <b>搜共享资源</b> · <b>按人找内容</b><br>
          访客只能在论坛里翻页看，搜索是会员能力（管理员可放开）。
        </div>
        <div style="margin-top:14px">
          <button class="btn primary" data-act="net-login">注册 / 登录</button>
          <button class="btn ghost" data-act="route" data-route="community">先去论坛看看</button>
        </div>
      </div></div>
    </div>`;
  }

  if (server && can && SP.hot === null && !SP._hotOnce) { SP._hotOnce = true; spHot(); }
  if (server && can && !SP._leadOnce) { SP._leadOnce = true; spLeaders(); }
  const hot = (SP.hot && SP.hot.length) ? SP.hot : ((res && res.hot) || []);
  const tags = (SP.tags && SP.tags.length) ? SP.tags : ((res && res.tags) || []);
  const boards = (SP.boards && SP.boards.length) ? SP.boards : ((res && res.boards) || []);
  const hist = spHist();

  let body = '';
  if (SP.loading) {
    body = `<div class="card"><div class="empty">正在检索…</div></div>`;
  } else if (!q.trim()) {
    body = `
    <div class="card">
      <div class="card-h"><div class="card-t">搜什么 <small>支持多个关键词，空格分开表示“都要有”</small></div></div>
      <div class="sp-tips">
        <div class="sp-tip"><b>找人</b>搜姓名、学科，能找到他发过的所有内容</div>
        <div class="sp-tip"><b>找课</b>搜「水」「单元」「观察」，帖子标题正文一起命中</div>
        <div class="sp-tip"><b>找稿</b>搜协作稿里的原话，能定位到具体哪一份</div>
        <div class="sp-tip"><b>找文件</b>搜资源标题和说明，直接跳到下载</div>
        <div class="sp-tip"><b>拼音也能搜</b>如「一体机」可输入全拼 yitiji 或首字母 ytj</div>
        ${server ? `<div class="sp-tip"><b>更精准</b>用下方「排序 / 版块 / 标签 / 作者 / 时间」缩小范围，全文索引按相关度排</div>` : ''}
      </div>
      ${hist.length ? `<div class="sp-sec"><span class="sp-lab">最近搜过</span>
        ${hist.map(h => `<button class="sp-chip" data-act="sp-word" data-w="${esc(h)}">${esc(h)}</button>`).join('')}
      </div>` : ''}
      ${hot.length ? `<div class="sp-sec"><span class="sp-lab">大家在搜</span>
        ${hot.map(h => `<button class="sp-chip" data-act="sp-word" data-w="${esc(h)}">${esc(h)}</button>`).join('')}
      </div>` : ''}
      ${tags.length ? `<div class="sp-sec"><span class="sp-lab">热门标签</span>
        ${tags.slice(0, 14).map(t => `<button class="sp-chip tag" data-act="sp-tag" data-t="${esc(t.name || t)}">#${esc(t.name || t)}${t.n ? ` <i>${t.n}</i>` : ''}</button>`).join('')}
      </div>` : ''}
    </div>${server && can ? leadCard() : ''}`;
  } else if (res && res.total === 0) {
    body = `<div class="card"><div class="empty">
      <b>没有找到「${esc(q)}」</b>
      <div style="margin-top:8px;line-height:1.8">试试更短的关键词，或者只留一个词<br>
      也可以只搜某一类：<button class="btn xs ghost" data-act="sp-scope" data-s="post">帖子</button>
      <button class="btn xs ghost" data-act="sp-scope" data-s="doc">协作稿</button>
      ${spHasFilter() ? `<br><span class="sp-dim">当前有筛选条件</span> <button class="btn xs ghost" data-act="sp-clear">清除筛选再搜</button>` : ''}
      </div>
    </div></div>`;
  } else if (res) {
    const termHint = (res.terms || []).length > 1
      ? `<span class="sp-term">同时包含：${(res.terms || []).map(t => `<b>${esc(t)}</b>`).join(' + ')}</span>` : '';
    body = `
    <div class="sp-sum">
      <span>共 <b>${res.total}</b> 条结果</span>
      <span class="sp-dim">${res.took ? '用时 ' + res.took + ' 毫秒' : '本机检索'}</span>
      ${res.engine ? `<span class="sp-engine ${res.engine.indexOf('fts5') === 0 ? 'fts' : 'like'}">${esc(spEngineLabel(res.engine))}</span>` : ''}
      ${SP.inpost ? `<span class="sp-engine in">仅本帖内</span>` : ''}
      ${termHint}
      ${spExpHint(res)}
    </div>
    ${res.groups.map(g => `
      <div class="card" style="margin-bottom:12px">
        <div class="card-h">
          <div class="card-t">${esc(g.label)} <small>${g.n} 条</small></div>
          ${g.n > g.items.length ? `<button class="btn xs ghost" data-act="sp-scope" data-s="${esc(g.key)}">看全部 ${g.n} 条</button>` : ''}
        </div>
        <div class="sp-res">
          ${g.items.map((it, i) => `
            <button class="sp-item" data-act="sp-go" data-i="${esc(g.key)}:${i}">
              <div class="sp-ico">${icon(SCOPE_ICON[it.type] || 'search')}</div>
              <div class="sp-main">
                <div class="sp-t">${spHl(it.title, res.terms)}</div>
                ${it.snippet ? `<div class="sp-s">${spSnip(it.snippet, res.terms)}</div>` : ''}
                <div class="sp-m">${esc(it.sub || '')}${it.rank != null ? `<span class="sp-rank">相关度 ${esc(it.rank)}</span>` : ''}</div>
              </div>
              <span class="sp-go">打开 ›</span>
            </button>`).join('')}
        </div>
      </div>`).join('')}`;
  } else {
    body = `<div class="card"><div class="empty">输入关键词后按回车开始搜索</div></div>`;
  }

  return `<div class="page">${head}
    <div class="card sp-hero">
      <div class="sp-bar">
        <span class="sp-bar-ico">${icon('search')}</span>
        <input id="sp-q" class="sp-input" placeholder="搜帖子、回复、协作稿、资源、会员… 支持拼音：yitiji / ytj"
          value="${esc(q)}" autocomplete="off" spellcheck="false">
        <button class="btn primary" data-act="sp-do">搜索</button>
      </div>
      <div class="sp-scopes">
        ${SCOPES.map(s => `<button class="sp-scope-btn ${SP.scope === s.k ? 'on' : ''}"
          data-act="sp-scope" data-s="${s.k}">${s.t}</button>`).join('')}
        ${SP.loading ? '<span class="sp-dim" style="margin-left:auto">检索中…</span>' : ''}
      </div>
      ${server && can ? `<div class="sp-filters">
        <span class="sp-fl">排序</span>
        <select id="spf-sort" data-f="sort">
          <option value="relevance" ${SP.sort === 'relevance' ? 'selected' : ''}>相关度</option>
          <option value="new" ${SP.sort === 'new' ? 'selected' : ''}>最新</option>
          <option value="hot" ${SP.sort === 'hot' ? 'selected' : ''}>最热</option>
        </select>
        <span class="sp-fl">版块</span>
        <select id="spf-board" data-f="board">
          <option value="all">全部版块</option>
          ${boards.map(b => `<option value="${esc(b)}" ${SP.board === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}
        </select>
        <span class="sp-fl">标签</span>
        <select id="spf-tag" data-f="tag">
          <option value="">全部标签</option>
          ${tags.map(t => `<option value="${esc(t.name || t)}" ${SP.tag === (t.name || t) ? 'selected' : ''}>#${esc(t.name || t)}${t.n ? ' (' + t.n + ')' : ''}</option>`).join('')}
        </select>
        <input id="spf-author" class="sp-fi" placeholder="按作者" value="${esc(SP.author)}" autocomplete="off">
        <select id="spf-since" data-f="since">
          <option value="">不限时间</option>
          <option value="7" ${SP.since === '7' ? 'selected' : ''}>近 7 天</option>
          <option value="30" ${SP.since === '30' ? 'selected' : ''}>近 30 天</option>
          <option value="365" ${SP.since === '365' ? 'selected' : ''}>近一年</option>
        </select>
        ${SP.inpost ? `<span class="sp-inpost">仅搜本帖内 <button class="btn xs ghost" data-act="sp-clear-in">×</button></span>` : ''}
        ${spHasFilter() ? `<button class="btn xs ghost" data-act="sp-clear">清除筛选</button>` : ''}
      </div>` : ''}
    </div>
    ${body}
  </div>`;
};

/* 输入防抖 */
document.addEventListener('input', e => {
  if (!e.target || e.target.id !== 'sp-q') return;
  SP.q = e.target.value;
  if (SP._t) clearTimeout(SP._t);
  SP._t = setTimeout(() => {
    if (String(SP.q).trim().length >= 1) spRun();
    else { SP.res = null; App.render(); setTimeout(() => { const el = $('#sp-q'); if (el) { el.focus(); el.selectionStart = el.value.length; } }, 0); }
  }, 360);
});
document.addEventListener('keydown', e => {
  if (e.target && e.target.id === 'sp-q' && e.key === 'Enter') {
    e.preventDefault();
    if (SP._t) clearTimeout(SP._t);
    spRun();
  }
});

async function spHot() {
  if (Net.mode !== 'server') { SP.hot = []; return; }
  const d = await Net.req('search/pro?q=') || {};
  if (d.ok) {
    SP.hot = d.hot || [];
    SP.boards = d.boards || SP.boards;
    SP.tags = d.tags || SP.tags;
    SP.engine = d.engine || SP.engine;
    App.render();       // 筛选条要用到版块/标签，拿到就得重画一次
  }
}

async function spRun() {
  const q = String(SP.q || '').trim();
  if (!q) return;
  SP.loading = true;
  spHistPush(q);
  const seq = ++SP._seq;
  if (Net.mode === 'server') {
    /* v2.2：优先走 FTS5 专业检索；索引不可用/接口异常时自动回退旧扫描，
       保证「搜索永不失效」，用户不会看到一个死掉的搜索框。 */
    let d = await Net.req('search/pro?q=' + encodeURIComponent(q) + '&scope=' + SP.scope + spFilterQS());
    if (!d || (!d.ok && !d.needLogin)) {
      d = await Net.req('search?q=' + encodeURIComponent(q) + '&scope=' + SP.scope);
    }
    d = d || {};
    if (seq !== SP._seq) return;
    SP.loading = false;
    if (!d.ok) {
      SP.res = { q: q, total: 0, groups: [], terms: _spTerms(q), took: 0, hot: [] };
      if (d.needLogin) { toast('登录后可以全站检索'); Actions['net-login'](); }
      else toast(d.error || '搜索失败');
    } else {
      SP.res = d;
      SP.engine = d.engine || '';
      if (d.boards && d.boards.length) SP.boards = d.boards;
      if (d.tags && d.tags.length) SP.tags = d.tags;
      if (d.hot && d.hot.length) SP.hot = d.hot;
    }
  } else {
    SP.res = spLocal(q);
    SP.loading = false;
  }
  App.render();
  const el = $('#sp-q');
  if (el) { el.focus(); el.selectionStart = el.value.length; }
}

Actions['sp-do'] = () => {
  const el = $('#sp-q');
  if (el) SP.q = el.value;
  spRun();
};
Actions['sp-word'] = ds => {
  SP.q = ds.w || '';
  SP.res = null;
  spRun();
};
Actions['sp-scope'] = ds => {
  SP.scope = ds.s || 'all';
  if (String(SP.q || '').trim()) spRun();
  else App.render();
};
Actions['sp-go'] = ds => {
  const key = String(ds.i || '');
  const [gk, idx] = key.split(':');
  const g = (SP.res && SP.res.groups || []).find(x => x.key === gk);
  const it = g && g.items[Number(idx)];
  if (!it) return;
  if (it.local) { App.go(it.local); return; }
  if (it.type === 'topic' || it.type === 'topic_reply') {
    const pid = it.type === 'topic_reply' ? (it.pid || it.id) : it.id;
    location.hash = '#/community';
    setTimeout(() => { if (typeof Actions['cm-open'] === 'function') Actions['cm-open']({ id: pid }); }, 120);
    return;
  }
  if (it.type === 'media') {
    location.hash = '#/mediahub';
    setTimeout(() => {
      if (window.MH && MH.items && !MH.items.some(x => x.id === it.id)) {
        Net.req('kv?ns=multimedia').then(r => {
          if (r && r.ok && r.data && r.data['item_' + it.id]) MH.items.unshift(r.data['item_' + it.id]);
        });
      }
      setTimeout(() => { if (typeof Actions['mh-open'] === 'function') Actions['mh-open']({ id: it.id }); }, 120);
    }, 120);
    return;
  }
  if (it.type === 'post' || it.type === 'reply') {
    location.hash = '#/forum';
    setTimeout(() => { if (typeof SF !== 'undefined') SF.open(it.id); }, 60);
    return;
  }
  if (it.type === 'doc') {
    location.hash = '#/collab';
    setTimeout(() => { if (typeof SC !== 'undefined') SC.open(it.id); }, 60);
    return;
  }
  if (it.type === 'file') {
    if (it.url) { window.open(it.url, '_blank'); return; }
    App.go('share');
    return;
  }
  App.go('overview');
};

/* ---- v2.2 高级筛选动作 ---- */
function spReRun() {
  if (String(SP.q || '').trim()) spRun();
  else App.render();
}
Actions['sp-clear'] = () => {
  SP.sort = 'relevance'; SP.board = 'all'; SP.tag = '';
  SP.author = ''; SP.since = ''; SP.inpost = '';
  spReRun();
};
Actions['sp-clear-in'] = () => { SP.inpost = ''; spReRun(); };
Actions['sp-tag'] = ds => { SP.tag = ds.t || ''; SP.scope = 'all'; spReRun(); };
/* 从帖子详情点「在本帖内搜索」进来：锁定 in=帖子ID，只搜该帖的回复 */
Actions['sp-inpost'] = ds => {
  SP.inpost = ds.id || '';
  SP.scope = 'reply';
  SP.res = null;
  App.go('search');
  if (String(SP.q || '').trim()) spRun();
  else setTimeout(() => { const el = $('#sp-q'); if (el) el.focus(); }, 60);
};
document.addEventListener('change', e => {
  const t = e.target;
  if (!t || !t.id || String(t.id).indexOf('spf-') !== 0) return;
  const f = t.dataset.f;
  if (f) SP[f] = t.value;
  else if (t.id === 'spf-author') SP.author = String(t.value || '').trim();
  spReRun();
});

/* 侧栏/页头入口统一走这一页，并保留 Ctrl+K 也能用 */
Actions['search-page'] = () => { SP.res = null; SP.inpost = ''; App.go('search'); };

/* ==============================================================
   站内提醒
   ============================================================== */
async function notiLoad(silent) {
  if (Net.mode !== 'server' || !Net.me) { NOTI.unread = 0; notiBadge(); return; }
  const d = await Net.req('notices');
  if (d.ok) {
    NOTI.unread = d.unread || 0;
    NOTI.list = d.list || [];
    notiBadge();
  } else if (!silent) {
    toast(d.error || '提醒加载失败');
  }
}

function notiBadge() {
  const b = $('#noti-badge');
  if (!b) return;
  const n = NOTI.unread || 0;
  b.textContent = n > 99 ? '99+' : String(n);
  b.style.display = n ? '' : 'none';
}

function notiStart() {
  if (NOTI._timer) clearInterval(NOTI._timer);
  if (Net.mode !== 'server' || !Net.me) return;
  NOTI._timer = setInterval(() => notiLoad(true), 30000);
}

Actions['noti-open'] = async () => {
  if (!Net.me) { LoginPanel.open('login'); return; }
  await notiLoad();
  const list = NOTI.list || [];
  const iconOf = k => k === 'mention' ? '@' : k === 'reply' ? '↩' : k === 'report' ? '⚑' : '·';
  openModal(`
    <div class="modal-head"><h3>站内提醒${NOTI.unread ? '（' + NOTI.unread + ' 条未读）' : ''}</h3>
      <button class="x" data-act="close-modal">×</button></div>
    <div class="noti-list">
      ${list.length ? list.map(n => `
        <div class="noti-item ${n.read ? '' : 'un'}">
          <span class="noti-ico">${iconOf(n.kind)}</span>
          <div class="noti-main">
            <div class="noti-t">${esc(n.text)}</div>
            <div class="noti-s">${esc((n.at || '').replace('T', ' ').slice(0, 16))}</div>
          </div>
          ${n.read ? '' : '<span class="noti-dot"></span>'}
        </div>`).join('') : '<div class="empty">还没有提醒。有人回复你、或在帖子里 @ 你，会出现在这里。</div>'}
    </div>
    <div class="modal-foot">
      ${list.length ? '<button class="btn ghost" data-act="noti-allread">全部标为已读</button>' : ''}
      <button class="btn" data-act="close-modal">关闭</button>
    </div>`, true);
};

Actions['noti-allread'] = async () => {
  const d = await Net.req('notices/read', { method: 'POST', body: { all: true } });
  if (!d.ok) return toast(d.error || '操作失败');
  closeModal();
  await notiLoad();
  toast('已全部标为已读');
};

/* ==============================================================
   我的主页
   ============================================================== */
Views.me = () => {
  if (Net.mode !== 'server') {
    return `<div class="page">
      <div class="page-head"><div><h1>我的主页</h1>
        <div class="page-sub">会员中心需要连接校内服务器</div></div></div>
      <div class="card"><div class="empty">
        <div style="font-size:15px;font-weight:600;margin-bottom:8px">这是服务器模式的功能</div>
        <div style="line-height:1.9">双开 <code>start.bat</code>、连上校内服务器并注册会员后，<br>
        这里会有你的帖子、回复、收藏和站内提醒。</div>
        <div style="margin-top:14px"><button class="btn primary" data-act="net-help">怎么变多人共享</button></div>
      </div></div>
    </div>`;
  }
  if (!Net.me) {
    return `<div class="page">
      <div class="page-head"><div><h1>我的主页</h1><div class="page-sub">登录后查看</div></div></div>
      <div class="card"><div class="empty">
        <div style="font-size:15px;font-weight:600;margin-bottom:8px">还没登录</div>
        <div style="line-height:1.9">注册会员后可以：发帖、参与协作编辑、全站检索、收藏与管理自己的内容。</div>
        <div style="margin-top:14px"><button class="btn primary" data-act="net-login">注册 / 登录</button></div>
      </div></div></div>`;
  }
  const u = Net.me;
  /* 仅首次进入 / 换号时加载；内容变化由实时 kv 广播失效缓存后重拉，
     不再按固定秒数自动重绘整页，避免用户点「编辑 / 删除」时按钮被重建。 */
  if (!ME.loading && (!ME.data || !ME.at || ME.user !== u.name)) meLoad();
  const d = ME.data || { posts: [], replies: [], bookmarks: [], unread: 0, likes: 0 };
  const tab = ME.tab;
  const tabs = [
    ['posts', '我的帖子', d.posts.length],
    ['replies', '我的回复', d.replies.length],
    ['marks', '我的收藏', d.bookmarks.length],
    ['noti', '站内提醒', d.unread || 0]
  ];

  let body = '';
  if (ME.loading && !ME.data) {
    body = '<div class="card"><div class="empty">加载中…</div></div>';
  } else if (tab === 'posts') {
    body = d.posts.length ? `<div class="rows">${d.posts.map(p => `
      <div class="row" data-act="me-post" data-id="${esc(p.id)}" data-src="${esc(p.src || 'legacy')}" style="cursor:pointer">
        <div class="row-main">
          <div class="row-t">${p.src === 'media' ? tag('影音', 'b') : ''}${p.pinned ? tag('置顶', 'g') : ''}${p.essence ? tag('精华', 'g') : ''}${/pending|待审/.test(String(p.modStatus || p.status || '')) ? tag('待审核', 'b') : ''}${esc(p.title)}</div>
          <div class="row-s">${esc(p.board)}${p.src === 'media' ? ` · ${p.plays || 0} 播放 · ${p.replies || 0} 评论` : ` · ${p.replies || 0} 回复`} · ${p.likes || 0} 赞 · ${esc((p.createdAt || '').replace('T', ' ').slice(0, 16))}${p.lastReplyAt && p.replies ? ` · 最后回复 ${esc((p.lastReplyAt || '').replace('T', ' ').slice(0, 16))}` : ''}</div>
        </div>
        <div class="row-act">
          ${window.Net && Net.mode === 'server' ? `<button class="btn sm ghost" data-act="me-post-edit" data-id="${esc(p.id)}" data-src="${esc(p.src || 'legacy')}" title="编辑我发布的${p.src === 'media' ? '影音' : '话题'}">编辑</button><button class="btn sm danger" data-act="me-post-del" data-id="${esc(p.id)}" data-src="${esc(p.src || 'legacy')}" data-title="${esc(p.title)}" title="删除我发布的${p.src === 'media' ? '影音' : '话题'}（进回收站）">删除</button>` : ''}
          <button class="btn sm" data-act="me-post" data-id="${esc(p.id)}">打开</button>
        </div>
      </div>`).join('')}</div>` : emptyBox('还没有发过帖子', '去互动教研提一个问题，或分享一个做法');
  } else if (tab === 'replies') {
    body = d.replies.length ? `<div class="rows">${d.replies.map(r => `
      <div class="row" data-act="me-post" data-id="${esc(r.pid)}" data-src="${esc(r.src || 'legacy')}" style="cursor:pointer">
        <div class="row-main">
          <div class="row-t">${r.src === 'social' ? tag('社区', 'b') : (r.src === 'media' ? tag('影音', 'b') : '')}${/pending|待审/.test(String(r.status || '')) ? tag('待审核', 'b') : ''}${esc(r.ptitle || '（原帖已删）')}</div>
          <div class="row-s">${esc((r.body || '').slice(0, 60))}${(r.body || '').length > 60 ? '…' : ''}</div>
          <div class="row-s">${esc((r.at || '').replace('T', ' ').slice(0, 16))}</div>
        </div>
        <div class="row-act">
          ${window.Net && Net.mode === 'server' ? `<button class="btn sm ghost" data-act="me-reply-edit" data-id="${esc(r.id)}" data-pid="${esc(r.pid)}" data-src="${esc(r.src || 'legacy')}" title="编辑我发布的回复">编辑</button><button class="btn sm danger" data-act="me-reply-del" data-id="${esc(r.id)}" data-pid="${esc(r.pid)}" data-src="${esc(r.src || 'legacy')}" title="删除我发布的回复">删除</button>` : ''}
          <button class="btn sm" data-act="me-post" data-id="${esc(r.pid)}" data-src="${esc(r.src || 'legacy')}">看原帖</button>
        </div>
      </div>`).join('')}</div>` : emptyBox('还没有回复过', '别人的帖子下面说两句，也算教研');
  } else if (tab === 'marks') {
    body = d.bookmarks.length ? `<div class="rows">${d.bookmarks.map(p => `
      <div class="row" data-act="me-post" data-id="${esc(p.id)}" data-src="${esc(p.src || 'legacy')}" style="cursor:pointer">
        <div class="row-main">
          <div class="row-t">${p.src === 'social' ? tag('社区', 'b') : (p.src === 'media' ? tag('影音', 'b') : '')}${esc(p.title)}</div>
          <div class="row-s">${esc(p.author)} · ${esc(p.board)} · ${p.replies || 0} 回复</div>
        </div>
        <div class="row-act">
          ${p.src === 'social' ? '' : `<button class="btn sm ghost" data-act="me-unmark" data-id="${esc(p.id)}" data-src="${esc(p.src || 'legacy')}">取消收藏</button>`}
        </div>
      </div>`).join('')}</div>` : emptyBox('还没有收藏', '在帖子详情页点「收藏」，以后好找');
  } else {
    body = (NOTI.list || []).length ? `<div class="rows">${NOTI.list.map(n => `
      <div class="row ${n.read ? '' : 'unread'}">
        <div class="row-main">
          <div class="row-t">${esc(n.text)}</div>
          <div class="row-s">${esc((n.at || '').replace('T', ' ').slice(0, 16))}</div>
        </div>
        <div class="row-act">${n.read ? '<span class="row-s">已读</span>'
          : `<button class="btn sm ghost" data-act="nt-read" data-id="${esc(n.id)}">标为已读</button>`}</div>
      </div>`).join('')}</div>` : emptyBox('没有提醒', '有人回复你、或 @ 你时会出现');
    if (!NOTI.list.length) notiLoad();
  }

  return `
  <div class="page">
    <div class="page-head">
      <div>
        <h1>我的主页</h1>
        <div class="page-sub">${esc(u.name)} · ${esc(Net.roleLabel())}${u.subject ? ' · ' + esc(u.subject) : ''}</div>
      </div>
      <div class="page-act">
        <button class="btn ghost" data-act="route" data-route="profile" title="查看成长值与徽章">我的成长</button>
        <button class="btn ghost" data-act="me-edit">改资料</button>
        <button class="btn ghost" data-act="me-pwd">改密码</button>
      </div>
    </div>

    <div class="me-stats">
      <div class="me-stat"><b>${d.posts.length}</b><span>我的帖子</span></div>
      <div class="me-stat"><b>${d.replies.length}</b><span>我的回复</span></div>
      <div class="me-stat"><b>${d.bookmarks.length}</b><span>我的收藏</span></div>
      <div class="me-stat ${d.unread ? 'warn' : ''}"><b>${d.unread || 0}</b><span>未读提醒</span></div>
    </div>

    <div class="card">
      <div class="card-h" style="flex-wrap:wrap;gap:8px">
        <div class="sp-scopes" style="margin:0">
          ${tabs.map(([k, t, n]) => `<button class="sp-scope-btn ${tab === k ? 'on' : ''}"
            data-act="me-tab" data-t="${k}">${t}${n ? ' ' + n : ''}</button>`).join('')}
        </div>
        ${tab === 'posts' ? `<div class="sp-scopes" style="margin:0" role="group" aria-label="我的帖子排序">
          <button class="sp-scope-btn ${ME.sort !== 'created' ? 'on' : ''}" data-act="me-sort" data-s="active">最新回复</button>
          <button class="sp-scope-btn ${ME.sort === 'created' ? 'on' : ''}" data-act="me-sort" data-s="created">最新发布</button>
        </div>` : ''}
        <button class="btn sm ghost" data-act="me-refresh">刷新</button>
      </div>
      ${body}
    </div>
  </div>`;
};

async function meLoad() {
  ME.loading = true;
  App.render();
  /* v32.0 修订 310：免费公网隧道偶发单连接挂起，4.5 秒超时自动重试一次；
     站内提醒不再阻塞帖子/回复首屏渲染，避免「我的主页」永远停在加载中或 0 条。 */
  const fetchAll = () => Promise.all([
    Net.req('me/home'),
    Net.mode === 'server' ? Net.req('kv?ns=social') : Promise.resolve(null),
    Net.mode === 'server' ? Net.req('kv?ns=multimedia') : Promise.resolve(null)
  ]);
  const withTimeout = p => Promise.race([
    p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4500))
  ]);
  let d, kv, mkv;
  try {
    try { [d, kv, mkv] = await withTimeout(fetchAll()); }
    catch (_) { [d, kv, mkv] = await withTimeout(fetchAll()); }
  } catch (e) {
    ME.loading = false;
    App.render();
    toast('我的主页加载超时，请点「刷新重试」');
    return;
  }
  ME.loading = false;
  if (!d.ok) { toast(d.error || '加载失败'); App.render(); return; }
  /* v32.2：合并 45 区 / 社区话题（kv ns=social），让「我的主页」真正列出教师本人全部帖子，
     否则只显示旧版 posts 表 5 条种子帖，作者会误以为自己发的帖子找不到、删不了。
     v32.3：再合并光影社区本人发布的影音条目（kv ns=multimedia），音乐/视频也是「我发的内容」。 */
  const seen = {};
  const merged = (d.posts || []).map(p => { seen[p.id] = 1; return Object.assign({ src: 'legacy' }, p); });
  if (kv && kv.ok && kv.data && Net.me && Net.me.name) {
    const data = kv.data;
    const mine = Object.keys(data)
      .filter(k => k.indexOf('post_') === 0)
      .map(k => Object.assign({ id: k.slice(5) }, data[k]))
      .filter(p => p && !p.deleted && p.author === Net.me.name)
      .map(p => ({
        id: p.id, title: p.title || '', body: p.body || '',
        board: p.zone || p.board || '', tags: p.tags || [], author: p.author,
        views: p.views || 0, pinned: !!p.pinned, locked: !!p.locked,
        createdAt: p.at || p.updatedAt || '', updatedAt: p.updatedAt || p.at || '',
        essence: !!p.essence, solved: false, accepted: '',
        likes: (p.likes || []).length, liked: false, marked: false,
        modStatus: p.status || 'approved', modReason: p.modReason || '',
        deleted: false, deletedAt: '', attach: [], replies: (data['cmt_' + p.id] || []).length,
        lastReplyAt: (function(){
          var arr = (data['cmt_' + p.id] || []).filter(c => c && !c.deleted), last = '';
          arr.forEach(c => { if(String(c.at || '') > last) last = String(c.at || ''); });
          return last || p.at || p.updatedAt || '';
        })(),
        src: 'social'
      }));
    mine.filter(p => !seen[p.id]).forEach(p => { seen[p.id] = 1; merged.push(p); });
  }
  if (mkv && mkv.ok && mkv.data && Net.me && Net.me.name) {
    const mdata = mkv.data;
    const kindCn = { music: '音乐', short: '短视频', doc: '纪录片', movie: '微电影', course: '微课', image: '图片' };
    const mineMedia = Object.keys(mdata)
      .filter(k => k.indexOf('item_') === 0)
      .map(k => Object.assign({ id: k.slice(5) }, mdata[k]))
      .filter(p => p && !p.deleted && p.author === Net.me.name)
      .map(p => ({
        id: p.id, title: p.title || '', body: p.desc || '',
        board: '光影社区 · ' + (kindCn[p.kind] || '影音'), tags: p.tags || [], author: p.author,
        views: p.plays || 0, plays: p.plays || 0, pinned: false, locked: false,
        createdAt: p.at || p.updatedAt || '', updatedAt: p.updatedAt || p.at || '',
        essence: false, solved: false, accepted: '',
        likes: typeof p.likes === 'number' ? p.likes : (p.likes || []).length,
        liked: false, marked: false, modStatus: p.status || 'approved', modReason: '',
        status: p.status || 'approved',
        deleted: false, deletedAt: '', attach: [],
        replies: (mdata['cmt_' + p.id] || []).length,
        lastReplyAt: (function(){
          var arr = (mdata['cmt_' + p.id] || []).filter(c => c && !c.deleted), last = '';
          arr.forEach(c => { if(String(c.at || '') > last) last = String(c.at || ''); });
          return last || p.at || p.updatedAt || '';
        })(),
        kind: p.kind || '', src: 'media'
      }));
    mineMedia.filter(p => !seen[p.id]).forEach(p => { seen[p.id] = 1; merged.push(p); });
  }
  /* v32.0 修订 313：我的帖子默认按「最后回复 / 最近活动」排序，有回复的靠前 */
  const actOf = p => String(p.lastReplyAt || p.updatedAt || p.createdAt || '');
  merged.sort((a, b) => (ME.sort === 'created'
    ? String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    : actOf(b).localeCompare(actOf(a)) || String(b.createdAt || '').localeCompare(String(a.createdAt || ''))));
  d.posts = merged;
  /* v32.4：服务端已按本人汇总社区回帖 / 社区收藏 / 影音，合并进「我的回复」「我的收藏」 */
  if (Array.isArray(d.topic_replies) && d.topic_replies.length) {
    const seenR = {};
    d.replies = (d.replies || []).map(r => { seenR[r.pid + '|' + (r.body || '')] = 1; return r; });
    d.topic_replies.forEach(r => {
      const k = r.pid + '|' + (r.body || '');
      if (!seenR[k]) { seenR[k] = 1; d.replies.push(r); }
    });
    d.replies.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  }
  if (Array.isArray(d.media_replies) && d.media_replies.length) {
    const seenR = {};
    d.replies = (d.replies || []).map(r => { seenR[r.pid + '|' + (r.body || '')] = 1; return r; });
    d.media_replies.forEach(r => {
      const k = r.pid + '|' + (r.body || '');
      if (!seenR[k]) { seenR[k] = 1; d.replies.push(r); }
    });
    d.replies.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  }
  if (Array.isArray(d.topic_bookmarks) && d.topic_bookmarks.length) {
    const seenB = {};
    d.bookmarks = (d.bookmarks || []).map(p => { seenB[p.id] = 1; return Object.assign({ src: 'legacy' }, p); });
    d.topic_bookmarks.forEach(p => { if (!seenB[p.id]) { seenB[p.id] = 1; d.bookmarks.push(p); } });
  }
  /* v32.5：合并光影社区本人收藏（kv ns=multimedia 的 bk_<姓名> 是影音 id 数组），
     否则在「我的收藏」里看不到自己收藏的音乐/短视频，也无法取消收藏。 */
  if (mkv && mkv.ok && mkv.data && Net.me && Net.me.name) {
    const mdata = mkv.data;
    const bk = mdata['bk_' + Net.me.name];
    if (Array.isArray(bk) && bk.length) {
      const seenB = {};
      d.bookmarks = (d.bookmarks || []).map(p => { seenB[p.id] = 1; return Object.assign({ src: 'legacy' }, p); });
      const kindCn = { music: '音乐', short: '短视频', doc: '纪录片', movie: '微电影', course: '微课', image: '图片' };
      bk.forEach(id => {
        const it = mdata['item_' + id];
        if (!it || it.deleted || seenB[id]) return;
        seenB[id] = 1;
        d.bookmarks.push({
          id: id, title: it.title || '', author: it.author || '',
          board: '光影社区 · ' + (kindCn[it.kind] || '影音'),
          replies: (mdata['cmt_' + id] || []).length,
          src: 'media'
        });
      });
    }
  }
  ME.data = d;
  ME.at = Date.now();
  ME.user = Net.me && Net.me.name;
  App.render();
  notiLoad(true).catch(() => {}).then(() => {
    if (ME.tab === 'noti') { ME.data.unread = NOTI.unread; App.render(); }
  });
}

Actions['me-tab'] = ds => {
  ME.tab = ds.t;
  if (ds.t === 'noti') notiLoad();
  App.render();
};
Actions['me-sort'] = ds => { ME.sort = ds.s === 'created' ? 'created' : 'active'; App.render(); };
Actions['me-refresh'] = () => { ME.data = null; meLoad(); toast('已刷新'); };
Actions['me-post'] = async ds => {
  const p = (ME.data && ME.data.posts || []).find(x => x.id === ds.id);
  if (ds.src === 'social' || (p && p.src === 'social') || (!ds.src && !p && window.Social && Social.posts && Social.posts[ds.id])) {
    location.hash = '#/community';
    setTimeout(() => { if (typeof Actions['cm-open'] === 'function') Actions['cm-open']({ id: ds.id }); }, 120);
    return;
  }
  if (ds.src === 'media' || (p && p.src === 'media')) {
    location.hash = '#/mediahub';
    if (window.MH && MH.items && !MH.items.some(x => x.id === ds.id)) {
      const r = await Net.req('kv?ns=multimedia');
      if (r && r.ok && r.data && r.data['item_' + ds.id]) MH.items.unshift(r.data['item_' + ds.id]);
    }
    setTimeout(() => { if (typeof Actions['mh-open'] === 'function') Actions['mh-open']({ id: ds.id }); }, 150);
    return;
  }
  if ((p && p.src === 'social') || (window.Social && Social.posts && Social.posts[ds.id])) {
    location.hash = '#/community';
    setTimeout(() => { if (typeof Actions['cm-open'] === 'function') Actions['cm-open']({ id: ds.id }); }, 80);
    return;
  }
  location.hash = '#/forum';
  setTimeout(() => { if (typeof SF !== 'undefined') SF.open(ds.id); }, 60);
};
/* 我的主页：作者本人编辑 / 删除自己的话题与影音（服务端强校验） */
Actions['me-post-edit'] = async ds => {
  let p = (ME.data && ME.data.posts || []).find(x => x.id === ds.id);
  /* 修订 311：从「我的成长」等页直接点编辑时，先异步补齐统一内容列表 */
  if (!p && Net.me) { await meLoad(); p = (ME.data && ME.data.posts || []).find(x => x.id === ds.id); }
  if (!p) return toast('帖子数据尚未就绪，请刷新后重试');
  const isMedia = ds.src === 'media' || p.src === 'media';
  const isLegacy = ds.src === 'legacy' || p.src === 'legacy';
  /* 旧版帖列表里的 body 被截断到 300 字，编辑前必须拉完整正文，避免保存把后半段清空 */
  if (isLegacy) {
    try {
      const full = await Net.req('posts/' + encodeURIComponent(p.id));
      if (full && full.ok && full.post) {
        p = Object.assign({}, p, { title: full.post.title || p.title, body: full.post.body || '' });
      }
    } catch (_) {}
  }
  const h = '<div class="modal-head"><h3>' + (isMedia ? '编辑影音' : '编辑话题') + '</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
    + '<div class="dz-form">'
    +   '<label for="me-e-title">' + (isMedia ? '影音标题' : '话题标题') + '</label>'
    +   '<input id="me-e-title" maxlength="120" value="' + esc(p.title || '') + '">'
    +   '<label for="me-e-body">' + (isMedia ? '简介' : '正文') + '</label>'
    +   '<textarea id="me-e-body" rows="8" maxlength="20000">' + esc(p.body || '') + '</textarea>'
    +   '<p class="dz-tip">' + (isMedia
      ? '编辑只改标题与简介，保留原文件、播放与审核状态，不会让影音消失。'
      : '编辑会保留原附件、审核状态与编辑历史，不会让帖子消失。') + '</p>'
    + '</div>'
    + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>'
    +   '<button class="btn primary" data-act="me-post-save" data-id="' + esc(p.id) + '" data-src="' + esc(isMedia ? 'media' : (isLegacy ? 'legacy' : 'social')) + '">保存修改</button></div>';
  if (typeof openModal === 'function') openModal(h, true);
};
Actions['me-post-save'] = async ds => {
  const p = (ME.data && ME.data.posts || []).find(x => x.id === ds.id);
  const isMedia = ds.src === 'media' || (p && p.src === 'media');
  const title = String((document.getElementById('me-e-title') || {}).value || '').trim();
  const body = String((document.getElementById('me-e-body') || {}).value || '');
  if (title.length < (isMedia ? 2 : 4)) return toast(isMedia ? '标题至少写 2 个字' : '标题至少写 4 个字，说清楚要讨论什么');
  const src = ds.src === 'media' || (p && p.src === 'media') ? 'media'
    : (ds.src === 'legacy' || (p && p.src === 'legacy') ? 'legacy' : 'social');
  const d = src === 'media'
    ? await Net.req('media/self-op', { method: 'POST', body: { id: ds.id, op: 'edit', title, desc: body } })
    : (src === 'legacy'
      ? await Net.req('posts/' + encodeURIComponent(ds.id) + '/op', { method: 'POST', body: { op: 'edit', title, body } })
      : await Net.req('social/self-op', { method: 'POST', body: { id: ds.id, op: 'edit', title, body } }));
  if (!d || !d.ok) return toast((d && d.error) || '保存失败');
  if (isMedia) {
    if (window.MH && MH.items) {
      const it = MH.items.find(x => x.id === ds.id);
      if (it) { it.title = title; it.desc = body; }
    }
  } else if (window.Social && Social.posts && Social.posts[ds.id]) {
    Social.posts[ds.id].title = title;
    Social.posts[ds.id].body = body;
    if (d.item && d.item.history) Social.posts[ds.id].history = d.item.history;
  }
  if (typeof closeModal === 'function') closeModal();
  toast('修改已保存');
  ME.data = null;
  await meLoad();
  if (window.Discuss && Discuss.refresh) Discuss.refresh();
};
Actions['me-post-del'] = async ds => {
  const isMedia = ds.src === 'media';
  const isLegacy = ds.src === 'legacy';
  if (!window.confirm('确定删除' + (isMedia ? '影音' : '话题') + '「' + (ds.title || ds.id) + '」？\n删除后进入回收站，管理员可一键恢复。')) return;
  const d = isLegacy
    ? await Net.req('posts/' + encodeURIComponent(ds.id) + '/op', { method: 'POST', body: { op: 'del' } })
    : await Net.req(isMedia ? 'media/self-op' : 'social/self-op',
      { method: 'POST', body: { id: ds.id, op: 'delete' } });
  if (!d || !d.ok) return toast((d && d.error) || '删除失败');
  if (isMedia) {
    if (window.MH && MH.items) MH.items = MH.items.filter(x => x.id !== ds.id);
  } else if (window.Social && Social.posts && Social.posts[ds.id]) {
    Social.posts[ds.id].deleted = true;
  }
  toast('已删除，管理员可在回收站恢复');
  ME.data = null;
  await meLoad();
  if (window.Discuss && Discuss.refresh) Discuss.refresh();
};
/* 我的回复：作者本人编辑 / 删除自己的回复（覆盖社区话题、影音评论与旧版回帖） */
Actions['me-reply-edit'] = ds => {
  const r = (ME.data && ME.data.replies || []).find(x => x.id === ds.id);
  if (!r) return toast('回复数据尚未就绪，请刷新后重试');
  const h = '<div class="modal-head"><h3>编辑我的回复</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
    + '<div class="dz-form">'
    +   '<label for="me-r-text">回复内容</label>'
    +   '<textarea id="me-r-text" rows="6" maxlength="4000">' + esc(r.body || '') + '</textarea>'
    +   '<p class="dz-tip">编辑只改这条回复，保留所属话题与回复关系。</p>'
    + '</div>'
    + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>'
    +   '<button class="btn primary" data-act="me-reply-save" data-id="' + esc(r.id) + '" data-pid="' + esc(r.pid || ds.pid) + '" data-src="' + esc(r.src || ds.src || 'legacy') + '">保存修改</button></div>';
  if (typeof openModal === 'function') openModal(h, true);
};
Actions['me-reply-save'] = async ds => {
  const text = String((document.getElementById('me-r-text') || {}).value || '').trim();
  if (!text) return toast('回复内容不能为空');
  const d = await Net.req('reply/self-op', { method: 'POST',
    body: { id: ds.id, pid: ds.pid, src: ds.src, op: 'edit', text } });
  if (!d || !d.ok) return toast((d && d.error) || '保存失败');
  if (typeof closeModal === 'function') closeModal();
  toast('回复已保存');
  ME.data = null;
  await meLoad();
  if (window.Social && typeof Social.load === 'function') Social.load(true).catch(() => {});
};
Actions['me-reply-del'] = async ds => {
  if (!window.confirm('确定删除这条回复吗？删除后可在回收站恢复。')) return;
  const d = await Net.req('reply/self-op', { method: 'POST',
    body: { id: ds.id, pid: ds.pid, src: ds.src, op: 'delete' } });
  if (!d || !d.ok) return toast((d && d.error) || '删除失败');
  toast('回复已删除');
  ME.data = null;
  await meLoad();
  if (window.Social && typeof Social.load === 'function') Social.load(true).catch(() => {});
};
Actions['me-unmark'] = async ds => {
  if (ds.src === 'social') {
    const key = 'u_' + (Net.me && Net.me.name);
    const kv = await Net.req('kv?ns=social');
    const rec = kv && kv.ok && kv.data && kv.data[key];
    if (!rec || !Array.isArray(rec.marks)) return toast('收藏数据尚未就绪，请刷新后重试');
    rec.marks = rec.marks.filter(x => String(x) !== String(ds.id));
    const r = await Net.req('kv', { method: 'POST', body: { ns: 'social', k: key, v: rec } });
    if (!r.ok) return toast(r.error || '操作失败');
    if (window.Social && Social.users) Social.users[Net.me.name] = rec;
    ME.data = null;
    await meLoad();
    toast('已取消收藏');
    return;
  }
  if (ds.src === 'media') {
    const key = 'bk_' + (Net.me && Net.me.name);
    const kv = await Net.req('kv?ns=multimedia');
    const rec = kv && kv.ok && kv.data && kv.data[key];
    if (!Array.isArray(rec)) return toast('收藏数据尚未就绪，请刷新后重试');
    const list = rec.filter(x => String(x) !== String(ds.id));
    const r = await Net.req('kv', { method: 'POST', body: { ns: 'multimedia', k: key, v: list } });
    if (!r.ok) return toast(r.error || '操作失败');
    if (window.MH && MH.bookmarks && Net.me) MH.bookmarks[Net.me.name] = list;
    ME.data = null;
    await meLoad();
    toast('已取消收藏');
    return;
  }
  const d = await Net.req('posts/' + ds.id + '/bookmark', { method: 'POST', body: {} });
  if (!d.ok) return toast(d.error || '操作失败');
  ME.data = null;
  await meLoad();
  toast('已取消收藏');
};
Actions['nt-read'] = async ds => {
  const d = await Net.req('notices/read', { method: 'POST', body: { ids: [ds.id] } });
  if (!d.ok) return toast(d.error || '操作失败');
  await notiLoad();
  ME.data = null;
  App.render();
};

Actions['me-edit'] = () => {
  const u = Net.me || {};
  formModal({
    title: '改资料',
    fields: [
      { k: 'name', label: '姓名', req: true, span: true, hint: '改名后，以前发的帖子上仍是旧名字' },
      { k: 'subject', label: '任教学科', ph: '例如：科学' }
    ],
    values: { name: u.name || '', subject: u.subject || '' },
    submitText: '保存',
    onSave: async v => {
      const d = await Net.req('me/profile', { method: 'POST', body: v });
      if (!d.ok) return toast(d.error || '保存失败');
      Net.me = Object.assign({}, Net.me, d.user);
      Net.applyBadge();
      toast('已保存');
      App.render();
    }
  });
};

Actions['me-pwd'] = () => {
  formModal({
    title: '改密码',
    fields: [
      { k: 'oldPwd', label: '原密码', type: 'password', req: true, span: true },
      { k: 'newPwd', label: '新密码', type: 'password', req: true, span: true, hint: '至少 6 位，改了要记牢' }
    ],
    submitText: '改密码',
    onSave: async v => {
      const d = await Net.req('me/profile', { method: 'POST', body: v });
      if (!d.ok) return toast(d.error || '修改失败');
      toast('密码已改，下次用新密码登录');
    }
  });
};

/* ==============================================================
   把入口挂进侧栏（不改原文件结构）
   ============================================================== */
function netPlusMount() {
  const server = (typeof Net !== 'undefined' && Net.mode === 'server');
  const old = $('#np-entry');
  if(old) old.remove();
  const bar = document.getElementById('net-bar');
  if(!bar) return;
  bar.querySelectorAll('.np-inj').forEach(el => el.remove());
  if(!server) return;
  const anchor = bar.querySelector('[data-act="net-logout"], [data-act="net-login"]');
  if(!anchor) return;
  /* 名字做成可点：点一下进「我的主页」，省一行按钮 */
  const nameEl = bar.querySelector('b');
  if(nameEl && Net.me){
    nameEl.classList.add('np-name');
    nameEl.title = '点一下进入我的主页';
    nameEl.onclick = () => App.go('me');
  }
  anchor.insertAdjacentHTML('beforebegin',
    '<button class="np-mini np-inj np-bell" data-act="noti-open" title="站内提醒">'
    + '<span class="np-bell-i">&#128276;</span>'
    + '<i id="noti-badge2" class="np-badge2" style="display:none">0</i></button>');
  notiSyncBadges();
}

/* 侧栏重绘后（每次 App.render）补挂一次 */
const _origRender = App.render.bind(App);
App.render = function () {
  _origRender();
  try { netPlusMount(); notiSyncBadges(); } catch (e) { console.error(e); }
};

function notiSyncBadges() {
  const n = NOTI.unread || 0;
  ['#noti-badge', '#noti-badge2'].forEach(sel => {
    const b = $(sel);
    if (!b) return;
    b.textContent = n > 99 ? '99+' : String(n);
    b.style.display = n ? '' : 'none';
  });
}

/* 登录状态变化后刷新会员信息 */
const _origBadge = Net.applyBadge.bind(Net);
Net.applyBadge = function () {
  _origBadge();
  try {
    ME.data = null;
    if (Net.mode === 'server' && Net.me) { notiLoad(true); notiStart(); }
    else { NOTI.unread = 0; notiSyncBadges(); }
    netPlusMount();
  } catch (e) {}
};

/* 退出登录：先把轮询停掉，别让旧令牌继续打接口 */
const _origLogout = Actions['net-logout'];
if (typeof _origLogout === 'function') {
  Actions['net-logout'] = async function () {
    if (NOTI._timer) clearInterval(NOTI._timer);
    NOTI._timer = null;
    NOTI.unread = 0;
    NOTI.list = [];
    ME.data = null;
    notiSyncBadges();
    await _origLogout.apply(this, arguments);
  };
}

/* v32.4：社区 / 影音实时广播到达时让「我的主页」缓存失效，
   保证刚发完话题、回帖、音乐立刻切到 #/me 就能看到，不停留在旧快照。 */
if (window.Realtime && typeof Realtime.on === 'function' && !window.__meRtBound) {
  window.__meRtBound = true;
  let _meRtTimer = null;
  Realtime.on('kv', function (ev) {
    if (!ev || (ev.ns !== 'social' && ev.ns !== 'multimedia')) return;
    ME.data = null;
    clearTimeout(_meRtTimer);
    _meRtTimer = setTimeout(function () {
      if (window.App && App.route === 'me' && Net.me && !ME.loading) meLoad();
    }, 350);
  });
}

/* v32.5：旧版教研帖 forum 广播（发帖/回帖/点赞）同样让「我的主页」与社区缓存失效；
   这里只做本地失效与只读刷新，绝不调用 Realtime.send，避免回声写回广播。 */
if (window.Realtime && typeof Realtime.on === 'function' && !window.__meForumRtBound) {
  window.__meForumRtBound = true;
  let _meForumTimer = null;
  Realtime.on('forum', function (ev) {
    if (!ev || !/^(post|reply|like)$/.test(String(ev.act || ''))) return;
    ME.at = 0;
    ME.data = null;
    clearTimeout(_meForumTimer);
    _meForumTimer = setTimeout(function () {
      if (typeof SF !== 'undefined' && SF) SF.loaded = false;
      var after = function () {
        if (window.Discuss && typeof Discuss.refresh === 'function') Discuss.refresh();
        if (window.App && App.route === 'me' && Net.me && !ME.loading && (!ME.data || !ME.at)) meLoad();
      };
      if (window.Social && typeof Social.load === 'function') {
        Social.load(true).catch(function () {}).then(after);
      } else after();
    }, 350);
  });
}
