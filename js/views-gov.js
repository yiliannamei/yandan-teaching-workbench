/* ==========================================================
   views-gov.js · v17.0 治理与开放（Phase 2）
   ----------------------------------------------------------
     window.GovAudit         治理审计日志写入（只增不改）
     Views.review            审核队列 · 举报-处置-申诉闭环 · 治理日志 · 实名认证
     Views.trust             信任等级与自动晋升（TL0–TL4）
     Views.apidocs           API 文档与开放接口（可在线试调）
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || typeof Views === 'undefined') return;

  var BOARDS = { edu: '教育教学', media: '影音分享', tech: '电脑技术', study: '教育教学', wb: 'WorkBuddy' };
  var SUBS = { code: '编程开发', net: '网络运维', office: '办公技巧', ai: 'AI 工具' };
  var ICO = function(i){ return (window.icon ? icon(i) : ''); };
  function serverMode(){ return !!(window.Net && Net.mode === 'server'); }
  function me(){ return serverMode() && window.Net ? Net.me : null; }
  function meName(){ return (me() && me().name) || ''; }
  function isAdm(){
    var m = me();
    if(!serverMode()) return true;
    if(!m) return false;
    if(window.Identity && Identity.of) return Identity.of() === 'leader';
    return m.role === 'admin';
  }
  function nowIso(){ return new Date().toISOString(); }
  function newId(p){ return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function esc2(s){ return (window.esc ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s)); }
  function ago(s){
    if(!s) return '';
    var t = new Date(s).getTime();
    if(isNaN(t)) return String(s).slice(0, 16);
    var d = Date.now() - t;
    if(d < 60000) return '刚刚';
    if(d < 3600000) return Math.floor(d / 60000) + ' 分钟前';
    if(d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
    if(d < 86400000 * 30) return Math.floor(d / 86400000) + ' 天前';
    return String(s).slice(0, 10);
  }
  function fullTime(s){ return String(s || '').replace('T', ' ').slice(0, 16); }
  var GOV = window.GOV || (window.GOV = { tab: 'reports' });

  function ensureGov(){
    if(window.Social && !Social.loaded && Social.load){
      Social.load().then(function(){
        if(window.App && /^(modqueue|trust|apidocs|govconfig)$/.test(App.route)) App.render();
      }, function(){});
    }
    if(serverMode() && Net.me && window.Social && !Social.members && Social.membersLoad) Social.membersLoad();
  }
  function loaded(){ return !!(window.Social && Social.loaded); }
  function skelBox(text){
    return '<div class="idn-page"><div class="idn-hero idn-hero-sk"><div class="idn-hero-main"><div class="idn-kicker">' + ICO('star') + 'YANDAN · 治理与开放</div><h1>' + esc2(text) + '</h1><p>正在读取校园数据…</p></div></div>'
      + '<div class="idn-grid">' + [1, 2, 3].map(function(){ return '<div class="card idn-skel"></div>'; }).join('') + '</div></div>';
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

  /* ----------------------------------------------------------
     治理审计日志（只增不改；服务端仅管理员可写、仅管理员可读）
     ---------------------------------------------------------- */
  window.GovAudit = function(act, label, o){
    o = o || {};
    if(!window.Social || !Social.putAudit) return Promise.resolve(null);
    var m = me() || {};
    var rec = {
      id: newId('au_'), at: nowIso(), actor: m.name || '管理员', role: m.role || 'admin',
      act: String(act || 'other').slice(0, 30), actLabel: String(label || act || '治理操作').slice(0, 40),
      target: o.target || 'post', targetId: String(o.targetId || '').slice(0, 80),
      pid: String(o.pid || '').slice(0, 80), title: String(o.title || '').slice(0, 120),
      before: String(o.before || '').slice(0, 120), after: String(o.after || '').slice(0, 120),
      detail: String(o.detail || '').slice(0, 500), reportId: String(o.reportId || '').slice(0, 40)
    };
    return Social.putAudit(rec).then(function(){ return rec; }, function(){ return null; });
  };

  function reportsArr(){
    return Object.keys(Social.reports || {}).map(function(k){ return Social.reports[k]; }).filter(function(r){ return r && r.id; })
      .sort(function(a, b){ return String(b.at || '').localeCompare(String(a.at || '')); });
  }
  function appealsArr(){
    return Object.keys(Social.appeals || {}).map(function(k){ return Social.appeals[k]; }).filter(function(r){ return r && r.id; })
      .sort(function(a, b){ return String(b.at || '').localeCompare(String(a.at || '')); });
  }
  function auditsArr(){
    return Object.keys(Social.audits || {}).map(function(k){ return Social.audits[k]; }).filter(function(r){ return r && r.id; })
      .sort(function(a, b){ return String(b.at || '').localeCompare(String(a.at || '')); });
  }
  function findPost(id){ return Social.posts ? Social.posts[id] : null; }
  function targetTitle(r){
    if(r.title) return r.title;
    if(r.type === 'post'){ var p = findPost(r.targetId) || findPost(r.postId); return p ? p.title : '话题 ' + r.targetId; }
    var pid = r.postId || r.targetId;
    var p2 = findPost(pid);
    return '评论' + (p2 ? '（' + p2.title + '）' : '');
  }
  function statusTag(st){
    var map = { open: ['待处理', 'warn'], resolved: ['已处理', 'ok'], dismissed: ['已忽略', 'muted'], accepted: ['申诉成立 · 已恢复', 'ok'], rejected: ['申诉驳回 · 维持处理', 'muted'] };
    var x = map[st] || ['未知', 'muted'];
    return '<span class="gov-tag ' + x[1] + '">' + x[0] + '</span>';
  }
  function rpRow(r){
    var open = (r.status || 'open') === 'open';
    var canGoto = !!(r.postId || (r.type === 'post' ? r.targetId : ''));
    return '<article class="card gov-row' + (open ? ' is-open' : '') + '">'
      + '<div class="gov-row-h"><span class="gov-kind">' + (r.type === 'post' ? '话题' : '评论') + '</span><b>' + esc2(targetTitle(r)) + '</b>' + statusTag(r.status || 'open') + '</div>'
      + '<div class="gov-row-m">举报人 <b>' + esc2(r.by || '匿名') + '</b> · ' + ago(r.at) + ' · 原因：' + esc2(r.reason || '未填写') + (r.note ? ' · 说明：' + esc2(r.note) : '') + '</div>'
      + (r.handledBy ? '<div class="gov-row-m">处理人 <b>' + esc2(r.handledBy) + '</b> · ' + fullTime(r.handledAt) + '</div>' : '')
      + '<div class="gov-row-ops">'
      +   (canGoto ? '<button type="button" class="btn xs ghost" data-act="gov-rp-goto" data-pid="' + esc2(r.postId || r.targetId) + '">查看内容</button>' : '')
      +   (open ? '<button type="button" class="btn xs primary" data-act="gov-rp" data-op="resolve" data-id="' + esc2(r.id) + '">标记已处理</button>' : '')
      +   (open ? '<button type="button" class="btn xs ghost" data-act="gov-rp" data-op="dismiss" data-id="' + esc2(r.id) + '">忽略</button>' : '')
      +   (open ? '<button type="button" class="btn xs danger" data-act="gov-rp" data-op="del" data-id="' + esc2(r.id) + '">删除违规内容</button>' : '')
      + '</div></article>';
  }
  function apRow(a, admin){
    var p = a.type === 'post' ? findPost(a.targetId) : findPost(a.postId);
    var ops = '';
    if(admin && a.status === 'open'){
      ops = '<div class="gov-row-ops">'
        + (a.type === 'post' ? '<button type="button" class="btn xs ghost" data-act="gov-rp-goto" data-pid="' + esc2(a.targetId) + '">查看话题</button>' : '')
        + '<button type="button" class="btn xs primary" data-act="gov-ap" data-op="accepted" data-id="' + esc2(a.id) + '">申诉成立 · 恢复内容</button>'
        + '<button type="button" class="btn xs ghost" data-act="gov-ap" data-op="rejected" data-id="' + esc2(a.id) + '">驳回申诉</button></div>';
    }
    return '<article class="card gov-row' + (a.status === 'open' ? ' is-open' : '') + '">'
      + '<div class="gov-row-h"><span class="gov-kind">' + (a.type === 'post' ? '话题' : '评论') + '</span><b>' + esc2(a.title || (p ? p.title : '申诉 ' + a.id)) + '</b>' + statusTag(a.status || 'open') + '</div>'
      + '<div class="gov-row-m">申诉人 <b>' + esc2(a.by || '') + '</b> · ' + ago(a.at) + ' · 理由：' + esc2(a.reason || '') + '</div>'
      + (a.handledBy ? '<div class="gov-row-m">复核人 <b>' + esc2(a.handledBy) + '</b> · ' + fullTime(a.handledAt) + (a.handleNote ? ' · 说明：' + esc2(a.handleNote) : '') + '</div>' : '')
      + ops + '</article>';
  }
  function actLabelOf(a){
    var map = { pin: '置顶', essence: '精华', lock: '锁定', post_delete: '删除话题', post_move: '移动板块', report_resolve: '举报已处理', report_dismiss: '举报忽略', report_delete: '举报删除内容', restore_post: '恢复话题', restore_cmt: '恢复评论', appeal_accept: '申诉成立', appeal_reject: '申诉驳回', verify_real: '实名校验', mods_config: '版主名单', perm_matrix: '权限矩阵', ai_qa_publish: 'AI 回答 · 审核发布', ai_qa_reject: 'AI 回答 · 驳回', ai_qa_escalate: 'AI 回答 · 转人工', ai_escalate_auto: 'AI 问答 · 敏感/未命中转人工', ai_escalate_req: 'AI 问答 · 申请转人工', ai_cfg: 'AI 助教设置', ai_wuyu_approve: 'AI 评语 · 终审入库', ai_lesson_approve: 'AI 讲评 · 审核入库', ai_lesson_reject: 'AI 讲评 · 驳回', ai_time_log: '使用证据 · 时间账', ai_voice: '使用证据 · 反馈原话' };
    return map[a.act] || a.actLabel || a.act || '治理操作';
  }
  function auditRow(a){
    return '<article class="card gov-row gov-audit">'
      + '<div class="gov-row-h"><span class="gov-kind act">' + esc2(actLabelOf(a)) + '</span><b>' + esc2(a.title || a.targetId || '') + '</b><span class="gov-at">' + fullTime(a.at) + '</span></div>'
      + '<div class="gov-row-m">操作人 <b>' + esc2(a.actor || '') + '</b>' + (a.role ? '（' + esc2(a.role) + '）' : '')
      + (a.before || a.after ? ' · 变更：' + esc2(a.before || '—') + ' → ' + esc2(a.after || '—') : '')
      + (a.detail ? ' · ' + esc2(a.detail) : '') + '</div></article>';
  }

  /* ----------------------------------------------------------
     Views.review · 审核队列（管理员）/ 我的申诉（普通用户）
     ---------------------------------------------------------- */
  Views.modqueue = function(){
    ensureGov();
    if(!loaded()) return skelBox('审核队列 · 申诉中心');
    var adm = isAdm();
    if(serverMode() && !me()){
      return '<div class="idn-page">'
        + hero('REVIEW QUEUE · 审核与申诉', '审核队列 · 申诉中心', '举报 → 处置 → 申诉 → 复核，每一步都写入治理日志，公开可追溯。', '<button type="button" class="btn primary" data-act="net-login">登录后查看</button><button type="button" class="btn ghost" data-act="route" data-route="roles">四类身份与权限</button>')
        + '<div class="card idn-gate"><div class="idn-gate-ic">' + ICO('shield') + '</div><div class="idn-gate-tag">需要登录</div><h2>登录后才能处理举报或提交申诉</h2>'
        + '<p class="idn-gate-tip">管理领导 / 管理员账号进入审核队列；教师、家长账号可查看并提交自己的申诉。</p></div></div>';
    }
    var rps = reportsArr(), aps = appealsArr(), auds = auditsArr();
    var openRp = rps.filter(function(r){ return (r.status || 'open') === 'open'; });
    var openAp = aps.filter(function(a){ return a.status === 'open'; });
    var doneRp = rps.filter(function(r){ return (r.status || 'open') !== 'open'; });
    var body = '';
    if(adm){
      var tab = GOV.tab;
      if(['pending', 'reports', 'appeals', 'done', 'audit', 'real'].indexOf(tab) < 0) tab = 'reports';
      var MOD = window.MOD23 || null;
      if(MOD) MOD.ensure();
      var tabs = [
        ['pending', '待审内容', (MOD && MOD.total) || 0],
        ['reports', '待处理举报', openRp.length],
        ['appeals', '申诉复核', openAp.length],
        ['done', '已处理举报', doneRp.length],
        ['audit', '治理日志', auds.length],
        ['real', '实名认证', verifiedCount()]
      ];
      var tabBar = '<div class="gov-tabs" role="tablist">' + tabs.map(function(t){
        return '<button type="button" role="tab" aria-selected="' + (tab === t[0]) + '" class="gov-tab' + (tab === t[0] ? ' on' : '') + '" data-act="gov-tab" data-t="' + t[0] + '">' + t[1] + '<i>' + t[2] + '</i></button>';
      }).join('') + '</div>';
      if(tab === 'pending') body = MOD ? MOD.panelHtml() : emptyBox('check', '待审队列需要服务器模式', '请通过 server.py 启动后使用。');
      else if(tab === 'reports') body = openRp.length ? openRp.map(rpRow).join('') : emptyBox('check', '当前没有待处理举报', '新的举报会实时出现在这里；处理动作会自动写入治理日志。');
      else if(tab === 'appeals') body = openAp.length ? openAp.map(function(a){ return apRow(a, true); }).join('') : emptyBox('check', '没有待复核的申诉', '用户对处理结果有异议时可在「审核与申诉」提交申诉，管理员在这里复核。');
      else if(tab === 'done') body = doneRp.length ? doneRp.map(rpRow).join('') : emptyBox('doc', '还没有处理记录', '处理举报后，记录会保留在这里。');
      else if(tab === 'audit') body = auds.length ? '<div class="gov-timeline">' + auds.slice(0, 120).map(auditRow).join('') + '</div>' : emptyBox('shield', '暂无治理日志', '置顶、加精、锁定、移动板块、删除内容、处理举报、复核申诉等动作都会自动写入这里，只增不改。');
      else if(tab === 'real') body = realPanel();
      var stats = '<div class="idn-hero-side gov-side">'
        + '<div class="gov-side-n"><b>' + openRp.length + '</b><span>待处理举报</span></div>'
        + '<div class="gov-side-n"><b>' + openAp.length + '</b><span>待复核申诉</span></div>'
        + '<div class="gov-side-n"><b>' + auds.length + '</b><span>治理日志</span></div>'
        + '</div>';
      return '<div class="idn-page gov-page">'
        + hero('REVIEW QUEUE · 审核队列', '审核队列 · 举报与申诉', '举报 → 处置 → 申诉 → 复核，每一步都写入治理日志（只增不改），问题处理有据可查。', '<button type="button" class="btn ghost" data-act="route" data-route="community">返回 nhj 论坛</button><button type="button" class="btn ghost" data-act="route" data-route="leaderdesk">管理驾驶舱</button>', stats)
        + tabBar
        + '<div class="gov-body" role="tabpanel">' + body + '</div>'
        + '<div class="card gov-note">' + ICO('shield') + '<div><b>治理口径</b><span>治理动作仅管理员可执行；审计日志写入服务端 <code>social / audit_*</code>，只增不改、仅管理员可读。内容被删除后进入回收站，作者可在「审核与申诉」页提交申诉。</span></div></div>'
        + '</div>';
    }
    /* 普通登录用户：我的申诉 + 可申诉内容 */
    var mine = aps.filter(function(a){ return a.by === meName(); });
    var mineTargets = [];
    Object.keys(Social.posts || {}).forEach(function(id){
      var p = Social.posts[id];
      if(p && p.deleted && p.author === meName()){
        var has = aps.some(function(a){ return a.by === meName() && a.type === 'post' && a.targetId === p.id; });
        if(!has) mineTargets.push({ type: 'post', id: p.id, pid: p.id, title: p.title, at: p.at });
      }
    });
    Object.keys(Social.cmts || {}).forEach(function(pid){
      (Social.cmts[pid] || []).forEach(function(c){
        if(c && c.deleted && c.author === meName()){
          var has2 = aps.some(function(a){ return a.by === meName() && a.type === 'comment' && a.targetId === c.id; });
          if(!has2){ var p2 = findPost(pid); mineTargets.push({ type: 'comment', id: c.id, pid: pid, title: (p2 ? p2.title : '') + ' · 评论：' + String(c.text || '').slice(0, 30), at: c.at }); }
        }
      });
    });
    var tHtml = mineTargets.length ? mineTargets.map(function(t){
      return '<article class="card gov-row"><div class="gov-row-h"><span class="gov-kind">' + (t.type === 'post' ? '话题' : '评论') + '</span><b>' + esc2(t.title) + '</b>' + statusTag('resolved') + '</div>'
        + '<div class="gov-row-m">被删除时间：' + ago(t.at) + ' · 如认为处理有误，可提交申诉，由管理员复核</div>'
        + '<div class="gov-row-ops"><button type="button" class="btn xs primary" data-act="gov-ap-new" data-type="' + t.type + '" data-id="' + esc2(t.id) + '" data-pid="' + esc2(t.pid) + '" data-title="' + esc2(t.title) + '">我要申诉</button></div></article>';
    }).join('') : '';
    var myHtml = mine.length ? mine.map(function(a){ return apRow(a, false); }).join('') : '';
    return '<div class="idn-page gov-page">'
      + hero('MY APPEALS · 我的申诉', '我的申诉', '对处理结果有异议，可以在这里提交申诉；管理员复核后给出结论（成立则恢复内容），全程写入治理日志。', '<button type="button" class="btn ghost" data-act="route" data-route="community">返回 nhj 论坛</button>', '<div class="idn-hero-side gov-side"><div class="gov-side-n"><b>' + mine.length + '</b><span>我的申诉</span></div><div class="gov-side-n"><b>' + mine.filter(function(a){ return a.status === 'open'; }).length + '</b><span>待复核</span></div><div class="gov-side-n"><b>' + mine.filter(function(a){ return a.status === 'accepted'; }).length + '</b><span>申诉成立</span></div></div>')
      + '<div class="gov-sec-h">' + ICO('edit') + '可申诉的被处理内容 <i>' + mineTargets.length + '</i></div>'
      + (tHtml || emptyBox('check', '你目前没有被处理的内容', '如果将来你的话题或评论被删除，会出现在这里，可一键申诉。'))
      + '<div class="gov-sec-h">' + ICO('doc') + '我的申诉记录 <i>' + mine.length + '</i></div>'
      + (myHtml || emptyBox('doc', '还没有提交过申诉', '对处理结果有异议时，再提交即可。'))
      + '<div class="card gov-note">' + ICO('shield') + '<div><b>申诉流程</b><span>提交申诉 → 管理员复核 → 结论（成立：恢复内容并写入日志；驳回：保留处理并说明理由）。恶意或重复申诉会被忽略。</span></div></div>'
      + '</div>';
  };

  function emptyBox(ico, title, tip){
    return '<div class="card gov-empty">' + ICO(ico) + '<b>' + esc2(title) + '</b><span>' + esc2(tip) + '</span></div>';
  }
  function verifiedCount(){
    var n = 0;
    Object.keys(Social.users || {}).forEach(function(k){ if(Social.users[k] && Social.users[k].realname === true) n++; });
    return n;
  }
  function memberList(){
    var out = [];
    if(Social.members && Social.members.length){
      Social.members.forEach(function(m){ if(m && m.name) out.push({ name: m.name, role: m.role || '', subject: m.subject || '' }); });
    }
    if(!out.length){
      Object.keys(Social.users || {}).forEach(function(k){ if(Social.users[k]) out.push({ name: k, role: '', subject: '' }); });
    }
    return out;
  }
  function realPanel(){
    var ms = memberList();
    var rows = ms.map(function(m){
      var u = Social.users[m.name] || {};
      var ok = u.realname === true;
      return '<article class="card gov-row gov-real' + (ok ? ' is-on' : '') + '">'
        + '<div class="gov-row-h"><span class="gov-kind">' + (m.role === 'admin' ? '管理员' : '教师') + '</span><b>' + esc2(m.name) + '</b>' + (ok ? '<span class="gov-tag ok">已实名</span>' : '<span class="gov-tag warn">未实名</span>') + '</div>'
        + '<div class="gov-row-m">' + (m.subject ? '学科：' + esc2(m.subject) + ' · ' : '') + (ok ? '核验方式：' + esc2(u.realnameBy || '区级统一身份认证') + ' · ' + fullTime(u.realnameAt) : '尚未通过实名核验') + '</div>'
        + '<div class="gov-row-ops"><button type="button" class="btn xs ' + (ok ? 'ghost' : 'primary') + '" data-act="gov-real-toggle" data-name="' + esc2(m.name) + '">' + (ok ? '取消实名标记' : '标记为已实名') + '</button></div></article>';
    }).join('');
    return '<div class="card gov-sso" id="gov-sso">' + ICO('shield') + '<div><b>区级统一身份认证（OIDC）</b><span id="gov-sso-txt">正在读取对接状态…</span></div></div>'
      + rows + '<div class="card gov-note">' + ICO('shield') + '<div><b>说明</b><span>未配置区级统一身份认证环境变量时为演示模式：由管理员在这里为教师标记「已实名」，前台徽章显示「已实名」。接入后，以统一身份认证返回的实名核验结果为准，本人无法自行勾选（服务端校验已强制）。</span></div></div>';
  }
  function loadSsoBox(){
    var box = document.getElementById('gov-sso-txt');
    if(!box || !serverMode() || !Net.req) return;
    Net.req('auth/sso/config').then(function(d){
      if(!d || !d.ok) return;
      var c = d.sso || {};
      box.textContent = (c.enabled ? '已接入' : '演示模式（未配置环境变量）') + ' · 服务提供方：' + (c.provider || '') + ' · 回调地址：' + (c.redirectUri || '') + ' · 已实名 ' + (d.verified || 0) + ' 人';
    }, function(){});
  }

  /* ------------------ 审核页动作 ------------------ */
  Actions['gov-tab'] = function(ds){ GOV.tab = ds.t || 'reports'; if(ds.t === 'real') setTimeout(loadSsoBox, 60); if(ds.t === 'pending' && window.MOD23) MOD23.ensure(true); App.render(); };
  Actions['gov-rp-goto'] = function(ds){
    if(App.route !== 'community') location.hash = '#/community';
    setTimeout(function(){ if(window.Actions && Actions['cm-open']) Actions['cm-open']({ id: ds.pid }); }, 120);
  };
  Actions['gov-rp'] = function(ds){
    if(!isAdm()){ toast('只有管理员可以处理举报'); return; }
    var r = (Social.reports || {})[ds.id];
    if(!r){ toast('举报记录不存在'); return; }
    var op = ds.op;
    function finish(status, extra){
      r.status = status; r.handledBy = meName(); r.handledAt = nowIso();
      return Social.putReport(r).then(function(){ return extra ? extra() : null; });
    }
    if(op === 'del'){
      if(!window.confirm('确认删除被举报的' + (r.type === 'post' ? '话题' : '评论') + '吗？删除后进入回收站，作者可申诉恢复。')) return;
      var chain;
      if(r.type === 'post'){
        var p = findPost(r.targetId);
        if(!p){ toast('话题不存在'); return; }
        p.deleted = true; chain = Social.putPost(p);
      }else{
        var pid = r.postId || r.targetId;
        var arr = (Social.cmts[pid] || []).slice();
        var c = arr.filter(function(x){ return x.id === r.targetId; })[0];
        if(!c){ toast('评论不存在'); return; }
        c.deleted = true; chain = Social.putComments(pid, arr);
      }
      chain.then(function(){
        return finish('resolved', function(){
          return window.GovAudit('report_delete', '举报·删除违规内容', { target: r.type, targetId: r.targetId, reportId: r.id, pid: r.postId || (r.type === 'post' ? r.targetId : ''), title: (r.type === 'post' ? '话题' : '评论') + ' · ' + (r.reason || ''), before: '正常显示', after: '已删除（作者可申诉）', detail: '举报原因：' + (r.reason || '') });
        });
      }).then(function(){ toast('已删除违规内容并标记为已处理'); App.render(); }, function(e){ toast(e.message || '操作失败'); });
      return;
    }
    var st = op === 'dismiss' ? 'dismissed' : 'resolved';
    finish(st, function(){
      return window.GovAudit(st === 'resolved' ? 'report_resolve' : 'report_dismiss', st === 'resolved' ? '举报·标记已处理' : '举报·忽略', { target: 'report', targetId: r.id, reportId: r.id, pid: r.postId || (r.type === 'post' ? r.targetId : ''), title: r.reason || '举报', detail: (r.type === 'post' ? '话题' : '评论') + ' 举报：' + (r.reason || '') + (st === 'resolved' ? ' → 已处理' : ' → 忽略') });
    }).then(function(){ toast(st === 'resolved' ? '已标记为已处理' : '已忽略该举报'); App.render(); }, function(e){ toast(e.message || '操作失败'); });
  };
  Actions['gov-ap-new'] = function(ds){
    openModal('<div class="modal-head"><h3>' + ICO('edit') + '提交申诉</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="cm-form"><div class="cm-form-tip">' + ICO('shield') + '申诉对象：<b>' + esc2(ds.title || '') + '</b>（' + (ds.type === 'post' ? '话题' : '评论') + '）。请如实说明理由，管理员会逐条复核。</div>'
      + '<div class="cm-form-row"><label for="gov-ap-reason">申诉理由</label><textarea id="gov-ap-reason" rows="4" maxlength="500" placeholder="例如：内容没有违反社区公约，属于正常教学讨论；或已与举报人沟通澄清。"></textarea></div>'
      + '<div class="modal-foot"><button type="button" class="btn" data-act="close-modal">取消</button>'
      + '<button type="button" class="btn primary" data-act="gov-ap-submit" data-type="' + esc2(ds.type) + '" data-id="' + esc2(ds.id) + '" data-pid="' + esc2(ds.pid) + '" data-title="' + esc2(ds.title || '') + '">提交申诉</button></div></div>');
  };
  Actions['gov-ap-submit'] = function(ds){
    if(serverMode() && !me()){ toast('请先登录'); return; }
    var reason = ((document.getElementById('gov-ap-reason') || {}).value || '').trim();
    if(reason.length < 5){ toast('请填写至少 5 个字的申诉理由'); return; }
    if(reason.length > 500) reason = reason.slice(0, 500);
    var ap = { id: newId('ap_'), type: ds.type, targetId: ds.id, postId: ds.pid || '', reportId: '', by: meName() || '本地用户', reason: reason, at: nowIso(), status: 'open', title: String(ds.title || '').slice(0, 120) };
    Social.putAppeal(ap).then(function(){
      closeModal();
      toast('申诉已提交，管理员复核后会给出结论');
      GOV.tab = 'appeals';
      if(App.route === 'modqueue') App.render();
    }, function(e){ toast((e && e.message) || '提交失败'); });
  };
  Actions['gov-ap'] = function(ds){
    if(!isAdm()){ toast('只有管理员可以复核申诉'); return; }
    var a = (Social.appeals || {})[ds.id];
    if(!a || a.status !== 'open'){ toast('申诉不存在或已复核'); return; }
    var ok = ds.op === 'accepted';
    var note = '';
    try{ note = (window.prompt(ok ? '申诉成立：填写复核说明（可选），确认后将恢复被删除的内容' : '驳回申诉：填写驳回理由（可选）', ok ? '经复核，内容未违反社区公约，恢复显示' : '经复核，维持原处理') || '').slice(0, 200); }catch(e){ note = ''; }
    var chain = Promise.resolve();
    if(ok){
      if(a.type === 'post'){
        var p = findPost(a.targetId);
        if(p){ p.deleted = false; chain = Social.putPost(p); }
      }else{
        var pid = a.postId || a.targetId;
        var arr = (Social.cmts[pid] || []).slice();
        var c = arr.filter(function(x){ return x.id === a.targetId; })[0];
        if(c){ c.deleted = false; chain = Social.putComments(pid, arr); }
      }
    }
    chain.then(function(){
      a.status = ds.op; a.handledBy = meName(); a.handledAt = nowIso(); a.handleNote = note; a.result = ok ? '申诉成立，已恢复内容' : '申诉驳回，维持原处理';
      return Social.putAppeal(a);
    }).then(function(){
      return window.GovAudit(ok ? 'appeal_accept' : 'appeal_reject', ok ? '申诉·成立并恢复内容' : '申诉·驳回维持处理', { target: a.type, targetId: a.targetId, pid: a.postId || '', title: a.title || a.targetId, before: '已删除（申诉中）', after: ok ? '已恢复显示' : '维持删除', detail: '申诉人 ' + (a.by || '') + '：' + (a.reason || '').slice(0, 60) + (note ? '；复核说明：' + note : '') });
    }).then(function(){
      toast(ok ? '申诉成立，内容已恢复' : '已驳回申诉并保留原处理');
      App.render();
    }, function(e){ toast((e && e.message) || '操作失败'); });
  };
  Actions['gov-real-toggle'] = function(ds){
    if(!isAdm()){ toast('只有管理员可以进行实名校验'); return; }
    var name = ds.name;
    if(!name) return;
    var u = Social.users[name] || { name: name };
    var on = u.realname !== true;
    u.realname = on;
    u.realnameBy = on ? '区级统一身份认证（管理员核验）' : '';
    u.realnameAt = on ? nowIso() : '';
    u.verifyMethod = on ? 'admin' : '';
    Social.putUser(u).then(function(){
      return window.GovAudit('verify_real', '实名校验', { target: 'user', targetId: name, title: name, before: on ? '未实名' : '已实名', after: on ? '已实名' : '取消实名', detail: on ? '管理员核验通过（演示模式，接入区级统一身份认证后以其返回结果为准）' : '取消实名标记' });
    }).then(function(){
      toast(on ? '已标记为「已实名」' : '已取消实名标记');
      App.render();
    }, function(e){ toast((e && e.message) || '操作失败'); });
  };

  /* ----------------------------------------------------------
     Views.trust · 信任等级与自动晋升（TL0–TL4）
     ---------------------------------------------------------- */
  var TL = [
    { lv: 0, code: 'TL0', name: '新苗', min: 0,   desc: '刚刚加入社区，多看看、多回复', auto: '注册即获得' },
    { lv: 1, code: 'TL1', name: '青芽', min: 6,   desc: '已经迈出第一步，继续参与讨论', auto: '累计 6 积分自动晋升' },
    { lv: 2, code: 'TL2', name: '小树', min: 24,  desc: '稳定的社区贡献者，能发起有价值的讨论', auto: '累计 24 积分自动晋升' },
    { lv: 3, code: 'TL3', name: '栋梁', min: 70,  desc: '社区骨干，常被同事点赞与采纳', auto: '累计 70 积分自动晋升' },
    { lv: 4, code: 'TL4', name: '领航', min: 150, desc: '社区引路人，带动整个校园的分享氛围', auto: '累计 150 积分自动晋升' }
  ];
  function statsFor(name){ return (window.Social && Social.statsFor) ? Social.statsFor(name) : { points: 0, posts: 0, comments: 0, postLikes: 0, commentLikes: 0, reactsReceived: 0, polls: 0 }; }
  function levelFor(s){
    var cur = TL[0], next = null;
    for(var i = 0; i < TL.length; i++){ if(s.points >= TL[i].min) cur = TL[i]; else { next = TL[i]; break; } }
    return { cur: cur, next: next };
  }
  Views.trust = function(){
    ensureGov();
    if(!loaded()) return skelBox('信任等级与自动晋升');
    var my = meName();
    var mySt = my ? statsFor(my) : null;
    var myLv = mySt ? levelFor(mySt) : null;
    var prog = '';
    if(myLv){
      var cur = myLv.cur, nxt = myLv.next;
      var pct = nxt ? Math.max(4, Math.min(100, Math.round((mySt.points - cur.min) / (nxt.min - cur.min) * 100))) : 100;
      prog = '<div class="card tr-me">'
        + '<div class="tr-me-h"><div><span class="tr-pill">' + cur.code + ' · ' + cur.name + '</span><b>' + esc2(my) + '</b></div><div class="tr-pts"><b>' + mySt.points + '</b><span>社区积分</span></div></div>'
        + '<div class="tr-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="信任等级进度"><i style="width:' + pct + '%"></i></div>'
        + '<div class="tr-me-f">' + (nxt ? '距离 <b>' + nxt.code + ' · ' + nxt.name + '</b> 还差 <b>' + (nxt.min - mySt.points) + '</b> 积分（' + nxt.auto + '）' : '已达到最高信任等级 <b>TL4 · 领航</b>') + '</div>'
        + '<div class="tr-me-grid"><div><b>' + mySt.posts + '</b><span>发帖</span></div><div><b>' + mySt.comments + '</b><span>回帖</span></div><div><b>' + (mySt.postLikes + mySt.commentLikes) + '</b><span>获赞</span></div><div><b>' + mySt.reactsReceived + '</b><span>获表情回应</span></div><div><b>' + mySt.polls + '</b><span>发起投票</span></div></div>'
        + '</div>';
    } else {
      prog = '<div class="card tr-guest">' + ICO('users') + '<div><b>登录后查看你的信任等级</b><span>系统会按你的发帖、回帖、获赞与表情回应自动计算积分，达到门槛自动晋升，无需申请。</span></div><button type="button" class="btn primary" data-act="net-login">登录 / 注册</button></div>';
    }
    var ladder = '<div class="tr-ladder">' + TL.map(function(t){
      var on = myLv && myLv.cur.lv === t.lv;
      return '<article class="card tr-lv' + (on ? ' on' : '') + '">'
        + '<div class="tr-lv-top"><span class="tr-code">' + t.code + '</span>' + (on ? '<i class="tr-cur">当前</i>' : '') + '</div>'
        + '<b class="tr-lv-n">' + t.name + '</b><p>' + t.desc + '</p>'
        + '<div class="tr-lv-f"><span>门槛 ' + t.min + ' 分</span><span>' + t.auto + '</span></div></article>';
    }).join('') + '</div>';
    var rules = [['发布话题', '+6'], ['发表回复 / 楼中楼', '+2'], ['话题或回复被点赞', '+2'], ['收到表情回应', '+1'], ['发起投票', '+3']];
    var ruleHtml = '<div class="card tr-rules"><h4>' + ICO('chart') + '积分规则（自动累计）</h4><div class="tr-rule-grid">' + rules.map(function(r){ return '<div><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('') + '</div>'
      + '<p class="tr-note">积分 = 发帖×6 + 回帖×2 + 获赞×2 + 获表情回应×1 + 发起投票×3，由 <code>Social.statsFor()</code> 实时计算；删除的内容不计分。等级与徽章自动计算、自动晋升，不设人工审批；版务与治理权限另由岗位身份（管理员 / 认证教师 / 家长 / 访客）决定，不由等级授予。</p></div>';
    var names = {};
    Object.keys(Social.posts || {}).forEach(function(id){ var p = Social.posts[id]; if(p && !p.deleted && p.author) names[p.author] = 1; });
    Object.keys(Social.cmts || {}).forEach(function(pid){ (Social.cmts[pid] || []).forEach(function(c){ if(c && !c.deleted && c.author) names[c.author] = 1; }); });
    (Social.members || []).forEach(function(m){ if(m && m.name) names[m.name] = 1; });
    if(my) names[my] = 1;
    var board = Object.keys(names).map(function(n){
      var s = statsFor(n), l = levelFor(s);
      return { name: n, s: s, l: l.cur };
    }).sort(function(a, b){ return b.s.points - a.s.points; }).slice(0, 10);
    var maxP = Math.max(1, board.length ? board[0].s.points : 1);
    var boardHtml = board.length ? board.map(function(x, i){
      var u = (Social.users || {})[x.name] || {};
      return '<div class="tr-rank' + (x.name === my ? ' me' : '') + '"><i>' + (i + 1) + '</i>'
        + '<span class="tr-rk-n"><b>' + esc2(x.name) + '</b>' + (u.realname === true ? '<em class="tr-real">已实名</em>' : '') + '<small>' + x.l.code + ' · ' + x.l.name + '</small></span>'
        + '<span class="tr-rk-bar"><i style="width:' + Math.round(x.s.points / maxP * 100) + '%"></i></span>'
        + '<span class="tr-rk-p"><b>' + x.s.points + '</b> 分</span></div>';
    }).join('') : emptyBox('doc', '暂无排名数据', '有成员发帖或回帖后，贡献榜会自动出现。');
    return '<div class="idn-page gov-page tr-page">'
      + hero('TRUST LEVELS · 信任等级', '信任等级与自动晋升', '对标 Discourse 的信任等级：用「发帖 + 回帖 + 获赞 + 表情回应」累积积分，达到门槛自动晋升 TL0–TL4，并自动点亮对应徽章。', '<button type="button" class="btn primary" data-act="route" data-route="community">去 nhj 发帖攒积分</button><button type="button" class="btn ghost" data-act="route" data-route="roles">身份与权限</button>', myLv ? '<div class="idn-hero-side gov-side"><div class="gov-side-n"><b>' + myLv.cur.code + '</b><span>' + myLv.cur.name + ' · ' + mySt.points + ' 分</span></div></div>' : '')
      + prog + ladder + '<div class="tr-two">' + ruleHtml
      + '<div class="card tr-board"><h4>' + ICO('award') + '贡献榜 · 自动等级</h4>' + boardHtml + '</div></div>'
      + '</div>';
  };

  /* ----------------------------------------------------------
     Views.apidocs · API 文档与开放接口
     ---------------------------------------------------------- */
  var API_ROWS = [
    ['GET', '/api/open/meta', '开放接口元信息：话题总数、各板块与二级分类数量', '无需登录'],
    ['GET', '/api/open/topics', '公开话题列表：limit(1-50) / board(edu|tech|media|study|wb) / sub(code|net|office|ai) / sort(new|hot)', '无需登录'],
    ['GET', '/api/ping', '服务连通性与公开统计（版本、用户数、话题数）', '无需登录'],
    ['GET', '/api/health', '健康检查：运行状态、版本、数据库体积、磁盘剩余', '无需登录'],
    ['GET', '/api/kv?ns=social', '读取社区文档库（话题 post_ / 评论 cmt_ / 举报 report_ / 审计 audit_ 仅管理员）', '部分需登录'],
    ['POST', '/api/kv', '写入文档库（ns / k / v），服务端逐键校验结构、权限与限流', 'X-Token'],
    ['GET', '/api/ai/config', 'AI 助教「小丹」配置：提示词与约束、知识库规模、外部模型开关状态、数据口径', '无需登录'],
    ['GET', '/api/ai/teach/config', '五育评语与讲评的配置：五育标签与提示词、错因分类、数据出校开关状态（提示词公开可查）', '可选登录'],
    ['POST', '/api/ai/wuyu', '生成五育评语草稿（body: alias / tags / extra / style），只发代号与标签，不发送真实姓名', 'X-Token（教师/管理员，限流 30 次/分）'],
    ['POST', '/api/ai/wuyu/<id>/approve', '教师终审评语入库（body: final / note / beforeMin / afterMin），记录修订与哈希，并记入时间账', 'X-Token（教师/管理员）'],
    ['POST', '/api/ai/lessons/photo', '上传作业/试卷照片（dataUrl，≤3MB），开启视觉模型时识别错题，未开启则只在校内留档', 'X-Token（教师/管理员，限流 20 次/分）'],
    ['POST', '/api/ai/lessons/gen', '按错题表生成讲评提纲 + 分层练习（body: items / classSize / beforeMin），返回草稿与耗时', 'X-Token（教师/管理员，限流 20 次/分）'],
    ['POST', '/api/ai/lessons/<id>/approve', '教师修订后审核入库（body: final 对象 / note / beforeMin / afterMin），写入资源库并留痕', 'X-Token（教师/管理员）'],
    ['POST', '/api/ai/lessons/<id>/reject', '驳回 AI 讲评草稿，不进入资源库', 'X-Token（教师/管理员）'],
    ['GET', '/api/ai/lessons?status=approved', '资源库中已审核入库的 AI 讲评（教师终审版本）', '登录'],
    ['GET', '/api/ai/wuyu?status=all', '五育评语库（草稿 / 已终审，含审阅人与修订留痕）', 'X-Token（教师/管理员）'],
    ['GET', '/api/ai/evidence', '真实使用证据聚合：时间账 / 参与账 / AI 账 / 反馈账（匿名聚合）', '公开只读'],
    ['POST', '/api/ai/evidence/time', '记录使用前/后耗时（body: scene / beforeMin / afterMin / note）', 'X-Token（教师/管理员）'],
    ['POST', '/api/ai/evidence/voice', '提交反馈原话（body: role / text / consent=true），署名自动匿名化为「某学科教师」等', 'X-Token（限流 10 次/分）'],
    ['POST', '/api/ai/ask', '向 AI 助教提问（body: q / as），返回带出处的回答并进入教师审核队列；敏感与未命中自动转人工', 'X-Token（限流 12 次/分）'],
    ['GET', '/api/ai/qas?status=published', '已公开问答（家长/学生提问脱敏）；教师 / 管理员可查 pending / escalated / rejected', '公开（审核态需教师）'],
    ['POST', '/api/ai/qas/<id>/review', '教师审核：发布 / 修订发布 / 驳回 / 转人工（body: op / answer / note），动作写入治理日志', '教师 / 管理员'],
    ['POST', '/api/ai/qas/<id>/feedback', '对已公开回答反馈「有帮助 / 没帮助」，用于满意度统计', 'X-Token'],
    ['GET', '/api/ai/stats', 'AI 助教效果统计：提问量、自动解决率、转人工率、平均耗时、满意度、来源分布', '无需登录'],
    ['GET', '/api/auth/sso/config', '区级统一身份认证（OIDC）对接状态与配置说明', '无需登录'],
    ['GET', '/api/members', '成员目录（姓名 / 角色 / 学科）', '需登录'],
    ['POST', '/api/auth/login', '登录换取 Token（body: name / code），后续请求带 X-Token', '—']
  ];
  function apiRows(){
    return API_ROWS.map(function(r){
      return '<tr><td><span class="api-m api-' + r[0].toLowerCase() + '">' + r[0] + '</span></td><td><code>' + esc2(r[1]) + '</code></td><td>' + esc2(r[2]) + '</td><td>' + esc2(r[3]) + '</td></tr>';
    }).join('');
  }
  Views.apidocs = function(){
    ensureGov();
    var origin = (location && location.origin && location.origin !== 'null') ? location.origin : 'http://localhost:5173';
    var base = origin + '/api';
    var acts = '<button type="button" class="btn primary" data-act="api-try" data-url="open/meta">试一下 /api/open/meta</button>'
      + '<button type="button" class="btn ghost" data-act="api-try" data-url="open/topics?limit=5&amp;board=tech&amp;sort=new">试一下 /api/open/topics</button>'
      + '<button type="button" class="btn ghost" data-act="api-try" data-url="auth/sso/config">试一下 /api/auth/sso/config</button>';
    var curl = 'curl "' + base + '/open/topics?limit=5&board=tech&sub=code&sort=new"';
    return '<div class="idn-page gov-page api-page">'
      + hero('OPEN API · 开放接口', 'API 文档与开放接口', '开放接口为公开只读 JSON，允许跨域（CORS *），无需 Token；写操作仍走站内登录态与服务端逐键校验。', acts)
      + '<div class="api-grid">'
      +   '<div class="card api-card"><h4>' + ICO('cloud') + '基础信息</h4>'
      +     '<div class="api-kv"><span>Base URL</span><code>' + esc2(base) + '</code></div>'
      +     '<div class="api-kv"><span>数据格式</span><code>application/json; charset=utf-8</code></div>'
      +     '<div class="api-kv"><span>跨域</span><code>Access-Control-Allow-Origin: *</code></div>'
      +     '<div class="api-kv"><span>写操作鉴权</span><code>X-Token: &lt;登录返回的 token&gt;</code></div>'
      +     '<div class="api-kv"><span>版本</span><code>v17.0 · 字段向后兼容</code></div>'
      +   '</div>'
      +   '<div class="card api-card"><h4>' + ICO('doc') + '调用示例（curl）</h4>'
      +     '<pre class="api-code">' + esc2(curl) + '\n\n# 热门话题（按点赞 + 浏览 + 评论综合排序）\ncurl "' + base + '/open/topics?limit=10&sort=hot"\n\n# 仅编程开发\ncurl "' + base + '/open/topics?board=tech&sub=code"</pre>'
      +     '<p class="tr-note">返回字段：id / title / board / sub / tags / author / at / views / likes / comments / pinned / essence / locked / url。</p>'
      +   '</div>'
      + '</div>'
      + '<div class="card api-table-wrap"><h4>' + ICO('grid') + '接口一览</h4><div class="api-table-scroll"><table class="idn-table api-table"><thead><tr><th>方法</th><th>路径</th><th>用途</th><th>鉴权</th></tr></thead><tbody>' + apiRows() + '</tbody></table></div></div>'
      + '<div class="card api-out-card"><div class="api-out-h"><b>' + ICO('edit') + '在线试调</b><span id="api-out-hint">点击上方「试一下」按钮，返回结果会显示在这里</span></div><pre class="api-code api-out" id="api-out" aria-live="polite">// 尚未调用</pre></div>'
      + '<div class="card api-sso-card" id="api-sso">' + ICO('shield') + '<div><b>区级统一身份认证（OIDC）对接</b><span id="api-sso-txt">正在读取 /api/auth/sso/config …</span></div></div>'
      + '<div class="card gov-note">' + ICO('shield') + '<div><b>使用条款</b><span>开放接口仅提供公开话题摘要，不含私信、举报、申诉、审计日志与成员隐私信息；请勿高频抓取（建议 ≤ 1 次/秒），转载或引用请注明「燕丹学校教学工作台 nhj」。</span></div></div>'
      + '</div>';
  };
  function trySso(){
    var el = document.getElementById('api-sso-txt');
    if(!el) return;
    if(!serverMode() || !Net.req || typeof fetch !== 'function'){ el.textContent = '单文件演示版未连接服务器，此接口在部署后的服务器模式可用。'; return; }
    Net.req('auth/sso/config').then(function(d){
      var c = (d && d.sso) || {};
      el.textContent = (d && d.ok ? '状态：' + (c.enabled ? '已接入' : '演示模式（未配置环境变量）') : '读取失败')
        + ' · 提供方：' + (c.provider || '') + ' · Issuer：' + (c.issuer || '（未配置 SSO_ISSUER）')
        + ' · 回调：' + (c.redirectUri || '') + ' · 已实名 ' + ((d && d.verified) || 0) + ' 人。' + (c.note || '');
    }, function(){ el.textContent = '读取失败（离线或本地演示模式）'; });
  }
  Actions['api-try'] = function(ds){
    var out = document.getElementById('api-out'), hint = document.getElementById('api-out-hint');
    var url = ds.url || 'open/meta';
    if(!serverMode() || !Net.req){ if(out) out.textContent = '// 单文件演示版为本地存储模式，未启动后端服务；部署或本机运行 server.py 后即可在线试调。'; if(hint) hint.textContent = '本地演示模式'; return; }
    if(out) out.textContent = '// 请求中…';
    if(hint) hint.textContent = 'GET /api/' + url;
    Net.req(url).then(function(d){
      if(out) out.textContent = JSON.stringify(d, null, 2);
      if(hint) hint.textContent = '调用成功 · ' + new Date().toLocaleTimeString();
    }, function(e){
      if(out) out.textContent = '// 调用失败：' + ((e && e.message) || '网络异常');
    });
  };
  /* 页面渲染后按需刷新 SSO 展示 */
  var _origRenderDone = null;
  if(window.MutationObserver && document && document.body){
    try{
      var mo = new MutationObserver(function(){
        if(window.App && App.route === 'apidocs'){ if(document.getElementById('api-sso-txt') && document.getElementById('api-sso-txt').textContent.indexOf('正在读取') > -1) trySso(); }
        if(window.App && App.route === 'modqueue' && document.getElementById('gov-sso-txt') && document.getElementById('gov-sso-txt').textContent.indexOf('正在读取') > -1) loadSsoBox();
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }catch(e){}
  }

  /* ----------------------------------------------------------
     Views.govconfig · 治理设置（版主名单后台可配 + 身份权限矩阵可视化）
     ---------------------------------------------------------- */
  var GC = window.GC || (window.GC = { mods: null, perm: null, dirty: false });
  var BOARD_LIST = [['edu', '教育教学'], ['media', '影音分享'], ['tech', '电脑技术'], ['wb', 'WorkBuddy 社区']];
  function gcDraft(){
    if(!GC.mods || !GC.perm){
      var c = (window.Identity && Identity.config) ? Identity.config() : { mods: {}, perm: {} };
      GC.mods = JSON.parse(JSON.stringify(c.mods || {}));
      GC.perm = JSON.parse(JSON.stringify(c.perm || {}));
      GC.dirty = false;
    }
  }
  function gcGate(){
    if(window.Identity && Identity.can && !Identity.can('leaderdesk')){
      return '<div class="idn-page"><div class="idn-gate card"><div class="idn-gate-ic">' + ICO('shield') + '</div><div class="idn-gate-tag">治理设置 · 需要「管理领导」身份</div>'
        + '<h2>版主名单与权限矩阵由管理领导维护</h2><p class="idn-gate-tip">这里是后台配置页：调整各板块版主与四类身份的能力开关，保存后全站立即生效，并写入治理日志。</p>'
        + '<div class="idn-gate-acts"><button type="button" class="btn primary" data-act="idn-switch">切换账号 / 登录</button><button type="button" class="btn ghost" data-act="route" data-route="roles">查看四类身份与权限</button></div></div></div>';
    }
    return '';
  }
  function aiCfgPanel(){
    var c = GC.aiCfg;
    if(!c){
      if(serverMode() && me() && !GC.aiLoading){
        GC.aiLoading = true;
        Net.req('ai/config').then(function(d){
          GC.aiLoading = false;
          if(d && d.ok){ GC.aiCfg = d; if(App.route === 'govconfig') App.render(); }
        }, function(){ GC.aiLoading = false; });
      }
      return '<div class="gc-sec-h">' + ICO('bulb') + '三、AI 助教「小丹」设置 <small>数据是否出校的开关、欢迎语与联系方式</small></div><div class="card idn-skel"></div>';
    }
    var ext = c.external || {};
    var kb = c.kb || {};
    return '<div class="gc-sec-h">' + ICO('bulb') + '三、AI 助教「小丹」设置 <small>数据是否出校的开关、欢迎语与联系方式</small></div>'
      + '<div class="card gc-ai-card">'
      + '<div class="gc-ai-row"><div><b>外部模型（可选）</b><span>默认关闭：只在校内服务器做本地检索增强，数据不出校。只有在服务器环境变量配置了 <code>AI_BASE_URL</code> / <code>AI_API_KEY</code> / <code>AI_MODEL</code> 后，打开此开关才会调用外部模型，且只发送检索到的校内公开资料片段与问题本身。</span></div>'
      + '<label class="gc-sw' + (ext.enabled ? ' on' : '') + '"><input type="checkbox" id="gc-ai-ext"' + (ext.enabled ? ' checked' : '') + '><i></i></label></div>'
      + '<div class="gc-ai-row"><div><b>外部接口状态</b><span>' + (ext.configured ? '已配置环境变量 · 模型：' + esc2(ext.model || '') : '未配置环境变量（当前为本地检索增强，离线可用）') + ' · 知识库共 ' + (kb.total || 0) + ' 条（常见问题 ' + (kb.faq || 0) + ' / 通知 ' + (kb.notice || 0) + ' / 作业 ' + (kb.homework || 0) + ' / 话题 ' + (kb.topic || 0) + ' / 作息 ' + (kb.schedule || 0) + '）</span></div></div>'
      + '<div class="gc-ai-row"><div><b>欢迎语</b><span>显示在 AI 助教页顶部，建议说明「标注出处 + 老师审核」</span></div><input class="gc-ai-inp" id="gc-ai-welcome" maxlength="140" value="' + esc2(c.welcome || '') + '"></div>'
      + '<div class="gc-ai-row"><div><b>人工联系方式</b><span>家长转人工时提示的联系方式</span></div><input class="gc-ai-inp" id="gc-ai-contact" maxlength="80" value="' + esc2(c.contact || '') + '"></div>'
      + '<div class="gc-ai-f"><span class="gc-legend"><span>提示词、约束、few-shot 与拒答规则可在 <a href="#/ai" data-act="route" data-route="ai">AI 助教页</a> 查看；修改会写入治理日志。</span></span>'
      + '<button type="button" class="btn primary" data-act="gc-ai-save">保存 AI 设置</button></div>'
      + '</div>';
  }
  Views.govconfig = function(){
    ensureGov();
    var g = gcGate();
    if(g) return g;
    gcDraft();
    var members = memberList();
    var allNames = members.map(function(m){ return m.name; });
    var modsHtml = BOARD_LIST.map(function(b){
      var list = GC.mods[b[0]] || [];
      var chips = list.length ? list.map(function(n){
        return '<span class="gc-chip">' + esc2(n) + '<button type="button" class="gc-chip-x" data-act="gc-mod-del" data-b="' + b[0] + '" data-name="' + esc2(n) + '" aria-label="移除版主 ' + esc2(n) + '" title="移除">×</button></span>';
      }).join('') : '<span class="gc-none">暂未配置版主</span>';
      var opts = allNames.filter(function(n){ return list.indexOf(n) < 0; }).map(function(n){ return '<option value="' + esc2(n) + '">' + esc2(n) + '</option>'; }).join('');
      var extra = allNames.length === 0 ? '<input class="sj-inp" id="gc-add-custom-' + b[0] + '" placeholder="输入姓名" maxlength="24">' : '<select class="sj-sel" id="gc-add-' + b[0] + '" aria-label="选择要添加的版主">' + (opts || '<option value="">（成员均已担任）</option>') + '</select>';
      return '<div class="gc-board"><div class="gc-board-h"><span class="gov-kind">' + b[1] + '</span><b>' + list.length + ' 位版主</b></div>'
        + '<div class="gc-chips">' + chips + '</div>'
        + '<div class="gc-add">' + extra + '<button type="button" class="btn sm primary" data-act="gc-mod-add" data-b="' + b[0] + '">＋ 添加版主</button></div></div>';
    }).join('');
    var permHtml = '<div class="api-table-scroll"><table class="idn-table gc-matrix"><thead><tr><th>能力 / 身份</th>'
      + ['leader', 'teacher', 'family', 'visitor'].map(function(id){ return '<th class="' + (Identity.of() === id ? 'cur' : '') + '"><span class="gc-id">' + esc2(Identity.IDS[id].name) + '</span><small>' + esc2(Identity.IDS[id].page) + '</small></th>'; }).join('') + '</tr></thead><tbody>';
    Identity.CAP_ROWS.forEach(function(row){
      var cap = row[0], label = row[1];
      permHtml += '<tr><td>' + esc2(label) + '</td>' + ['leader', 'teacher', 'family', 'visitor'].map(function(id){
        var locked = (id === 'leader' && (cap === 'leaderdesk' || cap === 'moderate')) || (id === 'visitor' && ['post', 'moderate', 'leaderdesk', 'familyzone', 'teacherspace'].indexOf(cap) > -1);
        var on = !!(GC.perm[id] && GC.perm[id][cap]);
        return '<td class="' + (Identity.of() === id ? 'cur' : '') + '"><label class="gc-sw' + (on ? ' on' : '') + (locked ? ' locked' : '') + '" title="' + (locked ? '安全底线：不可关闭' : '') + '">'
          + '<input type="checkbox" data-act="gc-perm" data-r="' + id + '" data-c="' + cap + '"' + (on ? ' checked' : '') + (locked ? ' disabled' : '') + ' aria-label="' + esc2(Identity.IDS[id].name + '：' + label) + '"><i></i></label></td>';
      }).join('') + '</tr>';
    });
    permHtml += '</tbody></table></div>';
    return '<div class="idn-page gov-page gc-page">'
      + hero('GOVERNANCE SETTINGS · 治理设置', '治理设置 · 版主名单与权限矩阵', '把原先写在前端常量的版主名单与身份权限矩阵挪到后台：按板块增删版主、按身份勾选能力，保存即写入 KV(ns=board) 并全站生效，同时记入治理日志。', '<button type="button" class="btn ghost" data-act="route" data-route="leaderdesk">返回管理驾驶舱</button><button type="button" class="btn ghost" data-act="gc-reload">重新读取配置</button>', '<div class="idn-hero-side gov-side"><div class="gov-side-n"><b>' + Object.keys(GC.mods).reduce(function(n, k){ return n + (GC.mods[k] || []).length; }, 0) + '</b><span>版主任职</span></div><div class="gov-side-n"><b>' + Object.keys(GC.perm.leader || {}).filter(function(k){ return GC.perm.leader[k]; }).length + '</b><span>领导权限项</span></div></div>')
      + '<div class="gc-sec-h">' + ICO('users') + '一、版主名单 <small>按板块增删，保存后论坛卡片 / 侧栏 / 板块头衔立即更新</small></div>'
      + '<div class="gc-boards">' + modsHtml + '</div>'
      + '<div class="gc-sec-h">' + ICO('shield') + '二、身份权限矩阵 <small>勾选后点「保存权限矩阵」，页面门禁与能力对照表同步生效</small>'
      +   '<span class="gc-dirty" id="gc-dirty">' + (GC.dirty ? '有未保存的更改' : '') + '</span></div>'
      + '<div class="card gc-permcard">' + permHtml
      +   '<div class="gc-perm-f"><div class="gc-legend"><span><i class="gc-lock"></i>锁定项为安全底线（管理领导保留驾驶舱与审核；浏览者不可发帖 / 审核 / 进驾驶舱）</span></div>'
      +     '<div class="gc-btns"><button type="button" class="btn ghost" data-act="gc-reset">恢复默认配置</button><button type="button" class="btn primary" data-act="gc-perm-save">保存权限矩阵</button></div></div>'
      + '</div>'
      + aiCfgPanel()
      + '<div class="card gov-note">' + ICO('bulb') + '<div><b>配置口径</b><span>默认值：教育教学 张丽娟 · 影音分享 李伟 · 电脑技术 赵磊 · WorkBuddy 王芳。权限矩阵只控制「页面门禁与前台入口」；接口写入权限仍由服务端岗位权限强制校验，二者叠加生效。</span></div></div>'
      + '</div>';
  };
  Actions['gc-ai-save'] = function(){
    if(!isAdm()){ toast('只有管理员可以修改 AI 助教设置'); return; }
    var ext = document.getElementById('gc-ai-ext');
    var w = document.getElementById('gc-ai-welcome');
    var ct = document.getElementById('gc-ai-contact');
    if(serverMode()){
      Net.req('ai/config', { method: 'POST', body: { external: !!(ext && ext.checked), welcome: w ? w.value : '', contact: ct ? ct.value : '' } }).then(function(d){
        if(!d.ok){ toast(d.error || '保存失败'); return; }
        GC.aiCfg = null;
        if(window.AIUI){ AIUI.cfg = null; AIUI.loaded = false; }
        toast(d.warn || 'AI 助教设置已保存，并写入治理日志');
        App.render();
      }, function(){ toast('网络异常，请稍后再试'); });
      return;
    }
    toast('离线模式：设置仅在服务器模式生效');
  };
  Actions['gc-mod-add'] = function(ds){
    if(!(window.Identity && Identity.can && Identity.can('leaderdesk'))){ toast('只有管理领导可以调整版主名单'); return; }
    gcDraft();
    var b = ds.b;
    var sel = document.getElementById('gc-add-' + b) || document.getElementById('gc-add-custom-' + b);
    var name = sel ? String(sel.value || '').trim() : '';
    if(!name){ toast('请先选择或输入教师姓名'); return; }
    var list = (GC.mods[b] || []).slice();
    if(list.indexOf(name) > -1){ toast('该教师已是本版版主'); return; }
    if(list.length >= 8){ toast('每个板块最多 8 位版主'); return; }
    list.push(name); GC.mods[b] = list;
    Identity.saveMods(GC.mods).then(function(){
      return window.GovAudit('mods_config', '调整版主名单', { target: 'board', targetId: b, title: (BOARDS[b] || b) + ' · 版主名单', before: (GC.mods[b] || []).filter(function(x){ return x !== name; }).join('、') || '空', after: list.join('、'), detail: '新增版主：' + name });
    }).then(function(){ toast('已添加版主：' + name); App.render(); }, function(e){ toast((e && e.message) || '保存失败'); });
  };
  Actions['gc-mod-del'] = function(ds){
    if(!(window.Identity && Identity.can && Identity.can('leaderdesk'))){ toast('只有管理领导可以调整版主名单'); return; }
    gcDraft();
    var b = ds.b, name = ds.name;
    var old = (GC.mods[b] || []).slice();
    var list = old.filter(function(x){ return x !== name; });
    if(list.length === old.length) return;
    GC.mods[b] = list;
    Identity.saveMods(GC.mods).then(function(){
      return window.GovAudit('mods_config', '调整版主名单', { target: 'board', targetId: b, title: (BOARDS[b] || b) + ' · 版主名单', before: old.join('、'), after: list.join('、') || '空', detail: '移除版主：' + name });
    }).then(function(){ toast('已移除版主：' + name); App.render(); }, function(e){ toast((e && e.message) || '保存失败'); });
  };
  Actions['gc-perm'] = function(ds, el){
    if(!(window.Identity && Identity.can && Identity.can('leaderdesk'))){ if(el) el.checked = !el.checked; return; }
    gcDraft();
    var rid = ds.r, cap = ds.c;
    if(!GC.perm[rid]) GC.perm[rid] = {};
    GC.perm[rid][cap] = el && el.checked ? 1 : 0;
    GC.dirty = true;
    var lab = el && el.closest ? el.closest('.gc-sw') : null;
    if(lab) lab.classList.toggle('on', !!(el && el.checked));
    var d = document.getElementById('gc-dirty'); if(d) d.textContent = '有未保存的更改（点击「保存权限矩阵」生效）';
  };
  Actions['gc-perm-save'] = function(){
    if(!(window.Identity && Identity.can && Identity.can('leaderdesk'))){ toast('只有管理领导可以保存权限矩阵'); return; }
    gcDraft();
    var beforeSnap = (window.Identity && Identity.config) ? Identity.config().perm : {};
    var count = 0;
    ['leader', 'teacher', 'family', 'visitor'].forEach(function(rid){
      Identity.CAP_ROWS.forEach(function(row){
        var cap = row[0];
        if(!!(beforeSnap[rid] && beforeSnap[rid][cap]) !== !!(GC.perm[rid] && GC.perm[rid][cap])) count++;
      });
    });
    Identity.savePerms(GC.perm).then(function(clean){
      GC.perm = JSON.parse(JSON.stringify(clean)); GC.dirty = false;
      return window.GovAudit('perm_matrix', '保存权限矩阵', { target: 'config', targetId: 'perm_matrix', title: '身份权限矩阵', before: '共 ' + count + ' 项变更', after: '已保存生效', detail: '管理领导 / 认证教师 / 学生家长 / 业余浏览者 能力开关更新（' + count + ' 项变化）' });
    }).then(function(){ toast('权限矩阵已保存并生效'); App.render(); }, function(e){ toast((e && e.message) || '保存失败'); });
  };
  Actions['gc-reset'] = function(){
    if(!(window.Identity && Identity.can && Identity.can('leaderdesk'))) return;
    if(!window.confirm('确定恢复默认的版主名单与权限矩阵吗？')) return;
    Identity.resetDefaults().then(function(){
      GC.mods = null; GC.perm = null; GC.dirty = false;
      return window.GovAudit('perm_matrix', '恢复默认配置', { target: 'config', targetId: 'defaults', title: '治理设置', before: '自定义配置', after: '默认配置', detail: '版主名单与权限矩阵恢复默认' });
    }).then(function(){ toast('已恢复默认配置'); App.render(); }, function(e){ toast((e && e.message) || '恢复失败'); });
  };
  Actions['gc-reload'] = function(){
    GC.mods = null; GC.perm = null; GC.dirty = false;
    var p = (window.Identity && Identity.reloadConfig) ? Identity.reloadConfig() : Promise.resolve();
    Promise.resolve(p).then(function(){ GC.mods = null; GC.perm = null; toast('已重新读取配置'); App.render(); });
  };

})();
