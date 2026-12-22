/* ==========================================================
   views-media.js · 微课视频与动画演示
   - anim：用 SVG 时间轴实时渲染的动画微课（无外部依赖、可拖拽进度）
   - local：本机视频文件（存 IndexedDB，不上传）
   - embed：外链视频（校本平台 / B 站 / 智慧教育平台）
   ========================================================== */

const VW = 680, VH = 382;   // 舞台逻辑尺寸（16:9）

/* 伪随机（同一种子每次结果一致，保证动画可复现） */
const hash = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOut = t => 1 - Math.pow(1 - t, 2.2);

/* ---------- 动画一：水的三态 ---------- */
const ANIM_WATER = {
  dur: 36,
  mount(){
    const N = 26;
    let mols = '';
    for(let i = 0; i < N; i++) mols += `<circle class="mol" data-i="${i}" r="5.6"/>`;
    return `
      <defs>
        <linearGradient id="gW" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#CFE7F0"/><stop offset="1" stop-color="#A9D2E4"/>
        </linearGradient>
        <linearGradient id="gI" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#E9F5F9"/><stop offset="1" stop-color="#C9E4EE"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${VW}" height="${VH}" fill="#FBFDFC"/>
      <g opacity=".55">
        ${[0,1,2,3,4,5,6,7].map(i=>`<line x1="0" y1="${44+i*44}" x2="${VW}" y2="${44+i*44}" stroke="#EEF4F1" stroke-width="1"/>`).join('')}
      </g>

      <rect x="150" y="70" width="380" height="260" rx="10" fill="none" stroke="#D6E3DD" stroke-width="2.4"/>
      <rect x="150" y="70" width="380" height="24" rx="10" fill="#EEF5F2"/>
      <rect x="152" y="92" width="376" height="236" fill="#FCFEFD" opacity=".8"/>

      <rect id="liq" x="154" y="142" width="372" height="184" fill="url(#gW)" opacity="0"/>
      <rect id="ice" x="270" y="186" width="140" height="118" rx="12" fill="url(#gI)" opacity="1"/>
      <g id="mols">${mols}</g>
      <g id="steam" opacity="0">
        ${[0,1,2,3].map(i=>`<path d="M${262+i*58} 128 q 11 -20 0 -36 q -11 -16 0 -30" stroke="#BCD8E2" stroke-width="2.2" fill="none" opacity=".85"/>`).join('')}
      </g>

      <text id="temp" x="34" y="152" font-size="38" font-weight="700" fill="#2B3A35">-20℃</text>
      <rect x="34" y="166" width="90" height="5" rx="3" fill="#EAF0ED"/>
      <rect id="tbar" x="34" y="166" width="0" height="5" rx="3" fill="#C98A6D"/>
      <text id="state" x="34" y="198" font-size="15" fill="#4E8C7A" font-weight="600">固态 · 冰</text>
      <text id="hint" x="34" y="222" font-size="12" fill="#8C9C96">原位振动</text>
      <g font-size="11.5" fill="#8C9C96">
        <circle cx="39" cy="286" r="5.5" fill="#9EC9D8"/>
        <text x="52" y="290">水分子（模型）</text>
      </g>
      <text x="34" y="352" font-size="11" fill="#A8B5B0">温度轴：-20℃ ─ 120℃</text>`;
  },
  update(t, root){
    const T = -20 + 140 * t;
    const wIce = T <= -5 ? 1 : T >= 5 ? 0 : (5 - T) / 10;
    const wGas = T <= 95 ? 0 : T >= 105 ? 1 : (T - 95) / 10;
    const wLiq = clamp(1 - wIce - wGas, 0, 1);
    const tt = t * ANIM_WATER.dur;

    root.querySelector('#temp').textContent = T.toFixed(0) + '℃';
    const st = wIce > .5 ? ['固态 · 冰', '原位振动', '#4E8C7A']
      : wGas > .5 ? ['气态 · 水蒸气', '飞散、充满空间', '#C0924F']
      : ['液态 · 水', '可移动，仍相吸', '#3F7566'];
    root.querySelector('#state').textContent = st[0];
    root.querySelector('#state').setAttribute('fill', st[2]);
    root.querySelector('#hint').textContent = st[1];
    root.querySelector('#tbar').setAttribute('width', (clamp((T + 20) / 140, 0, 1) * 90).toFixed(1));

    root.querySelector('#ice').setAttribute('opacity', (wIce * .92).toFixed(2));
    root.querySelector('#liq').setAttribute('opacity', (wLiq * .5).toFixed(2));
    root.querySelector('#steam').setAttribute('opacity', (wGas * .9).toFixed(2));

    const mols = root.querySelectorAll('.mol');
    for(let i = 0; i < mols.length; i++){
      const r = Math.floor(i / 6), c = i % 6;
      const jx = Math.sin(tt * 9 + i) * (1.1 + 2.4 * (1 - wIce));
      const jy = Math.cos(tt * 8 + i * 1.7) * (1.0 + 2.0 * (1 - wIce));
      const ix = 290 + c * 20 + jx, iy = 205 + r * 20 + jy;

      const ph = hash(i) * 6.283;
      const wx = 178 + hash(i + 40) * 328 + Math.sin(tt * 1.5 + ph) * 20;
      const wy = 168 + hash(i + 80) * 132 + Math.cos(tt * 1.2 + ph) * 13;

      const gx = 172 + hash(i + 120) * 336 + Math.sin(tt * 7 + ph) * 40;
      const gy = 104 + hash(i + 200) * 208 + Math.cos(tt * 6 + ph) * 34;

      const x = ix * wIce + wx * wLiq + gx * wGas;
      const y = iy * wIce + wy * wLiq + gy * wGas;
      const el = mols[i];
      el.setAttribute('cx', x.toFixed(1));
      el.setAttribute('cy', y.toFixed(1));
      el.setAttribute('fill', wGas > .5 ? '#B7D8E4' : '#8FBED1');
      el.setAttribute('opacity', (0.62 + 0.34 * wGas).toFixed(2));
    }
  }
};

