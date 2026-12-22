/* ==========================================================
   v27-flow.js · 教学日常闭环与导航收敛
   ----------------------------------------------------------
   · 首页四快捷入口：备课 / 发通知 / 传资源 / 发起教研
   · plan → homework → lessonai → 资源库 跨页上下文流转
   · 班级通知双写：本机 Store + POST /api/campus/notice（失败回落 family KV）
   · 移动端「更多」菜单：高频优先，次级分组折叠
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || !window.Actions || !window.App) return;
  window.Actions = window.Actions || {};

  /* ---------- 1. 首页快捷入口 ---------- */
  window.Actions['flow-quick'] = function(ds){
    if(ds.to === 'notice'){ Actions['notice-add'](); return; }
    if(ds.to === 'resource'){ Actions['share-add'](); return; }
    if(ds.to === 'research'){ Actions['sf-new'](); return; }
    if(ds.to === 'plan'){ App.go('plan?from=overview'); return; }
  };
  var _overview = Views.overview;
  Views.overview = function(){
    var html = _overview.apply(this, arguments);
    var strip = '<section class="v27-quick" aria-label="教学高频快捷入口">'
      + '<div class="v27-quick-h"><b>' + (window.icon ? icon('spark') : '') + '一键开始</b><span>最常用的四件事，不用再翻菜单</span></div>'
      + '<div class="v27-quick-b">'
      + '<button type="button" class="v27-q" data-act="flow-quick" data-to="plan">' + (window.icon ? icon('doc') : '') + '<b>一键备课</b><small>写教案 · 接作业</small></button>'
      + '<button type="button" class="v27-q" data-act="flow-quick" data-to="notice">' + (window.icon ? icon('bell') : '') + '<b>发通知</b><small>本机 + 家长端</small></button>'
      + '<button type="button" class="v27-q" data-act="flow-quick" data-to="resource">' + (window.icon ? icon('cloud') : '') + '<b>传资源</b><small>入库共享</small></button>'
      + '<button type="button" class="v27-q" data-act="flow-quick" data-to="research">' + (window.icon ? icon('msg') : '') + '<b>发起教研</b><small>发帖讨论</small></button>'
      + '</div></section>';
    return html.replace('<section class="hero-welcome"', strip + '<section class="hero-welcome"');
  };

  /* ---------- 2. 跨页流转上下文 ---------- */
  var FLOW = {
    plan: { name: '备课教案', next: [
      ['homework?from=plan', '布置对应作业'], ['lessonai?from=plan', 'AI 讲评'], ['resources?from=plan', '调取资源']
    ]},
    homework: { name: '作业反馈', next: [
      ['lessonai?from=homework', 'AI 讲评未批作业'], ['family?from=homework', '同步作业公示'], ['share?from=homework', '沉淀为资源']
    ]},
    lessonai: { name: 'AI 备课讲评', next: [
      ['resources?from=lessonai', '看已入库资源'], ['homework?from=lessonai', '回到作业'], ['community?from=lessonai', '发起教研']
    ]},
    resources: { name: '教学资源', next: [
      ['plan?from=resources', '用于备课'], ['share?from=resources', '继续上传'], ['mediahub?from=resources', '配一段影音']
    ]}
  };
  function injectFlow(){
    var old = document.getElementById('v27-flow');
    if(old) old.parentNode.removeChild(old);
    var host = document.getElementById('view');
    if(!host || !FLOW[App.route]) return;
    var from = '';
    try{ from = new URLSearchParams((window.S && S.query) || '').get('from') || ''; }catch(e){}
    var f = FLOW[App.route];
    var links = f.next.map(function(x){
      return '<button type="button" class="btn xs ghost" data-act="route" data-route="' + x[0] + '">' + x[1] + ' →</button>';
    }).join('');
    var el = document.createElement('div');
    el.id = 'v27-flow';
    el.className = 'v27-flow';
    el.innerHTML = '<span class="v27-flow-tag">' + (window.icon ? icon('loop') : '') + '下一步</span>'
      + '<span class="v27-flow-txt">' + (from ? '从「' + esc(from) + '」过来 · ' : '') + '当前：' + f.name + '</span>'
      + '<div class="v27-flow-acts">' + links + '</div>';
    host.insertBefore(el, host.firstChild);
  }
  var _render = App.render.bind(App);
  App.render = function(){
    var r = _render.apply(this, arguments);
    setTimeout(injectFlow, 0);
    return r;
  };
  window.addEventListener('hashchange', function(){ setTimeout(injectFlow, 40); });

  /* ---------- 3. 班级通知双写（POST /api/campus/notice → 家长端） ---------- */
  function fallbackFamilySync(v){
    try{
      var D2 = (typeof famNormalize === 'function' && typeof FAM !== 'undefined') ? famNormalize(FAM.data || {}) : {};
      D2.notices = D2.notices || []; D2.receipts = D2.receipts || {};
      var obj = {
        id: 'nt_' + Date.now(), title: v.title, body: v.content,
        cls: v.classId || '', need: 28, at: v.date || D.ts()
      };
      D2.notices.unshift(obj); D2.receipts[obj.id] = 0;
      if(typeof FAM !== 'undefined') FAM.data = D2;
      Net.req('kv', { method: 'POST', body: { ns: 'family', k: 'all', v: D2 } }).then(function(r){
        var ok = !!(r && r.ok);
        if(window.toast) toast(ok ? '已保存到本机，并同步家长端' : '已存本机；家长端暂未同步，请到家校共育重试');
      }).catch(function(){
        if(window.toast) toast('已存本机；家长端暂未同步，请到家校共育重试');
      });
    }catch(e){
      if(window.toast) toast('已存本机；家长端暂未同步，请到家校共育重试');
    }
  }
  window.Actions['notice-add'] = function(){
    var fields = [
      { k: 'title', label: '标题', req: true, span: true },
      { k: 'classId', label: '班级', type: 'select', options: (Store.db.settings && Store.db.settings.classes) || [] },
      { k: 'channel', label: '发布渠道', type: 'select', options: ['微信群', '班级板报', '纸质通知', '口头告知'] },
      { k: 'date', label: '日期', type: 'date' },
      { k: 'important', label: '重要', type: 'checkbox', label2: '标为重要（首页与列表高亮）' },
      { k: 'content', label: '内容', type: 'textarea', span: true, req: true }
    ];
    formModal({
      title: '新增通知（本机 + 家长端双写）', fields: fields,
      values: { classId: ((Store.db.settings || {}).classes || [])[0] || '', date: D.ts(), channel: '微信群', important: false },
      onSave: function(v){
        Store.add('notices', v);
        App.render();
        if(window.Net && Net.mode === 'server'){
          Net.req('campus/notice', {
            method: 'POST',
            body: {
              title: v.title, content: v.content, classId: v.classId || '',
              important: !!v.important, need: 28
            }
          }).then(function(r){
            if(r && r.ok){
              if(window.toast) toast('已保存到本机，并同步家长端');
            }else{
              fallbackFamilySync(v);
            }
          }).catch(fallbackFamilySync.bind(null, v));
        }else{
          if(window.toast) toast('已保存到本机（单机模式）');
        }
      }
    });
  };

  /* ---------- 4. 移动端「更多」收敛 ---------- */
  var HIGH = ['overview', 'teaching', 'homework', 'plan', 'tasks', 'toolbox', 'community', 'mediahub', 'studentzone', 'ai', 'resourcehub', 'inbox', 'aiprep'];
  var origMore = Actions['more'];
  Actions['more'] = function(){
    var nav = (typeof NAV !== 'undefined' ? NAV : (window.NAV || []));
    var tabbar = (typeof TABBAR !== 'undefined' ? TABBAR : (window.TABBAR || []));
    var list = nav.filter(function(n){ return tabbar.indexOf(n.r) < 0; });
    var high = list.filter(function(n){ return HIGH.indexOf(n.r) > -1; });
    var rest = list.filter(function(n){ return HIGH.indexOf(n.r) < 0; });
    var groups = {};
    rest.forEach(function(n){ (groups[n.g] = groups[n.g] || []).push(n); });
    function row(n){
      return '<button class="nav-item" data-act="route" data-route="' + n.r + '">' + (window.icon ? icon(n.i) : '') + '<span>' + esc(n.t) + '</span></button>';
    }
    var html = '<div class="modal-head"><h3>全部模块 · 高频优先</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="sheet-list"><div class="sheet-g">常用（一键直达）</div>' + high.map(row).join('')
      + '<button class="nav-item" data-act="search-open">' + (window.icon ? icon('search') : '') + '<span>全站搜索</span></button>';
    Object.keys(groups).forEach(function(g){
      html += '<details class="v27-more-g"><summary>' + esc(g) + ' · ' + groups[g].length + ' 项</summary>'
        + '<div class="v27-more-b">' + groups[g].map(row).join('') + '</div></details>';
    });
    html += '<button class="nav-item" data-act="route" data-route="todos">' + (window.icon ? icon('task') : '') + '<span>全部待办</span></button>'
      + '</div><div class="modal-foot"><button class="btn" data-act="close-modal">关闭</button></div>';
    openModal(html);
  };
  window.__v27MoreOrig = origMore;
})();
