/* ==============================================================
   v32-ai-forum.js · 特色智能 AI 与超强论坛能力（离线、零外网、零费用）
   --------------------------------------------------------------
   挂载点（脚本自挂载，不依赖其它文件改动）：
     · #/community 右侧栏 .cm-side → AI 教研洞察卡 + 论坛智能问答卡
     · #/aiwork 顶部 .aw-page 之前 → 论坛 AI 助手入口卡
     · 发帖弹窗（discuss.js 的 #dz-ai-out / community.js 的 #cm-f-tags 后）
       → AI 发帖助手按钮与建议面板
     · 话题行尾（.dz-row / .cm-post）→ 收藏按钮（localStorage yd_fav_<用户名>）
     · 社区工具栏 / 讨论区标题行 →「我的收藏」筛选入口
   统一通过 window.Net.req 调后端只读接口，沿用 .btn / .card / .dz-mini-btn
   与樱粉主色，390px 不溢出。
   ============================================================== */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  var S = {
    insights: null,
    insightsPainted: null,
    askPainted: null,
    askDraft: '',
    insightsLoading: false,
    askBusy: false,
    favOnly: false,
    mountedRoute: '',
    reportText: '',
    assistData: null
  };

  var CSS = [
    '#v32-ai-forum-style{display:block}',
    '.v32-card{border-color:var(--primary-l,rgba(184,69,112,.28))!important;',
    '  background:var(--primary-soft,#FFE4EE)!important}',
    '.v32-card h4{display:flex;align-items:center;justify-content:space-between;gap:6px}',
    '.v32-card h4 .v32-hd-l{display:inline-flex;align-items:center;gap:6px;min-width:0}',
    '.v32-mini{border:1px solid var(--line,#F4DFE8);background:var(--card,#fff);color:var(--primary,#B84570);',
    '  border-radius:8px;padding:2px 7px;font-size:11px;font-weight:700;cursor:pointer;line-height:1.5;flex:0 0 auto}',
    '.v32-mini:hover{background:var(--primary-soft,#FFE4EE)}',
    '.v32-sub{font-size:11px;color:var(--muted,#7C6674);line-height:1.5;margin:0 0 8px}',
    '.v32-note{font-size:10.5px;color:var(--muted,#7C6674);opacity:.85;margin:8px 0 0;line-height:1.45}',
    '.v32-sec{margin-top:11px;min-width:0}',
    '.v32-sec-t{font-size:11.5px;font-weight:800;color:var(--ink,#4A3340);margin:0 0 6px;',
    '  display:flex;align-items:center;justify-content:space-between;gap:6px}',
    '.v32-sec-t small{font-weight:500;color:var(--muted,#7C6674)}',
    '.v32-zrow{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 6px;align-items:center;',
    '  font-size:11.5px;margin-bottom:5px}',
    '.v32-zrow span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.v32-zrow b{font-weight:700;color:var(--primary,#B84570);font-size:11px}',
    '.v32-bar{grid-column:1/-1;height:4px;border-radius:99px;background:var(--line,#F4DFE8);overflow:hidden}',
    '.v32-bar i{display:block;height:100%;border-radius:99px;',
    '  background:var(--primary,#B84570)}',
    '.v32-chips{display:flex;flex-wrap:wrap;gap:5px}',
    '.v32-chip{display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:600;',
    '  padding:2px 7px;border-radius:99px;background:var(--card,#fff);border:1px solid var(--line,#F4DFE8);',
    '  color:var(--ink-2,#7A6272);max-width:100%}',
    '.v32-chip em{font-style:normal;color:var(--primary,#B84570);font-size:10px}',
    '.v32-list{display:flex;flex-direction:column;gap:5px;min-width:0}',
    '.v32-item{display:block;width:100%;text-align:left;border:1px solid var(--line,#F4DFE8);',
    '  background:var(--card,#fff);border-radius:8px;padding:6px 8px;font-size:11.5px;line-height:1.4;',
    '  color:var(--ink,#4A3340);cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.v32-item:hover{border-color:var(--primary-l,#F5A6C3);background:var(--primary-soft,#FFE4EE)}',
    '.v32-item small{color:var(--muted,#7C6674);font-size:10px;margin-right:4px}',
    '.v32-sugg{border-left:2px solid var(--primary-l,#F5A6C3);padding:2px 0 2px 8px;margin-bottom:7px}',
    '.v32-sugg b{display:block;font-size:11.5px;color:var(--ink,#4A3340)}',
    '.v32-sugg p{margin:2px 0 0;font-size:11px;line-height:1.5;color:var(--muted,#7C6674);word-break:break-word}',
    '.v32-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}',
    '.v32-ask-row{display:flex;gap:6px;align-items:center;min-width:0}',
    '.v32-ask-row input{flex:1 1 auto;min-width:0;width:100%;font-size:12px;padding:6px 8px;',
    '  border:1px solid var(--line,#F4DFE8);border-radius:8px;background:var(--card,#fff);color:var(--ink,#4A3340)}',
    '.v32-ask-row input:focus{outline:none;border-color:var(--primary-l,#F5A6C3)}',
    '.v32-quick{display:flex;flex-wrap:wrap;gap:4px;margin-top:7px}',
    '.v32-quick button{font-size:10.5px;padding:2px 7px;border-radius:99px;cursor:pointer;',
    '  border:1px dashed var(--primary-l,#F5A6C3);background:transparent;color:var(--primary,#B84570)}',
    '.v32-answer{margin-top:9px;padding:9px;border-radius:9px;background:var(--card,#fff);',
    '  border:1px solid var(--line,#F4DFE8);font-size:11.5px;line-height:1.6;color:var(--ink,#4A3340);word-break:break-word}',
    '.v32-answer b{color:var(--primary,#B84570)}',
    '.v32-cites{margin-top:7px;display:flex;flex-direction:column;gap:4px}',
    '.v32-cite{font-size:10.5px;text-align:left;padding:4px 7px;border-radius:6px;cursor:pointer;',
    '  border:1px solid var(--line,#F4DFE8);background:var(--side-bg,#FFF9FC);color:var(--ink,#4A3340)}',
    '.v32-cite:hover{border-color:var(--primary-l,#F5A6C3)}',
    '.v32-cite em{font-style:normal;color:var(--primary,#B84570);font-weight:700}',
    '.v32-hub{margin:0 0 16px;padding:16px 18px;border-radius:16px;',
    '  background:var(--primary-soft,#FFE4EE);',
    '  border:1px solid var(--primary-l,#F5A6C3);max-width:100%;box-sizing:border-box}',
    '.v32-hub-h{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}',
    '.v32-hub-h h2{margin:0;font-size:17px;color:var(--ink,#4A3340)}',
    '.v32-hub-h p{margin:3px 0 0;font-size:12px;color:var(--muted,#7C6674)}',
    '.v32-hub-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px}',
    '.v32-hub-tile{border:1px solid var(--line,#F4DFE8);background:var(--card,#fff);border-radius:12px;',
    '  padding:11px 12px;min-width:0;display:flex;flex-direction:column;gap:5px}',
    '.v32-hub-tile b{font-size:13px;color:var(--primary,#B84570)}',
    '.v32-hub-tile span{font-size:11.5px;line-height:1.5;color:var(--muted,#7C6674)}',
    '.v32-assist{margin-top:10px;padding:11px 12px;border-radius:11px;background:var(--side-bg,#FFF9FC);',
    '  border:1px solid var(--primary-l,#F5A6C3);font-size:12px;line-height:1.55;max-width:100%;box-sizing:border-box}',
    '.v32-assist h4{margin:0 0 7px;font-size:12.5px;color:var(--primary,#B84570);display:flex;justify-content:space-between;gap:6px}',
    '.v32-assist-row{display:flex;align-items:center;justify-content:space-between;gap:8px;',
    '  padding:5px 0;border-bottom:1px dashed var(--line,#F4DFE8);min-width:0}',
    '.v32-assist-row:last-child{border-bottom:0}',
    '.v32-assist-row div{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.v32-assist-row small{display:block;color:var(--muted,#7C6674);font-size:10.5px;overflow:hidden;',
    '  text-overflow:ellipsis;white-space:nowrap}',
    '.v32-assist ul{margin:4px 0 0;padding-left:18px;color:var(--ink-2,#7A6272);font-size:11.5px}',
    '.v32-assist li{margin:2px 0;word-break:break-word}',
    '.v32-report{white-space:pre-wrap;word-break:break-word;font-size:12px;line-height:1.7;',
    '  padding:12px;border-radius:10px;background:var(--side-bg,#FFF9FC);border:1px solid var(--line,#F4DFE8);',
    '  max-height:46vh;overflow:auto;text-align:left}',
    '.v32-fav{border:1px solid var(--line,#F4DFE8);background:var(--card,#fff);color:var(--muted,#7C6674);',
    '  border-radius:8px;padding:2px 7px;font-size:11px;font-weight:700;cursor:pointer;flex:0 0 auto;line-height:1.5;white-space:nowrap}',
    '.v32-fav.on{background:var(--primary-soft,#FFE4EE);border-color:var(--primary-l,#F5A6C3);color:var(--primary,#B84570)}',
    '.v32-fav:hover{border-color:var(--primary-l,#F5A6C3);color:var(--primary,#B84570)}',
    '.v32-fav-entry.on{background:var(--primary-soft,#FFE4EE);color:var(--primary,#B84570)}',
    '.v32-favbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;',
    '  padding:7px 10px;margin-bottom:10px;border-radius:9px;background:var(--primary-soft,#FFE4EE);',
    '  border:1px solid var(--primary-l,#F5A6C3);font-size:12px;color:var(--ink,#4A3340)}',
    '.v32-fav-only .cm-post[data-v32fav="0"],.v32-fav-only .dz-row[data-v32fav="0"],',
    '.v32-fav-only .dz-item[data-v32fav="0"]{display:none!important}',
    '@media(max-width:640px){.v32-hub-grid{grid-template-columns:1fr}.v32-hub{padding:12px}}'
  ].join('\n');

  function ensureStyle() {
    if (document.getElementById('v32-ai-forum-style')) return;
    var st = document.createElement('style');
    st.id = 'v32-ai-forum-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function me() {
    return (window.Net && Net.mode === 'server' && Net.me && Net.me.name)
      ? String(Net.me.name) : '';
  }
  function loggedIn() { return !!me(); }
  function toast(m) { if (typeof window.toast === 'function') window.toast(m); }
  function api(path, opt) {
    if (!window.Net || typeof Net.req !== 'function') {
      return Promise.resolve({ ok: false, error: '服务器通道未就绪' });
    }
    return Net.req(path, opt || {});
  }
  function route() { return (window.App && App.route) || ''; }
  function isCommunity() { return route() === 'community' || route() === 'wbcommunity'; }
  function isAiWork() { return route() === 'aiwork'; }

  /* ---------- 收藏：统一走 kv(ns='social') 的 u_<姓名>.marks，与 cm-mark / #/me 同源 ---------- */
  var _favLoadedFor = '';
  function favs() {
    if (!loggedIn()) return [];
    var u = window.Social && Social.users && Social.users[me()];
    var arr = u && Array.isArray(u.marks) ? u.marks : [];
    return arr.map(String);
  }
  function loadFavs() {
    if (!loggedIn() || !window.Net || Net.mode !== 'server') return Promise.resolve(favs());
    var who = me();
    if (_favLoadedFor === who) return Promise.resolve(favs());
    return api('kv?ns=social').then(function (d) {
      if (d && d.ok && d.data) {
        var rec = d.data['u_' + who];
        if (rec && Array.isArray(rec.marks)) {
          if (!window.Social) window.Social = {};
          Social.users = Social.users || {};
          Social.users[who] = rec;
        }
      }
      _favLoadedFor = who;
      paintFavButtons();
      applyFavFilter(true);
      return favs();
    }).catch(function () { return favs(); });
  }
  function isFav(id) { return favs().indexOf(String(id)) >= 0; }
  function toggleFav(id) {
    if (!loggedIn()) { toast('请先登录后再收藏话题'); return; }
    id = String(id || '');
    if (!id) return;
    if (window.Actions && typeof Actions['cm-mark'] === 'function') {
      Actions['cm-mark']({ id: id });
      return;
    }
    toast('收藏通道尚未就绪');
  }
  function favBtnHtml(id) {
    var on = isFav(id);
    return '<button type="button" class="v32-fav' + (on ? ' on' : '') + '" data-act="v32-fav" '
      + 'data-id="' + esc(id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" '
      + 'title="' + (on ? '取消收藏' : '收藏这个话题') + '">' + (on ? '★ 已藏' : '☆ 收藏') + '</button>';
  }
  function paintFavButtons() {
    if (!loggedIn()) return;
    var all = document.querySelectorAll('[data-act="v32-fav"]');
    for (var i = 0; i < all.length; i++) {
      var el = all[i], on = isFav(el.getAttribute('data-id'));
      var label = on ? '★ 已藏' : '☆ 收藏';
      if (el.textContent !== label) el.textContent = label;
      if (el.getAttribute('aria-pressed') !== (on ? 'true' : 'false')) {
        el.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      el.classList.toggle('on', on);
      el.title = on ? '取消收藏' : '收藏这个话题';
    }
    var entries = document.querySelectorAll('[data-act="v32-fav-filter"]');
    for (var j = 0; j < entries.length; j++) {
      var n = entries[j].querySelector('i');
      if (n && n.textContent !== String(favs().length)) n.textContent = String(favs().length);
      entries[j].classList.toggle('on', S.favOnly);
    }
  }
  function mountFavButtons() {
    if (!loggedIn()) return;
    /* 社区主论坛 .cm-post：放进右侧统计区，不干扰卡片点击打开话题 */
    var posts = document.querySelectorAll('#view .cm-post[data-id]:not([data-v32fav-mounted])');
    for (var i = 0; i < posts.length; i++) {
      var p = posts[i], id = p.getAttribute('data-id');
      p.setAttribute('data-v32fav-mounted', '1');
      p.setAttribute('data-v32fav', isFav(id) ? '1' : '0');
      var side = p.querySelector('.cm-post-side');
      if (side) {
        var wrap = document.createElement('div');
        wrap.innerHTML = favBtnHtml(id);
        side.appendChild(wrap.firstChild);
      }
    }
    /* discuss.js 话题行：若无 .dz-admin-mini 则包一层 .dz-row */
    var items = document.querySelectorAll('#view .dz-item[data-id]:not([data-v32fav-mounted])');
    for (var k = 0; k < items.length; k++) {
      var it = items[k], pid = it.getAttribute('data-id');
      it.setAttribute('data-v32fav-mounted', '1');
      it.setAttribute('data-v32fav', isFav(pid) ? '1' : '0');
      var row = it.closest('.dz-row');
      if (!row) {
        row = document.createElement('div');
        row.className = 'dz-row';
        row.setAttribute('data-v32fav', isFav(pid) ? '1' : '0');
        it.parentNode.insertBefore(row, it);
        row.appendChild(it);
      }
      var ops = row.querySelector('.dz-admin-mini');
      if (!ops) {
        ops = document.createElement('span');
        ops.className = 'dz-admin-mini';
        ops.setAttribute('role', 'group');
        ops.setAttribute('aria-label', '话题操作');
        row.appendChild(ops);
      }
      var b = document.createElement('div');
      b.innerHTML = favBtnHtml(pid);
      ops.appendChild(b.firstChild);
    }
  }
  function applyFavFilter(quiet) {
    var boxes = document.querySelectorAll('#cm-listbox,#dz-box');
    for (var i = 0; i < boxes.length; i++) {
      boxes[i].classList.toggle('v32-fav-only', S.favOnly);
      var cards = boxes[i].querySelectorAll('.cm-post[data-id],.dz-row[data-id],.dz-row');
      for (var j = 0; j < cards.length; j++) {
        var id = cards[j].getAttribute('data-id');
        if (!id) {
          var inner = cards[j].querySelector('.dz-item[data-id]');
          id = inner ? inner.getAttribute('data-id') : '';
        }
        if (id) cards[j].setAttribute('data-v32fav', isFav(id) ? '1' : '0');
      }
    }
    var bars = document.querySelectorAll('#v32-favbar');
    for (var k = 0; k < bars.length; k++) bars[k].remove();
    if (S.favOnly) {
      var host = document.querySelector('#cm-listbox') || document.querySelector('#dz-box');
      if (host && host.parentNode) {
        var bar = document.createElement('div');
        bar.id = 'v32-favbar';
        bar.className = 'v32-favbar';
        bar.innerHTML = '<span>★ 我的收藏 · 共 <b>' + favs().length + '</b> 个话题（与「我的主页」共享服务端收藏）</span>'
          + '<button type="button" class="btn sm" data-act="v32-fav-filter">查看全部话题</button>';
        host.parentNode.insertBefore(bar, host);
      }
    }
    if (!quiet) paintFavButtons();
  }
  function mountFavoriteEntries() {
    if (!loggedIn()) return;
    if (isCommunity()) {
      var tools = document.querySelector('#view .cm-tools');
      if (tools && !tools.querySelector('[data-act="v32-fav-filter"]')) {
        var b = document.createElement('div');
        b.className = 'cm-view';
        b.innerHTML = '<button type="button" class="btn sm ghost v32-fav-entry'
          + (S.favOnly ? ' on' : '') + '" data-act="v32-fav-filter">★ 我的收藏 <i>'
          + favs().length + '</i></button>';
        tools.appendChild(b.firstChild);
      }
    }
    var head = document.querySelector('#view .dz-head');
    if (head && !head.querySelector('[data-act="v32-fav-filter"]')) {
      var d = document.createElement('button');
      d.type = 'button';
      d.className = 'btn sm v32-fav-entry' + (S.favOnly ? ' on' : '');
      d.setAttribute('data-act', 'v32-fav-filter');
      d.innerHTML = '★ 我的收藏 <i>' + favs().length + '</i>';
      head.appendChild(d);
    }
    paintFavButtons();
  }

  /* ---------- 教研洞察 & 论坛问答卡片（#/community 右侧栏） ---------- */
  function insightsHtml(d) {
    var s = d.samples || {};
    var zs = d.topZones || [];
    var maxT = zs.length ? zs[0].topics : 1;
    var zHtml = zs.map(function (z) {
      var pct = Math.max(4, Math.round(100 * z.topics / (maxT || 1)));
      return '<div class="v32-zrow"><span><b>' + esc(z.name) + '</b> · ' + z.topics + ' 话题 / ' + z.comments + ' 讨论</span>'
        + '<b>' + z.topicShare + '%</b>'
        + '<div class="v32-bar"><i style="width:' + pct + '%"></i></div></div>';
    }).join('');
    var kwHtml = (d.keywords || []).map(function (k) {
      return '<span class="v32-chip">' + esc(k.word) + '<em>' + k.count + '</em></span>';
    }).join('');
    var ua = d.unanswered || [];
    var uaHtml = ua.slice(0, 3).map(function (u) {
      return '<button type="button" class="v32-item" data-act="v32-open-post" data-id="' + esc(u.id) + '">'
        + '<small>' + esc(u.zoneName) + '</small>' + esc(u.title) + '</button>';
    }).join('');
    var w = d.weeklyActivity || {};
    var sgHtml = (d.suggestions || []).map(function (g) {
      return '<div class="v32-sugg"><b>' + esc(g.title) + '</b><p>' + esc(g.detail) + '</p></div>';
    }).join('');
    return '<p class="v32-sub">样本：' + s.socialTopics + ' 话题 / ' + s.socialComments + ' 评论'
      + '（' + s.socialCommentThreads + ' 个回复串）· ' + s.zonesCovered + ' 个分区 · '
      + s.legacyPosts + ' 旧帖 / ' + s.tasks + ' 任务</p>'
      + '<div class="v32-sec"><div class="v32-sec-t">活跃分区 Top5 <small>按真实话题数</small></div>' + (zHtml || '暂无话题') + '</div>'
      + '<div class="v32-sec"><div class="v32-sec-t">高频教学关键词 Top12 <small>n-gram</small></div>'
      + '<div class="v32-chips">' + (kwHtml || '暂无数据') + '</div></div>'
      + '<div class="v32-sec"><div class="v32-sec-t">待解答话题 <small>' + ua.length + ' 条</small></div>'
      + '<div class="v32-list">' + (uaHtml || '当前没有待解答话题') + '</div></div>'
      + '<div class="v32-sec"><div class="v32-sec-t">本周活跃度 <small>' + esc(w.from || '') + '～' + esc(w.to || '') + '</small></div>'
      + '<div class="v32-sub" style="margin:0">新增 <b>' + (w.topics || 0) + '</b> 话题 · <b>' + (w.comments || 0)
      + '</b> 讨论 · 较前 7 日 ' + ((w.deltaTopics || 0) >= 0 ? '+' : '') + (w.deltaTopics || 0) + ' 条</div></div>'
      + '<div class="v32-sec"><div class="v32-sec-t">可执行教研建议 <small>' + (d.suggestions || []).length + ' 条</small></div>'
      + (sgHtml || '暂无建议') + '</div>'
      + '<div class="v32-btns">'
      + '<button type="button" class="btn primary sm" data-act="v32-weekly-report">一键生成教研周报</button>'
      + '<button type="button" class="btn sm" data-act="v32-publish-report">发布到论坛</button></div>'
      + '<p class="v32-note">' + esc(d.disclaimer || '') + ' · ' + esc(d.generatedAt || '') + '</p>';
  }
  function buildReport(d) {
    var s = d.samples || {}, w = d.weeklyActivity || {};
    var lines = ['【AI 教研周报】燕丹学校教学工作台 · 论坛教研洞察',
      '统计区间：' + (w.from || '') + '～' + (w.to || '') + '（生成于 ' + (d.generatedAt || '') + '）',
      '数据口径：' + (d.scope || ''),
      '样本量：social 话题 ' + s.socialTopics + ' 条 / 评论 ' + s.socialComments
        + ' 条 / 覆盖 ' + s.zonesCovered + ' 个分区 / 旧版帖子 ' + s.legacyPosts
        + ' 条 / 教学任务 ' + s.tasks + ' 项',
      '', '一、活跃分区 Top5'];
    (d.topZones || []).forEach(function (z, i) {
      lines.push((i + 1) + '. ' + z.name + '：' + z.topics + ' 个话题（占 ' + z.topicShare
        + '%）、' + z.comments + ' 条讨论、' + z.essence + ' 条精华');
    });
    lines.push('', '二、高频教学关键词 Top12');
    lines.push((d.keywords || []).map(function (k) { return k.word + '(' + k.count + ')'; }).join('、'));
    lines.push('', '三、待解答话题（' + (d.unanswered || []).length + ' 条）');
    (d.unanswered || []).slice(0, 8).forEach(function (u, i) {
      lines.push((i + 1) + '. [' + u.zoneName + '] ' + u.title + '（' + u.author + '，' + u.reason + '）');
    });
    lines.push('', '四、本周活跃度');
    lines.push('新增话题 ' + (w.topics || 0) + ' 条、讨论 ' + (w.comments || 0)
      + ' 条，较前 7 日 ' + ((w.deltaTopics || 0) >= 0 ? '+' : '') + (w.deltaTopics || 0)
      + ' 条；峰值日 ' + (w.peakDay || '—'));
    lines.push('', '五、可执行教研建议');
    (d.suggestions || []).forEach(function (g, i) {
      lines.push((i + 1) + '. ' + g.title + '：' + g.detail + '（依据：' + g.basis + '）');
    });
    lines.push('', '说明：' + (d.disclaimer || '') + '；结论来自真实校内数据，发布前请教师复核。');
    return lines.join('\n');
  }
  function askHtml() {
    var r = S.askResult;
    if (!r) return '<p class="v32-sub" style="margin:8px 0 0">基于真实论坛语料的离线检索，回答附可点击的原帖引用。</p>';
    var cites = (r.cites || []).map(function (c) {
      return '<button type="button" class="v32-cite" data-act="v32-open-post" data-id="' + esc(c.id) + '">'
        + '<em>[' + esc(c.zoneName || c.zone || '论坛') + ']</em> ' + esc(c.title)
        + ' · ' + esc(c.author || '') + '</button>';
    }).join('');
    return '<div class="v32-answer"><b>回答：</b>' + esc(r.answer || '')
      + (cites ? '<div class="v32-cites"><div class="v32-sec-t" style="margin:4px 0 0">引用来源 <small>'
        + (r.cites || []).length + ' 条</small></div>' + cites + '</div>' : '')
      + '<p class="v32-note">' + esc(r.method || 'offline-rag') + ' · ' + esc(r.disclaimer || '') + '</p></div>';
  }
  function mountCommunityCards() {
    var side = document.querySelector('#view .cm-side');
    if (!side) return;
    if (!document.getElementById('v32-insights-card')) {
      var c = document.createElement('section');
      c.className = 'cm-side-card v32-card';
      c.id = 'v32-insights-card';
      S.insightsPainted = null;
      c.innerHTML = '<h4><span class="v32-hd-l">✦ AI 教研洞察 <small>离线</small></span>'
        + '<button type="button" class="v32-mini" data-act="v32-insights-refresh" title="重新统计真实数据">刷新</button></h4>'
        + '<div id="v32-insights-body"><p class="v32-sub">正在读取真实论坛数据…</p></div>';
      side.insertBefore(c, side.firstChild);
    }
    if (!document.getElementById('v32-ask-card')) {
      S.askPainted = null;
      var q = document.createElement('section');
      q.className = 'cm-side-card v32-card';
      q.id = 'v32-ask-card';
      q.innerHTML = '<h4><span class="v32-hd-l">✦ 论坛智能问答 <small>带引用</small></span></h4>'
        + '<div class="v32-ask-row"><input id="v32-ask-input" type="search" maxlength="120" '
        + 'value="' + esc(S.askDraft || '') + '" placeholder="如：哪个分区最活跃？" aria-label="论坛智能问答">'
        + '<button type="button" class="btn primary sm" data-act="v32-ask">提问</button></div>'
        + '<div class="v32-quick">'
        + '<button type="button" data-act="v32-ask-quick" data-q="哪个分区最活跃">哪个分区最活跃</button>'
        + '<button type="button" data-act="v32-ask-quick" data-q="有哪些未解答的问题">未解答问题</button>'
        + '<button type="button" data-act="v32-ask-quick" data-q="最近有哪些精华帖">精华帖</button>'
        + '<button type="button" data-act="v32-ask-quick" data-q="谁最活跃">谁最活跃</button></div>'
        + '<div id="v32-ask-result">' + askHtml() + '</div>';
      var ic = document.getElementById('v32-insights-card');
      side.insertBefore(q, ic ? ic.nextSibling : side.firstChild);
    }
    if (!loggedIn()) {
      var b = document.getElementById('v32-insights-body');
      if (b) b.innerHTML = '<p class="v32-sub">登录后即可查看基于真实论坛数据的 AI 教研洞察与带引用问答。</p>';
      return;
    }
    if (S.insightsPainted !== S.insights) paintInsights();
    if (S.askResult) renderAskResult();
    if (!S.insights) loadInsights();
  }
  function paintInsights() {
    var box = document.getElementById('v32-insights-body');
    if (!box) return;
    if (S.insights) {
      box.innerHTML = insightsHtml(S.insights);
      S.insightsPainted = S.insights;
    } else if (!S.insightsLoading) {
      box.innerHTML = '<p class="v32-sub">未获取到洞察数据，点「刷新」重试。</p>';
    }
    var out = document.getElementById('v32-ask-result');
    if (out && !out.innerHTML.trim()) out.innerHTML = askHtml();
  }
  function loadInsights() {
    if (S.insightsLoading) return Promise.resolve(null);
    S.insightsLoading = true;
    paintInsights();
    return api('ai/forum-insights').then(function (d) {
      S.insightsLoading = false;
      if (d && d.ok) { S.insights = d; S.reportText = buildReport(d); }
      paintInsights();
      return d;
    }).catch(function () {
      S.insightsLoading = false;
      paintInsights();
      return null;
    });
  }
  function renderAskResult() {
    var out = document.getElementById('v32-ask-result');
    if (out && S.askPainted !== S.askResult) {
      out.innerHTML = askHtml();
      S.askPainted = S.askResult;
    }
  }
  function doAsk(question) {
    var inp = document.getElementById('v32-ask-input');
    var q = String(question || (inp ? inp.value : '') || S.askDraft || '').trim();
    if (!q) { toast('请输入想问的问题'); return; }
    S.askDraft = q;
    if (inp) inp.value = q;
    var box = document.getElementById('v32-ask-result');
    if (box) box.innerHTML = '<p class="v32-sub">正在检索真实论坛语料…</p>';
    S.askPainted = null;
    S.askBusy = true;
    api('ai/forum-ask?q=' + encodeURIComponent(q)).then(function (d) {
      S.askBusy = false;
      S.askResult = d && d.ok ? d : { answer: (d && d.error) || '无法连接服务器', cites: [], method: 'error' };
      renderAskResult();
    }).catch(function () {
      S.askBusy = false;
      S.askResult = { answer: '检索失败，请稍后重试。', cites: [], method: 'error' };
      renderAskResult();
    });
  }

  /* ---------- #/aiwork 顶部入口卡 ---------- */
  function mountAiWorkHub() {
    var page = document.querySelector('#view .aw-page');
    if (!page) return;
    if (document.getElementById('v32-ai-hub')) return;
    var hub = document.createElement('section');
    hub.className = 'card v32-hub';
    hub.id = 'v32-ai-hub';
    hub.innerHTML = '<div class="v32-hub-h"><div>'
      + '<h2>✦ 论坛 AI 助手 · 让教研数据说话</h2>'
      + '<p>全部基于真实论坛与教学任务数据的离线规则引擎，零外网调用；结果仅作教研参考，请教师复核。</p></div>'
      + '<button type="button" class="btn sm" data-act="route" data-route="community">前往 nhj 社区 →</button></div>'
      + '<div class="v32-hub-grid">'
      + '<div class="v32-hub-tile"><b>① AI 教研洞察</b>'
      + '<span>活跃分区 Top5、高频教学词 Top12、待解答话题与可执行教研建议，一键生成教研周报并发布。</span>'
      + '<div><button type="button" class="btn primary sm" data-act="v32-hub-insights">查看洞察 / 周报</button></div></div>'
      + '<div class="v32-hub-tile"><b>② AI 发帖助手</b>'
      + '<span>按 45 个规范分区推荐归属与标签，查重相似话题，给出标题与正文结构建议。</span>'
      + '<div><button type="button" class="btn sm" data-act="v32-hub-assist">试一开发帖助手</button></div></div>'
      + '<div class="v32-hub-tile"><b>③ 论坛智能问答</b>'
      + '<span>带原帖引用的离线问答：谁最活跃、哪个分区最热、有哪些未解答问题，不编造答案。</span>'
      + '<div><button type="button" class="btn sm" data-act="v32-hub-ask">去社区提问</button></div></div>'
      + '</div>'
      + '<p class="v32-note">离线统计与规则引擎生成，未调用外网大模型 · '
      + (loggedIn() ? '当前身份：' + esc(me()) : '请先登录以使用') + '</p>';
    page.parentNode.insertBefore(hub, page);
  }

  /* ---------- AI 发帖助手（共用社区 / 讨论区弹窗） ---------- */
  function assistHtml(d, target) {
    var zones = (d.recommendedZones || []).map(function (z) {
      return '<div class="v32-assist-row"><div><b>' + esc(z.name) + '</b> · 置信 ' + z.confidence + '%'
        + '<small>' + esc(z.reason) + '</small></div>'
        + '<button type="button" class="btn sm" data-act="v32-adopt-zone" data-zone="'
        + esc(z.zone) + '" data-target="' + esc(target) + '">采纳</button></div>';
    }).join('');
    var tags = (d.recommendedTags || []).map(function (t) {
      return '<span class="v32-chip">#' + esc(t.tag) + '</span>';
    }).join('');
    var tagStr = (d.recommendedTags || []).map(function (t) { return t.tag; }).join(', ');
    var sims = (d.similarTopics || []).map(function (t) {
      return '<div class="v32-assist-row"><div>' + esc(t.title)
        + '<small>' + esc(t.zoneName) + ' · ' + esc(t.author) + ' · 相似度 ' + t.similarityPct + '%</small></div>'
        + '<button type="button" class="v32-mini" data-act="v32-open-post" data-id="' + esc(t.id) + '">查看</button></div>';
    }).join('');
    var tt = (d.titleTips || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    var st = (d.structureTips || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    return '<h4><span>✦ AI 发帖助手 · 离线建议</span>'
      + '<button type="button" class="v32-mini" data-act="v32-close-assist" data-target="' + esc(target) + '">收起</button></h4>'
      + '<div class="v32-sec-t">推荐分区 Top3 <small>按 45 区匹配</small></div>' + zones
      + '<div class="v32-sec-t" style="margin-top:8px">推荐标签 Top4</div>'
      + '<div class="v32-chips">' + tags + '</div>'
      + (tagStr ? '<div style="margin-top:6px"><button type="button" class="btn sm" data-act="v32-adopt-tags" data-tags="'
        + esc(tagStr) + '" data-target="' + esc(target) + '">一键采纳标签</button></div>' : '')
      + '<div class="v32-sec-t" style="margin-top:8px">相似话题 Top3 <small>去重 / 关联阅读</small></div>'
      + (sims || '<span class="v32-sub">暂无相似话题，可以发起新讨论</span>')
      + '<div class="v32-sec-t" style="margin-top:8px">标题优化建议</div><ul>' + tt + '</ul>'
      + '<div class="v32-sec-t" style="margin-top:6px">正文结构建议</div><ul>' + st + '</ul>'
      + '<p class="v32-note">' + esc(d.disclaimer || '') + '</p>';
  }
  function runAssist(target) {
    if (!loggedIn()) { toast('请先登录后再使用 AI 发帖助手'); return; }
    var titleEl = document.getElementById(target === 'dz' ? 'dz-f-title' : 'cm-f-title');
    var bodyEl = document.getElementById(target === 'dz' ? 'dz-f-body' : 'cm-f-body');
    var outEl = document.getElementById(target === 'dz' ? 'dz-ai-out' : 'v32-assist-out');
    if (!titleEl || !bodyEl || !outEl) { toast('发帖弹窗尚未就绪'); return; }
    var title = titleEl.value.trim(), body = bodyEl.value.trim();
    if (!title && !body) { toast('先写个标题或几句正文，AI 助手才能给出针对性建议'); return; }
    var zone = '';
    if (target === 'dz' && window.Discuss) zone = Discuss.formZone || Discuss.active || '';
    outEl.innerHTML = '<p class="v32-sub">正在离线分析标题、正文与 45 个规范分区…</p>';
    api('ai/post-assist', { method: 'POST', body: { title: title, body: body, zone: zone } })
      .then(function (d) {
        if (!d || !d.ok) {
          outEl.innerHTML = '<p class="v32-sub">分析失败：' + esc((d && d.error) || '未知错误') + '</p>';
          return;
        }
        S.assistData = d;
        outEl.innerHTML = '<div class="v32-assist">' + assistHtml(d, target) + '</div>';
      }).catch(function () {
        outEl.innerHTML = '<p class="v32-sub">分析失败，请检查服务器连接</p>';
      });
  }
  function mountCommunityAssistButton() {
    var modal = document.querySelector('#modal-host .modal');
    if (!modal || document.getElementById('v32-assist-out')) return;
    /* 仅当是发帖弹窗（含 #cm-f-tags）时注入 */
    if (!document.getElementById('cm-f-tags')) return;
    var foot = modal.querySelector('.modal-foot');
    if (foot && !foot.querySelector('[data-act="v32-assist-community"]')) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn sm';
      b.setAttribute('data-act', 'v32-assist-community');
      b.textContent = 'AI 助手';
      foot.insertBefore(b, foot.firstChild);
    }
    var tagsInput = document.getElementById('cm-f-tags');
    if (!document.getElementById('v32-assist-out') && tagsInput && tagsInput.parentNode) {
      var out = document.createElement('div');
      out.id = 'v32-assist-out';
      tagsInput.parentNode.appendChild(out);
    }
  }

  /* ---------- 全局动作（注册进现有 Actions 事件委托） ---------- */
  function registerActions() {
    if (typeof window.Actions === 'undefined') window.Actions = {};
    var A = window.Actions;
    if (A['v32-mounted']) return;
    A['v32-mounted'] = true;

    /* 让讨论区发帖弹窗「采纳分区」真正生效：不改动 dz-submit 源码，临时切换分区上下文 */
    if (A['dz-submit'] && !A['dz-submit'].__v32AiForumDzSubmitWrapped) {
      var origDzSubmit = A['dz-submit'];
      var wrapped = function () {
        var btn = document.querySelector('[data-act="dz-submit"]');
        var z = btn ? btn.getAttribute('data-v32-zone') : '';
        var D = window.Discuss;
        var oldActive = D ? D.active : null, oldForm = D ? D.formZone : null;
        if (z && D) { D.active = z; D.formZone = z; }
        try { return origDzSubmit.apply(this, arguments); }
        finally {
          if (D) { D.active = oldActive; D.formZone = oldForm; }
          if (btn) btn.removeAttribute('data-v32-zone');
        }
      };
      wrapped.__v32AiForumDzSubmitWrapped = true;
      A['dz-submit'] = wrapped;
    }

    A['v32-insights-refresh'] = function () {
      S.insights = null;
      S.insightsPainted = null;
      loadInsights().then(function (d) { if (d && d.ok) toast('已按真实数据重新统计'); });
    };
    A['v32-ask'] = function () { doAsk(); };
    A['v32-ask-quick'] = function (ds) { doAsk(ds.q); };
    A['v32-open-post'] = function (ds) {
      if (A['cm-open']) A['cm-open']({ id: ds.id });
      else if (A['dz-open']) A['dz-open']({ id: ds.id });
    };
    A['v32-weekly-report'] = function () {
      loadInsights().then(function (d) {
        if (!S.insights) { toast('洞察数据尚未就绪'); return; }
        S.reportText = buildReport(S.insights);
        if (typeof openModal === 'function') {
          openModal('<div class="modal-head"><h3>✦ AI 教研周报 · 教师复核</h3>'
            + '<button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
            + '<div class="v32-report">' + esc(S.reportText) + '</div>'
            + '<div class="modal-foot">'
            + '<button type="button" class="btn sm" data-act="v32-copy-report">复制全文</button>'
            + '<button type="button" class="btn" data-act="close-modal">关闭</button>'
            + '<button type="button" class="btn primary" data-act="v32-publish-report">发布到论坛</button></div>', true);
        }
      });
    };
    A['v32-copy-report'] = function () {
      if (!S.reportText) return;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(S.reportText);
        else {
          var ta = document.createElement('textarea');
          ta.value = S.reportText; document.body.appendChild(ta); ta.select();
          document.execCommand('copy'); ta.remove();
        }
        toast('已复制教研周报全文');
      } catch (e) { toast('复制失败，请手动选中文本'); }
    };
    A['v32-publish-report'] = function () {
      if (!loggedIn()) { toast('请先登录后再发布'); return; }
      var fill = function () {
        if (!A['cm-new']) { toast('发帖流程未就绪'); return; }
        A['cm-new']();
        var t = document.getElementById('cm-f-title');
        var b = document.getElementById('cm-f-body');
        var tg = document.getElementById('cm-f-tags');
        var date = new Date().toISOString().slice(0, 10);
        if (t) t.value = '【AI 教研周报】' + date + ' 燕丹学校论坛教研洞察';
        if (b) b.value = S.reportText || buildReport(S.insights || {});
        if (tg) tg.value = 'AI 教研周报, 校本教研, 教研洞察';
        toast('已带入发帖流程，请复核后点「发布话题」');
      };
      if (!isCommunity()) {
        S.favOnly = false;
        location.hash = '#/community';
        setTimeout(fill, 260);
      } else fill();
    };
    A['v32-fav'] = function (ds) { toggleFav(ds.id); };
    A['v32-fav-filter'] = function () {
      if (!loggedIn()) { toast('请先登录后再使用收藏'); return; }
      loadFavs();
      S.favOnly = !S.favOnly;
      applyFavFilter();
      paintFavButtons();
    };
    A['v32-clear-fav-filter'] = function () { S.favOnly = false; applyFavFilter(); paintFavButtons(); };

    /* discuss.js 发帖弹窗的「AI 助手」 */
    A['dz-ai-assist'] = function () {
      if (!document.getElementById('dz-f-tags') && document.getElementById('dz-f-body')) {
        var body = document.getElementById('dz-f-body');
        var lbl = document.createElement('label');
        lbl.setAttribute('for', 'dz-f-tags');
        lbl.textContent = '标签（可选 · 可用 AI 助手一键采纳）';
        var inp = document.createElement('input');
        inp.id = 'dz-f-tags';
        inp.maxLength = 80;
        inp.placeholder = '用逗号分隔，如：大单元, 分层作业, 语文';
        body.parentNode.insertBefore(lbl, body.nextSibling);
        body.parentNode.insertBefore(inp, lbl.nextSibling);
      }
      runAssist('dz');
    };
    A['v32-assist-community'] = function () { runAssist('cm'); };
    A['v32-close-assist'] = function (ds) {
      var out = document.getElementById(ds.target === 'dz' ? 'dz-ai-out' : 'v32-assist-out');
      if (out) out.innerHTML = '';
    };
    A['v32-adopt-zone'] = function (ds) {
      if (ds.target === 'dz') {
        var modal = document.querySelector('#modal-host .modal .dz-title');
        var zname = ds.zone;
        try {
          if (window.Discuss && Discuss.ZONES && Discuss.ZONES[ds.zone]) {
            zname = Discuss.ZONES[ds.zone].t;
          }
        } catch (e) {}
        if (modal) modal.textContent = '✦ 已推荐分区「' + zname + '」· 发起话题';
        var dzBtn = document.querySelector('[data-act="dz-submit"]');
        if (dzBtn) dzBtn.setAttribute('data-v32-zone', ds.zone);
        toast('已采纳推荐分区「' + zname + '」，发布时将按该分区归属');
      } else {
        /* 社区发帖：按 zone 映射板块（edu / tech），保留现有板块按钮状态 */
        var board = (window.Discuss && Discuss.ZONES && Discuss.ZONES[ds.zone]
          && Discuss.ZONES[ds.zone].board) || 'edu';
        var pick = document.querySelector('#modal-host [data-act="cm-fpick"][data-b="' + board + '"]');
        if (pick) pick.click();
        toast('已采纳推荐分区「' + ds.zone + '」→ 板块已切到 ' + board);
      }
    };
    A['v32-adopt-tags'] = function (ds) {
      var inp = document.getElementById(ds.target === 'dz' ? 'dz-f-tags' : 'cm-f-tags');
      if (!inp) { toast('标签输入框未就绪'); return; }
      inp.value = String(ds.tags || '');
      toast('已采纳推荐标签：' + inp.value);
    };
    A['v32-hub-insights'] = function () {
      location.hash = '#/community';
      setTimeout(function () {
        loadInsights().then(function () {
          var el = document.getElementById('v32-insights-card');
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }, 220);
    };
    A['v32-hub-ask'] = function () {
      location.hash = '#/community';
      setTimeout(function () {
        var el = document.getElementById('v32-ask-input');
        if (el) el.focus();
      }, 220);
    };
    A['v32-hub-assist'] = function () {
      if (A['v32-assist-demo']) return;
      A['v32-assist-demo'] = true;
      if (typeof openModal === 'function') {
        openModal('<div class="modal-head"><h3>✦ AI 发帖助手 · 体验</h3>'
          + '<button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
          + '<div class="dz-form">'
          + '<label for="v32-demo-title">试着输入一个教学话题标题</label>'
          + '<input id="v32-demo-title" maxlength="120" value="三年级语文大单元教学设计，怎么设计分层作业？">'
          + '<label for="v32-demo-body">正文</label>'
          + '<textarea id="v32-demo-body" rows="4">我在做一个大单元教学设计，想结合情境任务让学生分层完成作业，试过分三组但课堂时间不够，希望同事支招。</textarea>'
          + '<div id="v32-demo-out"></div></div>'
          + '<div class="modal-foot"><button class="btn" data-act="close-modal">关闭</button>'
          + '<button class="btn primary" data-act="v32-demo-run">生成离线建议</button></div>', true);
      }
    };
    A['v32-demo-run'] = function () {
      var title = (document.getElementById('v32-demo-title') || {}).value || '';
      var body = (document.getElementById('v32-demo-body') || {}).value || '';
      var out = document.getElementById('v32-demo-out');
      if (!out) return;
      out.innerHTML = '<p class="v32-sub">正在离线分析…</p>';
      api('ai/post-assist', { method: 'POST', body: { title: title, body: body } }).then(function (d) {
        out.innerHTML = '<div class="v32-assist">' + (d && d.ok ? assistHtml(d, 'dz') : '<p class="v32-sub">分析失败</p>') + '</div>';
      });
    };
  }

  /* ---------- 自挂载 ---------- */
  var timer = null;
  function mount() {
    try {
      ensureStyle();
      registerActions();
      mountCommunityCards();
      mountAiWorkHub();
      mountFavoriteEntries();
      mountFavButtons();
      mountCommunityAssistButton();
      if (S.favOnly) applyFavFilter(true);
      loadFavs();
      S.mountedRoute = route();
    } catch (e) {
      /* 任何挂载异常都不能导致整页报错 */
      if (window.console && console.warn) console.warn('[v32-ai-forum] mount skipped:', e);
    }
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(mount, 80);
  }
  function boot() {
    registerActions();
    mount();
    if (window.App && typeof App.render === 'function' && !App.__v32AiForumWrapped) {
      var orig = App.render;
      App.render = function () {
        var r = orig.apply(this, arguments);
        schedule();
        return r;
      };
      App.__v32AiForumWrapped = true;
    }
    if (typeof MutationObserver === 'function') {
      /* 观察 body：同时覆盖 #view 重渲染与 #modal-host 发帖弹窗的动态注入 */
      new MutationObserver(function () {
        if (isCommunity() || isAiWork() || document.querySelector('#modal-host .modal')) schedule();
      }).observe(document.body, { childList: true, subtree: true });
    }
    window.addEventListener('hashchange', schedule);
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'v32-ask-input') S.askDraft = e.target.value;
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target && e.target.id === 'v32-ask-input') {
          e.preventDefault();
          doAsk();
        }
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else boot();
})();
