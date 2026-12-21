/* ==========================================================
   physics.js · v4.0 物理重力层
   1) 横幅粉笔屑：真正的重力 + 地面反弹 + 摩擦（canvas）
   2) 便签墙：便签受重力下落、可拖拽、可甩出、互相碰撞、落地回弹
   3) 卡片入场：重力下落 + 两次回弹（CSS 关键帧，避免整页 JS 抖动）
   4) 右上角「重力」开关，记忆偏好；prefers-reduced-motion 自动关闭
   数据：服务器模式存 /api/kv?ns=board，单机模式存 localStorage
   ========================================================== */

const PH = {
  key: 'wb.physics',
  on: true,
  reduce: false,
  raf: 0,
  last: 0,
  parts: [],
  notes: [],
  items: [],
  board: null,
  drag: null,
  saveTimer: 0,
  loaded: false
};

(function phBoot(){
  try { PH.reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch(e){}
  try { if(localStorage.getItem(PH.key) === '0') PH.on = false; } catch(e){}
})();
function phOn(){ return PH.on && !PH.reduce; }
function phSetOn(v){
  PH.on = !!v;
  try { localStorage.setItem(PH.key, PH.on ? '1' : '0'); } catch(e){}
  if(!phOn()){ phStop(); document.body.classList.add('ph-off'); }
  else { document.body.classList.remove('ph-off'); phBannerMount(); phBoardMount(); }
  toast(PH.on ? '重力特效已开启' : '重力特效已关闭（内容不受影响）');
}

/* ==========================================================
   一、横幅粉笔屑
   ========================================================== */
const PH_TONE = ['#F2E4C8', '#B08B4F', '#E9F1EC', '#D9BE8C', '#9FC0B2'];

function phBannerMount(){
  if(!phOn()) return;
  const banner = document.querySelector('.demo-banner:not([data-ph])');
  if(!banner) return;
  banner.dataset.ph = '1';
  if(getComputedStyle(banner).position === 'static') banner.style.position = 'relative';
  const cv = document.createElement('canvas');
  cv.className = 'ph-dust';
  cv.setAttribute('aria-hidden', 'true');
  banner.appendChild(cv);
  const ctx = cv.getContext('2d');
  const size = () => {
    const r = banner.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.max(1, r.width * dpr);
    cv.height = Math.max(1, r.height * dpr);
    cv.style.width = r.width + 'px';
    cv.style.height = r.height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: r.width, h: r.height };
  };
  let box = size();
  let raf = 0, spawn = 0;

  function add(n){
    for(let i = 0; i < n; i++){
      PH.parts.push({
        x: Math.random() * box.w,
        y: -8 - Math.random() * 40,
        vx: (Math.random() - .5) * .35,
        vy: .2 + Math.random() * .5,
        r: 1 + Math.random() * 2.2,
        a: .25 + Math.random() * .5,
        ang: Math.random() * 6.28,
        va: (Math.random() - .5) * .06,
        c: PH_TONE[(Math.random() * PH_TONE.length) | 0],
        life: 1500
      });
    }
    if(PH.parts.length > 90) PH.parts = PH.parts.slice(-90);
    if(!raf) loop();
  }

  function tick(){
    const g = 0.075, bounce = -0.34, floor = box.h - 2;
    ctx.clearRect(0, 0, box.w, box.h);
    PH.parts.forEach(p => {
      p.vy += g;
      p.vx *= 0.995;
      p.x += p.vx; p.y += p.vy; p.ang += p.va;
      if(p.y > floor){
        p.y = floor;
        p.vy = Math.abs(p.vy) > 1.1 ? p.vy * bounce : 0;
        p.vx *= 0.86; p.va *= 0.8;
      }
      if(p.x < 0){ p.x = 0; p.vx *= -.5; }
      if(p.x > box.w){ p.x = box.w; p.vx *= -.5; }
      p.life--;
      const fade = p.life < 200 ? Math.max(0, p.life / 200) : 1;
      ctx.save();
      ctx.globalAlpha = p.a * fade;
      ctx.fillStyle = p.c;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang);
      ctx.fillRect(-p.r, -p.r * .7, p.r * 2, p.r * 1.4);
      ctx.restore();
    });
    PH.parts = PH.parts.filter(p => p.life > 0 && p.y < box.h + 30);
  }

  function loop(){
    tick();
    if(!PH.parts.length){ raf = 0; ctx.clearRect(0, 0, box.w, box.h); return; }
    raf = requestAnimationFrame(loop);
  }

  function burst(e){
    const r = banner.getBoundingClientRect();
    for(let i = 0; i < 14; i++){
      PH.parts.push({
        x: (e.clientX || r.left + r.width / 2) - r.left,
        y: (e.clientY || r.top + 20) - r.top,
        vx: (Math.random() - .5) * 3.4,
        vy: -1.6 - Math.random() * 2.6,
        r: 1 + Math.random() * 2.4,
        a: .45 + Math.random() * .45,
        ang: Math.random() * 6.28, va: (Math.random() - .5) * .3,
        c: PH_TONE[(Math.random() * PH_TONE.length) | 0],
        life: 900
      });
    }
    if(!raf) loop();
  }

  spawn = setInterval(() => {
    if(phOn() && !document.hidden) add(2);
  }, 1100);
  add(10);
  banner.addEventListener('click', burst);
  window.addEventListener('resize', () => { box = size(); });
  banner._phDust = { stop(){ clearInterval(spawn); if(raf) cancelAnimationFrame(raf); cv.remove(); } };
}