/* ---------- 动画二：种子发芽 ---------- */
const ANIM_SEED = {
  dur: 30,
  mount(){
    return `
      <defs><linearGradient id="soil" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#E8DFCF"/><stop offset="1" stop-color="#D8CBB2"/></linearGradient></defs>
      <rect width="${VW}" height="${VH}" fill="#FCFDFB"/>
      <circle cx="565" cy="66" r="30" fill="#FBEFD8"/><text x="548" y="72" font-size="12" fill="#C0924F">光</text>
      <rect x="0" y="252" width="${VW}" height="130" fill="url(#soil)"/>
      <line x1="0" y1="252" x2="${VW}" y2="252" stroke="#C9B79A" stroke-width="2"/>
      <ellipse cx="340" cy="272" rx="20" ry="14" fill="#B99C72"/>
      <path id="root1" d="" stroke="#C2A67E" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path id="root2" d="" stroke="#C2A67E" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path id="root3" d="" stroke="#C2A67E" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path id="stem" d="" stroke="#6FA37A" stroke-width="6" fill="none" stroke-linecap="round"/>
      <g id="leafL" opacity="0"><ellipse cx="0" cy="0" rx="30" ry="13" fill="#8FBF92" transform="rotate(-24)"/></g>
      <g id="leafR" opacity="0"><ellipse cx="0" cy="0" rx="30" ry="13" fill="#7FB388" transform="rotate(24)"/></g>
      <circle id="drop" cx="302" cy="120" r="7" fill="#A9D2E4" opacity="0"/>
      <text id="day" x="34" y="52" font-size="17" font-weight="700" fill="#3F7566">第 1 天</text>
      <text id="msg" x="34" y="78" font-size="13" fill="#8C9C96">种子吸足水分，种皮开始变软</text>
      <text x="34" y="116" font-size="11" fill="#A8B5B0" letter-spacing="1">实验条件</text>
      <g font-size="12.5" fill="#5C6E68">
        <rect x="34" y="128" width="116" height="32" rx="9" fill="#F2F7F4"/>
        <text x="47" y="149">💧 有水</text>
        <rect x="34" y="166" width="116" height="32" rx="9" fill="#F2F7F4"/>
        <text x="47" y="187">☀️ 有光</text>
        <rect x="34" y="204" width="116" height="32" rx="9" fill="#F2F7F4"/>
        <text x="47" y="225">🌡 20℃</text>
      </g>
      <text x="34" y="244" font-size="11" fill="#A8B5B0" letter-spacing="1">每天观察一次</text>`;
  },
  update(t, root){
    const g = easeOut(clamp(t, 0, 1));
    const day = 1 + Math.floor(clamp(t, 0, .999) * 7);
    const h = 10 + 148 * g;
    const baseY = 262, topY = baseY - h;
    root.querySelector('#stem').setAttribute('d', `M340 ${baseY} Q ${340 - 6 * Math.sin(t * 9)} ${(baseY + topY) / 2} 340 ${topY}`);
    root.querySelector('#root1').setAttribute('d', `M340 276 Q 338 ${276 + 30 * g} 326 ${276 + 52 * g}`);
    root.querySelector('#root2').setAttribute('d', `M340 276 Q 344 ${276 + 34 * g} 356 ${276 + 44 * g}`);
    root.querySelector('#root3').setAttribute('d', `M340 278 Q 340 ${278 + 40 * g} 342 ${278 + 68 * g}`);

    const lv = clamp((g - .35) / .4, 0, 1);
    const l1 = root.querySelector('#leafL'), l2 = root.querySelector('#leafR');
    l1.setAttribute('opacity', lv.toFixed(2));
    l2.setAttribute('opacity', lv.toFixed(2));
    l1.setAttribute('transform', `translate(${340 - 22 * lv} ${topY}) scale(${(0.5 + .5 * lv).toFixed(2)})`);
    l2.setAttribute('transform', `translate(${340 + 22 * lv} ${topY}) scale(${(0.5 + .5 * lv).toFixed(2)})`);

    const drop = root.querySelector('#drop');
    drop.setAttribute('opacity', t < .18 ? (1 - t / .18).toFixed(2) : 0);
    drop.setAttribute('cy', (100 + 150 * Math.min(1, t / .18)));

    root.querySelector('#day').textContent = `第 ${day} 天`;
    const msgs = [
      '种子吸足水分，种皮开始变软',
      '胚根先长出来，向下寻找水和养分',
      '胚芽顶出土面，这是茎的开始',
      '两片子叶展开，开始接收光照',
      '真叶长出，子叶逐渐枯萎',
      '茎变粗，叶片增多，植株长高',
      '开花前的快速生长期'
    ];
    root.querySelector('#msg').textContent = msgs[Math.min(msgs.length - 1, day - 1)];
  }
};

