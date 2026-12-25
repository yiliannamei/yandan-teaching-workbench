/* ==========================================================
   views-notices.js · v17.1 通知中心（聚合收件箱 + 分页）
   ----------------------------------------------------------
     Views.notices  #/notices
     聚合四类互动：回复我的话题 / @我的 / 我的回复被采纳 / 关注的话题有新回复
     数据为「计算式」不额外存通知（防伪造）；已读状态写入本人资料 ntfSeen / ntfReadAt
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || typeof Views === 'undefined') return;

  var ICO = function(i){ return (window.icon ? icon(i) : ''); };
  var NS = window.NS || (window.NS = { tab: 'all', page: 1, size: 10 });
  var TABS = [
    ['all', '全部', 'bell'],
    ['reply', '回复我的话题', 'msg'],
    ['mention', '@我的', 'users'],
    ['accepted', '被采纳', 'check'],
    ['watch', '关注的话题', 'heart']
  ];
  var KIND_LABEL = { reply: '回复了我的话题', mention: '提到了我', accepted: '采纳了我的回复', watch: '关注的话题有新回复' };
  var KIND_TONE = { reply: 'indigo', mention: 'violet', accepted: 'mint', watch: 'amber' };

  function serverMode(){ return !!(window.Net && Net.mode === 'server'); }
  function me(){ return serverMode() && window.Net ? Net.me : null; }
  function meName(){ return (me() && me().name) || ''; }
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
  function ensure(){
    if(window.Social && !Social.loaded && Social.load){
      Social.load().then(function(){ if(window.App && App.route === 'notices') App.render(); }, function(){});
    }
  }
  function loaded(){ return !!(window.Social && Social.loaded); }

  /* 聚合四类互动 */
  function buildFeed(name){
    var self = Social, prof = self.userProfile ? self.userProfile(name) : ((self.users || {})[name] || {});
    var seen = prof.ntfSeen || [];
    var rd = prof.ntfReadAt || '';
    var watch = prof.watch || [];
    var out = [], ids = {};
    function push(it){
      if(ids[it.id]) return;
      ids[it.id] = 1;
      it.unread = seen.indexOf(it.id) < 0 && (!rd || String(it.at || '') > rd);
      out.push(it);
    }
    Object.keys(self.posts || {}).forEach(function(pid){
      var p = self.posts[pid];
      if(!p || p.deleted) return;
      var arr = self.cmts[pid] || [];
      var byId = {};
      arr.forEach(function(c){ if(c && c.id) byId[c.id] = c; });
      arr.forEach(function(c){
        if(!c || c.deleted || !c.author || c.author === name) return;
        if(self.isBlocked && self.isBlocked(c.author)) return;
        var txt = String(c.text || '');
        var mention = txt.indexOf('@' + name) > -1;
        var mineReply = (c.parent && byId[c.parent] && byId[c.parent].author === name);
        var kind = '';
        if(mention) kind = 'mention';
        else if(p.author === name || mineReply) kind = 'reply';
        else if(watch.indexOf(pid) > -1) kind = 'watch';
        if(!kind) return;
        push({ id: 'c:' + c.id, kind: kind, at: c.at || '', by: c.author, postId: pid, title: p.title || '', text: txt.slice(0, 120) });
      });
    });
    /* 我的回复被采纳（best_<pid> = {cid, by, at}） */
    Object.keys(self.bests || {}).forEach(function(pid){
      var b = self.bests[pid];
      if(!b || !b.cid) return;
      var arr = self.cmts[pid] || [];
      var c = arr.filter(function(x){ return x && x.id === b.cid; })[0];
      if(!c || c.deleted || c.author !== name) return;
      var p = self.posts[pid];
      push({ id: 'b:' + pid + ':' + b.cid, kind: 'accepted', at: b.at || c.at || '', by: b.by || (p ? p.author : '') || '话题作者', postId: pid, title: p ? (p.title || '') : '', text: '你的回复被采纳为最佳答案：' + String(c.text || '').slice(0, 100) });
    });
    out.sort(function(a, b){ return String(b.at || '').localeCompare(String(a.at || '')); });
    return out;
  }

  function itemHtml(n){
    var initial = String(n.by || '?').slice(0, 1);
    return '<button type="button" class="nt-item' + (n.unread ? ' unread' : '') + '" data-act="notices-open" data-id="' + esc2(n.id) + '" data-pid="' + esc2(n.postId) + '">'
      + '<span class="nt-avatar tone-' + (KIND_TONE[n.kind] || 'indigo') + '" aria-hidden="true">' + esc2(initial) + '</span>'
      + '<span class="nt-main">'
      +   '<span class="nt-h"><b>' + esc2(n.by || '系统') + '</b><i class="nt-kind tone-' + (KIND_TONE[n.kind] || 'indigo') + '">' + esc2(KIND_LABEL[n.kind] || '互动') + '</i><time>' + ago(n.at) + '</time>' + (n.unread ? '<em class="nt-dot" aria-label="未读"></em>' : '') + '</span>'
      +   '<span class="nt-t">' + esc2(n.title || '（无标题话题）') + '</span>'
      +   '<span class="nt-x">' + esc2(n.text || '') + '</span>'
      + '</span>'
      + '<span class="nt-go" aria-hidden="true">查看 →</span>'
      + '</button>';
  }

  Views.notices = function(){
    ensure();
    if(serverMode() && !me()){
      return '<div class="idn-page nt-page">'
        + '<section class="idn-hero"><div class="idn-hero-main"><div class="idn-kicker">' + ICO('star') + 'NOTICE CENTER · 通知中心</div>'
        + '<h1>通知中心 · 我的互动收件箱</h1><p>把「回复我的话题 / @我的 / 我的回复被采纳 / 关注的话题有新回复」聚合成一个收件箱，按时间倒序分页查看，未读一目了然。</p>'
        + '<div class="idn-hero-acts"><button type="button" class="btn primary" data-act="net-login">登录后查看通知</button><button type="button" class="btn ghost" data-act="route" data-route="roles">四类身份与权限</button></div></div></section>'
        + '<div class="card idn-gate"><div class="idn-gate-ic">' + ICO('bell') + '</div><div class="idn-gate-tag">需要登录</div><h2>登录后才会收到属于你的互动通知</h2><p class="idn-gate-tip">通知由话题、回帖与最佳答案实时计算得出，不额外保存副本，天然防伪造。</p></div></div>';
    }
    if(!loaded()){
      return '<div class="idn-page nt-page"><section class="idn-hero idn-hero-sk"><div class="idn-hero-main"><div class="idn-kicker">NOTICE CENTER</div><h1>通知中心</h1><p>正在读取互动数据…</p></div></section></div>';
    }
    var name = meName() || (window.Net && Net.me ? Net.me.name : '我');
    var all = buildFeed(name);
    var counts = { all: all.length };
    all.forEach(function(n){ counts[n.kind] = (counts[n.kind] || 0) + 1; });
    var unread = all.filter(function(n){ return n.unread; }).length;
    var tab = NS.tab || 'all';
    var list = tab === 'all' ? all : all.filter(function(n){ return n.kind === tab; });
    var size = NS.size || 10;
    var pages = Math.max(1, Math.ceil(list.length / size));
    if(NS.page > pages) NS.page = pages;
    if(NS.page < 1) NS.page = 1;
    var slice = list.slice((NS.page - 1) * size, NS.page * size);
    var tabsHtml = '<div class="nt-tabs" role="tablist" aria-label="通知分类">' + TABS.map(function(t){
      var c = counts[t[0]] || 0;
      return '<button type="button" role="tab" aria-selected="' + (tab === t[0]) + '" class="nt-tab' + (tab === t[0] ? ' on' : '') + '" data-act="nt-tab" data-t="' + t[0] + '">' + ICO(t[2]) + t[1] + '<i>' + c + '</i></button>';
    }).join('') + '</div>';
    var listHtml;
    if(!slice.length){
      listHtml = '<div class="card gov-empty">' + ICO('bell') + '<b>' + (tab === 'all' ? '还没有互动通知' : '这个分类下暂时没有通知') + '</b><span>' + (tab === 'all' ? '当有人回复你的话题、在回帖里 @你、你的回复被采纳为最佳答案，或你关注的话题有新回复时，会出现在这里。' : '切换上方分类看看其他通知。') + '</span>'
        + '<button type="button" class="btn sm primary" data-act="route" data-route="community" style="margin-top:6px">去 nhj 发帖参与讨论</button></div>';
    }else{
      listHtml = '<div class="nt-list" role="list">' + slice.map(itemHtml).join('') + '</div>';
    }
    var pager = '';
    if(list.length > size){
      var btns = '';
      var start = Math.max(1, NS.page - 2), end = Math.min(pages, start + 4);
      if(end - start < 4) start = Math.max(1, end - 4);
      btns += '<button type="button" class="nt-pg" data-act="notices-page" data-p="' + (NS.page - 1) + '"' + (NS.page <= 1 ? ' disabled' : '') + '>上一页</button>';
      for(var i = start; i <= end; i++){
        btns += '<button type="button" class="nt-pg' + (i === NS.page ? ' on' : '') + '" data-act="notices-page" data-p="' + i + '"' + (i === NS.page ? ' aria-current="page"' : '') + '>' + i + '</button>';
      }
      btns += '<button type="button" class="nt-pg" data-act="notices-page" data-p="' + (NS.page + 1) + '"' + (NS.page >= pages ? ' disabled' : '') + '>下一页</button>';
      pager = '<div class="nt-pager" role="navigation" aria-label="通知分页"><span class="nt-pg-info">共 ' + list.length + ' 条 · 第 ' + NS.page + ' / ' + pages + ' 页 · 每页 ' + size + ' 条</span><div class="nt-pg-btns">' + btns + '</div></div>';
    }
    return '<div class="idn-page nt-page">'
      + '<section class="idn-hero"><div class="idn-hero-main">'
      +   '<div class="idn-kicker">' + ICO('star') + 'NOTICE CENTER · 通知中心</div>'
      +   '<h1>通知中心 · 我的互动收件箱</h1>'
      +   '<p>把「回复我的话题 / @我的 / 我的回复被采纳 / 关注的话题有新回复」聚合成一个收件箱，按时间倒序分页查看；点开任意一条即标记已读并直达对应楼层。</p>'
      +   '<div class="idn-hero-acts"><button type="button" class="btn ghost" data-act="nt-read-all"' + (unread ? '' : ' disabled') + '>' + ICO('check') + '全部标为已读' + (unread ? '（' + unread + '）' : '') + '</button>'
      +     '<button type="button" class="btn ghost" data-act="route" data-route="community">' + ICO('msg') + '去 nhj 论坛</button></div>'
      + '</div><div class="idn-hero-side gov-side">'
      +   '<div class="gov-side-n"><b>' + all.length + '</b><span>全部通知</span></div>'
      +   '<div class="gov-side-n"><b>' + unread + '</b><span>未读</span></div>'
      +   '<div class="gov-side-n"><b>' + (counts.accepted || 0) + '</b><span>被采纳</span></div>'
      + '</div></section>'
      + tabsHtml
      + listHtml + pager
      + '<div class="card gov-note">' + ICO('bell') + '<div><b>通知口径</b><span>通知不单独存一份副本，而是由话题、回帖、最佳答案与关注列表实时计算（防伪造、不会漏同步）；已读记录保存在本人资料（ntfSeen / ntfReadAt）。帖子列表页的「互动提醒」弹窗保留，内容与本页一致。</span></div></div>'
      + '</div>';
  };

  Actions['nt-tab'] = function(ds){ NS.tab = ds.t || 'all'; NS.page = 1; App.render(); };
  Actions['notices-page'] = function(ds){
    var p = parseInt(ds.p, 10) || 1;
    NS.page = Math.max(1, p);
    App.render();
    try{ window.scrollTo({ top: 0, behavior: 'smooth' }); }catch(e){}
  };
  Actions['nt-read-all'] = function(){
    var prof = window.Social && Social.ensureMe ? Social.ensureMe() : null;
    if(!prof){ toast('请先登录'); return; }
    prof.ntfReadAt = new Date().toISOString();
    prof.ntfSeen = [];
    Social.putUser(prof).then(function(){ toast('已全部标为已读'); App.render(); }, function(e){ toast((e && e.message) || '操作失败'); });
  };
  Actions['notices-open'] = function(ds){
    var prof = window.Social && Social.ensureMe ? Social.ensureMe() : null;
    if(prof && ds.id){
      var seen = (prof.ntfSeen || []).slice();
      if(seen.indexOf(ds.id) < 0) seen.push(ds.id);
      if(seen.length > 400) seen = seen.slice(-400);
      prof.ntfSeen = seen;
      Social.putUser(prof).catch(function(){});
    }
    if(App.route === 'notices') App.render();
    if(App.route === 'community' || App.route === 'wbcommunity') App.render();
    else location.hash = '#/community?post=' + encodeURIComponent(ds.pid || '');
    setTimeout(function(){ if(window.Actions && Actions['cm-open'] && ds.pid) Actions['cm-open']({ id: ds.pid }); }, 140);
  };
})();
