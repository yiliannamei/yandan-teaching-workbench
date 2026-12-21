/* ==========================================================
   ui.js · 通用渲染工具、图标、图表、弹层、表单
   ========================================================== */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s)
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const nl2br = s => esc(s).replace(/\n/g, '<br>');

window.Views = {};
window.Actions = {};
window.S = { tab: {}, q: {}, cls: '', exam: '', open: {}, week: 0, month: 0, selDate: D.ts() };

/* ---------- 图标 ---------- */
const ICONS = {
  home:  '<path d="M4 10.6 12 4l8 6.6V20a1 1 0 0 1-1 1h-4.6v-6H9.6v6H5a1 1 0 0 1-1-1z"/>',
  cal:   '<rect x="3.5" y="5.5" width="17" height="15" rx="2.5"/><path d="M8 3.5v4M16 3.5v4M3.5 10.5h17"/>',
  task:  '<rect x="4.5" y="3.5" width="15" height="17" rx="2.5"/><path d="M8.5 9h7M8.5 13h7M8.5 17h4"/>',
  users: '<circle cx="9.5" cy="8.3" r="3.2"/><path d="M3.5 20c0-3.2 2.8-5.2 6-5.2s6 2 6 5.2"/><path d="M17 5.6a3 3 0 0 1 0 5.8M18 14.6c2 .6 3.2 2.2 3.2 4.4"/>',
  chart: '<path d="M4 20V13M9.3 20V7M14.6 20v-5M20 20V4"/><path d="M2.8 20h18.4"/>',
  folder:'<path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h3.6l1.8 2h7.6a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  loop:  '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4.5V9h-4.5"/>',
  gear:  '<circle cx="12" cy="12" r="3"/><path d="M12 3.6v2.1M12 18.3v2.1M4.6 12h2.1M17.3 12h2.1M6.7 6.7l1.5 1.5M15.8 15.8l1.5 1.5M17.3 6.7l-1.5 1.5M8.2 15.8l-1.5 1.5"/>',
  more:  '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  search:'<circle cx="11" cy="11" r="6.3"/><path d="M16 16l4 4"/>',
  plus:  '<path d="M12 5.5v13M5.5 12h13"/>',
  clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.5V12l3 1.8"/>',
  bell:  '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2H5z"/><path d="M10 20.5h4"/>',
  heart: '<path d="M12 20.3S4 15.6 4 10.2A4.2 4.2 0 0 1 12 8a4.2 4.2 0 0 1 8 2.2c0 5.4-8 10.1-8 10.1z"/><path d="M7.6 12.1h2.1l1-1.9 1.6 3.4 1.1-1.5h2.4"/>',
  help:  '<circle cx="12" cy="12" r="8.4"/><path d="M9.7 9.4a2.4 2.4 0 1 1 3.4 2.2c-.7.4-1.1.9-1.1 1.7"/><circle cx="12" cy="16.6" r=".8" fill="currentColor" stroke="none"/>',
  check: '<path d="M4.5 12.5l5 5 10-11"/>',
  flask: '<path d="M9.6 3.5h4.8M10.2 3.5v5.3L5.7 17a2 2 0 0 0 1.8 3h9a2 2 0 0 0 1.8-3l-4.5-8.2V3.5"/><path d="M7.8 14.6h8.4"/>',
  star:  '<path d="M12 4.3l2.4 4.9 5.3.8-3.85 3.75.9 5.35L12 16.6l-4.75 2.5.9-5.35L4.3 10l5.3-.8z"/>',
  award: '<circle cx="12" cy="9.2" r="5.1"/><path d="M8.7 13.5L7.6 20.6l4.4-2.35 4.4 2.35-1.1-7.1"/>',
  doc:   '<path d="M6.2 3.5h7.3L18 8v12.5H6.2z"/><path d="M13.4 3.5V8H18"/><path d="M9.2 12.6h5.6M9.2 16.2h3.8"/>',
  edit:  '<path d="M4 20h4L18.2 9.8a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.6 6.9l3 3"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  video: '<rect x="3" y="6" width="12" height="12" rx="2.5"/><path d="M15 10.6l6-3.6v10l-6-3.6"/>',
  msg:   '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.6 3.4V16H6.5A2.5 2.5 0 0 1 4 13.5z"/>',
  grid:  '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  bulb:  '<path d="M9.2 18h5.6M10.2 21h3.6"/><path d="M12 3a6 6 0 0 0-3.6 10.8V16h7.2v-2.2A6 6 0 0 0 12 3z"/>',
  cloud: '<path d="M7.4 18.5h9.4a3.6 3.6 0 0 0 .5-7.16A5.7 5.7 0 0 0 6.4 12.1a3.3 3.3 0 0 0 1 6.4z"/><path d="M12 10.6v5.2M9.7 13.4l2.3-2.4 2.3 2.4"/>',
  eye:   '<path d="M2.5 12s3.6-6 9.5-6 9.5 6 9.5 6-3.6 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/>',
  shield:'<path d="M12 3.2 5 6v6.2c0 4.2 2.9 7.4 7 8.6 4.1-1.2 7-4.4 7-8.6V6z"/><path d="M9.2 12.1l2 2 3.6-3.9"/>',
  palette:'<path d="M12 3.2a8.8 8.8 0 1 0 0 17.6c1.5 0 2.3-.9 2.3-1.9 0-.8-.3-1.3-.3-1.9 0-.9.7-1.6 1.8-1.6h1.6a3.4 3.4 0 0 0 3.4-3.4c0-5-3.9-8.8-8.8-8.8z"/><circle cx="7.7" cy="11.6" r="1.05" fill="currentColor" stroke="none"/><circle cx="10.2" cy="7.6" r="1.05" fill="currentColor" stroke="none"/><circle cx="14.6" cy="8" r="1.05" fill="currentColor" stroke="none"/><circle cx="17" cy="11.8" r="1.05" fill="currentColor" stroke="none"/>',
  /* v25.0 多模态小丹图标 */
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="8.6" cy="9.4" r="1.6"/><path d="M4 17l4.6-4.4 3.4 3 3-2.6L20 17.5"/>',
  mic:   '<rect x="9" y="3.5" width="6" height="10.5" rx="3"/><path d="M5.8 11.5a6.2 6.2 0 0 0 12.4 0M12 17.7V20.5M8.8 20.5h6.4"/>',
  micOff:'<path d="M9 9v2a3 3 0 0 0 4.4 2.6M15 11.5V6.5a3 3 0 0 0-5.7-1.3"/><path d="M5.8 11.5a6.2 6.2 0 0 0 9.8 5M12 17.7V20.5M8.8 20.5h6.4M4 4l16 16"/>',
  send:  '<path d="M4.2 11.6 19.6 5l-4.4 14.4-4.2-5.6z"/><path d="M11 13.8 19.6 5"/>',
  copy:  '<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
  camera:'<path d="M4 8.5A2 2 0 0 1 6 6.5h2l1.3-1.8h5.4L16 6.5h2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.6" r="3.3"/>',
  volume:'<path d="M4 9.6h3.2L12 5.8v12.4l-4.8-3.8H4z"/><path d="M15.4 9a4.2 4.2 0 0 1 0 6M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/>',
  volumeOff:'<path d="M4 9.6h3.2L12 5.8v12.4l-4.8-3.8H4z"/><path d="M15.5 9.5l4.5 5M20 9.5l-4.5 5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  upload:'<path d="M12 16V4.8M7.6 9 12 4.6 16.4 9"/><path d="M4.5 15.5v2.8a1.7 1.7 0 0 0 1.7 1.7h11.6a1.7 1.7 0 0 0 1.7-1.7v-2.8"/>',
  spark: '<path d="M12 3.5l1.9 4.6 4.6 1.9-4.6 1.9L12 16.5l-1.9-4.6L5.5 10l4.6-1.9z"/><path d="M18.2 15.2l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z"/>',
  stop:  '<rect x="6.5" y="6.5" width="11" height="11" rx="2.2"/>',
  scan:  '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M7.5 12h9M9 9.5h6M9 14.5h6"/>'
};
function icon(name, cls){
  return `<svg ${cls ? `class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
}

