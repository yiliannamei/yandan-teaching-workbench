/* ==========================================================
   views-admin.js · 校务管理
   一句话定位：一个人也能像有一个后台 —— 内容治理、回收站、审计、数据字典、角色。
   ========================================================== */

function adminTab(){ return (S.tab.admin || 'posts'); }

/* ---------- 顶部概览 ---------- */
function adminKpis(){
  const ov = storageOverview();
  return `
  <div class="grid g4" style="margin-bottom:14px">
    ${statCard('数据表', ov.cols, '张')}
    ${statCard('记录总数', ov.total, '条')}
    ${statCard('本地占用', ov.kb, 'KB')}
    ${statCard('审计条目', Audit.count(), '条')}
  </div>`;
}

/* ---------- 内容治理 ---------- */
function adminPosts(){
  const board = S.adminBoard || 'all';
  const posts = Store.all('posts').slice().sort((a, b) => (b.at || '') < (a.at || '') ? -1 : 1);
  const list = board === 'all' ? posts : posts.filter(p => p.board === board);
  const sel = S.sel || {};
  const selCount = Object.keys(sel).filter(k => sel[k] && k.startsWith('p.')).length;
  const boards = [...new Set(posts.map(p => p.board))];

  return `
  <div class="card">
    <div class="card-h">
      <div class="card-t">帖子治理 <small>共 ${posts.length} 帖，当前显示 ${list.length}</small></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn xs ${board === 'all' ? 'primary' : ''}" data-act="admin-board" data-board="all">全部</button>
        ${boards.map(b => `<button class="btn xs ${board === b ? 'primary' : ''}" data-act="admin-board" data-board="${esc(b)}">${esc((typeof boardOf === 'function' ? boardOf(b).n : b))}</button>`).join('')}
      </div>
    </div>
    ${selCount ? `<div class="banner" style="margin-bottom:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      已选 <b>${selCount}</b> 条
      <button class="btn xs" data-act="admin-bulk" data-op="pin">批量置顶</button>
      <button class="btn xs" data-act="admin-bulk" data-op="unpin">取消置顶</button>
      <button class="btn xs" data-act="admin-bulk" data-op="lock">批量锁帖</button>
      <button class="btn xs" data-act="admin-bulk" data-op="unlock">解锁</button>
      <button class="btn xs danger" data-act="admin-bulk" data-op="del">批量删除</button>
    </div>` : ''}
    <div style="overflow-x:auto">
      <table class="adm-tb">
        <thead><tr>
          <th style="width:34px"><input type="checkbox" data-act="admin-sel-all"></th>
          <th>标题</th><th style="width:90px">板块</th><th style="width:80px">作者</th>
          <th style="width:70px">回复</th><th style="width:64px">浏览</th><th style="width:88px">状态</th><th style="width:150px">操作</th>
        </tr></thead>
        <tbody>
        ${list.map(p => `<tr>
          <td><input type="checkbox" data-act="admin-sel" data-id="p.${p.id}" ${sel['p.' + p.id] ? 'checked' : ''}></td>
          <td><div class="adm-tt">${esc(p.title)}</div><div class="adm-sub">${esc(D.md(p.at))}</div></td>
          <td>${esc((typeof boardOf === 'function' ? boardOf(p.board).n : p.board))}</td>
          <td>${esc(p.author)}</td>
          <td>${p.replies || 0}</td>
          <td>${p.views || 0}</td>
          <td>${p.pinned ? tag('置顶', 'g') : ''}${p.locked ? tag('已锁', 'w') : ''}${!p.pinned && !p.locked ? '<span class="adm-dim">正常</span>' : ''}</td>
          <td style="white-space:nowrap">
            <button class="btn xs ghost" data-act="admin-post" data-op="pin" data-id="${p.id}">${p.pinned ? '取消顶' : '置顶'}</button>
            <button class="btn xs ghost" data-act="admin-post" data-op="lock" data-id="${p.id}">${p.locked ? '解锁' : '锁帖'}</button>
            <button class="btn xs ghost" data-act="admin-post" data-op="del" data-id="${p.id}">删</button>
          </td>
        </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <div class="note" style="margin-top:10px">删除是软删除：先进回收站，7 天内可恢复。锁帖后该帖不能再回帖，已有回复保留。</div>
  </div>`;
}

/* ---------- 回收站 ---------- */
function adminTrash(){
  const list = Trash.all();
  return `
  <div class="card">
    <div class="card-h"><div class="card-t">回收站 <small>${list.length} 条 · 保留 7 天</small></div>
      ${list.length ? `<button class="btn xs danger" data-act="admin-trash-empty">清空回收站</button>` : ''}</div>
    ${list.length ? `<table class="adm-tb">
      <thead><tr><th>类型</th><th>内容</th><th style="width:140px">删除时间</th><th style="width:120px">操作</th></tr></thead>
      <tbody>${list.map(t => `<tr>
        <td>${esc(COLL_CN[t.coll] || t.coll)}</td>
        <td class="adm-tt">${esc(Trash.labelOf(t.item) || t.item.id)}</td>
        <td class="adm-sub">${esc(D.md(String(t.at).slice(0, 10)))}</td>
        <td>
          <button class="btn xs" data-act="admin-restore" data-id="${t.id}">恢复</button>
          <button class="btn xs ghost" data-act="admin-purge" data-id="${t.id}">彻底删</button>
        </td>
      </tr>`).join('')}</tbody>
    </table>` : emptyBox('回收站是空的')}
  </div>`;
}

/* ---------- 审计日志 ---------- */
function adminAudit(){
  const list = Audit.all().slice(0, 60);
  const actTone = a => a === '删除' ? 'd' : a === '新增' ? 'g' : a === '恢复' ? '' : 'w';
  return `
  <div class="card">
    <div class="card-h"><div class="card-t">操作审计 <small>最近 ${list.length} 条 / 上限 ${Audit.CAP}</small></div>
      ${list.length ? `<button class="btn xs ghost" data-act="admin-audit-clear">清空</button>` : ''}</div>
    ${list.length ? `<table class="adm-tb">
      <thead><tr><th style="width:130px">时间</th><th style="width:70px">动作</th><th style="width:90px">对象</th><th>内容</th><th style="width:70px">操作人</th></tr></thead>
      <tbody>${list.map(a => `<tr>
        <td class="adm-sub">${esc(String(a.at).replace('T', ' ').slice(5, 16))}</td>
        <td>${tag(a.action, actTone(a.action))}</td>
        <td>${esc(COLL_CN[a.coll] || a.coll)}</td>
        <td class="adm-tt">${esc(a.label || '—')}</td>
        <td class="adm-sub">${esc(a.who || '')}</td>
      </tr>`).join('')}</tbody>
    </table>` : emptyBox('还没有操作记录。改一次数据、发一个帖，这里就会有痕迹')}
    <div class="note" style="margin-top:10px">审计日志只记「谁在什么时候动了哪条数据」，不记内容全文，够追溯、不臃肿。</div>
  </div>`;
}

/* ---------- 数据字典 ---------- */
function adminDict(){
  const coll = S.dictColl || 'posts';
  const keys = Object.keys(COLL_CN).filter(k => Array.isArray(Store.db[k]));
  const d = dictOf(coll);
  return `
  <div class="card">
    <div class="card-h">
      <div class="card-t">数据字典 <small>字段从真实记录自动反推，不是手写文档</small></div>
      <select data-act="admin-dict-pick" style="max-width:200px">
        ${keys.map(k => `<option value="${k}" ${k === coll ? 'selected' : ''}>${esc(COLL_CN[k])}（${Store.all(k).length}）</option>`).join('')}
      </select>
    </div>
    <div style="font-size:12.5px;color:var(--muted);margin-bottom:8px">
      表 <b>${esc(coll)}</b> · ${esc(COLL_CN[coll])} · ${d.rows} 条记录 · ${d.fields.length} 个字段
    </div>
    ${d.fields.length ? `<table class="adm-tb">
      <thead><tr><th style="width:150px">字段</th><th style="width:100px">类型</th><th style="width:170px">非空率</th><th>样例值</th></tr></thead>
      <tbody>${d.fields.map(f => `<tr>
        <td><code>${esc(f.k)}</code></td>
        <td class="adm-sub">${esc(f.type)}</td>
        <td><div style="display:flex;align-items:center;gap:8px">
          <span style="flex:1;min-width:60px">${progLine(f.fill)}</span>
          <span class="adm-sub" style="width:38px;text-align:right">${f.fill}%</span></div></td>
        <td class="adm-sub" style="max-width:430px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"
            title="${esc(f.samples.join(' · '))}">${esc(f.samples.join(' · ') || '—')}</td>
      </tr>`).join('')}</tbody>
    </table>` : emptyBox('这张表还没有数据，字段要等第一条记录出现才能反推')}
  </div>`;
}

/* ---------- 角色与权限 ---------- */
function adminRole(){
  const cur = currentRole();
  return `
  <div class="card">
    <div class="card-h"><div class="card-t">角色与权限 <small>当前：${esc(ROLES[cur].n)}</small></div></div>
    <div class="grid g3">
      ${Object.entries(ROLES).map(([k, r]) => `
        <div class="role-card ${k === cur ? 'on' : ''}" data-act="admin-role" data-role="${k}">
          <div class="role-n">${esc(r.n)} ${k === cur ? tag('当前', 'g') : ''}</div>
          <div class="role-d">${esc(r.d)}</div>
          <div class="role-go">${k === cur ? '正在使用' : '切换到此视角 →'}</div>
        </div>`).join('')}
    </div>
    <div class="note" style="margin-top:12px">
      访客视角下，全站所有「新建 / 编辑 / 删除 / 导入」入口会自动隐藏，只剩浏览与搜索 ——
      给校长、外校老师演示时切一下，比口头解释"权限分级"直观得多。
    </div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">权限矩阵</div></div>
    <table class="adm-tb">
      <thead><tr><th>能力</th><th style="width:110px">管理员</th><th style="width:110px">教师</th><th style="width:110px">访客</th></tr></thead>
      <tbody>
      ${[
        ['浏览全部页面', 1, 1, 1], ['发帖 / 回帖', 1, 1, 0], ['记教学数据（作业、实验、素养）', 1, 1, 0],
        ['编辑已有记录', 1, 1, 0], ['删除内容', 1, 0, 0], ['置顶 / 锁帖', 1, 0, 0],
        ['校务管理与审计日志', 1, 0, 0], ['导出备份 / 导入还原', 1, 0, 0]
      ].map(r => `<tr><td>${esc(r[0])}</td>${r.slice(1).map(v => `<td>${v ? '<span class="yn y">✓</span>' : '<span class="yn n">—</span>'}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
    <div class="note" style="margin-top:10px">
      说明：这是<b>界面级</b>权限演示，用于说清角色差异；本机数据没有加密，所以不构成真正的安全边界 ——
      真要多人共用一台机器，需要接后端账号体系。
    </div>
  </div>`;
}

/* v6.1 服务器磁盘与维护：真实字节，不估算；只有管理员能看 */
const MS = { s: null, b: null, loading: false, ov: null, browseNs: '', browseData: null };

function _mbTxt(n){
  n = Number(n) || 0;
  if(n >= 1073741824) return (n / 1073741824).toFixed(1) + ' GB';
  if(n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
  if(n >= 1024) return Math.round(n / 1024) + ' KB';
  return n + ' B';
}

async function maintLoad(){
  if(MS.loading) return;
  MS.loading = true;
  try{
    const [a, b, o] = await Promise.all([Net.req('admin/storage'), Net.req('admin/backups'), Net.req('admin/overview')]);
    if(a.ok) MS.s = a.storage;
    if(b.ok) MS.b = b.backups;
    if(o.ok) MS.ov = o.overview;
  }catch(e){}
  MS.loading = false;
  App.render();
}

function maintServerCard(){
  if(!(window.Net && Net.mode === 'server' && Net.isAdmin())) return '';
  const s = MS.s;
  if(!s) return `<div class="card"><div class="card-h"><div class="card-t">服务器磁盘与自动备份</div></div>
    <div class="ex-lock" data-maint-boot>正在读取服务器容量…</div></div>`;
  const b = MS.b || { auto: [], keep: 14, hours: 6 };
  const top = (s.top || []).slice(0, 5);
  const usedPct = s.diskTotal ? Math.round((1 - s.diskFree / s.diskTotal) * 100) : 0;
  const dbLv = s.dbBytes > s.limits.dbDanger ? 'danger' : (s.dbBytes > s.limits.dbWarn ? 'warn' : 'ok');
  return `<div class="card">
    <div class="card-h"><div class="card-t">服务器磁盘与自动备份 <small>v${esc(s.ver)} · 数据结构第 ${s.schemaVer} 版</small></div>
      <button class="btn xs ghost" data-act="mt-refresh">刷新</button></div>
    <div class="ms-kpi">
      <div class="ms-k"><span>数据库</span><b class="${dbLv}">${_mbTxt(s.dbBytes)}</b><i>WAL ${_mbTxt(s.walBytes)}</i></div>
      <div class="ms-k"><span>附件文件</span><b>${_mbTxt(s.shareBytes)}</b><i>${s.shareFiles} 个</i></div>
      <div class="ms-k"><span>自动备份</span><b>${_mbTxt(s.autoBytes)}</b><i>${s.autoFiles} 份 / 保留 ${b.keep}</i></div>
      <div class="ms-k"><span>磁盘剩余</span><b class="${s.diskFree < s.limits.diskReserve ? 'danger' : ''}">${_mbTxt(s.diskFree)}</b><i>已用 ${usedPct}%</i></div>
    </div>
    <p class="ms-p">上次自动备份：<b>${s.autoBackupAt ? esc(s.autoBackupAt.replace('T', ' ').slice(0, 16)) : '尚未执行（服务启动 90 秒后首次）'}</b>
      · 每 ${b.hours || 6} 小时一次，保留 ${b.keep || 14} 份
      ${s.attachUntracked > 0 ? ` · 另有 ${_mbTxt(s.attachUntracked)} 历史附件未纳入台账` : ''}
      ${s.retentionAt ? ` · 上次清理 ${esc(s.retentionAt.replace('T', ' ').slice(0, 16))}` : ''}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
      <button class="btn sm primary" data-act="mt-op" data-op="backup">立即备份</button>
      <button class="btn sm" data-act="mt-op" data-op="retention">清理过期日志</button>
      <button class="btn sm" data-act="mt-op" data-op="optimize">优化索引</button>
      <button class="btn sm ghost" data-act="mt-op" data-op="vacuum">压缩库文件</button>
    </div>
    <div class="note" style="margin-top:10px">
      备份是完整 .db 快照，放在 <code>backups/auto/</code>。恢复时先停服务，把最新快照复制成
      <code>data/workbench.db</code>（同时删掉同名的 <code>-wal</code>、<code>-shm</code>），再双击 start.bat。<br>
      「压缩库文件」会独占数据库几秒到几十秒，建议午休或放学后点；平时删帖删文件后库不会自己变小，压缩一次才回收空间。
    </div>
    ${top.length ? `<div class="ms-top"><div class="adm-sub">最大的 5 个附件</div>
      ${top.map(t => `<div class="ms-t"><span class="ms-n">${esc(t.name)}</span><span class="ms-s">${_mbTxt(t.size)}</span></div>`).join('')}
    </div>` : ''}
  </div>`;
}

window.__afterRender = window.__afterRender || [];
window.__afterRender.push(() => {
  if(document.querySelector('[data-maint-boot]')) maintLoad();
});

Actions['mt-refresh'] = () => { MS.s = null; MS.b = null; maintLoad(); };

Actions['mt-op'] = async ds => {
  const label = { backup: '备份', retention: '清理日志', optimize: '优化索引', vacuum: '压缩库' }[ds.op] || ds.op;
  toast('正在执行' + label + '…');
  const d = await Net.req('admin/maintain', { method: 'POST', body: { op: ds.op } });
  if(!d.ok) return toast(d.error || '执行失败');
  toast(d.msg || '已完成');
  MS.s = null; MS.b = null;
  maintLoad();
};

/* 数据维护：浏览某命名空间条目 */
Actions['hd-browse'] = async ds => {
  if(MS.browseNs === ds.ns && MS.browseData){ MS.browseData = null; App.render(); return; }
  MS.browseNs = ds.ns; MS.browseData = null; App.render();
  const d = await Net.req('kv?ns=' + encodeURIComponent(ds.ns));
  if(!d.ok){ toast(d.error || '读取失败'); return; }
  const data = d.data || {};
  MS.browseData = Object.keys(data).map(k => {
    const v = data[k];
    const isArr = Array.isArray(v);
    const o = isArr ? (v[0] || {}) : ((v && typeof v === 'object') ? v : {});
    return { k, title: isArr ? (o.text || ('评论 ' + v.length + ' 条')) : o.title,
      name: o.name, text: o.text, author: o.author, at: o.at, deleted: o.deleted };
  }).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  App.render();
};

/* 数据维护：硬删除一条（不可恢复） */
Actions['hd-purge'] = async ds => {
  const label = (NS_CN[ds.ns] || ds.ns);
  if(!confirmDo(`彻底删除「${label}」中的这条数据？\n\n物理移除，不可恢复（会记入审计日志）。\n建议先点「立即备份」。\n\n确定继续？`)) return;
  const d = await Net.req('admin/purge', { method: 'POST', body: { ns: ds.ns, k: ds.k, reason: '维护面板硬删除' } });
  if(!d.ok) return toast(d.error || '删除失败');
  toast('已彻底删除' + (d.files ? '（清理 ' + d.files + ' 个文件）' : ''));
  MS.browseData = null; MS.ov = null;
  App.render();
  setTimeout(() => maintLoad(), 100);
};

/* ---------- 管理员数据维护：概览 + 硬删除浏览器 ---------- */
const NS_CN = { social: '社区话题/评论', multimedia: '光影影音', family: '家校数据',
  workbuddy: '教师工作台', campus: '校园数据', office: '协同办公', motion: '动效',
  board: '版块配置', v22: 'v22 数据', v23: '协作文档', v23p: '协作心跳' };

function adminHardDeleteCard(){
  if(!(window.Net && Net.mode === 'server' && Net.isAdmin())) return '';
  const ov = MS.ov;
  const kv = (ov && ov.kv) || {};
  const tbl = (ov && ov.tables) || {};
  const nsKeys = Object.keys(kv).sort((a, b) => kv[b] - kv[a]);
  const browse = MS.browseNs;
  const rows = (MS.browseData && Array.isArray(MS.browseData)) ? MS.browseData : null;
  const rowsHtml = rows === null ? '' : (rows.length ? rows.map(r => {
    const kind = r.k.indexOf('cmt_') === 0 ? '评论集合' : (r.k.indexOf('post_') === 0 ? '话题' : (r.k.indexOf('item_') === 0 ? '影音' : '条目'));
    const label = (r.title || r.name || r.text || r.k || '').toString().slice(0, 40);
    const extra = [kind, r.author, r.at ? String(r.at).slice(0, 10) : '', r.deleted ? '已删' : ''].filter(Boolean).join(' · ');
    return `<div class="cm-modq-item"><div class="cm-modq-h"><b>${esc(label || '（空）')}</b><i>${esc(extra)}</i></div>
      <div class="cm-modq-meta" style="color:var(--muted);font-size:11px">${esc(r.k)}</div>
      <div class="cm-modq-ops"><button class="btn xs danger" data-act="hd-purge" data-ns="${esc(browse)}" data-k="${esc(r.k)}">彻底删除</button></div></div>`;
  }).join('') : '<div class="empty">此命名空间暂无条目</div>');
  return `<div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">数据概览与硬删除 <small>超级管理员专用 · 不可恢复</small></div>
      <button class="btn xs ghost" data-act="mt-refresh">刷新</button></div>
    <div style="font-size:13px;line-height:1.8">
      ${ov ? `<p><b>KV 数据：</b>${nsKeys.map(k => `${esc(NS_CN[k] || k)} ${kv[k]}`).join(' · ') || '无'}</p>
      <p style="color:var(--muted)"><b>数据表：</b>帖子 ${tbl.posts ?? '-'} · 回帖 ${tbl.replies ?? '-'} · 用户 ${tbl.users ?? '-'} · 附件 ${tbl.attachments ?? '-'} · 审计 ${tbl.audit ?? '-'} · 共享文件 ${ov.files ?? '-'}</p>`
      : '<p class="ex-lock">正在读取数据概览…</p>'}
      <p style="color:var(--muted);font-size:12px">软删除（回收站）可恢复；硬删除会物理移除数据并写入审计日志，操作前请确认已备份。</p>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
      ${nsKeys.map(k => `<button class="btn xs ${browse === k ? 'primary' : 'ghost'}" data-act="hd-browse" data-ns="${esc(k)}">${esc(NS_CN[k] || k)}（${kv[k]}）</button>`).join('')}
    </div>
    ${browse ? `<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line,#ddd)">
      <div class="adm-sub">浏览「${esc(NS_CN[browse] || browse)}」条目 · 可逐条彻底删除</div>
      <div class="note" style="font-size:12px;margin:6px 0">评论集合（key 以 cmt_ 开头）会整组删除，普通条目只删自身；删除不可恢复。</div>
      <div class="cm-modq" style="max-height:360px;overflow:auto">${rowsHtml}</div>
    </div>` : ''}
  </div>`;
}

/* ---------- 维护 ---------- */
function adminMaint(){
  const s = Store.db.settings;
  const bDays = s.lastBackup ? -D.diff(D.ts(), s.lastBackup) : null;
  return `
  ${maintServerCard()}
  <div class="grid g2" style="margin-top:14px">
    <div class="card">
      <div class="card-h"><div class="card-t">备份与还原</div></div>
      <div style="font-size:13px;line-height:1.9">
        <p>上次备份：<b>${bDays == null ? '从未备份' : bDays + ' 天前'}</b>${
          bDays != null && bDays > (s.backupDays || 7) ? ' <span style="color:var(--danger,#C0504D)">已超过提醒周期</span>' : ''}</p>
        <p style="color:var(--muted);font-size:12px">备份是一个 JSON 文件，包含全部数据（不含浏览器附件库里的图片/音视频原文件）。</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
        <button class="btn sm primary" data-act="export-json">导出 JSON 备份</button>
        <button class="btn sm" data-act="import-json">从 JSON 导入</button>
      </div>
    </div>

    <div class="card">
      <div class="card-h"><div class="card-t">数据体检</div></div>
      <div style="font-size:13px;line-height:1.9">
        <p>检查孤立记录、空字段、时间异常、附件丢失等 ${typeof auditChecks === 'function' ? '8' : ''} 类问题。</p>
        <p style="color:var(--muted);font-size:12px">建议每次大改数据后跑一次，比出问题再找省事。</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
        <button class="btn sm" data-act="mod-go" data-tab="cleanup">维护清理（dry_run 预览）</button>
        <button class="btn sm" data-act="route" data-route="settings">去设置页体检</button>
        <button class="btn sm ghost" data-act="admin-audit-clear">清空审计日志</button>
      </div>
    </div>
  </div>

  ${adminHardDeleteCard()}

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">存储明细 <small>按表统计</small></div></div>
    <table class="adm-tb">
      <thead><tr><th>表</th><th style="width:90px">记录数</th><th style="width:120px">占全部</th></tr></thead>
      <tbody>${Object.keys(COLL_CN).filter(k => Array.isArray(Store.db[k])).map(k => {
        const n = Store.all(k).length;
        const total = storageOverview().total || 1;
        return `<tr><td>${esc(COLL_CN[k])} <span class="adm-sub">${esc(k)}</span></td><td>${n}</td>
          <td>${progLine(Math.round(n / total * 100))}</td></tr>`;
      }).join('')}</tbody>
    </table>
  </div>`;
}

/* ---------- 主视图 ---------- */
Views.admin = () => {
  if(window.aiuEnsure) window.aiuEnsure();
  const tab = adminTab();
  const tabs = [
    ['mod', '帖子管理台'], ['users', '用户与权限'], ['posts', '内容治理'],
    ['trash', '回收站' + (Trash.count() ? '（' + Trash.count() + '）' : '')],
    ['audit', '审计日志'], ['dict', '数据字典'], ['role', '单机角色'], ['maint', '维护备份']
  ];
  /* 服务器模式下，管理员多一个真正的数据库后台 */
  if(window.Net && Net.mode === 'server' && Net.isAdmin()){
    tabs.push(['reports', '举报处理' + (REPS.open ? '（' + REPS.open + '）' : '')]);
    tabs.push(['boards', '版块管理']);
    tabs.push(['db', '数据库表']);
  }
  const body = tab === 'mod' ? ((typeof window.modOverviewCard === 'function') ? window.modOverviewCard() + '<div style="height:14px"></div>' + (typeof window.modManageHtml === 'function' ? window.modManageHtml() : '') : '')
    : tab === 'users' ? adminUsers() : tab === 'trash' ? adminTrash() : tab === 'audit' ? adminAudit()
    : tab === 'dict' ? adminDict() : tab === 'role' ? adminRole()
    : tab === 'maint' ? adminMaint()
    : tab === 'posts' ? ((window.Net && Net.mode === 'server' && Net.isAdmin()) ? adminPostsServer() : adminPosts())
    : tab === 'reports' ? adminReports() : tab === 'boards' ? adminBoards()
    : (tab === 'db' && typeof adminDbPage === 'function') ? adminDbPage() : adminPosts();

  return `
  <div class="page-head">
    <div>
      <h1 class="page-title">校务管理</h1>
      <div class="page-sub">内容治理 · 回收站 · 审计留痕 · 数据字典 · 角色权限 —— 一个人的后台</div>
    </div>
    <div class="page-actions">
      <span class="role-badge r-${esc(currentRole())}">${esc(ROLES[currentRole()].badge)}</span>
    </div>
  </div>

  ${adminKpis()}
  ${window.aiDemoBarHtml ? window.aiDemoBarHtml() : ''}

  <div class="adm-tabs">
    ${tabs.map(([k, t]) => `<button class="adm-tab ${k === tab ? 'on' : ''}" data-act="tab" data-view="admin" data-tab="${k}">${esc(t)}</button>`).join('')}
  </div>

  ${body}`;
};

/* ---------- 动作 ---------- */
Actions['admin-board'] = ds => { S.adminBoard = ds.board; App.render(); };
Actions['admin-role'] = ds => { if(ds.role) setRole(ds.role); };

Actions['admin-dict-pick'] = (ds, el) => { S.dictColl = el.value; App.render(); };

Actions['admin-sel'] = (ds, el) => {
  S.sel = S.sel || {};
  if(el.checked) S.sel[ds.id] = 1; else delete S.sel[ds.id];
  App.render();
};
Actions['admin-sel-all'] = (ds, el) => {
  S.sel = S.sel || {};
  Store.all('posts').forEach(p => { if(el.checked) S.sel['p.' + p.id] = 1; else delete S.sel['p.' + p.id]; });
  App.render();
};

Actions['admin-post'] = ds => {
  if(!canWrite()) return toast('访客视角只能看');
  const p = Store.get('posts', ds.id);
  if(!p) return;
  if(ds.op === 'pin') Store.update('posts', ds.id, { pinned: !p.pinned });
  else if(ds.op === 'lock') Store.update('posts', ds.id, { locked: !p.locked });
  else if(ds.op === 'del'){
    if(!confirmDo('删除《' + p.title + '》？会进回收站，7 天内可恢复')) return;
    Store.remove('posts', ds.id);
    toast('已移入回收站');
  }
  App.render();
};

Actions['admin-bulk'] = ds => {
  if(!canWrite()) return toast('访客视角只能看');
  const ids = Object.keys(S.sel || {}).filter(k => S.sel[k]).map(k => k.slice(2));
  if(!ids.length) return toast('先勾选帖子');
  if(ds.op === 'del' && !confirmDo('删除选中的 ' + ids.length + ' 篇帖子？会进回收站')) return;
  ids.forEach(id => {
    const p = Store.get('posts', id);
    if(!p) return;
    if(ds.op === 'pin') p.pinned = true;
    else if(ds.op === 'unpin') p.pinned = false;
    else if(ds.op === 'lock') p.locked = true;
    else if(ds.op === 'unlock') p.locked = false;
    else if(ds.op === 'del') { Trash.put('posts', p); const i = Store.db.posts.findIndex(x => x.id === id); if(i > -1) Store.db.posts.splice(i, 1); }
  });
  Store.persist();
  S.sel = {};
  App.render();
  toast('已处理 ' + ids.length + ' 篇');
};

Actions['admin-restore'] = ds => {
  if(Trash.restore(ds.id)) { toast('已恢复'); App.render(); }
};
Actions['admin-purge'] = ds => {
  if(!confirmDo('彻底删除后不可恢复，确定？')) return;
  Trash.purge(ds.id); App.render();
};
Actions['admin-trash-empty'] = () => {
  if(!confirmDo('清空回收站？所有条目将永久删除')) return;
  Trash.empty(); App.render(); toast('回收站已清空');
};
Actions['admin-audit-clear'] = () => {
  if(!confirmDo('清空审计日志？这只删记录，不影响数据本身')) return;
  Audit.clear(); App.render(); toast('审计日志已清空');
};

/* ==============================================================
   用户与权限（服务器模式才可用）
   —— 管理员在这里管"所有人的身份、数据和能不能动手"
   ============================================================== */
const AU = { users: [], summary: null, perms: null, caps: [], labels: {},
             groups: null, loading: false, loaded: false };

async function auLoad(force){
  if(typeof Net === 'undefined' || Net.mode !== 'server') return false;
  /* 非管理员不要发必然 403 的请求：演示时控制台干净，也不暴露接口存在性 */
  if(!Net.isAdmin()) return false;
  if(AU.loading) return false;
  if(AU.loaded && !force) return true;
  AU.loading = true;
  const [u, p, g] = await Promise.all([Net.req('admin/users'), Net.req('perms'), Net.req('groups')]);
  AU.loading = false;
  if(u.ok){ AU.users = u.users || []; AU.summary = u.summary || null; }
  if(p.ok){ AU.perms = p.perms; AU.caps = p.caps || []; AU.labels = p.labels || {}; }
  if(g.ok){ AU.groups = g.groups; }
  AU.loaded = true;
  return true;
}

const ROLE_N = { admin: '管理员', teacher: '教师', guest: '访客' };

function adminUsers(){
  if(typeof Net === 'undefined' || Net.mode !== 'server'){
    return `<div class="card"><div class="card-h"><div class="card-t">用户与权限</div></div>
      <div class="note" style="line-height:1.9">
        这一页需要在<b>服务器模式</b>下才有意义 —— 只有存在"多个账号"时，才谈得上管理别人的权限。<br>
        双击目录里的 <code>start.bat</code>，用弹窗里打印的地址打开，就能看到真实的账号列表。
      </div>
      <div class="help-steps">
        <div><b>1</b>双击 start.bat，别关黑窗口</div>
        <div><b>2</b>浏览器打开打印出来的 <code>http://127.0.0.1:5173</code></div>
        <div><b>3</b>用管理员账号登录，回到本页</div>
      </div></div>`;
  }
  if(!Net.isAdmin()){
    return `<div class="card"><div class="card-h"><div class="card-t">用户与权限</div></div>
      <div class="note" style="line-height:1.9;padding:18px">
        <b>本页仅主理人可查看。</b><br>
        账号、岗位权限组与附件额度属于治理数据，按最小必要原则不向普通教师开放；
        如需调整，请由主理人在「校务管理 → 用户与权限」中操作。
      </div></div>`;
  }
  if(Net.isAdmin() && !AU.loaded && !AU.loading) { auLoad(true).then(() => App.render()); }
  const sm = AU.summary || {};
  const cur = Net.me ? Net.me.name : '';

  const rows = AU.users.map(u => `<tr>
      <td><b>${esc(u.name)}</b>${u.name === cur ? ' <span class="adm-sub">（我）</span>' : ''}
        ${u.online ? '<span class="online-dot" title="最近有活动"></span>' : ''}</td>
      <td class="nw">${roleBadge(u.role)}
        ${u.groupName ? `<div class="adm-sub" style="margin-top:2px">${esc(u.groupName)} · ${u.attachMB || 0}MB</div>` : ''}</td>
      <td class="nw">${u.active ? '<span class="yn y">正常</span>' : '<span class="yn n">已停用</span>'}</td>
      <td>${u.subject ? esc(u.subject) : '<span class="adm-dim">—</span>'}</td>
      <td>${u.posts} / ${u.replies} / ${u.docs}</td>
      <td class="adm-sub">${u.lastLogin ? esc(u.lastLogin.replace('T', ' ').slice(0, 16)) : '从未登录'}</td>
      <td class="adm-tb-actcell">
        <button class="btn xs ghost" data-act="au-role" data-id="${u.id}" data-name="${esc(u.name)}" data-role="${u.role}">改身份</button>
        <button class="btn xs ghost" data-act="au-toggle" data-id="${u.id}" data-name="${esc(u.name)}" data-active="${u.active ? 1 : 0}">${u.active ? '停用' : '启用'}</button>
        <button class="btn xs ghost" data-act="au-reset" data-id="${u.id}" data-name="${esc(u.name)}">重置密码</button>
        <button class="btn xs ghost" data-act="au-purge" data-id="${u.id}" data-name="${esc(u.name)}">清内容</button>
        <button class="btn xs ghost" data-act="au-del" data-id="${u.id}" data-name="${esc(u.name)}" data-count="${u.posts + u.replies}">删号</button>
      </td>
    </tr>`).join('');

  return `
  <div class="card">
    <div class="card-h">
      <div class="card-t">账号总览 <small>共 ${sm.users || 0} 个账号</small></div>
      <button class="btn xs ghost" data-act="au-refresh">刷新</button>
    </div>
    <div class="grid g4" style="grid-auto-rows:auto">
      ${statCard('管理员', sm.admin || 0, '人')}
      ${statCard('教师', sm.teacher || 0, '人')}
      ${statCard('访客', sm.guest || 0, '人')}
      ${statCard('已停用', sm.disabled || 0, '人')}
    </div>
    <div class="db-wrap" style="margin-top:6px">
      <table class="adm-tb">
        <thead><tr>
          <th>姓名</th><th style="width:90px">身份</th><th style="width:76px">状态</th>
          <th style="width:90px">学科</th><th style="width:110px">帖 / 回 / 稿</th>
          <th style="width:140px">最后登录</th><th style="width:330px">操作</th>
        </tr></thead>
        <tbody>${rows || '<tr><td colspan="7" class="adm-dim">还没有账号</td></tr>'}</tbody>
      </table>
    </div>
    <div class="note" style="margin-top:10px">
      「清内容」只删他发的帖和回复，账号保留；「删号」会一并清掉他的内容，审计日志里留记录。<br>
      别人的登录凭证在你改身份或停用的那一刻就失效，不用等他重新登录。
    </div>
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">权限开关 <small>改完立即生效，服务端强制校验</small></div></div>
    <table class="adm-tb perm-tb">
      <thead><tr><th>能力</th>${['admin', 'teacher', 'guest'].map(r => `<th style="width:130px">${ROLE_N[r]}</th>`).join('')}</tr></thead>
      <tbody>
      ${AU.caps.map(cap => `<tr>
        <td>${esc(AU.labels[cap] || cap)}
          ${cap === 'post' ? '<div class="adm-sub">关掉后只能回，不能开新话题</div>' : ''}
          ${cap === 'reply' ? '<div class="adm-sub">访客默认开着 —— 家长、外校老师不登录也能说话</div>' : ''}
        </td>
        ${['admin', 'teacher', 'guest'].map(r => {
          const on = AU.perms && AU.perms[r] && AU.perms[r][cap];
          const locked = (r === 'admin' && cap === 'post');
          return `<td><button class="sw ${on ? 'on' : ''} ${locked ? 'locked' : ''}"
            data-act="au-perm" data-role="${r}" data-cap="${cap}" ${locked ? 'disabled title="管理员必须保留这项"' : ''}>
            <i></i><span>${on ? '开' : '关'}</span></button></td>`;
        }).join('')}
      </tr>`).join('')}
      </tbody>
    </table>
    <div class="note" style="margin-top:10px">
      这不是界面装饰：关掉「访客·回帖」后，未登录的人连接口都调不通（服务端返回 403）。<br>
      演示时可以先关掉、让校长刷一下看回复框消失，再打开。
    </div>
  </div>

  ${groupCards()}`;
}

/* v3.0 岗位权限组：不同老师不同权限，附件大小按组分级，服务端强制 */
function groupCards(){
  const G = AU.groups || {};
  const ids = Object.keys(G).sort((a,b) => (G[a].order||0) - (G[b].order||0));
  if(!ids.length) return '';
  return `<div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">岗位权限组与附件额度 <small>按岗位分级授权 · 上传接口服务端强制校验</small></div></div>
    <div class="gp-grid">
      ${ids.map(gid => {
        const g = G[gid];
        return `<div class="gp-card ${gid === Net.myGroup ? 'mine' : ''}">
          <div class="gp-h"><b>${esc(g.name)}</b><span class="gp-mb">单附件 ${g.attach}MB · 总量 ${g.quota ? g.quota + 'MB' : '不限'}</span></div>
          <div class="gp-note">${esc(g.note || '')}</div>
          <div class="gp-caps">${(AU.caps || []).map(c =>
            `<span class="gp-cap ${g.caps[c] ? 'on' : ''}">${g.caps[c] ? '✓' : '—'} ${esc(AU.labels[c] || c)}</span>`).join('')}</div>
          <div class="gp-set">
            <span class="adm-sub">单个附件上限</span>
            <input id="gp-${gid}" type="number" min="0" max="2048" value="${g.attach}">
            <span class="adm-sub">MB</span>
            <button class="btn xs" data-act="au-gset" data-g="${gid}">保存</button>
          </div>
          <div class="gp-set" style="margin-top:6px">
            <span class="adm-sub">该岗位总空间</span>
            <input id="gq-${gid}" type="number" min="0" max="51200" step="256" value="${g.quota || 0}">
            <span class="adm-sub">MB，0 = 不限</span>
            <button class="btn xs" data-act="au-qset" data-g="${gid}">保存</button>
          </div>
        </div>`;
      }).join('')}
    </div>
    <div class="note" style="margin-top:10px">
      岗位决定「能不能发帖 / 能不能回帖 / 能不能检索与协作」以及<b>单个附件的大小上限</b>；
      上面的角色矩阵是更上层的总开关，两者都放行才生效（服务端双重校验，绕不过去）。<br>
      在「账号总览」点「改身份」即可给某位老师单独指定岗位，改动立即生效并要求重新登录。
    </div>
  </div>`;
}

Actions['au-gset'] = async ds => {
  const el = document.getElementById('gp-' + ds.g);
  if(!el) return;
  const v = Math.max(0, Math.min(2048, Number(el.value) || 0));
  const d = await Net.req('admin/groups', { method: 'POST', body: { attach: { [ds.g]: v } } });
  if(!d.ok) return toast(d.error || '保存失败');
  AU.groups = d.groups;
  await Net.loadPerms();
  App.render(); toast('附件额度已改，立即生效');
};

Actions['au-qset'] = async ds => {
  const el = document.getElementById('gq-' + ds.g);
  if(!el) return;
  const v = Math.max(0, Math.min(51200, Number(el.value) || 0));
  const d = await Net.req('admin/groups', { method: 'POST', body: { quota: { [ds.g]: v } } });
  if(!d.ok) return toast(d.error || '保存失败');
  AU.groups = d.groups;
  App.render(); toast(v ? `该岗位总空间已设为 ${v}MB，立即生效` : '该岗位已改为不限量');
};

function roleBadge(r){
  const cls = r === 'admin' ? 'r-admin' : (r === 'guest' ? 'r-guest' : 'r-teacher');
  return `<span class="role-badge ${cls}">${ROLE_N[r] || r}</span>`;
}

Actions['au-refresh'] = async () => { await auLoad(true); App.render(); toast('已刷新'); };

Actions['au-role'] = ds => {
  const cur = ds.role;
  const u = (AU.users || []).find(x => String(x.id) === String(ds.id)) || {};
  const G = AU.groups || {};
  const gopts = Object.keys(G).sort((a,b) => (G[a].order||0) - (G[b].order||0))
    .map(k => ({ v: k, t: `${G[k].name} · 附件 ${G[k].attach}MB` }));
  formModal({
    title: `修改「${ds.name}」的身份与岗位`,
    fields: [
      { k: 'role', label: '身份', type: 'select',
        options: [{ v: 'admin', t: '管理员 · 可管一切' },
                  { v: 'teacher', t: '教师 · 发帖回帖协作' },
                  { v: 'guest', t: '访客 · 按权限参与' }],
        value: cur },
      { k: 'group', label: '岗位权限组（决定发帖 / 回帖 / 附件上限）', type: 'select',
        options: gopts, value: u.group || '' }
    ],
    submitText: '保存',
    onSave: async v => {
      const d = await Net.req('admin/user', { method: 'POST',
        body: { op: 'role', id: ds.id, role: v.role, group: v.group } });
      if(!d.ok) return toast(d.error || '失败');
      await auLoad(true); await Net.loadPerms(); App.render(); toast('身份与岗位已改，立即生效');
    }
  });
};

Actions['au-toggle'] = async ds => {
  const off = String(ds.active) === '1';
  if(off && !confirmDo(`停用「${ds.name}」后，他立刻无法登录，已登录的也会掉线。继续？`)) return;
  const d = await Net.req('admin/user', { method: 'POST', body: { op: off ? 'disable' : 'enable', id: ds.id } });
  if(!d.ok) return toast(d.error || '失败');
  await auLoad(true); App.render(); toast(off ? '已停用' : '已启用');
};

Actions['au-reset'] = ds => {
  formModal({
    title: `重置「${ds.name}」的密码`,
    fields: [{ k: 'pwd', label: '新密码', req: true, ph: '至少 6 位，告知本人后请他自行修改' }],
    submitText: '重置',
    onSave: async v => {
      const d = await Net.req('admin/user', { method: 'POST', body: { op: 'reset', id: ds.id, pwd: v.pwd } });
      if(!d.ok) return toast(d.error || '失败');
      toast('已重置，他原来的登录已失效');
    }
  });
};

Actions['au-purge'] = async ds => {
  if(!confirmDo(`清空「${ds.name}」发的全部帖子与回复？账号保留，内容进回收站。`)) return;
  const d = await Net.req('admin/user', { method: 'POST', body: { op: 'purge', id: ds.id } });
  if(!d.ok) return toast(d.error || '失败');
  await auLoad(true); SF.loaded = false; App.render(); toast('已清空其内容');
};

Actions['au-del'] = async ds => {
  if(!confirmDo(`删除账号「${ds.name}」？\n他名下 ${ds.count} 条帖/回会一并删除。此操作不可撤销。`)) return;
  const d = await Net.req('admin/user', { method: 'POST', body: { op: 'del', id: ds.id } });
  if(!d.ok) return toast(d.error || '失败');
  await auLoad(true); SF.loaded = false; App.render(); toast('账号已删除');
};

Actions['au-perm'] = async ds => {
  const role = ds.role, cap = ds.cap;
  const cur = (AU.perms && AU.perms[role] && AU.perms[role][cap]) ? 1 : 0;
  const next = cur ? 0 : 1;
  const patch = { perms: {} };
  patch.perms[role] = {}; patch.perms[role][cap] = next;
  const d = await Net.req('admin/perms', { method: 'POST', body: patch });
  if(!d.ok) return toast(d.error || '失败');
  AU.perms = d.perms;
  if(typeof Net !== 'undefined') Net.perms = d.perms;
  // 权限变了，当前身份看到的东西也要跟着变
  document.body.classList.toggle('is-guest', !Net.canWrite());
  App.render();
  toast((AU.labels[cap] || cap) + ' · ' + ROLE_N[role] + (next ? ' 已开启' : ' 已关闭'));
};

/* ==========================================================
   v2.1 · 举报处理 / 版块管理（服务器模式，管理员专属）
   ========================================================== */
const REPS = { list: [], open: 0, loaded: false, loading: false };
const BDS = { list: [], loaded: false };

async function repsLoad(force){
  if(REPS.loading) return;
  if(REPS.loaded && !force) return;
  REPS.loading = true;
  const d = await Net.req('admin/reports');
  REPS.loading = false;
  if(d.ok){
    REPS.list = d.list || [];
    REPS.open = d.open || 0;
    REPS.loaded = true;
    App.render();
  } else toast(d.error || '加载失败');
}

function adminReports(){
  if(!REPS.loaded && !REPS.loading) repsLoad();
  const st = { open: '待处理', done: '已处理', ignore: '已忽略' };
  const tone = { open: 'w', done: 'g', ignore: '' };
  return `
  <div class="card">
    <div class="card-h">
      <div class="card-t">举报处理 <small>${REPS.open} 条待处理</small></div>
      <button class="btn sm ghost" data-act="arp-refresh">刷新</button>
    </div>
    ${REPS.loading && !REPS.list.length ? '<div class="empty">加载中…</div>' :
      REPS.list.length ? `<div class="rows">${REPS.list.map(r => `
        <div class="row">
          <div class="row-main">
            <div class="row-t">${tag(st[r.status] || r.status, tone[r.status] || '')}
              ${tag(r.reason || '其他', 'w')} ${esc(r.title || r.target)}</div>
            <div class="row-s">${esc(r.kind === 'reply' ? '回复' : '帖子')} ·
              举报人 ${esc(r.by_name || '访客')} · ${esc((r.at || '').replace('T', ' ').slice(0, 16))}</div>
            ${r.detail ? `<div class="row-s">说明：${esc(r.detail)}</div>` : ''}
          </div>
          <div class="row-act">
            ${r.status === 'open' ? `
              <button class="btn xs danger" data-act="arp-act" data-act2="del" data-id="${esc(r.id)}">删内容</button>
              <button class="btn xs ghost" data-act="arp-act" data-act2="close" data-id="${esc(r.id)}">已处理</button>
              <button class="btn xs ghost" data-act="arp-act" data-act2="ignore" data-id="${esc(r.id)}">忽略</button>`
              : '<span class="row-s">已归档</span>'}
          </div>
        </div>`).join('')}</div>` : emptyBox('没有举报', '论坛里帖子右下角有「举报」，会员和家长都能用')}
  </div>`;
}

/* 注意：dataset 只能有一个 data-act，所以第二个动作用 data-act2 传 */
Actions['arp-act'] = async ds => {
  const act = ds.act2 || ds.act;
  if(act === 'del' && !confirmDo('删除被举报的内容？\n删除后帖子进入回收站语义（deleted=1），管理员仍可在数据库后台恢复。')) return;
  const d = await Net.req('admin/report', { method: 'POST', body: { id: ds.id, act } });
  if(!d.ok) return toast(d.error || '处理失败');
  await repsLoad(true);
  if(typeof SF !== 'undefined'){ SF.loaded = false; }
  toast(d.msg || '已处理');
};
Actions['arp-refresh'] = () => { repsLoad(true); };

async function bdsLoad(force){
  if(BDS.loaded && !force) return;
  const d = await Net.req('boards');
  if(d.ok){ BDS.list = d.boards || []; BDS.loaded = true; App.render(); }
}

function adminBoards(){
  if(!BDS.loaded) bdsLoad();
  return `
  <div class="card">
    <div class="card-h">
      <div class="card-t">版块管理 <small>${BDS.list.length} 个</small></div>
      <button class="btn sm primary" data-act="bds-add">+ 新增版块</button>
    </div>
    <div class="rows">
      ${BDS.list.map(b => `
        <div class="row">
          <div class="row-main">
            <div class="row-t">${esc(b.name)}</div>
            <div class="row-s">${b.n || 0} 篇帖子</div>
          </div>
          <div class="row-act">
            <button class="btn xs ghost" data-act="bds-del" data-name="${esc(b.name)}" data-n="${b.n || 0}">删除</button>
          </div>
        </div>`).join('')}
    </div>
    <div class="row-s" style="margin-top:10px">
      版块下有帖子时不能删 —— 先把帖子移到别的版块，或删掉那些帖子。
      发帖时下拉框里的选项就来自这里。
    </div>
  </div>`;
}

Actions['bds-add'] = () => {
  formModal({
    title: '新增版块',
    fields: [{ k: 'name', label: '版块名', req: true, span: true, ph: '例如：心理教研、劳动教育' }],
    submitText: '新增',
    onSave: async v => {
      const d = await Net.req('admin/board', { method: 'POST', body: { op: 'add', name: v.name } });
      if(!d.ok) return toast(d.error || '新增失败');
      BDS.loaded = false;
      if(typeof SF !== 'undefined') SF.loaded = false;
      await bdsLoad(true);
      toast('已新增版块');
    }
  });
};
Actions['bds-del'] = ds => {
  if(Number(ds.n) > 0) return toast('这个版块下还有 ' + ds.n + ' 篇帖子，先移走再删');
  if(!confirmDo(`删除版块「${ds.name}」？`)) return;
  Net.req('admin/board', { method: 'POST', body: { op: 'del', name: ds.name } }).then(async d => {
    if(!d.ok) return toast(d.error || '删除失败');
    BDS.loaded = false;
    await bdsLoad(true);
    toast('已删除版块');
  });
};

/* ==========================================================
   v2.1 · 服务器版「内容治理」：管的是全校帖子，不是本机帖子
   ========================================================== */
const APS = { list: [], total: 0, loaded: false, loading: false };

async function apsLoad(force){
  if(APS.loading) return;
  if(APS.loaded && !force) return;
  APS.loading = true;
  const d = await Net.req('posts?limit=60&page=1&sort=new');
  APS.loading = false;
  if(d.ok){
    APS.list = d.posts || [];
    APS.total = d.total || APS.list.length;
    APS.loaded = true;
    App.render();
  } else toast(d.error || '加载失败');
}

function adminPostsServer(){
  if(!APS.loaded && !APS.loading) apsLoad();
  return `
  <div class="card">
    <div class="card-h">
      <div class="card-t">帖子治理 <small>旧版帖文库 · 已归档：共 ${APS.total} 帖，这里列最新 ${APS.list.length} 条</small></div>
      <div style="display:flex;gap:6px;align-items:center">
        <a class="btn sm ghost" href="#/community">打开 nhj</a>
        <button class="btn sm ghost" data-act="aps-refresh">刷新</button>
        <button class="btn sm ghost" data-act="mod-go" data-tab="trash">回收站恢复</button>
      </div>
    </div>
    <div class="row-s" style="margin-bottom:10px">
      口径说明：本页治理的是<b>旧版帖文库</b>（posts / replies 表，共 ${APS.total} 帖）——v16.9 已做<b>一次性迁移</b>：历史帖与回帖已全部并入现行论坛（nhj 中带「旧版归档」标记），旧表自本版起<b>只作归档留存</b>，不再新增内容；现行论坛（nhj / 光影社区 / 各工作区讨论区）的 ${(Net.info && Net.info.forum && Net.info.forum.topics) || '全部'} 个话题与 ${(Net.info && Net.info.forum && Net.info.forum.commentThreads) || '全部'} 组评论保存在社区文档库（KV · social），日常置顶 / 精华 / 删帖 / 最佳答案请直接在论坛里操作。
    </div>
    ${APS.loading && !APS.list.length ? '<div class="empty">加载中…</div>' :
      APS.list.length ? `<div class="rows">${APS.list.map(p => `
        <div class="row">
          <div class="row-main">
            <div class="row-t">
              ${p.pinned ? tag('置顶', 'g') : ''}${p.essence ? tag('精华', 'g') : ''}${p.locked ? tag('已锁', 'w') : ''}
              ${esc(p.title)}
            </div>
            <div class="row-s">${esc(p.author)} · ${esc(p.board)} · ${p.replies || 0} 回复 ·
              ${p.views || 0} 浏览 · ♥ ${p.likes || 0} · ${esc((p.createdAt || '').replace('T', ' ').slice(0, 16))}</div>
          </div>
          <div class="row-act" style="flex-wrap:wrap;gap:4px">
            <button class="btn xs ghost" data-act="aps-open" data-id="${esc(p.id)}">打开</button>
            ${p.deleted ? '<button class="btn xs ghost" data-act="mod-op" data-kind="post" data-src="legacy" data-op="restore" data-id="' + esc(p.id) + '" data-title="' + esc(p.title) + '">恢复</button>' : '<button class="btn xs ghost" data-act="mod-edit" data-kind="post" data-src="legacy" data-id="' + esc(p.id) + '" data-title="' + esc(p.title) + '">编辑</button>'}
            <button class="btn xs ghost" data-act="aps-op" data-op="pin" data-id="${esc(p.id)}">${p.pinned ? '取消置顶' : '置顶'}</button>
            <button class="btn xs ghost" data-act="aps-op" data-op="essence" data-id="${esc(p.id)}">${p.essence ? '取消精华' : '精华'}</button>
            <button class="btn xs ghost" data-act="aps-op" data-op="lock" data-id="${esc(p.id)}">${p.locked ? '解锁' : '锁帖'}</button>
            ${p.deleted ? '' : '<button class="btn xs danger" data-act="aps-del" data-id="' + esc(p.id) + '" data-title="' + esc(p.title) + '">删除</button>'}
          </div>
        </div>`).join('')}</div>` : emptyBox('服务器上还没有帖子')}
    <div class="row-s" style="margin-top:10px">
      删除是软删除（deleted=1），帖子从论坛消失；点上方「回收站恢复」可一键恢复，或在「帖子与数据管理 › 回收站」中还原。
    </div>
  </div>`;
}

Actions['aps-refresh'] = () => apsLoad(true);
Actions['aps-open'] = ds => {
  location.hash = '#/forum';
  setTimeout(() => { if(typeof SF !== 'undefined') SF.open(ds.id); }, 80);
};
Actions['aps-op'] = async ds => {
  const d = await Net.req('posts/' + ds.id + '/op', { method: 'POST', body: { op: ds.op } });
  if(!d.ok) return toast(d.error || '操作失败');
  await apsLoad(true);
  if(typeof SF !== 'undefined') SF.loaded = false;
  toast('已更新');
};
Actions['aps-del'] = ds => {
  if(!confirmDo(`删除帖子「${ds.title}」？\n删除后论坛里不再显示，可在回收站一键恢复。`)) return;
  Net.req('posts/' + ds.id + '/op', { method: 'POST', body: { op: 'del' } }).then(async d => {
    if(!d.ok) return toast(d.error || '删除失败');
    await apsLoad(true);
    if(typeof SF !== 'undefined') SF.loaded = false;
    toast('已删除');
  });
};
/* v32.5：APS 用 const 声明，不会自动挂到 window；管理台 views-mod.js 需要按 window.APS 读取旧版帖列表 */
window.APS = APS;
