/* ==========================================================
   views-forum.js · 互动教研社区（论坛）
   板块 → 帖子 → 回帖 → 附件；点赞、置顶、搜索、标签
   数据存 localStorage，附件存 IndexedDB（files.js）
   ========================================================== */

const BOARDS = [
  { k: 'research', n: '教学研讨', d: '课例打磨 · 同课异构 · 问题会诊', tone: 'p', i: 'flask' },
  { k: 'student',  n: '学生作品', d: '观察手账 · 实验记录 · 创意制作', tone: 'a', i: 'star' },
  { k: 'tech',     n: '技术分享', d: '工具技巧 · AI 用法 · 避坑经验', tone: 'g', i: 'gear' },
  { k: 'qa',       n: '答疑互助', d: '器材 · 课堂管理 · 突发问题', tone: 'w', i: 'users' },
  { k: 'notice',   n: '教研通知', d: '公开课 · 集体备课 · 培训安排', tone: '',  i: 'bell' }
];
const boardOf = k => BOARDS.find(b => b.k === k) || BOARDS[0];
const boardTag = (k, small) => {
  const b = boardOf(k);
  return `<span class="bd ${b.tone}${small ? ' sm' : ''}">${esc(b.n)}</span>`;
};

/* 轻量富文本：转义 → 粗体 → 换行。不引入任何外部库。 */
function richText(s){
  return esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/^([一二三四五六七八九十]、[^\n]*)$/gm, '<b class="rt-h">$1</b>')
    .replace(/^(\d+)\.\s/gm, '<span class="num-dot">$1</span> ')
    .replace(/\n/g, '<br>');
}
function plainOf(s, n){
  const t = String(s || '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n) + '…' : t;
}
function avatar(name){
  const c = String(name || '师').slice(-2, -1) || '师';
  const tones = ['', 'a', 'g', 'w'];
  let h = 0; for(const ch of String(name || '')) h = (h + ch.charCodeAt(0)) % tones.length;
  return `<span class="av ${tones[h]}">${esc(c)}</span>`;
}

/* 注意：必须返回同一个对象引用。早期版本每次都 Object.assign 出新对象，
   导致「发帖弹层里选的附件」写在 A 对象上、提交时读的是 B 对象，附件丢失。 */
function forumState(){
  if(!S.forum) S.forum = {};
  const def = { board: 'all', q: '', sort: 'active', post: '', tag: '', attach: [] };
  for(const k in def) if(S.forum[k] === undefined) S.forum[k] = def[k];
  return S.forum;
}

/* ---------- 帖子行 ---------- */
function postRow(p){
  const b = boardOf(p.board);
  const atts = p.attach || [];
  return `<article class="post-row" data-act="forum-open" data-id="${p.id}">
    <div class="pr-bar ${b.tone}"></div>
    <div class="pr-main">
      <div class="pr-top">
        ${p.pinned ? `<span class="pin">置顶</span>` : ''}${boardTag(p.board, true)}
        <h3 class="pr-t">${esc(p.title)}</h3>
      </div>
      <p class="pr-s">${esc(plainOf(p.body, 108))}</p>
      <div class="pr-foot">
        ${avatar(p.author)}<b class="pr-a">${esc(p.author)}</b>
        <span class="pr-r">${esc(p.role || '')}</span>
        <span class="dot">·</span><span>${esc(D.ago(p.at))}</span>
        ${(p.tags || []).slice(0, 3).map(t => `<span class="tg" data-act="forum-tag" data-tag="${esc(t)}">#${esc(t)}</span>`).join('')}
      </div>
    </div>
    <div class="pr-meta">
      <div class="pr-n"><b>${p.replies || 0}</b><span>回复</span></div>
      <div class="pr-n"><b>${p.views || 0}</b><span>浏览</span></div>
      ${atts.length ? `<div class="pr-att">📎 ${atts.length}</div>` : ''}
      <button class="btn xs ghost pr-reply" data-act="forum-reply-open" data-id="${p.id}">回帖</button>
    </div>
  </article>`;
}

/* ---------- 附件区 ---------- */
function attachChips(list, opts){
  if(!list || !list.length) return '';
  return `<div class="atts">${list.map(a => `
    <button class="att" data-act="forum-attach-open" data-id="${a.id}" title="${esc(a.name)}">
      <span class="att-ico">${Attach.iconOf(a.kind)}</span>
      <span class="att-txt"><b>${esc(a.name)}</b><i>${esc(Attach.fmtSize(a.size))}</i></span>
      ${opts && opts.del ? `<span class="att-x" data-act="forum-attach-del" data-id="${a.id}" data-scope="${opts.scope}">×</span>` : ''}
    </button>`).join('')}</div>`;
}

/* ---------- 详情 ---------- */
function forumDetail(p){
  const f = forumState();
  const b = boardOf(p.board);
  const list = Store.all('replies').filter(r => r.postId === p.id)
    .sort((a, c) => (a.at || '') < (c.at || '') ? -1 : 1);
  const liked = (p.likedBy || []).includes('me');

  return `
  <div class="page-head">
    <div>
      <button class="btn sm ghost" data-act="forum-back">← 返回列表</button>
      <h1 class="page-title" style="margin-top:8px">${esc(p.title)}</h1>
      <div class="page-sub">${b.n} · ${esc(p.author)} · ${esc(D.cn(p.at))} · ${p.views || 0} 次浏览</div>
    </div>
    <div class="head-acts">
      <button class="btn sm" data-act="forum-pin" data-id="${p.id}">${p.pinned ? '取消置顶' : '置顶'}</button>
      <button class="btn sm danger" data-act="forum-del" data-id="${p.id}">删除</button>
    </div>
  </div>

  <article class="card post-detail anim-in">
    <div class="pd-head">
      ${avatar(p.author)}
      <div><b>${esc(p.author)}</b><span>${esc(p.role || '')} · ${esc(D.ago(p.at))}</span></div>
      ${boardTag(p.board)}
    </div>
    <div class="pd-body">${richText(p.body)}</div>
    ${attachChips(p.attach)}
    <div class="pd-foot">
      <div class="pd-tags">${(p.tags || []).map(t => `<span class="tg" data-act="forum-tag" data-tag="${esc(t)}">#${esc(t)}</span>`).join('')}</div>
      <button class="like-btn ${liked ? 'on' : ''}" data-act="forum-like" data-id="${p.id}">有用 · ${p.likes || 0}</button>
    </div>
  </article>

  <div class="card anim-in" style="animation-delay:.05s">
    <div class="card-h"><div class="card-t">全部回复 <small>${list.length}</small></div>
      <span class="card-sub">按时间正序 · 建议先看有争议的那几条</span></div>
    ${list.length ? list.map((r, i) => `
      <div class="reply" style="animation-delay:${0.03 * i}s">
        <div class="rp-l">${avatar(r.author)}</div>
        <div class="rp-r">
          <div class="rp-h"><b>${esc(r.author)}</b><span>${esc(r.role || '')}</span><i>${esc(D.ago(r.at))}</i>
            ${i === 0 ? `<span class="rp-first">首复</span>` : ''}</div>
          <div class="rp-b">${richText(r.body)}</div>
          ${attachChips(r.attach)}
          <div class="rp-f">
            <button class="like-sm ${(r.likedBy || []).includes('me') ? 'on' : ''}" data-act="forum-reply-like" data-id="${r.id}">有用 ${r.likes || 0}</button>
            <button class="like-sm" data-act="forum-quote" data-id="${r.id}">引用回复</button>
            <button class="like-sm" data-act="forum-del-reply" data-id="${r.id}">删除</button>
          </div>
        </div>
      </div>`).join('') : emptyBox('还没有回复', '第一条回复往往决定讨论的质量，说具体一点会更好')}
  </div>

  <div class="card anim-in" style="animation-delay:.1s">
    <div class="card-t" style="margin-bottom:10px">写下你的看法</div>
    ${p.locked ? `<div class="banner" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
      <b>该帖已锁定</b>，不再接受新回复，已有内容仍可查看。
      <button class="btn xs" data-act="forum-unlock" data-id="${p.id}">解锁（管理员）</button>
    </div>` : `<div class="reply-box" id="reply-box">
      <textarea id="reply-text" placeholder="可以从这三处入手：你试过什么 · 效果如何 · 还有什么没想通"></textarea>
      <div class="rb-bar">
        <button class="btn sm ghost" data-act="forum-attach-add" data-scope="reply">📎 添加附件</button>
        <span class="rb-hint" id="reply-atts">${(f.attach || []).length ? `已选 ${f.attach.length} 个附件` : '附件存在本机，不对外上传'}</span>
        <button class="btn primary sm" data-act="forum-submit-reply">发表回复</button>
      </div>
      ${attachChips(f.attach, { del: true, scope: 'reply' })}
    </div>`}
    <div class="note" style="margin-top:10px">发言会记录在本机浏览器，不会自动同步给其他老师。要共享给同事，用「导出备份」或把附件另存后发送。</div>
  </div>`;
}

/* ---------- 列表页 ---------- */
Views.forum = () => {
  const f = forumState();
  if(f.post){
    const p = Store.get('posts', f.post);
    if(p) return forumDetail(p);
    f.post = '';
  }
  const all = Store.all('posts').slice();
  const list = all.filter(p => {
    if(f.board !== 'all' && p.board !== f.board) return false;
    if(f.tag && !(p.tags || []).includes(f.tag)) return false;
    if(f.q){
      const q = f.q.toLowerCase();
      const hay = (p.title + ' ' + p.body + ' ' + (p.tags || []).join(' ')).toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });
  const score = p => f.sort === 'new' ? Date.parse(p.at) || 0
    : f.sort === 'hot' ? (p.likes || 0) * 10 + (p.replies || 0) * 5 + (p.views || 0)
    : new Date(p.updatedAt || p.at).getTime() || 0;
  const sorted = list.slice().sort((a, b) => score(b) - score(a));
  const pinned = sorted.filter(p => p.pinned);
  const rest = sorted.filter(p => !p.pinned);

  const weekAgo = D.add(D.ts(), -7);
  const weekReplies = Store.all('replies').filter(r => (r.at || '') >= weekAgo).length;
  const weekPosts = all.filter(p => (p.at || '') >= weekAgo).length;
  const people = new Set(all.map(p => p.author).concat(Store.all('replies').map(r => r.author)));

  return `
  <div class="page-head">
    <div><h1 class="page-title">互动教研</h1>
      <div class="page-sub">课例研讨 · 学生作品 · 技术分享 · 答疑互助，一处留痕、可检索</div></div>
    <div class="head-acts">
      <button class="btn sm ghost" data-act="route" data-route="tech">技术工具箱</button>
      <button class="btn primary" data-act="forum-new">+ 发起讨论</button>
    </div>
  </div>

  <div class="grid g4 keep" style="margin-bottom:14px">
    ${statCard('帖子总数', all.length, '篇')}
    ${statCard('本周新增', weekPosts, '篇')}
    ${statCard('回复互动', Store.all('replies').length, '条')}
    ${statCard('参与教师', people.size, '人')}
  </div>

  <div class="boards">
    ${[{ k: 'all', n: '全部', d: '所有板块', tone: '', i: 'folder' }].concat(BOARDS).map(b => {
      const n = b.k === 'all' ? all.length : all.filter(p => p.board === b.k).length;
      return `<button class="board ${b.tone} ${f.board === b.k ? 'on' : ''}" data-act="forum-board" data-board="${b.k}">
        <span class="bd-ico">${icon(b.i)}</span>
        <span class="bd-txt"><b>${esc(b.n)}<i>${n}</i></b><em>${esc(b.d)}</em></span>
      </button>`;
    }).join('')}
  </div>

  <div class="toolbar" style="margin:0 0 12px">
    <div class="search">${icon('search')}<input placeholder="搜标题、内容、标签…" value="${esc(f.q)}" data-act-change="forum-search"></div>
    <div class="seg">
      ${[['active', '最近回复'], ['new', '最新发布'], ['hot', '最受关注']].map(([k, t]) =>
        `<button class="seg-b ${f.sort === k ? 'on' : ''}" data-act="forum-sort" data-sort="${k}">${t}</button>`).join('')}
    </div>
    ${f.tag ? `<span class="tg on" data-act="forum-tag" data-tag="${esc(f.tag)}">#${esc(f.tag)} ×</span>` : ''}
    <span style="margin-left:auto;font-size:12px;color:var(--muted)">${list.length} 篇</span>
  </div>

  <div class="card tight">
    ${pinned.length ? `<div class="pin-head">${icon('bell')}置顶与通知</div>` + pinned.map(postRow).join('') : ''}
    ${rest.length ? (pinned.length ? `<div class="pin-head" style="margin-top:6px">最新讨论</div>` : '') + rest.map(postRow).join('') : ''}
    ${!list.length ? emptyBox('这个板块还没有帖子', '点右上角「发起讨论」，把最近一节课的困惑写下来') : ''}
  </div>

  <div class="note" style="margin-top:14px">
    这是一个可迁移的教研社区模板：换掉板块名与示例帖，就能直接用于语文、数学等学科组的集体备课；帖子与附件均保存在本机，适合校内公开演示。
  </div>`;
};

/* ---------- 发帖弹层 ---------- */
Actions['forum-new'] = () => {
  const f = forumState();
  f.draftAttach = [];
  openModal(`<div class="modal-head"><h3>发起讨论</h3><button class="x" data-act="close-modal">×</button></div>
    <form id="postform">
      <div class="form-grid">
        <label class="field"><span>板块</span>
          <select name="board">${BOARDS.map(b => `<option value="${b.k}">${esc(b.n)}</option>`).join('')}</select></label>
        <label class="field"><span>标签（用逗号分隔）</span>
          <input name="tags" placeholder="例如：课例, 一年级, 观察"></label>
        <label class="field span2"><span>标题</span>
          <input name="title" required placeholder="一句话说清要讨论什么，例如：低年级观察记录怎么留证据？"></label>
        <label class="field span2"><span>正文</span>
          <textarea name="body" rows="7" required placeholder="建议写清：背景（哪个年级哪节课）· 我试过什么 · 效果如何 · 卡在哪里&#10;支持 **粗体** 和 1. 2. 3. 编号。"></textarea></label>
      </div>
      <div class="attach-inline">
        <button type="button" class="btn sm ghost" data-act="forum-attach-add" data-scope="post">📎 添加附件（图片 / PDF / 视频 / 音频）</button>
        <span class="rb-hint">图片≤8MB，视频/音频≤300MB；存在本机，不上传</span>
      </div>
      <div id="post-atts"></div>
      <div class="modal-foot">
        <button type="button" class="btn" data-act="close-modal">取消</button>
        <button class="btn primary" type="submit">发布</button>
      </div>
    </form>`, true);

  $('#postform').addEventListener('submit', ev => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const title = String(fd.get('title') || '').trim();
    const body = String(fd.get('body') || '').trim();
    if(!title || !body){ toast('标题和正文都要填'); return; }
    const tags = String(fd.get('tags') || '').split(/[,，、\s]+/).filter(Boolean).slice(0, 5);
    const p = Store.add('posts', {
      board: String(fd.get('board') || 'research'), title, body, tags,
      author: Store.db.settings.teacher || '我',
      role: Store.db.settings.role || '教师',
      at: D.ts(), attach: f.draftAttach || [], likes: 0, views: 0,
      pinned: false, replies: 0, likedBy: []
    });
    closeModal();
    S.forum.post = p.id;
    App.render();
    window.scrollTo(0, 0);
    toast('帖子已发布（在“最新讨论”里排第一）· 往下拉可以回帖');
  });
};

/* ---------- 回帖 ---------- */
Actions['forum-submit-reply'] = () => {
  const f = forumState();
  const box = $('#reply-text');
  if(!box) return;
  const body = box.value.trim();
  if(!body){ toast('先写点内容'); box.focus(); return; }
  const p = Store.get('posts', f.post);
  if(!p) return;
  if(p.locked){ toast('该帖已锁定，不再接受新回复'); return; }
  Store.add('replies', {
    postId: p.id, body, attach: f.attach || [],
    author: Store.db.settings.teacher || '我',
    role: Store.db.settings.role || '教师',
    at: D.ts(), likes: 0, likedBy: []
  });
  p.replies = (p.replies || 0) + 1;
  p.updatedAt = D.ts();
  f.attach = [];
  Store.persist();
  App.render();
  const rows = $$('.reply');
  const last = rows[rows.length - 1];
  if(last){
    last.scrollIntoView({ block: 'center' });
    last.classList.add('fresh');
    setTimeout(() => last.classList.remove('fresh'), 2200);
  }
  toast('回复已发布 · 共 ' + (p.replies || 0) + ' 条回复');
};

Actions['forum-quote'] = ds => {
  const r = Store.get('replies', ds.id);
  const box = $('#reply-text');
  if(!r || !box) return;
  box.value = `回复 ${r.author}：${plainOf(r.body, 40)}\n\n`;
  box.focus();
  box.setSelectionRange(box.value.length, box.value.length);
};

/* ---------- 导航与筛选 ---------- */
Actions['forum-open'] = ds => {
  const p = Store.get('posts', ds.id);
  if(!p) return;
  p.views = (p.views || 0) + 1;
  Store.persist();
  forumState().post = ds.id;
  forumState().attach = [];
  App.render();
  window.scrollTo(0, 0);

};
/* 列表里直接点「回帖」：进详情 → 滚到回复框 → 光标已就位 */
Actions['forum-reply-open'] = ds => {
  const p = Store.get('posts', ds.id);
  if(!p) return;
  p.views = (p.views || 0) + 1;
  Store.persist();
  forumState().post = ds.id;
  forumState().attach = [];
  App.render();
  const box = $('#reply-text');
  if(box){
    box.scrollIntoView({ block: 'center' });
    box.focus({ preventScroll: true });
    box.classList.add('pulse');
    setTimeout(() => box.classList.remove('pulse'), 1500);
  }
};
Actions['forum-back'] = () => { forumState().post = ''; forumState().attach = []; App.render(); };
Actions['forum-board'] = ds => { const f = forumState(); f.board = ds.board; f.tag = ''; App.render(); };
Actions['forum-sort'] = ds => { forumState().sort = ds.sort; App.render(); };
Actions['forum-tag'] = ds => {
  const f = forumState();
  f.tag = f.tag === ds.tag ? '' : ds.tag;
  f.post = '';
  App.render();
};

document.addEventListener('change', e => {
  const el = e.target.closest('[data-act-change]');
  if(!el) return;
  if(el.dataset.actChange === 'forum-search'){
    forumState().q = el.value.trim();
    App.render();
    const again = $('[data-act-change="forum-search"]');
    if(again){ again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
  }
});

/* ---------- 点赞 / 置顶 / 删除 ---------- */
Actions['forum-like'] = ds => {
  const p = Store.get('posts', ds.id);
  if(!p) return;
  p.likedBy = p.likedBy || [];
  const i = p.likedBy.indexOf('me');
  if(i > -1){ p.likedBy.splice(i, 1); p.likes = Math.max(0, (p.likes || 0) - 1); }
  else { p.likedBy.push('me'); p.likes = (p.likes || 0) + 1; }
  Store.persist(); App.render();
};
Actions['forum-reply-like'] = ds => {
  const r = Store.get('replies', ds.id);
  if(!r) return;
  r.likedBy = r.likedBy || [];
  const i = r.likedBy.indexOf('me');
  if(i > -1){ r.likedBy.splice(i, 1); r.likes = Math.max(0, (r.likes || 0) - 1); }
  else { r.likedBy.push('me'); r.likes = (r.likes || 0) + 1; }
  Store.persist(); App.render();
};
Actions['forum-pin'] = ds => {
  const p = Store.get('posts', ds.id);
  if(!p) return;
  p.pinned = !p.pinned;
  Store.persist(); App.render();
  toast(p.pinned ? '已置顶' : '已取消置顶');
};
Actions['forum-del'] = ds => {
  if(!confirm('删除这篇帖子及其全部回复？此操作不可恢复。')) return;
  const p = Store.get('posts', ds.id);
  const kill = [];
  ((p && p.attach) || []).forEach(a => kill.push(a.id));
  Store.all('replies').filter(r => r.postId === ds.id).forEach(r => (r.attach || []).forEach(a => kill.push(a.id)));
  kill.forEach(id => { if(Files.supported()) Files.del(id).catch(() => {}); });
  Store.db.replies = Store.all('replies').filter(r => r.postId !== ds.id);
  forumState().post = '';
  Store.remove('posts', ds.id);
  toast('已删除');
};
Actions['forum-del-reply'] = ds => {
  const r = Store.get('replies', ds.id);
  if(!r) return;
  if(!confirm('删除这条回复？')) return;
  (r.attach || []).forEach(a => { if(Files.supported()) Files.del(a.id).catch(() => {}); });
  const p = Store.get('posts', r.postId);
  if(p) p.replies = Math.max(0, (p.replies || 1) - 1);
  Store.remove('replies', ds.id);
  toast('已删除');
};

/* ---------- 附件 ---------- */
Actions['forum-attach-add'] = async ds => {
  const f = forumState();
  const file = await Attach.pick();
  if(!file) return;
  const meta = await Attach.save(file);
  if(!meta) return;
  if(ds.scope === 'post'){
    f.draftAttach = (f.draftAttach || []).concat([meta]);
    const host = $('#post-atts');
    if(host) host.innerHTML = attachChips(f.draftAttach);
  } else {
    f.attach = (f.attach || []).concat([meta]);
    App.render();
  }
  toast('附件已加入（存于本机）');
};
Actions['forum-attach-del'] = ds => {
  const f = forumState();
  const drop = arr => {
    const i = (arr || []).findIndex(a => a.id === ds.id);
    if(i > -1) arr.splice(i, 1);
  };
  if(ds.scope === 'post'){ drop(f.draftAttach); const h = $('#post-atts'); if(h) h.innerHTML = attachChips(f.draftAttach); }
  else { drop(f.attach); App.render(); }
  if(Files.supported()) Files.del(ds.id).catch(() => {});
};
Actions['forum-attach-open'] = ds => {
  const all = [];
  Store.all('posts').forEach(p => (p.attach || []).forEach(a => all.push(a)));
  Store.all('replies').forEach(r => (r.attach || []).forEach(a => all.push(a)));
  (forumState().draftAttach || []).forEach(a => all.push(a));
  (forumState().attach || []).forEach(a => all.push(a));
  const meta = all.find(a => a.id === ds.id);
  if(!meta){ toast('找不到这个附件的记录'); return; }
  Attach.open(meta);
};

/* 帖子详情页里的「解锁」入口（锁帖操作在校务管理批量做） */
Actions['forum-unlock'] = ds => {
  if(!canWrite()) return toast('访客视角只能看');
  const p = Store.get('posts', ds.id);
  if(!p) return;
  Store.update('posts', ds.id, { locked: false });
  toast('已解锁，可以继续回帖');
};
