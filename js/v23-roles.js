/* ==========================================================
   js/v23-roles.js · v24.0 九类角色 + 内容审核中心（先审后发）
   ----------------------------------------------------------
     window.MOD23   待审队列 / 审核操作 / 审核策略（对接 /api/mod/*）
     Views.roles    追加「九类角色与权限矩阵」一节
   依赖：Net（请求）、App（渲染）、Actions（事件委托）、openModal / toast / esc / icon
   ========================================================== */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;

  var ICO = function (i) { return (window.icon ? icon(i) : ''); };
  var E = function (s) { return (window.esc ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s)); };
  var TYPE_CN = { post: '帖子', comment: '评论', media: '影音', legacy_post: '论坛帖', legacy_reply: '回复', share: '共享工具' };
  var OP_CN = { approve: '审核通过', reject: '退回修改', takedown: '下架', pin: '置顶', essence: '加精', delete: '删除', restore: '恢复发布' };

  function canMod() {
    return !!(window.Net && Net.mode === 'server' && Net.me && ['admin', 'schooladmin'].indexOf(Net.me.role) >= 0);
  }
  function isSuper() {
    return !!(window.Net && Net.mode === 'server' && Net.me && Net.me.role === 'admin');
  }
  function ago(s) {
    if (!s) return '';
    var t = new Date(s).getTime();
    if (isNaN(t)) return String(s).slice(0, 16);
    var d = Date.now() - t;
    if (d < 60000) return '刚刚';
    if (d < 3600000) return Math.floor(d / 60000) + ' 分钟前';
    if (d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
    return String(s).replace('T', ' ').slice(0, 16);
  }

  /* ==========================================================
     一、MOD23：待审队列 / 审核操作 / 审核策略
     ========================================================== */
  var MOD = window.MOD23 = {
    loaded: false, loading: false, list: [], total: 0, counts: {}, policy: null, err: '', filter: 'all',

    ensure: function (force) {
      if (!window.Net || Net.mode !== 'server' || !Net.me) return;
      if (!canMod()) return;
      if (MOD.loading) return;
      if (MOD.loaded && !force) return;
      MOD.load();
    },

    load: function () {
      MOD.loading = true;
      Net.req('mod/queue').then(function (d) {
        MOD.loading = false;
        if (d && d.ok) {
          MOD.list = d.list || []; MOD.total = d.total || 0; MOD.counts = d.counts || {};
          MOD.policy = d.policy || null; MOD.err = ''; MOD.loaded = true;
        } else {
          MOD.err = (d && d.error) || '读取待审队列失败'; MOD.loaded = true;
        }
        if (window.App && App.route === 'modqueue') App.render();
      }, function () {
        MOD.loading = false; MOD.err = '网络异常，待审队列读取失败'; MOD.loaded = true;
        if (window.App && App.route === 'modqueue') App.render();
      });
    },

    rows: function () {
      if (MOD.filter === 'all') return MOD.list;
      return MOD.list.filter(function (x) { return x.type === MOD.filter; });
    },

    panelHtml: function () {
      if (!canMod()) {
        return '<div class="card mod-empty">' + ICO('shield') + '<div><b>只有超级管理员 / 学校管理员可以审核内容</b><span>审核动作会写入操作日志（只增不改）。</span></div></div>';
      }
      if (MOD.err) return '<div class="card mod-empty">' + ICO('check') + '<div><b>' + E(MOD.err) + '</b><span>请确认已登录并具有审核权限。</span></div></div>';
      if (!MOD.loaded) return '<div class="card mod-empty">' + ICO('check') + '<div><b>正在读取待审队列…</b><span>帖子 / 评论 / 影音 / 共享工具中等待审核的内容会显示在这里。</span></div></div>';

      var pol = MOD.policy || { posts: 'pre', comments: 'pre', autoPass: 3 };
      var sup = isSuper();
      var polHtml = '<div class="card mod-policy">'
        + '<div class="mod-policy-h">' + ICO('shield') + '<b>审核策略</b><span>' + (sup ? '先审后发 / 先发后审 / 信誉自动放行，仅超级管理员可保存' : '仅超级管理员可修改；学校管理员按当前策略审核') + '</span></div>'
        + '<div class="mod-policy-row">'
        +   '<label>帖子 / 影音：<select data-mod-pol="posts"' + (sup ? '' : ' disabled') + '>'
        +     '<option value="pre"' + (pol.posts === 'pre' ? ' selected' : '') + '>先审后发（默认）</option>'
        +     '<option value="post"' + (pol.posts === 'post' ? ' selected' : '') + '>先发后审</option></select></label>'
        +   '<label>评论 / 回复：<select data-mod-pol="comments"' + (sup ? '' : ' disabled') + '>'
        +     '<option value="pre"' + (pol.comments === 'pre' ? ' selected' : '') + '>先审后发（默认）</option>'
        +     '<option value="post"' + (pol.comments === 'post' ? ' selected' : '') + '>先发后审</option></select></label>'
        +   '<label>信誉自动放行：已通过内容满 <input type="number" min="0" max="50" data-mod-pol="autoPass" value="' + (pol.autoPass || 0) + '"' + (sup ? '' : ' disabled') + '> 条（0 = 关闭）</label>'
        +   (sup ? '<button type="button" class="btn sm primary" data-act="mod-policy-save">保存策略</button>' : '')
        + '</div>'
        + '<div class="mod-policy-tip">规则：超级管理员 / 学校管理员直接发布；访客、教委领导、学生不免审（学生发布一律先审）；'
        + '教师 / 技术爱好者 / 家长 / 学校领导按上面策略审核，信誉达标自动放行；所有审核、退回、下架、置顶、加精、删除、编辑都写操作日志。</div>'
        + '</div>';

      var chips = '<div class="mod-bar">'
        + '<button type="button" class="mod-chip' + (MOD.filter === 'all' ? ' on' : '') + '" data-act="mod23-filter" data-t="all">全部 <i>' + MOD.total + '</i></button>'
        + ['post', 'comment', 'media', 'legacy_post', 'legacy_reply', 'share'].map(function (t) {
            var n = MOD.counts[t] || 0;
            return '<button type="button" class="mod-chip' + (MOD.filter === t ? ' on' : '') + '" data-act="mod23-filter" data-t="' + t + '">' + TYPE_CN[t] + ' <i>' + n + '</i></button>';
          }).join('')
        + '<span class="mod-bar-sp"></span>'
        + '<button type="button" class="btn sm ghost" data-act="mod23-refresh">' + ICO('refresh') + '刷新</button>'
        + '</div>';

      var rows = MOD.rows();
      if (!rows.length) {
        return polHtml + chips + '<div class="card mod-empty">' + ICO('check')
          + '<div><b>没有待审内容</b><span>用户提交的帖子 / 评论 / 影音 / 共享工具进入待审后会出现在这里；审核通过即公开，退回需填写原因。</span></div></div>';
      }
      var listHtml = rows.map(function (it) {
        var ops = '';
        if (it.type === 'post') {
          ops = '<button type="button" class="btn xs primary" data-act="mod-approve" data-type="post" data-id="' + E(it.id) + '">通过</button>'
            + '<button type="button" class="btn xs ghost" data-act="mod-reject" data-type="post" data-id="' + E(it.id) + '">退回修改</button>'
            + '<button type="button" class="btn xs ghost" data-act="mod-takedown" data-type="post" data-id="' + E(it.id) + '">下架</button>'
            + '<button type="button" class="btn xs ghost" data-act="mod-pin" data-type="post" data-id="' + E(it.id) + '">置顶</button>'
            + '<button type="button" class="btn xs ghost" data-act="mod-essence" data-type="post" data-id="' + E(it.id) + '">加精</button>'
            + '<button type="button" class="btn xs danger" data-act="mod-del" data-type="post" data-id="' + E(it.id) + '">删除</button>';
        } else if (it.type === 'comment') {
          ops = '<button type="button" class="btn xs primary" data-act="mod-approve" data-type="comment" data-id="' + E(it.id) + '" data-pid="' + E(it.pid) + '">通过</button>'
            + '<button type="button" class="btn xs ghost" data-act="mod-reject" data-type="comment" data-id="' + E(it.id) + '" data-pid="' + E(it.pid) + '">退回修改</button>'
            + '<button type="button" class="btn xs ghost" data-act="mod-takedown" data-type="comment" data-id="' + E(it.id) + '" data-pid="' + E(it.pid) + '">下架</button>';
        } else if (it.type === 'media') {
          ops = '<button type="button" class="btn xs primary" data-act="mod-approve" data-type="media" data-id="' + E(it.id) + '">通过</button>'
            + '<button type="button" class="btn xs ghost" data-act="mod-reject" data-type="media" data-id="' + E(it.id) + '">退回修改</button>'
            + '<button type="button" class="btn xs ghost" data-act="mod-takedown" data-type="media" data-id="' + E(it.id) + '">下架</button>';
        } else if (it.type === 'share') {
          ops = '<button type="button" class="btn xs primary" data-act="mod-approve" data-type="share" data-id="' + E(it.id) + '">通过</button>'
            + '<button type="button" class="btn xs ghost" data-act="mod-reject" data-type="share" data-id="' + E(it.id) + '">退回修改</button>'
            + '<button type="button" class="btn xs danger" data-act="mod-del" data-type="share" data-id="' + E(it.id) + '">删除</button>';
        } else {
          ops = '<button type="button" class="btn xs primary" data-act="mod-approve" data-type="' + it.type + '" data-id="' + E(it.id) + '">通过</button>'
            + '<button type="button" class="btn xs ghost" data-act="mod-reject" data-type="' + it.type + '" data-id="' + E(it.id) + '">退回修改</button>'
            + '<button type="button" class="btn xs danger" data-act="mod-del" data-type="' + it.type + '" data-id="' + E(it.id) + '">删除</button>';
        }
        return '<article class="card mod-item">'
          + '<div class="mod-item-h"><span class="mod-type t-' + E(it.type) + '">' + E(TYPE_CN[it.type] || it.type) + '</span>'
          +   '<b>' + E(String(it.title || '（无标题）').slice(0, 60)) + '</b>'
          +   '<span class="mod-meta">' + E(it.author || '匿名') + (it.zone ? ' · ' + E(it.zone) : '') + ' · ' + ago(it.at) + '</span></div>'
          + (it.text ? '<p class="mod-item-b">' + E(String(it.text).slice(0, 260)) + '</p>' : '')
          + '<div class="mod-item-ops">' + ops + '</div></article>';
      }).join('');
      return polHtml + chips + '<div class="mod-list">' + listHtml + '</div>';
    }
  };

  /* 审核操作 */
  function modAct(type, id, pid, op, reason) {
    if (!canMod()) { toast('只有超级管理员或学校管理员可以审核'); return; }
    Net.req('mod/act', { method: 'POST', body: { type: type, id: id, pid: pid || '', op: op, reason: reason || '' } }).then(function (d) {
      if (d && d.ok) {
        toast('已' + (OP_CN[op] || '处理'));
        MOD.loaded = false; MOD.ensure(true);
      } else {
        toast((d && d.error) || '操作失败');
      }
    }, function () { toast('网络异常，请稍后再试'); });
  }
  Actions['mod-approve'] = function (ds) { modAct(ds.type, ds.id, ds.pid, 'approve'); };
  Actions['mod-takedown'] = function (ds) { modAct(ds.type, ds.id, ds.pid, 'takedown', '管理员下架'); };
  Actions['mod-pin'] = function (ds) { modAct(ds.type, ds.id, ds.pid, 'pin'); };
  Actions['mod-essence'] = function (ds) { modAct(ds.type, ds.id, ds.pid, 'essence'); };
  Actions['mod-del'] = function (ds) {
    if (!window.confirm('确定删除这条内容吗？删除会写入操作日志。')) return;
    modAct(ds.type, ds.id, ds.pid, 'delete');
  };
  Actions['mod-reject'] = function (ds) {
    openModal('<div class="modal-head"><h3>' + ICO('edit') + '退回修改</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="modal-body"><div class="field"><label>退回原因（必填，会通知作者）</label>'
      + '<textarea id="mod-reason" rows="3" placeholder="例如：请补充活动过程照片与安全预案；涉及学生姓名请先脱敏"></textarea></div>'
      + '<div class="mod-policy-tip">作者可在「我的内容」看到退回原因并修改后重新提交。</div></div>'
      + '<div class="modal-foot"><button type="button" class="btn" data-act="close-modal">取消</button>'
      + '<button type="button" class="btn primary" data-act="mod-reject-submit" data-type="' + E(ds.type) + '" data-id="' + E(ds.id) + '" data-pid="' + E(ds.pid || '') + '">确认退回</button></div>');
  };
  Actions['mod-reject-submit'] = function (ds) {
    var el = document.getElementById('mod-reason');
    var r = el ? String(el.value || '').trim() : '';
    if (!r) { toast('请填写退回原因'); if (el) el.focus(); return; }
    closeModal();
    modAct(ds.type, ds.id, ds.pid, 'reject', r);
  };
  Actions['mod23-refresh'] = function () { MOD.loaded = false; MOD.ensure(true); };
  Actions['mod23-filter'] = function (ds) { MOD.filter = ds.t || 'all'; App.render(); };
  Actions['mod-policy-save'] = function () {
    if (!isSuper()) { toast('只有超级管理员可以修改审核策略'); return; }
    var body = {};
    document.querySelectorAll('[data-mod-pol]').forEach(function (el) {
      var k = el.getAttribute('data-mod-pol');
      body[k] = (k === 'autoPass') ? Math.max(0, Math.min(50, parseInt(el.value || '0', 10) || 0)) : el.value;
    });
    Net.req('mod/policy', { method: 'POST', body: body }).then(function (d) {
      if (d && d.ok) { toast('审核策略已保存'); MOD.loaded = false; MOD.ensure(true); }
      else toast((d && d.error) || '保存失败');
    }, function () { toast('网络异常，请稍后再试'); });
  };

  /* ==========================================================
     二、身份门户追加「九类角色与权限矩阵」
     ========================================================== */
  var ROLE_ROWS = [
    ['admin', '超级管理员', '管理全部栏目、用户、权限、内容、评论、文件、工具、系统设置、日志和数据备份', [1, 1, 1, 1, 1, 1], '审核 + 全部后台'],
    ['schooladmin', '学校管理员', '审核帖子 / 评论 / 视频 / 图片 / 附件 / 投票 / 工具提交；发布学校通知；管理栏目、班级、教师和学生信息', [1, 1, 1, 1, 1, 1], '审核 + 栏目/班级/师生'],
    ['leader', '学校领导', '查看全校教学、德育、活动、食堂、家校沟通、技术学习和内容发布情况；查看统计报表；发布重要通知和批示', [1, 1, 1, 1, 1, 1], '查看统计 + 通知批示'],
    ['bureau', '教委领导', '在授权范围内查看学校公开成果、教学活动、德育活动、安全管理和统计数据；默认只读，不直接修改学校内部数据', [0, 0, 0, 0, 1, 1], '只读统计'],
    ['teacher', '教师', '发布教学资源、日常工作材料、德育活动、班级内容、学生作品、技术教程、配色作品和投票问卷；回复家长留言', [1, 1, 1, 1, 1, 1], '按策略审核'],
    ['tech', '技术爱好者（教师用户）', '在锅巴专区、电脑技术专区、配色坊发帖、回帖、上传教程和分享工具；发布内容遵守审核规则', [1, 1, 1, 1, 1, 1], '按策略审核'],
    ['family', '家长', '查看孩子所在班级的通知、作业、活动、学生作品、食堂信息和家校留言；提交请假、问卷、反馈和经授权的作品', [0, 1, 1, 0, 1, 0], '—'],
    ['student', '学生', '在教师或家长授权下查看学习资源、参与作品展示、投票和校园活动；不自行注册，发布内容一律先审', [0, 1, 0, 0, 1, 0], '发布一律先审'],
    ['guest', '访客', '只能查看学校允许公开的新闻、活动、资源和工具说明；不能查看学生个人信息、家长留言和内部教学数据', [0, 0, 0, 0, 0, 0], '—']
  ];
  var CAP_HEAD = ['发帖', '回帖', '上传', '协作', '下载', '检索'];

  function rolesSection() {
    var rows = ROLE_ROWS.map(function (r) {
      return '<tr><td><b>' + E(r[1]) + '</b></td><td class="v24-desc">' + E(r[2]) + '</td>'
        + r[3].map(function (v) { return '<td>' + (v ? '<span class="idn-yes">' + ICO('check') + '</span>' : '<span class="idn-no">—</span>') + '</td>'; }).join('')
        + '<td class="v24-desc">' + E(r[4]) + '</td></tr>';
    }).join('');
    return '<div class="idn-page v24-roles-page">'
      + '<div class="idn-sec-h">' + ICO('shield') + '<h2>九类角色与权限矩阵（v24.0）</h2><span>前台呈现 · 写入与审核权限由服务端强制校验</span></div>'
      + '<div class="card idn-tablecard v24-roles"><div class="idn-tablewrap"><table class="idn-table">'
      + '<thead><tr><th>角色</th><th>能做什么</th>' + CAP_HEAD.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '<th>审核 / 后台</th></tr></thead>'
      + '<tbody>' + rows + '</tbody></table></div>'
      + '<div class="mod-policy-tip" style="margin-top:10px">审核规则：所有用户发布的帖子、图片、视频、音频、文档、评论、回复、投票、工具链接和附件默认进入待审核；'
      + '学校管理员或栏目负责人审核通过后公开；不通过时填写原因退回修改；已发布内容可编辑、下架、置顶、加精、归档或删除；'
      + '评论可先审后发，也可按信誉自动放行；审核、删除、置顶、编辑、权限变更与文件下载均写入操作日志。</div></div></div>';
  }

  if (window.Views && typeof Views.roles === 'function') {
    var _origRoles = Views.roles;
    Views.roles = function () {
      var html = _origRoles.apply(this, arguments);
      try {
        if (html && html.indexOf('v24-roles-page') < 0) return html + rolesSection();
      } catch (e) {}
      return html;
    };
  }
})();
