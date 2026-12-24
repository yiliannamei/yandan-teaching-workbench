/* ==========================================================
   views-identity.js · v16.9 身份专区（四类访问者 · 四个专属页面）
   ----------------------------------------------------------
     Views.roles        身份门户：四类身份卡片 + 权限对照表 + 徽章说明
     Views.teacherspace 教师发展中心（教师 / 管理领导）
     Views.leaderdesk   管理驾驶舱（管理领导）
     Views.familyzone   家长通道（家长 / 教师 / 管理领导）
     Views.visitorguide 校园开放日 · 访客导览（公开）
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || typeof Views === 'undefined') return;

  var BOARDS = { edu: '教育教学', media: '影音分享', tech: '电脑技术', study: '教育教学', wb: 'WorkBuddy' };
  var ICO = function(i){ return (window.icon ? icon(i) : ''); };
  function serverMode(){ return !!(window.Net && Net.mode === 'server'); }
  function loggedIn(){ return serverMode() && !!(window.Net && Net.me); }
  function me(){ return serverMode() && window.Net ? Net.me : null; }

  function ensureData(){
    if(window.Social && !Social.loaded && Social.load){
      Social.load().then(function(){
        if(window.App && /^(roles|teacherspace|leaderdesk|familyzone|visitorguide)$/.test(App.route)) App.render();
      }, function(){});
    }
    if(serverMode() && Net.me && window.Social && !Social.members && Social.membersLoad) Social.membersLoad();
  }
  function loaded(){ return !!(window.Social && Social.loaded); }

  function allPosts(){
    if(!loaded()) return [];
    return Object.keys(Social.posts).map(function(id){ return Social.posts[id]; }).filter(function(p){ return p && !p.deleted; });
  }
  function statOf(p){
    var likes = (p.likes || []).length;
    var replies = ((Social.cmts[p.id]) || []).filter(function(c){ return c && !c.deleted; }).length;
    return { likes: likes, replies: replies, score: likes * 2 + replies * 3 + (p.essence ? 2 : 0) + (p.pinned ? 1 : 0) };
  }
  function ago(s){
    if(!s) return '';
    var t = new Date(s).getTime();
    if(isNaN(t)) return '';
    var d = Date.now() - t;
    if(d < 3600000) return Math.max(1, Math.floor(d / 60000)) + ' 分钟前';
    if(d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
    if(d < 86400000 * 30) return Math.floor(d / 86400000) + ' 天前';
    return String(s).slice(0, 10);
  }
  function cmtTotal(){
    var n = 0;
    if(loaded()) Object.keys(Social.cmts).forEach(function(pid){ n += (Social.cmts[pid] || []).filter(function(c){ return c && !c.deleted; }).length; });
    return n;
  }
  function authorCount(){
    var a = {};
    allPosts().forEach(function(p){ if(p.author) a[p.author] = 1; });
    if(loaded()) Object.keys(Social.cmts).forEach(function(pid){ (Social.cmts[pid] || []).forEach(function(c){ if(c && !c.deleted && c.author) a[c.author] = 1; }); });
    return Object.keys(a).length;
  }
  function bestCount(){
    if(!loaded()) return 0;
    return Object.keys(Social.bests || {}).filter(function(k){ var b = Social.bests[k]; return b && b.cid; }).length;
  }
  function topPosts(n, filter){
    return allPosts().filter(filter || function(){ return true; }).map(function(p){ return { p: p, st: statOf(p) }; })
      .sort(function(a, b){ return (b.st.score - a.st.score) || String(b.p.at || '').localeCompare(String(a.p.at || '')); })
      .slice(0, n);
  }
  function recentPosts(n, filter){
    return allPosts().filter(filter || function(){ return true; })
      .sort(function(a, b){ return String(b.at || '').localeCompare(String(a.at || '')); }).slice(0, n);
  }
  function postRow(p){
    var st = statOf(p);
    return '<a class="idn-post" href="#/community?post=' + encodeURIComponent(p.id) + '">'
      + '<span class="idn-post-b">' + esc(BOARDS[p.board] || p.board || '话题') + '</span>'
      + '<span class="idn-post-m"><b>' + esc(p.title) + '</b><small>' + esc(p.author || '') + ' · ' + ago(p.at) + ' · ' + st.replies + ' 回帖 · ' + st.likes + ' 赞</small></span>'
      + '</a>';
  }
  function boardsLine(){
    var m = window.BOARD_MODS || {};
    return ['edu', 'media', 'tech', 'wb'].map(function(b){ return BOARDS[b] + ' ' + ((m[b] || ['管理员']).join('、')); }).join(' · ');
  }
  function skelBox(text){
    return '<div class="idn-page"><div class="idn-hero idn-hero-sk"><div class="idn-hero-main"><div class="idn-kicker">' + ICO('star') + 'YANDAN · 身份专区</div><h1>' + esc(text) + '</h1><p>正在读取校园数据…</p></div></div>'
      + '<div class="idn-grid">' + [1, 2, 3].map(function(){ return '<div class="card idn-skel"></div>'; }).join('') + '</div></div>';
  }
  function hero(kicker, title, sub, acts, side){
    return '<section class="idn-hero">'
      + '<div class="idn-hero-main">'
      +   '<div class="idn-kicker">' + ICO('star') + esc(kicker) + '</div>'
      +   '<h1>' + esc(title) + '</h1>'
      +   '<p>' + sub + '</p>'
      +   (acts ? '<div class="idn-hero-acts">' + acts + '</div>' : '')
      + '</div>'
      + (side ? '<div class="idn-hero-side">' + side + '</div>' : '')
      + '</section>';
  }
  function gateHtml(name, needId, tip){
    var cur = Identity.current(), need = Identity.IDS[needId];
    var logged = loggedIn();
    return '<div class="idn-page"><div class="idn-gate card">'
      + '<div class="idn-gate-ic">' + ICO('shield') + '</div>'
      + '<div class="idn-gate-tag">' + esc(name) + ' · 需要「' + esc(need.name) + '」身份</div>'
      + '<h2>' + esc(tip || ('这个页面是给' + need.name + '准备的')) + '</h2>'
      + '<p>你当前是 <b>' + esc(cur.name) + '</b>（' + esc(cur.tag) + '）。' + esc(need.name) + '可以：' + esc(need.can[0]) + '。</p>'
      + '<div class="idn-gate-acts">'
      +   '<button type="button" class="btn primary" data-act="idn-switch">' + (logged ? '切换账号 / 重新登录' : '登录后进入') + '</button>'
      +   '<button type="button" class="btn ghost" data-act="route" data-route="roles">查看四类身份与权限</button>'
      +   '<button type="button" class="btn ghost" data-act="route" data-route="' + (Identity.can('visitorguide') ? 'visitorguide' : 'roles') + '">先去校园开放日看看</button>'
      + '</div>'
      + '<div class="idn-gate-tip">' + (serverMode() ? '账号与身份由管理员在「校务管理 › 成员与权限」维护；教师用教师账号，管理领导用管理员账号，家长用家长朋友账号。' : '当前为单机演示模式，所有页面均可预览。') + '</div>'
      + '</div></div>';
  }
  function secHead(ico, title, sub){
    return '<div class="idn-sec-h">' + ICO(ico) + '<h2>' + esc(title) + '</h2>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>';
  }
  function tile(route, ico, title, desc, tone){
    return '<button type="button" class="idn-tile' + (tone ? ' tone-' + tone : '') + '" data-act="route" data-route="' + route + '">'
      + '<span class="idn-tile-ic">' + ICO(ico) + '</span>'
      + '<span class="idn-tile-b"><b>' + esc(title) + '</b><small>' + esc(desc) + '</small></span>'
      + '<span class="idn-tile-go">→</span></button>';
  }

  /* ==========================================================
     一、身份门户
     ========================================================== */
  Views.roles = function(){
    ensureData();
    if(!loaded()) return skelBox('身份门户 · 找到属于你的入口');
    var curKey = Identity.of(), cur = Identity.current(), logged = loggedIn();
    var total = allPosts().length, cmts = cmtTotal(), people = authorCount();
    var meBar = '<div class="idn-me">'
      + '<span class="idn-me-ava tone-' + cur.tone + '">' + ICO(cur.icon) + '</span>'
      + '<div class="idn-me-b"><b>当前身份：' + esc(cur.name) + '</b>'
      +   '<span>' + esc(cur.tag) + (logged ? ' · 已登录：' + esc(me().name) : (serverMode() ? ' · 未登录' : ' · 单机演示模式')) + '</span></div>'
      + '<div class="idn-me-acts">'
      +   '<button type="button" class="btn sm primary" data-act="route" data-route="' + cur.home + '">' + ICO('home') + '进入' + esc(cur.page) + '</button>'
      +   '<button type="button" class="btn sm ghost" data-act="idn-switch">' + ICO('users') + (logged ? '切换账号' : '登录 / 注册') + '</button>'
      +   '<button type="button" class="btn sm ghost" data-act="route" data-route="agreement">' + ICO('shield') + '服务与安全协议</button>'
      + '</div></div>';
    var cards = ['leader', 'teacher', 'family', 'visitor'].map(function(k){
      var d = Identity.IDS[k], isCur = (k === curKey);
      var capKey = d.home === 'leaderdesk' ? 'leaderdesk' : d.home === 'teacherspace' ? 'teacherspace' : d.home === 'familyzone' ? 'familyzone' : 'visitorguide';
      var ok = Identity.can(capKey);
      return '<article class="idn-card tone-' + d.tone + (isCur ? ' cur' : '') + '">'
        + '<div class="idn-card-top"><span class="idn-ic">' + ICO(d.icon) + '</span><span class="idn-tag">' + esc(d.tag) + '</span>' + (isCur ? '<span class="idn-cur">当前身份</span>' : '') + '</div>'
        + '<h3>' + esc(d.name) + '</h3>'
        + '<p class="idn-desc">' + esc(d.desc) + '</p>'
        + '<ul class="idn-caps">' + d.can.map(function(x){ return '<li>' + ICO('check') + '<span>' + esc(x) + '</span></li>'; }).join('') + '</ul>'
        + '<div class="idn-card-f">'
        +   '<span class="idn-state ' + (ok ? 'ok' : 'no') + '">' + (ok ? '可进入' : '需' + esc(d.name) + '身份') + '</span>'
        +   '<button type="button" class="btn sm ' + (ok ? 'primary' : 'ghost') + '" data-act="route" data-route="' + d.home + '">' + esc(d.page) + (ok ? ' →' : ' · 看说明') + '</button>'
        + '</div></article>';
    }).join('');
    var table = '<div class="idn-tablewrap"><table class="idn-table"><thead><tr><th>能力 / 页面</th>'
      + ['leader', 'teacher', 'family', 'visitor'].map(function(k){ return '<th class="' + (k === curKey ? 'cur' : '') + '">' + esc(Identity.IDS[k].name) + '</th>'; }).join('') + '</tr></thead><tbody>'
      + Identity.CAP_ROWS.map(function(row){
          return '<tr><td>' + esc(row[1]) + '</td>' + ['leader', 'teacher', 'family', 'visitor'].map(function(k){
            var y = Identity.canAs(k, row[0]);
            return '<td class="' + (k === curKey ? 'cur' : '') + '">' + (y ? '<span class="idn-yes" title="可以">' + ICO('check') + '</span>' : '<span class="idn-no" title="不可以">—</span>') + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>';
    var legend = '<div class="idn-legend">'
      + '<div class="idn-lg"><span class="cm-role adm">' + ICO('shield') + '管理员</span><span>校级管理者（管理领导），全站治理</span></div>'
      + '<div class="idn-lg"><span class="cm-role mod">' + ICO('pin') + '版主</span><span>' + esc(boardsLine()) + '</span></div>'
      + '<div class="idn-lg"><span class="cm-role tch">' + ICO('check') + '认证教师</span><span>已认证的本校教师（教师账号）</span></div>'
      + '<div class="idn-lg"><span class="cm-role stu">' + ICO('users') + '同学 / 家长</span><span>家长朋友账号，可回帖</span></div>'
      + '<div class="idn-lg"><span class="cm-role sub">二级分类</span><span>电脑技术：编程开发 / 网络运维 / 办公技巧 / AI 工具</span></div>'
      + '<div class="idn-lg"><span class="cm-flag legacy">旧版归档</span><span>v16.9 从旧版帖文库一次性迁入的话题</span></div>'
      + '</div>';
    return '<div class="idn-page">'
      + '<div class="page-head idn-head"><div><h1 class="page-title">身份门户</h1><div class="page-sub">四类访问者 · 四种视角 · 按身份进入你的专属页面</div></div></div>'
      + hero('YANDAN · 身份与权限', '找到属于你的入口',
          '同一个论坛，不同的人看到不同的重点：管理领导看全局与治理，教师看教研与工具，家长看校园与成长，访客先逛开放日。',
          '',
          '<div class="idn-hero-stats"><div><b>' + total + '</b><span>公开话题</span></div><div><b>' + cmts + '</b><span>讨论</span></div><div><b>' + people + '</b><span>参与者</span></div></div>')
      + meBar
      + secHead('users', '四类身份与专属页面', '当前身份不可进入的页面会给出说明与切换入口，而不是报错')
      + '<div class="idn-grid">' + cards + '</div>'
      + secHead('chart', '权限对照表', '前台呈现 · 写入权限仍由服务端强制校验')
      + '<div class="card idn-tablecard">' + table + '</div>'
      + secHead('shield', '身份徽章说明', '话题卡片、详情、回帖与最佳答案旁统一显示')
      + '<div class="card idn-legendcard">' + legend + '</div>'
      + '</div>';
  };

  /* ==========================================================
     二、教师发展中心
     ========================================================== */
  Views.teacherspace = function(){
    ensureData();
    if(!Identity.can('teacherspace')) return gateHtml('教师发展中心', 'teacher', '教师发展中心是给认证教师的教研工作台');
    if(!loaded()) return skelBox('教师发展中心');
    var m = me();
    var myName = m ? m.name : '';
    var myStats = myName && Social.statsFor ? Social.statsFor(myName) : { posts: 0, comments: 0 };
    var mine = allPosts().filter(function(p){ return p.author === myName; });
    var pending = mine.filter(function(p){ return !(Social.bests[p.id] && Social.bests[p.id].cid); }).slice(0, 4);
    var recommend = topPosts(3, function(p){ return p.author !== myName; });
    var recentEdu = recentPosts(4, function(p){ return p.board === 'edu' || p.board === 'study'; });
    var groupName = (serverMode() && Net.groupName) ? Net.groupName() : '单机演示';
    var attachMB = (serverMode() && Net.attachMB) ? Net.attachMB() : '—';
    var caps = serverMode() && Net.can ? [
      ['发起新话题', Net.can('post')], ['回帖讨论', Net.can('reply')], ['上传附件', Net.can('attach')],
      ['全站检索', Net.can('search')], ['协作备课', Net.can('collab')]
    ] : [['发起新话题', true], ['回帖讨论', true], ['上传附件', true], ['全站检索', true], ['协作备课', true]];
    var capList = caps.map(function(c){
      return '<div class="idn-cap ' + (c[1] ? 'ok' : 'no') + '"><span>' + ICO(c[1] ? 'check' : 'help') + '</span><b>' + esc(c[0]) + '</b><small>' + (c[1] ? '已开通' : '未开通') + '</small></div>';
    }).join('');
    var members = (serverMode() && Social.members ? Social.members : []).filter(function(x){ return x && (x.role === 'teacher' || x.role === 'admin'); });
    var peers = members.slice(0, 10).map(function(x){
      return '<span class="idn-peer"><b>' + esc(x.name) + '</b><small>' + esc(x.subject || (x.role === 'admin' ? '教学管理' : '教师')) + '</small>'
        + (window.BOARD_MODS && (Object.keys(BOARD_MODS).some(function(b){ return BOARD_MODS[b].indexOf(x.name) > -1; })) ? '<i>版主</i>' : '')
        + '</span>';
    }).join('');
    return '<div class="idn-page">'
      + '<div class="page-head idn-head"><div><h1 class="page-title">教师发展中心</h1><div class="page-sub">认证教师专属 · 教研任务、常用工具与成长记录</div></div></div>'
      + hero('TEACHER · 教师发展中心',
          (m ? myName + ' 老师，' : '') + '今天从哪件事开始？',
          '备课、教研、课堂、评价都在这一个入口：先看今日待办与推荐讨论，再一键进入教学工作、教学百宝箱与资源库。',
          '<button type="button" class="btn primary" data-act="cm-new">' + ICO('plus') + '发起话题</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="teaching">' + ICO('doc') + '教学工作</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="toolbox">' + ICO('bulb') + '教学百宝箱</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="resourcehub">' + ICO('cloud') + '资源库</button>',
          '<div class="idn-hero-stats"><div><b>' + (myStats.posts || 0) + '</b><span>我的话题</span></div><div><b>' + (myStats.comments || 0) + '</b><span>我的回帖</span></div><div><b>' + esc(groupName) + '</b><span>当前岗位</span></div></div>')
      + '<div class="idn-cols">'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('task') + '<h3>我的待跟进话题</h3><span>' + (pending.length ? pending.length + ' 条待解决' : '全部已解决') + '</span></div>'
      +     (pending.length ? '<div class="idn-postlist">' + pending.map(postRow).join('') + '</div>'
            : '<div class="idn-empty">' + ICO('check') + '<b>你发起的话题都已有最佳答案</b><span>不妨去回答同事的提问，或发起一个新的教研话题。</span></div>')
      +     '<div class="idn-panel-f"><button type="button" class="btn sm ghost" data-act="route" data-route="profile">' + ICO('award') + '我的成长与徽章</button></div>'
      +   '</div>'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('star') + '<h3>今日推荐参与</h3><span>热门话题 · 同事都在讨论</span></div>'
      +     '<div class="idn-postlist">' + (recommend.length ? recommend.map(function(it){ return postRow(it.p); }).join('') : '<div class="idn-empty"><b>社区里还没有话题</b></div>') + '</div>'
      +   '</div>'
      + '</div>'
      + secHead('grid', '常用入口', '把每天最高频的教研工具放在手边')
      + '<div class="idn-tiles">'
      +   tile('teaching', 'doc', '教学工作', '课表、备课、作业、成绩与命题细目表', 'violet')
      +   tile('toolbox', 'bulb', '教学百宝箱', '点名、计时、分组、闪卡、朗读等 12 个课堂工具', 'amber')
      +   tile('resourcehub', 'cloud', '资源库', '课件、微课、模板与全校共享资源', 'teal')
      +   tile('colorlab', 'palette', '配色坊', '课件与展板配色方案，支持讨论区', 'coral')
      +   tile('growth', 'award', '成长学院', '听评课、专业成长与学期复盘', 'mint')
      +   tile('officehub', 'folder', '协同办公', '在线文档、协同编辑与 WorkBuddy 专区', 'indigo')
      + '</div>'
      + '<div class="idn-cols">'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('shield') + '<h3>我的岗位权限</h3><span>' + esc(groupName) + ' · 单文件上限 ' + esc(String(attachMB)) + 'MB</span></div>'
      +     '<div class="idn-capsgrid">' + capList + '</div>'
      +     '<p class="idn-note">岗位权限组由校务管理统一分配；需要调整请联系管理员。</p>'
      +   '</div>'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('users') + '<h3>教研同行</h3><span>' + (members.length || '—') + ' 位教师与管理者</span></div>'
      +     '<div class="idn-peers">' + (peers || '<span class="idn-empty">登录后可见成员目录</span>') + '</div>'
      +   '</div>'
      + '</div>'
      + secHead('msg', '最近的教育教学话题', '同板块或同标签，继续看看')
      + '<div class="card idn-panel"><div class="idn-postlist">' + (recentEdu.length ? recentEdu.map(postRow).join('') : '<div class="idn-empty"><b>暂时没有话题</b></div>') + '</div>'
      +   '<div class="idn-panel-f"><button type="button" class="btn sm ghost" data-act="route" data-route="community">' + ICO('msg') + '进入 nhj 论坛 →</button></div></div>'
      + '</div>';
  };

  /* ==========================================================
     三、管理驾驶舱（管理领导）
     ========================================================== */
  function paintHealth(){
    var h = document.getElementById('ld-health');
    if(!h) return;
    var d = Identity._health;
    if(!d){ h.innerHTML = '<span class="idn-dot"></span><b>检测中…</b>'; return; }
    var hs = d.health || {};
    h.innerHTML = '<span class="idn-dot ' + (d.ok ? 'ok' : 'bad') + '"></span><b>' + (d.ok ? '运行正常' : '需要关注') + '</b>'
      + '<span>版本 ' + esc(String(d.ver || hs.ver || '-')) + ' · 数据库 ' + esc(String(hs.dbMB == null ? '-' : hs.dbMB)) + ' MB · 磁盘剩余 ' + esc(String(hs.diskFreeMB == null ? '-' : hs.diskFreeMB)) + ' MB</span>';
  }
  function loadLeaderExtras(){
    setTimeout(function(){
      if(Identity._health){ paintHealth(); }
      else{
        try{
          fetch('api/health', { cache: 'no-store' }).then(function(r){ return r.json(); }).then(function(d){ Identity._health = d; paintHealth(); }, function(){ Identity._health = { ok: false }; paintHealth(); });
        }catch(e){ Identity._health = { ok: false }; paintHealth(); }
      }
      if(typeof window.modLoadOverview === 'function') window.modLoadOverview(false);
      var el = document.getElementById('ld-kpi-mh');
      if(el && Identity._mhCount == null && serverMode() && Net.req){
        Net.req('kv?ns=multimedia').then(function(d){
          var v = (d && d.data) || {};
          Identity._mhCount = Object.keys(v).filter(function(k){ return k.indexOf('item_') === 0; }).length;
          el.textContent = Identity._mhCount;
        }, function(){});
      }
    }, 60);
  }
  Views.leaderdesk = function(){
    ensureData();
    if(!Identity.can('leaderdesk')) return gateHtml('管理驾驶舱', 'leader', '管理驾驶舱面向管理领导（管理员账号）');
    if(window.aiuEnsure) window.aiuEnsure();
    if(!loaded()) return skelBox('管理驾驶舱');
    setTimeout(loadLeaderExtras, 120);
    var posts = allPosts(), total = posts.length, cmts = cmtTotal(), ppl = authorCount();
    var byBoard = {};
    posts.forEach(function(p){ var b = (p.board === 'study' ? 'edu' : p.board); byBoard[b] = (byBoard[b] || 0) + 1; });
    var boardRows = ['edu', 'tech', 'media', 'wb'].map(function(b){
      var n = byBoard[b] || 0, pct = total ? Math.round(n * 100 / total) : 0;
      var mods = (window.BOARD_MODS && BOARD_MODS[b]) ? BOARD_MODS[b].join('、') : '管理员';
      return '<div class="idn-barrow"><span class="idn-barrow-n">' + esc(BOARDS[b]) + '</span>'
        + '<div class="idn-bar"><i class="tone-' + b + '" style="width:' + Math.max(pct, 3) + '%"></i></div>'
        + '<b>' + n + '</b><small>' + pct + '% · 版主 ' + esc(mods) + '</small></div>';
    }).join('');
    var openRp = 0;
    if(Social.reports) Object.keys(Social.reports).forEach(function(k){ var r = Social.reports[k]; if(r && (r.status || 'open') === 'open') openRp++; });
    var unsolved = posts.filter(function(p){ return !(Social.bests[p.id] && Social.bests[p.id].cid); }).length;
    var legacyN = posts.filter(function(p){ return p.origin === 'legacy'; }).length;
    var users = (serverMode() && Net.info && Net.info.users) ? Net.info.users : ((Social.members || []).length || '—');
    var kpis = '<div class="idn-kpis">'
      + '<div class="card idn-kpi"><span>' + ICO('users') + '成员总数</span><b>' + esc(String(users)) + '</b><small>已注册的教师与家长账号</small></div>'
      + '<div class="card idn-kpi"><span>' + ICO('msg') + '话题总数</span><b>' + total + '</b><small>现行论坛公开话题</small></div>'
      + '<div class="card idn-kpi"><span>' + ICO('chart') + '讨论总数</span><b>' + cmts + '</b><small>回帖与楼中楼</small></div>'
      + '<div class="card idn-kpi"><span>' + ICO('check') + '最佳答案</span><b>' + bestCount() + '</b><small>已采纳解决的话题</small></div>'
      + '<div class="card idn-kpi"><span>' + ICO('video') + '影音资源</span><b id="ld-kpi-mh">' + esc(String(Identity._mhCount == null ? '…' : Identity._mhCount)) + '</b><small>光影社区可播放条目</small></div>'
      + '</div>';
    var todos = '<div class="idn-todo' + (openRp ? ' warn' : ' ok') + '"><span>' + ICO(openRp ? 'bell' : 'check') + '</span><div><b>待处理举报 ' + openRp + ' 条</b><small>' + (openRp ? '请到 nhj 社区治理入口处理，24 小时内响应' : '当前没有待处理举报') + '</small></div>'
      + '<button type="button" class="btn xs ghost" data-act="route" data-route="community">去社区</button></div>'
      + '<div class="idn-todo ' + (unsolved ? 'info' : 'ok') + '"><span>' + ICO('help') + '</span><div><b>未采纳最佳答案的话题 ' + unsolved + ' 个</b><small>可在板块内提醒版主跟进或推荐解答</small></div>'
      + '<button type="button" class="btn xs ghost" data-act="route" data-route="community">去看看</button></div>'
      + '<div class="idn-todo ok"><span>' + ICO('doc') + '</span><div><b>旧版帖文库已归档并迁入 ' + legacyN + ' 个话题</b><small>v16.9 一次性迁移完成，原 posts / replies 表只读留存；后台「校务管理 › 帖子治理」已标注归档</small></div>'
      + '<button type="button" class="btn xs ghost" data-act="route" data-route="adminhub">后台</button></div>'
      + '<div class="idn-todo ok"><span>' + ICO('shield') + '</span><div><b>四个板块均已配置版主</b><small>' + esc(boardsLine()) + '</small></div>'
      + '<button type="button" class="btn xs ghost" data-act="route" data-route="roles">徽章说明</button></div>';
    return '<div class="idn-page">'
      + '<div class="page-head idn-head"><div><h1 class="page-title">管理驾驶舱</h1><div class="page-sub">管理领导专属 · 全局数据、板块健康度与治理待办</div></div></div>'
      + (typeof window.modOverviewCard === 'function' ? window.modOverviewCard() : '')
      + hero('LEADER · 管理驾驶舱', '全局一屏看清，治理有据可依',
          '数据实时取自校园服务器：话题、讨论、成员与影音一目了然；治理待办直接跳到对应页面，不用在东翻西找。',
          '<button type="button" class="btn primary" data-act="route" data-route="adminhub">' + ICO('gear') + '校务管理</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="export">' + ICO('doc') + '数据导出</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="community">' + ICO('msg') + '进入 nhj</button>',
          '<div class="idn-hero-stats"><div><b>' + ppl + '</b><span>活跃参与者</span></div><div><b>' + (total ? Math.round(unsolved * 100 / total) : 0) + '%</b><span>待解决占比</span></div></div>')
      + kpis
      + '<div class="idn-cols">'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('chart') + '<h3>板块健康度</h3><span>话题分布（按板块）</span></div>'
      +     '<div class="idn-bars">' + boardRows + '</div>'
      +   '</div>'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('shield') + '<h3>治理待办</h3><span>点击右侧按钮直达</span></div>'
      +     '<div class="idn-todos">' + todos + '</div>'
      +   '</div>'
      + '</div>'
      + '<div class="idn-cols">'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('gear') + '<h3>快捷治理入口</h3><span>常用后台页面</span></div>'
      +     '<div class="idn-tiles">'
      +       tile('adminhub', 'shield', '校务管理', '成员、权限组、版块与帖子治理', 'plum')
      +       tile('export', 'doc', '数据导出', 'CSV / 打印页，按岗位收紧范围', 'teal')
      +       tile('health', 'chart', '系统健康', '数据体检、附件核对与备份', 'mint')
      +       tile('dash', 'chart', '数据驾驶舱', '考勤、作业、成绩等过程数据', 'violet')
      +       tile('notify', 'bell', '消息推送', '站内通知与公告触达', 'amber')
      +       tile('modqueue', 'check', '审核与申诉', '举报处理、申诉复核、治理日志与实名认证', 'mint')
      +       tile('govconfig', 'gear', '治理设置', '版主名单后台可配、身份权限矩阵勾选即保存', 'amber')
      +       tile('help', 'help', '帮助中心', '使用手册、FAQ 与数据服务自检', 'indigo')
      +     '</div>'
      +   '</div>'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('cloud') + '<h3>系统健康</h3><span>实时探活 /api/health</span></div>'
      +     '<div id="ld-health" class="idn-health"><span class="idn-dot"></span><b>检测中…</b></div>'
      +     '<p class="idn-note">口径说明：话题 = 未删除的 post_ 记录（含 v16.9 迁入的旧版归档话题）；讨论 = 未删除的回帖；最佳答案 = 已采纳的 cmt_ 记录；影音资源 = 光影社区 item_ 条目；成员总数取自服务器 /api/ping。</p>'
      +     '<div class="idn-panel-f"><button type="button" class="btn sm ghost" data-act="route" data-route="roles">' + ICO('users') + '查看四类身份权限对照 →</button></div>'
      +   '</div>'
      + '</div>'
      + '</div>'
      + (window.aiDemoBarHtml ? window.aiDemoBarHtml() : '')
      + (window.aiUsageHtml ? window.aiUsageHtml() : '');
  };

  /* ==========================================================
     四、家长通道（学生家长）
     ========================================================== */
  Views.familyzone = function(){
    ensureData();
    if(!Identity.can('familyzone')) return gateHtml('家长通道', 'family', '家长通道面向已登录的家长朋友账号，访客请先到校园开放日导览');
    if(!loaded()) return skelBox('家长通道');
    var recent = recentPosts(3, function(p){ return p.board === 'edu' || p.board === 'study'; });
    var familyHot = topPosts(3, function(p){ return p.board === 'edu' || p.board === 'study' || (p.tags || []).indexOf('familyhub') > -1; });
    var tips = [
      ['先看后评，多些理解', '每一位老师都在课堂上，回帖时先陈述事实与孩子的情况，再表达期待。'],
      ['保护孩子隐私', '不在公开帖子写孩子全名、住址、联系方式与成绩排名；照片视频先征得同意。'],
      ['就事论事，保持友善', '对不同教学方法保持开放，讨论对事不对人，给孩子做最好的示范。'],
      ['有事走家校通道', '涉及班级个案的问题，优先在「家校共育」或私信中与班主任沟通。']
    ];
    var qa = [
      ['家长账号怎么获得？', '由班主任或学校管理员发放「家长朋友」账号；登录后即可回帖、点赞与查看家长通道。'],
      ['家长可以发起新话题吗？', '家长朋友账号以阅读和回帖为主，不能发起新话题；需要学校回应的问题可回帖或在「家校共育」留言，老师会转达。'],
      ['在哪里看学校通知与孩子成长？', '「家校共育」有家校联系、班级事务、校园日常与健康晨检；「成长学院」与「光影社区」可以看到师生展示与作品。'],
      ['看到不合适的内容怎么办？', '在话题或评论旁点「举报」，管理员会在 24 小时内处理；也可私信版主或管理员。']
    ];
    return '<div class="idn-page">'
      + '<div class="page-head idn-head"><div><h1 class="page-title">家长通道</h1><div class="page-sub">学生家长专属 · 了解校园日常、看见孩子成长、友好参与讨论</div></div></div>'
      + hero('FAMILY · 家长通道', '家长朋友，欢迎您',
          '孩子在校的每一天，都能在这里看到：学校在发生什么、老师们在讨论什么、您可以怎样参与孩子的成长。',
          '<button type="button" class="btn primary" data-act="route" data-route="familyhub">' + ICO('users') + '进入家校共育</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="community">' + ICO('msg') + '看看家长话题</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="mediahub">' + ICO('video') + '光影社区 · 师生作品</button>',
          '<div class="idn-hero-stats"><div><b>' + allPosts().length + '</b><span>公开话题</span></div><div><b>' + cmtTotal() + '</b><span>讨论</span></div></div>')
      + '<div class="idn-cols">'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('home') + '<h3>今日校园速览</h3><span>教育教学板块最新话题</span></div>'
      +     '<div class="idn-postlist">' + (recent.length ? recent.map(postRow).join('') : '<div class="idn-empty"><b>暂时没有话题</b></div>') + '</div>'
      +   '</div>'
      +   '<div class="card idn-panel idn-panel-tips">'
      +     '<div class="idn-panel-h">' + ICO('heart') + '<h3>家长贴士</h3><span>好好说话，是最好的家校共育</span></div>'
      +     '<ul class="idn-tips">' + tips.map(function(t, i){ return '<li><i>' + (i + 1) + '</i><div><b>' + esc(t[0]) + '</b><span>' + esc(t[1]) + '</span></div></li>'; }).join('') + '</ul>'
      +   '</div>'
      + '</div>'
      + secHead('grid', '家长常用入口', '看通知、看成长、看作品')
      + '<div class="idn-tiles">'
      +   tile('familyhub', 'users', '家校共育', '家校联系、班级事务、校园日常与健康晨检', 'teal')
      +   tile('growth', 'award', '成长学院', '重视过程性评价，看见孩子的点滴进步', 'amber')
      +   tile('showcase', 'star', '校园展示', '学生作品与校园活动展示', 'coral')
      +   tile('mediahub', 'video', '光影社区', '校园微电影、课堂实录与轻音乐', 'indigo')
      +   tile('community', 'msg', 'nhj 论坛', '教育教学、学习互助与家长话题', 'violet')
      +   tile('help', 'help', '帮助中心', '平台使用常见问题与数据服务自检', 'mint')
      + '</div>'
      + '<div class="idn-cols">'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('star') + '<h3>推荐给家长的话题</h3><span>大家都在关心</span></div>'
      +     '<div class="idn-postlist">' + (familyHot.length ? familyHot.map(function(it){ return postRow(it.p); }).join('') : '<div class="idn-empty"><b>暂时没有话题</b></div>') + '</div>'
      +   '</div>'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('help') + '<h3>家长常见问答</h3><span>第一次使用先看这里</span></div>'
      +     '<div class="idn-faq">' + qa.map(function(x){ return '<div class="idn-faq-row"><b>' + esc(x[0]) + '</b><p>' + esc(x[1]) + '</p></div>'; }).join('') + '</div>'
      +   '</div>'
      + '</div>'
      + '<div class="card idn-safety">' + ICO('shield') + '<div><b>隐私与安全提示</b><span>家长通道只展示公开的校园信息；孩子个人的考勤、成绩等数据不会在公开论坛展示。发现涉及未成年人的不当内容，请立即点「举报」或联系班主任。</span></div></div>'
      + '</div>';
  };

  /* ==========================================================
     五、校园开放日 · 访客导览（业余浏览者）
     ========================================================== */
  Views.visitorguide = function(){
    ensureData();
    if(!loaded()) return skelBox('校园开放日 · 访客导览');
    var posts = allPosts(), total = posts.length;
    var byBoard = {};
    posts.forEach(function(p){ var b = (p.board === 'study' ? 'edu' : p.board); byBoard[b] = (byBoard[b] || 0) + 1; });
    var hot = topPosts(4);
    var logged = loggedIn();
    var pillars = [
      { k: 'edu', ico: 'flask', tone: 'violet', name: '教育教学', desc: '课例研讨、备课经验、班级管理、跨学科项目与学习互助——老师们把真实的课堂问题拿出来一起解。', act: '<button type="button" class="btn sm primary" data-act="route" data-route="community">逛 nhj 论坛 →</button>' },
      { k: 'media', ico: 'video', tone: 'indigo', name: '多媒体视频分享', desc: '光影社区：校园微电影、课堂实录、学生作品与轻音乐，自绘播放器支持倍速、画中画与表情回应。', act: '<button type="button" class="btn sm primary" data-act="route" data-route="mediahub">进入光影社区 →</button>' },
      { k: 'tech', ico: 'bulb', tone: 'coral', name: '电脑技术专业论坛', desc: '电脑技术板块细分 编程开发 / 网络运维 / 办公技巧 / AI 工具 四个二级分类，从一体机排障到 AI 备课都能聊。', act: '<button type="button" class="btn sm primary" data-act="route" data-route="community?board=tech">看电脑技术话题 →</button>' }
    ].map(function(x){
      var n = byBoard[x.k] || 0;
      return '<article class="card idn-pillar tone-' + x.tone + '">'
        + '<div class="idn-pillar-top"><span class="idn-ic">' + ICO(x.ico) + '</span><b>' + n + '</b><small>个话题</small></div>'
        + '<h3>' + esc(x.name) + '</h3><p>' + esc(x.desc) + '</p>'
        + (x.k === 'tech' ? '<div class="idn-subs">' + [['编程开发', 'code'], ['网络运维', 'net'], ['办公技巧', 'office'], ['AI 工具', 'ai']].map(function(s){ return '<button type="button" data-act="route" data-route="community?board=tech&sub=' + s[1] + '" title="查看「' + s[0] + '」话题">' + s[0] + '</button>'; }).join('') + '</div>' : '')
        + '<div class="idn-pillar-f">' + x.act + '</div></article>';
    }).join('');
    var steps = [
      ['先看看学校在做什么', '「今日校园」一屏了解今天的校园动态与教学安排。', 'overview'],
      ['逛一逛 nhj 论坛', '五大板块：教育教学、影音分享、电脑技术、学习互助、WorkBuddy 社区。', 'community'],
      ['在光影社区看师生作品', '课堂实录、校园微电影与轻音乐，打开即可播放。', 'mediahub'],
      ['登录后参与讨论', '教师、家长用各自账号登录；游客也可以先只看不说。', '']
    ];
    var stepHtml = steps.map(function(s, i){
      return '<div class="idn-step"><i>' + (i + 1) + '</i><div><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>'
        + (s[2] ? '<button type="button" class="btn xs ghost" data-act="route" data-route="' + s[2] + '">前往 →</button>' : '<button type="button" class="btn xs primary" data-act="' + (logged ? 'route' : 'net-login') + '" data-route="roles">' + (logged ? '看我的身份' : '登录 / 注册') + '</button>') + '</div>';
    }).join('');
    var faq = [
      ['我是业余浏览者，需要注册才能看吗？', '不需要。游客可以浏览全部公开话题、影音资源与帮助文档；想发帖、回帖或上传时再登录即可。'],
      ['有哪些身份？分别能做什么？', '管理领导（全局与治理）、认证教师（发帖与教研工具）、学生家长（回帖与家长通道）、业余浏览者（公开浏览与导览）。详见「身份门户」。'],
      ['家长账号怎么获得？', '由班主任或学校管理员发放「家长朋友」账号，登录后自动进入家长通道。'],
      ['论坛里的内容由谁维护？', '每个板块都有版主（' + boardsLine() + '），管理员负责跨板块治理；违规内容可通过「举报」反馈。']
    ];
    return '<div class="idn-page">'
      + '<div class="page-head idn-head"><div><h1 class="page-title">校园开放日 · 访客导览</h1><div class="page-sub">业余浏览者入口 · 不登录也能先逛逛</div></div></div>'
      + hero('VISITOR · 校园开放日', '欢迎来到燕丹学校 · 教育教学工作台',
          '这里是北京市昌平区燕丹学校的教师、家长与关心教育的朋友共同的园地：教育教学、影音分享、电脑技术三大板块，先看看，再决定要不要参与。',
          '<button type="button" class="btn primary" data-act="' + (logged ? 'route' : 'net-login') + '" data-route="roles">' + ICO('users') + (logged ? '查看我的身份门户' : '登录 / 注册') + '</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="community">' + ICO('msg') + '进入 nhj 论坛</button>'
          + '<button type="button" class="btn ghost" data-act="route" data-route="mediahub">' + ICO('video') + '光影社区</button>',
          '<div class="idn-hero-stats"><div><b>' + total + '</b><span>公开话题</span></div><div><b>' + cmtTotal() + '</b><span>讨论</span></div><div><b>' + authorCount() + '</b><span>参与者</span></div></div>')
      + secHead('grid', '三大板块，一眼看懂', '教育教学 · 多媒体视频分享 · 电脑技术专业论坛')
      + '<div class="idn-pillars">' + pillars + '</div>'
      + '<div class="idn-cols">'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('star') + '<h3>精选话题</h3><span>大家点赞与回复最多</span></div>'
      +     '<div class="idn-postlist">' + (hot.length ? hot.map(function(it){ return postRow(it.p); }).join('') : '<div class="idn-empty"><b>暂时没有话题</b></div>') + '</div>'
      +   '</div>'
      +   '<div class="card idn-panel">'
      +     '<div class="idn-panel-h">' + ICO('loop') + '<h3>参观路线</h3><span>四步逛完整个平台</span></div>'
      +     '<div class="idn-steps">' + stepHtml + '</div>'
      +     '<div class="idn-panel-f"><button type="button" class="btn sm ghost" data-act="cm-rules">' + ICO('shield') + '阅读 nhj 社区公约</button></div>'
      +   '</div>'
      + '</div>'
      + '<div class="card idn-panel">'
      +   '<div class="idn-panel-h">' + ICO('help') + '<h3>访客常见问题</h3><span>第一次来先看这里</span></div>'
      +   '<div class="idn-faq idn-faq-2">' + faq.map(function(x){ return '<div class="idn-faq-row"><b>' + esc(x[0]) + '</b><p>' + esc(x[1]) + '</p></div>'; }).join('') + '</div>'
      + '</div>'
      + '<div class="card idn-safety">' + ICO('users') + '<div><b>想好以什么身份参与了吗？</b><span>管理领导、认证教师、学生家长、业余浏览者——四种身份各有专属页面与权限。点「身份门户」看看你能做什么。</span></div>'
      + '<button type="button" class="btn sm primary" data-act="route" data-route="roles">身份门户 →</button></div>'
      + '</div>';
  };

})();
