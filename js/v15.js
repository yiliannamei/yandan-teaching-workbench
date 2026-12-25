/* ==========================================================
   v15.js · 「nhj · 花信」清新主题交互增强
   只做增量：顶栏 / 主题切换 / 阅读进度 / 代码复制 / 图片灯箱 /
   回到顶部 / 滚动入场 / 快捷键。不改动原有业务逻辑。
   ========================================================== */
(function(){
  'use strict';
  if(window.__V15__) return;
  window.__V15__ = true;

  var THEME_KEY = 'twb_theme_v15';
  var $ = function(s, r){ return (r || document).querySelector(s); };
  var $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- 主题 ---------- */
  function applyTheme(t){
    var html = document.documentElement;
    if(t === 'dark') html.setAttribute('data-theme', 'dark');
    else html.removeAttribute('data-theme');
    var meta = document.querySelector('meta[name="theme-color"]');
    if(meta) meta.setAttribute('content', t === 'dark' ? '#1D1A22' : '#FDFBF8');
    var btn = $('#v15-theme');
    if(btn){
      btn.innerHTML = t === 'dark'
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20.2 14.2A8.2 8.2 0 1 1 9.8 3.8a6.6 6.6 0 0 0 10.4 10.4z"/></svg>';
      btn.title = t === 'dark' ? '切换到浅色' : '切换到深色';
      btn.setAttribute('aria-label', btn.title);
    }
  }
  function currentTheme(){
    try{ return localStorage.getItem(THEME_KEY) || 'light'; }catch(e){ return 'light'; }
  }
  function toggleTheme(){
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    try{ localStorage.setItem(THEME_KEY, next); }catch(e){}
    applyTheme(next);
  }
  applyTheme(currentTheme());

  /* ---------- 路由标题 ---------- */
  function routeInfo(){
    var r = (window.App && App.route) || 'overview';
    var hub = (window.HUB_OF && window.HUB_OF[r]) || r;
    var title = '', group = '';
    var nav = (typeof NAV !== 'undefined') ? NAV : (window.NAV || []);
    for(var i = 0; i < nav.length; i++){
      if(nav[i].r === hub){ title = nav[i].t; group = nav[i].g; break; }
    }
    if(!title && window.HUBS && HUBS[hub]){
      title = HUBS[hub].title || hub;
      group = HUBS[hub].group || '';
    }
    if(!title) title = '燕丹学校';
    return { title: title, group: group, route: r };
  }

  /* ---------- 顶栏 ---------- */
  function injectTopbar(){
    if($('.tb15')) return;
    var main = $('.main');
    if(!main) return;
    var bar = document.createElement('header');
    bar.className = 'tb15';
    bar.innerHTML =
      '<div class="tb15-crumb"><b id="v15-crumb-t">今日校园</b><span id="v15-crumb-s">北京市昌平区燕丹学校</span></div>'
      + '<button type="button" class="tb15-search" data-act="search-page" aria-label="全站搜索">'
      +   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="11" cy="11" r="6.3"/><path d="M16 16l4 4"/></svg>'
      +   '<span>搜索话题、资源、工具、影音…</span><kbd>Ctrl K</kbd>'
      + '</button>'
      + '<div class="tb15-right">'
      +   '<button type="button" class="tb15-ai" data-act="route" data-route="ai" title="AI 助教小丹 · 点我问问题" aria-label="AI 助教小丹">'
      +     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L18.5 9l-4.6 1.4L12 15l-1.9-4.6L5.5 9l4.6-1.4z"/><path d="M18.2 15.2l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7z"/></svg>'
      +     '<span>问小丹</span>'
      +   '</button>'
      +   '<span class="tb15-live" id="v15-live"><i></i><span>实时在线</span></span>'
      +   '<button type="button" class="tb15-ico" id="v15-theme" aria-label="切换深浅色"></button>'
      +   '<button type="button" class="tb15-ico" data-act="route" data-route="inbox" title="消息中心" aria-label="消息中心">'
      +     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2H5z"/><path d="M10 20.5h4"/></svg>'
      +   '</button>'
      +   '<button type="button" class="tb15-logout" id="v15-logout" data-act="net-logout" style="display:none" title="退出登录，换其他教师账号">退出</button>'
      +   '<button type="button" class="tb15-user" id="v15-user" aria-label="我的账号"></button>'
      + '</div>';
    main.insertBefore(bar, main.firstChild);
    applyTheme(currentTheme());
    $('#v15-theme').addEventListener('click', toggleTheme);
    $('#v15-user').addEventListener('click', function(){
      /* v32.0 修订 311：右上角账号按钮直达「我的主页」（统一汇总旧版帖、
         45 区话题、光影影音与全部回复，且每行可编辑/删除），不再只跳到
         仅统计社区话题与徽章的「我的成长」而漏掉教师发布的音乐。 */
      if(window.Net && Net.me) App.go('me');
      else if(window.Actions && Actions['net-login']) Actions['net-login']();
    });
    syncTopbar();
  }

  function syncTopbar(){
    var info = routeInfo();
    var t = $('#v15-crumb-t'), s = $('#v15-crumb-s');
    if(t) t.textContent = info.title;
    if(s) s.textContent = info.group ? ('燕丹学校 · ' + info.group) : '北京市昌平区燕丹学校';
    var live = $('#v15-live');
    if(live){
      var n = 0;
      try{ n = (window.Realtime && Realtime.presence) ? Realtime.presence().length : 0; }catch(e){}
      live.innerHTML = '<i></i><span>' + (n > 0 ? n + ' 人在线' : '实时在线') + '</span>';
    }
    /* 窄屏侧栏隐藏，顶栏必须提供可见的「退出」，否则教师无法切换账号 */
    var lo = $('#v15-logout');
    if(lo) lo.style.display = (window.Net && Net.mode === 'server' && Net.me) ? '' : 'none';
    var u = $('#v15-user');
    if(u){
      var me = window.Net && Net.me;
      if(me){
        var roleMap = { admin: '管理员', teacher: '教师', guest: '访客' };
        var initial = String(me.name || '师').slice(0, 1);
        u.innerHTML = '<span class="tb15-ava">' + initial + '</span><b>' + String(me.name || '').replace(/[<>&]/g, '') + '</b><i>' + (roleMap[me.role] || '成员') + '</i>';
        u.title = me.name + ' · ' + (roleMap[me.role] || '成员');
      }else{
        u.innerHTML = '<span class="tb15-ava">客</span><b>登录 / 注册</b>';
        u.title = '登录或注册';
      }
    }
  }

  /* ---------- 路由渲染后处理 ---------- */
  function afterRender(){
    syncTopbar();
    try{ document.body.classList.toggle('v15-noseo', !!(window.App && App.route && App.route !== 'overview')); }catch(e){}
    enhanceCommunity();
    enhanceCodeBlocks($('#view'));
    setupReveal();
    // 每次换页刷新顶栏激活态（若主内容被重绘）
    if(!$('.tb15')) injectTopbar();
  }

  /* 论坛页：给 hero 增加一枚「今日精华 / 搜索」快捷入口 + 板块说明 */
  function enhanceCommunity(){
    var hero = $('.cm-hero');
    if(!hero || hero.dataset.v15) return;
    hero.dataset.v15 = '1';
  }

  /* ---------- 阅读进度条 & 详情增强 ---------- */
  var progress = null;
  function ensureProgress(){
    if(progress) return progress;
    progress = document.createElement('div');
    progress.className = 'v15-progress';
    document.body.appendChild(progress);
    return progress;
  }
  function detailModal(){
    return document.querySelector('#modal-host .modal.cm-detail-modal');
  }
  function updateProgress(){
    var box = detailModal();
    if(!box){ if(progress) progress.classList.remove('on'); return; }
    var p = ensureProgress();
    var max = box.scrollHeight - box.clientHeight;
    var ratio = max > 0 ? Math.max(0, Math.min(1, box.scrollTop / max)) : 0;
    p.style.width = (ratio * 100).toFixed(2) + '%';
    p.classList.add('on');
  }
  function enhanceDetail(){
    var box = detailModal();
    if(!box || box.dataset.v15 === '1') return;
    box.dataset.v15 = '1';
    // 阅读时长
    var body = box.querySelector('.cm-d-body');
    var meta = box.querySelector('.cm-d-meta');
    if(body && meta && !meta.querySelector('.v15-read')){
      var text = (body.textContent || '').replace(/\s+/g, '');
      var mins = Math.max(1, Math.round(text.length / 320));
      var span = document.createElement('span');
      span.className = 'v15-read';
      span.style.cssText = 'margin-left:auto;font-size:11.5px;color:var(--muted);white-space:nowrap;display:inline-flex;align-items:center;gap:5px;font-family:var(--font-num)';
      span.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="8.2"/><path d="M12 7.5V12l3 1.8"/></svg>约 ' + mins + ' 分钟读完';
      meta.appendChild(span);
    }
    enhanceCodeBlocks(box);
    box.addEventListener('scroll', updateProgress, { passive: true });
    ['wheel', 'touchmove', 'pointerdown', 'keydown'].forEach(function(ev){
      box.addEventListener(ev, function(){ box.dataset.v15touched = '1'; }, { passive: true });
    });
    /* openModal 会自动聚焦第一个输入框（评论框），在手机上会把弹窗滚到底部；
       打开话题时应从标题开始读，所以这里把焦点还回去并回到顶部 */
    setTimeout(function(){
      var ae = document.activeElement;
      if(ae && box.contains(ae) && /^(TEXTAREA|INPUT)$/.test(ae.tagName)) ae.blur();
      if(!box.dataset.v15touched) box.scrollTop = 0;
      updateProgress();
    }, 120);
    setTimeout(function(){ if(!box.dataset.v15touched) box.scrollTop = 0; updateProgress(); }, 420);
  }

  /* ---------- 代码块复制 ---------- */
  function enhanceCodeBlocks(root){
    if(!root) return;
    $$('pre', root).forEach(function(pre){
      if(pre.dataset.v15copy) return;
      if(!pre.closest('.cm-detail, .cm-detail-modal, .cm-d-body, .cm-c-text, .cm-md')) return;
      pre.dataset.v15copy = '1';
      if(getComputedStyle(pre).position === 'static') pre.style.position = 'relative';
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'v15-copy';
      b.textContent = '复制';
      b.addEventListener('click', function(e){
        e.stopPropagation();
        var code = pre.querySelector('code');
        var txt = (code ? code.textContent : pre.textContent) || '';
        var done = function(){
          b.textContent = '已复制'; b.classList.add('ok');
          setTimeout(function(){ b.textContent = '复制'; b.classList.remove('ok'); }, 1600);
        };
        if(navigator.clipboard && navigator.clipboard.writeText){
          navigator.clipboard.writeText(txt).then(done, function(){ fallbackCopy(txt); done(); });
        }else{ fallbackCopy(txt); done(); }
      });
      pre.appendChild(b);
    });
  }
  function fallbackCopy(txt){
    try{
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }catch(e){}
  }

  /* ---------- 图片灯箱 ---------- */
  function openLightbox(src, alt){
    closeLightbox();
    var box = document.createElement('div');
    box.className = 'v15-lightbox';
    box.id = 'v15-lightbox';
    var img = document.createElement('img');
    img.src = src; img.alt = alt || '';
    box.appendChild(img);
    box.addEventListener('click', closeLightbox);
    document.body.appendChild(box);
  }
  function closeLightbox(){
    var b = $('#v15-lightbox');
    if(b) b.remove();
  }
  document.addEventListener('click', function(e){
    var img = e.target.closest && e.target.closest('.cm-img, .cm-d-body img, .cm-figure img');
    if(img && !img.closest('.v15-lightbox')){
      e.preventDefault(); e.stopPropagation();
      openLightbox(img.currentSrc || img.src, img.alt);
    }
  }, true);

  /* ---------- 回到顶部 ---------- */
  var topBtn = null;
  function ensureTop(){
    if(topBtn) return topBtn;
    topBtn = document.createElement('button');
    topBtn.type = 'button';
    topBtn.className = 'v15-top';
    topBtn.setAttribute('aria-label', '回到顶部');
    topBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V6M6 12l6-6 6 6"/></svg>';
    topBtn.addEventListener('click', function(){ window.scrollTo({ top: 0, behavior: 'smooth' }); });
    document.body.appendChild(topBtn);
    return topBtn;
  }
  window.addEventListener('scroll', function(){
    var b = ensureTop();
    b.classList.toggle('on', window.scrollY > 420);
    var deco = document.querySelector('.cm-hero-deco');
    if(deco) deco.style.transform = 'translateY(' + Math.min(40, window.scrollY * 0.08) + 'px)';
  }, { passive: true });

  /* ---------- 滚动入场 ---------- */
  var io = null;
  function setupReveal(){
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(reduce || !('IntersectionObserver' in window)) return;
    if(!io){
      io = new IntersectionObserver(function(entries){
        entries.forEach(function(en){
          if(en.isIntersecting){ en.target.classList.add('v15-in'); io.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    }
    var nodes = $$('#view .card, #view .focus-card, #view .cm-side-card, #view .stat-card, #view .tool').filter(function(el){
      if(el.dataset.v15rev) return false;
      if(el.closest('.cm-hero')) return false;
      var r = el.getBoundingClientRect();
      if(r.top < window.innerHeight * 0.92) return false; /* 首屏内不隐藏，避免闪烁 */
      return true;
    }).slice(0, 24);
    nodes.forEach(function(el){
      el.dataset.v15rev = '1';
      el.classList.add('v15-reveal');
      io.observe(el);
      // 兜底：3 秒后无论如何显示，防止布局变化导致内容不可见
      setTimeout(function(){ el.classList.add('v15-in'); }, 2600);
    });
  }

  /* ---------- 快捷键 ---------- */
  document.addEventListener('keydown', function(e){
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
    if((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')){
      /* app.js 的 Ctrl+K 监听先执行并 preventDefault；此处不重复弹窗 */
      if(e.defaultPrevented) return;
      e.preventDefault();
      /* 服务器模式进 #/search 全校检索，不弹仅扫本机 Store.db 的本地搜索窗 */
      if(window.Net && Net.mode === 'server'){
        if(window.Actions && Actions['search-page']) Actions['search-page']();
      }else if(window.Actions && Actions['search-open']) Actions['search-open']();
      return;
    }
    if(e.key === 'Escape'){ closeLightbox(); return; }
    if(typing) return;
    if(e.key === '/'){
      var btn = $('.tb15-search');
      if(btn){ e.preventDefault(); btn.click(); }
    }
  });

  /* ---------- 监听弹窗打开（详情增强 / 进度条） ---------- */
  var modalHost = $('#modal-host');
  if(modalHost){
    var mo = new MutationObserver(function(){
      if(detailModal()) setTimeout(enhanceDetail, 0);
      else if(progress) progress.classList.remove('on');
    });
    mo.observe(modalHost, { childList: true });
  }

  /* ---------- 接管 App.render ---------- */
  function boot(){
    injectTopbar();
    if(window.App && !App.__v15){
      var orig = App.render.bind(App);
      App.render = function(){
        orig();
        try{ afterRender(); }catch(err){ console.warn('[v15]', err); }
      };
      App.__v15 = true;
      afterRender();
    }
    window.addEventListener('hashchange', function(){ setTimeout(syncTopbar, 0); });
    // 登录态变化时刷新顶栏（Net.me 异步就绪）
    setInterval(syncTopbar, 1500);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(boot, 0); });
  else setTimeout(boot, 0);
})();
