/* ==========================================================
   a11y.js · v17.0 无障碍与显示偏好（WCAG 2.1 AA 读屏适配增强）
   ----------------------------------------------------------
     · 跳转链接「跳到主要内容」：键盘 Tab 第一下即可跳过导航
     · 显示偏好：大字号 / 高对比 / 减少动效（写入 html[data-a11y-*]，本机记忆）
     · 右下角「无障碍」悬浮按钮 + 设置面板 + 无障碍声明
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined') return;
  var LS = 'twb_a11y_v1';
  var DEF = { big: false, hc: false, calm: false };
  var P = DEF;
  try{ var raw = JSON.parse(localStorage.getItem(LS) || '{}') || {}; P = { big: !!raw.big, hc: !!raw.hc, calm: !!raw.calm }; }catch(e){}

  function apply(){
    var h = document.documentElement;
    h.setAttribute('data-a11y-big', P.big ? '1' : '0');
    h.setAttribute('data-a11y-hc', P.hc ? '1' : '0');
    h.setAttribute('data-a11y-calm', P.calm ? '1' : '0');
    if(!h.getAttribute('lang')) h.setAttribute('lang', 'zh-CN');
  }
  function save(){ try{ localStorage.setItem(LS, JSON.stringify(P)); }catch(e){} }
  apply();

  function ensureDom(){
    if(!document.body) return;
    if(!document.getElementById('a11y-skip')){
      var a = document.createElement('a');
      a.id = 'a11y-skip'; a.className = 'skip-link'; a.href = '#app';
      a.textContent = '跳到主要内容';
      a.addEventListener('click', function(ev){
        var t = document.getElementById('app') || document.querySelector('main') || document.querySelector('.main');
        if(t){ ev.preventDefault(); if(!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1'); t.focus(); t.scrollIntoView({ block: 'start' }); }
      });
      document.body.insertBefore(a, document.body.firstChild);
    }
    if(!document.getElementById('a11y-fab')){
      var b = document.createElement('button');
      b.id = 'a11y-fab'; b.type = 'button'; b.className = 'a11y-fab';
      b.setAttribute('aria-label', '无障碍与显示设置'); b.title = '无障碍与显示设置（大字号 / 高对比 / 减少动效）';
      b.setAttribute('data-act', 'a11y-panel');
      b.innerHTML = (window.icon ? icon('eye') : '') + '<span>无障碍</span>';
      document.body.appendChild(b);
    }
    var main = document.querySelector('.main, main, #app');
    if(main && !main.getAttribute('role')) main.setAttribute('role', 'main');
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureDom); else setTimeout(ensureDom, 0);

  function panelHtml(){
    function row(k, title, desc){
      var on = !!P[k];
      return '<button type="button" class="a11y-row' + (on ? ' on' : '') + '" data-act="a11y-toggle" data-k="' + k + '" aria-pressed="' + on + '">'
        + '<span class="a11y-row-t"><b>' + title + '</b><small>' + desc + '</small></span>'
        + '<span class="a11y-sw" aria-hidden="true"><i></i></span></button>';
    }
    return '<div class="modal-head"><h3>' + (window.icon ? icon('eye') : '') + '无障碍与显示设置</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="a11y-panel">'
      +   row('big', '大字号', '正文与按钮整体放大 12%，投屏与低视力用户更易读')
      +   row('hc', '高对比度', '黑白高对比配色、深色文字与加粗边框，减少弱视阅读困难')
      +   row('calm', '减少动效', '关闭页面动画与过渡，适合对闪烁敏感的用户')
      +   '<div class="a11y-note"><b>无障碍声明（WCAG 2.1 AA 自评）</b>'
      +     '<ul><li>键盘可达：Tab 第一下出现「跳到主要内容」，所有按钮 / 链接可键盘聚焦，聚焦态有明显描边</li>'
      +     '<li>读屏适配：图片带 alt、图标按钮带 aria-label、进度条带 role="progressbar" 与 aria-valuenow、动态结果区带 aria-live</li>'
      +     '<li>对比度：正文与背景对比度 ≥ 4.5:1（雾彩四色主题已实测）；开启高对比度后可进一步提升至 ≥ 7:1</li>'
      +     '<li>不依赖颜色：状态同时用文字标签（待处理 / 已处理 / 已实名）表达，不只靠颜色区分</li>'
      +     '<li>动态效果：遵循系统「减少动态效果」偏好，并可在本面板手动关闭</li></ul>'
      +     '<span>如遇无障碍使用障碍，可通过「帮助中心」或消息中心向管理员反馈，我们会在 3 个工作日内回复。</span></div>'
      +   '<div class="modal-foot"><button type="button" class="btn primary" data-act="close-modal">完成</button></div>'
      + '</div>';
  }
  Actions['a11y-panel'] = function(){ if(window.openModal) openModal(panelHtml()); };
  Actions['a11y-toggle'] = function(ds){
    var k = ds.k;
    if(k !== 'big' && k !== 'hc' && k !== 'calm') return;
    P[k] = !P[k]; save(); apply();
    if(window.openModal) openModal(panelHtml());
    if(window.toast) toast(P[k] ? '已开启' : '已关闭');
  };
  /* 暴露给其他模块/测试读取 */
  window.A11Y = { get: function(){ return { big: P.big, hc: P.hc, calm: P.calm }; }, apply: apply };
})();