/* ---------- 小组件 ---------- */
const tag = (txt, tone = '') => `<span class="tag ${tone}">${esc(txt)}</span>`;
const progress = (pct, tone = '') => `<div class="prog ${tone}"><i style="width:${Math.max(0, Math.min(100, Math.round(pct)))}%"></i></div>`;
const progLine = (pct, label, tone = '') => `<div class="prog-line">${progress(pct, tone)}<span>${esc(label)}</span></div>`;
const telLink = p => p ? `<a href="tel:${esc(p)}" style="color:var(--primary-d);white-space:nowrap">${esc(p)}</a>` : '';
const emptyBox = (title, sub = '') => `<div class="empty"><b>${esc(title)}</b>${sub ? esc(sub) : ''}</div>`;

function statCard(label, value, unit = '', delta){
  let d = '';
  if(delta != null && delta !== '' && Math.abs(Number(delta)) >= 0.1){
    const n = Number(delta);
    const cls = n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
    d = `<div class="stat-d ${cls}">${n > 0 ? '+' : ''}${n}${unit === '分' ? ' 分' : (unit ? unit : '')}</div>`;
  }
  return `<div class="stat"><div class="stat-l">${esc(label)}</div>
    <div class="stat-v">${esc(String(value))}${unit && unit !== '分' ? `<small>${esc(unit)}</small>` : ''}</div>${d}</div>`;
}

