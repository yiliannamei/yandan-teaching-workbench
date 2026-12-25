/* ==========================================================
   views-mod.js · v29 帖子与数据管理台
   ----------------------------------------------------------
   面向管理员的帖子/话题/回帖统一治理入口：
     · 概览指标（总帖 / 话题 / 回帖 / 锁定 / 已删除 / 待审 / 孤儿附件）
     · 帖子管理台：按讨论区 / 状态 / 类型筛选，锁定·解锁·置顶·删除·恢复
     · 回收站：软删除项一键恢复或彻底清理
     · 维护清理：先 dry_run 展示清单，二次确认后执行
   严格对接 v30 后端契约：
     POST /api/social/op   {kind:"post"|"comment", id, pid?, op:"lock"|"unlock"|"delete"|"restore"|"pin"|"unpin", reason?}
     POST /api/posts/<id>/op  {op:"lock"|"unlock"|"pin"|"del"|"restore"|"reply-del"|"reply-restore", rid?, reason?}
     GET  /api/mod/trash    -> {ok:true, posts,social,comments,counts}
     GET  /api/mod/overview -> {ok:true, totals:{posts,replies,social_topics,social_comments,locked,deleted,pending_audit,orphan_attachments}, byzone:[...]}
     POST /api/admin/cleanup {dry_run:true|false}
   纯前端离线渲染，不请求外部站点；所有删除类动作二次确认。
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined') return;

  const MOD = window.MOD = {
    tab: 'posts', kind: 'all', zone: 'all', status: 'all', author: '', q: '', page: 1, size: 50,
    ov: null, ovLoading: false, ovAt: 0,
    authors: null, authorItems: [], authorsLoading: false,
    trash: null, trashLoading: false,
    cleanup: null, cleanupLoading: false, cleanupDone: null,
    busy: false
  };

  function isAdmin(){
    if(window.Net && Net.mode === 'server') return !!(typeof Net.isAdmin === 'function' ? Net.isAdmin() : (Net.me && Net.me.role === 'admin'));
    return typeof currentRole === 'function' ? currentRole() === 'admin' : true;
  }
  function isServer(){ return !!(window.Net && Net.mode === 'server'); }
  function e(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function zoneName(z){
    const zs = (window.Discuss && Discuss.zones) || {};
    if(zs[z] && zs[z].t) return zs[z].t;
    return ({ edu: '教育教学', media: '影音分享', tech: '电脑技术', study: '学习互助', wb: 'WorkBuddy', '未分区': '未分区' })[z] || z || '未分区';
  }
  function fmtDate(s){
    if(!s) return '—';
    return String(s).replace('T', ' ').slice(0, 16);
  }
  function shortId(id){
    const s = String(id || '');
    return s.length > 18 ? s.slice(0, 12) + '…' + s.slice(-4) : s;
  }
  function toast(m){ if(typeof window.toast === 'function') window.toast(m); }
  function render(){ if(window.App) try{ App.render(); }catch(err){ console.error(err); } }
  function confirmDo(msg){ return window.confirm ? window.confirm(msg) : true; }

  /* ---------- 数据加载 ---------- */
  function loadOverview(force){
    if(!isServer()) return Promise.resolve(null);
    if(MOD.ovLoading) return Promise.resolve(MOD.ov);
    if(!force && MOD.ov && Date.now() - MOD.ovAt < 15000) return Promise.resolve(MOD.ov);
    MOD.ovLoading = true;
    return Net.req('mod/overview').then(d => {
      MOD.ovLoading = false;
      if(d && d.ok){
        MOD.ov = d; MOD.ovAt = Date.now();
        /* 局部替换概览卡，不触发整页 render，避免驾驶舱按钮在点击时被反复重建 */
        const el = document.getElementById('mod-overview');
        if(el) el.outerHTML = overviewCard();
      }
      return d && d.ok ? d : null;
    }).catch(() => { MOD.ovLoading = false; return null; });
  }
  function loadAuthors(force){
    if(!isServer()) return Promise.resolve(null);
    if(MOD.authorsLoading) return Promise.resolve(MOD.authors);
    if(!force && MOD.authors && Date.now() - MOD.ovAt < 15000 && !MOD.author) return Promise.resolve(MOD.authors);
    MOD.authorsLoading = true;
    const suffix = MOD.author ? ('?author=' + encodeURIComponent(MOD.author)) : '';
    return Net.req('mod/authors' + suffix).then(d => {
      MOD.authorsLoading = false;
      if(d && d.ok){
        MOD.authors = d.authors || [];
        MOD.authorItems = d.items || [];
        MOD.ovAt = Date.now();
        render();
      }
      return d && d.ok ? d : null;
    }).catch(() => { MOD.authorsLoading = false; return null; });
  }
  function loadTrash(force){
    if(!isServer()) return Promise.resolve(null);
    if(MOD.trashLoading) return Promise.resolve(MOD.trash);
    if(!force && MOD.trash) return Promise.resolve(MOD.trash);
    MOD.trashLoading = true;
    return Net.req('mod/trash').then(d => {
      MOD.trashLoading = false;
      if(d && d.ok){ MOD.trash = d; render(); }
      return d && d.ok ? d : null;
    }).catch(() => { MOD.trashLoading = false; return null; });
  }
  function loadCleanup(){
    if(!isServer()) return Promise.resolve(null);
    MOD.cleanupLoading = true;
    return Net.req('admin/cleanup', { method: 'POST', body: { dry_run: true } }).then(d => {
      MOD.cleanupLoading = false;
      MOD.cleanup = d && d.ok ? d : null;
      if(!d || !d.ok) toast((d && d.error) || '预览清理清单失败');
      render();
      return MOD.cleanup;
    }).catch(() => { MOD.cleanupLoading = false; return null; });
  }
  /* 旧版归档帖来自 views-admin.js 的 APS（apsLoad 从 /api/posts 拉全量正文）；
     列表渲染时只在未加载过的情况下按需触发一次，避免「渲染→加载→再渲染」死循环。 */
  function ensureLegacyPosts(force){
    if(typeof apsLoad !== 'function' || typeof APS === 'undefined') return;
    if(APS.loading) return;
    if(force || !APS.loaded) apsLoad(!!force);
  }
  function refreshAll(){
    MOD.trash = null;
    ensureLegacyPosts(true);
    if(window.Social && typeof Social.load === 'function') Social.load();
    loadOverview(true); loadTrash(true);
    if(MOD.tab === 'authors' || MOD.author) loadAuthors(true);
    if(MOD.tab === 'cleanup') loadCleanup();
    render();
  }

  /* ---------- 指标（后端精确 snake_case 键名） ---------- */
  function totals(){
    const t = (MOD.ov && MOD.ov.totals) || {};
    const n = v => Number(v) || 0;
    return {
      posts: n(t.posts), replies: n(t.replies),
      social_topics: n(t.social_topics), social_comments: n(t.social_comments),
      locked: n(t.locked), deleted: n(t.deleted),
      pending_audit: n(t.pending_audit), orphan_attachments: n(t.orphan_attachments)
    };
  }

  /* ---------- 帖子管理台行数据（Social 实时话题 + 旧版帖子 + 评论） ---------- */
  function allRows(){
    const out = [];
    ensureLegacyPosts(false);
    const S = window.Social;
    if(S && S.posts){
      Object.keys(S.posts).forEach(k => {
        const p = S.posts[k];
        if(!p || typeof p !== 'object') return;
        out.push({
          id: p.id || k, kind: 'post', src: 'social', pid: '',
          title: p.title || '（无标题话题）', body: p.body || '',
          zone: p.zone || zoneName(p.board), board: p.board || '',
          author: p.author || '', at: p.at || '',
          locked: !!p.locked, pinned: !!p.pinned, deleted: !!p.deleted,
          status: p.status || (p.deleted ? 'deleted' : 'normal'),
          replies: (S.cmts && S.cmts[p.id] ? S.cmts[p.id].length : 0) || 0
        });
      });
    }
    if(typeof APS !== 'undefined' && APS.list && APS.list.length){
      APS.list.forEach(p => {
        out.push({
          id: p.id, kind: 'post', src: 'legacy', pid: '',
          title: p.title || '（无标题帖子）', body: p.body || '',
          zone: p.board || '未分区', board: p.board || '',
          author: p.author || '', at: p.createdAt || p.at || '',
          locked: !!p.locked, pinned: !!p.pinned, deleted: !!p.deleted,
          status: p.deleted ? 'deleted' : (p.modStatus || 'normal'),
          replies: p.replies || 0
        });
      });
    }
    if(S && S.cmts){
      Object.keys(S.cmts).forEach(pid => {
        (S.cmts[pid] || []).forEach(c => {
          if(!c || typeof c !== 'object') return;
          out.push({
            id: c.id, kind: 'comment', src: 'social', pid: pid,
            title: String(c.text || '（评论）').slice(0, 100), body: c.text || '',
            zone: (S.posts[pid] && S.posts[pid].zone) || '', board: '',
            author: c.author || '', at: c.at || '',
            locked: false, pinned: false, deleted: !!c.deleted,
            status: c.deleted ? 'deleted' : 'normal', replies: 0
          });
        });
      });
    }
    /* v32.4：把光影社区影音条目并入统一帖子管理台，管理员可检索、编辑、软删除 */
    const MH = window.MH;
    if(MH && Array.isArray(MH.items)){
      MH.items.forEach(it => {
        if(!it || it.deleted) return;
        out.push({
          id: it.id, kind: 'media', src: 'media', pid: '',
          title: it.title || '（未命名影音）', body: it.desc || '',
          zone: 'multimedia', board: it.kind || '影音',
          author: it.author || '', at: it.at || '',
          locked: false, pinned: false, deleted: false,
          status: it.status || 'approved',
          replies: (MH.comments && (MH.comments[it.id] || []).length) || 0
        });
      });
    }
    out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    return out;
  }
  function zonesInRows(){
    const z = {};
    allRows().forEach(r => { if(r.zone) z[r.zone] = 1; });
    if(MOD.ov && Array.isArray(MOD.ov.byzone)){
      MOD.ov.byzone.forEach(x => { if(x && x.zone) z[x.zone] = 1; });
    }
    return Object.keys(z).sort();
  }
  function filteredRows(){
    const q = String(MOD.q || '').trim().toLowerCase();
    return allRows().filter(r => {
      if(MOD.kind !== 'all' && r.kind !== MOD.kind) return false;
      if(MOD.zone !== 'all' && r.zone !== MOD.zone) return false;
      if(MOD.author && r.author !== MOD.author) return false;
      if(MOD.status === 'locked' && !r.locked) return false;
      if(MOD.status === 'pinned' && !r.pinned) return false;
      if(MOD.status === 'deleted' && !r.deleted) return false;
      if(MOD.status === 'pending' && !/pending|待审/.test(String(r.status))) return false;
      if(MOD.status === 'normal' && (r.locked || r.pinned || r.deleted || /pending|待审/.test(String(r.status)))) return false;
      if(q){
        const hay = [r.title, r.body, r.author, r.zone, zoneName(r.zone), r.board, r.id].join(' ').toLowerCase();
        if(hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  /* ---------- 操作统一入口（按 src 分流到正确接口） ---------- */
  async function doOp(r, op, reason){
    if(!isAdmin()){ toast('仅管理员可执行'); return false; }
    if(!r || !r.id) return false;
    MOD.busy = true; render();
    let d = null;
    try{
      if(r.kind === 'media'){
        d = await Net.req('mod/act',
          { method: 'POST', body: { type: 'media', id: r.id, op, reason } });
      }else if(r.kind === 'comment'){
        if(r.src === 'media'){
          d = await Net.req('mod/act', { method: 'POST',
            body: { type: 'media_comment', id: r.id, pid: r.pid, op, reason } });
        }else if(r.src === 'legacy'){
          const backendOp = op === 'delete' ? 'reply-del' : 'reply-restore';
          d = await Net.req('posts/' + encodeURIComponent(r.pid) + '/op',
            { method: 'POST', body: { op: backendOp, rid: r.id, reason } });
        }else{
          d = await Net.req('social/op',
            { method: 'POST', body: { kind: 'comment', id: r.id, pid: r.pid, op, reason } });
        }
      }else if(r.src === 'legacy'){
        const backendOp = op === 'unpin' ? 'pin' : (op === 'delete' ? 'del' : op);
        d = await Net.req('posts/' + encodeURIComponent(r.id) + '/op',
          { method: 'POST', body: { op: backendOp, reason } });
      }else{
        d = await Net.req('social/op',
          { method: 'POST', body: { kind: 'post', id: r.id, op, reason } });
      }
    }catch(err){ d = { ok: false, error: err.message || '请求失败' }; }
    MOD.busy = false;
    if(!d || !d.ok){ toast((d && d.error) || '操作失败'); render(); return false; }
    /* 同步本地影音缓存，保证管理台与光影社区立即反映状态 */
    if(r.kind === 'media' && window.MH && Array.isArray(MH.items)){
      if(op === 'delete') MH.items = MH.items.filter(x => x.id !== r.id);
      else if(op === 'restore') Net.req('kv?ns=multimedia').then(kv => {
        if(kv && kv.ok && kv.data && kv.data['item_' + r.id]){
          const it = kv.data['item_' + r.id];
          if(!MH.items.some(x => x.id === it.id)) MH.items.unshift(it);
        }
      }).catch(() => {});
    }
    /* 同步本地 Social 缓存，保证讨论区与详情页立即反映状态 */
    if(window.Social){
      if(r.kind === 'post' && r.src === 'social' && Social.posts[r.id]){
        const p = Social.posts[r.id];
        if(op === 'lock') p.locked = true;
        else if(op === 'unlock') p.locked = false;
        else if(op === 'pin') p.pinned = true;
        else if(op === 'unpin') p.pinned = false;
        else if(op === 'delete') p.deleted = true;
        else if(op === 'restore') p.deleted = false;
      }
      if(r.kind === 'comment' && r.src === 'social' && Array.isArray(Social.cmts[r.pid])){
        const c = Social.cmts[r.pid].find(x => x && x.id === r.id);
        if(c){ c.deleted = op === 'delete'; }
      }
    }
    if(r.src === 'legacy' && typeof apsLoad === 'function') apsLoad(true);
    loadOverview(true); loadTrash(true); render();
    return true;
  }

  /* ---------- 概览卡（管理驾驶舱 & 管理台复用） ---------- */
  function overviewCard(){
    const t = totals();
    const items = [
      ['总帖', t.posts + t.social_topics, 'posts', `旧版 ${t.posts} · 话题 ${t.social_topics}`],
      ['话题', t.social_topics, 'social', '未删除 social 话题'],
      ['回帖', t.replies + t.social_comments, 'comments', `旧版 ${t.replies} · 评论 ${t.social_comments}`],
      ['锁定', t.locked, 'locked', '禁止新增回帖'],
      ['已删除', t.deleted, 'deleted', '四类软删总数'],
      ['待审', t.pending_audit, 'pending', '全站待审核'],
      ['孤儿附件', t.orphan_attachments, 'orphans', '无引用附件登记']
    ];
    return `<section class="mod-overview" id="mod-overview" aria-label="帖子与数据管理">
      <div class="mod-ov-head">
        <div>
          <div class="mod-kicker">CONTENT GOVERNANCE · 数据治理</div>
          <h2>帖子与数据管理</h2>
          <p>全校帖子、话题与回帖一处维护：锁定、置顶、删除、恢复与孤儿附件清理，全部留痕可逆。</p>
        </div>
        <div class="mod-ov-acts">
          <button type="button" class="btn sm primary" data-act="mod-go" data-tab="posts">打开管理台</button>
          <button type="button" class="btn sm" data-act="mod-go" data-tab="authors">发布者数据</button>
          <button type="button" class="btn sm primary" data-act="mod-add">＋ 添加帖子</button>
          <button type="button" class="btn sm" data-act="mod-go" data-tab="trash">回收站</button>
          <button type="button" class="btn sm ghost" data-act="mod-go" data-tab="cleanup">维护清理</button>
        </div>
      </div>
      <div class="mod-ov-kpis">
        ${items.map(([label, n, key, tip]) => `<div class="mod-kpi" data-mod-kpi="${key}" title="${e(tip)}">
          <span>${e(label)}</span><b>${e(String(n))}</b><small>${e(tip)}</small></div>`).join('')}
      </div>
      ${MOD.ov && Array.isArray(MOD.ov.byzone) && MOD.ov.byzone.length ? `<div class="mod-byzone">
        <b>按讨论区分布</b>
        ${MOD.ov.byzone.slice(0, 8).map(z => `<span class="mod-zone-chip">${e(zoneName(z.zone))} ${z.posts} 帖${z.locked ? ' · ' + z.locked + ' 锁' : ''}${z.deleted ? ' · ' + z.deleted + ' 删' : ''}${z.orphan_attachments ? ' · ' + z.orphan_attachments + ' 孤儿' : ''}</span>`).join('')}
      </div>` : ''}
    </section>`;
  }

  /* ---------- 帖子管理台 ---------- */
  function manageTab(){
    const list = filteredRows();
    const zones = zonesInRows();
    const pages = Math.max(1, Math.ceil(list.length / MOD.size));
    if(MOD.page > pages) MOD.page = pages;
    const show = list.slice((MOD.page - 1) * MOD.size, MOD.page * MOD.size);
    return `<div class="card mod-card">
      <div class="card-h">
        <div class="card-t">帖子管理台 <small>共 ${allRows().length} 条 · 当前显示 ${list.length} 条</small></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn sm ghost" data-act="mod-refresh">刷新数据</button>
          <button type="button" class="btn sm primary" data-act="mod-add">＋ 添加帖子</button>
          <button type="button" class="btn sm" data-act="mod-go" data-tab="authors">发布者数据</button>
          <button type="button" class="btn sm" data-act="mod-go" data-tab="trash">回收站</button>
        </div>
      </div>
      ${MOD.author ? `<div class="banner" style="margin-bottom:10px">当前仅显示发布者 <b>${e(MOD.author)}</b> 的内容 · <button type="button" class="btn xs ghost" data-act="mod-author-clear">清除筛选</button></div>` : ''}
      <div class="mod-filters">
        <label>类型
          <select data-act="mod-filter" data-k="kind">
            ${[['全部类型', 'all'], ['话题 / 帖子', 'post'], ['评论 / 回帖', 'comment'], ['光影影音', 'media']]
              .map(([t, v]) => `<option value="${v}" ${MOD.kind === v ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </label>
        <label>讨论区
          <select data-act="mod-filter" data-k="zone">
            <option value="all">全部讨论区</option>
            ${zones.map(z => `<option value="${e(z)}" ${MOD.zone === z ? 'selected' : ''}>${e(zoneName(z))}</option>`).join('')}
          </select>
        </label>
        <label>状态
          <select data-act="mod-filter" data-k="status">
            ${[['全部状态', 'all'], ['仅已锁定', 'locked'], ['仅置顶', 'pinned'], ['正常', 'normal'], ['已删除', 'deleted'], ['待审', 'pending']]
              .map(([t, v]) => `<option value="${v}" ${MOD.status === v ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
        </label>
        <label class="mod-search">搜索标题 / 作者 / ID
          <input type="search" data-act="mod-search" value="${e(MOD.q)}" placeholder="输入关键词…" aria-label="搜索帖子">
        </label>
      </div>
      ${show.length ? `<div class="mod-table-wrap">
        <table class="adm-tb mod-tb">
          <thead><tr><th>内容</th><th style="width:120px">讨论区</th><th style="width:84px">作者</th><th style="width:90px">状态</th><th style="width:300px">操作</th></tr></thead>
          <tbody>${show.map(r => `<tr class="${r.deleted ? 'is-del' : ''}" data-mod-row="${e(r.kind + ':' + r.src + ':' + r.id)}">
            <td><div class="adm-tt">${e(r.title)}</div>
              <div class="adm-sub">${e(r.kind === 'comment' ? '评论' : (r.kind === 'media' ? '影音' : (r.src === 'social' ? '话题' : '旧版帖')))} · ${e(shortId(r.id))} · ${e(fmtDate(r.at))}${r.pid ? ' · 话题 ' + e(shortId(r.pid)) : ''}</div></td>
            <td><div>${e(zoneName(r.zone))}</div><div class="adm-sub">${e(r.board || '')}</div></td>
            <td>${r.author ? `<button type="button" class="mod-author-chip btn xs ghost" data-act="mod-author-view" data-author="${e(r.author)}" title="查看该发布者全部数据">${e(r.author)}</button>` : '—'}</td>
            <td>${r.locked ? '<span class="mod-flag lock">已锁定</span>' : ''}${r.pinned ? '<span class="mod-flag pin">置顶</span>' : ''}
              ${r.deleted ? '<span class="mod-flag del">已删除</span>' : ''}
              ${/pending|待审/.test(String(r.status)) ? '<span class="mod-flag pend">待审</span>' : ''}
              ${!r.locked && !r.pinned && !r.deleted && !/pending|待审/.test(String(r.status)) ? '<span class="adm-dim">正常</span>' : ''}</td>
            <td class="mod-ops">
              ${r.kind === 'post' ? `<button type="button" class="btn xs ghost" data-act="mod-edit" data-kind="${r.kind}" data-src="${r.src}" data-pid="${e(r.pid)}" data-id="${e(r.id)}" data-title="${e(r.title)}" title="编辑该话题">编辑</button>
              <button type="button" class="btn xs ghost" data-act="mod-op" data-kind="${r.kind}" data-src="${r.src}" data-pid="${e(r.pid)}" data-id="${e(r.id)}" data-op="${r.locked ? 'unlock' : 'lock'}" data-title="${e(r.title)}">${r.locked ? '解锁' : '锁定'}</button>
              <button type="button" class="btn xs ghost" data-act="mod-op" data-kind="${r.kind}" data-src="${r.src}" data-pid="${e(r.pid)}" data-id="${e(r.id)}" data-op="pin" data-title="${e(r.title)}">${r.pinned ? '取消置顶' : '置顶'}</button>` : (r.kind === 'media' ? `<button type="button" class="btn xs ghost" data-act="mod-media-edit" data-id="${e(r.id)}" data-title="${e(r.title)}" title="编辑影音标题与简介">编辑</button>` : `<button type="button" class="btn xs ghost" data-act="mod-edit" data-kind="${r.kind}" data-src="${r.src}" data-pid="${e(r.pid)}" data-id="${e(r.id)}" data-title="${e(r.title)}" title="编辑该回复">编辑</button>`)}
              ${r.deleted
                ? `<button type="button" class="btn xs" data-act="mod-op" data-kind="${r.kind}" data-src="${r.src}" data-pid="${e(r.pid)}" data-id="${e(r.id)}" data-op="restore" data-title="${e(r.title)}">恢复</button>`
                : `<button type="button" class="btn xs danger" data-act="mod-op" data-kind="${r.kind}" data-src="${r.src}" data-pid="${e(r.pid)}" data-id="${e(r.id)}" data-op="delete" data-title="${e(r.title)}">删除</button>`}
            </td>
          </tr>`).join('')}</tbody>
        </table>
      </div>` : emptyBox('当前筛选下没有条目', '可切换讨论区或状态，或点击「刷新数据」')}
      ${pages > 1 ? `<div class="mod-pager" role="navigation" aria-label="帖子管理分页">
        <button type="button" class="btn xs ghost" data-act="mod-page" data-p="${MOD.page - 1}" ${MOD.page <= 1 ? 'disabled' : ''}>上一页</button>
        <span>第 ${MOD.page} / ${pages} 页 · 每页 ${MOD.size} 条</span>
        <button type="button" class="btn xs ghost" data-act="mod-page" data-p="${MOD.page + 1}" ${MOD.page >= pages ? 'disabled' : ''}>下一页</button>
      </div>` : ''}
      <div class="note" style="margin-top:10px">锁帖后该话题回帖框给出明确只读提示；删除是软删除，可在「回收站」一键恢复。</div>
    </div>`;
  }

  /* ---------- 回收站 ---------- */
  function normalizeTrash(){
    const d = MOD.trash;
    if(!d) return [];
    const out = [];
    [['posts', 'post', 'legacy'], ['social', 'post', 'social'], ['comments', 'comment', ''], ['media', 'media', 'media']].forEach(([key, kind, fallbackSrc]) => {
      (Array.isArray(d[key]) ? d[key] : []).forEach(it => {
        if(!it || typeof it !== 'object') return;
        /* 后端 /api/mod/trash 的 media 项把影音类别放在 it.kind（music/short/...），
           而 it.type 才是治理类型 'media'。此处固定产出 kind:'media'/src:'media'，
           否则「一键恢复」会误走 social/op 而找不到 multimedia#item_*；
           原类别保留在 subKind 供列表展示。 */
        out.push({
          id: it.id || '',
          kind: key === 'media' ? 'media' : (it.kind || kind),
          src: key === 'media' ? 'media' : (it.src || fallbackSrc),
          subKind: key === 'media' ? (it.kind || it.type || '') : '',
          pid: it.pid || '', title: it.title || it.text || '（无标题条目）',
          zone: it.zone || '', author: it.author || '',
          at: it.deletedAt || it.at || ''
        });
      });
    });
    out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    return out;
  }
  function trashTab(){
    const list = normalizeTrash();
    const c = (MOD.trash && MOD.trash.counts) || {};
    return `<div class="card mod-card">
      <div class="card-h">
        <div class="card-t">回收站 <small>${c.total != null ? c.total : list.length} 条 · 帖子 ${c.posts || 0} / 话题 ${c.social || 0} / 评论 ${c.comments || 0} / 影音 ${c.media || 0}</small></div>
        <button type="button" class="btn sm ghost" data-act="mod-refresh">刷新回收站</button>
      </div>
      ${MOD.trashLoading ? '<div class="empty">正在加载回收站…</div>' :
        list.length ? `<div class="mod-table-wrap"><table class="adm-tb mod-tb">
          <thead><tr><th style="width:96px">类型</th><th>内容</th><th style="width:100px">作者</th><th style="width:140px">删除时间</th><th style="width:110px">操作</th></tr></thead>
          <tbody>${list.map(it => `<tr>
            <td>${e(({ post: (it.src === 'social' ? '话题' : '旧版帖'), comment: '评论', media: '影音' })[it.kind] || it.kind)}${it.subKind ? ' · ' + e(it.subKind) : ''}</td>
            <td><div class="adm-tt">${e(String(it.title).slice(0, 120))}</div>
              <div class="adm-sub">${e(zoneName(it.zone))} · ${e(shortId(it.id))}${it.pid ? ' · 话题 ' + e(shortId(it.pid)) : ''}</div></td>
            <td>${e(it.author || '—')}</td>
            <td class="adm-sub">${e(fmtDate(it.at))}</td>
            <td class="mod-ops">
              <button type="button" class="btn xs" data-act="mod-restore" data-kind="${e(it.kind)}" data-src="${e(it.src)}" data-pid="${e(it.pid)}" data-id="${e(it.id)}" data-title="${e(it.title)}">一键恢复</button>
            </td>
          </tr>`).join('')}</tbody>
        </table></div>` : emptyBox('回收站是空的', '删除的帖子、话题和回帖会先到这里，随时可恢复')}
      <div class="note" style="margin-top:10px">「一键恢复」放回原位置；超过 30 天的软删除项可在「维护清理」中预览并确认清理。</div>
    </div>`;
  }

  /* ---------- 维护清理（dry_run 预览 → 二次确认） ---------- */
  function cleanupList(){
    const d = MOD.cleanup;
    if(!d) return [];
    const p = d.plan || {};
    const arr = (Array.isArray(d.orphan_attachments) ? d.orphan_attachments : [])
      .concat(Array.isArray(d.expired_trash) ? d.expired_trash : []);
    if(arr.length) return arr;
    return ['orphan_attachments', 'expired_posts', 'expired_social', 'expired_comments']
      .reduce((a, k) => a.concat(Array.isArray(p[k]) ? p[k] : []), []);
  }
  function cleanupTab(){
    const d = MOD.cleanup;
    const c = (d && (d.counts || d.cleaned)) || {};
    const items = cleanupList();
    return `<div class="card mod-card">
      <div class="card-h">
        <div class="card-t">维护清理 <small>先预览清单，再二次确认执行</small></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn sm" data-act="mod-cleanup-preview">重新预览（dry_run）</button>
          <button type="button" class="btn sm danger" data-act="mod-cleanup-run" ${c.total ? '' : 'disabled'}>执行清理</button>
        </div>
      </div>
      <div class="row-s" style="margin-bottom:10px">清理范围：无引用孤儿附件登记 + 超过 ${d && d.days ? d.days : 30} 天的回收站项。默认 <code>dry_run=true</code> 只出清单，不改动数据；<b>不删除 share_files 物理文件（含音频）</b>。</div>
      ${MOD.cleanupDone ? `<div class="banner" style="margin-bottom:10px">${e(MOD.cleanupDone)}</div>` : ''}
      ${MOD.cleanupLoading ? '<div class="empty">正在生成清理清单…</div>' :
        !d ? '<div class="empty">尚未预览，点击「重新预览（dry_run）」查看将清理的条目</div>' :
        `<div class="mod-cleanup-sum">
          <span>孤儿附件 <b>${c.orphan_attachments || 0}</b></span>
          <span>过期旧版帖 <b>${c.expired_posts || 0}</b></span>
          <span>过期话题 <b>${c.expired_social || 0}</b></span>
          <span>过期评论 <b>${c.expired_comments || 0}</b></span>
          <span>合计 <b>${c.total || 0}</b></span>
        </div>`}
      ${d && items.length ? `<div class="mod-table-wrap"><table class="adm-tb mod-tb">
        <thead><tr><th style="width:96px">类型</th><th>条目</th><th style="width:160px">原因</th></tr></thead>
        <tbody>${items.slice(0, 100).map(it => {
          const o = (it && typeof it === 'object') ? it : { title: String(it) };
          return `<tr><td>${e(o.kind || o.src || '待清理')}</td>
            <td><div class="adm-tt">${e(o.title || o.label || o.name || o.path || shortId(o.id))}</div>
              <div class="adm-sub">${e(shortId(o.id || o.attach_id || ''))}</div></td>
            <td class="adm-sub">${e(o.reason || o.detail || o.zone || (o.deletedAt ? '过期 ' + fmtDate(o.deletedAt) : '无引用 / 过期'))}</td></tr>`;
        }).join('')}</tbody>
      </table></div>` : (d && !MOD.cleanupLoading && c.total ? '' : (d && !MOD.cleanupLoading && !c.total ? emptyBox('当前没有需要清理的条目') : ''))}
    </div>`;
  }

  /* ---------- 发布者数据（按作者汇总与逐条维护） ---------- */
  const ROLE_LABEL = {
    admin: '超级管理员', schooladmin: '学校管理员', leader: '学校领导', bureau: '教委领导',
    teacher: '教师', student: '学生', visitor: '访客', family: '家长', guest: '访客'
  };
  function authorsTab(){
    const list = Array.isArray(MOD.authors) ? MOD.authors : [];
    const items = Array.isArray(MOD.authorItems) ? MOD.authorItems : [];
    return `<div class="card mod-card">
      <div class="card-h">
        <div class="card-t">发布者数据 <small>按发布者汇总全校帖子、回复与影音，点发布者可逐条维护</small></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn sm ghost" data-act="mod-authors-refresh">刷新数据</button>
          <button type="button" class="btn sm primary" data-act="mod-add">＋ 添加帖子</button>
        </div>
      </div>
      ${MOD.authorsLoading && !list.length ? '<div class="empty">正在加载发布者数据…</div>' :
        `<div class="mod-table-wrap"><table class="adm-tb mod-tb">
          <thead><tr><th style="width:130px">发布者</th><th style="width:100px">角色</th><th style="width:80px">帖子/话题</th><th style="width:80px">回复</th><th style="width:80px">影音</th><th style="width:80px">待审</th><th style="width:140px">最近活跃</th><th style="width:150px">操作</th></tr></thead>
          <tbody>${list.map(a => `<tr class="${MOD.author === a.name ? 'is-on' : ''}">
            <td><b>${e(a.name)}</b></td>
            <td class="adm-sub">${e(ROLE_LABEL[a.role] || a.role || '—')}</td>
            <td>${a.posts || 0}</td><td>${a.replies || 0}</td><td>${a.media || 0}</td>
            <td>${a.pending ? `<span class="mod-flag pend">${a.pending} 待审</span>` : '0'}</td>
            <td class="adm-sub">${e(fmtDate(a.lastAt))}</td>
            <td class="mod-ops"><button type="button" class="btn xs ${MOD.author === a.name ? 'primary' : 'ghost'}" data-act="mod-author-view" data-author="${e(a.name)}">查看全部 ${a.total || 0} 条</button></td>
          </tr>`).join('')}</tbody>
        </table></div>`}
      ${MOD.author ? `<div style="margin-top:16px">
        <div class="card-h" style="padding:0 0 8px">
          <div class="card-t">${e(MOD.author)} 的全部内容 <small>共 ${items.length} 条 · 含已删除项，可直接编辑 / 删除 / 恢复</small></div>
          <button type="button" class="btn xs ghost" data-act="mod-author-clear">清除筛选</button>
        </div>
        ${items.length ? `<div class="mod-table-wrap"><table class="adm-tb mod-tb">
          <thead><tr><th style="width:90px">类型</th><th>内容</th><th style="width:120px">讨论区</th><th style="width:90px">状态</th><th style="width:220px">操作</th></tr></thead>
          <tbody>${items.map(r => `<tr class="${r.deleted ? 'is-del' : ''}">
            <td class="adm-sub">${e(({ post: '话题', comment: '回复', media: '影音' })[r.kind] || r.kind)}${r.src === 'legacy' ? ' · 旧版' : ''}</td>
            <td><div class="adm-tt">${e(String(r.title || '').slice(0, 120))}</div>
              <div class="adm-sub">${e(shortId(r.id))} · ${e(fmtDate(r.at))}${r.pid ? ' · 所属 ' + e(shortId(r.pid)) : ''}</div></td>
            <td class="adm-sub">${e(zoneName(r.zone))}</td>
            <td>${r.deleted ? '<span class="mod-flag del">已删除</span>' : ''}${/pending|待审/.test(String(r.status)) ? '<span class="mod-flag pend">待审</span>' : ''}${!r.deleted && !/pending|待审/.test(String(r.status)) ? '<span class="adm-dim">正常</span>' : ''}</td>
            <td class="mod-ops">
              <button type="button" class="btn xs ghost" data-act="mod-edit" data-kind="${e(r.kind)}" data-src="${e(r.src)}" data-pid="${e(r.pid)}" data-id="${e(r.id)}" data-title="${e(r.title)}">编辑</button>
              ${r.deleted
                ? `<button type="button" class="btn xs" data-act="mod-op" data-kind="${e(r.kind)}" data-src="${e(r.src)}" data-pid="${e(r.pid)}" data-id="${e(r.id)}" data-op="restore" data-title="${e(r.title)}">恢复</button>`
                : `<button type="button" class="btn xs danger" data-act="mod-op" data-kind="${e(r.kind)}" data-src="${e(r.src)}" data-pid="${e(r.pid)}" data-id="${e(r.id)}" data-op="delete" data-title="${e(r.title)}">删除</button>`}
            </td>
          </tr>`).join('')}</tbody>
        </table></div>` : emptyBox('该发布者暂无内容')}
      </div>` : ''}
      <div class="note" style="margin-top:10px">发布者数据来自服务端实时汇总（旧版帖子/回帖、社区话题/回帖、光影影音/评论）；所有编辑与删除均留痕，删除进回收站可恢复。</div>
    </div>`;
  }

  /* ---------- 主视图 ---------- */
  Views.mod = function(){
    if(!isAdmin()){
      return `<div class="page-head"><div><h1 class="page-title">帖子与数据管理</h1>
          <div class="page-sub">仅管理员可见</div></div></div>
        <div class="card">${emptyBox('需要管理员身份', '请登录管理员账号后打开帖子管理台')}
          <div style="padding:0 18px 18px"><button type="button" class="btn primary" data-act="net-login">登录管理员</button></div></div>`;
    }
    if(isServer()) loadOverview(false);
    const tab = MOD.tab || 'posts';
    if(isServer() && tab === 'authors' && !MOD.authors) loadAuthors(true);
    const tabs = [['posts', '帖子管理台'], ['authors', '发布者数据'], ['trash', '回收站'], ['cleanup', '维护清理']];
    return `<div class="page-head">
      <div><h1 class="page-title">帖子与数据管理</h1>
        <div class="page-sub">按发布者维护 · 添加 / 编辑 / 删除 / 锁定 / 置顶 / 回收站恢复 —— 帖子数据一处维护</div></div>
      <div class="page-actions"><button type="button" class="btn sm ghost" data-act="route" data-route="adminhub">返回校务管理</button></div>
    </div>
    ${overviewCard()}
    <div class="adm-tabs" style="margin-top:14px">
      ${tabs.map(([k, t]) => `<button type="button" class="adm-tab ${k === tab ? 'on' : ''}" data-act="mod-tab" data-tab="${k}">${t}</button>`).join('')}
    </div>
    ${tab === 'trash' ? trashTab() : (tab === 'cleanup' ? cleanupTab() : (tab === 'authors' ? authorsTab() : manageTab()))}`;
  };

  /* ---------- 动作 ---------- */
  Actions['mod-go'] = ds => {
    MOD.tab = ds.tab || 'posts';
    if(ds.tab === 'trash') loadTrash(true);
    if(ds.tab === 'authors') loadAuthors(true);
    if(ds.tab === 'cleanup' && !MOD.cleanup) loadCleanup();
    if(App.route === 'mod') render(); else App.go('mod');
  };
  Actions['mod-tab'] = ds => {
    MOD.tab = ds.tab || 'posts';
    if(MOD.tab === 'trash') loadTrash(true);
    if(MOD.tab === 'authors') loadAuthors(true);
    if(MOD.tab === 'cleanup' && !MOD.cleanup) loadCleanup();
    render();
  };
  Actions['mod-refresh'] = () => refreshAll();
  /* 管理台直接编辑光影影音标题与简介 */
  Actions['mod-media-edit'] = ds => {
    if(!isAdmin()){ toast('仅管理员可执行'); return; }
    const it = window.MH && MH.items && MH.items.find(x => x.id === ds.id);
    if(!it){ toast('影音数据尚未就绪，请点击「刷新数据」'); return; }
    const h = '<div class="modal-head"><h3>编辑影音</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="dz-form">'
      +   '<label for="mod-m-title">影音标题</label>'
      +   '<input id="mod-m-title" maxlength="120" value="' + e(it.title || '') + '">'
      +   '<label for="mod-m-desc">简介</label>'
      +   '<textarea id="mod-m-desc" rows="6" maxlength="20000">' + e(it.desc || '') + '</textarea>'
      +   '<p class="dz-tip">仅修改标题与简介，保留原文件、播放与审核状态。</p>'
      + '</div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>'
      +   '<button class="btn primary" data-act="mod-media-save" data-id="' + e(it.id) + '">保存修改</button></div>';
    if(typeof openModal === 'function') openModal(h, true);
  };
  Actions['mod-media-save'] = async ds => {
    const title = String((document.getElementById('mod-m-title') || {}).value || '').trim();
    const desc = String((document.getElementById('mod-m-desc') || {}).value || '');
    if(title.length < 2){ toast('标题至少写 2 个字'); return; }
    const d = await Net.req('media/self-op', { method: 'POST',
      body: { id: ds.id, op: 'edit', title, desc } });
    if(!d || !d.ok){ toast((d && d.error) || '保存失败'); return; }
    if(window.MH && MH.items){
      const it = MH.items.find(x => x.id === ds.id);
      if(it){ it.title = title; it.desc = desc; }
    }
    if(typeof closeModal === 'function') closeModal();
    toast('修改已保存');
    refreshAll();
  };
  Actions['mod-filter'] = (ds, el) => { MOD[ds.k] = el.value; MOD.page = 1; render(); };
  Actions['mod-page'] = ds => { MOD.page = Math.max(1, +ds.p || 1); render(); };
  let searchTimer = null;
  document.addEventListener('input', ev => {
    const t = ev.target;
    if(!t || !t.matches || !t.matches('[data-act="mod-search"]')) return;
    const val = t.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { MOD.q = val; render(); }, 260);
  });

  /* v31.2：帖子管理台编辑入口 —— 复用社区编辑闭环（history / 保留审核状态 / 审计 / 实时通知）；
     行数据不在 Social.posts 时按需从 /api/kv?ns=social 加载后再调用 cm-edit，避免「点了没反应」。 */
  Actions['mod-edit'] = async ds => {
    if(!isAdmin()){ toast('仅管理员可执行'); return; }
    if(!ds || !ds.id) return;
    if(ds.kind === 'media'){ if(Actions['mod-media-edit']) Actions['mod-media-edit'](ds); return; }
    /* 旧版帖子 / 旧版回复 / 影音评论：统一走服务端强校验的管理员编辑接口 */
    if(ds.src === 'legacy' || (ds.kind === 'comment' && ds.src === 'media')){
      let body = '', title = '';
      if(ds.src === 'legacy' && ds.kind === 'post'){
        title = ds.title || '';
        /* 列表/发布者汇总里的 body 被截断到 300 字，编辑前必须按 id 拉完整正文，
           否则保存会把旧版帖正文清空。 */
        try{
          const post = await Net.req('posts/' + encodeURIComponent(ds.id));
          if(post && post.ok && post.post){
            title = post.post.title || title;
            body = post.post.body || '';
          }else{
            const rows = (typeof APS !== 'undefined' && APS.list ? APS.list : []);
            const ap = rows.find(x => x.id === ds.id);
            title = ap ? (ap.title || title) : title;
            body = ap ? (ap.body || '') : '';
          }
        }catch(err){}
      }else{
        body = ds.title || '';
        try{
          const kv = await Net.req(ds.src === 'media' ? 'kv?ns=multimedia' : 'kv?ns=social');
          if(kv && kv.ok && kv.data){
            const arr = kv.data['cmt_' + ds.pid] || [];
            const c = arr.find(x => x && x.id === ds.id);
            if(c) body = c.text || c.body || body;
          }
        }catch(err){}
      }
      const h = '<div class="modal-head"><h3>编辑' + (ds.kind === 'comment' ? '回复' : '帖子') + '</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
        + '<div class="dz-form">'
        + (ds.kind === 'post' ? '<label for="mod-t-title">标题</label><input id="mod-t-title" maxlength="120" value="' + e(title) + '">' : '')
        +   '<label for="mod-t-body">' + (ds.kind === 'comment' ? '回复内容' : '正文') + '</label>'
        +   '<textarea id="mod-t-body" rows="8" maxlength="20000">' + e(body) + '</textarea>'
        + '</div>'
        + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>'
        +   '<button class="btn primary" data-act="mod-text-save" data-kind="' + e(ds.kind) + '" data-src="' + e(ds.src) + '" data-pid="' + e(ds.pid) + '" data-id="' + e(ds.id) + '">保存修改</button></div>';
      if(typeof openModal === 'function') openModal(h, true);
      return;
    }
    let p = window.Social && Social.posts && Social.posts[ds.id];
    if(!p && isServer() && window.Net && typeof Net.req === 'function'){
      try{
        const d = await Net.req('kv?ns=social');
        if(d && d.ok && d.data && window.Social){
          if(!Social.posts) Social.posts = {};
          Object.keys(d.data).forEach(k => {
            if(k.indexOf('post_') === 0) Social.posts[k.slice(5)] = d.data[k];
          });
          Social.loaded = true;
          p = Social.posts[ds.id];
        }
      }catch(err){ /* 加载失败时再由 Social.load(true) 兜底 */ }
    }
    if(!p && window.Social && typeof Social.load === 'function'){
      try{ await Social.load(true); p = Social.posts[ds.id]; }catch(err){}
    }
    if(!p){ toast('未找到该话题数据（旧版归档帖暂不支持编辑），请点击「刷新数据」后重试'); return; }
    if(p.deleted){ toast('该话题已删除，请先在回收站恢复后再编辑'); return; }
    if(!Actions['cm-edit']){ toast('编辑表单暂不可用'); return; }
    Actions['cm-edit']({ id: p.id }, function(){
      if(window.Social && typeof Social.load === 'function') Social.load(true);
      refreshAll();
    });
  };
  Actions['mod-text-save'] = async ds => {
    if(!isAdmin()){ toast('仅管理员可执行'); return; }
    const title = String((document.getElementById('mod-t-title') || {}).value || '').trim();
    const body = String((document.getElementById('mod-t-body') || {}).value || '').trim();
    if(ds.kind === 'comment' && !body){ toast('回复内容不能为空'); return; }
    if(ds.kind === 'post' && title.length < 4){ toast('标题至少写 4 个字'); return; }
    const d = (ds.src === 'legacy' && ds.kind === 'post')
      ? await Net.req('posts/' + encodeURIComponent(ds.id) + '/op',
          { method: 'POST', body: { op: 'edit', title, body } })
      : await Net.req('reply/self-op', { method: 'POST',
          body: { id: ds.id, pid: ds.pid, src: ds.src, op: 'edit', text: body } });
    if(!d || !d.ok){ toast((d && d.error) || '保存失败'); return; }
    if(typeof closeModal === 'function') closeModal();
    toast('修改已保存');
    if(ds.src === 'legacy' && typeof apsLoad === 'function') apsLoad(true);
    refreshAll();
  };
  /* 管理员添加 / 代发帖子：可指定发布者、45 区与审核状态 */
  Actions['mod-add'] = async () => {
    if(!isAdmin()){ toast('仅管理员可执行'); return; }
    let names = (MOD.authors || []).map(a => a.name);
    if(!names.length && isServer()){
      try{
        const d = await Net.req('mod/authors');
        if(d && d.ok){ MOD.authors = d.authors || []; names = MOD.authors.map(a => a.name); }
      }catch(err){}
    }
    if(!names.length && Net.me && Net.me.name) names.unshift(Net.me.name);
    const zs = (window.Discuss && Discuss.zones) || {};
    const zoneKeys = Object.keys(zs);
    const zoneOpts = zoneKeys.length
      ? zoneKeys.map(k => `<option value="${e(k)}">${e(zs[k].t || k)}</option>`).join('')
      : '<option value="teaching">教育教学</option><option value="growth">教师成长</option><option value="research">教研活动</option>';
    const h = '<div class="modal-head"><h3>＋ 添加帖子（管理员代发）</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="dz-form">'
      +   '<label for="mod-add-author">发布者</label>'
      +   '<select id="mod-add-author">' + names.map(n => `<option value="${e(n)}" ${Net.me && n === Net.me.name ? 'selected' : ''}>${e(n)}</option>`).join('') + '</select>'
      +   '<label for="mod-add-zone">讨论区</label>'
      +   '<select id="mod-add-zone">' + zoneOpts + '</select>'
      +   '<label for="mod-add-title">标题</label>'
      +   '<input id="mod-add-title" maxlength="120" placeholder="把要讨论的问题或通知写清楚（至少 4 个字）">'
      +   '<label for="mod-add-body">正文</label>'
      +   '<textarea id="mod-add-body" rows="8" maxlength="20000" placeholder="输入帖子正文…"></textarea>'
      +   '<label for="mod-add-status">审核状态</label>'
      +   '<select id="mod-add-status"><option value="approved">直接发布（管理员免审）</option><option value="pending">先进入待审核队列</option></select>'
      +   '<p class="dz-tip">添加后会立即进入社区话题库，在讨论区、全站搜索、发布者数据与回收站治理中全部可见，并写入审计日志。</p>'
      + '</div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>'
      +   '<button class="btn primary" data-act="mod-add-save">发布帖子</button></div>';
    if(typeof openModal === 'function') openModal(h, true);
  };
  Actions['mod-add-save'] = async () => {
    if(!isAdmin()){ toast('仅管理员可执行'); return; }
    const author = String((document.getElementById('mod-add-author') || {}).value || '').trim();
    const zone = String((document.getElementById('mod-add-zone') || {}).value || '').trim();
    const title = String((document.getElementById('mod-add-title') || {}).value || '').trim();
    const body = String((document.getElementById('mod-add-body') || {}).value || '').trim();
    const status = String((document.getElementById('mod-add-status') || {}).value || 'approved');
    if(title.length < 4){ toast('标题至少写 4 个字'); return; }
    const d = await Net.req('mod/add-post', { method: 'POST',
      body: { author, zone, title, body, status } });
    if(!d || !d.ok){ toast((d && d.error) || '添加失败'); return; }
    if(typeof closeModal === 'function') closeModal();
    toast('帖子已添加，发布者：' + (author || (Net.me && Net.me.name) || '管理员'));
    refreshAll();
  };
  Actions['mod-author-view'] = ds => {
    MOD.author = ds.author || '';
    MOD.tab = 'authors';
    MOD.page = 1;
    MOD.authors = null;
    loadAuthors(true);
    render();
  };
  Actions['mod-author-clear'] = () => {
    MOD.author = '';
    MOD.authorItems = [];
    MOD.authors = null;
    loadAuthors(true);
    render();
  };
  Actions['mod-authors-refresh'] = () => { MOD.authors = null; loadAuthors(true); };
  Actions['mod-op'] = async ds => {
    const label = { lock: '锁定', unlock: '解锁', pin: '置顶', delete: '删除', restore: '恢复' }[ds.op] || ds.op;
    if(ds.op === 'delete' && !confirmDo(`确定删除「${ds.title || ds.id}」？\n删除后进入回收站，可在回收站一键恢复。`)) return;
    const r = { id: ds.id, kind: ds.kind, src: ds.src, pid: ds.pid, title: ds.title };
    const ok = await doOp(r, ds.op, '管理员在帖子管理台' + label);
    toast(ok ? (label + (ds.op === 'delete' ? '成功，已移入回收站' : '成功')) : '操作失败');
  };
  Actions['mod-restore'] = async ds => {
    const r = { id: ds.id, kind: ds.kind, src: ds.src, pid: ds.pid, title: ds.title };
    const ok = await doOp(r, 'restore', '管理员从回收站恢复');
    toast(ok ? '已恢复到原位置' : '恢复失败');
  };
  Actions['mod-cleanup-preview'] = () => { MOD.cleanupDone = null; loadCleanup(); };
  Actions['mod-cleanup-run'] = async () => {
    const c = (MOD.cleanup && MOD.cleanup.counts) || {};
    if(!c.total){ toast('当前没有需要清理的条目'); return; }
    if(!confirmDo(`即将执行维护清理，共 ${c.total} 项（孤儿附件 ${c.orphan_attachments || 0}、过期回收站 ${(c.expired_posts || 0) + (c.expired_social || 0) + (c.expired_comments || 0)}）。\n仅清理登记与过期软删数据，不删除物理文件。确定继续？`)) return;
    const d = await Net.req('admin/cleanup', { method: 'POST', body: { dry_run: false } });
    if(!d || !d.ok){ toast((d && d.error) || '清理失败'); return; }
    const cc = d.cleaned || d.counts || c;
    MOD.cleanupDone = `清理完成：孤儿附件登记 ${cc.orphan_attachments || 0} 项，过期回收站 ${(cc.expired_posts || 0) + (cc.expired_social || 0) + (cc.expired_comments || 0)} 项（物理文件未动）。`;
    MOD.cleanup = null; MOD.trash = null;
    loadOverview(true); loadTrash(true); render();
    toast('维护清理完成');
  };

  window.modOverviewCard = overviewCard;
  window.modManageHtml = manageTab;
  window.modTrashHtml = trashTab;
  window.modCleanupHtml = cleanupTab;
  window.modLoadOverview = loadOverview;
  window.modIsAdmin = isAdmin;
})();
