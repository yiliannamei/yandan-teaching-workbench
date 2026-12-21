/* ==========================================================
   js/v23-spring.js · v23.0 弹力物理动效引擎（Spring Motion）
   ----------------------------------------------------------
   不是「淡入淡出」，而是真弹簧：
     F = -k·x - c·v      （胡克定律 + 阻尼）
     a = F / m           （牛顿第二定律）
     v += a·dt; x += v·dt
   默认参数：k = 0.16 / c = 0.78 / m = 1（与 css/v23.css 的 --sp-* 一致）
   · 过冲（overshoot）自然出现：位移会先冲过目标再回弹，像弹簧按下去松手
   · 只动 transform / opacity，不触发布局重排（不抖页面）
   · prefers-reduced-motion 时全部降级为静态
   · 对外暴露 window.Spring23，供其它模块调用：
       Spring23.to(el, { y: 12, scale: .96, opacity: 0 }, { k, c, m, from })
       Spring23.pop(el)  Spring23.shake(el)  Spring23.flip(el)
   ========================================================== */
(function () {
  if (window.Spring23) return;
  var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. 弹簧内核 ---------- */
  function to(el, target, opt) {
    if (!el) return function () {};
    if (REDUCE) {
      if (target.opacity !== undefined) el.style.opacity = target.opacity;
      return function () {};
    }
    opt = opt || {};
    var k = opt.k || 0.16, c = opt.c || 0.78, m = opt.m || 1;
    var from = opt.from || {};
    var cur = {
      x: from.x !== undefined ? from.x : 0,
      y: from.y !== undefined ? from.y : 0,
      s: from.scale !== undefined ? from.scale : 1,
      r: from.rotate !== undefined ? from.rotate : 0,
      o: from.opacity !== undefined ? from.opacity : 1
    };
    var tgt = {
      x: target.x !== undefined ? target.x : 0,
      y: target.y !== undefined ? target.y : 0,
      s: target.scale !== undefined ? target.scale : 1,
      r: target.rotate !== undefined ? target.rotate : 0,
      o: target.opacity !== undefined ? target.opacity : 1
    };
    var v = { x: 0, y: 0, s: 0, r: 0, o: 0 };
    var raf = 0, last = performance.now(), stop = false;
    if (opt.initial) {
      el.style.opacity = cur.o;
      el.style.transform = 'translate3d(' + cur.x + 'px,' + cur.y + 'px,0) scale(' + cur.s + ') rotate(' + cur.r + 'deg)';
    }
    function tick(now) {
      if (stop) return;
      var dt = Math.min(2.4, (now - last) / 16.667); last = now;
      var done = true;
      ['x', 'y', 's', 'r', 'o'].forEach(function (p) {
        var dx = tgt[p] - cur[p];
        var a = (-k * dx - c * v[p]) / m;
        v[p] += a * dt;
        cur[p] += v[p] * dt;
        if (Math.abs(v[p]) > 0.0008 || Math.abs(dx) > 0.0015) done = false;
      });
      el.style.opacity = cur.o;
      el.style.transform = 'translate3d(' + cur.x.toFixed(2) + 'px,' + cur.y.toFixed(2) + 'px,0) scale(' + cur.s.toFixed(3) + ') rotate(' + cur.r.toFixed(2) + 'deg)';
      if (!done) raf = requestAnimationFrame(tick);
      else if (opt.clean !== false) { el.style.opacity = tgt.o === 1 ? '' : tgt.o; el.style.transform = ''; }
    }
    raf = requestAnimationFrame(tick);
    return function () { stop = true; cancelAnimationFrame(raf); };
  }

  /* 入场：从偏移 + 缩小 弹回原位 */
  function enter(el, opt) {
    if (!el || REDUCE) return;
    opt = opt || {};
    var y = opt.y !== undefined ? opt.y : 14, sc = opt.scale !== undefined ? opt.scale : 0.96;
    el.style.opacity = '0';
    to(el, { x: 0, y: 0, scale: 1, opacity: 1 }, {
      k: 0.14, c: 0.72, initial: true,
      from: { y: y, scale: sc, opacity: 0 }
    });
  }

  /* 按一下：先压扁再弹回（带过冲） */
  function pop(el) {
    if (!el || REDUCE) return;
    el.style.transform = '';
    to(el, { scale: 1 }, { k: 0.32, c: 0.42, from: { scale: 0.9 } });
  }

  /* 摇头：错误 / 需要引起注意 */
  function shake(el) {
    if (!el || REDUCE) return;
    var start = performance.now();
    (function frame(now) {
      var t = (now - start) / 420;
      if (t >= 1) { el.style.transform = ''; return; }
      var x = Math.sin(t * Math.PI * 6) * (1 - t) * 9;
      el.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
      requestAnimationFrame(frame);
    })(start);
  }

  /* 翻牌：Y 轴翻面（带弹力过冲） */
  function flip(el) {
    if (!el || REDUCE) return;
    el.style.transition = 'none';
    el.animate([
      { transform: 'rotateY(0deg) scale(1)' },
      { transform: 'rotateY(90deg) scale(.96)' },
      { transform: 'rotateY(180deg) scale(1)' }
    ], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  }

  /* ---------- 2. 涟漪（点击反馈） ---------- */
  function ripple(e) {
    if (REDUCE) return;
    var btn = e.target.closest('.btn, .aw-tool, .cd-tpl, .v23-chip, .fm-sort button');
    if (!btn) return;
    var cs = getComputedStyle(btn);
    if (cs.position === 'static') btn.style.position = 'relative';
    if (cs.overflow === 'visible') btn.style.overflow = 'hidden';
    var r = btn.getBoundingClientRect();
    var d = Math.max(r.width, r.height) * 1.1;
    var sp = document.createElement('span');
    sp.className = 's23-ripple';
    sp.style.width = sp.style.height = d + 'px';
    sp.style.left = (e.clientX - r.left - d / 2) + 'px';
    sp.style.top = (e.clientY - r.top - d / 2) + 'px';
    btn.appendChild(sp);
    setTimeout(function () { sp.remove(); }, 620);
  }

  /* ---------- 3. 磁吸：主按钮靠近指针时轻微被「吸」过去 ---------- */
  function magnetic(el) {
    if (REDUCE || el.dataset.s23mag) return;
    el.dataset.s23mag = '1';
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
      var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      el.style.transform = 'translate3d(' + (dx * 6).toFixed(2) + 'px,' + (dy * 4).toFixed(2) + 'px,0)';
    });
    el.addEventListener('pointerleave', function () {
      to(el, { x: 0, y: 0, scale: 1 }, { k: 0.26, c: 0.52, from: { x: 0, y: 0, scale: 1 } });
    });
  }

  /* ---------- 4. 卡片指针高光（CSS 变量 --mx/--my 交给样式用） ---------- */
  function tilt(el) {
    if (REDUCE || el.dataset.s23tilt) return;
    el.dataset.s23tilt = '1';
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      el.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    });
  }

  /* ---------- 5. 滚动进入：IntersectionObserver 触发弹簧入场 ---------- */
  var io = null;
  function observeReveal(root) {
    if (REDUCE || !('IntersectionObserver' in window)) return;
    if (!io) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          en.target.classList.add('in');
          io.unobserve(en.target);
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    }
    (root || document).querySelectorAll('.s23-reveal:not(.in)').forEach(function (el) { io.observe(el); });
  }

  /* ---------- 6. 每次换页后挂载 ---------- */
  function mount() {
    var host = document.getElementById('view');
    if (!host) return;
    /* 页头与卡片：依次弹入（最多 10 个，避免长页面拖沓） */
    var cards = host.querySelectorAll('.card, .aw-tool, .dc-stat, .cd-item, .cd-ver');
    var n = 0;
    cards.forEach(function (el) {
      if (el.dataset.s23in) return;
      el.dataset.s23in = '1';
      if (REDUCE) return;
      if (n < 10) {
        el.style.animationDelay = (n * 34) + 'ms';
        el.classList.add('s23-pop');
        n++;
      }
    });
    host.querySelectorAll('.btn.primary').forEach(magnetic);
    host.querySelectorAll('.aw-tool, .dc-stat, .card').forEach(tilt);
    observeReveal(host);
  }

  /* ---------- 7. 全局事件（只绑一次） ---------- */
  document.addEventListener('click', ripple, true);
  document.addEventListener('pointerdown', function (e) {
    var el = e.target.closest('.btn, .aw-tool, .cd-tpl, .cd-tab');
    if (el && !REDUCE) el.style.transform = 'scale(.965)';
  }, true);
  document.addEventListener('pointerup', function (e) {
    var el = e.target.closest('.btn, .aw-tool, .cd-tpl, .cd-tab');
    if (el && !REDUCE) el.style.transform = '';
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') return;
    if (REDUCE) return;
    /* 表单校验失败 / 危险操作时，给聚焦元素一个摇头反馈 */
    if (e.key === 'Enter' && e.target && e.target.matches && e.target.matches('input')) {
      var card = e.target.closest('.card');
      if (card) pop(card);
    }
  });

  /* 包装 App.render：渲染完自动挂载（与 net-plus.js 同样方式，互不冲突） */
  function hook() {
    if (!window.App || App.__s23) return;
    App.__s23 = 1;
    var orig = App.render.bind(App);
    App.render = function () {
      orig();
      try { mount(); } catch (err) { console.warn('spring mount', err); }
    };
    try { mount(); } catch (err) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook);
  else hook();

  window.Spring23 = {
    to: to, enter: enter, pop: pop, shake: shake, flip: flip,
    mount: mount, reveal: observeReveal,
    reduced: REDUCE,
    config: { stiffness: 0.16, damping: 0.78, mass: 1 }
  };
})();
