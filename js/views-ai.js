/* ==========================================================
   views-ai.js · v18.0 AI 助教「小丹」+ 效果看板
   ----------------------------------------------------------
     Views.ai       #/ai   AI 助教：提问 / 已公开问答 / 教师审核台 / 效果统计
     Views.impact   #/impact 效果看板：一条主线故事 + 前后对比 + 真实使用数据
   数据来自服务端 /api/ai/*（检索增强 + 出处引用 + 人工审核 + 留痕）；
   单文件离线版内置少量示例问答，保证离线也能演示。
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || typeof Views === 'undefined') return;

  var ICO = function(i){ return (window.icon ? icon(i) : ''); };
  var AI = window.AIUI || (window.AIUI = {
    tab: 'chat', cfg: null, list: [], all: null, stats: null, loaded: false, loading: null,
    err: '', last: null, preview: null, localLast: null, openId: ''
  });
  var IM = window.IMPACT || (window.IMPACT = { stats: null, forum: null, ping: null, loading: null, loaded: false });

  function serverMode(){ return !!(window.Net && Net.mode === 'server'); }
  function me(){ return serverMode() && window.Net ? Net.me : null; }
  function esc2(s){ return (window.esc ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s)); }
  function ago(s){
    if(!s) return '';
    var t = new Date(s).getTime();
    if(isNaN(t)) return String(s).slice(0, 16);
    var d = Date.now() - t;
    if(d < 0) return '刚刚';
    if(d < 60000) return '刚刚';
    if(d < 3600000) return Math.floor(d / 60000) + ' 分钟前';
    if(d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
    if(d < 86400000 * 30) return Math.floor(d / 86400000) + ' 天前';
    return String(s).slice(0, 10);
  }
  function hero(kicker, title, sub, acts, side){
    return '<section class="idn-hero">'
      + '<div class="idn-hero-main">'
      +   '<div class="idn-kicker">' + ICO('star') + esc2(kicker) + '</div>'
      +   '<h1>' + esc2(title) + '</h1>'
      +   '<p>' + sub + '</p>'
      +   (acts ? '<div class="idn-hero-acts">' + acts + '</div>' : '')
      + '</div>'
      + (side ? '<div class="idn-hero-side">' + side + '</div>' : '')
      + '</section>';
  }
  function emptyBox(ico, title, tip){
    return '<div class="card gov-empty">' + ICO(ico) + '<b>' + esc2(title) + '</b><span>' + esc2(tip) + '</span></div>';
  }
  function skel(text){
    return '<div class="idn-page ai-page"><div class="idn-hero idn-hero-sk"><div class="idn-hero-main"><div class="idn-kicker">' + ICO('star') + 'YANDAN · AI 助教</div><h1>' + esc2(text) + '</h1><p>正在连接校内知识库…</p></div></div>'
      + '<div class="idn-grid">' + [1, 2, 3].map(function(){ return '<div class="card idn-skel"></div>'; }).join('') + '</div></div>';
  }
  function statusMeta(st){
    var map = {
      published: ['已发布', 'ok', '老师已审核，公开可见'],
      pending: ['待审核', 'warn', '等待老师审核后公开'],
      escalated: ['已转人工', 'rose', '已转交老师人工答复'],
      rejected: ['已驳回', 'muted', '未通过审核']
    };
    return map[st] || ['待审核', 'warn', ''];
  }
  function tag(txt, tone){ return '<span class="gov-tag ' + tone + '">' + esc2(txt) + '</span>'; }

  /* ---------------- 数据加载 ---------------- */
  function loadAll(force){
    if(!serverMode()) return Promise.resolve();
    if(AI.loading) return AI.loading;
    if(AI.loaded && !force) return Promise.resolve();
    AI.loading = Promise.all([
      Net.req('ai/config'),
      Net.req('ai/qas?status=published&demo=1&limit=80'),
      Net.req('ai/stats')
    ]).then(function(res){
      var c = res[0], l = res[1], s = res[2];
      /* 网络失败 / 5xx / 404 一律按「暂时连不上」处理，进入自动重连（不再直接甩错误页） */
      var down = [c, l, s].some(function(x){
        return !x || x.__status === 0 || x.__status >= 500 || x.__status === 404;
      });
      if(down) throw new Error('network');
      if(c && c.ok){ AI.cfg = c; AI.cfgErr = ''; } else { AI.cfgErr = (c && c.error) || 'AI 助教配置读取失败'; }
      if(l && l.ok) AI.list = l.list || [];
      if(s && s.ok) AI.stats = s;
      AI.loaded = true; AI.err = '';
      if(AI.timer){ clearTimeout(AI.timer); AI.timer = null; }
      if(AI.cfg && AI.cfg.canReview){
        return Net.req('ai/qas?status=all&demo=1&limit=100').then(function(r){
          if(r && r.ok){ AI.all = r.list || []; } else { AI.all = []; }
        }, function(){ AI.all = []; });
      }
      AI.all = null;
    }).then(function(){
      AI.loading = null;
      if(window.App && /^(ai|impact)$/.test(App.route)) App.render();
    }, function(){
      AI.loading = null; AI.err = '连不上服务器，请稍后再试';
      scheduleRetry();
      if(window.App && /^(ai|impact)$/.test(App.route)) App.render();
    });
    return AI.loading;
  }
  /* 连不上时每 5 秒自动重连一次；恢复后自动刷新页面 */
  function scheduleRetry(){
    if(!serverMode()) return;
    if(AI.timer) clearTimeout(AI.timer);
    AI.timer = setTimeout(function(){
      AI.timer = null;
      if(serverMode() && (!AI.loaded || AI.err)){ AI.loading = null; loadAll(true); }
    }, 5000);
  }
  function ensureAI(){ if(serverMode() && !AI.loaded && !AI.loading) loadAll(); }

  function loadImpact(force){
    if(!serverMode()) return Promise.resolve();
    if(IM.loading) return IM.loading;
    if(IM.loaded && !force) return Promise.resolve();
    IM.loading = Promise.all([
      Net.req('ai/stats'), Net.req('forum/stats'), Net.req('ping')
    ]).then(function(res){
      if(res[0] && res[0].ok) IM.stats = res[0];
      if(res[1] && res[1].ok) IM.forum = res[1];
      if(res[2] && res[2].ok) IM.ping = res[2];
      IM.loaded = true; IM.loading = null;
      if(window.App && App.route === 'impact') App.render();
    }, function(){ IM.loading = null; IM.loaded = true; if(window.App && App.route === 'impact') App.render(); });
    return IM.loading;
  }

  /* ---------------- 离线演示版内置知识 ---------------- */
  var LOCAL_FAQ = [
    { q: '孩子生病或有事要请假，怎么办理？', tag: '请假 发烧 生病 病假 不来 缺勤', a: '家长当天早晨在上课前通过班主任电话或班级群提出请假，说明原因与预计返校时间；班主任登记后，返校时补交假条。连续请假 3 天以上，班主任会电话回访了解情况。' },
    { q: '上下学接送有什么要求？', tag: '接送 放学 接孩子 进校 门口 代接', a: '学校实行错峰放学，家长在校门外指定接送区等候，不进入教学楼；一、二年级由老师带队交接。委托他人接送需提前告知班主任并核对姓名。' },
    { q: '每天作业多不多？周四为什么没有书面作业？', tag: '作业 写作业 双减 周四 练习 太多', a: '学校落实「双减」：一、二年级不布置书面家庭作业，三至六年级书面作业平均完成时间不超过 60 分钟。每周四为「无书面实践日」，改为阅读、观察等实践任务。' },
    { q: '课后服务到几点？有哪些内容？', tag: '课后服务 延时 晚自习 兴趣班 放学后 社团', a: '课后服务自愿参加：小学部 1–2 年级至 16:30，3–6 年级至 17:00，初中部有自愿参加的晚自习。内容以作业辅导、社团活动和体育锻炼为主，不讲授新课。' },
    { q: '学生在校午餐和午休怎么安排？', tag: '午餐 午饭 食堂 吃饭 午休 餐费', a: '在校午餐自愿报名，按班级统一就餐，班主任与生活老师陪餐；餐费按学期据实收取并公示。有食物过敏或特殊饮食需求请提前书面告知班主任。' },
    { q: 'AI 助教的回答一定对吗？能替代老师吗？', tag: 'ai 小丹 助教 人工智能 替代 老师 审核', a: 'AI 助教只根据校内公开资料整理答案，每条回答都标注出处并由老师审核后才公开；它不能替代老师，也不处理涉及学生隐私、成绩与心理的问题，这类问题会直接转人工。' }
  ];
  function localAnswer(q){
    var best = null, sc = 0;
    LOCAL_FAQ.forEach(function(f){
      var s = 0;
      f.tag.split(' ').forEach(function(k){ if(k && q.indexOf(k) > -1) s++; });
      if(s > sc){ sc = s; best = f; }
    });
    if(best) return { q: q, answer: best.a, cites: [{ typeLabel: '离线示例知识', title: best.q, snippet: '', hash: '' }], status: 'local', escalated: false, mode: 'local', model: '离线演示规则' };
    return { q: q, answer: '离线演示版内置知识有限，没有找到相关条目。在服务器模式下，小丹会检索校内通知、常见问题和教研话题，并由老师审核后公开；拿不准的问题会转人工。', cites: [], status: 'local', escalated: true, mode: 'local', model: '离线演示规则' };
  }

  /* ---------------- 片段渲染 ---------------- */
  function citesHtml(cites){
    if(!cites || !cites.length) return '';
    return '<ul class="ai-cites">' + cites.map(function(c, i){
      var t = '<b>' + esc2(c.title || '') + '</b><span>' + esc2(c.typeLabel || '校内资料') + (c.snippet ? ' · ' + esc2(String(c.snippet).slice(0, 78)) : '') + '</span>';
      return '<li class="ai-cite">'
        + '<i>' + (i + 1) + '</i>'
        + (c.hash ? '<a href="' + esc2(c.hash) + '">' + t + '</a>' : '<div>' + t + '</div>')
        + '</li>';
    }).join('') + '</ul>';
  }
  function aiStamp(qa){
    var st = statusMeta(qa.status);
    var out = '<span class="ai-badge">' + ICO('star') + 'AI 生成</span>';
    if(qa.escalated) out += '<span class="ai-pill rose">' + (qa.sensitive ? '涉及安全 · 已转人工' : '已转人工') + '</span>';
    if(qa.sample) out += '<span class="ai-pill demo">示例</span>';
    if(qa.status && qa.status !== 'local') out += '<span class="ai-pill ' + st[1] + '">' + st[0] + '</span>';
    if(qa.edited) out += '<span class="ai-pill">老师修订</span>';
    return out;
  }
  function answerBody(txt){
    return String(txt || '').split(/\n+/).filter(function(x){ return x.trim(); }).map(function(p){
      return '<p>' + esc2(p) + '</p>';
    }).join('');
  }
  function ansCard(qa, opts){
    opts = opts || {};
    var canFb = !!(me() && !qa.sample && qa.status === 'published');
    var fb = '';
    if(canFb){
      fb = '<div class="ai-fb">这条回答对你有帮助吗？'
        + '<button type="button" class="btn xs ghost" data-act="ai-feedback" data-id="' + esc2(qa.id) + '" data-v="1">有帮助 ' + (qa.good ? '(' + qa.good + ')' : '') + '</button>'
        + '<button type="button" class="btn xs ghost" data-act="ai-feedback" data-id="' + esc2(qa.id) + '" data-v="0">没帮助 ' + (qa.bad ? '(' + qa.bad + ')' : '') + '</button></div>';
    } else if(qa.good || qa.bad){
      fb = '<div class="ai-fb"><span>家长反馈：有帮助 ' + (qa.good || 0) + ' · 没帮助 ' + (qa.bad || 0) + '</span></div>';
    }
    var rev = qa.review
      ? '<div class="ai-revline">' + ICO('shield') + '由 <b>' + esc2(qa.review.by || '老师') + '</b> 审核' + (qa.review.note ? ' · ' + esc2(qa.review.note) : '') + ' · ' + esc2(String(qa.review.at || '').replace('T', ' ').slice(0, 16)) + '</div>'
      : '';
    return '<article class="card ai-ans' + (qa.escalated ? ' is-esc' : '') + '">'
      + '<div class="ai-ans-h">' + aiStamp(qa) + (qa.at ? '<span class="ai-at">' + ago(qa.at) + '</span>' : '') + '</div>'
      + '<div class="ai-ans-q"><span>' + esc2(qa.asLabel || '家长') + '</span>' + esc2(qa.q || '') + '</div>'
      + '<div class="ai-ans-body' + (qa.escalated ? ' is-esc' : '') + '">' + answerBody(qa.answer) + '</div>'
      + (citesHtml(qa.cites) || '')
      + (qa.mode ? '<div class="ai-meta">'
          + '<span>' + (qa.mode === 'online' ? '在线模型：' + esc2(qa.model || '') : '本地检索增强（数据不出校）') + '</span>'
          + (qa.ms ? '<span>响应 ' + qa.ms + ' ms</span>' : '')
          + (qa.confidence ? '<span>匹配置信度 ' + Math.round(qa.confidence * 100) + '%</span>' : '')
          + '</div>' : '')
      + rev
      + fb
      + ((opts.owner && qa.id) ? '<div class="ai-fb">'
          + '<button type="button" class="btn xs ghost" data-act="ai-escalate" data-id="' + esc2(qa.id) + '">' + ICO('users') + '转人工（请老师确认）</button>'
          + (opts.publishNote ? '<span class="ai-tip">' + esc2(opts.publishNote) + '</span>' : '') + '</div>' : '')
      + '</article>';
  }

  function tabsBar(){
    var cfg = AI.cfg || {};
    var tabs = [['chat', '和小丹对话', 'msg'], ['ocr', '图片识别', 'scan'], ['ask', '问小丹（先审后发）', 'bulb'], ['published', '已公开问答', 'msg'], ['stats', '效果统计', 'chart']];
    if(AI.cfg && AI.cfg.canReview){
      var n = 0;
      if(AI.all) n = AI.all.filter(function(x){ return x.status === 'pending' || x.status === 'escalated'; }).length;
      tabs.splice(4, 0, ['review', '教师审核台', 'shield', n]);
    }
    if(tabs.map(function(t){ return t[0]; }).indexOf(AI.tab) < 0) AI.tab = 'chat';
    return '<div class="gov-tabs ai-tabs" role="tablist">' + tabs.map(function(t){
      return '<button type="button" role="tab" aria-selected="' + (AI.tab === t[0]) + '" class="gov-tab' + (AI.tab === t[0] ? ' on' : '') + '" data-act="ai-tab" data-tab="' + t[0] + '">' + t[1]
        + (t[3] ? '<i>' + t[3] + '</i>' : '') + '</button>';
    }).join('') + '</div>';
  }

  /* ---------------- 各标签页 ---------------- */
  function askPanel(){
    var cfg = AI.cfg || {};
    var m = me();
    var welcome = cfg.welcome || '有关于学校日常的问题，可以先问小丹；每条回答都会标注校内出处，并由老师审核后公开。';
    var isStaff = !!(m && (m.role === 'teacher' || m.role === 'admin'));
    var picker = isStaff
      ? '<span class="ai-as-fix">' + ICO('doc') + '当前身份：教师（回答同样进入审核台）</span>'
      : '<select id="ai-as" class="ai-sel" aria-label="提问身份"><option value="parent">我是家长</option><option value="student">我是学生</option></select>';
    var askCard = '<section class="card ai-ask-card">'
      + '<div class="ai-ask-h"><span class="ai-badge">' + ICO('star') + 'AI 生成 · 标注出处 · 教师审核</span>'
      + '<span class="ai-pill ok">' + ICO('shield') + '数据不出校</span></div>'
      + '<label class="ai-lb" for="ai-q">把问题说清楚一点，小丹会去校内通知、常见问题、教研话题和作息表里找依据</label>'
      + '<textarea id="ai-q" class="ai-ta" maxlength="300" rows="3" placeholder="例如：孩子发烧要请假，需要怎么和老师说？">' + esc2(AI.prefill || '') + '</textarea>'
      + '<div class="ai-ask-row">'
      +   picker
      +   '<button type="button" class="btn primary" id="ai-ask-btn" data-act="ai-ask">' + ICO('bulb') + '问小丹</button>'
      +   (m ? '' : '<button type="button" class="btn ghost sm" data-act="net-login">登录（可选）</button>')
      + '</div>'
      + (m ? '' : '<div class="ai-tip" style="margin-top:8px">' + ICO('users') + '未登录也能直接试问（每分钟 5 次，记录标记为「访客」）；登录后可转人工、反馈，提问会记到你名下。</div>')
      + '<div class="ai-samples"><span>试试这样问：</span>' + (cfg.samples || []).map(function(s){
          return '<button type="button" class="ai-chip" data-act="ai-sample" data-q="' + esc2(s) + '">' + esc2(s) + '</button>';
        }).join('') + '</div>'
      + '<div class="ai-rule">' + ICO('shield') + '<span>涉及学生隐私、成绩、健康与安全的问题，小丹不会自动回答，会直接转交老师；每条回答先进入教师审核台，审核通过后才公开。</span></div>'
      + '</section>';

    var side = '<aside class="ai-side">'
      + '<div class="card ai-steps"><h4>' + ICO('loop') + '小丹怎么回答</h4>'
      +   '<ol>'
      +     '<li><b>你提问</b><span>家长 / 学生 / 老师都能问，每分钟最多 12 次</span></li>'
      +     '<li><b>查校内资料</b><span>通知、常见问题、教研话题、作息表，共 ' + ((cfg.kb && cfg.kb.total) || 0) + ' 条</span></li>'
      +     '<li><b>带出处作答</b><span>只引用资料原文，找不到就说不知道并转人工</span></li>'
      +     '<li><b>老师审核公开</b><span>可修改、驳回或转人工，动作写入治理日志</span></li>'
      +   '</ol></div>'
      + '<div class="card ai-steps"><h4>' + ICO('shield') + '数据与模型</h4>'
      +   '<div class="ai-kv"><span>运行模式</span><b>' + (cfg.external && cfg.external.enabled ? '外部模型（管理员已开启）' : '本地检索增强 · 数据不出校') + '</b></div>'
      +   '<div class="ai-kv"><span>当前模型</span><b>' + esc2(cfg.external ? cfg.external.model : '本地检索增强（离线可用）') + '</b></div>'
      +   '<div class="ai-kv"><span>外部接口</span><b>' + (cfg.external && cfg.external.configured ? '已配置环境变量' : '未配置（无需配置即可用）') + '</b></div>'
      +   '<div class="ai-kv"><span>人工审核</span><b>' + (cfg.reviewRequired ? '强制开启' : '—') + '</b></div>'
      +   '<p class="ai-note">' + esc2(cfg.dataPolicy || '') + '</p></div>'
      + '</aside>';

    var guideStrip = '<div class="ai-guide-strip">' + ICO('bulb')
      + '<div><b>第一次用？三步搞定</b><span>① 写下问题或点示例　② 读带「出处」的回答　③ 老师审核后公开</span></div>'
      + '<button type="button" class="btn ghost sm" data-act="ai-guide">' + ICO('doc') + ' 查看使用说明</button></div>';

    var last = '';
    if(AI.localLast){
      last = '<div class="ai-last"><div class="ai-sec-h">' + ICO('bulb') + '小丹的回答（离线演示）</div>'
        + ansCard(AI.localLast, { owner: false }) + '</div>';
    } else if(AI.last){
      last = '<div class="ai-last"><div class="ai-sec-h">' + ICO('bulb') + '刚刚的回答' + (AI.last.status === 'pending' ? '<i>待老师审核</i>' : '') + '</div>'
        + ansCard(AI.last, { owner: true, publishNote: AI.last.publishNote || '' }) + '</div>';
    }

    AI.prefill = '';
    return '<div class="ai-ask-grid">' + '<div>' + guideStrip + last + askCard + '</div>' + side + '</div>';
  }

  function publishedList(){
    var src = (AI.all && AI.all.length ? AI.all.filter(function(x){ return x.status === 'published'; }) : AI.list) || [];
    if(!src.length){
      return emptyBox('msg', '还没有公开的问答', '先在「问小丹」提一个问题，老师审核通过后就会出现在这里。');
    }
    return '<div class="ai-sec-h">' + ICO('msg') + '已公开问答 <i>' + src.filter(function(x){ return !x.sample; }).length + ' 条真实</i></div>'
      + '<div class="ai-qa-list">' + src.map(function(qa){
          var st = statusMeta(qa.status);
          return '<article class="card ai-qa' + (qa.sample ? ' is-demo' : '') + '">'
            + '<div class="ai-ans-h">' + aiStamp(qa)
            + '<span class="ai-at">' + ago(qa.at) + ' · ' + esc2(qa.asLabel || '家长') + ' ' + esc2(qa.asker || '') + '</span></div>'
            + '<h3 class="ai-qa-q">' + esc2(qa.q) + '</h3>'
            + '<div class="ai-ans-body">' + answerBody(qa.answer) + '</div>'
            + citesHtml(qa.cites)
            + '<div class="ai-qa-f">'
            +   (qa.review ? '<span>' + ICO('shield') + '审核：' + esc2(qa.review.by || '老师') + (qa.review.edited ? '（已修订）' : '') + '</span>' : '')
            +   ((qa.good || qa.bad) ? '<span>反馈：有帮助 ' + (qa.good || 0) + ' · 没帮助 ' + (qa.bad || 0) + '</span>' : '')
            +   (me() && !qa.sample ? '<button type="button" class="btn xs ghost" data-act="ai-escalate" data-id="' + esc2(qa.id) + '">转人工确认</button>' : '')
            + '</div></article>';
        }).join('') + '</div>';
  }

  function reviewPanel(){
    if(!AI.cfg || !AI.cfg.canReview){
      return emptyBox('shield', '仅教师与管理员可进入审核台', '请用教师或管理员账号登录。');
    }
    if(!AI.all){
      return '<div class="card idn-skel"></div>';
    }
    var pending = AI.all.filter(function(x){ return x.status === 'pending'; });
    var esc = AI.all.filter(function(x){ return x.status === 'escalated'; });
    var done = AI.all.filter(function(x){ return x.status === 'published' || x.status === 'rejected'; }).slice(0, 10);

    function revCard(qa){
      return '<article class="card ai-rev' + (qa.escalated ? ' is-esc' : '') + '">'
        + '<div class="ai-ans-h">' + aiStamp(qa)
        + '<span class="ai-at">' + esc2(qa.asLabel || '家长') + ' ' + esc2(qa.asker || '') + ' · ' + ago(qa.at) + '</span></div>'
        + '<h3 class="ai-qa-q">' + esc2(qa.q) + '</h3>'
        + (citesHtml(qa.cites) || '<div class="ai-tip">未命中知识库，无出处引用（已转人工）</div>')
        + '<label class="ai-lb">回答内容（可直接修改后发布，改动会标记「老师修订」）</label>'
        + '<textarea class="ai-ta ai-edit" data-ai-edit="' + esc2(qa.id) + '" rows="4">' + esc2(qa.answer || '') + '</textarea>'
        + '<input class="ai-note" data-ai-note="' + esc2(qa.id) + '" maxlength="120" placeholder="审核备注（可选，会显示在治理日志里）" />'
        + '<div class="ai-ops">'
        +   '<button type="button" class="btn sm primary" data-act="ai-review" data-id="' + esc2(qa.id) + '" data-op="publish">' + ICO('check') + '审核发布</button>'
        +   '<button type="button" class="btn sm ghost" data-act="ai-review" data-id="' + esc2(qa.id) + '" data-op="escalate">' + ICO('users') + '转人工</button>'
        +   '<button type="button" class="btn sm ghost" data-act="ai-review" data-id="' + esc2(qa.id) + '" data-op="reject">驳回</button>'
        +   '<span class="ai-tip">置信度 ' + Math.round((qa.confidence || 0) * 100) + '% · ' + (qa.mode === 'online' ? '在线模型' : '本地检索') + (qa.ms ? ' · ' + qa.ms + 'ms' : '') + '</span>'
        + '</div></article>';
    }

    var prev = '';
    if(AI.preview){
      prev = '<div class="ai-last"><div class="ai-sec-h">' + ICO('flask') + '试答结果（不入库、不公开）</div>'
        + ansCard(AI.preview, { owner: false }) + '</div>';
    }

    return '<div class="card ai-prevbox"><h4>' + ICO('flask') + '试答台 · 老师先试一下</h4>'
      + '<div class="ai-ask-row"><input id="ai-prev-q" class="ai-inp" maxlength="200" placeholder="输入家长可能问的问题，看看小丹会怎么答" />'
      + '<button type="button" class="btn sm primary" data-act="ai-preview">试答</button></div>'
      + '<p class="ai-note">试答只读取知识库、不写入问答记录，也不产生公开内容；用于老师检查知识库是否覆盖到位。</p></div>'
      + prev
      + '<div class="ai-sec-h">' + ICO('clock') + '待审核 <i>' + pending.length + '</i></div>'
      + (pending.length ? pending.map(revCard).join('') : emptyBox('check', '没有待审核的回答', '家长或学生提问后，AI 生成的回答会先出现在这里，等待老师审核。'))
      + '<div class="ai-sec-h">' + ICO('users') + '已转人工（含敏感问题）<i>' + esc.length + '</i></div>'
      + (esc.length ? esc.map(revCard).join('') : emptyBox('check', '没有待人工处理的问题', '涉及学生安全、隐私或知识库未命中的问题会集中在这里。'))
      + '<div class="ai-sec-h">' + ICO('doc') + '最近已处理 <i>' + done.length + '</i></div>'
      + (done.length ? done.map(function(qa){
          return '<article class="card ai-rev is-done"><div class="ai-ans-h">' + aiStamp(qa)
            + '<span class="ai-at">' + ago(qa.at) + ' · ' + esc2(qa.asLabel || '') + ' ' + esc2(qa.asker || '') + '</span></div>'
            + '<h3 class="ai-qa-q">' + esc2(qa.q) + '</h3>'
            + '<div class="ai-ans-body">' + answerBody(qa.answer || '（无回答）') + '</div>'
            + (qa.review ? '<div class="ai-revline">' + ICO('shield') + esc2(qa.review.by || '老师') + ' · ' + esc2(String(qa.review.at || '').replace('T', ' ').slice(0, 16)) + (qa.review.note ? ' · ' + esc2(qa.review.note) : '') + '</div>' : '')
            + '</article>';
        }).join('') : emptyBox('doc', '还没有处理记录', '审核发布或驳回后，记录会保留在这里，并同步到治理日志。'));
  }

  function statCards(s, sample){
    var arr = [
      ['累计提问', s.total, '条' + (sample ? ' · 示例' : '')],
      ['自动解决率', s.autoRate + '%', s.autoSolved + ' 条已由 AI 回答并公开'],
      ['转人工率', s.escalateRate + '%', '已转人工 ' + s.escalated + ' 条'],
      ['平均响应', s.avgMs + ' ms', '从提问到出答案'],
      ['家长满意度', s.satisfaction + '%', '有帮助 ' + s.good + ' · 没帮助 ' + s.bad],
      ['已发布问答', s.published, '待审核 ' + s.pending + ' · 驳回 ' + s.rejected]
    ];
    return '<div class="ai-stat-grid">' + arr.map(function(x){
      return '<div class="card ai-stat"><span>' + esc2(x[0]) + '</span><b>' + esc2(x[1]) + '</b><i>' + esc2(x[2]) + '</i></div>';
    }).join('') + '</div>';
  }
  function barsDaily(daily){
    var max = 1;
    (daily || []).forEach(function(d){ if(d.n > max) max = d.n; });
    return '<div class="ai-bars" role="img" aria-label="最近 14 天提问趋势">' + (daily || []).map(function(d){
      var h = Math.max(4, Math.round(d.n / max * 100));
      return '<div class="ai-bar" title="' + esc2(d.d) + '：' + d.n + ' 条"><i style="height:' + h + '%"></i><span>' + esc2(d.d.slice(3)) + '</span><em>' + d.n + '</em></div>';
    }).join('') + '</div>';
  }
  function distBars(title, list, total){
    if(!list || !list.length) return '<div class="card ai-dist"><h4>' + esc2(title) + '</h4><p class="ai-note">暂无数据</p></div>';
    var max = 1; list.forEach(function(x){ if(x.n > max) max = x.n; });
    return '<div class="card ai-dist"><h4>' + esc2(title) + ' <i>' + (total || '') + '</i></h4>'
      + list.map(function(x){
          return '<div class="ai-distrow"><span>' + esc2(x.label || x.k) + '</span><i><b style="width:' + Math.round(x.n / max * 100) + '%"></b></i><em>' + x.n + '</em></div>';
        }).join('') + '</div>';
  }
  function statsPanel(){
    var st = AI.stats;
    if(!st) return '<div class="card idn-skel"></div>';
    var real = st.real || {};
    var sample = st.sample || {};
    var hasReal = !!st.hasReal;
    var use = hasReal ? real : sample;
    var kb = st.kb || {};
    var head = hasReal
      ? '<div class="ai-sec-h">' + ICO('chart') + '真实使用数据（截至 ' + esc2(String(st.updatedAt || '').slice(0, 16)) + '）</div>'
      : '<div class="card ai-banner">' + ICO('star') + '<div><b>尚无真实提问，下面显示的是「示例数据」</b><span>在「问小丹」提几个问题、由老师审核发布后，这里会自动切换为真实统计（真实数据与示例严格分开计算）。</span></div></div>';
    var body = head + (use !== real || !hasReal ? '<div class="ai-demo-wrap">' + statCards(sample, true) + '</div>' : statCards(real, false));
    if(hasReal){
      body += '<details class="ai-fold"><summary>查看示例数据（演示用，不计入真实统计）</summary>' + statCards(sample, true) + '</details>';
    }
    body += '<div class="ai-two">'
      + '<div class="card ai-trend"><h4>' + ICO('chart') + '最近 14 天提问量 <i>' + (hasReal ? '' : '示例') + '</i></h4>' + barsDaily(use.daily || []) + '</div>'
      + distBars('回答依据来源分布', (use.byType || []).map(function(x){ return { label: x.k, n: x.n }; }), '')
      + '</div><div class="ai-two">'
      + distBars('提问身份分布', (use.byAs || []).map(function(x){ return { label: x.label, n: x.n }; }), '')
      + '<div class="card ai-dist"><h4>' + ICO('doc') + '知识库规模 <i>' + (kb.total || 0) + ' 条</i></h4>'
      +   '<div class="ai-kv"><span>校本常见问题</span><b>' + (kb.faq || 0) + ' 条</b></div>'
      +   '<div class="ai-kv"><span>学校通知</span><b>' + (kb.notice || 0) + ' 条</b></div>'
      +   '<div class="ai-kv"><span>作业安排</span><b>' + (kb.homework || 0) + ' 条</b></div>'
      +   '<div class="ai-kv"><span>教研 / 社区话题</span><b>' + (kb.topic || 0) + ' 条</b></div>'
      +   '<div class="ai-kv"><span>作息安排</span><b>' + (kb.schedule || 0) + ' 条</b></div>'
      +   '<p class="ai-note">指标口径：自动解决率 = 已发布且未转人工 ÷（已发布 + 已转人工）；满意度 = 有帮助 ÷（有帮助 + 没帮助）；平均响应为服务端生成耗时。</p>'
      + '</div></div>';
    return body;
  }

  /* ---------------- Views.ai ---------------- */
  /* 能力中心：把 AI 助教与 v19/v21 的 AI 能力串成一条线（整合入口） */
  function aiCapStrip(){
    var caps = [
      ['ai', '多模态小丹', '图片转文字 · 试卷 / 作文 / 通知识别 · 语音聊天', 'scan'],
      ['lessonai', 'AI 备课讲评', '错题表 → 讲评提纲 + 分层练习，教师终审入库', 'edit'],
      ['toolbox?tool=comment', '五育评语', '德智体美劳 30 个观察标签 → 个性化评语草稿', 'doc'],
      ['toolbox?tool=ai', 'AI 摘要分类', '本地规则摘要 + 12 类自动分类，离线可用', 'bulb'],
      ['toolbox?tool=feihua', '古诗词飞花令', '88 首 366 句，人机对句', 'star']
    ];
    return '<div class="ai-sec-h">' + ICO('star') + 'AI 能力中心 <i>同一套本地引擎 · 数据不出校</i></div>'
      + '<div class="ai-cap-grid">' + caps.map(function(c){
          return '<button type="button" class="card ai-cap" data-act="route" data-route="' + c[0] + '">'
            + '<b>' + ICO(c[3]) + esc2(c[1]) + '</b><span>' + esc2(c[2]) + '</span></button>';
        }).join('') + '</div>';
  }
  function aiAskCardOffline(cfg, samples){
    return '<section class="card ai-ask-card"><div class="ai-ask-h"><span class="ai-badge">' + ICO('star') + 'AI 生成 · 标注出处 · 教师审核</span><span class="ai-pill ok">' + ICO('shield') + '数据不出校</span></div>'
      + '<label class="ai-lb" for="ai-q">试着问一个校内日常问题（本地离线知识可直接作答）</label>'
      + '<textarea id="ai-q" class="ai-ta" maxlength="300" rows="3" placeholder="例如：课后服务到几点？一年级能参加吗？">' + esc2(AI.prefill || '') + '</textarea>'
      + '<div class="ai-ask-row"><button type="button" class="btn primary" id="ai-ask-btn" data-act="ai-ask">' + ICO('bulb') + '问小丹</button></div>'
      + '<div class="ai-samples"><span>试试这样问：</span>' + samples.map(function(q){
          return '<button type="button" class="ai-chip" data-act="ai-sample" data-q="' + esc2(q) + '">' + esc2(q) + '</button>';
        }).join('') + '</div>'
      + '<div class="ai-rule">' + ICO('shield') + '<span>' + esc2(cfg.dataPolicy || 'AI 回答仅基于校内公开资料，标注出处并由老师审核后公开；涉及学生隐私与安全的问题转人工。') + '</span></div>'
      + '</section>';
  }
  function aiOfflineHtml(kind){
    var cfg = AI.cfg || {};
    var banner;
    if(kind === 'single'){
      banner = '<div class="ai-banner">' + ICO('cloud') + '<div><b>离线演示模式</b><span>当前是单文件 / 本地模式：只内置 6 条示例知识。启动服务器（server.py）后，小丹会检索校内通知、常见问题、教研话题与作息表，并由老师审核后公开。</span></div></div>';
    } else {
      banner = '<div class="ai-banner ai-banner-warn">' + ICO('cloud') + '<div><b>正在重新连接校内服务…</b><span>暂时连不上服务器（' + esc2(AI.err || '网络波动') + '）。小丹已切换为本地离线知识，每 5 秒自动重连；恢复后自动加载校内知识库，也可以直接问，不会卡住。</span></div>'
        + '<button type="button" class="btn sm primary" data-act="ai-retry">立即重试</button></div>';
    }
    if((AI.tab === 'chat' || AI.tab === 'ocr') && window.XD && window.XDOcr){
      var obody = AI.tab === 'chat' ? XD.chatPanel() : XD.ocrPanel();
      AI.prefill = '';
      return '<div class="idn-page ai-page">'
        + hero('AI ASSISTANT · 多模态 AI 助教', 'AI 助教 · 小丹',
            '离线演示模式：可以体验「图片转文字（OCR）」与对话界面；启动服务器（server.py）后，小丹会判断图片类型、学科、题目并分步解答，还能语音聊天、查校内资料。',
            '<button type="button" class="btn primary" data-act="xd-voice">' + ICO('mic') + '语音聊天</button>'
            + '<button type="button" class="btn ghost" data-act="ai-tab" data-tab="ocr">' + ICO('scan') + ' 图片识别</button>'
            + '<button type="button" class="btn ghost" data-act="ai-tab" data-tab="ask">' + ICO('bulb') + ' 问小丹（离线知识）</button>'
            + '<button type="button" class="btn ghost" data-act="ai-guide">' + ICO('doc') + ' 使用说明</button>',
            '<div class="idn-hero-side gov-side"><div class="gov-side-n"><b>OCR</b><span>图片转文字</span></div><div class="gov-side-n"><b>0</b><span>数据出校</span></div></div>')
        + tabsBar()
        + '<div class="gov-body ai-body">' + banner + obody + '</div>'
        + aiCapStrip()
        + '</div>';
    }
    var samples = (cfg.samples && cfg.samples.length ? cfg.samples : LOCAL_FAQ.map(function(f){ return f.q; }));
    var last = '';
    if(AI.localLast){
      last = '<div class="ai-last"><div class="ai-sec-h">' + ICO('bulb') + '小丹的回答（本地离线知识）</div>' + ansCard(AI.localLast, { owner: false }) + '</div>';
    } else if(AI.last){
      last = '<div class="ai-last"><div class="ai-sec-h">' + ICO('bulb') + '刚刚的回答</div>' + ansCard(AI.last, { owner: true }) + '</div>';
    }
    var html = '<div class="idn-page ai-page">'
      + hero('AI ASSISTANT · 校内 AI 助教', 'AI 助教 · 小丹',
          '用校内公开资料回答家长、学生和老师的日常问题：每条回答带出处、标注「AI 生成」、先由老师审核再公开；拿不准或涉及学生安全的问题直接转人工。',
          '<button type="button" class="btn primary" data-act="route" data-route="ai">' + ICO('bulb') + 'AI 助教首页</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="community">返回 nhj 论坛</button>',
          '<div class="idn-hero-side gov-side"><div class="gov-side-n"><b>6</b><span>本地示例知识</span></div><div class="gov-side-n"><b>0</b><span>数据出校</span></div></div>')
      + banner
      + last
      + '<div class="ai-ask-grid"><div>' + aiAskCardOffline(cfg, samples) + '</div><aside class="ai-side">'
      +   '<div class="card ai-steps"><h4>' + ICO('loop') + '小丹怎么回答</h4><ol>'
      +     '<li><b>你提问</b><span>家长 / 学生 / 老师都能问</span></li>'
      +     '<li><b>查校内资料</b><span>通知、常见问题、教研话题、作息表</span></li>'
      +     '<li><b>带出处作答</b><span>只引用资料原文，找不到就说不知道并转人工</span></li>'
      +     '<li><b>老师审核公开</b><span>可修改、驳回或转人工，动作写入治理日志</span></li>'
      +   '</ol></div>'
      +   '<div class="card ai-steps"><h4>' + ICO('shield') + '数据与模型</h4>'
      +     '<div class="ai-kv"><span>运行模式</span><b>本地检索增强 · 数据不出校</b></div>'
      +     '<div class="ai-kv"><span>当前模型</span><b>本地规则（离线可用）</b></div>'
      +     '<div class="ai-kv"><span>外部接口</span><b>未配置（无需配置即可用）</b></div>'
      +     '<div class="ai-kv"><span>人工审核</span><b>强制开启</b></div>'
      +     '<p class="ai-note">' + esc2(cfg.dataPolicy || '') + '</p></div>'
      + '</aside></div>'
      + aiCapStrip()
      + '</div>';
    AI.prefill = '';
    return html;
  }

  Views.ai = function(){
    var cfg = AI.cfg || {};
    if(!serverMode()) return aiOfflineHtml('single');
    ensureAI();
    if(!AI.loaded && !AI.err) return skel('AI 助教 · 小丹');
    if(AI.err) return aiOfflineHtml('reconnect');

    var stats = AI.stats || {};
    var real = stats.real || {};
    var kb = cfg.kb || {};
    var side = '<div class="idn-hero-side gov-side">'
      + '<div class="gov-side-n"><b>' + (kb.total || 0) + '</b><span>条校内知识</span></div>'
      + '<div class="gov-side-n"><b>' + (real.total || 0) + '</b><span>真实提问</span></div>'
      + '<div class="gov-side-n"><b>' + (real.autoRate || 0) + '%</b><span>自动解决率</span></div>'
      + '</div>';

    var body = AI.tab === 'chat' ? (window.XD ? XD.chatPanel() : askPanel())
      : AI.tab === 'ocr' ? (window.XD ? XD.ocrPanel() : askPanel())
      : AI.tab === 'ask' ? askPanel()
      : AI.tab === 'published' ? publishedList()
      : AI.tab === 'review' ? reviewPanel()
      : statsPanel();

    return '<div class="idn-page ai-page">'
      + hero('AI ASSISTANT · 多模态 AI 助教', 'AI 助教 · 小丹',
          '会看图的 AI 助教：拍照 / 上传图片 → 把图里的字认出来，判断试卷 / 作文 / 通知 / 表格，抽题、解方程、点评作文；还能像豆包一样语音聊天。校内问答带出处、先审后发、数据不出校。',
          '<button type="button" class="btn primary" data-act="xd-voice">' + ICO('mic') + '语音聊天</button>'
          + '<button type="button" class="btn ghost" data-act="ai-tab" data-tab="ocr">' + ICO('scan') + ' 图片识别</button>'
          + '<button type="button" class="btn ghost" data-act="ai-tab" data-tab="ask">' + ICO('bulb') + ' 问小丹</button>'
          + '<button type="button" class="btn ghost" data-act="ai-guide">' + ICO('doc') + ' 使用说明</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="impact">效果看板</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="modqueue">治理日志</button>', side)
      + tabsBar()
      + '<div class="gov-body ai-body" role="tabpanel">' + body + '</div>'
      + aiCapStrip()
      + '<div class="card gov-note">' + ICO('shield') + '<div><b>AI 使用口径</b><span>知识库只取校内公开内容（通知、常见问题、教研话题、作息表）；系统默认不出校，不向校外发送任何数据；回答标注「AI 生成」与出处，先由教师审核后公开；敏感问题与未命中的问题直接转人工并通知老师；审核与转人工动作写入治理日志，只增不改。' + (cfg.canReview && me() ? ' 你当前是审核人（' + esc2(me().name) + '），可进入「教师审核台」。' : '') + '</span></div></div>'
      + '</div>';
  };

  /* ---------------- Views.impact · 效果看板 ---------------- */
  function storyHtml(){
    var steps = [
      ['01', '真实痛点', '家长在群里反复问「几点放学、作业多不多、怎么请假」；老师每天重复回答；通知散在微信群，容易被刷走；出了问题没有记录。'],
      ['02', '我们的做法', '把通知、常见问题、教研话题、作息表放进学校自己的服务器（一个数据库文件、零依赖，断网也能跑），四类身份按权限使用。'],
      ['03', 'AI 做了什么', 'AI 助教「小丹」只查校内资料，给出带出处的答案并标注「AI 生成」；老师审核后才公开，敏感问题自动转人工——AI 是助教，老师是主心骨。'],
      ['04', '证据与治理', '效果看板记录真实提问量、自动解决率、转人工率与满意度；每一步审核与配置变更写入只增不改的治理日志；家长公开页脱敏，数据不出校。']
    ];
    return '<div class="ai-story">' + steps.map(function(s){
      return '<div class="card ai-story-step"><i>' + s[0] + '</i><b>' + esc2(s[1]) + '</b><p>' + esc2(s[2]) + '</p></div>';
    }).join('') + '</div>';
  }
  function beforeAfterRows(){
    return [
      ['家长查通知 / 作业', '微信群刷屏，重要通知被顶走，回执靠接龙', '通知中心 + 家校共育页固定入口，带已读与回执，AI 可就通知直接作答'],
      ['日常问题答复', '班主任每天重复回答「几点放学 / 周四有没有作业」', 'AI 助教先查校内资料作答并标出处，老师抽查审核，拿不准的转人工'],
      ['教学问题沉淀', '教研讨论散落在口头与聊天记录', '论坛话题 + 教研板块沉淀，检索增强（同义词 + 拼音首字母）可查'],
      ['治理与申诉', '处理无记录，家长有异议没渠道', '举报—处置—申诉—复核闭环，治理日志只增不改，AI 审核同样留痕'],
      ['数据与隐私', '依赖外部群工具，数据在校外', '零依赖部署在校内服务器，单文件数据库，默认数据不出校']
    ];
  }
  function impactBody(){
    if(!serverMode()){
      return '<div class="ai-banner">' + ICO('cloud') + '<div><b>离线演示模式</b><span>真实使用数据需要连接服务器；下面展示的是效果口径与前后对比说明。</span></div></div>'
        + beforeAfterTableHtml() + policyHtml();
    }
    if(!IM.loaded && !IM.loading) loadImpact();
    if(!IM.loaded) return '<div class="card idn-skel"></div>';
    var f = IM.forum || {}, p = IM.ping || {}, st = IM.stats || {};
    var real = st.real || {}, sample = st.sample || {};
    var use = st.hasReal ? real : sample;
    var cards = [
      ['教师与成员账号', (p.users != null ? p.users : f.users) || '—', '人（真实注册）'],
      ['论坛话题', f.posts != null ? f.posts : '—', '篇（含教研 / 社区）', ],
      ['回帖', f.replies != null ? f.replies : '—', '条', ],
      ['已解决率', (f.solveRate != null ? f.solveRate : '—') + '%', '被采纳/标记已解决'],
      ['本周新帖', f.week != null ? f.week : '—', '篇'],
      ['AI 提问量', use.total || 0, (st.hasReal ? '条真实' : '条示例数据')],
      ['AI 自动解决率', (use.autoRate || 0) + '%', '未转人工且已公开'],
      ['AI 转人工率', (use.escalateRate || 0) + '%', '敏感 + 未命中 + 老师转人工'],
      ['AI 满意度', (use.satisfaction || 0) + '%', '有帮助 ' + (use.good || 0) + ' / 没帮助 ' + (use.bad || 0)],
      ['AI 平均响应', (use.avgMs || 0) + ' ms', '服务端生成耗时']
    ];
    var grid = '<div class="ai-stat-grid ai-impact-grid">' + cards.map(function(x){
      return '<div class="card ai-stat"><span>' + esc2(x[0]) + '</span><b>' + esc2(String(x[1])) + '</b><i>' + esc2(x[2]) + '</i></div>';
    }).join('') + '</div>';
    var note = st.hasReal
      ? '<div class="ai-sec-h">' + ICO('chart') + '真实数据（截至 ' + esc2(String(st.updatedAt || '').slice(0, 16)) + '）</div>'
      : '<div class="card ai-banner">' + ICO('star') + '<div><b>AI 指标当前为「示例数据」</b><span>真实提问、审核发布后会自动切换为真实统计；平台使用数据（账号 / 话题 / 回帖）为服务器真实计数。</span></div></div>';
    return note + grid
      + '<div class="ai-two">'
      + '<div class="card ai-trend"><h4>' + ICO('chart') + 'AI 提问趋势（近 14 天）' + (st.hasReal ? '' : ' · 示例') + '</h4>' + barsDaily(use.daily || []) + '</div>'
      + distBars('回答依据来源', (use.byType || []).map(function(x){ return { label: x.k, n: x.n }; }), '')
      + '</div>'
      + (f.byboard && f.byboard.length ? '<div class="card ai-dist"><h4>' + ICO('board') + '教研话题板块分布（真实）</h4>'
          + '<div class="ai-distrow-wrap">' + f.byboard.slice(0, 8).map(function(b){
              var max = Math.max(1, f.byboard[0].n || 1);
              return '<div class="ai-distrow"><span>' + esc2(b.name) + '</span><i><b style="width:' + Math.round(b.n / max * 100) + '%"></b></i><em>' + b.n + '</em></div>';
            }).join('') + '</div></div>' : '')
      + beforeAfterTableHtml()
      + policyHtml();
  }
  function beforeAfterTableHtml(){
    return '<div class="card ai-cmp"><h4>' + ICO('loop') + '使用前后对比（定性）</h4>'
      + '<div class="ai-cmp-table">'
      + '<div class="ai-cmp-h"><span>场景</span><span>以前</span><span>现在（工作台 + AI 助教）</span></div>'
      + beforeAfterRows().map(function(r){
          return '<div class="ai-cmp-r"><b>' + esc2(r[0]) + '</b><span>' + esc2(r[1]) + '</span><span class="is-now">' + esc2(r[2]) + '</span></div>';
        }).join('')
      + '</div><p class="ai-note">以上对比为使用体验层面的定性说明；真实使用数据见上方「真实数据」卡片，示例数据均带「示例」标注，不与真实数据混算。</p></div>';
  }
  function policyHtml(){
    var items = [
      ['数据不出校', '默认只在校内服务器检索公开资料，不向任何校外服务发送问题或学生信息；只有管理员显式开启且服务器配置外部模型环境变量时才会调用外部模型，且只发送检索到的校内公开资料片段与问题本身。'],
      ['未成年人信息保护', '家长公开页只显示脱敏称呼（如「王**」）；不在公开页面展示学生姓名、成绩、健康记录；AI 知识库只取通知、常见问题、教研话题与作息表，不读取家校私密数据中的学生个人记录。'],
      ['AI 生成内容标识', '每条回答标注「AI 生成」，附出处引用（来自哪条通知 / 常见问题 / 话题），未命中就不作答并转人工，不编造制度与承诺。'],
      ['人工终审与转人工', 'AI 回答先进入教师审核台，教师可修改、驳回或转人工后才会公开；涉及学生安全、隐私、心理危机的问题直接转人工并通知老师。'],
      ['日志留存与可追溯', '审核、转人工、配置变更全部写入治理日志（只增不改、仅管理员可读）与数据库审计表，便于复盘与问责。'],
      ['成本与耗时记录', '每条问答记录生成方式（本地检索 / 在线模型）、模型名、耗时（ms）与字数，便于评估成本与稳定性。'],
      ['提示词与边界', '系统提示词、约束、few-shot 与拒答规则在 AI 助教页对老师公开；模型异常时自动降级为本地检索，不影响家长使用。']
    ];
    return '<div class="card ai-policy"><h4>' + ICO('shield') + 'AI 使用合规说明（一页版）</h4>'
      + items.map(function(it){
          return '<div class="ai-pol-row"><b>' + esc2(it[0]) + '</b><span>' + esc2(it[1]) + '</span></div>';
        }).join('')
      + '<p class="ai-note">完整版可打印为《AI 使用合规说明》一页纸；数据保存在学校自己的服务器（SQLite 单文件），可随时导出备份与审计。</p></div>';
  }

  Views.impact = function(){
    if(serverMode()) loadImpact();
    var st = IM.stats || {};
    var real = st.real || {};
    var side = '<div class="idn-hero-side gov-side">'
      + '<div class="gov-side-n"><b>' + (real.total || 0) + '</b><span>真实提问</span></div>'
      + '<div class="gov-side-n"><b>' + (real.autoRate || 0) + '%</b><span>自动解决率</span></div>'
      + '<div class="gov-side-n"><b>' + (real.satisfaction || 0) + '%</b><span>满意度</span></div>'
      + '</div>';
    return '<div class="idn-page ai-page impact-page">'
      + hero('IMPACT · 一条主线故事与效果证据', '效果看板 · 从痛点到证据',
          '一条主线：真实痛点 → 校内可运行的工程 → AI 助教只查校内资料、老师终审 → 用真实数据与治理留痕说话。',
          '<button type="button" class="btn primary" data-act="route" data-route="ai">' + ICO('bulb') + '去看 AI 助教</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="evidence">' + ICO('chart') + '四本账使用证据</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="modqueue">治理日志</button>'
          + '<button type="button" class="btn ghost" data-act="impact-print">' + ICO('doc') + '打印 / 导出 PDF</button>', side)
      + '<div class="ai-sec-h">' + ICO('star') + '一条主线故事（4 步）</div>'
      + storyHtml()
      + '<div class="ai-sec-h">' + ICO('chart') + '使用数据与前后对比</div>'
      + impactBody()
      + '<div class="card gov-note">' + ICO('shield') + '<div><b>数据口径</b><span>平台计数来自服务端真实数据库（账号 / 话题 / 回帖 / 采纳）；AI 指标来自真实问答记录，示例数据带「示例」标注并与真实数据分开统计；课堂小工具在浏览器本地运行，不上传任何课堂数据。</span></div></div>'
      + '</div>';
  };

  /* ---------------- 交互动作 ---------------- */
  /* v22.4：AI 助教使用说明（入口 / 三步 / 能问什么 / 登录区别 / 老师怎么审） */
  Actions['ai-guide'] = function(){
    var cfg = AI.cfg || {};
    var kbN = (cfg.kb && cfg.kb.total) || 0;
    var h = '<div class="modal-head"><h3>' + ICO('bulb') + ' AI 助教 · 小丹 使用说明</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="ai-guide">'
      +   '<h4>一、小丹的新本领（多模态 · 会看会听会说）</h4>'
      +   '<ul>'
      +     '<li><b>语音聊天（像豆包一样）</b>：点标题下的「语音聊天」→ 直接说话，小丹识别后马上回答并用语音读出来；她说话时点一下就能<b>打断</b>，打开「连续对话」可一问一答不用反复点。建议用 Chrome / Edge，并允许麦克风。不想说话也可以在面板底部打字。</li>'
      +     '<li><b>图片识别 · 图片变文字</b>：切到「图片识别」页签 → 拖入 / 选择 / 粘贴（Ctrl+V）/ 手机拍照，或直接点「示例：数学试卷」「示例：学校通知」体验。识别引擎装在本地，<b>离线可用、图片不出校</b>；识别出的文字可以改，改完点「重新分析」。</li>'
      +     '<li><b>智能理解</b>：自动判断图片类型（试卷 / 作文 / 通知 / 表格）、学科和年级，抽取题目；数学题直接给分步解答，作文给点评与修改建议，通知 / 表格给要点摘要。识别结果可一键「发给小丹」「去发帖」。</li>'
      +     '<li><b>发帖带附件也能识字</b>：在社区发帖 / 回帖时选择图片附件，会自动识别图里的文字并填进「图片文字识别」框，可修改后随帖发布；帖子详情里可展开原文、一键复制，全站搜索也能搜到图里的字。</li>'
      +   '</ul>'
      +   '<h4>二、从哪里进（三个入口都能用）</h4>'
      +   '<ul>'
      +     '<li><b>首页顶部</b>「AI 助教 · 小丹」入口条 → 点「问小丹」或下面的示例问题</li>'
      +     '<li><b>页面顶栏右侧</b>「问小丹」按钮（任何页面都能点，直接进提问）</li>'
      +     '<li><b>左侧菜单</b>「交流分享 → AI 助教小丹」</li>'
      +   '</ul>'
      +   '<h4>三、三步就能用</h4>'
      +   '<ol>'
      +     '<li><b>提问</b>：在输入框把问题写清楚（如「孩子发烧要请假，需要怎么和老师说？」），也可以直接点下面「试试这样问」的示例；家长 / 学生先选身份，再点「问小丹」。</li>'
      +     '<li><b>读回答</b>：回答上方标「AI 生成」，下方列出「出处」（来自哪条通知 / 常见问题 / 教研话题 / 作息表，共 ' + kbN + ' 条校内资料）；找不到依据时小丹会直说不知道并转交老师。</li>'
      +     '<li><b>老师审核后公开</b>：每条回答先进入「教师审核台」，老师可修改 / 发布 / 驳回 / 转人工；审核通过的会出现在「已公开问答」，大家都能查。</li>'
      +   '</ol>'
      +   '<h4>四、可以问什么（校内公开信息）</h4>'
      +   '<p>上下学接送时间、请假流程、作业与课后服务、校历与活动安排、食堂与作息、常见办事流程等。示例：孩子发烧怎么请假？课后服务到几点？周四为什么没有书面作业？</p>'
      +   '<h4>五、不可以问什么</h4>'
      +   '<p>涉及学生隐私、成绩排名、健康与安全的问题不会自动回答，会直接转交老师处理（页面会提示「已转人工」）。</p>'
      +   '<h4>六、登录 / 不登录有什么区别</h4>'
      +   '<ul>'
      +     '<li><b>不登录（访客）</b>：也能直接问，每分钟 5 次，记录标为「访客」，回答同样带出处、同样进老师审核。</li>'
      +     '<li><b>登录后</b>：每分钟 12 次；提问记到你名下，可回看自己的提问、点「有帮助 / 没帮助」、一键转人工。</li>'
      +     '<li><b>教师 / 管理员</b>：多出「教师审核台」和「效果统计」两个页签；在「校务管理 → 治理设置 → AI 助教设置」里可开关外部模型（默认关闭，数据不出校）。</li>'
      +   '</ul>'
      +   '<div class="modal-foot"><button type="button" class="btn primary" data-act="close-modal">知道了，去问小丹</button></div>'
      + '</div>';
    if(typeof openModal === 'function') openModal(h, true);
  };

  Actions['ai-tab'] = function(ds){
    AI.tab = ds.tab || 'chat';
    if(AI.tab === 'review' && AI.cfg && AI.cfg.canReview && !AI.all && serverMode()){
      Net.req('ai/qas?status=all&demo=1&limit=100').then(function(r){ if(r && r.ok) AI.all = r.list || []; App.render(); }, function(){ App.render(); });
    }
    App.render();
  };

  Actions['ai-ask'] = function(){
    var ta = document.getElementById('ai-q');
    if(!ta) return;
    var q = String(ta.value || '').trim();
    if(q.length < 4){ toast('问题太短了，请把情况说清楚一点（至少 4 个字）'); ta.focus(); return; }
    if(!serverMode() || AI.err){
      AI.localLast = localAnswer(q);
      App.render();
      return;
    }
    var asEl = document.getElementById('ai-as');
    var as = asEl ? asEl.value : 'parent';
    var btn = document.getElementById('ai-ask-btn');
    if(btn){ btn.disabled = true; btn.textContent = '小丹正在查阅校内资料…'; }
    Net.req('ai/ask', { method: 'POST', body: { q: q, as: as } }).then(function(d){
      if(!d.ok){
        /* 断网 / 网关错误：直接用本地离线知识兜底，不甩「失去服务器」 */
        if(!d.__status || d.__status >= 500 || d.__status === 404){
          AI.localLast = localAnswer(q);
          toast('暂时连不上服务器，先用本地离线知识回答');
          App.render();
          return;
        }
        toast(d.error || '提问失败');
        if(btn){ btn.disabled = false; btn.textContent = '问小丹'; }
        if(d.needLogin && Actions['net-login']) Actions['net-login']();
        return;
      }
      AI.localLast = null;
      AI.last = d.qa || null;
      AI.tab = 'ask';
      App.render();
      if(AI.last && AI.last.escalated) toast('这个问题小丹转给老师了，请留意回复');
      if(d.guest) toast('已生成回答（访客提问，老师审核后公开）；登录后可转人工与反馈');
      loadAll(true);
    }, function(){
      toast('网络异常，请稍后再试');
      if(btn){ btn.disabled = false; btn.textContent = '问小丹'; }
    });
  };

  Actions['ai-sample'] = function(ds){
    var ta = document.getElementById('ai-q');
    if(ta){ ta.value = ds.q || ''; ta.focus(); }
    Actions['ai-ask']();
  };

  Actions['ai-escalate'] = function(ds){
    if(!serverMode() || !me()){ toast('请先登录后再转人工'); if(Actions['net-login']) Actions['net-login'](); return; }
    Net.req('ai/qas/' + encodeURIComponent(ds.id) + '/escalate', { method: 'POST', body: {} }).then(function(d){
      if(!d.ok){ toast(d.error || '操作失败'); return; }
      toast('已转交老师人工确认，老师会尽快回复');
      if(AI.last && AI.last.id === ds.id){ AI.last.escalated = true; AI.last.status = 'escalated'; }
      loadAll(true);
    }, function(){ toast('网络异常，请稍后再试'); });
  };

  Actions['ai-feedback'] = function(ds){
    if(!me()){ toast('请先登录后再反馈'); return; }
    Net.req('ai/qas/' + encodeURIComponent(ds.id) + '/feedback', { method: 'POST', body: { v: ds.v === '1' } }).then(function(d){
      if(!d.ok){ toast(d.error || '反馈失败'); return; }
      toast('感谢反馈，已记录');
      loadAll(true);
    }, function(){ toast('网络异常，请稍后再试'); });
  };

  Actions['ai-review'] = function(ds){
    var id = ds.id, op = ds.op;
    var ta = document.querySelector('[data-ai-edit="' + id + '"]');
    var nt = document.querySelector('[data-ai-note="' + id + '"]');
    var body = { op: op };
    if(ta) body.answer = ta.value;
    if(nt && nt.value.trim()) body.note = nt.value.trim();
    Net.req('ai/qas/' + encodeURIComponent(id) + '/review', { method: 'POST', body: body }).then(function(d){
      if(!d.ok){ toast(d.error || '审核失败'); return; }
      toast(op === 'publish' ? '已审核发布，家长现在能在「已公开问答」看到' : op === 'reject' ? '已驳回' : '已转人工');
      loadAll(true);
    }, function(){ toast('网络异常，请稍后再试'); });
  };

  Actions['ai-preview'] = function(){
    var inp = document.getElementById('ai-prev-q');
    if(!inp) return;
    var q = String(inp.value || '').trim();
    if(q.length < 2){ toast('请输入要试答的问题'); inp.focus(); return; }
    Net.req('ai/preview', { method: 'POST', body: { q: q } }).then(function(d){
      if(!d.ok){ toast(d.error || '试答失败'); return; }
      AI.preview = d;
      App.render();
    }, function(){ toast('网络异常，请稍后再试'); });
  };

  Actions['impact-print'] = function(){ try{ window.print(); }catch(e){} };

  /* 断线重连：立即重试 */
  Actions['ai-retry'] = function(){
    AI.err = ''; AI.loaded = false; AI.loading = null;
    if(AI.timer){ clearTimeout(AI.timer); AI.timer = null; }
    App.render();
    loadAll(true);
    toast('正在重新连接校内服务…');
  };
  /* 首页 AI 卡片快捷提问：带问题跳到 AI 助教并自动填入 */
  Actions['home-ai-ask'] = function(ds){
    AI.prefill = ds.q || '';
    AI.tab = 'chat';
    App.go('ai');
  };

})();
