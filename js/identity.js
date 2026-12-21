/* ==========================================================
   identity.js · v16.9 身份与权限（前台呈现层）
   ----------------------------------------------------------
   四类访问者，四种视角与专属页面：
     leader  管理领导（管理员账号）  → 管理驾驶舱 leaderdesk
     teacher 认证教师（教师账号）    → 教师发展中心 teacherspace
     family  学生家长（家长朋友账号）→ 家长通道 familyzone
     visitor 业余浏览者（未登录）    → 校园开放日导览 visitorguide
   说明：这里是「页面可见性 + 入口引导」层；真正的写入权限仍由服务端
   /api/* 强制校验（角色矩阵 + 岗位权限组），前端不做安全边界。
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined') return;

  var IDS = {
    leader: {
      key: 'leader', name: '管理领导', short: '管理领导', icon: 'shield', tone: 'plum',
      tag: '校领导 / 中层干部 · 管理员账号', page: '管理驾驶舱', home: 'leaderdesk',
      desc: '看全局、抓治理、做决策：一屏掌握论坛运行、板块健康与成员参与。',
      can: ['全局数据驾驶舱（话题 / 讨论 / 成员 / 板块健康度）', '成员、版主与内容治理入口', '全校教研工具与资源', '发帖、回帖、上传与审核']
    },
    teacher: {
      key: 'teacher', name: '认证教师', short: '教师', icon: 'doc', tone: 'violet',
      tag: '任课教师 / 教研组长', page: '教师发展中心', home: 'teacherspace',
      desc: '把教研、备课、资源与成长放进一个入口：开始一天的教学工作。',
      can: ['教师发展中心（教研任务与常用工具）', '发起话题、回帖、上传附件与影音', '教学工作 / 教学百宝箱 / 资源库', '家长通道与家校共育专区']
    },
    family: {
      key: 'family', name: '学生家长', short: '家长', icon: 'users', tone: 'teal',
      tag: '家长朋友账号（可回帖）', page: '家长通道', home: 'familyzone',
      desc: '了解学校日常、看见孩子成长、和老师友好沟通；只读与回帖为主。',
      can: ['家长通道（校园速览 · 家校共育 · 家长贴士）', '回帖参与讨论、给好内容点赞', '观看光影社区与公开课资源', '浏览成长学院与校园展示']
    },
    visitor: {
      key: 'visitor', name: '业余浏览者', short: '访客', icon: 'eye', tone: 'amber',
      tag: '未登录访客 · 只读', page: '校园开放日导览', home: 'visitorguide',
      desc: '只读浏览学校允许公开的新闻、活动、资源和工具说明；不查看学生个人信息、家长留言和内部教学数据。',
      can: ['浏览公开的新闻、活动、资源与工具说明', '校园开放日导览（推荐路线与精选内容）', '查看社区公约与版主名单', '登录后按角色参与发帖、回帖与协作']
    },
    bureau: {
      key: 'bureau', name: '教委领导', short: '教委领导', icon: 'chart', tone: 'teal',
      tag: '区教委 / 督导 · 授权范围只读', page: '管理驾驶舱', home: 'leaderdesk',
      desc: '在授权范围内查看学校公开成果、教学活动、德育活动、安全管理和统计数据；默认只读，不直接修改学校内部数据。',
      can: ['管理驾驶舱（统计报表只读）', '学校公开成果、教学活动与德育活动', '安全管理与统计数据', '不修改学校内部数据']
    }
  };

  /* 能力矩阵（前台展示与页面门禁共用；local 单机演示全部放行） */
  var PERMS = {
    leader:  { visitorguide: 1, roles: 1, reply: 1, post: 1, upload: 1, familyzone: 1, teacherspace: 1, leaderdesk: 1, moderate: 1 },
    teacher: { visitorguide: 1, roles: 1, reply: 1, post: 1, upload: 1, familyzone: 1, teacherspace: 1, leaderdesk: 0, moderate: 0 },
    family:  { visitorguide: 1, roles: 1, reply: 1, post: 0, upload: 1, familyzone: 1, teacherspace: 0, leaderdesk: 0, moderate: 0 },
    visitor: { visitorguide: 1, roles: 1, reply: 0, post: 0, upload: 0, familyzone: 0, teacherspace: 0, leaderdesk: 0, moderate: 0 },
    bureau:  { visitorguide: 1, roles: 1, reply: 0, post: 0, upload: 0, familyzone: 0, teacherspace: 0, leaderdesk: 1, moderate: 0 }
  };

  var CAP_ROWS = [
    ['visitorguide', '浏览公开话题、影音与校园开放日导览'],
    ['roles',        '身份门户与权限说明'],
    ['reply',        '回帖参与讨论、点赞与表情回应'],
    ['post',         '发起新话题（含投票帖）'],
    ['upload',       '上传图片、附件与影音资源'],
    ['familyzone',   '家长通道（校园速览 · 家校共育）'],
    ['teacherspace', '教师发展中心（教研任务与常用工具）'],
    ['leaderdesk',   '管理驾驶舱（全局数据与治理待办）'],
    ['moderate',     '版务治理（置顶 / 加精 / 审核 / 删帖）']
  ];

  function serverMode(){ return !!(window.Net && Net.mode === 'server'); }

  /* v17.1：权限矩阵与版主名单改为「后台可配」——默认值如下，管理员在
     「治理与开放 › 治理设置」修改后存到 KV(ns=board) 的 perm_matrix / mods，
     本机另留一份缓存（twb_board_cfg_v1）供离线与单文件版使用。 */
  var DEFAULT_PERMS = JSON.parse(JSON.stringify(PERMS));
  var DEFAULT_MODS = { edu: ['张丽娟'], media: ['李伟'], tech: ['赵磊'], wb: ['王芳'] };
  var CFG_KEY = 'twb_board_cfg_v1';
  var CFG = { mods: JSON.parse(JSON.stringify(DEFAULT_MODS)), perm: JSON.parse(JSON.stringify(DEFAULT_PERMS)) };
  var _cfgLoaded = false;

  function deepCopy(o){ return JSON.parse(JSON.stringify(o)); }
  function sanitizeMods(m){
    var out = deepCopy(DEFAULT_MODS);
    if(m && typeof m === 'object'){
      Object.keys(out).forEach(function(b){
        if(Array.isArray(m[b])){
          var arr = [];
          m[b].forEach(function(n){ n = String(n || '').trim().slice(0, 24); if(n && arr.indexOf(n) < 0 && arr.length < 8) arr.push(n); });
          out[b] = arr;
        }
      });
    }
    return out;
  }
  function sanitizePerm(p){
    var out = deepCopy(DEFAULT_PERMS);
    if(p && typeof p === 'object'){
      Object.keys(out).forEach(function(rid){
        var row = p[rid];
        if(!row || typeof row !== 'object') return;
        Object.keys(out[rid]).forEach(function(cap){
          if(cap in row) out[rid][cap] = row[cap] ? 1 : 0;
        });
      });
    }
    /* 安全底线：管理领导必须保留驾驶舱与审核；浏览者不得获得发帖 / 审核 / 驾驶舱 */
    out.leader.leaderdesk = 1; out.leader.moderate = 1;
    out.visitor.post = 0; out.visitor.moderate = 0; out.visitor.leaderdesk = 0;
    out.visitor.familyzone = 0; out.visitor.teacherspace = 0;
    return out;
  }
  function applyConfig(){
    /* 就地改写 PERMS，保证 Identity.PERMS 引用不失效 */
    Object.keys(PERMS).forEach(function(rid){
      Object.keys(PERMS[rid]).forEach(function(cap){ PERMS[rid][cap] = CFG.perm[rid] && CFG.perm[rid][cap] ? 1 : 0; });
    });
    if(window.BOARD_MODS && typeof window.BOARD_MODS === 'object'){
      Object.keys(CFG.mods).forEach(function(b){ window.BOARD_MODS[b] = CFG.mods[b].slice(); });
    }else{
      window.__boardModsCfg = deepCopy(CFG.mods);
    }
  }
  function persistLocal(){
    try{ localStorage.setItem(CFG_KEY, JSON.stringify({ mods: CFG.mods, perm: CFG.perm })); }catch(e){}
  }
  function applyIncoming(data, save){
    if(!data || typeof data !== 'object') return false;
    var changed = false;
    if(data.mods){
      var nm = sanitizeMods(data.mods);
      if(JSON.stringify(nm) !== JSON.stringify(CFG.mods)){ CFG.mods = nm; changed = true; }
    }
    if(data.perm_matrix){
      var np = sanitizePerm(data.perm_matrix);
      if(JSON.stringify(np) !== JSON.stringify(CFG.perm)){ CFG.perm = np; changed = true; }
    }
    if(changed) applyConfig();
    if(save) persistLocal();
    return changed;
  }
  function loadRemote(){
    if(!serverMode() || !window.Net || !Net.req) return Promise.resolve(false);
    return Net.req('kv?ns=board').then(function(d){
      var data = (d && d.data) || {};
      var changed = applyIncoming(data, true);
      if(changed){
        /* 治理设置页的草稿若未在编辑中，跟着服务端配置重置 */
        try{ if(window.GC && !window.GC.dirty){ window.GC.mods = null; window.GC.perm = null; } }catch(e){}
        if(window.App && /^(community|wbcommunity|roles|leaderdesk|govconfig|teacherspace|visitorguide)$/.test(App.route)){
          try{ App.render(); }catch(e){}
        }
      }
      return changed;
    }, function(){ return false; });
  }

  var Identity = {
    IDS: IDS,
    PERMS: PERMS,
    CAP_ROWS: CAP_ROWS,
    DEFAULTS: { mods: DEFAULT_MODS, perms: DEFAULT_PERMS },
    config: function(){ return deepCopy(CFG); },
    setConfig: function(next){ applyIncoming(next, true); },
    reloadConfig: function(){ _cfgLoaded = false; return loadRemote(); },
    saveMods: function(mods){
      var clean = sanitizeMods(mods);
      var done = function(){ CFG.mods = clean; applyConfig(); persistLocal(); return true; };
      if(serverMode() && window.Net && Net.req && Net.me){
        return Net.req('kv', { method: 'POST', body: { ns: 'board', k: 'mods', v: clean } }).then(function(r){
          if(!r || !r.ok) throw new Error((r && r.error) || '保存失败');
          return done();
        });
      }
      return Promise.resolve(done());
    },
    savePerms: function(perm){
      var clean = sanitizePerm(perm);
      var done = function(){ CFG.perm = clean; applyConfig(); persistLocal(); return clean; };
      if(serverMode() && window.Net && Net.req && Net.me){
        return Net.req('kv', { method: 'POST', body: { ns: 'board', k: 'perm_matrix', v: clean } }).then(function(r){
          if(!r || !r.ok) throw new Error((r && r.error) || '保存失败');
          return done();
        });
      }
      return Promise.resolve(done());
    },
    resetDefaults: function(){
      return Identity.saveMods(DEFAULT_MODS).then(function(){ return Identity.savePerms(DEFAULT_PERMS); });
    },
    /* 当前访问者身份：leader | teacher | family | visitor */
    of: function(){
      if(!serverMode()) return 'teacher';   /* 单机 / 单文件演示：按教师视角展示全部页面 */
      var me = window.Net && Net.me;
      if(!me) return 'visitor';
      if(me.role === 'admin' || me.role === 'schooladmin' || me.role === 'leader' || (window.Net && Net.isForumAdmin)) return 'leader';
      if(me.role === 'bureau') return 'bureau';
      if(me.role === 'teacher' || me.role === 'tech') return 'teacher';
      return 'family';
    },
    current: function(){ return IDS[this.of()]; },
    can: function(cap){
      if(!serverMode()) return true;
      return !!PERMS[this.of()][cap];
    },
    isServerMode: serverMode,
    /* 某个身份能力：返回布尔（用于权限对照表） */
    canAs: function(id, cap){ return !!PERMS[id] && !!PERMS[id][cap]; }
  };

  window.Identity = Identity;

  /* 启动：先读本机缓存立即生效，再拉服务端配置（若不同则刷新当前页）。
     注意：Net.probe() 是异步的，identity.js 执行时 Net.mode 可能仍是 local，
     所以这里轮询等待探测结果，最多约 4 秒（单机模式下自然退出，不发请求）。 */
  try{ var _c = JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); if(_c) applyIncoming(_c, false); }catch(e){}
  applyConfig();
  (function waitServer(n){
    if(_cfgLoaded) return;
    if(serverMode()){ _cfgLoaded = true; loadRemote(); return; }
    if(n > 0 && window.Net) setTimeout(function(){ waitServer(n - 1); }, 150);
  })(28);

  /* 身份切换：已登录则先退出再弹出登录框；未登录直接弹登录框 */
  window.Actions = window.Actions || {};
  Actions['idn-switch'] = function(){
    if(serverMode() && window.Net && Net.me){
      Promise.resolve(Net.logout()).then(function(){
        Net.applyBadge();
        if(window.Social){ Social.loaded = false; Social.members = null; }
        App.render();
        if(Actions['net-login']) Actions['net-login']();
      }, function(){ if(Actions['net-login']) Actions['net-login'](); });
      return;
    }
    if(Actions['net-login']) Actions['net-login']();
  };
})();
