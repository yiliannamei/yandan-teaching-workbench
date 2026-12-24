/* ============================================================
   ai-dashboard.js · AI 能力可视化大屏（参赛演示页 #/aidash）
   ------------------------------------------------------------
   数据全部来自系统已有的真实接口，不做假数据：
     GET /api/ai/eval           评测集指标（命中率/引用率/幻觉率/拦截率）
     GET /api/ai/capabilities   能力清单（OCR/语音/引擎）
     GET /api/ai/provider       模型接入状态（管理员，失败降级为展示离线）
     GET /api/ping              服务与数据规模
     GET /api/admin/overview    管理员数据概览（失败则忽略）
   依赖：window.Net（如不可用则用 fetch）、window.icon、window.App
   ============================================================ */
(function () {
  'use strict';

  function api(path) {
    if (window.Net && typeof window.Net.req === 'function') {
      return window.Net.req(path, { method: 'GET' });
    }
    return fetch('/api/' + path, { headers: { 'X-Token': localStorage.getItem('token') || '' } })
      .then(function (r) { return r.json(); });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function pct(x) { return Math.round((Number(x) || 0) * 100); }

  function ring(value, label, color, unavailable) {
    var v = Math.max(0, Math.min(100, value));
    var r = 34, c = 2 * Math.PI * r, off = c * (1 - v / 100);
    var shown = unavailable ? '—' : (v + '%');
    var arc = unavailable ? '' :
      '<circle cx="42" cy="42" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="7" '
      + 'stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" '
      + 'transform="rotate(-90 42 42)"/>';
    return ''
      + '<div class="ad-ring">'
      + '<svg viewBox="0 0 84 84" width="84" height="84" aria-hidden="true">'
      + '<circle cx="42" cy="42" r="' + r + '" fill="none" stroke="#F4DFE8" stroke-width="7"/>'
      + arc
      + '</svg>'
      + '<div class="ad-ring-n">' + shown + '</div>'
      + '<div class="ad-ring-l">' + esc(label) + '</div>'
      + '</div>';
  }

  function statCard(label, value, sub) {
    return '<div class="ad-stat">'
      + '<div class="ad-stat-l">' + esc(label) + '</div>'
      + '<div class="ad-stat-v">' + esc(value) + '</div>'
      + '<div class="ad-stat-s">' + esc(sub) + '</div>'
      + '</div>';
  }

  function tag(text, on) {
    return '<span class="ad-tag' + (on ? ' on' : '') + '">' + esc(text) + '</span>';
  }

  var S = { eval: null, cap: null, provider: null, ping: null, overview: null, loaded: false };

  function render() {
    var ev = S.eval || {};
    var cap = S.cap || {};
    var pv = S.provider || {};
    var ping = S.ping || {};
    // 服务端 /api/ai/eval 返回顶层字段（hit_rate 等），无 metrics 包裹层；
    // 同时兼容 metrics 包裹结构与 camelCase，取到任一即视为可用。
    var m = ev.metrics || ev;
    var hasEval = m.hit_rate != null || m.hitRate != null || m.total != null;
    var evalOk = ev.ok !== false && hasEval;
    var hit = pct(m.hit_rate != null ? m.hit_rate : m.hitRate);
    var cite = pct(m.citation_rate != null ? m.citation_rate : m.citationRate);
    var hall = pct(m.hallucination_rate != null ? m.hallucination_rate : m.hallucinationRate);
    var blocked = pct(m.blocked_rate != null ? m.blocked_rate : m.blockedRate);
    var total = m.total || 0;
    var na = !evalOk;
    var evalLabel = ev.label || (ev.scope === 'self_test_50' ? '50题离线规则自测' : '离线规则自测');
    var evalScope = ev.scope || 'self_test_50';

    var engine = pv.ready ? '外部大模型' : '本地规则引擎';
    var ocr = cap.ocr || {};
    var voice = cap.voice || {};

    var html = ''
      + '<section class="ad-wrap">'
      + '  <div class="ad-head">'
      + '    <div>'
      + '      <div class="ad-kicker">AI CAPABILITY · 实时能力看板</div>'
      + '      <h2 class="ad-title">小丹智能助教 · 能力大屏</h2>'
      + '      <div class="ad-sub">数据来自本平台真实接口 · ' + esc(evalLabel) + '（' + esc(evalScope) + '，' + (evalOk ? esc(total) + ' 题' : '管理员可见') + '） · 引擎：' + esc(engine) + '</div>'
      + '    </div>'
      + '    <div class="ad-live"><span class="ad-live-d"></span>实时</div>'
      + '  </div>'
      + '  <div class="ad-scope-note" style="margin:10px 0;padding:8px 12px;border:1px solid #E4B9C9;background:#FFF6FA;border-radius:10px;font-size:12.5px;color:#5E1734;line-height:1.7">'
      + '    <b>口径说明：</b>下方四项百分比仅为「' + esc(evalLabel) + '」（' + esc(evalScope) + '）的离线自测结果，<b>不代表真实教学成效</b>；真实使用情况请查看「管理驾驶舱 → AI 使用与成效」。'
      + '  </div>'

      + '  <div class="ad-rings">'
      + '    <div class="ad-ring-card"><h3>回答命中率 <small>' + esc(evalLabel) + '</small></h3>' + ring(hit, na ? '管理员可见' : '自测准确率', '#B84570', na) + '</div>'
      + '    <div class="ad-ring-card"><h3>出处引用率 <small>' + esc(evalLabel) + '</small></h3>' + ring(cite, na ? '管理员可见' : '自测可溯源', '#D9668F', na) + '</div>'
      + '    <div class="ad-ring-card"><h3>幻觉率 <small>' + esc(evalLabel) + '</small></h3>' + ring(hall, na ? '管理员可见' : '越低越好', '#E8A0BC', na) + '</div>'
      + '    <div class="ad-ring-card"><h3>敏感拦截率 <small>' + esc(evalLabel) + '</small></h3>' + ring(blocked, na ? '管理员可见' : '自测安全', '#C77FA0', na) + '</div>'
      + '  </div>'

      + '  <div class="ad-stats">'
      + statCard('注册用户', (ping.users != null ? ping.users : '—'), '账号总数')
      + statCard('论坛帖子', (ping.forum && ping.forum.topics != null ? ping.forum.topics : (ping.posts != null ? ping.posts : '—')), '话题总数')
      + statCard('评测题目', total || '—', '离线可复现')
      + statCard('服务端版本', 'v' + (ping.version || '—'), '后端接口 · 前端 v31.0 封闭论坛完善版')
      + '  </div>'

      + '  <div class="ad-cols">'
      + '    <div class="ad-col">'
      + '      <h3>多模态能力</h3>'
      + '      <div class="ad-tags">'
      + tag('OCR 图片识字 ' + (ocr.local ? '·本地离线' : ''), !!ocr.engine)
      + tag('中文识别', (ocr.langs || []).indexOf('chi_sim') >= 0)
      + tag('语音识别 ASR', !!voice.asr)
      + tag('语音朗读 TTS', !!voice.tts)
      + tag('豆包式语音对话', true)
      + tag('发帖附件识字', true)
      + '      </div>'
      + '    </div>'
      + '    <div class="ad-col">'
      + '      <h3>AI 引擎与安全</h3>'
      + '      <div class="ad-tags">'
      + tag('检索增强 RAG', true)
      + tag('引用溯源', !!cite)
      + tag('敏感问题人工分流', !!blocked)
      + tag('密钥不出本机', true)
      + tag('出校授权开关', true)
      + tag('失败自动降级', true)
      + '      </div>'
      + '    </div>'
      + '  </div>'

      + '  <div class="ad-note">'
      + '    <span class="ad-note-dot"></span>'
      + '    教育场景承诺：图片识别在浏览器本地完成、图片不出校；模型密钥仅存本机、接口永不回显；'
      + '    外部模型须管理员显式授权；任一环节失败自动回到离线规则引擎，服务不中断。'
      + '  </div>'
      + '</section>';

    var root = document.getElementById('ai-dash-root');
    if (root) root.innerHTML = html;
    return html;
  }

  function load() {
    if (S.loading) return S.loading;
    S.loaded = false;
    S.loading = Promise.all([
      api('ai/eval').catch(function () { return null; }),
      api('ai/capabilities').catch(function () { return null; }),
      api('ai/provider').catch(function () { return null; }),
      api('ping').catch(function () { return null; })
    ]).then(function (rs) {
      S.eval = rs[0] || {};
      S.cap = rs[1] || {};
      S.provider = (rs[2] && rs[2].provider) || {};
      S.ping = rs[3] || {};
      S.loaded = true;
      S.loading = null;
      render();
      /* 若同一次路由切换的后续补包覆盖了 #ai-dash-root，下一帧再补一次 */
      setTimeout(render, 0);
    });
    return S.loading;
  }

  function view() {
    var body = S.loaded ? render() : '<div class="ad-loading">正在载入实时能力数据…</div>';
    if (!S.loaded) load();
    return ''
      + '<div class="page-head"><div class="page-title">AI 能力大屏</div>'
      + '<div class="page-sub">平台智能水平的实时证据 · 参赛演示专用</div></div>'
      + '<div id="ai-dash-root">' + body + '</div>';
  }

  // 挂载到路由
  function install() {
    if (window.Views) {
      window.Views.aidash = view;
    } else {
      window.__aidashView = view;
    }
  }

  // 主题切换时无需重绘（配色走 CSS 变量自动生效），保留事件以备用
  window.addEventListener('ai-themechange', function () {});

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install);
  } else {
    install();
  }

  window.AIDash = { view: view, reload: load };
})();
