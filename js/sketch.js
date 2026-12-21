/* ==========================================================
   sketch.js · v4.0 手绘视觉层
   - 全站图标换成「手工简笔画」：路径带轻微抖动 + SVG 位移滤镜
   - 提供手绘分隔符 skHr() / 带标签分隔符 skHrLabel()
   - 导航、页签补 title 提示，降低新老师上手成本
   依赖：ui.js 的 ICONS / icon()；本文件在其后加载
   ========================================================== */

/* ---------- 抖动滤镜（一遍注入，全站共用） ---------- */
(function injectSketchDefs(){
  if(document.getElementById('sk-defs')) return;
  const host = document.createElement('div');
  host.id = 'sk-defs';
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  host.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0">
    <defs>
      <filter id="sk-wob" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="1.15" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="sk-wob-soft" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="1" seed="3" result="m"/>
        <feDisplacementMap in="SourceGraphic" in2="m" scale="0.8" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
    </defs></svg>`;
  document.body.appendChild(host);
})();

/* ---------- 手绘图标：线条故意不直、起收笔略微出头 ---------- */
const SK = {
  home:  '<path d="M4.4 10.9c2.6-2.2 5-4.4 7.6-6.6 2.5 2.2 5 4.4 7.6 6.5.1 3 .1 5.9 0 8.7-1.5.1-2.9.1-4.3.1-.1-2 0-3.9-.1-5.8-1.2-.1-2.4-.1-3.5 0-.1 1.9 0 3.8-.1 5.7-1.6.1-3.1 0-4.6.1-.2-2.9-.1-5.8-.1-8.7z"/>',
  cal:   '<rect x="3.7" y="5.6" width="16.6" height="14.8" rx="2.6"/><path d="M8.1 3.7c0 1.3 0 2.6.1 3.9M16 3.6c0 1.3 0 2.6.1 4M3.6 10.4c5.6-.2 11.2-.2 16.8 0"/><path d="M7.6 13.4h3M7.6 16.7h6.8" opacity=".55"/>',
  task:  '<path d="M5.6 4.6c.1-.6.5-1 1.1-1.1 4.3-.1 8.6-.1 12.9 0 .6.1 1 .5 1.1 1.1.1 5.3.1 10.6 0 15.9-.1.6-.5 1-1.1 1.1-4.3.1-8.6.1-12.9 0-.6-.1-1-.5-1.1-1.1-.1-5.3-.1-10.6 0-15.9z"/><path d="M8.6 8.8c2.3-.2 4.7-.2 7 0M8.7 12.4c2.3-.2 4.6-.2 6.9.1M8.8 16c1.5-.1 2.9-.1 4.4 0"/>',
  users: '<circle cx="9.6" cy="8.4" r="3.1"/><path d="M3.7 19.9c.1-3.1 2.7-5.1 5.9-5.1 3.2 0 5.7 1.9 5.8 5"/><path d="M16.9 5.7c1.9.6 2.9 2.9 1.9 4.7-.3.5-.8.9-1.4 1.2M17.9 14.6c2 .6 3.2 2.2 3.3 4.3" opacity=".75"/>',
  chart: '<path d="M4.2 20c0-2.4 0-4.7-.1-7.1M9.4 20c.1-4.4.1-8.7 0-13.1M14.6 20c0-1.7-.1-3.3 0-5M19.8 20c.1-5.3.1-10.6 0-16"/><path d="M2.9 20.1c6.1.1 12.2.1 18.3 0"/>',
  folder:'<path d="M3.6 7.6c0-1.1.9-2 2-2 1.2 0 2.4 0 3.6-.1.6.7 1.2 1.4 1.8 2 2.5 0 5.1-.1 7.6 0 1.1 0 1.9.9 1.9 2v7.4c0 1.1-.9 2-2 2-4.9.1-9.9.1-14.8 0-1.1 0-2-.9-2-2-.1-2.4-.1-4.9-.1-7.3z"/>',
  loop:  '<path d="M19.9 12c0 4.4-3.6 7.9-8 7.9-2.2 0-4.2-.9-5.6-2.3"/><path d="M20 4.6c0 1.5 0 3-.1 4.4-1.5 0-3 0-4.4-.1M4.1 12c0-4.4 3.5-8 7.9-8 2.2 0 4.2.9 5.6 2.3"/>',
  gear:  '<circle cx="12" cy="12.1" r="3.1"/><path d="M12 3.7c.1.7.1 1.4 0 2.1M12 18.3c.1.7.1 1.4 0 2.1M4.7 12c.7-.1 1.4-.1 2.1 0M17.3 12c.7-.1 1.4-.1 2.1 0M6.8 6.9c.5.5 1 1 1.5 1.5M15.7 15.8c.5.5 1 1 1.5 1.5M17.2 6.8c-.5.5-1 1-1.5 1.5M8.3 15.7c-.5.5-1 1-1.5 1.5"/>',
  search:'<circle cx="11" cy="11" r="6.2"/><path d="M15.8 15.9c1.3 1.3 2.7 2.7 4 4"/>',
  plus:  '<path d="M12 5.6c.1 4.3.1 8.6 0 12.9M5.6 12c4.3-.1 8.6-.1 12.9 1"/>',
  clock: '<circle cx="12" cy="12.1" r="8.1"/><path d="M12 7.6c0 1.5 0 3 .1 4.4 1 .6 1.9 1.2 2.9 1.8"/>',
  bell:  '<path d="M6.6 16.4c0-1.8 0-3.6-.1-5.4 0-3 2.4-5.4 5.5-5.4 3 0 5.4 2.4 5.4 5.4 0 1.8 0 3.6.1 5.3.5.7 1 1.3 1.5 2-4.2.1-8.4.1-12.6 0 .5-.7 1-1.3 1.5-1.9z"/><path d="M10.2 20.3c1.2.4 2.4.4 3.6 0"/>',
  check: '<path d="M4.7 12.4c1.6 1.6 3.2 3.2 4.8 4.9 3.3-3.7 6.6-7.4 9.9-11"/>',
  flask: '<path d="M9.7 3.7c1.6-.1 3.2-.1 4.8 0M10.3 3.7c0 1.8 0 3.6-.1 5.4-1.5 2.8-3 5.5-4.4 8.3-.7 1.4.3 2.9 1.8 2.9 2.8.1 5.6.1 8.4 0 1.5 0 2.5-1.5 1.8-2.9-1.5-2.7-3-5.5-4.4-8.2-.1-1.8-.1-3.7.1-5.5"/><path d="M8 14.5c2.7-.1 5.4-.1 8.1.1"/>',
  star:  '<path d="M12 4.4c.8 1.6 1.6 3.2 2.4 4.8 1.7.3 3.5.5 5.2.8-1.3 1.2-2.5 2.5-3.8 3.7.3 1.7.6 3.5.9 5.2-1.5-.9-3.1-1.7-4.6-2.5-1.6.8-3.1 1.7-4.6 2.5.3-1.7.6-3.5.9-5.2-1.3-1.2-2.5-2.5-3.8-3.7 1.7-.3 3.5-.5 5.2-.8.8-1.6 1.6-3.2 2.2-4.8z"/>',
  award: '<circle cx="12" cy="9.3" r="5"/><path d="M8.8 13.4c-.4 2.4-.7 4.8-1.1 7.2 1.5-.8 2.9-1.6 4.4-2.3 1.4.8 2.9 1.6 4.3 2.4-.4-2.4-.7-4.8-1.1-7.2"/>',
  doc:   '<path d="M6.4 3.6c2.4-.1 4.8-.1 7.2 0 1.5 1.5 3 3 4.5 4.4.1 4.2.1 8.4 0 12.6-3.9.1-7.8.1-11.7 0-.1-5.7-.1-11.3 0-17z"/><path d="M13.4 3.7c0 1.5 0 3 .1 4.4 1.5.1 3 .1 4.4.1"/><path d="M9.2 12.5c1.9-.1 3.8-.1 5.7.1M9.3 16c1.3-.1 2.6-.1 3.9 0"/>',
  trash: '<path d="M4.6 7.1c5-.1 10-.1 15 0M9.5 7c0-.8 0-1.6.1-2.4 1.6-.1 3.2-.1 4.8 0 .1.8.1 1.6 0 2.4M6.6 7.2c.4 4.3.7 8.6 1.1 12.9 2.9.1 5.8.1 8.7 0 .4-4.3.7-8.6 1-12.9"/>',
  video: '<rect x="3.2" y="6.2" width="11.6" height="11.7" rx="2.4"/><path d="M15 10.7c2-.1 4-1.2 5.9-2.4.1 2.5.1 5 0 7.4-1.9-1.2-3.9-2.3-5.9-2.4"/><path d="M7.4 10.5l3 2.2-3 2.2z" opacity=".5"/>',
  msg:   '<path d="M4.1 6.6c0-1.4 1.1-2.5 2.5-2.5 3.6-.1 7.2-.1 10.8 0 1.4 0 2.5 1.1 2.5 2.5.1 2.3.1 4.6 0 6.9 0 1.4-1.1 2.5-2.5 2.5-2.2 0-4.4.1-6.6 0-1.5 1.1-3.1 2.2-4.6 3.3-.1-1.1 0-2.2-.1-3.3-1.2-.2-2-1.2-2-2.4-.1-2.3-.1-4.6 0-6.9z"/><path d="M8 10.2h8M8 13.3h4.9" opacity=".5"/>',
  grid:  '<rect x="3.7" y="3.8" width="6.7" height="6.7" rx="1.9"/><rect x="13.6" y="3.7" width="6.8" height="6.8" rx="1.9"/><rect x="3.8" y="13.6" width="6.6" height="6.7" rx="1.9"/><rect x="13.5" y="13.5" width="6.9" height="6.9" rx="2"/>',
  bulb:  '<path d="M9.3 18.2c1.8-.1 3.6-.1 5.4 0M10.3 21c1.1-.1 2.2-.1 3.4 0"/><path d="M12 3.1c-3.3 0-6 2.6-6 5.9 0 1.9.9 3.6 2.4 4.7.1.8.1 1.6 0 2.4 2.3.1 4.6.1 6.9 0 .1-.8.1-1.6 0-2.4 1.5-1.1 2.4-2.8 2.4-4.7 0-3.3-2.6-5.9-5.7-5.9z"/>',
  cloud: '<path d="M7.5 18.4c-2.1 0-3.8-1.6-3.8-3.6 0-1.9 1.5-3.4 3.4-3.7.4-3 3-5.2 6-4.9 2.6.2 4.6 2.1 5 4.6 1.8.3 3.1 1.8 3.1 3.6 0 1.9-1.6 3.5-3.6 3.5-3.4.1-6.8.1-10.1 0z"/><path d="M12 10.7c0 1.7 0 3.4.1 5.1M9.9 13.5c1.4-.1 2.8-.1 4.2 0"/>',
  eye:   '<path d="M2.8 12c3.5-5.6 14.9-5.6 18.4 0-3.5 5.5-14.9 5.5-18.4 0z"/><circle cx="12" cy="12" r="2.7"/><path d="M12 9.3c-1.5 0-2.7 1.2-2.7 2.7" opacity=".5"/>',
  shield:'<path d="M12 3.3c2.3 1 4.6 1.9 7 2.7 0 2.1 0 4.2-.1 6.2-.1 4.1-2.9 7.3-6.9 8.5-4-1.2-6.8-4.4-6.9-8.5 0-2 0-4.1-.1-6.2 2.3-.8 4.7-1.7 7-2.7z"/><path d="M9.3 12c.7.7 1.3 1.4 2 2.1 1.2-1.3 2.4-2.6 3.5-4"/>',
  board: '<rect x="3.8" y="4.6" width="16.4" height="12.6" rx="2"/><path d="M8.2 20.4c1.1-1.2 2.2-2.3 3.3-3.4M15.6 20.3c-1.1-1.1-2.2-2.2-3.3-3.3"/><path d="M7.4 8.4h4.9M7.4 11.7h7.6M7.5 14.6h3.4" opacity=".55"/>',
  help:  '<path d="M4.2 5.2c0-.9.7-1.6 1.6-1.7 4.1-.1 8.3-.1 12.4 0 .9 0 1.6.8 1.6 1.7.1 4.5.1 9 0 13.5 0 .9-.7 1.7-1.6 1.7-4.1.1-8.3.1-12.4 0-.9 0-1.6-.8-1.6-1.7-.1-4.5-.1-9 0-13.5z"/><path d="M8.4 3.6c0 3.6 0 7.2-.1 10.8M6.3 17.1c2.2.1 4.4.1 6.6 0" opacity=".6"/><path d="M13.4 8.6c1.4-.1 2.8-.1 4.2 0M13.4 11.9c1.4-.1 2.8-.1 4.2 0M13.4 15.2c1-.1 2-.1 3 0" opacity=".55"/>',
  heart: '<path d="M12 20.1c-3.6-2.4-7.2-4.9-7.2-8.6 0-2.2 1.7-3.9 3.8-3.9 1.6 0 2.9.9 3.4 2.2.6-1.3 1.9-2.2 3.5-2.2 2.1 0 3.8 1.7 3.8 3.9 0 3.7-3.6 6.2-7.3 8.6z"/>',
  pin:   '<path d="M12 3.4c3.1.1 5.6 2.7 5.5 5.8 0 2-1 3.8-2.6 4.9l1.4 5.5c-2.9.1-5.8.1-8.7 0l1.4-5.5c-1.6-1.1-2.6-2.9-2.6-4.9 0-3.1 2.5-5.7 5.6-5.8z"/><circle cx="12" cy="9.2" r="1.9"/>'
};

/* 用位移滤镜把手绘线条再「抖」一点；徽标/极小组件保持清晰 */
window.icon = function(name, cls){
  const body = SK[name] || (typeof ICONS !== 'undefined' ? (ICONS[name] || '') : '');
  const wob = name === 'plus' || name === 'check' ? '' : 'filter="url(#sk-wob)"';
  return `<svg ${cls ? `class="${cls} sk-ico"` : 'class="sk-ico"'} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" ${wob}>${body}</svg>`;
};

/* ---------- 手绘分隔符 ---------- */
const SK_RULE = {
  wave:  'M2 7c22-4.2 44 4.6 66 1.4S110 3.6 132 7.2 176 11 198 6.6 242 3.4 264 7.4 286 9 298 6',
  brush: 'M2 7.6c36-3.4 72 3.2 108 .6s72-3.6 108-.4 72 2.6 80 1.2',
  dash:  'M2 7h10M20 7h10M38 7h10M56 7h10M74 7h10M92 7h10M110 7h10M128 7h10M146 7h10M164 7h10M182 7h10M200 7h10M218 7h10M236 7h10M254 7h10M272 7h10M290 7h8'
};
function skHr(kind = 'wave', tone = ''){
  const d = SK_RULE[kind] || SK_RULE.wave;
  return `<div class="sk-hr ${tone}" aria-hidden="true">
    <svg viewBox="0 0 300 14" preserveAspectRatio="none">
      <path d="${d}" fill="none" stroke="currentColor" stroke-width="${kind === 'dash' ? 1.8 : 1.4}"
            stroke-linecap="round" filter="url(#sk-wob-soft)"/>
    </svg></div>`;
}
/* 带文字的分隔标题：一条手绘线 + 中间的小标签 */
function skHrLabel(text, kind = 'wave'){
  return `<div class="sk-hr-label"><span class="sk-hr-l">${esc(text)}</span>
    <span class="sk-hr-line">${skHr(kind)}</span></div>`;
}
/* 手绘下划线（标题强调用） */
function skUnderline(text){
  return `<span class="sk-u">${esc(text)}<svg viewBox="0 0 120 8" preserveAspectRatio="none" aria-hidden="true">
    <path d="M2 5.4c20-2.6 40 1.8 60 .4s38-2.4 56 .6" fill="none" stroke="currentColor"
      stroke-width="2.2" stroke-linecap="round" filter="url(#sk-wob-soft)"/></svg></span>`;
}

/* ---------- 友好化：给导航与页签补悬停提示 ---------- */
const SK_TIPS = {
  board: '重力便签墙：随手贴、可以扔',
  campus: '作息、考勤、签到投票、表现与互评',
  forum: '互动教研：发帖、回帖、采纳答案',
  help: '快捷键、权限说明、常见问题',
  dossier: '职称与专业成长材料'
};
function skDecorateNav(){
  document.querySelectorAll('.nav-item[data-route]').forEach(el => {
    const t = (el.textContent || '').trim();
    if(!t) return;
    const tip = SK_TIPS[el.dataset.route];
    el.title = tip ? `${t} · ${tip}` : t;
    el.setAttribute('aria-label', el.title);
  });
  document.querySelectorAll('.nav-g').forEach(g => {
    if(!g.dataset.sk) { g.dataset.sk = '1'; g.classList.add('nav-g-sk'); }
  });
}

/* ==========================================================
   v8.0 · 彩色图标徽章（向后兼容增强，不改动原 icon() 行为）
   - badgeIcon(name)：返回「彩色圆角色块 + SVG 图标」，用于导航/欢迎卡
   - 色调由 name 映射到 tone-*，颜色语义化；纯 CSS 上色，SVG 不用 emoji
   ========================================================== */
(function addBadgeIcon(){
  const TONE = {
    home:'mint', chart:'blue', cal:'blue', task:'orange', flask:'teal', star:'amber',
    bell:'rose', msg:'mint', bulb:'amber', video:'violet', search:'blue', doc:'blue',
    eye:'teal', award:'amber', users:'blue', board:'violet', heart:'rose', folder:'orange',
    cloud:'blue', loop:'teal', shield:'blue', gear:'slate', help:'slate', grid:'teal',
    more:'slate', plus:'mint', check:'mint', clock:'slate', pin:'rose', trash:'rose',
    none:'slate'
  };
  window.badgeIcon = function(name, extra){
    const tone = TONE[name] || 'teal';
    const cls = extra ? (' ' + extra) : '';
    return `<span class="ni tone-${tone}${cls}">${window.icon(name)}</span>`;
  };
  // 供模板按语义指定色调：badgeIconTone('flask','blue')
  window.badgeIconTone = function(name, tone, extra){
    const cls = extra ? (' ' + extra) : '';
    return `<span class="ni tone-${tone || 'teal'}${cls}">${window.icon(name)}</span>`;
  };
})();
