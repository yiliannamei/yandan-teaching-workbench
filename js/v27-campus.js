/* ==========================================================
   v27-campus.js · 脱敏学生频道
   ----------------------------------------------------------
   · GET /api/campus/events          活动日历（失败回落本机日程）
   · GET /api/campus/feed            班级圈 / 公告（仅展示脱敏字段）
   · GET|POST /api/campus/subscribe  班级与标签订阅（失败回落本机偏好）
   · 德育活动对学生只读开放
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || !window.Actions || !window.App) return;
  window.Actions = window.Actions || {};
  var CP = window.CP27 = { events: [], feed: [], sub: { board: '', tags: [] }, loaded: false, loading: false, board: '全部', fail: {} };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function ic(n){ return window.icon ? window.icon(n) : ''; }
  function online(){ return !!(window.Net && Net.mode === 'server'); }
  function isStudent(){ return !!(window.Net && Net.me && Net.me.role === 'student'); }
  /* 服务器模式游客：这些接口要求登录，前端直接跳过，不发 403 请求 */
  function needLogin(){ return online() && !(window.Net && Net.me); }
  function api(path, opt){
    if(!online() || needLogin()) return Promise.resolve(null);
    var k = (opt && opt.method || 'GET') + ' ' + path;
    if(CP.fail[k] && Date.now() < CP.fail[k]) return Promise.resolve(null);
    return Net.req(path, opt || {}).then(function(d){
      if(!d || !d.ok){ CP.fail[k] = Date.now() + 45000; return null; }
      return d;
    }).catch(function(){ CP.fail[k] = Date.now() + 45000; return null; });
  }
  function pad(n){ return n < 10 ? '0' + n : String(n); }
  function today(){ var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function daysIn(y, m){ return new Date(y, m + 1, 0).getDate(); }

  /* ---------- 数据加载（全部静默降级） ---------- */
  function loadAll(){
    if(CP.loading) return;
    CP.loading = true;
    Promise.all([
      api('campus/events'),
      api('campus/feed'),
      api('campus/subscribe')
    ]).then(function(res){
      CP.loading = false;
      CP.loaded = true;
      var ev = res[0], fd = res[1], sb = res[2];
      CP.events = (ev && Array.isArray(ev.list)) ? ev.list : [];
      if(!CP.events.length && typeof Store !== 'undefined'){
        CP.events = Store.all('events').slice(0, 30).map(function(e){
          return { id: e.id, title: e.title, date: e.date, place: e.place || '', board: '校内日程', summary: e.note || '' };
        });
      }
      CP.feed = (fd && Array.isArray(fd.list)) ? fd.list : [];
      if(sb && sb.ok) CP.sub = { board: sb.board || '', tags: Array.isArray(sb.tags) ? sb.tags : [] };
      else {
        try{ CP.sub = JSON.parse(localStorage.getItem('v27_sub') || '{"board":"","tags":[]}'); }catch(e){}
      }
      if(App.route === 'studentzone') App.render();
    });
  }

  /* ---------- 活动日历 ---------- */
  var cal = { y: new Date().getFullYear(), m: new Date().getMonth() };
  function calendarHtml(){
    var first = new Date(cal.y, cal.m, 1), start = (first.getDay() + 6) % 7;
    var dim = daysIn(cal.y, cal.m), cells = '';
    for(var i = 0; i < start; i++) cells += '<div class="cp-day mute"></div>';
    var byDate = {};
    CP.events.forEach(function(e){ var k = e.date || ''; (byDate[k] = byDate[k] || []).push(e); });
    for(var d = 1; d <= dim; d++){
      var key = cal.y + '-' + pad(cal.m + 1) + '-' + pad(d);
      var evs = byDate[key] || [];
      cells += '<div class="cp-day' + (key === today() ? ' today' : '') + '"><b>' + d + '</b>'
        + evs.slice(0, 2).map(function(e){
            return '<span class="cp-ev" title="' + esc(e.title) + '">' + esc(String(e.title).slice(0, 8)) + '</span>';
          }).join('')
        + (evs.length > 2 ? '<small>+' + (evs.length - 2) + '</small>' : '') + '</div>';
    }
    return '<section class="card"><div class="card-h"><div class="card-t">' + ic('cal') + '校园活动日历 <small>' + cal.y + ' 年 ' + (cal.m + 1) + ' 月</small></div>'
      + '<div class="cp-nav"><button type="button" class="btn xs ghost" data-act="cp-month" data-d="-1" aria-label="上个月">←</button>'
      + '<button type="button" class="btn xs ghost" data-act="cp-month" data-d="1" aria-label="下个月">→</button></div></div>'
      + '<div class="cp-week"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div>'
      + '<div class="cp-grid">' + cells + '</div>'
      + (CP.events.length ? '<div class="cp-list">' + CP.events.slice(0, 6).map(function(e){
          return '<div class="cp-row"><b>' + esc(e.date || '') + '</b><span>' + esc(e.title) + '</span><small>' + esc(e.place || '') + '</small></div>';
        }).join('') + '</div>' : '<div class="empty" style="padding:18px">活动数据暂未同步，先看看本机日程。</div>')
      + '</section>';
  }

  /* ---------- 脱敏班级圈 / 公告 ---------- */
  function feedHtml(){
    var boards = ['全部', '校园公告', '班级圈', '学生作品', '活动通知'];
    var cur = CP.board || '全部';
    var list = CP.feed.filter(function(x){ return cur === '全部' || x.board === cur; });
    return '<section class="card"><div class="card-h"><div class="card-t">' + ic('msg') + '班级圈与公告 <small>已脱敏 · 不显示学生姓名与成绩</small></div></div>'
      + '<div class="cp-chips">' + boards.map(function(b){
          return '<button type="button" class="cp-chip ' + (cur === b ? 'on' : '') + '" data-act="cp-board" data-b="' + esc(b) + '">' + esc(b) + '</button>';
        }).join('') + '</div>'
      + (list.length ? '<div class="cp-feed">' + list.map(function(x){
          return '<article class="cp-post"><div class="cp-post-h"><span class="cp-tag">' + esc(x.board || '校园') + '</span><time>' + esc(x.date || x.created_at || '') + '</time></div>'
            + '<h3>' + esc(x.title || '') + '</h3><p>' + esc(x.summary || x.body || '') + '</p>'
            + (x.place ? '<small>地点：' + esc(x.place) + '</small>' : '') + '</article>';
        }).join('') + '</div>' : '<div class="empty" style="padding:22px">这里还没有公开内容。老师发布并审核后，学生就能看到。</div>')
      + '</section>';
  }
  function subscribeHtml(){
    var tags = ['运动会', '艺术节', '科学实验', '阅读', '劳动教育'];
    return '<section class="card"><div class="card-h"><div class="card-t">' + ic('bell') + '我的订阅 <small>只订阅关心的班级与活动</small></div></div>'
      + '<div class="cp-sub"><label><span>班级 / 版面</span><select id="cp-sub-board">'
      + ['', '一(1)班', '一(2)班', '五年级', '全校'].map(function(b){
          return '<option value="' + esc(b) + '"' + (CP.sub.board === b ? ' selected' : '') + '>' + (b || '不订阅') + '</option>';
        }).join('') + '</select></label>'
      + '<div class="cp-tags">' + tags.map(function(t){
          var on = (CP.sub.tags || []).indexOf(t) > -1;
          return '<button type="button" class="cp-chip ' + (on ? 'on' : '') + '" data-act="cp-tag" data-t="' + esc(t) + '" aria-pressed="' + on + '">' + esc(t) + '</button>';
        }).join('') + '</div>'
      + '<button type="button" class="btn sm primary" data-act="cp-save">保存订阅</button></div></section>';
  }

  Views.studentzone = function(){
    var role = (window.Net && Net.me && Net.me.role) || 'guest';
    var head = '<div class="page-head"><div><h1 class="page-title">学生频道</h1>'
      + '<div class="page-sub">活动日历 · 班级圈 · 校园公告 · 我的订阅 —— 只看公开脱敏内容</div></div>'
      + '<div class="head-acts">' + (isStudent() ? '<span class="v27-badge ai">学生账号 · 只读</span>'
        : '<button type="button" class="btn sm ghost" data-act="net-login">学生登录</button>')
      + '<button type="button" class="btn sm ghost" data-act="route" data-route="moral">德育活动 →</button></div></div>';
    if(needLogin()){
      /* 游客态：不发 403 请求，紧凑提示 + 登录引导（本页讨论区入口仍在首屏） */
      return head + '<div class="card gov-empty v27-guest-banner">' + ic('shield')
        + '<div><b>登录后查看校园动态</b><span>活动日历、班级圈与公告仅对登录用户开放；本页讨论区仍可查看回帖、登录后参与。</span></div>'
        + '<button type="button" class="btn primary sm" data-act="net-login">登录查看</button></div>';
    }
    if(!CP.loaded) loadAll();
    return head
      + '<div class="cp-privacy">' + ic('shield') + ' 这里只展示经审核的公开内容：不显示学生姓名、成绩、健康记录与家长留言。发布内容一律先审后发。当前身份：' + esc(role) + '</div>'
      + '<div class="cp-layout">' + calendarHtml() + '<div class="stack">' + feedHtml() + subscribeHtml() + '</div></div>';
  };

  Actions['cp-month'] = function(ds){ cal.m += Number(ds.d) || 0; if(cal.m < 0){ cal.m = 11; cal.y--; } if(cal.m > 11){ cal.m = 0; cal.y++; } App.render(); };
  Actions['cp-board'] = function(ds){ CP.board = ds.b; App.render(); };
  Actions['cp-tag'] = function(ds){
    var arr = CP.sub.tags || [], i = arr.indexOf(ds.t);
    if(i > -1) arr.splice(i, 1); else arr.push(ds.t);
    CP.sub.tags = arr; App.render();
  };
  Actions['cp-save'] = function(){
    var sel = document.getElementById('cp-sub-board');
    CP.sub.board = sel ? sel.value : CP.sub.board;
    try{ localStorage.setItem('v27_sub', JSON.stringify(CP.sub)); }catch(e){}
    api('campus/subscribe', { method: 'POST', body: { board: CP.sub.board, tags: CP.sub.tags } }).then(function(d){
      if(window.toast) toast(d ? '订阅已保存' : '订阅已保存在本机，服务器同步后自动生效');
      App.render();
    });
  };

  /* ---------- 德育活动：学生只读开放 ---------- */
  var _gate = window.moralGate;
  window.moralGate = function(){
    if(isStudent()){
      return '<div class="card"><div class="empty" style="padding:28px;line-height:1.9">'
        + '<b>学生只读视图</b><br><span>这里能看到学校发布的德育与校园活动，但不能发布、编辑或删除。<br>活动照片与学生作品均经过审核与脱敏。</span>'
        + '<div style="margin-top:12px"><button type="button" class="btn sm primary" data-act="route" data-route="studentzone">回学生频道</button></div></div></div>';
    }
    return _gate ? _gate.apply(this, arguments) : '<div class="card"><div class="empty">请先登录查看校园活动</div></div>';
  };
  if(window.Views && Views.moral){
    var _moral = Views.moral;
    Views.moral = function(){
      var html = _moral.apply(this, arguments);
      if(!isStudent() || typeof html !== 'string') return html;
      return '<div class="cp-privacy">' + ic('shield') + ' 学生账号只读：可以浏览活动，不能修改或发布。</div>' + html;
    };
  }
})();
