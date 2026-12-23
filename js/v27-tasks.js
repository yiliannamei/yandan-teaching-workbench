/* ==========================================================
   v27-tasks.js · 教学任务协作（/api/tasks 契约对接）
   ----------------------------------------------------------
   GET    /api/tasks?board=&status=
   POST   /api/tasks
   PUT    /api/tasks/<id>
   DELETE /api/tasks/<id>
   POST   /api/tasks/<id>/receipt  {status: done|read|pending}
   后端在发布/修改/删除/回执时自动同步家长端通知；失败静默降级。
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || !window.Actions || !window.App) return;
  window.Actions = window.Actions || {};
  var TK = window.TK27 = { list: [], board: '', status: '', loaded: false, loading: false, fail: {} };
  var BOARDS = ['', '教学', '作业', '教研', '活动', '通知'];
  var STATUS = { open: '进行中', done: '已完成', closed: '已关闭' };

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function ic(n){ return window.icon ? window.icon(n) : ''; }
  function online(){ return !!(window.Net && Net.mode === 'server'); }
  /* 服务器模式游客：/api/tasks 要求登录，前端直接跳过，不发 403 请求 */
  function needLogin(){ return online() && !(window.Net && Net.me); }
  function isTeacher(){
    if(!window.Net) return false;
    if(typeof Net.isAdmin === 'function' && Net.isAdmin()) return true;
    return !!(Net.me && /teacher|admin|schooladmin|leader/.test(Net.me.role || ''));
  }
  function api(path, opt){
    if(!online() || needLogin()) return Promise.resolve(null);
    var k = (opt && opt.method || 'GET') + ' ' + path;
    if(TK.fail[k] && Date.now() < TK.fail[k]) return Promise.resolve(null);
    return Net.req(path, opt || {}).then(function(d){
      if(!d || !d.ok){ TK.fail[k] = Date.now() + 45000; return null; }
      return d;
    }).catch(function(){ TK.fail[k] = Date.now() + 45000; return null; });
  }
  function load(){
    if(TK.loading) return;
    TK.loading = true;
    var qs = 'tasks' + (TK.board ? '?board=' + encodeURIComponent(TK.board) + '&status=' + encodeURIComponent(TK.status)
      : (TK.status ? '?status=' + encodeURIComponent(TK.status) : ''));
    api(qs).then(function(d){
      TK.loading = false;
      TK.loaded = true;
      TK.list = (d && Array.isArray(d.list)) ? d.list : [];
      if(App.route === 'tasks') App.render();
    });
  }
  function chips(){
    var bs = BOARDS.map(function(b){
      return '<button type="button" class="cp-chip ' + (TK.board === b ? 'on' : '') + '" data-act="tk-board" data-b="' + esc(b) + '">' + (b || '全部板块') + '</button>';
    }).join('');
    var ss = [['', '全部状态'], ['open', '进行中'], ['done', '已完成'], ['closed', '已关闭']].map(function(x){
      return '<button type="button" class="cp-chip ' + (TK.status === x[0] ? 'on' : '') + '" data-act="tk-status" data-s="' + x[0] + '">' + x[1] + '</button>';
    }).join('');
    return '<div class="cp-chips">' + bs + '</div><div class="cp-chips">' + ss + '</div>';
  }
  function cardHtml(t){
    var rc = t.receipts || {};
    var done = Number(rc.done) || 0, total = Number(rc.total) || 0;
    var mine = !!(window.Net && Net.me && (Net.me.name === t.created_by || Net.isAdmin && Net.isAdmin()));
    return '<article class="tk-card">'
      + '<div class="tk-card-h"><span class="v27-badge ' + (t.status === 'done' ? 'ai' : '') + '">' + esc(STATUS[t.status] || t.status || '进行中') + '</span>'
      + '<span class="tk-meta">' + esc(t.board || '教学') + (t.deadline ? ' · 截止 ' + esc(t.deadline) : '') + '</span>'
      + (mine ? '<div class="tk-acts"><button type="button" class="btn xs ghost" data-act="tk-edit" data-id="' + esc(t.id) + '">编辑</button>'
        + '<button type="button" class="btn xs ghost" data-act="tk-del" data-id="' + esc(t.id) + '">删除</button></div>' : '')
      + '</div>'
      + '<h3>' + esc(t.title || '') + '</h3>'
      + (t.body ? '<p>' + esc(t.body) + '</p>' : '')
      + '<div class="tk-foot"><small>发布：' + esc(t.created_by || '学校')
      + (t.assignee ? ' · 对象：' + esc(t.assignee) : '')
      + ' · 回执 ' + done + '/' + total + '</small>'
      + '<div class="tk-acts"><button type="button" class="btn xs primary" data-act="tk-receipt" data-id="' + esc(t.id) + '" data-s="done">已完成</button>'
      + '<button type="button" class="btn xs ghost" data-act="tk-receipt" data-id="' + esc(t.id) + '" data-s="read">已读</button></div></div>'
      + '</article>';
  }
  Views.tasks = function(){
    var head = '<div class="page-head"><div><h1 class="page-title">教学任务</h1>'
      + '<div class="page-sub">任务发布、进度回执与家长端通知同步 · 一件事从布置到反馈闭环</div></div>'
      + '<div class="head-acts">' + (isTeacher() ? '<button type="button" class="btn sm primary" data-act="tk-new">+ 发布任务</button>' : '')
      + '<button type="button" class="btn sm ghost" data-act="route" data-route="overview">回首页</button></div></div>';
    if(needLogin()){
      /* 游客态：不发 403 请求，紧凑提示 + 登录引导（本页讨论区入口仍在首屏） */
      return head + '<div class="card gov-empty v27-guest-banner">' + ic('shield')
        + '<div><b>登录后查看教学任务</b><span>任务发布、进度回执与家长端通知同步需登录使用；本页讨论区仍可查看回帖、登录后参与。</span></div>'
        + '<button type="button" class="btn primary sm" data-act="net-login">登录查看</button></div>';
    }
    if(!TK.loaded && !TK.loading) load();
    return head
      + '<div class="card v27-tasks-f">' + chips() + '</div>'
      + (TK.list.length ? '<div class="tk-list">' + TK.list.map(cardHtml).join('') + '</div>'
        : '<div class="card"><div class="empty" style="padding:28px;line-height:1.9">' + (TK.loaded
          ? '当前筛选下还没有任务。教师发布任务后，家长端通知会同步送达。'
          : '正在读取教学任务…') + '</div></div>');
  };
  function taskForm(t){
    if(!isTeacher()){ if(window.toast) toast('仅教师 / 管理员可发布教学任务'); return; }
    formModal({
      title: t ? '编辑教学任务' : '发布教学任务',
      fields: [
        { k: 'title', label: '任务标题', req: true, span: true },
        { k: 'board', label: '板块', type: 'select', options: BOARDS.filter(Boolean) },
        { k: 'deadline', label: '截止日期', type: 'date' },
        { k: 'assignee', label: '对象 / 班级', ph: '例如：一(1)班 或 全体教师' },
        { k: 'status', label: '状态', type: 'select', options: ['open', 'done', 'closed'] },
        { k: 'body', label: '任务说明', type: 'textarea', span: true }
      ],
      values: t || { board: '教学', status: 'open', deadline: '', assignee: '' },
      onSave: function(v){
        var path = t ? 'tasks/' + encodeURIComponent(t.id) : 'tasks';
        api(path, { method: t ? 'PUT' : 'POST', body: v }).then(function(d){
          if(!d){ if(window.toast) toast('任务暂未保存（后端未就绪）'); return; }
          TK.loaded = false; load();
          if(window.toast) toast(t ? '任务已更新，并同步家长端' : '任务已发布，并同步家长端');
        });
      }
    });
  }
  Actions['tk-new'] = function(){ taskForm(null); };
  Actions['tk-edit'] = function(ds){
    var t = TK.list.filter(function(x){ return x.id === ds.id; })[0];
    if(t) taskForm(t);
  };
  Actions['tk-board'] = function(ds){ TK.board = ds.b || ''; TK.loaded = false; load(); };
  Actions['tk-status'] = function(ds){ TK.status = ds.s || ''; TK.loaded = false; load(); };
  Actions['tk-del'] = function(ds){
    if(!(window.confirmDo ? confirmDo('删除这条任务？家长端通知也会同步撤回。') : confirm('删除这条任务？'))) return;
    api('tasks/' + encodeURIComponent(ds.id), { method: 'DELETE' }).then(function(d){
      if(!d){ if(window.toast) toast('删除失败（后端未就绪）'); return; }
      TK.loaded = false; load();
      if(window.toast) toast('已删除任务');
    });
  };
  Actions['tk-receipt'] = function(ds){
    api('tasks/' + encodeURIComponent(ds.id) + '/receipt', {
      method: 'POST', body: { status: ds.s || 'done' }
    }).then(function(d){
      if(!d){ if(window.toast) toast('回执暂未提交（后端未就绪）'); return; }
      TK.loaded = false; load();
      if(window.toast) toast(ds.s === 'done' ? '已提交完成回执' : '已标记已读');
    });
  };
})();