/* ---------- 动画三：一天中影子的变化 ----------
   按北京地区（北纬约 40°）春秋分计算太阳高度角：
   sin h = cos φ · cos H（δ=0），H 为时角。正午高度角约 50°，
   同一根 100cm 的杆，影长 L = 100 / tan h。影子方向与太阳方位相反。
   ---------------------------------------------- */
const SUN_LAT = 40 * Math.PI / 180;
function sunAt(u){
  const hour = 6 + 12 * u;
  const H = 15 * (hour - 12) * Math.PI / 180;
  const sinE = Math.cos(SUN_LAT) * Math.cos(H);
  const elev = Math.asin(Math.max(0.0001, Math.min(1, sinE)));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(SUN_LAT));
  return { hour, elev, az, x: 336 + 240 * Math.sin(az), y: 300 - 250 * Math.sin(elev) };
}

const ANIM_SHADOW = {
  dur: 28,
  mount(){
    let arc = '';
    for(let i = 0; i <= 40; i++){
      const p = sunAt(i / 40);
      arc += (i ? ' L ' : 'M ') + p.x.toFixed(1) + ' ' + p.y.toFixed(1);
    }
    return `
      <defs><linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#F8FBF9"/><stop offset="1" stop-color="#FCFDFB"/></linearGradient></defs>
      <rect width="${VW}" height="${VH}" fill="url(#skyG)"/>
      <rect x="0" y="300" width="${VW}" height="82" fill="#EEF2EA"/>
      <line x1="0" y1="300" x2="${VW}" y2="300" stroke="#D8E2D6" stroke-width="2"/>
      <path d="${arc}" stroke="#EFE6D4" stroke-width="2" fill="none" stroke-dasharray="5 7"/>
      <g id="sunG"><circle r="19" fill="#F7DA92"/><circle r="29" fill="#F7DA92" opacity=".26"/></g>
      <line id="ray" x1="0" y1="0" x2="0" y2="0" stroke="#E9D9AE" stroke-width="2" stroke-dasharray="5 6"/>
      <rect id="sh" x="340" y="295" width="0" height="9" rx="4.5" fill="#C4CFC2"/>
      <rect x="332" y="196" width="8" height="104" rx="4" fill="#8C9C96"/>
      <circle cx="336" cy="194" r="7" fill="#C98A6D"/>
      <line x1="316" y1="206" x2="356" y2="206" stroke="#A8B5B0" stroke-width="1.6" stroke-dasharray="3 3"/>
      <text id="tm" x="34" y="52" font-size="18" font-weight="700" fill="#3F7566">06:00</text>
      <text id="ln" x="34" y="78" font-size="12.5" fill="#8C9C96">影子长度 —</text>
      <text id="ang" x="34" y="100" font-size="12.5" fill="#8C9C96">太阳高度角 —</text>
      <text x="34" y="340" font-size="11.5" fill="#A8B5B0">杆高 100 cm · 同一根杆、同一地点，只改变时间</text>
      <text x="34" y="360" font-size="11.5" fill="#A8B5B0">模型：北京地区（北纬约 40°）春秋分，正午太阳高度约 50°</text>`;
  },
  update(t, root){
    const p = sunAt(clamp(t, 0, 1));
    const elevDeg = p.elev * 180 / Math.PI;

    const sunG = root.querySelector('#sunG');
    sunG.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
    sunG.setAttribute('opacity', p.y > 292 ? .45 : 1);

    const ray = root.querySelector('#ray');
    ray.setAttribute('x1', p.x.toFixed(1)); ray.setAttribute('y1', p.y.toFixed(1));
    ray.setAttribute('x2', 336); ray.setAttribute('y2', 194);

    const lenCm = Math.min(295, 100 / Math.tan(Math.max(0.08, p.elev)));
    const lenPx = lenCm * 1.04;
    const toRight = p.az < 0 ? 1 : -1;               // 上午太阳在东（左）→ 影子朝西（右）
    const sh = root.querySelector('#sh');
    /* 正午太阳几乎在正上方时，影子收在杆底 */
    const sx = Math.abs(p.az) < 0.12 ? 340 - lenPx / 2 : (toRight > 0 ? 340 : 340 - lenPx);
    sh.setAttribute('x', sx.toFixed(1));
    sh.setAttribute('width', lenPx.toFixed(1));
    sh.setAttribute('opacity', (0.3 + 0.6 * Math.min(1, elevDeg / 35)).toFixed(2));

    const hh = String(Math.floor(p.hour)).padStart(2, '0');
    const mm = String(Math.round((p.hour % 1) * 60 / 5) * 5).padStart(2, '0');
    root.querySelector('#tm').textContent = `${hh}:${mm === '60' ? '00' : mm}`;
    root.querySelector('#ln').textContent = elevDeg < 3 ? '影子长度 极长（太阳近地平线）' : `影子长度 ${Math.round(lenCm)} cm${lenCm >= 295 ? ' 以上' : ''}`;
    root.querySelector('#ang').textContent = `太阳高度角 ${Math.round(elevDeg)}°`;
  }
};

