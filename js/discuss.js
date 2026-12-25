/* ==========================================================
   discuss.js · v16.6 补丁 · 全站讨论区（每个页面都能发帖 / 回帖）
   ----------------------------------------------------------
   背景：v16.1 精简导航后，只有 nhj / WorkBuddy 社区 / 光影社区
   三处具备完整的发帖回帖；资源库、教学工作等工作区只有
   业务表单（添加资源、添加日程…），看起来「不像论坛」。
   v16.6：配色坊纳入讨论区。
   v22.3：补齐其余 24 个顶层页面（效果看板 / AI 助教 / 校园生活五模块 / 治理页等），
          全站 77 个可访问路由（38 个工作区子页 + 导航顶层页 + 搜索/我的/待办/互动教研）
          全部具备发帖与回帖入口：访客能看到入口与登录引导，登录后即可发起话题、回帖。
   v22.5：新增「古诗词 · 成语」顶层页，讨论区覆盖 35 个顶层页、全站 77 个可访问路由。
   v23.0：新增「AI 工作台 / 协作文档 / 数据中台」三个顶层页，讨论区覆盖 38 个顶层页、全站 80 个可访问路由。
   本模块给这些页面追加一块「本页讨论区」：
     · 顶部一条讨论区入口条，直接有「发起话题」按钮
     · 页尾一块话题列表，点开即复用 community.js 的话题详情弹窗
       （回帖、楼中楼、点赞、表情回应、最佳答案全套能力）
     · 数据复用 Social（social 命名空间的 post_/cmt_ 键），
       帖子带 zone 字段标记所属页面，board 用合法板块，
       因此讨论区话题也会同步出现在 nhj 主论坛，不会形成孤岛
     · 服务端 _social_check / 权限 / 频率限制全部沿用，无新接口
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || typeof Views === 'undefined') return;

  /* 需要讨论区的顶层页面（community / wbcommunity / mediahub 本身
     就是完整论坛，不重复挂） */
  var ZONES = {
    overview:    { t: '今日校园',   board: 'edu'  },
    teaching:    { t: '教学工作',   board: 'edu'  },
    toolbox:     { t: '教学百宝箱', board: 'tech' },
    resourcehub: { t: '资源库',     board: 'tech' },
    colorlab:    { t: '配色坊',     board: 'tech'  },
    familyhub:   { t: '家校共育',   board: 'edu'  },
    growth:      { t: '成长学院',   board: 'edu'  },
    officehub:   { t: '协同办公',   board: 'tech' },
    adminhub:    { t: '校务管理',   board: 'tech' },
    inbox:       { t: '消息中心',   board: 'edu'  },
    /* v22.3：补齐其余顶层页面 —— 让「每个页面都能发帖、能回帖」真正成立 */
    impact:      { t: '效果看板',   board: 'edu'  },
    evidence:    { t: '使用证据',   board: 'edu'  },
    roles:       { t: '身份门户',   board: 'edu'  },
    teacherspace:{ t: '教师发展中心', board: 'edu' },
    leaderdesk:  { t: '管理驾驶舱', board: 'edu'  },
    familyzone:  { t: '家长通道',   board: 'edu'  },
    visitorguide:{ t: '访客导览',   board: 'edu'  },
    studentzone: { t: '学生频道',   board: 'edu'  },
    tasks:       { t: '教学任务',   board: 'edu'  },
    moral:       { t: '德育与校园活动', board: 'edu' },
    attachments: { t: '附件管理',   board: 'tech' },
    ai:          { t: 'AI 助教小丹', board: 'edu' },
    aidash:      { t: 'AI 能力大屏', board: 'edu' },
    agreement:   { t: '服务与安全协议', board: 'edu' },
    notices:     { t: '通知中心',   board: 'edu'  },
    lessonai:    { t: 'AI 备课讲评', board: 'edu' },
    poetry:      { t: '古诗词 · 成语', board: 'edu' },
    aiwork:      { t: 'AI 工作台',   board: 'tech' },
    collabdocs:  { t: '协作文档',   board: 'tech' },
    datacenter:  { t: '数据中台',   board: 'tech' },
    subjecttools:{ t: '学科工具',   board: 'tech' },
    classrank:   { t: '班级评比',   board: 'edu'  },
    stuexpo:     { t: '学生展评',   board: 'edu'  },
    canteen:     { t: '食堂菜谱',   board: 'edu'  },
    survey:      { t: '问卷调研',   board: 'edu'  },
    copyright:   { t: '版权登记',   board: 'edu'  },
    modqueue:    { t: '审核与申诉', board: 'edu'  },
    trust:       { t: '信任等级',   board: 'edu'  },
    apidocs:     { t: '开放接口',   board: 'tech' },
    govconfig:   { t: '治理设置',   board: 'tech' },
    search:      { t: '站内搜索',   board: 'edu'  },
    me:          { t: '我的主页',   board: 'edu'  },
    todos:       { t: '全部待办',   board: 'edu'  },
    multimedia:  { t: '多媒体技术专区', board: 'tech' },
    edustudio:   { t: '教学工坊',   board: 'edu'  }
  };
  /* v32.1 精修③：45 区分组马卡龙语义色（11 色统一色板，相邻不撞色）
     薄荷 / 蜜桃 / 湖青 / 丁香 / 樱粉 / 奶油 / 抹茶 / 天空 / 云雾 / 珊瑚 / 梅紫 */
  var ZONE_TONE = {
    overview:'mint',      teaching:'peach',     toolbox:'aqua',       resourcehub:'lilac',  colorlab:'rose',
    familyhub:'butter',   growth:'sage',        officehub:'sky',      adminhub:'slate',     inbox:'coral',
    impact:'sky',         evidence:'aqua',      roles:'lilac',        teacherspace:'peach', leaderdesk:'butter',
    familyzone:'rose',    visitorguide:'mint',  studentzone:'lilac',  tasks:'peach',        moral:'sage',
    attachments:'slate',  ai:'aqua',            aidash:'sky',         agreement:'slate',    notices:'mint',
    lessonai:'aqua',      poetry:'plum',        aiwork:'sky',         collabdocs:'butter',  datacenter:'sky',
    subjecttools:'mint',  classrank:'butter',   stuexpo:'rose',       canteen:'peach',      survey:'sage',
    copyright:'plum',     modqueue:'coral',     trust:'butter',       apidocs:'sky',        govconfig:'slate',
    search:'aqua',        me:'rose',            todos:'coral',        multimedia:'plum',    edustudio:'mint'
  };
  var BOARD_NAME = { edu: '教育教学', media: '影音分享', tech: '电脑技术', study: '教育教学', wb: 'WorkBuddy' };
  var D = { active: '', _loading: false };
  D.ZONES = ZONES;   // 供帮助中心「数据服务自检」统计讨论区覆盖
  D.ZONE_TONE = ZONE_TONE;
  D.zoneTone = function(zone){ return ZONE_TONE[zone] || 'mint'; };
  window.Discuss = D;

  /* 局部转义：不要与 ui.js 的 const esc 同名判断，否则会自递归 */
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function ico(n){ return (typeof icon === 'function') ? icon(n) : ''; }
  function toast(m){ if(typeof window.toast === 'function') window.toast(m); }
  function isServer(){ return !!(window.Net && Net.mode === 'server'); }
  function meName(){
    if(isServer()) return (Net.me && Net.me.name) || '';
    return (window.Store && Store.db && Store.db.settings && Store.db.settings.teacher) || '本机教师';
  }
  function loggedIn(){ return !isServer() || !!Net.me; }
  function requireLogin(action){
    if(loggedIn()) return true;
    /* 记住刚才想做的操作，登录成功后自动续接，不必再点一次 */
    if(action){ try{ sessionStorage.setItem('twb_pending', JSON.stringify(action)); }catch(e){} }
    toast('请先登录，登录后会自动继续刚才的操作');
    if(window.Actions && Actions['net-login']) Actions['net-login']();
    return false;
  }
  /* 登录成功后由 net.js 调用：恢复到先前想发起的话题 */
  D.resume = function(){
    var raw = null;
    try{ raw = sessionStorage.getItem('twb_pending'); sessionStorage.removeItem('twb_pending'); }catch(e){}
    if(!raw) return;
    var a; try{ a = JSON.parse(raw); }catch(e){ return; }
    if(a && a.act === 'dz-new') setTimeout(function(){ Actions['dz-new']({ zone: a.zone }); }, 320);
  };
  function nowIso(){ return new Date().toISOString(); }

  /* 当前叶子路由归属哪个讨论区：#/resources → resourcehub */
  function zoneOf(route){
    if(window.HUB_OF && window.HUB_OF[route]) return window.HUB_OF[route];
    return route;
  }

  D.sort = 'active';
  function dzAgo(iso){
    var t = new Date(iso).getTime(); if(isNaN(t)) return '';
    var d = Date.now() - t;
    if(d < 60000) return '刚刚';
    if(d < 3600000) return Math.floor(d / 60000) + ' 分钟前';
    if(d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
    if(d < 2592000000) return Math.floor(d / 86400000) + ' 天前';
    return String(iso || '').slice(0, 10);
  }
  function lastActOf(p){
    var arr = ((window.Social && Social.cmts && Social.cmts[p.id]) || []).filter(function(c){ return c && !c.deleted; });
    var last = null;
    for(var i = 0; i < arr.length; i++){
      if(!last || String(arr[i].at || '') >= String(last.at || '')) last = arr[i];
    }
    return { at: last ? String(last.at || '') : String(p.at || ''), by: last ? String(last.author || '') : String(p.author || ''), n: arr.length };
  }
  function postsOf(zone){
    var S = window.Social;
    if(!S || !S.posts) return [];
    var list = Object.keys(S.posts).map(function(k){ return S.posts[k]; })
      .filter(function(p){ return p && !p.deleted && p.zone === zone; });
    list.sort(function(a, b){
      if(!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      var la = lastActOf(a), lb = lastActOf(b);
      if(D.sort === 'new') return String(b.at || '').localeCompare(String(a.at || ''));
      if(D.sort === 'reply') return lb.n - la.n || String(lb.at || '').localeCompare(String(la.at || ''));
      return String(lb.at || '').localeCompare(String(la.at || '')) || String(b.at || '').localeCompare(String(a.at || ''));
    });
    return list;
  }

  /* 加载时序很关键：Net.probe() 完成前 Net.mode 还是 'local'，
     此时调用 Social.load() 会误走 localStorage 分支，只加载 4 个
     种子帖，反而把服务器上的话题「藏」起来。
     因此统一等 Net.afterBoot() 探测结束后再加载社区数据。
     v28.1：Social.load() 内部吞掉 /api/kv 失败并落到本地种子，
     故在这里包裹 _parse 确认服务器数据确已到手，并做有限重试
     （最多 3 次、间隔 650ms），避免首屏偶发「还没有话题」空态。 */
  D._serverLoaded = false;
  D._loadTries = 0;
  D._retryTimer = null;
  var origParse = window.Social && Social._parse;
  if(typeof origParse === 'function' && !window.Social.__dzParseWrapped){
    window.Social.__dzParseWrapped = true;
    window.Social._parse = function(){
      var r = origParse.apply(this, arguments);
      /* /api/kv 成功解析即确认服务器数据，不等 Social.load() 后续 membersLoad，
         让登录态首屏与游客态同样快（避免首屏 2.5s 内仍停在加载态） */
      if(isServer()){
        D._serverLoaded = true;
        if(D._retryTimer){ clearTimeout(D._retryTimer); D._retryTimer = null; }
        setTimeout(function(){ if(window.App) try{ App.render(); }catch(e){} }, 0);
      }
      return r;
    };
  }
  function settleLoaded(){
    /* v31：重试耗尽后不再停在「正在加载讨论内容…」，转为空态并给出发起首帖引导 */
    D._serverLoaded = true;
    D._loading = false;
    if(window.App) try{ App.render(); }catch(e){}
  }
  function scheduleRetry(){
    if(D._retryTimer) return;
    D._retryTimer = setTimeout(function(){
      D._retryTimer = null;
      D._loading = false;
      if(D._loadTries >= 3){ settleLoaded(); return; }
      kickLoad();
    }, 650);
  }
  function kickLoad(){
    var S = window.Social;
    if(!S || !S.load || D._loading) return;
    if(!isServer()){
      /* 离线 / 本机模式：本地种子即最终数据，确认后不再重拉 */
      if(S.loaded){ D._serverLoaded = true; return; }
      D._loading = true;
      S.load().then(function(){
        D._loading = false; D._serverLoaded = true;
        if(window.App) try{ App.render(); }catch(e){}
      }, function(){ D._loading = false; });
      return;
    }
    /* 外部（如 net.js 登录）将 Social.loaded 置回 false：作废上一轮确认，允许重新拉取 */
    if(!S.loaded){ D._serverLoaded = false; D._loadTries = 0; }
    if(D._serverLoaded) return;
    if(D._loadTries >= 3){ settleLoaded(); return; }
    D._loadTries++;
    /* 本地种子态（S._seeded && !D._serverLoaded）或首次加载失败：重置后强制重拉 */
    S.loaded = false;
    S._loading = null;
    D._loading = true;
    S.load(true).then(function(){
      D._loading = false;
      if(!D._serverLoaded) scheduleRetry();   // 失败被 Social.load 吞掉时补一次重拉
      if(window.App) try{ App.render(); }catch(e){}
    }, function(){
      D._loading = false;
      scheduleRetry();
    });
  }
  function ensureLoad(){ if(D._bootReady || isServer()) kickLoad(); }
  /* 公网首屏抢跑：Net.probe() 一确认 server 模式就并行拉社区数据，
     不等 afterBoot 里 loadPerms / fetchMe 的串行栈，避免 2.5s 内仍停在加载态。 */
  var earlyPoll = setInterval(function(){
    if(isServer() && !D._serverLoaded){
      kickLoad();
      if(D._serverLoaded || D._loadTries >= 3) clearInterval(earlyPoll);
    }else if(D._bootReady){
      clearInterval(earlyPoll);
    }
  }, 120);
  setTimeout(function(){ clearInterval(earlyPoll); }, 4000);
  if(window.Net && typeof Net.afterBoot === 'function'){
    var origBoot = Net.afterBoot.bind(Net);
    Net.afterBoot = function(){
      return Promise.resolve(origBoot()).then(function(){
        D._bootReady = true;
        kickLoad();
      });
    };
  }else{
    D._bootReady = true;
  }
  /* 兜底：极端情况下 afterBoot 未执行也不让讨论区一直空着 */
  setTimeout(function(){ D._bootReady = true; kickLoad(); }, 3200);

  function countHtml(p, zone){
    var act = lastActOf(p);
    return '<span class="dz-num">' + ico('msg') + ' ' + act.n + '</span>'
      + '<span class="dz-num">' + ico('heart') + ' ' + ((p.likes || []).length) + '</span>';
  }

  function dzIsAdmin(){
    return !!(window.Net && Net.mode === 'server' && typeof Net.isAdmin === 'function' && Net.isAdmin());
  }
  function itemHtml(p, zone){
    var date = String(p.at || '').slice(0, 10) || '刚刚';
    var name = String(p.author || '匿名');
    var badge = p.pinned ? '<em class="dz-tag pin">置顶</em>' : (p.essence ? '<em class="dz-tag ess">精华</em>' : '');
    if(p.locked) badge += '<em class="dz-tag lock">已锁定</em>';
    var main = '<button type="button" class="dz-item" data-act="dz-open" data-id="' + esc(p.id) + '">'
      + '<span class="dz-ava">' + esc(name.slice(0, 1)) + '</span>'
      + '<span class="dz-main">'
      +   '<span class="dz-t">' + badge + esc(p.title) + '</span>'
      +   '<span class="dz-m">' + esc(name) + ' · ' + esc(date) + ' · ' + esc(BOARD_NAME[p.board] || '教育教学') + '</span>'
      +   (function(){
        var a = lastActOf(p);
        return '<span class="dz-last" title="最后回复时间 ' + esc(String(a.at || '').replace('T', ' ').slice(0, 16)) + '">'
          + (a.n ? '最后回复 ' + esc(a.by) + ' · ' + dzAgo(a.at) : '暂无回复') + '</span>';
      })()
      + '</span>'
      + '<span class="dz-nums">' + countHtml(p, zone) + '</span>'
      + '</button>';
    /* v31.1：行尾直接给出「作者编辑/删除 + 管理员锁定/置顶/删除」，不必钻进详情弹窗 */
    var admin = dzIsAdmin();
    var mine = !!(meName() && p.author === meName());
    if(!admin && !mine) return main;
    var ops = '<span class="dz-admin-mini" role="group" aria-label="话题操作">';
    if(mine){
      ops += '<button type="button" class="dz-mini-btn edit" data-act="dz-self-edit" data-id="' + esc(p.id) + '" data-title="' + esc(p.title) + '" title="编辑我发布的话题">编辑</button>'
          +  '<button type="button" class="dz-mini-btn danger" data-act="dz-self-del" data-id="' + esc(p.id) + '" data-title="' + esc(p.title) + '" title="删除我发布的话题（进回收站）">删除</button>';
    }
    if(admin){
      /* v31.2：管理员编辑他人话题；自己的帖已有 dz-self-edit，不重复渲染 */
      if(!mine) ops += '<button type="button" class="dz-mini-btn edit" data-act="dz-mod-edit" data-id="' + esc(p.id) + '" data-title="' + esc(p.title) + '" title="编辑他人话题">编辑</button>';
      ops += '<button type="button" class="dz-mini-btn" data-act="dz-mod-lock" data-id="' + esc(p.id) + '" data-title="' + esc(p.title) + '" title="' + (p.locked ? '解锁话题' : '锁定话题（禁止回帖）') + '">' + (p.locked ? '解锁' : '锁定') + '</button>'
          +  '<button type="button" class="dz-mini-btn" data-act="dz-mod-pin" data-id="' + esc(p.id) + '" data-title="' + esc(p.title) + '" title="' + (p.pinned ? '取消置顶' : '置顶话题') + '">' + (p.pinned ? '取消置顶' : '置顶') + '</button>';
      if(!mine) ops += '<button type="button" class="dz-mini-btn danger" data-act="dz-mod-del" data-id="' + esc(p.id) + '" data-title="' + esc(p.title) + '" title="删除话题（进回收站）">删除</button>';
    }
    return '<div class="dz-row">' + main + ops + '</span></div>';
  }

  /* 从 D.bar(zone) 复用「发起话题」按钮，避免空状态里重复定义 action / id */
  function newTopicBtn(zone){
    var m = /(<button\b[^>]*data-act="dz-new"[^>]*>[\s\S]*?<\/button>)/.exec(D.bar(zone));
    return m ? m[1] : '';
  }

  D.bar = function(zone){
    var cfg = ZONES[zone];
    if(!cfg) return '';
    var S = window.Social;
    var n = (S && S.loaded) ? postsOf(zone).length : 0;
    /* 状态文案按当前身份如实显示：未登录 → 引导登录；登录后按权限矩阵区分能否发帖/回帖 */
    var isSrv = !!(window.Net && Net.mode === 'server');
    var logged = !!(window.Net && Net.me);
    var canP = !isSrv || !Net.can || Net.can('post');
    var canR = !isSrv || !Net.can || Net.can('reply');
    var st = (isSrv && !logged) ? '登录后可发帖回帖'
           : (canP && canR ? '能发帖 · 能回帖'
           : (canR ? '可回帖 · 发帖只读' : (canP ? '可发帖 · 仅浏览' : '当前身份只读 · 不发布')));
    return '<div class="dz-bar" data-dz-zone="' + esc(zone) + '" data-tone="' + D.zoneTone(zone) + '">'
      + '<span class="dz-bar-ico">' + ico('msg') + '</span>'
      + '<span class="dz-bar-t">' + esc(cfg.t) + ' · 讨论区</span>'
      + '<span class="dz-bar-n">' + n + ' 个话题</span>'
      + '<span class="dz-bar-s">' + st + '</span>'
      + '<span class="dz-bar-acts">'
      +   '<button type="button" class="btn sm" data-act="dz-jump" data-zone="' + esc(zone) + '">查看 / 回帖</button>'
      +   '<button type="button" class="btn sm" data-act="dz-attach" data-zone="' + esc(zone) + '">' + ico('upload') + ' 上传附件</button>'
      +   '<button type="button" class="btn primary sm" data-act="dz-new" data-zone="' + esc(zone) + '">' + ico('plus') + ' 发起话题</button>'
      + '</span></div>';
  };

  D.box = function(zone){
    var cfg = ZONES[zone];
    if(!cfg) return '';
    var S = window.Social;
    var pending = isServer() && !D._serverLoaded;   // 服务器数据尚未确认，不渲染假空态
    var list, foot;
    if(!S || !S.loaded || (pending && !postsOf(zone).length)){
      ensureLoad();
      list = '<div class="dz-empty">正在加载讨论内容…</div>';
      foot = '';
    }else{
      var arr = postsOf(zone);
      list = arr.length
        ? arr.slice(0, 30).map(function(p){ return itemHtml(p, zone); }).join('')
        : '<div class="dz-empty"><span>本区暂无话题 · 发起本区首个话题，把讨论开起来。</span>' + newTopicBtn(zone) + '</div>';
      foot = '<div class="dz-foot">共 ' + arr.length + ' 个话题 · 点击话题可查看详情、回帖、点赞；话题同时出现在 nhj</div>';
    }
    return '<section class="dz-box" id="dz-box" data-dz-zone="' + esc(zone) + '" data-tone="' + D.zoneTone(zone) + '">'
      + '<div class="dz-head">'
      +   '<div class="dz-head-l"><span class="dz-head-ico">' + ico('msg') + '</span>'
      +     '<div><h2>' + esc(cfg.t) + ' · 讨论区</h2><p>本页的话题与回帖，和 nhj 使用同一套社区数据</p></div></div>'
      +   '<button type="button" class="btn primary" data-act="dz-new" data-zone="' + esc(zone) + '">' + ico('plus') + ' 发起话题</button>'
      + '</div>'
      + '<div class="dz-sortbar" role="group" aria-label="话题排序">'
      +   '<span style="font-size:11.5px;color:var(--mute,var(--ink-2))">排序</span>'
      +   [['active','最新回复'],['new','最新发布'],['reply','回复最多']].map(function(x){
        return '<button type="button" class="dz-sort-btn' + (D.sort === x[0] ? ' on' : '') + '" data-act="dz-sort" data-s="' + x[0] + '" aria-pressed="' + (D.sort === x[0] ? 'true' : 'false') + '">' + x[1] + '</button>';
      }).join('')
      + '</div>'
      + '<div class="dz-list">' + list + '</div>'
      + foot
      + '</section>';
  };

  D.html = function(zone){
    D.active = zone;
    /* 所有视图统一：入口条放正文开头，话题列表放正文之后 */
    var bar = D.bar(zone);
    return { bar: bar, box: D.box(zone) };
  };

  /* ---------- 动作 ---------- */
  Actions['dz-sort'] = function(ds){
    D.sort = ds.s || 'active';
    if(window.App) App.render();
  };
  Actions['dz-jump'] = function(ds){
    var box = document.getElementById('dz-box');
    /* 话题列表尚未挂载时按 zone 回退，避免「查看 / 回帖」点了没反应 */
    if(!box && ds && ds.zone && ZONES[ds.zone]){
      toast('本页话题列表正在加载，请稍候再试');
      return;
    }
    if(box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  Actions['dz-new'] = function(ds){
    var zone = (ds && ds.zone) || D.active || zoneOf(window.App ? App.route : 'overview');
    if(!requireLogin({ act: 'dz-new', zone: zone })) return;
    var cfg = ZONES[zone];
    if(!cfg){ toast('当前页面暂不支持发起话题'); return; }
    if(isServer() && Net.can && !Net.can('post')){
      toast('当前账号暂时没有发帖权限，请联系管理员'); return;
    }
    D.formZone = zone;
    var canUp = !(isServer() && window.Net && !Net.can('attach'));
    var h = '<div class="modal-head"><h3 class="dz-title">' + ico('plus') + ' 在「' + esc(cfg.t) + '」发起话题</h3>'
      + '<button class="x" data-act="close-modal">×</button></div>'
      + '<div class="dz-form">'
      +   '<label for="dz-f-title">话题标题</label>'
      +   '<input id="dz-f-title" maxlength="120" placeholder="用一句话说清楚想讨论什么">'
      +   '<label for="dz-f-body">正文</label>'
      +   '<textarea id="dz-f-body" rows="7" maxlength="20000" placeholder="补充背景、做法或疑问，支持 Markdown 与 ![](图片链接)"></textarea>'
      +   (canUp ? '<label>附件（可选 · 图片 / 压缩包 / 文档 / 音视频，最多 9 个，单个 ≤100MB）</label>'
      +     '<div class="fa-picker"><input id="dz-f-file" type="file" multiple hidden aria-label="添加附件">'
      +     '<button type="button" class="btn sm" data-act="dz-fa-pick">' + (window.icon ? icon('upload') : '') + ' 添加附件</button>'
      +     '<span class="dz-tip">可拖拽文件到弹窗，或 Ctrl+V 粘贴截图；超过 100MB 请传网盘后贴链接</span></div>'
      +     '<div id="dz-f-slot"></div>' : '')
      +   '<p class="dz-tip">发布后话题会同时出现在「' + esc(cfg.t) + ' · 讨论区」与 nhj（' + esc(BOARD_NAME[cfg.board]) + '板块），可在详情里回帖、点赞。</p>'
      +   '<div id="dz-ai-out"></div>'
      + '</div>'
      + '<div class="modal-foot"><button type="button" class="btn sm" data-act="dz-ai-assist">AI 助手</button>'
      + '<button class="btn" data-act="close-modal">取消</button>'
      + '<button class="btn primary" data-act="dz-submit">发布话题</button></div>';
    if(typeof openModal === 'function') openModal(h, true);
    // v26.0：讨论区发帖附件队列。复用 window.FA，但用独立 scope 避免与社区发帖队列串台。
    if(canUp && window.FA){
      FA.registerScope('dz', { slotId: 'dz-f-slot', inputId: 'dz-f-file' });
      FA.clear('dz');
      FA.render('dz');
    }
  };

  /* v26.0：讨论区附件按钮 → 触发文件选择 */
  Actions['dz-fa-pick'] = function(){
    var inp = document.getElementById('dz-f-file');
    if(inp) inp.click();
  };

  /* 讨论区独立「上传附件」入口：复用 Net.uploadXhr（服务端鉴权 + 100MB 硬顶 + 进度），
     上传后附件自动进入附件台账；发帖时也可再用「添加附件」随帖提交。 */
  Actions['dz-attach'] = function(ds){
    if(!requireLogin({ act: 'dz-attach', zone: (ds && ds.zone) || D.active })) return;
    if(isServer() && Net.can && !Net.can('attach')){
      toast('当前身份没有上传附件的权限'); return;
    }
    var cap = Math.min(100, (window.Net && typeof Net.attachMB === 'function' && Net.attachMB()) || 100);
    var zone = (ds && ds.zone) || D.active || zoneOf(App.route);
    var h = '<div class="modal-head"><h3 class="dz-title">' + ico('upload') + ' 上传附件 · ' + esc((ZONES[zone] || {}).t || '讨论区') + '</h3>'
      + '<button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="att-upload-box">'
      + '<p class="dz-tip">单个文件上限 ' + cap + 'MB（硬顶 100MB），走服务端鉴权与内容校验；图片 / 压缩包自动放行，办公文档与音视频进入人工审核。</p>'
      + '<label class="att-upload-drop" for="dz-up-file">'
      + '<input id="dz-up-file" type="file" aria-label="选择要上传的附件">'
      + '<span>' + ico('cloud') + '</span><b>点击选择文件</b><small>支持拖拽文件到此处</small></label>'
      + '<div id="dz-up-prog" class="att-upload-prog" hidden><div class="att-upload-bar"><i id="dz-up-fill"></i></div>'
      + '<span id="dz-up-pct">0%</span><small id="dz-up-msg">准备上传…</small></div>'
      + '</div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>'
      + '<button class="btn primary" data-act="dz-upload-go">' + ico('upload') + ' 开始上传</button></div>';
    if(typeof openModal === 'function') openModal(h, true);
  };
  Actions['dz-upload-go'] = function(){
    var inp = document.getElementById('dz-up-file');
    var f = inp && inp.files && inp.files[0];
    if(!f){ toast('请先选择要上传的文件'); return; }
    if(isServer() && Net.can && !Net.can('attach')){ toast('当前身份没有上传附件的权限'); return; }
    var cap = Math.min(100, (window.Net && typeof Net.attachMB === 'function' && Net.attachMB()) || 100);
    if(f.size > cap * 1048576 || f.size > 100 * 1048576){
      toast('「' + f.name + '」超过 ' + cap + 'MB 上限（硬顶 100MB），请压缩或拆分后再传'); return;
    }
    var btn = document.querySelector('[data-act="dz-upload-go"]');
    var box = document.getElementById('dz-up-prog');
    if(btn) btn.disabled = true;
    if(box) box.hidden = false;
    Net.uploadXhr(f, function(p){
      var n = (p && p.pct) || 0;
      var fill = document.getElementById('dz-up-fill');
      var pct = document.getElementById('dz-up-pct');
      var msg = document.getElementById('dz-up-msg');
      if(fill) fill.style.width = n + '%';
      if(pct) pct.textContent = n + '%';
      if(msg) msg.textContent = '正在上传「' + f.name + '」… ' + n + '%';
    }).then(function(r){
      if(btn) btn.disabled = false;
      if(r && r.ok){
        toast('附件「' + (r.name || f.name) + '」上传成功，已登记到附件台账');
        if(typeof closeModal === 'function') closeModal();
        if(window.ATT16 && ATT16.reload) ATT16.reload();
      }else{
        var err = (r && r.error) || '上传失败，请重试';
        var msg2 = document.getElementById('dz-up-msg');
        if(msg2) msg2.textContent = err;
        toast(err);
      }
    }, function(){
      if(btn) btn.disabled = false;
      toast('网络异常，上传失败');
    });
  };

  Actions['dz-submit'] = function(){
    if(!requireLogin()) return;
    var zone = D.formZone || D.active || zoneOf(window.App ? App.route : 'overview');
    var cfg = ZONES[zone];
    if(!cfg) return;
    var title = String((document.getElementById('dz-f-title') || {}).value || '').trim();
    var body = String((document.getElementById('dz-f-body') || {}).value || '').trim();
    var tags = String((document.getElementById('dz-f-tags') || {}).value || '').split(/[,，\s]+/)
      .map(function(x){ return x.replace(/^#/, '').trim(); }).filter(Boolean).slice(0, 6);
    if(title.length < 4){ toast('标题至少写 4 个字，说清楚要讨论什么'); return; }
    if(body.length < 4 && !(window.FA && FA.list('dz').length)){ toast('正文再补充一点背景吧'); return; }
    var now = nowIso();
    var pid = 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    var p = {
      id: pid, board: cfg.board, zone: zone, title: title, body: body, tags: tags,
      author: meName(), at: now, updatedAt: now, likes: [], reacts: {}, views: 0,
      attach: null, attaches: [], pollId: ''
    };
    if(!window.Social || !Social.putPost){ toast('社区数据尚未就绪，请稍后再试'); return; }
    var btn = document.querySelector('[data-act="dz-submit"]');
    if(btn) btn.disabled = true;
    var finish = function(atts){
      p.attaches = atts || [];
      p.attach = p.attaches[0] || null;
      Social.putPost(p).then(function(){
        toast('话题已发布，感谢你的分享');
        if(window.FA) FA.clear('dz');
        if(typeof closeModal === 'function') closeModal();
        if(window.App) App.render();
        var fromHash = location.hash;
        setTimeout(function(){
          if(location.hash === fromHash && Actions['cm-open'] && Social.posts[p.id]) Actions['cm-open']({ id: p.id });
        }, 120);
      }, function(e){
        if(btn) btn.disabled = false;
        toast((e && e.message) || '发布失败，请稍后再试');
      });
    };
    var q = (window.FA ? FA.list('dz') : []);
    if(!q.length){ finish([]); return; }
    // v26.0：先把附件队列上传到服务器，再写帖子（与社区发帖同一套 FA）
    FA.uploadAll('dz').then(function(r){
      if(!r || !r.ok){
        if(btn) btn.disabled = false;
        toast((r && r.error) || '附件上传失败，请重试'); return;
      }
      finish(r.attaches || []);
    });
  };

  /* 打开话题详情：完全复用 nhj 的详情弹窗（含回帖、楼中楼、点赞、最佳答案） */
  Actions['dz-open'] = function(ds){
    if(Actions['cm-open']) Actions['cm-open']({ id: ds.id });
  };
  /* v31.1：作者本人编辑 / 删除自己的话题（服务端强校验，走 /api/social/self-op） */
  Actions['dz-self-edit'] = function(ds){
    if(!requireLogin()) return;
    var p = window.Social && Social.posts && Social.posts[ds.id];
    if(!p){ toast('话题数据尚未就绪'); return; }
    if(p.author !== meName() && !dzIsAdmin()){ toast('只能编辑自己发布的话题'); return; }
    if(p.locked && !dzIsAdmin()){ toast('该话题已锁定，如需编辑请联系管理员'); return; }
    var h = '<div class="modal-head"><h3 class="dz-title">' + ico('edit') + ' 编辑话题</h3>'
      + '<button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="dz-form">'
      +   '<label for="dz-e-title">话题标题</label>'
      +   '<input id="dz-e-title" maxlength="120" value="' + esc(p.title || '') + '">'
      +   '<label for="dz-e-body">正文</label>'
      +   '<textarea id="dz-e-body" rows="8" maxlength="20000">' + esc(p.body || '') + '</textarea>'
      +   '<p class="dz-tip">编辑会保留原附件、审核状态与编辑历史，不会让帖子消失。</p>'
      + '</div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>'
      +   '<button class="btn primary" data-act="dz-self-save" data-id="' + esc(p.id) + '">保存修改</button></div>';
    if(typeof openModal === 'function') openModal(h, true);
  };
  Actions['dz-self-save'] = async function(ds){
    var title = String((document.getElementById('dz-e-title') || {}).value || '').trim();
    var body = String((document.getElementById('dz-e-body') || {}).value || '').trim();
    if(title.length < 4){ toast('标题至少写 4 个字，说清楚要讨论什么'); return; }
    var btn = document.querySelector('[data-act="dz-self-save"]');
    if(btn) btn.disabled = true;
    try{
      var d = await Net.req('social/self-op', { method: 'POST', body: {
        id: ds.id, op: 'edit', title: title, body: body
      }});
      if(!d || !d.ok){ toast((d && d.error) || '保存失败'); if(btn) btn.disabled = false; return; }
      var p = window.Social && Social.posts && Social.posts[ds.id];
      if(p){
        p.title = title; p.body = body;
        p.updatedAt = (d.item && d.item.updatedAt) || nowIso();
        p.history = (d.item && d.item.history) || p.history;
      }
      toast('修改已保存');
      if(typeof closeModal === 'function') closeModal();
      D.refresh();
    }catch(err){ toast('保存失败：' + (err.message || '网络错误')); if(btn) btn.disabled = false; }
  };
  Actions['dz-self-del'] = async function(ds){
    if(!requireLogin()) return;
    if(!window.confirm('确定删除话题「' + (ds.title || ds.id) + '」？\n删除后进入回收站，管理员可一键恢复。')) return;
    try{
      var d = await Net.req('social/self-op', { method: 'POST', body: { id: ds.id, op: 'delete' }});
      if(!d || !d.ok){ toast((d && d.error) || '删除失败'); return; }
      if(window.Social && Social.posts && Social.posts[ds.id]) Social.posts[ds.id].deleted = true;
      if(typeof closeModal === 'function') closeModal();
      toast('已删除，管理员可在回收站恢复');
      D.refresh();
    }catch(err){ toast('删除失败：' + (err.message || '网络错误')); }
  };
  /* v31.2：管理员编辑他人话题 —— 复用社区编辑闭环（写 history / 保留审核状态 / 写审计 / 实时通知），
     保存后停留在当前讨论区页，刷新讨论区与社区缓存，不跳去 nhj 论坛。 */
  Actions['dz-mod-edit'] = function(ds){
    if(!dzIsAdmin()){ toast('只有管理员可以编辑他人话题'); return; }
    if(!requireLogin()) return;
    var p = window.Social && Social.posts && Social.posts[ds.id];
    if(!p){ toast('话题数据尚未就绪，请稍后再试'); return; }
    if(p.author === meName()){ Actions['dz-self-edit'](ds); return; }
    if(p.deleted){ toast('该话题已删除，请先在回收站恢复后再编辑'); return; }
    if(!Actions['cm-edit']){ toast('编辑表单暂不可用'); return; }
    Actions['cm-edit']({ id: p.id }, function(){
      D.refresh();
      if(window.Social && Social.load) Social.load(true);
    });
  };
  /* 管理员紧凑管理：走统一 /api/social/op，并立即刷新讨论区与社区缓存 */
  Actions['dz-mod-pin'] = async function(ds){
    if(!dzIsAdmin()){ toast('只有管理员可以置顶话题'); return; }
    var p = window.Social && Social.posts && Social.posts[ds.id];
    if(!p) return;
    var op = p.pinned ? 'unpin' : 'pin';
    try{
      var d = await Net.req('social/op', { method: 'POST', body: {
        kind: 'post', id: ds.id, op: op, reason: '管理员在讨论区列表' + (op === 'pin' ? '置顶' : '取消置顶')
      }});
      if(!d || !d.ok){ toast((d && d.error) || '操作失败'); return; }
      p.pinned = (op === 'pin');
      toast(op === 'pin' ? '已置顶' : '已取消置顶');
      D.refresh();
    }catch(err){ toast('操作失败：' + (err.message || '网络错误')); }
  };
  Actions['dz-mod-lock'] = async function(ds){
    if(!dzIsAdmin()){ toast('只有管理员可以锁定话题'); return; }
    var p = window.Social && Social.posts && Social.posts[ds.id];
    if(!p) return;
    var op = p.locked ? 'unlock' : 'lock';
    try{
      var d = await Net.req('social/op', { method: 'POST', body: {
        kind: 'post', id: ds.id, op: op, reason: '管理员在讨论区列表' + (op === 'lock' ? '锁定' : '解锁')
      }});
      if(!d || !d.ok){ toast((d && d.error) || '操作失败'); return; }
      p.locked = (op === 'lock');
      toast(op === 'lock' ? '已锁定，该话题暂不可回帖' : '已解锁，可正常回帖');
      D.refresh();
    }catch(err){ toast('操作失败：' + (err.message || '网络错误')); }
  };
  Actions['dz-mod-del'] = async function(ds){
    if(!dzIsAdmin()){ toast('只有管理员可以删除话题'); return; }
    if(!window.confirm('确定删除话题「' + (ds.title || ds.id) + '」？\n删除后进入回收站，管理员可在「帖子与数据管理 › 回收站」一键恢复。')) return;
    try{
      var d = await Net.req('social/op', { method: 'POST', body: {
        kind: 'post', id: ds.id, op: 'delete', reason: '管理员在讨论区列表删除'
      }});
      if(!d || !d.ok){ toast((d && d.error) || '删除失败'); return; }
      if(window.Social && Social.posts && Social.posts[ds.id]) Social.posts[ds.id].deleted = true;
      toast('已删除，可在回收站恢复');
      D.refresh();
    }catch(err){ toast('删除失败：' + (err.message || '网络错误')); }
  };

  /* 详情关闭 / 回帖后刷新讨论区计数（原逻辑只刷新论坛页） */
  function onDiscussPage(){ return !!(window.App && ZONES[zoneOf(App.route)]); }
  var origClose = Actions['cm-close'];
  Actions['cm-close'] = function(ds){
    if(origClose) origClose(ds);
    if(onDiscussPage()) setTimeout(function(){ try{ App.render(); }catch(e){} }, 0);
  };
  var origCSend = Actions['cm-csend'];
  if(origCSend){
    Actions['cm-csend'] = function(ds){
      var before = window.Social ? ((Social.cmts && Social.cmts[ds.pid]) || []).length : 0;
      origCSend(ds);
      /* 评论是异步写入的，稍后补一次页面级刷新，保证讨论区回复数同步 */
      if(D.active) setTimeout(function(){
        var after = window.Social ? ((Social.cmts && Social.cmts[ds.pid]) || []).length : 0;
        if(after !== before && window.App) try{ App.render(); }catch(e){}
      }, 500);
    };
  }

  /* ---------- 把讨论区挂到各顶层视图 ----------
     v22.3：discuss.js 先于 net-plus.js 加载，Views.search / Views.me 等是
     在它之后才注册的，所以包装函数要可重复执行（已包过的打 __dzWrapped 标记），
     并在 DOMContentLoaded / 延时后各补一次，保证「后注册的视图」也挂上讨论区。 */
  var wrappedOnce = D._wrappedOnce = {};
  function wrapZones(){
    Object.keys(ZONES).forEach(function(zone){
      var orig = Views[zone];
      /* v27-flow / v27-ai 等后加载模块会再包一层 Views.overview / Views.visitorguide，
         外层函数没有 __dzWrapped 标记；用 _wrappedOnce 记录「本页已挂过讨论区」，
         避免 App.render 前置补包时重复挂载，同时不影响 v27 新增视图的首次补包。 */
      if(typeof orig !== 'function' || orig.__dzWrapped || wrappedOnce[zone]) return;
      var wrapped = function(){
        var out = orig.apply(this, arguments);
        if(typeof out !== 'string') return out;
        D.active = zone;
        var parts = D.html(zone);
        /* 统一在正文开头插入紧凑讨论区入口条（40-44px），保证全站 44 个
           ZONES 在 900px 视口首屏都能直接发起话题 / 上传附件 / 查看回帖；
           业务正文紧随其后，话题列表仍在正文之后（D.box）。 */
        out = parts.bar + out;
        return out + parts.box;
      };
      wrapped.__dzWrapped = true;
      wrappedOnce[zone] = true;
      Views[zone] = wrapped;
    });
  }
  wrapZones();
  /* v27 的 v27-campus.js / v27-tasks.js 等在 discuss.js 之后才注册 Views.studentzone / Views.tasks，
     在每次 App.render 前补包一次（__dzWrapped 保证幂等），避免新页面漏挂讨论区。 */
  if(window.App && typeof App.render === 'function'){
    var _origRender = App.render.bind(App);
    App.render = function(){
      wrapZones();
      return _origRender.apply(this, arguments);
    };
  }
  if(typeof document !== 'undefined'){
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wrapZones);
    setTimeout(wrapZones, 0);
    setTimeout(wrapZones, 300);
  }

  /* app.js 的 boot 已同步跑过一次，这里补渲染，让讨论区立刻出现 */
  setTimeout(function(){ if(window.App) try{ App.render(); }catch(e){} }, 0);

  /* ---------- v28 公共发帖 API ----------
     供 AI 工作台、古诗词·成语等页面把「生成结果 / 实战成果」一键发到本页讨论区。
     帖子结构与 community.js / dz-submit 完全一致，带 zone 与合法 board，
     因此会同时出现在当前页 .dz-box 与 nhj 主论坛。 */
  function publishToZone(zone, title, body, opts){
    opts = opts || {};
    return new Promise(function(resolve){
      var cfg = ZONES[zone];
      if(!cfg){ resolve({ ok:false, error:'未知讨论区：' + zone }); return; }
      if(!loggedIn()){
        toast('登录后可发帖，登录完成请再点一次');
        if(window.Actions && Actions['net-login']) Actions['net-login']();
        resolve({ ok:false, needLogin:true });
        return;
      }
      if(isServer() && Net.can && !Net.can('post')){
        toast('当前账号暂时没有发帖权限，请联系管理员');
        resolve({ ok:false, error:'no_permission' });
        return;
      }
      var tt = String(title || '').trim();
      var bb = String(body || '').trim();
      if(tt.length < 4 || bb.length < 4){
        resolve({ ok:false, error:'标题或正文过短' });
        return;
      }
      if(!window.Social || !Social.putPost){
        resolve({ ok:false, error:'社区数据尚未就绪' });
        return;
      }
      var now = nowIso();
      var pid = 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      var atts = Array.isArray(opts.attach) ? opts.attach.slice() : [];
      var p = {
        id: pid, board: cfg.board, zone: zone, title: tt, body: bb,
        tags: Array.isArray(opts.tags) ? opts.tags.slice() : [],
        author: meName(), at: now, updatedAt: now, likes: [], reacts: {}, views: 0,
        attach: atts[0] || null, attaches: atts, pollId: ''
      };
      Social.putPost(p).then(function(){
        toast('已发到「' + cfg.t + '」讨论区，欢迎回帖交流');
        if(D.refresh) D.refresh(zone);
        resolve({ ok:true, id: pid, post: p });
      }, function(e){
        var msg = (e && e.message) || '发布失败，请稍后再试';
        if(/429|操作过于频繁|too many/i.test(msg)) msg = '当前咨询较集中，请稍候 2 秒重试';
        toast(msg);
        resolve({ ok:false, error:msg });
      });
    });
  }
  D.publishToZone = publishToZone;
  D.zones = ZONES;
  D.refresh = function(zone){
    if(zone && ZONES[zone]) D.active = zone;
    if(window.App) try{ App.render(); }catch(e){}
  };
  /* 若后续脚本已替换 window.Discuss，采用合并方式，不覆盖其他成员 */
  if(window.Discuss && window.Discuss !== D){
    window.Discuss.publishToZone = publishToZone;
    window.Discuss.zones = ZONES;
    window.Discuss.refresh = D.refresh;
  }else{
    window.Discuss = D;
  }

  /* v32.4：实时广播到达时刷新当前讨论区页面（含 45 区与「本页讨论区」），
     保证他人新发帖 / 回帖 / 锁帖 / 删除即时可见，不再只在主论坛刷新。 */
  if(window.Realtime && typeof Realtime.on === 'function' && !window.__dzRtBound){
    window.__dzRtBound = true;
    var _dzRtTimer = null;
    Realtime.on('kv', function(ev){
      if(!ev || ev.ns !== 'social' || String(ev.k || '').indexOf('dm|') === 0) return;
      if(!onDiscussPage()) return;
      clearTimeout(_dzRtTimer);
      _dzRtTimer = setTimeout(function(){
        if(document.querySelector('#modal-host .modal')) return;
        if(window.Social && Social.load) Social.load(true).then(function(){ if(window.App) App.render(); });
        else if(window.App) App.render();
      }, 600);
    });
  }
})();
