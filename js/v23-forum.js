/* ==========================================================
   js/v23-forum.js · v23.0 论坛增强（对比 Discourse / Flarum 后的补强）
   ----------------------------------------------------------
   本文件只做「加法」，不改动原有 community.js：
     1) 键盘快捷键：/ 搜索 · n 发帖 · j/k 上下选帖 · Enter 打开 · ? 帮助
     2) 话题详情「AI 摘要」：本地抽取正文与回帖要点 / 疑问 / 最佳答案
     3) 详情阅读进度条
     4) PWA：manifest + Service Worker（静态资源离线缓存，接口不缓存）
   ========================================================== */
(function () {
  if (window.FM23) return;

  function isTyping(e) {
    var t = e.target;
    if (!t) return false;
    var tag = (t.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function modalOpen() { var h = document.getElementById('modal-host'); return !!(h && h.innerHTML.trim()); }

  /* ---------- 1. 键盘快捷键 ---------- */
  var selIdx = -1;
  function posts() { return Array.prototype.slice.call(document.querySelectorAll('.cm-post')); }
  function paintSel() {
    var arr = posts();
    arr.forEach(function (el, i) { el.classList.toggle('fm-sel', i === selIdx); });
    if (arr[selIdx]) arr[selIdx].scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  document.addEventListener('keydown', function (e) {
    if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    var route = window.App && App.route;
    var onForum = route === 'community' || route === 'wbcommunity';
    if (e.key === '?' && !modalOpen()) {
      e.preventDefault();
      if (window.openModal) {
        openModal('<div class="modal-head"><h3>键盘快捷键</h3><button class="x" data-act="close-modal">×</button></div>'
          + '<div style="padding:4px 2px"><ul class="aw-tip">'
          + '<li><span class="v23-kbd">/</span> 聚焦搜索框</li>'
          + '<li><span class="v23-kbd">n</span> 发起新话题</li>'
          + '<li><span class="v23-kbd">j</span> / <span class="v23-kbd">k</span> 下一帖 / 上一帖</li>'
          + '<li><span class="v23-kbd">Enter</span> 打开选中的话题</li>'
          + '<li><span class="v23-kbd">Esc</span> 关闭弹窗</li>'
          + '<li><span class="v23-kbd">Ctrl</span> + <span class="v23-kbd">K</span> 全站搜索</li>'
          + '<li><span class="v23-kbd">Ctrl</span> + <span class="v23-kbd">Enter</span> 在 AI 工作台生成结果</li>'
          + '</ul><div class="dc-note">提示：在输入框里打字时快捷键自动失效，不会误触。</div></div>'
          + '<div class="modal-foot"><button class="btn primary" data-act="close-modal">知道了</button></div>');
      }
      return;
    }
    if (!onForum || modalOpen()) return;
    if (e.key === '/') {
      var q = document.getElementById('cm-q');
      if (q) { e.preventDefault(); e.stopPropagation(); q.focus(); q.select(); }
      return;
    }
    if (e.key === 'n' || e.key === 'N') {
      var btn = document.querySelector('[data-act="cm-new"]');
      if (btn) { e.preventDefault(); btn.click(); }
      return;
    }
    if (e.key === 'j') { var arr = posts(); if (!arr.length) return; e.preventDefault(); selIdx = Math.min(arr.length - 1, selIdx + 1); paintSel(); return; }
    if (e.key === 'k') { var a2 = posts(); if (!a2.length) return; e.preventDefault(); selIdx = Math.max(0, selIdx - 1); paintSel(); return; }
    if (e.key === 'Enter' && selIdx >= 0) {
      var cur = posts()[selIdx];
      if (cur) { e.preventDefault(); cur.click(); }
    }
  }, true);

  /* ---------- 2. 话题详情 AI 摘要（本地抽取式） ---------- */
  function extractSummary(post) {
    var body = String(post.body || '').replace(/\s+/g, ' ').trim();
    var cmts = [];
    try { cmts = (window.Social && Social.cmts && Social.cmts[post.id]) || []; } catch (e) { cmts = []; }
    cmts = cmts.filter(function (c) { return c && !c.deleted && String(c.text || '').trim(); });
    function sents(txt) {
      return String(txt || '').split(/[。！？!?\n]+/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length >= 8; });
    }
    var all = [];
    cmts.forEach(function (c) { sents(c.text).forEach(function (s) { all.push({ s: s, by: c.author || '匿名' }); }); });
    var uniq = [], seen = {};
    all.forEach(function (x) { var k = x.s.slice(0, 14); if (!seen[k]) { seen[k] = 1; uniq.push(x); } });
    var key = uniq.filter(function (x) { return /建议|方法|可以|注意|关键|推荐|首先|步骤|试试|经验|做法|应该|需要/.test(x.s); }).slice(0, 3);
    var ask = uniq.filter(function (x) { return /[？?]|请问|怎么|如何|为什么|是否/.test(x.s); }).slice(0, 3);
    var best = null;
    try { best = Social.bestOf ? Social.bestOf(post.id) : null; } catch (e) {}
    var who = {};
    cmts.forEach(function (c) { if (c.author) who[c.author] = 1; });
    var nWho = Object.keys(who).length + 1;
    var html = '<div class="fm-summary" data-fm-sum="' + esc(post.id) + '">'
      + '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px">'
      + '<b>✦ AI 话题摘要</b><span class="aw-badge-ai">本地抽取 · 只基于本帖内容</span></div>';
    html += '<p style="margin:0 0 6px"><b>一句话：</b>' + esc(body.slice(0, 90) || '（暂无正文）') + (body.length > 90 ? '…' : '') + '</p>';
    html += '<p style="margin:0 0 6px;font-size:12.5px;color:var(--ink2)">共 ' + cmts.length + ' 条回复 · ' + nWho + ' 人参与' + (best ? ' · <b style="color:var(--mint)">已有最佳答案</b>' : ' · 还没有采纳最佳答案') + '</p>';
    if (best && best.text) html += '<p style="margin:0 0 6px"><b>最佳答案（' + esc(best.author || '') + '）：</b>' + esc(String(best.text).replace(/\s+/g, ' ').slice(0, 110)) + '</p>';
    if (key.length) html += '<div style="margin:4px 0"><b>回帖要点</b><ul style="margin:2px 0 0;padding-left:18px">' + key.map(function (x) { return '<li>' + esc(x.s) + ' <span style="color:var(--mute)">—— ' + esc(x.by) + '</span></li>'; }).join('') + '</ul></div>';
    if (ask.length) html += '<div style="margin:4px 0"><b>还没解决的疑问</b><ul style="margin:2px 0 0;padding-left:18px">' + ask.map(function (x) { return '<li>' + esc(x.s) + ' <span style="color:var(--mute)">—— ' + esc(x.by) + '</span></li>'; }).join('') + '</ul></div>';
    if (!key.length && !ask.length) html += '<p style="margin:0;font-size:12.5px;color:var(--mute)">回复还不多，暂未抽取到明确要点；有人回帖后会自动更新。</p>';
    html += '</div>';
    return html;
  }

  function injectSummary() {
    var host = document.getElementById('modal-host');
    if (!host) return;
    var det = host.querySelector('.cm-detail');
    if (!det) return;
    if (det.getAttribute('data-fm-btn') === '1') return;   /* 已注入过：防止 MutationObserver 自触发死循环 */
    var id = det.getAttribute('data-id');
    if (!id) return;
    var post = null;
    try { post = (window.Social && Social.posts && Social.posts[id]) || null; } catch (e) {}
    if (!post) return;
    var ops = det.querySelector('.cm-d-ops');
    if (!ops) return;
    det.setAttribute('data-fm-btn', '1');   /* 先打标记，再改 DOM */
    if (mo) mo.disconnect();
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'cm-op-btn fm-ai-btn';
    btn.textContent = '✦ AI 摘要';
    btn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      var old = det.querySelector('[data-fm-sum]');
      if (old) { old.remove(); return; }
      var wrap = document.createElement('div');
      wrap.innerHTML = extractSummary(post);
      var node = wrap.firstChild;
      var body = det.querySelector('.cm-d-body');
      if (body && body.parentNode) body.parentNode.insertBefore(node, body.nextSibling);
      else det.appendChild(node);
    });
    ops.appendChild(btn);
    if (mo) { try { mo.observe(host, { childList: true, subtree: true }); } catch (e) {} }
  }

  /* 详情弹窗每次重绘（回帖后）都补一次按钮 */
  var mo = null;
  function watchModal() {
    if (mo || !window.MutationObserver) return;
    var host = document.getElementById('modal-host');
    if (!host) return;
    mo = new MutationObserver(function () {
      try { if (!host.querySelector('.cm-detail[data-fm-btn]')) injectSummary(); } catch (e) {}
    });
    mo.observe(host, { childList: true, subtree: true });
  }

  /* ---------- 3. 详情阅读进度条 ---------- */
  document.addEventListener('scroll', function () {
    var box = document.querySelector('#modal-host .modal');
    if (!box || !box.classList.contains('cm-detail-modal')) return;
    var bar = box.querySelector('.fm-progress');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'fm-progress';
      bar.style.cssText = 'position:sticky;top:0;left:0;height:3px;background:linear-gradient(90deg,var(--primary),var(--ai));z-index:9;width:0;border-radius:0 3px 3px 0;transition:width .08s linear;pointer-events:none';
      box.insertBefore(bar, box.firstChild);
    }
    var max = Math.max(1, box.scrollHeight - box.clientHeight);
    bar.style.width = Math.min(100, Math.round(box.scrollTop / max * 100)) + '%';
  }, true);

  /* ---------- 4. PWA：manifest + service worker ---------- */
  function initPWA() {
    if (document.getElementById('v23-manifest')) return;
    var l = document.createElement('link');
    l.id = 'v23-manifest'; l.rel = 'manifest'; l.href = 'manifest.webmanifest';
    document.head.appendChild(l);
    var tc = document.createElement('meta'); tc.name = 'theme-color'; tc.content = '#A83B63'; document.head.appendChild(tc);
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        /* v32.3：主动检查更新，但只在确实存在新 SW 且旧 SW 已在控制页面时才触发接管重载，
           避免首次安装 SW 的 controllerchange 打断首屏渲染与自动化巡检 */
        var upgrade = function (worker) {
          if (!worker || !navigator.serviceWorker.controller) return;
          try { sessionStorage.setItem('__sw_upgrade', '1'); } catch (e) {}
          try { worker.postMessage({ type: 'SKIP_WAITING' }); } catch (e) {}
        };
        try { reg.update(); } catch (e) {}
        if (reg.waiting) upgrade(reg.waiting);
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', function () {
            if (nw.state === 'installed') upgrade(nw);
          });
        });
      }).catch(function () {});
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        /* 仅真正升级时自动重载一次，且延迟以避开页面初始化 */
        try {
          if (sessionStorage.getItem('__sw_upgrade') !== '1') return;
          sessionStorage.removeItem('__sw_upgrade');
          if (sessionStorage.getItem('__sw_reloaded') === '1') return;
          sessionStorage.setItem('__sw_reloaded', '1');
          setTimeout(function () { location.reload(); }, 400);
        } catch (e) {}
      });
    }
  }

  /* 挂载：每次渲染后补按钮 + 启动观察器 */
  function mount() {
    watchModal();
    injectSummary();
  }
  if (window.App) {
    var _r = App.render.bind(App);
    App.render = function () { _r(); try { mount(); } catch (e) {} };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { try { initPWA(); mount(); } catch (e) {} });
  else { try { initPWA(); mount(); } catch (e) {} }

  window.FM23 = { extractSummary: extractSummary, injectSummary: injectSummary };
})();