/* ---------- 提示 ---------- */
function toast(msg, ms = 2400){
  const host = $('#toast-host');
  if(!host) return;
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; el.style.transition = '.25s'; }, ms - 260);
  setTimeout(() => el.remove(), ms);
}

/* ---------- 弹层 ---------- */
function openModal(html, wide){
  const host = $('#modal-host');
  host.innerHTML = `<div class="mask" data-mask="1"><div class="modal ${wide ? 'wide' : ''}" role="dialog">${html}</div></div>`;
  document.body.style.overflow = 'hidden';
  const mask = $('.mask', host);
  mask.addEventListener('click', e => { if(e.target === mask) closeModal(); });
  const first = $('input,textarea,select', mask);
  if(first) setTimeout(() => first.focus(), 60);
}
function closeModal(){
  $('#modal-host').innerHTML = '';
  document.body.style.overflow = '';
}
Actions['close-modal'] = () => closeModal();

function confirmDo(msg){
  return window.confirm(msg);
}

/* ---------- 通用表单 ---------- */
function fieldHtml(f, values){
  const v = values[f.k] != null ? values[f.k] : (f.value != null ? f.value : '');
  let ctrl = '';
  if(f.type === 'textarea'){
    ctrl = `<textarea name="${f.k}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea>`;
  } else if(f.type === 'select'){
    ctrl = `<select name="${f.k}">${(f.options || []).map(o => {
      const val = (o && typeof o === 'object') ? o.v : o;
      const lab = (o && typeof o === 'object') ? o.t : o;
      return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lab)}</option>`;
    }).join('')}</select>`;
  } else if(f.type === 'checkbox'){
    ctrl = `<label class="chk-line"><input type="checkbox" name="${f.k}" ${v ? 'checked' : ''}><span>${esc(f.label2 || f.label)}</span></label>`;
  } else {
    ctrl = `<input type="${f.type || 'text'}" name="${f.k}" value="${esc(v)}" placeholder="${esc(f.ph || '')}" ${f.step ? `step="${f.step}"` : ''} ${f.min ? `min="${f.min}"` : ''} ${f.max ? `max="${f.max}"` : ''}>`;
  }
  return `<div class="field ${f.span ? 'span2' : ''}">
    ${f.type === 'checkbox' ? '' : `<label>${esc(f.label)}${f.req ? ' <i>*</i>' : ''}</label>`}
    ${ctrl}${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}</div>`;
}

function formModal({ title, fields, values = {}, onSave, submitText = '保存', wide = false, extra = '' }){
  const body = `<div class="form-grid">${fields.map(f => fieldHtml(f, values)).join('')}</div>`;
  openModal(`<div class="modal-head"><h3>${esc(title)}</h3><button class="x" data-act="close-modal">×</button></div>
    <form id="mform">${body}${extra}
    <div class="modal-foot">
      <button type="button" class="btn" data-act="close-modal">取消</button>
      <button class="btn primary" type="submit">${esc(submitText)}</button>
    </div></form>`, wide);

  $('#mform').addEventListener('submit', ev => {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const out = {};
    fields.forEach(f => {
      let v = fd.get(f.k);
      if(f.type === 'checkbox') v = !!v;
      else if(f.type === 'number') v = (v === '' || v == null) ? '' : Number(v);
      else v = v == null ? '' : String(v).trim();
      out[f.k] = v;
    });
    const miss = fields.find(f => f.req && (out[f.k] === '' || out[f.k] == null));
    if(miss){ toast(`请填写「${miss.label}」`); return; }
    onSave(out);
    closeModal();
  });
}

function textModal({ title, html, wide }){
  openModal(`<div class="modal-head"><h3>${esc(title)}</h3><button class="x" data-act="close-modal">×</button></div>
    <div class="stack">${html}</div>
    <div class="modal-foot"><button class="btn" data-act="close-modal">关闭</button></div>`, wide);
}

/* ---------- 图表（纯 SVG，无外部依赖） ---------- */
function barChart({ labels, values, unit = '人', tone = '#7FB3A0', height = 150 }){
  const w = 340, h = height, pad = { l: 24, r: 8, t: 16, b: 26 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const max = Math.max(1, ...values);
  const nice = max <= 5 ? 5 : Math.ceil(max / 5) * 5;
  const bw = iw / values.length;
  const bars = values.map((v, i) => {
    const bh = Math.max(v > 0 ? 3 : 0, ih * v / nice);
    const x = pad.l + i * bw + bw * 0.18;
    const y = pad.t + ih - bh;
    return `<rect class="bar" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${tone}" opacity="${v > 0 ? 1 : 0.25}"/>
      <text class="val" x="${(x + bw * 0.32).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle">${v > 0 ? v : ''}</text>
      <text x="${(x + bw * 0.32).toFixed(1)}" y="${h - 8}" text-anchor="middle">${esc(labels[i])}</text>`;
  }).join('');
  const ticks = [0, 0.5, 1].map(p => {
    const y = pad.t + ih * (1 - p);
    return `<line x1="${pad.l}" y1="${y}" x2="${w - pad.r}" y2="${y}" stroke="#EDF2EF" stroke-width="1"/>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${h}">${ticks}${bars}</svg>`;
}