/* ==========================================================
   二、便签墙（真实重力 + 拖拽 + 甩出 + 碰撞）
   ========================================================== */
const PH_COLORS = ['gold', 'mint', 'sky', 'rose', 'sand'];
const PH_SEED = [
  { id: 'n1', text: '三(1)班《观察一杯水》器材：透明杯 12 套、食用色素 1 盒', color: 'gold', x: 26, y: 18 },
  { id: 'n2', text: '周五前把单元卷三层（基础/探究/拓展）传到资源共享', color: 'mint', x: 210, y: 60 },
  { id: 'n3', text: '找李伟老师确认小初衔接「水的三态」听课时间', color: 'sky', x: 400, y: 26 },
  { id: 'n4', text: '家长会回执：未交 6 人，逐一电话跟进', color: 'rose', x: 120, y: 150 }
];

async function phLoadBoard(force){
  if(PH.loaded && !force) return;
  PH.loaded = true;
  const srv = !!(window.Net && Net.mode === 'server' && Net.token);
  let arr = null;
  if(srv){
    const d = await Net.req('kv?ns=board');
    if(d && d.ok && d.data && Array.isArray(d.data.notes)) arr = d.data.notes;
  }
  if(!arr){
    try { arr = JSON.parse(localStorage.getItem('wb.board') || 'null'); } catch(e){ arr = null; }
  }
  if(!Array.isArray(arr) || !arr.length) arr = PH_SEED.map(n => Object.assign({}, n));
  PH.items = arr.filter(n => n && n.id && typeof n.text === 'string').slice(0, 40);
}

function phSaveBoard(){
  clearTimeout(PH.saveTimer);
  PH.saveTimer = setTimeout(async () => {
    const clean = PH.items.map(n => ({ id: n.id, text: n.text, color: n.color, x: Math.round(n.x || 0), y: Math.round(n.y || 0) }));
    try { localStorage.setItem('wb.board', JSON.stringify(clean)); } catch(e){}
    if(window.Net && Net.mode === 'server' && Net.token){
      await Net.req('kv', { method: 'POST', body: { ns: 'board', k: 'notes', v: clean } });
    }
  }, 700);
}

function phBoardMount(){
  const el = document.getElementById('ph-board');
  if(!el) return;
  if(PH.board === el && el.dataset.mounted === '1') { phBoardStart(); return; }
  PH.board = el;
  el.dataset.mounted = '1';
  phBoardStart();
}

