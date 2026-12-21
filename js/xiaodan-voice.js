/* ==========================================================
   js/xiaodan-voice.js · v25.0 小丹 · 语音聊天（豆包式全屏语音）
   ----------------------------------------------------------
   · 语音识别：浏览器 Web Speech API（Chrome / Edge 支持中文）
   · 语音合成：speechSynthesis（系统自带中文发音人，离线可用）
   · 交互：点一下开始说 → 说完自动发送 → 小丹语音回答 → 自动继续听
     （可打断：小丹说话时点麦克风立即停止并开始听）
   · 降级：浏览器不支持语音识别时，语音面板内仍可打字对话
   ========================================================== */
(function () {
  'use strict';
  if (window.XDVoice) return;

  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var SYN = ('speechSynthesis' in window) ? window.speechSynthesis : null;

  var V = {
    open: false, state: 'idle', listening: false, tts: true, auto: true, rate: 1.0, voice: '',
    live: '', interim: '', reply: '', err: '', msgs: 0, suggestions: [],
    rec: null, wantListen: false, speaking: false, lastAt: 0, orbT: null
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function icon(n) { return (typeof window.icon === 'function' ? window.icon(n) : ''); }
  function host() {
    var el = document.getElementById('xd-voice-host');
    if (!el) {
      el = document.createElement('div');
      el.id = 'xd-voice-host';
      document.body.appendChild(el);
    }
    return el;
  }

  function zhVoices() {
    if (!SYN) return [];
    var vs = SYN.getVoices() || [];
    return vs.filter(function (v) { return /^zh/i.test(v.lang || ''); });
  }
  function pickVoice() {
    var zs = zhVoices();
    if (!zs.length) return null;
    if (V.voice) {
      for (var i = 0; i < zs.length; i++) if (zs[i].name === V.voice) return zs[i];
    }
    var prefer = ['Xiaoxiao', 'Xiaoyi', 'Yunxi', 'Huihui', 'Yaoyao', 'Tingting', 'Ting-Ting', 'Meijia', 'Sinji'];
    for (var k = 0; k < prefer.length; k++) {
      for (var j = 0; j < zs.length; j++) {
        if ((zs[j].name || '').indexOf(prefer[k]) > -1) return zs[j];
      }
    }
    return zs[0];
  }

  function cleanForSpeech(t) {
    return String(t || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/[*_`#>|]/g, '')
      .replace(/https?:\/\/\S+/g, '链接')
      .replace(/\s*\n+\s*/g, '，')
      .replace(/[，,]{2,}/g, '，')
      .replace(/^\s*[，。]/, '')
      .slice(0, 600);
  }

  /** 朗读文本；done 在读完（或被取消）时回调 */
  function speak(text, done) {
    if (!SYN || !V.tts) { if (done) done(false); return; }
    var t = cleanForSpeech(text);
    if (!t) { if (done) done(false); return; }
    try { SYN.cancel(); } catch (e) {}
    var u = new SpeechSynthesisUtterance(t);
    u.lang = 'zh-CN';
    u.rate = (typeof V.rate === 'number' && isFinite(V.rate)) ? V.rate : 1.0;
    u.pitch = 1.02;
    var v = pickVoice();
    if (v) u.voice = v;
    var finished = false;
    var fin = function (ok) {
      if (finished) return;
      finished = true;
      V.speaking = false;
      if (V.open && V.state === 'speak') setState(V.auto && SR ? 'listen' : 'idle');
      if (done) done(ok);
      if (V.open && V.auto && SR && V.wantListen) setTimeout(startListen, 260);
    };
    u.onend = function () { fin(true); };
    u.onerror = function () { fin(false); };
    V.speaking = true;
    setState('speak');
    try { SYN.speak(u); } catch (e) { fin(false); }
    /* 兜底：部分浏览器 onend 不触发 */
    clearTimeout(V.orbT);
    V.orbT = setTimeout(function () {
      if (V.speaking) { try { SYN.cancel(); } catch (e) {} fin(true); }
    }, Math.min(60000, 4000 + t.length * 260));
  }
  function stopSpeak() {
    try { if (SYN) SYN.cancel(); } catch (e) {}
    V.speaking = false;
  }

  /* ---------------- 语音识别 ---------------- */
  function buildRec() {
    if (!SR) return null;
    if (V.rec) return V.rec;
    var r = new SR();
    r.lang = 'zh-CN';
    r.continuous = false;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.onstart = function () { V.listening = true; V.err = ''; setState('listen'); };
    r.onresult = function (e) {
      var fin = '', itm = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var res = e.results[i];
        if (res.isFinal) fin += res[0].transcript;
        else itm += res[0].transcript;
      }
      if (itm) { V.interim = itm; V.live = itm; render(); }
      if (fin) {
        V.interim = '';
        var text = String(fin).trim();
        if (!text) return;
        V.live = text;
        V.listening = false;
        try { r.stop(); } catch (e2) {}
        V.state = 'think';
        render();
        if (typeof V.onUtterance === 'function') V.onUtterance(text);
      }
    };
    r.onerror = function (e) {
      var code = (e && e.error) || '';
      V.listening = false;
      if (code === 'no-speech' || code === 'aborted') {
        if (V.open && V.wantListen && V.state === 'listen') setTimeout(startListen, 300);
        return;
      }
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        V.wantListen = false;
        V.err = '没有麦克风权限：请点地址栏左侧的锁形图标，允许「麦克风」，或直接在下方打字。';
      } else if (code === 'network') {
        V.wantListen = false;
        V.err = '语音识别需要联网（Chrome / Edge 的语音服务），当前网络不可用；可以先打字，或换 Edge 浏览器再试。';
      } else if (code === 'audio-capture') {
        V.wantListen = false;
        V.err = '没有检测到麦克风设备，请检查设备后重试。';
      } else {
        V.err = '语音识别暂时不可用（' + code + '），可以再点一次麦克风，或直接打字。';
      }
      setState('idle');
    };
    r.onend = function () {
      V.listening = false;
      if (V.open && V.wantListen && V.state === 'listen' && !V.interim) {
        setTimeout(startListen, 260);
      } else if (V.state === 'listen') {
        setState(V.wantListen ? 'listen' : 'idle');
      }
    };
    V.rec = r;
    return r;
  }

  function startListen() {
    if (!V.open) return;
    if (!SR) {
      V.err = '当前浏览器不支持语音识别，请用 Chrome 或 Edge 打开；也可以直接在下方打字。';
      setState('idle'); render(); return;
    }
    if (V.speaking) stopSpeak();
    var r = buildRec();
    if (!r) return;
    V.wantListen = true;
    V.err = '';
    V.interim = '';
    if (V.state !== 'listen') { V.state = 'listen'; render(); }
    try { r.start(); } catch (e) {
      /* 已经在识别中：忽略 InvalidStateError */
      if (!/already started|InvalidState/i.test(String(e && e.message || e))) {
        V.err = '无法启动语音识别：' + ((e && e.message) || e);
        render();
      }
    }
  }
  function stopListen() {
    V.wantListen = false;
    V.listening = false;
    try { if (V.rec) V.rec.stop(); } catch (e) {}
    if (V.state === 'listen') setState('idle');
  }

  function setState(s) {
    V.state = s;
    render();
  }

  /* ---------------- 渲染 ---------------- */
  function bars() {
    var out = '';
    for (var i = 0; i < 28; i++) {
      var h = 8 + Math.round(8 + 14 * Math.abs(Math.sin(i * 1.7)));
      out += '<i style="height:' + h + 'px;animation-delay:' + ((i % 7) * 0.09).toFixed(2) + 's"></i>';
    }
    return out;
  }
  var STATE_TXT = {
    idle: '点一下，和小丹说话', listen: '我在听…', think: '小丹正在思考…', speak: '小丹正在回答…'
  };

  function render() {
    if (!V.open) { host().innerHTML = ''; return; }
    var st = V.state;
    var live = V.interim || V.live || '';
    var hint = '';
    if (st === 'idle') hint = SR ? '点下面的麦克风开始说话，说完自动发送；小丹会用语音回答。' : '当前浏览器不支持语音识别，可在下方打字；小丹仍会用语音回答。';
    if (st === 'listen') hint = '说完会自动发送；小丹回答时点麦克风可以打断。';
    if (st === 'think') hint = '正在查校内资料 / 计算中…';
    if (st === 'speak') hint = '点麦克风可以打断小丹，直接说下一句。';
    var html = ''
      + '<div class="xd-voice-mask ' + (st === 'listen' ? 'is-listen' : st === 'speak' ? 'is-speak' : '') + '" role="dialog" aria-modal="true" aria-label="小丹语音聊天">'
      + '  <div class="xd-v-top"><span class="xd-pill">' + icon('mic') + ' 语音聊天 · 小丹</span>'
      +      '<span class="xd-pill">' + (SR ? '语音识别 已就绪' : '语音识别 不可用') + '</span>'
      +      '<span class="xd-pill">' + (SYN ? '语音合成 已就绪' : '语音合成 不可用') + '</span></div>'
      + '  <button type="button" class="xd-v-close" data-xdv="close" aria-label="关闭语音聊天">×</button>'
      + '  <div class="xd-v-body">'
      + '    <div class="xd-orb ' + (st === 'listen' ? 'is-listen' : st === 'think' ? 'is-think' : st === 'speak' ? 'is-speak' : '') + '" data-xdv="tap" role="button" tabindex="0" aria-label="点一下开始或停止说话"><i></i></div>'
      + '    <div class="xd-wave" aria-hidden="true">' + bars() + '</div>'
      + '    <div class="xd-v-state">' + esc(STATE_TXT[st] || '') + '</div>'
      + '    <div class="xd-v-live ' + (V.interim ? 'interim' : '') + '">' + (live ? esc(live) : (st === 'idle' ? '你可以说：「孩子发烧怎么请假？」「解方程 3x+5=20」「来一句飞花令」' : '　')) + '</div>'
      + '    <div class="xd-v-reply ' + (V.reply ? 'on' : '') + '">' + esc(V.reply || '') + '</div>'
      + (V.err ? '<div class="xd-v-tip" style="position:static;color:#FFD9A8;background:rgba(255,180,80,.14);border:1px solid rgba(255,180,80,.35);border-radius:12px;padding:8px 12px;font-size:12.4px;line-height:1.6;max-width:620px">' + esc(V.err) + '</div>' : '')
      + (V.suggestions && V.suggestions.length ? '<div class="xd-v-chips">' + V.suggestions.slice(0, 4).map(function (s) {
          return '<button type="button" data-xdv="chip" data-q="' + esc(s) + '">' + esc(s) + '</button>';
        }).join('') + '</div>' : '')
      + '    <div class="xd-v-ctrl">'
      + '      <button type="button" class="xd-v-btn ' + (st === 'listen' ? 'on' : '') + ' big ' + (st === 'listen' ? 'rec' : '') + '" data-xdv="tap">'
      +        icon(st === 'listen' ? 'stop' : 'mic') + (st === 'listen' ? ' 停止' : st === 'speak' ? ' 打断并说话' : ' 开始说话') + '</button>'
      + '      <button type="button" class="xd-v-btn ' + (V.tts ? 'on' : '') + '" data-xdv="tts">' + icon(V.tts ? 'volume' : 'volumeOff') + ' 语音回答</button>'
      + '      <button type="button" class="xd-v-btn ' + (V.auto ? 'on' : '') + '" data-xdv="auto">' + icon('loop') + ' 连续对话</button>'
      + '    </div>'
      + '    <div class="xd-v-ctrl" style="margin-top:2px">'
      + '      <input id="xdv-text" class="xd-ta" style="max-width:360px;width:100%;background:rgba(255,255,255,.10);border:1px solid rgba(255,255,255,.22);border-radius:12px;color:#fff;padding:9px 12px;font-size:13.4px" placeholder="也可以打字发给小丹，回车发送" />'
      + '      <button type="button" class="xd-v-btn" data-xdv="send">' + icon('send') + ' 发送</button>'
      + '    </div>'
      + '  </div>'
      + '  <div class="xd-v-tip">' + esc(hint) + '</div>'
      + '</div>';
    host().innerHTML = html;
    var inp = document.getElementById('xdv-text');
    if (inp && V._pendingText) { inp.value = V._pendingText; V._pendingText = ''; }
    if (inp) {
      inp.onkeydown = function (e) {
        if (e.key === 'Enter') { e.preventDefault(); sendTyped(); }
      };
    }
  }

  function sendTyped() {
    var inp = document.getElementById('xdv-text');
    var t = inp ? String(inp.value || '').trim() : '';
    if (!t) return;
    V.live = t; V.reply = ''; V.err = '';
    V.state = 'think'; render();
    stopSpeak(); stopListen();
    if (typeof V.onUtterance === 'function') V.onUtterance(t);
  }

  /* ---------------- 对外接口 ---------------- */
  V.openPanel = function () {
    V.open = true; V.err = ''; V.reply = ''; V.live = ''; V.interim = '';
    V.state = SR ? 'listen' : 'idle';
    render();
    if (SR) { V.wantListen = true; setTimeout(startListen, 120); }
  };
  V.close = function () {
    V.open = false; V.wantListen = false;
    stopListen(); stopSpeak();
    try { if (SYN) SYN.cancel(); } catch (e) {}
    render();
    if (typeof V.onClose === 'function') V.onClose();
  };
  V.tap = function () {
    if (V.state === 'listen') {
      if (V.interim || V.live) {
        var t = String(V.interim || V.live).trim();
        V.interim = ''; V.listening = false;
        try { V.rec && V.rec.stop(); } catch (e) {}
        if (t) { V.state = 'think'; render(); if (typeof V.onUtterance === 'function') V.onUtterance(t); return; }
      }
      stopListen();
      V.state = 'idle'; render();
      return;
    }
    if (V.state === 'speak') { stopSpeak(); }
    V.reply = '';
    V.state = 'listen';
    V.wantListen = true;
    render();
    startListen();
  };
  /** 小丹回答后调用：显示文字、朗读，读完后自动继续听 */
  V.onReply = function (text, suggestions) {
    V.reply = String(text || '');
    V.suggestions = suggestions || [];
    V.live = '';
    if (!V.open) return;
    if (V.tts && SYN) {
      V.state = 'speak';
      render();
      speak(V.reply, function () {
        if (V.open && V.state !== 'listen' && V.wantListen && V.auto && SR) {
          /* speak 内部已安排自动继续听 */
        }
      });
    } else {
      V.state = V.auto && SR ? 'listen' : 'idle';
      render();
      if (V.state === 'listen' && V.wantListen) setTimeout(startListen, 350);
    }
  };
  V.onError = function (msg) {
    V.err = msg || '小丹暂时没有回应，请再试一次';
    V.state = V.auto && SR ? 'listen' : 'idle';
    render();
  };
  V.setTts = function (on) {
    V.tts = !!on;
    if (!V.tts) stopSpeak();
    render();
  };
  V.setAuto = function (on) {
    V.auto = !!on;
    if (V.auto && V.open && V.state === 'idle' && SR) { V.wantListen = true; startListen(); }
    render();
  };
  V.setRate = function (r) { V.rate = Math.max(0.7, Math.min(1.5, +r || 1)); };
  V.speak = speak;
  V.stopSpeak = stopSpeak;
  V.supported = function () { return !!SR; };
  V.ttsSupported = function () { return !!SYN; };

  /* 事件委托（语音面板在 body 下，不走 Actions） */
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-xdv]') : null;
    if (!el) return;
    var act = el.getAttribute('data-xdv');
    if (act === 'close') V.close();
    else if (act === 'tap') V.tap();
    else if (act === 'tts') V.setTts(!V.tts);
    else if (act === 'auto') V.setAuto(!V.auto);
    else if (act === 'send') sendTyped();
    else if (act === 'chip') {
      V.live = el.getAttribute('data-q') || '';
      V.reply = ''; V.state = 'think'; render();
      stopSpeak(); stopListen();
      if (typeof V.onUtterance === 'function') V.onUtterance(V.live);
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && V.open) V.close();
  });
  if (SYN && typeof SYN.onvoiceschanged !== 'undefined') {
    try { SYN.onvoiceschanged = function () { if (V.open) render(); }; } catch (e) {}
  }

  window.XDVoice = V;
})();