function lineChart({ labels, series, unit = '' }){
  const w = 340, h = 168, pad = { l: 30, r: 12, t: 16, b: 28 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const all = series.flatMap(s => s.values).filter(v => v != null);
  if(!all.length) return emptyBox('暂无数据');
  let lo = Math.min(...all), hi = Math.max(...all);
  const span = Math.max(6, hi - lo);
  lo = Math.max(0, lo - span * 0.25); hi = Math.min(100.5, hi + span * 0.25);
  const X = i => labels.length === 1 ? pad.l + iw / 2 : pad.l + iw * i / (labels.length - 1);
  const Y = v => pad.t + ih * (1 - (v - lo) / (hi - lo));
  const grid = [0, 0.5, 1].map(p => {
    const v = lo + (hi - lo) * p, y = Y(v);
    return `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${w - pad.r}" y2="${y.toFixed(1)}" stroke="#EDF2EF"/>
      <text x="${pad.l - 5}" y="${(y + 3).toFixed(1)}" text-anchor="end">${Math.round(v)}</text>`;
  }).join('');
  const xlab = labels.map((l, i) => `<text x="${X(i).toFixed(1)}" y="${h - 8}" text-anchor="middle">${esc(l)}</text>`).join('');
  const lines = series.map(s => {
    const pts = s.values.map((v, i) => v == null ? null : `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).filter(Boolean);
    const dots = s.values.map((v, i) => v == null ? '' : `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3.1" fill="#fff" stroke="${s.color}" stroke-width="2"/>`).join('');
    return `<polyline points="${pts.join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>${dots}`;
  }).join('');
  const legend = series.map(s => `<span style="font-size:11px;color:#8C9C96;display:inline-flex;align-items:center;gap:4px;margin-right:12px">
    <i style="width:8px;height:8px;border-radius:50%;background:${s.color};display:inline-block"></i>${esc(s.name)}</span>`).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${h}">${grid}${lines}${xlab}</svg>
    <div style="margin-top:4px">${legend}</div>`;
}

/* ---------- 四维素养雷达图 ---------- */
function radarChart({ axes, series, max = 4, size = 300 }){
  const w = size, h = size * 0.82;
  const cx = w / 2, cy = h / 2 + 4, R = Math.min(w, h) * 0.30;
  const n = axes.length;
  const ang = i => -Math.PI / 2 + i * 2 * Math.PI / n;
  const P = (i, r) => [cx + Math.cos(ang(i)) * R * (r / max), cy + Math.sin(ang(i)) * R * (r / max)];
  let grid = '';
  [1, 2, 3, 4].forEach(lv => {
    if(lv > max) return;
    const pts = axes.map((_, i) => P(i, lv).map(v => v.toFixed(1)).join(',')).join(' ');
    grid += `<polygon points="${pts}" fill="none" stroke="#E9F0ED" stroke-width="1"/>`;
  });
  axes.forEach((_, i) => {
    const [x, y] = P(i, max);
    grid += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#E9F0ED"/>`;
  });
  const labels = axes.map((a, i) => {
    const [x, y] = P(i, max * 1.24);
    return `<text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}" text-anchor="middle"
      font-size="10.5" fill="#7C8F88">${esc(a.t)}</text>`;
  }).join('');
  const shapes = series.map(s => {
    const pts = axes.map((a, i) => P(i, Math.max(0, Math.min(max, Number(s.values[a.k]) || 0))).map(v => v.toFixed(1)).join(',')).join(' ');
    const dots = axes.map((a, i) => {
      const [x, y] = P(i, Math.max(0, Math.min(max, Number(s.values[a.k]) || 0)));
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.4" fill="#fff" stroke="${s.color}" stroke-width="1.6"/>`;
    }).join('');
    return `<polygon points="${pts}" fill="${s.color}" fill-opacity="${s.fill == null ? 0.16 : s.fill}" stroke="${s.color}" stroke-width="1.9" stroke-linejoin="round"/>${dots}`;
  }).join('');
  const legend = series.length > 1 ? `<div style="text-align:center;margin-top:2px">${series.map(s => `
    <span style="font-size:11px;color:#8C9C96;display:inline-flex;align-items:center;gap:4px;margin:0 7px">
      <i style="width:8px;height:8px;border-radius:2px;background:${s.color};display:inline-block"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
  return `<svg class="chart" viewBox="0 0 ${w} ${h}">${grid}${shapes}${labels}</svg>${legend}`;
}

