/* ==========================================================
   views-mediahub.js · v10.0 光影互动版 · 专业光影社区
   ----------------------------------------------------------
   设计目标：把工作台升级成「教研社区 + 影音分享」双核平台。

   数据存储（沿用 v9 的 KV 命名空间 multimedia，不改后端表结构）：
     item_<id>  → 影音条目（含 likes / likedBy / plays）
     cmt_<id>   → 该条目的评论数组（评论内含 likes 数组）
     react_<id> → 表情回应 { '👍': ['姓名', ...], ... }
     bk_<姓名>  → 该用户收藏的条目 id 数组
   单机模式回落到 localStorage，零后端也能演示。

   v10.0 参考开源项目新增（真实对照，不是口头对比）：
     · video.js / plyr / DPlayer（GitHub 40k+/30k+/16k+）
         → 自绘控制条：播放暂停、±10 秒、进度拖动、音量、倍速、循环、
           画中画、全屏、键盘快捷键（空格 / ← → / ↑ ↓ / M / F / L）
     · waveform-playlist（1.7k）
         → 音频波形进度条（按条目 id 生成稳定波形，点击波形跳转）
     · Discourse reactions / bbs-go
         → 表情回应（👍❤️🔥👏🎉🤔）、收藏、评论点赞、@提及、引用回复
     · PeerTube / MediaCMS
         → 播放列表抽屉、上下条切换、音频迷你播放器（关掉弹窗继续听）、
           自动连播下一首音频、分享直达链接（#/mediahub?item=xxx）

   动效（尊重 prefers-reduced-motion）：
     卡片错峰入场、封面悬停放大 + 高光扫过 + 播放键浮现、正在播放均衡器、
     音波律动、回应弹跳、收藏星标弹跳、骨架屏微光、弹窗弹性进场。
   ========================================================== */
