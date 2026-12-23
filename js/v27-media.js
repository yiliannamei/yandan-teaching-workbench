/* ==========================================================
   v27-media.js · v27 影音中心接口与能力底座
   ----------------------------------------------------------
   与后端统一契约对接（全部走 Net.req / X-Token，失败静默降级）：
     GET  /api/media/assets
     POST /api/media/progress   {media_id,pos,duration,done}
     GET  /api/media/progress?media_id=
     GET  /api/media/stats?media_id=
     GET|POST /api/media/subtitle?media_id=
   另提供：Web Audio 真波形、VTT 解析、课次时间点批注（本地 + KV 兜底）。
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined') return;
  window.Media27 = window.Media27 || {};
  var M = window.Media27;
  var busy = {};
  var failUntil = {};
  var progressSent = {};
  var subs = {};       // media_id -> {vtt,cues,url}
  var statsCache = {};

  function online(){ return !!(window.Net && Net.mode === 'server'); }
  function safeAPI(path, opt){
    if(!online()) return Promise.resolve(null);
    var k = (opt && opt.method || 'GET') + ' ' + path;
    if(failUntil[k] && Date.now() < failUntil[k]) return Promise.resolve(null);
    return Net.req(path, opt).then(function(d){
      if(!d || !d.ok){ failUntil[k] = Date.now() + 45000; return null; }
      return d;
    }).catch(function(){ failUntil[k] = Date.now() + 45000; return null; });
  }
  M.safeAPI = safeAPI;
  M.online = online;

  /* 媒体业务 id：兼容光影社区条目 id 与 /api/media/assets 映射出的 a_<id> */
  M.mediaId = function(it){
    if(!it) return '';
    if(it.media_id) return String(it.media_id);
    var id = String(it.id || '');
    return id.indexOf('a_') === 0 ? id.slice(2) : id;
  };

  /* ---------- /api/media/assets → 光影社区条目 ---------- */
  M.toItem = function(a){
    var id = 'a_' + a.id;
    var tags = [a.board || '校园影音'];
    if(a.status && a.status !== 'approved') tags.push('待审');
    return {
      id: id, media_id: String(a.id), title: a.name || '未命名影音',
      kind: /\.mp3|\.m4a|\.wav|\.ogg|\.flac/i.test(a.url || '') ? 'music' : 'course',
      hue: (String(a.id).length || 1) % 6,
      desc: a.cover ? '课次影音 · ' + (a.board || '校园') : '课次影音 · ' + (a.board || '校园'),
      tags: tags, author: '学校影音库', src: 'link', url: a.url || '',
      cover: a.cover || '', duration: a.duration || '', size: a.size || 0,
      board: a.board || '', status: a.status || 'approved',
      created_at: a.created_at || '', plays: 0, likes: 0, likedBy: []
    };
  };
  M.loadAssets = function(){
    return safeAPI('media/assets').then(function(d){
      if(!d || !Array.isArray(d.list)) return [];
      return M.mergeItems([], d.list.map(M.toItem));
    });
  };

  /* ---------- 文件名去重键：仅对 /share_files/ 本机文件生效 ----------
     同名副本（如「Let them talk_1.mp3」）归一到同一键，避免 KV 与
     /api/media/assets 两个来源重复展示；外链条目不参与文件名去重。 */
  M.fileKey = function(v){
    var s = String(v || '');
    if(!/^(?:\/share_files\/|share_files\/)/i.test(s)) return '';
    try{ s = decodeURIComponent(s); }catch(e){}
    s = s.split('?')[0].split('#')[0].replace(/\\/g, '/');
    s = s.slice(s.lastIndexOf('/') + 1);
    s = s.replace(/\.[^.]+$/, '').replace(/_\d+$/, '').trim().toLowerCase();
    return s;
  };
  /* 合并两个列表：先按 id，再按文件名去重（base 优先保留） */
  M.mergeItems = function(base, extra){
    var out = [], ids = {}, keys = {};
    function add(x){
      if(!x || typeof x !== 'object') return;
      var id = String(x.id || x.media_id || '');
      var key = M.fileKey(x.url || x.name || '');
      if(id && ids[id]) return;
      if(key && keys[key]) return;
      out.push(x);
      if(id) ids[id] = 1;
      if(key) keys[key] = 1;
    }
    (base || []).forEach(add);
    (extra || []).forEach(add);
    return out;
  };
  /* 待审核音视频附件统计（用于音乐/影音列表的审核提示条） */
  M.pendingMedia = function(){
    if(!online()) return Promise.resolve({ count: 0, admin: false, items: [] });
    return Net.req('attachments?status=pending&kind=media').then(function(d){
      if(!d || !d.ok || !Array.isArray(d.items)) return { count: 0, admin: false, items: [] };
      return { count: d.items.length, admin: !!d.admin, items: d.items };
    }).catch(function(){ return { count: 0, admin: false, items: [] }; });
  };

  /* ---------- 真实音频波形（Web Audio decode，失败回退伪随机） ---------- */
  M.realWave = function(url, bars){
    bars = bars || 56;
    if(!url || !/^https?:\/\//i.test(url) || /player\.bilibili|\.html(\?|$)/i.test(url)) return Promise.resolve(null);
    var ck = 'mh27_wave_' + url;
    try{
      var hit = JSON.parse(localStorage.getItem(ck) || 'null');
      if(Array.isArray(hit) && hit.length === bars) return Promise.resolve(hit);
    }catch(e){}
    if(busy[ck]) return busy[ck];
    var ctl = 'AbortController' in window ? new AbortController() : null;
    var timer = setTimeout(function(){ if(ctl) try{ ctl.abort(); }catch(e){} }, 6500);
    var p = fetch(url, {
      signal: ctl ? ctl.signal : undefined,
      headers: { 'ngrok-skip-browser-warning': '1' }
    }).then(function(r){
      var len = Number(r.headers.get('content-length') || 0);
      if(len > 12 * 1024 * 1024) throw new Error('oversize');
      return r.arrayBuffer();
    }).then(function(buf){
      var AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) throw new Error('no-webaudio');
      var ctx = new AC();
      return ctx.decodeAudioData(buf).then(function(ab){
        try{ ctx.close(); }catch(e){}
        return ab;
      });
    }).then(function(ab){
      var ch = ab.getChannelData(0), step = Math.max(1, Math.floor(ch.length / bars)), out = [];
      for(var i = 0; i < bars; i++){
        var s = i * step, e = Math.min(ch.length, s + step), sum = 0, n = 0;
        var stride = Math.max(1, Math.floor(step / 160));
        for(var j = s; j < e; j += stride){ sum += ch[j] * ch[j]; n++; }
        out.push(Math.min(96, Math.max(14, Math.round(Math.sqrt(sum / Math.max(1, n)) * 230))));
      }
      try{ localStorage.setItem(ck, JSON.stringify(out)); }catch(e){}
      return out;
    }).catch(function(){ return null; }).then(function(v){
      clearTimeout(timer); delete busy[ck]; return v;
    });
    busy[ck] = p;
    return p;
  };

  /* ---------- VTT 字幕 ---------- */
  function parseVTT(text){
    var out = [], lines = String(text || '').replace(/\r/g, '').split('\n');
    function ts(s){
      var m = /(\d+):(\d+):(\d+)[.,](\d+)/.exec(s) || /(\d+):(\d+)[.,](\d+)/.exec(s);
      if(!m) return NaN;
      return m.length === 5
        ? (+m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000)
        : (+m[1] * 60 + +m[2] + +m[3] / 1000);
    }
    for(var i = 0; i < lines.length; i++){
      if(lines[i].indexOf('-->') < 0) continue;
      var p = lines[i].split('-->');
      var a = ts((p[0] || '').trim());
      var b = ts((p[1] || '').trim().split(' ')[0]);
      var txt = [], k = i + 1;
      while(k < lines.length && lines[k].trim()){ txt.push(lines[k].trim()); k++; }
      if(isFinite(a) && isFinite(b) && txt.length) out.push({ start: a, end: b, text: txt.join(' ') });
    }
    return out;
  }
  M.parseVTT = parseVTT;

  M.subtitle = function(id){
    if(!id) return Promise.resolve(null);
    if(subs[id]) return Promise.resolve(subs[id]);
    return safeAPI('media/subtitle?media_id=' + encodeURIComponent(id)).then(function(d){
      var vtt = d && (typeof d.vtt === 'string' ? d.vtt : (typeof d.text === 'string' ? d.text : ''));
      if(!vtt) return null;
      var obj = { vtt: vtt, cues: parseVTT(vtt), url: null };
      try{ obj.url = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' })); }catch(e){}
      subs[id] = obj;
      return obj;
    });
  };
  /* 字幕写权限：仅管理员或该资产上传者（离线单机模式本地可用） */
  M.canWriteSubtitle = function(it){
    if(!online()) return true;
    if(typeof Net.isAdmin === 'function' && Net.isAdmin()) return true;
    if(Net.isAdmin === true) return true;
    var me = Net.me || {}, uid = me.id || me.uid || '';
    var owner = (it && (it.owner || it.owner_id || it.uploader || it.created_by || it.user_id)) || '';
    if(uid && owner && String(owner) === String(uid)) return true;
    if(me.name && it && it.author && String(it.author) === String(me.name)) return true;
    return false;
  };
  M.saveSubtitle = function(id, vtt){
    if(!id || !online()) return Promise.resolve(false);
    return safeAPI('media/subtitle', {
      method: 'POST', body: { media_id: String(id), vtt: String(vtt || '') }
    }).then(function(d){
      if(d){ delete subs[id]; return true; }
      return false;
    });
  };
  M.activeCue = function(id, t){
    var s = subs[id];
    if(!s || !s.cues.length) return '';
    for(var i = 0; i < s.cues.length; i++){
      if(t >= s.cues[i].start && t <= s.cues[i].end) return s.cues[i].text;
    }
    return '';
  };

  /* ---------- 观看进度（断点续播） ---------- */
  function localProgKey(id){ return 'mh27_prog_' + id; }
  M.getProgress = function(id){
    if(!id) return Promise.resolve(0);
    var local = 0;
    try{ local = Number(localStorage.getItem(localProgKey(id)) || 0) || 0; }catch(e){}
    return safeAPI('media/progress?media_id=' + encodeURIComponent(id)).then(function(d){
      return (d && isFinite(d.pos)) ? Number(d.pos) : local;
    });
  };
  M.reportProgress = function(id, pos, dur, done){
    if(!id || !isFinite(pos) || pos < 0) return;
    var now = Date.now();
    var last = progressSent[id] || 0;
    if(!done && now - last < 5000) return;      /* timeupdate 节流 5 秒 */
    progressSent[id] = now;
    try{ localStorage.setItem(localProgKey(id), String(Math.round(pos))); }catch(e){}
    safeAPI('media/progress', {
      method: 'POST',
      body: { media_id: id, pos: Math.round(pos), duration: Math.round(dur || 0), done: !!done }
    });
  };

  /* ---------- 播放统计 ---------- */
  M.stats = function(id){
    if(!id) return Promise.resolve(null);
    if(statsCache[id]) return Promise.resolve(statsCache[id]);
    return safeAPI('media/stats?media_id=' + encodeURIComponent(id)).then(function(d){
      if(!d) return null;
      statsCache[id] = d;
      return d;
    });
  };
  M.clearStats = function(id){ delete statsCache[id]; };

  /* ---------- 课次时间点批注（先写条目 KV，和光影社区共用同步通道） ---------- */
  function noteStore(){ try{ return JSON.parse(localStorage.getItem('mh27_notes') || '{}') || {}; }catch(e){ return {}; } }
  M.getNotes = function(id){
    if(!id) return [];
    var all = noteStore();
    return Array.isArray(all[id]) ? all[id] : [];
  };
  M.addNote = function(id, note){
    if(!id) return [];
    var all = noteStore(), arr = Array.isArray(all[id]) ? all[id].slice() : [];
    arr.push(note);
    arr.sort(function(a, b){ return (a.t || 0) - (b.t || 0); });
    all[id] = arr;
    try{ localStorage.setItem('mh27_notes', JSON.stringify(all)); }catch(e){}
    return arr;
  };
  M.delNote = function(id, nid){
    if(!id) return [];
    var all = noteStore(), arr = (all[id] || []).filter(function(x){ return x.nid !== nid; });
    all[id] = arr;
    try{ localStorage.setItem('mh27_notes', JSON.stringify(all)); }catch(e){}
    return arr;
  };
  M.fmtTime = function(s){
    s = Math.max(0, Math.round(Number(s) || 0));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  };
})();
