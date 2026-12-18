/* ==========================================================
   views-subject.js · v22.5 中小学全学科工具（15 学科 · 每科在线 AI）
   ----------------------------------------------------------
     Views.subjecttools  学科工作台：不同学科老师打开就能用的专属小工具 + 本学科在线 AI
       · 原 4 个学科（美术 / 英语 / 科学 / 信息科技）工具保留
       · v22.5 扩展 11 个学科（语文 / 数学 / 道德与法治 / 体育与健康 / 音乐 / 劳动 /
         物理 / 化学 / 生物学 / 历史 / 地理），由 js/subject-ai.js 提供 AI 规则与小工具
       · 每个学科都有「本学科在线 AI」（本地规则引擎，离线可用）与随堂速查 / 练习工具
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || typeof Views === 'undefined') return;

  var ICO = function(i){ return (window.icon ? icon(i) : ''); };
  var LS = 'twb_subjecttools_v1';
  function loadPref(){
    try{ return JSON.parse(localStorage.getItem(LS) || '{}') || {}; }catch(e){ return {}; }
  }
  function savePref(o){
    try{ localStorage.setItem(LS, JSON.stringify(o)); }catch(e){}
  }
  var SJ = window.SJ || (window.SJ = { tab: 'art', palette: null, grid: 'thirds', artTip: '', cardIdx: 0, flipped: false, stage: '' });
  if(!SJ.safe) SJ.safe = loadPref().safe || {};
  if(typeof SJ.stage === 'undefined') SJ.stage = '';

  var SUBJECTS = [
    { k: 'art', name: '美术', stage: '九年', ico: 'palette', tone: 'coral', desc: '配色、构图、点评话术，美术老师的课堂小助手' },
    { k: 'eng', name: '英语', stage: '九年', ico: 'msg', tone: 'indigo', desc: '单词闪卡与英语朗读，随时开口练听说' },
    { k: 'sci', name: '科学', stage: '小学', ico: 'flask', tone: 'violet', desc: '实验安全自查、温度换算与随机实验分组' },
    { k: 'it',  name: '信息科技', stage: '九年', ico: 'doc', tone: 'teal', desc: '进制互转，讲二进制与编码时随手演示' }
  ].concat((window.SJX && window.SJX.subjects) || []);
  var WORDS = [
    { w: 'scaffold', p: '/ˈskæfəʊld/', z: 'n. 支架；脚手架；v. 支持', s: 'The teacher built a scaffold for the writing task.' },
    { w: 'experiment', p: '/ɪkˈsperɪmənt/', z: 'n. 实验；试验', s: 'We did an experiment on water evaporation.' },
    { w: 'observe', p: '/əbˈzɜːv/', z: 'v. 观察；注意到', s: 'Observe the leaves and write down what you see.' },
    { w: 'palette', p: '/ˈpælət/', z: 'n. 调色板；色彩范围', s: 'This painting uses a warm colour palette.' },
    { w: 'evidence', p: '/ˈevɪdəns/', z: 'n. 证据；依据', s: 'What evidence supports your conclusion?' },
    { w: 'structure', p: '/ˈstrʌktʃə(r)/', z: 'n. 结构；构造', s: 'Draw the structure of the plant cell.' },
    { w: 'compare', p: '/kəmˈpeə(r)/', z: 'v. 比较；对比', s: 'Compare the two pictures and find the differences.' },
    { w: 'creative', p: '/kriˈeɪtɪv/', z: 'adj. 有创造力的', s: 'She wrote a creative story about the future.' }
  ];
  var ART_TIPS = [
    '构图饱满，主次分明：主体位置可以再往视觉中心靠一点，画面会更有力量。',
    '色彩对比很舒服！冷色背景衬托暖色主体，视觉焦点一下子就被抓住了。',
    '线条很有节奏感，如果近处的线条再肯定一些、远处略轻，空间感会更强。',
    '大胆的想象力很棒！试着给画面留一点「呼吸」的空白，主体会更突出。',
    '细节观察得很仔细，尤其是明暗过渡。下一步可以尝试用色彩表现光影，而不只是灰度。',
    '你的作品有故事感，观众一眼就能看懂想表达什么。建议签名并写上创作说明。'
  ];
  var SAFE_ITEMS = [
    ['goggles', '佩戴护目镜或防护眼镜，长发扎起'],
    ['read', '实验前通读步骤，明确药品用量与危险提示'],
    ['check', '检查仪器是否完好（玻璃器皿有无裂纹、电器插头是否完好）'],
    ['taste', '不品尝药品、不直接闻气体（用扇闻法）'],
    ['waste', '废液、废弃物倒入指定容器，不倒入水槽'],
    ['fire', '酒精灯用灯帽盖灭，不用嘴吹；火源远离可燃物'],
    ['wash', '实验结束洗手，检查水电门窗后离开'],
    ['report', '出现异常立即报告老师，不擅自处理']
  ];
  var UNIT_CARDS = [
    ['长度', '1 km = 1000 m', '1 m = 100 cm', '1 cm = 10 mm'],
    ['质量', '1 kg = 1000 g', '1 t = 1000 kg', '1 g = 1000 mg'],
    ['体积', '1 L = 1000 mL', '1 mL = 1 cm³', '1 m³ = 1000 L'],
    ['温度', '℉ = ℃ × 9/5 + 32', 'K = ℃ + 273.15', '0 ℃ = 273.15 K'],
    ['大气压', '1 标准大气压 ≈ 101 kPa', '≈ 760 mmHg', '≈ 10.3 m 水柱']
  ];
  SUBJECTS.forEach(function(s){ if(!SJ['_d_' + s.k]) SJ['_d_' + s.k] = ''; });

  function paletteFrom(h){
    var out = [], s = 68, l = 52;
    var specs = [[h, 72, 54], [(h + 28) % 360, 64, 62], [(h + 180) % 360, 45, 46], [(h + 200) % 360, 55, 72], [(h + 12) % 360, 38, 32]];
    specs.forEach(function(x){
      var c = hsl(x[0], x[1], x[2]);
      out.push({ hex: c.hex, rgb: c.rgb, role: '' });
    });
    out[0].role = '主色'; out[1].role = '辅色'; out[2].role = '对比色'; out[3].role = '点缀'; out[4].role = '深色';
    return out;
  }
  function hsl(h, s, l){
    s /= 100; l /= 100;
    var k = function(n){ return (n + h / 30) % 12; };
    var a = s * Math.min(l, 1 - l);
    var f = function(n){ return Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))); };
    var r = f(0), g = f(8), b = f(4);
    var hx = function(x){ return ('0' + x.toString(16)).slice(-2); };
    return { hex: ('#' + hx(r) + hx(g) + hx(b)).toUpperCase(), rgb: r + ',' + g + ',' + b };
  }
  function contrastText(hex){
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#1f2937' : '#ffffff';
  }
  function esc2(s){ return (window.esc ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s)); }
  function copyText(v){
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(v).then(function(){ toast('已复制：' + v); }, function(){ fallbackCopy(v); });
    } else fallbackCopy(v);
  }
  function fallbackCopy(v){
    try{
      var ta = document.createElement('textarea'); ta.value = v; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
      toast('已复制：' + v);
    }catch(e){ toast('复制失败，请手动选择'); }
  }

  function swatchesHtml(){
    if(!SJ.palette) return '';
    return '<div class="sj-swatches">' + SJ.palette.map(function(c){
      return '<button type="button" class="sj-sw" data-act="sj-copy" data-v="' + c.hex + '" style="background:' + c.hex + ';color:' + contrastText(c.hex) + '" title="点击复制 ' + c.hex + '">'
        + '<span class="sj-sw-role">' + c.role + '</span><b>' + c.hex + '</b><small>rgb(' + c.rgb + ')</small></button>';
    }).join('') + '</div><p class="sj-tip">点击色块即可复制色值；「主色 / 辅色 / 对比色 / 点缀 / 深色」按色相环 180° 互补关系自动生成，可直接用于板书、海报与课件配色。</p>';
  }
  function artHtml(){
    return '<div class="sj-grid2">'
      + '<section class="card sj-card"><div class="sj-card-h">' + ICO('palette') + '<b>配色卡生成器</b><button type="button" class="btn sm primary" data-act="sj-palette">' + (SJ.palette ? '换一组配色' : '生成配色卡') + '</button></div>'
      +   '<p class="sj-desc">一键生成一组和谐配色（主色 · 辅色 · 对比色 · 点缀 · 深色），适合美术课色彩单元导入、班级海报与课件配色。</p>'
      +   (SJ.palette ? swatchesHtml() : '<div class="sj-empty">' + ICO('palette') + '<span>点击右上角「生成配色卡」，得到 5 个可直接使用的色值</span></div>')
      + '</section>'
      + '<section class="card sj-card"><div class="sj-card-h">' + ICO('grid') + '<b>构图辅助线</b><span class="sj-hint">课堂示范 / 投屏用</span></div>'
      +   '<div class="sj-seg" role="tablist">' + [['thirds', '三分线'], ['diag', '对角线'], ['center', '中心线'], ['golden', '黄金分割']].map(function(g){
            return '<button type="button" role="tab" aria-selected="' + (SJ.grid === g[0]) + '" class="sj-seg-b' + (SJ.grid === g[0] ? ' on' : '') + '" data-act="sj-grid" data-g="' + g[0] + '">' + g[1] + '</button>';
          }).join('') + '</div>'
      +   '<div class="sj-frame sj-grid-' + SJ.grid + '"><div class="sj-frame-subject">主体位置参考</div>'
      +     '<span class="gl g-v1"></span><span class="gl g-v2"></span><span class="gl g-h1"></span><span class="gl g-h2"></span><span class="gl g-d1"></span><span class="gl g-d2"></span><span class="gl g-cv"></span><span class="gl g-ch"></span>'
      +   '</div>'
      +   '<p class="sj-tip">切换辅助线样式，投屏后请学生把主体放在交点或线上，构图立刻有章法。</p>'
      + '</section>'
      + '<section class="card sj-card sj-wide"><div class="sj-card-h">' + ICO('msg') + '<b>课堂点评话术</b><button type="button" class="btn sm ghost" data-act="sj-arttip">随机换一条</button>' + (SJ.artTip ? '<button type="button" class="btn sm ghost" data-act="sj-copy" data-v="' + esc2(SJ.artTip) + '">复制</button>' : '') + '</div>'
      +   '<div class="sj-arttip' + (SJ.artTip ? ' on' : '') + '">' + (SJ.artTip ? esc2(SJ.artTip) : '点击「随机换一条」，生成一句可直接说给学生听的鼓励式点评') + '</div>'
      +   '<p class="sj-tip">点评结构：先肯定亮点 → 再给一个可操作的建议 → 最后鼓励。适合随堂点评、作品展评与作业批语。</p>'
      + '</section>'
      + '</div>';
  }
  function engHtml(){
    var c = WORDS[SJ.cardIdx % WORDS.length];
    return '<div class="sj-grid2">'
      + '<section class="card sj-card"><div class="sj-card-h">' + ICO('msg') + '<b>单词闪卡</b><span class="sj-hint">' + ((SJ.cardIdx % WORDS.length) + 1) + ' / ' + WORDS.length + '</span></div>'
      +   '<button type="button" class="sj-flash' + (SJ.flipped ? ' on' : '') + '" data-act="sj-flip" aria-label="点击翻面查看释义">'
      +     (SJ.flipped
              ? '<small>' + esc2(c.z) + '</small><b class="sj-flash-w">' + esc2(c.w) + '</b><span class="sj-flash-s">' + esc2(c.s) + '</span>'
              : '<span class="sj-flash-k">EN</span><b class="sj-flash-w">' + esc2(c.w) + '</b><small>' + esc2(c.p) + '</small><span class="sj-flash-hint">点击卡片翻面</span>')
      +   '</button>'
      +   '<div class="sj-row">'
      +     '<button type="button" class="btn sm ghost" data-act="sj-card" data-d="-1">← 上一个</button>'
      +     '<button type="button" class="btn sm primary" data-act="sj-say" data-w="' + esc2(c.w) + '">' + ICO('msg') + '朗读单词</button>'
      +     '<button type="button" class="btn sm ghost" data-act="sj-say" data-w="' + esc2(c.s) + '">朗读例句</button>'
      +     '<button type="button" class="btn sm ghost" data-act="sj-card" data-d="1">下一个 →</button>'
      +   '</div>'
      +   '<p class="sj-tip">朗读使用浏览器自带语音合成（en-US），无需联网插件；若设备没有英文语音包，请改用「英语朗读器」在装有语音包的电脑上播放。</p>'
      + '</section>'
      + '<section class="card sj-card"><div class="sj-card-h">' + ICO('video') + '<b>英语朗读器</b><span class="sj-hint">可调语速</span></div>'
      +   '<label class="sj-lab" for="sj-tts-text">输入要朗读的英文句子或课文片段</label>'
      +   '<textarea id="sj-tts-text" class="sj-ta" rows="4" placeholder="Good morning, class. Today we are going to talk about the water cycle.">Good morning, class. Today we are going to read a short passage about the water cycle.</textarea>'
      +   '<div class="sj-row">'
      +     '<label class="sj-lab" for="sj-tts-rate">语速</label>'
      +     '<select id="sj-tts-rate" class="sj-sel"><option value="0.65">慢速 0.65×（跟读）</option><option value="0.85">中速 0.85×</option><option value="1" selected>常速 1.0×</option></select>'
      +     '<button type="button" class="btn sm primary" data-act="sj-tts">开始朗读</button>'
      +     '<button type="button" class="btn sm ghost" data-act="sj-tts-stop">停止</button>'
      +   '</div>'
      +   '<p class="sj-tip">课堂用法：听写前播放两遍 → 学生跟读 → 再逐句暂停。也可把本页投屏，让学生自己输入句子练习发音。</p>'
      + '</section>'
      + '</div>';
  }
  function safeDone(){ return SAFE_ITEMS.filter(function(it){ return SJ.safe[it[0]] === true; }).length; }
  function sciHtml(){
    return '<div class="sj-grid2">'
      + '<section class="card sj-card"><div class="sj-card-h">' + ICO('shield') + '<b>实验安全自查清单</b><span class="sj-hint">已完成 ' + safeDone() + ' / ' + SAFE_ITEMS.length + '</span></div>'
      +   '<div class="sj-checklist" role="group" aria-label="实验安全自查">' + SAFE_ITEMS.map(function(it){
            var on = SJ.safe[it[0]] === true;
            return '<label class="sj-check' + (on ? ' on' : '') + '"><input type="checkbox" data-act="sj-safe" data-k="' + it[0] + '"' + (on ? ' checked' : '') + '><span>' + esc2(it[1]) + '</span></label>';
          }).join('') + '</div>'
      +   '<div class="sj-row"><div class="sj-progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + SAFE_ITEMS.length + '" aria-valuenow="' + safeDone() + '"><i style="width:' + Math.round(safeDone() / SAFE_ITEMS.length * 100) + '%"></i></div>'
      +     (safeDone() ? '<button type="button" class="btn sm ghost" data-act="sj-safe-reset">清空勾选</button>' : '') + '</div>'
      +   '<p class="sj-tip">勾选状态保存在本机浏览器，下节课打开还在。建议在实验课前 3 分钟投屏，全班齐读一遍关键条目。</p>'
      + '</section>'
      + '<section class="card sj-card"><div class="sj-card-h">' + ICO('chart') + '<b>常用单位速查与温度换算</b></div>'
      +   '<div class="sj-units">' + UNIT_CARDS.map(function(u){ return '<div><b>' + u[0] + '</b><span>' + u[1] + '</span><span>' + u[2] + '</span><span>' + u[3] + '</span></div>'; }).join('') + '</div>'
      +   '<div class="sj-row sj-conv"><label class="sj-lab" for="sj-temp">摄氏度</label><input id="sj-temp" class="sj-inp" type="number" step="0.1" value="25"><span>℃</span>'
      +     '<button type="button" class="btn sm primary" data-act="sj-temp">换算成 ℉</button><output id="sj-temp-out" class="sj-out" aria-live="polite">77.0 ℉</output></div>'
      +   '<p class="sj-tip">℉ = ℃ × 9/5 + 32；也支持负数，例如 −10 ℃ = 14.0 ℉。</p>'
      + '</section>'
      + '<section class="card sj-card sj-wide"><div class="sj-card-h">' + ICO('users') + '<b>随机实验分组</b><span class="sj-hint">小组合作 · 公平随机</span></div>'
      +   '<div class="sj-two">'
      +     '<div><label class="sj-lab" for="sj-grp-names">学生姓名（每行一个，或用逗号分隔）</label><textarea id="sj-grp-names" class="sj-ta" rows="5">李明&#10;王小雨&#10;张浩然&#10;陈思远&#10;刘佳怡&#10;赵子涵&#10;周雨桐&#10;吴俊杰</textarea></div>'
      +     '<div class="sj-grp-opt"><label class="sj-lab" for="sj-grp-n">分组数</label><select id="sj-grp-n" class="sj-sel"><option>2</option><option selected>3</option><option>4</option><option>5</option><option>6</option></select>'
      +       '<button type="button" class="btn primary" data-act="sj-group">随机分组</button><p class="sj-tip">按人数尽量均分，每组人数相差不超过 1 人。</p></div>'
      +   '</div><div id="sj-grp-out" class="sj-groups" aria-live="polite"></div>'
      + '</section>'
      + '</div>';
  }
  function itHtml(){
    return '<div class="sj-grid2">'
      + '<section class="card sj-card sj-wide"><div class="sj-card-h">' + ICO('doc') + '<b>进制互转</b><span class="sj-hint">十进制 · 二进制 · 八进制 · 十六进制</span></div>'
      +   '<div class="sj-row"><label class="sj-lab" for="sj-radix-in">输入数值</label><input id="sj-radix-in" class="sj-inp" value="65" inputmode="numeric">'
      +   '<label class="sj-lab" for="sj-radix-base">当前进制</label><select id="sj-radix-base" class="sj-sel"><option value="10" selected>十进制</option><option value="2">二进制</option><option value="8">八进制</option><option value="16">十六进制</option></select>'
      +   '<button type="button" class="btn sm primary" data-act="sj-radix">转换</button></div>'
      +   '<div id="sj-radix-out" class="sj-radix" aria-live="polite"><div><span>十进制</span><b>65</b></div><div><span>二进制</span><b>1000001</b></div><div><span>八进制</span><b>101</b></div><div><span>十六进制</span><b>41</b></div></div>'
      +   '<p class="sj-tip">课堂演示：输入 65 可以看到大写字母 A 的 ASCII 码在各进制下的写法；输入 255 可以讲 8 位二进制与颜色值 FF 的关系。</p>'
      + '</section>'
      + '<section class="card sj-card"><div class="sj-card-h">' + ICO('bulb') + '<b>ASCII 速查（常用字符）</b></div>'
      +   '<div class="sj-ascii">' + [['A', 65], ['Z', 90], ['a', 97], ['z', 122], ['0', 48], ['9', 57], ['空格', 32], ['换行', 10]].map(function(x){
            return '<button type="button" class="sj-ascii-b" data-act="sj-radix-fill" data-v="' + x[1] + '"><b>' + x[0] + '</b><span>' + x[1] + '</span><small>0x' + x[1].toString(16).toUpperCase() + ' · ' + x[1].toString(2) + '</small></button>';
          }).join('') + '</div>'
      +   '<p class="sj-tip">点击字符卡片，把对应数值填入左侧并自动转换。</p>'
      + '</section>'
      + '</div>';
  }

  Views.subjecttools = function(){
    var tab = SJ.tab || 'art';
    var stage = SJ.stage || '';
    var list = SUBJECTS.filter(function(s){ return !stage || s.stage === stage; });
    if(!list.length) list = SUBJECTS;
    var cur = list.filter(function(s){ return s.k === tab; })[0] || list[0] || SUBJECTS[0];
    var stageChips = '<div class="sj-stages" role="tablist" aria-label="学段筛选">' + [['', '全部 ' + SUBJECTS.length], ['小学', '小学'], ['初中', '初中'], ['九年', '九年一贯']].map(function(x){
      return '<button type="button" role="tab" aria-selected="' + (stage === x[0]) + '" class="sj-stage' + (stage === x[0] ? ' on' : '') + '" data-act="sj-stage" data-k="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div>';
    var tabs = '<div class="sj-tabs" role="tablist" aria-label="学科工具">' + list.map(function(s){
      return '<button type="button" role="tab" aria-selected="' + (s.k === cur.k) + '" class="sj-tab tone-' + s.tone + (s.k === cur.k ? ' on' : '') + '" data-act="sj-tab" data-k="' + s.k + '">'
        + '<span class="sj-tab-ic">' + ICO(s.ico) + '</span><span class="sj-tab-t"><b>' + s.name + '<i class="sj-stage-tag">' + s.stage + '</i></b><small>' + s.desc + '</small></span></button>';
    }).join('') + '</div>';
    var body;
    if(cur.k === 'art') body = artHtml();
    else if(cur.k === 'eng') body = engHtml();
    else if(cur.k === 'sci') body = sciHtml();
    else if(cur.k === 'it') body = itHtml();
    else body = (window.SJX && SJX.body) ? SJX.body(cur.k) : '';
    if(cur.k === 'art' || cur.k === 'eng' || cur.k === 'sci' || cur.k === 'it'){
      if(window.SJX && SJX.aiPanelHtml){
        var aiH = SJX.aiPanelHtml(cur.k);
        if(aiH) body += '<div class="sj-grid2 sj-ai-wrap">' + aiH + '</div>';
      }
    }
    var toolCount = (window.SJX && SJX.toolCount) || 10;
    return '<div class="idn-page sj-page">'
      + '<section class="idn-hero sj-hero"><div class="idn-hero-main">'
      +   '<div class="idn-kicker">' + ICO('star') + 'SUBJECT TOOLKIT · 中小学全学科在线 AI 工具</div>'
      +   '<h1>15 个学科，每科都有本学科在线 AI 与随堂小工具</h1>'
      +   '<p>语文、数学、英语、道德与法治、科学、信息科技、体育与健康、音乐、美术、劳动、物理、化学、生物学、历史、地理——中小学一体化学校各学科都能用：每科一个「本学科在线 AI」（作文点评、讲题思路、情境辨析、探究设计、公式口诀、时间轴、地理速查…），再配随堂小工具。打开即用，无需安装插件，断网也能用。</p>'
      +   '<div class="idn-hero-acts"><button type="button" class="btn primary" data-act="route" data-route="poetry">古诗词 · 成语 AI</button><button type="button" class="btn ghost" data-act="route" data-route="toolbox">教学百宝箱（全学科通用）</button><button type="button" class="btn ghost" data-act="route" data-route="science">科学教学专区</button><button type="button" class="btn ghost" data-act="route" data-route="colorlab">配色坊</button></div>'
      + '</div><div class="idn-hero-side gov-side"><div class="gov-side-n"><b>' + SUBJECTS.length + '</b><span>学科专区</span></div><div class="gov-side-n"><b>' + SUBJECTS.length + '</b><span>学科 AI 助手</span></div><div class="gov-side-n"><b>' + toolCount + '</b><span>随堂小工具</span></div></div></section>'
      + stageChips + tabs + '<div class="sj-body" role="tabpanel">' + body + '</div>'
      + '<div class="card gov-note">' + ICO('bulb') + '<div><b>设计说明</b><span>每个学科的工具都围绕「课堂上 3 分钟就能用上」设计：不登录也能用、断网也能用（单文件版同样可用），AI 建议由本机规则引擎生成，勾选项与偏好保存在本机，不采集学生个人信息；请结合学情与教材自行调整。</span></div></div>'
      + '</div>';
  };

  /* ---------------- 动作 ---------------- */
  Actions['sj-tab'] = function(ds){ SJ.tab = ds.k || 'art'; App.render(); };
  Actions['sj-stage'] = function(ds){
    SJ.stage = ds.k || '';
    var list = SUBJECTS.filter(function(s){ return !SJ.stage || s.stage === SJ.stage; });
    if(list.length && !list.some(function(s){ return s.k === SJ.tab; })) SJ.tab = list[0].k;
    App.render();
  };
  Actions['sj-palette'] = function(){
    var h = Math.floor(Math.random() * 360);
    SJ.palette = paletteFrom(h);
    App.render();
  };
  Actions['sj-copy'] = function(ds){ if(ds.v) copyText(String(ds.v)); };
  Actions['sj-grid'] = function(ds){ SJ.grid = ds.g || 'thirds'; App.render(); };
  Actions['sj-arttip'] = function(){
    var pool = ART_TIPS.filter(function(t){ return t !== SJ.artTip; });
    SJ.artTip = pool[Math.floor(Math.random() * pool.length)] || ART_TIPS[0];
    App.render();
  };
  Actions['sj-flip'] = function(){ SJ.flipped = !SJ.flipped; App.render(); };
  Actions['sj-card'] = function(ds){
    SJ.cardIdx = ((SJ.cardIdx + (parseInt(ds.d, 10) || 1)) % WORDS.length + WORDS.length) % WORDS.length;
    SJ.flipped = false; App.render();
  };
  function speak(text, rate){
    if(!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined'){ toast('当前浏览器不支持语音朗读，请使用 Chrome / Edge'); return false; }
    try{
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text || ''));
      u.lang = 'en-US'; u.rate = rate || 1;
      var vs = window.speechSynthesis.getVoices() || [];
      var en = vs.filter(function(v){ return /^en(-|_)?/i.test(v.lang || ''); })[0];
      if(en) u.voice = en;
      window.speechSynthesis.speak(u);
      return true;
    }catch(e){ toast('朗读失败：' + (e.message || '')); return false; }
  }
  Actions['sj-say'] = function(ds){ if(speak(ds.w, 0.9)) toast('正在朗读：' + String(ds.w || '').slice(0, 30)); };
  Actions['sj-tts'] = function(){
    var t = ((document.getElementById('sj-tts-text') || {}).value || '').trim();
    var r = parseFloat((document.getElementById('sj-tts-rate') || {}).value || '1') || 1;
    if(!t){ toast('请先输入要朗读的英文'); return; }
    if(speak(t, r)) toast('开始朗读（语速 ' + r + '×）');
  };
  Actions['sj-tts-stop'] = function(){ try{ window.speechSynthesis && window.speechSynthesis.cancel(); toast('已停止朗读'); }catch(e){} };
  Actions['sj-safe'] = function(ds, el){
    SJ.safe[ds.k] = !!(el && el.checked);
    var pref = loadPref(); pref.safe = SJ.safe; savePref(pref);
    App.render();
  };
  Actions['sj-safe-reset'] = function(){ SJ.safe = {}; var pref = loadPref(); pref.safe = {}; savePref(pref); App.render(); };
  Actions['sj-temp'] = function(){
    var v = parseFloat((document.getElementById('sj-temp') || {}).value);
    var out = document.getElementById('sj-temp-out');
    if(isNaN(v)){ if(out) out.textContent = '请输入数字'; return; }
    var f = v * 9 / 5 + 32;
    if(out) out.textContent = f.toFixed(1) + ' ℉（' + v + ' ℃）';
  };
  Actions['sj-group'] = function(){
    var raw = ((document.getElementById('sj-grp-names') || {}).value || '');
    var names = raw.split(/[\n,，、;；\s]+/).map(function(x){ return x.trim(); }).filter(Boolean);
    var n = parseInt((document.getElementById('sj-grp-n') || {}).value || '3', 10) || 3;
    var box = document.getElementById('sj-grp-out');
    if(!box) return;
    if(names.length < 2){ box.innerHTML = '<div class="sj-empty">' + ICO('users') + '<span>至少输入 2 个学生姓名</span></div>'; return; }
    if(n > names.length) n = names.length;
    for(var i = names.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)); var t = names[i]; names[i] = names[j]; names[j] = t; }
    var groups = []; for(var g = 0; g < n; g++) groups.push([]);
    names.forEach(function(nm, idx){
      var gi = idx % n;
      if(n % 2 === 1 && groups[gi].length >= Math.ceil(names.length / n)) gi = (idx + 1) % n;
      groups[gi].push(nm);
    });
    box.innerHTML = groups.map(function(g, idx){
      return '<div class="sj-grp"><b>第 ' + (idx + 1) + ' 组 <i>' + g.length + ' 人</i></b><div>' + g.map(function(nm){ return '<span>' + esc2(nm) + '</span>'; }).join('') + '</div></div>';
    }).join('');
    toast('已分成 ' + n + ' 组');
  };
  Actions['sj-radix'] = function(){
    var inp = (document.getElementById('sj-radix-in') || {}).value || '';
    var base = parseInt((document.getElementById('sj-radix-base') || {}).value || '10', 10) || 10;
    var box = document.getElementById('sj-radix-out');
    if(!box) return;
    var s = String(inp).trim().replace(/^0[xX]/, '').replace(/^0[bB]/, '');
    if(base === 16) s = s.replace(/[^0-9a-fA-F]/g, '');
    else s = s.replace(/[^0-9]/g, '');
    if(!s){ box.innerHTML = '<div class="sj-empty">请输入有效数字</div>'; return; }
    var v = parseInt(s, base);
    if(isNaN(v) || v < 0 || v > 4294967295){ box.innerHTML = '<div class="sj-empty">数值超出范围（支持 0 – 4294967295）</div>'; return; }
    box.innerHTML = '<div><span>十进制</span><b>' + v + '</b></div><div><span>二进制</span><b>' + v.toString(2) + '</b></div><div><span>八进制</span><b>' + v.toString(8) + '</b></div><div><span>十六进制</span><b>' + v.toString(16).toUpperCase() + '</b></div>';
  };
  Actions['sj-radix-fill'] = function(ds){
    var inp = document.getElementById('sj-radix-in'); var base = document.getElementById('sj-radix-base');
    if(inp) inp.value = ds.v; if(base) base.value = '10';
    Actions['sj-radix']();
  };
  /* 首次进入时给一个默认配色卡，页面不空 */
  if(!SJ.palette && !SJ._paletteInit){ SJ._paletteInit = true; SJ.palette = paletteFrom(18); }
})();