function phBoardStart(){
  const b = PH.board;
  if(!b) return;
  /* 渲染便签 DOM */
  b.querySelectorAll('.ph-note').forEach(n => n.remove());
  PH.notes = [];
  PH.items.forEach((it, i) => {
    const n = document.createElement('div');
    n.className = 'ph-note ph-' + (it.color || 'gold');
    n.dataset.id = it.id;
    n.style.setProperty('--i', String(i));
    n.innerHTML = `<div class="ph-note-t">${esc(it.text)}</div>
      <button class="ph-note-x" data-act="ph-del" data-id="${esc(it.id)}" title="取下这张便签">×</button>`;
    b.appendChild(n);
  });
  /* 初始位置：没有坐标就按网格堆放 */
  const W = b.clientWidth || 600, H = b.clientHeight || 380;
  eachNote((n, it, i) => {
    const w = n.offsetWidth || 168, h = n.offsetHeight || 96;
    const x = Number.isFinite(it.x) ? it.x : 18 + (i % 3) * (w + 16);
    const y = Number.isFinite(it.y) ? it.y : 16 + Math.floor(i / 3) * (h + 14);
    PH.notes.push({
      el: n, id: it.id, item: it,
      x: Math.max(0, Math.min(W - w, x)), y: Math.max(0, Math.min(H - h, y)),
      w, h, vx: 0, vy: 0, ang: (Math.random() - .5) * 2.2, va: 0
    });
  });
  phBindDrag();
  if(phOn()) phStart(); else phSettleDrawing();
}

function eachNote(fn){
  const els = Array.from(PH.board.querySelectorAll('.ph-note'));
  els.forEach((n, i) => {
    const it = PH.items[i] || { id: n.dataset.id, text: '', color: 'gold' };
    fn(n, it, i);
  });
}

function phStart(){
  if(!PH.board || !phOn()) return;
  if(PH.raf) return;
  PH.last = performance.now();
  PH.raf = requestAnimationFrame(phFrame);
}
function phStop(){
  if(PH.raf){ cancelAnimationFrame(PH.raf); PH.raf = 0; }
  document.querySelectorAll('.ph-dust').forEach(c => c.remove());
  document.querySelectorAll('.demo-banner[data-ph]').forEach(b => delete b.dataset.ph);
  PH.parts = [];
}

function phFrame(t){
  const dt = Math.min(2.2, (t - PH.last) / 16.67) || 1;
  PH.last = t;
  const b = PH.board;
  if(!b){ PH.raf = 0; return; }
  const W = b.clientWidth, H = b.clientHeight;
  const G = 0.5, AIR = 0.992, REST = 0.28, FRIC = 0.9;

  for(const n of PH.notes){
    if(PH.drag && PH.drag.n === n) continue;
    n.vy += G * dt;
    n.vx *= AIR; n.vy *= AIR;
    n.x += n.vx * dt; n.y += n.vy * dt;
    n.ang += n.va * dt; n.va *= 0.985;

    if(n.y + n.h > H){
      n.y = H - n.h;
      if(Math.abs(n.vy) > 1.4){ n.vy = -n.vy * REST; n.vx *= FRIC; n.va = n.vx * 0.5; }
      else { n.vy = 0; n.va *= 0.6; }
    }
    if(n.x < 0){ n.x = 0; n.vx = -n.vx * 0.34; }
    if(n.x + n.w > W){ n.x = W - n.w; n.vx = -n.vx * 0.34; }
    if(n.y < 0){ n.y = 0; n.vy = -n.vy * 0.2; }
  }

  /* 便签之间简单分离，避免叠成一张 */
  for(let i = 0; i < PH.notes.length; i++){
    for(let j = i + 1; j < PH.notes.length; j++){
      const a = PH.notes[i], c = PH.notes[j];
      if(PH.drag && (PH.drag.n === a || PH.drag.n === c)) continue;
      const ox = (a.w + c.w) / 2 - Math.abs((a.x + a.w / 2) - (c.x + c.w / 2));
      const oy = (a.h + c.h) / 2 - Math.abs((a.y + a.h / 2) - (c.y + c.h / 2));
      if(ox > 0 && oy > 0){
        if(ox < oy){
          const s = (a.x + a.w / 2 < c.x + c.w / 2 ? -1 : 1) * ox * 0.5;
          a.x += s; c.x -= s; a.vx += s * 0.06; c.vx -= s * 0.06;
        }else{
          const s = (a.y + a.h / 2 < c.y + c.h / 2 ? -1 : 1) * oy * 0.5;
          a.y += s; c.y -= s;
          if(s < 0) { a.vy *= 0.4; } else { c.vy *= 0.4; }
        }
      }
    }
  }

  for(const n of PH.notes){
    n.el.style.transform = `translate3d(${n.x.toFixed(1)}px,${n.y.toFixed(1)}px,0) rotate(${n.ang.toFixed(2)}deg)`;
  }
  PH.raf = requestAnimationFrame(phFrame);
}

