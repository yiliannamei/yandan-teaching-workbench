/* ==========================================================
   community.js · v13.0 nhj（最佳答案 / Atom 订阅 / 热门榜）（教育论坛 / 影音讨论 / 电脑技术 / 学习互助）
   ----------------------------------------------------------
   对标开源社区后落到校园场景的能力组合：
     · Discourse：信任等级、徽章、表情回应、投票、楼中楼、举报与审核
     · NodeBB / bbs-go：板块 + 标签 + 排序 + 分页 + 回复引用
     · PeerTube / MediaCMS：影音讨论与播放社区联动（影音库在 mediahub）
   数据全部放在 KV 命名空间 social（服务端 SQLite；单机模式 localStorage）：
     post_<id>   话题（含 likes / reacts / tags / pollId / deleted）
     cmt_<pid>   话题的评论数组（parent 指向被回复评论 → 任意层楼中楼）
     pl_<id>     投票（单选/多选/匿名/截止时间/改票）
     u_<姓名>    个人资料（简介 / 徽章 / 收藏）
     dm|a|b      私信会话（服务端只对参与者可见，见 server.py _kv_allowed）
     dmread|x    私信已读游标
     report_<id> 举报记录
   ========================================================== */
(function(){
  'use strict';
  if(typeof Views === 'undefined') return;
  window.Actions = window.Actions || {};

  var NS = 'social';
  var pfMedia = null; /* 修订 311：个人成长页统一展示本人光影社区影音 */
  var LS = 'twb_social_v11';
  var PAGE = 8;
  var REACTS = [
    { k: '👍', l: '赞' }, { k: '❤️', l: '喜欢' }, { k: '🔥', l: '火' },
    { k: '👏', l: '鼓掌' }, { k: '🎉', l: '有料' }, { k: '🤔', l: '思考' }
  ];
  var BOARDS = {
    all:   { name: '全部话题', tone: 'mint',   icon: 'grid' },
    edu:   { name: '教育教学', tone: 'violet', icon: 'flask', desc: '课例、备课、班级管理、学习互助与教研方法' },
    media: { name: '影音分享', tone: 'indigo', icon: 'video', desc: '音乐、电影、微课、短视频的推荐与讨论' },
    tech:  { name: '电脑技术', tone: 'coral',  icon: 'bulb',  desc: '办公软件、AI 工具、在线软件、网络与设备技巧' },
    study: { name: '学习互助', tone: 'teal',   icon: 'help',  hidden: true, desc: '已并入「教育教学」板块' },
    wb:    { name: 'WorkBuddy', tone: 'amber', icon: 'star',  desc: 'AI 备课、办公与创意案例分享' }
  };
  /* 旧数据里的 study 板块统一归入「教育教学」，保证历史帖子仍能正常显示与筛选 */
  function bkey(b){ return b === 'study' ? 'edu' : (BOARDS[b] ? b : 'edu'); }
  /* v16.7：工作区种子话题的标签存的是内部路由名（toolbox/officehub…），
     前台展示时翻译成中文，避免把内部编号露给师生与访客；筛选仍用原值。 */
  var ZONE_TAG_LABEL = {
    overview: '今日校园', teaching: '教学工作', toolbox: '教学百宝箱', resourcehub: '资源库',
    colorlab: '配色坊', familyhub: '家校共育', growth: '成长学院', officehub: '协同办公',
    adminhub: '校务管理', inbox: '消息中心'
  };
  function tagLabel(t){ return ZONE_TAG_LABEL[t] || t; }
  var BOARD_TABS = ['all', 'edu', 'media', 'tech', 'wb'];
  var BOARD_PICK = ['edu', 'media', 'tech', 'wb'];
  var HUES = ['violet', 'indigo', 'coral', 'teal', 'amber', 'mint'];
  var BAD_WORDS = ['傻逼', '操你', '你妈的', '去死', '滚蛋', '废物', '蠢货', '贱人'];
  /* v16.9：各板块版主名单（前台身份徽章、版块条与侧栏名单共用） */
  var BOARD_MODS = { edu: ['张丽娟'], media: ['李伟'], tech: ['赵磊'], wb: ['王芳'] };
  window.BOARD_MODS = BOARD_MODS;
  /* v17.1：版主名单由后台「治理设置」配置（Identity 读取 KV(ns=board)/mods 后注入） */
  if(window.__boardModsCfg){
    Object.keys(window.__boardModsCfg).forEach(function(k){ if(Array.isArray(window.__boardModsCfg[k])) BOARD_MODS[k] = window.__boardModsCfg[k].slice(); });
  }
  /* v16.9：电脑技术板块二级导航 —— 编程开发 / 网络运维 / 办公技巧 / AI 工具 */
  var TECH_SUBS = [
    { k: 'all',    name: '全部',     icon: 'grid',  desc: '电脑技术全部话题' },
    { k: 'code',   name: '编程开发', icon: 'doc',   desc: '脚本、算法、开源工具与二次开发' },
    { k: 'net',    name: '网络运维', icon: 'cloud', desc: '网络、设备、一体机、服务器与数据安全' },
    { k: 'office', name: '办公技巧', icon: 'edit',  desc: 'Word / Excel / PPT、文档协同与办公效率' },
    { k: 'ai',     name: 'AI 工具',  icon: 'bulb',  desc: 'AI 备课、提示词模板与智能办公工具' }
  ];
  function techSubKey(s){ return (s === 'code' || s === 'net' || s === 'office' || s === 'ai') ? s : ''; }
  var RE_SUB_AI = /AI|人工智能|提示词|WorkBuddy|大模型|ChatGPT|DeepSeek|智能体|豆包|通义/i;
  var RE_SUB_OFFICE = /办公|Word|Excel|PPT|WPS|文档|会议纪要|纪要|表格|成绩统计|字体|课件|截图|OCR|压缩|录屏|GIF|重命名|报修|留痕|协同编辑/i;
  var RE_SUB_CODE = /编程|代码|脚本|程序|算法|Python|Scratch|开源|开发|接口|API|计时器|点名|抽签|转盘/i;
  var RE_SUB_NET = /网络|路由|交换机|一体机|故障|打印机|共享|数据备份|备份|安全|服务器|设备|系统|运维|驱动|杀毒/i;
  function techSubClassify(hay){
    if(RE_SUB_AI.test(hay)) return 'ai';
    if(RE_SUB_OFFICE.test(hay)) return 'office';
    if(RE_SUB_CODE.test(hay)) return 'code';
    if(RE_SUB_NET.test(hay)) return 'net';
    return '';
  }
  function techSubOf(p){
    var s = p && techSubKey(p.sub);
    if(s) return s;
    /* 先按「标题 + 标签」判断，判断不出再看正文，避免正文里的「课件」等词把设备排障误归办公 */
    var head = ((p && p.title) || '') + ' ' + (((p && p.tags) || []).join(' '));
    return techSubClassify(head) || techSubClassify((p && p.body) || '') || 'office';
  }
  function techSubName(k){ for(var i = 0; i < TECH_SUBS.length; i++) if(TECH_SUBS[i].k === k) return TECH_SUBS[i].name; return '办公技巧'; }

  function isServer(){ return !!(window.Net && Net.mode === 'server'); }
  function meName(){ return isServer() ? ((Net.me && Net.me.name) || '') : ((window.Store && Store.db.settings && Store.db.settings.teacher) || '本机教师'); }
  function loggedIn(){ return !isServer() || !!Net.me; }
  function isAdmin(){
    if(!isServer()) return true;
    return !!(Net.isAdmin && Net.isAdmin()) || !!(Net.isForumAdmin);
  }
  function hue(name){
    var s = String(name || '?'), h = 0;
    for(var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
    return HUES[h % HUES.length];
  }
  function uid(p){ return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function nowIso(){ return new Date().toISOString(); }

  function ago(s){
    if(!s) return '';
    var t = new Date(s).getTime();
    if(isNaN(t)) return '';
    var d = Date.now() - t;
    if(d < 45000) return '刚刚';
    if(d < 3600000) return Math.floor(d / 60000) + ' 分钟前';
    if(d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
    if(d < 172800000) return '昨天 ' + pad(new Date(t).getHours()) + ':' + pad(new Date(t).getMinutes());
    var dt = new Date(t);
    return (dt.getMonth() + 1) + ' 月 ' + dt.getDate() + ' 日';
  }
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function ymd(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function cleanTags(arr){
    var out = [], seen = {};
    (arr || []).forEach(function(t){
      t = String(t || '').replace(/^#/, '').trim().slice(0, 12);
      if(t && !seen[t] && out.length < 6){ seen[t] = 1; out.push(t); }
    });
    return out;
  }
  function splitTags(s){
    return cleanTags(String(s || '').split(/[,，、\s]+/).filter(Boolean));
  }
  function checkText(text){
    var t = String(text || '');
    for(var i = 0; i < BAD_WORDS.length; i++){
      if(t.indexOf(BAD_WORDS[i]) > -1) return BAD_WORDS[i];
    }
    return '';
  }
  /* 轻量 Markdown 渲染：先整体转义再解析，杜绝脚本注入。
     支持 **加粗**、`行内代码`、```代码块```、> 引用、- / 1. 列表、
     [文字](https://…) 链接、![说明](/share_files/… 或 https://…) 图片、@提及。 */
  /* v26.1：正文里的图片先看缩略图，点开才是原图。
     传入的 url 已被 textHtml() 整体 esc 过，这里先还原实体再编码，避免双重转义。 */
  function mdRawUrl(u){
    return String(u || '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  }
  function mdEsc(s){ return typeof esc === 'function' ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s); }
  function mdThumbUrl(u){
    try {
      var tk = (window.Net && Net.token) ? '&t=' + encodeURIComponent(Net.token) : '';
      return '/api/thumb?url=' + encodeURIComponent(mdRawUrl(u)) + '&w=320&h=240' + tk;
    }
    catch(e){ return mdRawUrl(u); }
  }
  function mdThumbFallback(u){
    var raw = mdRawUrl(u);
    var tk = (window.Net && Net.token) ? ((raw.indexOf('?') > -1 ? '&' : '?') + 't=' + encodeURIComponent(Net.token)) : '';
    var inline = raw + (raw.indexOf('?') > -1 ? '&' : '?') + 'inline=1' + tk;
    return ' data-fallback="' + mdEsc(inline) + '"';
  }
  function mdInline(s){
    s = s.replace(/`([^`\n]{1,240})`/g, '<code class="cm-code-in">$1</code>');
    s = s.replace(/\*\*([^*\n]{1,240})\*\*/g, '<strong>$1</strong>');
    s = s.replace(/!\[([^\]\n]{0,60})\]\((https?:\/\/[^\s)]+|\/share_files\/[^\s)]+)\)/g, function(m, alt, url){
      return '<a class="cm-img-link" href="' + url + '" target="_blank" rel="noopener noreferrer">'
        + '<img class="cm-img" src="' + mdThumbUrl(url) + '" alt="' + alt + '" loading="lazy"' + mdThumbFallback(url) + '></a>';
    });
    s = s.replace(/\[([^\]\n]{1,80})\]\((https?:\/\/[^\s)]+)\)/g,
      '<a class="cm-link" href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/@([\u4e00-\u9fa5A-Za-z0-9_·]{1,12})/g, '<b class="cm-at">@$1</b>');
    return s;
  }
  function textHtml(t){
    var src = esc(String(t == null ? '' : t));
    var lines = src.split('\n');
    var out = [], buf = [], list = null, inCode = false, codeBuf = [], quoteBuf = [];
    function flushPara(){
      if(buf.length){ out.push('<p>' + buf.map(mdInline).join('<br>') + '</p>'); buf = []; }
    }
    function flushList(){
      if(list){
        out.push('<' + list.tag + ' class="cm-md-list">' + list.items.map(function(x){
          return '<li>' + mdInline(x) + '</li>';
        }).join('') + '</' + list.tag + '>');
        list = null;
      }
    }
    function flushQuote(){
      if(quoteBuf.length){
        out.push('<blockquote class="cm-quote">' + quoteBuf.map(mdInline).join('<br>') + '</blockquote>');
        quoteBuf = [];
      }
    }
    for(var i = 0; i < lines.length; i++){
      var ln = lines[i];
      if(/^\s*```/.test(ln)){
        if(inCode){
          out.push('<pre class="cm-code"><code>' + codeBuf.join('\n') + '</code></pre>');
          codeBuf = []; inCode = false;
        }else{
          flushPara(); flushList(); flushQuote(); inCode = true;
        }
        continue;
      }
      if(inCode){ codeBuf.push(ln); continue; }
      if(/^\s*$/.test(ln)){ flushPara(); flushList(); flushQuote(); continue; }
      var mq = ln.match(/^&gt;\s?(.*)$/);
      if(mq){ flushPara(); flushList(); quoteBuf.push(mq[1]); continue; }
      var mu = ln.match(/^\s*[-*·]\s+(.*)$/);
      if(mu){
        flushPara(); flushQuote();
        if(!list || list.tag !== 'ul'){ flushList(); list = { tag: 'ul', items: [] }; }
        list.items.push(mu[1]); continue;
      }
      var mo = ln.match(/^\s*\d+[.、]\s+(.*)$/);
      if(mo){
        flushPara(); flushQuote();
        if(!list || list.tag !== 'ol'){ flushList(); list = { tag: 'ol', items: [] }; }
        list.items.push(mo[1]); continue;
      }
      flushList(); flushQuote();
      buf.push(ln);
    }
    if(inCode) out.push('<pre class="cm-code"><code>' + codeBuf.join('\n') + '</code></pre>');
    flushPara(); flushList(); flushQuote();
    return out.join('');
  }
  function hl(text, kw){
    var s = esc(String(text == null ? '' : text));
    if(!kw) return s;
    String(kw).split(/\s+/).filter(Boolean).slice(0, 4).forEach(function(t){
      var re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
      s = s.replace(re, '<mark>$1</mark>');
    });
    return s;
  }

  /* ==========================================================
     徽章与信任等级（Discourse TL 的校园轻量版）
     ========================================================== */
  var BADGES = [
    { id: 'first_post',    name: '初次发声',   desc: '发布第一个话题',              icon: 'msg',   check: function(s){ return s.posts >= 1; } },
    { id: 'first_comment', name: '热心跟帖',   desc: '写下第一条评论',              icon: 'chat',  check: function(s){ return s.comments >= 1; } },
    { id: 'helper',        name: '暖心答主',   desc: '评论累计获赞 5 次',           icon: 'heart', check: function(s){ return s.commentLikes >= 5; } },
    { id: 'liker',         name: '点赞使者',   desc: '送出 10 个赞或表情回应',      icon: 'star',  check: function(s){ return s.given >= 10; } },
    { id: 'poll_maker',    name: '投票发起人', desc: '发起 1 次社区投票',           icon: 'chart', check: function(s){ return s.polls >= 1; } },
    { id: 'popular',       name: '人气之星',   desc: '单篇话题获赞 10 次',          icon: 'award', check: function(s){ return s.maxPostLikes >= 10; } },
    { id: 'tech_geek',     name: '技术极客',   desc: '电脑技术版块发帖 3 篇',       icon: 'bulb',  check: function(s){ return s.techPosts >= 3; } },
    { id: 'media_fan',     name: '影音分享家', desc: '影音分享版块发帖 3 篇',       icon: 'video', check: function(s){ return s.mediaPosts >= 3; } },
    { id: 'streak',        name: '持之以恒',   desc: '累计 3 天在社区发帖或评论',   icon: 'clock', check: function(s){ return s.activeDays >= 3; } },
    { id: 'mentor',        name: '学习导师',   desc: '教育教学版块发帖 3 篇',       icon: 'help',  check: function(s){ return s.eduPosts >= 3; } },
    { id: 'checkin3',      name: '坚持打卡',   desc: '累计签到 3 天',               icon: 'cal',   check: function(s){ return (s.checkDays || 0) >= 3; } },
    { id: 'solver',        name: '解惑达人',   desc: '回答被采纳为最佳答案 1 次',   icon: 'check', check: function(s){ return (s.bestAnswers || 0) >= 1; } }
  ];
  var LEVELS = [
    { lv: 0, name: '新苗',   min: 0,  desc: '刚刚加入社区，多看看、多回复' },
    { lv: 1, name: '青芽',   min: 6,  desc: '已经迈出第一步，继续参与讨论' },
    { lv: 2, name: '小树',   min: 24, desc: '稳定的社区贡献者，能发起有价值的讨论' },
    { lv: 3, name: '栋梁',   min: 70, desc: '社区骨干，常被同事点赞与采纳' },
    { lv: 4, name: '领航',   min: 150, desc: '社区引路人，带动整个校园的分享氛围' }
  ];

  /* ==========================================================
     数据层
     ========================================================== */
  var Social = {
    loaded: false, _loading: null, _seeded: false, _seedSaved: false,
    posts: {}, cmts: {}, polls: {}, users: {}, dms: {}, dmreads: {}, reports: {}, bests: {}, audits: {}, appeals: {},
    members: null, membersAt: 0
  };
  window.Social = Social;

  Social.load = function(force){
    var self = this;
    if(self._loading) return self._loading;
    if(self.loaded && !force) return Promise.resolve();
    self._loading = (function(){
      var p;
      if(isServer()){
        p = Net.req('kv?ns=' + NS).then(function(d){
          if(d && d.ok && d.data) self._parse(d.data);
        }, function(){});
      }else{
        p = Promise.resolve().then(function(){ self._parseLocal(); });
      }
      return p.then(function(){
        if(!Object.keys(self.posts).length){
          self._applySeed();
          self._seeded = true;
        }
        self.loaded = true;
        self._loading = null;
        if(isServer() && Net.me && self._seeded && !self._seedSaved){
          self._seedSaved = true;
          self._persistSeed();
        }
        /* 启动时序兜底：登录态可能比社区数据晚一步就绪 */
        if(self._seeded && !self._seedSaved) setTimeout(function(){ self.tryPersistSeed(); }, 1600);
        /* v16.8：登录后顺带拉一次成员目录，用于展示「管理员 / 认证教师 / 同学」治理标识 */
        if(isServer() && Net.me && !self.members && self.membersLoad) return self.membersLoad();
      }, function(){ self.loaded = true; self._loading = null; });
    })();
    return self._loading;
  };

  Social._parse = function(data){
    var self = this;
    self.posts = {}; self.cmts = {}; self.polls = {}; self.users = {};
    self.dms = {}; self.dmreads = {}; self.reports = {}; self.bests = {};
    self.audits = {}; self.appeals = {};
    Object.keys(data || {}).forEach(function(k){
      var v = data[k];
      if(k.indexOf('post_') === 0 && v && typeof v === 'object') self.posts[k.slice(5)] = v;
      else if(k.indexOf('cmt_') === 0 && Array.isArray(v)) self.cmts[k.slice(4)] = v;
      else if(k.indexOf('pl_') === 0 && v && typeof v === 'object') self.polls[k.slice(3)] = v;
      else if(k.indexOf('u_') === 0 && v && typeof v === 'object') self.users[k.slice(2)] = v;
      else if(k.indexOf('dm|') === 0 && v && typeof v === 'object') self.dms[k] = v;
      else if(k.indexOf('dmread|') === 0 && v && typeof v === 'object') self.dmreads[k.slice(7)] = v;
      else if(k.indexOf('report_') === 0 && v && typeof v === 'object') self.reports[k.slice(7)] = v;
      else if(k.indexOf('best_') === 0 && v && typeof v === 'object') self.bests[k.slice(5)] = v;
      else if(k.indexOf('audit_') === 0 && v && typeof v === 'object') self.audits[k.slice(6)] = v;
      else if(k.indexOf('appeal_') === 0 && v && typeof v === 'object') self.appeals[k.slice(7)] = v;
    });
  };
  Social._parseLocal = function(){
    try{
      var raw = JSON.parse(localStorage.getItem(LS) || '{}') || {};
      this.posts = raw.posts || {}; this.cmts = raw.cmts || {}; this.polls = raw.polls || {};
      this.users = raw.users || {}; this.dms = raw.dms || {}; this.dmreads = raw.dmreads || {};
      this.reports = raw.reports || {}; this.bests = raw.bests || {};
      this.audits = raw.audits || {}; this.appeals = raw.appeals || {};
    }catch(e){
      this.posts = {}; this.cmts = {}; this.polls = {}; this.users = {}; this.dms = {}; this.dmreads = {}; this.reports = {}; this.bests = {}; this.audits = {}; this.appeals = {};
    }
  };
  Social._saveLocal = function(){
    try{
      localStorage.setItem(LS, JSON.stringify({
        posts: this.posts, cmts: this.cmts, polls: this.polls, users: this.users,
        dms: this.dms, dmreads: this.dmreads, reports: this.reports, bests: this.bests,
        audits: this.audits, appeals: this.appeals
      }));
    }catch(e){}
  };
  Social._write = function(k, v){
    if(isServer()){
      return Net.req('kv', { method: 'POST', body: { ns: NS, k: k, v: v } }).then(function(r){
        if(!r || !r.ok) throw new Error((r && r.error) || '保存失败，请检查登录状态');
        return true;
      });
    }
    this._saveLocal();
    return Promise.resolve(true);
  };
  Social.putPost = function(p){
    this.posts[p.id] = p;
    return this._write('post_' + p.id, p);
  };
  Social.putComments = function(pid, arr){
    this.cmts[pid] = arr;
    return this._write('cmt_' + pid, arr);
  };
  Social.putPoll = function(pl){
    this.polls[pl.id] = pl;
    return this._write('pl_' + pl.id, pl);
  };
  Social.putUser = function(u){
    this.users[u.name] = u;
    return this._write('u_' + u.name, u);
  };
  Social.putReport = function(rep){
    this.reports[rep.id] = rep;
    return this._write('report_' + rep.id, rep);
  };
  /* v17.0：治理审计日志（只增不改）与申诉记录 */
  Social.putAudit = function(rec){
    this.audits[rec.id] = rec;
    return this._write('audit_' + rec.id, rec);
  };
  Social.putAppeal = function(ap){
    this.appeals[ap.id] = ap;
    return this._write('appeal_' + ap.id, ap);
  };
  /* v13.0：最佳答案（best_<话题id> = {cid, by, at}），仅话题作者/管理员可写，服务端校验 */
  Social.putBest = function(pid, obj){
    this.bests[pid] = obj;
    return this._write('best_' + pid, obj);
  };
  Social.bestOf = function(pid){
    var b = this.bests[pid];
    return (b && b.cid) ? b : null;
  };
  Social.putDm = function(key, convo){
    this.dms[key] = convo;
    return this._write(key, convo);
  };
  Social.putDmRead = function(name, obj){
    this.dmreads[name] = obj;
    return this._write('dmread|' + name, obj);
  };

  Social.dmKey = function(a, b){
    return 'dm|' + [a, b].sort().join('|');
  };
  Social.dmConvo = function(a, b){
    var k = this.dmKey(a, b);
    if(!this.dms[k]) this.dms[k] = { between: [a, b].sort(), msgs: [] };
    if(!Array.isArray(this.dms[k].msgs)) this.dms[k].msgs = [];
    return this.dms[k];
  };
  Social.unreadDm = function(me, peer){
    var convo = this.dms[this.dmKey(me, peer)];
    if(!convo || !convo.msgs) return 0;
    var rd = String((this.dmreads[me] || {})[peer] || '');
    return convo.msgs.filter(function(m){ return m.from !== me && (!rd || String(m.at) > rd); }).length;
  };
  Social.unreadTotalDm = function(me){
    var self = this, n = 0;
    Object.keys(self.dms).forEach(function(k){
      var c = self.dms[k];
      if(c && c.between && c.between.indexOf(me) > -1){
        var peer = c.between[0] === me ? c.between[1] : c.between[0];
        n += self.unreadDm(me, peer);
      }
    });
    return n;
  };

  Social.membersLoad = function(force){
    var self = this;
    if(!isServer()) return Promise.resolve([]);
    if(!Net.me) return Promise.resolve([]);
    if(self.members && !force && (Date.now() - self.membersAt < 30000)) return Promise.resolve(self.members);
    return Net.req('members').then(function(d){
      if(d && d.ok){
        self.members = d.members || [];
        self.membersAt = Date.now();
      }
      return self.members || [];
    }, function(){ return self.members || []; });
  };

  /* ---------------- 统计 / 等级 / 徽章 ---------------- */
  Social.statsFor = function(name){
    var self = this, s = {
      posts: 0, comments: 0, postLikes: 0, commentLikes: 0, reactsReceived: 0,
      given: 0, polls: 0, maxPostLikes: 0, techPosts: 0, mediaPosts: 0, studyPosts: 0, eduPosts: 0,
      activeDays: {}, points: 0
    };
    function addDay(iso){ if(iso){ var d = String(iso).slice(0, 10); if(d) s.activeDays[d] = 1; } }
    function reactSum(obj){
      var n = 0;
      Object.keys(obj || {}).forEach(function(k){ n += (obj[k] || []).length; if((obj[k] || []).indexOf(name) > -1) s.given++; });
      return n;
    }
    Object.keys(self.posts).forEach(function(id){
      var p = self.posts[id];
      if(!p || p.deleted) return;
      var likes = p.likes || [];
      if(p.author === name){
        s.posts++; addDay(p.at);
        if(p.board === 'tech') s.techPosts++;
        if(p.board === 'media') s.mediaPosts++;
        if(p.board === 'study') s.studyPosts++;
        if(p.board === 'edu' || p.board === 'study') s.eduPosts++;
        if(p.pollId) s.polls++;
        s.postLikes += likes.length;
        if(likes.length > s.maxPostLikes) s.maxPostLikes = likes.length;
        s.reactsReceived += reactSum(p.reacts);
      }
      if(likes.indexOf(name) > -1) s.given++;
    });
    Object.keys(self.cmts).forEach(function(pid){
      (self.cmts[pid] || []).forEach(function(c){
        if(!c || c.deleted) return;
        if(c.author === name){
          s.comments++; addDay(c.at);
          s.commentLikes += (c.likes || []).length;
          s.reactsReceived += reactSum(c.reacts);
        }
        if((c.likes || []).indexOf(name) > -1) s.given++;
      });
    });
    s.bestAnswers = 0;
    Object.keys(self.bests || {}).forEach(function(pid){
      var b = self.bests[pid];
      if(!b || !b.cid) return;
      var post = self.posts[pid];
      if(!post || post.deleted) return;
      (self.cmts[pid] || []).forEach(function(c){
        if(c && c.id === b.cid && !c.deleted && c.author === name) s.bestAnswers++;
      });
    });
    s.activeDays = Object.keys(s.activeDays).length;
    s.checkDays = ((self.users[name] || {}).checkin && (self.users[name].checkin.days || 0)) || 0;
    s.points = s.posts * 6 + s.comments * 2 + (s.postLikes + s.commentLikes) * 2 + s.reactsReceived + s.polls * 3;
    return s;
  };
  Social.levelFor = function(s){
    var cur = LEVELS[0], next = null;
    for(var i = 0; i < LEVELS.length; i++){
      if(s.points >= LEVELS[i].min) cur = LEVELS[i];
      else { next = LEVELS[i]; break; }
    }
    return { cur: cur, next: next };
  };
  Social.earnedBadgeIds = function(s){
    var out = [];
    BADGES.forEach(function(b){ try{ if(b.check(s)) out.push(b.id); }catch(e){} });
    return out;
  };
  Social.mergeBadges = function(name){
    var s = this.statsFor(name);
    var computed = this.earnedBadgeIds(s);
    var stored = ((this.users[name] || {}).badges || []).map(function(b){ return b.id; });
    var set = {};
    computed.forEach(function(x){ set[x] = 1; });
    stored.forEach(function(x){ set[x] = 1; });
    return BADGES.filter(function(b){ return set[b.id]; });
  };
  Social.syncBadges = function(name){
    var self = this;
    if(!name) return [];
    var s = self.statsFor(name);
    var computed = self.earnedBadgeIds(s);
    var prof = self.users[name] || { name: name, bio: '', marks: [], badges: [], at: nowIso() };
    prof.badges = prof.badges || [];
    var have = {};
    prof.badges.forEach(function(b){ have[b.id] = 1; });
    var fresh = [];
    computed.forEach(function(id){
      if(!have[id]){ prof.badges.push({ id: id, at: nowIso() }); fresh.push(id); }
    });
    if(fresh.length || !self.users[name]){
      self.putUser(prof).catch(function(){});
      if(fresh.length && typeof toast === 'function'){
        var names = BADGES.filter(function(b){ return fresh.indexOf(b.id) > -1; }).map(function(b){ return b.name; });
        setTimeout(function(){ toast('🎉 解锁新徽章：' + names.join('、')); }, 200);
      }
    }
    return fresh;
  };
  Social.userProfile = function(name){
    var u = this.users[name];
    if(!u) u = { name: name, bio: '', marks: [], badges: [], at: '' };
    if(!Array.isArray(u.marks)) u.marks = [];
    if(!Array.isArray(u.badges)) u.badges = [];
    if(!Array.isArray(u.watch)) u.watch = [];
    if(!Array.isArray(u.block)) u.block = [];
    return u;
  };
  Social.ensureMe = function(){
    var me = meName();
    if(!me) return null;
    if(!this.users[me]) this.users[me] = { name: me, bio: '', marks: [], badges: [], watch: [], block: [], at: nowIso() };
    return this.users[me];
  };
  /* 是否被当前用户屏蔽（屏蔽后对方的话题与评论不再出现，可在「我的成长」解除） */
  Social.isBlocked = function(name){
    var me = meName();
    if(!name || !me || name === me) return false;
    var u = this.users[me];
    return !!(u && Array.isArray(u.block) && u.block.indexOf(name) > -1);
  };
  /* 互动提醒（计算式，不额外存一份通知，天然防伪造）：
     回复我的话题 / 回复我的评论 / @我 / 我关注的话题有新回复 */
  Social.notifications = function(name){
    var self = this, me = name || meName();
    if(!me) return [];
    var prof = self.userProfile(me);
    var rd = prof.ntfReadAt || '';
    var watch = prof.watch || [];
    var list = [], seen = {};
    Object.keys(self.posts).forEach(function(pid){
      var p = self.posts[pid];
      if(!p || p.deleted) return;
      var arr = self.cmts[pid] || [];
      var byId = {};
      arr.forEach(function(c){ if(c && c.id) byId[c.id] = c; });
      arr.forEach(function(c){
        if(!c || c.deleted || !c.author || c.author === me) return;
        if(self.isBlocked(c.author)) return;
        var kind = '';
        var txt = String(c.text || '');
        if(txt.indexOf('@' + me) > -1) kind = 'mention';
        else if(p.author === me) kind = 'reply';
        else if(c.parent && byId[c.parent] && byId[c.parent].author === me) kind = 'reply';
        else if(watch.indexOf(pid) > -1) kind = 'watch';
        if(!kind) return;
        var key = 'c:' + c.id;
        if(seen[key]) return;
        seen[key] = 1;
        list.push({
          id: key, kind: kind, at: c.at || '', by: c.author, postId: pid,
          title: p.title || '', text: txt.slice(0, 110),
          unread: !rd || String(c.at || '') > rd
        });
      });
    });
    list.sort(function(a, b){ return String(b.at || '').localeCompare(String(a.at || '')); });
    return list;
  };

  /* ---------------- 示例数据 ---------------- */
  Social._applySeed = function(){
    var now = Date.now();
    function iso(mins){ return new Date(now - mins * 60000).toISOString(); }
    var posts = [
      {
        id: 'p_seed_edu1', board: 'edu', author: '李伟', at: iso(48),
        title: '科学课小组实验，怎么让每个孩子都真正动手？',
        body: '三年级《水的三态变化》做分组实验时，总是两三个孩子抢着做，其余孩子站在旁边看。\n我试过按「操作员 / 记录员 / 观察员 / 汇报员」分工，但固定分工两三节课后，有孩子开始敷衍。\n想请大家支个招：**怎样分工既有秩序，又能让每个人轮换体验？** 欢迎投票，也欢迎在评论区说说你的做法。',
        tags: ['科学', '小组合作', '实验教学'],
        likes: ['张丽娟', '陈晓', '李伟'], reacts: { '👍': ['张丽娟', '陈晓'], '💡': [] },
        pollId: 'pl_seed_edu1', views: 42
      },
      {
        id: 'p_seed_media1', board: 'media', author: '张丽娟', at: iso(190),
        title: '用手机也能拍出清楚的课堂微课：我的 5 个笨办法',
        body: '这学期试着把《声音的传播》实验拍成 4 分钟微课，设备只有一部手机和一个 29 元的桌面支架。\n1. 手机横屏，镜头先对白板测一次曝光；\n2. 靠窗自然光 + 白纸反光，不用额外补光灯；\n3. 拍演示时手不要离开画面，避免数字变焦；\n4. 录音时把手机放在离说话人一步远的地方；\n5. 剪辑只做三件事：剪片头、加字幕、压低背景噪音。\n完整视频已经发到光影社区，欢迎一起交流。',
        tags: ['微课', '手机拍摄', '剪辑'],
        likes: ['李伟', '陈晓'], reacts: { '👍': ['李伟'], '🎉': ['陈晓'] }, views: 77
      },
      {
        id: 'p_seed_tech1', board: 'tech', author: '陈晓', at: iso(430),
        title: 'Excel 成绩统计模板：三列公式自动算平均分与及格率',
        body: '每次月考后手动算平均分很费时间。分享一套只靠三列公式就能完成的模板：\n· 平均分：`=AVERAGE(B2:K2)`\n· 总分：`=SUM(B2:K2)`\n· 及格率：`=COUNTIF(B2:B45,">=60")/COUNTA(B2:B45)`\n在「办公中心」里可以直接在线编辑表格，也可以把模板导出成 Excel 文件使用。',
        tags: ['Excel', '成绩统计', '办公效率'],
        likes: ['张丽娟', '李伟'], reacts: { '🔥': ['李伟'], '👍': ['张丽娟'] }, views: 61
      },
      {
        id: 'p_seed_study1', board: 'edu', author: '张丽娟', at: iso(900),
        title: '五年级分数应用题，孩子为什么总卡在「找单位 1」？',
        body: '班里不少同学在分数应用题上失分，读题时找不到单位「1」。\n我整理了一个小方法：先圈出「的」前面的量，再看「比、占、是」后面的量，最后画一条线段图。\n同学们如果有更顺手的办法，欢迎在下面回帖分享；也可以把自己卡住的题目发出来，我们一起拆解。',
        tags: ['数学', '分数应用题', '学习方法'],
        likes: ['陈晓'], reacts: { '🤔': ['李伟'] }, views: 38
      }
    ];
    var cmts = {
      p_seed_edu1: [
        { id: 'c_seed_1', author: '张丽娟', at: iso(40), text: '我们班用的是「轮换 + 抽签」：每节课的实验任务卡抽签决定，同一组一周内必须轮完四个角色。孩子知道下周会换，反而更认真。', parent: '', likes: ['李伟', '陈晓'], reacts: { '👍': ['李伟'] } },
        { id: 'c_seed_2', author: '李伟', at: iso(34), text: '抽签这个好！请问任务卡是纸质的还是贴在实验桌上的？', parent: 'c_seed_1', likes: ['张丽娟'], reacts: {} },
        { id: 'c_seed_3', author: '张丽娟', at: iso(30), text: '塑封后贴在实验桌角，背面写职责，实验前 30 秒读一遍，效果不错。', parent: 'c_seed_2', likes: ['陈晓'], reacts: { '❤️': ['李伟'] } },
        { id: 'c_seed_4', author: '陈晓', at: iso(28), text: '补充一点：记录员可以用老师给的「实验记录单」模板，减少孩子抄写时间，把注意力放在观察上。', parent: 'c_seed_1', likes: [], reacts: {} },
        { id: 'c_seed_5', author: '李伟', at: iso(20), text: '谢谢两位！我下周就试试「任务卡 + 一周轮换」，回头把课堂情况发到这里。', parent: 'c_seed_4', likes: ['张丽娟'], reacts: {} }
      ],
      p_seed_media1: [
        { id: 'c_seed_6', author: '李伟', at: iso(160), text: '第 3 条太真实了，之前总忍不住放大画面，结果画面全糊了。', parent: '', likes: ['张丽娟'], reacts: { '😂': [] } }
      ],
      p_seed_tech1: [
        { id: 'c_seed_7', author: '张丽娟', at: iso(400), text: '平均分那一列很实用，已收藏，谢谢陈老师！', parent: '', likes: ['陈晓'], reacts: { '👍': ['陈晓'] } }
      ]
    };
    var polls = {
      pl_seed_edu1: {
        id: 'pl_seed_edu1', postId: 'p_seed_edu1', q: '小组实验分工，你更支持哪种做法？',
        opts: [{ t: '按角色分工，每周轮换' }, { t: '任务卡抽签，每节课随机' }, { t: '固定组长负责制' }, { t: '其他（评论区补充）' }],
        multi: false, anon: false, closesAt: new Date(now + 5 * 86400000).toISOString(),
        author: '李伟', at: iso(48),
        votes: { '张丽娟': [0], '陈晓': [1] }
      }
    };
    this.posts = {}; this.cmts = {}; this.polls = {};
    posts.forEach(function(p){ Social.posts[p.id] = p; });
    Object.keys(cmts).forEach(function(k){ Social.cmts[k] = cmts[k]; });
    Object.keys(polls).forEach(function(k){ Social.polls[k] = polls[k]; });
  };
  /* 登录就绪后把内存里的示例帖补写到服务器（只做一次） */
  Social.tryPersistSeed = function(){
    if(!isServer() || !this._seeded || this._seedSaved) return;
    var me = (window.Net && Net.me) || null;
    if(!me || !Object.keys(this.posts || {}).length) return;
    this._seedSaved = true;
    this._persistSeed();
  };
  /* 先把示例内容拍成快照再逐条写入：即使中途有刷新/替换内存数据，也不影响后续条目落库 */
  Social._persistSeed = function(){
    var self = this, jobs = [];
    Object.keys(self.posts).forEach(function(id){
      if(id.indexOf('p_seed_') !== 0) return;
      var p = self.posts[id]; if(p && p.id) jobs.push({ k: 'post_' + id, fn: function(){ return self.putPost(p); } });
    });
    Object.keys(self.polls).forEach(function(id){
      var pl = self.polls[id]; if(pl && pl.id && String(id).indexOf('seed') > -1) jobs.push({ k: 'pl_' + id, fn: function(){ return self.putPoll(pl); } });
    });
    Object.keys(self.cmts).forEach(function(pid){
      var arr = self.cmts[pid];
      if(pid.indexOf('p_seed_') !== 0 || !Array.isArray(arr)) return;
      jobs.push({ k: 'cmt_' + pid, fn: function(){ return self.putComments(pid, arr); } });
    });
    /* v32.4：服务器模式只补写真正缺失的种子键，已存在的绝不覆盖，
       避免每次登录重复写库触发广播风暴 / 覆盖教师对示例帖的编辑。 */
    var chain = isServer() ? Net.req('kv?ns=' + NS).then(function(d){
      return (d && d.ok && d.data) || {};
    }).catch(function(){ return null; }) : Promise.resolve(null);
    return chain.then(function(present){
      return jobs.reduce(function(p, job){
        return p.then(function(){
          if(present && Object.prototype.hasOwnProperty.call(present, job.k)) return;
          return job.fn();
        }).catch(function(){});
      }, Promise.resolve());
    });
  };

  /* ---------------- 展示小件 ---------------- */
  function avatar(name, cls){
    return '<span class="sc-ava sc-h' + hue(name) + ' ' + (cls || '') + '" aria-hidden="true">' + esc(String(name || '访').slice(0, 1)) + '</span>';
  }
  function levelChip(name){
    var s = Social.statsFor(name);
    var l = Social.levelFor(s);
    return '<span class="sc-lv lv' + l.cur.lv + '" title="' + esc(l.cur.desc) + '">TL' + l.cur.lv + ' · ' + esc(l.cur.name) + '</span>';
  }
  /* v16.8 治理标识：让读者一眼看出「谁在管理、谁是认证教师、谁是同学」。
     成员目录需登录后才可见（隐私最小化），未登录访客仅对「管理员」显示。 */
  function roleOfName(name){
    var m = (Social.members || []).filter(function(x){ return x && x.name === name; })[0];
    if(m && m.role) return m.role;
    if(name === '管理员') return 'admin';
    return '';
  }
  function roleChip(name){
    var r = roleOfName(name);
    if(!r) return '';
    if(r === 'admin') return '<span class="cm-role adm" title="社区管理员，负责版务与内容治理">' + (window.icon ? icon('shield') : '') + '管理员</span>';
    if(r === 'teacher') return '<span class="cm-role tch" title="已认证的本校教师">' + (window.icon ? icon('check') : '') + '认证教师</span>';
    return '<span class="cm-role stu" title="学生成员">' + (window.icon ? icon('users') : '') + '同学</span>';
  }
  /* v17.0：已实名徽章（区级统一身份认证 / 管理员核验） */
  function realChip(name){
    var u = (Social.users || {})[name];
    if(!u || u.realname !== true) return '';
    return '<span class="cm-role real" title="已实名：' + esc(u.realnameBy || '区级统一身份认证') + '">' + (window.icon ? icon('check') : '') + '已实名</span>';
  }
  /* v17.0：写一条治理审计日志（仅管理员动作调用；服务端同样限制仅管理员可写、只增不改） */
  function logGov(act, actLabel, opts){
    opts = opts || {};
    if(!isAdmin() || typeof window.GovAudit !== 'function') return Promise.resolve(null);
    return window.GovAudit(act, actLabel, opts);
  }
  function hhmm(){
    var d = new Date(), p = function(n){ return n < 10 ? '0' + n : '' + n; };
    return p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function boardMods(board){
    if(board && BOARD_MODS[bkey(board)]) return BOARD_MODS[bkey(board)].slice();
    if(board) return BOARD_MODS[bkey(board)] ? BOARD_MODS[bkey(board)].slice() : ['管理员'];
    var seen = [], out = [];
    Object.keys(BOARD_MODS).forEach(function(k){
      BOARD_MODS[k].forEach(function(n){ if(seen.indexOf(n) < 0){ seen.push(n); out.push(n); } });
    });
    return out.length ? out : ['管理员'];
  }
  function modChip(board, name){
    var b = bkey(board || '');
    var arr = BOARD_MODS[b] || [];
    if(arr.indexOf(name) < 0) return '';
    return '<span class="cm-role mod" title="' + esc(BOARDS[b].name) + ' 版主，负责本版版务">' + (window.icon ? icon('pin') : '') + '版主</span>';
  }
  function subFlag(p){
    if(bkey(p && p.board) !== 'tech') return '';
    return '<span class="cm-subflag" title="电脑技术 · 二级分类">' + esc(techSubName(techSubOf(p))) + '</span>';
  }
  function legacyFlag(p){
    return (p && p.origin === 'legacy') ? '<span class="cm-flag legacy" title="v16.9 从旧版帖文库一次性迁入，原帖已归档">旧版归档</span>' : '';
  }
  function badgeChip(b, big){
    return '<span class="sc-badge ' + (big ? 'big' : '') + '" title="' + esc(b.desc) + '">'
      + (window.icon ? icon(b.icon) : '') + '<span>' + esc(b.name) + '</span></span>';
  }
  function reactBar(targetType, targetId, reacts, myName){
    var out = ['<div class="cm-reacts" data-rt="' + targetType + '" data-rid="' + esc(targetId) + '">'];
    REACTS.forEach(function(r){
      var arr = (reacts || {})[r.k] || [];
      var on = arr.indexOf(myName) > -1;
      out.push('<button type="button" class="cm-react' + (on ? ' on' : '') + '" data-act="' + (targetType === 'post' ? 'cm-react' : 'cm-creact') + '" data-id="' + esc(targetId) + '" data-k="' + r.k + '" title="' + r.l + '" aria-pressed="' + (on ? 'true' : 'false') + '">'
        + r.k + (arr.length ? '<i>' + arr.length + '</i>' : '') + '</button>');
    });
    out.push('</div>');
    return out.join('');
  }
  function boardChip(b){
    var bd = BOARDS[bkey(b)] || BOARDS.edu;
    return '<span class="cm-bchip tone-' + bd.tone + '">' + (window.icon ? icon(bd.icon) : '') + esc(bd.name) + '</span>';
  }
  function postUrl(id){
    return location.origin + location.pathname + '#/community?post=' + encodeURIComponent(id);
  }
  function findPost(id){ return Social.posts[id]; }

  /* ==========================================================
     社区页面状态
     ========================================================== */
  var C = {
    board: 'all', tag: '', sort: 'active', replySort: 'asc', since: '', sinceDays: '', q: '', page: 1, techSub: 'all',
    openId: null, reply: null, collapse: {},
    pollPick: {}, pollDraft: {},
    form: null, editing: null, _afterEdit: null, _deep: ''
  };
  window.CM = C;

  function visiblePosts(){
    var q = String(C.q || '').trim().toLowerCase();
    var list = Object.keys(Social.posts).map(function(id){ return Social.posts[id]; }).filter(function(p){
      if(!p || p.deleted) return true; /* 已删除帖只在管理员视图出现，这里后面过滤 */
      return true;
    }).filter(function(p){
      if(!p || p.deleted) return false;
      /* v24.0：待审 / 退回 / 下架 / 归档内容：仅管理员、学校管理员与作者本人可见（服务端同样过滤） */
      var _st = String(p.status || 'approved');
      if(_st !== 'approved' && _st !== ''){
        var _mm = (window.Net && Net.mode === 'server' && Net.me && ['admin', 'schooladmin'].indexOf(Net.me.role) >= 0);
        var _mn = (window.Net && Net.me && Net.me.name) || '';
        if(!_mm && p.author !== _mn) return false;
      }
      if(Social.isBlocked(p.author)) return false;
      if(C.board !== 'all' && bkey(p.board) !== C.board && !q) return false;
      if(C.board === 'tech' && !q && C.techSub && C.techSub !== 'all' && techSubOf(p) !== C.techSub) return false;
      if(C.tag && (p.tags || []).indexOf(C.tag) < 0) return false;
      if(C.since){
        var act0 = postActivity(p);
        if(String(act0.lastAt || p.at || '').slice(0, 10) < C.since) return false;
      }
      if(C.sort === 'essence' && !p.essence) return false;
      if(C.sort === 'poll' && !p.pollId) return false;
      var hasBest = !!(Social.bests[p.id] && Social.bests[p.id].cid);
      if(C.sort === 'solved' && !hasBest) return false;
      if(C.sort === 'unsolved' && hasBest) return false;
      if(C.akind && C.akind !== 'all' && window.FA && FA.kindsOf(p).indexOf(C.akind) < 0) return false;
      if(q){
        var hay = (p.title + ' ' + p.body + ' ' + (p.tags || []).join(' ') + ' ' + (p.author || '') + ' ' + ((p.attach && p.attach.ocrText) || '') + ' ' + (window.FA ? FA.searchText(p) : '')).toLowerCase();
        if(hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    function hot(p){
      var st = postStats(p);
      return st.likes * 2 + st.reacts + st.replies * 3 + (p.essence ? 2 : 0);
    }
    list.sort(function(a, b){
      if(!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      if(C.sort === 'hot') return hot(b) - hot(a) || String(postActivity(b).lastAt || '').localeCompare(String(postActivity(a).lastAt || ''));
      if(C.sort === 'new') return String(b.at || '').localeCompare(String(a.at || ''));
      /* v32.0 修订 313：默认「最新回复优先」——有回复的话题按最后回复时间顶到前面 */
      return String(postActivity(b).lastAt || b.at || '').localeCompare(String(postActivity(a).lastAt || a.at || ''))
        || String(b.at || '').localeCompare(String(a.at || ''));
    });
    return list;
  }
  function postStats(p){
    var likes = (p.likes || []).length, reacts = 0;
    Object.keys(p.reacts || {}).forEach(function(k){ reacts += (p.reacts[k] || []).length; });
    var replies = (Social.cmts[p.id] || []).filter(function(c){ return c && !c.deleted; }).length;
    return { likes: likes, reacts: reacts, replies: replies };
  }
  /* 话题最后活动时间：取最后一条未删回复的时间 / 作者 / 摘要，无回复则回落发布时间 */
  function postActivity(p){
    var arr = (Social.cmts[p.id] || []).filter(function(c){ return c && !c.deleted; });
    var last = null;
    for(var i = 0; i < arr.length; i++){
      if(!last || String(arr[i].at || '') >= String(last.at || '')) last = arr[i];
    }
    return {
      lastAt: last ? String(last.at || '') : String(p.at || ''),
      lastBy: last ? String(last.author || '') : String(p.author || ''),
      lastText: last ? String(last.text || '').replace(/\s+/g, ' ').slice(0, 60) : '',
      replies: arr.length
    };
  }
  function pageCount(n){ return Math.max(1, Math.ceil(n / PAGE)); }

  function postCardHtml(p, i, me){
    var bd = BOARDS[bkey(p.board)] || BOARDS.edu;
    var st = postStats(p);
    var act = postActivity(p);
    var rd = (window.Net && Net.me && Social.userProfile(Net.me.name).ntfReadAt) || '';
    var isNew = st.replies > 0 && (!rd || act.lastAt > rd);
    var excerpt = String(p.body || '').replace(/\s+/g, ' ').slice(0, 110);
    var tags = (p.tags || []).map(function(t){
      return '<button type="button" class="cm-tag" data-act="cm-tag" data-t="' + esc(t) + '">#' + esc(tagLabel(t)) + '</button>';
    }).join('');
    var poll = p.pollId && Social.polls[p.pollId]
      ? '<span class="cm-flag poll">' + (window.icon ? icon('chart') : '') + '投票 · ' + Object.keys(Social.polls[p.pollId].votes || {}).length + ' 人参与</span>' : '';
    var best = Social.bestOf(p.id);
    return '<article class="cm-post sc-enter" style="--i:' + (i || 0) + '" data-act="cm-open" data-id="' + esc(p.id) + '" tabindex="0" role="button" aria-label="打开话题 ' + esc(p.title) + '">'
      + '<div class="cm-post-ava">' + avatar(p.author) + '<span class="cm-post-ava-l">' + levelChip(p.author).replace(/<[^>]+>/g, '') + '</span></div>'
      + '<div class="cm-post-main">'
      +   '<div class="cm-post-flags">'
      +     '<span class="cm-bchip tone-' + bd.tone + '">' + (window.icon ? icon(bd.icon) : '') + esc(bd.name) + '</span>'
      +     subFlag(p)
      +     legacyFlag(p)
      +     (p.pinned ? '<span class="cm-flag pin">置顶</span>' : '')
      +     (p.essence ? '<span class="cm-flag ess">' + (window.icon ? icon('star') : '') + '精华</span>' : '')
      +     (isNew ? '<span class="cm-flag newrep">新回复</span>' : '')
      +     (p.status === 'pending' ? '<span class="cm-flag pend">待审核</span>' : '')
      +     (p.status === 'rejected' ? '<span class="cm-flag rej" title="' + esc(p.modReason || '') + '">已退回' + (p.modReason ? '：' + esc(String(p.modReason).slice(0, 16)) : '') + '</span>' : '')
      +     ((p.status === 'taken_down' || p.status === 'archived') ? '<span class="cm-flag rej">已下架</span>' : '')
      +     poll
      +     (window.FA && FA.countOf(p) ? '<span class="cm-flag fa-att" title="附件 ' + FA.countOf(p) + ' 个">' + (window.icon ? icon('folder') : '') + '附件 ' + FA.countOf(p) + '</span>' : '')
      +     (best ? '<span class="cm-flag best">' + (window.icon ? icon('check') : '') + '已解决</span>' : '')
      +   '</div>'
      +   '<h3 class="cm-post-t">' + hl(p.title, C.q) + '</h3>'
      +   '<p class="cm-post-ex">' + hl(excerpt, C.q) + (String(p.body || '').length > 110 ? '…' : '') + '</p>'
      +   '<div class="cm-post-meta">'
      +     '<button type="button" class="cm-author" data-act="sm-user" data-u="' + esc(p.author) + '">' + esc(p.author) + '</button>'
      +     modChip(p.board, p.author)
      +     roleChip(p.author) + realChip(p.author)
      +     levelChip(p.author)
      +     '<span class="cm-dot">·</span><time title="' + esc(String(p.at || '').replace('T', ' ').slice(0, 16)) + '">' + ago(p.at) + '</time>'
      +     (tags ? '<span class="cm-tags">' + tags + '</span>' : '')
      +     ((p.author === me || isAdmin()) ? '<span class="cm-card-ops"><button type="button" class="cm-op-btn" data-act="cm-edit" data-id="' + esc(p.id) + '">编辑</button><button type="button" class="cm-op-btn danger" data-act="cm-del" data-id="' + esc(p.id) + '">删除</button></span>' : '')
      +   '</div>'
      +   '<div class="cm-post-last" title="最后回复时间 ' + esc(String(act.lastAt || '').replace('T', ' ').slice(0, 16)) + '">'
      +     (st.replies
      ? ('<span class="cm-last-dot" aria-hidden="true"></span>最后回复 <b>' + esc(act.lastBy) + '</b> · <time>' + ago(act.lastAt) + '</time>'
        + (act.lastText ? '<span class="cm-last-ex">：' + esc(act.lastText) + '</span>' : ''))
      : ('<span class="cm-last-none">暂无回复 · 发布 ' + ago(p.at) + '</span>'))
      +   '</div>'
      + '</div>'
      + '<div class="cm-post-side" aria-hidden="true">'
      +   '<div class="cm-reply-n"><b>' + st.replies + '</b><span>回复</span></div>'
      +   '<div class="cm-like-n">' + (window.icon ? icon('heart') : '') + '<span>' + (st.likes + st.reacts) + '</span></div>'
      + '</div>'
      + '</article>';
  }

  function sidePanelHtml(me){
    var tagCount = {};
    Object.keys(Social.posts).forEach(function(id){
      var p = Social.posts[id];
      if(!p || p.deleted) return;
      (p.tags || []).forEach(function(t){ tagCount[t] = (tagCount[t] || 0) + 1; });
    });
    var tags = Object.keys(tagCount).sort(function(a, b){ return tagCount[b] - tagCount[a]; }).slice(0, 12);
    var boardCount = function(b){
      return Object.keys(Social.posts).filter(function(id){
        var p = Social.posts[id]; return p && !p.deleted && (b === 'all' || p.board === b);
      }).length;
    };
    var commentTotal = 0;
    Object.keys(Social.cmts).forEach(function(pid){
      commentTotal += (Social.cmts[pid] || []).filter(function(c){ return c && !c.deleted; }).length;
    });
    var hotList = Object.keys(Social.posts).map(function(id){ return Social.posts[id]; })
      .filter(function(p){ return p && !p.deleted; }).map(function(p){
        var st = postStats(p);
        return { p: p, h: (p.views || 0) * 0.2 + st.likes * 2 + st.reacts + st.replies * 4 + (p.essence ? 5 : 0) };
      }).sort(function(a, b){ return b.h - a.h; }).slice(0, 5);
    var sharecode = '';
    try{ sharecode = new URLSearchParams(location.search).get('sharecode') || ''; }catch(e){}
    var feedHref = 'feed.xml' + (sharecode ? '?sharecode=' + encodeURIComponent(sharecode) : '');
    var online = (window.Realtime && Realtime.presence) ? Realtime.presence() : [];
    var meProf = me ? Social.userProfile(me) : {};
    var ck = meProf.checkin || { last: '', days: 0, streak: 0 };
    var checkedToday = ck.last === ymd(new Date());
    var checkinCard = '<div class="cm-side-card cm-checkin' + (checkedToday ? ' done' : '') + '">'
      + '<h4>' + (window.icon ? icon('cal') : '') + '每日签到</h4>'
      + (me
        ? '<div class="cm-ck-row"><div><b>' + (checkedToday ? '今日已签到' : '今天还没签到') + '</b><span>'
          + (ck.last ? '累计 ' + (ck.days || 0) + ' 天 · 连续 ' + (ck.streak || 0) + ' 天' : '每天来打个卡，签到不刷分，坚持有徽章') + '</span></div>'
          + '<button type="button" class="btn xs ' + (checkedToday ? 'ghost' : 'primary') + '" data-act="cm-checkin"' + (checkedToday ? ' disabled' : '') + '>' + (checkedToday ? '已签到' : '签到') + '</button></div>'
        : '<p class="cm-side-empty">登录后每天来打个卡，和同学一起坚持阅读与分享。</p>')
      + '</div>';
    var gov = '';
    if(isAdmin()){
      var openRp = Object.keys(Social.reports || {}).map(function(k){ return Social.reports[k]; })
        .filter(function(r){ return r && (r.status || 'open') === 'open'; }).length;
      var delCnt = Object.keys(Social.posts).filter(function(id){ return Social.posts[id] && Social.posts[id].deleted; }).length;
      Object.keys(Social.cmts).forEach(function(pid){
        (Social.cmts[pid] || []).forEach(function(c){ if(c && c.deleted) delCnt++; });
      });
      gov = '<div class="cm-side-card cm-govern">'
        + '<h4>' + (window.icon ? icon('shield') : '') + '社区治理 <small>管理员</small></h4>'
        + '<div class="cm-govern-btns">'
        +   '<button type="button" class="cm-gov-btn" data-act="route" data-route="modqueue">' + (window.icon ? icon('check') : '') + '审核队列 · 申诉' + (openRp ? ' <i>' + openRp + '</i>' : '') + '</button>'
        +   '<button type="button" class="cm-gov-btn" data-act="cm-modq">' + (window.icon ? icon('shield') : '') + '快速处理举报</button>'
        +   '<button type="button" class="cm-gov-btn" data-act="cm-recycle">' + (window.icon ? icon('loop') : '') + '回收站' + (delCnt ? ' <i>' + delCnt + '</i>' : '') + '</button>'
        +   '<button type="button" class="cm-gov-btn" data-act="cm-health">' + (window.icon ? icon('chart') : '') + '数据体检</button>'
        +   '<button type="button" class="cm-gov-btn" data-act="cm-backup">' + (window.icon ? icon('doc') : '') + '导出备份</button>'
        + '</div></div>';
    }
    return '<aside class="cm-side">'
      + '<div class="cm-side-card cm-conv">'
      +   '<h4>' + (window.icon ? icon('shield') : '') + 'nhj 社区公约</h4>'
      +   '<ul><li>尊重每一位同学与老师，先说事实再表达观点</li><li>不发布个人隐私、联系方式与未经核实的消息</li><li>引用他人成果请注明来源，影音资源标注出处</li><li>遇到不适内容请点「举报」，管理员会尽快处理</li></ul>'
      +   '<button type="button" class="cm-link" data-act="route" data-route="agreement">查看《服务与安全协议》 →</button>'
      + '</div>'
      + checkinCard
      + '<div class="cm-side-card">'
      +   '<h4>' + (window.icon ? icon('grid') : '') + '社区看板</h4>'
      +   '<div class="cm-side-stats">'
      +     '<div><b>' + boardCount('all') + '</b><span>话题</span></div>'
      +     '<div><b>' + commentTotal + '</b><span>讨论</span></div>'
      +     '<div><b>' + Math.max(online.length, 1) + '</b><span>在线</span></div>'
      +   '</div>'
      + '</div>'
      + '<div class="cm-side-card cm-hot-card">'
      +   '<h4>' + (window.icon ? icon('chart') : '') + '热门话题</h4>'
      +   (hotList.length
            ? '<div class="cm-hot-list">' + hotList.map(function(it, i){ return '<button type="button" class="cm-hot-item" data-act="cm-open" data-id="' + esc(it.p.id) + '"><i>' + (i + 1) + '</i><span>' + esc(String(it.p.title || '未命名话题').slice(0, 24)) + '</span></button>'; }).join('') + '</div>'
            : '<p class="cm-side-empty">还没有话题，来发第一篇吧</p>')
      +   '<a class="cm-feed-link" href="' + esc(feedHref) + '" target="_blank" rel="noopener">' + (window.icon ? icon('cloud') : '') + 'RSS / Atom 订阅</a>'
      + '</div>'
      + '<div class="cm-side-card">'
      +   '<h4>' + (window.icon ? icon('star') : '') + '热门标签</h4>'
      +   '<div class="cm-side-tags">'
      +     (tags.length ? tags.map(function(t){ return '<button type="button" class="cm-tag' + (C.tag === t ? ' on' : '') + '" data-act="cm-tag" data-t="' + esc(t) + '">#' + esc(tagLabel(t)) + '<i>' + tagCount[t] + '</i></button>'; }).join('')
                  : '<span class="cm-side-empty">发帖时加上标签，方便同学按兴趣查找</span>')
      +   '</div>'
      + '</div>'
      + '<div class="cm-side-card cm-modcard">'
      +   '<h4>' + (window.icon ? icon('shield') : '') + '版主名单</h4>'
      +   '<div class="cm-modlist">'
      +     BOARD_TABS.filter(function(b){ return b !== 'all'; }).map(function(b){
              var bd = BOARDS[b];
              return '<button type="button" class="cm-modrow" data-act="cm-board" data-b="' + b + '"><span class="cm-bchip tone-' + bd.tone + '">' + esc(bd.name) + '</span><span>' + esc(boardMods(b).join('、')) + '</span></button>';
            }).join('')
      +   '</div>'
      +   '<p class="cm-side-empty">版主负责本版置顶、加精与日常答疑；遇到问题可点用户名发私信。</p>'
      + '</div>'
      + gov
      + '<div class="cm-side-card cm-tip">'
      +   '<h4>' + (window.icon ? icon('bulb') : '') + '怎么发一个好话题？</h4>'
      +   '<p>标题写清「问题 + 场景」，正文补上背景、你试过的办法和希望得到的帮助；需要大家决策时，顺手发起一个投票。</p>'
      + '</div>'
      + '</aside>';
  }

  function toolbarHtml(){
    var boards = BOARD_TABS;
    var counts = {};
    Object.keys(Social.posts).forEach(function(id){
      var p = Social.posts[id];
      if(!p || p.deleted) return;
      var bk = bkey(p.board);
      counts[bk] = (counts[bk] || 0) + 1;
    });
    var total = Object.keys(Social.posts).filter(function(id){ var p = Social.posts[id]; return p && !p.deleted; }).length;
    var tabs = boards.map(function(b){
      var bd = BOARDS[b];
      var n = b === 'all' ? total : (counts[b] || 0);
      return '<button type="button" class="cm-btab tone-' + bd.tone + (C.board === b ? ' on' : '') + '" data-act="cm-board" data-b="' + b + '" aria-pressed="' + (C.board === b ? 'true' : 'false') + '">'
        + (window.icon ? icon(bd.icon) : '') + '<span>' + esc(bd.name) + '</span><i>' + n + '</i></button>';
    }).join('');
    var subnav = '';
    if(C.board === 'tech'){
      var subCounts = {};
      Object.keys(Social.posts).forEach(function(id){
        var p = Social.posts[id]; if(!p || p.deleted || bkey(p.board) !== 'tech') return;
        var k = techSubOf(p); subCounts[k] = (subCounts[k] || 0) + 1;
      });
      var subTotal = (subCounts.code || 0) + (subCounts.net || 0) + (subCounts.office || 0) + (subCounts.ai || 0);
      var curSub = TECH_SUBS.filter(function(s){ return s.k === C.techSub; })[0] || TECH_SUBS[0];
      subnav = '<div class="cm-subnav" role="tablist" aria-label="电脑技术二级分类">'
        + '<span class="cm-subnav-lab">' + (window.icon ? icon('grid') : '') + '二级分类</span>'
        + TECH_SUBS.map(function(s){
            var n = s.k === 'all' ? subTotal : (subCounts[s.k] || 0);
            return '<button type="button" role="tab" aria-selected="' + (C.techSub === s.k ? 'true' : 'false') + '" class="cm-subtab' + (C.techSub === s.k ? ' on' : '') + '" data-act="cm-techsub" data-s="' + s.k + '">'
              + (window.icon ? icon(s.icon) : '') + esc(s.name) + '<i>' + n + '</i></button>';
          }).join('')
        + '<span class="cm-subdesc">' + esc(curSub.desc || '') + '</span>'
        + '</div>';
    }
    var boardbar = '';
    if(C.board !== 'all'){
      var bmods = boardMods(C.board);
      boardbar = '<div class="cm-boardbar">'
        + '<span class="cm-boardbar-m">' + (window.icon ? icon('shield') : '') + '本版版主：<b>' + esc(bmods.join('、')) + '</b></span>'
        + '<span class="cm-boardbar-d">' + esc(BOARDS[C.board].desc || '') + '</span>'
        + '<button type="button" class="cm-boardbar-l" data-act="cm-modlist" data-b="' + esc(C.board) + '">版主职责</button>'
        + '</div>';
    }
    return '<div class="cm-tabs" role="tablist" aria-label="社区板块">' + tabs + '</div>'
      + subnav
      + boardbar
      + '<div class="cm-tools">'
      +   '<div class="cm-search-wrap">' + (window.icon ? icon('search') : '')
      +     '<input id="cm-q" type="search" placeholder="搜索话题、标签或作者…" value="' + esc(C.q) + '" aria-label="搜索话题">'
      +   '</div>'
      +   '<select id="cm-sort" class="cm-sort" aria-label="排序方式">'
      +     '<option value="active"' + (C.sort === 'active' ? ' selected' : '') + '>最新回复（默认）</option>'
      +     '<option value="new"' + (C.sort === 'new' ? ' selected' : '') + '>最新发布</option>'
      +     '<option value="hot"' + (C.sort === 'hot' ? ' selected' : '') + '>按热度</option>'
      +     '<option value="essence"' + (C.sort === 'essence' ? ' selected' : '') + '>只看精华</option>'
      +     '<option value="poll"' + (C.sort === 'poll' ? ' selected' : '') + '>只看投票</option>'
      +     '<option value="solved"' + (C.sort === 'solved' ? ' selected' : '') + '>只看已解决</option>'
      +     '<option value="unsolved"' + (C.sort === 'unsolved' ? ' selected' : '') + '>只看待解决</option>'
      +   '</select>'
      +   '<select id="cm-since" class="cm-sort" aria-label="按时间筛选">'
      +     [['', '全部时间'], ['7', '近 7 天'], ['30', '近 30 天'], ['90', '近 90 天']].map(function(x){
        return '<option value="' + x[0] + '"' + (String(C.sinceDays || '') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>';
      }).join('')
      +   '</select>'
      +   '<div class="cm-view">'
      +     '<button type="button" class="cm-cta" data-act="cm-new">' + (window.icon ? icon('plus') : '') + '发起话题</button>'
      +   '</div>'
      + '</div>'
      + '<div class="cm-afilter" role="group" aria-label="按附件类型筛选">'
      +   '<span class="cm-afilter-l">' + (window.icon ? icon('folder') : '') + '按附件看</span>'
      +   [['all', '全部'], ['image', '图片'], ['audio', '音频'], ['video', '视频'], ['doc', '文档']].map(function(x){
            return '<button type="button" class="cm-afbtn' + ((C.akind || 'all') === x[0] ? ' on' : '') + '" data-act="cm-akind" data-k="' + x[0] + '" aria-pressed="' + ((C.akind || 'all') === x[0] ? 'true' : 'false') + '">' + x[1] + '</button>';
          }).join('')
      + '</div>';
  }

  function listHtml(){
    var all = visiblePosts();
    var pages = pageCount(all.length);
    if(C.page > pages) C.page = pages;
    var shown = all.slice((C.page - 1) * PAGE, C.page * PAGE);
    var me = meName();
    var q = String(C.q || '').trim();
    var intro = '<div class="cm-list-head"><div><b>' + (q ? '搜索「' + esc(q) + '」' : (C.board === 'all' ? '全部话题' : BOARDS[C.board].name)) + '</b>'
      + '<span class="cm-list-sub">' + (q ? '在全部板块的话题标题、正文、标签与作者中查找' : (C.board === 'all' ? '校园里的每一次真诚分享' : BOARDS[C.board].desc)) + '</span></div>'
      + '<div class="cm-list-meta">' + (all.length ? '共 ' + all.length + ' 个话题 · 第 ' + C.page + ' / ' + pages + ' 页' : '')
      +   ' · 版主 ' + esc(boardMods(C.board === 'all' ? '' : C.board).join('、')) + '</div></div>';
    if(!all.length){
      return intro + '<div class="card cm-empty"><div class="cm-empty-ico">' + (window.icon ? icon('msg') : '') + '</div>'
        + '<b>' + (q ? '没有找到包含「' + esc(q) + '」的话题' : '这个板块还没有话题') + '</b>'
        + '<p>' + (q ? '换个关键词，或清除筛选看看全部讨论' : '来写下第一篇吧，你的经验可能正是同事需要的') + '</p>'
        + '<div class="cm-empty-acts">' + (q || C.tag ? '<button type="button" class="btn sm" data-act="cm-clear">清除筛选</button>' : '')
        + '<button type="button" class="btn sm primary" data-act="cm-new">发起话题</button></div></div>';
    }
    var cards = shown.map(function(p, i){ return postCardHtml(p, i, me); }).join('');
    var pager = '<div class="cm-pages" aria-label="分页">'
      + '<button type="button" class="cm-pg" data-act="cm-page" data-p="prev"' + (C.page <= 1 ? ' disabled' : '') + '>上一页</button>';
    for(var n = 1; n <= pages; n++){
      if(pages > 7 && n > 2 && n < pages - 1 && Math.abs(n - C.page) > 1){
        if(n === 3 || n === pages - 2) pager += '<span class="cm-pg-gap">…</span>';
        continue;
      }
      pager += '<button type="button" class="cm-pg' + (n === C.page ? ' on' : '') + '" data-act="cm-page" data-p="' + n + '"' + (n === C.page ? ' aria-current="page"' : '') + '>' + n + '</button>';
    }
    pager += '<button type="button" class="cm-pg" data-act="cm-page" data-p="next"' + (C.page >= pages ? ' disabled' : '') + '>下一页</button></div>';
    return intro + '<div class="cm-list" id="cm-list">' + cards + '</div>' + pager;
  }
  function refreshList(){
    var box = document.getElementById('cm-listbox');
    if(box) box.innerHTML = listHtml();
  }

  function renderCommunity(wbMode){
    var me = meName();
    if(!Social.loaded){
      Social.load().then(function(){ if(App.route === 'community' || App.route === 'wbcommunity') App.render(); });
      return '<div class="page-head"><div><h1 class="page-title">' + (wbMode ? 'WorkBuddy 社区' : 'nhj') + '</h1>'
        + '<div class="page-sub">正在加载社区内容…</div></div></div>'
        + '<div class="cm-skel"><div class="cm-skel-hero"></div><div class="cm-skel-row"></div><div class="cm-skel-row"></div><div class="cm-skel-row"></div></div>';
    }
    /* 示例帖只有登录用户才写入服务器；页面启动时登录态可能稍晚就绪，这里补一次检查 */
    if(Social.tryPersistSeed) Social.tryPersistSeed();
    if(wbMode && C.board !== 'wb'){ C.board = 'wb'; C.page = 1; }
    if(!wbMode && C.board === 'wb'){ C.board = 'all'; C.page = 1; } /* 从 WorkBuddy 社区切回时恢复全部话题 */
    /* 从「技术分享」等页面按标签跳转过来：带着检索词进入全部板块 */
    if(!wbMode && window.__cmPendingTag){
      C.q = String(window.__cmPendingTag); C.tag = ''; C.board = 'all'; C.page = 1;
      window.__cmPendingTag = '';
    }
    /* 深链接： #/community?post=xxx 直接打开话题（v13：数据未就绪时重试，避免刷新后打不开） */
    var m = /(?:^|&)post=([^&]+)/.exec(S.query || '');
    if(m){
      var dp = decodeURIComponent(m[1]);
      if(dp !== C._deep || (!C.openId && !C._deepPending)){
        C._deep = dp;
        (function retryOpen(tries){
          if(!Social.posts[dp]){
            if(tries < 25){ C._deepPending = true; setTimeout(function(){ retryOpen(tries + 1); }, 120); }
            return;
          }
          C._deepPending = false;
          if(C.openId !== dp) Actions['cm-open']({ id: dp });
          /* v32.0 修订 313：支持 #/community?post=ID&cmt=CID 直达具体楼层 */
          var cm = /(?:^|&)cmt=([^&]+)/.exec(S.query || '');
          if(cm){
            var cid = decodeURIComponent(cm[1]);
            setTimeout(function(){
              var node = document.getElementById('cmc-' + cid);
              if(node && node.scrollIntoView) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 180);
          }
        })(0);
      }
    }
    /* 深链接： #/community?board=tech&sub=code 直达板块 / 电脑技术二级分类（同一链接只生效一次，不干扰页内切换） */
    var qsv = String(S.query || '');
    if(!wbMode && qsv !== C._linkQuery){
      C._linkQuery = qsv;
      var pq = parseQuery();
      if(pq.board && BOARDS[pq.board] && pq.board !== 'wb'){ C.board = pq.board; C.page = 1; C.techSub = 'all'; }
      if(C.board === 'tech' && pq.sub && (pq.sub === 'all' || TECH_SUBS.some(function(s){ return s.k === pq.sub; }))){ C.techSub = pq.sub; }
    }
    var all = visiblePosts();
    var pages = pageCount(all.length);
    var total = Object.keys(Social.posts).filter(function(id){ var p = Social.posts[id]; return p && !p.deleted; }).length;
    var commentTotal = 0;
    Object.keys(Social.cmts).forEach(function(pid){ commentTotal += (Social.cmts[pid] || []).filter(function(c){ return c && !c.deleted; }).length; });
    var authors = {};
    Object.keys(Social.posts).forEach(function(id){ var p = Social.posts[id]; if(p && !p.deleted && p.author) authors[p.author] = 1; });
    Object.keys(Social.cmts).forEach(function(pid){ (Social.cmts[pid] || []).forEach(function(c){ if(c && !c.deleted && c.author) authors[c.author] = 1; }); });
    if(me) authors[me] = 1;
    var unread = isServer() && Net.me ? Social.unreadTotalDm(me) : 0;
    var ntf = (isServer() && Net.me) ? Social.notifications(me) : [];
    var ntfUnread = ntf.filter(function(x){ return x.unread; }).length;
    var online = (window.Realtime && Realtime.presence) ? Realtime.presence() : [];
    var heroTitle = wbMode ? 'WorkBuddy 社区 · 把 AI 用进每一堂课' : 'nhj · 让每一次分享都被看见';
    var heroSub = wbMode
      ? '这里是燕丹学校教师的 AI 实践场：分享一个提示词、一份 AI 备课案例、一次办公提效尝试，也欢迎提出你遇到的问题。'
      : '燕丹学校师生的教育论坛与分享社区 —— 教研有回响，影音有知音，技术有同好，学习有伙伴。';
    var hero = '<section class="cm-hero' + (wbMode ? ' cm-hero-wb' : '') + '">'
      + '<div class="cm-hero-deco" aria-hidden="true"><i></i><i></i><i></i></div>'
      + '<div class="cm-hero-main">'
      +   '<div class="cm-hero-kicker">' + (window.icon ? icon('star') : '') + (wbMode ? 'WORKBUDDY COMMUNITY · 教师 AI 实践社区' : 'YANDAN CAMPUS FORUM · 师生共学社区') + '</div>'
      +   '<h1>' + heroTitle + '</h1>'
      +   '<p>' + heroSub + '</p>'
      +   '<div class="cm-hero-acts">'
      +     '<button type="button" class="btn primary" data-act="cm-new">' + (window.icon ? icon('plus') : '') + '发起话题</button>'
      +     '<button type="button" class="btn ghost cm-ntf-btn" data-act="cm-ntf">' + (window.icon ? icon('bell') : '') + '互动提醒' + (ntfUnread ? ' <i class="cm-unread">' + ntfUnread + '</i>' : '') + '</button>'
      +     '<button type="button" class="btn ghost" data-act="route" data-route="profile">' + (window.icon ? icon('award') : '') + '我的成长</button>'
      +     '<button type="button" class="btn ghost" data-act="route" data-route="messages">' + (window.icon ? icon('msg') : '') + '私信' + (unread ? ' <i class="cm-unread">' + unread + '</i>' : '') + '</button>'
      +     (wbMode ? '<button type="button" class="btn ghost" data-act="route" data-route="workbuddy">' + (window.icon ? icon('bulb') : '') + '能力与提示词专区</button>' : '')
      +   '</div>'
      + '</div>'
      + '<div class="cm-hero-side">'
      +   '<div class="cm-hero-stats">'
      +     '<div><b>' + total + '</b><span>话题</span></div>'
      +     '<div><b>' + commentTotal + '</b><span>讨论</span></div>'
      +     '<div><b>' + Object.keys(authors).length + '</b><span>参与者</span></div>'
      +   '</div>'
      +   '<div class="cm-hero-note">' + (window.icon ? icon('clock') : '') + '数据实时取自校园服务器 · ' + hhmm() + ' 更新 · 仅统计公开话题</div>'
      +   '<div class="cm-online-strip">'
      +     '<div class="cm-online-avs">' + online.slice(0, 5).map(function(u){ return avatar(u.name, 'sm'); }).join('')
      +       (online.length ? '' : '<span class="cm-online-none">实时通道待连接</span>') + '</div>'
      +     '<span class="cm-online-txt">' + (online.length ? online.length + ' 位同事在线' : '守护每一份分享') + '</span>'
      +   '</div>'
      + '</div>'
      + '</section>';

    var head = '<div class="page-head cm-head">'
      + '<div><h1 class="page-title">' + (wbMode ? 'WorkBuddy 社区' : 'nhj') + '</h1>'
      + '<div class="page-sub">' + (wbMode ? 'AI 教学实践与提示词分享 · 与「WorkBuddy 专区」能力手册配合使用' : '教育教研 · 影音分享 · 电脑技术 · 学习互助 · 一个安静、友善、有回响的校园论坛') + '</div></div>'
      + '<div class="head-acts">'
      +   (wbMode ? '' : '<button type="button" class="btn sm ghost" data-act="route" data-route="mediahub">' + (window.icon ? icon('video') : '') + '去光影社区</button>')
      +   '<button type="button" class="btn sm ghost" data-act="cm-rules">社区公约</button>'
      + '</div></div>';

    var layout = '<div class="cm-layout"><div class="cm-main">'
      + '<div class="cm-toolbar-wrap">' + (wbMode ? '' : toolbarHtml()) + (wbMode ? '<div class="cm-wb-tip">' + (window.icon ? icon('bulb') : '') + '正在浏览 WorkBuddy 社区 · <button type="button" class="cm-link" data-act="cm-board" data-b="all">查看 nhj 全部话题</button></div>' : '') + '</div>'
      + '<div id="cm-listbox">' + listHtml() + '</div>'
      + '</div>' + sidePanelHtml(me) + '</div>';

    return head + hero + layout;
  }
  Views.community = function(){ return renderCommunity(false); };
  Views.wbcommunity = function(){ return renderCommunity(true); };

  /* ==========================================================
     话题详情（含投票、表情回应、楼中楼评论）
     ========================================================== */
  function pollHtml(post){
    var pl = Social.polls[post.pollId];
    if(!pl) return '';
    var me = meName();
    var votes = pl.votes || {};
    var voters = Object.keys(votes);
    var total = voters.length;
    var closed = !!(pl.closesAt && new Date(pl.closesAt).getTime() < Date.now());
    var mine = votes[me] || [];
    var picked = C.pollPick[pl.id] || mine || [];
    var showResult = total > 0 && (closed || mine.length > 0 || isAdmin());
    var rows = (pl.opts || []).map(function(o, i){
      var cnt = voters.filter(function(n){ return (votes[n] || []).indexOf(i) > -1; }).length;
      var pct = total ? Math.round(cnt / total * 100) : 0;
      var on = picked.indexOf(i) > -1;
      var who = (!pl.anon && cnt) ? '<span class="cm-poll-who">' + voters.filter(function(n){ return (votes[n] || []).indexOf(i) > -1; }).slice(0, 6).map(function(n){ return esc(n); }).join('、') + (cnt > 6 ? ' 等' : '') + '</span>' : '';
      if(showResult && !closed && mine.length > 0){
        /* 已投票仍可改投：保留可点击的选项行 */
        return '<button type="button" class="cm-poll-opt' + (on ? ' on' : '') + (mine.indexOf(i) > -1 ? ' voted' : '') + '" data-act="cm-poll-pick" data-pid="' + esc(pl.id) + '" data-i="' + i + '">'
          + '<span class="cm-poll-bar" style="width:' + pct + '%"></span>'
          + '<span class="cm-poll-t">' + (pl.multi ? '<i class="cm-poll-box' + (on ? ' on' : '') + '"></i>' : '') + esc(o.t) + '</span>'
          + '<b class="cm-poll-n">' + cnt + ' 票 · ' + pct + '%</b>' + who + '</button>';
      }
      if(showResult){
        return '<div class="cm-poll-opt ro' + (mine.indexOf(i) > -1 ? ' voted' : '') + '">'
          + '<span class="cm-poll-bar" style="width:' + pct + '%"></span>'
          + '<span class="cm-poll-t">' + esc(o.t) + '</span><b class="cm-poll-n">' + cnt + ' 票 · ' + pct + '%</b>' + who + '</div>';
      }
      return '<button type="button" class="cm-poll-opt' + (on ? ' on' : '') + '" data-act="cm-poll-pick" data-pid="' + esc(pl.id) + '" data-i="' + i + '">'
        + '<span class="cm-poll-t">' + (pl.multi ? '<i class="cm-poll-box' + (on ? ' on' : '') + '"></i>' : '<i class="cm-poll-radio' + (on ? ' on' : '') + '"></i>') + esc(o.t) + '</span>'
        + (total ? '<b class="cm-poll-n">' + cnt + ' 票</b>' : '') + '</button>';
    }).join('');
    var actions = '';
    if(!closed){
      var curPick = C.pollPick[pl.id];
      var changed = !!(curPick && curPick.length && curPick.slice().sort().join(',') !== (mine || []).slice().sort().join(','));
      actions = '<div class="cm-poll-foot">'
        + '<span>' + (pl.multi ? '可多选' : '单选') + ' · ' + (pl.anon ? '匿名投票' : '公开投票') + ' · 共 ' + total + ' 人参与'
        + (pl.closesAt ? ' · ' + fmtDeadline(pl.closesAt) : '') + '</span>'
        + (curPick && curPick.length
            ? '<button type="button" class="btn sm primary" data-act="cm-poll-vote" data-pid="' + esc(pl.id) + '">' + (changed ? '确认改投' : '投出这一票') + '</button>'
            : (mine.length ? '<span class="cm-poll-mine">你已投票</span>' : '<button type="button" class="btn sm primary" data-act="cm-poll-vote" data-pid="' + esc(pl.id) + '">' + (meName() ? '投出这一票' : '登录后投票') + '</button>'))
        + '</div>';
    }else{
      actions = '<div class="cm-poll-foot"><span>投票已于 ' + fmtDeadline(pl.closesAt) + ' 结束 · 共 ' + total + ' 人参与</span></div>';
    }
    return '<section class="cm-poll" data-pid="' + esc(pl.id) + '">'
      + '<div class="cm-poll-h">' + (window.icon ? icon('chart') : '') + '<div><b>' + esc(pl.q) + '</b>'
      + '<span>' + (closed ? '已结束' : '进行中') + ' · 发起人 ' + esc(pl.author || '') + '</span></div></div>'
      + '<div class="cm-poll-opts">' + rows + '</div>' + actions + '</section>';
  }
  function fmtDeadline(iso){
    if(!iso) return '';
    var d = new Date(iso);
    if(isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function commentNodeHtml(post, c, depth, me, canMod){
    var likes = c.likes || [];
    var liked = likes.indexOf(me) > -1;
    var isAuthor = c.author === post.author;
    var kids = c._kids || [];
    var collapsed = C.collapse[c.id];
    var bestOfPost = Social.bestOf(post.id);
    var isBest = !!(bestOfPost && bestOfPost.cid === c.id);
    var cst = '';
    if(c.status === 'pending') cst = '<span class="cm-flag pend">待审核</span> ';
    else if(c.status === 'rejected') cst = '<span class="cm-flag rej" title="' + esc(c.modReason || '') + '">已退回</span> ';
    var body = c.deleted
      ? '<p class="cm-c-text deleted">这条评论已被删除</p>'
      : '<div class="cm-c-text">' + cst + textHtml(c.text) + '</div>';
    var ops = '';
    if(!c.deleted){
      ops = '<div class="cm-c-ops">'
        + '<button type="button" class="cm-c-op' + (liked ? ' on' : '') + '" data-act="cm-clike" data-id="' + esc(c.id) + '" aria-pressed="' + (liked ? 'true' : 'false') + '">'
        + (window.icon ? icon('heart') : '') + '<span>' + (likes.length ? likes.length : '赞') + '</span></button>'
        + '<button type="button" class="cm-c-op" data-act="cm-creply" data-id="' + esc(c.id) + '">' + (window.icon ? icon('msg') : '') + '<span>回复</span></button>'
        + '<button type="button" class="cm-c-op" data-act="cm-cshare" data-id="' + esc(c.id) + '" data-pid="' + esc(post.id) + '" title="复制直达本楼层链接">楼层链接</button>'
        + reactBar('cmt', c.id, c.reacts, me)
        + (kids.length ? '<button type="button" class="cm-c-op cm-c-fold" data-act="cm-fold" data-id="' + esc(c.id) + '">' + (collapsed ? '展开 ' + kids.length + ' 条回复' : '收起回复') + '</button>' : '')
        + ((post.author === me || canMod) ? (isBest
            ? '<button type="button" class="cm-c-op on" data-act="cm-best" data-pid="' + esc(post.id) + '" data-id="' + esc(c.id) + '">取消采纳</button>'
            : (c.author !== post.author ? '<button type="button" class="cm-c-op best" data-act="cm-best" data-pid="' + esc(post.id) + '" data-id="' + esc(c.id) + '">采纳为最佳答案</button>' : '')) : '')
        + ((c.author === me || canMod) ? '<button type="button" class="cm-c-op" data-act="cm-cedit" data-id="' + esc(c.id) + '" data-pid="' + esc(post.id) + '">编辑</button>' : '')
        + ((c.author === me || canMod) ? '<button type="button" class="cm-c-op danger" data-act="cm-cdel" data-id="' + esc(c.id) + '">删除</button>' : '')
        + (c.author !== me ? '<button type="button" class="cm-c-op" data-act="cm-report" data-type="comment" data-id="' + esc(c.id) + '" data-pid="' + esc(post.id) + '">举报</button>' : '')
        + '</div>';
    }
    var children = '';
    if(kids.length && !collapsed){
      children = '<div class="cm-c-kids">' + kids.map(function(k){ return commentNodeHtml(post, k, depth + 1, me, canMod); }).join('') + '</div>';
    }
    return '<div class="cm-c' + (depth ? ' cm-c-nested' : '') + (isBest ? ' cm-c-best' : '') + ' depth-' + Math.min(depth, 4) + '" id="cmc-' + esc(c.id) + '">'
      + avatar(c.author, 'sm')
      + '<div class="cm-c-main">'
      +   '<div class="cm-c-head"><button type="button" class="cm-c-author" data-act="sm-user" data-u="' + esc(c.author) + '">' + esc(c.author) + '</button>'
      +     modChip(post.board, c.author)
      +     roleChip(c.author) + realChip(c.author)
      +     (isAuthor ? '<span class="cm-c-owner">楼主</span>' : '')
      +     (isBest ? '<span class="cm-best-flag">' + (window.icon ? icon('check') : '') + '最佳答案</span>' : '')
      +     (c._floor ? '<span class="cm-c-floor">#' + c._floor + ' 楼</span>' : '')
      +     '<time title="' + esc(String(c.at || '').replace('T', ' ').slice(0, 16)) + '">' + ago(c.at) + '</time></div>'
      +   body
      +   (!c.deleted && c.attaches && c.attaches.length ? '<div class="cm-c-atts">' + (window.FA ? FA.renderAttaches(c.attaches, { compact: true }) : '') + '</div>' : '')
      +   ops
      + '</div>'
      + (children ? '<div class="cm-c-thread">' + children + '</div>' : '')
      + '</div>';
  }
  function buildTree(list){
    /* v32.0 修订 313：回复显式按时间排序（默认正序按楼层，可切倒序最新在前） */
    var asc = C.replySort !== 'desc';
    var sorted = list.slice().sort(function(a, b){
      return asc
        ? String(a.at || '').localeCompare(String(b.at || ''))
        : String(b.at || '').localeCompare(String(a.at || ''));
    });
    var map = {}, roots = [];
    sorted.forEach(function(c){
      if(!c || !c.id) return;
      map[c.id] = Object.assign({}, c, { _kids: [] });
    });
    var floor = 0;
    sorted.forEach(function(c){
      var n = c && map[c.id];
      if(!n) return;
      if(c.parent && map[c.parent] && c.parent !== c.id) map[c.parent]._kids.push(n);
      else { n._floor = ++floor; roots.push(n); }
    });
    return roots;
  }
  function commentsHtml(post){
    var rawList = Social.cmts[post.id] || [];
    var hidden = rawList.filter(function(c){ return c && Social.isBlocked(c.author); }).length;
    var list = rawList.filter(function(c){ return c && !Social.isBlocked(c.author); });
    var total = list.filter(function(c){ return c && !c.deleted; }).length;
    var me = meName();
    var canMod = isAdmin();
    var roots = buildTree(list);
    var guest = isServer() && !Net.me;
    var locked = !!post.locked;
    var replyTip = '';
    if(C.reply && C.reply.postId === post.id){
      var target = list.filter(function(c){ return c.id === C.reply.cid; })[0];
      replyTip = '<div class="cm-reply-tip">' + (window.icon ? icon('msg') : '') + '正在回复 <b>@' + esc(C.reply.author) + '</b>'
        + (target ? '：' + esc(String(target.text || '').slice(0, 46)) : '')
        + '<button type="button" data-act="cm-reply-cancel" aria-label="取消回复">×</button></div>';
    }
    var lockTip = locked ? '<div class="cm-locked-tip cm-c-locked-tip">' + (window.icon ? icon('shield') : '') + '该话题已锁定，回帖框只读；请管理员解锁后再回复。</div>' : '';
    var form = '<div class="cm-c-form' + (locked ? ' is-locked' : '') + '">'
      + lockTip + replyTip
      + '<textarea id="cm-c-input" rows="2" maxlength="800"' + (locked ? ' readonly' : '') + ' placeholder="' + (locked ? '话题已锁定 · 只读，暂不能回帖' : (guest ? '登录后参与讨论…' : '写下你的想法：补充经验、回答问题，或给同学一点鼓励（输入 @ 可提及同事；也可以只发附件）')) + '"' + ((guest || locked) ? ' disabled' : '') + '></textarea>'
      + ((guest || locked) ? '' : '<div class="fa-c-bar"><input id="cm-c-file" type="file" multiple hidden aria-label="添加回帖附件">'
          + '<button type="button" class="fa-add-btn" data-act="fa-pick" data-scope="comment">' + (window.icon ? icon('upload') : '') + ' 添加附件</button>'
          + '<span class="fa-c-hint">图片 / 音频 / 视频 / Office 文档均可，可多选、可粘贴截图、可拖拽</span>'
          + '<div id="cm-c-slot"></div></div>')
      + '<div class="cm-c-formbar">'
      +   (guest ? '<button type="button" class="btn xs primary" data-act="net-login">登录</button><span>登录后即可回复与点赞</span>' : (locked ? '<span>锁定状态下仅可浏览已有回复</span>' : '<span>' + avatar(me, 'xs') + ' 以 <b>' + esc(me) + '</b> 身份参与讨论</span>'))
      +   '<button type="button" class="btn sm primary" data-act="cm-csend" data-pid="' + esc(post.id) + '"' + ((guest || locked) ? ' disabled' : '') + '>发表评论</button>'
      + '</div></div>';
    var body = total
      ? '<div class="cm-c-list">' + roots.map(function(c){ return commentNodeHtml(post, c, 0, me, canMod); }).join('') + '</div>'
      : '<div class="cm-c-empty">' + (window.icon ? icon('msg') : '') + '<b>还没有人讨论</b><span>来做第一个回帖的人，让话题继续生长</span></div>';
    var best = Social.bestOf(post.id);
    var bestC = null;
    if(best){
      for(var bi = 0; bi < list.length; bi++){
        if(list[bi].id === best.cid && !list[bi].deleted){ bestC = list[bi]; break; }
      }
    }
    var bestBox = bestC ? '<div class="cm-best-box">'
      + '<div class="cm-best-h">' + (window.icon ? icon('check') : '') + '最佳答案'
      +   (post.author === me || canMod ? '<button type="button" class="cm-link" data-act="cm-best" data-pid="' + esc(post.id) + '" data-id="' + esc(bestC.id) + '">取消采纳</button>' : '')
      + '</div>'
      + '<div class="cm-best-c-head">' + avatar(bestC.author, 'sm') + '<button type="button" class="cm-c-author" data-act="sm-user" data-u="' + esc(bestC.author) + '">' + esc(bestC.author) + '</button>'
      +   modChip(post.board, bestC.author)
      +   roleChip(bestC.author) + realChip(bestC.author)
      +   '<time>' + ago(bestC.at) + '</time></div>'
      + '<div class="cm-best-text">' + textHtml(bestC.text) + '</div>'
      + '</div>' : '';
    return '<section class="cm-comments"><div class="cm-sec-h"><h4>' + (window.icon ? icon('msg') : '') + '评论与回复 <i>' + total + '</i></h4><span>支持楼中楼多层回复 · 点击「回复」针对某一条继续讨论</span>'
      + '<button type="button" class="cm-c-sortbtn" data-act="cm-reply-sort" title="切换回复时间排序">' + (C.replySort === 'desc' ? '最新在前 ↓' : '按时间正序 ↑') + '</button></div>'
      + (hidden ? '<div class="cm-block-note">' + (window.icon ? icon('shield') : '') + '已按你的屏蔽设置隐藏 ' + hidden + ' 条评论 · <button type="button" class="cm-link" data-act="route" data-route="profile">管理屏蔽</button></div>' : '')
      + bestBox + form + body + '</section>';
  }

  function detailHtml(post){
    var me = meName();
    var canMod = isAdmin();
    var mine = post.author === me;
    var st = postStats(post);
    var likes = post.likes || [];
    var liked = likes.indexOf(me) > -1;
    var marked = ((Social.users[me] || {}).marks || []).indexOf(post.id) > -1;
    var watching = ((Social.users[me] || {}).watch || []).indexOf(post.id) > -1;
    var locked = !!post.locked;
    var best = Social.bestOf(post.id);
    var tags = (post.tags || []).map(function(t){
      return '<button type="button" class="cm-tag" data-act="cm-tag" data-t="' + esc(t) + '">#' + esc(tagLabel(t)) + '</button>';
    }).join('');
    /* v25.3：帖子附件统一由附件中心渲染（图片画廊 / 音频播放器 / 视频播放器 / 文档卡片），兼容旧版单附件 post.attach */
    var attach = '';
    if(window.FA){
      attach = FA.renderAttaches(post.attaches || post.attach);
      if(attach && String(post.attach && post.attach.ocrText || '').trim() && !(post.attaches && post.attaches.length)){
        attach += '<div class="fa-ocr-actions"><button type="button" class="btn xs ghost" data-act="cm-ocr-copy" data-id="' + esc(post.id) + '">' + (window.icon ? icon('copy') : '') + '复制识别文字</button></div>';
      }
    }
    var poll = post.pollId ? pollHtml(post) : '';
    /* v14：相关话题推荐（Discourse 的 suggested topics 思路）：同板块或同标签，最多 4 条 */
    var postTags = post.tags || [];
    var allOthers = Object.keys(Social.posts).map(function(id){ return Social.posts[id]; }).filter(function(p){
      return p && !p.deleted && p.id !== post.id && !(Social.isBlocked && Social.isBlocked(p.author));
    });
    var sameRel = allOthers.map(function(p){
      var shared = (p.tags || []).filter(function(t){ return postTags.indexOf(t) > -1; }).length;
      return { p: p, score: shared * 3 + (p.board === post.board ? 2 : 0) + (p.essence ? 1 : 0), hit: shared > 0 || p.board === post.board };
    }).filter(function(x){ return x.hit; });
    /* 没有同板块/同标签的帖子时，退回到最新话题，保证推荐位不空着 */
    var rel = (sameRel.length ? sameRel : allOthers.map(function(p){
      return { p: p, score: (p.views || 0) * 0.1 + (p.likes || []).length + 1 };
    })).sort(function(a, b){ return (b.score - a.score) || String(b.p.at || '').localeCompare(String(a.p.at || '')); }).slice(0, 4);
    var related = rel.length ? '<section class="cm-related">'
      + '<div class="cm-sec-h"><h4>' + (window.icon ? icon('loop') : '') + (sameRel.length ? '相关话题' : '更多话题') + ' <i>' + rel.length + '</i></h4><span>' + (sameRel.length ? '同板块或同标签，继续看看' : '大家还在讨论') + '</span></div>'
      + '<div class="cm-rel-list">' + rel.map(function(it){
          var p = it.p, st = postStats(p);
          return '<button type="button" class="cm-rel" data-act="cm-open" data-id="' + esc(p.id) + '">'
            + boardChip(p.board)
            + '<span class="cm-rel-b"><b>' + esc(p.title) + '</b><small>' + esc(p.author || '') + ' · ' + ago(p.at) + ' · ' + st.replies + ' 回复 · ' + (p.views || 0) + ' 浏览</small></span>'
            + '</button>';
        }).join('') + '</div></section>' : '';
    var adminOps = canMod ? '<div class="cm-modbar">'
      + '<button type="button" class="btn xs ' + (post.pinned ? 'primary' : 'ghost') + '" data-act="cm-mod" data-op="pin" data-id="' + esc(post.id) + '">' + (post.pinned ? '取消置顶' : '置顶') + '</button>'
      + '<button type="button" class="btn xs ' + (post.essence ? 'primary' : 'ghost') + '" data-act="cm-mod" data-op="ess" data-id="' + esc(post.id) + '">' + (post.essence ? '取消精华' : '设为精华') + '</button>'
      + '<button type="button" class="btn xs ' + (post.locked ? 'primary' : 'ghost') + '" data-act="cm-mod" data-op="lock" data-id="' + esc(post.id) + '">' + (post.locked ? '解除锁定' : '锁定话题') + '</button>'
      + '<button type="button" class="btn xs ghost" data-act="cm-move" data-id="' + esc(post.id) + '">移动板块</button>'
      + '<button type="button" class="btn xs ghost" data-act="route" data-route="modqueue">审核队列</button>'
      + '</div>' : '';
    return '<div class="cm-detail" data-id="' + esc(post.id) + '">'
      + '<div class="cm-d-head">'
      +   '<div class="cm-d-flags">' + boardChip(post.board)
      +     subFlag(post)
      +     legacyFlag(post)
      +     (post.pinned ? '<span class="cm-flag pin">置顶</span>' : '')
      +     (post.essence ? '<span class="cm-flag ess">' + (window.icon ? icon('star') : '') + '精华</span>' : '')
      +     (post.locked ? '<span class="cm-flag lock">已锁定</span>' : '')
      +     (post.status === 'pending' ? '<span class="cm-flag pend">待审核</span>' : '')
      +     (post.status === 'rejected' ? '<span class="cm-flag rej" title="' + esc(post.modReason || '') + '">已退回' + (post.modReason ? '：' + esc(String(post.modReason).slice(0, 24)) : '') + '</span>' : '')
      +     ((post.status === 'taken_down' || post.status === 'archived') ? '<span class="cm-flag rej">已下架</span>' : '')
      +     (best ? '<span class="cm-flag best">' + (window.icon ? icon('check') : '') + '已解决</span>' : '') + '</div>'
      +   '<h2 class="cm-d-title">' + esc(post.title) + '</h2>'
      +   '<div class="cm-d-meta">' + avatar(post.author) + '<div><button type="button" class="cm-c-author" data-act="sm-user" data-u="' + esc(post.author) + '">' + esc(post.author) + '</button>'
      +     modChip(post.board, post.author) + roleChip(post.author) + realChip(post.author) + levelChip(post.author) + '<div class="cm-d-time">' + ago(post.at) + ' 发布 · ' + (post.views || 0) + ' 次浏览</div></div></div>'
      + '</div>'
      + '<div class="cm-d-body">' + textHtml(post.body) + '</div>'
      + (tags ? '<div class="cm-d-tags">' + tags + '</div>' : '')
      + attach
      + poll
      + '<div class="cm-d-ops">'
      +   '<button type="button" class="cm-like-btn' + (liked ? ' on' : '') + '" data-act="cm-like" data-id="' + esc(post.id) + '" aria-pressed="' + (liked ? 'true' : 'false') + '">' + (window.icon ? icon('heart') : '') + '<span>' + (liked ? '已赞 ' : '点赞 ') + likes.length + '</span></button>'
      +   reactBar('post', post.id, post.reacts, me)
      +   '<span class="cm-d-ops-sp"></span>'
      +   '<button type="button" class="cm-op-btn' + (marked ? ' on' : '') + '" data-act="cm-mark" data-id="' + esc(post.id) + '">' + (window.icon ? icon('star') : '') + (marked ? '已收藏' : '收藏') + '</button>'
      +   '<button type="button" class="cm-op-btn' + (watching ? ' on' : '') + '" data-act="cm-watch" data-id="' + esc(post.id) + '">' + (window.icon ? icon('bell') : '') + (watching ? '已关注' : '关注') + '</button>'
      +   '<button type="button" class="cm-op-btn" data-act="cm-share" data-id="' + esc(post.id) + '">' + (window.icon ? icon('cloud') : '') + '分享</button>'
      +   (mine || canMod ? '<button type="button" class="cm-op-btn" data-act="cm-edit" data-id="' + esc(post.id) + '">编辑</button>' : '')
      +   (mine || canMod ? (post.history && post.history.length ? '<button type="button" class="cm-op-btn" data-act="cm-hist" data-id="' + esc(post.id) + '">历史 ' + post.history.length + '</button>' : '') : '')
      +   (mine || canMod ? '<button type="button" class="cm-op-btn danger" data-act="cm-del" data-id="' + esc(post.id) + '">删除</button>' : '')
      +   (post.author !== me ? '<button type="button" class="cm-op-btn" data-act="cm-report" data-type="post" data-id="' + esc(post.id) + '">举报</button>' : '')
      + '</div>'
      + adminOps
      + commentsHtml(post)
      + related
      + '</div>';
  }

  function refreshDetail(focusInput){
    var box = document.querySelector('#modal-host .modal');
    var post = Social.posts[C.openId];
    if(!box || !post) return;
    var top = box.scrollTop;
    box.innerHTML = '<div class="modal-head"><h3>' + (window.icon ? icon('msg') : '') + '话题详情</h3><button class="x" data-act="cm-close" aria-label="关闭">×</button></div>' + detailHtml(post);
    box.scrollTop = top;
    if(focusInput){
      var ta = document.getElementById('cm-c-input');
      if(ta){ ta.focus(); try{ ta.selectionStart = ta.selectionEnd = ta.value.length; }catch(e){} }
    }
  }

  /* ==========================================================
     发帖 / 编辑表单
     ========================================================== */
  function formHtml(){
    var f = C.form || {};
    var editing = !!C.editing;
    var b = bkey(f.board || (C.board === 'all' ? 'edu' : C.board));
    var boards = BOARD_PICK;
    return '<div class="cm-form">'
      + '<div class="cm-form-row">'
      +   '<label>发布到板块</label>'
      +   '<div class="cm-ftabs">' + boards.map(function(k){
            var bd = BOARDS[k];
            return '<button type="button" class="cm-ftab tone-' + bd.tone + ((f.board || b) === k ? ' on' : '') + '" data-act="cm-fpick" data-b="' + k + '">' + (window.icon ? icon(bd.icon) : '') + esc(bd.name) + '</button>';
          }).join('') + '</div>'
      + '</div>'
      + '<div class="cm-form-row" id="cm-f-subrow"' + (b === 'tech' ? '' : ' hidden') + '>'
      +   '<label>电脑技术 · 二级分类</label>'
      +   '<div class="cm-fsubs">' + TECH_SUBS.filter(function(s){ return s.k !== 'all'; }).map(function(s){
            return '<button type="button" class="cm-fsub' + ((f.sub || '') === s.k ? ' on' : '') + '" data-act="cm-fsubpick" data-s="' + s.k + '">' + (window.icon ? icon(s.icon) : '') + esc(s.name) + '</button>';
          }).join('') + '</div>'
      +   '<span class="cm-form-hint">选一个最贴近的分类（编程开发 / 网络运维 / 办公技巧 / AI 工具），读者可在「电脑技术」板块按分类筛选。</span></div>'
      + '<div class="cm-form-row"><label for="cm-f-title">标题</label>'
      +   '<input id="cm-f-title" maxlength="60" placeholder="一句话说清：什么问题 / 什么经验 / 想讨论什么" value="' + esc(f.title || '') + '">'
      +   '<span class="cm-form-hint">建议 12–30 字，示例：「科学课小组实验，怎么让每个孩子都动手？」</span></div>'
      + '<div class="cm-form-row"><label for="cm-f-body">正文</label>'
      +   '<textarea id="cm-f-body" rows="7" maxlength="5000" placeholder="补充背景、你已经试过的方法、希望获得怎样的帮助。支持 **加粗**、`行内代码`、```代码块```、&gt; 引用、- 列表、@同事，以及 ![图片](链接)。">' + esc(f.body || '') + '</textarea>'
      +   (C._draftRestored ? '<span class="cm-draft-tip">' + (window.icon ? icon('doc') : '') + '已恢复上次未发布的草稿 <button type="button" class="cm-link" data-act="cm-draft-clear">清空草稿</button></span>' : '')
      + '</div>'
      + '<div class="cm-form-row"><label for="cm-f-tags">标签</label>'
      +   '<input id="cm-f-tags" maxlength="80" placeholder="用逗号或空格分隔，例如：科学, 小组合作, 实验教学" value="' + esc(f.tags || '') + '"></div>'
      + (editing
          ? '<div class="cm-form-row"><label>附件（可选）</label><span class="cm-form-hint">编辑时保留原帖附件（' + ((window.FA && FA.countOf(editing)) || 0) + ' 个），不会丢失；要增删附件请删除后重新发帖。</span></div>'
          : '<div class="cm-form-row fa-row-form"><label>附件（可选 · 图片 / 音频 / 视频 / 文档，可多选）</label>'
            +   '<div class="fa-picker"><input id="cm-f-file" type="file" multiple aria-label="添加附件" hidden>'
            +   '<button type="button" class="btn sm" data-act="fa-pick" data-scope="post">' + (window.icon ? icon('upload') : '') + ' 添加附件</button>'
            +   '<span class="fa-pick-hint">图片、MP3 / M4A / WAV、MP4 / WebM、PDF / Word / Excel / PPT / 压缩包等任意文件；也可<b>拖拽</b>到窗口或 <b>Ctrl+V 粘贴截图</b>（最多 9 个）</span></div>'
            +   '<div id="cm-f-slot"></div>'
            +   '<span class="cm-form-hint">单文件上限以当前岗位额度为准；<b style="color:var(--ai-deep)">图片会自动识别图中文字、随帖保存、可被搜索</b>；音频 / 视频可在帖内直接播放，Office / PDF 文档可点开下载；大文件自动分片上传。</span></div>')
      + (editing ? '' : '<div class="cm-form-row cm-poll-build">'
      +   '<label class="cm-switch"><input type="checkbox" id="cm-f-haspoll"' + (f.hasPoll ? ' checked' : '') + '><span>附带一个投票</span></label>'
      +   '<div id="cm-poll-fields" class="cm-poll-fields"' + (f.hasPoll ? '' : ' hidden') + '>'
      +     '<div class="cm-form-row"><label for="cm-f-pq">投票问题</label><input id="cm-f-pq" maxlength="60" placeholder="例如：小组实验分工，你更支持哪种做法？" value="' + esc(f.pq || '') + '"></div>'
      +     '<div class="cm-form-row"><label for="cm-f-po">选项（每行一个，2–6 行）</label><textarea id="cm-f-po" rows="3" placeholder="按角色分工，每周轮换&#10;任务卡抽签，每节课随机&#10;固定组长负责制">' + esc(f.po || '') + '</textarea></div>'
      +     '<div class="cm-poll-opts2">'
      +       '<label class="chk-line"><input type="checkbox" id="cm-f-pm"' + (f.pm ? ' checked' : '') + '><span>允许多选</span></label>'
      +       '<label class="chk-line"><input type="checkbox" id="cm-f-pa"' + (f.pa ? ' checked' : '') + '><span>匿名投票（不展示参与者姓名）</span></label>'
      +       '<label class="cm-inline-label">截止日期 <input type="date" id="cm-f-pd" value="' + esc(f.pd || '') + '"></label>'
      +     '</div>'
      +   '</div>'
      + '</div>')
      + '<div class="cm-form-tip">' + (window.icon ? icon('shield') : '') + '发布即表示同意<button type="button" class="cm-link" data-act="route" data-route="agreement">《服务与安全协议》</button>与《nhj 社区公约》：友善表达、保护隐私、不发布与学习无关的广告。</div>'
      + '<div class="modal-foot">'
      +   (editing ? '' : '<button type="button" class="btn ghost" data-act="cm-draft-save">存草稿</button>')
      +   '<button type="button" class="btn" data-act="cm-form-cancel">取消</button>'
      +   '<button type="button" class="btn primary" data-act="cm-submit">' + (editing ? '保存修改' : '发布话题') + '</button></div>'
      + '</div>';
  }
  function readForm(){
    function val(id){ var el = document.getElementById(id); return el ? el.value : ''; }
    function chk(id){ var el = document.getElementById(id); return !!(el && el.checked); }
    C.form = {
      board: (C.form && C.form.board) || 'edu',
      sub: (C.form && C.form.sub) || '',
      title: val('cm-f-title').trim(), body: val('cm-f-body').trim(), tags: val('cm-f-tags'),
      hasPoll: chk('cm-f-haspoll'), pq: val('cm-f-pq').trim(), po: val('cm-f-po'), pm: chk('cm-f-pm'), pa: chk('cm-f-pa'), pd: val('cm-f-pd')
    };
    return C.form;
  }

  /* ==========================================================
     Actions：社区
     ========================================================== */
  function requireLogin(){
    if(loggedIn()) return true;
    if(typeof toast === 'function') toast('请先登录后再参与社区互动');
    if(Actions['net-login']) Actions['net-login']();
    return false;
  }
  /* ---- 发帖草稿：存在本机，换设备不带走，发布成功后自动清除 ---- */
  function draftKey(){ return 'twb_cm_draft_' + (meName() || 'guest'); }
  function draftRead(){
    try{ var raw = localStorage.getItem(draftKey()); return raw ? JSON.parse(raw) : null; }catch(e){ return null; }
  }
  function draftWrite(){
    var f = readForm();
    if(!f.title && !f.body && !f.tags) return false;
    try{
      localStorage.setItem(draftKey(), JSON.stringify({
        board: (C.form && C.form.board) || 'edu', sub: (C.form && C.form.sub) || '', title: f.title, body: f.body, tags: f.tags, at: nowIso()
      }));
      return true;
    }catch(e){ return false; }
  }
  function draftClear(){ try{ localStorage.removeItem(draftKey()); }catch(e){} }
  function bindDraft(){
    setTimeout(function(){
      ['cm-f-title', 'cm-f-body', 'cm-f-tags'].forEach(function(id){
        var el = document.getElementById(id);
        if(el && !el._draftBound){
          el._draftBound = true;
          el.addEventListener('input', function(){
            if(!C.editing && document.querySelector('.cm-form')) draftWrite();
          });
        }
      });
    }, 0);
  }
  function afterWrite(promise, okMsg, refresh){
    return promise.then(function(){
      /* v32.4：写成功后从服务器同步一次，补齐服务端生成的 zone / 审核状态，
         保证「刚发完的话题」在 45 区讨论区、我的主页与搜索里立刻口径一致。 */
      var synced = (isServer() && Social.load)
        ? Social.load(true).catch(function(){})
        : Promise.resolve();
      return synced.then(function(){
        if(okMsg && typeof toast === 'function') toast(okMsg);
        var me = meName();
        if(me) Social.syncBadges(me);
        if(typeof refresh === 'function') refresh();
      });
    }, function(err){
      if(typeof toast === 'function') toast(err.message || '保存失败');
    });
  }

  Actions['cm-board'] = function(ds){
    var b = ds.b || 'all';
    if(App.route === 'wbcommunity' && b !== 'wb'){ C.board = b; C.page = 1; App.go('community'); return; }
    if(App.route === 'community' && C.board === 'wb' && b === 'wb'){ /* keep */ }
    C.board = b; C.page = 1; C.techSub = 'all';
    if(App.route === 'wbcommunity' && b !== 'wb'){ App.go('community'); return; }
    App.render();
  };
  Actions['cm-techsub'] = function(ds){
    C.techSub = techSubKey(ds.s) || 'all';
    C.page = 1;
    App.render();
  };
  Actions['cm-tag'] = function(ds){
    C.tag = (C.tag === ds.t) ? '' : ds.t;
    C.page = 1;
    App.render();
  };
  Actions['cm-clear'] = function(){ C.tag = ''; C.q = ''; C.sort = 'active'; C.since = ''; C.sinceDays = ''; C.replySort = 'asc'; C.page = 1; C.akind = 'all'; App.render(); };
  Actions['cm-reply-sort'] = function(){ C.replySort = C.replySort === 'desc' ? 'asc' : 'desc'; refreshDetail(false); };
  Actions['cm-akind'] = function(ds){ C.akind = ds.k || 'all'; C.page = 1; App.render(); };
  Actions['cm-page'] = function(ds){
    var all = visiblePosts(), pages = pageCount(all.length);
    var p = ds.p === 'prev' ? C.page - 1 : ds.p === 'next' ? C.page + 1 : parseInt(ds.p, 10);
    if(!p || p < 1) p = 1;
    if(p > pages) p = pages;
    C.page = p;
    refreshList();
    var box = document.getElementById('cm-listbox');
    if(box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  Actions['cm-rules'] = function(){
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('shield') : '') + 'nhj 社区公约</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="cm-rules-body">'
      + '<p><b>一、友善交流。</b>讨论对事不对人，先陈述事实与做法，再表达观点；不使用侮辱、嘲讽、人身攻击的词语。</p>'
      + '<p><b>二、保护隐私。</b>不公开同学与老师的住址、电话、身份证号、成绩排名等个人信息；照片与视频中出现未成年人时，请先征得家长与学校同意。</p>'
      + '<p><b>三、尊重原创。</b>转载文章、课件与影音资源请注明作者与来源；影音分享仅用于教学与学习交流，不传播侵权盗版内容。</p>'
      + '<p><b>四、真实有用。</b>标题写清问题，正文写清背景，不发空帖、广告与无关链接。</p>'
      + '<p><b>五、共同守护。</b>看到不适内容可使用「举报」，管理员会在 24 小时内处理；违规内容将被删除，多次违规将限制发言。</p>'
      + '</div><div class="modal-foot"><button class="btn primary" data-act="close-modal">我明白了</button></div>');
  };
  Actions['cm-new'] = function(){
    if(!requireLogin()) return;
    if(isServer() && Net.can && !Net.can('post')){
      toast('当前账号暂时没有发帖权限，请联系管理员');
      return;
    }
    C.editing = null;
    if(window.FA) FA.clear('post');
    var d = draftRead();
    C._draftRestored = !!(d && (d.title || d.body || d.tags));
    if(C._draftRestored){
      C.form = { board: d.board || (C.board === 'all' ? 'edu' : C.board), sub: d.sub || '', title: d.title || '', body: d.body || '', tags: d.tags || '', hasPoll: false };
      toast('已恢复上次未发布的草稿');
    }else{
      C.form = { board: (C.board === 'all' ? 'edu' : C.board), sub: '', title: '', body: '', tags: '', hasPoll: false };
    }
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('plus') : '') + '发起新话题</h3><button class="x" data-act="cm-form-cancel">×</button></div>' + formHtml(), true);
    bindDraft();
  };
  Actions['cm-fpick'] = function(ds){
    var f = readForm();
    f.board = ds.b;
    if(ds.b !== 'tech') f.sub = '';
    C.form.sub = f.sub;
    document.querySelectorAll('.cm-ftab').forEach(function(el){ el.classList.toggle('on', el.dataset.b === ds.b); });
    var sr = document.getElementById('cm-f-subrow');
    if(sr) sr.hidden = (ds.b !== 'tech');
    if(ds.b !== 'tech') document.querySelectorAll('.cm-fsub').forEach(function(el){ el.classList.toggle('on', false); });
    if(!C.editing) draftWrite();
  };
  Actions['cm-fsubpick'] = function(ds){
    C.form = C.form || {};
    C.form.sub = ds.s;
    document.querySelectorAll('.cm-fsub').forEach(function(el){ el.classList.toggle('on', el.dataset.s === ds.s); });
    if(!C.editing) draftWrite();
  };
  Actions['cm-modlist'] = function(ds){
    var b = ds.b || 'all';
    var rows = BOARD_TABS.filter(function(k){ return k !== 'all'; }).map(function(k){
      var bd = BOARDS[k];
      return '<div class="cm-modline"><span class="cm-bchip tone-' + bd.tone + '">' + (window.icon ? icon(bd.icon) : '') + esc(bd.name) + '</span>'
        + '<b>' + esc(boardMods(k).join('、')) + '</b><span>' + esc(bd.desc || '') + '</span></div>';
    }).join('');
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('shield') : '') + '版主名单与职责</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="cm-modlist-modal">' + rows
      + '<p class="cm-rules-p"><b>版主做什么：</b>置顶好帖、加精推荐、维护本版秩序、及时答疑；版主身份会在话题卡片、详情、回帖与最佳答案旁显示「版主」徽章（当前所在板块）。跨板块治理仍由管理员负责。</p></div>'
      + '<div class="modal-foot"><button class="btn primary" data-act="close-modal">知道了</button></div>');
  };
  Actions['cm-form-cancel'] = function(){ C.form = null; C.editing = null; C._afterEdit = null; C._draftRestored = false; if(window.CMOCR) CMOCR.reset(); if(window.FA) FA.clear('post'); closeModal(); };
  Actions['cm-ocr-copy'] = function(ds){
    var p = findPost(ds.id);
    var t = '';
    if(p){
      var _as = (window.FA ? FA.normalize(p.attaches || p.attach) : []);
      t = _as.map(function(a){ return a.ocrText || ''; }).filter(Boolean).join('\n\n') || ((p.attach && p.attach.ocrText) || '');
    }
    if(!t){ toast('这个话题没有识别文字'); return; }
    try{ navigator.clipboard.writeText(t); toast('已复制识别文字'); }catch(e){ toast('复制失败，请手动选择文字'); }
  };
  Actions['cm-draft-save'] = function(){
    var f = readForm();
    if(!f.title && !f.body){ toast('先写一点内容再存草稿'); return; }
    if(draftWrite()) toast('草稿已保存到本机，下次打开发起话题会自动恢复');
    else toast('草稿保存失败（浏览器可能禁用了本地存储）');
  };
  Actions['cm-draft-clear'] = function(){
    draftClear(); C._draftRestored = false;
    var tip = document.querySelector('.cm-draft-tip'); if(tip) tip.remove();
    toast('草稿已清空');
  };
  Actions['cm-img-upload'] = function(){
    if(!requireLogin()) return;
    var el = document.getElementById('cm-f-img');
    var file = el && el.files && el.files[0];
    if(!file){ toast('先选择一张图片'); return; }
    if(!/^image\//.test(file.type || '')){ toast('请选择图片文件（JPG / PNG / GIF / WebP）'); return; }
    if(file.size > 30 * 1024 * 1024){ toast('单张图片请控制在 30MB 以内'); return; }
    if(!(isServer() && Net.upload)){ toast('当前为单机模式，请用 ![](图片链接) 语法插入网络图片'); return; }
    toast('正在上传图片…');
    Net.upload(file).then(function(r){
      if(!r || !r.ok){ toast((r && r.error) || '图片上传失败'); return; }
      var url = r.url || ('/share_files/' + encodeURIComponent(r.name || file.name));
      var ta = document.getElementById('cm-f-body');
      if(ta){
        var snippet = '![' + String(file.name || '图片').replace(/[\[\]]/g, '') + '](' + url + ')\n';
        ta.value = (ta.value || '') + (ta.value && !/\n$/.test(ta.value) ? '\n' : '') + snippet;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        ta.focus(); try{ ta.selectionStart = ta.selectionEnd = ta.value.length; }catch(e){}
      }
      toast('图片已插入正文');
    }, function(){ toast('图片上传失败，请稍后再试'); });
  };
  /* v31.2：afterEdit 回调供讨论区 / 帖子管理台复用社区编辑闭环后原地刷新，
     不改变社区页原有的「保存后打开详情」行为。 */
  Actions['cm-edit'] = function(ds, afterEdit){
    var p = findPost(ds.id);
    if(!p) return;
    if(p.author !== meName() && !isAdmin()){ toast('只能编辑自己的话题'); return; }
    C.editing = p.id;
    C._draftRestored = false;
    C._afterEdit = (typeof afterEdit === 'function') ? afterEdit : null;
    C.form = { board: p.board, sub: p.board === 'tech' ? techSubOf(p) : '', title: p.title, body: p.body, tags: (p.tags || []).join(', '), hasPoll: false };
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('doc') : '') + '编辑话题</h3><button class="x" data-act="cm-form-cancel">×</button></div>' + formHtml(), true);
  };
  Actions['cm-submit'] = function(){
    var f = readForm();
    if(!requireLogin()) return;
    if(!f.title || f.title.length < 4){ toast('标题至少写 4 个字，说清楚要讨论什么'); return; }
    if(!f.body || f.body.length < 4){ toast('正文再补充一点背景吧'); return; }
    var hit = checkText(f.title + ' ' + f.body);
    if(hit){ toast('内容里包含不友善用语「' + hit + '」，请修改后再发布'); return; }
    if(f.board === 'tech' && !f.sub){ toast('请选择电脑技术下的二级分类（编程开发 / 网络运维 / 办公技巧 / AI 工具）'); return; }
    var tags = splitTags(f.tags);
    var subVal = f.board === 'tech' ? (f.sub || '') : '';
    var editing = null;
    if(C.editing){
      var old = findPost(C.editing);
      if(old){ editing = old; }
      if(editing && editing.author !== meName() && !isAdmin()){ toast('只能编辑自己的话题'); return; }
    }
    var pollCfg = null;
    if(!editing && f.hasPoll){
      var opts = String(f.po || '').split('\n').map(function(s){ return s.trim(); }).filter(Boolean).slice(0, 6);
      if(!f.pq){ toast('请填写投票问题'); return; }
      if(opts.length < 2){ toast('投票至少需要 2 个选项'); return; }
      if(checkText(f.pq + ' ' + opts.join(' '))){ toast('投票内容包含不友善用语，请修改'); return; }
      pollCfg = { q: f.pq, opts: opts, multi: f.pm, anon: f.pa, pd: f.pd };
    }
    var doSave = function(attaches){
      var now = nowIso();
      var alist = (attaches || []).slice();
      var first = alist.length ? alist[0] : null;
      var p;
      if(editing){
        var hist = (editing.history || []).concat([{ at: now, title: editing.title, body: editing.body }]).slice(-5);
        p = Object.assign({}, editing, { title: f.title, body: f.body, tags: tags, board: f.board, sub: subVal, updatedAt: now, history: hist });
      }else{
        var pid = 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        p = {
          id: pid, board: f.board, sub: subVal, title: f.title, body: f.body, tags: tags,
          author: meName(), at: now, updatedAt: now, likes: [], reacts: {}, views: 0,
          attach: first || null, attaches: alist, pollId: pollCfg ? ('pl_' + pid.slice(2)) : ''
        };
      }
      var chain = Promise.resolve();
      if(pollCfg && !editing){
        var pl = {
          id: 'pl_' + p.id.slice(2), postId: p.id, q: pollCfg.q,
          opts: pollCfg.opts.map(function(t){ return { t: t }; }),
          multi: !!pollCfg.multi, anon: !!pollCfg.anon,
          closesAt: pollCfg.pd ? new Date(pollCfg.pd + 'T23:59:00').toISOString() : '',
          author: meName(), at: now, votes: {}
        };
        chain = chain.then(function(){ return Social.putPoll(pl); });
      }
      chain = chain.then(function(){ return Social.putPost(p); });
      afterWrite(chain, editing ? '话题已更新' : '话题已发布，感谢你的分享', function(){
        if(!editing) draftClear();
        if(window.CMOCR) CMOCR.reset();
        if(window.FA) FA.clear('post');
        C._draftRestored = false;
        C.form = null; C.editing = null;
        var afterEdit = C._afterEdit; C._afterEdit = null;
        C.openId = afterEdit ? null : p.id;
        closeModal();
        C.page = 1;
        if(afterEdit){ afterEdit(p); return; }
        if(App.route !== 'community' && App.route !== 'wbcommunity') location.hash = '#/community';
        else App.render();
        /* 发布后直接打开话题，看到自己的帖子与投票；若用户已切走则不弹残留窗 */
        var fromHash = location.hash;
        setTimeout(function(){
          if(location.hash === fromHash && Social.posts[p.id]) Actions['cm-open']({ id: p.id });
        }, 120);
      });
    };
    if(editing){ doSave(null); return; }
    /* v25.3：附件走附件中心（多文件 / 大文件分片 / 图片 OCR），兼容旧 CMOCR 带入 */
    var q = (window.FA ? FA.list('post') : []);
    if(!q.length && window.CMOCR && CMOCR.pendingFile && CMOCR.pendingFile()){
      if(window.FA) FA.add('post', [CMOCR.pendingFile()], {});
      q = (window.FA ? FA.list('post') : []);
    }
    if(q.length){
      if(!(isServer() && Net.uploadXhr)){
        /* 单机演示模式：没有服务端上传，只能发文字 */
        toast('当前为单机演示模式，不支持上传附件（启动 server.py 后可用）');
        return;
      }
      var btn = document.querySelector('.modal-foot [data-act="cm-submit"]');
      if(btn){ btn.disabled = true; btn.textContent = '正在上传附件…'; }
      toast('正在上传 ' + q.length + ' 个附件…');
      FA.uploadAll('post').then(function(r){
        if(btn){ btn.disabled = false; btn.textContent = '发布话题'; }
        if(!r || !r.ok){ toast((r && r.error) || '附件上传失败，请重试'); return; }
        doSave(r.attaches || []);
      }, function(){
        if(btn){ btn.disabled = false; btn.textContent = '发布话题'; }
        toast('附件上传失败，请稍后再试');
      });
    }else{
      doSave([]);
    }
  };

  Actions['cm-open'] = function(ds){
    var p = findPost(ds.id);
    if(!p || p.deleted){ toast('这个话题已被删除'); return; }
    C.openId = p.id;
    C.reply = null;
    C.pollPick = {};
    p.views = (p.views || 0) + 1;
    /* 修订 313：访客只读，不触发需登录的 KV 写入（避免无意义 403） */
    if(isServer() && Net.token) Net.req('kv', { method: 'POST', body: { ns: NS, k: 'post_' + p.id, v: p } }).catch(function(){});
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('msg') : '') + '话题详情</h3><button class="x" data-act="cm-close" aria-label="关闭">×</button></div>' + detailHtml(p), true);
    var box = document.querySelector('#modal-host .modal');
    if(box) box.classList.add('cm-detail-modal');
  };
  Actions['cm-close'] = function(){
    C.openId = null; C.reply = null;
    if(window.FA) FA.clear('comment');
    closeModal();
    /* 关掉详情后刷新列表中的浏览/回复数字 */
    if(App.route === 'community' || App.route === 'wbcommunity') App.render();
  };
  Actions['cm-like'] = function(ds){
    if(!requireLogin()) return;
    var p = findPost(ds.id);
    if(!p) return;
    var me = meName();
    p.likes = p.likes || [];
    var i = p.likes.indexOf(me);
    if(i > -1) p.likes.splice(i, 1); else p.likes.push(me);
    Social.putPost(p).then(function(){
      if(i < 0) pulseLike(ds);
      refreshDetail();
      Social.syncBadges(me);
    }, function(e){ toast(e.message || '操作失败'); });
  };
  Actions['cm-react'] = function(ds){
    if(!requireLogin()) return;
    var p = findPost(ds.id);
    if(!p) return;
    var me = meName();
    p.reacts = p.reacts || {};
    p.reacts[ds.k] = p.reacts[ds.k] || [];
    var arr = p.reacts[ds.k], i = arr.indexOf(me);
    if(i > -1) arr.splice(i, 1); else arr.push(me);
    if(!arr.length) delete p.reacts[ds.k];
    Social.putPost(p).then(function(){
      if(window.Realtime && Realtime.isLive()) Realtime.send({ type: 'react', k: ds.k });
      refreshDetail();
      Social.syncBadges(me);
    });
  };
  Actions['cm-mark'] = function(ds){
    if(!requireLogin()) return;
    var prof = Social.ensureMe();
    if(!prof) return;
    var i = prof.marks.indexOf(ds.id);
    if(i > -1) prof.marks.splice(i, 1); else prof.marks.push(ds.id);
    Social.putUser(prof).then(function(){
      toast(i > -1 ? '已取消收藏' : '已收藏，可在「我的成长」查看');
      refreshDetail();
    });
  };
  Actions['cm-best'] = function(ds){
    if(!requireLogin()) return;
    var p = findPost(ds.pid || C.openId);
    if(!p) return;
    var me = meName();
    if(p.author !== me && !isAdmin()){ toast('只有话题作者或管理员可以采纳最佳答案'); return; }
    var cur = Social.bestOf(p.id);
    if(cur && cur.cid === ds.id){
      Social.putBest(p.id, { cid: '', by: me, at: '' }).then(function(){
        toast('已取消最佳答案');
        refreshDetail();
      }, function(e){ toast(e.message || '操作失败'); });
    }else{
      Social.putBest(p.id, { cid: ds.id, by: me, at: nowIso() }).then(function(){
        toast('已采纳为最佳答案');
        refreshDetail();
        Social.syncBadges(me);
        if(typeof window.confetti === 'function') window.confetti(12);
      }, function(e){ toast(e.message || '操作失败'); });
    }
  };
  Actions['cm-share'] = function(ds){
    var url = postUrl(ds.id);
    copyText(url, '话题链接已复制，发给同事即可直达');
  };
  Actions['cm-cshare'] = function(ds){
    var url = postUrl(ds.pid) + '&cmt=' + encodeURIComponent(ds.id || '');
    copyText(url, '楼层链接已复制，打开即可定位到这条回复');
  };
  function copyText(txt, msg){
    try{
      if(navigator.clipboard && window.isSecureContext){
        navigator.clipboard.writeText(txt).then(function(){ toast(msg || '已复制'); });
      }else{
        var ta = document.createElement('textarea');
        ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
        toast(msg || '已复制');
      }
    }catch(e){ toast('复制失败，请手动复制地址栏链接'); }
  }
  function pulseLike(ds){
    var el = document.querySelector('[data-act="cm-like"][data-id="' + ds.id + '"]');
    if(el){ el.classList.add('pop'); setTimeout(function(){ el.classList.remove('pop'); }, 420); }
  }
  Actions['cm-del'] = function(ds){
    var p = findPost(ds.id);
    if(!p) return;
    if(p.author !== meName() && !isAdmin()){ toast('只能删除自己的话题'); return; }
    if(!window.confirm('确定删除这个话题吗？删除后将不再显示在列表中。')) return;
    var byAdmin = p.author !== meName() && isAdmin();
    p.deleted = true;
    Social.putPost(p).then(function(){
      if(byAdmin){
        logGov('post_delete', '删除话题', { target: 'post', targetId: p.id, pid: p.id, title: p.title, detail: '管理员删除他人话题', before: '正常显示', after: '已删除（进回收站）' });
      }
      toast('话题已删除');
      C.openId = null;
      closeModal();
      App.render();
    });
  };
  Actions['cm-mod'] = function(ds){
    if(!isAdmin()){ toast('只有管理员可以执行该操作'); return; }
    var p = findPost(ds.id);
    if(!p) return;
    var before = '', after = '', act = '', label = '';
    if(ds.op === 'pin'){ before = p.pinned ? '已置顶' : '未置顶'; p.pinned = !p.pinned; after = p.pinned ? '已置顶' : '未置顶'; act = 'pin'; label = p.pinned ? '置顶话题' : '取消置顶'; }
    if(ds.op === 'ess'){ before = p.essence ? '精华' : '普通'; p.essence = !p.essence; after = p.essence ? '精华' : '普通'; act = 'essence'; label = p.essence ? '设为精华' : '取消精华'; }
    if(ds.op === 'lock'){ before = p.locked ? '已锁定' : '可回复'; p.locked = !p.locked; after = p.locked ? '已锁定' : '可回复'; act = 'lock'; label = p.locked ? '锁定话题' : '解除锁定'; }
    Social.putPost(p).then(function(){
      logGov(act, label, { target: 'post', targetId: p.id, pid: p.id, title: p.title, before: before, after: after, detail: label });
      toast(label + '成功');
      refreshDetail();
    });
  };
  /* v17.0：移动板块（删改移帖中的「移帖」） */
  Actions['cm-move'] = function(ds){
    if(!isAdmin()){ toast('只有管理员可以移动话题'); return; }
    var p = findPost(ds.id);
    if(!p) return;
    var opts = Object.keys(BOARDS).filter(function(b){ return b !== 'wb'; }).map(function(b){
      return '<option value="' + b + '"' + (b === p.board ? ' selected' : '') + '>' + esc(BOARDS[b].name) + '</option>';
    }).join('');
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('loop') : '') + '移动话题 · 更改所属板块</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="cm-form"><div class="cm-form-tip">' + (window.icon ? icon('shield') : '') + '当前板块：<b>' + esc((BOARDS[p.board] || {}).name || p.board) + '</b>。移动后会写入治理日志，并在话题卡片上显示新板块。</div>'
      + '<div class="cm-form-row"><label for="cm-mv-board">移动到</label><select id="cm-mv-board">' + opts + '</select></div>'
      + '<div class="cm-form-row" id="cm-mv-subrow"><label>电脑技术 · 二级分类</label><div class="cm-fsubs">'
      + TECH_SUBS.filter(function(x){ return x.k !== 'all'; }).map(function(x){ return '<button type="button" class="cm-fsub" data-act="cm-mv-subpick" data-s="' + x.k + '">' + esc(x.name) + '</button>'; }).join('')
      + '</div></div>'
      + '<div class="modal-foot"><button type="button" class="btn" data-act="close-modal">取消</button>'
      + '<button type="button" class="btn primary" data-act="cm-move-save" data-id="' + esc(p.id) + '" data-s="' + esc(p.board === 'tech' ? techSubOf(p) : '') + '">确认移动</button></div></div>');
    var sel = document.getElementById('cm-mv-board');
    function sync(){ var r = document.getElementById('cm-mv-subrow'); if(r) r.classList.toggle('hidden', sel.value !== 'tech'); }
    if(sel){ sel.addEventListener('change', sync); sync(); }
  };
  Actions['cm-mv-subpick'] = function(ds, el){
    var box = document.querySelector('#cm-mv-subrow .cm-fsubs');
    if(!box) return;
    box.querySelectorAll('.cm-fsub').forEach(function(b){ b.classList.toggle('on', b === el || b.getAttribute('data-s') === ds.s); });
    var save = document.querySelector('[data-act="cm-move-save"]');
    if(save) save.setAttribute('data-s', ds.s);
  };
  Actions['cm-move-save'] = function(ds){
    if(!isAdmin()) return;
    var p = findPost(ds.id);
    if(!p) return;
    var nb = (document.getElementById('cm-mv-board') || {}).value || p.board;
    var nsub = '';
    if(nb === 'tech'){
      var save = document.querySelector('[data-act="cm-move-save"]');
      nsub = (save && save.getAttribute('data-s')) || (p.board === 'tech' ? techSubOf(p) : 'net');
    }
    if(nb === p.board && nsub === (p.board === 'tech' ? techSubOf(p) : '')){ toast('板块没有变化'); return; }
    var before = (BOARDS[p.board] || {}).name || p.board;
    p.board = nb;
    if(nb === 'tech') p.sub = nsub; else delete p.sub;
    Social.putPost(p).then(function(){
      var after = (BOARDS[nb] || {}).name || nb;
      logGov('post_move', '移动话题', { target: 'post', targetId: p.id, pid: p.id, title: p.title, before: before, after: after + (nb === 'tech' ? ' / ' + ((TECH_SUBS.filter(function(x){ return x.k === nsub; })[0] || {}).name || nsub) : ''), detail: '板块由「' + before + '」调整为「' + after + '」' });
      closeModal();
      toast('已移动到「' + after + '」');
      App.render();
    }, function(e){ toast(e.message || '移动失败'); });
  };
  Actions['cm-poll-pick'] = function(ds){
    var pl = Social.polls[ds.pid];
    if(!pl) return;
    if(!requireLogin()) return;
    if(pl.closesAt && new Date(pl.closesAt).getTime() < Date.now()){ toast('投票已结束'); return; }
    var i = parseInt(ds.i, 10);
    var cur = (C.pollPick[pl.id] || []).slice();
    if(pl.multi){
      var k = cur.indexOf(i);
      if(k > -1) cur.splice(k, 1); else cur.push(i);
    }else{
      cur = [i];
    }
    C.pollPick[pl.id] = cur;
    refreshDetail();
  };
  Actions['cm-poll-vote'] = function(ds){
    if(!requireLogin()) return;
    var pl = Social.polls[ds.pid];
    if(!pl) return;
    var pick = C.pollPick[pl.id];
    if(!pick || !pick.length){ toast('先选择一个选项再投票'); return; }
    if(pl.closesAt && new Date(pl.closesAt).getTime() < Date.now()){ toast('投票已结束'); return; }
    var me = meName();
    pl.votes = pl.votes || {};
    pl.votes[me] = pick.slice();
    Social.putPoll(pl).then(function(){
      toast('投票成功，感谢参与');
      C.pollPick[pl.id] = null;
      refreshDetail();
      Social.syncBadges(me);
      if(typeof window.confetti === 'function') window.confetti(18);
    }, function(e){ toast(e.message || '投票失败'); });
  };

  Actions['cm-csend'] = function(ds){
    if(!requireLogin()) return;
    var p = findPost(ds.pid);
    if(!p) return;
    if(p.locked){ toast('该话题已锁定，回帖框只读；请管理员解锁后再回复'); return; }
    var ta = document.getElementById('cm-c-input');
    var text = ((ta ? ta.value : '') || '').trim();
    var q = (window.FA ? FA.list('comment') : []);
    if(!text && !q.length){ toast('先写点内容或添加附件再发表'); return; }
    if(text.length > 800){ toast('评论最多 800 字'); return; }
    if(text){
      var hit = checkText(text);
      if(hit){ toast('评论包含不友善用语「' + hit + '」，请修改后再发表'); return; }
    }
    var save = function(attaches){
      var arr = (Social.cmts[p.id] || []).slice();
      var c = {
        id: 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        author: meName(), at: nowIso(), text: text || '', parent: '', likes: [], reacts: {}
      };
      if(attaches && attaches.length) c.attaches = attaches;
      if(C.reply && C.reply.postId === p.id && C.reply.cid) c.parent = C.reply.cid;
      arr.push(c);
      Social.putComments(p.id, arr).then(function(){
        C.reply = null;
        if(ta) ta.value = '';
        if(window.FA) FA.clear('comment');
        refreshDetail(true);
        setTimeout(function(){
          var node = document.getElementById('cmc-' + c.id);
          if(node && node.scrollIntoView) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 60);
        Social.syncBadges(meName());
        if(typeof window.confetti === 'function') window.confetti(10);
      }, function(e){ toast(e.message || '评论保存失败'); });
    };
    if(q.length){
      if(!(isServer() && Net.uploadXhr)){ toast('当前为单机演示模式，不支持上传附件'); return; }
      var btn = document.querySelector('.cm-c-formbar [data-act="cm-csend"]');
      if(btn){ btn.disabled = true; btn.textContent = '正在上传附件…'; }
      FA.uploadAll('comment').then(function(r){
        if(btn){ btn.disabled = false; btn.textContent = '发表评论'; }
        if(!r || !r.ok){ toast((r && r.error) || '附件上传失败，请重试'); return; }
        save(r.attaches || []);
      }, function(){
        if(btn){ btn.disabled = false; btn.textContent = '发表评论'; }
        toast('附件上传失败，请稍后再试');
      });
    }else{
      save([]);
    }
  };
  Actions['cm-creply'] = function(ds){
    if(!requireLogin()) return;
    var p = findPost(C.openId);
    if(!p) return;
    var arr = Social.cmts[p.id] || [];
    var c = null;
    for(var i = 0; i < arr.length; i++) if(arr[i].id === ds.id) c = arr[i];
    if(!c) return;
    C.reply = { postId: p.id, cid: c.id, author: c.author };
    refreshDetail(true);
    var ta = document.getElementById('cm-c-input');
    if(ta && !ta.value) ta.placeholder = '回复 @' + c.author + '：' + String(c.text || '').slice(0, 36) + '…';
  };
  Actions['cm-reply-cancel'] = function(){ C.reply = null; refreshDetail(true); };
  Actions['cm-fold'] = function(ds){
    C.collapse[ds.id] = !C.collapse[ds.id];
    refreshDetail();
  };
  Actions['cm-clike'] = function(ds){
    if(!requireLogin()) return;
    var p = findPost(C.openId);
    if(!p) return;
    var arr = Social.cmts[p.id] || [];
    var c = null;
    for(var i = 0; i < arr.length; i++) if(arr[i].id === ds.id) c = arr[i];
    if(!c) return;
    var me = meName();
    c.likes = c.likes || [];
    var k = c.likes.indexOf(me);
    if(k > -1) c.likes.splice(k, 1); else c.likes.push(me);
    Social.putComments(p.id, arr).then(function(){
      refreshDetail();
      Social.syncBadges(me);
    });
  };
  Actions['cm-creact'] = function(ds){
    if(!requireLogin()) return;
    var p = findPost(C.openId);
    if(!p) return;
    var arr = Social.cmts[p.id] || [];
    var c = null;
    for(var i = 0; i < arr.length; i++) if(arr[i].id === ds.id) c = arr[i];
    if(!c) return;
    var me = meName();
    c.reacts = c.reacts || {};
    c.reacts[ds.k] = c.reacts[ds.k] || [];
    var k = c.reacts[ds.k].indexOf(me);
    if(k > -1) c.reacts[ds.k].splice(k, 1); else c.reacts[ds.k].push(me);
    if(!c.reacts[ds.k].length) delete c.reacts[ds.k];
    Social.putComments(p.id, arr).then(function(){
      if(window.Realtime && Realtime.isLive()) Realtime.send({ type: 'react', k: ds.k });
      refreshDetail();
      Social.syncBadges(me);
    });
  };
  Actions['cm-cdel'] = function(ds){
    var p = findPost(C.openId);
    if(!p) return;
    var arr = Social.cmts[p.id] || [];
    var c = null;
    for(var i = 0; i < arr.length; i++) if(arr[i].id === ds.id) c = arr[i];
    if(!c) return;
    if(c.author !== meName() && !isAdmin()){ toast('只能删除自己的评论'); return; }
    if(!window.confirm('删除这条评论？它下面的回复仍会保留，管理员可在回收站恢复。')) return;
    c.deleted = true;
    Social.putComments(p.id, arr).then(function(){
      toast('评论已删除');
      refreshDetail();
    });
  };
  Actions['cm-cedit'] = function(ds){
    var p = findPost(C.openId || ds.pid);
    if(!p) return;
    var arr = Social.cmts[p.id] || [];
    var c = null;
    for(var i = 0; i < arr.length; i++) if(arr[i].id === ds.id) c = arr[i];
    if(!c) return;
    if(c.author !== meName() && !isAdmin()){ toast('只能编辑自己的评论'); return; }
    openModal('<div class="modal-head"><h3>编辑评论</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="cm-form"><div class="cm-form-row"><label for="cm-cedit-text">评论内容</label>'
      + '<textarea id="cm-cedit-text" rows="6" maxlength="4000">' + esc(c.text || '') + '</textarea></div>'
      + '<div class="modal-foot"><button type="button" class="btn" data-act="close-modal">取消</button>'
      + '<button type="button" class="btn primary" data-act="cm-csave" data-id="' + esc(c.id) + '" data-pid="' + esc(p.id) + '">保存修改</button></div></div>');
  };
  Actions['cm-csave'] = function(ds){
    var text = String((document.getElementById('cm-cedit-text') || {}).value || '').trim();
    if(!text) return toast('评论内容不能为空');
    var done = function(){
      var arr = Social.cmts[ds.pid] || [];
      for(var i = 0; i < arr.length; i++) if(arr[i].id === ds.id){ arr[i].text = text; arr[i].updatedAt = nowIso(); }
      closeModal();
      toast('评论已保存');
      refreshDetail();
      if(ME && typeof ME.data !== 'undefined') ME.data = null;
    };
    if(isServer() && window.Net && Net.mode === 'server'){
      Net.req('reply/self-op', { method: 'POST',
        body: { id: ds.id, pid: ds.pid, src: 'social', op: 'edit', text: text } }).then(function(d){
        if(!d || !d.ok) return toast((d && d.error) || '保存失败');
        done();
      });
    } else {
      done();
      Social.putComments(ds.pid, Social.cmts[ds.pid] || []);
    }
  };
  Actions['cm-report'] = function(ds){
    if(!requireLogin()) return;
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('shield') : '') + '举报内容</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="cm-form"><div class="cm-form-row"><label for="cm-rp-reason">举报原因</label>'
      + '<select id="cm-rp-reason"><option>广告灌水</option><option>与学习无关</option><option>人身攻击或不友善</option><option>泄露个人隐私</option><option>涉嫌侵权</option><option>其他</option></select></div>'
      + '<div class="cm-form-row"><label for="cm-rp-note">补充说明（可选）</label><textarea id="cm-rp-note" rows="3" maxlength="200" placeholder="简单说明问题所在，方便管理员快速判断"></textarea></div>'
      + '<div class="cm-form-tip">' + (window.icon ? icon('shield') : '') + '举报信息仅管理员可见，请如实说明。恶意举报会影响你的社区信用。</div>'
      + '<div class="modal-foot"><button type="button" class="btn" data-act="close-modal">取消</button>'
      + '<button type="button" class="btn primary" data-act="cm-report-send" data-type="' + esc(ds.type) + '" data-id="' + esc(ds.id) + '" data-pid="' + esc(ds.pid || '') + '">提交举报</button></div></div>');
  };
  Actions['cm-report-send'] = function(ds){
    if(!requireLogin()) return;
    var reason = (document.getElementById('cm-rp-reason') || {}).value || '其他';
    var note = ((document.getElementById('cm-rp-note') || {}).value || '').trim();
    var rep = { id: 'rp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type: ds.type, targetId: ds.id, postId: ds.pid || '', by: meName(), reason: reason, note: note, at: nowIso(), status: 'open' };
    Social.putReport(rep).then(function(){
      closeModal();
      toast('举报已提交，管理员会尽快处理');
    }, function(e){ toast(e.message || '提交失败'); });
  };

  /* ==========================================================
     v12.0 社区增强：提醒 / 关注 / 历史 / 签到 / 审核 / 回收站 / 备份体检
     ========================================================== */
  Actions['cm-watch'] = function(ds){
    if(!requireLogin()) return;
    var prof = Social.ensureMe();
    if(!prof) return;
    if(!Array.isArray(prof.watch)) prof.watch = [];
    var i = prof.watch.indexOf(ds.id);
    if(i > -1) prof.watch.splice(i, 1); else prof.watch.push(ds.id);
    var nowWatching = i < 0;
    Social.putUser(prof).then(function(){
      toast(nowWatching ? '已关注，这个话题有新回复会在「互动提醒」里提示你' : '已取消关注');
      refreshDetail();
    }, function(e){ toast(e.message || '操作失败'); });
  };
  Actions['cm-hist'] = function(ds){
    var p = findPost(ds.id);
    if(!p) return;
    var hist = p.history || [];
    var html = hist.length ? hist.slice().reverse().map(function(h, i){
      return '<div class="cm-hist-item"><div class="cm-hist-t">第 ' + (hist.length - i) + ' 次修改前 · ' + ago(h.at) + '</div>'
        + '<b>' + esc(h.title || '') + '</b>'
        + '<div class="cm-hist-b">' + esc(String(h.body || '').slice(0, 800)) + (String(h.body || '').length > 800 ? '…' : '') + '</div></div>';
    }).join('') : '<div class="empty">这个话题还没有修改记录</div>';
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('doc') : '') + '编辑历史 <small>' + esc(p.title || '') + '</small></h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="cm-hist">' + html + '</div><div class="modal-foot"><button class="btn" data-act="close-modal">关闭</button></div>');
  };
  Actions['cm-checkin'] = function(){
    if(!requireLogin()) return;
    var prof = Social.ensureMe();
    if(!prof) return;
    var today = new Date(), key = ymd(today);
    var ck = prof.checkin || { last: '', days: 0, streak: 0 };
    if(ck.last === key){ toast('今天已经签到过啦，明天再来'); return; }
    var yk = ymd(new Date(today.getTime() - 86400000));
    ck.streak = (ck.last === yk) ? ((ck.streak || 0) + 1) : 1;
    ck.days = (ck.days || 0) + 1;
    ck.last = key;
    prof.checkin = ck;
    Social.putUser(prof).then(function(){
      toast('签到成功，已坚持 ' + ck.streak + ' 天');
      if(typeof window.confetti === 'function') window.confetti(14);
      Social.syncBadges(meName());
      App.render();
    }, function(e){ toast(e.message || '签到失败'); });
  };

  var NTF_LABEL = { reply: '回复了你', mention: '提到了你', watch: '关注的话题有新回复' };
  function ntfHtml(list){
    if(!list.length){
      return '<div class="cm-c-empty">' + (window.icon ? icon('bell') : '') + '<b>暂时没有互动提醒</b><span>有人回复你的话题、回复你的评论、@你，或你关注的话题有新回复时，会出现在这里</span></div>';
    }
    return '<div class="cm-ntf-list">' + list.slice(0, 80).map(function(n){
      return '<button type="button" class="cm-ntf-item' + (n.unread ? ' unread' : '') + '" data-act="cm-ntf-open" data-id="' + esc(n.postId) + '">'
        + avatar(n.by, 'sm')
        + '<span class="cm-ntf-main">'
        +   '<span class="cm-ntf-h"><b>' + esc(n.by) + '</b><i class="cm-ntf-kind">' + esc(NTF_LABEL[n.kind] || '互动') + '</i><time>' + ago(n.at) + '</time></span>'
        +   '<span class="cm-ntf-t">' + esc(n.title) + '</span>'
        +   '<span class="cm-ntf-x">' + esc(n.text) + '</span>'
        + '</span>'
        + (n.unread ? '<i class="cm-ntf-dot" aria-label="未读"></i>' : '')
        + '</button>';
    }).join('') + '</div>';
  }
  Actions['cm-ntf'] = function(){
    if(!requireLogin()) return;
    var list = Social.notifications();
    var hasUnread = list.some(function(n){ return n.unread; });
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('bell') : '') + '互动提醒' + (hasUnread ? ' <small>' + list.filter(function(n){ return n.unread; }).length + ' 条未读</small>' : '') + '</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="cm-ntf-wrap">'
      + (list.length ? '<div class="cm-ntf-tip">回复我的话题 / 回复我的评论 / @我 / 我关注的话题有新回复时，会在这里提醒你。</div>' : '')
      + ntfHtml(list) + '</div>'
      + '<div class="modal-foot">'
      + '<button type="button" class="btn ghost" data-act="route" data-route="notices">' + (window.icon ? icon('bell') : '') + '查看全部通知 →</button>'
      + (hasUnread ? '<button type="button" class="btn" data-act="cm-ntf-read">全部标为已读</button>' : '')
      + '<button type="button" class="btn primary" data-act="close-modal">关闭</button></div>');
  };
  Actions['cm-ntf-read'] = function(){
    var prof = Social.ensureMe();
    if(!prof) return;
    prof.ntfReadAt = nowIso();
    Social.putUser(prof).then(function(){ toast('已全部标为已读'); closeModal(); App.render(); }, function(e){ toast(e.message || '操作失败'); });
  };
  Actions['cm-ntf-open'] = function(ds){
    var prof = Social.ensureMe();
    if(prof){ prof.ntfReadAt = nowIso(); Social.putUser(prof).catch(function(){}); }
    closeModal();
    if(App.route === 'community' || App.route === 'wbcommunity') App.render();
    else location.hash = '#/community';
    setTimeout(function(){ Actions['cm-open']({ id: ds.id }); }, 90);
  };

  /* ---- 管理员：举报处理 / 回收站 / 数据体检 / 导出备份 ---- */
  function repListHtml(){
    var list = Object.keys(Social.reports || {}).map(function(k){ return Social.reports[k]; }).filter(Boolean)
      .sort(function(a, b){
        var ao = (a.status || 'open') === 'open' ? 0 : 1, bo = (b.status || 'open') === 'open' ? 0 : 1;
        if(ao !== bo) return ao - bo;
        return String(b.at || '').localeCompare(String(a.at || ''));
      });
    if(!list.length) return '<div class="empty">还没有收到举报，社区很干净</div>';
    return '<div class="cm-modq-list">' + list.map(function(r){
      var st = r.status || 'open';
      var target = r.type === 'post' ? '话题' : '评论';
      var title = '';
      if(r.type === 'post' && Social.posts[r.targetId]) title = Social.posts[r.targetId].title;
      if(r.type === 'comment'){
        var cp = Social.posts[r.postId];
        var cc = (Social.cmts[r.postId] || []).filter(function(x){ return x.id === r.targetId; })[0];
        title = (cp ? cp.title : '') + (cc ? ' · 「' + String(cc.text || '').slice(0, 30) + '」' : '');
      }
      return '<div class="cm-modq-item st-' + esc(st) + '">'
        + '<div class="cm-modq-h"><b>' + target + '被举报：' + esc(r.reason || '其他') + '</b><i>' + (st === 'open' ? '待处理' : st === 'resolved' ? '已处理' : '已忽略') + '</i></div>'
        + '<div class="cm-modq-meta">' + esc(r.by || '') + ' · ' + ago(r.at) + ' · ' + esc(title || r.targetId || '') + '</div>'
        + (r.note ? '<div class="cm-modq-note">' + esc(r.note) + '</div>' : '')
        + '<div class="cm-modq-ops">'
        +   ((r.postId || r.type === 'post') ? '<button type="button" class="btn xs ghost" data-act="cm-rp-goto" data-pid="' + esc(r.postId || r.targetId) + '">查看话题</button>' : '')
        +   (st !== 'resolved' ? '<button type="button" class="btn xs primary" data-act="cm-rp-set" data-id="' + esc(r.id) + '" data-st="resolved">标记已处理</button>' : '')
        +   (st !== 'dismissed' ? '<button type="button" class="btn xs ghost" data-act="cm-rp-set" data-id="' + esc(r.id) + '" data-st="dismissed">忽略</button>' : '')
        +   (st === 'open' ? '<button type="button" class="btn xs danger" data-act="cm-rp-del" data-id="' + esc(r.id) + '">删除内容</button>' : '')
        + '</div></div>';
    }).join('') + '</div>';
  }
  Actions['cm-modq'] = function(){
    if(!isAdmin()){ toast('只有管理员可以查看审核队列'); return; }
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('shield') : '') + '审核中心 · 举报处理</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="cm-modq">' + repListHtml() + '</div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">关闭</button></div>');
  };
  Actions['cm-rp-set'] = function(ds){
    if(!isAdmin()) return;
    var r = Social.reports[ds.id];
    if(!r) return;
    r.status = ds.st;
    r.handledBy = meName(); r.handledAt = nowIso();
    Social.putReport(r).then(function(){
      logGov(ds.st === 'resolved' ? 'report_resolve' : 'report_dismiss', ds.st === 'resolved' ? '举报·标记已处理' : '举报·忽略', { target: 'report', targetId: r.id, reportId: r.id, pid: r.postId || (r.type === 'post' ? r.targetId : ''), title: r.reason || '举报', detail: (r.type === 'post' ? '话题' : '评论') + '举报：' + (r.reason || '') + (ds.st === 'resolved' ? ' → 已处理' : ' → 忽略') });
      toast(ds.st === 'resolved' ? '已标记为已处理' : '已忽略该举报');
      Actions['cm-modq']();
    }, function(e){ toast(e.message || '操作失败'); });
  };
  Actions['cm-rp-del'] = function(ds){
    if(!isAdmin()) return;
    var r = Social.reports[ds.id];
    if(!r) return;
    var chain;
    if(r.type === 'post'){
      var p = Social.posts[r.targetId];
      if(!p){ toast('话题不存在'); return; }
      p.deleted = true;
      chain = Social.putPost(p);
    }else{
      var pid = r.postId || r.targetId;
      var arr = (Social.cmts[pid] || []).slice();
      var c = arr.filter(function(x){ return x.id === r.targetId; })[0];
      if(!c){ toast('评论不存在'); return; }
      c.deleted = true;
      chain = Social.putComments(pid, arr);
    }
    chain.then(function(){
      r.status = 'resolved'; r.handledBy = meName(); r.handledAt = nowIso();
      return Social.putReport(r);
    }).then(function(){
      logGov('report_delete', '举报·删除违规内容', { target: r.type, targetId: r.targetId, reportId: r.id, pid: r.postId || (r.type === 'post' ? r.targetId : ''), title: (r.type === 'post' ? '话题' : '评论') + ' · ' + (r.reason || ''), before: '正常显示', after: '已删除（进回收站，可申诉恢复）', detail: '根据举报删除违规' + (r.type === 'post' ? '话题' : '评论') + '，举报原因：' + (r.reason || '') });
      toast('已删除违规内容并标记为已处理，作者可在「审核与申诉」中申诉');
      Actions['cm-modq']();
    }, function(e){ toast(e.message || '操作失败'); });
  };
  Actions['cm-rp-goto'] = function(ds){
    closeModal();
    if(App.route !== 'community' && App.route !== 'wbcommunity') location.hash = '#/community';
    setTimeout(function(){ Actions['cm-open']({ id: ds.pid }); }, 90);
  };
  Actions['cm-recycle'] = function(){
    if(!isAdmin()){ toast('只有管理员可以打开回收站'); return; }
    var posts = Object.keys(Social.posts).map(function(id){ return Social.posts[id]; }).filter(function(p){ return p && p.deleted; });
    var cmts = [];
    Object.keys(Social.cmts).forEach(function(pid){
      (Social.cmts[pid] || []).forEach(function(c){ if(c && c.deleted) cmts.push({ pid: pid, c: c }); });
    });
    var ph = posts.length ? posts.map(function(p){
      return '<div class="cm-modq-item"><div class="cm-modq-h"><b>' + esc(p.title || '未命名话题') + '</b><i>已删除话题</i></div>'
        + '<div class="cm-modq-meta">' + esc(p.author || '') + ' · ' + ago(p.at) + '</div>'
        + '<div class="cm-modq-ops"><button type="button" class="btn xs primary" data-act="cm-restore-post" data-id="' + esc(p.id) + '">恢复话题</button>'
        + '<button type="button" class="btn xs danger" data-act="cm-purge-post" data-id="' + esc(p.id) + '">彻底删除</button></div></div>';
    }).join('') : '<div class="empty">没有已删除的话题</div>';
    var ch = cmts.length ? cmts.slice(0, 60).map(function(o){
      var p2 = Social.posts[o.pid];
      return '<div class="cm-modq-item"><div class="cm-modq-h"><b>' + esc(String(o.c.text || '').slice(0, 40) || '（空内容）') + '</b><i>已删除评论</i></div>'
        + '<div class="cm-modq-meta">' + esc(o.c.author || '') + ' · ' + ago(o.c.at) + (p2 ? ' · 话题：' + esc(String(p2.title || '').slice(0, 20)) : '') + '</div>'
        + '<div class="cm-modq-ops"><button type="button" class="btn xs primary" data-act="cm-restore-cmt" data-pid="' + esc(o.pid) + '" data-id="' + esc(o.c.id) + '">恢复评论</button>'
        + '<button type="button" class="btn xs danger" data-act="cm-purge-cmt" data-pid="' + esc(o.pid) + '" data-id="' + esc(o.c.id) + '">彻底删除</button></div></div>';
    }).join('') : '<div class="empty">没有已删除的评论</div>';
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('loop') : '') + '回收站 · 误删可恢复</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="cm-modq"><h4 class="cm-modq-sec">话题（' + posts.length + '）</h4>' + ph
      + '<h4 class="cm-modq-sec">评论（' + cmts.length + '）</h4>' + ch + '</div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">关闭</button></div>');
  };
  Actions['cm-restore-post'] = function(ds){
    if(!isAdmin()) return;
    var p = findPost(ds.id);
    if(!p) return;
    p.deleted = false;
    Social.putPost(p).then(function(){
      logGov('restore_post', '恢复话题', { target: 'post', targetId: p.id, pid: p.id, title: p.title, before: '已删除', after: '已恢复', detail: '从回收站恢复话题' });
      toast('话题已恢复'); Actions['cm-recycle']();
    }, function(e){ toast(e.message || '恢复失败'); });
  };
  Actions['cm-restore-cmt'] = function(ds){
    if(!isAdmin()) return;
    var arr = (Social.cmts[ds.pid] || []).slice();
    var c = arr.filter(function(x){ return x.id === ds.id; })[0];
    if(!c){ toast('评论不存在'); return; }
    c.deleted = false;
    Social.putComments(ds.pid, arr).then(function(){
      logGov('restore_cmt', '恢复评论', { target: 'comment', targetId: c.id, pid: ds.pid, title: String(c.text || '').slice(0, 40), before: '已删除', after: '已恢复', detail: '从回收站恢复评论' });
      toast('评论已恢复'); Actions['cm-recycle']();
    }, function(e){ toast(e.message || '恢复失败'); });
  };
  /* 管理员彻底删除：物理移除 KV 记录，不可恢复 */
  Actions['cm-purge-post'] = function(ds){
    if(!isAdmin()) return;
    var p = findPost(ds.id);
    if(!p) return;
    if(!window.confirm('彻底删除话题「' + (p.title || '未命名') + '」？\n\n'
      + '话题、评论、附件及相关记录将一并物理删除，不可恢复。\n确定继续？')) return;
    Net.req('admin/purge', { method: 'POST', body: { ns: 'social', k: 'post_' + p.id,
      reason: '管理员彻底删除话题：' + (p.title || p.id) } }).then(function(r){
      if(!r || !r.ok){ toast('删除失败：' + ((r && r.error) || '网络错误')); return; }
      delete Social.posts[p.id];
      delete Social.cmts[p.id];
      logGov('purge_post', '彻底删除话题', { target: 'post', targetId: p.id, pid: p.id, title: p.title, detail: '物理删除，不可恢复' });
      toast('已彻底删除'); C.openId = null; Actions['cm-recycle']();
    });
  };
  Actions['cm-purge-cmt'] = function(ds){
    if(!isAdmin()) return;
    if(!window.confirm('彻底删除这条评论？\n物理移除后不可恢复，确定继续？')) return;
    Net.req('admin/purge', { method: 'POST', body: { ns: 'social', k: 'cmt_' + ds.pid, cmt_id: ds.id,
      reason: '管理员彻底删除评论' } }).then(function(r){
      if(!r || !r.ok){ toast('删除失败：' + ((r && r.error) || '网络错误')); return; }
      var arr = (Social.cmts[ds.pid] || []).filter(function(x){ return x.id !== ds.id; });
      if(arr.length) Social.cmts[ds.pid] = arr; else delete Social.cmts[ds.pid];
      logGov('purge_cmt', '彻底删除评论', { target: 'comment', targetId: ds.id, pid: ds.pid, detail: '物理删除，不可恢复' });
      toast('已彻底删除'); Actions['cm-recycle']();
    });
  };
  Actions['cm-health'] = function(){
    if(!isAdmin()){ toast('只有管理员可以执行数据体检'); return; }
    if(!(isServer() && Net.req)){ toast('数据体检仅在服务器模式可用'); return; }
    toast('正在体检社区数据…');
    Net.req('forum/health').then(function(d){
      if(!d || !d.ok){ toast((d && d.error) || '体检失败'); return; }
      var s = d.summary || {};
      var rows = [
        ['话题', s.topics], ['评论', s.comments], ['投票', s.polls], ['个人资料', s.profiles],
        ['待处理举报', s.reportsOpen], ['最佳答案', s.bestAnswers || 0], ['私信会话', s.dmConversations], ['数据库大小', (s.dbKB || 0) + ' KB'], ['发现问题', s.issues]
      ];
      var body = rows.map(function(r){ return '<div class="cm-hl-row"><span>' + r[0] + '</span><b>' + esc(String(r[1] == null ? '-' : r[1])) + '</b></div>'; }).join('');
      var issues = (d.issues || []).length
        ? '<div class="cm-hl-issues"><b>需要关注：</b><ul>' + d.issues.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>'
        : '<div class="cm-hl-ok">' + (window.icon ? icon('check') : '') + '数据结构完整，引用关系正常。</div>';
      openModal('<div class="modal-head"><h3>' + (window.icon ? icon('chart') : '') + '社区数据体检报告</h3><button class="x" data-act="close-modal">×</button></div>'
        + '<div class="cm-health"><div class="cm-hl-grid">' + body + '</div>' + issues
        + '<div class="cm-hl-at">体检时间：' + esc(d.at || '') + ' · 版本 v' + esc(d.version || '') + '</div></div>'
        + '<div class="modal-foot"><button class="btn primary" data-act="close-modal">知道了</button></div>');
    }, function(){ toast('体检请求失败'); });
  };
  Actions['cm-backup'] = function(){
    if(!isAdmin()){ toast('只有管理员可以导出社区数据'); return; }
    if(!(isServer() && Net.req)){ toast('导出备份仅在服务器模式可用'); return; }
    toast('正在生成社区备份…');
    Net.req('forum/backup').then(function(d){
      if(!d || !d.ok){ toast((d && d.error) || '导出失败'); return; }
      try{
        var blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
        var a = document.createElement('a');
        var dt = new Date();
        a.href = URL.createObjectURL(blob);
        a.download = '燕丹论坛备份_' + ymd(dt) + '_' + pad(dt.getHours()) + pad(dt.getMinutes()) + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function(){ try{ URL.revokeObjectURL(a.href); }catch(e){} }, 2000);
        toast('已导出 ' + (d.keys || 0) + ' 条社区数据（已自动排除 ' + (d.dmSkipped || 0) + ' 条私信）');
      }catch(e){ toast('浏览器不支持直接下载'); }
    }, function(){ toast('导出请求失败'); });
  };

  /* ==========================================================
     个人主页 / 成长徽章 / 贡献榜
     ========================================================== */
  function parseQuery(){
    var out = {};
    String(S.query || '').split('&').forEach(function(kv){
      if(!kv) return;
      var i = kv.indexOf('=');
      var k = i > -1 ? kv.slice(0, i) : kv;
      var v = i > -1 ? kv.slice(i + 1) : '';
      try{ out[decodeURIComponent(k)] = decodeURIComponent(v); }catch(e){ out[k] = v; }
    });
    return out;
  }
  function leaderboard(){
    var names = {};
    Object.keys(Social.posts).forEach(function(id){ var p = Social.posts[id]; if(p && !p.deleted && p.author) names[p.author] = 1; });
    Object.keys(Social.cmts).forEach(function(pid){ (Social.cmts[pid] || []).forEach(function(c){ if(c && !c.deleted && c.author) names[c.author] = 1; }); });
    Object.keys(Social.users).forEach(function(n){ names[n] = 1; });
    if(isServer() && Social.members) Social.members.forEach(function(m){ names[m.name] = 1; });
    var me = meName(); if(me) names[me] = 1;
    return Object.keys(names).map(function(n){
      var s = Social.statsFor(n);
      return { name: n, s: s, lv: Social.levelFor(s), badges: Social.mergeBadges(n).length };
    }).sort(function(a, b){ return b.s.points - a.s.points; });
  }
  function badgesGrid(name){
    var have = {};
    Social.mergeBadges(name).forEach(function(b){ have[b.id] = 1; });
    return BADGES.map(function(b){
      var on = !!have[b.id];
      return '<div class="cm-badge-card' + (on ? ' on' : ' locked') + '" title="' + esc(b.desc) + '">'
        + '<span class="cm-badge-ico">' + (window.icon ? icon(b.icon) : '') + '</span>'
        + '<b>' + esc(b.name) + '</b><span>' + esc(b.desc) + '</span>'
        + (on ? '<i class="cm-badge-on">已获得</i>' : '<i class="cm-badge-lk">未解锁</i>') + '</div>';
    }).join('');
  }

  function pfLoadMedia(){
    if(!window.Net || Net.mode !== 'server') return Promise.resolve(null);
    return Net.req('kv?ns=multimedia').then(function(d){
      pfMedia = (d && d.ok && d.data) ? d.data : {};
      return pfMedia;
    }, function(){ pfMedia = {}; return pfMedia; });
  }

  Views.profile = function(){
    var qs = parseQuery();
    var me = meName();
    var who = qs.u || me;
    var isServerMode = !!(window.Net && Net.mode === 'server');
    if(isServerMode && pfMedia === null){
      pfLoadMedia().then(function(){ if(App.route === 'profile') App.render(); });
    }
    if(!Social.loaded){
      Social.load().then(function(){ if(App.route === 'profile') App.render(); });
      return '<div class="page-head"><div><h1 class="page-title">我的成长</h1><div class="page-sub">正在加载成长档案…</div></div></div><div class="cm-skel"><div class="cm-skel-hero"></div></div>';
    }
    if(!who){
      return '<div class="page-head"><div><h1 class="page-title">我的成长</h1><div class="page-sub">登录后查看信任等级、徽章与收藏</div></div></div>'
        + '<div class="card"><div class="empty"><b>还没有登录</b>登录后即可拥有自己的社区成长档案<Br><br><button class="btn primary" data-act="net-login">登录 / 注册</button></div></div>';
    }
    var isMe = who === me;
    /* v32.5：复用 #/me 的统一汇总（旧版帖、社区/影音回复与评论、待审核标记）；
       ME.data 未就绪时触发 meLoad()，完成后自动重绘本页。 */
    var meData = (typeof ME !== 'undefined' && ME && ME.user === me) ? ME.data : null;
    if(isMe && isServerMode && window.Net && Net.me){
      if(!meData || !ME.at){
        if(!ME.loading && (!ME._pfTried || Date.now() - ME._pfTried > 20000)){
          ME._pfTried = Date.now();
          if(typeof window.meLoad === 'function') window.meLoad();
        }
      }else{
        meData = ME.data;
      }
    }
    if(isMe) Social.syncBadges(me);
    var prof = Social.userProfile(who);
    var blockedThis = (Social.userProfile(me).block || []).indexOf(who) > -1;
    var s = Social.statsFor(who);
    var lv = Social.levelFor(s);
    var next = lv.next;
    var prog = next ? Math.min(100, Math.round((s.points - lv.cur.min) / Math.max(1, next.min - lv.cur.min) * 100)) : 100;
    var badges = Social.mergeBadges(who);
    var myPosts = Object.keys(Social.posts).map(function(id){ return Social.posts[id]; }).filter(function(p){ return p && !p.deleted && p.author === who; }).sort(function(a, b){ return String(b.at).localeCompare(String(a.at)); });
    var marks = (prof.marks || []).map(function(id){ return Social.posts[id]; }).filter(function(p){ return p && !p.deleted; });
    var pendingTag = function(o){
      return /pending|待审/i.test(String((o && (o.status || o.modStatus)) || ''))
        ? '<span style="display:inline-block;padding:1px 6px;border-radius:999px;background:#FFF2CC;color:#9A6700;font-size:11px;margin-right:6px">待审核</span> ' : '';
    };
    /* 旧版归档帖（posts 表）：来自 #/me 的 ME.data.posts，补齐成长页此前漏掉的一类内容 */
    var legacyPosts = (isMe && meData && Array.isArray(meData.posts))
      ? meData.posts.filter(function(p){ return p && (p.src || 'legacy') === 'legacy'; }) : [];
    var myReplies = (isMe && meData && Array.isArray(meData.replies)) ? meData.replies : [];
    var board = leaderboard().slice(0, 8);
    var memberInfo = (Social.members || []).filter(function(m){ return m.name === who; })[0];
    var roleTxt = memberInfo ? ({ admin: '管理员', teacher: '教师', guest: '访客' }[memberInfo.role] || memberInfo.role) : (isServer() ? '社区成员' : '本机用户');
    var subTxt = memberInfo && memberInfo.subject ? memberInfo.subject : '';
    var myMedia = Object.keys(pfMedia || {}).filter(function(k){ return k.indexOf('item_') === 0; })
      .map(function(k){ return Object.assign({ id: k.slice(5) }, pfMedia[k]); })
      .filter(function(p){ return p && !p.deleted && p.author === who; })
      .sort(function(a, b){ return String(b.at || '').localeCompare(String(a.at || '')); });
    var kindCn = { music: '音乐', short: '短视频', doc: '纪录片', movie: '微电影', course: '微课', image: '图片' };
    var canManage = isMe || (window.Net && Net.me && Net.me.role === 'admin');
    var postsHtml = myPosts.length
      ? myPosts.map(function(p){
          var ops = isMe && isServerMode
            ? '<span class="pf-post-ops"><button type="button" class="btn xs ghost" data-act="me-post-edit" data-id="' + esc(p.id) + '" data-src="social">编辑</button>'
              + '<button type="button" class="btn xs danger" data-act="me-post-del" data-id="' + esc(p.id) + '" data-src="social" data-title="' + esc(p.title) + '">删除</button></span>'
            : '';
          return '<div class="pf-post pf-post-row"><button type="button" class="pf-post-link" data-act="sm-post" data-id="' + esc(p.id) + '"><b>' + pendingTag(p) + esc(p.title) + '</b><span>' + boardChip(p.board) + ' · ' + ago(p.at) + ' · ' + ((p.likes || []).length) + ' 赞</span></button>' + ops + '</div>';
        }).join('')
      : '<div class="cm-c-empty"><b>还没有发布话题</b><span>去 nhj 分享你的第一个经验吧</span></div>';
    var legacyHtml = legacyPosts.length
      ? legacyPosts.map(function(p){
          var ops = isMe && isServerMode
            ? '<span class="pf-post-ops"><button type="button" class="btn xs ghost" data-act="me-post-edit" data-id="' + esc(p.id) + '" data-src="legacy">编辑</button>'
              + '<button type="button" class="btn xs danger" data-act="me-post-del" data-id="' + esc(p.id) + '" data-src="legacy" data-title="' + esc(p.title) + '">删除</button></span>'
            : '';
          return '<div class="pf-post pf-extra-row"><button type="button" class="pf-post-link" data-act="me-post" data-id="' + esc(p.id) + '" data-src="legacy"><b>' + pendingTag(p) + esc(p.title) + '</b><span>' + esc(p.board || '教研帖') + ' · ' + ago(p.createdAt || p.at) + ' · ' + (p.replies || 0) + ' 回复</span></button>' + ops + '</div>';
        }).join('')
      : '<div class="cm-c-empty"><b>还没有旧版教研帖</b><span>历史发布的教研帖也会汇总在这里</span></div>';
    var repliesHtml = myReplies.length
      ? myReplies.map(function(r){
          var src = r.src || 'legacy';
          var ops = isMe && isServerMode
            ? '<span class="pf-post-ops"><button type="button" class="btn xs ghost" data-act="me-reply-edit" data-id="' + esc(r.id) + '" data-pid="' + esc(r.pid) + '" data-src="' + esc(src) + '">编辑</button>'
              + '<button type="button" class="btn xs danger" data-act="me-reply-del" data-id="' + esc(r.id) + '" data-pid="' + esc(r.pid) + '" data-src="' + esc(src) + '">删除</button></span>'
            : '';
          return '<div class="pf-post pf-extra-row"><button type="button" class="pf-post-link" data-act="me-post" data-id="' + esc(r.pid) + '" data-src="' + esc(src) + '"><b>' + pendingTag(r) + esc(r.ptitle || '（原帖已删）') + '</b><span>' + esc(String(r.body || '').slice(0, 60)) + ' · ' + ago(r.at) + '</span></button>' + ops + '</div>';
        }).join('')
      : '<div class="cm-c-empty"><b>还没有回复 / 评论</b><span>参与话题讨论或影音评论后会汇总在这里</span></div>';
    var mediaHtml = myMedia.length
      ? myMedia.map(function(it){
          var ops = canManage && isServerMode
            ? '<span class="pf-post-ops"><button type="button" class="btn xs ghost" data-act="me-post-edit" data-id="' + esc(it.id) + '" data-src="media">编辑</button>'
              + '<button type="button" class="btn xs danger" data-act="me-post-del" data-id="' + esc(it.id) + '" data-src="media" data-title="' + esc(it.title) + '">删除</button></span>'
            : '';
          return '<div class="pf-post pf-post-row" data-id="' + esc(it.id) + '"><button type="button" class="pf-post-link" data-act="me-post" data-id="' + esc(it.id) + '" data-src="media"><b>' + pendingTag(it) + esc(it.title) + '</b><span>光影社区 · ' + esc(kindCn[it.kind] || '影音') + ' · ' + (it.plays || 0) + ' 播放 · ' + ago(it.at) + '</span></button>' + ops + '</div>';
        }).join('')
      : '<div class="cm-c-empty"><b>还没有发布影音</b><span>在「光影社区」上传音乐或视频后，会自动显示在这里</span></div>';
    var myMarks = (isMe && meData && Array.isArray(meData.bookmarks) && meData.bookmarks.length) ? meData.bookmarks : marks;
    var marksHtml = myMarks.length
      ? myMarks.map(function(p){
          var src = p.src || 'social';
          var unmark = (isMe && isServerMode && src !== 'social')
            ? '<span class="pf-post-ops"><button type="button" class="btn xs ghost" data-act="me-unmark" data-id="' + esc(p.id) + '" data-src="' + esc(src) + '">取消收藏</button></span>' : '';
          return '<div class="pf-post pf-extra-row"><button type="button" class="pf-post-link" data-act="me-post" data-id="' + esc(p.id) + '" data-src="' + esc(src) + '"><b>' + esc(p.title) + '</b><span>' + (src === 'media' ? '光影影音' : '收藏于 ' + esc(p.author || '')) + ' · ' + esc(p.board || '') + '</span></button>' + unmark + '</div>';
        }).join('')
      : '<div class="cm-c-empty"><b>还没有收藏</b><span>在话题详情里点「收藏」，好内容就不会丢</span></div>';
    return '<div class="page-head">'
      + '<div><h1 class="page-title">' + (isMe ? '我的成长' : esc(who) + ' 的主页') + '</h1>'
      + '<div class="page-sub">信任等级、徽章与贡献都来自真实发帖、讨论与获赞，不靠签到刷分</div></div>'
      + '<div class="head-acts">'
      +   '<button type="button" class="btn sm ghost" data-act="route" data-route="community">返回社区</button>'
      +   (isMe ? '<button type="button" class="btn sm primary" data-act="route" data-route="me" title="我的全部帖子、回复与影音，均可编辑/删除">我的帖子与回复（含影音）</button>'
              + '<button type="button" class="btn sm ghost" data-act="sm-edit">编辑简介</button>'
              + (isServer() && Net.me ? '<button type="button" class="btn sm danger" data-act="net-logout" title="退出当前账号，换其他教师登录">退出 / 切换账号</button>' : '')
              : '<button type="button" class="btn sm primary" data-act="sm-dm" data-u="' + esc(who) + '">发私信</button>'
              + '<button type="button" class="btn sm ghost" data-act="sm-block" data-u="' + esc(who) + '">' + (blockedThis ? '取消屏蔽' : '屏蔽') + '</button>')
      + '</div></div>'
      + '<section class="pf-hero sc-h' + hue(who) + '">'
      +   '<div class="pf-hero-av">' + avatar(who, 'lg') + '</div>'
      +   '<div class="pf-hero-main">'
      +     '<div class="pf-name">' + esc(who) + ' <span class="sc-lv lv' + lv.cur.lv + '">TL' + lv.cur.lv + ' · ' + esc(lv.cur.name) + '</span></div>'
      +     '<div class="pf-role">' + esc(roleTxt) + (subTxt ? ' · ' + esc(subTxt) : '') + (prof.at ? ' · ' + ago(prof.at) + '加入' : '')
      +       (prof.checkin && prof.checkin.days ? ' · 累计签到 ' + prof.checkin.days + ' 天' : '') + '</div>'
      +     '<p class="pf-bio">' + (prof.bio ? esc(prof.bio) : (isMe ? '还没有写简介，点右上角「编辑简介」介绍一下自己吧。' : '这位同学/老师还没有写简介。')) + '</p>'
      +     '<div class="pf-lvbar"><div class="pf-lvbar-t"><span>' + lv.cur.desc + '</span>'
      +       (next ? '<b>距离 TL' + next.lv + ' ' + esc(next.name) + ' 还差 ' + Math.max(0, next.min - s.points) + ' 成长值</b>' : '<b>已达到最高等级</b>') + '</div>'
      +       '<div class="pf-bar"><i style="width:' + prog + '%"></i></div>'
      +       '<div class="pf-bar-n">' + s.points + ' 成长值' + (next ? ' / ' + next.min : '') + '</div></div>'
      +   '</div>'
      + '</section>'
      + '<div class="grid g4 keep pf-stats">'
      +   statCard('发布话题', s.posts, '篇') + statCard('参与讨论', s.comments, '条') + statCard('收到点赞', s.postLikes + s.commentLikes, '次') + statCard('获得徽章', badges.length + ' / ' + BADGES.length, '')
      + '</div>'
      + '<div class="pf-layout">'
      +   '<div class="pf-main">'
      +     '<section class="card"><div class="card-h"><div class="card-t">' + (window.icon ? icon('award') : '') + '成长徽章 <small>共 ' + BADGES.length + ' 枚，发帖、讨论、获赞都会点亮</small></div></div><div class="cm-badges">' + badgesGrid(who) + '</div></section>'
      +     '<section class="card"><div class="card-h"><div class="card-t">' + (window.icon ? icon('msg') : '') + (isMe ? '我的话题' : 'TA 的话题') + (isMe ? ' <small>含编辑 / 删除</small>' : '') + '</div></div><div class="pf-posts">' + postsHtml + '</div></section>'
      +     (isMe ? '<section class="card"><div class="card-h"><div class="card-t">' + (window.icon ? icon('msg') : '') + '我的教研帖 <small>旧版归档帖，可编辑 / 删除</small></div></div><div class="pf-posts">' + legacyHtml + '</div></section>' : '')
      +     (isMe ? '<section class="card"><div class="card-h"><div class="card-t">' + (window.icon ? icon('msg') : '') + '我的回复 / 评论 <small>含话题回帖与影音评论</small></div></div><div class="pf-posts">' + repliesHtml + '</div></section>' : '')
      +     '<section class="card"><div class="card-h"><div class="card-t">' + (window.icon ? icon('play') : '') + (isMe ? '我的影音（音乐 / 视频）' : 'TA 的影音') + ' <small>光影社区真实数据' + (canManage && isServerMode ? ' · 可编辑 / 删除' : '') + '</small></div></div><div class="pf-posts">' + mediaHtml + '</div></section>'
      +     (isMe ? '<section class="card"><div class="card-h"><div class="card-t">' + (window.icon ? icon('star') : '') + '我的收藏</div></div><div class="pf-posts">' + marksHtml + '</div></section>' : '')
      +     (isMe && (prof.block || []).length ? '<section class="card"><div class="card-h"><div class="card-t">' + (window.icon ? icon('shield') : '') + '我屏蔽的用户</div></div><div class="pf-posts">'
            + prof.block.map(function(u){ return '<div class="pf-post pf-block-row"><b>' + esc(u) + '</b><button type="button" class="btn xs ghost" data-act="sm-block" data-u="' + esc(u) + '">取消屏蔽</button></div>'; }).join('')
            + '</div></section>' : '')
      +   '</div>'
      +   '<aside class="pf-side">'
      +     '<section class="card"><div class="card-h"><div class="card-t">' + (window.icon ? icon('chart') : '') + '社区贡献榜</div></div>'
      +       '<div class="pf-lead">' + (board.length ? board.map(function(u, i){
              return '<button type="button" class="pf-lead-row' + (u.name === who ? ' on' : '') + '" data-act="sm-user" data-u="' + esc(u.name) + '">'
                + '<span class="pf-rank r' + (i + 1) + '">' + (i + 1) + '</span>' + avatar(u.name, 'sm')
                + '<span class="pf-lead-n"><b>' + esc(u.name) + '</b><small>TL' + u.lv.cur.lv + ' ' + esc(u.lv.cur.name) + ' · ' + u.badges + ' 枚徽章</small></span>'
                + '<span class="pf-lead-p">' + u.s.points + '</span></button>';
            }).join('') : '<div class="empty">暂无数据</div>') + '</div>'
      +     '</section>'
      +     '<section class="card"><div class="card-h"><div class="card-t">' + (window.icon ? icon('bulb') : '') + '如何快速成长？</div></div>'
      +       '<ul class="pf-tips"><li>发布对别人有帮助的话题：+6 成长值</li><li>认真回复一条讨论：+2 成长值</li><li>收获点赞或表情回应：每次 +2 / +1</li><li>发起一次投票：+3 成长值</li><li>解锁徽章会永久展示在你的主页</li></ul>'
      +     '</section>'
      +   '</aside>'
      + '</div>';
  };

  Actions['sm-user'] = function(ds){
    var u = ds.u || '';
    if(!u) return;
    if(u === meName()) App.go('profile');
    else App.go('profile?u=' + encodeURIComponent(u));
  };
  Actions['sm-post'] = function(ds){
    /* 从主页点话题：回社区并打开详情 */
    C.openId = ds.id;
    if(App.route !== 'community' && App.route !== 'wbcommunity') location.hash = '#/community';
    setTimeout(function(){ Actions['cm-open']({ id: ds.id }); }, 80);
  };
  Actions['sm-dm'] = function(ds){
    if(!requireLogin()) return;
    if(ds.u === meName()){ toast('这是你自己的主页'); return; }
    App.go('messages?to=' + encodeURIComponent(ds.u));
  };
  Actions['sm-block'] = function(ds){
    if(!requireLogin()) return;
    var target = ds.u;
    if(!target || target === meName()) return;
    var prof = Social.ensureMe();
    if(!prof) return;
    if(!Array.isArray(prof.block)) prof.block = [];
    var i = prof.block.indexOf(target);
    if(i > -1){
      prof.block.splice(i, 1);
      Social.putUser(prof).then(function(){ toast('已取消屏蔽 ' + target); App.render(); }, function(e){ toast(e.message || '操作失败'); });
    }else{
      if(!window.confirm('屏蔽后，' + target + ' 发布的话题与评论将不再显示给你，可在「我的成长」里解除。确定屏蔽吗？')) return;
      prof.block.push(target);
      Social.putUser(prof).then(function(){ toast('已屏蔽 ' + target + '，可在「我的成长」解除'); App.render(); }, function(e){ toast(e.message || '操作失败'); });
    }
  };
  Actions['sm-edit'] = function(){
    if(!requireLogin()) return;
    var prof = Social.ensureMe();
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('doc') : '') + '编辑个人简介</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="cm-form"><div class="cm-form-row"><label for="sm-bio">一句话介绍自己</label>'
      + '<textarea id="sm-bio" rows="3" maxlength="120" placeholder="例如：三年级科学老师，喜欢拍课堂微课，欢迎交流实验教学。">' + esc(prof.bio || '') + '</textarea>'
      + '<span class="cm-form-hint">最多 120 字，公开展示在你的主页与帖子里。</span></div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button><button class="btn primary" data-act="sm-bio-save">保存</button></div></div>');
  };
  Actions['sm-bio-save'] = function(){
    var prof = Social.ensureMe();
    if(!prof) return;
    var bio = ((document.getElementById('sm-bio') || {}).value || '').trim();
    if(checkText(bio)){ toast('简介包含不友善用语，请修改'); return; }
    prof.bio = bio.slice(0, 120);
    if(!prof.at) prof.at = nowIso();
    Social.putUser(prof).then(function(){
      closeModal(); toast('简介已保存'); App.render();
    }, function(e){ toast(e.message || '保存失败'); });
  };

  /* 搜索框 / 排序下拉：只刷新列表，不重建工具栏，输入焦点与光标不丢 */
  var cmQTimer = null;
  document.addEventListener('input', function(e){
    if(!e.target || e.target.id !== 'cm-q') return;
    C.q = e.target.value; C.page = 1;
    var pos = e.target.selectionStart, val = e.target.value;
    clearTimeout(cmQTimer);
    cmQTimer = setTimeout(function(){
      refreshList();
      var el = document.getElementById('cm-q');
      if(el && document.activeElement !== el){ el.focus(); }
      if(el){ try{ el.value = val; el.setSelectionRange(pos, pos); }catch(err){} }
    }, 220);
  });
  document.addEventListener('change', function(e){
    if(!e.target) return;
    if(e.target.id === 'cm-sort'){
      C.sort = e.target.value || 'active'; C.page = 1;
      refreshList();
    }else if(e.target.id === 'cm-since'){
      C.sinceDays = e.target.value || '';
      C.since = C.sinceDays ? new Date(Date.now() - (+C.sinceDays) * 86400000).toISOString().slice(0, 10) : '';
      C.page = 1;
      refreshList();
    }
  });

  /* ==========================================================
     实时事件：有人发帖 / 评论 / 投票 / 私信 → 当前页自动更新
     ========================================================== */
  /* 给私信中心 / 工具箱复用的公开小工具 */
  /* v14：供技术分享等页面按标签跳进论坛（写入检索词并切到全部板块） */
  window.CmOpenTag = function(tag){
    C.tag = ''; C.q = String(tag || ''); C.page = 1; C.board = 'all';
    if(App.route === 'community') App.render();
    else App.go('community');
  };

  Social.checkText = checkText;
  Social.copyText = copyText;
  Social.ago = ago;
  Social.avatarHtml = avatar;

  if(window.Realtime && Realtime.on){
    var refreshTimer = null;
    function scheduleRefresh(){
      if(App.route !== 'community' && App.route !== 'wbcommunity') return;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(function(){
        if(document.querySelector('#modal-host .modal')) return; /* 正在看详情，不打断 */
        Social.load(true).then(function(){
          if(App.route === 'community' || App.route === 'wbcommunity') App.render();
        });
      }, 700);
    }
    Realtime.on('kv', function(ev){
      if(!ev || ev.ns !== NS) return;
      var k = String(ev.k || '');
      if(k.indexOf('dm|') === 0 || k.indexOf('dmread|') === 0) return; /* 私信由 messages.js 处理 */
      scheduleRefresh();
    });
    Realtime.on('poll', function(){
      if(App.route === 'community' || App.route === 'wbcommunity'){
        if(document.querySelector('#modal-host .modal')) return;
        Social.load(true).then(function(){ App.render(); });
      }
    });
  }
})();
