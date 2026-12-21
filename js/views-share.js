/* ==========================================================
   views-share.js · 各学科资源共享
   三条通道，按「有没有服务器」自动降级：
     ① 链接分享   —— 纯离线可用，把条目编进网址，微信一发对方打开即入库
     ② 共享包     —— 导出一个 .json，科组之间互传、合并
     ③ 校内共享盘 —— 运行 server.py 后，同一网段真实共享文件（附件也传）
   附件本体仍存在各自浏览器的 IndexedDB；链接与共享包只带索引，
   这是静态页面的物理上限，页面上写清楚，不糊弄人。
   ========================================================== */

const SHARE_TYPES = ['课件', '教案', '试卷', '学习单', '习题', '视频', '图片', '观察记录', '模板', '其他'];
const SHARE_GRADES = ['一年级', '二年级', '三年级', '四年级', '五年级', '六年级',
  '七年级', '八年级', '九年级', '通用'];

function shareState(){
  if(!S.share) S.share = {};
  const def = { q: '', subject: '全部', type: '全部', draft: [], incoming: '' };
  for(const k in def) if(S.share[k] === undefined) S.share[k] = def[k];
  return S.share;
}

const subjectNames = () => {
  try { return SUBJECTS.map(s => s.name); } catch(e){ return ['科学', '语文', '数学']; }
};
const shareToneOf = t => ({ '课件': 'k', '教案': 'p', '学习单': 'a', '习题': 't', '视频': 'g',
  '图片': 'j', '观察记录': 'o', '模板': 'w', '其他': 'o' })[t] || 'o';
const shareChar = t => String(t || '其他').slice(0, 1);

/* ---------- base64url 编解码（中文安全，不依赖任何库） ---------- */
function b64enc(obj){
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64dec(code){
  const s = String(code || '').replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '==='.slice((s.length + 3) % 4));
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

/* 分享出去的字段：只要索引，不带附件二进制 */
function shareBrief(s){
  return {
    title: s.title, subject: s.subject, grade: s.grade, type: s.type,
    desc: s.desc || '', link: s.link || '', by: s.by || '', at: s.at || '',
    fileNames: (s.files || []).map(f => f.name)
  };
}

function shareBaseUrl(){
  const href = location.href.split('#')[0];
  return href;
}

function shareUrlOf(items){
  const payload = {
    v: 1, k: 'twb-share',
    by: (Store.db.settings && Store.db.settings.teacher) || '',
    at: D.ts(),
    items: items.map(shareBrief)
  };
  return shareBaseUrl() + '#/share?in=' + b64enc(payload);
}

/* ---------- 附件条（共享库自己的，带远程地址判断） ---------- */
function shareChips(list, del){
  if(!list || !list.length) return '';
  return `<div class="atts">${list.map(a => `
    <button class="att" data-act="share-attach-open" data-id="${esc(a.id)}" title="${esc(a.name)}">
      <span class="att-ico">${Attach.iconOf(a.kind)}</span>
      <span class="att-txt"><b>${esc(a.name)}</b><i>${esc(Attach.fmtSize(a.size))}${a.remote ? ' · 校内盘' : ''}</i></span>
      ${del ? `<span class="att-x" data-act="share-file-del" data-id="${esc(a.id)}">×</span>` : ''}
    </button>`).join('')}</div>`;
}

/* ---------- 校内共享盘（server.py 提供；没有就自动隐藏能力） ---------- */
const BoardApi = {
  _ok: null,
  async ping(){
    if(this._ok !== null) return this._ok;
    if(location.protocol === 'file:'){ this._ok = false; return false; }
    try {
      const r = await fetch('api/share/ping', { cache: 'no-store' });
      const j = await r.json();
      this._ok = !!(r.ok && j && j.ok);
    } catch(e){ this._ok = false; }
    return this._ok;
  },
  async list(){
    const r = await fetch('api/share', { cache: 'no-store' });
    const j = await r.json();
    return (j && j.items) || [];
  },
  async push(items){
    const r = await fetch('api/share', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items })
    });
    const j = await r.json();
    if(!r.ok || !j.ok) throw new Error((j && j.error) || '共享盘写入失败');
    return j;
  },
  async upload(name, blob){
    const r = await fetch('api/share/file?name=' + encodeURIComponent(name), { method: 'POST', body: blob });
    const j = await r.json();
    if(!r.ok || !j.ok) throw new Error((j && j.error) || '附件上传失败');
    return j;                       /* {ok, url, name, size} */
  }
};