/* ---------- 动画四：磁铁两极与磁感线 ---------- */
const ANIM_MAGNET = {
  dur: 32,
  mount(){
    const lines = [];
    for(let k = 1; k <= 4; k++){
      const d = 34 + k * 26;
      lines.push(`<path class="fl" data-k="${k}" d="M 246 176 C 246 ${176 - d * 1.5} 434 ${176 - d * 1.5} 434 176" />`);
      lines.push(`<path class="fl" data-k="${k}" d="M 246 204 C 246 ${204 + d * 1.5} 434 ${204 + d * 1.5} 434 204" />`);
    }
    /* 铁屑：沿 8 条磁感线采样，距两极越近密度越高 */
    const P = [];
    for(let k = 1; k <= 4; k++){
      const d = 34 + k * 26;
      [[176, -1], [204, 1]].forEach(([y0, sgn]) => {
        const cy = y0 + sgn * d * 1.5;
        const n = 9 + k * 2;
        for(let i = 1; i < n; i++){
          const t = i / n;
          const mt = 1 - t;
          const x = mt * mt * mt * 246 + 3 * mt * mt * t * 246 + 3 * mt * t * t * 434 + t * t * t * 434;
          const y = mt * mt * mt * y0 + 3 * mt * mt * t * cy + 3 * mt * t * t * cy + t * t * t * y0;
          P.push([x, y]);
        }
      });
    }
    let dust = '';
    P.forEach((pt, i) => {
      dust += `<circle class="dust" data-i="${i}" cx="${pt[0].toFixed(1)}" cy="${pt[1].toFixed(1)}" r="1.7" fill="#7C8A84" opacity=".2"/>`;
    });
    return `
      <rect width="${VW}" height="${VH}" fill="#FCFCFA"/>
      <g stroke="#EDF1EF" stroke-width="1">
        ${[0,1,2,3,4,5,6].map(i=>`<line x1="0" y1="${40+i*50}" x2="${VW}" y2="${40+i*50}"/>`).join('')}
      </g>
      <g id="fields">${lines.join('')}</g>
      <g id="dusts">${dust}</g>
      <rect x="246" y="150" width="94" height="80" rx="6" fill="#D98A7E"/>
      <rect x="340" y="150" width="94" height="80" rx="6" fill="#7FA8C6"/>
      <text x="286" y="198" font-size="26" font-weight="700" fill="#fff" text-anchor="middle">N</text>
      <text x="388" y="198" font-size="26" font-weight="700" fill="#fff" text-anchor="middle">S</text>
      <text id="msg" x="34" y="52" font-size="15" font-weight="700" fill="#3F7566">磁感线从 N 极出发，回到 S 极</text>
      <text id="msg2" x="34" y="76" font-size="12.5" fill="#8C9C96">铁屑会自动沿磁感线排列，越密的地方磁性越强</text>
      <text id="cnt" x="34" y="348" font-size="12" fill="#8C9C96">铁屑排列 0 处</text>
      <text x="34" y="366" font-size="11" fill="#A8B5B0">实物演示：条形磁铁 + 玻璃板 + 铁屑，轻敲玻璃板使铁屑落位</text>`;
  },
  update(t, root){
    const show = clamp(t * 1.35, 0, 1);
    root.querySelectorAll('.fl').forEach(el => {
      const k = Number(el.dataset.k);
      const p = clamp((show * 4 - (k - 1)) / 1, 0, 1);
      el.setAttribute('stroke', '#B7C9D2');
      el.setAttribute('stroke-width', (1.2 + p * 0.9).toFixed(2));
      el.setAttribute('fill', 'none');
      el.setAttribute('opacity', p.toFixed(2));
      el.setAttribute('stroke-dasharray', '900');
      el.setAttribute('stroke-dashoffset', (900 * (1 - p)).toFixed(0));
    });
    const dusts = root.querySelectorAll('.dust');
    const n = Math.round(show * dusts.length);
    for(let i = 0; i < dusts.length; i++){
      const on = i < n;
      dusts[i].setAttribute('opacity', on ? .78 : .1);
      dusts[i].setAttribute('r', on ? 1.9 : 1.2);
    }
    root.querySelector('#cnt').textContent = `铁屑排列 ${n} 处`;
    root.querySelector('#msg2').textContent = show > .8
      ? '两极附近最密，中间最疏——这就是“两极磁性最强”的证据'
      : '铁屑会自动沿磁感线排列，越密的地方磁性越强';
  }
};

