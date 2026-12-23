/* ============================================================
   ai-tech.js · AI 科技主题切换器（参赛演示主题）
   ------------------------------------------------------------
   插件式：只依赖 window.localStorage 与 document.body，不碰业务代码。
   右下角悬浮按钮一键切换「樱雾花漾 / AI 科技」两套主题，记忆用户选择。
   切换时派发 ai-themechange 事件，供 AI 大屏等组件重绘。
   ============================================================ */
(function () {
  'use strict';
  var KEY = 'yandan_ai_theme';

  function apply(tech) {
    if (tech) {
      document.body.classList.add('ai-tech');
    } else {
      document.body.classList.remove('ai-tech');
    }
    var btn = document.getElementById('aiTechToggle');
    if (btn) {
      btn.setAttribute('aria-pressed', tech ? 'true' : 'false');
      var label = btn.querySelector('.lbl');
      if (label) label.textContent = tech ? '樱雾花漾' : 'AI 科技';
    }
    try { window.dispatchEvent(new CustomEvent('ai-themechange', { detail: { tech: tech } })); } catch (e) {}
  }

  function current() {
    return document.body.classList.contains('ai-tech');
  }

  function boot() {
    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) {}

    var btn = document.createElement('button');
    btn.id = 'aiTechToggle';
    btn.className = 'ai-tech-toggle';
    btn.type = 'button';
    btn.title = '切换配色主题（樱雾花漾 / AI 科技）';
    btn.setAttribute('aria-label', '切换配色主题');
    btn.innerHTML = '<span class="dot"></span><span class="lbl"></span>';
    btn.addEventListener('click', function () {
      var next = !current();
      apply(next);
      try { localStorage.setItem(KEY, next ? 'tech' : 'warm'); } catch (e) {}
    });
    document.body.appendChild(btn);
    // 按钮创建后再应用主题，否则 .lbl 文案无法写入
    apply(saved === 'tech');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.AITheme = { apply: apply, current: current };
})();