/* ---------- 页面 ---------- */
Views.share = () => {
  const st = shareState();
  const all = Store.all('shares').slice().sort((a, b) => ((b.at || '') < (a.at || '') ? -1 : 1));
  const subs = subjectNames();

  const list = all.filter(s => {
    if(st.subject !== '全部' && s.subject !== st.subject) return false;
    if(st.type !== '全部' && s.type !== st.type) return false;
    if(st.q){
      const q = st.q.toLowerCase();
      const hay = [s.title, s.desc, s.grade, s.subject, (s.tags || []).join(' ')].join(' ').toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });

  const fileCount = all.reduce((n, s) => n + (s.files || []).length, 0);
  const bytes = all.reduce((n, s) => n + (s.files || []).reduce((m, f) => m + (Number(f.size) || 0), 0), 0);
  const coverSubs = new Set(all.map(s => s.subject).filter(Boolean));
  const subCount = {};
  all.forEach(s => { if(s.subject) subCount[s.subject] = (subCount[s.subject] || 0) + 1; });

  const html = `
  <div class="page-head">
    <div><h1 class="page-title">资源共享</h1>
      <div class="page-sub">14 个学科一个库：链接一发同事就能收，接了校内服务还能直接共享文件</div></div>
    <div class="head-acts">
      <button class="btn sm ghost" data-act="share-export">导出共享包</button>
      <button class="btn sm ghost" data-act="share-import">导入共享包</button>
      <button class="btn primary" data-act="share-add">＋ 上传资源</button>
    </div>
  </div>

  <div class="grid g4 keep" style="margin-bottom:14px">
    ${statCard('共享资源', all.length, '条')}
    ${statCard('覆盖学科', coverSubs.size, '个')}
    ${statCard('附件文件', fileCount, '个')}
    ${statCard('本机占用', (bytes / 1024 / 1024).toFixed(1), 'MB')}
  </div>

  <div class="grid g3 keep" style="margin-bottom:14px">
    <div class="chan">
      <div class="chan-h"><b>① 链接分享</b><span class="chan-b ok">离线可用</span></div>
      <p>把资源编进网址，微信发给同事，对方打开就提示「收到 N 条共享资源」，一键入库。不需要任何服务器。</p>
      <button class="btn sm block" data-act="share-batch">打包本页 ${list.length} 条成链接</button>
    </div>
    <div class="chan">
      <div class="chan-h"><b>② 共享包</b><span class="chan-b">科组互传</span></div>
      <p>导出一个 .json 文件，发到教研群；同事导入后自动合并、按条目去重。适合整学期资源打包交接。</p>
      <div style="display:flex;gap:8px">
        <button class="btn sm ghost" style="flex:1" data-act="share-export">导出</button>
        <button class="btn sm ghost" style="flex:1" data-act="share-import">导入</button>
      </div>
    </div>
    <div class="chan" id="chan-board">
      <div class="chan-h"><b>③ 校内共享盘</b><span class="chan-b" id="board-badge">检测中…</span></div>
      <p id="board-desc">运行 start.bat 后在同一个 Wi-Fi/内网访问，附件可以真的传到这台电脑上，同组老师都能下载。</p>
      <div style="display:flex;gap:8px">
        <button class="btn sm ghost" style="flex:1" data-act="share-push">发布到共享盘</button>
        <button class="btn sm ghost" style="flex:1" data-act="share-pull">从共享盘拉取</button>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="toolbar" style="margin-bottom:10px">
      <div class="search">${icon('search')}<input placeholder="搜标题、说明、年级…" value="${esc(st.q)}" data-act-change="share-search"></div>
      <span style="margin-left:auto;font-size:12px;color:var(--muted)">${list.length} / ${all.length} 条</span>
    </div>
    <div class="chips" style="margin-bottom:10px">
      ${['全部'].concat(subs).map(s => `<button class="chip ${st.subject === s ? 'on' : ''}" data-act="share-subject" data-s="${esc(s)}">${esc(s)}${subCount[s] ? `<i>${subCount[s]}</i>` : ''}</button>`).join('')}
    </div>
    <div class="chips" style="margin-bottom:12px">
      ${['全部'].concat(SHARE_TYPES).map(t => `<button class="chip sm ${st.type === t ? 'on' : ''}" data-act="share-type" data-t="${esc(t)}">${esc(t)}</button>`).join('')}
    </div>

    ${list.length ? list.map(s => `
      <div class="sh">
        <div class="sh-ic ${shareToneOf(s.type)}">${shareChar(s.type)}</div>
        <div class="sh-main">
          <div class="sh-t">${esc(s.title)}</div>
          <div class="sh-s">
            ${tag(s.subject || '通用', 'p')}${tag(s.grade || '通用', 'a')}${tag(s.type || '其他')}
            <span>${esc(s.by || '')} · ${esc(D.md(s.at))}</span>
          </div>
          ${s.desc ? `<div class="sh-d">${esc(s.desc)}</div>` : ''}
          ${shareChips(s.files)}
          ${(s.fileNames || []).length && !(s.files || []).length
            ? `<div class="sh-warn">附件 ${s.fileNames.length} 个随共享传来，但文件本体需另发（${esc(s.fileNames.slice(0, 2).join('、'))}${s.fileNames.length > 2 ? '…' : ''}）</div>` : ''}
        </div>
        <div class="sh-acts">
          ${s.link ? `<a class="btn xs" href="${esc(s.link)}" target="_blank" rel="noopener">打开</a>` : ''}
          <button class="btn xs ghost" data-act="share-copy" data-id="${s.id}">分享</button>
          <button class="btn xs ghost" data-act="share-edit" data-id="${s.id}">编辑</button>
        </div>
      </div>`).join('') : emptyBox('这个筛选下还没有资源', '点「上传资源」，或换一个学科看看')}
  </div>

  <div class="note" style="margin-top:14px">
    链接与共享包只带「标题 / 学科 / 说明 / 外链 / 附件名」，不带文件本体——这是纯静态页面的物理上限。
    要让附件真的在老师之间流转，用 ③ 校内共享盘：在办公室任意一台电脑双击 start.bat，
    同一网段的老师访问打印出来的地址，附件即上传到那台电脑的 share_files 目录。
    要跨校、随时随地访问，需要一台真正的服务器与对象存储，这套模板留了接口，但没有伪装成已有功能。
  </div>`;
  setTimeout(shareBoot, 0);
  return html;
};

/* 进入页面后：1) 探测共享盘  2) 检测链接里带的分享 */
function shareBoot(){
  const st = shareState();
  BoardApi.ping().then(ok => {
    const badge = $('#board-badge');
    const desc = $('#board-desc');
    if(!badge) return;
    if(ok){
      badge.className = 'chan-b ok'; badge.textContent = '已连接';
      if(desc) desc.textContent = '这台机器上的服务已经跑起来，附件会真实落在 share_files 目录，同网段老师都能下载。';
    } else {
      badge.className = 'chan-b off'; badge.textContent = '未连接';
      if(desc) desc.textContent = '当前是纯静态打开（file:// 或在线托管），共享盘不可用。双击 start.bat 后用打印出的局域网地址访问即可启用。';
    }
  });
  const m = String(location.hash || '').match(/[?&]in=([A-Za-z0-9_-]+)/);
  if(m && st.incoming !== m[1]){
    st.incoming = m[1];
    setTimeout(() => showIncoming(m[1]), 60);
  }
}

/* ---------- 收到分享：确认入库 ---------- */
function showIncoming(code){
  let payload = null;
  try { payload = b64dec(code); } catch(e){ toast('分享链接已损坏，可能复制不完整'); return; }
  if(!payload || payload.k !== 'twb-share' || !Array.isArray(payload.items)){
    toast('这不是本系统的分享链接'); return;
  }
  const items = payload.items;
  const rows = items.map(it => `<div class="inc-row">
      <span class="inc-ic">${shareChar(it.type)}</span>
      <span class="inc-main"><b>${esc(it.title)}</b>
        <i>${esc(it.subject || '通用')} · ${esc(it.grade || '通用')} · ${esc(it.type || '其他')}${(it.fileNames || []).length ? ` · 附件 ${it.fileNames.length} 个` : ''}</i></span>
    </div>`).join('');
  openModal(`<div class="modal-head"><h3>收到 ${items.length} 条共享资源</h3><button class="x" data-act="close-modal">×</button></div>
    <div class="stack">
      <div class="note">来自 <b>${esc(payload.by || '同事')}</b>（${esc(D.cn(payload.at) || '')}）。导入后会加进你的资源库，已存在的不会重复添加。</div>
      ${rows}
    </div>
    <div class="modal-foot">
      <button class="btn" data-act="close-modal">先不要</button>
      <button class="btn primary" data-act="share-import-confirm" data-code="${esc(code)}">全部导入</button>
    </div>`, true);
}

function applyShared(items){
  const db = Store.db;
  if(!Array.isArray(db.shares)) db.shares = [];
  let add = 0, skip = 0;
  items.forEach(it => {
    if(!it || !it.title){ return; }
    const same = db.shares.some(x => x.title === it.title && x.subject === it.subject && (x.by || '') === (it.by || ''));
    if(same){ skip++; return; }
    db.shares.push({
      id: uid(), title: it.title, subject: it.subject || '通用', grade: it.grade || '通用',
      type: it.type || '其他', desc: it.desc || '', link: it.link || '',
      files: [], fileNames: it.fileNames || [], by: it.by || '', at: it.at || D.ts(),
      receivedAt: D.ts()
    });
    add++;
  });
  Store.persist();
  return { add, skip };
}

/* ---------- 动作：筛选 ---------- */
Actions['share-subject'] = ds => { shareState().subject = ds.s; App.render(); };
Actions['share-type'] = ds => { shareState().type = ds.t; App.render(); };
document.addEventListener('change', e => {
  const el = e.target.closest('[data-act-change="share-search"]');
  if(!el) return;
  shareState().q = el.value.trim();
  App.render();
  const again = $('[data-act-change="share-search"]');
  if(again){ again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
});

/* ---------- 动作：增删改 ---------- */
function shareFields(){
  return [
    { k: 'title', label: '资源名称', req: true, span: true, ph: '例如：二年级《磁铁的两极》课件与实验单' },
    { k: 'subject', label: '学科', type: 'select', options: subjectNames() },
    { k: 'grade', label: '适用年级', type: 'select', options: SHARE_GRADES },
    { k: 'type', label: '类型', type: 'select', options: SHARE_TYPES },
    { k: 'tags', label: '标签（逗号分隔）', ph: '单元, 公开课' },
    { k: 'link', label: '外链地址（网盘 / 平台）', span: true, ph: 'https://… 没有可留空' },
    { k: 'desc', label: '说明', type: 'textarea', span: true, ph: '一句话说清：给谁用、怎么用、注意什么' }
  ];
}

Actions['share-add'] = () => {
  shareState().draft = [];
  formModal({
    title: '上传资源', wide: true,
    fields: shareFields(),
    values: { subject: (Store.db.settings && Store.db.settings.subject) || '科学', grade: '二年级', type: '课件' },
    submitText: '加入共享库',
    extra: `<div class="attach-inline">
        <button type="button" class="btn sm ghost" data-act="share-file-pick">📎 选择附件（图片 / PDF / 视频 / 音频 / 表格）</button>
        <span class="rb-hint">图片≤8MB、视频≤300MB；存本机不上传</span>
      </div><div id="sh-draft"></div>`,
    onSave: v => {
      const st = shareState();
      Store.add('shares', {
        title: v.title, subject: v.subject, grade: v.grade, type: v.type,
        desc: v.desc, link: v.link,
        tags: String(v.tags || '').split(/[,，、\s]+/).filter(Boolean).slice(0, 5),
        files: st.draft || [], by: (Store.db.settings && Store.db.settings.teacher) || '我',
        at: D.ts()
      });
      st.draft = [];
      toast('已加入共享库');
    }
  });
};

Actions['share-edit'] = ds => {
  const s = Store.get('shares', ds.id);
  if(!s) return;
  shareState().draft = (s.files || []).slice();
  formModal({
    title: '编辑资源', wide: true,
    fields: shareFields(),
    values: s,
    extra: `<div class="attach-inline">
        <button type="button" class="btn sm ghost" data-act="share-file-pick">📎 添加附件</button>
      </div><div id="sh-draft">${shareChips(shareState().draft, true)}</div>
      <button type="button" class="btn sm danger" style="margin-top:10px" data-act="share-del" data-id="${s.id}">删除这条资源</button>`,
    onSave: v => {
      Store.update('shares', s.id, Object.assign({}, v, {
        tags: String(v.tags || '').split(/[,，、\s]+/).filter(Boolean).slice(0, 5),
        files: shareState().draft || []
      }));
      toast('已保存');
    }
  });
};

Actions['share-del'] = ds => {
  const s = Store.get('shares', ds.id);
  if(!s) return;
  if(!confirmDo('删除这条共享资源？（本机附件也会移除，已发出去的链接不受影响）')) return;
  (s.files || []).forEach(f => { if(!f.remote && Files.supported()) Files.del(f.id).catch(() => {}); });
  closeModal();
  Store.remove('shares', ds.id);
  toast('已删除');
};

/* ---------- 动作：附件 ---------- */
Actions['share-file-pick'] = async () => {
  const st = shareState();
  const f = await Attach.pick();
  if(!f) return;
  const meta = await Attach.save(f);
  if(!meta) return;
  st.draft = (st.draft || []).concat([meta]);
  const host = $('#sh-draft');
  if(host) host.innerHTML = shareChips(st.draft, true);
  toast('附件已加入（存于本机）');
};
Actions['share-file-del'] = ds => {
  const st = shareState();
  const i = (st.draft || []).findIndex(a => a.id === ds.id);
  if(i > -1) st.draft.splice(i, 1);
  const host = $('#sh-draft');
  if(host) host.innerHTML = shareChips(st.draft, true);
  if(!ds.remote && Files.supported()) Files.del(ds.id).catch(() => {});
};
Actions['share-attach-open'] = ds => {
  const all = [];
  Store.all('shares').forEach(s => (s.files || []).forEach(f => all.push(f)));
  (shareState().draft || []).forEach(f => all.push(f));
  const meta = all.find(a => a.id === ds.id);
  if(!meta){ toast('找不到附件记录'); return; }
  if(meta.remote && meta.url){ window.open(meta.url, '_blank'); return; }
  Attach.open(meta);
};

/* ---------- 动作：分享链接 ---------- */
function copyText(text){
  const done = () => toast('链接已复制，微信粘贴发送即可');
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done).catch(() => fallback());
  } else fallback();
  function fallback(){
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch(e){ toast('复制失败，请手动选中链接'); }
    ta.remove();
  }
}

