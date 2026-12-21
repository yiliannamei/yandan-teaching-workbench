/* ==========================================================
   subject-ai.js · v22.5 中小学全学科在线 AI 工具（扩展 11 个学科）
   ----------------------------------------------------------
   配合 views-subject.js：原 4 个学科（美术 / 英语 / 科学 / 信息科技）保留，
   新增 11 个学科：语文 / 数学 / 道德与法治 / 体育与健康 / 音乐 / 劳动 /
   物理 / 化学 / 生物学 / 历史 / 地理 —— 合计 15 个学科，每个学科都有：
     · 本学科在线 AI 工具（本地规则引擎，输入问题 / 片段 / 情境即可得到结构化建议）
     · 2 个随堂速查 / 练习小工具（公式、口诀、时间轴、口算、节拍器、随机分组…）
   纯前端实现：断网可用、不采集学生个人信息、单文件演示版同样可用。
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || typeof Views === 'undefined') return;

  var ICO = function(i){ return (window.icon ? icon(i) : ''); };
  function esc2(s){ return (window.esc ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s)); }
  function toast2(m){ if(typeof window.toast === 'function') window.toast(m); }
  function readVal(id){ var el = document.getElementById(id); return el ? el.value : ''; }
  function hasAny(t, arr){ for(var i = 0; i < arr.length; i++){ if(t.indexOf(arr[i]) >= 0) return arr[i]; } return ''; }
  function uniq(arr){ var o = [], m = {}; arr.forEach(function(x){ if(x && !m[x]){ m[x] = 1; o.push(x); } }); return o; }

  var SJX = window.SJX = window.SJX || {};
  SJX.subjects = [
    { k: 'chinese', name: '语文', stage: '九年', ico: 'edit', tone: 'coral', desc: '作文点评、阅读提问、诗句成语，语文老师的读写助手' },
    { k: 'math', name: '数学', stage: '九年', ico: 'chart', tone: 'indigo', desc: '口算出题、AI 讲题思路、公式与单位速查' },
    { k: 'morality', name: '道德与法治', stage: '九年', ico: 'shield', tone: 'teal', desc: '情境辨析、规则与法治，德育课堂的讨论助手' },
    { k: 'pe', name: '体育与健康', stage: '九年', ico: 'heart', tone: 'coral', desc: '心率区间、热身清单、随机分队' },
    { k: 'music', name: '音乐', stage: '九年', ico: 'bell', tone: 'violet', desc: '节拍器、唱名速查、合唱声部分组' },
    { k: 'labor', name: '劳动', stage: '九年', ico: 'loop', tone: 'teal', desc: '劳动任务设计、安全自查与小组分工' },
    { k: 'physics', name: '物理', stage: '初中', ico: 'flask', tone: 'indigo', desc: '公式速查、AI 解题思路、速度单位换算' },
    { k: 'chem', name: '化学', stage: '初中', ico: 'flask', tone: 'violet', desc: '方程式速查、实验现象、元素符号' },
    { k: 'bio', name: '生物学', stage: '初中', ico: 'heart', tone: 'teal', desc: '结构功能速查、记忆口诀、显微镜步骤' },
    { k: 'history', name: '历史', stage: '初中', ico: 'clock', tone: 'coral', desc: '朝代时间轴、事件意义、AI 史料问答' },
    { k: 'geo', name: '地理', stage: '初中', ico: 'cloud', tone: 'indigo', desc: '省级简称、地理之最、AI 地理问答' }
  ];
  SJX.toolCount = 31; /* 4 个原学科 10 个工具 + 11 个新学科各 2 个（AI 另计） */

  /* ---------------- 通用小工具渲染 ---------------- */
  function card(ico, title, hint, body, wide){
    return '<section class="card sj-card' + (wide ? ' sj-wide' : '') + '">'
      + '<div class="sj-card-h">' + ICO(ico) + '<b>' + esc2(title) + '</b>' + (hint ? '<span class="sj-hint">' + esc2(hint) + '</span>' : '') + '</div>'
      + body + '</section>';
  }
  function lookupCard(ico, title, hint, rows, tip){
    return card(ico, title, hint,
      '<div class="sj-lookup">' + rows.map(function(r){
        return '<div class="sj-lk"><b>' + esc2(r[0]) + '</b><span>' + esc2(r[1]) + '</span></div>';
      }).join('') + '</div>' + (tip ? '<p class="sj-tip">' + esc2(tip) + '</p>' : ''), true);
  }
  function groupCard(k, title){
    var res = SJX['_grp_' + k] || '';
    return card('users', title || '随机分组', '公平随机 · 课堂即用',
      '<label class="sj-lab" for="sj-g-' + k + '">学生姓名（每行一个，或用逗号分隔）</label>'
      + '<textarea id="sj-g-' + k + '" class="sj-ta" rows="4">李明&#10;王小雨&#10;张浩然&#10;陈思远&#10;刘佳怡&#10;赵子涵&#10;周雨桐&#10;吴俊杰</textarea>'
      + '<div class="sj-row"><label class="sj-lab" for="sj-gn-' + k + '">分组数</label>'
      + '<select id="sj-gn-' + k + '" class="sj-sel"><option>2</option><option selected>3</option><option>4</option><option>5</option><option>6</option></select>'
      + '<button type="button" class="btn sm primary" data-act="sj-group2" data-k="' + k + '">随机分组</button></div>'
      + '<div id="sj-grp-out-' + k + '" class="sj-groups">' + res + '</div>', true);
  }
  var CHK_LS = 'twb_sj_chk_v1';
  function loadChk(){ try{ return JSON.parse(localStorage.getItem(CHK_LS) || '{}') || {}; }catch(e){ return {}; } }
  function saveChk(o){ try{ localStorage.setItem(CHK_LS, JSON.stringify(o)); }catch(e){} }
  SJX.chk = loadChk();
  function checklistCard(k, title, hint, items, tip){
    var st = SJX.chk[k] || {};
    var done = items.filter(function(it){ return st[it[0]] === true; }).length;
    return card('shield', title, hint + ' · 已完成 ' + done + '/' + items.length,
      '<div class="sj-checklist" role="group" aria-label="' + esc2(title) + '">' + items.map(function(it){
        var on = st[it[0]] === true;
        return '<label class="sj-check' + (on ? ' on' : '') + '"><input type="checkbox" data-act="sj-chk" data-k="' + k + '" data-item="' + it[0] + '"' + (on ? ' checked' : '') + '><span>' + esc2(it[1]) + '</span></label>';
      }).join('') + '</div>'
      + '<div class="sj-row"><div class="sj-progress"><i style="width:' + Math.round(done / items.length * 100) + '%"></i></div>'
      + (done ? '<button type="button" class="btn sm ghost" data-act="sj-chk-reset" data-k="' + k + '">清空勾选</button>' : '') + '</div>'
      + (tip ? '<p class="sj-tip">' + esc2(tip) + '</p>' : ''), true);
  }

  /* ---------------- 1. 各学科 AI 规则 ---------------- */
  var AI = {};

  /* 语文：作文片段点评 + 诗句成语推荐 */
  AI.chinese = {
    name: '语文 AI · 读写点评', label: '粘贴一段学生作文 / 句子 / 阅读问题',
    ph: '例如：星期天，我和妈妈去公园，公园里很美丽，花很香，我们很高兴。',
    desc: '自动识别比喻、拟人、排比与成语使用，指出长句、重复用词与标点问题，给出「亮点 / 建议 / 升格」三条点评，并推荐可积累的诗句与成语。',
    ex: ['星期天，我和妈妈去公园，公园里很美丽，花很香，我们很高兴。', '秋天的校园像一幅画，金黄的落叶好像一只只蝴蝶。', '读完《背影》，为什么父亲的背影让作者难忘？'],
    run: function(t){
      var out = [];
      var clean = t.replace(/\s/g, '');
      var len = clean.length;
      if(len < 4) return [{ h: '提示', b: '请先输入一段作文片段或句子（至少 4 个字）。' }];
      var isQuestion = /[？?]$/.test(t.trim()) || /为什么|怎么|怎样|什么|如何/.test(t) && len < 60;
      if(isQuestion){
        var qk = hasAny(t, ['为什么', '怎么', '怎样', '什么', '如何', '体会', '含义', '作用']);
        out.push({ h: '阅读题 · 答题支架', b: '<ol class="sj-ol">'
          + '<li><b>定位</b>：回到原文找到与问题相关的段落 / 句子，圈出关键词「' + esc2(qk || '问题核心') + '」。</li>'
          + '<li><b>联系</b>：这句话写了什么（内容）→ 用了什么写法（修辞 / 描写 / 对比）→ 表达了什么情感或道理。</li>'
          + '<li><b>组织</b>：按「观点 + 文中依据 + 自己的理解」三句话作答，避免只写「因为感动」。</li>'
          + '<li><b>检查</b>：是否分点、是否引用原文、是否答到「情感 / 作用」。</li></ol>' });
        out.push({ h: '课堂追问（引导学生自己说出）', b: '<ul class="sj-ul"><li>这句话如果删掉，文章会有什么不同？</li><li>作者为什么用这个词而不用那个词？</li><li>你在生活中遇到过类似的情境吗？</li></ul>' });
        return out;
      }
      var hasMetaphor = /像|好像|仿佛|犹如|似的|如同|是.*的画卷/.test(t);
      var hasPersonify = /笑|唱|跳舞|招手|点头|醒来|害羞|低语|亲吻|拥抱|诉说/.test(t);
      var hasParallel = (t.match(/[，,].*[，,].*[，,]/g) || []).length > 0 && /像|仿佛|有的|一边|越/.test(t);
      var weak = ['很', '非常', '特别', '十分', '高兴', '开心', '美丽', '好看', '伤心', '难过'];
      var weakHit = weak.filter(function(w){ return t.indexOf(w) >= 0; });
      var longS = t.split(/[。！？!?；;]/).filter(function(s){ return s.replace(/\s/g, '').length > 42; });
      var rep = {};
      ['然后', '就', '很', '非常', '我们'].forEach(function(w){
        var n = t.split(w).length - 1; if(n >= 2) rep[w] = n;
      });
      var idiomsHit = [];
      if(window.PT && PT.IDIOMS){
        PT.IDIOMS.forEach(function(d){ if(t.indexOf(d.w) >= 0) idiomsHit.push(d.w); });
      }
      var bright = [];
      if(hasMetaphor) bright.push('用上了比喻，画面感一下子出来了');
      if(hasPersonify) bright.push('把事物写得会「动」会「说」，有拟人味儿');
      if(hasParallel) bright.push('句子有排比的节奏感');
      if(idiomsHit.length) bright.push('用上了成语「' + uniq(idiomsHit).slice(0, 2).join('、') + '」，用词有积累');
      if(!bright.length) bright.push('能把事情说完整，围绕中心表达，读得明白');
      var sugg = [];
      if(longS.length) sugg.push('有 ' + longS.length + ' 句超过 42 字，建议拆成两三个短句，读起来更有节奏');
      if(Object.keys(rep).length) sugg.push('「' + Object.keys(rep).join('、') + '」重复出现，可换用近义表达或直接删去');
      if(weakHit.length) sugg.push('「' + weakHit.slice(0, 4).join('、') + '」比较笼统，可以换成动作、声音、颜色、气味等细节描写');
      if(!/[。！？!?.]/.test(t)) sugg.push('句末记得加标点，一段话里适当用逗号、句号分开');
      if(!sugg.length) sugg.push('可以再加一句自己的感受或联想，让结尾更有余味');
      var up = t;
      var reps = [['很美丽', '美得像一幅画'], ['很香', '香气扑鼻'], ['很高兴', '高兴得合不拢嘴'], ['非常', '格外'], ['很', '格外'], ['美丽', '美不胜收'], ['好看', '赏心悦目']];
      reps.forEach(function(x){ up = up.split(x[0]).join(x[1]); });
      out.push({ h: '亮点（先肯定）', b: '<ul class="sj-ul"><li>' + bright.map(esc2).join('</li><li>') + '</li></ul>' });
      out.push({ h: '建议（可操作）', b: '<ol class="sj-ol"><li>' + sugg.map(esc2).join('</li><li>') + '</li></ol>' });
      out.push({ h: '升格示例（改一句，不是全篇代写）', b: '<div class="sj-ai-quote">' + esc2(up) + '</div><p class="sj-tip">升格思路：把「很 + 形容词」换成画面 / 动作 / 声音；保留学生原意，只改一两处。</p>' });
      if(window.PT){
        var r = PT.recommend(t, 'both');
        if(r){
          var ps = r.poems.slice(0, 2).map(function(i){ var p = PT.POEMS[i]; return '<li><b>' + esc2(p.q) + '</b> —— ' + esc2(p.a) + '《' + esc2(p.t) + '》<br><small>' + esc2(p.tr) + '</small></li>'; }).join('');
          var ds = r.idioms.slice(0, 3).map(function(i){ var d = PT.IDIOMS[i]; return '<li><b>' + esc2(d.w) + '</b>：' + esc2(d.def) + '</li>'; }).join('');
          out.push({ h: '可以积累的诗句与成语', b: '<ul class="sj-ul sj-ai-poem">' + ps + '</ul><ul class="sj-ul">' + ds + '</ul><p class="sj-tip">想看更多场景诗句，点上方「古诗词 · 成语」进入诗库。</p>' });
        }
      }
      return out;
    }
  };

  /* 数学：讲题思路 + 口算算式 */
  var MATH_RULES = [
    { kw: ['速度', '路程', '时间', '相遇', '追及', '千米', '公里'], name: '行程问题', f: '路程 = 速度 × 时间（s = v t）；速度 = 路程 ÷ 时间；时间 = 路程 ÷ 速度', steps: ['先统一单位（km 与 m、h 与 min 要换算）', '画线段图，标出「谁从哪里出发、方向、时间」', '相遇：路程和 = 速度和 × 时间；追及：路程差 = 速度差 × 时间', '列式后把答案代回原题检验'], warn: '单位不统一是最大失分点；「相向而行」与「同向而行」公式不同。' },
    { kw: ['单价', '总价', '数量', '买', '元', '折扣', '优惠'], name: '价格问题', f: '总价 = 单价 × 数量；单价 = 总价 ÷ 数量；折扣价 = 原价 × 折扣', steps: ['先找「每件多少钱」「买了几件」', '注意是「买几送几」还是「打几折」', '分步列式，写清每一步求的是什么', '检查结果是否合理（不能比原价还贵）'], warn: '「打八折」是原价的 80%，不是减 8 元。' },
    { kw: ['面积', '周长', '长方形', '正方形', '圆', '三角形', '梯形', '平行四边形', '半径', '直径'], name: '图形与面积', f: '长方形：S=ab，C=2(a+b)；正方形：S=a²，C=4a；三角形：S=ah÷2；平行四边形：S=ah；梯形：S=(a+b)h÷2；圆：S=πr²，C=2πr', steps: ['先画图并标出已知条件（单位是否统一）', '看清求的是面积还是周长', '套公式前先确认对应的高 / 底 / 半径', '面积单位是平方，周长单位是长度'], warn: '三角形、梯形别忘「÷2」；圆的半径和直径别弄反。' },
    { kw: ['分数', '百分数', '比例', '比值', '约分', '通分', '折扣'], name: '分数与百分数', f: '分数乘法：分子乘分子、分母乘分母；分数除法：除以一个数等于乘它的倒数；百分数：部分 ÷ 整体 × 100%', steps: ['找准「单位 1」（比谁、占谁、是谁的）', '画线段图或写数量关系式', '单位 1 已知用乘法，未知用方程或除法', '结果化成最简分数 / 百分数'], warn: '「增加了几分之几」与「增加到几分之几」不同。' },
    { kw: ['方程', '解方程', '未知数', 'x', 'X', '等量关系'], name: '方程问题', f: '等式两边同时加、减、乘、除同一个不为 0 的数，等式仍成立', steps: ['设未知数（问什么设什么，或设关键量）', '找等量关系，按「题目怎么读就怎么列」', '去分母 / 去括号 / 移项 / 合并 / 系数化 1', '把解代回原方程检验'], warn: '移项要变号；两边同除以负数时不等号方向要变（不等式）。' },
    { kw: ['平均', '统计', '概率', '可能性', '中位数', '众数', '条形', '折线', '扇形'], name: '统计与概率', f: '平均数 = 总数 ÷ 份数；中位数：排序后取中间；众数：出现次数最多的数', steps: ['先整理数据（排序 / 列表）', '看清问的是平均数、中位数还是众数', '概率 = 符合条件的情况数 ÷ 所有可能情况数', '用「可能 / 一定 / 不可能」描述时要严谨'], warn: '中位数要先排序；平均数容易被极端值影响。' },
    { kw: ['勾股', '直角', '斜边', '平方根', '二次根式'], name: '直角三角形', f: 'a² + b² = c²（c 为斜边）；常见勾股数：3,4,5；5,12,13；6,8,10', steps: ['确认哪个角是直角、哪条是斜边', '写出两直角边的平方和等于斜边平方', '开方时注意取正值', '检验三角形三边关系'], warn: '斜边永远对着直角，别把直角边当斜边。' },
    { kw: ['体积', '容积', '圆柱', '圆锥', '长方体', '正方体', '表面积', '棱长'], name: '立体图形', f: '长方体：V=abh，S=2(ab+ah+bh)；正方体：V=a³，S=6a²；圆柱：V=πr²h，S侧=2πrh；圆锥：V=πr²h÷3', steps: ['画出立体图，标出长宽高 / 半径 / 高', '分清求体积、表面积还是侧面积', '统一单位（1 L = 1000 mL = 1 dm³）', '圆锥体积别忘「÷3」'], warn: '无盖鱼缸只算 5 个面；通风管只算侧面积。' },
    { kw: ['因数', '倍数', '质数', '合数', '公因数', '公倍数', '整除', '余数'], name: '因数与倍数', f: '质数只有 1 和它本身两个因数；合数至少 3 个因数；1 既不是质数也不是合数', steps: ['用短除法分解质因数', '最大公因数取公共质因数的积', '最小公倍数取各质因数的最高次幂之积', '互质的两数最大公因数是 1'], warn: '1 不是质数；「2 是唯一的偶质数」。' }
  ];
  function tryMathExpr(t){
    var s = String(t || '').replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/[，,]/g, '').trim();
    if(!/^[\d\s\+\-\*\/\(\)\.]+$/.test(s)) return null;
    if(!/[+\-*\/]/.test(s)) return null;
    try{
      var v = Function('"use strict";return (' + s + ')')();
      if(typeof v === 'number' && isFinite(v)) return { expr: s, val: Math.round(v * 1e6) / 1e6 };
    }catch(e){}
    return null;
  }
  AI.math = {
    name: '数学 AI · 讲题与思路', label: '输入一道应用题 / 数学问题 / 算式',
    ph: '例如：甲乙两地相距 360 千米，两车同时相向而行，速度分别是 50 和 40 千米/时，几小时相遇？',
    desc: '识别题型（行程 / 价格 / 面积 / 分数 / 方程 / 统计 / 立体图形…），给出等量关系、公式、解题步骤与易错提醒；输入纯算式可直接计算。',
    ex: ['甲乙两地相距 360 千米，两车相向而行，速度分别是 50 和 40 千米/时，几小时相遇？', '一个长方形长 8 厘米，宽 5 厘米，求面积和周长。', '12*8+36/4'],
    run: function(t){
      var out = [];
      var ex = tryMathExpr(t);
      if(ex){
        out.push({ h: '算式计算', b: '<div class="sj-ai-quote">' + esc2(ex.expr) + ' = <b>' + esc2(String(ex.val)) + '</b></div><p class="sj-tip">运算顺序：先乘除后加减，有括号先算括号；同级运算从左到右。</p>' });
        return out;
      }
      var hit = null;
      for(var i = 0; i < MATH_RULES.length; i++){
        if(hasAny(t, MATH_RULES[i].kw)){ hit = MATH_RULES[i]; break; }
      }
      if(!hit){
        out.push({ h: '通用解题四步', b: '<ol class="sj-ol"><li><b>读题</b>：圈出已知量与所求问题，把文字转成数学信息。</li><li><b>找关系</b>：写等量关系式（谁 = 谁 × 谁，或 部分 + 部分 = 整体）。</li><li><b>列式求解</b>：设未知数 → 列式 → 计算，每一步写清单位。</li><li><b>检验</b>：把答案代回原题，看是否符合实际。</li></ol><p class="sj-tip">补充「速度 / 面积 / 分数 / 方程 / 统计」等关键词，AI 会给出对应公式与步骤。</p>' });
        return out;
      }
      var nums = (t.match(/\d+(\.\d+)?/g) || []);
      out.push({ h: '识别题型：' + hit.name, b: '<p class="sj-desc">' + (nums.length ? '题中出现的数：<b>' + esc2(nums.slice(0, 8).join('、')) + '</b>。' : '') + '先确认题目给了哪些量、要求什么量。</p>' });
      out.push({ h: '关键公式 / 等量关系', b: '<div class="sj-ai-quote">' + esc2(hit.f) + '</div>' });
      out.push({ h: '解题步骤', b: '<ol class="sj-ol"><li>' + hit.steps.map(esc2).join('</li><li>') + '</li></ol>' });
      out.push({ h: '易错提醒', b: '<p class="sj-desc">' + ICO('bulb') + ' ' + esc2(hit.warn) + '</p>' });
      return out;
    }
  };

  /* 英语：句型 + 句子检查 */
  var ENG_PATTERNS = [
    { kw: ['课堂', '上课', '开场', 'class'], name: '课堂用语', lines: ['Good morning, class. Let\'s begin today\'s lesson.', 'Please open your books to page 12.', 'Who would like to try? Put up your hand.', 'Work in pairs and share your answers.', 'Well done! Let\'s give him a big hand.'] },
    { kw: ['鼓励', '加油', '表扬', 'good', 'great'], name: '鼓励与表扬', lines: ['You can do it! Keep trying.', 'That\'s a great idea! Well done.', 'I\'m so proud of your progress.', 'Don\'t be afraid of making mistakes.', 'Practice makes perfect.'] },
    { kw: ['问候', '打招呼', 'hello', 'morning'], name: '问候与介绍', lines: ['Hello! Nice to meet you.', 'How are you today? I\'m fine, thank you.', 'My name is Li Ming. I\'m from China.', 'This is my friend, Amy.', 'See you tomorrow! Have a nice day.'] },
    { kw: ['作业', 'homework', '任务'], name: '布置作业', lines: ['For today\'s homework, please finish Exercise 2 on page 15.', 'Read the passage aloud three times.', 'Remember to bring your workbook tomorrow.', 'Hand in your homework before Friday.'] },
    { kw: ['小组', '合作', 'group', 'pair'], name: '小组活动', lines: ['Let\'s work in groups of four.', 'Each group will choose a topic and make a poster.', 'Share your ideas with your partner first.', 'Which group wants to show us first?'] }
  ];
  AI.eng = {
    name: '英语 AI · 句型与纠错', label: '输入中文场景（如「课堂开场」）或一句英文',
    ph: '例如：课堂开场 / I are happy. / She go to school by bike.',
    desc: '中文场景 → 给出可直接用的英文课堂句型（中英对照）；英文句子 → 检查首字母、标点、a/an、主谓一致等常见问题并给出修改建议。',
    ex: ['课堂开场', 'I are happy today.', 'She go to school by bike every day.', '鼓励学生'],
    run: function(t){
      var out = [];
      var isEn = /^[\x00-\x7F\s]+$/.test(t) && /[a-zA-Z]{2,}/.test(t);
      if(!isEn){
        var p = null;
        for(var i = 0; i < ENG_PATTERNS.length; i++){ if(hasAny(t, ENG_PATTERNS[i].kw)){ p = ENG_PATTERNS[i]; break; } }
        if(!p) p = ENG_PATTERNS[0];
        out.push({ h: '场景：' + p.name + '（可直接投屏）', b: '<ul class="sj-ul sj-ai-en">' + p.lines.map(function(l){ return '<li>' + esc2(l) + '</li>'; }).join('') + '</ul><p class="sj-tip">点右上「朗读」或到英语专区用朗读器播放；建议先慢速跟读，再常速齐读。</p>' });
        return out;
      }
      var s = t.trim();
      var issues = [];
      if(/^[a-z]/.test(s)) issues.push('句首字母要大写：' + s.charAt(0).toUpperCase() + s.slice(1));
      if(!/[.!?]$/.test(s)) issues.push('句末要加标点（陈述句用 . 疑问句用 ?）');
      if(/\ba\s+[aeiouAEIOU]/.test(s)) issues.push('元音音素开头的词前用 an，例如 an apple / an hour');
      if(/\ban\s+[bcdfghjklmnpqrstvwxyzBCDFGHJKLMNPQRSTVWXYZ]/.test(s)) issues.push('辅音音素开头的词前用 a，例如 a book / a university');
      if(/\bI\s+(is|are)\b/.test(s)) issues.push('I 后面用 am：I am ...');
      if(/\b(He|She|It)\s+(don't|are|have)\b/.test(s)) issues.push('第三人称单数：He/She/It + is / doesn\'t / has');
      if(/\b(He|She|It)\s+(go|like|play|have|do|watch|study)\b/.test(s)) issues.push('第三人称单数动词要加 -s / -es：goes / likes / plays / has / does');
      if(/\b(they|we|you)\s+(is|was)\b/i.test(s)) issues.push('复数主语用 are / were');
      if(/\s{2,}/.test(s)) issues.push('句中有多余空格，注意单词间只空一格');
      var fixed = s;
      fixed = fixed.replace(/^[a-z]/, function(c){ return c.toUpperCase(); });
      fixed = fixed.replace(/\bI\s+are\b/g, 'I am').replace(/\bI\s+is\b/g, 'I am');
      fixed = fixed.replace(/\b(He|She|It)\s+don't\b/g, function(m, p){ return p + ' doesn\'t'; });
      fixed = fixed.replace(/\ba\s+([aeiouAEIOU])/g, 'an $1');
      if(!/[.!?]$/.test(fixed)) fixed += '.';
      out.push({ h: '原句', b: '<div class="sj-ai-quote">' + esc2(s) + '</div>' });
      out.push({ h: issues.length ? '发现 ' + issues.length + ' 处可改进' : '句子整体规范', b: issues.length ? '<ul class="sj-ul"><li>' + issues.map(esc2).join('</li><li>') + '</li></ul>' : '<p class="sj-desc">首字母、标点、主谓一致都没问题。可以再试着把简单句升级为复合句（because / when / and）。</p>' });
      out.push({ h: '修改建议', b: '<div class="sj-ai-quote">' + esc2(fixed) + '</div><p class="sj-tip">升级表达：good → excellent / wonderful；happy → delighted；very → really / quite。</p>' });
      return out;
    }
  };

  /* 道德与法治：情境辨析 */
  var MORAL = [
    { kw: ['抄作业', '作弊', '说谎', '撒谎', '拾金不昧', '诚信', '答应'], theme: '诚信', angles: ['抄作业看似省事，却掩盖了真实的学习问题', '诚信是对自己负责，也是对老师、同学负责', '犯错不可怕，主动说明并改正才是成长'], basis: '社会主义核心价值观「诚信」；《中小学生守则》「诚实守信，言行一致」', action: ['把不会的题圈出来，当天请教老师或同学', '作业独立完成，实在不会可以写清思路到哪一步', '答应别人的事记在本子上，做到有回音'], qs: ['如果你看到同桌在抄作业，你会怎么做？', '「善意的谎言」算不算不诚信？说说理由。'] },
    { kw: ['闯红灯', '插队', '校规', '规则', '排队', '秩序', '守则'], theme: '规则意识', angles: ['规则不是限制，而是保护每个人的安全与公平', '一个人不守规则，可能让很多人承担风险', '守规则要从没人看见的时候做起'], basis: '《道路交通安全法》；《中小学生守则》「遵守国法校纪，自觉礼让排队」', action: ['过马路走斑马线，红灯停绿灯行', '课间不追逐打闹，上下楼梯靠右行', '排队时不插队，主动礼让他人'], qs: ['为什么说「规则是自由的边界」？', '校园里哪一条规则最容易被忽视？怎样改进？'] },
    { kw: ['网络', '手机', '游戏', '陌生人', '隐私', '沉迷', '上网', '诈骗', '充值'], theme: '网络素养与安全', angles: ['网络方便快捷，但信息真假需要辨别', '个人隐私（姓名、住址、照片、验证码）不能随便给', '控制上网时间，做网络的主人而不是奴隶'], basis: '《未成年人保护法》网络保护专章；《全国青少年网络文明公约》', action: ['不随意添加陌生人，不透露家庭住址和验证码', '遇到网络欺凌截图保存，告诉家长和老师', '每天约定上网时间，睡前不刷手机'], qs: ['网友约你线下见面，你会怎么处理？', '看到一条「转发就能中奖」的消息，你会先做什么？'] },
    { kw: ['欺凌', '嘲笑', '起外号', '打架', '孤立', '安全', '欺负'], theme: '校园安全与友善', angles: ['起侮辱性外号、孤立同学都属于校园欺凌', '旁观者的沉默会纵容欺凌，勇敢报告是帮助', '遇到危险先保护自己，再寻求成人帮助'], basis: '《未成年人保护法》学生欺凌防控制度；《中小学生守则》「友爱同学，平等待人」', action: ['不参与、不围观、不传播，及时告诉老师', '看到同学被欺负，陪他一起去找老师', '与人发生矛盾先冷静，用「我信息」表达感受'], qs: ['「只是开个玩笑」算不算欺凌？边界在哪里？', '如果你是被欺凌的同学，最希望别人怎么帮你？'] },
    { kw: ['值日', '责任', '担当', '班级', '家务', '集体', '班干部'], theme: '责任与担当', angles: ['责任就是把分内的事认真做好，不推给别人', '班级的事人人有责，集体的荣誉靠每个人', '担当不仅是做好事，也包括勇于承认不足'], basis: '社会主义核心价值观「敬业」「友善」；《中小学生守则》「热爱劳动，主动分担家务」', action: ['值日当天提前到校，把分工做到位', '看到地上有纸屑主动捡起，不推给值日生', '班干部带头示范，服务同学而不是管同学'], qs: ['「不是我的错」能不能成为不负责的理由？', '你为班级做过哪件小事，现在想起来还很自豪？'] },
    { kw: ['朋友', '友谊', '吵架', '矛盾', '闹别扭', '道歉'], theme: '友谊与交往', angles: ['真正的友谊建立在尊重与真诚之上', '发生矛盾时先听对方把话说完，再表达自己', '朋友犯错时善意提醒，而不是一味迁就'], basis: '《中小学生守则》「尊敬师长，友爱同学」；社会主义核心价值观「友善」', action: ['发生争执先冷静三分钟，再说「我感到……因为……」', '主动道歉不等于认输，而是珍惜这段友谊', '尊重朋友的隐私和选择，不强迫不孤立'], qs: ['好朋友让你帮他隐瞒错误，你会怎么办？', '怎样拒绝朋友不合理的要求又不伤害感情？'] },
    { kw: ['垃圾', '分类', '环保', '节约', '浪费', '光盘', '低碳', '水'], theme: '环保与节约', angles: ['垃圾是放错地方的资源，分类能减少污染', '节约每一滴水、每一度电、每一粒粮食', '保护环境从身边小事做起，人人有责'], basis: '《环境保护法》；《中小学生守则》「勤俭节约，保护环境」', action: ['按可回收物 / 厨余 / 有害 / 其他四类投放垃圾', '自带水杯，双面用纸，随手关灯关水', '吃饭按需取量，践行「光盘行动」'], qs: ['为什么说「垃圾分类是新时尚」？', '校园里哪一处浪费最严重？设计一个改进方案。'] },
    { kw: ['未成年', '法律', '权利', '保护', '违法', '犯罪', '宪法'], theme: '法律与保护', angles: ['法律既保护未成年人，也约束未成年人的行为', '权利和义务是统一的，享受权利也要履行义务', '遇到侵害要学会用法律武器保护自己'], basis: '《未成年人保护法》《预防未成年人犯罪法》《宪法》', action: ['记住 110 / 12355 青少年服务热线等求助渠道', '不参与打架斗殴、敲诈勒索等违法行为', '遇到侵害及时告诉家长、老师或报警'], qs: ['未成年人犯错要不要承担法律责任？', '「法不责众」的说法对不对？为什么？'] },
    { kw: ['尊重', '歧视', '嘲笑', '差异', '平等', '包容'], theme: '尊重与平等', angles: ['每个人都有自己的特点，差异不等于高低', '尊重体现在称呼、倾听和不随意评价', '嘲笑他人的外貌、口音、成绩是不尊重的表现'], basis: '社会主义核心价值观「平等」「公正」；《中小学生守则》「平等待人」', action: ['不给同学起外号，不拿别人的短处开玩笑', '认真倾听不同意见，不随意打断', '主动帮助有困难的同学，而不是围观'], qs: ['「开玩笑」和「不尊重」的界限在哪里？', '如果班级里有同学被孤立，你能做什么？'] },
    { kw: ['国旗', '祖国', '爱国', '升旗', '国歌', '国庆'], theme: '爱国与责任', angles: ['爱国不是口号，而是从尊重国旗、国歌做起', '爱国体现在认真学习、爱护公物、遵守公德', '少年强则国强，个人的成长与国家的发展相连'], basis: '《国旗法》《国歌法》；社会主义核心价值观「爱国」', action: ['升旗时肃立、行注目礼，不嬉笑打闹', '唱国歌时声音洪亮、态度庄重', '把爱国落到行动：好好学习，爱护校园'], qs: ['升旗仪式上应该注意哪些礼仪？', '小学生能为国家做什么？说说你的想法。'] }
  ];
  AI.morality = {
    name: '道法 AI · 情境辨析', label: '描述一个生活 / 校园情境或困惑',
    ph: '例如：同桌考试时想看我的答案，我该怎么拒绝？',
    desc: '识别情境主题（诚信 / 规则 / 网络 / 安全 / 责任 / 友谊 / 环保 / 法律 / 尊重 / 爱国），给出辨析角度、规则与法律依据、行动建议和课堂讨论题。',
    ex: ['同桌考试时想看我的答案，我该怎么拒绝？', '有同学在班级群里给同学起外号、发丑照。', '看到水龙头一直在流水，要不要去关？', '网友说送游戏皮肤，让我发验证码。'],
    run: function(t){
      var hit = null;
      for(var i = 0; i < MORAL.length; i++){ if(hasAny(t, MORAL[i].kw)){ hit = MORAL[i]; break; } }
      if(!hit) hit = MORAL[4];
      return [
        { h: '主题：' + hit.theme, b: '<p class="sj-desc">情境关键词已匹配到「' + esc2(hit.theme) + '」，建议从「是什么 → 为什么 → 怎么做」三层展开讨论。</p>' },
        { h: '辨析角度', b: '<ul class="sj-ul"><li>' + hit.angles.map(esc2).join('</li><li>') + '</li></ul>' },
        { h: '依据（规则 / 法律 / 价值观）', b: '<div class="sj-ai-quote">' + esc2(hit.basis) + '</div>' },
        { h: '行动建议', b: '<ol class="sj-ol"><li>' + hit.action.map(esc2).join('</li><li>') + '</li></ol>' },
        { h: '课堂讨论题', b: '<ul class="sj-ul"><li>' + hit.qs.map(esc2).join('</li><li>') + '</li></ul>' }
      ];
    }
  };

  /* 科学：探究框架 */
  var SCI_TOPIC = [
    { kw: ['植物', '种子', '发芽', '叶子', '光合', '花', '根'], name: '植物', mat: '种子 / 盆栽、清水、湿纸巾、尺子、记录表', steps: ['取几粒相同种子，分成有水和无水两组', '每天同一时间观察并测量芽的长度', '记录叶、根、茎的变化，画简图', '比较两组数据，找出影响发芽的条件'], safe: '不随意品尝植物；接触泥土后洗手。' },
    { kw: ['水', '蒸发', '沸腾', '凝结', '溶解', '浮力', '沉', '冰'], name: '水的三态与性质', mat: '烧杯、水、温度计、冰块、食盐、搅拌棒', steps: ['观察冰块融化前后的温度与状态', '加热水至沸腾，记录温度变化（注意用酒精灯规范）', '比较食盐在冷水和热水中的溶解速度', '画出水→水蒸气→水的循环示意'], safe: '加热时用试管夹 / 护目镜，不触摸热器具。' },
    { kw: ['空气', '风', '气压', '氧气', '二氧化碳'], name: '空气', mat: '塑料袋、气球、蜡烛、集气瓶、澄清石灰水', steps: ['用塑料袋兜空气，感受空气的存在', '蜡烛罩上烧杯，观察火焰熄灭过程', '把呼出气体通入澄清石灰水，观察变浑浊', '归纳空气的成分与作用'], safe: '用火实验须在教师指导下进行，远离可燃物。' },
    { kw: ['光', '影子', '反射', '折射', '彩虹', '镜子', '透镜'], name: '光现象', mat: '手电筒、平面镜、三棱镜、白纸、水盆', steps: ['改变手电筒角度，观察影子长短变化', '用平面镜把光反射到墙上，画出入射与反射光线', '让阳光穿过三棱镜，观察色散', '记录现象并尝试解释'], safe: '不用激光直射眼睛。' },
    { kw: ['电', '电路', '电池', '灯泡', '开关', '导体', '绝缘体'], name: '简单电路', mat: '电池、导线、小灯泡、开关、铜片 / 塑料片', steps: ['连接一个简单回路，让灯泡亮起来', '接入开关，观察通断', '分别接入铜片、塑料片，判断导体与绝缘体', '画出电路图并标注'], safe: '只用干电池，不接触家用电源；短路时立即断开。' },
    { kw: ['磁', '磁铁', '指南针', '磁极'], name: '磁现象', mat: '条形磁铁、回形针、小车、指南针', steps: ['用磁铁靠近不同材料，记录能否吸引', '观察 N 极与 S 极的相互作用', '做「磁铁小车」实验，感受磁力隔空作用', '用指南针辨认方向'], safe: '远离手机、手表等易受磁影响的物品。' },
    { kw: ['力', '重力', '摩擦', '弹簧', '斜面', '平衡'], name: '力与运动', mat: '弹簧秤、钩码、小车、斜面、毛巾', steps: ['用弹簧秤测量物体重力', '改变斜面材质，比较小车滑行距离', '探究摩擦力与接触面粗糙程度的关系', '记录数据并画出简单图表'], safe: '钩码轻拿轻放，避免砸伤。' },
    { kw: ['声音', '振动', '音调', '响度', '鼓', '音叉'], name: '声音', mat: '音叉、鼓、尺子、水盆、纸屑', steps: ['敲击音叉放入水中，观察水花（振动）', '改变尺子伸出桌面的长度，听音调变化', '用不同力度敲鼓，观察纸屑跳动（响度）', '归纳声音由振动产生'], safe: '不大声喧哗，保护听力。' },
    { kw: ['天气', '温度', '雨', '云', '风', '季节'], name: '天气与观测', mat: '温度计、雨量器、风向标、记录表', steps: ['每天同一时间测量气温并记录', '用雨量器收集降水，记录降水量', '观察云量、风向，坚持一周', '用图表整理数据，找规律'], safe: '户外观察注意防晒、防雨，不单独行动。' },
    { kw: ['动物', '昆虫', '鱼', '鸟', '蚕', '饲养'], name: '动物观察', mat: '放大镜、饲养盒、食物、记录本', steps: ['确定观察对象，画出外形特征', '记录它的食性、活动时间与行为', '连续观察一周，写下变化', '交流发现，提出新问题'], safe: '不捕捉野生保护动物；接触后洗手。' }
  ];
  AI.sci = {
    name: '科学 AI · 探究设计', label: '输入一个科学问题或现象',
    ph: '例如：种子发芽需要哪些条件？/ 为什么夏天影子变短？',
    desc: '根据问题生成「提出问题 → 猜想 → 材料 → 步骤 → 记录 → 结论」的探究框架，并附安全提示，可直接用于备课与实验单。',
    ex: ['种子发芽需要哪些条件？', '怎样让鸡蛋浮起来？', '为什么会有影子？', '磁铁能吸引哪些物体？'],
    run: function(t){
      var hit = null;
      for(var i = 0; i < SCI_TOPIC.length; i++){ if(hasAny(t, SCI_TOPIC[i].kw)){ hit = SCI_TOPIC[i]; break; } }
      var name = hit ? hit.name : '自主探究';
      var mat = hit ? hit.mat : '根据猜想准备简单材料（记录表、尺子、容器等）';
      var steps = hit ? hit.steps : ['明确要研究的问题，写出猜想', '设计对比实验：只改变一个条件，其他条件相同', '准备材料，按步骤操作并观察', '记录数据 / 画图，分析并得出结论'];
      var safe = hit ? hit.safe : '使用剪刀、玻璃器皿、加热设备时须在教师指导下操作。';
      return [
        { h: '探究主题：' + name, b: '<p class="sj-desc">问题：' + esc2(t.trim()) + '</p>' },
        { h: '我的猜想', b: '<ul class="sj-ul"><li>我猜……因为……</li><li>可能影响结果的变量有：</li></ul>' },
        { h: '材料准备', b: '<div class="sj-ai-quote">' + esc2(mat) + '</div>' },
        { h: '实验步骤', b: '<ol class="sj-ol"><li>' + steps.map(esc2).join('</li><li>') + '</li></ol>' },
        { h: '观察记录表（可抄到黑板）', b: '<div class="sj-ai-table"><table><thead><tr><th>次数</th><th>条件</th><th>观察到的现象</th><th>我的发现</th></tr></thead><tbody><tr><td>1</td><td></td><td></td><td></td></tr><tr><td>2</td><td></td><td></td><td></td></tr><tr><td>3</td><td></td><td></td><td></td></tr></tbody></table></div>' },
        { h: '安全提示', b: '<p class="sj-desc">' + ICO('shield') + ' ' + esc2(safe) + '</p>' }
      ];
    }
  };

  /* 信息科技：算法思维 */
  var IT_CONCEPT = [
    { kw: ['算法', '步骤', '流程', '分解'], name: '算法', def: '算法是解决问题的清晰步骤，具有有穷性、确定性、可行性。', eg: '泡一杯茶：烧水 → 洗杯 → 放茶叶 → 倒水 → 等待。', task: '把「整理书包」写成 5 步算法，和同学比一比谁更清晰。' },
    { kw: ['循环', '重复', 'for', 'while'], name: '循环', def: '当条件满足时重复执行一段指令，减少重复书写。', eg: '每天背 5 个单词，重复 20 天，就是循环。', task: '用循环描述「给全班 40 位同学依次发作业本」。' },
    { kw: ['分支', '判断', '如果', 'if', '条件'], name: '分支', def: '根据条件是否成立，选择执行不同的指令。', eg: '如果下雨，就带伞；否则，不带伞。', task: '为「过马路」写出分支判断（绿灯 / 红灯）。' },
    { kw: ['变量', '赋值', '数据'], name: '变量', def: '变量是存放数据的「盒子」，可以读取和修改。', eg: 'score = 0；每次答对 score = score + 1。', task: '用变量记录一次跳绳比赛的次数。' },
    { kw: ['二进制', '编码', 'ASCII', '进制'], name: '二进制与编码', def: '计算机用 0 和 1 表示信息；1 位二进制叫 1 比特，8 位是 1 字节。', eg: '十进制 65 对应二进制 1000001，是字母 A 的 ASCII 码。', task: '把班级人数、自己的学号写成二进制（可用「学科工具 → 信息科技」进制互转验证）。' },
    { kw: ['网络', 'IP', '协议', '服务器', '网址', 'HTTP'], name: '网络', def: '计算机网络把设备连接起来，按协议交换数据；IP 地址标识设备，域名方便记忆。', eg: '打开网页 = 浏览器向服务器发请求，服务器返回页面。', task: '画出「教室电脑访问校园网站」的数据流动路径。' },
    { kw: ['人工智能', 'AI', '大模型', '机器学习', '识别'], name: '人工智能', def: '人工智能让机器模拟人的感知、学习与决策，需要大量数据和算法训练。', eg: '语音输入把说话转成文字；图像识别分辨猫和狗。', task: '举一个身边的 AI 例子，说说它可能用到哪些数据。' },
    { kw: ['文件', '文件夹', '保存', '备份', '扩展名'], name: '文件管理', def: '文件按类型有扩展名（.docx / .png / .mp4），文件夹用于分类整理。', eg: '按「学科—学期—作业」三层建文件夹。', task: '给自己的学习资料设计一套文件夹命名规则。' }
  ];
  AI.it = {
    name: '信息科技 AI · 算法与概念', label: '输入一个任务或概念词',
    ph: '例如：统计全班同学的身高 / 什么是循环？/ 怎么整理电脑文件？',
    desc: '输入任务 → 拆解为「输入—处理—输出」步骤与伪代码；输入概念 → 给出通俗解释、生活例子与课堂小任务。',
    ex: ['统计全班同学的身高', '什么是循环？', '二进制是什么意思？', '怎样整理学习资料文件夹？'],
    run: function(t){
      var hit = null;
      for(var i = 0; i < IT_CONCEPT.length; i++){ if(hasAny(t, IT_CONCEPT[i].kw)){ hit = IT_CONCEPT[i]; break; } }
      if(hit){
        return [
          { h: '概念：' + hit.name, b: '<div class="sj-ai-quote">' + esc2(hit.def) + '</div>' },
          { h: '生活中的例子', b: '<p class="sj-desc">' + esc2(hit.eg) + '</p>' },
          { h: '课堂小任务', b: '<p class="sj-desc">' + ICO('task') + ' ' + esc2(hit.task) + '</p>' }
        ];
      }
      return [
        { h: '任务拆解（输入 → 处理 → 输出）', b: '<ol class="sj-ol"><li><b>输入</b>：完成任务需要哪些数据？（如姓名、身高）</li><li><b>处理</b>：怎样一步步计算 / 判断？（先……再……最后……）</li><li><b>输出</b>：最后要得到什么结果？（表格 / 排名 / 提示）</li></ol>' },
        { h: '伪代码示例', b: '<div class="sj-ai-code">开始\n  输入 数据列表\n  初始化 结果 = 0\n  对于 每个数据：\n    如果 满足条件：\n      结果 = 结果 + 1\n  输出 结果\n结束</div>' },
        { h: '可以这样追问', b: '<ul class="sj-ul"><li>哪一步可以改成循环？</li><li>哪一步需要分支判断？</li><li>如果数据错了，程序会怎样？</li></ul>' }
      ];
    }
  };

  /* 体育与健康 */
  AI.pe = {
    name: '体育与健康 AI · 运动处方', label: '输入年龄、运动项目与时长',
    ph: '例如：12 岁，跳绳 20 分钟，想提高耐力',
    desc: '按「最大心率 = 220 − 年龄」估算热身 / 中等 / 高强度心率区间，给出热身、主体、放松建议与安全提醒。',
    ex: ['12 岁，跳绳 20 分钟', '小学生 400 米跑前怎么热身？', '10 岁，篮球课 40 分钟'],
    run: function(t){
      var m = t.match(/(\d{1,2})\s*岁/);
      var age = m ? parseInt(m[1], 10) : 12;
      if(age < 6 || age > 18) age = 12;
      var max = 220 - age;
      var proj = hasAny(t, ['跳绳', '跑步', '400', '800', '耐力', '长跑', '足球', '篮球', '游泳', '体操', '跳远', '仰卧']);
      var warm = '5–8 分钟：慢跑 2 圈 → 关节活动（颈、肩、腰、膝、踝）→ 动态拉伸（高抬腿、开合跳各 2 组）';
      var main = proj ? '以「' + esc2(proj) + '」为主项：先技术练习 8 分钟，再分组练习 / 比赛 15 分钟，组间休息 1–2 分钟' : '主体练习 15–20 分钟：中等强度持续运动 + 2–3 组短时加速';
      return [
        { h: '心率区间（年龄 ' + age + ' 岁，最大心率约 ' + max + ' 次/分）', b: '<div class="sj-ai-table"><table><thead><tr><th>强度</th><th>心率范围</th><th>感觉</th><th>用途</th></tr></thead><tbody>'
          + '<tr><td>热身 / 放松</td><td>' + Math.round(max * 0.5) + '–' + Math.round(max * 0.6) + ' 次/分</td><td>能轻松说话</td><td>课前热身、课后放松</td></tr>'
          + '<tr><td>中等强度</td><td>' + Math.round(max * 0.6) + '–' + Math.round(max * 0.7) + ' 次/分</td><td>能说话但唱不了歌</td><td>耐力训练、跳绳、慢跑</td></tr>'
          + '<tr><td>高强度</td><td>' + Math.round(max * 0.7) + '–' + Math.round(max * 0.85) + ' 次/分</td><td>呼吸急促</td><td>短时冲刺、比赛</td></tr>'
          + '</tbody></table></div><p class="sj-tip">心率仅为估算，以学生自我感觉与教师观察为准；有基础疾病的学生按医嘱调整。</p>' },
        { h: '热身（' + warm.length + ' 字）', b: '<p class="sj-desc">' + esc2(warm) + '</p>' },
        { h: '主体练习', b: '<p class="sj-desc">' + main + '</p>' },
        { h: '放松与安全', b: '<ul class="sj-ul"><li>课后 3–5 分钟静态拉伸 + 深呼吸，及时补水（少量多次）。</li><li>穿运动鞋、系紧鞋带；口袋不放钥匙等硬物。</li><li>出现头晕、胸闷、心慌立即停止并报告老师。</li><li>运动前 1 小时不饱食，运动后不立即坐下或冲冷水。</li></ul>' }
      ];
    }
  };

  /* 音乐 */
  var SOLFEGE = { '1': 'do', '2': 're', '3': 'mi', '4': 'fa', '5': 'sol', '6': 'la', '7': 'si', '0': '休止（停一拍）' };
  AI.music = {
    name: '音乐 AI · 简谱与节拍', label: '输入简谱片段或节拍 / 情绪关键词',
    ph: '例如：1 2 3 1 / 三拍子适合什么歌？/ 想给《小星星》设计节奏',
    desc: '输入简谱数字 → 唱名对照与拍数提示；输入节拍或情绪词 → 拍号、速度与课堂活动建议。',
    ex: ['1 2 3 1 5 5 6', '三拍子适合什么歌？', '六一合唱怎么排队形？'],
    run: function(t){
      var out = [];
      var digits = t.replace(/[^0-7]/g, '');
      if(digits.length >= 2 && /[0-7]/.test(t) && !/拍子|节拍|情绪|合唱|队形/.test(t)){
        var rows = [];
        for(var i = 0; i < digits.length; i++){
          var d = digits.charAt(i);
          rows.push('<span class="sj-note"><b>' + d + '</b><i>' + SOLFEGE[d] + '</i></span>');
        }
        out.push({ h: '唱名对照（简谱 1 = do）', b: '<div class="sj-notes">' + rows.join('') + '</div><p class="sj-tip">唱名用首调唱名法：1 do、2 re、3 mi、4 fa、5 sol、6 la、7 si；数字上方加点高八度，下方加点低八度，数字下加横线为八分音符。</p>' });
        return out;
      }
      var beat = hasAny(t, ['三拍', '3/4', '圆舞曲', '摇篮', '二拍', '2/4', '进行曲', '四拍', '4/4', '六八', '6/8']);
      if(beat){
        var info = /三拍|3\/4|圆舞曲/.test(t) ? { n: '3/4 拍', d: '每小节 3 拍，强弱规律「强—弱—弱」，适合圆舞曲、抒情歌曲。', v: '中速 80–100 拍/分', act: '让学生三人一组手拉手感受「强—弱—弱」，再为歌曲设计简单舞步。' }
          : /二拍|2\/4|进行曲/.test(t) ? { n: '2/4 拍', d: '每小节 2 拍，强弱规律「强—弱」，适合进行曲、儿童歌曲。', v: '进行曲 100–120 拍/分', act: '原地踏步 + 拍手，第一拍拍手、第二拍拍腿，感受进行曲的节奏。' }
          : /六八|6\/8/.test(t) ? { n: '6/8 拍', d: '每小节 6 拍，常按两大拍感受，适合摇篮曲、船歌。', v: '较慢 60–80 拍/分', act: '左右轻摆身体，感受「大—大」的摇曳感。' }
          : { n: '4/4 拍', d: '每小节 4 拍，强弱规律「强—弱—次强—弱」，最常用。', v: '中速 80–110 拍/分', act: '用「拍手—拍腿—拍手—拍腿」为歌曲伴奏，再尝试加入沙锤。' };
        out.push({ h: '拍号建议：' + info.n, b: '<p class="sj-desc">' + esc2(info.d) + '</p><p class="sj-desc">速度参考：' + esc2(info.v) + '</p><p class="sj-desc">' + ICO('bulb') + ' 课堂活动：' + esc2(info.act) + '</p><p class="sj-tip">可用下方「节拍器」设定速度，先听 4 拍再跟唱。</p>' });
        return out;
      }
      out.push({ h: '合唱 / 队形建议', b: '<ul class="sj-ul"><li>按声部（高、低声部）分左右两列，声部长站在本声部前方。</li><li>队形呈弧形，后排比前排高半个头；指挥站在弧心正前方。</li><li>先分声部练熟，再合练；合练时先慢速，再逐步提速。</li></ul><p class="sj-tip">输入「三拍子」「进行曲」「简谱 1 2 3」等可得到更具体的建议。</p>' });
      return out;
    }
  };

  /* 劳动 */
  var LABOR = [
    { kw: ['打扫', '教室', '值日', '擦', '扫地', '拖地', '整理'], name: '教室清洁与整理', mat: '扫帚、拖把、抹布、垃圾袋、手套', steps: ['开窗通风，把桌面物品归位', '从里到外、从上到下扫地，垃圾装袋', '拧干拖把拖地，注意地面防滑', '擦拭桌椅、窗台、黑板槽，抹布分类使用', '工具清洗归位，检查水电门窗'], safe: '不站在椅子上擦高处；地面湿滑放警示牌；清洁剂不混用。', eval: ['地面无纸屑、无水渍', '桌椅整齐、桌面清空', '工具归位、垃圾入桶'] },
    { kw: ['种植', '种菜', '浇花', '花盆', '园艺', '种子', '浇水'], name: '种植与养护', mat: '花盆 / 种植箱、营养土、种子或幼苗、喷壶、标签', steps: ['选种：按季节选择易活的植物', '装土、播种或移栽，浇透水', '贴标签写明名称与日期', '每天观察并记录浇水、光照', '记录生长变化，定期松土'], safe: '使用小铲子注意安全；接触泥土后洗手；不随意采摘校园植物。', eval: ['按时浇水并记录', '植物长势良好', '观察记录完整'] },
    { kw: ['做饭', '烹饪', '炒', '煮', '包饺子', '烘焙', '洗碗'], name: '烹饪与家务', mat: '食材、砧板、刀具、锅具、围裙、抹布', steps: ['洗净双手，系好围裙', '食材清洗、切配（在成人指导下用刀）', '按步骤烹饪，注意火候与时间', '装盘、整理台面、清洗餐具', '和家人一起品尝并评价'], safe: '用刀用火必须有成人陪同；油锅起火用锅盖盖灭；防止烫伤。', eval: ['操作规范、卫生', '成品完成度', '台面整洁、主动收拾'] },
    { kw: ['手工', '制作', '折纸', '剪纸', '编织', '木工'], name: '手工制作', mat: '彩纸、剪刀、胶水、尺子、废旧材料', steps: ['确定作品主题，画出简单草图', '测量、裁剪（剪刀口不对人）', '粘贴 / 组装，注意结构稳固', '装饰美化，写作品说明', '清理桌面，废料分类'], safe: '使用剪刀、美工刀注意安全；胶水不入口、不接触眼睛。', eval: ['作品完整、有创意', '制作过程安全规范', '桌面与地面干净'] },
    { kw: ['志愿', '服务', '社区', '公益', '帮助'], name: '志愿服务', mat: '志愿服、手套、垃圾夹、宣传单', steps: ['明确服务任务与安全边界', '分组、分工，确定组长', '按计划开展服务（如垃圾分类宣传）', '记录服务过程与感受', '分享交流、提出改进'], safe: '不单独行动；不进入危险区域；遇到问题找带队老师。', eval: ['服务态度与参与度', '合作与沟通', '服务记录与反思'] }
  ];
  AI.labor = {
    name: '劳动 AI · 任务设计', label: '输入劳动主题（打扫 / 种植 / 烹饪 / 手工 / 志愿服务…）',
    ph: '例如：三年级 教室大扫除 / 阳台种小葱 / 学会煮面条',
    desc: '根据劳动主题生成「目标—材料—步骤—安全—评价」五段式任务单，可直接用于劳动课备课与家务清单。',
    ex: ['三年级 教室大扫除', '阳台种小葱', '学会煮面条', '社区垃圾分类志愿服务'],
    run: function(t){
      var hit = null;
      for(var i = 0; i < LABOR.length; i++){ if(hasAny(t, LABOR[i].kw)){ hit = LABOR[i]; break; } }
      if(!hit) hit = LABOR[0];
      var m = t.match(/(\d|一|二|三|四|五|六|七|八|九)/);
      return [
        { h: '任务：' + hit.name, b: '<p class="sj-desc">主题：' + esc2(t.trim()) + '。建议时长 40 分钟（含 5 分钟总结）。</p>' },
        { h: '劳动目标', b: '<ul class="sj-ul"><li>掌握「' + esc2(hit.name) + '」的基本方法与顺序</li><li>养成认真负责、合作互助的劳动习惯</li><li>体会劳动创造美好生活，珍惜劳动成果</li></ul>' },
        { h: '材料准备', b: '<div class="sj-ai-quote">' + esc2(hit.mat) + '</div>' },
        { h: '操作步骤', b: '<ol class="sj-ol"><li>' + hit.steps.map(esc2).join('</li><li>') + '</li></ol>' },
        { h: '安全提醒', b: '<p class="sj-desc">' + ICO('shield') + ' ' + esc2(hit.safe) + '</p>' },
        { h: '评价量表（自评 / 互评）', b: '<div class="sj-ai-table"><table><thead><tr><th>评价项</th><th>★★★</th><th>★★</th><th>★</th></tr></thead><tbody>' + hit.eval.map(function(e){ return '<tr><td>' + esc2(e) + '</td><td>完全做到</td><td>基本做到</td><td>需努力</td></tr>'; }).join('') + '</tbody></table></div>' }
      ];
    }
  };

  /* 物理 */
  var PHY = [
    { kw: ['速度', '路程', '时间', '匀速', 'km/h', 'm/s'], name: '速度', f: 'v = s / t', d: ['s：路程（m）', 't：时间（s）', 'v：速度（m/s）'], steps: ['统一单位：1 m/s = 3.6 km/h', '路程与时间对应同一物体、同一段运动', '变速运动用平均速度 = 总路程 ÷ 总时间'], warn: 'km/h 化 m/s 除以 3.6，别乘反。' },
    { kw: ['密度', '质量', '体积', 'g/cm', 'kg/m'], name: '密度', f: 'ρ = m / V', d: ['m：质量（kg）', 'V：体积（m³）', 'ρ：密度（kg/m³）'], steps: ['1 g/cm³ = 1000 kg/m³', '测固体密度：先测质量，再测体积', '测液体密度：先测烧杯质量，再测总质量，注意误差'], warn: '水的密度 1.0×10³ kg/m³，即 1 g/cm³。' },
    { kw: ['重力', 'g=', '牛顿', '重量'], name: '重力', f: 'G = m g（g ≈ 9.8 N/kg，粗略取 10 N/kg）', d: ['m：质量（kg）', 'G：重力（N）'], steps: ['质量不随位置改变，重力随 g 改变', '先算重力再算支持力 / 摩擦力', '受力分析画示意图'], warn: '质量单位是 kg，重力单位是 N，不能混写。' },
    { kw: ['压强', '压力', '受力面积', '帕'], name: '压强', f: 'p = F / S', d: ['F：压力（N）', 'S：受力面积（m²）', 'p：压强（Pa）'], steps: ['压力不一定等于重力（斜面、手压墙）', '受力面积是实际接触面积', '增大压强：增大压力或减小受力面积'], warn: '1 Pa = 1 N/m²；面积单位要化成 m²。' },
    { kw: ['液体压强', '深度', '连通器', 'ρgh'], name: '液体压强', f: 'p = ρ g h', d: ['ρ：液体密度（kg/m³）', 'h：到液面的竖直深度（m）'], steps: ['h 是到自由液面的竖直距离，不是到容器底', '同一深度各方向压强相等', '连通器液面相平'], warn: '深度 h 不是高度，也不是斜长。' },
    { kw: ['浮力', '漂浮', '悬浮', '下沉', '阿基米德', '排开'], name: '浮力', f: 'F浮 = ρ液 g V排（称重法：F浮 = G − F示）', d: ['V排：排开液体的体积（m³）'], steps: ['先判断状态：漂浮 / 悬浮 / 下沉', '漂浮、悬浮：F浮 = G；下沉：F浮 < G', 'V排 与 V物 的关系要看是否浸没'], warn: '漂浮时 V排 < V物，别直接用物体体积。' },
    { kw: ['功', '做功', '焦耳', 'W='], name: '功', f: 'W = F s', d: ['F：力（N）', 's：沿力方向移动的距离（m）', 'W：功（J）'], steps: ['力与距离必须同方向', '不做功的三种情况：不动、垂直、惯性', '总功 = 有用功 + 额外功'], warn: '提着物体水平走，提力不做功。' },
    { kw: ['功率', '瓦', '千瓦', 'P='], name: '功率', f: 'P = W / t', d: ['W：功（J）', 't：时间（s）', 'P：功率（W）'], steps: ['功率表示做功快慢', 'P = F v（匀速时）', '1 kW = 1000 W'], warn: '功率大不等于做功多，还要看时间。' },
    { kw: ['机械效率', '有用功', '额外功', '滑轮', '斜面'], name: '机械效率', f: 'η = W有用 / W总 × 100%', d: ['W总 = W有用 + W额外'], steps: ['滑轮组：W有用 = Gh，W总 = Fs', '斜面：W有用 = Gh，W总 = FL', '机械效率总小于 1'], warn: 'η 用百分数表示，没有单位。' },
    { kw: ['欧姆', '电流', '电压', '电阻', 'I=', 'U=', 'R='], name: '欧姆定律', f: 'I = U / R', d: ['I：电流（A）', 'U：电压（V）', 'R：电阻（Ω）'], steps: ['串联：I 相等，U总 = U1 + U2，R总 = R1 + R2', '并联：U 相等，I总 = I1 + I2，1/R总 = 1/R1 + 1/R2', '先画电路图，标已知量'], warn: '电阻是导体本身性质，与电压电流无关。' },
    { kw: ['电功', '电能', '度', '千瓦时', '电功率', '焦耳定律'], name: '电功与电功率', f: 'W = U I t；P = U I；Q = I² R t', d: ['1 度 = 1 kW·h = 3.6×10⁶ J'], steps: ['纯电阻电路：P = U²/R = I²R', '额定功率与实际功率要分清', '电能表读数差即消耗的电能'], warn: '1 kW·h 是能量单位，不是功率单位。' },
    { kw: ['比热容', '热量', '温度', '吸热', '放热'], name: '比热容与热量', f: 'Q = c m Δt', d: ['c：比热容（J/(kg·℃)）', 'Δt：温度变化量（℃）'], steps: ['水的比热容 4.2×10³ J/(kg·℃)', '吸热升温、放热降温，Δt 取绝对值', '热平衡方程：Q吸 = Q放'], warn: 'Δt 是温度变化，不是末温。' }
  ];
  AI.physics = {
    name: '物理 AI · 公式与解题', label: '输入题目关键词或已知量（速度 / 密度 / 压强 / 浮力 / 欧姆定律…）',
    ph: '例如：一个物体质量 2 kg，体积 0.001 m³，求密度。',
    desc: '识别考点，给出公式、各量单位、解题步骤与易错提醒；可配合下方公式速查表与速度单位换算使用。',
    ex: ['速度 v=s/t 怎么用？', '质量 2 kg，体积 0.001 m³，求密度', '浮力什么时候等于重力？', '欧姆定律怎么算电流？'],
    run: function(t){
      var hit = null;
      for(var i = 0; i < PHY.length; i++){ if(hasAny(t, PHY[i].kw)){ hit = PHY[i]; break; } }
      if(!hit){
        return [{ h: '通用解题四步', b: '<ol class="sj-ol"><li><b>审题</b>：圈出已知量、单位、所求量。</li><li><b>选公式</b>：根据考点选公式并写出变形。</li><li><b>代入</b>：统一单位后代入，带单位计算。</li><li><b>检验</b>：看数量级和单位是否合理。</li></ol><p class="sj-tip">补充「速度 / 密度 / 压强 / 浮力 / 功 / 功率 / 欧姆定律 / 电功率 / 比热容」等关键词即可得到对应公式与步骤。</p>' }];
      }
      var nums = (t.match(/\d+(\.\d+)?/g) || []);
      return [
        { h: '考点：' + hit.name, b: (nums.length ? '<p class="sj-desc">题中数值：<b>' + esc2(nums.slice(0, 6).join('、')) + '</b>，注意对应单位。</p>' : '') + '<div class="sj-ai-quote">' + esc2(hit.f) + '</div>' },
        { h: '各量及单位', b: '<ul class="sj-ul"><li>' + hit.d.map(esc2).join('</li><li>') + '</li></ul>' },
        { h: '解题步骤', b: '<ol class="sj-ol"><li>' + hit.steps.map(esc2).join('</li><li>') + '</li></ol>' },
        { h: '易错提醒', b: '<p class="sj-desc">' + ICO('bulb') + ' ' + esc2(hit.warn) + '</p>' }
      ];
    }
  };

  /* 化学 */
  var CHEM = [
    { kw: ['氧气', '燃烧', '木炭', '铁丝', '硫', '红磷', '镁'], name: '氧气的性质', eq: 'C + O₂ --点燃--> CO₂；3Fe + 2O₂ --点燃--> Fe₃O₄；S + O₂ --点燃--> SO₂；4P + 5O₂ --点燃--> 2P₂O₅', phen: '木炭在氧气中燃烧发白光、放热、生成使澄清石灰水变浑浊的气体；铁丝剧烈燃烧、火星四射、生成黑色固体。', warn: '铁丝燃烧集气瓶底要放少量水或细沙；硫燃烧瓶底放水吸收二氧化硫。' },
    { kw: ['过氧化氢', '双氧水', '高锰酸钾', '氯酸钾', '制氧气', '分解'], name: '实验室制氧气', eq: '2H₂O₂ --MnO₂--> 2H₂O + O₂↑；2KMnO₄ --加热--> K₂MnO₄ + MnO₂ + O₂↑', phen: '过氧化氢在二氧化锰催化下迅速产生气泡，带火星木条复燃。', warn: '高锰酸钾制氧试管口略向下倾斜、管口塞棉花；先撤导管后熄灯。' },
    { kw: ['二氧化碳', '石灰水', '碳酸钙', '大理石', '稀盐酸'], name: '二氧化碳的制取与性质', eq: 'CaCO₃ + 2HCl --> CaCl₂ + H₂O + CO₂↑；CO₂ + Ca(OH)₂ --> CaCO₃↓ + H₂O', phen: '大理石与稀盐酸剧烈反应产生气泡；CO₂ 使澄清石灰水变浑浊，使燃着的木条熄灭。', warn: '不用稀硫酸（生成微溶硫酸钙覆盖表面）；不用碳酸钠粉末（反应太快）。' },
    { kw: ['水', '电解', '氢气', '点燃'], name: '水的电解与氢气', eq: '2H₂O --通电--> 2H₂↑ + O₂↑；2H₂ + O₂ --点燃--> 2H₂O', phen: '电解水正极产生氧气、负极产生氢气，体积比约 1:2；氢气燃烧产生淡蓝色火焰。', warn: '氢气验纯后再点燃；电解水常加少量硫酸钠增强导电性。' },
    { kw: ['酸', '碱', '中和', 'pH', '盐酸', '硫酸', '氢氧化钠', '氢氧化钙'], name: '酸、碱与中和反应', eq: 'NaOH + HCl --> NaCl + H₂O；Ca(OH)₂ + 2HCl --> CaCl₂ + 2H₂O', phen: '中和反应放热，酚酞由红变无色（碱过量则仍红）。', warn: '稀释浓硫酸：酸入水、沿器壁、不断搅拌；氢氧化钠有腐蚀性。' },
    { kw: ['金属', '铁', '铜', '铝', '锌', '镁', '活动性', '置换'], name: '金属活动性', eq: 'Fe + CuSO₄ --> FeSO₄ + Cu；Zn + H₂SO₄ --> ZnSO₄ + H₂↑；2Al + 6HCl --> 2AlCl₃ + 3H₂↑', phen: '铁钉浸入硫酸铜溶液表面析出红色铜，溶液由蓝色变浅绿色。', warn: '活动性顺序：K Ca Na Mg Al Zn Fe Sn Pb (H) Cu Hg Ag Pt Au；铁与酸反应生成亚铁盐（+2）。' },
    { kw: ['燃烧', '灭火', '着火点', '条件'], name: '燃烧与灭火', eq: '燃烧条件：可燃物、氧气（空气）、温度达到着火点，三者缺一不可。', phen: '灭火原理：清除可燃物、隔绝氧气、降温到着火点以下。', warn: '着火点是物质固有属性，不能「降低着火点」。' },
    { kw: ['质量守恒', '配平', '化学方程式'], name: '质量守恒定律', eq: '反应前后原子的种类、数目、质量不变', phen: '配平步骤：写→配→标→查；先配复杂化学式。', warn: '气体、沉淀符号要标；条件要写（点燃 / 加热 / 催化剂 / 通电）。' }
  ];
  var ELEMENTS = [['H', '氢', '1'], ['He', '氦', '2'], ['Li', '锂', '3'], ['Be', '铍', '4'], ['B', '硼', '5'], ['C', '碳', '6'], ['N', '氮', '7'], ['O', '氧', '8'], ['F', '氟', '9'], ['Ne', '氖', '10'], ['Na', '钠', '11'], ['Mg', '镁', '12'], ['Al', '铝', '13'], ['Si', '硅', '14'], ['P', '磷', '15'], ['S', '硫', '16'], ['Cl', '氯', '17'], ['Ar', '氩', '18'], ['K', '钾', '19'], ['Ca', '钙', '20'], ['Fe', '铁', '26'], ['Cu', '铜', '29'], ['Zn', '锌', '30'], ['Ag', '银', '47'], ['Ba', '钡', '56'], ['I', '碘', '53']];
  AI.chem = {
    name: '化学 AI · 方程式与现象', label: '输入物质 / 反应 / 实验关键词',
    ph: '例如：铁丝在氧气中燃烧 / 实验室制二氧化碳 / 酸碱中和',
    desc: '识别反应，给出化学方程式、实验现象与注意事项；输入元素符号或名称可查元素信息。',
    ex: ['铁丝在氧气中燃烧', '实验室制二氧化碳', '酸和碱反应', 'Fe 是什么元素？'],
    run: function(t){
      var out = [];
      var el = null;
      ELEMENTS.forEach(function(e){ if(t === e[0] || t === e[1] || t.indexOf(e[1]) >= 0 && t.length <= 6) el = e; });
      var hit = null;
      for(var i = 0; i < CHEM.length; i++){ if(hasAny(t, CHEM[i].kw)){ hit = CHEM[i]; break; } }
      if(hit){
        out.push({ h: '反应：' + hit.name, b: '<div class="sj-ai-code">' + esc2(hit.eq) + '</div>' });
        out.push({ h: '实验现象', b: '<p class="sj-desc">' + esc2(hit.phen) + '</p>' });
        out.push({ h: '注意事项', b: '<p class="sj-desc">' + ICO('shield') + ' ' + esc2(hit.warn) + '</p>' });
        return out;
      }
      if(el){
        out.push({ h: '元素：' + el[1] + '（' + el[0] + '）', b: '<div class="sj-ai-quote">元素符号：' + el[0] + ' · 原子序数：' + el[2] + ' · 中文名称：' + el[1] + '</div><p class="sj-tip">前 20 号元素可到下方「元素符号速查」查看；书写元素符号时第一个字母大写、第二个字母小写。</p>' });
        return out;
      }
      return [{ h: '通用思路', b: '<ol class="sj-ol"><li>写出反应物与生成物（先判断反应类型：化合 / 分解 / 置换 / 复分解）。</li><li>配平：让反应前后每种原子数目相等。</li><li>标注反应条件与气体 / 沉淀符号。</li><li>检查：化学式是否正确、是否守恒。</li></ol><p class="sj-tip">试试输入：铁丝燃烧 / 实验室制氧气 / 二氧化碳使石灰水变浑浊 / 酸碱中和。</p>' }];
    }
  };

  /* 生物学 */
  var BIO = [
    { kw: ['细胞', '显微镜', '细胞壁', '细胞膜', '细胞核', '液泡', '叶绿体'], name: '细胞', point: '植物细胞有细胞壁、液泡、叶绿体；动物细胞没有。细胞膜控制物质进出，细胞核是遗传信息库，线粒体是「动力车间」。', mouth: '膜控进出、核管遗传、线粒体供能；植物多壁、液、绿。', warn: '洋葱鳞片叶内表皮细胞没有叶绿体；口腔上皮细胞无细胞壁。' },
    { kw: ['光合作用', '二氧化碳', '有机物', '淀粉', '光'], name: '光合作用', point: '绿色植物在光下，在叶绿体中把二氧化碳和水合成有机物（主要是淀粉），并释放氧气。', mouth: '二氧化碳 + 水 --光 / 叶绿体--> 有机物 + 氧气。', warn: '暗处理是为了耗尽叶片原有淀粉；碘液变蓝说明有淀粉。' },
    { kw: ['呼吸作用', '能量', '线粒体'], name: '呼吸作用', point: '细胞利用氧，把有机物分解成二氧化碳和水，释放能量供生命活动利用。', mouth: '有机物 + 氧气 --> 二氧化碳 + 水 + 能量（线粒体）。', warn: '白天光合作用强于呼吸作用，夜晚只进行呼吸作用。' },
    { kw: ['消化', '胃', '小肠', '酶', '吸收'], name: '消化与吸收', point: '小肠是消化和吸收的主要场所（长、面积大、绒毛、消化液多）。淀粉在口腔开始消化，蛋白质在胃开始，脂肪在小肠开始。', mouth: '淀粉口、蛋白胃、脂肪肠；小肠长又皱，吸收最在行。', warn: '小肠绒毛壁只由一层上皮细胞构成，利于吸收。' },
    { kw: ['血液循环', '心脏', '动脉', '静脉', '毛细血管', '体循环', '肺循环'], name: '血液循环', point: '体循环：左心室→主动脉→全身→上下腔静脉→右心房；肺循环：右心室→肺动脉→肺→肺静脉→左心房。', mouth: '左室出发走全身，右室出发去肺部；动脉出心、静脉回心。', warn: '动脉血与静脉血按含氧量分，不是按血管名称分。' },
    { kw: ['遗传', 'DNA', '基因', '染色体', '性状'], name: '遗传', point: '细胞核中有染色体，染色体由 DNA 和蛋白质组成，基因是有遗传效应的 DNA 片段。', mouth: '核里有染色体，染色体上有 DNA，DNA 上有基因。', warn: '体细胞中染色体成对，生殖细胞中减半。' },
    { kw: ['生态系统', '食物链', '生产者', '消费者', '分解者'], name: '生态系统', point: '生态系统由生物部分（生产者、消费者、分解者）和非生物部分（阳光、空气、水等）组成。食物链从生产者开始，能量沿食物链逐级递减。', mouth: '生产者是基础，消费者吃，分解者清；能量逐级减，有毒物质逐级增。', warn: '食物链不包括分解者和非生物部分；有毒物质富集在最高营养级最多。' },
    { kw: ['种子', '萌发', '胚', '根', '茎', '叶'], name: '种子萌发', point: '种子萌发需要适宜的温度、一定的水分和充足的空气；胚是新植物体的幼体。', mouth: '温度、水分、空气三条件；胚芽发育成茎和叶，胚根发育成根。', warn: '萌发不需要阳光，不需要土壤（无土也能发芽）。' },
    { kw: ['人体', '神经', '激素', '免疫', '皮肤', '骨骼', '肌肉'], name: '人体调节与免疫', point: '神经调节（反射弧）和激素调节共同维持内环境稳定；皮肤和黏膜是人体第一道防线，免疫分为非特异性免疫和特异性免疫。', mouth: '神经快、激素慢；防线三道，疫苗属于特异性免疫。', warn: '疫苗是抗原，不是抗体。' }
  ];
  AI.bio = {
    name: '生物学 AI · 知识点与口诀', label: '输入结构、生理过程或实验关键词',
    ph: '例如：光合作用的场所和原料 / 小肠为什么适合吸收？/ 食物链怎么写？',
    desc: '识别知识主题，给出核心要点、记忆口诀与易错提醒，适合随堂提问与复习抽查。',
    ex: ['光合作用的场所和原料', '小肠为什么适合吸收？', '食物链怎么写？', '心脏四个腔怎么记？'],
    run: function(t){
      var hit = null;
      for(var i = 0; i < BIO.length; i++){ if(hasAny(t, BIO[i].kw)){ hit = BIO[i]; break; } }
      if(!hit) return [{ h: '提示', b: '试试输入「细胞 / 光合作用 / 呼吸作用 / 消化 / 血液循环 / 遗传 / 生态系统 / 种子萌发 / 免疫」等关键词。' }];
      return [
        { h: '主题：' + hit.name, b: '<p class="sj-desc">' + esc2(hit.point) + '</p>' },
        { h: '记忆口诀', b: '<div class="sj-ai-quote">' + esc2(hit.mouth) + '</div>' },
        { h: '易错提醒', b: '<p class="sj-desc">' + ICO('bulb') + ' ' + esc2(hit.warn) + '</p>' }
      ];
    }
  };

  /* 历史 */
  var HISTORY = [
    { kw: ['秦', '始皇', '统一', '长城'], name: '秦朝（前 221—前 207）', year: '公元前 221 年', ev: '秦始皇统一六国，建立中国历史上第一个统一的多民族封建国家；推行郡县制、统一文字（小篆）、货币、度量衡。', sig: '奠定了统一多民族国家的基本格局。', link: '与「秦朝巩固统一的措施」配套看：中央集权、郡县制、长城、灵渠。' },
    { kw: ['汉', '汉武帝', '丝绸之路', '张骞', '大一统'], name: '汉朝（前 202—220）', year: '公元前 202 年刘邦建立西汉', ev: '汉初休养生息；汉武帝政治上推恩削藩、思想上尊崇儒术、经济上盐铁专卖；张骞通西域，开辟丝绸之路。', sig: '汉武帝时期西汉进入鼎盛，丝绸之路促进东西方交流。', link: '丝绸之路线路：长安 → 河西走廊 → 西域 → 中亚 → 欧洲。' },
    { kw: ['唐', '贞观', '太宗', '开元', '盛世', '科举'], name: '唐朝（618—907）', year: '618 年李渊建立唐朝', ev: '唐太宗贞观之治（虚心纳谏、完善三省六部制、科举取士）；武则天「政启开元，治宏贞观」；唐玄宗开元盛世。', sig: '唐朝是当时世界上最强盛的国家之一，开放包容、中外交流频繁（遣唐使、玄奘西行、鉴真东渡）。', link: '与诗歌结合：李白、杜甫、白居易都生活在这个时代。' },
    { kw: ['宋', '岳飞', '交子', '活字', '经济重心'], name: '宋朝（960—1279）', year: '960 年赵匡胤建立北宋', ev: '重文轻武，强化中央集权；经济重心南移完成；出现纸币「交子」；毕昇发明活字印刷术，指南针用于航海，火药广泛应用。', sig: '宋代科技领先世界，市民生活丰富（词、瓦子、勾栏）。', link: '可结合「活板」文言文与四大发明一起讲。' },
    { kw: ['元', '行省', '成吉思汗', '忽必烈'], name: '元朝（1271—1368）', year: '1271 年忽必烈定国号为元', ev: '忽必烈建立元朝，实行行省制度（影响至今）；设宣政院管理西藏；设澎湖巡检司管理澎湖和琉球。', sig: '统一多民族国家进一步发展，行省制是省制的开端。', link: '与「元朝的行省制度」结合，联系今天的省级行政区。' },
    { kw: ['明', '郑和', '下西洋', '永乐', '戚继光'], name: '明朝（1368—1644）', year: '1368 年朱元璋建立明朝', ev: '明太祖强化皇权（废丞相、设三司、厂卫）；郑和七下西洋（1405—1433）；戚继光抗倭；李时珍《本草纲目》、宋应星《天工开物》。', sig: '明朝前期国力强盛，中外交流活跃；后期科技巨著涌现。', link: '郑和下西洋比欧洲航海家远航早半个多世纪。' },
    { kw: ['清', '闭关', '军机处', '统一多民族', '康乾'], name: '清朝（1636—1912）', year: '1636 年皇太极改国号为清', ev: '雍正设军机处强化皇权；郑成功收复台湾，清朝设台湾府；册封达赖、班禅，设驻藏大臣；实行闭关锁国政策。', sig: '统一多民族国家进一步巩固，但闭关锁国使中国逐渐落后于世界。', link: '与近代史衔接：鸦片战争的背景之一就是闭关锁国。' },
    { kw: ['鸦片战争', '南京条约', '近代史'], name: '鸦片战争（1840—1842）', year: '1840—1842 年', ev: '英国为打开中国市场发动鸦片战争；1842 年签订《南京条约》（割香港岛、赔款 2100 万银元、开放五处通商口岸、协定关税）。', sig: '中国开始沦为半殖民地半封建社会，是中国近代史的开端。', link: '林则徐虎门销烟（1839）是导火线之一。' },
    { kw: ['辛亥革命', '孙中山', '同盟会', '三民主义'], name: '辛亥革命（1911）', year: '1911 年 10 月 10 日武昌起义', ev: '孙中山领导辛亥革命，推翻清朝统治，结束两千多年君主专制制度，建立中华民国。', sig: '使民主共和观念深入人心。', link: '三民主义：民族、民权、民生。' },
    { kw: ['五四', '新文化', '民主', '科学'], name: '新文化运动与五四运动', year: '1915 年新文化运动；1919 年五四运动', ev: '新文化运动提倡民主与科学，反对旧道德旧文化；五四运动以「外争主权，内除国贼」为口号，是彻底反帝反封建的爱国运动。', sig: '五四运动是中国新民主主义革命的开端。', link: '与「少年中国说」「我爱这土地」等文本联读。' },
    { kw: ['建党', '中共', '一大', '红船'], name: '中国共产党成立（1921）', year: '1921 年 7 月', ev: '中共一大在上海召开，后转移到浙江嘉兴南湖红船上继续举行，宣告中国共产党诞生。', sig: '中国革命面貌从此焕然一新。', link: '结合「开天辟地」精神讲党史故事。' },
    { kw: ['抗战', '抗日', '七七', '南京大屠杀'], name: '抗日战争（1931—1945）', year: '1931 九一八事变；1937 七七事变', ev: '中国人民经过十四年抗战，1945 年 8 月 15 日日本宣布无条件投降。', sig: '是近代以来中国反抗外敌入侵第一次取得完全胜利的民族解放战争。', link: '9 月 3 日是中国人民抗日战争胜利纪念日。' },
    { kw: ['新中国', '开国大典', '1949'], name: '中华人民共和国成立（1949）', year: '1949 年 10 月 1 日', ev: '开国大典在北京天安门广场举行，中华人民共和国中央人民政府成立。', sig: '中国人民从此站起来了，成为国家的主人。', link: '每年 10 月 1 日国庆节。' },
    { kw: ['改革开放', '十一届三中全会', '邓小平', '1978'], name: '改革开放（1978）', year: '1978 年中共十一届三中全会', ev: '作出把党和国家工作中心转移到经济建设上来、实行改革开放的历史性决策。', sig: '中国进入社会主义现代化建设新时期，综合国力显著增强。', link: '可以联系家庭生活的变化做口述史。' },
    { kw: ['文艺复兴', '工业革命', '二战', '世界大战', '新航路'], name: '世界近代史大事', year: '14—20 世纪', ev: '文艺复兴（14 世纪意大利兴起）→ 新航路开辟（15 世纪末）→ 工业革命（18 世纪 60 年代英国开始）→ 两次世界大战（1914—1918、1939—1945）。', sig: '资本主义产生、发展并扩展到全世界，世界逐渐连成一个整体。', link: '讲清「时间 + 事件 + 影响」三要素。' }
  ];
  var DYNASTY = [['夏', '约前 2070—前 1600'], ['商', '约前 1600—前 1046'], ['西周', '前 1046—前 771'], ['东周（春秋战国）', '前 770—前 221'], ['秦', '前 221—前 207'], ['汉', '前 202—220'], ['三国两晋南北朝', '220—589'], ['隋', '581—618'], ['唐', '618—907'], ['五代十国', '907—960'], ['宋（辽西夏金）', '960—1279'], ['元', '1271—1368'], ['明', '1368—1644'], ['清', '1636—1912']];
  AI.history = {
    name: '历史 AI · 时间轴与意义', label: '输入朝代、事件或人物',
    ph: '例如：唐朝为什么被称为盛世？/ 辛亥革命的意义 / 郑和下西洋',
    desc: '识别历史事件，给出时间、事件经过、历史意义与知识链接，帮助学生建立「时间 + 事件 + 影响」的答题结构。',
    ex: ['唐朝为什么被称为盛世？', '辛亥革命的意义', '郑和下西洋', '改革开放是哪一年？'],
    run: function(t){
      var hit = null;
      for(var i = 0; i < HISTORY.length; i++){ if(hasAny(t, HISTORY[i].kw)){ hit = HISTORY[i]; break; } }
      if(!hit) return [{ h: '提示', b: '试试输入「秦朝 / 唐朝 / 郑和下西洋 / 鸦片战争 / 辛亥革命 / 五四运动 / 抗战 / 改革开放」等关键词。' }];
      return [
        { h: hit.name, b: '<div class="sj-ai-quote">时间：' + esc2(hit.year) + '</div>' },
        { h: '事件经过', b: '<p class="sj-desc">' + esc2(hit.ev) + '</p>' },
        { h: '历史意义', b: '<p class="sj-desc">' + esc2(hit.sig) + '</p>' },
        { h: '知识链接', b: '<p class="sj-desc">' + ICO('bulb') + ' ' + esc2(hit.link) + '</p>' }
      ];
    }
  };

  /* 地理 */
  var GEO = [
    { kw: ['长江', '黄河', '河流', '母亲河'], name: '长江与黄河', point: '长江发源于唐古拉山，注入东海，全长约 6300 千米，是我国第一长河；黄河发源于巴颜喀拉山，注入渤海，全长约 5464 千米，是我国第二长河。', memory: '长江长、黄河黄；都发源于青藏高原，自西向东流入太平洋。', warn: '黄河下游是「地上河」；长江有「黄金水道」之称。' },
    { kw: ['气候', '季风', '降水', '气温', '温带', '热带'], name: '中国气候', point: '我国气候复杂多样、季风气候显著。东部为季风气候（温带季风、亚热带季风、热带季风），西北为温带大陆性气候，青藏高原为高原山地气候。', memory: '冬季风从陆地吹向海洋（寒冷干燥），夏季风从海洋吹向陆地（温暖湿润）。', warn: '秦岭—淮河一线是重要地理分界线：1 月 0℃ 等温线、800 mm 年等降水量线。' },
    { kw: ['地形', '高原', '平原', '盆地', '山脉', '地势'], name: '中国地形', point: '地势西高东低，呈三级阶梯分布。四大高原：青藏、内蒙古、黄土、云贵；四大盆地：塔里木、准噶尔、柴达木、四川；三大平原：东北、华北、长江中下游。', memory: '西高东低三阶梯，一二级界昆仑祁连横断，二三级界大兴安太行巫山雪峰。', warn: '柴达木盆地海拔最高，被称为「聚宝盆」。' },
    { kw: ['人口', '民族', '分布', '壮族'], name: '人口与民族', point: '我国人口分布以黑河—腾冲一线为界，东多西少；共有 56 个民族，汉族人口最多，少数民族中壮族人口最多。', memory: '大杂居、小聚居、交错杂居。', warn: '民族政策：民族区域自治制度；各民族一律平等。' },
    { kw: ['资源', '土地', '水', '耕地', '节约'], name: '自然资源', point: '我国自然资源总量丰富、人均不足。土地资源类型齐全，耕地主要分布在东部季风区；水资源南丰北缺，南水北调缓解北方缺水。', memory: '总量大、人均少；南水北调、西气东输、西电东送。', warn: '我国耕地面积居世界前列，但人均耕地少，要坚守 18 亿亩耕地红线。' },
    { kw: ['地图', '经纬', '比例尺', '方向', '等高线'], name: '地图三要素', point: '地图三要素：比例尺、方向、图例。比例尺越大，表示范围越小、内容越详细。等高线密集处坡度陡，稀疏处坡度缓。', memory: '上北下南左西右东；指向标定方向；比例尺大范围小。', warn: '等高线向海拔高处凸出为山谷（易发育河流），向低处凸出为山脊。' },
    { kw: ['中国之最', '最高', '最大', '最长', '最低'], name: '中国地理之最', point: '最高峰：珠穆朗玛峰（8848.86 米）；最大高原：青藏高原；最长河流：长江；最大湖泊：青海湖（咸水湖）；最大淡水湖：鄱阳湖；最大盆地：塔里木盆地；最低点：吐鲁番盆地艾丁湖。', memory: '珠峰最高、青藏最大、长江最长、青海湖最大、鄱阳湖淡水最大。', warn: '青海湖是咸水湖，鄱阳湖是淡水湖，别混。' }
  ];
  var PROVINCES = [['北京', '京', '北京'], ['天津', '津', '天津'], ['河北', '冀', '石家庄'], ['山西', '晋', '太原'], ['内蒙古', '内蒙古', '呼和浩特'], ['辽宁', '辽', '沈阳'], ['吉林', '吉', '长春'], ['黑龙江', '黑', '哈尔滨'], ['上海', '沪', '上海'], ['江苏', '苏', '南京'], ['浙江', '浙', '杭州'], ['安徽', '皖', '合肥'], ['福建', '闽', '福州'], ['江西', '赣', '南昌'], ['山东', '鲁', '济南'], ['河南', '豫', '郑州'], ['湖北', '鄂', '武汉'], ['湖南', '湘', '长沙'], ['广东', '粤', '广州'], ['广西', '桂', '南宁'], ['海南', '琼', '海口'], ['重庆', '渝', '重庆'], ['四川', '川或蜀', '成都'], ['贵州', '黔或贵', '贵阳'], ['云南', '滇或云', '昆明'], ['西藏', '藏', '拉萨'], ['陕西', '陕或秦', '西安'], ['甘肃', '甘或陇', '兰州'], ['青海', '青', '西宁'], ['宁夏', '宁', '银川'], ['新疆', '新', '乌鲁木齐'], ['香港', '港', '香港'], ['澳门', '澳', '澳门'], ['台湾', '台', '台北']];
  AI.geo = {
    name: '地理 AI · 要点与口诀', label: '输入地名、气候、地形或地理问题',
    ph: '例如：秦岭—淮河有什么意义？/ 长江和黄河的区别 / 山东省的简称是什么？',
    desc: '识别地理考点，给出要点、记忆口诀与易错提醒；输入省份名称或简称可查省级行政区信息。',
    ex: ['秦岭—淮河有什么意义？', '长江和黄河的区别', '山东省的简称是什么？', '我国地势有什么特点？'],
    run: function(t){
      var pv = null;
      PROVINCES.forEach(function(p){ if(t.indexOf(p[0]) >= 0 || t.indexOf(p[1]) >= 0 || t.indexOf(p[2]) >= 0) pv = p; });
      var hit = null;
      for(var i = 0; i < GEO.length; i++){ if(hasAny(t, GEO[i].kw)){ hit = GEO[i]; break; } }
      if(hit){
        return [
          { h: '考点：' + hit.name, b: '<p class="sj-desc">' + esc2(hit.point) + '</p>' },
          { h: '记忆口诀', b: '<div class="sj-ai-quote">' + esc2(hit.memory) + '</div>' },
          { h: '易错提醒', b: '<p class="sj-desc">' + ICO('bulb') + ' ' + esc2(hit.warn) + '</p>' }
        ];
      }
      if(pv){
        return [{ h: '省级行政区：' + pv[0], b: '<div class="sj-ai-quote">简称：' + pv[1] + ' · 行政中心：' + pv[2] + '</div><p class="sj-tip">完整 34 个省级行政区简称与省会见下方速查表。</p>' }];
      }
      return [{ h: '提示', b: '试试输入「长江 / 黄河 / 气候 / 地形 / 人口 / 资源 / 地图 / 中国之最」或直接输入省份名（如「山东」）。' }];
    }
  };

  /* 美术 AI 点评（原美术学科补充 AI 面板，在 views-subject.js 的 artHtml 里未接入，这里通过 SJX 面板接入） */
  AI.art = {
    name: '美术 AI · 作品点评', label: '描述学生作品（画了什么、用了什么颜色 / 构图）',
    ph: '例如：画的是秋天的校园，用了黄色和橙色，主体在中间，画了教学楼和一棵大树。',
    desc: '根据作品描述生成「亮点 → 建议 → 鼓励」三段式点评，适合随堂展评与作业批语。',
    ex: ['画的是秋天的校园，用了黄色和橙色，主体在中间', '学生画了一只蓝色的猫，背景留白很多', '用彩泥做了小房子，屋顶是红色的'],
    run: function(t){
      var bright = [], sugg = [];
      if(/颜色|色彩|色|黄|红|蓝|绿|橙|紫/.test(t)) bright.push('色彩运用有想法，能看出你对色调的用心');
      if(/中间|主体|中心|突出/.test(t)) bright.push('主体位置明确，画面有视觉中心');
      if(/留白|空白|简单/.test(t)) bright.push('敢于留白，画面有呼吸感');
      if(/房子|树|猫|鸟|人|校园|花/.test(t)) bright.push('观察仔细，能抓住事物的主要特征');
      if(!bright.length) bright.push('画面完整，有自己的想法');
      if(/太满|挤|多/.test(t)) sugg.push('画面元素较多，可以适当删减，让主体更突出');
      else sugg.push('可以再给主体加一点明暗或细节，画面会更有层次');
      sugg.push('尝试用冷暖对比来突出主体，或者给背景加一点环境色');
      sugg.push('在作品角落写上题目和一句创作说明，作品会更完整');
      return [
        { h: '亮点', b: '<ul class="sj-ul"><li>' + bright.map(esc2).join('</li><li>') + '</li></ul>' },
        { h: '建议', b: '<ol class="sj-ol"><li>' + sugg.map(esc2).join('</li><li>') + '</li></ol>' },
        { h: '鼓励式评语', b: '<div class="sj-ai-quote">你的作品有故事感，老师一眼就能看懂你想表达什么。继续保持这份观察与想象，下一次试着在细节上再大胆一点！</div>' }
      ];
    }
  };

  /* ---------------- 2. AI 面板 ---------------- */
  var AI_ORDER = ['chinese', 'math', 'eng', 'morality', 'sci', 'it', 'pe', 'music', 'art', 'labor', 'physics', 'chem', 'bio', 'history', 'geo'];
  function aiPanelHtml(k){
    var a = AI[k];
    if(!a) return '';
    var res = SJX['_res_' + k] || '';
    var val = SJX['_in_' + k] || '';
    return '<section class="card sj-card sj-wide sj-ai-card" aria-label="' + esc2(a.name) + '">'
      + '<div class="sj-card-h">' + ICO('bulb') + '<b>' + esc2(a.name) + '</b><span class="sj-hint">本学科在线 AI · 本地规则引擎 · 离线可用</span></div>'
      + '<p class="sj-desc">' + esc2(a.desc) + '</p>'
      + '<label class="sj-lab" for="sj-ai-in">' + esc2(a.label) + '</label>'
      + '<textarea id="sj-ai-in" class="sj-ta" rows="3" placeholder="' + esc2(a.ph) + '">' + esc2(val) + '</textarea>'
      + '<div class="sj-row sj-ai-ex"><span class="sj-lab">试试：</span>' + (a.ex || []).map(function(x){
          return '<button type="button" class="sj-ex-b" data-act="sj-ai-ex" data-k="' + k + '" data-v="' + esc2(x) + '">' + esc2(x.length > 22 ? x.slice(0, 22) + '…' : x) + '</button>';
        }).join('') + '</div>'
      + '<div class="sj-row">'
      +   '<button type="button" class="btn primary" data-act="sj-ai-run" data-k="' + k + '">' + ICO('bulb') + 'AI 分析</button>'
      +   '<button type="button" class="btn ghost" data-act="sj-ai-clear" data-k="' + k + '">清空</button>'
      +   (k === 'chinese' ? '<button type="button" class="btn ghost" data-act="route" data-route="poetry">打开古诗词 · 成语 AI</button>' : '')
      + '</div>'
      + '<div id="sj-ai-out" class="sj-ai-out" aria-live="polite">' + res + '</div>'
      + '</section>';
  }
  function runAI(k, text){
    var a = AI[k];
    if(!a) return '<div class="sj-ai-empty">该学科暂未配置 AI 规则</div>';
    var t = String(text || '').trim();
    if(!t) return '<div class="sj-ai-empty">' + ICO('bulb') + '<span>先输入内容，或点上面的「试试」示例</span></div>';
    var blocks = [];
    try{ blocks = a.run(t) || []; }catch(e){ blocks = [{ h: '处理出错', b: esc2(e.message || String(e)) }]; }
    return '<div class="sj-ai-res">'
      + '<div class="sj-ai-res-h">' + ICO('check') + '<b>' + esc2(a.name) + ' · 分析结果</b><span>本地规则引擎 · 离线可用</span></div>'
      + blocks.map(function(b){ return '<div class="sj-ai-block"><div class="sj-ai-bh">' + esc2(b.h) + '</div><div class="sj-ai-bb">' + b.b + '</div></div>'; }).join('')
      + '<div class="sj-ai-note">' + ICO('bulb') + ' 以上为规则化建议，请结合学情与教材调整；本工具不采集、不上传学生个人信息。</div>'
      + '</div>';
  }
  SJX.runAI = runAI;

  /* ---------------- 3. 各学科小工具 ---------------- */
  var CALC = SJX.calc = SJX.calc || { qs: null, show: false };
  function calcCard(){
    var body = '<div class="sj-row">'
      + '<label class="sj-lab" for="sj-calc-type">类型</label><select id="sj-calc-type" class="sj-sel"><option value="add">加法</option><option value="sub">减法</option><option value="mul">乘法</option><option value="div">除法</option><option value="mix" selected>加减混合</option></select>'
      + '<label class="sj-lab" for="sj-calc-range">范围</label><select id="sj-calc-range" class="sj-sel"><option value="10">10 以内</option><option value="20" selected>20 以内</option><option value="50">50 以内</option><option value="100">100 以内</option></select>'
      + '<label class="sj-lab" for="sj-calc-n">题量</label><select id="sj-calc-n" class="sj-sel"><option>6</option><option selected>10</option><option>15</option><option>20</option></select>'
      + '<button type="button" class="btn sm primary" data-act="sj-calc-gen">出题</button>'
      + (CALC.qs ? '<button type="button" class="btn sm ghost" data-act="sj-calc-ans">' + (CALC.show ? '隐藏答案' : '显示答案') + '</button>' : '')
      + '</div>';
    if(CALC.qs){
      body += '<div class="sj-calc-grid">' + CALC.qs.map(function(q, i){
        return '<div class="sj-calc-q"><span>' + (i + 1) + '.</span><b>' + esc2(q.q) + ' =</b>' + (CALC.show ? '<i>' + q.a + '</i>' : '<em>　</em>') + '</div>';
      }).join('') + '</div>';
    } else {
      body += '<div class="sj-empty">' + ICO('chart') + '<span>选择类型、范围与题量，点击「出题」生成口算练习</span></div>';
    }
    body += '<p class="sj-tip">课堂用法：投屏出题，学生口算 / 写在练习本上；点「显示答案」当堂核对。题型与范围可随学段调整。</p>';
    return card('chart', '口算速练生成器', '小学 1–4 年级 · 可反复出题', body, true);
  }
  var PHY_CONV = SJX.phyConv = SJX.phyConv || { v: '36', dir: 'kmh', out: '10 m/s' };
  function phyConvCard(){
    return card('loop', '速度单位换算', 'km/h ↔ m/s',
      '<div class="sj-row"><label class="sj-lab" for="sj-phy-in">数值</label><input id="sj-phy-in" class="sj-inp" value="' + esc2(PHY_CONV.v) + '" inputmode="decimal">'
      + '<select id="sj-phy-dir" class="sj-sel"><option value="kmh"' + (PHY_CONV.dir === 'kmh' ? ' selected' : '') + '>km/h → m/s</option><option value="ms"' + (PHY_CONV.dir === 'ms' ? ' selected' : '') + '>m/s → km/h</option></select>'
      + '<button type="button" class="btn sm primary" data-act="sj-phy-conv">换算</button><output id="sj-phy-out" class="sj-out">' + esc2(PHY_CONV.out) + '</output></div>'
      + '<p class="sj-tip">1 m/s = 3.6 km/h；km/h 化 m/s 除以 3.6，m/s 化 km/h 乘 3.6。</p>', true);
  }
  var BEAT = SJX.beat = SJX.beat || { timer: null, on: false, bpm: 80, beat: 0, ctx: null };
  function beatCard(){
    return card('bell', '节拍器', 'Web Audio · 无需联网',
      '<div class="sj-row"><label class="sj-lab" for="sj-beat-bpm">速度</label><select id="sj-beat-bpm" class="sj-sel">'
      + [60, 70, 80, 90, 100, 110, 120, 132, 144].map(function(b){ return '<option value="' + b + '"' + (BEAT.bpm === b ? ' selected' : '') + '>' + b + ' 拍/分</option>'; }).join('')
      + '</select><button type="button" class="btn sm ' + (BEAT.on ? 'primary' : 'ghost') + '" data-act="sj-beat-toggle">' + (BEAT.on ? '停止节拍器' : '开始节拍器') + '</button>'
      + '<span class="sj-hint">' + (BEAT.on ? '正在播放 · 第 ' + (BEAT.beat % 4 + 1) + ' 拍' : '点击开始，每 4 拍重音一次') + '</span></div>'
      + '<p class="sj-tip">课堂用法：先让学生跟拍手，再跟着节拍朗读歌词 / 齐唱；速度可随熟练度逐步提高。</p>', true);
  }
  function tickBeat(){
    try{
      var AC = window.AudioContext || window.webkitAudioContext;
      if(!BEAT.ctx && AC) BEAT.ctx = new AC();
      var ctx = BEAT.ctx;
      if(!ctx) return;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = (BEAT.beat % 4 === 0) ? 880 : 620;
      g.gain.setValueAtTime(0.22, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.09);
      BEAT.beat++;
    }catch(e){}
  }
  function startBeat(bpm){
    stopBeat();
    BEAT.on = true; BEAT.bpm = bpm; BEAT.beat = 0;
    tickBeat();
    BEAT.timer = setInterval(tickBeat, Math.round(60000 / bpm));
  }
  function stopBeat(){
    if(BEAT.timer){ clearInterval(BEAT.timer); BEAT.timer = null; }
    BEAT.on = false;
  }

  var QUICK = {
    chinese: function(){
      return lookupCard('doc', '易错读音与词语', '随堂订正 · 常见 12 例', [
        ['处理', 'chǔ lǐ，不读 chù lǐ'], ['教室', 'jiào shì，不读 jiào shǐ'], ['因为', 'yīn wèi'], ['似乎', 'sì hū'],
        ['着急', 'zháo jí'], ['假期', 'jià qī（放假） / jiǎ qī（真假）'], ['重复', 'chóng fù'], ['勉强', 'miǎn qiǎng'],
        ['当作', 'dàng zuò'], ['角色', 'jué sè'], ['应该', 'yīng gāi'], ['友谊', 'yǒu yì，不读 yǒu yí']
      ], '读音以《现代汉语词典》与统编教材注音为准；易错字建议让学生组词对比记忆。');
    },
    math: function(){ return calcCard(); },
    morality: function(){
      return lookupCard('shield', '社会主义核心价值观与守则', '德育主题班会速查', [
        ['国家层面', '富强、民主、文明、和谐'], ['社会层面', '自由、平等、公正、法治'], ['个人层面', '爱国、敬业、诚信、友善'],
        ['中小学生守则（一）', '爱党爱国爱人民'], ['（二）', '好学多问肯钻研'], ['（三）', '勤劳笃行乐奉献'],
        ['（四）', '明礼守法讲美德'], ['（五）', '孝亲尊师善待人'], ['（六）', '诚实守信有担当'],
        ['（七）', '自强自律健身心'], ['（八）', '珍爱生命保安全'], ['（九）', '勤俭节约护家园']
      ], '班会用法：让学生把一条守则与自己的一个具体行动对应起来，写在便利贴上贴到班级文化墙。');
    },
    pe: function(){
      return groupCard('pe', '随机分队', '运动会 / 体育课分组');
    },
    music: function(){ return beatCard(); },
    labor: function(){
      return checklistCard('labor', '劳动安全自查', '劳动课前 3 分钟投屏', [
        ['plan', '明确任务、分工与完成时间'], ['tool', '工具完好、按用途使用（剪刀 / 小铲 / 抹布）'],
        ['hand', '用刀用火有成人陪同，不玩火不玩电'], ['wet', '地面湿滑时放警示牌，及时擦干'],
        ['clean', '清洁剂不混用，不入口、不接触眼睛'], ['wash', '劳动结束洗手、清洗工具并归位'],
        ['water', '离开前检查水电门窗是否关闭'], ['report', '身体不适或发生意外立即报告老师']
      ], '勾选状态保存在本机浏览器，下节课打开还在。');
    },
    physics: function(){
      return lookupCard('flask', '初中物理公式速查', '公式 · 单位 · 变形', [
        ['速度', 'v = s / t（m/s）'], ['密度', 'ρ = m / V（kg/m³）'], ['重力', 'G = m g（N）'], ['压强', 'p = F / S（Pa）'],
        ['液体压强', 'p = ρ g h（Pa）'], ['浮力', 'F浮 = ρ液 g V排（N）'], ['功', 'W = F s（J）'], ['功率', 'P = W / t（W）'],
        ['机械效率', 'η = W有用 / W总 × 100%'], ['欧姆定律', 'I = U / R（A）'], ['电功', 'W = U I t（J）'], ['电功率', 'P = U I（W）'],
        ['焦耳定律', 'Q = I² R t（J）'], ['比热容', 'Q = c m Δt（J）']
      ], '提示：计算前先统一单位；1 m/s = 3.6 km/h，1 g/cm³ = 1000 kg/m³。') + phyConvCard();
    },
    chem: function(){
      return lookupCard('flask', '常见元素符号与化学式', '前 20 号 + 初中常用', [
        ['前 20 号元素', 'H 氢 He 氦 Li 锂 Be 铍 B 硼 C 碳 N 氮 O 氧 F 氟 Ne 氖 Na 钠 Mg 镁 Al 铝 Si 硅 P 磷 S 硫 Cl 氯 Ar 氩 K 钾 Ca 钙'],
        ['常见单质', 'O₂ 氧气、H₂ 氢气、N₂ 氮气、C 碳、Fe 铁、Cu 铜、Zn 锌、Al 铝'],
        ['常见化合物', 'H₂O 水、CO₂ 二氧化碳、CO 一氧化碳、CaCO₃ 碳酸钙、NaCl 氯化钠、NaOH 氢氧化钠、HCl 盐酸、H₂SO₄ 硫酸'],
        ['氧化物', 'CaO 氧化钙、Fe₂O₃ 氧化铁、Fe₃O₄ 四氧化三铁、CuO 氧化铜、MgO 氧化镁'],
        ['书写规则', '元素符号第一个字母大写，第二个字母小写；化学式右下角数字表示原子个数']
      ], '听写小技巧：按「金属 → 非金属 → 稀有气体」分组记忆，再练化学式书写。');
    },
    bio: function(){
      return lookupCard('heart', '初中生物记忆口诀', '复习抽查 · 随堂速记', [
        ['显微镜步骤', '取镜安放 → 对光 → 放置玻片 → 调焦观察 → 整理收镜'],
        ['细胞结构', '植物：壁、膜、质、核、液泡、叶绿体；动物：膜、质、核（无线粒体以外的叶绿体 / 液泡 / 细胞壁）'],
        ['光合作用', '二氧化碳 + 水 --光 / 叶绿体--> 有机物 + 氧气'],
        ['呼吸作用', '有机物 + 氧气 --> 二氧化碳 + 水 + 能量（线粒体）'],
        ['消化', '淀粉口、蛋白胃、脂肪肠；小肠是消化吸收主要场所'],
        ['血液循环', '体循环：左室 → 主动脉 → 全身 → 上下腔静脉 → 右房；肺循环：右室 → 肺动脉 → 肺 → 肺静脉 → 左房'],
        ['遗传', '细胞核 → 染色体 → DNA → 基因；体细胞成对，生殖细胞减半'],
        ['食物链', '生产者 → 初级消费者 → 次级消费者；能量逐级递减，有毒物质逐级富集']
      ], '提醒：口诀帮助记忆，答题时要用规范术语完整表述。');
    },
    history: function(){
      return lookupCard('clock', '中国古代朝代时间轴', '夏 → 清 · 随堂速查', DYNASTY.map(function(d){ return [d[0], d[1] + ' 年']; }),
        '朝代歌：夏商与西周，东周分两段；春秋和战国，一统秦两汉；三分魏蜀吴，二晋前后沿；南北朝并立，隋唐五代传；宋元明清后，皇朝至此完。');
    },
    geo: function(){
      return lookupCard('cloud', '省级行政区简称与行政中心', '34 个省级行政区 · 速查', PROVINCES.map(function(p){ return [p[0], '简称：' + p[1] + ' · 行政中心：' + p[2]]; }),
        '记忆口诀：两湖两广两河山，五江云贵福吉安；四西二宁青甘陕，海内台北上重天；香港澳门和台湾，爱我祖国好河山。');
    }
  };

  /* ---------------- 4. 学科面板入口 ---------------- */
  function body(k){
    var q = QUICK[k];
    var ai = aiPanelHtml(k);
    var quick = q ? q() : '';
    if(!ai && !quick) return '';
    return '<div class="sj-grid2">' + ai + quick + '</div>';
  }
  SJX.body = body;
  SJX.aiPanelHtml = aiPanelHtml;
  SJX.aiOrder = AI_ORDER;
  SJX.ai = AI;

  /* ---------------- 5. 动作 ---------------- */
  Actions['sj-ai-run'] = function(ds){
    var k = ds.k || '';
    var t = readVal('sj-ai-in');
    SJX['_in_' + k] = t;
    SJX['_res_' + k] = runAI(k, t);
    App.render();
  };
  Actions['sj-ai-ex'] = function(ds){
    var k = ds.k || '';
    SJX['_in_' + k] = ds.v || '';
    SJX['_res_' + k] = runAI(k, ds.v || '');
    App.render();
  };
  Actions['sj-ai-clear'] = function(ds){
    var k = ds.k || '';
    SJX['_in_' + k] = '';
    SJX['_res_' + k] = '';
    App.render();
  };
  Actions['sj-group2'] = function(ds){
    var k = ds.k || 'g';
    var raw = readVal('sj-g-' + k);
    var names = raw.split(/[\n,，、;；\s]+/).map(function(x){ return x.trim(); }).filter(Boolean);
    var n = parseInt(readVal('sj-gn-' + k) || '3', 10) || 3;
    if(names.length < 2){ SJX['_grp_' + k] = '<div class="sj-empty">' + ICO('users') + '<span>至少输入 2 个学生姓名</span></div>'; App.render(); return; }
    if(n > names.length) n = names.length;
    for(var i = names.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)); var tmp = names[i]; names[i] = names[j]; names[j] = tmp; }
    var groups = []; for(var g = 0; g < n; g++) groups.push([]);
    names.forEach(function(nm, idx){ groups[idx % n].push(nm); });
    SJX['_grp_' + k] = groups.map(function(g, idx){
      return '<div class="sj-grp"><b>第 ' + (idx + 1) + ' 组 <i>' + g.length + ' 人</i></b><div>' + g.map(function(nm){ return '<span>' + esc2(nm) + '</span>'; }).join('') + '</div></div>';
    }).join('');
    toast2('已分成 ' + n + ' 组');
    App.render();
  };
  Actions['sj-chk'] = function(ds, el){
    var k = ds.k || 'x';
    if(!SJX.chk[k]) SJX.chk[k] = {};
    SJX.chk[k][ds.item] = !!(el && el.checked);
    saveChk(SJX.chk);
    App.render();
  };
  Actions['sj-chk-reset'] = function(ds){
    var k = ds.k || 'x';
    SJX.chk[k] = {};
    saveChk(SJX.chk);
    App.render();
  };
  Actions['sj-calc-gen'] = function(){
    var type = readVal('sj-calc-type') || 'mix';
    var max = parseInt(readVal('sj-calc-range') || '20', 10) || 20;
    var n = parseInt(readVal('sj-calc-n') || '10', 10) || 10;
    function rnd(a, b){ return Math.floor(Math.random() * (b - a + 1)) + a; }
    var qs = [];
    for(var i = 0; i < n; i++){
      var a, b, q, ans;
      var tp = type === 'mix' ? (Math.random() < 0.5 ? 'add' : 'sub') : type;
      if(tp === 'add'){
        a = rnd(1, max - 1); b = rnd(1, max - a); q = a + ' + ' + b; ans = a + b;
      }else if(tp === 'sub'){
        a = rnd(2, max); b = rnd(1, a - 1); q = a + ' − ' + b; ans = a - b;
      }else if(tp === 'mul'){
        var mm = Math.min(max, 12); a = rnd(2, mm); b = rnd(2, mm); q = a + ' × ' + b; ans = a * b;
      }else{
        var dd = Math.min(max, 12); b = rnd(2, dd); ans = rnd(2, dd); a = b * ans; q = a + ' ÷ ' + b;
      }
      qs.push({ q: q, a: ans });
    }
    CALC.qs = qs; CALC.show = false;
    App.render();
  };
  Actions['sj-calc-ans'] = function(){ CALC.show = !CALC.show; App.render(); };
  Actions['sj-phy-conv'] = function(){
    var v = parseFloat(readVal('sj-phy-in'));
    var dir = readVal('sj-phy-dir') || 'kmh';
    var out = document.getElementById('sj-phy-out');
    if(isNaN(v)){ if(out) out.textContent = '请输入数字'; return; }
    var r = dir === 'kmh' ? v / 3.6 : v * 3.6;
    var txt = (Math.round(r * 1000) / 1000) + (dir === 'kmh' ? ' m/s' : ' km/h');
    PHY_CONV.v = String(v); PHY_CONV.dir = dir; PHY_CONV.out = txt;
    if(out) out.textContent = txt;
  };
  Actions['sj-beat-toggle'] = function(){
    if(BEAT.on){ stopBeat(); App.render(); return; }
    var bpm = parseInt(readVal('sj-beat-bpm') || '80', 10) || 80;
    startBeat(bpm);
    App.render();
  };
})();
