/* ==========================================================
   js/v32-polish.js · v32 精品版主题切换系统
   ----------------------------------------------------------
   七套主题：淡粉校园·默认（S3 多彩分区）/ T3 彩色分区·静白内容 / 玫瑰珠光 / 樱粉·素雅 / 青瓷·清雅 / 墨蓝·沉稳 / 暖杏·柔和
   · 同步到 html[data-v32-theme]，由 css/v32-polish.css 覆盖真实变量
   · localStorage 持久化；不触碰 data-theme="dark" 与任何业务 data-act
   · 监听 hashchange / 视图重绘 / DOM 变动，保证顶栏入口常驻
   ========================================================== */
(function () {
  'use strict';

  var STORE_KEY = 'v32_theme_v6';
  var THEMES = [
    { id: 'pastel',    name: 'S3 多彩分区 · 默认', desc: '11 色马卡龙 · 淡粉净面', bg: '#FFFCFD', line: '#F2A3C0', accent: '#B0356E' },
    { id: 'quietwhite',name: 'T3 · 彩色分区 · 静白内容', desc: '11 色马卡龙导航 · 纯白中性边卡', bg: '#FFFFFF', line: '#E7E4E8', accent: '#B0356E' },
    { id: 'rosepearl', name: '玫瑰珠光', desc: '淡粉玫瑰 · 珠光高光', bg: '#FFF9FB', line: '#EFA9C8', accent: '#B0356E' },
    { id: 'sakura',    name: '樱粉 · 素雅', desc: '原版樱粉 · 暖纸底', bg: '#FAF6F3', line: '#E8D9E0', accent: '#A83B63' },
    { id: 'celadon',   name: '青瓷 · 清雅', desc: '青瓷绿 · 素雅留白', bg: '#F4F7F5', line: '#D8E5E0', accent: '#1B6B60' },
    { id: 'inkblue',   name: '墨蓝 · 沉稳', desc: '墨蓝调 · 理性专注', bg: '#F4F6F9', line: '#DAE2EC', accent: '#26507D' },
    { id: 'apricot',   name: '暖杏 · 柔和', desc: '暖杏棕 · 温润舒适', bg: '#FBF7F2', line: '#E8DCCE', accent: '#A6542A' }
  ];
  var IDS = THEMES.map(function (t) { return t.id; });

  function safeGet() {
    try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; }
  }
  function safeSet(v) {
    try { localStorage.setItem(STORE_KEY, v); } catch (e) {}
  }

  var savedId = safeGet();
  if (!savedId) { try { savedId = localStorage.getItem('v32_theme_v5'); } catch (e) {} }
  var current = IDS.indexOf(savedId) >= 0 ? savedId : 'pastel';

  function applyTheme(id, persist) {
    if (IDS.indexOf(id) < 0) id = 'pastel';
    current = id;
    document.documentElement.dataset.v32Theme = id;
    if (persist !== false) safeSet(id);
    syncButtons();
    try {
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', THEMES.filter(function (t) { return t.id === id; })[0].bg);
    } catch (e) {}
  }

  function syncButtons() {
    var btn = document.querySelector('.v32-theme-btn');
    if (btn) {
      btn.setAttribute('aria-label', '切换主题 · 当前：' + labelOf(current));
      btn.title = '切换主题 · 当前：' + labelOf(current);
    }
    var opts = document.querySelectorAll('.v32-theme-opt');
    for (var i = 0; i < opts.length; i++) {
      opts[i].setAttribute('aria-checked', opts[i].getAttribute('data-v32-theme') === current ? 'true' : 'false');
    }
  }

  function labelOf(id) {
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i].name;
    return THEMES[0].name;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function closeMenu() {
    var menu = document.querySelector('.v32-theme-menu');
    var btn = document.querySelector('.v32-theme-btn');
    if (menu) menu.classList.remove('open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 3v9h9"/>'
    + '<path d="M17.5 3.5a2.2 2.2 0 0 1 3 3l-4.8 4.8-1.2-1.2 4.8-4.8z"/>'
    + '</svg>';

  function buildWidget() {
    if (document.querySelector('.v32-theme-wrap')) return true;
    var right = document.querySelector('.tb15-right');
    if (!right) return false;

    var wrap = document.createElement('div');
    wrap.className = 'v32-theme-wrap';
    var optsHtml = THEMES.map(function (t) {
      return '<button type="button" class="v32-theme-opt" role="menuitemradio" aria-checked="false"'
        + ' data-v32-theme="' + t.id + '" data-v32-pick="1">'
        + '<span class="v32-swatch" style="--sw-bg:' + t.bg + ';--sw-line:' + t.line + ';--sw-accent:' + t.accent + '" aria-hidden="true"></span>'
        + '<span>' + esc(t.name) + '<small>' + esc(t.desc) + '</small></span>'
        + '<span class="v32-theme-check" aria-hidden="true">✓</span>'
        + '</button>';
    }).join('');

    wrap.innerHTML =
      '<button type="button" class="v32-theme-btn" aria-haspopup="menu" aria-expanded="false">'
      + ICON + '</button>'
      + '<div class="v32-theme-menu" role="menu" aria-label="选择工作台主题">'
      + '<div class="v32-theme-title">工作台主题</div>'
      + optsHtml
      + '</div>';

    var anchor = right.querySelector('#v15-theme');
    if (anchor && anchor.parentNode === right) right.insertBefore(wrap, anchor);
    else right.appendChild(wrap);

    var btn = wrap.querySelector('.v32-theme-btn');
    var menu = wrap.querySelector('.v32-theme-menu');

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = menu.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      syncButtons();
    });

    menu.addEventListener('click', function (e) {
      e.stopPropagation();
      var opt = e.target.closest('[data-v32-pick]');
      if (!opt) return;
      applyTheme(opt.getAttribute('data-v32-theme'), true);
      closeMenu();
      btn.focus();
    });

    return true;
  }

  function onDocClick(e) {
    if (!e.target.closest('.v32-theme-wrap')) closeMenu();
  }
  function onKey(e) {
    if (e.key === 'Escape') closeMenu();
  }
  function onHash() {
    closeMenu();
    ensure();
  }

  var observer = null;
  var timer = null;
  function ensure() {
    if (buildWidget()) {
      if (observer) { try { observer.disconnect(); } catch (e) {} observer = null; }
      if (timer) { clearInterval(timer); timer = null; }
      return;
    }
    if (!observer && window.MutationObserver) {
      observer = new MutationObserver(function () {
        if (buildWidget()) ensure();
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
    if (!timer) timer = setInterval(ensure, 1200);
  }

  /* 立刻应用主题，尽量缩短首帧色差；再等待顶栏渲染注入入口 */
  applyTheme(current, false);
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', onHash);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensure);
  else ensure();
  window.addEventListener('load', ensure);

  /* 视图重绘钩子：App.render 每次重绘后复查顶栏入口 */
  try {
    if (window.App && typeof window.App.render === 'function' && !window.App.__v32Wrapped) {
      var orig = window.App.render;
      window.App.render = function () {
        var r = orig.apply(this, arguments);
        ensure();
        return r;
      };
      window.App.__v32Wrapped = true;
    }
  } catch (e) {}

  window.V32Polish = {
    themes: THEMES,
    getTheme: function () { return current; },
    setTheme: function (id) { applyTheme(id, true); },
    ensure: ensure
  };
})();
