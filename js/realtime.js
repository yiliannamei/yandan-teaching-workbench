/* ==========================================================
   realtime.js · v11.0 实时推送层（WebSocket → SSE → 轮询 三级降级）
   ----------------------------------------------------------
   1. 优先连接 /ws（WebSocket）：在线成员、新帖 / 评论 / 点赞 / 投票 /
      影音更新 / 私信 / 「对方正在输入」都能即时到达。
   2. 网关不支持 WebSocket 升级时，自动退回 /api/stream（SSE），
      断线由浏览器 EventSource 自动重连。
   3. 两条长连接都不可用（例如离线单文件、内网限制）时，退到 30 秒轮询（v27 流量治理）
      并派发 rt:poll 事件，页面仍然可用，只是"刷新"而不是"即时"。
   4. 右上角常驻一个状态胶囊：显示连接方式与在线人数，点开可看在线的同事。

   对外接口（window.Realtime）：
     Realtime.start()            启动（Net.afterBoot 里自动调用一次）
     Realtime.on(type, fn)       监听 ws / sse 事件（presence / kv / typing / forum / react）
     Realtime.send(obj)          给服务端发消息（hello / route / ping / typing / react）
     Realtime.presence()         当前在线成员 [{name, route}]
     Realtime.isLive()           是否处于即时通道（ws 或 sse）
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined') return;

  var RT = {
    status: 'idle',          /* idle | connecting | ws | sse | poll | off */
    online: [],
    listeners: {},
    _ws: null,
    _es: null,
    _hb: null,
    _poll: null,
    _retry: 0,
    _timer: null,
    _started: false,
    _closedByUs: false
  };

  function myName(){
    if(window.Net && Net.mode === 'server') return (Net.me && Net.me.name) || '';
    return '';
  }
  function route(){
    try{ return (location.hash || '').replace(/^#\/?/, '').split('?')[0] || 'overview'; }
    catch(e){ return ''; }
  }
  function basePath(){
    try{ return location.pathname.replace(/[^/]*$/, ''); }
    catch(e){ return '/'; }
  }

  RT.on = function(type, fn){
    if(!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(fn);
    return () => this.off(type, fn);
  };
  RT.off = function(type, fn){
    var arr = this.listeners[type];
    if(!arr) return;
    var i = arr.indexOf(fn);
    if(i > -1) arr.splice(i, 1);
  };
  RT.emit = function(type, data){
    var arr = this.listeners[type];
    if(arr) arr.slice().forEach(function(fn){ try{ fn(data); }catch(e){ console.error(e); } });
    /* 全局 CustomEvent，方便不依赖模块的脚本接收 */
    try{ window.dispatchEvent(new CustomEvent('rt:' + type, { detail: data })); }catch(e){}
  };
  RT.presence = function(){ return this.online || []; };
  RT.isLive = function(){ return this.status === 'ws' || this.status === 'sse'; };

  RT.send = function(obj){
    if(this._ws && this._ws.readyState === 1){
      try{ this._ws.send(JSON.stringify(obj)); return true; }catch(e){}
    }
    /* SSE 是单向的：把「正在输入」改走一次性接口，不阻塞聊天 */
    if(this.status === 'sse' && obj && obj.type === 'typing' && window.Net && Net.mode === 'server'){
      try{
        fetch(basePath() + 'api/typing', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: obj.to, from: myName() })
        }).catch(function(){});
      }catch(e){}
    }
    return false;
  };

  /* ---------------- 状态胶囊 ---------------- */
  function ensurePill(){
    var el = document.getElementById('rt-pill');
    if(!el){
      el = document.createElement('button');
      el.id = 'rt-pill';
      el.type = 'button';
      el.className = 'rt-pill';
      el.setAttribute('data-act', 'rt-online');
      el.setAttribute('aria-label', '实时在线状态，点击查看在线成员');
      (document.querySelector('.main') || document.body).appendChild(el);
    }
    return el;
  }
  function paintPill(){
    var el = ensurePill();
    var n = RT.online.length;
    var live = RT.isLive();
    var label = RT.status === 'ws' ? '实时' : RT.status === 'sse' ? '实时' : RT.status === 'poll' ? '轮询' : '离线';
    el.className = 'rt-pill rt-' + RT.status + (live ? ' live' : '');
    el.innerHTML = '<i class="rt-dot"></i><span class="rt-lab">' + label + '</span>'
      + (n ? '<b>' + n + ' 人在线</b>' : '<b>社区在线</b>');
    el.title = live ? 'WebSocket / SSE 实时通道已连接' : '当前为' + label + '状态';
  }

  function setOnline(list){
    RT.online = Array.isArray(list) ? list : [];
    paintPill();
    RT.emit('presence', RT.online);
  }

  function handle(obj){
    if(!obj || typeof obj !== 'object') return;
    var t = obj.type;
    if(t === 'welcome'){
      setOnline(obj.online || []);
      return;
    }
    if(t === 'presence'){ setOnline(obj.online || []); return; }
    if(t === 'pong') return;
    if(t === 'kv'){
      RT.emit('kv', obj);
      /* 私信提示：只在「不是自己发的 + 会话里有我」时轻提示一下 */
      var me = myName();
      if(me && obj.by && obj.by !== me && obj.ns === 'social' && String(obj.k || '').indexOf('dm|') === 0){
        var parts = String(obj.k).split('|');
        if(parts.indexOf(me) > -1 && typeof toast === 'function'){
          toast((obj.by || '同事') + ' 发来一条新私信');
        }
      }
      return;
    }
    if(t === 'typing'){ RT.emit('typing', obj); return; }
    if(t === 'forum'){ RT.emit('forum', obj); return; }
    if(t === 'react'){
      RT.emit('react', obj);
      if(typeof window.floatingEmoji === 'function' && obj.k) window.floatingEmoji(obj.k);
      return;
    }
    RT.emit(t, obj);
  }

  /* ---------------- WebSocket ---------------- */
  function wsUrl(){
    var proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    return proto + location.host + basePath() + 'ws';
  }
  function connectWS(){
    if(!window.WebSocket){ connectSSE(); return; }
    /* v22.2：本会话内 WS 升级已被网关拒绝过（如隧道不支持 Upgrade → 426），直接走 SSE，少一次无效握手 */
    try{ if(sessionStorage.getItem('rtNoWs') === '1'){ connectSSE(); return; } }catch(e){}
    RT.status = 'connecting';
    paintPill();
    var ws;
    try{ ws = new WebSocket(wsUrl()); }
    catch(e){ connectSSE(); return; }
    RT._ws = ws;
    var opened = false;
    var guard = setTimeout(function(){
      if(!opened){ try{ ws.close(); }catch(e){} }
    }, 6000);
    ws.onopen = function(){
      opened = true;
      clearTimeout(guard);
      RT.status = 'ws';
      RT._retry = 0;
      RT.send({ type: 'hello', name: myName(), route: route() });
      startHeartbeat();
      paintPill();
      RT.emit('status', RT.status);
    };
    ws.onmessage = function(ev){
      try{ handle(JSON.parse(ev.data)); }catch(e){}
    };
    ws.onerror = function(){ /* onclose 会接手 */ };
    ws.onclose = function(){
      clearTimeout(guard);
      stopHeartbeat();
      RT._ws = null;
      if(RT._closedByUs) return;
      /* 第一次断开先重连一次 WS（可能是网络抖动），再不行退 SSE */
      RT._retry++;
      if(RT._retry <= 1){
        clearTimeout(RT._timer);
        RT._timer = setTimeout(connectWS, 1800);
      }else{
        try{ sessionStorage.setItem('rtNoWs', '1'); }catch(e){}
        connectSSE();
      }
    };
  }

  /* ---------------- SSE ---------------- */
  function connectSSE(){
    if(typeof EventSource === 'undefined'){ startPoll(); return; }
    stopSSE();
    RT.status = 'connecting';
    paintPill();
    var url = basePath() + 'api/stream?name=' + encodeURIComponent(myName()) + '&route=' + encodeURIComponent(route());
    var es;
    try{ es = new EventSource(url); }
    catch(e){ startPoll(); return; }
    RT._es = es;
    var opened = false;
    es.onopen = function(){
      opened = true;
      RT.status = 'sse';
      paintPill();
      RT.emit('status', RT.status);
    };
    es.onmessage = function(ev){
      try{ handle(JSON.parse(ev.data)); }catch(e){}
    };
    es.onerror = function(){
      if(!opened){ stopSSE(); startPoll(); }
      /* 已连上过的断线由 EventSource 自己重连；超过一定次数还没好则轮询兜底 */
    };
  }
  function stopSSE(){
    if(RT._es){ try{ RT._es.close(); }catch(e){} RT._es = null; }
  }

  /* ---------------- 心跳 / 轮询 ---------------- */
  function startHeartbeat(){
    stopHeartbeat();
    RT._hb = setInterval(function(){
      if(RT._ws && RT._ws.readyState === 1) RT.send({ type: 'ping' });
    }, 20000);
  }
  function stopHeartbeat(){
    if(RT._hb){ clearInterval(RT._hb); RT._hb = null; }
  }
  function startPoll(){
    stopPoll();
    stopSSE();
    RT.status = 'poll';
    paintPill();
    RT.emit('status', RT.status);
    RT._poll = setInterval(function(){
      RT.emit('poll', { ts: Date.now() });
    }, 30000);
  }
  function stopPoll(){
    if(RT._poll){ clearInterval(RT._poll); RT._poll = null; }
  }

  RT.start = function(){
    if(this._started) return;
    this._started = true;
    if(location.protocol === 'file:'){ this.status = 'off'; paintPill(); return; }
    connectWS();
    /* 路由变化时上报当前页面，在线成员里就能看到同事在哪个模块 */
    window.addEventListener('hashchange', function(){
      RT.send({ type: 'route', route: route() });
    });
    paintPill();
  };
  /* 登录 / 退出后刷新身份：已连上就重新 hello，降级连接则重连 */
  RT.identify = function(){
    var n = myName();
    if(this.status === 'ws' && this._ws && this._ws.readyState === 1){
      this.send({ type: 'hello', name: n, route: route() });
      return;
    }
    if(this.status === 'sse'){ stopSSE(); connectSSE(); return; }
    if(!this._started){ this.start(); return; }
    if(this.status === 'poll' || this.status === 'off'){ this._started = false; this.start(); }
  };
  RT.stop = function(){
    this._closedByUs = true;
    stopHeartbeat(); stopPoll(); stopSSE();
    if(this._ws){ try{ this._ws.close(); }catch(e){} }
    this.status = 'off'; paintPill();
  };

  /* 在线成员面板 */
  if(window.Actions){
    window.Actions['rt-online'] = function(){
      var list = RT.presence();
      var me = myName();
      var rows = list.length
        ? list.map(function(u){
            var rn = ({ mediahub: '光影社区', community: 'nhj', messages: '私信', office: '办公中心',
                        toolbox: '教学百宝箱', profile: '个人主页', forum: '互动教研',
                        wbcommunity: 'WorkBuddy 社区', overview: '今日校园' })[u.route] || u.route || '浏览中';
            return '<div class="rt-online-row"><span class="rt-ava">' + esc(String(u.name).slice(0, 1)) + '</span>'
              + '<div><b>' + esc(u.name) + (u.name === me ? ' <i>（我）</i>' : '') + '</b>'
              + '<small>' + esc(rn) + '</small></div>'
              + '<span class="rt-on-dot"></span></div>';
          }).join('')
        : '<div class="empty"><b>暂时只有你在线</b>同事打开页面后会出现在这里</div>';
      var mode = RT.status === 'ws' ? 'WebSocket 实时连接' : RT.status === 'sse' ? 'SSE 实时连接（降级通道）'
        : RT.status === 'poll' ? '轮询刷新（每 30 秒）' : '未连接实时通道';
      openModal('<div class="modal-head"><h3>' + icon('users') + ' 在线同事</h3>'
        + '<button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
        + '<div class="rt-online-mode"><i class="rt-dot ' + (RT.isLive() ? 'on' : '') + '"></i>' + mode
        + ' · 共 ' + list.length + ' 人</div>'
        + '<div class="rt-online-list">' + rows + '</div>'
        + '<div class="modal-foot"><button class="btn" data-act="close-modal">关闭</button></div>');
    };
  }


  /* ---------------- 全站共用的小动画工具 ---------------- */
  /* 彩纸礼花：发帖、投票、答对题目、抽中名字时的一点仪式感 */
  window.confetti = function(n){
    try{
      if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var host = document.getElementById('fx-confetti');
      if(!host){
        host = document.createElement('div');
        host.id = 'fx-confetti';
        host.className = 'fx-confetti';
        host.setAttribute('aria-hidden', 'true');
        document.body.appendChild(host);
      }
      var colors = ['#7FB3A0', '#C98A6D', '#8E9BE8', '#E2A85A', '#6FB7C4', '#E08D8D', '#B39DDB'];
      var total = Math.max(6, Math.min(60, n || 24));
      for(var i = 0; i < total; i++){
        var s = document.createElement('i');
        var left = Math.random() * 100;
        var drift = (Math.random() * 2 - 1) * 120;
        var dur = 1.1 + Math.random() * 0.9;
        var size = 6 + Math.random() * 7;
        s.style.left = left + '%';
        s.style.background = colors[i % colors.length];
        s.style.setProperty('--dx', drift + 'px');
        s.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
        s.style.animationDuration = dur.toFixed(2) + 's';
        s.style.animationDelay = (Math.random() * 0.18).toFixed(2) + 's';
        s.style.width = size + 'px';
        s.style.height = (size * (0.6 + Math.random() * 0.8)) + 'px';
        if(i % 3 === 0) s.style.borderRadius = '50%';
        host.appendChild(s);
      }
      setTimeout(function(){
        Array.prototype.slice.call(host.children).forEach(function(el){
          if(el.style.animationDelay && parseFloat(el.style.animationDelay) >= 0) el.remove();
        });
      }, 3200);
    }catch(e){}
  };

  /* 实时表情回应：收到别人发的「👍」「❤️」时从屏幕右下角飘起 */
  window.floatingEmoji = function(k){
    try{
      if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if(!k) return;
      var host = document.getElementById('fx-emoji');
      if(!host){
        host = document.createElement('div');
        host.id = 'fx-emoji';
        host.className = 'fx-emoji';
        host.setAttribute('aria-hidden', 'true');
        document.body.appendChild(host);
      }
      var span = document.createElement('span');
      span.textContent = k;
      span.style.left = (72 + Math.random() * 22) + '%';
      span.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px');
      host.appendChild(span);
      setTimeout(function(){ span.remove(); }, 1900);
    }catch(e){}
  };

  /* 数字滚动动画（配合 .stat-v 的 data-count 使用） */
  window.countUp = function(el){
    try{
      if(!el || el.dataset.countDone) return;
      var target = parseInt(el.dataset.count, 10);
      if(isNaN(target)) return;
      el.dataset.countDone = '1';
      if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var start = performance.now(), dur = 620, from = 0;
      function step(t){
        var p = Math.min(1, (t - start) / dur);
        var e = 1 - Math.pow(1 - p, 3);
        el.textContent = String(Math.round(from + (target - from) * e));
        if(p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }catch(e){}
  };
  window.Realtime = RT;
})();