/* 不用重力时也要把便签摆到位 */
function phSettleDrawing(){
  PH.notes.forEach(n => {
    n.el.style.transform = `translate3d(${n.x.toFixed(1)}px,${n.y.toFixed(1)}px,0) rotate(${n.ang.toFixed(2)}deg)`;
  });
}

function phBindDrag(){
  const b = PH.board;
  if(!b || b.dataset.drag === '1') return;
  b.dataset.drag = '1';
  let lastT = 0;

  b.addEventListener('pointerdown', e => {
    const el = e.target.closest('.ph-note');
    if(!el || e.target.closest('.ph-note-x')) return;
    const n = PH.notes.find(x => x.el === el);
    if(!n) return;
    el.setPointerCapture && el.setPointerCapture(e.pointerId);
    el.classList.add('dragging');
    const r = b.getBoundingClientRect();
    PH.drag = {
      n, ox: e.clientX - r.left - n.x, oy: e.clientY - r.top - n.y,
      lx: e.clientX, ly: e.clientY, vx: 0, vy: 0
    };
    lastT = performance.now();
    n.vx = n.vy = 0; n.va = 0;
    if(!PH.raf) { PH.last = performance.now(); PH.raf = requestAnimationFrame(phFrame); }
    e.preventDefault();
  });

  b.addEventListener('pointermove', e => {
    if(!PH.drag) return;
    const d = PH.drag, r = b.getBoundingClientRect();
    const nx = e.clientX - r.left - d.ox, ny = e.clientY - r.top - d.oy;
    d.vx = (e.clientX - d.lx) * 0.55;
    d.vy = (e.clientY - d.ly) * 0.55;
    d.lx = e.clientX; d.ly = e.clientY;
    d.n.x = Math.max(-20, Math.min(b.clientWidth - d.n.w + 20, nx));
    d.n.y = Math.max(-20, Math.min(b.clientHeight - d.n.h + 20, ny));
    d.n.el.style.transform = `translate3d(${d.n.x}px,${d.n.y}px,0) rotate(${d.n.ang}deg) scale(1.04)`;
  });

  const up = () => {
    if(!PH.drag) return;
    const d = PH.drag;
    d.n.el.classList.remove('dragging');
    d.n.vx = Math.max(-26, Math.min(26, d.vx));
    d.n.vy = Math.max(-26, Math.min(26, d.vy));
    d.n.va = d.n.vx * 0.12;
    if(d.n.item){ d.n.item.x = d.n.x; d.n.item.y = d.n.y; }
    PH.drag = null;
    phSaveBoard();
    if(!PH.raf && phOn()){ PH.last = performance.now(); PH.raf = requestAnimationFrame(phFrame); }
  };
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
  b.addEventListener('pointerleave', up);
}

