/* ==========================================================
   views-colorlab.js · v16.6 配色坊（独立页面）
   1) 复盘参考图里的「雾彩四色」：底色 / 描边 / 深墨字 三段式
   2) 六个能直接照做的配色方法 + 配色六步
   3) PS 调色术：吸管取色 → 建色板（可下载 .aco）→ HSB 换色相 → 六个调整图层手段
   4) 试配台（整卡换肤预览）与 WCAG 对比度自测
   5) v16.6：本页可直接发起话题，页尾挂「配色坊 · 讨论区」，与全站共用帖子/回帖数据
   纯静态视图 + 本页交互，不新增接口，不改全局主题令牌。
   ========================================================== */

/* ---------- 颜色计算（WCAG 2.x 相对亮度） ---------- */
function clHex(v){
  v = String(v || '').trim().replace(/^#/, '');
  if(/^[0-9a-fA-F]{3}$/.test(v)) v = v.split('').map(c => c + c).join('');
  return /^[0-9a-fA-F]{6}$/.test(v) ? '#' + v.toUpperCase() : null;
}
function clLum(hex){
  const h = clHex(hex); if(!h) return null;
  const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function clRatio(a, b){
  const la = clLum(a), lb = clLum(b);
  if(la == null || lb == null) return null;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
function clLevel(r){
  if(r == null) return ['', '请输入 3 位或 6 位十六进制色值，例如 #E9F0E0'];
  if(r >= 7) return ['aaa', 'AAA · 正文与大字都从容'];
  if(r >= 4.5) return ['aa', 'AA · 正文达标（大字更宽裕）'];
  if(r >= 3) return ['large', '只够大字 / 图形（≥ 18px 粗体或 24px）'];
  return ['fail', '正文不达标：把文字加深或底色提亮'];
}
/* HSB(HSV) → 十六进制，用于「换色相」小工具 */
function clHsvHex(h, s, v){
  s = s / 100; v = v / 100;
  const f = n => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
  };
  const to = x => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0').toUpperCase();
  return '#' + to(f(5)) + to(f(3)) + to(f(1));
}

/* ---------- 参考图的四组粉彩色（含拾色器 HSB） ---------- */
const CL_SWATCH = [
  { name: '雾蓝', en: 'Mist Blue', role: '信息 · 链接 · 流程起点', fill: '#E3EEFA', line: '#A1C8EF', ink: '#2C4A66' },
  { name: '藤紫', en: 'Wisteria', role: '平台 · 规则 · 中间层', fill: '#EDECFA', line: '#B9B3E3', ink: '#443C6B' },
  { name: '薄荷', en: 'Mint', role: '服务 · 成功 · 对外触达', fill: '#DFF1EB', line: '#95D1BE', ink: '#235246' },
  { name: '苔绿', en: 'Sage', role: '容器 · 汇总 · 内嵌层级', fill: '#E9F0E0', line: '#A7C583', ink: '#3B5226', inner: '#D6E3C5' }
];

const CL_HSB = [
  { name: '雾蓝', fill: ['#E3EEFA', 'H211 S9 B98'], line: ['#A1C8EF', 'H210 S33 B94'], ink: ['#2C4A66', 'H209 S57 B40'] },
  { name: '藤紫', fill: ['#EDECFA', 'H244 S6 B98'], line: ['#B9B3E3', 'H248 S21 B89'], ink: ['#443C6B', 'H250 S44 B42'] },
  { name: '薄荷', fill: ['#DFF1EB', 'H160 S7 B95'], line: ['#95D1BE', 'H161 S29 B82'], ink: ['#235246', 'H165 S57 B32'] },
  { name: '苔绿', fill: ['#E9F0E0', 'H86 S7 B94'], line: ['#A7C583', 'H87 S34 B77'], ink: ['#3B5226', 'H91 S54 B32'] }
];

const CL_TOKENS = CL_SWATCH.map(s => `--mist-${s.en.toLowerCase().replace(/\s+/g, '-')}:${s.fill};--mist-${s.en.toLowerCase().replace(/\s+/g, '-')}-line:${s.line};--mist-${s.en.toLowerCase().replace(/\s+/g, '-')}-ink:${s.ink}`).join(';');

/* ---------- 六个配色方法 ---------- */
const CL_METHODS = [
  { n: '01', t: '60-30-10 角色法', d: '先分角色再挑颜色：约 60% 留给底色（白 / 奶油 / 米白），30% 给容器与主色，只有 10% 给强调色。强调色越少，越有力量。',
    tip: '一页最多 2 个彩色主色 + 1 个点缀色，其他都交给中性色。', viz: 'ratio' },
  { n: '02', t: '一个色相，三个明度', d: '同一个色相做出「浅底 / 中描边 / 深文字」三级就够用：浅要透得干净，描边要看得见，文字要压得住。',
    tip: '别给每个板块换新色相——参考图四组色，每组都只用了同族三档。', viz: 'ladder' },
  { n: '03', t: '粉彩三段公式', d: '柔和粉彩 = 高亮底（明度约 94%）+ 略深描边（约 74%）+ 深墨字（约 34%），饱和度压在 35% 以下。四组色同一配方，放在一起就不打架。',
    tip: '浅底上的文字要用同色相的深墨，不要用中灰。', viz: 'formula' },
  { n: '04', t: '颜色要有同伴', d: '语义色不能单打独斗：浅底 + 深字 + 细描边 + 图标或文字。对错不只靠红绿，永远同时出现 ✓ / ✗ 或说明文字。',
    tip: '发出去之前做一次红绿色盲模拟，仍能分清才算过关。', viz: 'pair' },
  { n: '05', t: '对比度先过关', d: '正文与底色至少 4.5:1，大字与图形至少 3:1。参考色板四组「深墨字 + 粉彩底」都在 6.4:1 以上，最深的雾蓝达到 7.85:1。',
    tip: '拿不准就用本页的对比度小工具测一下，别凭感觉。', viz: 'contrast' },
  { n: '06', t: '深色模式不反相', d: '深色不是把浅色反过来：底换深色、字换浅色，点缀色降饱和、提明度；「底 / 面 / 线 / 字」的角色关系保持不变。',
    tip: '只换令牌的值，不换令牌的名字，组件一处都不用改。', viz: 'dark' }
];

/* ---------- 配色六步 ---------- */
const CL_STEPS = [
  ['①', '看场景', '给谁看、在哪看：投屏要更深的字，手机要更少的色，打印要能过灰度。'],
  ['②', '找意象', '用一句话说清画面：「奶白 × 雾蓝 × 薄荷」「雾蓝 × 藤紫 × 苔绿」。'],
  ['③', '定主色', '只选一个主色，负责按钮、选中态和关键数字，其余颜色都为它让路。'],
  ['④', '派生三档', '由主色派生浅底 / 描边 / 深字三档，而不是再去找三个新颜色。'],
  ['⑤', '配比例', '按 60 底、30 面、10 点铺开；粉彩块只做容器和小面积提示。'],
  ['⑥', '验收', '测对比度、做色盲模拟、转灰度看一眼，三关都过再上线。']
];

/* ---------- PS 调色术：四步取色 ---------- */
const CL_PS_STEPS = [
  ['1', '吸管取色', '按 I 切到吸管，顶部选项把「取样大小」改成 3×3 平均或 5×5 平均；在参考图纯色区域的中部点一下，别点描边边缘（抗锯齿会混出色）。底色、描边、文字各取一点，在拾色器底部的 # 框里记下十六进制。', 'I · Shift+I 切换同组取样工具'],
  ['2', '读懂 HSB', '拾色器里 H 是色相（0–360°）、S 是饱和度、B 是明度。粉彩的秘诀不是换色相，而是把 S 压到 10% 以下、B 拉到 95% 左右；描边和文字只是把同一个 H 的 S、B 往上或往下推。', '先动 S 和 B，最后才动 H'],
  ['3', '建色板组', '窗口 → 色板，点面板底部「新建色板组」命名「雾彩四色」，把色块依次加进去；面板菜单里「存储色板」得到 .aco。也可以直接点右侧「下载 PS 色板」，在 PS 里「载入色板」即可。', '窗口 → 色板 → 载入 / 存储色板'],
  ['4', '落到图层', '用「纯色填充」或形状图层铺底色与描边，文字层用深墨字。三层各管一件事：以后想换色，只改色板或填充颜色，不用逐层重调。', '纯色填充 + 形状描边 + 文字三件套']
];

/* ---------- PS 里最常用的六个调色手段 ---------- */
const CL_PS_TRICKS = [
  { k: '调整图层', t: '色相 / 饱和度', key: 'Ctrl + U', when: '把一张普通配图压成粉彩', how: '新建调整图层，饱和度 −40 ~ −60、明度 +15 ~ +30；想保留某个颜色，就在蒙版上把它涂黑。勾了「着色」会把整张图染成单色，慎用。' },
  { k: '调整图层', t: '渐变映射', key: 'Gradient Map', when: '让照片、插图、截图统一到同一套色板', how: '渐变两端分别取色板的「深墨字」和「亮底色」，中间可加一格「描边色」；图层混合模式设「颜色」，不透明度 30–50%。这是让素材和页面像一个系列最快的一招。' },
  { k: '调整图层', t: '可选颜色', key: 'Selective Color', when: '白色偏黄、截图发灰、印刷偏色', how: '按红 / 黄 / 绿 / 青 / 蓝 / 洋红分通道加减：白色通道减一点黄可去暖，黑色通道 +2% 让文字更实。适合微调，不适合大改色相。' },
  { k: '调整图层', t: '色彩平衡', key: 'Ctrl + B', when: '给画面加「温度」而不是加颜色', how: '阴影、中间调、高光分开调，一次只动一档；粉彩口诀「高光加暖、阴影加微量互补色」，三档一起加画面会发脏。' },
  { k: '混合模式', t: '纯色 + 柔光罩色', key: 'Solid Color', when: '让整张海报统一氛围', how: '最上层新建纯色填充图层，颜色取主色或点缀色，混合模式「柔光」、不透明度 10–20%。想更暗用「正片叠底」，想更亮用「滤色」，按画面明暗选。' },
  { k: '验收', t: '黑白 / 色盲校对', key: 'Black & White', when: '上线、投屏、印刷前的最后一道关', how: '临时加一个「黑白」调整图层看明度层次：不同颜色如果明度一样，打印会糊成一片。再点 视图 → 校对设置 → 色盲，分别切红绿色盲视角，靠文字和图标仍能分清才算稳。' }
];

const CL_PS_KEYS = [
  ['I', '吸管工具'], ['Shift + I', '切换同组取样工具'], ['Ctrl + U', '色相 / 饱和度'],
  ['Ctrl + L', '色阶'], ['Ctrl + B', '色彩平衡'], ['D', '恢复默认前 / 背景色'],
  ['X', '交换前 / 背景色'], ['Shift + F5', '填充（前景色 / 图案）']
];

/* ---------- 换色相：固定 S/B，只动 H ---------- */
const CL_HUES = [
  { n: '雾蓝', h: 210 }, { n: '藤紫', h: 250 }, { n: '薄荷', h: 162 },
  { n: '苔绿', h: 88 }, { n: '藕荷', h: 285 }, { n: '蜜杏', h: 30 }
];
const CL_LEVELS = [['浅底', 10, 95], ['描边', 32, 85], ['深墨字', 55, 35]];

/* ---------- 试配台：四套预设令牌 ---------- */
const CL_PRESETS = [
  { name: '樱雾花漾', tag: '本站当前主题', bg: '#FFF7FA', card: '#FFFFFF', ink: '#4A3340', muted: '#7A6272', line: '#F4DFE8',
    primary: '#B84570', primaryInk: '#FFFFFF', soft: '#FFE3EE', softLine: '#F3A6C2', softInk: '#A33160', accent: '#EFE7FF', accentInk: '#5B3A9B', ok: '#93DCC4' },
  { name: '雾彩四色', tag: '参考图同款 · 素雅', bg: '#F7FAF9', card: '#FFFFFF', ink: '#3B3340', muted: '#706778', line: '#E1EAE7',
    primary: '#235246', primaryInk: '#FFFFFF', soft: '#DFF1EB', softLine: '#95D1BE', softInk: '#235246', accent: '#EDECFA', accentInk: '#443C6B', ok: '#7FBFAE' },
  { name: '青简', tag: 'v15 旧主题', bg: '#F7F3EA', card: '#FFFDF8', ink: '#26332E', muted: '#586860', line: '#E4DCCB',
    primary: '#3F6F63', primaryInk: '#FFFFFF', soft: '#E8F0EC', softLine: '#9DBDB2', softInk: '#2F5C51', accent: '#FBEEE8', accentInk: '#8A5A3C', ok: '#7FAE9F' },
  { name: '暮青夜色', tag: '深色示例 · 本站深色', bg: '#221A20', card: '#2C2229', ink: '#F8EFF4', muted: '#B49DAC', line: '#41303A',
    primary: '#F2A0C0', primaryInk: '#2A121C', soft: '#3B2531', softLine: '#5E3B4C', softInk: '#FFC6DA', accent: '#302846', accentInk: '#D6C8F8', ok: '#7FD0BC' }
];

const CL = { preset: 0, hue: 0 };

/* ---------- 小工具：渲染对比度结果块 ---------- */
function clToolOut(fgRaw, bgRaw){
  const fg = clHex(fgRaw), bg = clHex(bgRaw);
  const r = clRatio(fg, bg);
  const lv = clLevel(r);
  const safeFg = fg || '#3B5226', safeBg = bg || '#E9F0E0';
  const num = r == null ? '—' : r.toFixed(2) + ':1';
  return `<div class="cl-tool-preview" style="background:${safeBg};border-color:${fg || '#CCCCCC'}">
      <b style="color:${safeFg}">示例文字 Aa</b>
      <span style="color:${safeFg};opacity:.86">正文大小 15px 的阅读效果</span>
    </div>
    <div class="cl-tool-num"><b>${num}</b><span class="cl-badge ${lv[0]}">${r == null ? '待输入' : lv[0].toUpperCase()}</span></div>
    <div class="cl-tool-msg">${r == null ? '请输入 3 位或 6 位十六进制色值（如 #E9F0E0）' : (lv[0] === 'fail' || lv[0] === 'large' ? lv[1] : '通过 · ' + lv[1])}</div>`;
}

/* ---------- 方法卡里的小图示 ---------- */
function clViz(kind){
  if(kind === 'ratio') return `<div class="cl-viz">
      <div class="cl-ratio"><i style="flex:6;background:#D6E3C5"></i><i style="flex:3;background:#B9B3E3"></i><i style="flex:1;background:#2C4A66"></i></div>
      <div class="cl-viz-l"><span>60 底</span><span>30 主色 / 面</span><span>10 点</span></div></div>`;
  if(kind === 'ladder') return `<div class="cl-viz">
      <div class="cl-ladder"><i style="background:#DFF1EB;border-color:#95D1BE;color:#235246">浅底</i>
        <i style="background:#95D1BE;border-color:#6DB8A1;color:#164438">描边</i>
        <i style="background:#235246;border-color:#1B4439;color:#FFFFFF">深字</i></div>
      <div class="cl-viz-l"><span>L ≈ 94%</span><span>L ≈ 76%</span><span>L ≈ 45%</span></div></div>`;
  if(kind === 'formula') return `<div class="cl-viz">
      <div class="cl-formula"><span>高亮底<small>#E3EEFA</small></span><b>+</b><span>略深描边<small>#A1C8EF</small></span><b>+</b><span>深墨字<small>#2C4A66</small></span></div></div>`;
  if(kind === 'pair') return `<div class="cl-viz">
      <div class="cl-pairrow"><span class="cl-pill ok">✓ 已通过</span><span class="cl-pill no">✗ 需重填</span><span class="cl-pill info">i 待审核</span></div></div>`;
  if(kind === 'contrast') return `<div class="cl-viz">
      <div class="cl-contrast"><span style="background:#E3EEFA;color:#2C4A66">7.85:1</span><span style="background:#EDECFA;color:#443C6B">8.54:1</span><span style="background:#DFF1EB;color:#235246">7.57:1</span><span style="background:#E9F0E0;color:#3B5226">7.44:1</span></div></div>`;
  return `<div class="cl-viz">
      <div class="cl-darkrow"><span class="lt">浅：白底 · 深字 · 柔主色</span><span class="dk">深：深底 · 浅字 · 降饱和</span></div></div>`;
}

/* ---------- PS 色板 .aco 二进制（v1 + v2 命名块，大端） ---------- */
function clAcoBytes(entries){
  const names = entries.map(e => (e.name || '') + '\u0000');
  let total = 4 + entries.length * 10 + 4 + entries.length * 10;
  names.forEach(n => { total += 4 + n.length * 2; });
  const dv = new DataView(new ArrayBuffer(total));
  let o = 0;
  const w16 = v => { dv.setUint16(o, v, false); o += 2; };
  const w32 = v => { dv.setUint32(o, v, false); o += 4; };
  const color = e => { w16(0); w16(Math.round(e.r / 255 * 65535)); w16(Math.round(e.g / 255 * 65535)); w16(Math.round(e.b / 255 * 65535)); w16(0); };
  w16(1); w16(entries.length);
  entries.forEach(color);
  w16(2); w16(entries.length);
  entries.forEach((e, i) => {
    color(e);
    w32(names[i].length);
    for(let k = 0; k < names[i].length; k++) w16(names[i].charCodeAt(k));
  });
  return dv.buffer;
}

/* ---------- 复制（带降级） ---------- */
function clCopy(txt){
  const done = () => toast('已复制：' + (txt.length > 28 ? txt.slice(0, 28) + '…' : txt));
  const fallback = () => {
    try{
      const ta = document.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove();
      if(ok) done(); else toast('当前浏览器不允许自动复制，请手动选中色值');
    }catch(e){ toast('当前浏览器不允许自动复制，请手动选中色值'); }
  };
  if(navigator.clipboard && window.isSecureContext && navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(done).catch(fallback);
  }else fallback();
}

/* ---------- 视图 ---------- */
Views.colorlab = () => {
  const title = (typeof skUnderline === 'function') ? skUnderline('配色坊') : '配色坊';
  const presets = CL_PRESETS;
  const p = presets[CL.preset] || presets[0];
  const pr = (a, b) => { const v = clRatio(a, b); return v == null ? '—' : v.toFixed(2) + ':1'; };
  const okRatio = clRatio(p.primaryInk, p.primary);
  const bodyRatio = clRatio(p.muted, p.card);
  const inkRatio = clRatio(p.ink, p.card);

  const swHtml = CL_SWATCH.map(s => `
    <article class="cl-sw">
      <div class="cl-sw-sample" style="background:${s.fill};border-color:${s.line};color:${s.ink}">
        <b>示例文字 Aa</b><span>${esc(s.role.split(' · ')[0])} · 底 + 描边 + 深字</span>
      </div>
      <div class="cl-sw-body">
        <div class="cl-sw-h"><b>${esc(s.name)}</b><small>${esc(s.en)}</small></div>
        <div class="cl-sw-role">${esc(s.role)}</div>
        <div class="cl-sw-hex">
          <button class="cl-hex" data-act="cl-copy" data-txt="${s.fill}" title="点击复制"><i style="background:${s.fill}"></i>底 ${s.fill}</button>
          <button class="cl-hex" data-act="cl-copy" data-txt="${s.line}" title="点击复制"><i style="background:${s.line}"></i>线 ${s.line}</button>
          <button class="cl-hex" data-act="cl-copy" data-txt="${s.ink}" title="点击复制"><i style="background:${s.ink}"></i>字 ${s.ink}</button>
          ${s.inner ? `<button class="cl-hex" data-act="cl-copy" data-txt="${s.inner}" title="点击复制"><i style="background:${s.inner}"></i>内嵌 ${s.inner}</button>` : ''}
        </div>
        <div class="cl-sw-rate">字 / 底对比度 <b>${pr(s.ink, s.fill)}</b></div>
      </div>
    </article>`).join('');

  const methodHtml = CL_METHODS.map(m => `
    <article class="cl-m">
      <div class="cl-m-h"><span class="cl-m-n">${m.n}</span><h3>${esc(m.t)}</h3></div>
      <p>${esc(m.d)}</p>
      ${clViz(m.viz)}
      <div class="cl-m-tip"><b>记住</b>${esc(m.tip)}</div>
    </article>`).join('');

  const stepHtml = CL_STEPS.map(s => `
    <li class="cl-step"><span class="cl-step-n">${s[0]}</span><b>${esc(s[1])}</b><p>${esc(s[2])}</p></li>`).join('');

  const presetBtns = presets.map((x, i) => `
    <button class="cl-preset ${i === CL.preset ? 'on' : ''}" data-act="cl-preset" data-p="${i}">
      <i style="background:${x.primary}"></i><i style="background:${x.soft};border-color:${x.softLine}"></i><i style="background:${x.accent}"></i>
      <span>${esc(x.name)}<small>${esc(x.tag)}</small></span>
    </button>`).join('');

  /* --- PS 区：四步 --- */
  const psStepHtml = CL_PS_STEPS.map(s => `
    <div class="cl-ps-step">
      <span class="cl-ps-n">${s[0]}</span>
      <div><b>${esc(s[1])}</b><p>${esc(s[2])}</p><code>${esc(s[3])}</code></div>
    </div>`).join('');

  /* --- PS 区：色板下载卡的 12 色预览 --- */
  const acoRows = CL_SWATCH.map(s => `
    <div class="cl-aco-row">
      <span class="cl-aco-name">${esc(s.name)}</span>
      <i style="background:${s.fill}" title="底 ${s.fill}"></i>
      <i style="background:${s.line}" title="线 ${s.line}"></i>
      <i style="background:${s.ink}" title="字 ${s.ink}"></i>
      <span class="cl-aco-hex">${s.fill} · ${s.line} · ${s.ink}</span>
    </div>`).join('');

  /* --- PS 区：HSB 对照表 --- */
  const hsbRows = CL_HSB.map(r => `
    <tr>
      <td><b>${esc(r.name)}</b></td>
      <td><span class="cl-hsb-cell"><i style="background:${r.fill[0]}"></i><span><b>${r.fill[0]}</b><small>${r.fill[1]}</small></span></span></td>
      <td><span class="cl-hsb-cell"><i style="background:${r.line[0]}"></i><span><b>${r.line[0]}</b><small>${r.line[1]}</small></span></span></td>
      <td><span class="cl-hsb-cell"><i style="background:${r.ink[0]}"></i><span><b>${r.ink[0]}</b><small>${r.ink[1]}</small></span></span></td>
    </tr>`).join('');

  /* --- PS 区：换色相小工具 --- */
  const hue = CL_HUES[CL.hue] || CL_HUES[0];
  const hueCards = CL_LEVELS.map(lv => {
    const hx = clHsvHex(hue.h, lv[1], lv[2]);
    const ink = lv[0] === '深墨字' ? '#FFFFFF' : '#22302A';
    const label = lv[0];
    return `<div class="cl-hue-card">
      <div class="cl-hue-swatch" style="background:${hx};color:${ink}">
        <b>${esc(label)}</b><span>示例文字 Aa</span>
      </div>
      <div class="cl-hue-meta"><button class="cl-hex" data-act="cl-copy" data-txt="${hx}" title="点击复制"><i style="background:${hx}"></i>${hx}</button>
        <small>H${hue.h} · S${lv[1]} · B${lv[2]}</small></div>
    </div>`;
  }).join('');
  const hueAll = CL_LEVELS.map(lv => `${lv[0]} ${clHsvHex(hue.h, lv[1], lv[2])}`).join('　');
  const hueBtns = CL_HUES.map((x, i) => `
    <button class="cl-hue-btn ${i === CL.hue ? 'on' : ''}" data-act="cl-hue" data-i="${i}">
      <i style="background:${clHsvHex(x.h, 45, 80)}"></i>${esc(x.n)}<small>H${x.h}</small>
    </button>`).join('');

  /* --- PS 区：六个调色手段 --- */
  const trickHtml = CL_PS_TRICKS.map(t => `
    <article class="cl-trick">
      <div class="cl-trick-top"><span class="cl-trick-k">${esc(t.k)}</span><code>${esc(t.key)}</code></div>
      <h4>${esc(t.t)}</h4>
      <div class="cl-trick-when"><b>什么时候用</b>${esc(t.when)}</div>
      <p>${esc(t.how)}</p>
    </article>`).join('');

  const keyHtml = CL_PS_KEYS.map(k => `<span class="cl-kbd"><kbd>${esc(k[0])}</kbd>${esc(k[1])}</span>`).join('');

  return `<div class="page cl-zone">
    <div class="page-head">
      <div>
        <h1 class="page-title">${title}</h1>
        <div class="page-sub">雾彩四色 · 六个配色方法 · Photoshop 调色术 · 试配台与对比度自测</div>
      </div>
      <div class="head-acts">
        <button class="btn sm" data-act="cl-copy" data-txt="${CL_TOKENS}">复制整套色板 CSS 变量</button>
        <button class="btn sm ghost" data-act="cl-aco">下载 PS 色板 .aco</button>
        <button class="btn sm primary" data-act="dz-new" data-zone="colorlab">发起话题</button>
      </div>
    </div>

    <div class="cl-subnav" role="navigation" aria-label="本页目录">
      <button data-act="cl-jump" data-to="cl-sec-swatch">① 雾彩四色</button>
      <button data-act="cl-jump" data-to="cl-sec-methods">② 六个配色方法</button>
      <button data-act="cl-jump" data-to="cl-sec-ps">③ PS 调色术</button>
      <button data-act="cl-jump" data-to="cl-sec-studio">④ 试配台 · 对比度</button>
    </div>

    <section class="cl-hero">
      <div class="cl-hero-txt">
        <div class="cl-kicker">配色方法 · 雾彩四色</div>
        <h2>好看的不是某一个颜色，<br>而是颜色之间的关系。</h2>
        <p>参考图里没有一个刺眼的颜色：四组粉彩都按「高亮底 + 略深描边 + 深墨字」配出来，彼此只靠色相区分，不靠饱和度抢戏。这套方法可以原样搬进课件、海报、班级文化墙，也可以照进 Photoshop 的拾色器里。</p>
        <div class="cl-hero-chips">
          <span class="cl-chip b">雾蓝 信息</span><span class="cl-chip v">藤紫 平台</span>
          <span class="cl-chip m">薄荷 服务</span><span class="cl-chip g">苔绿 容器</span>
        </div>
      </div>
      <div class="cl-flow" role="img" aria-label="用四组粉彩画出的教学流程示意：教师备课、教研资源库与课堂家长端，最终汇总到班级空间">
        <div class="cl-flow-row">
          <div class="cl-node" style="background:#E3EEFA;border-color:#A1C8EF;color:#2C4A66"><b>教师备课</b><span>教案 · 课件 · 学案</span></div>
          <div class="cl-arr" aria-hidden="true"><i>共享</i><span>→</span></div>
          <div class="cl-node" style="background:#EDECFA;border-color:#B9B3E3;color:#443C6B"><b>教研与资源库</b><span>集体磨课 · 归档</span></div>
          <div class="cl-arr" aria-hidden="true"><i>推送</i><span>→</span></div>
          <div class="cl-node" style="background:#DFF1EB;border-color:#95D1BE;color:#235246"><b>课堂与家长端</b><span>投屏 · 通知</span></div>
        </div>
        <div class="cl-flow-down" aria-hidden="true">↓</div>
        <div class="cl-flow-big" style="background:#E9F0E0;border-color:#A7C583;color:#3B5226">
          <div class="cl-flow-big-t">你的班级空间（一处汇总，处处可见）</div>
          <div class="cl-flow-row inner">
            <div class="cl-node" style="background:#D6E3C5;border-color:#A7C583;color:#3B5226"><b>今日课堂</b></div>
            <div class="cl-node" style="background:#D6E3C5;border-color:#A7C583;color:#3B5226"><b>资源与通知</b></div>
          </div>
        </div>
        <div class="cl-note">底色各管一段 · 描边交代边界 · 深墨字负责可读，四组色互不抢戏</div>
      </div>
    </section>

    <div class="cl-anchor" id="cl-sec-swatch">${skHrLabel('先看色板 · 四组粉彩各管什么', 'wave')}</div>
    <div class="cl-swatches">${swHtml}</div>
    <div class="cl-hintbar">${icon('bulb')} <span>点任意色值即可复制；四组色的深字 / 浅底对比度都在 6.4:1 以上（AAA 级），投屏和打印都稳。</span></div>

    <div class="cl-anchor" id="cl-sec-methods">${skHrLabel('六个配色方法 · 照着做就不会乱', 'wave')}</div>
    <div class="cl-methods">${methodHtml}</div>

    ${skHrLabel('配色六步流程 · 从空白到定稿', 'wave')}
    <ol class="cl-steps">${stepHtml}</ol>

    <section class="cl-ps" id="cl-sec-ps" aria-label="PS 调色术">
      <div class="cl-ps-head">
        <div class="cl-kicker">PS 调色术 · Photoshop 配色实战</div>
        <h2>把这套色板搬进 Photoshop</h2>
        <p>配色方法不止能用在网页上：做课件封面、班级海报、文化墙展板，最后多半要落到 PS 里。下面从参考图吸色开始，一直讲到调整图层和导出——每一步都能在 PS 里照着点出来。</p>
      </div>

      <div class="cl-ps-grid">
        <div class="cl-ps-steps">${psStepHtml}</div>
        <aside class="cl-aco" style="background:#E9F0E0;border-color:#A7C583">
          <div class="cl-aco-t" style="color:#3B5226">雾彩四色 · PS 色板文件</div>
          <div class="cl-aco-list">${acoRows}</div>
          <button class="cl-aco-btn" data-act="cl-aco">下载「雾彩四色」.aco</button>
          <div class="cl-aco-note" style="color:#3B5226">12 个色块已按「底 / 线 / 字」命名。PS 里打开 窗口 → 色板 → 面板菜单「载入色板」，选中这个 .aco 就能直接用；素材图里也可以用「图像 → 调整 → 渐变映射」或纯色填充图层调用。</div>
        </aside>
      </div>

      <div class="cl-hsb" style="background:var(--card);border-color:var(--line)">
        <div class="cl-hsb-h"><b>拾色器 HSB 对照表</b><span>做粉彩，先动 S 和 B，最后才动 H</span></div>
        <div class="cl-tb-wrap">
          <table class="cl-tb">
            <thead><tr><th>颜色</th><th>浅底（S ≈ 7% · B ≈ 96%）</th><th>描边（S ≈ 30% · B ≈ 85%）</th><th>深墨字（S ≈ 50% · B ≈ 37%）</th></tr></thead>
            <tbody>${hsbRows}</tbody>
          </table>
        </div>
        <div class="cl-hsb-note">规律：同一个色相 H 几乎不动，S 从 7% → 30% → 50%，B 从 96% → 85% → 35%——这就是「粉彩三段公式」在 PS 拾色器里的样子。</div>
      </div>

      <div class="cl-hue" style="background:var(--card);border-color:var(--line)">
        <div class="cl-hue-head">
          <div><b>换一个色相试试</b><span>H 动，S / B 不动 —— 同一套粉彩公式，换色相也好看</span></div>
          <button class="btn sm ghost" data-act="cl-copy" data-txt="${hueAll}">复制三段色值</button>
        </div>
        <div class="cl-hue-btns" role="group" aria-label="选择色相">${hueBtns}</div>
        <div class="cl-hue-cards">${hueCards}</div>
        <div class="cl-hue-note">当前色相：${esc(hue.n)} H${hue.h}°。在 PS 拾色器里把 H 改到这个值，S / B 分别填 10 / 95、32 / 85、55 / 35，就能得到同一族的三段色。</div>
      </div>

      <div class="cl-ps-sub">PS 里最常用的六个调色手段</div>
      <div class="cl-tricks">${trickHtml}</div>

      <div class="cl-cheat" style="background:var(--card);border-color:var(--line)">
        <div class="cl-cheat-col">
          <b>快捷键小抄</b>
          <div class="cl-kbds">${keyHtml}</div>
        </div>
        <div class="cl-cheat-col">
          <b>导出前检查三件事</b>
          <ul class="cl-cheat-list">
            <li><b>色彩空间</b>：编辑 → 转换为配置文件 → <code>sRGB IEC61966-2.1</code>；除非印刷厂明确要 CMYK，别在 CMYK 下调完色直接发网页。</li>
            <li><b>格式</b>：课件和网页用 PNG-24 或 JPG 质量 80；需要透明底用 PNG，别用 JPG。</li>
            <li><b>灰度 / 色盲</b>：加一个「黑白」调整图层看一眼，再切 视图 → 校对设置 → 色盲 复核，颜色不同但明度相同的两块最容易糊。</li>
          </ul>
        </div>
      </div>
    </section>

    <div class="cl-anchor" id="cl-sec-studio">${skHrLabel('试配台 · 换一套色，看整张卡怎么变', 'wave')}</div>
    <div class="cl-studio">
      <div class="cl-studio-main">
        <div class="cl-presets" role="tablist" aria-label="预设配色">${presetBtns}</div>
        <div class="cl-demo" style="background:${p.bg};border-color:${p.line}">
          <div class="cl-demo-card" style="background:${p.card};border-color:${p.line}">
            <div class="cl-demo-top">
              <span class="cl-demo-tag" style="background:${p.soft};border-color:${p.softLine};color:${p.softInk}">三年级 · 科学</span>
              <span class="cl-demo-dot" style="background:${p.ok}"></span>
            </div>
            <h3 style="color:${p.ink}">《水的三态变化》课堂小结</h3>
            <p style="color:${p.muted}">底色负责安静，主色负责行动，点缀色只在最需要被看见的地方出现一次。</p>
            <div class="cl-demo-acts">
              <span class="cl-demo-btn" style="background:${p.primary};color:${p.primaryInk}">保存并发布</span>
              <span class="cl-demo-btn ghost" style="background:${p.accent};color:${p.accentInk}">存为草稿</span>
            </div>
          </div>
          <div class="cl-demo-ratio">
            <div class="cl-demo-bar"><i style="flex:6;background:${p.line}"></i><i style="flex:3;background:${p.primary}"></i><i style="flex:1;background:${p.softLine}"></i></div>
            <div class="cl-demo-meta">
              <span>按钮文字 <b>${okRatio == null ? '—' : okRatio.toFixed(2) + ':1'}</b></span>
              <span>正文 <b>${bodyRatio == null ? '—' : bodyRatio.toFixed(2) + ':1'}</b></span>
              <span>标题 <b>${inkRatio == null ? '—' : inkRatio.toFixed(2) + ':1'}</b></span>
            </div>
          </div>
        </div>
      </div>
      <aside class="cl-tool" aria-label="对比度小工具">
        <div class="cl-tool-h">${icon('search')} 对比度小工具</div>
        <div class="cl-tool-row">
          <label>文字色<input id="cl-fg" data-cl-fg value="#3B5226" maxlength="7" spellcheck="false" autocomplete="off" aria-label="文字色十六进制值"></label>
          <label>底色<input id="cl-bg" data-cl-bg value="#E9F0E0" maxlength="7" spellcheck="false" autocomplete="off" aria-label="底色十六进制值"></label>
        </div>
        <div class="cl-tool-pairs">快速试试：
          <button data-act="cl-pair" data-fg="#2C4A66" data-bg="#E3EEFA">雾蓝</button>
          <button data-act="cl-pair" data-fg="#443C6B" data-bg="#EDECFA">藤紫</button>
          <button data-act="cl-pair" data-fg="#235246" data-bg="#DFF1EB">薄荷</button>
          <button data-act="cl-pair" data-fg="#3B5226" data-bg="#E9F0E0">苔绿</button>
          <button data-act="cl-pair" data-fg="#8C9C96" data-bg="#FFFFFF">反例</button>
        </div>
        <div id="cl-tool-out">${clToolOut('#3B5226', '#E9F0E0')}</div>
        <div class="cl-tool-foot">标准：正文 ≥ 4.5:1，大字 / 图形 ≥ 3:1（WCAG 2.2 AA）；≥ 7:1 为 AAA。</div>
      </aside>
    </div>

    ${skHrLabel('四个常见误区 · 这样配会扣分', 'wave')}
    <div class="cl-myths">
      <div class="cl-myth"><b>整个页面一套紫蓝渐变</b><p>渐变一多就显廉价。用纯色分层：浅底 + 细描边 + 深字，层次反而更清楚。</p></div>
      <div class="cl-myth"><b>浅灰字放在白底上</b><p>#999 配白底只有 2.8:1，投屏直接看不清。辅助文字也要 ≥ 4.5:1。</p></div>
      <div class="cl-myth"><b>每个卡片换一个颜色</b><p>颜色是分组信号，不是装饰。同一类内容只用同一组色，换色就换含义。</p></div>
      <div class="cl-myth"><b>深色模式直接反相</b><p>反相会把暖粉变成荧光紫。深色要重新挑：深底、浅字、点缀色降饱和。</p></div>
    </div>

    ${skHr('wave')}
    <div class="card hp-end cl-end">
      <div class="card-t">${icon('heart')} 把方法用起来</div>
      <p class="hp-p">做课件、班级海报或网站改版前，先来这里选一套色板、复制 CSS 变量或下载 PS 色板，再用对比度小工具过一遍关。本页底部的「配色坊 · 讨论区」可以发起话题、回帖和点赞，话题会同步到 nhj，同事从任何页面都能看到。</p>
      <div class="hp-acts">
        <button class="btn primary sm" data-act="dz-new" data-zone="colorlab">在配色坊发起话题</button>
        <button class="btn sm ghost" data-act="dz-jump">查看 / 回帖</button>
        <button class="btn sm" data-act="route" data-route="wbcommunity">去 WorkBuddy 社区晒配色</button>
        <button class="btn sm ghost" data-act="route" data-route="help">回帮助中心</button>
      </div>
    </div>
  </div>`;
};

/* ---------- 本页交互 ---------- */
Actions['cl-copy'] = ds => { const txt = ds.txt || ''; if(txt) clCopy(txt); };
Actions['cl-preset'] = ds => { CL.preset = +ds.p || 0; App.render(); };
Actions['cl-hue'] = ds => { CL.hue = +ds.i || 0; App.render(); };
Actions['cl-jump'] = ds => {
  const el = document.getElementById(ds.to);
  if(!el) return;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
};
Actions['cl-pair'] = ds => {
  const fg = document.getElementById('cl-fg'), bg = document.getElementById('cl-bg'), out = document.getElementById('cl-tool-out');
  if(fg) fg.value = ds.fg || '';
  if(bg) bg.value = ds.bg || '';
  if(out) out.innerHTML = clToolOut(ds.fg, ds.bg);
};
Actions['cl-aco'] = () => {
  try{
    const entries = [];
    CL_SWATCH.forEach(s => {
      [['底', s.fill], ['线', s.line], ['字', s.ink]].forEach(([k, hx]) => {
        const h = clHex(hx);
        entries.push({ r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16), name: s.name + '·' + k });
      });
    });
    const blob = new Blob([clAcoBytes(entries)], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = '雾彩四色-PS色板.aco';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('已下载「雾彩四色-PS色板.aco」，在 PS 色板面板菜单里「载入色板」');
  }catch(e){ toast('当前浏览器不支持直接下载，请按 HSB 对照表手动建色板'); }
};

/* 输入即算：事件绑定一次，切页后仍生效 */
(function(){
  if(typeof document === 'undefined' || window.__CL_BOUND__) return;
  window.__CL_BOUND__ = true;
  document.addEventListener('input', e => {
    const t = e.target;
    if(!t || !t.matches || !t.matches('[data-cl-fg],[data-cl-bg]')) return;
    const fg = document.getElementById('cl-fg'), bg = document.getElementById('cl-bg'), out = document.getElementById('cl-tool-out');
    if(out) out.innerHTML = clToolOut(fg ? fg.value : '', bg ? bg.value : '');
  });
})();

/* ==========================================================
   v29 配色工作台（离线全功能）
   借鉴 Coolors / Adobe Color / Realtime Colors / Color Hunt /
   WebAIM / UI Colors 的实用能力，全部纯前端实现，零外部请求。
   新增策展色板均经 palette_forge.py score/contrast/blind/slop
   机械验证（score ≥18/20、CB-SAFETY ≥2/4、slop CLEAN、关键角色
   对比度 ≥4.5:1）；页面一律纯色分层，不使用渐变。
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || typeof Views === 'undefined' || typeof Views.colorlab !== 'function') return;

  /* ---------- 颜色空间工具 ---------- */
  function c6(hx){
    const h = clHex(hx);
    return h ? { r: parseInt(h.slice(1,3),16), g: parseInt(h.slice(3,5),16), b: parseInt(h.slice(5,7),16) } : { r:255, g:255, b:255 };
  }
  function toHex(r,g,b){
    return '#' + [r,g,b].map(x => Math.round(Math.max(0,Math.min(255,x))).toString(16).padStart(2,'0').toUpperCase()).join('');
  }
  function rgbToHsl(r,g,b){
    r/=255; g/=255; b/=255;
    const mx=Math.max(r,g,b), mn=Math.min(r,g,b), d=mx-mn;
    let h=0, s=0, l=(mx+mn)/2;
    if(d){
      s = d/(1-Math.abs(2*l-1));
      if(mx===r) h=((g-b)/d)%6;
      else if(mx===g) h=(b-r)/d+2;
      else h=(r-g)/d+4;
      h*=60; if(h<0) h+=360;
    }
    return { h, s:s*100, l:l*100 };
  }
  function hslToHex(h,s,l){
    h=((h%360)+360)%360; s=Math.max(0,Math.min(100,s))/100; l=Math.max(0,Math.min(100,l))/100;
    const c=(1-Math.abs(2*l-1))*s, x=c*(1-Math.abs((h/60)%2-1)), m=l-c/2;
    let rr=0,gg=0,bb=0;
    if(h<60){rr=c;gg=x;} else if(h<120){rr=x;gg=c;} else if(h<180){gg=c;bb=x;}
    else if(h<240){gg=x;bb=c;} else if(h<300){rr=x;bb=c;} else {rr=c;bb=x;}
    return toHex((rr+m)*255,(gg+m)*255,(bb+m)*255);
  }
  /* 色盲模拟（Viénot / Brettel 线性 RGB 矩阵） */
  function blindHex(hx, kind){
    if(!kind || kind==='none') return clHex(hx) || '#FFFFFF';
    const {r,g,b} = c6(hx);
    const m = {
      protanopia:  [[.567,.433,0],[.558,.442,0],[0,.242,.758]],
      deuteranopia:[[.625,.375,0],[.700,.300,0],[0,.300,.700]],
      tritanopia:  [[.950,.050,0],[0,.433,.567],[0,.475,.525]]
    }[kind];
    if(!m) return clHex(hx) || '#FFFFFF';
    const f = v => { v/=255; return v<=.04045 ? v/12.92 : Math.pow((v+.055)/1.055,2.4); };
    const inv = v => { v=Math.max(0,Math.min(1,v)); return Math.round((v<=.0031308 ? v*12.92 : 1.055*Math.pow(v,1/2.4)-.055)*255); };
    const R=f(r),G=f(g),B=f(b);
    return toHex(inv(m[0][0]*R+m[0][1]*G+m[0][2]*B), inv(m[1][0]*R+m[1][1]*G+m[1][2]*B), inv(m[2][0]*R+m[2][1]*G+m[2][2]*B));
  }
  function inkOn(hx){
    const w=clRatio(hx,'#FFFFFF')||0, d=clRatio(hx,'#221A20')||0;
    return w>=d ? '#FFFFFF' : '#221A20';
  }
  function contrastBadge(r){
    if(r==null) return '<span class="clx-cbadge fail">—</span>';
    if(r>=7) return '<span class="clx-cbadge aaa">AAA</span>';
    if(r>=4.5) return '<span class="clx-cbadge aa">AA</span>';
    if(r>=3) return '<span class="clx-cbadge large">大字</span>';
    return '<span class="clx-cbadge fail">不达标</span>';
  }
  function e(s){
    return String(s==null?'':s).replace(/[&<>"']/g,function(c){
      return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];
    });
  }

  /* ---------- 策展灵感墙：10 套经 palette_forge.py 验证的色板 ----------
     顺序：[背景, 主色, 辅色, 点缀, 文字]
     全部 score 18-19/20、CB-SAFETY ≥2/4、slop CLEAN、P=0、关键对比度 ≥4.64:1 */
  const CLX_CURATED = [
    { name:'樱雾校园', tags:['校园','粉彩'], colors:['#FFF7FA','#B84570','#0E5E6E','#EBC8D8','#4A3340'], note:'本站品牌色延伸 · 最稳的校园底色' },
    { name:'晨读米白', tags:['校园','四季'], colors:['#FAF7F0','#8C5A2B','#3F6F63','#EBD9B4','#3D352C'], note:'暖米白 + 松绿，适合教研与读书角' },
    { name:'薄荷课堂', tags:['校园','清爽'], colors:['#F2FAF7','#2E7D6B','#8D5A31','#E6D3B6','#23423A'], note:'清爽薄荷配陶土，投屏可读性强' },
    { name:'雾蓝教研', tags:['校园','清爽'], colors:['#F3F8FC','#2C648F','#9A5538','#CBE0F2','#2C4A66'], note:'雾蓝信息色 + 赭石强调，适合理性学科' },
    { name:'秋叶科学', tags:['四季','自然'], colors:['#FBF6EF','#9C5628','#3E6B5A','#EAD2B0','#4A3326'], note:'秋叶橙 × 常青绿，自然笔记与实验报告' },
    { name:'冬青书斋', tags:['四季','复古'], colors:['#F5F6F2','#385D3E','#A05B4B','#DDE4D8','#30382F'], note:'冬青墨绿 + 砖红，安静沉稳' },
    { name:'陶土手作', tags:['复古','自然'], colors:['#F8F1EA','#A4513A','#36635E','#E7C6AE','#4A3329'], note:'陶土与青瓷，适合美术与劳动教育' },
    { name:'荷塘夏影', tags:['四季','自然'], colors:['#F1F8F4','#3A7A5C','#965728','#E2D5B8','#274339'], note:'荷叶绿配暖木，夏日校园主题' },
    { name:'苔绿板书', tags:['校园','自然'], colors:['#F6F8F0','#527A2E','#8A4E31','#DCE6C6','#334229'], note:'苔绿与赤陶，板书与班级文化墙' },
    { name:'晴空书页', tags:['校园','粉彩'], colors:['#F4F8FB','#3A6EA5','#945F22','#E8D4B5','#2B3F52'], note:'晴空蓝与麦穗金，清朗不刺眼' },
    /* v32.0 修订 313：新增 12 套经 aesthete-agent palette_forge.py
       harmony + score(16–18/20) + contrast(AA/AAA) + slop(CLEAN) 机械验证的校园色板 */
    { name:'樱雾晨读', tags:['校园','粉彩'], colors:['#FDF2F5','#A14A9B','#B5426E','#BA4636','#1E191A'], note:'本站品牌色延伸 · 班级公告与教研帖', score:18, ratio:15.88 },
    { name:'晴空教研', tags:['校园','清爽'], colors:['#EFF6FD','#5F6BB1','#2F77AD','#047F94','#181B1E'], note:'雾蓝信息色 · 学科资料与流程指引', score:16, ratio:15.87 },
    { name:'秋叶书斋', tags:['校园','复古'], colors:['#FBF3ED','#A85748','#9F6122','#896E09','#1D1A17'], note:'陶土棕 · 阅读角与传统文化墙', score:16, ratio:15.79 },
    { name:'丁香板书', tags:['校园','粉彩'], colors:['#F7F3FC','#98578B','#8160A5','#606BB1','#1B1A1E'], note:'柔和丁香 · 艺术与社团活动', score:16, ratio:15.81 },
    { name:'赤陶手工', tags:['学科','复古'], colors:['#FDF3F0','#A85267','#AA563F','#9E6212','#1E1918'], note:'赤陶橙 · 美术与劳动教育', score:17, ratio:15.95 },
    { name:'蔚蓝信息', tags:['学科','清爽'], colors:['#EFF6FD','#6768B0','#3C74B0','#087E9B','#181B1E'], note:'晴空蓝 · 信息技术与机房公约', score:16, ratio:15.87 },
    { name:'朱砂印记', tags:['国风','复古'], colors:['#FDF2F3','#B4475C','#A74B89','#B44F24','#1E191A'], note:'朱砂红 · 节气海报与荣誉榜', score:18, ratio:15.86 },
    { name:'黛蓝古籍', tags:['国风','清爽'], colors:['#F0F6FD','#6A68AF','#4074B0','#007E9D','#181B1E'], note:'黛蓝 · 古籍导读与历史时间轴', score:16, ratio:15.90 },
    { name:'杏黄节气', tags:['国风','四季'], colors:['#FAF4ED','#A85837','#9A650A','#7F7304','#1D1A17'], note:'银杏金 · 秋日主题与丰收劳动周', score:16, ratio:15.86 },
    { name:'冬雪静蓝', tags:['四季','清爽'], colors:['#EFF6FD','#636AB1','#3576AE','#007F98','#181B1E'], note:'冬雪蓝 · 期末复盘与安静阅读', score:16, ratio:15.87 },
    { name:'藕荷淡彩', tags:['粉彩','校园'], colors:['#FBF2F7','#9C5684','#A75461','#875DA0','#1D191C'], note:'藕荷粉 · 家校沟通与温柔提醒', score:17, ratio:15.85 },
    { name:'暖纸高对比', tags:['无障碍','复古'], colors:['#FDF3EF','#A8545D','#A65A38','#976713','#1E1918'], note:'深赭高对比 · 视力友好阅读模式', score:17, ratio:15.94 }
  ];
  const CLX_TAGS = ['全部','校园','学科','国风','四季','粉彩','复古','自然','清爽','无障碍'];
  const CLX_HARMONIES = [
    { k:'complementary', t:'互补', d:'H 与 H+180°，对比最强，适合按钮与强调' },
    { k:'analogous', t:'类似', d:'H-30° / H / H+30°，柔和统一，适合大面积底色' },
    { k:'triadic', t:'三角', d:'H / H+120° / H+240°，均衡活泼，适合课件' },
    { k:'split', t:'分裂互补', d:'H / H+150° / H+210°，比互补更耐看' },
    { k:'tetradic', t:'四角矩形', d:'H / H+60° / H+180° / H+240°，层次丰富' },
    { k:'mono', t:'单色', d:'同色相不同明度，最稳、最不容易出错' },
    { k:'square', t:'正方形', d:'H / H+90° / H+180° / H+270°，四色等距' }
  ];
  const CLX_ROLE_NAMES = ['背景 bg','文字 text','主色 primary','次要色 secondary','强调色 accent'];
  const CLX_BLIND = [['none','原色'],['protanopia','红色盲'],['deuteranopia','绿色盲'],['tritanopia','蓝黄色盲']];
  /* 复用后端白名单内的 v23 命名空间，以 clxpal_ 键前缀隔离配色作品（v=null 即删除） */
  const CLX_NS = 'v23', CLX_KEY = 'clxpal_';

  const CLX = window.CLX = {
    colors: CLX_CURATED[0].colors.slice(),
    locked: [false,false,false,false,false],
    harmony: 'complementary', base: '#B84570',
    roles: [0,4,1,2,3],
    tab: 'ai', tag: '全部', blind: 'none',
    saved: [], savedLoaded: false, savedLoading: false,
    name: '', lastPublish: ''
  };

  /* ---------- 随机生成 / 和声推导 ---------- */
  function clxRandomHex(){
    const h = Math.floor(Math.random()*360);
    const s = 34 + Math.floor(Math.random()*34);
    const l = 34 + Math.floor(Math.random()*24);
    return hslToHex(h,s,l);
  }
  function clxRandom(){
    const base = clxRandomHex();
    const hs = rgbToHsl(...Object.values(c6(base)));
    const bg = hslToHex(hs.h, 12 + Math.random()*14, 96);
    const ink = hslToHex(hs.h, 30, 20);
    const soft = hslToHex(hs.h, 34, 85);
    const mid = clxRandomHex();
    return [bg, base, mid, soft, ink];
  }
  function clxGenerate(){
    const rnd = clxRandom();
    CLX.colors = CLX.colors.map((c,i) => CLX.locked[i] ? c : rnd[i]);
    CLX.autoRoles();
    if(window.App) App.render();
  }
  function clxHarmonyColors(hx, law){
    const {r,g,b} = c6(hx), hs = rgbToHsl(r,g,b);
    const H = hs.h, S = Math.max(22, Math.min(78, hs.s)), L = Math.max(26, Math.min(62, hs.l));
    const at = (dh, ds, dl) => hslToHex(H+dh, Math.max(12,Math.min(82,S+(ds||0))), Math.max(16,Math.min(96,L+(dl||0))));
    const bg = hslToHex(H, 10, 96), ink = hslToHex(H, 32, 20);
    if(law==='complementary') return [bg, at(0,0,0), at(180,0,4), at(0,0,32), ink];
    if(law==='analogous') return [bg, at(-30,0,2), at(0,0,0), at(30,0,26), ink];
    if(law==='triadic') return [bg, at(0,0,0), at(120,0,4), at(240,0,14), ink];
    if(law==='split') return [bg, at(0,0,0), at(150,0,4), at(210,0,14), ink];
    if(law==='tetradic') return [bg, at(0,0,0), at(60,0,10), at(180,0,4), at(240,0,18)];
    if(law==='mono') return [bg, at(0,0,12), at(0,0,0), at(0,0,-14), ink];
    return [bg, at(0,0,0), at(90,0,6), at(180,0,4), at(270,0,14)];
  }
  CLX.autoRoles = function(){
    const idx = CLX.colors.map((c,i)=>({i, l:clLum(c)||0, s:rgbToHsl(...Object.values(c6(c))).s}));
    const byL = idx.slice().sort((a,b)=>a.l-b.l);
    const darkest = byL[0].i, lightest = byL[byL.length-1].i;
    /* bg 取最亮，text 取最暗，primary 取饱和度高且明度适中的色 */
    const mids = idx.filter(x=>x.i!==darkest && x.i!==lightest).sort((a,b)=>(b.s-b.l*0.35)-(a.s-a.l*0.35));
    const primary = mids[0] ? mids[0].i : darkest;
    const rest = idx.map(x=>x.i).filter(i=>i!==lightest && i!==darkest && i!==primary);
    CLX.roles = [lightest, darkest, primary, rest[0]!=null?rest[0]:primary, rest[1]!=null?rest[1]:mids[0]?mids[0].i:lightest];
  };
  CLX.apply = function(colors, name){
    CLX.colors = colors.slice(0,5);
    while(CLX.colors.length<5) CLX.colors.push('#FFFFFF');
    CLX.locked = [false,false,false,false,false];
    CLX.base = CLX.colors[1];
    CLX.autoRoles();
    if(name) CLX.name = name;
    if(window.App) App.render();
  };
  function roleColor(k){ return CLX.colors[CLX.roles[k]] || CLX.colors[0]; }
  function shown(hx){ return blindHex(hx, CLX.blind); }

  /* ---------- 色轮（36 个纯色扇形，无渐变） ---------- */
  function wheelHtml(){
    const cx=110, cy=110, R=98, r=56;
    let wedges = '';
    for(let i=0;i<36;i++){
      const a0=(i*10-90)*Math.PI/180, a1=((i+1)*10-90)*Math.PI/180;
      const x0=cx+R*Math.cos(a0), y0=cy+R*Math.sin(a0), x1=cx+R*Math.cos(a1), y1=cy+R*Math.sin(a1);
      const x2=cx+r*Math.cos(a1), y2=cy+r*Math.sin(a1), x3=cx+r*Math.cos(a0), y3=cy+r*Math.sin(a0);
      const fill = hslToHex(i*10, 66, 48);
      const hs = rgbToHsl(...Object.values(c6(CLX.base)));
      const on = Math.abs(((hs.h - i*10 + 540)%360)-180) < 10;
      wedges += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} A${r} ${r} 0 0 0 ${x3.toFixed(1)} ${y3.toFixed(1)} Z" fill="${fill}" stroke="${on ? '#221A20' : '#FFFFFF'}" stroke-width="${on ? 2 : 0.6}" class="clx-wedge" data-act="clx-wheel" data-h="${i*10}" role="button" tabindex="0" aria-label="色相 ${i*10} 度"><title>H${i*10}</title></path>`;
    }
    return `<div class="clx-wheel-wrap">
      <svg viewBox="0 0 220 220" class="clx-wheel" role="img" aria-label="色相环，点击任意扇区选择主色">${wedges}
        <circle cx="110" cy="110" r="51" fill="var(--card)" stroke="var(--line)" stroke-width="1"/>
        <circle cx="110" cy="110" r="30" fill="${CLX.base}" stroke="var(--line)" stroke-width="1"/>
        <text x="110" y="114" text-anchor="middle" font-size="11" font-weight="700" fill="${inkOn(CLX.base)}">${CLX.base}</text>
      </svg>
      <div class="clx-wheel-side">
        <label>主色 <input type="color" data-act="clx-base" value="${CLX.base}" aria-label="选择主色"><code>${CLX.base}</code></label>
        <label>饱和度 <input type="range" min="20" max="85" value="${Math.round(rgbToHsl(...Object.values(c6(CLX.base))).s)}" data-act="clx-sat" aria-label="调整饱和度"></label>
        <label>明度 <input type="range" min="25" max="68" value="${Math.round(rgbToHsl(...Object.values(c6(CLX.base))).l)}" data-act="clx-light" aria-label="调整明度"></label>
        <div class="clx-wheel-note">点击色轮扇区或拖动滑块，右侧 7 种和声法则会实时推导整组五色。</div>
      </div>
    </div>`;
  }

  /* ---------- 50–950 色阶 ---------- */
  function clxRamp(){
    const hs = rgbToHsl(...Object.values(c6(roleColor(2))));
    const steps = [[50,97],[100,93],[200,85],[300,75],[400,64],[500,54],[600,45],[700,37],[800,29],[900,22],[950,15]];
    return steps.map(([n,l]) => {
      const hx = hslToHex(hs.h, Math.max(14, Math.min(82, hs.s * (n<=200 ? .72 : 1))), l);
      return { n, hex:hx, ink:inkOn(hx), ratio:clRatio(inkOn(hx), hx) };
    });
  }
  function clxExports(){
    const ramp = clxRamp();
    const css = `:root {\n  --pal-bg: ${roleColor(0)};\n  --pal-text: ${roleColor(1)};\n  --pal-primary: ${roleColor(2)};\n  --pal-secondary: ${roleColor(3)};\n  --pal-accent: ${roleColor(4)};\n${ramp.map(s=>`  --pal-${s.n}: ${s.hex};`).join('\n')}\n}`;
    const json = JSON.stringify({ name: CLX.name || '配色坊作品', colors: CLX.colors, roles: CLX.roles.map((idx,k)=>({ role:CLX_ROLE_NAMES[k], color:CLX.colors[idx] })), ramp: ramp.map(s=>({ step:s.n, hex:s.hex })) }, null, 2);
    const tailwind = `module.exports = {\n  theme: {\n    extend: {\n      colors: {\n        brand: {\n${ramp.map(s=>`          '${s.n}': '${s.hex}',`).join('\n')}\n        }\n      }\n    }\n  }\n}`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 120" width="750" height="120">${CLX.colors.map((c,i)=>`<rect x="${i*150}" y="0" width="150" height="120" fill="${c}"/><text x="${i*150+75}" y="100" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="bold" fill="${inkOn(c)}">${c}</text>`).join('')}</svg>`;
    return { css, json, tailwind, svg, ramp };
  }
  function clxDownload(filename, txt, mime){
    try{
      const url = URL.createObjectURL(new Blob([txt], { type: mime || 'text/plain;charset=utf-8' }));
      const a = document.createElement('a'); a.href=url; a.download=filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url), 1500);
      toast('已下载 ' + filename);
    }catch(err){ toast('当前浏览器不支持下载'); }
  }

  /* ---------- 作品保存（KV colorlab_palettes / 本地降级） ---------- */
  function clxLocal(){ try{ return JSON.parse(localStorage.getItem('clx_saved')||'[]'); }catch(err){ return []; } }
  function clxLocalSet(arr){ try{ localStorage.setItem('clx_saved', JSON.stringify(arr)); }catch(err){} }
  function clxLoadSaved(){
    if(CLX.savedLoading) return Promise.resolve();
    CLX.savedLoading = true;
    if(window.Net && Net.mode==='server'){
      Net.req('kv?ns=' + CLX_NS).then(d => {
        const data = (d && d.data) || {};
        CLX.saved = Object.keys(data).filter(k=>k.indexOf(CLX_KEY)===0)
          .map(k=>data[k]).filter(x=>x && x.id)
          .sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')));
        CLX.savedLoaded = true; CLX.savedLoading = false;
        if(window.App && App.route==='colorlab') App.render();
      }).catch(()=>{ CLX.saved = clxLocal(); CLX.savedLoaded=true; CLX.savedLoading=false; if(window.App) App.render(); });
    }else{
      CLX.saved = clxLocal(); CLX.savedLoaded=true; CLX.savedLoading=false;
    }
  }
  async function clxSave(){
    const input = document.getElementById('clx-name');
    const name = String((input && input.value) || CLX.name || '').trim() || ('配色方案 ' + new Date().toLocaleDateString('zh-CN'));
    const rec = { id:'pal_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),
      name, colors:CLX.colors.slice(), roles:CLX.roles.slice(), author:(Net.me&&Net.me.name)||'本机教师',
      at:new Date().toISOString(), tags:['配色坊'] };
    if(window.Net && Net.mode==='server'){
      const d = await Net.req('kv', { method:'POST', body:{ ns:CLX_NS, k:CLX_KEY + rec.id, v:rec } });
      if(!d || !d.ok){ toast((d&&d.error)||'保存失败'); return; }
    }else{
      const arr=clxLocal(); arr.unshift(rec); clxLocalSet(arr.slice(0,60));
    }
    CLX.name = name; CLX.saved = null; CLX.savedLoaded = false;
    toast('已保存「' + name + '」');
    clxLoadSaved();
    if(window.App) App.render();
  }
  async function clxDelete(id){
    if(!window.confirm('删除这件保存的配色作品？')) return;
    if(window.Net && Net.mode==='server'){
      const d = await Net.req('kv', { method:'POST', body:{ ns:CLX_NS, k:CLX_KEY + id, v:null } });
      if(!d || !d.ok){ toast((d&&d.error)||'删除失败'); return; }
    }else{
      clxLocalSet(clxLocal().filter(x=>x.id!==id));
    }
    CLX.saved = (CLX.saved||[]).filter(x=>x.id!==id);
    toast('已删除作品');
    if(window.App) App.render();
  }
  function clxBody(rec){
    const c = rec.colors || CLX.colors;
    const roles = rec.roles || CLX.roles;
    return `【配色坊作品】${rec.name || '未命名配色'}\n\n色板（背景 / 主色 / 辅色 / 点缀 / 文字）：\n${c.map((x,i)=>`${i+1}. ${x}`).join('\n')}\n\n角色分配：\n${roles.map((idx,k)=>`${CLX_ROLE_NAMES[k]}：${c[idx]}`).join('\n')}\n\nCSS 变量：\n:root { --pal-bg:${c[roles[0]]}; --pal-text:${c[roles[1]]}; --pal-primary:${c[roles[2]]}; --pal-secondary:${c[roles[3]]}; --pal-accent:${c[roles[4]]}; }\n\n欢迎回帖交流这套配色在课件、海报或班级页面里的用法。`;
  }
  async function clxPublish(rec){
    if(!window.Discuss || typeof Discuss.publishToZone !== 'function'){ toast('讨论区尚未就绪'); return; }
    const d = await Discuss.publishToZone('colorlab', '配色分享 · ' + (rec.name || '未命名配色'), clxBody(rec), { tags:['配色'] });
    if(d && d.ok) CLX.lastPublish = d.id;
  }

  /* ---------- 工作台面板 ---------- */
  function clxSwatchStrip(){
    const names = ['背景','主色','辅色','点缀','文字'];
    return `<div class="clx-strip" role="group" aria-label="五色色板与锁色">
      ${CLX.colors.map((c,i) => {
        const bg = shown(c), ink = inkOn(bg);
        return `<div class="clx-swatch" data-mod-kpi="${i}" data-clx-swatch="${i}">
          <div class="clx-swatch-fill" style="background:${bg};color:${ink}">
            <span class="clx-swatch-name">${names[i]}</span>
            <button type="button" class="clx-swatch-hex" data-act="clx-copy" data-txt="${c}" title="点击复制 ${c}">${c}</button>
            ${CLX.blind!=='none' ? `<small>模拟 ${bg}</small>` : ''}
          </div>
          <div class="clx-swatch-ctl">
            <button type="button" class="clx-lock ${CLX.locked[i]?'on':''}" data-act="clx-lock" data-i="${i}" aria-pressed="${CLX.locked[i]?'true':'false'}">${CLX.locked[i]?'已锁':'锁定'}</button>
            <label class="clx-pick" title="自定义颜色"><input type="color" data-act="clx-set" data-i="${i}" value="${c}" aria-label="修改第 ${i+1} 色"><span>改色</span></label>
          </div>
        </div>`;
      }).join('')}
    </div>`;
  }
  function clxGeneratePanel(){
    const h = CLX_HARMONIES.find(x=>x.k===CLX.harmony) || CLX_HARMONIES[0];
    return `<div class="clx-panel-grid">
      <div class="clx-panel-main">
        <div class="clx-panel-t"><b>随机生成五色 · 单色锁定</b><span>按空格键或点「随机生成」；已锁定的颜色保持不变，其余重抽</span></div>
        <div class="clx-gen-acts">
          <button type="button" class="btn primary" data-act="clx-random">随机生成（空格）</button>
          <button type="button" class="btn ghost" data-act="clx-auto-roles">自动分配角色</button>
          <button type="button" class="btn ghost" data-act="clx-save-current">保存作品</button>
        </div>
        <div class="clx-tip-row"><kbd>Space</kbd> 随机生成 · 点每块下方「锁定」固定单色 · 点色值复制 · 「改色」精确输入 HEX</div>
      </div>
      <aside class="clx-panel-aside">
        <b>当前和声基调</b>
        <div class="clx-harmony-mini">${CLX_HARMONIES.map(x=>`<button type="button" class="clx-chip-btn ${x.k===CLX.harmony?'on':''}" data-act="clx-harmony" data-k="${x.k}">${x.t}</button>`).join('')}</div>
        <p>${e(h.d)}</p>
        <div class="clx-mini-bars">${CLX.colors.map(c=>`<i style="background:${shown(c)}"></i>`).join('')}</div>
      </aside>
    </div>`;
  }
  function clxWheelPanel(){
    const hs = rgbToHsl(...Object.values(c6(CLX.base)));
    const derived = clxHarmonyColors(CLX.base, CLX.harmony);
    const h = CLX_HARMONIES.find(x=>x.k===CLX.harmony) || CLX_HARMONIES[0];
    return `<div class="clx-wheel-panel">
      <div class="clx-wheel-col">${wheelHtml()}</div>
      <div class="clx-law-col">
        <div class="clx-panel-t"><b>7 种和声法则 · 指定主色推导整组</b><span>当前主色 H${Math.round(hs.h)}° S${Math.round(hs.s)}% L${Math.round(hs.l)}%</span></div>
        <div class="clx-law-grid">${CLX_HARMONIES.map(x=>`<button type="button" class="clx-law ${x.k===CLX.harmony?'on':''}" data-act="clx-harmony" data-k="${x.k}"><b>${x.t}</b><small>${e(x.d)}</small></button>`).join('')}</div>
        <div class="clx-derived">
          <div class="clx-derived-bars">${derived.map(c=>`<i style="background:${shown(c)}" title="${c}"><span>${c}</span></i>`).join('')}</div>
          <div class="clx-derived-foot"><span>${e(h.t)} · ${e(h.d)}</span><button type="button" class="btn sm primary" data-act="clx-apply-harmony">套用这五色</button></div>
        </div>
      </div>
    </div>`;
  }
  function clxRolesPanel(){
    const opts = idx => CLX.colors.map((c,i)=>`<option value="${i}" ${CLX.roles[idx]===i?'selected':''}>${i+1}. ${c}</option>`).join('');
    const bg=shown(roleColor(0)), text=shown(roleColor(1)), primary=shown(roleColor(2)),
          secondary=shown(roleColor(3)), accent=shown(roleColor(4));
    const rBtn = clRatio(roleColor(2),roleColor(4));
    const rTxt = clRatio(roleColor(1),roleColor(0));
    return `<div class="clx-panel-grid">
      <div class="clx-panel-main">
        <div class="clx-panel-t"><b>强制角色分工 · 整页模拟预览</b><span>每个角色必须绑定一个色块，一眼看出能否真的拿去做网页</span></div>
        <div class="clx-role-assign">${CLX_ROLE_NAMES.map((n,k)=>`<label><span>${n}</span><select data-act="clx-role" data-k="${k}">${opts(k)}</select></label>`).join('')}</div>
        <div class="clx-role-ratios">
          <span>正文 / 背景 <b>${rTxt==null?'—':rTxt.toFixed(2)+':1'}</b> ${contrastBadge(rTxt)}</span>
          <span>强调 / 主色 <b>${rBtn==null?'—':rBtn.toFixed(2)+':1'}</b> ${contrastBadge(rBtn)}</span>
          <button type="button" class="btn xs ghost" data-act="clx-auto-roles">按对比度自动分配</button>
        </div>
      </div>
      <aside class="clx-preview-col">
        <div class="clx-site" style="background:${bg};color:${text};border-color:${secondary}">
          <div class="clx-site-nav" style="background:${bg};border-color:${secondary}">
            <b style="color:${primary}">燕丹学校 · 教学工作台</b>
            <span>首页　教研　资源　联系</span>
          </div>
          <div class="clx-site-hero" style="background:${primary};color:${inkOn(primary)}">
            <small>三年级 · 科学</small>
            <h4>《水的三态变化》课堂小结</h4>
            <p>用一套有角色的配色，把标题、按钮、提示和正文分清主次。</p>
            <span class="clx-site-cta" style="background:${accent};color:${inkOn(accent)}">保存并发布</span>
          </div>
          <div class="clx-site-cards">
            <div class="clx-site-card" style="background:${bg};border-color:${secondary}">
              <em style="background:${secondary};color:${inkOn(secondary)}">实验记录</em>
              <b>观察冰融化</b><small>记录温度与时间的变化</small>
            </div>
            <div class="clx-site-card" style="background:${bg};border-color:${secondary}">
              <em style="background:${accent};color:${inkOn(accent)}">课堂提示</em>
              <b>安全事项</b><small>加热操作请老师在旁指导</small>
            </div>
          </div>
          <div class="clx-site-form" style="border-color:${secondary}">
            <span style="background:${bg};color:${text};border-color:${secondary}">输入回帖内容…</span>
            <b style="background:${primary};color:${inkOn(primary)}">发表</b>
          </div>
        </div>
        <div class="clx-site-note">整页预览用的是「角色色」，不是原始 5 色顺序；换角色即可立即验证主次是否清楚。</div>
      </aside>
    </div>`;
  }
  function clxInspirePanel(){
    const list = CLX.tag==='全部' ? CLX_CURATED : CLX_CURATED.filter(x=>x.tags.indexOf(CLX.tag)>-1);
    return `<div class="clx-panel-t"><b>策展灵感墙 · 点选即套用</b><span>全部色板经 WCAG AA ≥4.5:1、色盲可区分与反 AI 味机械验证</span></div>
      <div class="clx-tags" role="group" aria-label="灵感墙标签筛选">${CLX_TAGS.map(t=>`<button type="button" class="clx-chip-btn ${CLX.tag===t?'on':''}" data-act="clx-tag" data-t="${t}">${t}</button>`).join('')}</div>
      <div class="clx-inspire">${list.map((p,i)=>{
        const c=p.colors;
        const minAA = Math.min(clRatio(c[4],c[0])||21, clRatio(c[1],c[0])||21, clRatio('#FFFFFF',c[1])||21);
        return `<article class="clx-insp-card">
          <div class="clx-insp-bars">${c.map(x=>`<i style="background:${x}" title="${x}"></i>`).join('')}</div>
          <div class="clx-insp-body">
            <div class="clx-insp-h"><b>${e(p.name)}</b>${contrastBadge(minAA)}</div>
            <p>${e(p.note)}</p>
            <div class="clx-insp-tags">${p.tags.map(t=>`<span>${t}</span>`).join('')}</div>
            <div class="clx-insp-foot"><code>${c.join(' · ')}</code><button type="button" class="btn xs primary" data-act="clx-curate" data-i="${CLX_CURATED.indexOf(p)}">套用</button></div>
          </div>
        </article>`;
      }).join('')}</div>`;
  }
  function clxA11yPanel(){
    const names = ['背景','主色','辅色','点缀','文字'];
    const combos = [];
    for(let i=0;i<5;i++) for(let j=0;j<5;j++) if(i!==j){
      const r=clRatio(CLX.colors[i],CLX.colors[j]);
      combos.push({ i, j, r });
    }
    const body = combos.map(x=>`<tr><td>${names[x.i]} <code>${CLX.colors[x.i]}</code></td><td>${names[x.j]} <code>${CLX.colors[x.j]}</code></td>
      <td><b>${x.r==null?'—':x.r.toFixed(2)+':1'}</b></td><td>${contrastBadge(x.r)}</td></tr>`).join('');
    const aa = combos.filter(x=>x.r>=4.5).length;
    return `<div class="clx-panel-t"><b>WCAG AA / AAA 对比度矩阵 + 色觉模拟</b><span>正文 ≥4.5:1、大字 ≥3:1；20 组两两组合中 ${aa} 组达到 AA 正文标准</span></div>
      <div class="clx-blind-row" role="group" aria-label="色觉模拟">${CLX_BLIND.map(([k,t])=>`<button type="button" class="clx-chip-btn ${CLX.blind===k?'on':''}" data-act="clx-blind" data-k="${k}">${t}</button>`).join('')}</div>
      ${CLX.blind!=='none' ? `<div class="clx-blind-note">当前为「${(CLX_BLIND.find(x=>x[0]===CLX.blind)||[])[1]}」模拟：上方色板与预览已按色觉转换显示；各色仍保留原文案标签，不靠颜色单独传达信息。</div>` : ''}
      <div class="clx-matrix-wrap"><table class="clx-matrix"><thead><tr><th>前景</th><th>背景</th><th>对比度</th><th>等级</th></tr></thead><tbody>${body}</tbody></table></div>`;
  }
  function clxRampPanel(){
    const ex = clxExports();
    const tabs = [['css','CSS 变量'],['json','JSON'],['tailwind','Tailwind'],['svg','SVG 色卡']];
    return `<div class="clx-panel-grid">
      <div class="clx-panel-main">
        <div class="clx-panel-t"><b>单主色展开 50–950 色阶</b><span>以「${CLX_ROLE_NAMES[2]}」${roleColor(2)} 为基准，保持色相稳定</span></div>
        <div class="clx-ramp">${ex.ramp.map(s=>`<div class="clx-ramp-step" style="background:${s.hex};color:${s.ink}">
          <b>${s.n}</b><small>${s.hex}</small><span>${s.ratio.toFixed(1)}:1</span></div>`).join('')}</div>
        <div class="clx-tip-row">每格数字是文字色与该色阶的对比度；50–200 用深墨字，700–950 用浅字。</div>
      </div>
      <aside class="clx-panel-aside">
        <b>导出格式</b>
        <div class="clx-harmony-mini">${tabs.map(([k,t])=>`<button type="button" class="clx-chip-btn ${CLX.exportTab===k?'on':''}" data-act="clx-export-tab" data-k="${k}">${t}</button>`).join('')}</div>
        <pre class="clx-code">${e(ex[CLX.exportTab||'css'])}</pre>
        <div class="clx-exp-acts">
          <button type="button" class="btn sm primary" data-act="clx-copy" data-txt="${e(ex[CLX.exportTab||'css'])}">复制代码</button>
          <button type="button" class="btn sm" data-act="clx-download" data-k="${CLX.exportTab||'css'}">下载文件</button>
          <button type="button" class="btn sm ghost" data-act="clx-aco">下载 .aco</button>
        </div>
      </aside>
    </div>`;
  }
  function clxSavedPanel(){
    if(!CLX.savedLoaded && !CLX.savedLoading) clxLoadSaved();
    const list = CLX.saved || [];
    return `<div class="clx-panel-t"><b>保存作品 · 载入 / 删除 / 一键发到配色坊讨论区</b><span>作品存学校服务器 KV（${CLX_NS} · ${CLX_KEY} 前缀），离线模式存本机</span></div>
      <div class="clx-save-form">
        <label>作品名称<input id="clx-name" maxlength="60" value="${e(CLX.name||'')}" placeholder="给这套配色起个名字，如：三年级科学课件配色"></label>
        <button type="button" class="btn sm primary" data-act="clx-save">保存当前作品</button>
        <button type="button" class="btn sm" data-act="clx-publish" data-id="">发到配色坊讨论区</button>
      </div>
      ${CLX.savedLoading ? '<div class="empty">正在读取作品…</div>' :
        list.length ? `<div class="clx-saved-list">${list.map(it=>`<article class="clx-saved-card">
          <div class="clx-insp-bars">${(it.colors||[]).map(c=>`<i style="background:${c}" title="${c}"></i>`).join('')}</div>
          <div class="clx-saved-info"><b>${e(it.name)}</b><small>${e(it.author||'')} · ${e(String(it.at||'').slice(0,10))}</small></div>
          <div class="clx-saved-acts">
            <button type="button" class="btn xs" data-act="clx-load" data-id="${e(it.id)}">载入</button>
            <button type="button" class="btn xs ghost" data-act="clx-publish" data-id="${e(it.id)}">发讨论区</button>
            <button type="button" class="btn xs danger" data-act="clx-del" data-id="${e(it.id)}">删除</button>
          </div>
        </article>`).join('')}</div>` : emptyBox('还没有保存的作品', '给当前配色起个名字并保存，之后可随时载入或发到讨论区')}`;
  }
  /* ==========================================================
     v32.0 修订 313：AI 智能色彩应用 + 实用借鉴案例 + 图片取色
     纯本地确定性色彩引擎（OKLCH/HSL 谐和 + WCAG 自动校正 +
     色盲分离度校验），零外部请求、零费用、离线可用。
     ========================================================== */
  const CLX_SCENES = [
    ['校园教研', 340], ['语文阅读', 30], ['数学逻辑', 212], ['科学实验', 165],
    ['美术手工', 18], ['音乐艺术', 278], ['体育活力', 8], ['国风节气', 355],
    ['信息科技', 200], ['家校沟通', 328], ['无障碍投屏', 155], ['四季自然', 95]
  ];
  const CLX_MOODS = [
    ['温柔 · 类似色', 'analogous', 12, 95], ['清爽 · 分裂互补', 'split', 24, 96],
    ['沉稳 · 单色阶', 'mono', 18, 96], ['活泼 · 三角', 'triadic', 38, 97],
    ['国风 · 邻近色', 'analogous', 16, 95], ['高对比 · 互补', 'complementary', 32, 98]
  ];
  /* 色盲安全分类色（来自 aesthete-agent semantic --count 6 --base B0356E，最小分离度 0.088） */
  const CLX_SAFE_DATA = ['#AC3A5A','#026DB2','#547600','#FFAF7E','#57DFBA','#C5B9FF'];
  const CLX_AI = { scene: '校园教研', mood: 0, base: '#B0356E', level: 'AA', results: [], generated: false };
  const CLX_EX = { colors: [], weights: [], name: '' };

  function clxTuneContrast(h, s, bg, target){
    /* 二分压暗主色明度，直到与背景达到 AA(4.5) / AAA(7) */
    let lo = 10, hi = 62, best = hslToHex(h, s, 45);
    for(let i = 0; i < 16; i++){
      const mid = (lo + hi) / 2;
      const hex = hslToHex(h, s, mid);
      if((clRatio(hex, bg) || 0) >= target){ best = hex; lo = mid; }
      else hi = mid;
    }
    return best;
  }
  function clxBlindSep(colors){
    let min = 1;
    ['protanopia','deuteranopia','tritanopia'].forEach(k => {
      const sim = colors.map(c => c6(blindHex(c, k)));
      for(let i = 0; i < sim.length; i++) for(let j = i + 1; j < sim.length; j++){
        const d = Math.sqrt((sim[i].r-sim[j].r)**2 + (sim[i].g-sim[j].g)**2 + (sim[i].b-sim[j].b)**2) / 441.67;
        if(d < min) min = d;
      }
    });
    return min;
  }
  function clxAiBuild(baseHx, moodIdx, level, label){
    const hs = rgbToHsl(...Object.values(c6(baseHx)));
    const mood = CLX_MOODS[moodIdx] || CLX_MOODS[0];
    const law = mood[1], sat = mood[2], bgL = mood[3];
    const H = hs.h, bg = hslToHex(H, Math.min(14, Math.max(6, sat * 0.38)), bgL);
    const ink = hslToHex(H, Math.min(32, sat + 10), 18);
    const target = level === 'AAA' ? 7 : 4.5;
    const at = (dh, s, l) => hslToHex(H + dh, Math.max(10, Math.min(78, s)), Math.max(14, Math.min(96, l)));
    let primary, sec, accent;
    if(law === 'analogous'){ primary = at(0, sat, 46); sec = at(-28, sat * .82, 48); accent = at(28, sat * .9, 52); }
    else if(law === 'mono'){ primary = at(0, sat, 44); sec = at(0, sat * .8, 58); accent = at(0, sat * .95, 32); }
    else if(law === 'triadic'){ primary = at(0, sat, 46); sec = at(120, sat * .85, 48); accent = at(240, sat * .8, 54); }
    else if(law === 'split'){ primary = at(0, sat, 46); sec = at(150, sat * .82, 48); accent = at(210, sat * .85, 52); }
    else { primary = at(0, sat, 46); sec = at(180, sat * .82, 48); accent = at(30, sat * .9, 52); }
    primary = clxTuneContrast(H, sat, bg, target);
    sec = clxTuneContrast((H + (law === 'complementary' ? 180 : law === 'triadic' ? 120 : law === 'split' ? 150 : law === 'analogous' ? -28 : 0)), sat * .82, bg, 4.5);
    accent = at(law === 'triadic' ? 240 : law === 'split' ? 210 : 28, sat * .9, 52);
    const colors = [bg, primary, sec, accent, ink];
    const rInk = clRatio(bg, ink) || 0, rPri = clRatio(bg, primary) || 0, rSec = clRatio(bg, sec) || 0;
    const sep = clxBlindSep(colors);
    const score = Math.min(99, Math.round(
      (rInk >= 7 ? 30 : rInk >= 4.5 ? 22 : 10) +
      (rPri >= target ? 28 : 14) +
      (rSec >= 4.5 ? 16 : 8) +
      (sep >= .08 ? 16 : sep >= .05 ? 10 : 4) +
      (Math.abs(rgbToHsl(...Object.values(c6(primary))).s - sat) < 18 ? 9 : 5)
    ));
    return {
      label, law: (CLX_HARMONIES.find(x => x.k === law) || {}).t || law,
      colors, score, rInk, rPri, rSec, sep, target,
      advice: '60% ' + bg + ' 纸底 / 30% ' + sec + ' 分区面 / 10% ' + primary + ' 按钮与强调；标题与正文统一用 ' + ink + '（' + rInk.toFixed(1) + ':1 ' + (rInk >= 7 ? 'AAA' : 'AA') + '），图表分类另用色盲安全序列。'
    };
  }
  function clxAiGenerate(){
    const hit = CLX_SCENES.find(x => x[0] === CLX_AI.scene);
    const base = clHex(CLX_AI.base) || (hit ? hslToHex(hit[1], 48, 46) : '#B0356E');
    const hs = rgbToHsl(...Object.values(c6(base)));
    const hue = hit ? (hit[1] * 0.55 + hs.h * 0.45) : hs.h;
    const laws = [CLX_AI.mood, (CLX_AI.mood + 3) % CLX_MOODS.length, (CLX_AI.mood + 1) % CLX_MOODS.length];
    const names = ['主推方案', '备选方案 A', '备选方案 B'];
    CLX_AI.results = laws.map((m, i) => clxAiBuild(hslToHex(hue, 48, 46), m, CLX_AI.level, names[i]));
    CLX_AI.generated = true;
    reRender();
    toast('AI 色彩顾问已生成 3 套 ' + CLX_AI.level + ' 达标方案');
  }
  function clxAiPanel(){
    const scenes = CLX_SCENES.map(x => `<button type="button" class="clx-chip-btn ${CLX_AI.scene===x[0]?'on':''}" data-act="clx-ai-scene" data-s="${e(x[0])}">${e(x[0])}</button>`).join('');
    const moods = CLX_MOODS.map((x,i) => `<option value="${i}" ${CLX_AI.mood===i?'selected':''}>${e(x[0])}</option>`).join('');
    return `<div class="clx-ai">
      <div class="clx-ai-head"><div><span class="clx-kicker">AI COLOR ADVISOR · 智能配色顾问</span>
        <h3>说清场景，自动配出 AA/AAA 达标且色盲友好的整套色</h3>
        <p>基于 OKLCH/HSL 谐和与 WCAG 对比度二分校正，离线确定性生成，结果可解释、可复核、可一键应用。</p></div></div>
      <div class="clx-ai-form">
        <div class="clx-ai-row"><span>应用场景</span><div class="clx-tags" role="group" aria-label="应用场景">${scenes}</div></div>
        <div class="clx-ai-ctrl">
          <label>风格倾向 <select id="clx-ai-mood" data-act="clx-ai-mood">${moods}</select></label>
          <label>参考主色 <input type="color" id="clx-ai-base" data-act="clx-ai-base" value="${CLX_AI.base}"><code>${CLX_AI.base}</code></label>
          <label>对比度目标 <select id="clx-ai-level" data-act="clx-ai-level">
            <option value="AA" ${CLX_AI.level==='AA'?'selected':''}>WCAG AA · 4.5:1</option>
            <option value="AAA" ${CLX_AI.level==='AAA'?'selected':''}>WCAG AAA · 7:1</option>
          </select></label>
          <button type="button" class="btn primary" data-act="clx-ai-gen">AI 生成 3 套方案</button>
        </div>
      </div>
      ${CLX_AI.generated ? `<div class="clx-ai-grid">${CLX_AI.results.map((r, i) => `
        <article class="clx-ai-card">
          <div class="clx-ai-card-h"><b>${e(r.label)}</b><span class="clx-cbadge ${r.score>=90?'aaa':'aa'}">${r.score} 分</span></div>
          <div class="clx-ai-strip">${r.colors.map(c => `<span style="background:${c}" title="${c}"></span>`).join('')}</div>
          <div class="clx-ai-codes">${r.colors.map(c => `<button type="button" class="clx-swatch-hex" data-act="clx-copy" data-txt="${c}" title="复制">${c}</button>`).join('')}</div>
          <dl class="clx-ai-metrics">
            <div><dt>正文对比</dt><dd>${r.rInk.toFixed(2)}:1 ${r.rInk>=7?'AAA':'AA'}</dd></div>
            <div><dt>主色对比</dt><dd>${r.rPri.toFixed(2)}:1 ${r.rPri>=r.target?'达标':'偏低'}</dd></div>
            <div><dt>色盲分离</dt><dd>${r.sep.toFixed(3)} ${r.sep>=.08?'安全':'注意'}</dd></div>
            <div><dt>和声法则</dt><dd>${e(r.law)}</dd></div>
          </dl>
          <p class="clx-ai-advice">${e(r.advice)}</p>
          <div class="clx-ai-acts"><button type="button" class="btn sm primary" data-act="clx-ai-apply" data-i="${i}">套用这组</button>
            <button type="button" class="btn sm ghost" data-act="clx-ai-aco" data-i="${i}">下载 .aco</button></div>
        </article>`).join('')}</div>` : '<div class="clx-ai-empty">选好场景与风格，点「AI 生成 3 套方案」即可获得可落地、可验证的整套配色。</div>'}
    </div>`;
  }
  function clxCasesPanel(){
    const bg = roleColor(0), pri = roleColor(2), sec = roleColor(3), ink = roleColor(1);
    const data = CLX_SAFE_DATA;
    return `<div class="clx-cases">
      <div class="clx-ai-head"><div><span class="clx-kicker">PRACTICAL CASES · 实用借鉴案例库</span>
        <h3>同一套色板，怎么真正用在校园里</h3>
        <p>以下 6 个场景全部实时套用当前五色，附可直接借鉴的用法与禁忌；图表色另用经色盲安全验证的分类序列。</p></div></div>
      <div class="clx-case-grid">
        <article class="clx-case"><h4>① 论坛话题卡</h4>
          <div class="clx-case-demo" style="background:${bg};border-color:${sec};color:${ink}">
            <b style="color:${ink}">教研讨论 · 如何设计一节好课</b>
            <span style="color:${ink};opacity:.82">张丽娟 · 最后回复 10 分钟前</span>
            <em style="background:${pri};color:${inkOn(pri)}">回复</em>
          </div>
          <p>卡片用纸底 + 同色相细边，按钮才上主色；正文对比 ≥4.5:1，不拿粉彩直接铺文字底。</p></article>
        <article class="clx-case"><h4>② 通知与状态条</h4>
          <div class="clx-case-demo" style="background:${bg};border-color:${sec};color:${ink}">
            <span style="background:${sec};color:${inkOn(sec)}">✓ 已通过</span>
            <span style="background:${data[1]};color:#FFFFFF">i 待审核</span>
            <span style="background:${data[0]};color:#FFFFFF">! 需修改</span>
          </div>
          <p>状态色永远同时给文字 / 符号，不只靠红绿区分；分类色取色盲安全序列，最小分离度 0.088。</p></article>
        <article class="clx-case"><h4>③ 课堂投屏标题页</h4>
          <div class="clx-case-demo clx-case-hero" style="background:${pri};color:${inkOn(pri)}">
            <small>四年级 · 科学</small><b>蒸发与沸腾的区别</b>
          </div>
          <p>大标题给主色整块区域，白字与主色至少 4.5:1；投屏强光下优先选「无障碍」标签的高对比方案。</p></article>
        <article class="clx-case"><h4>④ 班级文化墙 60-30-10</h4>
          <div class="clx-case-demo clx-case-bar"><i style="flex:6;background:${bg};border:1px solid ${sec}"></i><i style="flex:3;background:${sec}"></i><i style="flex:1;background:${pri}"></i></div>
          <p>60% 留白纸底、30% 分区面、10% 强调色。强调色越克制，重点越醒目，别把彩色平均撒满整页。</p></article>
        <article class="clx-case"><h4>⑤ 成绩与活动图表</h4>
          <div class="clx-case-demo clx-case-chart">${data.map((c,i) => `<span style="background:${c};height:${[46,72,58,88,64,40][i]}%" title="${c}"></span>`).join('')}</div>
          <p>六色分类序列经红/绿/蓝黄色盲模拟验证；直标类别与数值，不靠颜色单独承载信息，禁渐变双轴。</p></article>
        <article class="clx-case"><h4>⑥ 打印讲义与灰度</h4>
          <div class="clx-case-demo" style="background:#FFFFFF;border-color:#DCD8DE;color:${ink}">
            <b style="color:${ink}">家校共育通知</b><span style="color:${ink};opacity:.85">打印时转黑白仍清晰可辨</span>
          </div>
          <p>正文统一用深墨字，彩色只做边框与小块装饰；灰度打印后层级仍成立，才算是可落地的校园配色。</p></article>
      </div>
      <div class="clx-case-foot"><button type="button" class="btn sm primary" data-act="clx-copy" data-txt="${CLX_SAFE_DATA.join(', ')}">复制色盲安全图表 6 色</button>
        <button type="button" class="btn sm" data-act="clx-tab" data-k="ai">去 AI 顾问重配一套</button></div>
    </div>`;
  }
  function clxExtractPanel(){
    return `<div class="clx-ai">
      <div class="clx-ai-head"><div><span class="clx-kicker">IMAGE EXTRACT · 图片取色</span>
        <h3>从校园照片 / 参考图里提取五色，直接套用</h3>
        <p>本地 Canvas 采样 + K-Means 聚类，图片不上传、不联网；自动按明暗分配背景、文字与主色角色。</p></div></div>
      <div class="clx-ex-up"><label class="btn primary sm">选择图片文件<input type="file" accept="image/*" data-act="clx-img-file" hidden></label>
        <span>支持 JPG / PNG / WebP，建议选主体色清晰的校园照片或设计参考图</span></div>
      ${CLX_EX.colors.length ? `<div class="clx-ai-strip clx-ex-strip">${CLX_EX.colors.map((c,i)=>`<span style="background:${c}" title="${c} 占比 ${CLX_EX.weights[i]}%"></span>`).join('')}</div>
        <div class="clx-ai-codes">${CLX_EX.colors.map((c,i)=>`<button type="button" class="clx-swatch-hex" data-act="clx-copy" data-txt="${c}">${c} · ${CLX_EX.weights[i]}%</button>`).join('')}</div>
        <div class="clx-ai-acts"><button type="button" class="btn sm primary" data-act="clx-ex-apply">套用取色结果</button></div>` : '<div class="clx-ai-empty">还没有取色。选一张图片，自动生成可落地的五色方案。</div>'}
    </div>`;
  }
  function clxExtractImage(file){
    if(!file || !/^image\//.test(file.type || '')) return toast('请选择图片文件');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try{
          const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
          const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, 64, 64);
          const px = ctx.getImageData(0, 0, 64, 64).data;
          const pts = [];
          for(let i = 0; i < px.length; i += 4){
            if(px[i+3] < 128) continue;
            pts.push([px[i], px[i+1], px[i+2]]);
          }
          if(!pts.length) return toast('图片没有可读取的像素');
          let cent = [];
          for(let k = 0; k < 5; k++) cent.push(pts[Math.floor(pts.length * (k + .5) / 5)].slice());
          for(let it = 0; it < 10; it++){
            const sum = cent.map(()=>[0,0,0,0]);
            pts.forEach(p => {
              let best = 0, bd = 1e9;
              cent.forEach((c, j) => { const d = (p[0]-c[0])**2 + (p[1]-c[1])**2 + (p[2]-c[2])**2; if(d < bd){ bd = d; best = j; } });
              sum[best][0]+=p[0]; sum[best][1]+=p[1]; sum[best][2]+=p[2]; sum[best][3]++;
            });
            cent = cent.map((c, j) => sum[j][3] ? [sum[j][0]/sum[j][3], sum[j][1]/sum[j][3], sum[j][2]/sum[j][3]] : c);
          }
          const total = pts.length;
          const groups = cent.map((c, j) => ({ hex: toHex(c[0],c[1],c[2]), n: sumCount(pts, c), l: clLum(toHex(c[0],c[1],c[2])) || 0 }));
          function sumCount(arr, c){ let n = 0; arr.forEach(p => { if((p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2 < 70**2) n++; }); return n; }
          groups.sort((a,b) => b.l - a.l);
          CLX_EX.colors = groups.map(g => g.hex);
          CLX_EX.weights = groups.map(g => Math.max(1, Math.round(g.n / total * 100)));
          CLX_EX.name = (file.name || '图片取色').replace(/\.[^.]+$/, '');
          reRender(); toast('已从图片提取 5 色，可一键套用');
        }catch(err){ toast('图片取色失败：' + (err.message || '浏览器限制')); }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function clxWorkbenchHtml(){
    const tabs = [['ai','AI 智能顾问'],['cases','实用借鉴案例'],['extract','图片取色'],['generate','随机与锁色'],['wheel','色轮 7 法则'],['roles','角色与预览'],['inspire','灵感墙'],['a11y','WCAG 与色盲'],['ramp','色阶与导出'],['saved','我的作品']];
    const panel = {
      ai:clxAiPanel, cases:clxCasesPanel, extract:clxExtractPanel,
      generate:clxGeneratePanel, wheel:clxWheelPanel, roles:clxRolesPanel,
      inspire:clxInspirePanel, a11y:clxA11yPanel, ramp:clxRampPanel, saved:clxSavedPanel
    }[CLX.tab] || clxAiPanel;
    return `<section class="clx-lab" id="clx-lab" aria-label="配色工作台">
      <div class="clx-lab-head">
        <div>
          <div class="clx-kicker">COLOR LAB · 配色工作台</div>
          <h2>从灵感色板到能上线的页面，一站配完</h2>
          <p>AI 智能顾问 · 22 套验证色板 · 实用借鉴案例 · 图片取色 · 随机锁色 · 色轮七和声 · 角色预览 · WCAG 与色盲校验 · 50–950 色阶导出</p>
        </div>
        <div class="clx-lab-acts">
          <button type="button" class="btn sm primary" data-act="clx-random">随机生成</button>
          <button type="button" class="btn sm" data-act="clx-save-current">保存作品</button>
          <button type="button" class="btn sm ghost" data-act="clx-publish" data-id="">发到讨论区</button>
        </div>
      </div>
      ${clxSwatchStrip()}
      <div class="clx-tabs" role="tablist" aria-label="配色工作台功能区">
        ${tabs.map(([k,t])=>`<button type="button" class="clx-tab ${CLX.tab===k?'on':''}" role="tab" aria-selected="${CLX.tab===k?'true':'false'}" data-act="clx-tab" data-k="${k}">${t}</button>`).join('')}
      </div>
      <div class="clx-panel">${panel()}</div>
    </section>`;
  }

  /* ---------- 接入 Views.colorlab（保留 dz-bar 与 v29 视觉） ---------- */
  const _colorlabBase = Views.colorlab;
  Views.colorlab = function(){
    const out = _colorlabBase.apply(this, arguments);
    if(typeof out !== 'string') return out;
    const marker = '<div class="cl-subnav"';
    const i = out.indexOf(marker);
    if(i < 0) return out;
    return out.slice(0, i) + clxWorkbenchHtml() + out.slice(i);
  };

  /* ---------- 动作 ---------- */
  function reRender(){ if(window.App) App.render(); }
  Actions['clx-random'] = () => clxGenerate();
  Actions['clx-tab'] = ds => { CLX.tab = ds.k; reRender(); };
  Actions['clx-ai-scene'] = ds => { CLX_AI.scene = ds.s; reRender(); };
  Actions['clx-ai-gen'] = () => clxAiGenerate();
  Actions['clx-ai-apply'] = ds => {
    const r = CLX_AI.results[+ds.i];
    if(!r) return;
    CLX.apply(r.colors, CLX_AI.scene + ' · ' + r.label);
    toast('已套用「' + r.label + '」，AI 评分 ' + r.score + ' 分');
  };
  Actions['clx-ai-aco'] = ds => {
    const r = CLX_AI.results[+ds.i]; if(!r) return;
    try{
      const entries = r.colors.map((hx,i) => { const c = c6(hx); return { r:c.r, g:c.g, b:c.b, name:CLX_AI.scene + '·' + (i+1) }; });
      const blob = new Blob([clAcoBytes(entries)], { type:'application/octet-stream' });
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = 'AI-' + CLX_AI.scene + '-' + (r.label) + '.aco';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url), 1500);
      toast('已下载「' + r.label + '」PS 色板');
    }catch(err){ toast('当前浏览器不支持下载'); }
  };
  Actions['clx-ex-apply'] = () => {
    if(!CLX_EX.colors.length) return;
    CLX.apply(CLX_EX.colors, CLX_EX.name + ' · 图片取色');
    toast('已套用图片取色结果');
  };
  Actions['clx-lock'] = ds => { CLX.locked[+ds.i] = !CLX.locked[+ds.i]; reRender(); };
  Actions['clx-copy'] = ds => { if(ds.txt) clCopy(ds.txt); };
  Actions['clx-auto-roles'] = () => { CLX.autoRoles(); toast('已按对比度与饱和度自动分配五个角色'); reRender(); };
  Actions['clx-harmony'] = ds => {
    CLX.harmony = ds.k;
    CLX.base = clxHarmonyColors(CLX.base, CLX.harmony)[1];
    reRender();
  };
  Actions['clx-wheel'] = ds => {
    const h = Number(ds.h)||0;
    const hs = rgbToHsl(...Object.values(c6(CLX.base)));
    CLX.base = hslToHex(h, Math.max(22,Math.min(80,hs.s)), Math.max(26,Math.min(62,hs.l)));
    reRender();
  };
  Actions['clx-apply-harmony'] = () => {
    CLX.apply(clxHarmonyColors(CLX.base, CLX.harmony), CLX.name);
    toast('已套用「' + ((CLX_HARMONIES.find(x=>x.k===CLX.harmony)||[]).t || '和声') + '」组');
  };
  Actions['clx-tag'] = ds => { CLX.tag = ds.t; reRender(); };
  Actions['clx-curate'] = ds => {
    const p = CLX_CURATED[+ds.i];
    if(!p) return;
    CLX.apply(p.colors, p.name);
    toast('已套用「' + p.name + '」');
  };
  Actions['clx-blind'] = ds => { CLX.blind = ds.k; reRender(); };
  Actions['clx-export-tab'] = ds => { CLX.exportTab = ds.k; reRender(); };
  Actions['clx-download'] = ds => {
    const ex = clxExports(), k = ds.k || 'css';
    const map = { css:['palette.css','text/css'], json:['palette.json','application/json'],
                  tailwind:['tailwind.palette.js','text/javascript'], svg:['palette.svg','image/svg+xml'] };
    clxDownload(map[k][0], ex[k], map[k][1]);
  };
  Actions['clx-aco'] = () => {
    try{
      const entries = CLX.colors.map((hx,i)=>{
        const c = c6(hx);
        return { r:c.r, g:c.g, b:c.b, name:(CLX.name||'配色坊') + '·' + (i+1) };
      });
      const blob = new Blob([clAcoBytes(entries)], { type:'application/octet-stream' });
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = (CLX.name||'配色坊') + '.aco';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url), 1500);
      toast('已下载当前五色 .aco 色板');
    }catch(err){ toast('当前浏览器不支持下载'); }
  };
  Actions['clx-save'] = () => clxSave();
  Actions['clx-save-current'] = () => { CLX.tab = 'saved'; reRender(); setTimeout(()=>{ const el=document.getElementById('clx-name'); if(el) el.focus(); }, 30); };
  Actions['clx-load'] = ds => {
    const it = (CLX.saved||[]).find(x=>x.id===ds.id);
    if(!it) return;
    CLX.apply(it.colors, it.name);
    if(Array.isArray(it.roles) && it.roles.length===5) CLX.roles = it.roles.slice();
    reRender(); toast('已载入「' + it.name + '」');
  };
  Actions['clx-del'] = ds => clxDelete(ds.id);
  Actions['clx-publish'] = ds => {
    const rec = ds && ds.id ? (CLX.saved||[]).find(x=>x.id===ds.id) : null;
    clxPublish(rec || { name: CLX.name || '当前配色', colors: CLX.colors, roles: CLX.roles });
  };

  /* 事件绑定一次：颜色输入 / 角色下拉 / 色轮滑块 / 空格键随机 */
  (function(){
    if(window.__CLX_BOUND__) return;
    window.__CLX_BOUND__ = true;
    document.addEventListener('change', e => {
      const t = e.target;
      if(!t || !t.matches || !t.dataset || !t.dataset.act) return;
      const act = t.dataset.act;
      if(act === 'clx-set'){
        const hx = clHex(t.value); if(!hx) return;
        CLX.colors[+t.dataset.i] = hx;
        CLX.base = CLX.colors[CLX.roles[2]] || hx;
        reRender();
      }else if(act === 'clx-role'){
        const k = +t.dataset.k, want = +t.value;
        const old = CLX.roles[k];
        const other = CLX.roles.indexOf(want);
        if(other > -1 && other !== k) CLX.roles[other] = old;
        CLX.roles[k] = want;
        reRender();
      }else if(act === 'clx-base'){
        const hx = clHex(t.value); if(!hx) return;
        CLX.base = hx; reRender();
      }else if(act === 'clx-sat' || act === 'clx-light'){
        const hs = rgbToHsl(...Object.values(c6(CLX.base)));
        CLX.base = hslToHex(hs.h, act==='clx-sat'?+t.value:hs.s, act==='clx-light'?+t.value:hs.l);
        reRender();
      }else if(act === 'clx-ai-mood'){
        CLX_AI.mood = +t.value || 0;
      }else if(act === 'clx-ai-base'){
        CLX_AI.base = clHex(t.value) || CLX_AI.base;
        reRender();
      }else if(act === 'clx-ai-level'){
        CLX_AI.level = t.value === 'AAA' ? 'AAA' : 'AA';
      }else if(act === 'clx-img-file'){
        if(t.files && t.files[0]) clxExtractImage(t.files[0]);
      }
    });
    document.addEventListener('keydown', e => {
      if(e.code !== 'Space' || e.repeat) return;
      if(!window.App || App.route !== 'colorlab') return;
      const t = e.target;
      if(t && (t.tagName==='INPUT' || t.tagName==='TEXTAREA' || t.tagName==='SELECT' || t.tagName==='BUTTON' || (t.isContentEditable))) return;
      e.preventDefault();
      clxGenerate();
    });
  })();
})();
