/* ==========================================================
   motion.js · 弹力物理与页面交互引擎
   纯前端零依赖，只用 transform / opacity，不改变布局高度。
   弹簧模型：v += (target - x) * stiffness; v *= damping; x += v
   重力模型：vy += gravity; 反弹 vy *= -restitution; 摩擦 vx *= friction
   尊重 prefers-reduced-motion：系统要求减少动效时全部降级为静态。
   ========================================================== */
(function(){
  const REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ---------- 弹簧物理内核 ---------- */
  function spring(el, opt){
    if(REDUCE || !el) return () => {};
    const o = Object.assign({ stiffness: 0.12, damping: 0.82, x: 0, y: 0, scale: 1 }, opt || {});
    let px = o.x, py = o.y, ps = o.scale, vx = 0, vy = 0, vs = 0, raf = 0;
    const tx = 0, ty = 0, ts = 1;
    function tick(){
      vx += (tx - px) * o.stiffness; vy += (ty - py) * o.stiffness;
      vs += (ts - ps) * o.stiffness;
      vx *= o.damping; vy *= o.damping; vs *= o.damping;
      px += vx; py += vy; ps += vs;
      el.style.transform = 'translate3d(' + px.toFixed(2) + 'px,' + py.toFixed(2) + 'px,0) scale(' + ps.toFixed(3) + ')';
      if(Math.abs(vx) + Math.abs(vy) + Math.abs(vs) + Math.abs(px) + Math.abs(py) + Math.abs(ps - 1) > 0.004){
        raf = requestAnimationFrame(tick);
      }else{
        el.style.transform = '';
      }
    }
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); el.style.transform = ''; };
  }

  /* ---------- 重力粒子（多媒体专区演示） ---------- */
  const G = { canvas: null, ctx: null, balls: [], raf: 0, w: 0, h: 0, dpr: 1 };

  function gResize(){
    if(!G.canvas || !G.canvas.parentElement) return;
    const r = G.canvas.parentElement.getBoundingClientRect();
    G.w = Math.max(200, r.width * 0.44); G.h = Math.max(160, r.height - 20);
    G.dpr = Math.min(2, window.devicePixelRatio || 1);
    G.canvas.width = G.w * G.dpr; G.canvas.height = G.h * G.dpr;
    G.canvas.style.width = G.w + 'px'; G.canvas.style.height = G.h + 'px';
    G.ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
  }

  function gTick(){
    if(!G.ctx) return;
    const c = G.ctx;
    c.clearRect(0, 0, G.w, G.h);
    /* 地面 */
    c.fillStyle = 'rgba(78,140,122,.10)';
    c.fillRect(0, G.h - 8, G.w, 8);
    G.balls.forEach(b => {
      b.vy += 0.42;                 /* gravity */
      b.vx *= 0.995;               /* friction */
      b.x += b.vx; b.y += b.vy;
      if(b.y + b.r > G.h - 8){     /* restitution */
        b.y = G.h - 8 - b.r;
        b.vy *= -0.78;
        if(Math.abs(b.vy) < 0.6) b.vy = 0;
        b.vx *= 0.94;
      }
      if(b.x < b.r){ b.x = b.r; b.vx *= -0.7; }
      if(b.x > G.w - b.r){ b.x = G.w - b.r; b.vx *= -0.7; }
      const grad = c.createRadialGradient(b.x - b.r * .35, b.y - b.r * .4, 1, b.x, b.y, b.r);
      grad.addColorStop(0, b.light); grad.addColorStop(1, b.color);
      c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      c.fillStyle = grad; c.fill();
      c.fillStyle = 'rgba(255,255,255,.55)';
      c.beginPath(); c.arc(b.x - b.r * .32, b.y - b.r * .38, b.r * .18, 0, Math.PI * 2); c.fill();
    });
    G.balls = G.balls.filter(b => b.life-- > 0);
    G.raf = requestAnimationFrame(gTick);
  }

  function startGravity(n){
    const el = $('#mm-gravity');
    if(!el || REDUCE) return;
    if(!G.canvas || G.canvas !== el){
      G.canvas = el; G.ctx = el.getContext('2d');
      window.addEventListener('resize', gResize);
      gResize();
    }
    if(!G.ctx) return;
    const palette = [['#4E8C7A','#9ED0BC'],['#C98A6D','#EFC4AC'],['#7FB3A0','#CFE9DC'],
                     ['#C0924F','#EBD2A6'],['#8C9C96','#CCD8D3']];
    for(let i = 0; i < (n || 3); i++){
      const p = palette[Math.floor(Math.random() * palette.length)];
      G.balls.push({ x: 30 + Math.random() * Math.max(40, G.w - 60), y: -20 - Math.random() * 60,
        r: 11 + Math.random() * 13, vx: (Math.random() - .5) * 5, vy: Math.random() * 2,
        color: p[0], light: p[1], life: 900 });
    }
    if(G.balls.length > 26) G.balls = G.balls.slice(-26);
    if(!G.raf) G.raf = requestAnimationFrame(gTick);
  }

  function stopGravity(){
    if(G.raf){ cancelAnimationFrame(G.raf); G.raf = 0; }
    G.balls = [];
    if(G.ctx && G.w) G.ctx.clearRect(0, 0, G.w, G.h);
  }

  /* ---------- 点击反馈：波纹 / 冲击波 ---------- */
  function ripple(e){
    if(REDUCE) return;
    const el = e.target.closest('.btn, .nav-item, .tb, .zn-card, .mm-step, .seg-b, .adm-tab');
    if(!el) return;
    const r = el.getBoundingClientRect();
    const s = document.createElement('span');
    s.className = 'mo-ripple';
    const size = Math.max(r.width, r.height) * 1.6;
    s.style.width = s.style.height = size + 'px';
    s.style.left = (e.clientX - r.left - size / 2) + 'px';
    s.style.top = (e.clientY - r.top - size / 2) + 'px';
    if(getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.appendChild(s);
    setTimeout(() => s.remove(), 620);
  }

  /* ---------- 页面入场 / 滚动揭示 / 进度条 ---------- */
  let io = null, progress = null;

  function mount(){
    try{
      if(REDUCE) return;
      const host = $('#view');
      if(host){
        /* 页面弹性入场：只动 transform/opacity，不改高度 */
        host.classList.remove('mo-enter');
        void host.offsetWidth;
        host.classList.add('mo-enter');
        $$('.zn-card, .mm-step, .fam-row, .card', host).slice(0, 40).forEach((el, i) => {
          el.classList.remove('mo-stagger');
          el.style.setProperty('--mo-i', String(Math.min(i, 12)));
          void el.offsetWidth;
          el.classList.add('mo-stagger');
        });
      }
      /* 滚动揭示 */
      if('IntersectionObserver' in window){
        if(io) io.disconnect();
        io = new IntersectionObserver(es => es.forEach(x => {
          if(x.isIntersecting){ x.target.classList.add('mo-in'); io.unobserve(x.target); }
        }), { threshold: .08 });
        $$('.zn-sec, .zn-grid > .zn-card').slice(0, 80).forEach(el => {
          el.classList.add('mo-reveal'); io.observe(el);
        });
      }
      /* 顶部滚动进度条 */
      if(!progress){
        progress = document.createElement('div');
        progress.className = 'mo-progress';
        document.body.appendChild(progress);
        window.addEventListener('scroll', onScroll, { passive: true });
      }
      onScroll();
      /* 数字滚动 */
      $$('.mo-count').forEach(el => {
        const target = Number(el.dataset.n || el.textContent.replace(/[^\d]/g, '') || 0);
        if(!target || el.dataset.done) return;
        el.dataset.done = '1';
        const t0 = performance.now(), dur = 900;
        (function tk(now){
          const t = Math.min(1, (now - t0) / dur);
          el.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
          if(t < 1) requestAnimationFrame(tk);
        })(t0);
      });
      if($('#mm-gravity')) startGravity(3);
    }catch(e){ /* 动效失败不能影响业务 */ }
  }

  function onScroll(){
    if(!progress) return;
    const h = document.documentElement;
    const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight);
    progress.style.transform = 'scaleX(' + Math.min(1, Math.max(0, p)) + ')';
  }

  /* ---------- 拖拽回弹（专区卡片） ---------- */
  function dragBind(){
    if(REDUCE) return;
    $$('.mo-drag').forEach(el => {
      if(el.dataset.moDrag) return;
      el.dataset.moDrag = '1';
      let sx = 0, sy = 0, active = false, cancel = null;
      el.addEventListener('pointerdown', ev => {
        if(ev.target.closest('button, a, input')) return;
        active = true; sx = ev.clientX; sy = ev.clientY;
        if(cancel) cancel();
        el.setPointerCapture && el.setPointerCapture(ev.pointerId);
      });
      el.addEventListener('pointermove', ev => {
        if(!active) return;
        el.style.transform = 'translate3d(' + (ev.clientX - sx) * .55 + 'px,'
          + (ev.clientY - sy) * .55 + 'px,0) scale(1.02)';
      });
      el.addEventListener('pointerup', () => {
        if(!active) return;
        active = false;
        cancel = spring(el, { stiffness: .14, damping: .80, x: (ev0(el)), scale: 1.02 });
      });
      function ev0(){ const m = /translate3d\(([-\d.]+)px,([-\d.]+)px/.exec(el.style.transform || '');
        return m ? parseFloat(m[1]) : 0; }
    });
  }

  /* ---------- 对外 ---------- */
  window.Motion = {
    reduced: REDUCE, spring, burstGravity: startGravity, stopGravity,
    mount, ripple, dragBind,
    nudge(el, x, y, scale){ return spring(el, { x: x || 0, y: y || 0, scale: scale || 1 }); }
  };

  document.addEventListener('click', ripple, true);

  /* 接管 App.render，让每次路由/重绘后自动挂载动效 */
  function hook(){
    if(!window.App || !App.render || App.render.__mo) return false;
    const orig = App.render;
    App.render = function(){
      orig.apply(this, arguments);
      mount();
      setTimeout(dragBind, 30);
    };
    App.render.__mo = true;
    return true;
  }
  if(!hook()){
    const t = setInterval(() => { if(hook()) clearInterval(t); }, 60);
    setTimeout(() => clearInterval(t), 3000);
  }
  /* 首次渲染已发生，补挂一次 */
  setTimeout(() => { mount(); dragBind(); }, 80);
})();