const ANIMS = { water: ANIM_WATER, seed: ANIM_SEED, shadow: ANIM_SHADOW, magnet: ANIM_MAGNET };

/* ---------- 播放器 ---------- */
const Player = {
  raf: 0, t: 0, playing: false, rate: 1, last: 0, vid: '', key: '', el: null,

  mount(video){
    if(!video || video.type !== 'anim'){ this.stop(); this.el = null; return; }
    const stage = document.getElementById('stage');
    if(!stage) return;
    const anim = ANIMS[video.anim];
    if(!anim){ stage.innerHTML = ''; return; }
    const same = this.vid === video.id;
    const keep = same ? this.t : 0;
    const resume = same && this.playing;
    this.stop();
    this.vid = video.id; this.key = video.anim;
    stage.innerHTML = anim.mount();
    this.el = stage;
    this.seek(keep);
    if(resume) this.play();
  },

  frame(t){
    const anim = ANIMS[this.key];
    if(!anim || !this.el) return;
    anim.update(clamp(t / anim.dur, 0, 1), this.el);
  },

  seek(t){
    const anim = ANIMS[this.key];
    if(!anim) return;
    this.t = clamp(t, 0, anim.dur);
    this.frame(this.t);
    this.paintChrome(this.t, anim.dur);
  },

  paintChrome(t, dur){
    const bar = document.getElementById('pg-fill');
    const btn = document.getElementById('pg-dot');
    const cur = document.getElementById('pg-cur');
    const pct = dur ? t / dur * 100 : 0;
    if(bar) bar.style.width = pct + '%';
    if(btn) btn.style.left = pct + '%';
    if(cur) cur.textContent = fmtTime(t);
    const all = document.getElementById('pg-all');
    if(all) all.textContent = fmtTime(dur);
  },

  play(){
    const anim = ANIMS[this.key];
    if(!anim) return;
    if(this.t >= anim.dur) this.t = 0;
    this.playing = true;
    this.last = performance.now();
    this.setBtn(true);
    const step = ts => {
      if(!this.playing) return;
      const dt = Math.min(120, ts - this.last) / 1000;
      this.last = ts;
      this.t += dt * this.rate;
      const a = ANIMS[this.key];
      if(this.t >= a.dur){ this.t = a.dur; this.frame(this.t); this.paintChrome(this.t, a.dur); this.pause(); return; }
      this.frame(this.t);
      this.paintChrome(this.t, a.dur);
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  },

  pause(){
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.setBtn(false);
  },

  stop(){ this.pause(); this.t = 0; },

  setBtn(on){
    const b = document.getElementById('pg-play');
    if(b){ b.innerHTML = on ? '❚❚' : '▶'; b.classList.toggle('on', on); }
  },

  toggle(){
    if(this.playing) this.pause();
    else this.play();
  }
};

const fmtTime = s => {
  const v = Math.max(0, Math.round(Number(s) || 0));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
};

/* ---------- 状态 ---------- */
/* 这条本机文件是音频吗？（上传时记了 kind，老数据按扩展名兜底） */
function isAudio(v){
  if(!v) return false;
  if(v.kind === 'audio') return true;
  if(v.kind === 'video') return false;
  return /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|amr)$/i.test(String(v.title || ''));
}

function mediaState(){  S.media = Object.assign({ id: '', tab: 'all', q: '' }, S.media || {});
  return S.media;
}

