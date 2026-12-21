/* ==========================================================
   messages.js · v11.0 私信中心（一对一会话）
   ----------------------------------------------------------
   · 数据：KV social 的 dm|甲|乙（服务端按参与者过滤，第三方读不到）
   · 已读：dmread|姓名 → { 对方: 最后阅读时间 }
   · 实时：WebSocket / SSE 推送新消息；「对方正在输入」经同一通道送达
   · 适配：桌面双栏；手机端列表与对话可切换
   ========================================================== */
(function(){
  'use strict';
  if(typeof Views === 'undefined' || typeof Social === 'undefined') return;
  window.Actions = window.Actions || {};

  function isServer(){ return !!(window.Net && Net.mode === 'server'); }
  function myName(){ return (isServer() && Net.me) ? Net.me.name : ''; }
  function logged(){ return isServer() && !!Net.me; }

  var DM = {
    peer: '', draft: '', q: '', typing: {}, mobileChat: false,
    _qs: '', _typingSent: 0, _loadMembers: false
  };
  window.DM = DM;

  function parseTo(){
    var m = /(?:^|&)to=([^&]+)/.exec(S.query || '');
    if(!m) return '';
    try{ return decodeURIComponent(m[1]); }catch(e){ return ''; }
  }
  function unreadAll(me){ return Social.unreadTotalDm(me); }

  function convList(me){
    var peers = {};
    Object.keys(Social.dms).forEach(function(k){
      var c = Social.dms[k];
      if(!c || !c.between || c.between.indexOf(me) < 0) return;
      var peer = c.between[0] === me ? c.between[1] : c.between[0];
      var msgs = c.msgs || [];
      var last = msgs[msgs.length - 1];
      peers[peer] = { peer: peer, last: last, unread: Social.unreadDm(me, peer), n: msgs.length };
    });
    return Object.keys(peers).map(function(k){ return peers[k]; }).sort(function(a, b){
      return String((b.last && b.last.at) || '').localeCompare(String((a.last && a.last.at) || ''));
    });
  }

  function convListHtml(me){
    var list = convList(me);
    var q = String(DM.q || '').trim().toLowerCase();
    if(q) list = list.filter(function(x){ return x.peer.toLowerCase().indexOf(q) > -1 || String((x.last && x.last.text) || '').toLowerCase().indexOf(q) > -1; });
    if(!list.length){
      return '<div class="dm-empty-list">' + (window.icon ? icon('msg') : '')
        + '<b>' + (q ? '没有匹配的会话' : '还没有私信') + '</b>'
        + '<span>' + (q ? '换个关键词试试' : '点右上角「新私信」，和同事一对一交流') + '</span></div>';
    }
    return list.map(function(x){
      var last = x.last || {};
      var on = x.peer === DM.peer;
      return '<button type="button" class="dm-conv' + (on ? ' on' : '') + (x.unread ? ' unread' : '') + '" data-act="dm-open" data-u="' + esc(x.peer) + '">'
        + (Social.avatarHtml ? Social.avatarHtml(x.peer) : '')
        + '<span class="dm-conv-b"><span class="dm-conv-top"><b>' + esc(x.peer) + '</b><time>' + esc(Social.ago ? Social.ago(last.at) : '') + '</time></span>'
        + '<span class="dm-conv-last">' + (last.from === me ? '<i>我：</i>' : '') + esc(String(last.text || '').slice(0, 26)) + '</span></span>'
        + (x.unread ? '<i class="dm-unread">' + x.unread + '</i>' : '')
        + '</button>';
    }).join('');
  }

  function peerInfo(name){
    if(Social.members){
      var m = Social.members.filter(function(x){ return x.name === name; })[0];
      if(m) return m;
    }
    return { name: name, role: 'teacher', subject: '' };
  }

  function msgsHtml(peer, me){
    var convo = Social.dms[Social.dmKey(me, peer)] || { msgs: [] };
    var msgs = convo.msgs || [];
    if(!msgs.length){
      return '<div class="dm-welcome"><div class="dm-welcome-ico">' + (window.icon ? icon('msg') : '') + '</div>'
        + '<b>和 ' + esc(peer) + ' 打个招呼吧</b>'
        + '<span>私信只有你和对方能看到。可以交流教研想法，也可以约时间一起备课。</span>'
        + '<div class="dm-welcome-tips">'
        +   '<button type="button" class="dm-quick" data-act="dm-quick" data-t="你好，看到你在 nhj 的分享很受启发，想向你请教一下。">请教一个问题</button>'
        +   '<button type="button" class="dm-quick" data-act="dm-quick" data-t="下周三下午有空吗？想约你一起备一节科学课。">约时间备课</button>'
        +   '<button type="button" class="dm-quick" data-act="dm-quick" data-t="感谢你的回复，我这边试试看，回头把结果告诉你。">表达感谢</button>'
        + '</div></div>';
    }
    var out = '', lastDay = '';
    msgs.forEach(function(m){
      var day = String(m.at || '').slice(0, 10);
      if(day && day !== lastDay){
        lastDay = day;
        var dt = new Date(m.at);
        out += '<div class="dm-day"><span>' + (!isNaN(dt.getTime()) ? (dt.getMonth() + 1) + ' 月 ' + dt.getDate() + ' 日' : day) + '</span></div>';
      }
      var mine = m.from === me;
      var t = String(m.at || '');
      var hhmm = '';
      var d = new Date(t);
      if(!isNaN(d.getTime())) hhmm = pad(d.getHours()) + ':' + pad(d.getMinutes());
      out += '<div class="dm-msg' + (mine ? ' mine' : '') + '" data-mid="' + esc(m.id || '') + '">'
        + (!mine && Social.avatarHtml ? Social.avatarHtml(m.from, 'sm') : '')
        + '<div class="dm-bubble"><p>' + esc(m.text || '').replace(/\n/g, '<br>') + '</p><time>' + hhmm + '</time></div>'
        + '</div>';
    });
    return out;
  }
  function pad(n){ return (n < 10 ? '0' : '') + n; }

  function chatHtml(me){
    var peer = DM.peer;
    if(!peer){
      return '<div class="dm-none"><div class="dm-none-ico">' + (window.icon ? icon('msg') : '') + '</div>'
        + '<b>选择一位同事开始对话</b><span>或点击「新私信」从成员列表里发起会话</span>'
        + '<button type="button" class="btn sm primary" data-act="dm-new">' + (window.icon ? icon('plus') : '') + '发起新私信</button></div>';
    }
    var info = peerInfo(peer);
    var lv = Social.levelFor ? Social.levelFor(Social.statsFor(peer)) : null;
    var typingOn = DM.typing[peer] && (Date.now() - DM.typing[peer] < 3500);
    return '<div class="dm-chat-head">'
      + '<button type="button" class="dm-back" data-act="dm-back" aria-label="返回会话列表">←</button>'
      + (Social.avatarHtml ? Social.avatarHtml(peer) : '')
      + '<div class="dm-chat-who"><b>' + esc(peer) + (lv ? ' <span class="sc-lv lv' + lv.cur.lv + '">TL' + lv.cur.lv + ' ' + esc(lv.cur.name) + '</span>' : '') + '</b>'
      + '<small>' + esc(({ admin: '管理员', teacher: '教师', guest: '访客' }[info.role] || '教师') + (info.subject ? ' · ' + info.subject : '')) + '</small></div>'
      + '<div class="dm-chat-acts"><button type="button" class="btn xs ghost" data-act="sm-user" data-u="' + esc(peer) + '">查看主页</button></div>'
      + '</div>'
      + '<div class="dm-msgs" id="dm-msgs">' + msgsHtml(peer, me) + '</div>'
      + '<div class="dm-typing" id="dm-typing"' + (typingOn ? '' : ' hidden') + '><i></i><i></i><i></i><span>' + esc(peer) + ' 正在输入…</span></div>'
      + '<div class="dm-composer">'
      +   '<textarea id="dm-input" rows="2" maxlength="1000" placeholder="写私信给 ' + esc(peer) + '…（Enter 发送，Shift+Enter 换行）">' + esc(DM.draft || '') + '</textarea>'
      +   '<button type="button" class="btn primary dm-send" data-act="dm-send">发送</button>'
      + '</div>'
      + '<div class="dm-safety">' + (window.icon ? icon('shield') : '') + '私信内容仅你与对方可见 · 请勿透露个人隐私，遇到骚扰请保留截图并联系管理员</div>';
  }

  function renderMessages(){
    var me = myName();
    if(!isServer()){
      return '<div class="page-head"><div><h1 class="page-title">私信</h1><div class="page-sub">一对一的校园私信，仅你与对方可见</div></div></div>'
        + '<div class="card"><div class="empty"><b>单机模式不支持私信</b>私信需要多人共享的服务器模式，启动服务后即可与同事对话<br><br><button class="btn" data-act="net-help">怎么变成多人共享</button></div></div>';
    }
    if(!me){
      return '<div class="page-head"><div><h1 class="page-title">私信</h1><div class="page-sub">一对一的校园私信，仅你与对方可见</div></div></div>'
        + '<div class="card"><div class="empty"><b>登录后才能收发私信</b>登录后，你的会话、未读提醒与在线状态都会同步<br><br><button class="btn primary" data-act="net-login">登录 / 注册</button></div></div>';
    }
    if(!Social.loaded){
      Social.load().then(function(){ if(App.route === 'messages') App.render(); });
      return '<div class="page-head"><div><h1 class="page-title">私信</h1></div></div><div class="cm-skel"><div class="cm-skel-hero"></div></div>';
    }
    /* 深链接 ?to=姓名 */
    var to = parseTo();
    if(to && to !== me && DM._qs !== S.query){ DM.peer = to; DM._qs = S.query; DM.mobileChat = true; }
    /* 成员目录用于显示学科与选人 */
    if(!Social.members && !DM._loadMembers){
      DM._loadMembers = true;
      Social.membersLoad().then(function(){ if(App.route === 'messages') App.render(); });
    }
    var unread = unreadAll(me);
    var listHtml = '<div class="dm-list-head"><div class="dm-list-title"><b>会话</b><span>' + (unread ? unread + ' 条未读' : '全部已读') + '</span></div>'
      + '<button type="button" class="btn sm primary" data-act="dm-new">' + (window.icon ? icon('plus') : '') + '新私信</button></div>'
      + '<div class="dm-search">' + (window.icon ? icon('search') : '') + '<input id="dm-q" type="search" placeholder="搜索联系人或消息…" value="' + esc(DM.q) + '"></div>'
      + '<div class="dm-convs" id="dm-convs">' + convListHtml(me) + '</div>';
    setTimeout(afterRenderDM, 0);
    return '<div class="page-head">'
      + '<div><h1 class="page-title">私信</h1><div class="page-sub">和同事一对一交流 · 新消息实时送达 · 未读数 ' + unread + '</div></div>'
      + '<div class="head-acts">'
      +   '<button type="button" class="btn sm ghost" data-act="route" data-route="community">返回 nhj</button>'
      +   '<button type="button" class="btn sm ghost" data-act="rt-online">' + (window.icon ? icon('users') : '') + '在线同事</button>'
      + '</div></div>'
      + '<div class="dm-app' + (DM.mobileChat ? ' chat-open' : '') + '">'
      +   '<aside class="dm-side">' + listHtml + '</aside>'
      +   '<section class="dm-main" id="dm-main">' + chatHtml(me) + '</section>'
      + '</div>';
  }
  Views.messages = function(){ return renderMessages(); };

  /* 进入会话时标记已读，并把消息滚动到底部 */
  function afterRenderDM(){
    var box = document.getElementById('dm-msgs');
    if(box) box.scrollTop = box.scrollHeight;
    var me = myName(), peer = DM.peer;
    if(me && peer){
      var convo = Social.dms[Social.dmKey(me, peer)];
      var msgs = (convo && convo.msgs) || [];
      var last = msgs.length ? String(msgs[msgs.length - 1].at || '') : '';
      var rd = Social.dmreads[me] || {};
      if(last && rd[peer] !== last){
        rd[peer] = last;
        Social.putDmRead(me, rd).then(function(){
          /* 已读游标落库后刷新未读数（下一次 rd 已相等，不会循环） */
          setTimeout(function(){ if(App.route === 'messages') App.render(); }, 80);
        }, function(){});
      }
    }
    /* 输入框恢复草稿与焦点（仅当上次是输入框聚焦，避免每次跳转抢焦点） */
    var ta = document.getElementById('dm-input');
    if(ta && DM.draft){
      ta.value = DM.draft;
    }
    if(ta && DM.focusInput){
      DM.focusInput = false;
      setTimeout(function(){ ta.focus(); try{ ta.selectionStart = ta.selectionEnd = ta.value.length; }catch(e){} }, 30);
    }
  }
  setTimeout(function(){
    if(window.App && App.route === 'messages') afterRenderDM();
  }, 0);

  function dmRefresh(keepFocus){
    if(App.route !== 'messages') return;
    if(document.activeElement && document.activeElement.id === 'dm-input'){
      DM.draft = document.activeElement.value;
      DM.focusInput = true;
    }
    App.render();
  }

  /* ---------------- 动作 ---------------- */
  Actions['dm-open'] = function(ds){
    if(!ds.u) return;
    DM.peer = ds.u; DM.mobileChat = true; DM.draft = '';
    DM.focusInput = true;
    App.render();
  };
  Actions['dm-back'] = function(){ DM.mobileChat = false; App.render(); };
  Actions['dm-new'] = function(){
    if(!logged()){ if(Actions['net-login']) Actions['net-login'](); return; }
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('plus') : '') + '发起新私信</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="dm-picker"><div class="cm-search-wrap">' + (window.icon ? icon('search') : '') + '<input id="dm-pick-q" type="search" placeholder="搜索同事姓名或学科…"></div>'
      + '<div class="dm-pick-list" id="dm-pick-list"><div class="empty">正在读取成员列表…</div></div></div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button></div>');
    var me = myName();
    Social.membersLoad(true).then(function(list){
      var box = document.getElementById('dm-pick-list');
      if(!box) return;
      var peers = (list || []).filter(function(x){ return x.name !== me; });
      function draw(kw){
        kw = String(kw || '').trim().toLowerCase();
        var hits = peers.filter(function(x){
          if(!kw) return true;
          return (x.name + ' ' + (x.subject || '')).toLowerCase().indexOf(kw) > -1;
        });
        box.innerHTML = hits.length ? hits.map(function(x){
          var lv = Social.levelFor ? Social.levelFor(Social.statsFor(x.name)) : null;
          return '<button type="button" class="dm-pick" data-act="dm-pick" data-u="' + esc(x.name) + '">'
            + (Social.avatarHtml ? Social.avatarHtml(x.name) : '')
            + '<span class="dm-pick-b"><b>' + esc(x.name) + '</b><small>' + esc(({ admin: '管理员', teacher: '教师', guest: '访客' }[x.role] || x.role) + (x.subject ? ' · ' + x.subject : '')) + (lv ? ' · TL' + lv.cur.lv + ' ' + lv.cur.name : '') + '</small></span>'
            + '<span class="dm-pick-go">发私信 →</span></button>';
        }).join('') : '<div class="empty">没有找到匹配的同事</div>';
      }
      draw('');
      var inp = document.getElementById('dm-pick-q');
      if(inp) inp.addEventListener('input', function(){ draw(inp.value); });
    });
  };
  Actions['dm-pick'] = function(ds){
    if(!ds.u) return;
    closeModal();
    DM.peer = ds.u; DM.draft = ''; DM.mobileChat = true; DM.focusInput = true;
    App.render();
  };
  Actions['dm-quick'] = function(ds){
    if(!DM.peer) return;
    DM.draft = ds.t || '';
    var ta = document.getElementById('dm-input');
    if(ta){ ta.value = DM.draft; ta.focus(); }
  };
  Actions['dm-send'] = function(){
    if(!logged()){ if(Actions['net-login']) Actions['net-login'](); return; }
    var me = myName(), peer = DM.peer;
    if(!peer){ toast('先选择一位同事'); return; }
    var ta = document.getElementById('dm-input');
    var text = ((ta ? ta.value : DM.draft) || '').trim();
    if(!text){ toast('先写点内容再发送'); return; }
    if(text.length > 1000){ toast('单条私信最多 1000 字'); return; }
    if(Social.checkText && Social.checkText(text)){ toast('消息包含不友善用语，请修改后再发送'); return; }
    var convo = Social.dmConvo(me, peer);
    convo.between = [me, peer].sort();
    convo.msgs = convo.msgs || [];
    convo.msgs.push({
      id: 'd_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      from: me, at: new Date().toISOString(), text: text
    });
    if(convo.msgs.length > 400) convo.msgs = convo.msgs.slice(-400);
    DM.draft = '';
    if(ta) ta.value = '';
    Social.putDm(Social.dmKey(me, peer), convo).then(function(){
      DM.focusInput = true;
      if(App.route === 'messages') App.render();
    }, function(e){
      DM.draft = text;
      toast(e.message || '发送失败');
    });
  };
  if(window.Realtime && Realtime.on){
    Realtime.on('kv', function(ev){
      if(!ev || ev.ns !== 'social') return;
      var k = String(ev.k || '');
      if(k.indexOf('dm|') !== 0 && k.indexOf('dmread|') !== 0) return;
      var me = myName();
      if(!me) return;
      if(k.indexOf('dm|') === 0 && k.split('|').indexOf(me) < 0) return;
      if(ev.by === me) return; /* 自己发的已经在本地更新 */
      Social.load(true).then(function(){
        if(App.route === 'messages') dmRefresh();
      });
    });
    Realtime.on('typing', function(ev){
      if(!ev || ev.to !== myName()) return;
      DM.typing[ev.from] = Date.now();
      if(App.route === 'messages' && DM.peer === ev.from){
        var el = document.getElementById('dm-typing');
        if(el){ el.hidden = false; }
        clearTimeout(DM.typing['_t_' + ev.from]);
        DM.typing['_t_' + ev.from] = setTimeout(function(){
          var e2 = document.getElementById('dm-typing');
          if(e2) e2.hidden = true;
        }, 3000);
      }
    });
    Realtime.on('poll', function(){
      if(App.route !== 'messages' || !logged()) return;
      Social.load(true).then(function(){
        var me = myName();
        if(me && Social.unreadTotalDm(me) >= 0) dmRefresh();
      });
    });
  }

  /* 输入事件：搜索会话、输入框保存草稿与「正在输入」 */
  document.addEventListener('input', function(e){
    var t = e.target;
    if(!t) return;
    if(t.id === 'dm-q'){
      DM.q = t.value;
      var box = document.getElementById('dm-convs');
      if(box) box.innerHTML = convListHtml(myName());
    }
    if(t.id === 'dm-input'){
      DM.draft = t.value;
      var peer = DM.peer, me = myName();
      if(peer && me && window.Realtime && Realtime.isLive()){
        var now = Date.now();
        if(now - DM._typingSent > 1200){
          DM._typingSent = now;
          Realtime.send({ type: 'typing', to: peer });
        }
      }
    }
  });
  document.addEventListener('keydown', function(e){
    var t = e.target;
    if(!t || t.id !== 'dm-input') return;
    if(e.key === 'Enter' && !e.shiftKey && !e.isComposing){
      e.preventDefault();
      Actions['dm-send']();
    }
  });

  /* 监听路由切换到 messages 后恢复滚动与已读 */
  window.addEventListener('hashchange', function(){
    if(/^#\/messages/.test(location.hash)){
      setTimeout(afterRenderDM, 50);
    }
  });
  if(window.Realtime && Realtime.on){
    Realtime.on('status', function(){
      if(App.route === 'messages') setTimeout(afterRenderDM, 60);
    });
  }
})();