function showLinkModal(items){
  const url = shareUrlOf(items);
  const isFile = location.protocol === 'file:';
  openModal(`<div class="modal-head"><h3>分享 ${items.length} 条资源</h3><button class="x" data-act="close-modal">×</button></div>
    <div class="stack">
      <div class="note">把下面的链接发到微信/钉钉，同事打开后会出现「收到 N 条资源」，一键入库。不用装东西、不用登录。</div>
      <textarea class="link-box" id="sh-link" rows="4" readonly>${esc(url)}</textarea>
      <div style="font-size:11.5px;color:var(--muted)">链接长度 ${url.length} 字符 · 只含标题与说明，不含附件本体</div>
      ${isFile ? `<div class="sh-warn">你现在是双击本地文件打开的（file://），这样生成的链接在别人电脑上打不开。
        要用链接分享，请改用在线地址或 start.bat 打印的局域网地址再生成一次。</div>` : ''}
    </div>
    <div class="modal-foot">
      <button class="btn" data-act="close-modal">关闭</button>
      <button class="btn primary" data-act="share-copy-link" data-url="${esc(url)}">复制链接</button>
    </div>`, true);
}

Actions['share-copy'] = ds => {
  const s = Store.get('shares', ds.id);
  if(!s) return;
  showLinkModal([s]);
};
Actions['share-copy-link'] = ds => copyText(ds.url);