/* ---------- 便签动作 ---------- */
Actions['ph-toggle'] = () => phSetOn(!PH.on);
Actions['ph-shake'] = () => {
  if(!PH.board) return phBoardMount();
  const W = PH.board.clientWidth, H = PH.board.clientHeight;
  PH.notes.forEach((n, i) => {
    n.x = 16 + Math.random() * Math.max(20, W - n.w - 32);
    n.y = -40 - i * 26 - Math.random() * 60;
    n.vx = (Math.random() - .5) * 3;
    n.vy = 0; n.ang = (Math.random() - .5) * 8; n.va = (Math.random() - .5) * .3;
  });
  if(!phOn()) phSetOn(true); else if(!PH.raf){ PH.last = performance.now(); PH.raf = requestAnimationFrame(phFrame); }
  toast('便签重新落下');
};
Actions['ph-add'] = () => {
  formModal({
    title: '贴一张便签',
    fields: [
      { k: 'text', label: '内容', type: 'textarea', req: true, span: true, ph: '一句话，别超过两行；例如：周三放学前收齐观察记录' },
      { k: 'color', label: '颜色', type: 'select', options: PH_COLORS.map(c => ({ v: c, t: { gold: '金', mint: '薄荷', sky: '天蓝', rose: '绯', sand: '沙' }[c] })) }
    ],
    values: { color: 'gold' },
    onSave: v => {
      if(!PH.board) { toast('请先打开便签墙'); return; }
      PH.items.unshift({ id: 'n' + Date.now().toString(36), text: String(v.text || '').slice(0, 120), color: v.color || 'gold' });
      PH.items = PH.items.slice(0, 40);
      phSaveBoard(); phBoardStart();
      toast('已贴上，它会自己落下来');
    }
  });
};
Actions['ph-del'] = ds => {
  PH.items = PH.items.filter(n => n.id !== ds.id);
  phSaveBoard(); phBoardStart();
  toast('已取下');
};
Actions['ph-edit'] = ds => {
  const it = PH.items.find(n => n.id === ds.id);
  if(!it) return;
  formModal({
    title: '修改便签',
    fields: [{ k: 'text', label: '内容', type: 'textarea', req: true, span: true }],
    values: it,
    onSave: v => {
      it.text = String(v.text || '').slice(0, 120);
      phSaveBoard(); phBoardStart(); toast('已更新');
    }
  });
};

/* ==========================================================
   三、渲染后的统一挂载
   ========================================================== */
function phAfterRender(){
  document.body.classList.toggle('ph-off', !phOn());
  if(typeof skDecorateNav === 'function') skDecorateNav();
  /* 其他模块（论坛楼层号、引用、草稿）注册的渲染后处理，统一在这里跑一次 */
  if(Array.isArray(window.__afterRender)){
    window.__afterRender.forEach(fn => {
      try { fn(); } catch(err){ console.warn('[after-render]', err.message); }
    });
  }
  const board = document.getElementById('ph-board');
  if(!board){
    /* 离开便签墙：停掉循环，避免对已移除的节点空跑 */
    if(PH.board){ PH.board = null; PH.notes = []; if(PH.raf){ cancelAnimationFrame(PH.raf); PH.raf = 0; } }
    if(!phOn()) return;
    phBannerMount();
    return;
  }
  if(!phOn()) return;
  phBannerMount();
  if(PH.board !== board){
    PH.board = board;
    phLoadBoard().then(() => { phBoardStart(); });
  } else {
    phBoardMount();
  }
}

/* 包装 App.render：只在需要时启动物理，不改变原渲染结果 */
window.__afterRender = window.__afterRender || [];
(function phHook(){
  if(!window.App || typeof App.render !== 'function') return;
  const raw = App.render.bind(App);
  App.render = function(){
    raw.apply(this, arguments);
    try { phAfterRender(); } catch(err){ console.warn('[physics]', err.message); }
  };
})();
