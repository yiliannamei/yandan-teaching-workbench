/* ==========================================================
   views-toolbox.js · v16.0 教学百宝箱（16 个在线特色小工具）
   ----------------------------------------------------------
   全部在本机运行、不上传学生名单，打开就能用：
   课堂互动（7）：随机点名 / 课堂计时 / 随机分组 / 小组积分 / 幸运转盘 /
                 课堂应答（A-D 举手统计）/ 电子白板
   学科工具（4）：口算练习 / 单词闪卡 / 朗读训练 / 古诗背诵
   教师助手（1）：五育评语（勾选德智体美劳标签 → AI 生成 → 教师终审入库）
   在线软件工具（4）：软件导航（精选免费软件与在线工具）/ 图片压缩 /
                 文本对比 / 二维码生成
   v14 变更新增：工具分类筛选、单词闪卡、朗读训练、课堂应答、
                 古诗背诵、评语助手、电子白板；工具面板更紧凑。
   ========================================================== */
(function(){
  'use strict';
  if(typeof Views === 'undefined') return;
  window.Actions = window.Actions || {};

  var LS = 'twb_toolbox_v11';
  var COLORS = ['#8FC3B1', '#E7B48F', '#9BA9E8', '#E6C57A', '#7FC0CC', '#D9A2C4', '#A9D19B', '#E2A0A0'];
  var TB = {
    tab: 'roll',
    names: '张小明\n李小红\n王小龙\n赵小雨\n陈小乐\n刘小言\n周小安\n吴小桐',
    noRepeat: false, used: [], history: [],
    rolling: false,
    timer: { total: 300, left: 300, running: false, endAt: 0, _t: null },
    group: { count: 4, result: [] },
    math: { grade: '3', ops: { add: true, sub: true, mul: true, div: false }, count: 10, list: [], showAns: false },
    score: { teams: [{ name: '第一组', score: 0 }, { name: '第二组', score: 0 }, { name: '第三组', score: 0 }, { name: '第四组', score: 0 }] },
    wheel: { opts: '课文朗读\n背诵古诗\n回答问题\n上台展示\n免作业卡\n加分奖励', spinning: false, angle: 0, result: '' },
    cat: '全部',                       // v14：工具分类筛选
    vote: { q: '下面哪一项属于水的三态变化？', opts: [
      { k: 'A', t: '固态', n: 0 }, { k: 'B', t: '透明', n: 0 }, { k: 'C', t: '流动', n: 0 }, { k: 'D', t: '会呼吸', n: 0 }
    ]},
    flash: { raw: 'apple 苹果\nbanana 香蕉\norange 橙子\nwater 水\nseason 季节\nweather 天气\npicture 图画\nfriend 朋友', idx: 0, flip: false, known: {}, again: {} },
    read: { text: '少年智则国智，少年强则国强。\n请同学们跟着朗读，注意停顿与语气。', size: 40, rate: 1, on: false },
    poem: { idx: 0, show: 0, all: false },
    comment: { name: '', subject: '', kind: '作业', picks: {}, extra: '', result: '' },
    board: { color: '#2B3A35', size: 5, erase: false },
    soft: { cat: '全部' },
    image: { quality: 0.75, maxW: 1600, name: '', file: null, origUrl: '', origSize: 0, origW: 0, origH: 0, outUrl: '', outSize: 0, outW: 0, outH: 0, outName: '', busy: false },
    diff: { a: '', b: '', out: null, stat: '' },
    qr: { text: '', size: 220 },
    _saveT: null
  };
  window.TB = TB;

  function save(){
    clearTimeout(TB._saveT);
    TB._saveT = setTimeout(function(){
      try{
        localStorage.setItem(LS, JSON.stringify({
          names: TB.names, noRepeat: TB.noRepeat, groupCount: TB.group.count,
          math: TB.math, teams: TB.score.teams, wheelOpts: TB.wheel.opts,
          flash: { raw: TB.flash.raw },
          read: { text: TB.read.text, size: TB.read.size, rate: TB.read.rate },
          vote: { q: TB.vote.q, opts: TB.vote.opts.map(function(o){ return { k: o.k, t: o.t }; }) },
          comment: { name: TB.comment.name, subject: TB.comment.subject, kind: TB.comment.kind, picks: TB.comment.picks, extra: TB.comment.extra },
          cat: TB.cat
        }));
      }catch(e){}
    }, 200);
  }
  function load(){
    if(TB._loaded) return;
    TB._loaded = true;
    try{
      var raw = JSON.parse(localStorage.getItem(LS) || '{}') || {};
      if(typeof raw.names === 'string' && raw.names.trim()) TB.names = raw.names;
      if(typeof raw.noRepeat === 'boolean') TB.noRepeat = raw.noRepeat;
      if(raw.groupCount) TB.group.count = Math.max(2, Math.min(10, parseInt(raw.groupCount, 10) || 4));
      if(raw.math && typeof raw.math === 'object') TB.math = Object.assign(TB.math, raw.math);
      if(Array.isArray(raw.teams) && raw.teams.length) TB.score.teams = raw.teams;
      if(typeof raw.wheelOpts === 'string' && raw.wheelOpts.trim()) TB.wheel.opts = raw.wheelOpts;
      if(raw.flash && typeof raw.flash.raw === 'string' && raw.flash.raw.trim()) TB.flash.raw = raw.flash.raw;
      if(raw.read && typeof raw.read.text === 'string'){
        TB.read.text = raw.read.text;
        if(raw.read.size) TB.read.size = Math.max(26, Math.min(72, parseInt(raw.read.size, 10) || 40));
        if(raw.read.rate) TB.read.rate = parseFloat(raw.read.rate) || 1;
      }
      if(raw.vote && typeof raw.vote.q === 'string'){
        TB.vote.q = raw.vote.q;
        if(Array.isArray(raw.vote.opts)){
          raw.vote.opts.forEach(function(o, i){
            if(TB.vote.opts[i] && o && typeof o.t === 'string') TB.vote.opts[i].t = o.t;
          });
        }
      }
      if(raw.comment && typeof raw.comment === 'object'){
        TB.comment.name = String(raw.comment.name || '');
        TB.comment.subject = String(raw.comment.subject || '');
        if(CM_BANK[raw.comment.kind]) TB.comment.kind = raw.comment.kind;
        if(raw.comment.picks && typeof raw.comment.picks === 'object') TB.comment.picks = raw.comment.picks;
        TB.comment.extra = String(raw.comment.extra || '');
      }
      if(typeof raw.cat === 'string' && TOOL_CATS.indexOf(raw.cat) > -1) TB.cat = raw.cat;
    }catch(e){}
  }

  /* ---------------- 声音（WebAudio，无外部文件） ---------------- */
  var AC = null;
  function audio(){
    try{
      if(!AC){ var C = window.AudioContext || window.webkitAudioContext; if(!C) return null; AC = new C(); }
      if(AC.state === 'suspended') AC.resume();
      return AC;
    }catch(e){ return null; }
  }
  function beep(freq, dur, delay, vol){
    try{
      var ac = audio(); if(!ac) return;
      var t0 = ac.currentTime + (delay || 0);
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol || 0.06, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 0.12));
      o.connect(g); g.connect(ac.destination);
      o.start(t0); o.stop(t0 + (dur || 0.12) + 0.02);
    }catch(e){}
  }

  /* ---------------- 工具清单 ---------------- */
  var TOOLS = [
    { k: 'roll',    name: '随机点名',   cat: '课堂互动', icon: 'users', tone: 'violet', desc: '公平抽取，支持不重复' },
    { k: 'timer',   name: '课堂计时',   cat: '课堂互动', icon: 'clock', tone: 'teal',   desc: '倒计时与结束提醒' },
    { k: 'group',   name: '随机分组',   cat: '课堂互动', icon: 'grid',  tone: 'amber',  desc: '均衡分组，一键揭晓' },
    { k: 'score',   name: '小组积分',   cat: '课堂互动', icon: 'award', tone: 'indigo', desc: '课堂即时加减分' },
    { k: 'wheel',   name: '幸运转盘',   cat: '课堂互动', icon: 'star',  tone: 'mint',   desc: '抽任务、抽奖励' },
    { k: 'vote',    name: '课堂应答',   cat: '课堂互动', icon: 'chart', tone: 'coral',  desc: 'A/B/C/D 举手统计' },
    { k: 'board',   name: '电子白板',   cat: '课堂互动', icon: 'edit',  tone: 'teal',   desc: '板书速记，可保存图片' },
    { k: 'math',    name: '口算练习',   cat: '学科工具', icon: 'chart', tone: 'coral',  desc: '按年级出题，可打印' },
    { k: 'flash',   name: '单词闪卡',   cat: '学科工具', icon: 'star',  tone: 'amber',  desc: '翻卡自测，标记会与不会' },
    { k: 'read',    name: '朗读训练',   cat: '学科工具', icon: 'msg',   tone: 'violet', desc: '大字号展示，浏览器朗读' },
    { k: 'poem',    name: '古诗背诵',   cat: '学科工具', icon: 'doc',   tone: 'mint',   desc: '逐句提示，隐藏诗句背诵' },
    { k: 'comment', name: '五育评语',   cat: '教师助手', icon: 'edit',  tone: 'indigo', desc: '五育标签 → AI 生成 → 教师终审' },
    { k: 'soft',    name: '软件导航',   cat: '在线软件工具', icon: 'grid',  tone: 'violet', desc: '精选免费软件与在线工具，分类直达' },
    { k: 'image',   name: '图片压缩',   cat: '在线软件工具', icon: 'eye',   tone: 'teal',   desc: '本机压缩照片，显示前后体积' },
    { k: 'diff',    name: '文本对比',   cat: '在线软件工具', icon: 'doc',   tone: 'amber',  desc: '逐行找出两段文字的不同' },
    { k: 'qr',      name: '二维码生成', cat: '在线软件工具', icon: 'star',  tone: 'coral',  desc: '离线生成，不联网也能扫' },
    /* ---- v22.0 融合自 v21.0 的四件新工具 ---- */
    { k: 'feihua',  name: '古诗词飞花令', cat: '学科工具', icon: 'bulb', tone: 'rose',  desc: '含指定字的诗句接龙，内置诗库' },
    { k: 'ai',      name: 'AI 摘要分类', cat: '教师助手', icon: 'bulb', tone: 'aqua',  desc: '本地规则摘要与自动分类，离线可用' },
    { k: 'text',    name: '文本处理',   cat: '教师助手', icon: 'doc',  tone: 'indigo', desc: '字数统计、去重、排序、全半角' },
    { k: 'watermark', name: '图片加水印', cat: '在线软件工具', icon: 'shield', tone: 'mint', desc: '本机给图片加文字水印并下载' }
  ];
  var TOOL_CATS = ['全部', '课堂互动', '学科工具', '教师助手', '在线软件工具'];
  function nameList(){
    var arr = String(TB.names || '').split(/[\n,，、\s]+/).map(function(s){ return s.trim(); }).filter(Boolean);
    return arr.filter(function(x, i){ return arr.indexOf(x) === i; });
  }
  function mmss(sec){
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  /* ==========================================================
     页面
     ========================================================== */
  Views.toolbox = function(){
    load();
    /* 深链接 ?tool=wheel */
    var m = /(?:^|&)tool=([a-z]+)/.exec(S.query || '');
    if(m && TOOLS.some(function(t){ return t.k === m[1]; }) && TB._qsLast !== m[1]){
      TB.tab = m[1]; TB._qsLast = m[1];
    }
    var tab = TB.tab;
    /* 当前分类里没有这个工具时，自动切到该分类的第一个（例如从深链接进来） */
    if(TB.cat !== '全部'){
      var inCat = TOOLS.filter(function(t){ return t.cat === TB.cat; });
      if(inCat.length && !inCat.some(function(t){ return t.k === tab; })) tab = inCat[0].k;
    }
    var list = TOOLS.filter(function(t){ return TB.cat === '全部' || t.cat === TB.cat; });
    var head = '<div class="page-head">'
      + '<div><h1 class="page-title">教学百宝箱</h1><div class="page-sub">' + TOOLS.length + ' 个即开即用的课堂与教学小工具：点名、计时、分组、积分、转盘、应答、白板、口算、闪卡、朗读、古诗、五育评语，以及软件导航、图片压缩、文本对比、离线二维码、古诗词飞花令、AI 摘要分类、文本处理与图片加水印 —— 打开就能用，不访问外网，数据只保存在本机</div></div>'
      + '<div class="head-acts"><button type="button" class="btn sm ghost" data-act="tb-print-help">使用建议</button></div></div>';
    var cats = '<div class="tb-cats" role="tablist" aria-label="工具分类">' + TOOL_CATS.map(function(c){
      var n = c === '全部' ? TOOLS.length : TOOLS.filter(function(t){ return t.cat === c; }).length;
      return '<button type="button" class="tb-cat' + (TB.cat === c ? ' on' : '') + '" data-act="tb-cat" data-c="' + c + '">'
        + c + '<i>' + n + '</i></button>';
    }).join('') + '</div>';
    var tabs = '<div class="tb-tools' + (list.length > 5 ? ' many' : '') + '">' + list.map(function(t){
      return '<button type="button" class="tb-tool tone-' + t.tone + (tab === t.k ? ' on' : '') + '" data-act="tb-tab" data-k="' + t.k + '" aria-pressed="' + (tab === t.k ? 'true' : 'false') + '">'
        + '<span class="tb-tool-ico">' + (window.icon ? icon(t.icon) : '') + '</span>'
        + '<span class="tb-tool-b"><b>' + t.name + '</b><small>' + t.desc + '</small></span>'
        + '<i class="tb-tool-arrow">→</i></button>';
    }).join('') + '</div>';
    var panel = '';
    if(tab === 'roll') panel = rollHtml();
    else if(tab === 'timer') panel = timerHtml();
    else if(tab === 'group') panel = groupHtml();
    else if(tab === 'math') panel = mathHtml();
    else if(tab === 'score') panel = scoreHtml();
    else if(tab === 'vote') panel = voteHtml();
    else if(tab === 'board') panel = boardHtml();
    else if(tab === 'flash') panel = flashHtml();
    else if(tab === 'read') panel = readHtml();
    else if(tab === 'poem') panel = poemHtml();
    else if(tab === 'comment') panel = commentHtml();
    else if(tab === 'soft') panel = softHtml();
    else if(tab === 'image') panel = imageHtml();
    else if(tab === 'diff') panel = diffHtml();
    else if(tab === 'qr') panel = qrHtml();
    else if(tab === 'feihua') panel = tbFeihuaHtml();
    else if(tab === 'ai') panel = tbAiHtml();
    else if(tab === 'text') panel = tbTextHtml();
    else if(tab === 'watermark') panel = tbWatermarkHtml();
    else panel = wheelHtml();
    if(tab === 'wheel') setTimeout(function(){ if(App.route === 'toolbox') wheelMount(); }, 0);
    if(tab === 'timer') setTimeout(function(){ if(App.route === 'toolbox') timerPaint(); }, 0);
    if(tab === 'board') setTimeout(function(){ if(App.route === 'toolbox') boardMount(); }, 0);
    return head + cats + tabs + '<div class="tb-panel">' + panel + '</div>';
  };

  /* ==========================================================
     1. 随机点名
     ========================================================== */
  function rollHtml(){
    var names = nameList();
    var pool = TB.noRepeat ? names.filter(function(n){ return TB.used.indexOf(n) < 0; }) : names;
    return '<section class="tb-card tb-roll">'
      + '<div class="tb-roll-stage">'
      +   '<div class="tb-roll-deco" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'
      +   '<div class="tb-roll-kicker">' + (window.icon ? icon('users') : '') + (TB.noRepeat ? '不重复模式 · 剩余 ' + pool.length + ' 人' : '全班 ' + names.length + ' 人参与') + '</div>'
      +   '<div id="tb-roll-name" class="tb-roll-name' + (TB.rolling ? ' rolling' : '') + '">' + (TB.rolling ? '…' : (TB.history[0] || '准备好了吗？')) + '</div>'
      +   '<div class="tb-roll-sub" id="tb-roll-sub">' + (TB.history[0] ? '请这位同学来回答' : '点下面的按钮开始抽取') + '</div>'
      +   '<div class="tb-roll-acts">'
      +     '<button type="button" class="btn primary tb-roll-btn" data-act="tb-roll-start"' + (TB.rolling ? ' disabled' : '') + '>' + (TB.rolling ? '抽取中…' : '开始抽取') + '</button>'
      +     '<button type="button" class="btn ghost" data-act="tb-roll-reset">重置抽取记录</button>'
      +   '</div>'
      + '</div>'
      + '<aside class="tb-roll-side">'
      +   '<div class="tb-side-h"><b>参与名单</b><span>每行一个姓名，共 ' + names.length + ' 人</span></div>'
      +   '<textarea id="tb-names" rows="9" placeholder="每行一个学生姓名，也可以粘贴座位表名单">' + esc(TB.names) + '</textarea>'
      +   '<div class="tb-side-foot">'
      +     '<label class="chk-line"><input type="checkbox" id="tb-norepeat"' + (TB.noRepeat ? ' checked' : '') + '><span>抽过的不再重复（适合一节课内轮流回答）</span></label>'
      +     '<div class="tb-used"><b>已抽到：</b>' + (TB.used.length ? TB.used.map(function(n){ return '<i class="tb-chip">' + esc(n) + '</i>'; }).join('') : '<span class="tb-muted">还没有记录</span>') + '</div>'
      +     (TB.history.length > 1 ? '<div class="tb-used"><b>历史：</b>' + TB.history.slice(0, 8).map(function(n){ return '<i class="tb-chip ghost">' + esc(n) + '</i>'; }).join('') + '</div>' : '')
      +   '</div>'
      + '</aside>'
      + '</section>';
  }
  Actions['tb-tab'] = function(ds){
    if(TB.timer.running && ds.k !== 'timer'){ /* 计时器继续走，切回来仍在 */ }
    if(TB.tab === 'read' && ds.k !== 'read') stopSpeak();
    TB.tab = ds.k || 'roll';
    App.render();
  };
  Actions['tb-cat'] = function(ds){
    TB.cat = ds.c || '全部';
    if(TB.cat !== '全部'){
      var inCat = TOOLS.filter(function(t){ return t.cat === TB.cat; });
      if(inCat.length && !inCat.some(function(t){ return t.k === TB.tab; })) TB.tab = inCat[0].k;
    }
    if(TB.tab !== 'read') stopSpeak();
    App.render();
  };
  Actions['tb-print-help'] = function(){
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('bulb') : '') + '课堂使用建议</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="cm-rules-body">'
      + '<p><b>随机点名：</b>适合检查预习、轮流朗读与课堂提问。开启「不重复」后，一节课里每位同学只会被抽到一次，课后点「重置」即可。</p>'
      + '<p><b>课堂计时：</b>用于小组讨论、限时练习与考试模拟，结束有提示音；可先选 1 分钟试一下音量。</p>'
      + '<p><b>随机分组：</b>按人数自动均衡，避免「谁和谁一组」的纠结；结果可复制发到班级群。</p>'
      + '<p><b>口算练习：</b>按年级自动出题，点「显示答案」核对，也可以打印成纸质练习题。</p>'
      + '<p><b>小组积分：</b>即时加减分，领先小组自动戴上皇冠；数据只存在这台设备上，不会上传。</p>'
      + '<p><b>幸运转盘：</b>把课堂任务或奖励写进选项，转动转盘随机决定，结果实时显示。</p>'
      + '<p><b>课堂应答：</b>出题后请学生举手选 A/B/C/D，点「+1」即时形成柱状分布，适合判断题与选择题的快速反馈。</p>'
      + '<p><b>电子白板：</b>没有黑板或需要圈画作业时，可直接在触控屏 / 鼠标上书写，支持橡皮、颜色、粗细与保存为图片。</p>'
      + '<p><b>单词闪卡：</b>每行一个「英文 中文」，点击卡片翻面，标记「会了 / 再练练」，适合早读与单元复习。</p>'
      + '<p><b>朗读训练：</b>把课文或英语段落粘进去，大字展示并调用浏览器自带朗读，可调字号与语速。</p>'
      + '<p><b>古诗背诵：</b>内置 6 首小学必背古诗，诗句默认隐藏，点「下一句」逐句提示，也可整首朗读。</p>'
      + '<p><b>评语助手：</b>勾选优点、建议与鼓励语，自动拼成一段完整评语并复制到作业本或家校通知。</p>'
      + '<p><b>软件导航：</b>把常用的免费软件与在线工具按「办公文档 / 图片设计 / 音视频 / 教学互动 / AI 助手」分好类，点卡片即可在新窗口打开；外部网站由第三方提供，请勿填写校内账号密码。</p>'
      + '<p><b>图片压缩：</b>选择活动照片或课件截图，自动在本机压缩成 JPG 并显示前后体积，可调最长边与画质，满意后一键下载，适合发到群里或上传光影社区。</p>'
      + '<p><b>文本对比：</b>把两份教案、通知或代码粘贴到左右两栏，逐行标出新增与删除的内容，修改稿前后差异一目了然。</p>'
      + '<p><b>二维码生成：</b>输入网址、活动报名链接或一段通知文字，即时生成二维码，可下载或复制图片地址印在告示与学习单上。</p>'
      + '</div><div class="modal-foot"><button class="btn primary" data-act="close-modal">知道了</button></div>');
  };

  Actions['tb-roll-start'] = function(){
    if(TB.rolling) return;
    var names = nameList();
    if(!names.length){ toast('先在右侧填写学生名单'); return; }
    var pool = TB.noRepeat ? names.filter(function(n){ return TB.used.indexOf(n) < 0; }) : names.slice();
    if(!pool.length){ toast('所有名字都抽过了，点「重置抽取记录」清零'); return; }
    TB.rolling = true;
    var el = document.getElementById('tb-roll-name');
    var sub = document.getElementById('tb-roll-sub');
    var btn = document.querySelector('.tb-roll-btn');
    if(btn){ btn.disabled = true; btn.textContent = '抽取中…'; }
    if(el) el.classList.add('rolling');
    if(sub) sub.textContent = '正在随机抽取…';
    var start = Date.now(), dur = 2300;
    (function tick(){
      var t = Date.now() - start;
      if(el) el.textContent = pool[Math.floor(Math.random() * pool.length)];
      beep(520 + Math.random() * 240, 0.03, 0, 0.025);
      if(t < dur){
        var p = t / dur;
        var wait = 40 + 220 * Math.pow(p, 3);
        setTimeout(tick, wait);
      }else{
        var pick = pool[Math.floor(Math.random() * pool.length)];
        TB.rolling = false;
        TB.history.unshift(pick);
        TB.history = TB.history.slice(0, 20);
        if(TB.noRepeat && TB.used.indexOf(pick) < 0) TB.used.push(pick);
        if(el){ el.classList.remove('rolling'); el.textContent = pick; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
        if(sub) sub.textContent = '请 ' + pick + ' 同学来回答';
        if(btn){ btn.disabled = false; btn.textContent = '再抽一次'; }
        beep(880, 0.14); beep(1174, 0.2, 0.12);
        if(typeof window.confetti === 'function') window.confetti(36);
        /* 同步更新侧栏「已抽到」与模式提示，不整页重绘避免动画中断 */
        var kicker = document.querySelector('.tb-roll-kicker');
        if(kicker && TB.noRepeat){
          var left = names.filter(function(n){ return TB.used.indexOf(n) < 0; }).length;
          kicker.innerHTML = (window.icon ? icon('users') : '') + '不重复模式 · 剩余 ' + left + ' 人';
        }
        var usedBox = document.querySelector('.tb-used');
        if(usedBox && TB.used.length){
          usedBox.innerHTML = '<b>已抽到：</b>' + TB.used.map(function(n){ return '<i class="tb-chip">' + esc(n) + '</i>'; }).join('');
        }
      }
    })();
  };
  Actions['tb-roll-reset'] = function(){
    TB.used = []; TB.history = []; TB.rolling = false;
    var el = document.getElementById('tb-roll-name');
    if(el){ el.textContent = '准备好了吗？'; el.classList.remove('pop'); }
    var sub = document.getElementById('tb-roll-sub');
    if(sub) sub.textContent = '点下面的按钮开始抽取';
    var btn = document.querySelector('.tb-roll-btn');
    if(btn){ btn.disabled = false; btn.textContent = '开始抽取'; }
    toast('已清空抽取记录');
    App.render();
  };

  /* ==========================================================
     2. 课堂计时
     ========================================================== */
  function timerHtml(){
    var T = TB.timer;
    var total = Math.max(1, T.total), left = Math.max(0, Math.min(total, T.left));
    var pct = left / total;
    var R = 118, C = 2 * Math.PI * R;
    var presets = [1, 3, 5, 10, 15];
    return '<section class="tb-card tb-timer">'
      + '<div class="tb-timer-stage">'
      +   '<div class="tb-timer-ring' + (T.running ? ' running' : '') + '" id="tb-timer-ring">'
      +     '<svg viewBox="0 0 280 280" aria-hidden="true">'
      +       '<circle cx="140" cy="140" r="' + R + '" class="tb-ring-bg"></circle>'
      +       '<circle cx="140" cy="140" r="' + R + '" class="tb-ring-fg" id="tb-ring-fg" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="' + (C * (1 - pct)).toFixed(2) + '"></circle>'
      +     '</svg>'
      +     '<div class="tb-timer-mid"><div class="tb-timer-text" id="tb-timer-text">' + mmss(left) + '</div>'
      +     '<div class="tb-timer-label" id="tb-timer-label">' + (T.running ? '计时中…' : (left === 0 ? '时间到' : '准备开始')) + '</div></div>'
      +   '</div>'
      +   '<div class="tb-timer-acts">'
      +     '<button type="button" class="btn primary" data-act="tb-timer-toggle">' + (T.running ? '暂停' : (T.left < T.total ? '继续' : '开始计时')) + '</button>'
      +     '<button type="button" class="btn ghost" data-act="tb-timer-reset">重置</button>'
      +   '</div>'
      + '</div>'
      + '<aside class="tb-timer-side">'
      +   '<div class="tb-side-h"><b>选择时长</b><span>点击预设，或自定义分钟数</span></div>'
      +   '<div class="tb-presets">' + presets.map(function(m){
          return '<button type="button" class="tb-preset' + (T.total === m * 60 ? ' on' : '') + '" data-act="tb-timer-set" data-m="' + m + '">' + m + ' 分钟</button>';
        }).join('') + '</div>'
      +   '<div class="tb-custom"><label for="tb-timer-min">自定义</label><input id="tb-timer-min" type="number" min="1" max="180" step="1" value="' + Math.round(T.total / 60) + '"><span>分钟</span>'
      +     '<button type="button" class="btn sm" data-act="tb-timer-custom">设定</button></div>'
      +   '<div class="tb-timer-tips">' + (window.icon ? icon('bulb') : '') + '<p>小贴士：小组讨论留 3 分钟，课堂练习留 5–10 分钟，最后 1 分钟会自动提示；结束时会响三声提示音。</p></div>'
      + '</aside>'
      + '</section>';
  }
  function timerPaint(){
    var T = TB.timer;
    var total = Math.max(1, T.total), left = Math.max(0, T.left);
    var txt = document.getElementById('tb-timer-text');
    var ring = document.getElementById('tb-ring-fg');
    var label = document.getElementById('tb-timer-label');
    var C = 2 * Math.PI * 118;
    if(txt) txt.textContent = mmss(left);
    if(ring) ring.setAttribute('stroke-dashoffset', String(C * (1 - Math.max(0, Math.min(1, left / total)))));
    if(label) label.textContent = T.running ? '计时中…' : (left <= 0 ? '时间到' : (left < total ? '已暂停' : '准备开始'));
  }
  function timerTick(){
    var T = TB.timer;
    if(!T.running) return;
    var left = (T.endAt - Date.now()) / 1000;
    if(left <= 0){
      T.left = 0; T.running = false;
      clearInterval(T._t); T._t = null;
      timerPaint();
      var ring = document.getElementById('tb-timer-ring');
      if(ring) ring.classList.remove('running'), ring.classList.add('done');
      beep(880, 0.22); beep(880, 0.22, 0.35); beep(1174, 0.4, 0.7);
      toast('时间到！');
      if(typeof window.confetti === 'function') window.confetti(30);
      App.render();
      return;
    }
    T.left = left;
    timerPaint();
    if(left <= 60 && left > 59.6) beep(660, 0.12);
  }
  Actions['tb-timer-toggle'] = function(){
    var T = TB.timer;
    if(T.running){
      T.left = Math.max(0, (T.endAt - Date.now()) / 1000);
      T.running = false;
      clearInterval(T._t); T._t = null;
    }else{
      if(T.left <= 0) T.left = T.total;
      T.running = true;
      T.endAt = Date.now() + T.left * 1000;
      clearInterval(T._t);
      T._t = setInterval(timerTick, 200);
      beep(660, 0.08);
    }
    App.render();
  };
  Actions['tb-timer-reset'] = function(){
    var T = TB.timer;
    T.running = false; T.left = T.total;
    clearInterval(T._t); T._t = null;
    App.render();
  };
  Actions['tb-timer-set'] = function(ds){
    var m = parseInt(ds.m, 10) || 5;
    var T = TB.timer;
    T.total = m * 60; T.left = m * 60; T.running = false;
    clearInterval(T._t); T._t = null;
    App.render();
  };
  Actions['tb-timer-custom'] = function(){
    var inp = document.getElementById('tb-timer-min');
    var m = parseInt((inp && inp.value) || '', 10);
    if(!m || m < 1 || m > 180){ toast('请输入 1–180 之间的分钟数'); return; }
    var T = TB.timer;
    T.total = m * 60; T.left = m * 60; T.running = false;
    clearInterval(T._t); T._t = null;
    App.render();
  };

  /* ==========================================================
     3. 随机分组
     ========================================================== */
  function groupHtml(){
    var G = TB.group;
    var names = nameList();
    var cards = G.result.length ? G.result.map(function(g, i){
      return '<div class="tb-group-card sc-enter" style="--i:' + i + '">'
        + '<div class="tb-group-h"><span class="tb-group-n">第 ' + (i + 1) + ' 组</span><b>' + g.length + ' 人</b></div>'
        + '<div class="tb-group-members">' + g.map(function(n, j){ return '<span class="tb-member" style="--j:' + j + '">' + esc(n) + '</span>'; }).join('') + '</div>'
        + '</div>';
    }).join('') : '<div class="tb-group-empty">' + (window.icon ? icon('grid') : '') + '<b>还没有分组</b><span>在左侧填写名单与组数，点「开始分组」即可自动均衡分配</span></div>';
    return '<section class="tb-card tb-group">'
      + '<aside class="tb-group-side">'
      +   '<div class="tb-side-h"><b>参与名单</b><span>与「随机点名」共用同一份名单</span></div>'
      +   '<textarea id="tb-group-names" rows="9" placeholder="每行一个姓名">' + esc(TB.names) + '</textarea>'
      +   '<div class="tb-group-ctrl">'
      +     '<label for="tb-group-count">分成几组</label>'
      +     '<input id="tb-group-count" type="number" min="2" max="10" value="' + G.count + '">'
      +     '<span>组</span>'
      +     '<button type="button" class="btn primary" data-act="tb-group-go">开始分组</button>'
      +   '</div>'
      +   '<div class="tb-group-note">' + (window.icon ? icon('bulb') : '') + '按人数平均分配，组与组人数最多相差 1 人；每次分组结果随机，可重复点击直到满意。</div>'
      + '</aside>'
      + '<div class="tb-group-main">'
      +   '<div class="tb-side-h"><b>分组结果</b>' + (G.result.length ? '<button type="button" class="btn sm ghost" data-act="tb-group-copy">复制结果</button>' : '') + '</div>'
      +   '<div class="tb-groups' + (G.result.length ? ' has' : '') + '">' + cards + '</div>'
      + '</div>'
      + '</section>';
  }
  Actions['tb-group-go'] = function(){
    var ta = document.getElementById('tb-group-names');
    if(ta){ TB.names = ta.value; }
    var names = nameList();
    if(names.length < 2){ toast('至少需要 2 个姓名才能分组'); return; }
    var inp = document.getElementById('tb-group-count');
    var n = parseInt((inp && inp.value) || '', 10);
    if(!n || n < 2 || n > 10){ toast('组数请在 2–10 之间'); return; }
    if(n > names.length){ toast('组数不能多于人数'); return; }
    TB.group.count = n;
    /* Fisher–Yates 洗牌 */
    var arr = names.slice();
    for(var i = arr.length - 1; i > 0; i--){
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    var groups = [];
    for(var g = 0; g < n; g++) groups.push([]);
    arr.forEach(function(nm, idx){ groups[idx % n].push(nm); });
    TB.group.result = groups;
    save();
    App.render();
    beep(720, 0.12); beep(960, 0.16, 0.1);
    if(typeof window.confetti === 'function') window.confetti(22);
  };
  Actions['tb-group-copy'] = function(){
    var txt = TB.group.result.map(function(g, i){ return '第 ' + (i + 1) + ' 组：' + g.join('、'); }).join('\n');
    if(window.Social && Social.copyText) Social.copyText(txt, '分组结果已复制，可粘贴到班级群');
    else toast(txt);
  };

  /* ==========================================================
     4. 口算练习
     ========================================================== */
  function rnd(a, b){ return Math.floor(Math.random() * (b - a + 1)) + a; }
  function genOne(grade, ops){
    var pool = [];
    ['add', 'sub', 'mul', 'div'].forEach(function(k){ if(ops[k]) pool.push(k); });
    if(!pool.length) pool = ['add'];
    var op = pool[rnd(0, pool.length - 1)];
    if(grade === '1' || grade === '2'){
      if(op === 'add'){ var a = rnd(2, 18), b = rnd(2, 20 - a); return { q: a + ' + ' + b + ' =', a: a + b }; }
      if(op === 'sub'){ var a2 = rnd(5, 20), b2 = rnd(1, a2 - 1); return { q: a2 + ' − ' + b2 + ' =', a: a2 - b2 }; }
      if(op === 'mul'){ var x = rnd(2, 5), y = rnd(2, 5); return { q: x + ' × ' + y + ' =', a: x * y }; }
      var d = rnd(2, 5), q1 = rnd(2, 5); return { q: (d * q1) + ' ÷ ' + d + ' =', a: q1 };
    }
    if(grade === '3' || grade === '4'){
      if(op === 'add'){ var c = rnd(12, 89), e = rnd(11, 99 - c + 10); return { q: c + ' + ' + e + ' =', a: c + e }; }
      if(op === 'sub'){ var c2 = rnd(30, 100), e2 = rnd(5, c2 - 1); return { q: c2 + ' − ' + e2 + ' =', a: c2 - e2 }; }
      if(op === 'mul'){ var m1 = rnd(2, 9), m2 = rnd(2, 9); return { q: m1 + ' × ' + m2 + ' =', a: m1 * m2 }; }
      var dd = rnd(2, 9), qq = rnd(2, 9); return { q: (dd * qq) + ' ÷ ' + dd + ' =', a: qq };
    }
    if(op === 'add'){ var f = rnd(120, 890), h = rnd(50, 109); return { q: f + ' + ' + h + ' =', a: f + h }; }
    if(op === 'sub'){ var f2 = rnd(200, 999), h2 = rnd(30, f2 - 1); return { q: f2 + ' − ' + h2 + ' =', a: f2 - h2 }; }
    if(op === 'mul'){ var p1 = rnd(12, 49), p2 = rnd(2, 9); return { q: p1 + ' × ' + p2 + ' =', a: p1 * p2 }; }
    var dv = rnd(2, 9), qv = rnd(11, 49); return { q: (dv * qv) + ' ÷ ' + dv + ' =', a: qv };
  }
  function mathHtml(){
    var M = TB.math;
    var grades = [['1', '一、二年级'], ['3', '三、四年级'], ['5', '五、六年级']];
    var ops = [['add', '+ 加法'], ['sub', '− 减法'], ['mul', '× 乘法'], ['div', '÷ 除法']];
    var list = M.list.length ? M.list : (function(){
      /* 首次进入先生成一组，页面不空 */
      var arr = []; for(var i = 0; i < M.count; i++) arr.push(genOne(M.grade, M.ops));
      M.list = arr; return arr;
    })();
    return '<section class="tb-card tb-math">'
      + '<div class="tb-math-bar">'
      +   '<div class="tb-math-seg"><span>年级</span>' + grades.map(function(g){
          return '<button type="button" class="' + (M.grade === g[0] ? 'on' : '') + '" data-act="tb-math-grade" data-g="' + g[0] + '">' + g[1] + '</button>';
        }).join('') + '</div>'
      +   '<div class="tb-math-seg"><span>运算</span>' + ops.map(function(o){
          return '<button type="button" class="' + (M.ops[o[0]] ? 'on' : '') + '" data-act="tb-math-op" data-op="' + o[0] + '">' + o[1] + '</button>';
        }).join('') + '</div>'
      +   '<div class="tb-math-seg"><span>题量</span>' + [10, 15, 20].map(function(n){
          return '<button type="button" class="' + (M.count === n ? 'on' : '') + '" data-act="tb-math-count" data-n="' + n + '">' + n + ' 题</button>';
        }).join('') + '</div>'
      +   '<div class="tb-math-acts">'
      +     '<button type="button" class="btn primary" data-act="tb-math-gen">重新出题</button>'
      +     '<button type="button" class="btn ghost" data-act="tb-math-ans">' + (M.showAns ? '隐藏答案' : '显示答案') + '</button>'
      +     '<button type="button" class="btn ghost" data-act="tb-math-print">打印练习</button>'
      +   '</div>'
      + '</div>'
      + '<div class="tb-math-sheet' + (M.showAns ? ' show-ans' : '') + '" id="tb-math-sheet">'
      +   '<div class="tb-math-title"><b>口算练习</b><span>姓名：____________　班级：____________　用时：________　得分：________</span></div>'
      +   '<div class="tb-math-grid">' + list.map(function(it, i){
          return '<div class="tb-math-item" style="--i:' + i + '"><span class="tb-math-no">' + (i + 1) + '.</span>'
            + '<span class="tb-math-q">' + esc(it.q) + '</span><span class="tb-math-blank">（　　）</span>'
            + '<span class="tb-math-a">' + esc(String(it.a)) + '</span></div>';
        }).join('') + '</div>'
      + '</div>'
      + '</section>';
  }
  Actions['tb-math-grade'] = function(ds){ TB.math.grade = ds.g || '3'; TB.math.list = []; App.render(); };
  Actions['tb-math-op'] = function(ds){
    var k = ds.op;
    if(!k) return;
    TB.math.ops[k] = !TB.math.ops[k];
    var any = Object.keys(TB.math.ops).some(function(x){ return TB.math.ops[x]; });
    if(!any){ TB.math.ops[k] = true; toast('至少保留一种运算'); }
    save(); TB.math.list = []; App.render();
  };
  Actions['tb-math-count'] = function(ds){ TB.math.count = parseInt(ds.n, 10) || 10; save(); TB.math.list = []; App.render(); };
  Actions['tb-math-gen'] = function(){
    var M = TB.math;
    var arr = [];
    var guard = 0;
    while(arr.length < M.count && guard < M.count * 30){
      guard++;
      var it = genOne(M.grade, M.ops);
      /* 避免连续重复题目 */
      if(arr.length && arr[arr.length - 1].q === it.q) continue;
      arr.push(it);
    }
    M.list = arr; M.showAns = false;
    App.render();
    beep(760, 0.1);
  };
  Actions['tb-math-ans'] = function(){
    TB.math.showAns = !TB.math.showAns;
    var sheet = document.getElementById('tb-math-sheet');
    if(sheet) sheet.classList.toggle('show-ans', TB.math.showAns);
    var btn = document.querySelector('[data-act="tb-math-ans"]');
    if(btn) btn.textContent = TB.math.showAns ? '隐藏答案' : '显示答案';
  };
  Actions['tb-math-print'] = function(){
    var M = TB.math;
    var w = window.open('', '_blank');
    if(!w){ toast('浏览器拦截了新窗口，请允许弹窗后重试'); return; }
    var items = (M.list || []).map(function(it, i){
      return '<div class="it"><span>' + (i + 1) + '.</span><b>' + esc(it.q) + '</b><i>（　　　）</i></div>';
    }).join('');
    w.document.write('<html><head><meta charset="utf-8"><title>口算练习</title><style>body{font-family:"Microsoft YaHei",sans-serif;padding:28px 36px;color:#222}h1{font-size:22px;margin:0 0 6px}.meta{font-size:13px;color:#555;margin-bottom:18px;border-bottom:1px dashed #999;padding-bottom:10px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 36px;font-size:17px}.it{display:flex;gap:8px;align-items:baseline}.it span{color:#888;width:22px}.it b{font-weight:500;min-width:120px}.it i{font-style:normal;color:#bbb}@media print{body{padding:10mm}}</style></head><body><h1>口算练习（' + esc(({ '1': '一、二年级', '3': '三、四年级', '5': '五、六年级' })[M.grade] || '') + ' · ' + M.count + ' 题）</h1><div class="meta">姓名：____________　班级：____________　日期：____________　用时：________　得分：________</div><div class="grid">' + items + '</div></body></html>');
    w.document.close();
    setTimeout(function(){ try{ w.focus(); w.print(); }catch(e){} }, 300);
  };

  /* 重新生成练习题时如果 M.list 为空会在 mathHtml 里补上，所以 grade/op/count 切换后 App.render 已有新题 */

  /* ==========================================================
     5. 小组积分
     ========================================================== */
  function scoreHtml(){
    var teams = TB.score.teams || [];
    var max = Math.max.apply(null, teams.map(function(t){ return t.score; }).concat([0]));
    var lead = teams.filter(function(t){ return t.score === max && max > 0; }).length === 1 ? max : null;
    return '<section class="tb-card tb-score">'
      + '<div class="tb-score-head"><div class="tb-side-h"><b>课堂小组积分</b><span>点 +1 / +2 / −1 即时计分，领先小组自动加冕</span></div>'
      +   '<div class="tb-score-acts">'
      +     '<button type="button" class="btn sm ghost" data-act="tb-score-add">+ 添加小组</button>'
      +     '<button type="button" class="btn sm ghost danger" data-act="tb-score-reset">全部清零</button>'
      +   '</div>'
      + '</div>'
      + '<div class="tb-teams">' + teams.map(function(t, i){
          var isLead = lead != null && t.score === lead;
          var tone = COLORS[i % COLORS.length];
          return '<div class="tb-team' + (isLead ? ' lead' : '') + '" data-i="' + i + '" style="--tc:' + tone + '">'
            + (isLead ? '<span class="tb-crown" aria-label="领先">👑</span>' : '')
            + '<div class="tb-team-name">' + esc(t.name) + '</div>'
            + '<div class="tb-team-score" data-score="' + i + '">' + t.score + '</div>'
            + '<div class="tb-team-ops">'
            +   '<button type="button" class="tb-sbtn minus" data-act="tb-score-op" data-i="' + i + '" data-d="-1">−1</button>'
            +   '<button type="button" class="tb-sbtn plus" data-act="tb-score-op" data-i="' + i + '" data-d="1">+1</button>'
            +   '<button type="button" class="tb-sbtn plus2" data-act="tb-score-op" data-i="' + i + '" data-d="2">+2</button>'
            + '</div>'
            + '</div>';
        }).join('') + '</div>'
      + '<div class="tb-score-foot">' + (window.icon ? icon('bulb') : '') + '积分只保存在这台设备上，不会上传学生数据；下课后点「全部清零」即可开始新一节课。</div>'
      + '</section>';
  }
  Actions['tb-score-op'] = function(ds){
    var i = parseInt(ds.i, 10), d = parseInt(ds.d, 10) || 0;
    var t = TB.score.teams[i]; if(!t) return;
    t.score = Math.max(0, t.score + d);
    save();
    /* 直接更新 DOM，避免整页闪烁，让加分有"跳一下"的动画 */
    var card = document.querySelector('.tb-team[data-i="' + i + '"]');
    var sc = card ? card.querySelector('.tb-team-score') : null;
    if(sc){
      sc.textContent = String(t.score);
      sc.classList.remove('bump'); void sc.offsetWidth; sc.classList.add('bump');
    }
    var teams = TB.score.teams;
    var max = Math.max.apply(null, teams.map(function(x){ return x.score; }).concat([0]));
    var leaders = teams.filter(function(x){ return x.score === max && max > 0; });
    document.querySelectorAll('.tb-team').forEach(function(el, idx){
      var tm = teams[idx]; if(!tm) return;
      var lead = leaders.length === 1 && tm.score === max && max > 0;
      el.classList.toggle('lead', lead);
      var crown = el.querySelector('.tb-crown');
      if(lead && !crown){
        var s = document.createElement('span'); s.className = 'tb-crown'; s.setAttribute('aria-label', '领先'); s.textContent = '👑';
        el.insertBefore(s, el.firstChild);
      }else if(!lead && crown){ crown.remove(); }
    });
    if(d > 0){
      beep(660 + d * 120, 0.08);
      if(sc && t.score >= 10 && t.score % 10 === 0){
        if(typeof window.confetti === 'function') window.confetti(30);
      }
    }
  };
  Actions['tb-score-add'] = function(){
    if(TB.score.teams.length >= 8){ toast('最多 8 个小组'); return; }
    var nm = window.prompt('新小组名称', '第 ' + (TB.score.teams.length + 1) + ' 组');
    if(nm === null) return;
    nm = String(nm).trim().slice(0, 10) || ('第 ' + (TB.score.teams.length + 1) + ' 组');
    TB.score.teams.push({ name: nm, score: 0 });
    save(); App.render();
  };
  Actions['tb-score-reset'] = function(){
    if(!window.confirm('把所有小组的分数清零吗？')) return;
    TB.score.teams.forEach(function(t){ t.score = 0; });
    save(); App.render(); toast('积分已清零');
  };

  /* ==========================================================
     6. 幸运转盘（Canvas）
     ========================================================== */
  function wheelOpts(){
    var arr = String(TB.wheel.opts || '').split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
    return arr.slice(0, 12);
  }
  function wheelHtml(){
    var opts = wheelOpts();
    return '<section class="tb-card tb-wheel">'
      + '<div class="tb-wheel-stage">'
      +   '<div class="tb-wheel-wrap">'
      +     '<canvas id="tb-wheel" width="680" height="680" aria-label="幸运转盘"></canvas>'
      +     '<div class="tb-wheel-pin" aria-hidden="true"></div>'
      +     '<button type="button" class="tb-wheel-center" data-act="tb-wheel-spin"' + (TB.wheel.spinning ? ' disabled' : '') + '>' + (TB.wheel.spinning ? '…' : '开始<br>转动') + '</button>'
      +   '</div>'
      +   '<div class="tb-wheel-result' + (TB.wheel.result ? ' on' : '') + '" id="tb-wheel-result">' + (TB.wheel.result ? '抽中：<b>' + esc(TB.wheel.result) + '</b>' : '点中间的按钮开始转动') + '</div>'
      + '</div>'
      + '<aside class="tb-wheel-side">'
      +   '<div class="tb-side-h"><b>转盘选项</b><span>每行一个，最多 12 项</span></div>'
      +   '<textarea id="tb-wheel-opts" rows="8" placeholder="每行一个选项，例如：课文朗读&#10;背诵古诗&#10;回答问题">' + esc(TB.wheel.opts) + '</textarea>'
      +   '<button type="button" class="btn primary tb-wheel-btn" data-act="tb-wheel-spin"' + (TB.wheel.spinning ? ' disabled' : '') + '>转动转盘</button>'
      +   '<div class="tb-group-note">' + (window.icon ? icon('bulb') : '') + '可以写课堂任务（朗读、板演、抽背），也可以写奖励（免作业卡、加分）。改完选项后转盘会自动重绘。</div>'
      + '</aside>'
      + '</section>';
  }
  function wheelColors(){
    return ['#8FC3B1', '#E7B48F', '#9BA9E8', '#E6C57A', '#7FC0CC', '#D9A2C4', '#A9D19B', '#E2A0A0', '#B8C4E8', '#EFCB9A', '#97CBB8', '#D7B0D0'];
  }
  function wheelDraw(angle, highlight){
    var cv = document.getElementById('tb-wheel');
    if(!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    var W = cv.width, H = cv.height, cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 26;
    ctx.clearRect(0, 0, W, H);
    var opts = wheelOpts();
    var n = opts.length || 1;
    var seg = Math.PI * 2 / n;
    var cols = wheelColors();
    /* 外圈柔光 */
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R + 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(78,140,122,.10)'; ctx.fill();
    ctx.restore();
    for(var i = 0; i < n; i++){
      var a0 = angle + i * seg, a1 = a0 + seg;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, a0, a1);
      ctx.closePath();
      ctx.fillStyle = (opts.length ? cols[i % cols.length] : '#DCEBE5');
      if(highlight === i) ctx.fillStyle = '#4E8C7A';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.lineWidth = 4;
      ctx.stroke();
      /* 文字 */
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a0 + seg / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      var label = opts[i] || '（请填写选项）';
      if(label.length > 8) label = label.slice(0, 8) + '…';
      ctx.font = '600 30px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.fillStyle = (highlight === i) ? '#FFFFFF' : '#2B3A35';
      ctx.fillText(label, R - 30, 0);
      ctx.restore();
    }
    /* 中心圆 */
    ctx.beginPath(); ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.strokeStyle = 'rgba(78,140,122,.25)'; ctx.lineWidth = 6; ctx.stroke();
  }
  var WHEEL_RAF = null;
  function wheelMount(){
    var opts = wheelOpts();
    /* 修正角度：保证初始指向与已保存结果一致 */
    wheelDraw(TB.wheel.angle, -1);
    if(opts.length && TB.wheel.result){
      /* 重新指向结果，避免改选项后高亮错位 */
    }
  }
  Actions['tb-wheel-spin'] = function(){
    if(TB.wheel.spinning) return;
    var opts = wheelOpts();
    if(opts.length < 2){ toast('至少填写 2 个选项才能转动转盘'); return; }
    var cv = document.getElementById('tb-wheel');
    if(!cv) return;
    TB.wheel.spinning = true;
    TB.wheel.result = '';
    var resEl = document.getElementById('tb-wheel-result');
    if(resEl){ resEl.classList.remove('on'); resEl.textContent = '转动中…'; }
    var btns = document.querySelectorAll('.tb-wheel-btn, .tb-wheel-center');
    Array.prototype.forEach.call(btns, function(b){ b.disabled = true; });
    var n = opts.length, seg = Math.PI * 2 / n;
    var start = TB.wheel.angle;
    var spins = 6 * Math.PI * 2 + Math.random() * Math.PI * 2;
    var target = start + spins;
    var dur = 4200, t0 = performance.now();
    if(WHEEL_RAF) cancelAnimationFrame(WHEEL_RAF);
    (function frame(now){
      var p = Math.min(1, (now - t0) / dur);
      var e = 1 - Math.pow(1 - p, 4);
      var ang = start + (target - start) * e;
      TB.wheel.angle = ang;
      wheelDraw(ang, -1);
      if(p < 1){ WHEEL_RAF = requestAnimationFrame(frame); }
      else{
        WHEEL_RAF = null;
        var pointer = -Math.PI / 2; /* 指针在正上方 */
        var rel = ((pointer - target) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        var idx = Math.floor(rel / seg) % n;
        TB.wheel.spinning = false;
        TB.wheel.result = opts[idx];
        wheelDraw(target, idx);
        if(resEl){ resEl.classList.add('on'); resEl.innerHTML = '抽中：<b>' + esc(opts[idx]) + '</b>'; }
        Array.prototype.forEach.call(document.querySelectorAll('.tb-wheel-btn, .tb-wheel-center'), function(b){
          b.disabled = false; b.innerHTML = b.classList.contains('tb-wheel-center') ? '再转<br>一次' : '转动转盘';
        });
        beep(780, 0.12); beep(1040, 0.22, 0.12);
        if(typeof window.confetti === 'function') window.confetti(40);
      }
    })(performance.now());
  };

  /* ==========================================================
     7. 课堂应答（A/B/C/D 举手统计）
     ========================================================== */
  function leadText(){
    var V = TB.vote, max = 0, ks = [];
    V.opts.forEach(function(o){
      var n = Number(o.n) || 0;
      if(n > max){ max = n; ks = [o.k]; }
      else if(n === max && n > 0) ks.push(o.k);
    });
    return max ? ks.join(' / ') + '（' + max + ' 票）' : '';
  }
  function voteHtml(){
    var V = TB.vote;
    var total = V.opts.reduce(function(n, o){ return n + (Number(o.n) || 0); }, 0);
    var max = V.opts.reduce(function(m, o){ return Math.max(m, Number(o.n) || 0); }, 0);
    return '<section class="tb-card tb-vote">'
      + '<div class="tb-vote-q"><label for="tb-vote-q">课堂问题</label>'
      +   '<input id="tb-vote-q" type="text" value="' + esc(V.q) + '" placeholder="写下要问学生的问题" maxlength="80" autocomplete="off"></div>'
      + '<div class="tb-vote-list">' + V.opts.map(function(o, i){
          var n = Number(o.n) || 0, pct = total ? Math.round(n * 100 / total) : 0;
          return '<div class="tb-vote-row' + (n && n === max ? ' top' : '') + '">'
            + '<span class="tb-vote-k">' + o.k + '</span>'
            + '<input class="tb-vote-t" data-i="' + i + '" type="text" value="' + esc(o.t) + '" maxlength="30" aria-label="选项 ' + o.k + '">'
            + '<div class="tb-vote-bar"><i style="width:' + pct + '%"></i><span>' + n + ' 票 · ' + pct + '%</span></div>'
            + '<div class="tb-vote-btns">'
            +   '<button type="button" class="tb-vote-btn" data-act="tb-vote-inc" data-i="' + i + '" aria-label="' + o.k + ' 加一票">+1</button>'
            +   '<button type="button" class="tb-vote-btn ghost" data-act="tb-vote-dec" data-i="' + i + '" aria-label="' + o.k + ' 减一票">−1</button>'
            + '</div></div>';
        }).join('') + '</div>'
      + '<div class="tb-vote-foot"><span>' + (window.icon ? icon('chart') : '') + ' 合计 <b>' + total + '</b> 票'
      +   (total ? ' · 领先选项 <b>' + esc(leadText()) + '</b>' : ' · 还没有人举手') + '</span>'
      +   '<button type="button" class="btn xs ghost" data-act="tb-vote-reset">清零重新统计</button></div>'
      + '</section>';
  }
  Actions['tb-vote-inc'] = function(ds){
    var o = TB.vote.opts[Number(ds.i) || 0]; if(!o) return;
    o.n = (Number(o.n) || 0) + 1; App.render();
  };
  Actions['tb-vote-dec'] = function(ds){
    var o = TB.vote.opts[Number(ds.i) || 0]; if(!o) return;
    o.n = Math.max(0, (Number(o.n) || 0) - 1); App.render();
  };
  Actions['tb-vote-reset'] = function(){
    TB.vote.opts.forEach(function(o){ o.n = 0; }); App.render(); toast('已清零，重新统计');
  };

  /* ==========================================================
     8. 电子白板（Canvas 手写，可存图片）
     ========================================================== */
  function boardHtml(){
    var B = TB.board;
    var colors = ['#2B3A35', '#3F7566', '#C98A6D', '#3E6FA3', '#A34D4D', '#8A6BB0'];
    return '<section class="tb-card tb-board">'
      + '<div class="tb-board-bar">'
      +   '<div class="tb-board-colors" role="group" aria-label="画笔颜色">' + colors.map(function(c){
            return '<button type="button" class="tb-bcolor' + (B.color === c && !B.erase ? ' on' : '') + '" data-act="tb-board-color" data-c="' + c + '" style="background:' + c + '" aria-label="画笔颜色 ' + c + '"></button>';
          }).join('') + '</div>'
      +   '<div class="tb-board-sizes" role="group" aria-label="画笔粗细">' + [3, 5, 8, 12].map(function(n){
            return '<button type="button" class="tb-bsize' + (B.size === n && !B.erase ? ' on' : '') + '" data-act="tb-board-size" data-n="' + n + '" aria-label="画笔粗细 ' + n + '"><i style="width:' + (n + 2) + 'px;height:' + (n + 2) + 'px"></i><span>' + n + '</span></button>';
          }).join('') + '</div>'
      +   '<button type="button" class="btn xs' + (B.erase ? ' primary' : ' ghost') + '" data-act="tb-board-erase">橡皮</button>'
      +   '<button type="button" class="btn xs ghost" data-act="tb-board-clear">清空</button>'
      +   '<button type="button" class="btn xs ghost" data-act="tb-board-save">保存图片</button>'
      + '</div>'
      + '<canvas id="tb-board-cv" class="tb-board-cv" width="1080" height="480" aria-label="电子白板画布"></canvas>'
      + '<div class="tb-board-tip">' + (window.icon ? icon('bulb') : '') + ' 可用鼠标、触控笔或手指书写；内容只在本机，刷新后清空，需要留存请点「保存图片」。</div>'
      + '</section>';
  }
  var BOARD_DRAWING = false, BOARD_LAST = null;
  function boardSyncBar(){
    var B = TB.board;
    document.querySelectorAll('.tb-bcolor').forEach(function(b){ b.classList.toggle('on', b.dataset.c === B.color && !B.erase); });
    document.querySelectorAll('.tb-bsize').forEach(function(b){ b.classList.toggle('on', parseInt(b.dataset.n, 10) === B.size && !B.erase); });
    var eb = document.querySelector('[data-act="tb-board-erase"]');
    if(eb) eb.className = 'btn xs ' + (B.erase ? 'primary' : 'ghost');
  }
  function boardMount(){
    var cv = document.getElementById('tb-board-cv');
    if(!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, cv.width, cv.height);   /* 铺白底，保存图片才不是透明 */
    function pos(ev){
      var r = cv.getBoundingClientRect();
      return { x: (ev.clientX - r.left) * cv.width / r.width, y: (ev.clientY - r.top) * cv.height / r.height };
    }
    function strokeStyleNow(){
      return TB.board.erase ? '#FFFFFF' : TB.board.color;
    }
    function widthNow(){
      return TB.board.erase ? Math.max(18, (TB.board.size || 5) * 4) : (TB.board.size || 5);
    }
    cv.addEventListener('pointerdown', function(ev){
      if(ev.button !== undefined && ev.button !== 0) return;
      BOARD_DRAWING = true; BOARD_LAST = pos(ev);
      ctx.strokeStyle = strokeStyleNow(); ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = widthNow();
      ctx.beginPath(); ctx.arc(BOARD_LAST.x, BOARD_LAST.y, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill();
      if(cv.setPointerCapture){ try{ cv.setPointerCapture(ev.pointerId); }catch(e){} }
      if(ev.cancelable) ev.preventDefault();
    });
    cv.addEventListener('pointermove', function(ev){
      if(!BOARD_DRAWING) return;
      var p = pos(ev);
      ctx.strokeStyle = strokeStyleNow(); ctx.lineWidth = widthNow();
      ctx.beginPath(); ctx.moveTo(BOARD_LAST.x, BOARD_LAST.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      BOARD_LAST = p;
      if(ev.cancelable) ev.preventDefault();
    });
    function end(){ BOARD_DRAWING = false; BOARD_LAST = null; }
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('dblclick', function(){ ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, cv.width, cv.height); });
  }
  Actions['tb-board-color'] = function(ds){
    TB.board.color = ds.c || '#2B3A35'; TB.board.erase = false; boardSyncBar();
  };
  Actions['tb-board-size'] = function(ds){
    TB.board.size = parseInt(ds.n, 10) || 5; TB.board.erase = false; boardSyncBar();
  };
  Actions['tb-board-erase'] = function(){
    TB.board.erase = !TB.board.erase; boardSyncBar();
  };
  Actions['tb-board-clear'] = function(){
    var cv = document.getElementById('tb-board-cv'); if(!cv) return;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, cv.width, cv.height);
    toast('白板已清空');
  };
  Actions['tb-board-save'] = function(){
    var cv = document.getElementById('tb-board-cv'); if(!cv) return;
    try{
      var a = document.createElement('a');
      a.href = cv.toDataURL('image/png');
      a.download = '课堂白板_' + new Date().toISOString().slice(0, 10) + '.png';
      document.body.appendChild(a); a.click(); a.remove();
      toast('白板已保存为图片');
    }catch(e){ toast('保存失败：' + e.message); }
  };

  /* ==========================================================
     9. 单词闪卡
     ========================================================== */
  function flashList(){
    var raw = String(TB.flash.raw || '').split(/\r?\n/).map(function(x){ return x.trim(); }).filter(Boolean);
    var out = raw.map(function(line){
      var m = line.match(/^([^\s,，\t]+)[\s,，\t]+(.+)$/);
      return m ? { f: m[1], b: m[2] } : { f: line, b: line };
    });
    return out.length ? out : [{ f: 'apple', b: '苹果' }];
  }
  function flashHtml(){
    var F = TB.flash, list = flashList();
    if(F.idx >= list.length) F.idx = 0;
    if(F.idx < 0) F.idx = list.length - 1;
    var card = list[F.idx];
    var known = 0, again = 0;
    Object.keys(F.known || {}).forEach(function(k){ if(F.known[k]) known++; });
    Object.keys(F.again || {}).forEach(function(k){ if(F.again[k]) again++; });
    var front = card.f, back = card.b;
    return '<section class="tb-card tb-flash">'
      + '<div class="tb-flash-main">'
      + '<div class="tb-flash-stage' + (F.flip ? ' flip' : '') + '" data-act="tb-flash-flip" role="button" tabindex="0" aria-label="点击卡片翻面">'
      +   '<span class="tb-flash-kicker">' + (F.flip ? '背面 · 释义' : '正面 · 词条') + '</span>'
      +   '<div class="tb-flash-word' + (/[\u4e00-\u9fa5]/.test(F.flip ? back : front) ? ' zh' : '') + '">' + esc(F.flip ? back : front) + '</div>'
      +   '<span class="tb-flash-tip">' + (window.icon ? icon('loop') : '') + ' 点击卡片翻面</span>'
      + '</div>'
      + '<div class="tb-flash-ctrl">'
      +   '<button type="button" class="btn ghost" data-act="tb-flash-prev">上一张</button>'
      +   '<span class="tb-flash-idx">' + (F.idx + 1) + ' / ' + list.length + '</span>'
      +   '<button type="button" class="btn ghost" data-act="tb-flash-next">下一张</button>'
      + '</div>'
      + '<div class="tb-flash-mark">'
      +   '<button type="button" class="tb-mark again" data-act="tb-flash-again">再练练</button>'
      +   '<button type="button" class="tb-mark known" data-act="tb-flash-known">会了</button>'
      + '</div>'
      + '<div class="tb-flash-stat">已掌握 <b>' + known + '</b> 张 · 待巩固 <b>' + again + '</b> 张 · 共 ' + list.length + ' 张</div>'
      + '</div>'
      + '<aside class="tb-flash-side">'
      +   '<div class="tb-side-h"><b>词表</b><span>每行一个：英文 中文（空格或逗号分隔）</span></div>'
      +   '<textarea id="tb-flash-raw" rows="10" placeholder="apple 苹果&#10;banana 香蕉" spellcheck="false">' + esc(TB.flash.raw) + '</textarea>'
      +   '<div class="tb-flash-side-btns">'
      +     '<button type="button" class="btn ghost sm" data-act="tb-flash-shuffle">打乱顺序</button>'
      +     '<button type="button" class="btn ghost sm" data-act="tb-flash-reset">重新开始</button>'
      +   '</div>'
      +   '<div class="tb-group-note">' + (window.icon ? icon('bulb') : '') + ' 第一批词表已内置常用词，直接改成自己班级的单词表即可；只保存在本机。</div>'
      + '</aside>'
      + '</section>';
  }
  function flashStep(dir){
    var F = TB.flash, list = flashList();
    F.idx = (F.idx + dir + list.length) % list.length;
    F.flip = false;
    App.render();
  }
  Actions['tb-flash-flip'] = function(){ TB.flash.flip = !TB.flash.flip; App.render(); };
  Actions['tb-flash-prev'] = function(){ flashStep(-1); };
  Actions['tb-flash-next'] = function(){ flashStep(1); };
  Actions['tb-flash-known'] = function(){
    var F = TB.flash, list = flashList();
    F.known[F.idx] = true; delete F.again[F.idx];
    if(F.idx < list.length - 1){ F.idx++; F.flip = false; } else { toast('这一轮已经过完，点「重新开始」再来一遍'); }
    App.render();
  };
  Actions['tb-flash-again'] = function(){
    var F = TB.flash, list = flashList();
    F.again[F.idx] = true; delete F.known[F.idx];
    if(F.idx < list.length - 1){ F.idx++; F.flip = false; } else { toast('这一轮已经过完，点「重新开始」再来一遍'); }
    App.render();
  };
  Actions['tb-flash-shuffle'] = function(){
    var raw = String(TB.flash.raw || '').split(/\r?\n/).map(function(x){ return x.trim(); }).filter(Boolean);
    for(var i = raw.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)); var t = raw[i]; raw[i] = raw[j]; raw[j] = t; }
    TB.flash.raw = raw.join('\n'); TB.flash.idx = 0; TB.flash.flip = false;
    TB.flash.known = {}; TB.flash.again = {}; save(); App.render();
  };
  Actions['tb-flash-reset'] = function(){
    TB.flash.idx = 0; TB.flash.flip = false; TB.flash.known = {}; TB.flash.again = {};
    App.render(); toast('已重置，重新开始');
  };

  /* ==========================================================
     10. 朗读训练（浏览器自带语音）
     ========================================================== */
  function stopSpeak(){
    TB.read.on = false;
    try{ if(window.speechSynthesis) window.speechSynthesis.cancel(); }catch(e){}
  }
  function speakText(text, rate){
    if(!window.speechSynthesis || !window.SpeechSynthesisUtterance) return false;
    try{
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text));
      u.lang = /[\u4e00-\u9fa5]/.test(text) ? 'zh-CN' : 'en-US';
      u.rate = Number(rate) || 1;
      u.onend = function(){ TB.read.on = false; };
      TB.read.on = true;
      window.speechSynthesis.speak(u);
      return true;
    }catch(e){ return false; }
  }
  function readHtml(){
    var R = TB.read;
    return '<section class="tb-card tb-read">'
      + '<div class="tb-read-main">'
      + '<div class="tb-read-stage" id="tb-read-stage" style="font-size:' + R.size + 'px">' + (esc(R.text).replace(/\n/g, '<br>') || '…') + '</div>'
      + '<div class="tb-read-bar">'
      +   '<button type="button" class="btn primary" data-act="tb-read-play">' + (window.icon ? icon('msg') : '') + ' 开始朗读</button>'
      +   '<button type="button" class="btn ghost" data-act="tb-read-stop">停止</button>'
      +   '<div class="tb-read-size" role="group" aria-label="字号">'
      +     '<button type="button" data-act="tb-read-size" data-d="-1" aria-label="减小字号">A−</button>'
      +     '<span>' + R.size + 'px</span>'
      +     '<button type="button" data-act="tb-read-size" data-d="1" aria-label="增大字号">A+</button>'
      +   '</div>'
      +   '<label class="tb-read-rate">语速<select id="tb-read-rate">'
      +     [[0.75, '慢'], [1, '正常'], [1.25, '稍快'], [1.5, '快']].map(function(x){
            return '<option value="' + x[0] + '"' + (Number(R.rate) === x[0] ? ' selected' : '') + '>' + x[1] + '</option>';
          }).join('') + '</select></label>'
      + '</div>'
      + '<div class="tb-board-tip">' + (window.icon ? icon('bulb') : '') + ' 朗读使用浏览器自带的语音（无需联网服务）；不同设备音色略有差异，首次点击才会发声。</div>'
      + '</div>'
      + '<aside class="tb-read-side">'
      +   '<div class="tb-side-h"><b>朗读内容</b><span>支持中文与英文，换行会保留</span></div>'
      +   '<textarea id="tb-read-raw" rows="10" placeholder="粘贴课文或英语段落">' + esc(R.text) + '</textarea>'
      +   '<button type="button" class="btn primary tb-read-side-btn" data-act="tb-read-play">朗读这段文字</button>'
      +   '<div class="tb-group-note">' + (window.icon ? icon('bulb') : '') + ' 早读领读、英语跟读、听写报词都能用；语速可先调「慢」试一试。</div>'
      + '</aside>'
      + '</section>';
  }
  Actions['tb-read-play'] = function(){
    var R = TB.read;
    if(!R.text || !String(R.text).trim()){ toast('先填写要朗读的内容'); return; }
    if(!speakText(String(R.text).replace(/\n/g, '，'), R.rate)){ toast('当前浏览器不支持语音朗读，建议使用 Chrome / Edge'); return; }
    toast('开始朗读，可随时点「停止」');
  };
  Actions['tb-read-stop'] = function(){ stopSpeak(); toast('已停止朗读'); };
  Actions['tb-read-size'] = function(ds){
    var R = TB.read;
    R.size = Math.max(26, Math.min(72, (R.size || 40) + (parseInt(ds.d, 10) || 0) * 4));
    var st = document.getElementById('tb-read-stage'); if(st) st.style.fontSize = R.size + 'px';
    var lab = document.querySelector('.tb-read-size span'); if(lab) lab.textContent = R.size + 'px';
    save();
  };

  /* ==========================================================
     11. 古诗背诵（内置 6 首小学必背）
     ========================================================== */
  var POEMS = [
    { t: '静夜思', a: '唐 · 李白', lines: ['床前明月光，', '疑是地上霜。', '举头望明月，', '低头思故乡。'] },
    { t: '春晓', a: '唐 · 孟浩然', lines: ['春眠不觉晓，', '处处闻啼鸟。', '夜来风雨声，', '花落知多少。'] },
    { t: '咏鹅', a: '唐 · 骆宾王', lines: ['鹅，鹅，鹅，', '曲项向天歌。', '白毛浮绿水，', '红掌拨清波。'] },
    { t: '悯农（其二）', a: '唐 · 李绅', lines: ['锄禾日当午，', '汗滴禾下土。', '谁知盘中餐，', '粒粒皆辛苦。'] },
    { t: '登鹳雀楼', a: '唐 · 王之涣', lines: ['白日依山尽，', '黄河入海流。', '欲穷千里目，', '更上一层楼。'] },
    { t: '望庐山瀑布', a: '唐 · 李白', lines: ['日照香炉生紫烟，', '遥看瀑布挂前川。', '飞流直下三千尺，', '疑是银河落九天。'] }
  ];
  function poemHtml(){
    var P = TB.poem, poem = POEMS[P.idx] || POEMS[0];
    var shown = P.all ? poem.lines.length : P.show;
    var nums = ['一', '二', '三', '四', '五', '六', '七', '八'];
    return '<section class="tb-card tb-poem">'
      + '<div class="tb-poem-h"><span class="tb-poem-t">' + esc(poem.t) + '</span><span class="tb-poem-a">' + esc(poem.a) + '</span></div>'
      + '<div class="tb-poem-lines">' + poem.lines.map(function(line, i){
          var on = i < shown;
          return '<button type="button" class="tb-poem-line' + (on ? ' on' : '') + '" data-act="tb-poem-peek" data-i="' + i + '" aria-label="第 ' + (i + 1) + ' 句">'
            + (on ? esc(line) : '<i>第 ' + (nums[i] || (i + 1)) + ' 句 · 点击查看</i>') + '</button>';
        }).join('') + '</div>'
      + '<div class="tb-poem-ctrl">'
      +   '<button type="button" class="btn ghost" data-act="tb-poem-prev">上一首</button>'
      +   '<button type="button" class="btn primary" data-act="tb-poem-nextline">' + (shown >= poem.lines.length ? '已全部显示' : '提示下一句') + '</button>'
      +   '<button type="button" class="btn ghost" data-act="tb-poem-all">' + (P.all ? '重新隐藏' : '全部显示') + '</button>'
      +   '<button type="button" class="btn ghost" data-act="tb-poem-read">' + (window.icon ? icon('msg') : '') + ' 朗读</button>'
      +   '<button type="button" class="btn ghost" data-act="tb-poem-next">下一首</button>'
      + '</div>'
      + '<div class="tb-poem-idx">' + (P.idx + 1) + ' / ' + POEMS.length + ' 首 · 小学必背古诗</div>'
      + '</section>';
  }
  function poemGo(d){
    var P = TB.poem;
    P.idx = (P.idx + d + POEMS.length) % POEMS.length;
    P.show = 0; P.all = false;
    if(TB.read.on) stopSpeak();
    App.render();
  }
  Actions['tb-poem-prev'] = function(){ poemGo(-1); };
  Actions['tb-poem-next'] = function(){ poemGo(1); };
  Actions['tb-poem-nextline'] = function(){
    var P = TB.poem, poem = POEMS[P.idx] || POEMS[0];
    if(P.all){ P.show = poem.lines.length; P.all = false; }
    if(P.show >= poem.lines.length){ toast('四句都显示完了，可以整首背一遍'); return; }
    P.show = Math.min(poem.lines.length, (P.show || 0) + 1);
    App.render();
  };
  Actions['tb-poem-all'] = function(){
    var P = TB.poem;
    if(P.all){ P.all = false; P.show = 0; } else { P.all = true; P.show = 0; }
    App.render();
  };
  Actions['tb-poem-peek'] = function(ds){
    var P = TB.poem, poem = POEMS[P.idx] || POEMS[0];
    var i = parseInt(ds.i, 10) || 0;
    if(P.all) return;
    if(i >= P.show){ P.show = Math.min(poem.lines.length, i + 1); App.render(); }
  };
  Actions['tb-poem-read'] = function(){
    var P = TB.poem, poem = POEMS[P.idx] || POEMS[0];
    if(!speakText(poem.t + '，' + poem.a + '。' + poem.lines.join(''), 0.9)){ toast('当前浏览器不支持语音朗读，建议使用 Chrome / Edge'); return; }
    toast('开始朗读《' + poem.t + '》');
  };

  /* ==========================================================
     12. 评语助手
     ========================================================== */
  var CM_BANK = {
    '作业': {
      pros: ['书写工整，格式规范', '步骤清楚，思路完整', '计算准确率高', '能主动订正错题', '解题方法灵活', '作业按时完成'],
      tips: ['注意审题，圈出关键词', '计算时留意进位与退位', '书写再紧凑一些', '把单位写完整', '错题及时整理到错题本', '遇到难题先画图分析'],
      ends: ['继续保持，老师为你点赞！', '相信下次会更出色。', '有进步，期待看到更好的你。', '加油，老师一直看好你！']
    },
    '课堂': {
      pros: ['听课专注，积极举手', '发言声音洪亮', '小组合作主动', '能认真倾听同学发言', '课堂笔记完整', '动手实验积极'],
      tips: ['回答问题时先想好再举手', '小组讨论时多让同伴发言', '把课堂重点记在笔记本上', '注意力再集中一些', '遇到不懂及时提问', '实验操作注意安全规范'],
      ends: ['希望你继续保持这份热情。', '相信你能在课堂上更自信。', '老师期待你下一次的精彩发言。', '继续努力，你会更棒！']
    },
    '期末': {
      pros: ['学习态度端正', '基础知识扎实', '善于总结反思', '乐于帮助同学', '作业踏实认真', '进步明显'],
      tips: ['假期坚持每天阅读 20 分钟', '把易错题重新做一遍', '提前预习下学期内容', '多参加实践活动', '保持规律作息', '练一手好字'],
      ends: ['祝你假期愉快，新学期更上一层楼！', '希望你继续带着好奇心去探索。', '老师期待新学期看到更好的你。', '加油，未来可期！']
    }
  };
  function copyText(txt){
    try{
      if(navigator.clipboard && window.isSecureContext){
        navigator.clipboard.writeText(txt).then(function(){ toast('已复制，可直接粘贴'); });
        return;
      }
    }catch(e){}
    try{
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      toast('已复制，可直接粘贴');
    }catch(e){ toast('复制失败，请手动选中文字复制'); }
  }
  function commentHtml(){
    /* v19.0：评语助手升级为「五育评语」——勾选五育标签 → 生成 → 教师终审 + 留痕入库，
       实现放在 views-ai19.js（window.WYU），离线单文件版用本机模板降级。 */
    if(window.WYU && typeof window.WYU.html === 'function') return window.WYU.html();
    return '<section class="tb-card"><div class="empty" style="padding:26px">五育评语加载中…</div></section>';
  }
  Actions['tb-comment-gen'] = function(){
    var Cm = TB.comment, bank = CM_BANK[Cm.kind] || CM_BANK['作业'];
    var picks = Cm.picks || {}, pros = [], tips = [], ends = [];
    Object.keys(picks).forEach(function(k){
      if(!picks[k]) return;
      var i = parseInt(k.slice(1), 10);
      if(k.charAt(0) === 'p' && bank.pros[i]) pros.push(bank.pros[i]);
      if(k.charAt(0) === 't' && bank.tips[i]) tips.push(bank.tips[i]);
      if(k.charAt(0) === 'e' && bank.ends[i]) ends.push(bank.ends[i]);
    });
    if(!pros.length && !tips.length && !String(Cm.extra || '').trim()){ toast('至少勾选一条优点或建议'); return; }
    var who = String(Cm.name || '').trim() || '同学';
    var sub = String(Cm.subject || '').trim();
    var text = who + '：';
    if(pros.length) text += '在' + (sub ? sub : '本次') + '学习中，' + pros.join('；') + '。';
    if(tips.length) text += '下一步建议' + tips.join('；') + '。';
    if(String(Cm.extra || '').trim()) text += String(Cm.extra).trim().replace(/[。.!！]?$/, '。');
    text += ends[0] || bank.ends[0];
    Cm.result = text;
    save();
    App.render();
    toast('评语已生成');
  };
  Actions['tb-comment-copy'] = function(){
    var Cm = TB.comment;
    if(!Cm.result){ toast('先生成评语'); return; }
    copyText(Cm.result);
  };


  /* ==========================================================
     13. 软件导航（在线软件工具）
     ========================================================== */
  var SOFT_LIST = [
    { n: '腾讯文档', c: '办公文档', d: '在线协作文档、表格、收集表与智能表，多人同时编辑', u: 'https://docs.qq.com/', i: '腾', t: '免费 · 在线' },
    { n: '金山文档', c: '办公文档', d: 'WPS 在线文档、表格、表单与云盘，兼容 Office 格式', u: 'https://www.kdocs.cn/', i: '金', t: '免费 · 在线' },
    { n: '石墨文档', c: '办公文档', d: '界面清爽的协作文档与表格，适合教研组共同备课', u: 'https://shimo.im/', i: '石', t: '免费 · 在线' },
    { n: 'PDF24 工具箱', c: '办公文档', d: 'PDF 合并、拆分、压缩、格式转换，免注册直接用', u: 'https://tools.pdf24.org/zh/', i: 'P', t: '免费 · 免登录' },
    { n: 'iLovePDF', c: '办公文档', d: 'PDF 压缩、拆分、加密与 Word 互转，手机也能用', u: 'https://www.ilovepdf.com/zh-cn', i: 'i', t: '免费 · 在线' },
    { n: '稿定设计', c: '图片设计', d: '海报、公众号封面、奖状与课件封面模板，改字即可用', u: 'https://www.gaoding.com/', i: '稿', t: '免费 · 在线' },
    { n: 'Canva 可画', c: '图片设计', d: '模板化设计海报、课件与班级文化墙，素材丰富', u: 'https://www.canva.cn/', i: 'C', t: '免费 · 在线' },
    { n: 'TinyPNG', c: '图片设计', d: '智能压缩 PNG / JPG / WebP，画质几乎无损', u: 'https://tinypng.com/', i: 'T', t: '免费 · 免登录' },
    { n: 'Remove.bg', c: '图片设计', d: '一键抠图去背景，做人物海报与课件插图很方便', u: 'https://www.remove.bg/zh', i: 'R', t: '免费 · 在线' },
    { n: '剪映专业版', c: '音视频', d: '视频剪辑、自动字幕、调色与导出，适合微课与校园短视频', u: 'https://www.capcut.cn/', i: '剪', t: '免费 · 客户端' },
    { n: 'Audacity', c: '音视频', d: '开源音频录制与剪辑，降噪、剪切、导出 MP3', u: 'https://www.audacityteam.org/', i: 'A', t: '开源 · 免费' },
    { n: '腾讯会议', c: '音视频', d: '在线课堂、家长会与教研会议，支持录制与屏幕共享', u: 'https://meeting.tencent.com/', i: '会', t: '免费 · 在线' },
    { n: '哔哩哔哩', c: '音视频', d: '上传与分享校园短视频、微课与活动记录，可嵌入光影社区', u: 'https://member.bilibili.com/', i: 'B', t: '免费 · 在线' },
    { n: '希沃白板', c: '教学互动', d: '互动课件、课堂活动与学科工具，支持触控大屏', u: 'https://e.seewo.com/', i: '希', t: '免费 · 客户端' },
    { n: '问卷星', c: '教学互动', d: '问卷、投票、报名与考试，自动统计结果', u: 'https://www.wjx.cn/', i: '问', t: '免费 · 在线' },
    { n: '腾讯问卷', c: '教学互动', d: '免费创建问卷与报名表，微信里直接填写', u: 'https://wj.qq.com/', i: '卷', t: '免费 · 在线' },
    { n: '百度脑图', c: '教学互动', d: '在线思维导图，免登录即可画知识结构图', u: 'https://naotu.baidu.com/', i: '脑', t: '免费 · 免登录' },
    { n: 'GeoGebra', c: '教学互动', d: '数学几何动态演示与函数绘图，课堂演示利器', u: 'https://www.geogebra.org/', i: 'G', t: '开源 · 免费' },
    { n: 'PhET 互动模拟', c: '教学互动', d: '物理、化学、生物虚拟实验，中文界面可直接演示', u: 'https://phet.colorado.edu/zh_CN/', i: 'Ph', t: '免费 · 开源' },
    { n: '草料二维码', c: '教学互动', d: '二维码生成、美化与管理，可做活动签到与资料链接', u: 'https://cli.im/', i: '草', t: '免费 · 在线' },
    { n: '豆包', c: 'AI 助手', d: 'AI 对话、写作与图片生成，辅助备课与活动方案', u: 'https://www.doubao.com/', i: '豆', t: '免费 · 在线' },
    { n: 'Kimi', c: 'AI 助手', d: '长文档阅读与资料整理，快速提炼教研文章要点', u: 'https://www.kimi.com/', i: 'K', t: '免费 · 在线' },
    { n: '腾讯智影', c: 'AI 助手', d: '文字转视频、数字人播报，几分钟做出微课片头', u: 'https://zhiying.qq.com/', i: '智', t: '免费 · 在线' },
    { n: 'WorkBuddy', c: 'AI 助手', d: '办公与教学 AI 助手，做课件、写报告、处理表格', u: 'https://www.workbuddy.cn/', i: 'W', t: '免费 · 在线' }
  ];
  function softHtml(){
    var cur = (TB.soft && TB.soft.cat) || '全部';
    var cats = ['全部'];
    SOFT_LIST.forEach(function(x){ if(cats.indexOf(x.c) < 0) cats.push(x.c); });
    var list = SOFT_LIST.filter(function(x){ return cur === '全部' || x.c === cur; });
    return '<section class="tb-soft">'
      + '<div class="tb-soft-cats" role="tablist" aria-label="软件分类">' + cats.map(function(c){
          var n = c === '全部' ? SOFT_LIST.length : SOFT_LIST.filter(function(x){ return x.c === c; }).length;
          return '<button type="button" class="tb-soft-cat' + (cur === c ? ' on' : '') + '" data-act="tb-soft-cat" data-c="' + esc(c) + '">' + esc(c) + ' · ' + n + '</button>';
        }).join('') + '</div>'
      + '<div class="tb-soft-grid">' + list.map(function(x){
          return '<a class="tb-soft-card" href="' + esc(x.u) + '" target="_blank" rel="noopener noreferrer">'
            + '<div class="tb-soft-h"><span class="tb-soft-ico">' + esc(x.i) + '</span><b>' + esc(x.n) + '</b><span class="tb-soft-tag">' + esc(x.t) + '</span></div>'
            + '<p>' + esc(x.d) + '</p>'
            + '<span class="tb-soft-url">' + esc(x.u.replace(/^https?:\/\//, '').replace(/\/$/, '')) + ' ↗</span>'
            + '</a>';
        }).join('') + '</div>'
      + '<div class="tb-soft-tip">小提示：以上均为第三方提供的免费软件或在线工具，首次打开需要联网，部分工具需注册或下载客户端；请勿在第三方网站填写校内账号与密码。分类共 ' + cats.length + ' 类 ' + SOFT_LIST.length + ' 款，持续更新。</div>'
      + '</section>';
  }
  Actions['tb-soft-cat'] = function(ds){ TB.soft.cat = ds.c || '全部'; App.render(); };

  /* ==========================================================
     14. 图片压缩（本机 Canvas 处理，不上传）
     ========================================================== */
  function fmtSize(n){
    n = Number(n) || 0;
    if(n < 1024) return n + ' B';
    if(n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(2) + ' MB';
  }
  function compressImage(file){
    if(!file) return;
    var S = TB.image;
    S.busy = true;
    if(S.origUrl) { try{ URL.revokeObjectURL(S.origUrl); }catch(e){} }
    S.origUrl = URL.createObjectURL(file);
    S.file = file; S.name = file.name || 'image'; S.origSize = file.size || 0;
    var img = new Image();
    img.onload = function(){
      S.origW = img.naturalWidth || img.width; S.origH = img.naturalHeight || img.height;
      var mw = S.maxW || 1600;
      var scale = Math.min(1, mw / Math.max(S.origW, S.origH));
      var w = Math.max(1, Math.round(S.origW * scale)), h = Math.max(1, Math.round(S.origH * scale));
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      function done(blob){
        S.busy = false;
        if(!blob){ toast('这张图片压缩失败，请换一张试试'); App.render(); return; }
        if(S.outUrl){ try{ URL.revokeObjectURL(S.outUrl); }catch(e){} }
        S.outUrl = URL.createObjectURL(blob);
        S.outSize = blob.size; S.outW = w; S.outH = h;
        S.outName = String(S.name).replace(/\.[^.]+$/, '') + '_压缩.jpg';
        App.render();
      }
      if(cv.toBlob) cv.toBlob(done, 'image/jpeg', S.quality || 0.75);
      else { try{ done(dataUrlToBlob(cv.toDataURL('image/jpeg', S.quality || 0.75))); }catch(e){ done(null); } }
    };
    img.onerror = function(){ S.busy = false; toast('无法读取这张图片，请换 JPG / PNG / WebP 格式'); App.render(); };
    img.src = S.origUrl;
  }
  function dataUrlToBlob(u){
    var parts = u.split(','), bin = atob(parts[1]), len = bin.length, arr = new Uint8Array(len);
    for(var i = 0; i < len; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: 'image/jpeg' });
  }
  function imageHtml(){
    var S = TB.image;
    var qv = Math.round((S.quality || 0.75) * 100);
    var widths = [1280, 1600, 1920, 2560];
    var save = (S.outSize && S.origSize) ? Math.max(0, Math.round((1 - S.outSize / S.origSize) * 100)) : 0;
    var out = '';
    if(S.outUrl){
      out = '<div class="tb-img-prev"><img src="' + S.outUrl + '" alt="压缩后预览">'
        + '<div class="tb-img-stat">'
        +   '<b>' + esc(S.name) + '</b><br>'
        +   '原图：' + S.origW + ' × ' + S.origH + '，' + fmtSize(S.origSize) + '<br>'
        +   '压缩后：' + S.outW + ' × ' + S.outH + '，' + fmtSize(S.outSize) + '（节省 ' + save + '%）<br>'
        +   '<a class="btn sm primary" href="' + S.outUrl + '" download="' + esc(S.outName) + '">下载压缩图</a> '
        +   '<button type="button" class="btn sm ghost" data-act="tb-img-clear">清除</button>'
        + '</div></div>';
    } else {
      out = '<div class="tb-mini-out">' + (S.busy ? '正在压缩，请稍候…' : '还没有选择图片。支持 JPG / PNG / WebP，透明背景会填充为白色，处理全程在本机浏览器完成。') + '</div>';
    }
    return '<section class="tb-mini">'
      + '<h3>图片压缩</h3><div class="tb-mini-sub">活动照片、课件截图太大发不出去？在这里压一下，几秒变小，画质依然清晰。</div>'
      + '<div class="tb-mini-row"><label for="tb-img-file">选择图片</label><input type="file" id="tb-img-file" accept="image/*"></div>'
      + '<div class="tb-mini-row"><label for="tb-img-maxw">最长边</label><select id="tb-img-maxw">' + widths.map(function(w){
          return '<option value="' + w + '"' + ((S.maxW || 1600) === w ? ' selected' : '') + '>' + w + ' px</option>';
        }).join('') + '</select>'
      +   '<label for="tb-img-q">画质</label><input type="range" id="tb-img-q" min="40" max="92" step="1" value="' + qv + '"><b id="tb-img-qv">' + qv + '%</b></div>'
      + out
      + '</section>';
  }
  Actions['tb-img-clear'] = function(){
    var S = TB.image;
    if(S.outUrl){ try{ URL.revokeObjectURL(S.outUrl); }catch(e){} }
    if(S.origUrl){ try{ URL.revokeObjectURL(S.origUrl); }catch(e){} }
    TB.image = { quality: S.quality || 0.75, maxW: S.maxW || 1600, name: '', file: null, origUrl: '', origSize: 0, origW: 0, origH: 0, outUrl: '', outSize: 0, outW: 0, outH: 0, outName: '', busy: false };
    App.render();
  };

  /* ==========================================================
     15. 文本对比（行级 LCS diff）
     ========================================================== */
  function diffLines(a, b){
    var A = String(a == null ? '' : a).replace(/\r\n?/g, '\n').split('\n');
    var B = String(b == null ? '' : b).replace(/\r\n?/g, '\n').split('\n');
    if(A.length && A[A.length - 1] === '') A.pop();
    if(B.length && B[B.length - 1] === '') B.pop();
    var CAP = 500, cut = false;
    if(A.length > CAP){ A = A.slice(0, CAP); cut = true; }
    if(B.length > CAP){ B = B.slice(0, CAP); cut = true; }
    var n = A.length, m = B.length, i, j;
    var dp = [];
    for(i = 0; i <= n; i++) dp.push(new Int32Array(m + 1));
    for(i = n - 1; i >= 0; i--){
      for(j = m - 1; j >= 0; j--){
        dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    var out = [], add = 0, del = 0;
    i = 0; j = 0;
    while(i < n && j < m){
      if(A[i] === B[j]){ out.push({ t: 'same', s: A[i] }); i++; j++; }
      else if(dp[i + 1][j] >= dp[i][j + 1]){ out.push({ t: 'del', s: A[i] }); del++; i++; }
      else { out.push({ t: 'add', s: B[j] }); add++; j++; }
    }
    while(i < n){ out.push({ t: 'del', s: A[i] }); del++; i++; }
    while(j < m){ out.push({ t: 'add', s: B[j] }); add++; j++; }
    return { lines: out, add: add, del: del, cut: cut };
  }
  function diffHtml(){
    var D = TB.diff;
    var out = '';
    if(D.out){
      var html = D.out.lines.map(function(l){
        var sign = l.t === 'add' ? '+ ' : (l.t === 'del' ? '- ' : '  ');
        return '<div class="tb-diff-l ' + l.t + '">' + esc(sign + l.s) + '</div>';
      }).join('');
      out = '<div class="tb-mini-out" style="margin-top:14px"><b>对比结果：</b>新增 ' + D.out.add + ' 行，删除 ' + D.out.del + ' 行，共 ' + D.out.lines.length + ' 行'
        + (D.out.cut ? '（文本较长，仅对比前 500 行）' : '') + '</div>'
        + '<div class="tb-diff-out">' + html + '</div>';
    } else {
      out = '<div class="tb-mini-out">把两份文本分别粘贴到左右两栏，点「开始对比」，绿色为新增行，红色为删除行。</div>';
    }
    return '<section class="tb-mini">'
      + '<h3>文本对比</h3><div class="tb-mini-sub">教案改了哪里？通知和上一版差在哪？逐行标出新增与删除，修改记录清清楚楚。</div>'
      + '<div class="tb-mini-grid2">'
      +   '<div><label for="tb-diff-a">原文（旧版本）</label><textarea id="tb-diff-a" rows="7" placeholder="粘贴旧版本文本…">' + esc(D.a || '') + '</textarea></div>'
      +   '<div><label for="tb-diff-b">新文（新版本）</label><textarea id="tb-diff-b" rows="7" placeholder="粘贴新版本文本…">' + esc(D.b || '') + '</textarea></div>'
      + '</div>'
      + '<div class="tb-mini-row" style="margin-top:12px">'
      +   '<button type="button" class="btn primary" data-act="tb-diff-run">开始对比</button>'
      +   '<button type="button" class="btn ghost" data-act="tb-diff-clear">清空</button>'
      + '</div>'
      + out
      + '</section>';
  }
  Actions['tb-diff-run'] = function(){
    var D = TB.diff;
    if(!String(D.a || '').trim() && !String(D.b || '').trim()){ toast('请先粘贴两段需要对比的文本'); return; }
    D.out = diffLines(D.a, D.b);
    App.render();
  };
  Actions['tb-diff-clear'] = function(){
    TB.diff = { a: '', b: '', out: null, stat: '' };
    App.render();
  };

  /* ==========================================================
     16. 二维码生成
     ========================================================== */
  /* v22.0：改用内嵌纯 JS 编码器（js/qr.js），彻底去掉外网二维码接口依赖，
     断网 / 内网机房同样能生成真码（版本 1-10，纠错等级 M）。 */
  function qrUrl(text, size){
    try{
      if(window.QR && QR.toDataURL) return QR.toDataURL(String(text || ''), size || 220);
    }catch(e){ console.warn('[qr]', e); }
    return '';
  }
  function qrHtml(){
    var S = TB.qr || { text: '', size: 220 };
    var text = String(S.text || '').trim();
    var size = S.size || 220;
    var url = text ? qrUrl(text, size) : '';
    var qinfo = '';
    try{ if(text && window.QR){ var _q = QR.toSvg(text, size); qinfo = '版本 ' + _q.version + ' · 掩码 ' + _q.mask + ' · ' + _q.size + '×' + _q.size + ' 格'; } }catch(e){}
    var box = url
      ? '<a class="tb-qr-img" href="' + esc(url) + '" target="_blank" rel="noopener" title="点击查看大图"><img src="' + esc(url) + '" alt="二维码" width="' + size + '" height="' + size + '"></a>'
      : '<div class="tb-qr-img"><span>输入内容后点击生成</span></div>';
    return '<section class="tb-mini">'
      + '<h3>二维码生成</h3><div class="tb-mini-sub">把网址、报名链接或一段通知文字变成二维码，贴在告示栏、学习单或课件最后一页，手机一扫就能打开。</div>'
      + '<div class="tb-mini-row"><label for="tb-qr-text">内容</label>'
      +   '<input type="text" id="tb-qr-text" style="flex:1;min-width:220px" maxlength="600" placeholder="粘贴网址或输入文字，例如：https://…" value="' + esc(S.text || '') + '"></div>'
      + '<div class="tb-mini-row"><label for="tb-qr-size">尺寸</label><select id="tb-qr-size">' + [220, 320, 480].map(function(n){
          return '<option value="' + n + '"' + (size === n ? ' selected' : '') + '>' + n + ' × ' + n + '</option>';
        }).join('') + '</select>'
      +   '<button type="button" class="btn primary" data-act="tb-qr-gen">生成二维码</button>'
      +   '<button type="button" class="btn ghost" data-act="tb-qr-fill" data-u="forum">填入本站论坛地址</button>'
      +   (url ? '<button type="button" class="btn ghost" data-act="tb-qr-copy">下载 SVG</button>' : '')
      + '</div>'
      + '<div class="tb-qr-box" style="margin-top:14px">' + box
      +   '<div class="tb-mini-out" style="margin-top:0;flex:1;min-width:200px">'
      +     '<b>使用小贴士</b><br>· 二维码在本机浏览器内直接编码生成，<b>不访问任何外网</b>，断网机房也能用<br>· 网址较长时二维码会更密，建议优先用短链接；最多约 213 字节<br>· 点「下载 SVG」可得到矢量图，打印贴班牌、学习单不糊<br>· 内容仅用于生成二维码，不会保存在本站服务器' + (qinfo ? '<br>· 当前：' + esc(qinfo) : '') + '</div>'
      + '</div>'
      + '</section>';
  }
  Actions['tb-qr-gen'] = function(){
    var el = document.getElementById('tb-qr-text');
    var v = el ? el.value : TB.qr.text;
    TB.qr.text = String(v || '').trim();
    if(!TB.qr.text){ toast('请先输入网址或文字'); return; }
    App.render();
  };
  Actions['tb-qr-fill'] = function(){
    TB.qr.text = location.origin + location.pathname + '#/community';
    App.render();
  };
  Actions['tb-qr-copy'] = function(){
    var t = String(TB.qr.text || '').trim();
    if(!t){ toast('还没有生成二维码'); return; }
    try{
      var q = QR.toSvg(t, TB.qr.size || 220);
      var blob = new Blob([q.svg], { type: 'image/svg+xml;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '二维码-' + (q.version) + '-' + Date.now() + '.svg';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ try{ URL.revokeObjectURL(a.href); }catch(e){} }, 1500);
      toast('已下载 SVG 矢量二维码');
    }catch(e){ toast('下载失败：' + (e.message || e)); }
  };

  /* 输入事件：名单、转盘选项、分组人数 */
  document.addEventListener('input', function(e){
    var t = e.target;
    if(!t) return;
    if(t.id === 'tb-diff-a'){ TB.diff.a = t.value; return; }
    if(t.id === 'tb-diff-b'){ TB.diff.b = t.value; return; }
    if(t.id === 'tb-qr-text'){ TB.qr.text = t.value; return; }
    if(t.id === 'tb-img-q'){
      TB.image.quality = (parseInt(t.value, 10) || 75) / 100;
      var qv = document.getElementById('tb-img-qv'); if(qv) qv.textContent = Math.round(TB.image.quality * 100) + '%';
      return;
    }
    if(t.id === 'tb-names'){ TB.names = t.value; save(); var side = document.querySelector('.tb-roll-kicker'); /* 数量提示在下次渲染更新 */ return; }
    if(t.id === 'tb-group-names'){ TB.names = t.value; save(); return; }
    if(t.id === 'tb-group-count'){ var n = parseInt(t.value, 10); if(n >= 2 && n <= 10){ TB.group.count = n; save(); } return; }
    if(t.id === 'tb-wheel-opts'){ TB.wheel.opts = t.value; save(); if(!TB.wheel.spinning && !TB.wheel.result){ wheelMount(); } return; }
    /* v14 新增工具的输入 */
    if(t.id === 'tb-flash-raw'){ TB.flash.raw = t.value; TB.flash.idx = 0; TB.flash.flip = false; TB.flash.known = {}; TB.flash.again = {}; save(); return; }
    if(t.id === 'tb-read-raw'){
      TB.read.text = t.value;
      var st = document.getElementById('tb-read-stage');
      if(st) st.innerHTML = esc(t.value).replace(/\n/g, '<br>') || '…';
      save(); return;
    }
    if(t.id === 'tb-vote-q'){ TB.vote.q = t.value; save(); return; }
    if(t.classList && t.classList.contains('tb-vote-t')){ var vi = parseInt(t.dataset.i, 10); if(TB.vote.opts[vi]) TB.vote.opts[vi].t = t.value; save(); return; }
    if(t.id === 'tb-cm-name'){ TB.comment.name = t.value; return; }
    if(t.id === 'tb-cm-subject'){ TB.comment.subject = t.value; return; }
    if(t.id === 'tb-cm-extra'){ TB.comment.extra = t.value; return; }
  });
  document.addEventListener('change', function(e){
    var t = e.target;
    if(!t) return;
    if(t.id === 'tb-img-file'){ var f = t.files && t.files[0]; if(f) compressImage(f); return; }
    if(t.id === 'tb-img-q'){ if(TB.image.file) compressImage(TB.image.file); return; }
    if(t.id === 'tb-img-maxw'){ TB.image.maxW = parseInt(t.value, 10) || 1600; if(TB.image.file) compressImage(TB.image.file); return; }
    if(t.id === 'tb-qr-size'){ TB.qr.size = parseInt(t.value, 10) || 220; App.render(); return; }
    if(t.id === 'tb-norepeat'){ TB.noRepeat = !!t.checked; save(); TB.used = []; TB.history = []; App.render(); }
    if(t.id === 'tb-read-rate'){ TB.read.rate = parseFloat(t.value) || 1; save(); return; }
    if(t.id === 'tb-cm-kind'){ TB.comment.kind = t.value; TB.comment.picks = {}; TB.comment.result = ''; save(); App.render(); return; }
    if(t.classList && t.classList.contains('tb-cm-pick')){
      if(t.dataset.single && t.checked){
        Array.prototype.forEach.call(document.querySelectorAll('.tb-cm-pick[data-single]'), function(el){
          if(el !== t) el.checked = false;
        });
        Object.keys(TB.comment.picks || {}).forEach(function(k){ if(k.charAt(0) === 'e') TB.comment.picks[k] = false; });
      }
      TB.comment.picks[t.dataset.k] = !!t.checked;
      return;
    }
  });
  window.addEventListener('hashchange', function(){
    if(TB.timer.running) timerPaint();
  });
})();
