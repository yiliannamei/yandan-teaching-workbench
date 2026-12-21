/* ==========================================================
   js/xiaodan.js · v25.0 小丹 · 多模态智能助教（前端交互层）
   ----------------------------------------------------------
     Views.ai 的「和小丹对话」「图片识别」两个标签页由本文件渲染：
       · 对话：文字 / 图片（OCR + 智能分析）/ 语音（全屏语音面板）/ 卡片式回答
       · 图片识别工作台：上传 / 拖拽 / 粘贴 / 拍照 / 示例图 → 文字框定位 →
         文字清洗与纠错 → 场景 / 学科 / 年级 / 题型 → 题目抽取 → 数学分步求解 →
         诗词成语 → 表格 → 实体 → 智能摘要 → 追问建议 → 识别历史
     · 发帖附件 OCR：在论坛发帖时选择图片附件，自动识别图中文字并可编辑 / 插入正文
   依赖：js/xiaodan-ocr.js（XDOcr）、js/xiaodan-voice.js（XDVoice）、Net、Actions、toast、icon
   ========================================================== */
(function () {
  'use strict';
  if (window.XD) return;

  function ico(n) { return (window.icon ? icon(n) : ''); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function nl2(s) { return esc(s).replace(/\n/g, '<br>'); }
  function nowStr() {
    var d = new Date();
    function z(n) { return n < 10 ? '0' + n : '' + n; }
    return z(d.getHours()) + ':' + z(d.getMinutes());
  }
  function uid() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function copyToClip(text, okMsg) {
    text = String(text == null ? '' : text);
    var done = function () { toast(okMsg || '已复制'); };
    var fallback = function () {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) done(); else toast('复制失败，请手动选择文字复制');
      } catch (e) { toast('复制失败，请手动选择文字复制'); }
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
  }
  function serverMode() { return !!(window.Net && Net.mode === 'server'); }
  function meName() { return (window.Net && Net.me && Net.me.name) || '访客'; }
  function storeKey() { return 'xd_v25_' + meName(); }

  var XD = window.XD = {
    sid: '', msgs: [], busy: false, cap: null, capLoading: false,
    pending: null,          /* 对话里待发送的图片 */
    ocr: { status: 'idle' }, /* 图片识别工作台状态 */
    hist: [], histLoaded: false,
    voiceOpen: false,
    binded: false
  };

  /* ---------------- 本地持久化（只存最近 20 条对话） ---------------- */
  function saveLocal() {
    try {
      localStorage.setItem(storeKey(), JSON.stringify({
        sid: XD.sid, msgs: XD.msgs.slice(-20).map(function (m) {
          return { role: m.role, text: m.text, at: m.at, card: m.card || null, cites: m.cites || null,
            suggestions: m.suggestions || null, intent: m.intent || '', mode: m.mode || '',
            img: m.img || null };
        })
      }));
    } catch (e) {}
  }
  function loadLocal() {
    if (XD.sid) return;
    try {
      var d = JSON.parse(localStorage.getItem(storeKey()) || 'null');
      if (d && d.sid) {
        XD.sid = d.sid;
        XD.msgs = Array.isArray(d.msgs) ? d.msgs : [];
      }
    } catch (e) {}
    if (!XD.sid) XD.sid = uid();
  }

  /* ---------------- 能力探测 ---------------- */
  function ensureCap() {
    if (XD.cap || XD.capLoading) return;
    XD.capLoading = true;
    if (!(window.Net && Net.req)) { XD.capLoading = false; return; }
    Net.req('ai/capabilities', { method: 'GET' }).then(function (d) {
      XD.capLoading = false;
      if (d && d.ok) { XD.cap = d; XD._capAt = Date.now(); }
    }, function () { XD.capLoading = false; });
  }

  /* ==========================================================
     对话面板
     ========================================================== */
  var QUICK = [
    { a: 'xd-quick-img', i: 'camera', t: '拍照识题', d: '试卷 / 作业 / 通知，转文字并解答' },
    { a: 'xd-voice', i: 'mic', t: '语音聊天', d: '像豆包一样，说完自动回答' },
    { a: 'xd-quick-ask', i: 'bulb', t: '问校内的事', d: '请假 / 课后服务 / 作息，带出处', q: '孩子发烧要请假，需要怎么和老师说？' },
    { a: 'xd-quick-quiz', i: 'task', t: '出题练一练', d: '按学科 / 难度出 3 道题', q: '出 3 道三年级数学题' }
  ];
  var DEFAULT_CHIPS = ['拍照识别一张试卷', '解方程 3x+5=20', '来一句飞花令「月」', '四年级数学怎么复习', '出 3 道三年级数学题'];

  function welcomeHtml() {
    return '<div class="xd-welcome">'
      + '<h3>你好，我是小丹 · 多模态 AI 助教</h3>'
      + '<p>把图片发给我：我能<b>把图里的字认出来</b>，判断是试卷 / 作文 / 通知 / 表格，抽题、解方程、点评作文、提取时间地点；也可以直接<b>说话</b>，我用语音回答。</p>'
      + '<div class="xd-quick">' + QUICK.map(function (q) {
          return '<button type="button" data-act="' + q.a + '"' + (q.q ? ' data-q="' + esc(q.q) + '"' : '') + '>'
            + '<i>' + ico(q.i) + '</i><b>' + esc(q.t) + '</b><span>' + esc(q.d) + '</span></button>';
        }).join('') + '</div>'
      + '</div>';
  }

  function solveHtml(card) {
    var items = (card && card.items) || [];
    if (!items.length) return '';
    return '<div class="xd-card"><div class="xd-card-h">' + ico('check') + ' 分步解答'
      + '<span class="xd-pill gold">' + items.length + ' 题</span></div><div class="xd-card-b">'
      + items.map(function (it, i) {
          var no = it.no || (i + 1);
          var eq = esc(it.expr || '');
          var res = esc(it.result || '');
          var steps = it.steps || [];
          var kind = it.kind === 'equation' ? '解方程' : it.kind === 'unit' ? '单位换算' : '计算';
          return '<div class="xd-solve"><div class="xd-solve-t"><span class="xd-solve-no">' + esc(no) + '</span>'
            + '<span class="xd-pill mute">' + kind + '</span>'
            + '<span class="xd-solve-eq">' + eq + (res ? '<em>' + (it.kind === 'equation' ? '，' + res : ' = ' + res) + '</em>' : '') + '</span></div>'
            + (steps.length ? '<ol class="xd-solve-st">' + steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' : '')
            + '</div>';
        }).join('')
      + '<div class="xd-note">按识别到的内容计算；如果识别有误，可在「图片识别」里改好文字再问我。' + (card.from === 'image' ? '' : '') + '</div>'
      + '</div></div>';
  }

  function poemHtml(card) {
    var p = card.poem || {};
    var lines = p.lines || [];
    return '<div class="xd-card"><div class="xd-card-h">' + ico('doc') + ' 古诗文'
      + '<span class="xd-pill gold">' + esc(p.dynasty || '') + '</span></div><div class="xd-card-b">'
      + '<div class="xd-poem-meta">《' + esc(p.title || '') + '》　' + esc(p.author || '') + '</div>'
      + '<div class="xd-poem-line">' + lines.map(function (l) { return esc(l); }).join('<br>') + '</div>'
      + (p.trans ? '<div class="xd-poem-tr"><b>白话大意：</b>' + esc(p.trans) + '</div>' : '')
      + '</div></div>';
  }

  function poemListHtml(card) {
    var items = card.items || [];
    return '<div class="xd-card"><div class="xd-card-h">' + ico('spark') + ' 飞花令「' + esc(card.char || '诗') + '」'
      + '<span class="xd-pill gold">' + items.length + ' 句</span></div><div class="xd-card-b">'
      + items.map(function (h) {
          return '<div class="xd-poem-line" style="text-align:left;font-size:14px;padding:5px 0;border-bottom:1px dashed var(--line-2)">'
            + esc(h.line) + '<div class="xd-poem-meta" style="text-align:left;margin:2px 0 0">' + esc(h.dynasty || '') + '·' + esc(h.author || '') + '《' + esc(h.title || '') + '》</div></div>';
        }).join('') + '</div></div>';
  }

  function idiomHtml(card) {
    var items = card.items || [];
    return '<div class="xd-card"><div class="xd-card-h">' + ico('doc') + ' 成语释义<span class="xd-pill gold">' + items.length + ' 个</span></div><div class="xd-card-b">'
      + items.map(function (it) {
          return '<div class="xd-solve"><div class="xd-solve-t"><b style="font-size:15px;color:var(--ink)">' + esc(it.word) + '</b>'
            + '<span class="xd-pill">' + esc(it.pinyin || '') + '</span></div>'
            + '<div style="font-size:13.2px;color:var(--ink2);margin-top:4px;line-height:1.65">' + esc(it.mean || '') + '</div>'
            + (it.example ? '<div class="xd-note" style="margin-top:3px">例：' + esc(it.example) + '</div>' : '')
            + '</div>';
        }).join('') + '</div></div>';
  }

  function wordsHtml(card) {
    var items = card.items || [];
    return '<div class="xd-card"><div class="xd-card-h">' + ico('doc') + ' 单词对照<span class="xd-pill gold">' + items.length + ' 个</span></div><div class="xd-card-b"><div class="xd-words">'
      + items.map(function (it) { return '<div class="xd-word"><b>' + esc(it.w) + '</b><span>' + esc(it.m) + '</span></div>'; }).join('')
      + '</div></div></div>';
  }

  function quizHtml(card) {
    var items = card.items || [];
    return '<div class="xd-card"><div class="xd-card-h">' + ico('task') + ' 练习题'
      + '<span class="xd-pill gold">' + items.length + ' 道</span>'
      + '<button type="button" class="xd-ghost" style="margin-left:auto;height:26px;padding:0 9px" data-act="xd-quiz-toggle">显示答案</button></div>'
      + '<div class="xd-card-b"><div class="xd-quiz" id="xd-quiz-box">'
      + items.map(function (it, i) {
          return '<div class="xd-quiz-i"><div class="xd-quiz-q">' + (i + 1) + '. ' + esc(it.q || '') + '</div>'
            + '<div class="xd-quiz-a">答案：' + esc(it.a || '—') + '</div></div>';
        }).join('') + '</div></div></div>';
  }

  function kbHtml(card) {
    var cs = card.cites || [];
    if (!cs.length) return '';
    return '<div class="xd-card"><div class="xd-card-h">' + ico('shield') + ' 校内资料出处'
      + '<span class="xd-pill">' + cs.length + ' 条</span></div><div class="xd-card-b"><ul class="xd-kb-cites">'
      + cs.map(function (c) {
          return '<li><b>《' + esc(c.title || '') + '》</b>' + (c.typeLabel ? ' · ' + esc(c.typeLabel) : '')
            + (c.snippet ? '<br>' + esc(c.snippet) : '') + '</li>';
        }).join('') + '</ul></div></div>';
  }

  function visionCardHtml(card) {
    var a = card.analysis || {};
    var sc = a.scene || {};
    return '<div class="xd-card"><div class="xd-card-h">' + ico(sc.ico || 'image') + ' 图片识别 · ' + esc(sc.label || '图片')
      + (a.subject && a.subject.key ? '<span class="xd-pill">' + esc(a.subject.label) + '</span>' : '')
      + (a.quality ? '<span class="xd-pill ' + (a.quality.score >= 85 ? 'mint' : a.quality.score >= 70 ? 'gold' : 'warn') + '">识别质量 ' + a.quality.score + '</span>' : '')
      + '</div><div class="xd-card-b">'
      + '<div class="xd-sum">' + nl2(a.summary || '') + '</div>'
      + (a.keywords && a.keywords.length ? '<div class="xd-tags" style="margin-top:8px">' + a.keywords.slice(0, 8).map(function (k) { return '<span class="xd-tag ai">' + esc(k) + '</span>'; }).join('') + '</div>' : '')
      + (a.poem ? '<div class="xd-poem-tr" style="border-top:0;padding-top:6px"><b>古诗：</b>《' + esc(a.poem.title) + '》' + esc(a.poem.dynasty) + '·' + esc(a.poem.author) + '</div>' : '')
      + (a.math && a.math.count ? '<div class="xd-note">可解答 ' + a.math.count + ' 题 · 点下方「分步讲解」查看过程</div>' : '')
      + '</div></div>';
  }

  function cardHtml(card) {
    if (!card || !card.type) return '';
    if (card.type === 'solve') return solveHtml(card);
    if (card.type === 'poem') return poemHtml(card);
    if (card.type === 'poem_list') return poemListHtml(card);
    if (card.type === 'idiom') return idiomHtml(card);
    if (card.type === 'words') return wordsHtml(card);
    if (card.type === 'quiz') return quizHtml(card);
    if (card.type === 'kb') return kbHtml(card);
    if (card.type === 'vision') return visionCardHtml(card);
    return '';
  }

  var INTENT_LABEL = {
    greet: '问候', help: '功能介绍', time: '时间', quiz: '出题', math: '数学解题', poem: '古诗文',
    idiom: '成语', english: '英语单词', translate: '翻译', study: '学习建议', summarize: '摘要',
    kb: '校内问答', sensitive: '转人工', fallback: '未命中', vision_summary: '图片总结',
    vision_solve: '图片解题', vision_qa: '图片问答', vision_translate: '图片翻译', vision_poem: '图片古诗',
    chat: '对话', thanks: '感谢'
  };

  function msgHtml(m, i) {
    if (m.role === 'u') {
      return '<div class="xd-msg me"><div class="xd-ava">' + esc((meName() || '我').slice(0, 1)) + '</div>'
        + '<div class="xd-bub"><div class="xd-bub-in">'
        + (m.text ? nl2(m.text) : '')
        + (m.img ? '<div class="xd-imgthumb">' + (m.img.thumb ? '<img src="' + esc(m.img.thumb) + '" alt="图片">' : '')
            + '<span><b>' + esc(m.img.name || '图片') + '</b><br>' + (m.img.chars ? '已识别 ' + m.img.chars + ' 字' : '图片') + '</span></div>' : '')
        + '</div><div class="xd-meta" style="justify-content:flex-end">' + esc(m.at || '') + '</div></div></div>';
    }
    var isVision = /^vision/.test(m.intent || '');
    return '<div class="xd-msg"><div class="xd-ava">' + ico('spark') + '</div>'
      + '<div class="xd-bub"><div class="xd-bub-in">'
      + (m.text ? nl2(m.text) : '')
      + cardHtml(m.card)
      + '</div>'
      + '<div class="xd-meta">'
      + (m.intent ? '<span class="xd-pill ' + (isVision ? '' : m.intent === 'kb' ? 'mint' : 'mute') + '">' + esc(INTENT_LABEL[m.intent] || m.intent) + '</span>' : '')
      + (m.mode === 'online' ? '<span class="xd-pill gold">大模型</span>' : '')
      + '<span>' + esc(m.at || '') + '</span>'
      + '<button type="button" class="xd-act" data-act="xd-speak" data-i="' + i + '" title="朗读这条回答">' + ico('volume') + '朗读</button>'
      + '<button type="button" class="xd-act" data-act="xd-copy" data-i="' + i + '" title="复制文字">' + ico('copy') + '复制</button>'
      + (m.card && m.card.type === 'vision' ? '<button type="button" class="xd-act" data-act="xd-to-ocr" data-i="' + i + '">' + ico('scan') + '看识别详情</button>' : '')
      + '</div></div></div>';
  }

  function pendingHtml() {
    var p = XD.pending;
    if (!p) return '';
    var pct = p.status === 'done' ? 100 : (p.p || 0);
    var label = p.status === 'err' ? ('识别失败：' + (p.err || '未知错误'))
      : p.status === 'done' ? ('识别完成 · ' + (p.ocr ? p.ocr.text.replace(/\s/g, '').length : 0) + ' 字 · 置信度 ' + (p.ocr ? p.ocr.conf : 0) + '%')
        : (p.stage || '正在识别…');
    var pimg = p.thumb || p.url;
    return '<div class="xd-pending" id="xd-pending">'
      + (pimg ? '<img src="' + esc(pimg) + '" alt="待发送图片">' : '<span style="width:44px;height:44px;border-radius:8px;display:grid;place-items:center;background:#fff;border:1px solid var(--ai-line);color:var(--ai-deep)">' + ico('scan') + '</span>')
      + '<div class="t"><b>' + esc(p.name || '图片') + '</b>' + esc(label)
      + (p.status === 'busy' ? '<div class="bar"><i id="xd-pending-bar" style="width:' + pct + '%"></i></div>' : '')
      + '</div>'
      + '<button type="button" class="x" data-act="xd-pending-clear" title="移除图片" aria-label="移除图片">×</button></div>';
  }

  function chipsHtml() {
    var last = null;
    for (var i = XD.msgs.length - 1; i >= 0; i--) {
      if (XD.msgs[i].role === 'a' && XD.msgs[i].suggestions && XD.msgs[i].suggestions.length) { last = XD.msgs[i].suggestions; break; }
    }
    var list = (last && last.length ? last : DEFAULT_CHIPS).slice(0, 5);
    return list.map(function (s) {
      return '<button type="button" class="xd-chip" data-act="xd-chip" data-q="' + esc(s) + '">' + esc(s) + '</button>';
    }).join('');
  }

  XD.chatPanel = function () {
    loadLocal();
    ensureCap();
    var body = XD.msgs.length ? XD.msgs.map(msgHtml).join('') : welcomeHtml();
    if (XD.busy) {
      body += '<div class="xd-msg"><div class="xd-ava">' + ico('spark') + '</div>'
        + '<div class="xd-bub"><div class="xd-typing"><i></i><i></i><i></i></div></div></div>';
    }
    var online = XD.cap && XD.cap.chat && XD.cap.chat.online;
    return '<div class="xd-chat">'
      + '<div class="xd-main">'
      +   '<div class="xd-top"><div class="xd-ava">' + ico('spark') + '</div>'
      +     '<div class="xd-top-t"><b>小丹 · 多模态 AI 助教</b>'
      +       '<span>' + (online ? '大模型增强已开启' : '本地多模态引擎 · 数据不出校') + ' · 支持图片识别 / 语音对话</span></div>'
      +     '<div class="xd-top-act">'
      +       '<button type="button" class="xd-ghost pri" data-act="xd-voice">' + ico('mic') + '语音聊天</button>'
      +       '<button type="button" class="xd-ghost" data-act="xd-new" title="开始新对话">' + ico('plus') + '新对话</button>'
      +     '</div></div>'
      +   '<div class="xd-msgs" id="xd-msgs">' + body + '</div>'
      +   '<div class="xd-compose">'
      +     '<div id="xd-pending-host">' + pendingHtml() + '</div>'
      +     '<div class="xd-inputrow">'
      +       '<button type="button" class="xd-tool" data-act="xd-pick-img" title="发送图片（识别图中文字）" aria-label="发送图片">' + ico('image') + '</button>'
      +       '<button type="button" class="xd-tool" data-act="xd-cam" title="拍照" aria-label="拍照">' + ico('camera') + '</button>'
      +       '<textarea id="xd-q" class="xd-ta" rows="1" maxlength="600" placeholder="问小丹：校内的事、解题、古诗成语… 也可以粘贴图片或点左侧图片按钮"></textarea>'
      +       '<button type="button" class="xd-tool" data-act="xd-voice" title="语音聊天" aria-label="语音聊天">' + ico('mic') + '</button>'
      +       '<button type="button" class="xd-send" id="xd-send-btn" data-act="xd-send" title="发送（Enter）" aria-label="发送">' + ico('send') + '</button>'
      +     '</div>'
      +     '<input type="file" id="xd-file" accept="image/*" hidden>'
      +     '<input type="file" id="xd-cam-file" accept="image/*" capture="environment" hidden>'
      +     '<div class="xd-chips" id="xd-chips">' + chipsHtml() + '</div>'
      +     '<div class="xd-hint">' + ico('shield') + '<span>AI 回答仅作参考，重要事项以学校通知和老师答复为准 · 支持 JPG / PNG / WebP，单张 ≤ 20MB</span></div>'
      +   '</div>'
      + '</div>'
      + '<div class="xd-side">' + sideHtml() + '</div>'
      + '</div>';
  };

  function sideHtml() {
    var cap = XD.cap || {};
    var ocrOk = cap.ocr ? (cap.ocr.local ? '本地离线引擎' : 'CDN 在线引擎') : '检测中…';
    var hist = XD.hist || [];
    return ''
      + '<div class="xd-scard"><div class="xd-scard-h">' + ico('spark') + '小丹能力</div><div class="xd-scard-b">'
      + '<div class="xd-cap"><i>' + ico('scan') + '</i><div><b>图片转文字（OCR）</b><span>中英文混合识别 · 文字框定位 · 二次识别择优</span></div></div>'
      + '<div class="xd-cap"><i>' + ico('check') + '</i><div><b>智能理解</b><span>场景 / 学科 / 年级 / 题型 · 抽题 · 数学分步求解</span></div></div>'
      + '<div class="xd-cap"><i>' + ico('mic') + '</i><div><b>语音聊天</b><span>说一句就答 · 语音朗读 · 可打断连续对话</span></div></div>'
      + '<div class="xd-cap"><i>' + ico('doc') + '</i><div><b>发帖附件识别</b><span>论坛发帖选图自动识别，文字随帖保存可搜索</span></div></div>'
      + '</div></div>'
      + '<div class="xd-scard"><div class="xd-scard-h">' + ico('gear') + '运行状态</div><div class="xd-scard-b">'
      + '<div class="xd-kv"><span>OCR 引擎</span><b>' + esc(ocrOk) + '</b></div>'
      + '<div class="xd-kv"><span>识别语言</span><b>中文（简体）+ 英文</b></div>'
      + '<div class="xd-kv"><span>对话引擎</span><b>' + (cap.chat && cap.chat.online ? '外部大模型 + 本地' : '本地多模态引擎') + '</b></div>'
      + '<div class="xd-kv"><span>语音识别</span><b>' + (window.XDVoice && XDVoice.supported() ? '浏览器可用' : '不可用（请用 Chrome/Edge）') + '</b></div>'
      + '<div class="xd-kv"><span>语音合成</span><b>' + (window.XDVoice && XDVoice.ttsSupported() ? '浏览器可用' : '不可用') + '</b></div>'
      + '<div class="xd-kv"><span>数据策略</span><b>默认不出校</b></div>'
      + '</div></div>'
      + '<div class="xd-scard"><div class="xd-scard-h">' + ico('scan') + '最近识别'
      +   '<button type="button" class="xd-ghost" style="margin-left:auto;height:26px;padding:0 8px" data-act="xd-go-ocr">去识别</button></div><div class="xd-scard-b">'
      + (hist.length ? '<div class="xd-hist">' + hist.slice(0, 5).map(function (h) {
          return '<button type="button" data-act="xd-hist-open" data-id="' + esc(h.id) + '"><span style="flex:0 0 auto">' + ico('doc') + '</span>'
            + '<span style="min-width:0;flex:1"><b>' + esc(h.name || h.kindLabel || '图片') + '</b><span>' + esc((h.at || '').slice(5, 16).replace('T', ' ')) + ' · ' + (h.chars || 0) + ' 字</span></span></button>';
        }).join('') + '</div>' : '<div class="xd-empty">还没有识别记录<br>发一张图片给小丹试试</div>')
      + '</div></div>';
  }

  /* ==========================================================
     图片识别工作台
     ========================================================== */
  function ocrIdleHtml() {
    return '<div class="xd-stagecard">'
      + '<div class="xd-drop" id="xd-drop" role="button" tabindex="0" aria-label="选择或拖拽图片">'
      +   '<i>' + ico('scan') + '</i>'
      +   '<b>把图片拖到这里，或点击选择</b>'
      +   '<span>支持 JPG / PNG / WebP / BMP，单张 ≤ 20MB；也可以直接 Ctrl+V 粘贴截图，或用手机拍照。</span>'
      +   '<em>' + ico('spark') + ' 离线识别 · 数据不出校</em>'
      + '</div>'
      + '<div class="xd-stagebar" style="padding-top:0">'
      +   '<button type="button" class="btn primary sm" data-act="xd-ocr-pick">' + ico('image') + '选择图片</button>'
      +   '<button type="button" class="btn sm" data-act="xd-ocr-cam">' + ico('camera') + '拍照</button>'
      +   '<button type="button" class="btn sm ghost" data-act="xd-ocr-demo" data-d="1">' + ico('bulb') + '试试示例：数学试卷</button>'
      +   '<button type="button" class="btn sm ghost" data-act="xd-ocr-demo" data-d="2">' + ico('bulb') + '示例：学校通知</button>'
      + '</div>'
      + '<input type="file" id="xd-ocr-file" accept="image/*" hidden>'
      + '<input type="file" id="xd-ocr-cam-file" accept="image/*" capture="environment" hidden>'
      + '<div style="padding:0 12px 12px"><div class="xd-rc"><div class="xd-rc-h">' + ico('spark') + '<b>小丹能识别什么</b></div><div class="xd-rc-b">'
      +   '<div class="xd-tags">'
      +   ['试卷 / 练习题', '作文 / 习作', '课堂笔记 / 板书', '通知 / 告示', '表格 / 清单', '奖状 / 证书', '手抄报 / 海报', '聊天截图', '课文 / 书页'].map(function (t) { return '<span class="xd-tag ai">' + t + '</span>'; }).join('')
      +   '</div>'
      +   '<div class="xd-note">识别后自动：文字清洗纠错 → 判断场景 / 学科 / 年级 → 抽取题目与题型 → 四则运算与解方程分步求解 → 匹配古诗成语 → 抽取时间 / 金额 / 数量 → 生成摘要与追问建议。</div>'
      + '</div></div></div>'
      + '</div>';
  }

  function ocrBusyHtml() {
    var o = XD.ocr;
    return '<div class="xd-stagecard">'
      + '<div class="xd-stage">' + (o.url ? '<img id="xd-img" src="' + esc(o.url) + '" alt="识别中的图片">' : '')
      +   '<canvas id="xd-bbox"></canvas><div class="xd-scan"></div></div>'
      + '<div class="xd-prog"><div class="xd-prog-t"><span>' + esc(o.stage || '正在识别…') + '</span><span id="xd-prog-pct">' + (o.p || 0) + '%</span></div>'
      +   '<div class="xd-prog-bar"><i id="xd-prog-bar" style="width:' + (o.p || 0) + '%"></i></div>'
      +   '<small>' + (o.p < 12 ? '首次使用需加载离线识别引擎（约 2–4 秒），之后每次识别约 1–3 秒。' : '正在逐行识别文字并定位文字框…') + '</small></div>'
      + '</div>';
  }

  function ringHtml(score, level) {
    var pct = Math.max(0, Math.min(100, score || 0));
    var off = 151 - 151 * pct / 100;
    return '<div class="xd-ring"><svg viewBox="0 0 56 56"><circle class="bg" cx="28" cy="28" r="24"></circle>'
      + '<circle class="fg" cx="28" cy="28" r="24" stroke-dashoffset="' + off.toFixed(1) + '"></circle></svg>'
      + '<b>' + pct + '</b><small>' + esc(level || '') + '</small></div>';
  }

  function analysisHtml(a) {
    if (!a) return '';
    var sc = a.scene || {}, su = a.subject || {}, gr = a.grade || {}, lay = a.layout || {}, q = a.quality || {};
    var ent = a.entities || {};
    var html = ''
      + '<div class="xd-rc"><div class="xd-rc-h">' + ico(sc.ico || 'spark') + '<b>智能分析</b>'
      +   '<span class="xd-pill">' + esc(sc.label || '') + (sc.confidence ? ' ' + Math.round(sc.confidence * 100) + '%' : '') + '</span>'
      +   (su.key ? '<span class="xd-pill mint">' + esc(su.label) + '</span>' : '')
      +   (gr.label ? '<span class="xd-pill gold">' + esc(gr.label) + '</span>' : '')
      +   '<span class="sp"></span>' + ringHtml(q.score || 0, q.level || '')
      + '</div><div class="xd-rc-b">'
      +   '<div class="xd-sum">' + nl2(a.summary || '') + '</div>'
      +   '<div class="xd-facts">'
      +     '<div class="xd-fact"><span>图片类型</span><b>' + esc(sc.label || '—') + '</b></div>'
      +     '<div class="xd-fact"><span>学科判定</span><b class="ai">' + esc(su.key ? su.label : '未判定') + '</b></div>'
      +     '<div class="xd-fact"><span>年级</span><b>' + esc(gr.label || '未提及') + '</b></div>'
      +     '<div class="xd-fact"><span>题目数量</span><b class="ai">' + (lay.qCount || 0) + ' 题</b></div>'
      +     '<div class="xd-fact"><span>识别字数</span><b>' + ((a.ocr || {}).chars || 0) + ' 字</b></div>'
      +     '<div class="xd-fact"><span>OCR 置信度</span><b>' + ((a.ocr || {}).conf || 0) + '%</b></div>'
      +     '<div class="xd-fact"><span>耗时</span><b>' + (a.ms || 0) + ' ms</b></div>'
      +     '<div class="xd-fact"><span>可解答</span><b class="ai">' + ((a.math || {}).count || 0) + ' 题</b></div>'
      +   '</div>'
      +   (q.issues && q.issues.length ? '<ul class="xd-issues">' + q.issues.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' : '')
      +   (a.keywords && a.keywords.length ? '<div class="xd-tags" style="margin-top:10px">' + a.keywords.map(function (k) { return '<span class="xd-tag ai">' + esc(k) + '</span>'; }).join('') + '</div>' : '')
      + '</div></div>';

    if (lay.questions && lay.questions.length) {
      html += '<div class="xd-rc"><div class="xd-rc-h">' + ico('task') + '<b>抽取到的题目</b><span class="xd-pill">' + lay.questions.length + ' 道</span></div><div class="xd-rc-b"><div class="xd-qlist">'
        + lay.questions.map(function (qq) {
            return '<div class="xd-q"><span class="no">' + esc(qq.no || '·') + '</span><div class="tx">' + esc(qq.text || '') + '</div><span class="ty">' + esc(qq.type || '') + '</span></div>';
          }).join('')
        + '</div></div></div>';
    }
    if (a.math && a.math.items && a.math.items.length) {
      html += '<div class="xd-rc"><div class="xd-rc-h">' + ico('check') + '<b>小丹的分步解答</b><span class="xd-pill gold">' + a.math.items.length + ' 题</span>'
        + '<span class="sp"></span><button type="button" class="xd-ghost" data-act="xd-ocr-solve-tochat">' + ico('msg') + '发给小丹讲解</button></div><div class="xd-rc-b">'
        + a.math.items.map(function (it, i) {
            var kind = it.kind === 'equation' ? '解方程' : it.kind === 'unit' ? '单位换算' : '计算';
            return '<div class="xd-solve"><div class="xd-solve-t"><span class="xd-solve-no">' + esc(it.no || (i + 1)) + '</span>'
              + '<span class="xd-pill mute">' + kind + '</span>'
              + '<span class="xd-solve-eq">' + esc(it.expr || '') + (it.result ? '<em>' + (it.kind === 'equation' ? '，' + esc(it.result) : ' = ' + esc(it.result)) + '</em>' : '') + '</span></div>'
              + ((it.steps && it.steps.length) ? '<ol class="xd-solve-st">' + it.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' : '')
              + '</div>';
          }).join('')
        + '<div class="xd-note">以上按「识别到的文字」计算；如果原题是 120÷6 被识别成 120+6，请在上方文本框改好再点「重新分析」。</div>'
        + '</div></div>';
    }
    if (lay.tableRows && lay.tableRows.length >= 2) {
      var rows = lay.tableRows.slice(0, 12);
      html += '<div class="xd-rc"><div class="xd-rc-h">' + ico('grid') + '<b>表格解析</b><span class="xd-pill">' + rows.length + ' 行</span></div><div class="xd-rc-b" style="overflow-x:auto">'
        + '<table class="xd-tbl"><thead><tr>' + rows[0].map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>'
        + rows.slice(1).map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('')
        + '</tbody></table></div></div>';
    }
    if (a.poem) {
      html += '<div class="xd-rc"><div class="xd-rc-h">' + ico('doc') + '<b>文中引用的古诗</b><span class="xd-pill gold">' + esc(a.poem.dynasty || '') + '</span></div><div class="xd-rc-b">'
        + '<div class="xd-poem-meta">《' + esc(a.poem.title) + '》　' + esc(a.poem.author) + '</div>'
        + '<div class="xd-poem-line">' + (a.poem.lines || []).map(esc).join('<br>') + '</div>'
        + '<div class="xd-poem-tr"><b>白话大意：</b>' + esc(a.poem.trans || '') + '</div></div></div>';
    }
    if (a.idioms && a.idioms.length) {
      html += '<div class="xd-rc"><div class="xd-rc-h">' + ico('doc') + '<b>文中出现的成语</b></div><div class="xd-rc-b">'
        + a.idioms.map(function (it) {
            return '<div class="xd-solve"><div class="xd-solve-t"><b>' + esc(it.word) + '</b><span class="xd-pill">' + esc(it.pinyin || '') + '</span></div>'
              + '<div style="font-size:13px;color:var(--ink2);margin-top:3px">' + esc(it.mean || '') + '</div></div>';
          }).join('') + '</div></div>';
    }
    var entChips = [];
    (ent.dates || []).forEach(function (x) { entChips.push({ k: '日期', v: x }); });
    (ent.times || []).forEach(function (x) { entChips.push({ k: '时间', v: x }); });
    (ent.money || []).forEach(function (x) { entChips.push({ k: '金额', v: x }); });
    (ent.percents || []).forEach(function (x) { entChips.push({ k: '百分比', v: x }); });
    (ent.quantities || []).slice(0, 6).forEach(function (x) { entChips.push({ k: '数量', v: x }); });
    if (entChips.length) {
      html += '<div class="xd-rc"><div class="xd-rc-h">' + ico('eye') + '<b>关键信息抽取</b><span class="xd-pill">' + entChips.length + ' 项</span></div><div class="xd-rc-b"><div class="xd-tags">'
        + entChips.slice(0, 14).map(function (c) { return '<span class="xd-tag"><b style="color:var(--ai-deep)">' + c.k + '</b> ' + esc(c.v) + '</span>'; }).join('')
        + '</div></div></div>';
    }
    if ((a.tips && a.tips.length) || (a.cites && a.cites.length)) {
      html += '<div class="xd-rc"><div class="xd-rc-h">' + ico('shield') + '<b>小丹的建议</b></div><div class="xd-rc-b">'
        + (a.tips || []).map(function (t) { return '<div class="xd-note" style="margin-top:4px">· ' + esc(t) + '</div>'; }).join('')
        + (a.cites && a.cites.length ? kbHtml({ cites: a.cites }) : '')
        + '</div></div>';
    }
    return html;
  }

  function ocrDoneHtml() {
    var o = XD.ocr, ocr = o.ocr || {}, a = o.analysis;
    var fixes = (a && a.ocr && a.ocr.fixes) || [];
    var html = '<div class="xd-ocr">'
      + '<div style="display:flex;flex-direction:column;gap:12px;min-width:0">'
      +   '<div class="xd-stagecard">'
      +     '<div class="xd-stage"><img id="xd-img" src="' + esc(o.url) + '" alt="识别的图片"><canvas id="xd-bbox"></canvas></div>'
      +     '<div class="xd-stagebar">'
      +       '<button type="button" class="btn sm" data-act="xd-ocr-pick">' + ico('image') + '换一张</button>'
      +       '<button type="button" class="btn sm ghost" data-act="xd-ocr-cam">' + ico('camera') + '拍照</button>'
      +       '<button type="button" class="btn sm ghost" data-act="xd-ocr-box">' + ico('scan') + (o.showBox === false ? '显示文字框' : '隐藏文字框') + '</button>'
      +       '<span class="sp"></span>'
      +       '<span class="xd-pill ' + (ocr.conf >= 80 ? 'mint' : ocr.conf >= 60 ? 'gold' : 'warn') + '">置信度 ' + (ocr.conf || 0) + '%</span>'
      +       '<span class="xd-pill mute">' + (ocr.lines ? ocr.lines.length : 0) + ' 行 · ' + (ocr.totalMs || ocr.ms || 0) + ' ms</span>'
      +     '</div>'
      +   '</div>'
      +   '<div class="xd-rc"><div class="xd-rc-h">' + ico('edit') + '<b>识别文字（可修改后重新分析）</b>'
      +     '<span class="sp"></span><span class="xd-pill">' + (a ? (a.ocr || {}).chars || 0 : 0) + ' 字</span></div>'
      +     '<div class="xd-rc-b">'
      +       '<textarea id="xd-ocr-text" class="xd-text" spellcheck="false" aria-label="识别到的文字">' + esc(o.editText || '') + '</textarea>'
      +       (fixes.length ? '<div class="xd-fixes">' + fixes.slice(0, 6).map(function (f) {
              return '<span class="xd-fix"><b>' + esc(f.from) + '</b> → ' + esc(f.to) + ' · ' + esc(f.why) + '</span>';
            }).join('') + '</div>' : '')
      +       '<div class="xd-acts" style="margin-top:10px">'
      +         '<button type="button" class="btn primary sm" data-act="xd-ocr-reanalyze">' + ico('loop') + '重新分析</button>'
      +         '<button type="button" class="btn sm" data-act="xd-ocr-tochat">' + ico('msg') + '发给小丹继续问</button>'
      +         '<button type="button" class="btn sm" data-act="xd-ocr-copy">' + ico('copy') + '复制文字</button>'
      +         '<button type="button" class="btn sm ghost" data-act="xd-ocr-topost">' + ico('edit') + '发到论坛</button>'
      +         '<button type="button" class="btn sm ghost" data-act="xd-ocr-clear">' + ico('close') + '清空</button>'
      +       '</div>'
      +     '</div></div>'
      + '</div>'
      + '<div class="xd-res">'
      +   (o.offline ? '<div class="xd-rc"><div class="xd-rc-b"><div class="xd-note">当前是离线演示模式（未连接服务器），只显示 OCR 文字；启动 server.py 后可获得场景 / 学科 / 题目 / 解答等智能分析。</div></div></div>' : '')
      +   (o.note ? '<div class="xd-rc"><div class="xd-rc-b"><div class="xd-note">' + esc(o.note) + '</div></div></div>' : '')
      +   (a ? analysisHtml(a) : (o.status === 'done' ? '<div class="xd-rc"><div class="xd-rc-b"><div class="xd-empty">没有拿到智能分析结果，点「重新分析」再试一次。</div></div></div>' : ''))
      +   (a && a.suggestions && a.suggestions.length ? '<div class="xd-rc"><div class="xd-rc-h">' + ico('bulb') + '<b>可以接着问小丹</b></div><div class="xd-rc-b"><div class="xd-chips" style="margin-top:0">'
            + a.suggestions.map(function (s) { return '<button type="button" class="xd-chip" data-act="xd-ocr-ask" data-q="' + esc(s) + '">' + esc(s) + '</button>'; }).join('')
            + '</div></div></div>' : '')
      + '</div>'
      + '</div>';
    return html;
  }

  function ocrErrHtml() {
    var o = XD.ocr;
    return '<div class="xd-stagecard"><div class="xd-drop" id="xd-drop" role="button" tabindex="0">'
      + '<i style="background:var(--danger-soft);color:var(--danger);border-color:#F3BDB7">' + ico('close') + '</i>'
      + '<b>识别没有成功</b><span>' + esc(o.err || '请换一张更清晰的图片再试') + '</span>'
      + '<span style="margin-top:4px"><button type="button" class="btn sm primary" data-act="xd-ocr-pick">重新选择图片</button> '
      + '<button type="button" class="btn sm ghost" data-act="xd-ocr-clear">返回</button></span>'
      + '</div></div>';
  }

  XD.ocrPanel = function () {
    ensureCap();
    var o = XD.ocr || { status: 'idle' };
    var head = '<div class="xd-ocr-head" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">'
      + '<div class="xd-ava" style="width:34px;height:34px;border-radius:12px">' + ico('scan') + '</div>'
      + '<div style="flex:1;min-width:200px"><b style="display:block;font-size:15.5px;color:var(--ink)">图片识别 · 图片变文字 · 智能理解</b>'
      + '<span style="font-size:12.2px;color:var(--mute)">上传 / 拖拽 / 粘贴 / 拍照 → 文字 + 文字框 + 场景 / 学科 / 题目 / 分步解答</span></div>'
      + '<button type="button" class="xd-ghost" data-act="xd-ocr-demo" data-d="1">' + ico('bulb') + '示例：数学试卷</button>'
      + '<button type="button" class="xd-ghost" data-act="xd-ocr-demo" data-d="2">' + ico('bulb') + '示例：学校通知</button>'
      + '<button type="button" class="xd-ghost pri" data-act="xd-go-chat">' + ico('msg') + '去和小丹对话</button>'
      + '</div>';
    var main = o.status === 'idle' ? ocrIdleHtml()
      : o.status === 'busy' ? ocrBusyHtml()
        : o.status === 'err' ? ocrErrHtml()
          : ocrDoneHtml();
    var hist = '';
    if (XD.hist && XD.hist.length) {
      hist = '<div class="xd-rc" style="margin-top:14px"><div class="xd-rc-h">' + ico('clock') + '<b>我的识别历史</b><span class="xd-pill">' + XD.hist.length + ' 条</span></div><div class="xd-rc-b">'
        + '<div class="xd-hist">' + XD.hist.slice(0, 8).map(function (h) {
            return '<button type="button" data-act="xd-hist-open" data-id="' + esc(h.id) + '">'
              + '<span style="flex:0 0 auto">' + ico('doc') + '</span><span style="min-width:0;flex:1"><b>' + esc(h.name || h.kindLabel || '图片') + ' · ' + esc(h.kindLabel || '') + '</b>'
              + '<span>' + esc((h.at || '').slice(0, 16).replace('T', ' ')) + ' · ' + (h.chars || 0) + ' 字 · 质量 ' + (h.quality || 0) + '</span></span>'
              + '<span class="xd-pill">' + esc(h.subject || '') + '</span></button>';
          }).join('') + '</div></div></div>';
    }
    return '<div class="xd-panel" id="xd-ocr-root">' + head + main + hist + '</div>';
  };

  /* ---------------- 图片框选绘制 ---------------- */
  function drawBoxes() {
    var o = XD.ocr || {};
    var cv = document.getElementById('xd-bbox');
    var img = document.getElementById('xd-img');
    if (!cv || !img || !o.ocr) return;
    var lines = (o.ocr.lines || []).filter(function (l) { return l.bbox; });
    var W = img.clientWidth, H = img.clientHeight;
    if (!W || !H) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (o.showBox === false || !lines.length) return;
    var sw = o.ocr.w || img.naturalWidth || 1, sh = o.ocr.h || img.naturalHeight || 1;
    ctx.lineWidth = 1.6;
    lines.forEach(function (l) {
      var b = l.bbox;
      var x = b.x0 / sw * W, y = b.y0 / sh * H, w = (b.x1 - b.x0) / sw * W, h = (b.y1 - b.y0) / sh * H;
      var ok = (l.conf || 0) >= 70;
      ctx.fillStyle = ok ? 'rgba(53,163,184,.16)' : 'rgba(255,170,60,.20)';
      ctx.strokeStyle = ok ? 'rgba(53,163,184,.95)' : 'rgba(255,170,60,.95)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
    });
  }

  /* ---------------- 识别流水线 ---------------- */
  function runOcr(file, name) {
    if (!window.XDOcr) { toast('识别模块未加载，请刷新页面'); return; }
    if (!XDOcr.supported()) { toast('当前浏览器不支持离线 OCR（需要支持 WebAssembly 的 Chrome / Edge）'); return; }
    var earlyUrl = '';
    try { earlyUrl = URL.createObjectURL(file); } catch (e) {}
    XD.ocr = { status: 'busy', name: name || (file && file.name) || '图片', p: 0, stage: '正在读取图片…', url: earlyUrl, showBox: true, editText: '' };
    rerender();
    XDOcr.full(file, {
      name: name || (file && file.name) || '',
      onProgress: function (m) {
        if (!XD.ocr || XD.ocr.status !== 'busy') return;
        XD.ocr.p = Math.round((m.p || 0) * 100);
        XD.ocr.stage = m.text || m.stage || '识别中…';
        var bar = document.getElementById('xd-prog-bar'), pct = document.getElementById('xd-prog-pct');
        if (bar) bar.style.width = XD.ocr.p + '%';
        if (pct) pct.textContent = XD.ocr.p + '%';
      }
    }).then(function (out) {
      XD.ocr = {
        status: 'done', name: name || (file && file.name) || '图片', url: out.url, img: out.img, file: file,
        stats: out.stats, ocr: out.ocr, analysis: out.analysis, offline: !!out.offline,
        note: out.analysisErr || '', editText: (out.ocr && out.ocr.text) || '', showBox: true,
        p: 100, stage: '识别完成'
      };
      rerender();
      setTimeout(drawBoxes, 60);
      loadHist();
    }, function (e) {
      XD.ocr = { status: 'err', err: (e && e.message) || '识别失败，请重试' };
      rerender();
    });
  }

  function reanalyze() {
    var ta = document.getElementById('xd-ocr-text');
    var text = ta ? ta.value : '';
    if (!text.trim()) { toast('识别文字为空，没法分析'); return; }
    var o = XD.ocr;
    o.editText = text;
    o.status = 'busy'; o.p = 92; o.stage = '正在重新分析…';
    rerender();
    XDOcr.analyze({ text: text, conf: (o.ocr && o.ocr.conf) || 0, lines: (o.ocr && o.ocr.lines) || [] }, o.stats || {}, o.name).then(function (res) {
      o.status = 'done';
      if (res && res.ok) { o.analysis = res.analysis; o.note = ''; o.offline = false; }
      else { o.note = (res && res.error) || '分析服务暂时不可用'; o.offline = !!(res && res.offline); }
      rerender();
      setTimeout(drawBoxes, 60);
    }, function () {
      o.status = 'done'; o.note = '连不上服务器，已保留 OCR 文字'; o.offline = true;
      rerender(); setTimeout(drawBoxes, 60);
    });
  }

  function loadHist() {
    if (!(window.Net && Net.req)) return;
    Net.req('ai/vision/history', { method: 'GET' }).then(function (d) {
      if (d && d.ok) { XD.hist = d.list || []; XD.histLoaded = true; }
    }, function () {});
  }

  function openHist(id) {
    var h = null;
    (XD.hist || []).forEach(function (x) { if (x.id === id) h = x; });
    if (!h) return;
    XD.ocr = {
      status: 'done', name: h.name || h.kindLabel || '历史识别', url: '', showBox: false,
      ocr: { text: h.text || '', conf: h.conf || 0, lines: [], chars: h.chars || 0 },
      stats: {}, analysis: null, editText: h.text || '', note: '', offline: false, fromHist: true
    };
    if (window.AIUI) AIUI.tab = 'ocr';
    rerender();
    XDOcr.analyze({ text: h.text || '', conf: h.conf || 0, lines: [] }, {}, h.name || '').then(function (res) {
      if (res && res.ok) { XD.ocr.analysis = res.analysis; rerender(); setTimeout(drawBoxes, 60); }
    }, function () {});
  }

  /* ---------------- 待发送图片（对话） ---------------- */
  function pickPending(file) {
    if (!file) return;
    if (!window.XDOcr) { toast('识别模块未加载'); return; }
    var thumbUrl = '';
    try { thumbUrl = URL.createObjectURL(file); } catch (e) {}
    XD.pending = { file: file, name: file.name || '图片', url: thumbUrl, thumb: thumbUrl, status: 'busy', p: 0, stage: '正在识别图片中的文字…' };
    rerender();
    XDOcr.full(file, {
      name: file.name || '',
      onProgress: function (m) {
        if (!XD.pending) return;
        XD.pending.p = Math.round((m.p || 0) * 100);
        XD.pending.stage = m.text || m.stage || '识别中…';
        var bar = document.getElementById('xd-pending-bar');
        var el = document.getElementById('xd-pending');
        if (bar) bar.style.width = XD.pending.p + '%';
        if (el) {
          var t = el.querySelector('.t');
          if (t && XD.pending.status === 'busy') t.innerHTML = '<b>' + esc(XD.pending.name) + '</b>' + esc(XD.pending.stage) + '<div class="bar"><i id="xd-pending-bar" style="width:' + XD.pending.p + '%"></i></div>';
        }
      }
    }).then(function (out) {
      if (!XD.pending) return;
      XD.pending.status = 'done';
      XD.pending.ocr = out.ocr; XD.pending.analysis = out.analysis; XD.pending.stats = out.stats;
      XD.pending.offline = !!out.offline; XD.pending.note = out.analysisErr || '';
      rerender();
    }, function (e) {
      if (!XD.pending) return;
      XD.pending.status = 'err'; XD.pending.err = (e && e.message) || '识别失败';
      rerender();
    });
  }

  /* ---------------- 发送对话 ---------------- */
  function pushMsg(m) {
    XD.msgs.push(m);
    if (XD.msgs.length > 40) XD.msgs = XD.msgs.slice(-40);
    saveLocal();
  }

  function offlineReply(text, pending) {
    if (pending && pending.ocr) {
      var t = (pending.ocr.text || '').replace(/\s+/g, '');
      return { reply: '当前是离线演示模式（未连接服务器），已识别出 ' + t.length + ' 字：\n' + (pending.ocr.text || '').slice(0, 300) + '\n\n启动 server.py 后，小丹会判断图片类型、学科、题目并给出分步解答。', intent: 'vision_summary', card: null, suggestions: ['拍照识别一张试卷', '孩子发烧怎么请假？'] };
    }
    var q = String(text || '');
    if (/^(你好|您好|嗨|hi|hello|小丹)/i.test(q)) return { reply: '你好！我是小丹。当前是离线演示模式（未连接服务器），可以先用「图片识别」体验图片转文字；启动 server.py 后即可使用完整的多模态智能分析、语音对话与校内问答。', intent: 'greet', suggestions: ['拍照识别一张试卷', '四年级数学怎么复习'] };
    if (/你是谁|能做什么|怎么用|帮助/.test(q)) return { reply: '我是小丹 · 多模态 AI 助教：支持图片转文字、试卷 / 作文 / 通知 / 表格识别、解题、古诗成语、语音聊天。当前为离线演示模式，启动 server.py 后功能完整可用。', intent: 'help', suggestions: ['拍照识别一张试卷', '来一句飞花令「月」'] };
    return { reply: '离线演示模式只能做简单应答。请启动 server.py（或访问公网地址）后使用完整的小丹：图片智能识别、分步解题、古诗成语、校内问答与语音聊天。', intent: 'fallback', suggestions: ['拍照识别一张试卷', '解方程 3x+5=20'] };
  }

  function sendChat(text, opts) {
    opts = opts || {};
    if (XD.busy) return;
    var pending = XD.pending;
    if (pending && pending.status === 'busy' && !opts.force) { toast('图片还在识别中，稍等一下…'); return; }
    if (pending && pending.status === 'err') { toast('图片识别失败，请移除后重试'); return; }
    text = String(text || '').trim();
    if (!text && !pending) { toast('先输入问题，或发一张图片'); return; }
    if (pending && !text) text = '请总结这张图片';
    var imgPayload = null, msgImg = null;
    if (pending) {
      imgPayload = {
        text: (pending.ocr && pending.ocr.text) || '', analysis: pending.analysis || null,
        conf: (pending.ocr && pending.ocr.conf) || 0, name: pending.name, image: pending.stats || {}
      };
      msgImg = { thumb: pending.thumb || '', name: pending.name, chars: pending.ocr ? (pending.ocr.text || '').replace(/\s/g, '').length : 0 };
    }
    var now = nowStr();
    pushMsg({ role: 'u', text: text, at: now, img: msgImg });
    XD.pending = null;
    XD.busy = true;
    rerender();
    if (!serverMode() || !(window.Net && Net.req)) {
      setTimeout(function () {
        var r = offlineReply(text, pending);
        XD.busy = false;
        pushMsg({ role: 'a', text: r.reply, at: nowStr(), intent: r.intent, card: r.card || null, cites: r.cites || null, suggestions: r.suggestions || null, mode: 'local' });
        rerender();
        if (XD.voiceOpen && window.XDVoice) XDVoice.onReply(r.reply, r.suggestions || []);
      }, 380);
      return;
    }
    Net.req('ai/chat', { method: 'POST', body: { sid: XD.sid, text: text, image: imgPayload } }).then(function (d) {
      XD.busy = false;
      if (d && d.ok) {
        pushMsg({ role: 'a', text: d.reply || '', at: d.at || nowStr(), intent: d.intent, card: d.card || null,
          cites: d.cites || null, suggestions: d.suggestions || null, mode: d.mode || 'local', model: d.model || '' });
        rerender();
        if (XD.voiceOpen && window.XDVoice) XDVoice.onReply(d.reply || '', d.suggestions || []);
      } else {
        var em = (d && d.error) || '小丹暂时没有回应';
        pushMsg({ role: 'a', text: em + '，请稍后再试。', at: nowStr(), intent: 'fallback' });
        rerender();
        if (XD.voiceOpen && window.XDVoice) XDVoice.onError(em);
      }
    }, function () {
      XD.busy = false;
      pushMsg({ role: 'a', text: '连不上服务器了，请检查网络或稍后再试。', at: nowStr(), intent: 'fallback' });
      rerender();
      if (XD.voiceOpen && window.XDVoice) XDVoice.onError('连不上服务器');
    });
  }

  /* ---------------- 重渲染（只刷新 AI 页） ---------------- */
  function rerender() {
    if (window.App && App.route === 'ai') {
      App.render();
    } else if (window.AIUI && window.App) {
      AIUI.tab = AIUI.tab || 'chat';
    }
  }

  /* ==========================================================
     事件绑定
     ========================================================== */
  function bindOnce() {
    if (XD.binded) return;
    XD.binded = true;
    /* 文件选择：对话图片 / 拍照 / 识别工作台 / 拍照 */
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || !t.files || !t.files.length) return;
      var f = t.files[0];
      if (t.id === 'xd-file' || t.id === 'xd-cam-file') {
        pickPending(f); t.value = '';
      } else if (t.id === 'xd-ocr-file' || t.id === 'xd-ocr-cam-file') {
        runOcr(f); t.value = '';
      } else if (t.id === 'cm-f-file') {
        if (window.FA) return; /* v25.3：发帖附件统一由附件中心（多文件 / 音频 / 视频 / 文档）处理 */
        cmPending = null;
        if (/^image\//.test(f.type || '') || /\.(png|jpe?g|webp|bmp)$/i.test(f.name || '')) cmOcrPick(f, 'attach');
      } else if (t.id === 'cm-f-img') {
        if (/^image\//.test(f.type || '')) cmOcrPick(f, 'inline');
      }
    });
    /* 拖拽到识别工作台 / 对话区 */
    document.addEventListener('dragover', function (e) {
      var dz = e.target && e.target.closest ? e.target.closest('#xd-drop, #xd-ocr-root, #xd-msgs, .xd-compose') : null;
      if (dz) { e.preventDefault(); if (dz.id === 'xd-drop') dz.classList.add('on'); }
    });
    document.addEventListener('dragleave', function (e) {
      var dz = e.target && e.target.closest ? e.target.closest('#xd-drop') : null;
      if (dz) dz.classList.remove('on');
    });
    document.addEventListener('drop', function (e) {
      var dz = e.target && e.target.closest ? e.target.closest('#xd-drop, #xd-ocr-root, #xd-msgs, .xd-compose') : null;
      if (!dz) return;
      e.preventDefault();
      if (dz.id === 'xd-drop') dz.classList.remove('on');
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f || !/^image\//.test(f.type || '')) { toast('请拖入图片文件（JPG / PNG / WebP）'); return; }
      if (dz.id === 'xd-drop' || dz.closest('#xd-ocr-root')) {
        if (window.AIUI) AIUI.tab = 'ocr';
        runOcr(f);
      } else {
        pickPending(f);
      }
    });
    /* 粘贴截图：在对话输入框或识别页粘贴 */
    document.addEventListener('paste', function (e) {
      if (!window.App || App.route !== 'ai') return;
      var items = (e.clipboardData && e.clipboardData.items) || [];
      var f = null;
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && /^image\//.test(items[i].type)) { f = items[i].getAsFile(); break; }
      }
      if (!f) return;
      e.preventDefault();
      if (window.AIUI && AIUI.tab === 'ocr') runOcr(f, '粘贴的截图.png');
      else pickPending(f);
    });
    /* 点击拖拽区 */
    document.addEventListener('click', function (e) {
      var dz = e.target && e.target.closest ? e.target.closest('#xd-drop') : null;
      if (dz && XD.ocr && (XD.ocr.status === 'idle' || XD.ocr.status === 'err')) {
        var inp = document.getElementById('xd-ocr-file');
        if (inp) inp.click();
      }
    });
    /* 输入框：Enter 发送（Shift+Enter 换行）+ 自适应高度 */
    document.addEventListener('keydown', function (e) {
      var t = e.target;
      if (t && t.id === 'xd-q' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        doSend();
      }
    });
    document.addEventListener('input', function (e) {
      var t = e.target;
      if (t && t.id === 'xd-q') {
        t.style.height = 'auto';
        t.style.height = Math.min(132, t.scrollHeight) + 'px';
      }
    });
    window.addEventListener('resize', function () {
      if (window.App && App.route === 'ai' && window.AIUI && AIUI.tab === 'ocr' && XD.ocr && XD.ocr.status === 'done') {
        clearTimeout(XD._rz);
        XD._rz = setTimeout(drawBoxes, 120);
      }
    });
  }

  function doSend() {
    var ta = document.getElementById('xd-q');
    var text = ta ? ta.value : '';
    if (ta) ta.value = '';
    sendChat(text);
  }

  /* ---------------- 发帖附件 OCR ---------------- */
  var cmOcr = { text: '', conf: 0, status: 'idle', name: '', scope: '', err: '' };
  /* 从「图片识别 → 去发帖」带进来的本机图片：提交时随帖上传（用户重新选附件则作废） */
  var cmPending = null;

  function cmOcrBoxHtml() {
    if (cmOcr.status === 'idle') return '';
    var h = '';
    if (cmOcr.status === 'busy') {
      h = '<div class="h">' + ico('scan') + '正在识别图片中的文字…<span class="sp"></span><span class="xd-pill">' + esc(cmOcr.name || '') + '</span></div>'
        + '<div class="xd-note" style="margin-top:4px">识别完成后会自动填入下方文本框，可修改后随帖发布；识别文字也会被论坛搜索到。</div>';
    } else if (cmOcr.status === 'err') {
      h = '<div class="h">' + ico('close') + '图片文字识别失败<span class="sp"></span><span class="xd-pill warn">' + esc(cmOcr.err || '') + '</span></div>'
        + '<div class="b"><button type="button" data-act="cm-ocr-retry">重试</button><button type="button" data-act="cm-ocr-drop">不用了</button></div>';
    } else {
      var n = (cmOcr.text || '').replace(/\s/g, '').length;
      h = '<div class="h">' + ico('scan') + '已识别图片文字 <span class="xd-pill mint">' + n + ' 字 · 置信度 ' + cmOcr.conf + '%</span>'
        + (cmPending ? '<span class="xd-pill">原图随帖上传</span>' : '') + '<span class="sp"></span>'
        + '<span style="font-weight:500;color:var(--ink2)">' + esc(cmOcr.name || '') + '</span></div>'
        + '<textarea id="cm-ocr-text" spellcheck="false" placeholder="识别到的文字（可修改）" aria-label="识别到的文字">' + esc(cmOcr.text || '') + '</textarea>'
        + '<div class="b"><button type="button" data-act="cm-ocr-insert">' + (cmOcr.scope === 'inline' ? '插入到正文' : '插入正文开头') + '</button>'
        + '<button type="button" data-act="cm-ocr-copy">复制</button>'
        + '<button type="button" data-act="cm-ocr-drop">移除识别</button>'
        + '<span style="font-size:11.6px;color:var(--mute);align-self:center">发布时会随附件一起保存，别人看帖时也能展开查看</span></div>';
    }
    return '<div class="cm-ocr-box" id="cm-ocr-box">' + h + '</div>';
  }

  function cmOcrRender() {
    var slot = document.getElementById('cm-ocr-slot');
    if (slot) { slot.innerHTML = cmOcrBoxHtml(); return; }
    /* 正文配图（inline）：放在 .cm-img-row 里 */
    var row = document.querySelector('.cm-img-row');
    if (!row) return;
    var box = document.getElementById('cm-ocr-box');
    if (!box) {
      box = document.createElement('div');
      box.id = 'cm-ocr-inline-host';
      row.appendChild(box);
    }
    box.innerHTML = cmOcrBoxHtml();
  }

  function cmOcrPick(file, scope) {
    if (!window.XDOcr) return;
    cmOcr = { status: 'busy', text: '', conf: 0, name: file.name || '图片', scope: scope, err: '' };
    cmOcrRender();
    XDOcr.full(file, { name: file.name || '', skipAnalyze: true }).then(function (out) {
      cmOcr.status = 'done';
      cmOcr.text = (out.ocr && out.ocr.text) || '';
      cmOcr.conf = (out.ocr && out.ocr.conf) || 0;
      if (!cmOcr.text.trim()) { cmOcr.status = 'err'; cmOcr.err = '没有识别到文字'; }
      cmOcrRender();
    }, function (e) {
      cmOcr.status = 'err'; cmOcr.err = (e && e.message) || '识别失败';
      cmOcrRender();
    });
  }

  function cmReadOcr() {
    var ta = document.getElementById('cm-ocr-text');
    if (ta) cmOcr.text = ta.value;
    if (!cmOcr.text || !cmOcr.text.trim()) return null;
    return { text: cmOcr.text.slice(0, 6000), conf: cmOcr.conf || 0 };
  }

  /* ---------------- Actions ---------------- */
  function goTab(tab) {
    if (window.AIUI) AIUI.tab = tab;
    if (window.App) {
      if (App.route === 'ai') App.render();
      else App.go('ai');
    }
  }

  Actions['xd-quick-img'] = function () { goTab('ocr'); setTimeout(function () { var i = document.getElementById('xd-ocr-file'); if (i) i.click(); }, 80); };
  Actions['xd-quick-ask'] = function (ds) { goTab('chat'); setTimeout(function () { sendChat(ds.q || ''); }, 60); };
  Actions['xd-quick-quiz'] = function (ds) { goTab('chat'); setTimeout(function () { sendChat(ds.q || '出 3 道三年级数学题'); }, 60); };
  Actions['xd-go-chat'] = function () { goTab('chat'); };
  Actions['xd-go-ocr'] = function () { goTab('ocr'); };
  Actions['xd-chip'] = function (ds) {
    var ta = document.getElementById('xd-q');
    if (ta) ta.value = ds.q || '';
    sendChat(ds.q || '');
  };
  Actions['xd-send'] = function () { doSend(); };
  Actions['xd-new'] = function () {
    XD.msgs = []; XD.pending = null;
    var old = XD.sid; XD.sid = uid(); saveLocal();
    if (serverMode() && old) Net.req('ai/chat/clear', { method: 'POST', body: { sid: old } }).catch(function () {});
    rerender();
    toast('已开始新对话');
  };
  Actions['xd-pick-img'] = function () { var i = document.getElementById('xd-file'); if (i) i.click(); };
  Actions['xd-cam'] = function () { var i = document.getElementById('xd-cam-file'); if (i) i.click(); };
  Actions['xd-pending-clear'] = function () { XD.pending = null; rerender(); };
  Actions['xd-copy'] = function (ds) {
    var m = XD.msgs[+ds.i];
    if (!m) return;
    var t = m.text || '';
    if (m.card && m.card.type === 'solve') t += '\n' + (m.card.items || []).map(function (it) { return (it.expr || '') + ' = ' + (it.result || ''); }).join('\n');
    if (m.card && m.card.type === 'poem' && m.card.poem) t += '\n' + (m.card.poem.lines || []).join('\n');
    copyToClip(t, '已复制');
  };
  Actions['xd-speak'] = function (ds) {
    var m = XD.msgs[+ds.i];
    if (!m || !window.XDVoice) return;
    if (!XDVoice.ttsSupported()) { toast('当前浏览器不支持语音朗读'); return; }
    XDVoice.speak(m.text || '');
    toast('正在朗读');
  };
  Actions['xd-to-ocr'] = function (ds) {
    var m = XD.msgs[+ds.i];
    if (!m || !m.card || !m.card.analysis) return;
    var a = m.card.analysis;
    XD.ocr = {
      status: 'done', name: a.name || '对话中的图片', url: '', showBox: false,
      ocr: { text: a.ocrText || '', conf: (a.ocr && a.ocr.conf) || 0, lines: [], chars: (a.ocrText || '').length },
      stats: {}, analysis: a, editText: a.ocrText || '', note: '', offline: false
    };
    goTab('ocr');
  };
  Actions['xd-quiz-toggle'] = function () {
    var b = document.getElementById('xd-quiz-box');
    if (!b) return;
    b.classList.toggle('on');
    var btn = b.closest('.xd-card').querySelector('[data-act="xd-quiz-toggle"]');
    if (btn) btn.textContent = b.classList.contains('on') ? '隐藏答案' : '显示答案';
  };
  Actions['xd-voice'] = function () {
    if (!window.XDVoice) { toast('语音模块未加载'); return; }
    XD.voiceOpen = true;
    XDVoice.openPanel();
  };
  XDVoice_onInit();
  function XDVoice_onInit() {
    if (!window.XDVoice) return;
    XDVoice.onUtterance = function (text) {
      if (!serverMode() || !(window.Net && Net.req)) {
        var r = offlineReply(text, null);
        XDVoice.onReply(r.reply, r.suggestions || []);
        return;
      }
      Net.req('ai/chat', { method: 'POST', body: { sid: XD.sid, text: text } }).then(function (d) {
        if (d && d.ok) {
          pushMsg({ role: 'u', text: text, at: nowStr() });
          pushMsg({ role: 'a', text: d.reply || '', at: d.at || nowStr(), intent: d.intent, card: d.card || null,
            cites: d.cites || null, suggestions: d.suggestions || null, mode: d.mode || 'local' });
          saveLocal();
          if (window.App && App.route === 'ai' && window.AIUI && AIUI.tab === 'chat' && !XD.voiceOpen) App.render();
          XDVoice.onReply(d.reply || '', d.suggestions || []);
        } else {
          XDVoice.onError((d && d.error) || '小丹暂时没有回应');
        }
      }, function () { XDVoice.onError('连不上服务器，请检查网络'); });
    };
    XDVoice.onClose = function () {
      XD.voiceOpen = false;
      if (window.App && App.route === 'ai') App.render();
    };
  }
  /* 语音里也记录用户这句话（供后续上下文），语音消息发完同步刷新聊天记录 */
  /* ---------------- 图片识别 Actions ---------------- */
  Actions['xd-ocr-pick'] = function () { var i = document.getElementById('xd-ocr-file'); if (i) i.click(); };
  Actions['xd-ocr-cam'] = function () { var i = document.getElementById('xd-ocr-cam-file'); if (i) i.click(); };
  Actions['xd-ocr-demo'] = function (ds) {
    var n = String(ds.d || '1');
    var url = 'assets/demo/ocr-demo-' + (n === '2' ? 'notice' : 'worksheet') + '.png';
    fetch(url, { cache: 'force-cache' }).then(function (r) {
      if (!r.ok) throw new Error('示例图片不存在');
      return r.blob();
    }).then(function (blob) {
      var name = n === '2' ? '示例-学校通知.png' : '示例-数学试卷.png';
      var f = new File([blob], name, { type: blob.type || 'image/png' });
      runOcr(f, name);
    }, function (e) { toast('示例图片加载失败：' + (e.message || '')); });
  };
  Actions['xd-ocr-clear'] = function () { XD.ocr = { status: 'idle' }; rerender(); };
  Actions['xd-ocr-box'] = function () { XD.ocr.showBox = XD.ocr.showBox === false; rerender(); setTimeout(drawBoxes, 50); };
  Actions['xd-ocr-reanalyze'] = function () { reanalyze(); };
  Actions['xd-ocr-copy'] = function () {
    var ta = document.getElementById('xd-ocr-text');
    var t = ta ? ta.value : ((XD.ocr.ocr && XD.ocr.ocr.text) || '');
    copyToClip(t, '识别文字已复制');
  };
  Actions['xd-ocr-tochat'] = function (ds) {
    var o = XD.ocr;
    if (!o || o.status !== 'done') return;
    var ta = document.getElementById('xd-ocr-text');
    var text = ta ? ta.value : o.editText;
    var q = ds && ds.q ? ds.q : '';
    goTab('chat');
    setTimeout(function () {
      /* 把图片作为上下文带入对话（不带缩略图，用分析结果） */
      var analysis = o.analysis;
      if (analysis && text && (analysis.ocr || {}).clean !== text) {
        analysis = JSON.parse(JSON.stringify(analysis));
        analysis.ocr = analysis.ocr || {};
        analysis.ocr.clean = text;
        analysis.ocr.chars = text.length;
      }
      XD.pending = {
        name: o.name || '图片', thumb: '', url: '', status: 'done', stats: o.stats || {},
        ocr: { text: text || '', conf: (o.ocr && o.ocr.conf) || 0, lines: (o.ocr && o.ocr.lines) || [] },
        analysis: analysis || null
      };
      sendChat(q || '请总结这张图片');
    }, 80);
  };
  Actions['xd-ocr-ask'] = function (ds) { Actions['xd-ocr-tochat']({ q: ds.q || '' }); };
  Actions['xd-ocr-solve-tochat'] = function () { Actions['xd-ocr-tochat']({ q: '把这上面的题一步一步讲给我听' }); };
  Actions['xd-ocr-topost'] = function () {
    var o = XD.ocr;
    if (!o || o.status !== 'done') return;
    var ta = document.getElementById('xd-ocr-text');
    var text = ta ? ta.value : o.editText;
    copyToClip(text, '文字已复制');
    if (Actions['cm-new']) {
      try {
        Actions['cm-new']();
        setTimeout(function () {
          var a = o.analysis || {};
          var sc = a.scene || {};
          var title = document.getElementById('cm-f-title');
          var body = document.getElementById('cm-f-body');
          if (title && !title.value) title.value = '图片识别：' + (sc.label || '图片') + (a.subject && a.subject.key ? ' · ' + a.subject.label : '');
          if (body && !body.value) {
            body.value = '【图片识别文字】\n' + (text || '') + (a.summary ? '\n\n【智能分析】\n' + a.summary : '');
          }
          /* v25.1：把识别页上传的本机图片一起带进帖子（原图随帖上传，附件可展开看识别文字） */
          var _f = o.file || (window.XD && XD.ocr && XD.ocr.file) || null;
          if (_f && window.FA) {
            /* v25.3：走附件中心（支持多附件 / 大文件分片 / 类型识别），带入原图与已有 OCR 结果，不重复识别 */
            FA.add('post', [_f], { ocrText: text || '', ocrConf: (o.ocr && o.ocr.conf) || 0 });
          } else if (_f && window.CMOCR && CMOCR.setPending) {
            CMOCR.setPending(_f, o.name || _f.name || '图片', text || '', (o.ocr && o.ocr.conf) || 0);
          }
          if (window.toast) toast(_f ? '已带入本机图片与识别文字，可直接发布' : '已把识别文字填入发帖正文，可继续修改');
        }, 160);
      } catch (e) { toast('已复制文字，可手动粘贴到论坛发帖'); }
    } else toast('已复制识别文字，可到论坛发帖粘贴');
  };
  Actions['xd-hist-open'] = function (ds) { openHist(ds.id); };

  /* 发帖附件 OCR 的按钮 */
  Actions['cm-ocr-insert'] = function () {
    var box = document.getElementById('cm-ocr-text');
    var t = box ? box.value : cmOcr.text;
    if (!t || !t.trim()) { toast('没有可插入的文字'); return; }
    var body = document.getElementById('cm-f-body');
    if (body) {
      var cur = body.value || '';
      body.value = cmOcr.scope === 'inline' ? (cur ? cur.replace(/\s*$/, '\n') + '\n' + t : t) : ('【图片识别文字】\n' + t + '\n\n' + cur);
      try { body.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      toast('已插入正文');
    } else toast('已复制');
  };
  Actions['cm-ocr-copy'] = function () {
    var box = document.getElementById('cm-ocr-text');
    var t = box ? box.value : cmOcr.text;
    copyToClip(t, '已复制');
  };
  Actions['cm-ocr-drop'] = function () { cmOcr = { status: 'idle', text: '', conf: 0, name: '', scope: '', err: '' }; cmOcrRender(); };
  Actions['cm-ocr-retry'] = function () {
    var inp = document.getElementById('cm-f-file') || document.getElementById('cm-f-img');
    if (inp && inp.files && inp.files[0]) cmOcrPick(inp.files[0], cmOcr.scope || 'attach');
    else toast('请重新选择图片');
  };

  /* 供社区发帖提交时读取 OCR 文字 */
  window.CMOCR = {
    read: function () { return cmReadOcr(); },
    reset: function () { cmOcr = { status: 'idle', text: '', conf: 0, name: '', scope: '', err: '' }; cmPending = null; },
    html: function () { return cmOcrBoxHtml(); },
    state: cmOcr,
    pendingFile: function () { return cmPending && cmPending.file ? cmPending.file : null; },
    pendingName: function () { return cmPending ? (cmPending.name || '') : ''; },
    /* 把识别页的本机图片 + 已有识别结果直接带进发帖弹窗（不重复 OCR） */
    setPending: function (file, name, text, conf) {
      if (!file) return;
      cmPending = { file: file, name: name || file.name || '图片' };
      cmOcr = { status: 'done', text: text || '', conf: conf || 0, name: cmPending.name, scope: 'attach', err: '' };
      if (!String(cmOcr.text || '').trim()) { cmOcr.status = 'err'; cmOcr.err = '没有识别到文字，仍可随帖上传'; }
      cmOcrRender();
    }
  };

  /* ---------------- afterRender 钩子（由 app.js 调用） ---------------- */
  XD.afterRender = function () {
    bindOnce();
    if (!window.App || App.route !== 'ai') return;
    var tab = (window.AIUI && AIUI.tab) || 'chat';
    if (tab === 'chat') {
      var box = document.getElementById('xd-msgs');
      if (box) box.scrollTop = box.scrollHeight;
      var ta = document.getElementById('xd-q');
      if (ta && !XD._focused) { /* 不抢焦点，避免打断阅读 */ }
      if (window.XDVoice) { /* noop */ }
    } else if (tab === 'ocr') {
      if (XD.ocr && XD.ocr.status === 'done') setTimeout(drawBoxes, 40);
      if (!XD.histLoaded) { loadHist(); setTimeout(function () { if (App.route === 'ai' && AIUI.tab === 'ocr' && !XD.ocr.fromHist) { /* 历史异步到达后如仍在本页则刷新侧栏 */ } }, 600); }
    }
  };

  /* 供测试 / 调试 */
  XD._state = { get pending() { return XD.pending; }, get ocr() { return XD.ocr; } };
})();
