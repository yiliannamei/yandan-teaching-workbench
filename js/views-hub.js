/* ==========================================================
   views-hub.js · v14.0 工作区容器
   ----------------------------------------------------------
   为什么做这一层：
     之前侧栏平铺了 36 个入口，备课、成绩、家校、资源、成长全挤在
     一列里，老师每次都要在一长串菜单里找。v14 改成「3 组 11 项」，
     把同一件事的不同步骤收进同一个工作区的子标签：
       教学工作   → 课表日程 / 作业反馈 / 学情成绩 / 科学教学 / 素养评价
       资源库   → 资源共享 / 微课视频 / 教学资源 / 全学科模板 / 技术分享
       家校共育   → 家校联系 / 班级事务 / 校园日常 / 健康晨检 / 便签墙
       成长学院   → 数据驾驶舱 / 听评课 / 专业成长 / 每周复盘 / 学期汇报 / 示范概览 / 我的成长
       协同办公   → 在线文档 / 协同编辑 / WorkBuddy 专区
       校务管理   → 校务管理 / 数据导出 / 消息推送 / 设置备份 / 帮助中心
       消息       → 消息中心 / 私信
   ----------------------------------------------------------
   实现方式：
     每个子标签仍然对应原来那个视图函数（Views.schedule 等），
     原有深链接（#/schedule、#/homework）继续可用：App.render 通过
     HUB_OF 把叶子路由归到所属工作区，页面顶部显示工作区标题 +
     子标签，子视图自己的大标题会被收掉（右侧操作按钮保留）。
     这样不重写业务，只重组入口，旧链接、旧按钮、旧书签都不失效。
   ========================================================== */
(function(){
  'use strict';
  if(typeof Views === 'undefined' || typeof window === 'undefined') return;

  var HUBS = {
    teaching: {
      t: '教学工作', i: 'doc', d: '课表、备课、作业批改、进度、辅导、调代课、成绩、单元设计、命题细目表、科学实验与素养评价，一页完成日常教学',
      tabs: [
        ['schedule',  '课表日程'],
        ['plan',      '备课教案'],
        ['progress',  '教学进度'],
        ['homework',  '作业反馈'],
        ['tutor',     '辅导记录'],
        ['swap',      '调课代课'],
        ['students',  '学情成绩'],
        ['unit',      '单元设计'],
        ['spec',      '命题细目表'],
        ['science',   '科学教学'],
        ['literacy',  '素养评价']
      ]
    },
    resourcehub: {
      t: '资源库', i: 'cloud', d: '共享资源、微课视频、教学资源、学科模板与技术分享',
      tabs: [
        ['share',     '资源共享'],
        ['media',     '微课视频'],
        ['resources', '教学资源'],
        ['subjects',  '全学科模板'],
        ['tech',      '技术分享']
      ]
    },
    familyhub: {
      t: '家校共育', i: 'users', d: '通知回执、班级事务、校园日常与健康晨检，家校信息实时同步',
      tabs: [
        ['family',  '家校联系'],
        ['class',   '班级事务'],
        ['campus',  '校园日常'],
        ['health',  '健康晨检'],
        ['board',   '便签墙']
      ]
    },
    growth: {
      t: '成长学院', i: 'award', d: '数据驾驶舱、听评课、专业成长、每周复盘与学期汇报',
      tabs: [
        ['dash',     '数据驾驶舱'],
        ['observe',  '听评课'],
        ['pro',      '专业成长'],
        ['review',   '每周复盘'],
        ['report',   '学期汇报'],
        ['showcase', '示范概览'],
        ['profile',  '我的成长']
      ]
    },
    officehub: {
      t: '协同办公', i: 'doc', d: '在线 Word / Excel / PPT、多人协同编辑与 WorkBuddy 专区',
      tabs: [
        ['office',    '在线文档'],
        ['collab',    '协同编辑'],
        ['workbuddy', 'WorkBuddy 专区']
      ]
    },
    adminhub: {
      t: '校务管理', i: 'shield', d: '账号权限、数据导出、消息推送、备份恢复与使用帮助',
      tabs: [
        ['admin',    '校务管理'],
        ['export',   '数据导出'],
        ['push',     '消息推送'],
        ['settings', '设置备份'],
        ['help',     '帮助中心']
      ]
    },
    inbox: {
      t: '消息', i: 'bell', d: '站内通知与一对一私信，新消息实时送达',
      tabs: [
        ['notify',   '消息中心'],
        ['messages', '私信']
      ]
    }
  };

  window.HUBS = HUBS;
  window.HUB_OF = {};
  Object.keys(HUBS).forEach(function(k){
    HUBS[k].tabs.forEach(function(t){ window.HUB_OF[t[0]] = k; });
  });

  function hubView(k){
    var h = HUBS[k];
    /* App.route 是叶子路由时定位到那个标签；直接打开 #/teaching 时默认第一个 */
    var active = (window.HUB_OF[App.route] === k) ? App.route : h.tabs[0][0];
    var body = '';
    try{
      body = (Views[active] || function(){ return '<div class="empty">页面还没有加载</div>'; })();
    }catch(err){
      console.error(err);
      body = '<div class="card"><div class="empty"><b>这个页面加载出错了</b>' + (window.esc ? esc(err.message) : err.message) + '</div></div>';
    }
    var tabs = h.tabs.map(function(t){
      var on = t[0] === active;
      return '<button type="button" class="hub-tab' + (on ? ' on' : '') + '" role="tab" aria-selected="' + (on ? 'true' : 'false') +
        '" data-act="route" data-route="' + t[0] + '">' + esc(t[1]) + '</button>';
    }).join('');
    return '<div class="hub-top">'
      + '<div class="hub-id">'
      +   '<span class="hub-ico">' + (window.icon ? icon(h.i) : '') + '</span>'
      +   '<div><h1 class="hub-title">' + esc(h.t) + '</h1><p class="hub-desc">' + esc(h.d) + '</p></div>'
      + '</div>'
      + '<div class="hub-tabs" role="tablist" aria-label="' + esc(h.t) + '子栏目">' + tabs + '</div>'
      + '</div>'
      + '<div class="hub-body" data-hub="' + k + '">' + body + '</div>';
  }

  Object.keys(HUBS).forEach(function(k){
    Views[k] = function(){ return hubView(k); };
  });
})();
