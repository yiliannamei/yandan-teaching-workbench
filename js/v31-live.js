/* ==========================================================
   v31-live.js · v31.0 封闭论坛完善版 · 首页实时在线与论坛最新动态流
   ----------------------------------------------------------
   1. 首页显著位置呈现「实时在线 N 位同事」与「论坛最新动态流」
      （发帖 / 回帖 / 附件 / 投票，点击直达对应讨论区或帖子详情）。
   2. 数据来自 /api/posts + /api/kv?ns=social；实时通道广播到达时
      只重绘 #v31-live 容器，不触发整页 App.render()。
   3. 游客态只读呈现，不请求需要登录的接口，未读角标由 views-notify.js 守卫。
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined') return;

  var ZONE_NAME = {
    overview:'今日校园', teaching:'教学工作', toolbox:'教学百宝箱', resourcehub:'资源库',
    colorlab:'配色坊', familyhub:'家校共育', growth:'成长学院', officehub:'协同办公',
    adminhub:'校务管理', inbox:'消息中心', ai:'AI 助教小丹', modqueue:'审核与申诉',
    attachments:'附件管理', poetry:'古诗词 · 成语', edustudio:'教学工坊'
  };
  var BOARD_NAME = { edu:'教育教学', media:'影音分享', tech:'电脑技术', study:'教育教学', wb:'WorkBuddy' };

  var L = {
    items: [],
    serverPosts: [],
    socialData: null,
    loading: false,
    loadedOnce: false,
    lastAt: 0,
    _timer: null,
    _flashIds: []
  };
  window.V31Live = L;

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
    });
  }
  function ico(n){ return (typeof window.icon === 'function') ? window.icon(n) : ''; }
  function isServer(){ return !!(window.Net && Net.mode === 'server'); }
  function ts(v){
    if(!v) return 0;
    var t = Date.parse(String(v).replace(' ', 'T'));
    return isFinite(t) ? t : 0;
  }
  function ago(t){
    if(!t) return '刚刚';
    var d = Math.max(0, Date.now() - t);
    if(d < 60000) return '刚刚';
    if(d < 3600000) return Math.floor(d / 60000) + ' 分钟前';
    if(d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
    if(d < 86400000 * 7) return Math.floor(d / 86400000) + ' 天前';
    return new Date(t).toLocaleDateString('zh-CN');
  }
  function statusText(){
    var st = (window.Realtime && Realtime.status) || 'off';
    return st === 'ws' || st === 'sse' ? '实时通道已连接' : st === 'poll' ? '轮询刷新中' : '通道未连接';
  }
  function liveDot(){
    var st = (window.Realtime && Realtime.status) || 'off';
    return '<i class="v31-dot' + (st === 'ws' || st === 'sse' ? '' : ' off') + '" aria-hidden="true"></i>';
  }

  /* ---------- 汇总动态：社区话题 / 回帖 / 附件 / 投票 + 服务端教研帖 ---------- */
  function collect(){
    var S = window.Social || {};
    var out = [];
    var posts, polls, cmts;
    if(L.socialData && typeof L.socialData === 'object'){
      /* 实时增量优先用刚拉取的 kv 快照，不依赖 Social 缓存是否在当前页刷新 */
      posts = {}; polls = {}; cmts = {};
      Object.keys(L.socialData).forEach(function(k){
        var v = L.socialData[k];
        if(k.indexOf('post_') === 0 && v && typeof v === 'object') posts[k.slice(5)] = v;
        else if(k.indexOf('cmt_') === 0 && Array.isArray(v)) cmts[k.slice(4)] = v;
        else if(k.indexOf('pl_') === 0 && v && typeof v === 'object') polls[k.slice(3)] = v;
      });
    }else{
      posts = S.posts || {};
      polls = S.polls || {};
      cmts = S.cmts || {};
    }

    Object.keys(posts).forEach(function(id){
      var p = posts[id];
      if(!p || p.deleted) return;
      var hasAtt = !!(p.attaches && p.attaches.length) || !!p.attach;
      var hasPoll = !!p.pollId || Object.keys(polls).some(function(k){ return polls[k] && polls[k].postId === id; });
      var kind = hasPoll ? 'poll' : hasAtt ? 'attach' : 'topic';
      out.push({
        id: id, kind: kind, title: p.title || '未命名话题',
        author: p.author || '同事', at: ts(p.at || p.updatedAt),
        where: ZONE_NAME[p.zone] || BOARD_NAME[p.board] || 'nhj 社区',
        server: false
      });
    });
    Object.keys(cmts).forEach(function(pid){
      var arr = cmts[pid];
      if(!Array.isArray(arr)) return;
      var p = posts[pid];
      arr.forEach(function(c){
        if(!c || c.deleted) return;
        out.push({
          id: pid, kind: 'reply',
          title: String(c.text || '参与了一条讨论').replace(/\s+/g, ' ').slice(0, 90),
          author: c.author || '同事', at: ts(c.at),
          where: p ? (p.title || ZONE_NAME[p.zone] || 'nhj 社区') : 'nhj 社区',
          server: false
        });
      });
    });
    Object.keys(polls).forEach(function(k){
      var pl = polls[k];
      if(!pl || !pl.q) return;
      out.push({
        id: pl.postId || '', kind: 'poll', title: pl.q,
        author: pl.author || '同事', at: ts(pl.at),
        where: '投票 · nhj 社区', server: false
      });
    });
    (L.serverPosts || []).forEach(function(p){
      if(!p || p.deleted) return;
      out.push({
        id: p.id, kind: 'topic', title: p.title || '未命名话题',
        author: p.author || '同事', at: ts(p.createdAt || p.updatedAt),
        where: BOARD_NAME[p.board] || p.board || '教研论坛',
        server: true
      });
    });
    out.sort(function(a, b){ return (b.at || 0) - (a.at || 0); });
    /* 去重：同一话题可能在服务端与社区各出现一次，按 kind+id 合并保留最新 */
    var seen = {}, dedup = [];
    out.forEach(function(x){
      var key = x.kind + '|' + x.id + '|' + (x.kind === 'reply' ? x.title : '');
      if(seen[key]) return;
      seen[key] = 1;
      dedup.push(x);
    });
    return dedup.slice(0, 6);
  }

  /* ---------- 局部渲染：只替换 #v31-live 内部 ---------- */
  function htmlOnline(){
    var list = (window.Realtime && Realtime.presence) ? Realtime.presence() : [];
    var n = list.length;
    var guest = isServer() && !(window.Net && Net.me);
    var tip = statusText() + (guest ? ' · 登录后可查看同事在线' : ' · 点击查看在线成员');
    return '<button type="button" class="v31-online" data-act="rt-online" aria-label="实时在线，点击查看在线成员">'
      + liveDot()
      + '<span><b>实时在线 ' + n + '</b> 位同事<small>' + esc(tip) + '</small></span>'
      + '</button>';
  }
  function htmlFeed(){
    if(!L.items.length){
      if(L.loading && !L.loadedOnce){
        return '<div class="v31-empty"><div><b>正在读取论坛最新动态…</b>首次连接服务器需要一瞬间</div></div>';
      }
      return '<div class="v31-empty"><div><b>论坛还没有动态 · 发起本区首个话题</b>'
        + '发一条话题或回帖，全校同事都能在首页实时看到。</div>'
        + '<button type="button" class="btn sm primary" data-act="dz-new" data-zone="overview">发起本区首个话题</button></div>';
    }
    var KIND = { topic:'发帖', reply:'回帖', attach:'附件', poll:'投票' };
    return L.items.map(function(x){
      return '<button type="button" class="v31-feed-item' + (L._flashIds.indexOf(x.id) > -1 ? ' v31-flash' : '') + '"'
        + ' data-act="v31-open" data-id="' + esc(x.id) + '" data-server="' + (x.server ? '1' : '0') + '">'
        + '<span class="v31-kind ' + esc(x.kind) + '">' + (KIND[x.kind] || '动态') + '</span>'
        + '<span class="v31-body">'
        +   '<span class="v31-main">' + esc(x.title) + '</span>'
        +   '<span class="v31-meta">' + esc(x.author) + ' · ' + esc(ago(x.at)) + ' · ' + esc(x.where) + '</span>'
        + '</span></button>';
    }).join('');
  }
  function paintOnline(){
    var host = document.getElementById('v31-live');
    if(!host) return;
    var el = host.querySelector('.v31-online');
    if(el) el.outerHTML = htmlOnline();
  }
  function paint(){
    var host = document.getElementById('v31-live');
    if(!host) return;
    host.innerHTML = '<div class="v31-live-head">'
      + htmlOnline()
      + '<div class="v31-live-title">' + ico('msg') + ' 论坛最新动态 <small>最新发帖 / 回帖 / 附件 / 投票 · 实时增量更新</small></div>'
      + '<button type="button" class="v31-refresh" data-act="v31-refresh" aria-label="刷新论坛最新动态">刷新</button>'
      + '</div><div class="v31-feed">' + htmlFeed() + '</div>';
    L._flashIds = [];
  }
  function shell(){
    return '<section id="v31-live" class="v31-live" aria-label="实时在线与论坛最新动态"></section>';
  }

  /* ---------- 数据加载 ---------- */
  L.load = async function(force){
    if(!isServer() || L.loading) return;
    if(L.loadedOnce && !force) return;
    L.loading = true;
    var before = L.items.map(function(x){ return x.id; });
    try{
      var res = await Promise.all([Net.req('posts?limit=8'), Net.req('kv?ns=social')]);
      L.serverPosts = (res[0] && res[0].ok && res[0].posts) ? res[0].posts : [];
      if(res[1] && res[1].ok && res[1].data) L.socialData = res[1].data;
      L.items = collect();
      L.lastAt = Date.now();
      L.loadedOnce = true;
      var nowIds = L.items.map(function(x){ return x.id; });
      L._flashIds = nowIds.filter(function(id){ return before.indexOf(id) < 0; });
      if(L._flashIds.length > 3) L._flashIds = [];
    }catch(e){
      L.items = collect();
      L.loadedOnce = true;
    }finally{
      L.loading = false;
      paint();
    }
  };
  L.refresh = function(){ L.load(true); };

  Actions['v31-refresh'] = function(){ L.load(true); };
  Actions['v31-open'] = function(ds){
    if(!ds || !ds.id) return;
    if(ds.server === '0' && Actions['cm-open']){
      Actions['cm-open']({ id: ds.id });
      return;
    }
    location.hash = '#/forum?in=' + encodeURIComponent(ds.id);
    App.render();
  };

  /* ---------- 实时增量：广播到达只重绘动态容器 ---------- */
  function scheduleLoad(){
    if(document.hidden) return;
    clearTimeout(L._timer);
    L._timer = setTimeout(function(){ L.load(true); }, 260);
  }
  ['kv', 'forum', 'attach', 'poll'].forEach(function(t){
    window.addEventListener('rt:' + t, scheduleLoad);
  });
  window.addEventListener('rt:presence', paintOnline);
  window.addEventListener('rt:status', paintOnline);
  window.addEventListener('rt:poll', scheduleLoad);

  /* ---------- 挂到首页，dz-bar 之后、正文之前 ---------- */
  var origOverview = Views.overview;
  if(typeof origOverview === 'function' && !origOverview.__v31Live){
    var wrapped = function(){
      var out = origOverview.apply(this, arguments);
      if(typeof out !== 'string') return out;
      var idx = out.indexOf('<div class="dz-bar"');
      if(idx > -1){
        var close = out.indexOf('</div>', idx);
        if(close > -1) {
          var pos = close + '</div>'.length;
          return out.slice(0, pos) + shell() + out.slice(pos);
        }
      }
      return shell() + out;
    };
    wrapped.__v31Live = true;
    Views.overview = wrapped;
  }

  window.__afterRender = window.__afterRender || [];
  window.__afterRender.push(function(){
    if(window.App && App.route === 'overview'){
      paint();
      if(!L.loadedOnce || (Date.now() - L.lastAt > 60000)) L.load();
    }
  });

  /* 社区数据常在 Net.afterBoot 后才落地：首屏等它就绪再补拉一次，避免动态流只显示教研帖 */
  var bootTries = 0;
  var bootTimer = setInterval(function(){
    bootTries++;
    if((window.Social && Social.loaded) || bootTries >= 10){
      clearInterval(bootTimer);
      if(App.route === 'overview') L.load(true);
    }
  }, 450);
})();
