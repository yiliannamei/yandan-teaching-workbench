/* ==========================================================
   v27-ai.js · AI 大赛演示三件套
   ----------------------------------------------------------
   1) 全站悬浮「小丹」抽屉（当前页上下文 + engine 徽章 + 一键入教案/发帖）
   2) 「一拍即备课」三步向导（拍照 OCR → 讲评 → 审核入库）
   3) 「3 分钟导览」气泡（串联核心亮点）
   全部接口失败均静默降级为本地规则演示，不弹错误、不白屏。
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || !window.Actions || !window.App) return;
  window.Actions = window.Actions || {};
  var AI27 = window.AI27 = { engine: 'rules', last: null, context: '', step: 0, draft: null, log: [] };
  var failUntil = 0;

  function online(){ return !!(window.Net && Net.mode === 'server'); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function ic(n){ return window.icon ? window.icon(n) : ''; }
  function pageContext(){
    var nav = (typeof NAV !== 'undefined' ? NAV : (window.NAV || []));
    var name = nav.filter(function(n){ return n.r === App.route; })[0];
    var extra = '';
    try{
      var it = window.MH && MH.playing && MH.items.filter(function(x){ return x.id === MH.playing; })[0];
      if(it) extra = ' · 正在看《' + it.title + '》';
    }catch(e){}
    return (name ? name.t : App.route || '工作台') + extra;
  }
  function localAnswer(q){
    var t = String(q || '');
    if(/作业|批改|讲评/.test(t)) return '可以先用「一拍即备课」把错题拍成讲评提纲：①识别题目 ②生成分层练习 ③老师审核入库。涉及学生姓名请先打码。';
    if(/请假|放学|午餐|课后服务/.test(t)) return '这类校内日常问题建议以学校通知与班主任答复为准；点「发到 nhj」可请值班老师补充权威出处。';
    if(/影音|视频|字幕|播放/.test(t)) return '光影社区支持倍速、画中画、真实波形、VTT 字幕与断点续播；关掉弹窗后视频会在迷你播放器继续播放。';
    if(/学生|班级|活动|日历/.test(t)) return '学生频道汇总了脱敏活动日历、班级圈与公告；学生账号可订阅班级，教师发布前仍要审核。';
    return '我是小丹（离线演示）。连接学校服务器后，我会检索校内公开资料并标注出处；重要事项请以老师答复为准。';
  }
  function chat(q, done){
    if(!online() || Date.now() < failUntil){ setTimeout(function(){ done({ answer: localAnswer(q), engine: 'rules', cites: [] }); }, 160); return; }
    Net.req('ai/chat', { method: 'POST', body: { question: q, page: App.route, sid: 'v27-fab' } })
      .then(function(d){
        if(!d || !d.ok){ failUntil = Date.now() + 30000; done({ answer: localAnswer(q), engine: 'rules', cites: [] }); return; }
        AI27.engine = d.engine === 'llm' ? 'llm' : 'rules';
        done({ answer: d.answer || localAnswer(q), engine: AI27.engine, cites: d.cites || [] });
      }).catch(function(){ failUntil = Date.now() + 30000; done({ answer: localAnswer(q), engine: 'rules', cites: [] }); });
  }

  /* ---------- 1. 悬浮小丹抽屉 ---------- */
  function mountFab(){
    if(document.getElementById('xd-fab')) return;
    var b = document.createElement('button');
    b.id = 'xd-fab'; b.type = 'button'; b.className = 'xd-fab';
    b.setAttribute('aria-label', '打开 AI 助教小丹'); b.title = '问小丹';
    b.innerHTML = ic('bulb') + '<span>小丹</span>';
    b.addEventListener('click', function(){ Actions['xd-fab'](); });
    document.body.appendChild(b);
    var d = document.createElement('aside');
    d.id = 'xd-drawer'; d.className = 'xd-drawer'; d.setAttribute('aria-label', 'AI 助教小丹'); d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<div class="xd-drawer-h"><b>' + ic('bulb') + 'AI 助教 · 小丹</b>'
      + '<span class="xd-engine" id="xd-engine">规则引擎</span>'
      + '<button type="button" class="x" data-act="xd-fab-close" aria-label="关闭小丹">×</button></div>'
      + '<div class="xd-drawer-c" id="xd-body"></div>'
      + '<div class="xd-drawer-f"><textarea id="xd-fab-q" rows="2" maxlength="300" placeholder="问一句校内日常，或让我帮你备课…"></textarea>'
      + '<div class="xd-drawer-acts"><button type="button" class="btn sm primary" data-act="xd-fab-send">问小丹</button>'
      + '<button type="button" class="btn sm ghost" data-act="xd-fab-to-plan">入教案</button>'
      + '<button type="button" class="btn sm ghost" data-act="xd-fab-to-post">发到 nhj</button></div></div>';
    document.body.appendChild(d);
  }
  function paintDrawer(){
    var box = document.getElementById('xd-body'); if(!box) return;
    var eng = document.getElementById('xd-engine');
    if(eng) eng.textContent = AI27.engine === 'llm' ? '大模型' : '规则引擎';
    var log = AI27.log.slice(-6).map(function(x){
      return '<div class="xd-msg ' + (x.who === 'me' ? 'me' : '') + '"><b>' + (x.who === 'me' ? '我' : '小丹') + '</b><p>' + esc(x.text) + '</p>'
        + (x.cites && x.cites.length ? '<small>出处：' + esc(x.cites.slice(0, 2).join('、')) + '</small>' : '') + '</div>';
    }).join('');
    box.innerHTML = '<div class="xd-ctx">' + ic('eye') + '当前页面：' + esc(pageContext()) + '</div>'
      + (log || '<div class="xd-hello">你好，我是小丹。可以问我校内日常、备课、影音或学生频道的问题。</div>')
      + '<div class="xd-chips"><button type="button" class="ai-chip" data-act="xd-fab-sample" data-q="怎么把错题变成讲评课？">错题怎么讲评？</button>'
      + '<button type="button" class="ai-chip" data-act="xd-fab-sample" data-q="光影社区怎么续播？">影音怎么续播？</button>'
      + '<button type="button" class="ai-chip" data-act="route" data-route="aiprep">一拍即备课 →</button></div>';
    box.scrollTop = box.scrollHeight;
  }
  Actions['xd-fab'] = function(){
    mountFab(); paintDrawer();
    var d = document.getElementById('xd-drawer');
    d.classList.add('on'); d.setAttribute('aria-hidden', 'false');
    var q = document.getElementById('xd-fab-q'); if(q) setTimeout(function(){ q.focus(); }, 60);
  };
  Actions['xd-fab-close'] = function(){
    var d = document.getElementById('xd-drawer'); if(!d) return;
    d.classList.remove('on'); d.setAttribute('aria-hidden', 'true');
  };
  Actions['xd-fab-send'] = function(){
    var q = document.getElementById('xd-fab-q'); if(!q) return;
    var text = q.value.trim(); if(!text){ q.focus(); return; }
    q.value = ''; AI27.context = pageContext();
    AI27.log.push({ who: 'me', text: text }); paintDrawer();
    chat(text, function(r){
      AI27.last = r;
      AI27.log.push({ who: 'ai', text: r.answer, cites: r.cites }); paintDrawer();
    });
  };
  Actions['xd-fab-sample'] = function(ds){
    var q = document.getElementById('xd-fab-q'); if(q) q.value = ds.q || '';
    Actions['xd-fab-send']();
  };
  Actions['xd-fab-to-plan'] = function(){
    var text = AI27.last ? AI27.last.answer : '';
    try{ localStorage.setItem('v27_draft_plan', text); }catch(e){}
    Actions['xd-fab-close']();
    App.go('plan?from=xiaodan');
    if(window.toast) toast('小丹的回答已带入备课草稿');
  };
  Actions['xd-fab-to-post'] = function(){
    var text = AI27.last ? AI27.last.answer : '';
    try{ localStorage.setItem('v27_draft_post', text); }catch(e){}
    Actions['xd-fab-close']();
    App.go('community?from=xiaodan');
    if(window.toast) toast('已带到 nhj，发帖时可直接粘贴');
  };
  /* 让「一键入教案 / 发到 nhj」真正落到表单里 */
  function takeDraft(k){
    try{ var v = localStorage.getItem(k) || ''; if(v) localStorage.removeItem(k); return v; }catch(e){ return ''; }
  }
  function hookDraft(action, key, field){
    var orig = Actions[action];
    if(typeof orig !== 'function') return;
    Actions[action] = function(){
      var r = orig.apply(this, arguments);
      var txt = takeDraft(key);
      if(txt){
        setTimeout(function(){
          var el = document.querySelector('#mform [name="' + field + '"]');
          if(el){ el.value = (el.value ? el.value + '\n\n' : '') + txt; el.focus(); }
        }, 0);
      }
      return r;
    };
  }
  hookDraft('plan-add', 'v27_draft_plan', 'objectives');
  hookDraft('sf-new', 'v27_draft_post', 'body');

  /* ---------- 2. 一拍即备课三步向导 ---------- */
  var AP = AI27.draft = { step: 1, ocr: '', image: '', outline: '', review: '', edited: false, status: 'draft' };
  var DEMO = '3x+5=20\n解：3x=20-5=15，x=5\n改错：某同学写成 3x=20+5=25，x=25/3。';
  function stepBar(){
    var names = ['拍照识别', '生成讲评', '审核入库'];
    return '<div class="v27-steps" role="list">' + names.map(function(n, i){
      var k = i + 1;
      return '<div class="v27-step ' + (AP.step === k ? 'on' : (AP.step > k ? 'done' : '')) + '" role="listitem">'
        + '<span>' + k + '</span><b>' + n + '</b></div>';
    }).join('') + '</div>';
  }
  function stepBody(){
    if(AP.step === 1){
      return '<div class="v27-card"><h3>① 拍一张错题或通知</h3><p>支持拖入、粘贴（Ctrl+V）或点按钮选图；离线 OCR，图片不出校。没有素材可点「用示例演示」。</p>'
        + '<div class="v27-up" id="ap-drop" role="button" tabindex="0">' + ic('scan') + '<b>把图片拖到这里，或点我选择</b><small>JPG / PNG / WebP · 单张 ≤ 20MB</small></div>'
        + '<input type="file" id="ap-file" accept="image/*" hidden />'
        + '<div class="v27-btns"><button type="button" class="btn sm ghost" data-act="ap-demo">用示例演示（30 秒）</button>'
        + '<button type="button" class="btn sm primary" data-act="ap-ocr">开始识别</button></div>'
        + '<div class="v27-prog"><i id="ap-bar"></i><span id="ap-tip">等待图片…</span></div>'
        + (AP.ocr ? '<textarea id="ap-text" rows="6" class="v27-ta" aria-label="识别文字（可修改）">' + esc(AP.ocr) + '</textarea>' : '')
        + '</div>';
    }
    if(AP.step === 2){
      return '<div class="v27-card"><h3>② 生成讲评提纲</h3><p>只按识别到的文字生成：高频错因 → 讲评步骤 → 分层练习。可再次修改。</p>'
        + '<textarea id="ap-outline" rows="10" class="v27-ta" aria-label="讲评提纲">' + esc(AP.outline) + '</textarea>'
        + '<div class="v27-badges"><span class="v27-badge ai">AI 生成</span><span class="v27-badge">待老师修订</span></div>'
        + '<div class="v27-btns"><button type="button" class="btn ghost" data-act="ap-step" data-s="1">← 上一步</button>'
        + '<button type="button" class="btn primary" data-act="ap-gen">生成提纲</button>'
        + '<button type="button" class="btn" data-act="ap-step" data-s="3">下一步 →</button></div></div>';
    }
    return '<div class="v27-card"><h3>③ 老师审核入库</h3><p>逐字改完再终审。入库后带「AI 生成 / 老师修订」标识与审核留痕，学生只见脱敏内容。</p>'
      + '<textarea id="ap-review" rows="10" class="v27-ta" aria-label="终审内容">' + esc(AP.review || AP.outline) + '</textarea>'
      + '<label class="v27-chk"><input type="checkbox" id="ap-edited" ' + (AP.edited ? 'checked' : '') + ' /> 我做了修订</label>'
      + '<div class="v27-badges"><span class="v27-badge ai">AI 生成</span><span class="v27-badge" id="ap-edit-badge">' + (AP.edited ? '老师修订' : '原文采纳') + '</span></div>'
      + '<div class="v27-btns"><button type="button" class="btn ghost" data-act="ap-step" data-s="2">← 上一步</button>'
      + '<button type="button" class="btn primary" data-act="ap-approve">审核入库</button>'
      + '<button type="button" class="btn" data-act="route" data-route="resources">看资源库</button></div></div>';
  }
  Views.aiprep = function(){
    return '<div class="page-head"><div><h1 class="page-title">一拍即备课</h1>'
      + '<div class="page-sub">拍照 OCR → 错题讲评 → 审核入库 · 三步 30 秒可演示，数据不出校</div></div>'
      + '<div class="head-acts"><button type="button" class="btn sm ghost" data-act="tour-start">3 分钟导览</button>'
      + '<button type="button" class="btn sm ghost" data-act="route" data-route="ai">AI 助教小丹</button></div></div>'
      + stepBar() + stepBody()
      + '<div class="v27-note">' + ic('shield') + ' 所有识别与生成只依据你提供的图片文字；学生姓名、成绩与照片外发前请打码。终审由老师完成，AI 不能替代老师。</div>';
  };
  Actions['ap-step'] = function(ds){
    AP.step = Math.max(1, Math.min(3, Number(ds.s) || 1));
    if(AP.step === 2 && AP.outline) AP.outline = AP.outline;
    if(AP.step === 3 && !AP.review) AP.review = AP.outline;
    App.render();
  };
  Actions['ap-demo'] = function(){
    AP.ocr = DEMO; AP.image = '示例图片';
    App.render();
    if(window.toast) toast('已填入示例错题，点「生成讲评」继续');
  };
  function makeOutline(text){
    var lines = String(text || '').split('\n').filter(function(x){ return x.trim(); });
    var topic = lines[0] || '这道错题';
    return '讲评主题：' + topic + '\n\n一、错因定位（2 分钟）\n'
      + '· 让学生先说清题目问什么，再说出自己第一步做了什么。\n'
      + '· 高频错误：符号看错、等量关系没写、跳步。\n\n'
      + '二、讲评步骤（8 分钟）\n1. 还原题目条件，圈关键词。\n2. 板书正确解法，逐步写出依据。\n3. 对照错误解法，指出第一个分叉点。\n\n'
      + '三、分层练习（10 分钟）\n· 基础：同类型 2 题，要求写出每一步。\n· 提高：变式 2 题，改变一个条件。\n· 拓展：自己编一道同类题并说明易错点。\n\n'
      + '四、收尾（2 分钟）\n· 一句话总结：这一步为什么不能跳。';
  }
  Actions['ap-ocr'] = function(){
    var ta = document.getElementById('ap-text');
    if(!ta || !ta.value.trim()){
      var file = document.getElementById('ap-file');
      if(file && file.files && file.files[0] && window.XDOcr && XDOcr.full){
        var bar = document.getElementById('ap-bar'), tip = document.getElementById('ap-tip');
        XDOcr.full(file.files[0], function(p){
          if(bar) bar.style.width = Math.round((p.p || 0) * 100) + '%';
          if(tip) tip.textContent = p.stage || '识别中…';
        }, { skipAnalyze: true }).then(function(r){
          AP.ocr = (r && r.ocr && r.ocr.text) || ''; AP.image = file.files[0].name;
          App.render();
        }).catch(function(){ if(window.toast) toast('识别失败，请换一张更清晰的图片'); });
      }else if(window.toast) toast('请先选图，或点「用示例演示」');
      return;
    }
    AP.ocr = ta.value.trim(); AP.step = 2; App.render();
  };
  Actions['ap-gen'] = function(){
    var ta = document.getElementById('ap-outline');
    var src = ta && ta.value.trim() ? ta.value.trim() : AP.ocr;
    if(!src){ if(window.toast) toast('请先完成识别'); return; }
    AP.outline = makeOutline(src);
    if(online()){
      Net.req('ai/chat', { method: 'POST', body: { question: '把下面错题整理成讲评提纲：' + src.slice(0, 500), page: 'aiprep' } })
        .then(function(d){
          if(d && d.ok && d.answer && d.answer.length > 30) AP.outline = d.answer;
          AI27.engine = (d && d.engine === 'llm') ? 'llm' : 'rules';
          App.render();
        }).catch(function(){ App.render(); });
    }else App.render();
  };
  Actions['ap-approve'] = function(){
    var ta = document.getElementById('ap-review');
    AP.review = ta ? ta.value.trim() : (AP.outline || '');
    var cb = document.getElementById('ap-edited');
    AP.edited = !!(cb && cb.checked);
    if(AP.review.length < 10){ if(window.toast) toast('讲评内容太短，请补充后再入库'); return; }
    var rec = {
      id: 'ap_' + Date.now(), title: (AP.ocr || '').split('\n')[0].slice(0, 40) || '一拍即备课讲评',
      subject: '数学', grade: '小学', body: AP.review, source: 'AI生成',
      edited: AP.edited, status: 'approved', by: (Net.me && Net.me.name) || '本机教师',
      at: new Date().toISOString(), review: { by: (Net.me && Net.me.name) || '本机教师', at: new Date().toISOString(), edited: AP.edited }
    };
    Store.add('resources', rec);
    if(online()){
      Net.req('kv', { method: 'POST', body: { ns: 'resources', k: rec.id, v: rec } }).catch(function(){});
    }
    AP.status = 'approved';
    if(window.toast) toast('已审核入库（' + (AP.edited ? '老师修订' : '原文采纳') + '），可在资源库查看');
    App.go('resources?from=aiprep');
  };
  /* 拖入 / 粘贴图片 */
  setTimeout(function(){
    var drop = document.getElementById('ap-drop'), file = document.getElementById('ap-file');
    if(drop && file){
      drop.addEventListener('click', function(){ file.click(); });
      drop.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); file.click(); } });
      drop.addEventListener('dragover', function(e){ e.preventDefault(); drop.classList.add('on'); });
      drop.addEventListener('dragleave', function(){ drop.classList.remove('on'); });
      drop.addEventListener('drop', function(e){ e.preventDefault(); drop.classList.remove('on'); if(e.dataTransfer.files[0]){ file.files = e.dataTransfer.files; } });
    }
    document.addEventListener('paste', function(e){
      if(App.route !== 'aiprep') return;
      var items = e.clipboardData && e.clipboardData.items;
      if(!items) return;
      for(var i = 0; i < items.length; i++){
        if(items[i].type && items[i].type.indexOf('image/') === 0){
          var f = items[i].getAsFile(); if(f){ AP.ocr = '[已粘贴图片]'; if(window.toast) toast('图片已粘贴，点「开始识别」'); App.render(); }
          break;
        }
      }
    });
  }, 100);

  /* ---------- 3. 3 分钟导览 ---------- */
  var TOUR = [
    { r: 'overview', t: '今日校园', d: '一屏看见课表、待批作业、待开实验和四个一键入口：备课、发通知、传资源、发起教研。' },
    { r: 'ai', t: 'AI 助教小丹', d: '右下角常驻抽屉，自动带当前页面上下文；回答显示规则/大模型引擎徽章，可一键入教案或发帖。' },
    { r: 'aiprep', t: '一拍即备课', d: '拍错题 → 离线 OCR → 讲评提纲 → 老师审核入库，三步走完，30 秒可现场演示。' },
    { r: 'mediahub', t: '光影社区', d: '真波形、VTT 字幕、5 秒一次进度上报、关弹窗视频继续播，还有课次时间点批注与播放统计。' },
    { r: 'studentzone', t: '学生频道', d: '脱敏活动日历、班级圈与公告，学生可订阅班级；德育活动对学生只读开放。' },
    { r: 'evidence', t: '使用证据', d: '效果看板与四本账用真实数据说话；AI 评测看板展示命中率、引用率与幻觉率。' }
  ];
  function paintTour(){
    var old = document.getElementById('v27-tour'); if(old) old.remove();
    if(AI27.tourStep < 0 || AI27.tourStep >= TOUR.length) return;
    var s = TOUR[AI27.tourStep], d = document.createElement('div');
    d.id = 'v27-tour'; d.className = 'v27-tour'; d.setAttribute('role', 'dialog');
    d.setAttribute('aria-label', '3 分钟导览');
    d.innerHTML = '<div class="v27-tour-h"><b>' + ic('star') + '3 分钟导览</b><span>' + (AI27.tourStep + 1) + ' / ' + TOUR.length + '</span>'
      + '<button type="button" class="x" data-act="tour-end" aria-label="结束导览">×</button></div>'
      + '<div class="v27-tour-c"><h3>' + esc(s.t) + '</h3><p>' + esc(s.d) + '</p>'
      + '<button type="button" class="btn xs ghost" data-act="route" data-route="' + s.r + '">打开这一页 →</button></div>'
      + '<div class="v27-tour-f"><button type="button" class="btn xs ghost" data-act="tour-prev"' + (AI27.tourStep === 0 ? ' disabled' : '') + '>上一步</button>'
      + '<button type="button" class="btn xs primary" data-act="tour-next">' + (AI27.tourStep === TOUR.length - 1 ? '完成' : '下一步') + '</button></div>';
    document.body.appendChild(d);
  }
  Actions['tour-start'] = function(){ AI27.tourStep = 0; paintTour(); };
  Actions['tour-next'] = function(){ AI27.tourStep++; if(AI27.tourStep >= TOUR.length){ Actions['tour-end'](); return; } paintTour(); };
  Actions['tour-prev'] = function(){ AI27.tourStep = Math.max(0, AI27.tourStep - 1); paintTour(); };
  Actions['tour-end'] = function(){ AI27.tourStep = -1; var t = document.getElementById('v27-tour'); if(t) t.remove(); };

  /* 访客导览页加入「3 分钟导览」触发器 */
  if(window.Views && Views.visitorguide){
    var _vg = Views.visitorguide;
    Views.visitorguide = function(){
      var html = _vg.apply(this, arguments);
      var btn = '<div class="v27-tour-entry"><b>' + ic('star') + '第一次来？3 分钟看懂教学工作台</b>'
        + '<span>六站式导览：今日校园 → 小丹 → 一拍即备课 → 光影 → 学生频道 → 使用证据</span>'
        + '<button type="button" class="btn sm primary" data-act="tour-start">开始导览</button></div>';
      return typeof html === 'string' ? btn + html : html;
    };
  }

  /* 启动时挂载悬浮按钮 */
  setTimeout(mountFab, 0);
})();