(function(){
  'use strict';
  if(typeof Views === 'undefined') return;
  window.Actions = window.Actions || {};

  var NS = 'multimedia';
  var LS_KEY = 'twb_mediahub_v9';
  var LS_CMT_KEY = 'twb_mediahub_v9_cmt';
  var LS_VOL = 'twb_mh_vol';
  var LS_PREFIX = 'twb_mh_';
  var PAGE_SIZE = 12;      /* 列表每页条数 */
  var CMT_PAGE = 8;        /* 评论一次显示条数 */
  var TAGS_MAX = 12;       /* 标签栏最多展示的标签数 */
  var WAVE_BARS = 56;      /* 音频波形柱数量 */

  var KINDS = {
    music:  { name: '音乐',   icon: 'heart', tone: 'violet' },
    movie:  { name: '电影',   icon: 'video', tone: 'indigo' },
    short:  { name: '短视频', icon: 'cloud', tone: 'coral'  },
    doc:    { name: '纪录片', icon: 'eye',   tone: 'teal'   },
    course: { name: '微课',   icon: 'bulb',  tone: 'amber'  }
  };

  /* 6 组柔和渐变封面（清新淡雅，避免刺眼） */
  var HUES = [
    'linear-gradient(135deg,#FFE3EE,#F7C2D6)',
    'linear-gradient(135deg,#E7E9F8,#C9D4F0)',
    'linear-gradient(135deg,#FFE7D9,#F6C6AE)',
    'linear-gradient(135deg,#FFF3D6,#EFDDB4)',
    'linear-gradient(135deg,#EFE7FF,#D2C4F0)',
    'linear-gradient(135deg,#DDF3F6,#BFE3EA)'
  ];

  /* 表情回应种类（参考 Discourse reactions 的轻量版） */
  var REACTS = [
    { k: '👍', l: '赞' },
    { k: '❤️', l: '喜欢' },
    { k: '🔥', l: '火' },
    { k: '👏', l: '鼓掌' },
    { k: '🎉', l: '有料' },
    { k: '🤔', l: '思考' }
  ];

  /* 播放器自绘图标（单色线性，避免引入 emoji 当按钮） */
  var ICO = {
    play:  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5" width="3.6" height="14" rx="1.2"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.2"/></svg>',
    back:  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 7V3.8L6.2 8l4.8 4.2V9a4.6 4.6 0 1 1-4.6 4.6H4A7 7 0 1 0 11 7z"/></svg>',
    fwd:   '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 7V3.8L17.8 8 13 12.2V9a4.6 4.6 0 1 0 4.6 4.6H20A7 7 0 1 1 13 7z"/></svg>',
    vol:   '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.2v5.6h3.6L13 18.6V5.4L7.6 9.2z"/><path d="M16 9a4.6 4.6 0 0 1 0 6M18.6 6.6a8 8 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    mute:  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.2v5.6h3.6L13 18.6V5.4L7.6 9.2z"/><path d="M16.4 9.6l4.8 4.8M21.2 9.6l-4.8 4.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    loop:  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h9.2a3 3 0 0 1 3 3v2h-2v-2a1 1 0 0 0-1-1H7l2.2-2.2zM17 17H7.8a3 3 0 0 1-3-3v-2h2v2a1 1 0 0 0 1 1H17l-2.2 2.2z"/></svg>',
    pip:   '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="12" y="11" width="7" height="5" rx="1.2"/></svg>',
    fs:    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10V4h6v2H6v4H4zm16 0h-2V6h-4V4h6v6zM4 14h2v4h4v2H4v-6zm14 0h2v6h-6v-2h4v-4z"/></svg>',
    next:  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5.5v13l9-6.5zM16.5 5.5h2.2v13h-2.2z"/></svg>'
  };

  /* v16.9：影音上传格式白名单与进度/重试队列 */
  var UPLOAD_EXT = /\.(mp4|m4v|mov|webm|mkv|mp3|m4a|wav|flac|aac|ogg|oga|opus)$/i;

  var MH = {
    kind: 'all',
    q: '',
    sort: 'active',
    cmtSort: 'desc',
    tags: [],        /* 已选标签（AND 关系，参考 Discourse match_all_tags） */
    page: 1,
    items: [],
    comments: {},    /* itemId -> [{id,author,text,at,replyTo?,likes?}] */
    reactions: {},   /* itemId -> { '👍': ['姓名'], ... } */
    bookmarks: {},   /* 姓名 -> [itemId] */
    onlyBk: false,   /* 只看我的收藏 */
    cmtShow: {},     /* itemId -> 已显示的评论条数 */
    loaded: false,
    playing: null,   /* 当前弹窗里打开的条目 id（关闭弹窗即清空） */
    cmtReply: null,  /* 正在引用的评论 {id, author, text} */
    cmtDraft: '',    /* 评论输入框草稿（局部重绘时不丢字） */
    sheet: false,    /* 播放列表抽屉是否展开 */
    deepDone: false, /* 直达链接是否已处理 */
    subOn: true,     /* v27：字幕开关 */
    waves: {},       /* v27：真实音频波形缓存 id -> [bar%] */
    notes: {},       /* v27：课次时间点批注 id -> [{nid,t,text,by,at}] */
    stats: {},       /* v27：播放统计 id -> {views,plays,completions,avg_pos} */
    resumed: {},     /* v27：本次会话已执行过续播的条目 */
    floatVideo: null,/* v27：关弹窗后悬浮继续播放的 video 元素 */
    pending: { count: 0, admin: false, ready: false, at: 0, who: '' } /* 待审核音视频提示条 */
  };
  window.MH = MH;

  /* 音频引擎（弹窗关闭后仍可继续播，迷你播放器接管） */
  var ENG = {
    audio: null, audioId: null,
    vol: 0.9, muted: false, speed: 1, loop: false
  };
  /* 视频元素与当前弹窗状态 */
  var VIDEO = { el: null, id: null };
  var MODAL = { id: null, type: null };

  function isServer(){ return window.Net && Net.mode === 'server'; }
  function meName(){ return isServer() ? ((Net.me && Net.me.name) || '访客') : ((Store.db.settings && Store.db.settings.teacher) || '本机教师'); }
  function canPost(){ return isServer() ? (!Net.me ? false : Net.can('post')) : true; }
  function cmtCount(id){ return (MH.comments[id] || []).length; }
  function lastCmtAt(id){
    var arr = MH.comments[id] || [], last = '';
    for(var i = 0; i < arr.length; i++){ if(String(arr[i].at || '') > last) last = String(arr[i].at || ''); }
    return last || '';
  }
  function loggedIn(){ return !isServer() || !!Net.me; }

  /* ---------- 数据层 ---------- */
  function localRead(){
    try{ return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); }catch(e){ return []; }
  }
  function localWrite(arr){
    try{ localStorage.setItem(LS_KEY, JSON.stringify(arr)); }catch(e){}
  }
  function localReadCmt(){
    try{ return JSON.parse(localStorage.getItem(LS_CMT_KEY) || '{}') || {}; }catch(e){ return {}; }
  }
  function localWriteCmt(){
    try{ localStorage.setItem(LS_CMT_KEY, JSON.stringify(MH.comments)); }catch(e){}
  }
  function localReadKV(){
    var r = {}, b = {};
    try{
      for(var i = 0; i < localStorage.length; i++){
        var k = localStorage.key(i);
        if(k.indexOf(LS_PREFIX + 'react_') === 0) r[k.slice((LS_PREFIX + 'react_').length)] = JSON.parse(localStorage.getItem(k) || '{}');
        else if(k.indexOf(LS_PREFIX + 'bk_') === 0) b[k.slice((LS_PREFIX + 'bk_').length)] = JSON.parse(localStorage.getItem(k) || '[]');
      }
    }catch(e){}
    return { reactions: r, bookmarks: b };
  }
  /* 写一个 KV 键（回应 / 收藏都走这里） */
  async function saveKV(k, v){
    if(isServer()){
      var r = await Net.req('kv', { method: 'POST', body: { ns: NS, k: k, v: v } });
      return !!(r && r.ok);
    }
    try{ localStorage.setItem(LS_PREFIX + k, JSON.stringify(v)); }catch(e){}
    return true;
  }
  /* 一次性读回条目 + 评论 + 回应 + 收藏 */
  async function remoteReadAll(){
    var d = await Net.req('kv?ns=' + NS);
    var items = [], comments = {}, reactions = {}, bookmarks = {};
    if(!d.ok) return { items: items, comments: comments, reactions: reactions, bookmarks: bookmarks };
    var data = d.data || {};
    Object.keys(data).forEach(function(k){
      var v = data[k];
      if(k.indexOf('item_') === 0 && v && typeof v === 'object' && !Array.isArray(v) && !v.deleted) items.push(v);
      else if(k.indexOf('cmt_') === 0 && Array.isArray(v)) comments[k.slice(4)] = v;
      else if(k.indexOf('react_') === 0 && v && typeof v === 'object' && !Array.isArray(v)) reactions[k.slice(6)] = v;
      else if(k.indexOf('bk_') === 0 && Array.isArray(v)) bookmarks[k.slice(3)] = v;
    });
    return { items: items, comments: comments, reactions: reactions, bookmarks: bookmarks };
  }
  async function remoteWrite(item){
    return Net.req('kv', { method: 'POST', body: { ns: NS, k: 'item_' + item.id, v: item } });
  }
  /* 保存某条影音的评论；返回是否成功 */
  async function saveComments(id){
    var arr = MH.comments[id] || [];
    if(isServer()){
      var r = await Net.req('kv', { method: 'POST', body: { ns: NS, k: 'cmt_' + id, v: arr } });
      if(!r || !r.ok){ if(window.toast) toast('评论保存失败：' + ((r && r.error) || '网络错误')); return false; }
      return true;
    }
    localWriteCmt();
    return true;
  }
  /* v32.2：服务器模式下若首屏接口被网关拦截页 / 瞬时 502 打断，会落到离线种子。
     此处自动重拉真实数据并替换种子，且绝不把种子回写服务器，避免「上传后音乐不见了」。 */
  var _resyncTimer = null, _resyncTries = 0;
  function resyncFromServer(){
    if(_resyncTimer || _resyncTries >= 3) return;
    _resyncTries++;
    _resyncTimer = setTimeout(async function(){
      _resyncTimer = null;
      try{
        var r = await remoteReadAll();
        var list = (r && r.items) || [];
        if(!list.length){ resyncFromServer(); return; }
        MH.items = list;
        MH.comments = r.comments || {};
        MH.reactions = r.reactions || {};
        MH.bookmarks = r.bookmarks || {};
        if(window.Media27 && Media27.mergeItems) MH.items = Media27.mergeItems(MH.items, []);
        MH.items.sort(function(a,b){ return (b.at || '').localeCompare(a.at || ''); });
        if(window.App && App.route === 'mediahub') try{ App.render(); }catch(e){}
      }catch(e){ resyncFromServer(); }
    }, 1200 * _resyncTries);
  }
  async function load(){
    var usedSeed = false;
    if(isServer()){
      var r = await remoteReadAll();
      MH.items = r.items;
      MH.comments = r.comments;
      MH.reactions = r.reactions;
      MH.bookmarks = r.bookmarks;
    }else{
      MH.items = localRead();
      MH.comments = localReadCmt();
      var kv = localReadKV();
      MH.reactions = kv.reactions;
      MH.bookmarks = kv.bookmarks;
    }
    if(!MH.items.length){ MH.items = seed(); usedSeed = true; }
    /* 同名 _1 副本去重：只针对 /share_files/ 本机文件，外链与种子条目不受影响 */
    if(window.Media27 && Media27.mergeItems) MH.items = Media27.mergeItems(MH.items, []);
    MH.items.sort(function(a,b){ return (b.at || '').localeCompare(a.at || ''); });
    /* 首次示例库：补一点表情回应，让页面一打开就有「人味儿」 */
    if(usedSeed && !Object.keys(MH.reactions).length){
      MH.reactions = demoReacts();
      Object.keys(MH.reactions).forEach(function(id){ saveKV('react_' + id, MH.reactions[id]); });
    }
    MH.loaded = true;
    if(usedSeed && !isServer()) persist();
    if(usedSeed && isServer()) resyncFromServer();
    /* v27：合并 /api/media/assets 课次影音（失败静默降级，不覆盖本地数据）
       按 id + 文件名去重，确保审核通过后 KV 与影音资产两来源不重复、不遗漏 */
    if(window.Media27 && Media27.loadAssets){
      Media27.loadAssets().then(function(list){
        if(!list || !list.length) return;
        var merged = (window.Media27.mergeItems ? Media27.mergeItems(MH.items, list) : MH.items.concat(list));
        if(merged.length !== MH.items.length){
          MH.items = merged;
          MH.items.sort(function(a,b){ return (b.at || b.created_at || '').localeCompare(a.at || a.created_at || ''); });
          if(window.App && App.route === 'mediahub') try{ App.render(); }catch(e){}
        }
      }).catch(function(){});
    }
    return MH.items;
  }
  /* 保存条目：传了单个就只写那一条（减少服务器写入），否则全部写 */
  function persist(one){
    if(isServer()){
      if(one) remoteWrite(one);
      else MH.items.forEach(function(it){ remoteWrite(it); });
    }else{
      localWrite(MH.items);
    }
  }
  function find(id){
    for(var i = 0; i < MH.items.length; i++) if(MH.items[i].id === id) return MH.items[i];
    return null;
  }

  /* 示例回应数据（仅首次空库时写入） */
  function demoReacts(){
    return {
      m_seed_01: { '👍': ['张丽娟', '李伟', '陈晓'], '🔥': ['管理员'] },
      m_seed_02: { '👍': ['李伟', '管理员'], '❤️': ['陈晓'] },
      m_seed_04: { '👍': ['张丽娟', '管理员'], '🎉': ['陈晓', '李伟'] },
      m_seed_07: { '👏': ['李伟', '陈晓'] },
      m_seed_10: { '❤️': ['张丽娟', '李伟'], '👍': ['管理员'] }
    };
  }

  /* ---------- 演示内容：真实可播放的公开外链 + 引导上传（14 条，便于验证分页 12/页） ---------- */
  function seed(){
    var now = Date.now();
    var d = function(n){ return new Date(now - n*86400000).toISOString(); };
    return [
      { id:'m_seed_01', title:'【班级合唱】少年 ·  合唱版', kind:'music', hue:0,
        desc:'运动会闭幕式合唱排练版本，纯音乐伴奏已消除人声，可作背景乐。', tags:['音乐','合唱','活动'],
        author:'张丽娟', src:'link', url:'https://player.bilibili.com/player.html?bvid=BV1GJ411x7h7&autoplay=0',
        plays:128, likes:16, at:d(1), duration:'3:42' },
      { id:'m_seed_02', title:'《宇宙的诞生》科普纪录片片段', kind:'doc', hue:5,
        desc:'适合五年级科学「宇宙」单元的引入素材，8 分钟讲清恒星演化。', tags:['科学','宇宙','纪录片'],
        author:'李伟', src:'link', url:'https://player.bilibili.com/player.html?bvid=BV1F94y1v7mY&autoplay=0',
        plays:96, likes:12, at:d(2), duration:'8:05' },
      { id:'m_seed_03', title:'校园微电影《一封信》', kind:'movie', hue:1,
        desc:'学生自导自演的 12 分钟短片，讲述师生间的一封感谢信。', tags:['学生作品','微电影','语文'],
        author:'陈晓', src:'link', url:'https://player.bilibili.com/player.html?bvid=BV1xx411c7mD&autoplay=0',
        plays:213, likes:34, at:d(3), duration:'12:18' },
      { id:'m_seed_04', title:'一分钟看懂：为什么天空是蓝色的', kind:'short', hue:3,
        desc:'课前 1 分钟引入短视频，光的散射原理讲得清楚又不枯燥。', tags:['科学','物理','课前'],
        author:'李伟', src:'link', url:'https://player.bilibili.com/player.html?bvid=BV1Q5411d7sK&autoplay=0',
        plays:305, likes:41, at:d(4), duration:'1:06' },
      { id:'m_seed_05', title:'微课：分数的意义（三年级）', kind:'course', hue:2,
        desc:'用分蛋糕的生活情境讲分数的「平均分」，配套练习已放在教学资源版块。', tags:['数学','微课','课前'],
        author:'张丽娟', src:'link', url:'https://player.bilibili.com/player.html?bvid=BV1Vy4y1b7bU&autoplay=0',
        plays:178, likes:22, at:d(6), duration:'9:30' },
      { id:'m_seed_06', title:'轻音乐：晨间校园广播背景乐', kind:'music', hue:4,
        desc:'早自习和午间广播循环播放，音量柔和，不打扰阅读。', tags:['音乐','广播','背景乐'],
        author:'管理员', src:'link', url:'https://player.bilibili.com/player.html?bvid=BV1pW411A7a3&autoplay=0',
        plays:87, likes:9, at:d(8), duration:'4:15' },
      { id:'m_seed_07', title:'校园晨读 5 分钟（示例视频）', kind:'short', hue:0,
        desc:'示例直链视频，可直接播放，用来测试「上传/外链」和本地播放器的拖动进度、倍速与画中画。', tags:['校园','晨读','学生作品'],
        author:'陈晓', src:'link', url:'https://www.w3schools.com/html/mov_bbb.mp4',
        plays:54, likes:6, at:d(9), duration:'0:10' },
      { id:'m_seed_08', title:'轻音乐：示例背景曲 1（SoundHelix）', kind:'music', hue:4,
        desc:'公开授权的示例音乐，适合课间、午休或活动开场播放。支持波形拖动、迷你播放器连续听。', tags:['音乐','背景乐','广播'],
        author:'管理员', src:'link', url:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
        plays:41, likes:5, at:d(10), duration:'6:12' },
      { id:'m_seed_09', title:'轻音乐：示例背景曲 2（SoundHelix）', kind:'music', hue:1,
        desc:'另一首公开授权的示例音乐，节奏更舒缓，适合阅读课。', tags:['音乐','背景乐'],
        author:'管理员', src:'link', url:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
        plays:33, likes:4, at:d(11), duration:'5:20' },
      { id:'m_seed_10', title:'花的开放 · 延时摄影素材', kind:'short', hue:3,
        desc:'科学课「植物的一生」可用的 30 秒自然素材，无明显版权限制。', tags:['科学','植物','课前'],
        author:'李伟', src:'link', url:'https://mdn.github.io/shared-assets/videos/flower.mp4',
        plays:67, likes:8, at:d(12), duration:'0:30' },
      { id:'m_seed_11', title:'自然纪录片片段：四季的变化', kind:'doc', hue:5,
        desc:'适合低年级科学「季节」单元的课堂引入，画面清楚、解说平缓。', tags:['科学','纪录片','自然'],
        author:'李伟', src:'link', url:'https://player.bilibili.com/player.html?bvid=BV1Q5411d7sK&autoplay=0',
        plays:58, likes:7, at:d(13), duration:'5:48' },
      { id:'m_seed_12', title:'微课：分数练习讲评（三年级）', kind:'course', hue:2,
        desc:'配套《分数的意义》的练习讲评，可发给学生课后复习。', tags:['数学','微课','课前'],
        author:'张丽娟', src:'link', url:'https://player.bilibili.com/player.html?bvid=BV1Vy4y1b7bU&autoplay=0',
        plays:49, likes:5, at:d(14), duration:'7:12' },
      { id:'m_seed_13', title:'学生微电影《我们的六年级》', kind:'movie', hue:1,
        desc:'六年级毕业班自制的毕业短片，记录一年的班级生活。', tags:['学生作品','微电影','语文'],
        author:'陈晓', src:'link', url:'https://player.bilibili.com/player.html?bvid=BV1xx411c7mD&autoplay=0',
        plays:92, likes:15, at:d(15), duration:'10:24' },
      { id:'m_seed_14', title:'一分钟看懂：彩虹是怎么形成的', kind:'short', hue:3,
        desc:'光的色散小实验，适合科学课课前 1 分钟播放。', tags:['科学','物理','课前'],
        author:'李伟', src:'link', url:'https://player.bilibili.com/player.html?bvid=BV1GJ411x7h7&autoplay=0',
        plays:74, likes:11, at:d(16), duration:'1:12' }
    ];
  }

  /* ---------- 工具 ---------- */
  function esc(s){ return window.esc ? window.esc(s) : String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function badge(name, extra){
    if(window.badgeIconTone) return window.badgeIconTone(name, 'teal', extra || '');
    return window.badgeIcon ? window.badgeIcon(name, extra) : window.icon(name);
  }
  function fmtDate(iso){
    try{ var d = new Date(iso); return (d.getMonth()+1)+'月'+d.getDate()+'日'; }catch(e){ return ''; }
  }
  function fmtTime(s){
    if(!isFinite(s) || s < 0) return '0:00';
    s = Math.floor(s);
    var m = Math.floor(s / 60), ss = s % 60;
    return m + ':' + (ss < 10 ? '0' : '') + ss;
  }
  /* 评论文本：转义后把 @姓名 标成蓝色小标记 */
  function mentionHtml(text){
    return esc(text).replace(/@([\u4e00-\u9fa5A-Za-z0-9_]{2,12})/g, '<span class="mh-at">@$1</span>');
  }
  /* 判定资源类型：embed（外链播放器）/ audio（音频）/ video（视频） */
  function mediaType(it){
    var u = String(it.url || '');
    var direct = it.src === 'upload' || it.src === 'blob'
      || /\.(mp3|m4a|wav|ogg|aac|flac|mp4|m4v|webm|mov)(\?|#|$)/i.test(u);
    if(!direct) return 'embed';
    if(it.kind === 'music' || /\.(mp3|m4a|wav|ogg|aac|flac)(\?|#|$)/i.test(u)) return 'audio';
    return 'video';
  }

  /* ---------- 表情回应 / 收藏 ---------- */
  function reactUsers(id, k){ return (MH.reactions[id] && MH.reactions[id][k]) || []; }
  function myBkList(){ return MH.bookmarks[meName()] || []; }
  function isBk(id){ return myBkList().indexOf(id) > -1; }
  function reactBarHtml(it){
    var me = meName();
    return REACTS.map(function(r){
      var arr = reactUsers(it.id, r.k);
      var on = arr.indexOf(me) > -1;
      return '<button type="button" class="mh-react' + (on ? ' on' : '') + '" data-act="mh-react" data-id="' + esc(it.id) + '" data-k="' + r.k + '"'
        + ' aria-pressed="' + (on ? 'true' : 'false') + '" title="' + r.l + '">'
        + '<span class="mh-react-e">' + r.k + '</span>' + (arr.length ? '<b>' + arr.length + '</b>' : '')
        + '</button>';
    }).join('');
  }
  function reactSummary(id){
    var r = MH.reactions[id] || {}, best = '', n = 0;
    REACTS.forEach(function(x){
      var c = (r[x.k] || []).length;
      if(c > n){ n = c; best = x.k; }
    });
    return n ? best + ' ' + n : '';
  }

  function filtered(){
    var arr = MH.items.slice();
    if(MH.kind !== 'all') arr = arr.filter(function(x){ return x.kind === MH.kind; });
    /* 标签：选了几个就要同时都带（AND）——借鉴 Discourse 的 match_all_tags */
    if(MH.tags.length){
      arr = arr.filter(function(x){
        var t = x.tags || [];
        return MH.tags.every(function(g){ return t.indexOf(g) > -1; });
      });
    }
    if(MH.onlyBk){
      var mine = myBkList();
      arr = arr.filter(function(x){ return mine.indexOf(x.id) > -1; });
    }
    if(MH.q){
      var q = MH.q.toLowerCase();
      arr = arr.filter(function(x){ return (x.title + ' ' + x.desc + ' ' + (x.tags || []).join(' ')).toLowerCase().indexOf(q) > -1; });
    }
    if(MH.sort === 'hot') arr.sort(function(a,b){ return (b.plays||0) - (a.plays||0); });
    else if(MH.sort === 'like') arr.sort(function(a,b){ return (b.likes||0) - (a.likes||0); });
    else if(MH.sort === 'talk') arr.sort(function(a,b){ return cmtCount(b.id) - cmtCount(a.id) || (b.at||'').localeCompare(a.at||''); });
    else if(MH.sort === 'new') arr.sort(function(a,b){ return (b.at||'').localeCompare(a.at||''); });
    /* v32.0 修订 313：默认按最后评论时间排序，有回复的影音顶上来 */
    else arr.sort(function(a,b){ return lastCmtAt(b.id).localeCompare(lastCmtAt(a.id)) || (b.at||'').localeCompare(a.at||''); });
    return arr;
  }

  /* ---------- 标签云 ---------- */
  function tagStats(){
    var m = {};
    MH.items.forEach(function(it){
      (it.tags || []).forEach(function(t){
        t = String(t || '').trim(); if(!t) return;
        m[t] = (m[t] || 0) + 1;
      });
    });
    return Object.keys(m).map(function(t){ return { t: t, n: m[t] }; })
      .sort(function(a,b){ return (b.n - a.n) || a.t.localeCompare(b.t); });
  }
  function tagBarHtml(){
    var st = tagStats();
    if(!st.length) return '';
    var top = st.slice(0, TAGS_MAX);
    /* 已选中的标签一定展示出来，哪怕不在前 N 个 */
    MH.tags.forEach(function(t){
      var has = top.some(function(x){ return x.t === t; });
      if(!has){
        for(var i = 0; i < st.length; i++) if(st[i].t === t) top.push(st[i]);
      }
    });
    return '<div class="mh-tagbar" role="group" aria-label="按标签筛选">'
      + '<span class="mh-tagbar-l">' + badge('pin') + '标签</span>'
      + top.map(function(x){
          var on = MH.tags.indexOf(x.t) > -1;
          return '<button type="button" class="mh-tagchip' + (on ? ' on' : '') + '" data-act="mh-tag" data-t="' + esc(x.t) + '" aria-pressed="' + (on ? 'true' : 'false') + '">#' + esc(x.t) + '<i>' + x.n + '</i></button>';
        }).join('')
      + (MH.tags.length ? '<button type="button" class="mh-tagclear" data-act="mh-tag-clear">清除标签筛选（' + MH.tags.length + '）</button>' : '')
      + '<span class="mh-tagtip">可多选，需同时包含</span>'
      + '</div>';
  }

  /* ---------- 分页 ---------- */
  function pageNums(page, pages){
    if(pages <= 7){ var a = []; for(var i = 1; i <= pages; i++) a.push(i); return a; }
    var out = [1];
    if(page > 4) out.push('…');
    var from = Math.max(2, page-1), to = Math.min(pages-1, page+1);
    for(var j = from; j <= to; j++) out.push(j);
    if(page < pages-3) out.push('…');
    out.push(pages);
    return out;
  }
  function pagerHtml(total, pages, page){
    if(total === 0) return '';
    var nums = pageNums(page, pages);
    return '<nav class="mh-pager" aria-label="影音列表分页">'
      + '<span class="mh-pager-info">共 ' + total + ' 条 · 第 ' + page + ' / ' + pages + ' 页</span>'
      + '<div class="mh-pager-btns">'
      +   '<button type="button" class="mh-pg" data-act="mh-page" data-p="prev"' + (page <= 1 ? ' disabled' : '') + '>上一页</button>'
      +   nums.map(function(n){
            if(n === '…') return '<span class="mh-pg-gap">…</span>';
            return '<button type="button" class="mh-pg' + (n === page ? ' on' : '') + '" data-act="mh-page" data-p="' + n + '"' + (n === page ? ' aria-current="page"' : '') + '>' + n + '</button>';
          }).join('')
      +   '<button type="button" class="mh-pg" data-act="mh-page" data-p="next"' + (page >= pages ? ' disabled' : '') + '>下一页</button>'
      + '</div></nav>';
  }
  /* 骨架屏（首屏加载中） */
  function skeletonHtml(){
    var out = '';
    for(var i = 0; i < 6; i++){
      out += '<div class="mh-skel" aria-hidden="true"><div class="sk-cover"></div>'
        + '<div class="sk-b"><div class="sk-l w70"></div><div class="sk-l w90"></div><div class="sk-l w50"></div></div></div>';
    }
    return '<div class="mh-grid">' + out + '</div>';
  }
  /* 列表区（网格 + 分页），搜索/翻页时只重绘这一块 */
  function listHtml(arr){
    if(!MH.loaded) return skeletonHtml();
    var total = arr.length;
    var pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if(MH.page > pages) MH.page = pages;
    if(MH.page < 1) MH.page = 1;
    var pageArr = arr.slice((MH.page-1)*PAGE_SIZE, MH.page*PAGE_SIZE);
    var body = total
      ? '<div class="mh-grid">' + pageArr.map(function(it, i){ return card(it, i); }).join('') + '</div>'
      : '<div class="empty">' + badge('search') + '<b>' + (MH.onlyBk ? '还没有收藏任何影音' : '没有找到匹配的影音') + '</b>'
        + (MH.onlyBk ? '点卡片右上角的星标即可收藏，方便以后快速找到' : '换个关键词，或点「分享影音」添加第一个吧') + '</div>';
    return body + pagerHtml(total, pages, MH.page);
  }
  function updateList(){
    var wrap = document.getElementById('mh-list-wrap');
    if(!wrap) return;
    wrap.innerHTML = listHtml(filtered());
    bindKeyboard(wrap);
    syncPlayClass();
  }

  /* ---------- 卡片 ---------- */
  function card(it, i){
    var k = KINDS[it.kind] || KINDS.short;
    var grad = HUES[(it.hue || 0) % HUES.length];
    var bk = isBk(it.id);
    var rsum = reactSummary(it.id);
    var tags = (it.tags || []).slice(0,3).map(function(t){
      var on = MH.tags.indexOf(t) > -1;
      return '<button type="button" class="mh-tag' + (on ? ' on' : '') + '" data-act="mh-tag" data-t="' + esc(t) + '" title="按标签 #' + esc(t) + ' 筛选">' + esc(t) + '</button>';
    }).join('');
    return '<article class="mh-card" style="--i:' + (i || 0) + '" data-act="mh-open" data-id="' + esc(it.id) + '" tabindex="0" role="button" aria-label="播放 ' + esc(it.title) + '">'
      + '<div class="mh-cover" style="background:' + grad + '">'
      +   '<span class="mh-cover-ico">' + window.icon(k.icon) + '</span>'
      +   '<span class="mh-cover-kind tone-' + k.tone + '">' + esc(k.name) + '</span>'
      +   (it.duration ? '<span class="mh-cover-dur">' + esc(it.duration) + '</span>' : '')
      +   '<span class="mh-cover-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'
      +   '<span class="mh-cover-play" aria-hidden="true">' + ICO.play + '</span>'
      + '</div>'
      + '<div class="mh-card-b">'
      +   '<div class="mh-card-top">'
      +     '<h3 class="mh-card-t">' + esc(it.title) + '</h3>'
      +     '<button type="button" class="mh-card-bk' + (bk ? ' on' : '') + '" data-act="mh-bk" data-id="' + esc(it.id) + '"'
      +       ' aria-label="' + (bk ? '取消收藏' : '收藏') + '" aria-pressed="' + (bk ? 'true' : 'false') + '" title="' + (bk ? '取消收藏' : '收藏') + '">'
      +       (window.icon ? window.icon('star') : '★') + '</button>'
      +   '</div>'
      +   '<p class="mh-card-d">' + esc(it.desc || '') + '</p>'
      +   '<div class="mh-tags">' + tags + '</div>'
      +   '<div class="mh-card-meta">'
      +     '<span class="mh-by">' + badge('users') + esc(it.author || '匿名') + '</span>'
      +     '<span class="mh-stat">' + badge('eye') + (it.plays || 0) + '</span>'
      +     '<span class="mh-stat">' + badge('heart') + (it.likes || 0) + '</span>'
      +     '<span class="mh-stat mh-cnt" data-cid="' + esc(it.id) + '" title="评论数">' + badge('msg') + '<b>' + cmtCount(it.id) + '</b></span>'
      +     (rsum ? '<span class="mh-rsum" title="表情回应">' + rsum + '</span>' : '')
      +     '<time>' + fmtDate(it.at) + '</time>'
      +   '</div>'
      +   (canSelfEdit(it) ? '<div class="mh-card-ops"><button type="button" class="btn xs ghost" data-act="mh-self-edit" data-id="' + esc(it.id) + '" title="编辑我发布的影音">编辑</button><button type="button" class="btn xs danger" data-act="mh-self-del" data-id="' + esc(it.id) + '" title="删除我发布的影音（进回收站）">删除</button></div>' : '')
      + '</div>'
      + '</article>';
  }

  /* ---------- 音频引擎 / 视频绑定 / 控制同步 ---------- */
  function audioEl(){
    if(ENG.audio) return ENG.audio;
    var a = document.createElement('audio');
    a.id = 'mh-dock-audio';
    a.preload = 'metadata';
    try{ a.setAttribute('playsinline', ''); }catch(e){}
    a.style.display = 'none';
    document.body.appendChild(a);
    ENG.audio = a;
    try{
      var v = parseFloat(localStorage.getItem(LS_VOL));
      if(!isNaN(v) && v >= 0 && v <= 1) ENG.vol = v;
    }catch(e){}
    a.volume = ENG.vol;
    a.addEventListener('timeupdate', syncNow);
    a.addEventListener('durationchange', syncNow);
    a.addEventListener('loadedmetadata', syncNow);
    a.addEventListener('progress', syncNow);
    a.addEventListener('volumechange', syncNow);
    a.addEventListener('play', syncNow);
    a.addEventListener('pause', syncNow);
    a.addEventListener('ended', onEnded);
    a.addEventListener('error', function(){ if(window.toast) toast('音频加载失败，请检查链接或稍后再试'); });
    return a;
  }
  function bindVideo(v){
    if(!v || v.__mhBound) return;
    v.__mhBound = true;
    v.addEventListener('timeupdate', syncNow);
    v.addEventListener('durationchange', syncNow);
    v.addEventListener('loadedmetadata', syncNow);
    v.addEventListener('progress', syncNow);
    v.addEventListener('volumechange', syncNow);
    v.addEventListener('play', syncNow);
    v.addEventListener('pause', syncNow);
    v.addEventListener('ended', syncNow);
    v.addEventListener('error', function(){ if(window.toast) toast('视频加载失败，请检查链接或稍后再试'); });
  }
  function mediaActive(){
    if(MODAL.type === 'video' && VIDEO.el) return VIDEO.el;
    if(MH.floatVideo && MH.floatVideo.src) return MH.floatVideo;
    if(MODAL.type === 'audio' || ENG.audioId) return ENG.audio;
    return null;
  }
  /* v27：迷你播放器当前承载的媒体（音频或悬浮视频） */
  function dockMedia(){
    if(MH.floatVideo && MH.floatVideo.src) return MH.floatVideo;
    return ENG.audio;
  }
  function dockId(){
    if(MH.floatVideo && MH.floatVideo.src) return MH.floatVideo.__mhId || VIDEO.id;
    return ENG.audioId;
  }
  function setPP(el, playing){
    if(!el) return;
    el.innerHTML = playing ? ICO.pause : ICO.play;
    el.setAttribute('aria-label', playing ? '暂停' : '播放');
  }
  /* 更新卡片「正在播放」均衡器与播放列表高亮 */
  function syncPlayClass(){
    var playingId = null;
    if(MODAL.type === 'video' && VIDEO.el && !VIDEO.el.paused) playingId = VIDEO.id;
    else if(ENG.audio && ENG.audioId && !ENG.audio.paused) playingId = ENG.audioId;
    Array.prototype.forEach.call(document.querySelectorAll('.mh-card'), function(c){
      c.classList.toggle('is-playing', !!playingId && c.getAttribute('data-id') === playingId);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.mh-pl-i'), function(r){
      r.classList.toggle('on', !!playingId && r.getAttribute('data-id') === playingId);
    });
  }
  /* 迷你播放器（v27：音频与视频统一承载） */
  function syncDock(){
    var dock = document.getElementById('mh-dock');
    if(!dock) return;
    var did = dockId();
    var it = did ? find(did) : null;
    var inModal = !!((MODAL.type === 'audio' || MODAL.type === 'video') && MH.playing === did && document.getElementById('mh-ctrl'));
    var show = !!(it && !inModal);
    dock.classList.toggle('on', show);
    dock.classList.toggle('is-video', !!(MH.floatVideo && MH.floatVideo.src));
    var holder = document.getElementById('mh-dock-vhold');
    if(holder && MH.floatVideo && MH.floatVideo.src && !MH.floatVideo.parentNode) holder.appendChild(MH.floatVideo);
    if(!show) return;
    var t = document.getElementById('mh-dock-t');
    var au = document.getElementById('mh-dock-a');
    var ic = document.getElementById('mh-dock-ico');
    var bar = document.getElementById('mh-dock-bar');
    if(t) t.textContent = it.title;
    if(au) au.textContent = (it.author || '') + ' · ' + (KINDS[it.kind] || KINDS.music).name;
    if(ic) ic.innerHTML = window.icon((KINDS[it.kind] || KINDS.music).icon);
    var a = dockMedia();
    if(bar) bar.style.width = (a && a.duration ? Math.min(100, (a.currentTime / a.duration) * 100) : 0) + '%';
    setPP(document.getElementById('mh-dock-pp'), !!(a && !a.paused));
  }
  /* 把播放器当前状态同步到页面元素（弹窗内 + 迷你播放器 + 卡片） */
  function syncNow(){
    var m = mediaActive();
    var playing = !!(m && !m.paused);
    setPP(document.getElementById('mh-pp'), playing);
    setPP(document.getElementById('mh-dock-pp'), !!(dockMedia() && !dockMedia().paused));
    syncPlayClass();

    var ctrl = document.getElementById('mh-ctrl');
    if(!m || !ctrl){ syncDock(); return; }
    var dur = isFinite(m.duration) ? m.duration : 0;
    var cur = isFinite(m.currentTime) ? m.currentTime : 0;
    var pct = dur ? Math.min(100, (cur / dur) * 100) : 0;

    var seek = document.getElementById('mh-seek');
    if(seek){
      seek.style.setProperty('--p', pct.toFixed(2) + '%');
      if(document.activeElement !== seek) seek.value = Math.round(pct * 10);
    }
    var curEl = document.getElementById('mh-cur');
    var durEl = document.getElementById('mh-dur');
    if(curEl) curEl.textContent = fmtTime(cur);
    if(durEl) durEl.textContent = fmtTime(dur);

    var wave = document.getElementById('mh-wave');
    if(wave){
      var bars = wave.children, n = Math.round((dur ? cur / dur : 0) * bars.length);
      for(var i = 0; i < bars.length; i++) bars[i].classList.toggle('on', i < n);
    }
    var vol = document.getElementById('mh-vol');
    if(vol){
      var vv = m.muted ? 0 : (isFinite(m.volume) ? m.volume : 0);
      vol.value = Math.round(vv * 100);
      vol.style.setProperty('--p', Math.round(vv * 100) + '%');
    }
    var mb = document.getElementById('mh-mute');
    if(mb) mb.innerHTML = (m.muted || m.volume === 0) ? ICO.mute : ICO.vol;
    var lb = document.getElementById('mh-loop-b');
    if(lb){
      lb.classList.toggle('on', !!(m.loop));
      lb.setAttribute('aria-pressed', m.loop ? 'true' : 'false');
    }
    /* v27：元数据就绪后执行挂起的续播定位 */
    if(MH._resume && MODAL.id === MH._resume.id && dur > 3){
      var rp = MH._resume; MH._resume = null;
      if(rp.pos >= 3 && rp.pos < dur - 3){
        try{ m.currentTime = rp.pos; }catch(e){}
        if(window.toast) toast('已从 ' + (window.Media27 ? Media27.fmtTime(rp.pos) : fmtTime(rp.pos)) + ' 继续播放');
        cur = rp.pos; pct = dur ? (cur / dur) * 100 : 0;
      }
    }
    /* v27：断点续播上报 + VTT 字幕逐句渲染 */
    if(window.Media27 && MODAL.id){
      var curIt = find(MODAL.id);
      var mid = Media27.mediaId(curIt);
      if(mid){
        Media27.reportProgress(mid, cur, dur, dur > 0 && cur >= dur - 1.5);
        var subEl = document.getElementById('mh-sub');
        if(subEl) subEl.textContent = MH.subOn ? (Media27.activeCue(mid, cur) || '') : '';
      }
    }
    syncDock();
  }

  /* ---------- 封面（独立函数保留，弹窗内也可复用） ---------- */
  function cover(it, cls){
    var k = KINDS[it.kind] || KINDS.short;
    var grad = HUES[(it.hue || 0) % HUES.length];
    return '<div class="mh-cover ' + (cls || '') + '" style="background:' + grad + '">'
      + '<span class="mh-cover-ico">' + window.icon(k.icon) + '</span>'
      + '<span class="mh-cover-kind tone-' + k.tone + '">' + esc(k.name) + '</span>'
      + (it.duration ? '<span class="mh-cover-dur">' + esc(it.duration) + '</span>' : '')
      + '</div>';
  }

  /* ---------- 评论区（贴内回帖） ---------- */
  function canDelComment(c){
    if(!isServer()) return true;
    if(!Net.me) return false;
    if(c.author === Net.me.name) return true;
    return !!(Net.isAdmin && Net.isAdmin()) || !!(Net.isForumAdmin);
  }
  function canSelfEdit(it){
    if(!isServer()) return true;
    if(!Net.me || !it) return false;
    if(it.author === Net.me.name) return true;
    return !!(Net.isAdmin && Net.isAdmin()) || !!(Net.isForumAdmin);
  }
  function cmtItemHtml(it, c){
    var isOwner = c.author === it.author;      /* 资源发布者 = 「作者」标记 */
    var canDel = canDelComment(c);
    var liked = (c.likes || []).indexOf(meName()) > -1;
    var likeN = (c.likes || []).length;
    var reply = c.replyTo
      ? '<div class="mh-cmt-re">回复 <b>@' + esc(c.replyTo.author) + '</b>：' + esc(c.replyTo.text || '') + '</div>'
      : '';
    return '<article class="mh-cmt" id="cmt-' + esc(c.id) + '">'
      + '<span class="mh-cmt-ava" aria-hidden="true">' + esc(String(c.author || '访').slice(0, 1)) + '</span>'
      + '<div class="mh-cmt-b">'
      +   '<div class="mh-cmt-meta"><b>' + esc(c.author || '访客') + '</b>'
      +     (isOwner ? '<span class="mh-cmt-owner">作者</span>' : '')
      +     '<time>' + fmtDate(c.at) + '</time>'
      +     '<span class="mh-cmt-acts">'
      +       '<button type="button" class="mh-cmt-act mh-cmt-like' + (liked ? ' on' : '') + '" data-act="mh-cmt-like" data-id="' + esc(c.id) + '" aria-pressed="' + (liked ? 'true' : 'false') + '" title="给这条评论点赞">'
      +         (window.icon ? window.icon('heart') : '') + (likeN ? ' ' + likeN : ' 赞') + '</button>'
      +       '<button type="button" class="mh-cmt-act" data-act="mh-cmt-reply" data-id="' + esc(c.id) + '">回复</button>'
      +       (canDel ? '<button type="button" class="mh-cmt-act" data-act="mh-cmt-edit" data-id="' + esc(c.id) + '" data-pid="' + esc(it.id) + '">编辑</button>' : '')
      +       (canDel ? '<button type="button" class="mh-cmt-act danger" data-act="mh-cmt-del" data-id="' + esc(c.id) + '" data-pid="' + esc(it.id) + '">删除</button>' : '')
      +     '</span>'
      +   '</div>'
      +   reply
      +   '<p class="mh-cmt-t">' + mentionHtml(c.text || '') + '</p>'
      + '</div></article>';
  }
  function cmtsHtml(it){
    var list = MH.comments[it.id] || [];
    var total = list.length;
    var show = MH.cmtShow[it.id] || CMT_PAGE;
    var ordered = list.slice().sort(function(a, b){
      return MH.cmtSort === 'asc'
        ? String(a.at || '').localeCompare(String(b.at || ''))
        : String(b.at || '').localeCompare(String(a.at || ''));
    });
    var shown = ordered.slice(0, show);
    var more = total - shown.length;
    var guest = isServer() && !Net.me;
    var who = guest ? '登录后即可评论与回复' : ('以 ' + esc(meName()) + ' 身份评论');
    var replyTip = MH.cmtReply
      ? '<div class="mh-cmt-reptip">回复 <b>@' + esc(MH.cmtReply.author) + '</b>：' + esc(MH.cmtReply.text || '')
        + '<button type="button" data-act="mh-cmt-cancel-reply" aria-label="取消回复">×</button></div>'
      : '';
    return '<div class="mh-cmts-head"><h4>' + badge('msg') + '评论 · 回复 <i class="mh-cmts-n">' + total + '</i></h4>'
      +   '<button type="button" class="cm-c-sortbtn" data-act="mh-cmt-sort" title="切换评论时间排序">'
      +     (MH.cmtSort === 'asc' ? '按时间正序 ↑' : '最新在前 ↓') + '</button>'
      +   '<span class="mh-cmts-tip">登录后支持 @ 补全</span></div>'
      + '<div class="mh-cmt-form">'
      +   replyTip
      +   '<textarea id="mh-cmt-input" rows="2" maxlength="500" placeholder="' + (guest ? '请先登录后再评论…' : '说点什么：提问、补充、感受都行，输入 @ 可自动补全同事姓名') + '"' + (guest ? ' disabled' : '') + '>' + esc(MH.cmtDraft || '') + '</textarea>'
      +   '<div class="mh-cmt-bar">'
      +     '<span class="mh-cmt-who">' + (guest ? '<button type="button" class="btn xs primary" data-act="net-login">登录</button> ' : '') + who + '</span>'
      +     '<button type="button" class="btn sm primary" data-act="mh-cmt-send" data-id="' + esc(it.id) + '"' + (guest ? ' disabled' : '') + '>发表评论</button>'
      +   '</div>'
      + '</div>'
      + (total
          ? '<div class="mh-cmt-list">' + shown.map(function(c){ return cmtItemHtml(it, c); }).join('') + '</div>'
            + (more > 0 ? '<button type="button" class="btn ghost sm mh-cmt-more" data-act="mh-cmt-more" data-id="' + esc(it.id) + '">显示更多评论（还有 ' + more + ' 条）</button>' : '')
          : '<div class="mh-cmt-empty">' + badge('msg') + '还没有评论，来发第一条吧</div>');
  }
  /* 只重绘评论容器，不重开弹窗——保证正在播放的视频/音频不被重新加载 */
  function refreshCmts(it){
    var box = document.getElementById('mh-cmts');
    if(box && MH.playing === it.id) box.innerHTML = cmtsHtml(it);
  }
  function focusCmtInput(){
    setTimeout(function(){
      var ta = document.getElementById('mh-cmt-input');
      if(ta){ ta.focus(); try{ ta.selectionStart = ta.selectionEnd = ta.value.length; }catch(e){} }
    }, 30);
  }
  function syncCardCount(id){
    var els = document.querySelectorAll('.mh-cnt[data-cid="' + id + '"]');
    var n = cmtCount(id);
    Array.prototype.forEach.call(els, function(e){ var b = e.querySelector('b'); if(b) b.textContent = n; });
  }

  /* ---------- 待审核音视频提示条 ---------- */
  var PENDING_BUSY = false;
  function pendingWho(){ return (window.Net && Net.me) ? String(Net.me.id || Net.me.name) : 'guest'; }
  function loadPending(){
    if(!isServer() || PENDING_BUSY || !window.Net || !Net.token || !window.Media27 || !Media27.pendingMedia) return Promise.resolve();
    PENDING_BUSY = true;
    var who = pendingWho();
    return Media27.pendingMedia().then(function(p){
      MH.pending = { count: p.count || 0, admin: !!p.admin, ready: true, at: Date.now(), who: who };
      PENDING_BUSY = false;
      if(window.App && App.route === 'mediahub') try{ App.render(); }catch(e){}
    }).catch(function(){ PENDING_BUSY = false; });
  }
  function pendingBannerHtml(){
    var p = MH.pending || {};
    if(!p.ready || !p.count) return '';
    var isAdm = !!(p.admin || (window.Net && Net.isAdmin && Net.isAdmin())
      || (window.Net && Net.me && /^(admin|schooladmin)$/.test(Net.me.role || '')));
    return '<div class="mh-pending-tip" role="status" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;'
      + 'margin:0 0 14px;padding:10px 16px;border:1px solid #E8D9B0;border-radius:12px;background:#FFF8E6;color:#6A5420;font-size:13px">'
      + (window.icon ? window.icon('shield') : '')
      + '<span><b>待审核 ' + p.count + ' 首</b> · '
      + (isAdm
          ? '教师上传的音视频需审核通过后才会同步到影音资产与音乐列表。'
          : '你的音视频已提交审核，等待管理员审核；通过后将在音乐中心与影音资产同步展示。')
      + '</span>'
      + (isAdm ? '<button type="button" class="btn sm primary" data-act="mh-goto-audit" style="margin-left:auto">前往审核队列</button>' : '')
      + '</div>';
  }

  /* ---------- 主页面 ---------- */
  Views.mediahub = function(){
    var arr = filtered();
    var kinds = [['all','全部']].concat(Object.keys(KINDS).map(function(k){ return [k, KINDS[k].name]; }));
    var totalPlays = MH.items.reduce(function(n,x){ return n + (x.plays || 0); }, 0);
    var totalLikes = MH.items.reduce(function(n,x){ return n + (x.likes || 0); }, 0);
    var totalCmts = MH.items.reduce(function(n,x){ return n + cmtCount(x.id); }, 0);
    var stat = function(n, label){
      var val = MH.loaded ? '<b class="mo-count" data-n="' + n + '">' + n + '</b>' : '<b>…</b>';
      return '<div class="mh-hs">' + val + '<span>' + label + '</span></div>';
    };

    return ''
    + '<div class="page-head mh-head">'
    +   '<div><h1 class="page-title">' + badge('video') + ' 光影社区</h1>'
    +     '<div class="page-sub">音乐 · 电影 · 短视频 · 纪录片 · 微课 —— 把课堂内外的好资源，分享给全校</div></div>'
    +   '<div class="head-acts">'
    +     '<button class="btn sm ghost" data-act="mh-guide">上传须知</button>'
    +     '<button class="btn sm ghost" data-act="mh-playall">' + (window.icon ? window.icon('video') : '') + '播放全部</button>'
    +     (canPost() ? '<button class="btn sm primary" data-act="mh-new">' + (window.icon ? window.icon('plus') : '') + '分享影音</button>' : '<button class="btn sm primary" data-act="net-login">登录后分享</button>')
    +   '</div>'
    + '</div>'
    + pendingBannerHtml()

    + '<div class="mh-hero">'
    +   '<span class="mh-orb mh-orb1" aria-hidden="true"></span><span class="mh-orb mh-orb2" aria-hidden="true"></span>'
    +   '<div class="mh-hero-txt">'
    +     '<div class="mh-kicker">YANDAN MEDIA · 燕丹影音</div>'
    +     '<h2>好资源，值得被听见和看见</h2>'
    +     '<p>一段课堂实录、一部学生微电影、一张循环播放的轻音乐——上传或贴个链接，全校师生都能在线收听收看、评论交流、表情回应、收藏转存。</p>'
    +     '<div class="mh-hero-acts">'
    +       '<button class="btn primary" data-act="mh-new">' + (window.icon ? window.icon('plus') : '') + '分享我的资源</button>'
    +       '<button class="btn ghost" data-act="mh-playall">' + (window.icon ? window.icon('video') : '') + '播放全部</button>'
    +       '<button class="btn ghost" data-act="mh-guide">怎么传大文件？</button>'
    +     '</div>'
    +   '</div>'
    +   '<div class="mh-hero-stats">'
    +     stat(MH.items.length, '个影音资源')
    +     stat(totalPlays, '次播放')
    +     stat(totalLikes, '次点赞')
    +     stat(totalCmts, '条评论')
    +   '</div>'
    + '</div>'

    + '<div class="mh-toolbar">'
    +   '<div class="mh-seg">' + kinds.map(function(x){
          return '<button class="mh-seg-b ' + (MH.kind === x[0] ? 'on' : '') + '" data-act="mh-kind" data-k="' + x[0] + '">' + (KINDS[x[0]] ? badge(KINDS[x[0]].icon) : '') + esc(x[1]) + '</button>';
        }).join('') + '</div>'
    +   '<div class="mh-tools">'
    +     '<label class="mh-search">' + badge('search') + '<input data-filter-input value="' + esc(MH.q) + '" placeholder="搜标题、简介、标签…" aria-label="搜索影音" /></label>'
    +     '<select class="mh-sort" id="mh-sort" aria-label="排序方式">'
    +       '<option value="active" ' + (MH.sort === 'active' ? 'selected' : '') + '>最新回复（默认）</option>'
    +       '<option value="new" ' + (MH.sort === 'new' ? 'selected' : '') + '>最新发布</option>'
    +       '<option value="hot" ' + (MH.sort === 'hot' ? 'selected' : '') + '>最多播放</option>'
    +       '<option value="like" ' + (MH.sort === 'like' ? 'selected' : '') + '>最多点赞</option>'
    +       '<option value="talk" ' + (MH.sort === 'talk' ? 'selected' : '') + '>最多评论</option>'
    +     '</select>'
    +     '<button type="button" class="mh-bk-btn' + (MH.onlyBk ? ' on' : '') + '" data-act="mh-onlybk" aria-pressed="' + (MH.onlyBk ? 'true' : 'false') + '">'
    +       (window.icon ? window.icon('star') : '') + '我的收藏 <i>' + myBkList().length + '</i></button>'
    +   '</div>'
    + '</div>'

    + tagBarHtml()

    + '<div id="mh-list-wrap">' + listHtml(arr) + '</div>'

    + '<div class="mh-foot-note">'
    +   badge('shield') + ' 上传的文件保存在学校自己的服务器，按岗位分级授权；影音区支持云端观看进度续播、真实波形与 VTT 字幕，大文件也能流畅拖动进度。点卡片上的标签可按标签筛选，点右上角星标收藏。'
    + '</div>';
  };

  /* ---------- 播放器 ---------- */
  function waveHtml(id){
    var real = MH.waves[id];
    var out = '';
    if(real && real.length === WAVE_BARS){
      for(var j = 0; j < WAVE_BARS; j++) out += '<i style="height:' + real[j] + '%"></i>';
      return out;
    }
    var h = 2166136261;
    for(var i = 0; i < id.length; i++){ h ^= id.charCodeAt(i); h = (h * 16777619) >>> 0; }
    for(var k = 0; k < WAVE_BARS; k++){
      h = (h * 1664525 + 1013904223) >>> 0;
      var v = 18 + (h >>> 24) % 76;      /* 18% ~ 93% 高度（解码失败时的回退） */
      out += '<i style="height:' + v + '%"></i>';
    }
    return out;
  }
  /* v27：真波形解码成功后就地更新波形柱，不打断正在播放的音频 */
  function paintWave(id, bars){
    if(!bars || bars.length !== WAVE_BARS) return;
    MH.waves[id] = bars;
    var w = document.getElementById('mh-wave');
    if(!w || !MH.playing || MH.playing !== id) return;
    for(var i = 0; i < bars.length; i++) if(w.children[i]) w.children[i].style.height = bars[i] + '%';
  }
  function ctrlHtml(it, type){
    var isAudio = type === 'audio';
    var wave = isAudio ? '<div class="mh-wave" id="mh-wave" title="点击波形跳转" aria-hidden="true">' + waveHtml(it.id) + '</div>' : '';
    var seek = '<input type="range" class="mh-seek' + (isAudio ? ' mh-seek-mini' : '') + '" id="mh-seek" min="0" max="1000" value="0" aria-label="播放进度" />';
    return '<div class="mh-ctrl' + (isAudio ? ' mh-ctrl-audio' : '') + '" id="mh-ctrl">'
      + '<button type="button" class="mh-cbtn mh-pp" id="mh-pp" data-act="mh-toggle" aria-label="播放">' + ICO.play + '</button>'
      + '<button type="button" class="mh-cbtn" data-act="mh-back" title="后退 10 秒" aria-label="后退 10 秒">' + ICO.back + '</button>'
      + '<button type="button" class="mh-cbtn" data-act="mh-fwd" title="前进 10 秒" aria-label="前进 10 秒">' + ICO.fwd + '</button>'
      + '<div class="mh-seekwrap">' + wave + seek
      +   '<div class="mh-time"><b id="mh-cur">0:00</b><span>/</span><span id="mh-dur">0:00</span></div>'
      + '</div>'
      + '<button type="button" class="mh-cbtn" id="mh-mute" data-act="mh-mute" title="静音（M）" aria-label="静音">' + ICO.vol + '</button>'
      + '<input type="range" class="mh-vol" id="mh-vol" min="0" max="100" value="90" aria-label="音量" />'
      + '<select class="mh-speed" id="mh-speed" aria-label="播放速度">'
      +   '<option value="0.75">0.75×</option><option value="1" selected>1.0×</option>'
      +   '<option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2.0×</option>'
      + '</select>'
      + '<button type="button" class="mh-cbtn" id="mh-loop-b" data-act="mh-loop" title="单曲循环（L）" aria-label="单曲循环" aria-pressed="false">' + ICO.loop + '</button>'
      + (isAudio ? '' : '<button type="button" class="mh-cbtn mh-sub-btn' + (MH.subOn ? ' on' : '') + '" id="mh-sub-b" data-act="mh-sub-toggle" title="字幕开关" aria-label="字幕开关" aria-pressed="' + (MH.subOn ? 'true' : 'false') + '">CC</button>')
      + (isAudio ? '' : '<button type="button" class="mh-cbtn" id="mh-pip-b" data-act="mh-pip" title="画中画" aria-label="画中画">' + ICO.pip + '</button>')
      + (isAudio ? '' : '<button type="button" class="mh-cbtn" id="mh-fs-b" data-act="mh-fs" title="全屏（F）" aria-label="全屏">' + ICO.fs + '</button>')
      + '</div>';
  }
  function stageHtml(it, type){
    if(type === 'embed'){
      return '<div class="mh-stage mh-stage-embed" id="mh-stage">'
        + '<iframe class="mh-frame" src="' + esc(it.url) + '" title="' + esc(it.title) + '" allowfullscreen frameborder="0" '
        + 'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe>'
        + '</div>';
    }
    if(type === 'audio'){
      var grad = HUES[(it.hue || 0) % HUES.length];
      return '<div class="mh-stage mh-stage-audio" id="mh-stage">'
        + '<div class="mh-audio" style="background:' + grad + '">'
        +   '<span class="mh-audio-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>'
        +   '<span class="mh-audio-ico">' + window.icon((KINDS[it.kind] || KINDS.music).icon) + '</span>'
        +   '<span class="mh-audio-tag">' + esc((KINDS[it.kind] || KINDS.music).name) + ' · 音频播放</span>'
        + '</div>'
        + ctrlHtml(it, 'audio')
        + '</div>';
    }
    return '<div class="mh-stage" id="mh-stage">'
      + '<video id="mh-video" class="mh-native" playsinline preload="metadata" src="' + esc(it.url) + '"></video>'
      + '<div class="mh-sub' + (MH.subOn ? '' : ' off') + '" id="mh-sub" aria-live="polite"></div>'
      + ctrlHtml(it, 'video')
      + '</div>';
  }
  function infoHtml(it){
    var me = meName();
    var liked = (it.likedBy || []).indexOf(me) > -1;
    var bk = isBk(it.id);
    return '<div class="mh-info-l">'
      + '<p>' + esc(it.desc || '') + '</p>'
      + '<div class="mh-tags">' + (it.tags || []).map(function(t){
          var on = MH.tags.indexOf(t) > -1;
          return '<button type="button" class="mh-tag' + (on ? ' on' : '') + '" data-act="mh-tag" data-t="' + esc(t) + '" title="按标签筛选">' + esc(t) + '</button>';
        }).join('') + '</div>'
      + '<div class="mh-card-meta"><span class="mh-by">' + badge('users') + esc(it.author || '匿名') + '</span>'
      +   '<span class="mh-stat">' + badge('eye') + (it.plays || 0) + ' 次播放</span>'
      +   '<span class="mh-stat">' + badge('msg') + (MH.comments[it.id] || []).length + ' 条评论</span>'
      +   '<time>' + fmtDate(it.at) + '</time></div>'
      + '<div class="mh-stats" id="mh-stats" aria-label="播放统计"></div>'
      + '<div class="mh-reacts" id="mh-reacts" role="group" aria-label="表情回应">' + reactBarHtml(it) + '</div>'
      + '</div>'
      + '<div class="mh-info-r">'
      +   '<button class="btn sm ' + (liked ? 'primary' : 'ghost') + '" data-act="mh-like" data-id="' + esc(it.id) + '" aria-pressed="' + (liked ? 'true' : 'false') + '">'
      +     badge('heart') + '<span>' + (it.likes || 0) + ' 赞</span></button>'
      +   '<button class="btn sm ' + (bk ? 'primary' : 'ghost') + '" data-act="mh-bk" data-id="' + esc(it.id) + '" aria-pressed="' + (bk ? 'true' : 'false') + '">'
      +     badge('star') + '<span>' + (bk ? '已收藏' : '收藏') + '</span></button>'
      +   '<button class="btn sm ghost" data-act="mh-share" data-id="' + esc(it.id) + '">' + badge('cloud') + '复制链接</button>'
      +   '<a class="btn sm ghost" href="' + esc(it.url) + '" target="_blank" rel="noopener">' + badge('video') + '新窗口打开</a>'
      +   (canSelfEdit(it) ? '<button class="btn sm ghost" data-act="mh-self-edit" data-id="' + esc(it.id) + '" title="编辑标题与简介">编辑</button><button class="btn sm danger" data-act="mh-self-del" data-id="' + esc(it.id) + '" title="软删除条目（管理员可在回收站恢复）">删除</button>' : '')
      +   (isServer() && ((Net.isAdmin && Net.isAdmin()) || Net.isForumAdmin)
            ? '<button class="btn sm danger" data-act="mh-del" data-id="' + esc(it.id) + '" title="管理员：物理删除条目及文件，不可恢复">' + (window.icon ? window.icon('trash') : '彻底删除') + '彻底删除</button>'
            : '')
      + '</div>';
  }
  function refreshInfo(it){
    var box = document.getElementById('mh-info');
    if(box && MH.playing === it.id) box.innerHTML = infoHtml(it);
  }
  function playlistInner(it){
    var list = filtered();
    if(!list.length) return '';
    var cur = MH.playing || ENG.audioId || '';
    var rows = list.map(function(x, i){
      var k = KINDS[x.kind] || KINDS.short;
      var on = x.id === cur;
      return '<button type="button" class="mh-pl-i' + (on ? ' on' : '') + '" data-act="mh-open" data-id="' + esc(x.id) + '">'
        + '<span class="mh-pl-n">' + (i + 1) + '</span>'
        + '<span class="mh-pl-ic">' + window.icon(k.icon) + '</span>'
        + '<span class="mh-pl-t">' + esc(x.title) + '</span>'
        + '<span class="mh-pl-a">' + esc(x.author || '') + '</span>'
        + (x.duration ? '<span class="mh-pl-d">' + esc(x.duration) + '</span>' : '')
        + '</button>';
    }).join('');
    return '<div class="mh-pl" role="list" aria-label="播放列表">'
      + '<div class="mh-pl-head">' + badge('msg') + '当前列表 · 共 ' + list.length + ' 条<span>点任一条即可切换</span></div>'
      + '<div class="mh-pl-body">' + rows + '</div></div>';
  }
  /* v27：课次归属 + 时间点批注 + 字幕上传（教师可写，学生只读） */
  function mhLessonHtml(it){
    var mid = window.Media27 ? Media27.mediaId(it) : '';
    var notes = (window.Media27 ? Media27.getNotes(it.id) : (MH.notes[it.id] || []));
    var canWrite = !isServer() || !!(Net.me && Net.can('post'));
    var canSub = !!(mid && window.Media27 && Media27.canWriteSubtitle(it));
    var lesson = (it.tags || []).filter(function(t){ return /课次|单元|年级|学科|科学|数学|语文/.test(t); })[0] || it.board || '校园影音';
    var rows = notes.length ? notes.map(function(n){
      return '<div class="mh-note-row">'
        + '<button type="button" class="mh-note-t" data-act="mh-note-jump" data-t="' + (n.t || 0) + '" title="跳到这个时间点">' + esc(window.Media27 ? Media27.fmtTime(n.t) : fmtTime(n.t)) + '</button>'
        + '<span class="mh-note-x">' + esc(n.text) + '</span>'
        + '<small>' + esc(n.by || '') + '</small>'
        + (canWrite ? '<button type="button" class="mh-note-del" data-act="mh-note-del" data-nid="' + esc(n.nid) + '" aria-label="删除批注">×</button>' : '')
        + '</div>';
    }).join('') : '<div class="mh-note-empty">还没有时间点批注。播放到关键处点「记批注」，下节课一键跳过来。</div>';
    return '<section class="mh-lesson" aria-label="课次与时间点批注">'
      + '<div class="mh-lesson-h"><b>' + badge('doc') + '课次：' + esc(lesson) + '</b>'
      + '<span>' + (mid ? '媒体编号 ' + esc(mid) : '本地影音') + '</span>'
      + (canSub ? '<button type="button" class="btn xs ghost" data-act="mh-sub-edit">上传 / 编辑字幕</button>'
        : (mid ? '<span class="mh-sub-hint" title="仅管理员或该影音上传者可写">字幕仅管理员 / 上传者可编辑</span>' : ''))
      + '</div>'
      + '<div class="mh-lesson-b">'
      + rows
      + (canWrite ? '<div class="mh-note-form"><label for="mh-note-text">在 ' + esc(fmtTime(0)) + ' 记批注</label>'
        + '<input id="mh-note-text" maxlength="160" placeholder="例如：停在这里让学生先预测" />'
        + '<button type="button" class="btn sm primary" data-act="mh-note-add">记批注</button></div>' : '')
      + '</div></section>';
  }
  function playerHtml(it){
    var type = mediaType(it);
    var list = filtered(), idx = -1;
    for(var i = 0; i < list.length; i++) if(list[i].id === it.id){ idx = i; break; }
    var nav = (idx > -1 && list.length > 1)
      ? '<div class="mh-navbar">'
        + '<button type="button" class="btn xs ghost" data-act="mh-nav" data-d="prev"' + (idx <= 0 ? ' disabled' : '') + '>← 上一条</button>'
        + '<span class="mh-navpos">第 ' + (idx + 1) + ' / ' + list.length + ' 条</span>'
        + '<button type="button" class="btn xs ghost" data-act="mh-nav" data-d="next"' + (idx >= list.length - 1 ? ' disabled' : '') + '>下一条 →</button>'
        + '<button type="button" class="btn xs ghost mh-pl-toggle" data-act="mh-sheet" aria-expanded="' + (MH.sheet ? 'true' : 'false') + '">'
        +   badge('msg') + '播放列表 · ' + list.length + '</button>'
        + '</div>'
      : '';
    return '<div class="mh-modal mh-player">'
      + '<div class="modal-head"><h3>' + badge((KINDS[it.kind] || KINDS.short).icon) + esc(it.title) + '</h3>'
      +   '<button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + stageHtml(it, type)
      + nav
      + '<div class="mh-pl-wrap' + (MH.sheet ? ' on' : '') + '" id="mh-pl-wrap">' + playlistInner(it) + '</div>'
      + mhLessonHtml(it)
      + '<div class="mh-info" id="mh-info">' + infoHtml(it) + '</div>'
      + '<section class="mh-cmts" id="mh-cmts" aria-label="评论与回复">' + cmtsHtml(it) + '</section>'
      + '</div>';
  }

  /* ---------- 发布表单 ---------- */
  function newHtml(){
    var kindOpts = Object.keys(KINDS).map(function(k){
      return '<button type="button" class="mh-pick ' + (MH._formKind === k ? 'on' : '') + '" data-act="mh-pick-kind" data-k="' + k + '">'
        + badge(KINDS[k].icon) + KINDS[k].name + '</button>';
    }).join('');
    return '<div class="mh-modal mh-form">'
      + '<div class="modal-head"><h3>' + badge('plus') + '分享影音资源</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<form id="mh-form" onsubmit="return false">'
      + '<div class="mh-field"><label>资源分类</label><div class="mh-picks">' + kindOpts + '</div></div>'
      + '<div class="mh-field"><label for="mh-t">标题 <em>*</em></label><input id="mh-t" maxlength="60" placeholder="例如：校园微电影《一封信》" required /><p class="mh-hint">批量上传时，标题自动取文件名，这里可不填。</p></div>'
      + '<div class="mh-field"><label for="mh-d">简介</label><textarea id="mh-d" rows="3" maxlength="300" placeholder="简单说说这段资源适合什么场景、怎么用…"></textarea></div>'
      + '<div class="mh-field"><label for="mh-tags">标签（用空格分隔，最多 5 个）</label><input id="mh-tags" maxlength="80" placeholder="科学 课前 学生作品" /></div>'
      + '<div class="mh-field"><label>资源来源</label>'
      +   '<div class="mh-src-tabs">'
      +     '<button type="button" class="mh-src ' + (MH._srcTab !== 'link' ? 'on' : '') + '" data-act="mh-src" data-s="upload">' + badge('cloud') + '上传本地文件</button>'
      +     '<button type="button" class="mh-src ' + (MH._srcTab === 'link' ? 'on' : '') + '" data-act="mh-src" data-s="link">' + badge('video') + '贴外链</button>'
      +   '</div></div>'
      + (MH._srcTab === 'link'
          ? '<div class="mh-field"><label for="mh-u">视频/音频链接 <em>*</em></label><input id="mh-u" placeholder="https://player.bilibili.com/player.html?bvid=… 或 .mp3/.mp4 直链" /><p class="mh-hint">支持 B站 player 链接，或直接以 .mp3 / .mp4 / .m4a / .webm 结尾的音频视频地址（直链可用波形与迷你播放器）。</p></div>'
          : '<div class="mh-field"><label for="mh-f">选择文件（可一次多选） <em>*</em></label><input type="file" id="mh-f" accept="video/mp4,video/quicktime,video/webm,video/x-matroska,audio/mpeg,audio/mp4,audio/wav,audio/flac,audio/aac,audio/ogg,.mp4,.mov,.m4v,.webm,.mkv,.mp3,.m4a,.wav,.flac,.aac,.ogg" multiple /><p class="mh-hint" id="mh-fhint">'
            + (isServer() && Net.attachMB() ? '当前身份单个文件上限 ' + Net.attachMB() + 'MB，可一次选中多个音频/视频批量发布；音频自动归入「音乐」。' : '单机模式文件保存在本机浏览器；连接服务器后可全校共享。')
            + '</p>'
            + '<div class="mh-fmts"><span class="mh-fmt-lab">' + badge('video') + '推荐格式</span>'
            +   ['MP4', 'MOV', 'WebM', 'MKV', 'MP3', 'M4A', 'WAV', 'FLAC', 'AAC', 'OGG'].map(function(x){ return '<span class="mh-fmt">' + x + '</span>'; }).join('')
            +   '<span class="mh-fmt-tip">视频优先 MP4（H.264+AAC）、音频优先 MP3 / M4A，浏览器可直接播放；AVI、RMVB、WMA 等老格式请先转换。</span></div>'
            + '<div id="mh-upbox" class="mh-upbox" hidden></div></div>')
      + '<div class="mh-form-foot"><button type="button" class="btn ghost" data-act="close-modal">取消</button>'
      +   '<button type="button" class="btn primary" data-act="mh-submit">发布分享</button></div>'
      + '</form></div>';
  }

  function guideHtml(){
    var maxMB = isServer() ? (Net.attachMB() || 0) : 0;
    var limitText = maxMB ? '当前身份单文件上限 ' + maxMB + 'MB，管理员可在后台调高。' : '连接服务器后由岗位决定单文件上限。';
    return '<div class="mh-modal mh-guide">'
      + '<div class="modal-head"><h3>' + badge('help') + '影音分享 · 使用与上传须知</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="mh-guide-b">'
      + '<h4>两种方式，任选其一</h4>'
      + '<ol>'
      + '<li><b>贴外链（推荐分享大文件）</b>：把 B站、腾讯视频或直链地址贴进来。电影、纪录片这类大资源建议用这种方式，不占服务器空间。</li>'
      + '<li><b>上传本地文件</b>：适合课堂实录、学生作品、背景音乐等。' + esc(limitText) + ' 支持一次多选批量上传，带<b>实时进度条</b>；某个文件失败会留在列表里，可点<b>重试失败项</b>，不用整批重来。推荐格式：视频 MP4 / MOV / WebM / MKV，音频 MP3 / M4A / WAV / FLAC / AAC / OGG。</li>'
      + '</ol>'
      + '<h4>专业播放器</h4>'
      + '<ul>'
      + '<li>本地/直链音视频用 <b>自绘控制条</b>：播放暂停、后退/前进 10 秒、拖动进度、音量、<b>0.75×～2× 倍速</b>、单曲循环、画中画、全屏。</li>'
      + '<li>音频波形由 <b>Web Audio 解码真实振幅</b>生成（解码失败时回退示意波形）；点波形任意位置直接跳转。VTT 字幕可从「课次」区上传，点控制条 <b>CC</b> 开关。</li>'
      + '<li>播放位置每 5 秒自动保存，下次打开<b>接着上次看</b>；关掉弹窗后<b>音频与视频都由迷你播放器继续播</b>，可自动连播。</li>'
      + '<li>「课次与时间点批注」可记下关键秒数，全组教师共享；播放器下方展示浏览 / 播放 / 完播 / 平均观看时长。</li>'
      + '<li>快捷键：<b>空格</b> 播放/暂停 · <b>← →</b> 快退/快进 5 秒 · <b>↑ ↓</b> 音量 · <b>M</b> 静音 · <b>F</b> 全屏 · <b>L</b> 循环（输入框聚焦时不触发）。</li>'
      + '<li>B站等外链使用站方播放器；点「播放列表」可在当前筛选结果中连续切换。</li>'
      + '</ul>'
      + '<h4>容量与传输</h4>'
      + '<ul>'
      + '<li>服务端单文件硬上限为 <b>100MB</b>（与公网隧道一致），岗位配额可在校务管理调整。</li>'
      + '<li>音视频采用 <b>HTTP Range 断点播放</b>，拖动进度条无需下载完整文件。</li>'
      + '<li>服务器磁盘保留 2GB 安全线，低于安全线会暂停接收附件——这是为了防止把系统盘写满。</li>'
      + '</ul>'
      + '<h4>互动与整理</h4>'
      + '<ul>'
      + '<li>每个影音都有 <b>评论区</b>：登录后可发评论、回复别人、@姓名 提及（输入 @ 自动补全同事），评论还能点赞。</li>'
      + '<li>六种 <b>表情回应</b>（👍❤️🔥👏🎉🤔）一键表态；<b>收藏</b>后可在「我的收藏」里集中查看；点「复制链接」可直达这条影音。</li>'
      + '<li>列表 <b>每页 12 条</b>，顶部可按分类、标签（可多选）筛选，搜索框边输边找。</li>'
      + '</ul>'
      + '<h4>分享礼仪</h4>'
      + '<p>请只分享有版权使用权的资源；学生出镜的内容请确认已获授权并做必要打码。发布者对自己的内容负责，管理员可下架违规资源。</p>'
      + '</div>'
      + '<div class="mh-form-foot"><button class="btn primary" data-act="close-modal">明白了</button></div>'
      + '</div>';
  }

  /* ---------- 打开弹窗与播放 ---------- */
  function cleanupVideo(){
    if(VIDEO.el){
      try{ VIDEO.el.pause(); VIDEO.el.removeAttribute('src'); VIDEO.el.load(); }catch(e){}
    }
    VIDEO.el = null; VIDEO.id = null;
  }
  function loadAudio(it, autoplay){
    var a = audioEl();
    ENG.audioId = it.id;
    a.src = it.url;
    a.loop = !!ENG.loop;
    a.playbackRate = ENG.speed;
    a.volume = ENG.vol;
    a.muted = !!ENG.muted;
    try{ a.load(); }catch(e){}
    if(autoplay){
      var p = a.play();
      if(p && p.catch) p.catch(function(){ /* 浏览器拦截自动播放时保持暂停，用户点播放即可 */ });
    }
  }
  function openItem(it){
    if(!it) return;
    var type = mediaType(it);
    /* 切到非音频资源时，先把正在播的音频暂停（迷你播放器保留，可随时继续） */
    if(type !== 'audio' && ENG.audio && !ENG.audio.paused) ENG.audio.pause();
    if(MH.floatVideo) stopDockVideo();
    cleanupVideo();

    MH.playing = it.id;
    MH.cmtReply = null;
    MH.cmtDraft = '';
    if(!MH.cmtShow[it.id]) MH.cmtShow[it.id] = CMT_PAGE;
    it.plays = (it.plays || 0) + 1;
    persist(it);

    openModal(playerHtml(it), true);
    MODAL.id = it.id; MODAL.type = type;

    /* 避免自动聚焦到评论框（否则空格等快捷键会落进输入框） */
    setTimeout(function(){
      var ta = document.getElementById('mh-cmt-input');
      if(ta) ta.blur();
      var ae = document.activeElement;
      if(ae && /TEXTAREA|INPUT|SELECT/.test(ae.tagName)) ae.blur();
    }, 90);

    if(type === 'audio'){
      var a = audioEl();
      if(ENG.audioId !== it.id){
        loadAudio(it, true);
      }else{
        a.loop = !!ENG.loop; a.playbackRate = ENG.speed; a.volume = ENG.vol;
        if(a.paused){ var p = a.play(); if(p && p.catch) p.catch(function(){}); }
      }
    }else if(type === 'video'){
      var v = document.getElementById('mh-video');
      if(v){
        VIDEO.el = v; VIDEO.id = it.id;
        v.volume = ENG.vol; v.muted = !!ENG.muted; v.loop = !!ENG.loop; v.playbackRate = ENG.speed;
        bindVideo(v);
        try{ var p2 = v.play(); if(p2 && p2.catch) p2.catch(function(){}); }catch(e){}
      }
    }
    syncNow();
    /* v27：真波形 / 断点续播 / 字幕 / 播放统计（均静默降级） */
    if(window.Media27){
      var mid = Media27.mediaId(it);
      if(type === 'audio' && it.url){
        Media27.realWave(it.url, WAVE_BARS).then(function(bars){ paintWave(it.id, bars); });
      }
      if(mid){
        Media27.subtitle(mid).then(function(sub){
          if(!sub || MH.playing !== it.id) return;
          var v = document.getElementById('mh-video');
          if(!v) return;
          if(sub.url){
            var old = v.querySelector('track[data-mh27]');
            if(old) old.remove();
            var tr = document.createElement('track');
            tr.setAttribute('kind', 'subtitles');
            tr.setAttribute('srclang', 'zh');
            tr.setAttribute('label', '中文字幕');
            tr.setAttribute('data-mh27', '1');
            tr.src = sub.url;
            try{ v.track.mode = 'hidden'; }catch(e){}
            v.appendChild(tr);
          }
          var btn = document.getElementById('mh-sub-b');
          if(btn) btn.classList.toggle('on', MH.subOn && !!sub.cues.length);
        });
        Media27.stats(mid).then(function(s){
          MH.stats[it.id] = s;
          var box = document.getElementById('mh-stats');
          if(!box) return;
          if(!s){ box.innerHTML = '<span class="mh-stat muted">统计待同步</span>'; return; }
          box.innerHTML = '<span class="mh-stat">浏览 ' + (s.views || 0) + '</span>'
            + '<span class="mh-stat">播放 ' + (s.plays || 0) + '</span>'
            + '<span class="mh-stat">完播 ' + (s.completions || 0) + '</span>'
            + '<span class="mh-stat">平均 ' + Media27.fmtTime(s.avg_pos || 0) + '</span>';
        });
        if(!MH.resumed[it.id]){
          MH.resumed[it.id] = true;
          Media27.getProgress(mid).then(function(pos){
            var m = mediaActive();
            if(!m || MH.playing !== it.id || !pos || pos < 3) return;
            if(isFinite(m.duration) && m.duration > 3 && pos < m.duration - 3){
              try{ m.currentTime = pos; }catch(e){}
              if(window.toast) toast('已从 ' + Media27.fmtTime(pos) + ' 继续播放');
              syncNow();
            }else{
              MH._resume = { id: it.id, pos: pos };   /* 等 loadedmetadata 后由 syncNow 定位 */
            }
          });
        }
      }
    }
  }
  function onEnded(){
    /* 音频播完：若列表下一条仍是音频则自动连播（弹窗开着就切换弹窗，关着就继续迷你播放） */
    var a = ENG.audio;
    if(ENG.audioId && a && ENG.speed >= 0){
      var list = filtered(), idx = -1;
      for(var i = 0; i < list.length; i++) if(list[i].id === ENG.audioId){ idx = i; break; }
      var next = idx >= 0 ? list[idx + 1] : null;
      if(next && mediaType(next) === 'audio'){
        var modalOn = (MH.playing === ENG.audioId);
        if(modalOn) openItem(next);
        else { loadAudio(next, true); syncNow(); }
        return;
      }
    }
    syncNow();
  }
  function togglePlay(){
    var m = mediaActive();
    if(!m) return;
    if(m.paused){ var p = m.play(); if(p && p.catch) p.catch(function(){ if(window.toast) toast('无法播放，请检查链接或文件'); }); }
    else m.pause();
  }
  function seekBy(d){
    var m = mediaActive();
    if(!m || !isFinite(m.duration)) return;
    m.currentTime = Math.min(m.duration, Math.max(0, (m.currentTime || 0) + d));
    syncNow();
  }
  function setVol(v){
    v = Math.min(1, Math.max(0, v));
    ENG.vol = v; ENG.muted = false;
    try{ localStorage.setItem(LS_VOL, String(v)); }catch(e){}
    if(ENG.audio){ ENG.audio.volume = v; ENG.audio.muted = false; }
    if(VIDEO.el){ VIDEO.el.volume = v; VIDEO.el.muted = false; }
    syncNow();
  }
  function toggleMute(){
    var m = mediaActive();
    if(!m) return;
    m.muted = !m.muted;
    syncNow();
  }
  function applySpeed(v){
    ENG.speed = v;
    if(ENG.audio) ENG.audio.playbackRate = v;
    if(VIDEO.el) VIDEO.el.playbackRate = v;
    syncNow();
  }
  function applyLoop(){
    ENG.loop = !ENG.loop;
    if(ENG.audio) ENG.audio.loop = ENG.loop;
    if(VIDEO.el) VIDEO.el.loop = ENG.loop;
    syncNow();
    if(window.toast) toast(ENG.loop ? '已开启单曲循环' : '已关闭单曲循环');
  }
  function buildShareUrl(id){
    var base = location.href.split('#')[0];
    return base + '#/mediahub?item=' + encodeURIComponent(id);
  }
  function copyText(text, okMsg){
    function done(){ if(window.toast) toast(okMsg || '已复制'); }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(done).catch(function(){ fallback(); });
    }else fallback();
    function fallback(){
      try{
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); document.body.removeChild(ta); done();
      }catch(e){ if(window.toast) toast('复制失败，请手动复制地址栏链接'); }
    }
  }

  /* ---------- 迷你播放器 / 回到顶部 / 弹窗关闭钩子 ---------- */
  function bootDock(){
    if(document.getElementById('mh-dock') || !document.body) return;
    var d = document.createElement('div');
    d.id = 'mh-dock';
    d.className = 'mh-dock';
    d.setAttribute('role', 'region');
    d.setAttribute('aria-label', '正在播放（迷你播放器）');
    d.innerHTML = '<div class="mh-dock-vhold" id="mh-dock-vhold" aria-hidden="true"></div>'
      + '<span class="mh-dock-ico" id="mh-dock-ico"></span>'
      + '<div class="mh-dock-txt" data-act="mh-dock-open" role="button" tabindex="0" title="点开播放详情"><b id="mh-dock-t">—</b><span id="mh-dock-a"></span></div>'
      + '<div class="mh-dock-prog"><i id="mh-dock-bar"></i></div>'
      + '<button type="button" class="mh-dbtn" id="mh-dock-pp" data-act="mh-dock-toggle" aria-label="播放或暂停">' + ICO.play + '</button>'
      + '<button type="button" class="mh-dbtn" data-act="mh-dock-next" aria-label="下一首" title="下一首">' + ICO.next + '</button>'
      + '<button type="button" class="mh-dbtn mh-dock-x" data-act="mh-dock-close" aria-label="关闭播放器" title="关闭">×</button>';
    document.body.appendChild(d);
  }
  function bootTop(){
    if(document.getElementById('fx-top') || !document.body) return;
    var b = document.createElement('button');
    b.id = 'fx-top';
    b.className = 'fx-top';
    b.type = 'button';
    b.setAttribute('aria-label', '回到顶部');
    b.title = '回到顶部';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6l7 7h-4v5H9v-5H5z"/></svg>';
    b.addEventListener('click', function(){
      try{
        window.scrollTo({ top: 0, behavior: (window.Motion && Motion.reduced) ? 'auto' : 'smooth' });
      }catch(e){ window.scrollTo(0, 0); }
    });
    document.body.appendChild(b);
    window.addEventListener('scroll', function(){
      var y = window.scrollY || document.documentElement.scrollTop || 0;
      b.classList.toggle('on', y > 420);
    }, { passive: true });
  }
  /* v27：关弹窗时，正在播的视频移交迷你播放器继续播；未播则释放 */
  function hookCloseModal(){
    if(typeof window.closeModal !== 'function' || window.closeModal.__mh) return;
    var orig = window.closeModal;
    window.closeModal = function(){
      try{
        if(VIDEO.el && VIDEO.id && !VIDEO.el.paused){
          stopDockVideo();
          var v = VIDEO.el;
          v.__mhId = VIDEO.id;
          v.classList.add('mh-float-v');
          MH.floatVideo = v;
          var holder = document.getElementById('mh-dock-vhold');
          if(holder) holder.appendChild(v);
          VIDEO.el = null; VIDEO.id = null;
          if(ENG.audio && !ENG.audio.paused) ENG.audio.pause();
        }else{
          cleanupVideo();
        }
      }catch(e){ try{ cleanupVideo(); }catch(e2){} }
      MODAL.id = null; MODAL.type = null;
      MH.playing = null; MH._resume = null;
      var r = orig.apply(this, arguments);
      setTimeout(function(){ syncNow(); }, 0);
      return r;
    };
    window.closeModal.__mh = true;
  }
  function stopDockVideo(){
    if(MH.floatVideo){
      try{ MH.floatVideo.pause(); MH.floatVideo.removeAttribute('src'); MH.floatVideo.load(); }catch(e){}
      if(MH.floatVideo.parentNode) MH.floatVideo.parentNode.removeChild(MH.floatVideo);
      MH.floatVideo = null;
    }
  }
  function bootAll(){
    bootDock(); bootTop(); hookCloseModal();
    /* 弹窗关闭/路由切换后同步一次（ui.js 的 closeModal 已挂钩，这里兜底） */
    syncNow();
  }

  /* ---------- 动作 ---------- */
  Actions['mh-goto-audit'] = function(){
    if(window.ATT16 && ATT16.state){
      ATT16.state.tab = 'audit'; ATT16.state.page = 1; ATT16.state.loaded = false;
    }
    if(window.App){
      App.go('attachments');
      if(location.hash === '#/attachments') try{ App.render(); }catch(e){}
    }
  };
  Actions['mh-kind'] = function(ds){
    MH.kind = ds.k; MH.page = 1; App.render();
  };
  Actions['mh-sort'] = function(ds, el){
    MH.sort = el.value; MH.page = 1; App.render();
  };
  /* 标签筛选：点一次选中，再点取消；多个标签为「同时包含」 */
  Actions['mh-tag'] = function(ds){
    var t = ds.t; if(!t) return;
    var i = MH.tags.indexOf(t);
    if(i > -1) MH.tags.splice(i,1); else MH.tags.push(t);
    MH.page = 1;
    App.render();
  };
  Actions['mh-tag-clear'] = function(){
    MH.tags = []; MH.page = 1; App.render();
  };
  Actions['mh-onlybk'] = function(){
    MH.onlyBk = !MH.onlyBk; MH.page = 1;
    App.render();
  };
  Actions['mh-playall'] = function(){
    var list = filtered();
    if(!list.length){ if(window.toast) toast('当前没有可播放的影音'); return; }
    var first = list[0];
    for(var i = 0; i < list.length; i++) if(mediaType(list[i]) === 'audio'){ first = list[i]; break; }
    openItem(first);
  };
  Actions['mh-page'] = function(ds){
    var arr = filtered();
    var pages = Math.max(1, Math.ceil(arr.length / PAGE_SIZE));
    var n = MH.page;
    if(ds.p === 'prev') n = Math.max(1, MH.page - 1);
    else if(ds.p === 'next') n = Math.min(pages, MH.page + 1);
    else n = parseInt(ds.p, 10) || 1;
    n = Math.min(Math.max(1, n), pages);
    if(n === MH.page) return;
    MH.page = n;
    App.render();
    var w = document.getElementById('mh-list-wrap');
    if(w && w.scrollIntoView) setTimeout(function(){ try{ w.scrollIntoView({ behavior: 'smooth', block: 'start' }); }catch(e){} }, 40);
  };
  Actions['mh-open'] = function(ds){
    if(ds.id === MH.playing) return;
    openItem(find(ds.id));
  };
  Actions['mh-nav'] = function(ds){
    var list = filtered(), idx = -1;
    for(var i = 0; i < list.length; i++) if(list[i].id === MH.playing){ idx = i; break; }
    if(idx < 0) return;
    var j = ds.d === 'next' ? idx + 1 : idx - 1;
    if(j < 0 || j >= list.length) return;
    openItem(list[j]);
  };
  Actions['mh-toggle'] = function(){ togglePlay(); };
  Actions['mh-back'] = function(){ seekBy(-10); };
  Actions['mh-fwd'] = function(){ seekBy(10); };
  Actions['mh-mute'] = function(){ toggleMute(); };
  Actions['mh-loop'] = function(){ applyLoop(); };
  Actions['mh-pip'] = function(){
    var v = VIDEO.el || document.getElementById('mh-video');
    if(!v){ return; }
    try{
      if(document.pictureInPictureElement) document.exitPictureInPicture();
      else if(document.pictureInPictureEnabled && v.requestPictureInPicture) v.requestPictureInPicture();
      else if(window.toast) toast('当前浏览器不支持画中画');
    }catch(e){ if(window.toast) toast('画中画启动失败'); }
  };
  Actions['mh-fs'] = function(){
    var st = document.getElementById('mh-stage');
    if(!st) return;
    try{
      if(document.fullscreenElement) document.exitFullscreen();
      else if(st.requestFullscreen) st.requestFullscreen();
      else if(st.webkitRequestFullscreen) st.webkitRequestFullscreen();
    }catch(e){}
  };
  Actions['mh-dock-toggle'] = function(){
    var a = dockMedia(); if(!a || !dockId()) return;
    if(a.paused){ var p = a.play(); if(p && p.catch) p.catch(function(){}); }
    else a.pause();
  };
  Actions['mh-dock-next'] = function(){
    var list = filtered(), idx = -1, did = dockId();
    for(var i = 0; i < list.length; i++) if(list[i].id === did){ idx = i; break; }
    var next = null;
    if(MH.floatVideo){
      for(var k = idx + 1; k < list.length; k++) if(mediaType(list[k]) === 'video'){ next = list[k]; break; }
    }else{
      for(var j = idx + 1; j < list.length; j++) if(mediaType(list[j]) === 'audio'){ next = list[j]; break; }
    }
    if(!next){ if(window.toast) toast('后面没有同类影音了'); return; }
    if(MH.floatVideo){ stopDockVideo(); openItem(next); }
    else loadAudio(next, true);
    syncNow();
  };
  Actions['mh-dock-close'] = function(){
    var a = ENG.audio;
    if(a){ try{ a.pause(); a.removeAttribute('src'); a.load(); }catch(e){} }
    ENG.audioId = null;
    stopDockVideo();
    syncNow();
  };
  Actions['mh-dock-open'] = function(){
    var it = dockId() ? find(dockId()) : null;
    if(it){ if(MH.floatVideo) stopDockVideo(); openItem(it); }
  };
  Actions['mh-sheet'] = function(){
    MH.sheet = !MH.sheet;
    var w = document.getElementById('mh-pl-wrap');
    if(w) w.classList.toggle('on', MH.sheet);
    var b = document.querySelector('.mh-pl-toggle');
    if(b) b.setAttribute('aria-expanded', MH.sheet ? 'true' : 'false');
  };
  /* v27：字幕开关 / 时间点批注 / 字幕上传 */
  Actions['mh-sub-toggle'] = function(){
    MH.subOn = !MH.subOn;
    var b = document.getElementById('mh-sub-b');
    if(b){ b.classList.toggle('on', MH.subOn); b.setAttribute('aria-pressed', MH.subOn ? 'true' : 'false'); }
    var box = document.getElementById('mh-sub');
    if(box) box.classList.toggle('off', !MH.subOn);
    if(!MH.subOn && box) box.textContent = '';
    else syncNow();
  };
  Actions['mh-note-add'] = function(){
    var it = find(MH.playing); if(!it || !window.Media27) return;
    var inp = document.getElementById('mh-note-text');
    var text = inp ? inp.value.trim() : '';
    if(!text){ if(window.toast) toast('先写一句批注内容'); return; }
    var m = mediaActive();
    var t = m && isFinite(m.currentTime) ? Math.round(m.currentTime) : 0;
    var note = { nid: 'n' + Date.now(), t: t, text: text, by: meName(), at: new Date().toISOString() };
    var arr = Media27.addNote(it.id, note);
    MH.notes[it.id] = arr;
    /* 同步写进条目 KV，全校教师共享批注 */
    it.notes = arr.slice(-30);
    persist(it);
    var sec = document.querySelector('.mh-lesson');
    if(sec){
      var fresh = mhLessonHtml(it);
      var wrap = document.createElement('div'); wrap.innerHTML = fresh;
      sec.parentNode.replaceChild(wrap.firstChild, sec);
    }
    if(window.toast) toast('已记下 ' + Media27.fmtTime(t) + ' 的批注');
  };
  Actions['mh-note-jump'] = function(ds){
    var m = mediaActive();
    if(!m || !isFinite(m.duration)) return;
    try{ m.currentTime = Math.max(0, Math.min(m.duration, Number(ds.t) || 0)); }catch(e){}
    var p = m.play(); if(p && p.catch) p.catch(function(){});
    syncNow();
  };
  Actions['mh-note-del'] = function(ds){
    var it = find(MH.playing); if(!it || !window.Media27) return;
    var arr = Media27.delNote(it.id, ds.nid);
    MH.notes[it.id] = arr; it.notes = arr.slice(-30); persist(it);
    var sec = document.querySelector('.mh-lesson');
    if(sec){
      var wrap = document.createElement('div'); wrap.innerHTML = mhLessonHtml(it);
      sec.parentNode.replaceChild(wrap.firstChild, sec);
    }
  };
  Actions['mh-sub-edit'] = function(){
    var it = find(MH.playing); if(!it || !window.Media27) return;
    var mid = Media27.mediaId(it);
    if(!mid){ if(window.toast) toast('本地影音暂不支持云端字幕'); return; }
    if(!Media27.canWriteSubtitle(it)){ if(window.toast) toast('仅管理员或该影音上传者可编辑字幕'); return; }
    var cur = '';
    Media27.subtitle(mid).then(function(s){ if(s) cur = s.vtt; });
    openModal('<div class="modal-head"><h3>' + badge('doc') + '上传 / 编辑 VTT 字幕</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="mh-modal mh-form"><p class="mh-hint">标准 WebVTT 格式，首行 WEBVTT，时间轴形如 00:00:02.000 --> 00:00:05.000。保存后本条影音开启字幕开关。</p>'
      + '<textarea id="mh-vtt-text" rows="10" style="width:100%" placeholder="WEBVTT&#10;&#10;00:00:01.000 --> 00:00:04.000&#10;这里写第一句字幕">' + esc(cur) + '</textarea>'
      + '<div class="mh-form-foot"><button type="button" class="btn ghost" data-act="close-modal">取消</button>'
      + '<button type="button" class="btn primary" data-act="mh-sub-save" data-id="' + esc(mid) + '">保存字幕</button></div></div>', true);
  };
  Actions['mh-sub-save'] = function(ds){
    var ta = document.getElementById('mh-vtt-text');
    if(!ta || !window.Media27) return;
    var vtt = ta.value.trim();
    if(!/^WEBVTT/i.test(vtt)){ if(window.toast) toast('请以 WEBVTT 开头'); return; }
    Media27.saveSubtitle(ds.id, vtt).then(function(ok){
      if(!ok){ if(window.toast) toast('字幕保存失败（后端暂不可用）'); return; }
      if(window.toast) toast('字幕已保存，重开影音即可切换');
      closeModal();
    });
  };
  /* 表情回应：点一次加，再点取消 */
  Actions['mh-react'] = function(ds){
    var it = find(ds.id); if(!it) return;
    if(!loggedIn()){
      if(window.toast) toast('请先登录后再回应');
      if(Actions['net-login']) Actions['net-login']();
      return;
    }
    var wrap = MH.reactions[it.id] || (MH.reactions[it.id] = {});
    var arr = wrap[ds.k] || (wrap[ds.k] = []);
    var me = meName(), i = arr.indexOf(me);
    if(i > -1) arr.splice(i, 1); else arr.push(me);
    if(!arr.length) delete wrap[ds.k];
    saveKV('react_' + it.id, wrap);
    refreshInfo(it);
    updateList();
    var btn = document.querySelector('#mh-reacts .mh-react[data-k="' + ds.k + '"]');
    if(btn){ btn.classList.add('pop'); setTimeout(function(){ btn.classList.remove('pop'); }, 420); }
  };
  /* 收藏 / 取消收藏 */
  Actions['mh-bk'] = function(ds){
    var it = find(ds.id); if(!it) return;
    if(!loggedIn()){
      if(window.toast) toast('请先登录后再收藏');
      if(Actions['net-login']) Actions['net-login']();
      return;
    }
    var me = meName();
    var list = MH.bookmarks[me] || (MH.bookmarks[me] = []);
    var i = list.indexOf(it.id);
    var added = i < 0;
    if(added) list.push(it.id); else list.splice(i, 1);
    saveKV('bk_' + me, list);
    if(MH.playing === it.id) refreshInfo(it);
    updateList();
    var btn = document.querySelector('#mh-info [data-act="mh-bk"]');
    if(btn && added){ btn.classList.add('mh-pop'); setTimeout(function(){ btn.classList.remove('mh-pop'); }, 420); }
    if(window.toast) toast(added ? '已收藏，可在「我的收藏」里查看' : '已取消收藏');
  };
  Actions['mh-share'] = function(ds){
    copyText(buildShareUrl(ds.id), '直达链接已复制，发给同事即可打开这条影音');
  };
  /* 管理员硬删除影音条目：KV 记录 + 物理文件 + 附件台账，不可恢复 */
  Actions['mh-del'] = function(ds){
    if(!isServer() || !((Net.isAdmin && Net.isAdmin()) || Net.isForumAdmin)){
      if(window.toast) toast('只有管理员可以删除影音条目');
      return;
    }
    var it = find(ds.id); if(!it) return;
    var tip = '确定删除「' + (it.title || '未命名') + '」吗？\n\n'
      + '· 条目、评论与对应文件将一并物理删除\n'
      + '· 不可恢复（操作会记入审计日志）\n\n确定继续？';
    if(!window.confirm(tip)) return;
    Net.req('admin/purge', { method: 'POST', body: { ns: NS, k: 'item_' + it.id,
      reason: '管理员删除影音：' + (it.title || it.id) } }).then(function(r){
      if(!r || !r.ok){ if(window.toast) toast('删除失败：' + ((r && r.error) || '网络错误')); return; }
      var idx = -1;
      for(var i = 0; i < MH.items.length; i++) if(MH.items[i].id === it.id){ idx = i; break; }
      if(idx > -1) MH.items.splice(idx, 1);
      try{ delete MH.comments[it.id]; delete MH.reactions[it.id]; }catch(e){}
      cleanupVideo();
      MH.playing = null;
      closeModal();
      updateList();
      if(window.toast) toast('已删除：' + (it.title || it.id)
        + (r.files ? '（同时清理 ' + r.files + ' 个文件）' : ''));
    });
  };
  /* 作者本人 / 管理员编辑与软删除影音条目（服务端 /api/media/self-op 强校验） */
  Actions['mh-self-edit'] = function(ds){
    var it = find(ds.id); if(!it) return;
    if(!canSelfEdit(it)){ if(window.toast) toast('只能编辑自己发布的影音'); return; }
    openModal('<div class="modal-head"><h3>编辑影音</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="dz-form">'
      +   '<label for="mh-e-title">影音标题</label>'
      +   '<input id="mh-e-title" maxlength="120" value="' + esc(it.title || '') + '">'
      +   '<label for="mh-e-desc">简介</label>'
      +   '<textarea id="mh-e-desc" rows="6" maxlength="20000">' + esc(it.desc || '') + '</textarea>'
      +   '<p class="dz-tip">编辑只改标题与简介，保留原文件、播放与审核状态。</p>'
      + '</div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>'
      +   '<button class="btn primary" data-act="mh-self-save" data-id="' + esc(it.id) + '">保存修改</button></div>', true);
  };
  Actions['mh-self-save'] = function(ds){
    var title = String((document.getElementById('mh-e-title') || {}).value || '').trim();
    var desc = String((document.getElementById('mh-e-desc') || {}).value || '');
    if(title.length < 2){ if(window.toast) toast('标题至少写 2 个字'); return; }
    var done = function(){
      var it = find(ds.id);
      if(it){ it.title = title; it.desc = desc; }
      closeModal();
      updateList();
      if(MH.playing === ds.id) refreshInfo(find(ds.id));
      if(window.ME && typeof ME.data !== 'undefined') ME.data = null;
      if(window.toast) toast('修改已保存');
    };
    if(isServer() && window.Net && Net.mode === 'server'){
      Net.req('media/self-op', { method: 'POST',
        body: { id: ds.id, op: 'edit', title: title, desc: desc } }).then(function(d){
        if(!d || !d.ok){ if(window.toast) toast((d && d.error) || '保存失败'); return; }
        done();
      });
    } else done();
  };
  Actions['mh-self-del'] = function(ds){
    var it = find(ds.id); if(!it) return;
    if(!canSelfEdit(it)){ if(window.toast) toast('只能删除自己发布的影音'); return; }
    if(!window.confirm('确定删除影音「' + (it.title || '未命名') + '」吗？\n删除后进入回收站，管理员可一键恢复。')) return;
    var done = function(){
      MH.items = MH.items.filter(function(x){ return x.id !== ds.id; });
      try{ delete MH.comments[ds.id]; delete MH.reactions[ds.id]; }catch(e){}
      if(MH.playing === ds.id){ cleanupVideo(); MH.playing = null; closeModal(); }
      updateList();
      if(window.ME && typeof ME.data !== 'undefined') ME.data = null;
      if(window.toast) toast('已删除，管理员可在回收站恢复');
    };
    if(isServer() && window.Net && Net.mode === 'server'){
      Net.req('media/self-op', { method: 'POST', body: { id: ds.id, op: 'delete' } }).then(function(d){
        if(!d || !d.ok){ if(window.toast) toast((d && d.error) || '删除失败'); return; }
        done();
      });
    } else done();
  };
  /* 点赞：支持取消；只更新信息区与列表，不重开弹窗（避免播放中的视频被重新加载） */
  Actions['mh-like'] = function(ds){
    var it = find(ds.id); if(!it) return;
    if(!loggedIn()){
      if(window.toast) toast('请先登录后再点赞');
      if(Actions['net-login']) Actions['net-login']();
      return;
    }
    var me = meName();
    it.likedBy = it.likedBy || [];
    var i = it.likedBy.indexOf(me);
    if(i > -1){ it.likedBy.splice(i, 1); it.likes = Math.max(0, (it.likes || 0) - 1); }
    else { it.likedBy.push(me); it.likes = (it.likes || 0) + 1; }
    persist(it);
    refreshInfo(it);
    updateList();
    var btn = document.querySelector('#mh-info [data-act="mh-like"]');
    if(btn){ btn.classList.add('mh-pop'); setTimeout(function(){ btn.classList.remove('mh-pop'); }, 420); }
    if(window.toast) toast(i > -1 ? '已取消点赞' : '已点赞，谢谢支持');
  };
  Actions['mh-new'] = function(){
    if(!canPost()){
      if(window.toast) toast('请先登录后再分享影音');
      if(Actions['net-login']) Actions['net-login']();
      return;
    }
    MH._formKind = MH._formKind || 'short';
    MH._srcTab = MH._srcTab || 'upload';
    MH._upQueue = [];
    openModal(newHtml(), true);
  };
  Actions['mh-guide'] = function(){ openModal(guideHtml(), true); };
  Actions['mh-pick-kind'] = function(ds){
    MH._formKind = ds.k; openModal(newHtml(), true);
  };
  Actions['mh-src'] = function(ds){
    MH._srcTab = ds.s; openModal(newHtml(), true);
  };

  /* 提交：外链单条；本地文件支持多选批量发布 */
  Actions['mh-submit'] = async function(){
    var title = ((document.getElementById('mh-t') || {}).value || '').trim();
    var desc = ((document.getElementById('mh-d') || {}).value || '').trim();
    var tagsRaw = (document.getElementById('mh-tags') || {}).value || '';
    var tags = tagsRaw.split(/[\s,，]+/).filter(Boolean).slice(0,5);

    if(MH._srcTab === 'link'){
      if(!title){ if(window.toast) toast('请填写标题'); return; }
      var url = ((document.getElementById('mh-u') || {}).value || '').trim();
      if(!url){ if(window.toast) toast('请填写链接'); return; }
      var item = {
        id: 'm_' + Date.now().toString(36) + Math.random().toString(36).slice(2,6),
        title: title, desc: desc, tags: tags,
        kind: MH._formKind || 'short',
        hue: Math.floor(Math.random() * HUES.length),
        author: meName(), plays: 0, likes: 0,
        at: new Date().toISOString(),
        src: 'link', url: url, duration: ''
      };
      MH.items.unshift(item);
      persist(item);
      closeModal();
      MH.page = 1; MH.tags = [];
      App.render();
      if(window.toast) toast('发布成功，感谢分享');
      return;
    }

    /* 本地上传：多文件批量 + 格式校验 + 进度条 + 失败重试（v16.9） */
    var input = document.getElementById('mh-f');
    var files = (input && input.files) ? Array.prototype.slice.call(input.files) : [];
    if(!files.length){ if(window.toast) toast('请选择文件'); return; }

    if(!isServer()){
      /* 单机模式：文件保存在本机浏览器，直接发布 */
      var created0 = [];
      files.forEach(function(f, i){
        var autoTitle0 = (f.name || '').replace(/\.[^.]+$/, '').slice(0, 60) || title || '未命名影音';
        var isAudio0 = !!(f.type && f.type.indexOf('audio/') === 0);
        created0.push({
          id: 'm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + i,
          title: autoTitle0, desc: desc, tags: tags,
          kind: isAudio0 ? 'music' : (MH._formKind || 'short'),
          hue: Math.floor(Math.random() * HUES.length),
          author: meName(), plays: 0, likes: 0,
          at: new Date().toISOString(),
          src: 'blob', url: URL.createObjectURL(f), duration: ''
        });
      });
      created0.forEach(function(it){ MH.items.unshift(it); persist(it); });
      closeModal();
      MH.page = 1; MH.tags = [];
      App.render();
      if(window.toast) toast('已发布 ' + created0.length + ' 条影音，感谢分享');
      return;
    }

    MH._upTitle = title; MH._upDesc = desc; MH._upTags = tags;
    MH._upQueue = files.map(function(f){
      var extOk = UPLOAD_EXT.test(f.name || '');
      return { file: f, pct: 0, status: extOk ? 'wait' : 'fail', err: extOk ? '' : '不支持的格式，请先转为 MP4 / WebM / MP3 / M4A 等', url: '' };
    });
    paintUpbox();
    var submitBtn = document.querySelector('.mh-form-foot .btn.primary');
    runUploads(submitBtn);
  };

  /* ---------- v16.9 上传队列：进度条 / 失败原因 / 重试 ---------- */
  function paintUpbox(){
    var box = document.getElementById('mh-upbox');
    if(!box) return;
    var q = MH._upQueue || [];
    if(!q.length){ box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    var done = q.filter(function(r){ return r.status === 'done'; }).length;
    var bad = q.filter(function(r){ return r.status === 'fail'; }).length;
    var busy = q.some(function(r){ return r.status === 'up' || r.status === 'wait'; });
    box.innerHTML = '<div class="mh-upbox-h"><b>' + (busy ? '正在上传 ' : '上传结果 ') + '<span>' + done + ' / ' + q.length + '</span></b>'
      + (bad ? '<span class="mh-up-bad">失败 ' + bad + ' 个</span>' : '')
      + (!busy && bad ? '<button type="button" class="btn xs primary" data-act="mh-retry">重试失败项</button>' : '')
      + '</div>'
      + q.map(function(r, i){
          var f = r.file, mb = f.size / 1048576;
          var ico = r.status === 'done' ? 'check' : (r.status === 'fail' ? 'help' : 'cloud');
          var lab = r.status === 'done' ? '已上传完成' : r.status === 'up' ? ('上传中 ' + r.pct + '%') : r.status === 'fail' ? ('失败：' + r.err) : '排队中…';
          var pct = r.status === 'done' ? 100 : r.pct;
          return '<div class="mh-up-row ' + r.status + '" data-i="' + i + '">'
            + '<div class="mh-up-top"><span class="mh-up-name">' + badge(ico) + '<span>' + esc(f.name) + '</span></span>'
            + '<span class="mh-up-size">' + (mb >= 1 ? mb.toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB') + '</span></div>'
            + '<div class="mh-up-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div>'
            + '<div class="mh-up-stat">' + esc(lab) + '</div>'
            + '</div>';
        }).join('');
  }

  async function runUploads(submitBtn){
    var q = MH._upQueue || [];
    if(submitBtn){ submitBtn.disabled = true; submitBtn.textContent = '上传中…'; }
    for(var i = 0; i < q.length; i++){
      var r = q[i];
      if(r.status === 'done' || r.status === 'fail') continue;
      r.status = 'up'; r.pct = 0; paintUpbox();
      var up = await Net.uploadXhr(r.file, function(p){ r.pct = p.pct; paintUpbox(); });
      if(up && up.ok){
        r.status = 'done'; r.pct = 100; r.url = up.url || ('/share_files/' + encodeURIComponent(up.name || r.file.name));
      }else{
        r.status = 'fail'; r.err = (up && up.error) || '未知错误';
      }
      paintUpbox();
    }
    if(submitBtn){ submitBtn.disabled = false; submitBtn.textContent = '发布分享'; }
    var doneRows = q.filter(function(r){ return r.status === 'done'; });
    var failRows = q.filter(function(r){ return r.status === 'fail'; });
    if(!doneRows.length){
      if(window.toast) toast('没有文件上传成功：' + (failRows[0] ? failRows[0].err : '请重试'));
      return;
    }
    var isAdminUp = !!(window.Net && Net.me && /^(admin|schooladmin)$/.test(Net.me.role || ''));
    var upTip = isAdminUp
      ? '已发布 ' + doneRows.length + ' 条影音，感谢分享'
      : '上传成功，已提交审核；管理员通过后将在音乐中心与影音资产同步展示';
    doneRows.forEach(function(r, idx){
      var f = r.file;
      var autoTitle = (f.name || '').replace(/\.[^.]+$/, '').slice(0, 60) || MH._upTitle || '未命名影音';
      var isAudio = !!(f.type && f.type.indexOf('audio/') === 0);
      var it = {
        id: 'm_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + idx,
        title: autoTitle, desc: MH._upDesc || '', tags: MH._upTags || [],
        kind: isAudio ? 'music' : (MH._formKind || 'short'),
        hue: Math.floor(Math.random() * HUES.length),
        author: meName(), plays: 0, likes: 0,
        at: new Date().toISOString(),
        src: 'upload', url: r.url, duration: ''
      };
      MH.items.unshift(it); persist(it);
    });
    if(window.Media27 && Media27.mergeItems) MH.items = Media27.mergeItems(MH.items, []);
    if(failRows.length){
      if(window.toast) toast(upTip + '；另有 ' + failRows.length + ' 条失败，可点「重试失败项」');
      MH._upQueue = failRows;
      paintUpbox();
      MH.page = 1; MH.tags = [];
      loadPending();
      return;
    }
    MH._upQueue = []; MH._upTitle = ''; MH._upDesc = ''; MH._upTags = [];
    closeModal();
    MH.page = 1; MH.tags = [];
    App.render();
    if(window.toast) toast(upTip);
    loadPending();
  }

  Actions['mh-retry'] = function(){
    var q = MH._upQueue || [];
    var retryable = 0;
    q.forEach(function(r){
      if(r.status === 'fail' && UPLOAD_EXT.test(r.file.name || '')){ r.status = 'wait'; r.err = ''; r.pct = 0; retryable++; }
    });
    if(!retryable){ if(window.toast) toast('没有可重试的文件：不支持的格式请关闭后重新选择文件'); return; }
    paintUpbox();
    runUploads(document.querySelector('.mh-form-foot .btn.primary'));
  };

  /* ---------- 评论动作 ---------- */
  Actions['mh-cmt-send'] = async function(ds){
    var it = find(ds.id); if(!it) return;
    var ta = document.getElementById('mh-cmt-input');
    var text = ((ta ? ta.value : MH.cmtDraft) || '').trim();
    if(!text){ if(window.toast) toast('先写点内容吧'); return; }
    if(isServer() && !Net.me){
      if(window.toast) toast('请先登录后再评论');
      if(Actions['net-login']) Actions['net-login']();
      return;
    }
    var c = {
      id: 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2,6),
      author: meName(), text: text, at: new Date().toISOString(), likes: []
    };
    if(MH.cmtReply){
      c.replyTo = { author: MH.cmtReply.author, text: String(MH.cmtReply.text || '').slice(0,80) };
    }
    MH.comments[it.id] = MH.comments[it.id] || [];
    MH.comments[it.id].push(c);
    if(MH.comments[it.id].length > 200) MH.comments[it.id] = MH.comments[it.id].slice(-200);
    MH.cmtShow[it.id] = Math.max(MH.cmtShow[it.id] || CMT_PAGE, MH.comments[it.id].length);
    MH.cmtReply = null; MH.cmtDraft = '';
    var ok = await saveComments(it.id);
    refreshCmts(it);
    syncCardCount(it.id);
    if(ok && window.toast) toast('评论已发表');
  };
  Actions['mh-cmt-reply'] = function(ds){
    var it = find(MH.playing); if(!it) return;
    var arr = MH.comments[it.id] || [], c = null;
    for(var i = 0; i < arr.length; i++) if(arr[i].id === ds.id) c = arr[i];
    if(!c) return;
    MH.cmtReply = { id: c.id, author: c.author, text: String(c.text || '').slice(0,60) };
    refreshCmts(it);
    focusCmtInput();
  };
  Actions['mh-cmt-cancel-reply'] = function(){
    var it = find(MH.playing); if(!it) return;
    MH.cmtReply = null;
    refreshCmts(it);
    focusCmtInput();
  };
  Actions['mh-cmt-sort'] = function(){ MH.cmtSort = MH.cmtSort === 'asc' ? 'desc' : 'asc'; App.render(); };
  Actions['mh-cmt-more'] = function(ds){
    var it = find(ds.id); if(!it) return;
    MH.cmtShow[it.id] = (MH.cmtShow[it.id] || CMT_PAGE) + CMT_PAGE;
    refreshCmts(it);
  };
  Actions['mh-cmt-like'] = function(ds){
    var it = find(MH.playing); if(!it) return;
    if(!loggedIn()){
      if(window.toast) toast('请先登录后再点赞');
      if(Actions['net-login']) Actions['net-login']();
      return;
    }
    var arr = MH.comments[it.id] || [], c = null;
    for(var i = 0; i < arr.length; i++) if(arr[i].id === ds.id) c = arr[i];
    if(!c) return;
    c.likes = c.likes || [];
    var me = meName(), k = c.likes.indexOf(me);
    if(k > -1) c.likes.splice(k, 1); else c.likes.push(me);
    saveComments(it.id);
    refreshCmts(it);
  };
  Actions['mh-cmt-edit'] = function(ds){
    var it = find(MH.playing || ds.pid); if(!it) return;
    var arr = MH.comments[it.id] || [], c = null;
    for(var i = 0; i < arr.length; i++) if(arr[i].id === ds.id) c = arr[i];
    if(!c || !canDelComment(c)){ if(window.toast) toast('只能编辑自己的评论'); return; }
    openModal('<div class="modal-head"><h3>编辑评论</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="dz-form">'
      +   '<label for="mh-ce-text">评论内容</label>'
      +   '<textarea id="mh-ce-text" rows="5" maxlength="4000">' + esc(c.text || '') + '</textarea>'
      + '</div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>'
      +   '<button class="btn primary" data-act="mh-cmt-save" data-id="' + esc(c.id) + '" data-pid="' + esc(it.id) + '">保存修改</button></div>', true);
  };
  Actions['mh-cmt-save'] = function(ds){
    var text = String((document.getElementById('mh-ce-text') || {}).value || '').trim();
    if(!text){ if(window.toast) toast('评论内容不能为空'); return; }
    var done = function(){
      var arr = MH.comments[ds.pid] || [];
      for(var i = 0; i < arr.length; i++) if(arr[i].id === ds.id){
        arr[i].text = text; arr[i].updatedAt = new Date().toISOString();
      }
      closeModal();
      saveComments(ds.pid);
      refreshCmts(find(ds.pid));
      if(window.ME && typeof ME.data !== 'undefined') ME.data = null;
      if(window.toast) toast('评论已保存');
    };
    if(isServer() && window.Net && Net.mode === 'server'){
      Net.req('reply/self-op', { method: 'POST',
        body: { id: ds.id, pid: ds.pid, src: 'media', op: 'edit', text: text } }).then(function(d){
        if(!d || !d.ok){ if(window.toast) toast((d && d.error) || '保存失败'); return; }
        done();
      });
    } else done();
  };
  Actions['mh-cmt-del'] = function(ds){
    var it = find(MH.playing || ds.pid); if(!it) return;
    var arr = MH.comments[it.id] || [], idx = -1;
    for(var i = 0; i < arr.length; i++) if(arr[i].id === ds.id){ idx = i; break; }
    if(idx < 0) return;
    if(!canDelComment(arr[idx])){ if(window.toast) toast('只能删除自己的评论'); return; }
    if(!window.confirm('确定删除这条评论吗？')) return;
    var done = function(){
      var server = isServer() && window.Net && Net.mode === 'server';
      if(server && arr[idx]) arr[idx].deleted = true;
      else arr.splice(idx, 1);
      saveComments(it.id);
      if(server) arr.splice(idx, 1);
      refreshCmts(it);
      syncCardCount(it.id);
      if(window.ME && typeof ME.data !== 'undefined') ME.data = null;
      if(window.toast) toast('已删除评论');
    };
    if(isServer() && window.Net && Net.mode === 'server'){
      Net.req('reply/self-op', { method: 'POST',
        body: { id: ds.id, pid: it.id, src: 'media', op: 'delete' } }).then(function(d){
        if(!d || !d.ok){ if(window.toast) toast((d && d.error) || '删除失败'); return; }
        done();
      });
    } else done();
  };

  /* 排序下拉：select 不走 data-act 全局委托，单独监听 */
  document.addEventListener('change', function(e){
    if(!e.target) return;
    if(e.target.id === 'mh-sort'){
      MH.sort = e.target.value;
      MH.page = 1;
      App.render();
    }else if(e.target.id === 'mh-speed'){
      var v = parseFloat(e.target.value) || 1;
      applySpeed(v);
      if(window.toast) toast('播放速度 ' + v + '×');
    }
  });

  /* 输入监听：评论草稿、搜索防抖、进度与音量滑块 */
  document.addEventListener('input', function(e){
    var el = e.target;
    if(!el) return;
    if(el.id === 'mh-cmt-input'){ MH.cmtDraft = el.value; return; }
    if(el.id === 'mh-seek'){
      var m = mediaActive();
      if(m && isFinite(m.duration) && m.duration > 0){
        m.currentTime = m.duration * (Number(el.value) / 1000);
        el.style.setProperty('--p', ((Number(el.value) / 10)).toFixed(2) + '%');
      }
      return;
    }
    if(el.id === 'mh-vol'){
      var v = Math.max(0, Math.min(100, Number(el.value) || 0)) / 100;
      setVol(v);
      return;
    }
    if(el.getAttribute('data-filter-input') === null) return;
    var val = el.value;
    clearTimeout(MH._t);
    MH._t = setTimeout(function(){
      MH.q = val.trim();
      MH.page = 1;
      updateList();
    }, 180);
  });

  /* 点波形跳转（捕获阶段，避免与其它点击冲突） */
  document.addEventListener('click', function(e){
    var w = e.target && e.target.closest ? e.target.closest('#mh-wave') : null;
    if(!w) return;
    var m = mediaActive();
    if(!m || !isFinite(m.duration) || !m.duration) return;
    var r = w.getBoundingClientRect();
    var ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width)));
    m.currentTime = ratio * m.duration;
    syncNow();
  }, true);

  /* 键盘快捷键（弹窗打开且焦点不在输入框时生效） */
  document.addEventListener('keydown', function(e){
    if(!document.getElementById('mh-ctrl')) return;
    var t = e.target;
    if(t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
    var m = mediaActive();
    if(!m) return;
    if(e.code === 'Space' || e.key === ' '){ e.preventDefault(); togglePlay(); }
    else if(e.key === 'ArrowLeft'){ e.preventDefault(); seekBy(-5); }
    else if(e.key === 'ArrowRight'){ e.preventDefault(); seekBy(5); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); setVol(ENG.vol + 0.05); }
    else if(e.key === 'ArrowDown'){ e.preventDefault(); setVol(ENG.vol - 0.05); }
    else if(e.key === 'm' || e.key === 'M'){ toggleMute(); }
    else if(e.key === 'f' || e.key === 'F'){ if(MODAL.type === 'video') Actions['mh-fs'](); }
    else if(e.key === 'l' || e.key === 'L'){ applyLoop(); }
  });

  /* 卡片键盘可达：回车/空格打开（标签按钮内不触发） */
  function bindKeyboard(scope){
    Array.prototype.forEach.call((scope || document).querySelectorAll('.mh-card'), function(el){
      el.onkeydown = function(ev){
        if(ev.target !== el) return;
        if(ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); Actions['mh-open'](el.dataset); }
      };
    });
  }

  /* 直达链接：#/mediahub?item=xxx 打开后自动弹出该影音 */
  function checkDeepLink(){
    if(MH.deepDone) return;
    var raw = '';
    try{ raw = (window.S && S.query) || (location.hash || ''); }catch(e){ raw = ''; }
    var m = /(?:^|&|\?)item=([^&]+)/.exec(raw);
    if(!m) return;
    MH.deepDone = true;
    var id = decodeURIComponent(m[1]);
    var it = find(id);
    if(it) setTimeout(function(){ openItem(it); }, 80);
  }

  /* v16.7：等 Net 探测完成后再加载 —— 否则首次打开时光影社区会误走
     localStorage 分支（读到本地种子），看不到服务器上的影音与评论，
     写评论时还可能用本地空数组覆盖服务器评论。
     本文件比 net.js 先加载，所以不能在这里直接读 window.Net，
     改为轮询 Net.mode，并在 3.2 秒后兜底（单机 / 服务不可用场景）。 */
  var MH_BOOT = false, MH_BOOT_DEADLINE = Date.now() + 3200;
  function bootLoad(){
    if(!MH_BOOT){
      var serverReady = window.Net && Net.mode === 'server';
      var localOnly = location.protocol === 'file:';
      if(serverReady || localOnly || Date.now() > MH_BOOT_DEADLINE) MH_BOOT = true;
      else { setTimeout(bootLoad, 80); return; }
    }
    if(!MH.loaded) load().then(function(){ if(window.App) try{ App.render(); }catch(e){} checkDeepLink(); });
  }
  /* 兜底：极端情况下也不让影音页一直停在骨架屏 */
  setTimeout(function(){ MH_BOOT = true; bootLoad(); }, 3200);

  var _render = Views.mediahub;
  Views.mediahub = function(){
    var html = _render();
    setTimeout(function(){ bindKeyboard(document); bootAll(); }, 0);
    /* 首次进入异步加载后再刷一次 */
    if(!MH.loaded){
      bootLoad();
    }else{
      setTimeout(checkDeepLink, 0);
    }
    /* 待审核提示条：首次进入、登录身份变化或超过 15 秒未刷新时拉取，避免每次渲染都发请求 */
    if(isServer() && (!MH.pending.ready || MH.pending.who !== pendingWho()
      || Date.now() - MH.pending.at > 15000)) loadPending();
    return html;
  };

  /* 页面加载时后台预热数据并挂载全局小部件 */
  setTimeout(function(){
    if(Views.mediahub) bootLoad();
    bootAll();
  }, 0);

})();