/* ---------- 等级 / 星级 ---------- */
function levelTag(lv){
  if(!lv) return '';
  return `<span class="lv lv-${levelTone(lv) || 'n'}">${esc(lv)}</span>`;
}
/* 1—4 星，每颗星自带动作与参数 */
function starPick(n, act, ds){
  const attr = Object.entries(ds || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
  return `<span class="stars">${
    [1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}" data-act="${act}" ${attr} data-v="${i}" title="${STAR_NAME[i]}"></i>`).join('')
  }</span>`;
}
/* 只读星级 */
function starRead(n){
  return `<span class="stars ro">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
}
/* 环形进度：arcPct 控制弧长（用于「相对目标」的进度），pct 为显示数值 */
function donut(pct, label = '', tone = 'var(--primary)', arcPct){
  const shown = Math.max(0, Math.min(100, Number(pct) || 0));
  const p = Math.max(0, Math.min(100, Number(arcPct != null ? arcPct : pct) || 0));
  const r = 26, c = 2 * Math.PI * r, off = c * (1 - p / 100);
  return `<div class="donut"><svg viewBox="0 0 64 64">
    <circle cx="32" cy="32" r="${r}" fill="none" stroke="#EDF2EF" stroke-width="7"/>
    <circle cx="32" cy="32" r="${r}" fill="none" stroke="${tone}" stroke-width="7" stroke-linecap="round"
      stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 32 32)"/>
  </svg><div class="donut-t"><b>${shown % 1 ? shown.toFixed(1) : shown}%</b><span>${esc(label)}</span></div></div>`;
}

/* ---------- 分数段工具 ---------- */
function scoreBands(list){
  const bands = [
    { label: '90-100', min: 90, max: 100 },
    { label: '80-89', min: 80, max: 89.9 },
    { label: '70-79', min: 70, max: 79.9 },
    { label: '60-69', min: 60, max: 69.9 },
    { label: '60以下', min: 0, max: 59.9 }
  ];
  return bands.map(b => ({ ...b, count: list.filter(v => v.score >= b.min && v.score <= b.max).length }));
}

function examStats(list, full = 100){
  const arr = list.map(x => Number(x.score)).filter(v => !isNaN(v));
  if(!arr.length) return null;
  const sum = arr.reduce((a, b) => a + b, 0);
  const avg = sum / arr.length;
  const pass = arr.filter(v => v >= full * 0.6).length;
  const good = arr.filter(v => v >= full * 0.85).length;
  const exc = arr.filter(v => v >= full * 0.9).length;
  const mean = avg;
  const sd = Math.sqrt(arr.reduce((a, v) => a + (v - mean) ** 2, 0) / arr.length);
  return {
    n: arr.length, avg: Math.round(avg * 10) / 10,
    max: Math.max(...arr), min: Math.min(...arr),
    passRate: Math.round(pass / arr.length * 1000) / 10,
    goodRate: Math.round(good / arr.length * 1000) / 10,
    excRate: Math.round(exc / arr.length * 1000) / 10,
    sd: Math.round(sd * 10) / 10
  };
}