/* ---------- 页面 ---------- */
Views.media = () => {
  const st = mediaState();
  const all = Store.all('videos');
  let list = all.slice();
  if(st.tab !== 'all') list = list.filter(v => v.type === st.tab);
  if(st.q){
    const q = st.q.toLowerCase();
    list = list.filter(v => (v.title + ' ' + (v.desc || '') + ' ' + (v.tags || []).join(' ')).toLowerCase().includes(q));
  }
  const cur = all.find(v => v.id === st.id) || list[0] || all[0];
  if(cur && !st.id) st.id = cur.id;
  const notes = cur ? Store.all('notes').filter(n => n.videoId === cur.id).sort((a, b) => a.t - b.t) : [];
  const totalDur = all.reduce((n, v) => n + (Number(v.dur) || 0), 0);

  const player = !cur ? emptyBox('还没有视频', '点右上角添加，支持本机视频与外链')
    : cur.type === 'anim' ? `
      <div class="player" id="player">
        <svg id="stage" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid meet"></svg>
        <div class="p-bar">
          <button id="pg-play" class="p-play" data-act="media-toggle">▶</button>
          <span class="p-time"><b id="pg-cur">0:00</b> / <span id="pg-all">0:00</span></span>
          <div class="p-track" id="p-track">
            <div class="p-rail"><i id="pg-fill"></i><b id="pg-dot"></b></div>
          </div>
          <div class="p-rate">
            ${[0.5, 1, 1.5, 2].map(r => `<button class="rate-b ${Player.rate === r ? 'on' : ''}" data-act="media-rate" data-rate="${r}">${r}×</button>`).join('')}
          </div>
        </div>
      </div>`
    : cur.type === 'local' ? `
      <div class="player" id="player">
        ${isAudio(cur)
          ? `<div class="audio-stage"><div class="audio-ic">🎵</div><b>${esc(cur.title)}</b>
               <i>本机音频 · 存在浏览器 IndexedDB，不上传</i></div>
             <audio id="localvid" controls preload="metadata" style="width:100%;display:block;padding:0 18px 16px;background:#FBFDFC"></audio>`
          : `<video id="localvid" controls playsinline style="width:100%;display:block;background:#111"></video>`}
        <div class="p-bar"><span class="p-note">${isAudio(cur) ? '本机音频' : '本机视频'} · 文件存在浏览器 IndexedDB，不上传</span></div>
      </div>`
    : `
      <div class="player" id="player">
        <div class="embed-wrap">
          ${cur.embed
            ? (/\.(mp4|webm|ogg)(\?|$)/i.test(cur.embed)
                ? `<video src="${esc(cur.embed)}" controls playsinline style="width:100%;display:block"></video>`
                : `<iframe src="${esc(cur.embed)}" title="${esc(cur.title)}" allowfullscreen frameborder="0"></iframe>`)
            : `<div class="embed-empty"><b>还没有填视频链接</b>点「编辑」把校本视频或平台链接粘进来即可播放</div>`}
        </div>
        <div class="p-bar"><span class="p-note">外链视频 · 需要联网；校内平台链接可直接粘贴</span></div>
      </div>`;

  const body = !cur ? `<div class="card">${player}</div>` : `
    <div class="media-grid">
      <div>
        <div class="card tight" style="padding:0;overflow:hidden">
          ${player}
          <div class="v-head">
            <div>
              <h2 class="v-t">${esc(cur.title)}</h2>
              <div class="v-meta">${tag(cur.subject || '通用', 'p')}${tag(cur.grade || '通用', 'a')}
                ${cur.chapter ? `<span>${esc(cur.chapter)}</span>` : ''}
                <span>${cur.type === 'anim' ? '动画微课' : cur.type === 'local' ? '本机视频' : '外链视频'}</span>
                <span>${cur.views || 0} 次观看</span></div>
            </div>
            <div class="head-acts">
              <button class="btn sm ghost" data-act="media-edit" data-id="${cur.id}">编辑</button>
              <button class="btn sm" data-act="media-note-add" data-id="${cur.id}">＋ 记一条</button>
            </div>
          </div>
          <p class="v-desc">${richText(cur.desc || '')}</p>
          <div class="v-tags">${(cur.tags || []).map(t => `<span class="tg">#${esc(t)}</span>`).join('')}</div>
        </div>

        <div class="card" style="margin-top:14px">
          <div class="card-h"><div class="card-t">时间点笔记 <small>${notes.length}</small></div>
            <span class="card-sub">点时间跳转；播放中记笔记会自动带上当前时间</span></div>
          ${notes.length ? notes.map(n => `
            <div class="note-row" data-act="media-jump" data-t="${n.t}">
              <span class="nr-t">${fmtTime(n.t)}</span>
              <span class="nr-x">${esc(n.text)}</span>
              <button class="nr-d" data-act="media-note-del" data-id="${n.id}">×</button>
            </div>`).join('')
            : emptyBox('还没有笔记', '播到关键处点「＋ 记一条」，下次直接跳回来')}
        </div>
      </div>

      <aside class="media-side">
        <div class="card tight">
          <div class="card-h" style="margin-bottom:8px"><div class="card-t">微课列表 <small>${list.length}</small></div></div>
          <div class="search" style="margin-bottom:8px">${icon('search')}<input placeholder="搜标题、知识点…" value="${esc(st.q)}" data-act-change="media-search"></div>
          <div class="seg sm" style="margin-bottom:8px">
            ${[['all', '全部'], ['anim', '动画'], ['local', '本机'], ['embed', '外链']].map(([k, t]) =>
              `<button class="seg-b ${st.tab === k ? 'on' : ''}" data-act="media-tab" data-tab="${k}">${t}</button>`).join('')}
          </div>
          <div class="v-list">
            ${list.map(v => `
              <button class="v-item ${v.id === cur.id ? 'on' : ''}" data-act="media-open" data-id="${v.id}">
                <span class="v-thumb ${v.type}">
                  ${v.type === 'anim' ? '<b>▶</b>' : v.type === 'local' ? '🎬' : '🔗'}
                </span>
                <span class="v-info"><b>${esc(v.title)}</b>
                  <em>${esc(v.grade || '')} · ${v.type === 'anim' ? fmtTime(v.dur) : (v.type === 'local' ? '本机' : '外链')}</em></span>
              </button>`).join('') || emptyBox('没有匹配的视频', '换个筛选条件')}
          </div>
          <button class="btn sm block ghost" data-act="media-add" style="margin-top:10px">＋ 添加视频</button>
        </div>
      </aside>
    </div>`;

  const html = `
  <div class="page-head">
    <div><h1 class="page-title">微课视频</h1>
      <div class="page-sub">动画演示 · 课堂实录 · 本机视频，支持时间点笔记与教研切片</div></div>
    <div class="head-acts">
      <button class="btn sm ghost" data-act="route" data-route="mediahub">光影社区 · 完整播放器</button>
      <button class="btn sm ghost" data-act="route" data-route="community">去论坛讨论</button>
      <button class="btn primary" data-act="media-add">＋ 添加视频</button>
    </div>
  </div>
  <div class="v27-tip-line">v27 提示：需要倍速、字幕、真波形、断点续播与迷你播放器，请到「光影社区」播放；这里的动画微课可离线投屏，时间点笔记会按真实播放位置记录。</div>
  <div class="grid g4 keep" style="margin-bottom:14px">
    ${statCard('微课总数', all.length, '个')}
    ${statCard('动画演示', all.filter(v => v.type === 'anim').length, '个')}
    ${statCard('总时长', fmtTime(totalDur), '')}
    ${statCard('时间点笔记', Store.all('notes').length, '条')}
  </div>
  ${body}
  <div class="note" style="margin-top:14px">动画微课由页面内的 SVG 时间轴实时绘制，不依赖网络与外部播放器，可离线用于课堂；本体视频文件存在本机浏览器，不上传任何服务器。</div>`;

  setTimeout(() => {
    if(!cur) return;
    if(cur.type === 'anim'){ Player.mount(cur); bindPlayerTrack(); }
    if(cur.type === 'local') mountLocalVideo(cur);
  }, 0);
  return html;
};

async function mountLocalVideo(v){
  const el = document.getElementById('localvid');
  if(!el || !v.fileId) return;
  try {
    const rec = await Files.get(v.fileId);
    if(!rec || !rec.blob){ el.insertAdjacentHTML('afterend', '<div class="note" style="margin:8px">找不到本机文件，可能已被清理或换了浏览器</div>'); return; }
    el.src = URL.createObjectURL(rec.blob);
  } catch(e){
    el.insertAdjacentHTML('afterend', `<div class="note" style="margin:8px">无法读取本机视频：${esc(e.message)}</div>`);
  }
}

/* ---------- 动作 ---------- */
Actions['media-open'] = ds => {
  Player.stop();
  mediaState().id = ds.id;
  const v = Store.get('videos', ds.id);
  if(v){ v.views = (v.views || 0) + 1; Store.persist(); }
  App.render();
};
Actions['media-tab'] = ds => { mediaState().tab = ds.tab; App.render(); };
Actions['media-toggle'] = () => Player.toggle();
Actions['media-rate'] = ds => {
  Player.rate = Number(ds.rate) || 1;
  $$('.rate-b').forEach(b => b.classList.toggle('on', Number(b.dataset.rate) === Player.rate));
};
/* 进度条：点击跳转 + 按住拖动 */
function bindPlayerTrack(){
  const track = document.getElementById('p-track');
  const anim = ANIMS[Player.key];
  if(!track || !anim) return;
  const rail = track.querySelector('.p-rail');
  let dragging = false;
  const seekAt = e => {
    const r = rail.getBoundingClientRect();
    const pct = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
    Player.seek(pct * anim.dur);
  };
  track.addEventListener('pointerdown', e => {
    dragging = true;
    try { track.setPointerCapture(e.pointerId); } catch(err){}
    seekAt(e);
  });
  track.addEventListener('pointermove', e => { if(dragging) seekAt(e); });
  track.addEventListener('pointerup', e => {
    dragging = false;
    try { track.releasePointerCapture(e.pointerId); } catch(err){}
  });
  track.addEventListener('pointercancel', () => { dragging = false; });
}
Actions['media-jump'] = ds => {
  const t = Number(ds.t) || 0;
  Player.seek(t);
  Player.play();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
Actions['media-note-add'] = ds => {
  const v = Store.get('videos', ds.id);
  if(!v) return;
  /* v27：本地/外链视频取真实播放位置，内置动画取时间轴位置 */
  const native = document.getElementById('localvid')
    || document.querySelector('#stage video:not(.mh-native), #stage audio');
  const at = v.type === 'anim' ? Player.t
    : (native && isFinite(native.currentTime) ? Math.round(native.currentTime) : 0);
  openModal(`<div class="modal-head"><h3>记一条笔记</h3><button class="x" data-act="close-modal">×</button></div>
    <form id="noteform">
      <div class="form-grid">
        <label class="field"><span>时间点（秒）</span><input name="t" type="number" min="0" step="1" value="${Math.round(at)}"></label>
        <label class="field"><span>对应环节</span><input name="seg" placeholder="例如：预测 / 观察 / 结论"></label>
        <label class="field span2"><span>笔记内容</span>
          <textarea name="text" rows="3" placeholder="例如：停在这里先让学生预测，再继续播放"></textarea></label>
      </div>
      <div class="modal-foot"><button type="button" class="btn" data-act="close-modal">取消</button>
        <button class="btn primary" type="submit">保存</button></div>
    </form>`);
  $('#noteform').addEventListener('submit', ev => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const text = String(fd.get('text') || '').trim();
    if(!text){ toast('写点内容'); return; }
    Store.add('notes', { videoId: v.id, t: Number(fd.get('t')) || 0, seg: String(fd.get('seg') || ''), text, at: D.ts() });
    closeModal();
    toast('笔记已保存');
  });
};
Actions['media-note-del'] = (ds, el) => {
  if(el && el.stopPropagation) el.stopPropagation();
  if(!confirm('删除这条笔记？')) return;
  Store.remove('notes', ds.id);
};

Actions['media-add'] = () => {
  const fields = [
    { k: 'title', label: '标题', req: true, span: true, ph: '例如：《水的三态变化》动画演示' },
    { k: 'type', label: '类型', type: 'select', options: [
      { v: 'anim', t: '动画微课（内置，可选 water/seed/shadow/magnet）' },
      { v: 'local', t: '本机视频 / 音频文件（从电脑选）' },
      { v: 'embed', t: '外链视频（粘贴链接）' }
    ] },
    { k: 'anim', label: '动画编号', type: 'select', options: ['water', 'seed', 'shadow', 'magnet'] },
    { k: 'grade', label: '适用年级', ph: '一年级' },
    { k: 'subject', label: '学科', value: '科学' },
    { k: 'chapter', label: '单元 / 章节', span: true },
    { k: 'embed', label: '外链地址', span: true, ph: 'https://…（mp4 直链或平台嵌入地址）' },
    { k: 'desc', label: '用途说明', type: 'textarea', span: true, ph: '这节课用它做什么？看什么？看完追问什么？' }
  ];
  formModal({
    title: '添加微课 / 音视频', fields, wide: true,
    values: { type: 'anim', anim: 'water', subject: '科学', grade: '二年级' },
    submitText: '添加',
    onSave: v => {
      if(v.type === 'local'){ toast('本机视频请用「上传本机视频」按钮选择文件'); return; }
      const item = Store.add('videos', {
        title: v.title, type: v.type, anim: v.anim, embed: v.embed, grade: v.grade,
        subject: v.subject, chapter: v.chapter, desc: v.desc,
        dur: v.type === 'anim' ? (ANIMS[v.anim] || {}).dur || 30 : 0,
        tags: [], views: 0, likes: 0, at: D.ts(), author: Store.db.settings.teacher || '我'
      });
      mediaState().id = item.id;
      toast('已添加');
    }
  });
  const foot = document.querySelector('#mform .modal-foot');
  if(foot){
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn'; btn.textContent = '上传本机视频 / 音频';
    btn.addEventListener('click', async () => {
      const f = await Attach.pick('video/*,audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac');
      if(!f) return;
      const meta = await Attach.save(f, Files.MAX_VIDEO);
      if(!meta) return;
      const item = Store.add('videos', {
        title: f.name.replace(/\.[^.]+$/, ''), type: 'local', fileId: meta.id, kind: meta.kind,
        grade: '', subject: '科学', chapter: '',
        desc: meta.kind === 'audio' ? '本机上传的音频文件。' : '本机上传的视频文件。',
        dur: 0, tags: [], views: 0, likes: 0, at: D.ts(), author: Store.db.settings.teacher || '我'
      });
      mediaState().id = item.id;
      closeModal(); App.render();
      toast((meta.kind === 'audio' ? '音频' : '视频') + '已存入本机，可直接播放');
    });
    foot.insertBefore(btn, foot.lastElementChild);
  }
};

Actions['media-edit'] = ds => {
  const v = Store.get('videos', ds.id);
  if(!v) return;
  formModal({
    title: '编辑视频信息', wide: true,
    fields: [
      { k: 'title', label: '标题', req: true, span: true },
      { k: 'grade', label: '适用年级' },
      { k: 'subject', label: '学科' },
      { k: 'chapter', label: '单元 / 章节', span: true },
      { k: 'embed', label: '外链地址', span: true },
      { k: 'desc', label: '用途说明', type: 'textarea', span: true }
    ],
    values: v,
    extra: `<button type="button" class="btn sm danger" data-act="media-del" data-id="${v.id}">删除这个视频</button>`,
    onSave: val => { Store.update('videos', v.id, val); toast('已保存'); }
  });
};
Actions['media-del'] = ds => {
  if(!confirm('删除这个视频记录？（本机文件也会一并移除）')) return;
  const v = Store.get('videos', ds.id);
  if(v && v.fileId && Files.supported()) Files.del(v.fileId).catch(() => {});
  Store.db.notes = Store.all('notes').filter(n => n.videoId !== ds.id);
  mediaState().id = '';
  Store.remove('videos', ds.id);
  toast('已删除');
};

document.addEventListener('change', e => {
  const el = e.target.closest('[data-act-change="media-search"]');
  if(!el) return;
  mediaState().q = el.value.trim();
  App.render();
});
