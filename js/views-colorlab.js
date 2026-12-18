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