Actions['share-batch'] = () => {
  const st = shareState();
  const list = Store.all('shares').filter(s => {
    if(st.subject !== '全部' && s.subject !== st.subject) return false;
    if(st.type !== '全部' && s.type !== st.type) return false;
    return true;
  });
  if(!list.length){ toast('当前筛选下没有资源'); return; }
  const take = list.slice(0, 8);
  showLinkModal(take);
  if(list.length > 8) toast(`一次最多打包 8 条，已取最近 ${take.length} 条；整批请用「导出共享包」`);
};

/* ---------- 动作：共享包 ---------- */
Actions['share-export'] = () => {
  const items = Store.all('shares');
  if(!items.length){ toast('还没有资源可导出'); return; }
  const pack = {
    k: 'twb-share-pack', v: 1,
    by: (Store.db.settings && Store.db.settings.teacher) || '',
    at: D.ts(), school: (Store.db.settings && Store.db.settings.school) || '',
    items: items.map(shareBrief)
  };
  const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `共享包_${(Store.db.settings && Store.db.settings.teacher) || '教师'}_${D.ts()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  toast(`已导出 ${items.length} 条（不含附件本体）`);
};

Actions['share-import'] = () => {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.addEventListener('change', () => {
    const f = inp.files && inp.files[0];
    inp.remove();
    if(!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      let pack = null;
      try { pack = JSON.parse(String(rd.result)); } catch(e){ toast('这不是有效的共享包'); return; }
      if(!pack || pack.k !== 'twb-share-pack' || !Array.isArray(pack.items)){ toast('这不是本系统导出的共享包'); return; }
      const r = applyShared(pack.items);
      App.render();
      toast(`导入完成：新增 ${r.add} 条${r.skip ? `，跳过重复 ${r.skip} 条` : ''}`);
    };
    rd.readAsText(f);
  });
  inp.click();
};

Actions['share-import-confirm'] = ds => {
  let payload;
  try { payload = b64dec(ds.code); } catch(e){ toast('链接已损坏'); return; }
  const r = applyShared(payload.items || []);
  closeModal();
  try { history.replaceState(null, '', location.pathname + location.search + '#/share'); } catch(e){}
  shareState().incoming = '';
  App.render();
  toast(`已导入 ${r.add} 条${r.skip ? `，跳过重复 ${r.skip} 条` : ''}`);
};

/* ---------- 动作：校内共享盘 ---------- */
Actions['share-push'] = async () => {
  const items = Store.all('shares');
  if(!items.length){ toast('还没有资源可发布'); return; }
  const ok = await BoardApi.ping();
  if(!ok){ toast('共享盘未连接：先双击 start.bat，用局域网地址打开再试'); return; }
  toast('正在发布…');
  try {
    const payload = [];
    for(const s of items){
      const files = [];
      for(const f of (s.files || [])){
        if(f.remote && f.url){ files.push(f); continue; }
        if(!Files.supported()) continue;
        /* 单个附件读不出来（被清理、换浏览器）不应拖垮整条资源 */
        try {
          const rec = await Files.get(f.id);
          if(!rec || !rec.blob) continue;
          const up = await BoardApi.upload(f.name, rec.blob);
          files.push({ id: f.id, name: f.name, size: f.size, kind: f.kind, remote: true, url: up.url });
        } catch(e){ /* 跳过这个附件，索引照发 */ }
      }
      payload.push(Object.assign(shareBrief(s), { id: s.id, files }));
    }
    const r = await BoardApi.push(payload);
    toast(`已发布 ${payload.length} 条到共享盘${r && r.total ? `（盘上共 ${r.total} 条）` : ''}`);
  } catch(e){
    toast('发布失败：' + e.message);
  }
};

Actions['share-pull'] = async () => {
  const ok = await BoardApi.ping();
  if(!ok){ toast('共享盘未连接：先双击 start.bat，用局域网地址打开再试'); return; }
  try {
    const items = await BoardApi.list();
    if(!items.length){ toast('共享盘上还没有资源'); return; }
    const db = Store.db;
    if(!Array.isArray(db.shares)) db.shares = [];
    let add = 0, skip = 0;
    items.forEach(it => {
      const same = db.shares.some(x => x.id === it.id || (x.title === it.title && x.subject === it.subject));
      if(same){ skip++; return; }
      db.shares.push({
        id: it.id || uid(), title: it.title, subject: it.subject || '通用', grade: it.grade || '通用',
        type: it.type || '其他', desc: it.desc || '', link: it.link || '',
        files: it.files || [], fileNames: it.fileNames || [],
        by: it.by || '', at: it.at || D.ts(), receivedAt: D.ts()
      });
      add++;
    });
    Store.persist(); App.render();
    toast(`从共享盘拉取：新增 ${add} 条${skip ? `，跳过 ${skip} 条` : ''}`);
  } catch(e){
    toast('拉取失败：' + e.message);
  }
};
