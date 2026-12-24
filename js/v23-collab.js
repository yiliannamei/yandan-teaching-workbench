/* ==========================================================
   js/v23-collab.js · v23.0 协作文档中心（#/collabdocs）
   ----------------------------------------------------------
   不是「上传附件」，而是真正一起写：
     · 五种文档：文档（富文本）/ 表格 / 演示（PPT 大纲）/ Markdown / 纯文本
     · 10 套模板：教案 · 听课记录 · 教研总结 · 家长会方案 · 活动方案 ·
                  请假单 · 学生评价表 · 会议纪要 · 值日安排 · 空白
     · 自动保存 + 版本历史（查看 / 恢复 / 逐行对比）
     · 评论批注（可标「已解决」）+ 任务分配（负责人 / 截止 / 完成）
     · 权限：查看 / 编辑 / 评论 / 下载 / 打印 / 管理；共享给 教研组 / 年级组 / 班级
     · 在线成员 + 光标位置（每 4 秒心跳，断线 15 秒自动移除）
   存储：服务器模式写 /api/kv（ns=v23 文档、ns=v23p 在线状态）；
        单机模式自动落到 localStorage，单文件演示也能用。
   ========================================================== */
(function () {
  if (window.Views && Views.collabdocs) return;

  function E(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function uid(p) { return (p || 'd') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function nowStr() { var d = new Date(); function z(n) { return n < 10 ? '0' + n : '' + n; } return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); }
  function ago(ts) {
    if (!ts) return '';
    var s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 10) return '刚刚';
    if (s < 60) return s + ' 秒前';
    if (s < 3600) return Math.round(s / 60) + ' 分钟前';
    return Math.round(s / 3600) + ' 小时前';
  }
  function serverMode() { return !!(window.Net && Net.mode === 'server'); }
  function me() { return (window.Net && Net.me) || null; }
  function role() { return me() ? me().role : 'guest'; }

  /* ---------- 存储适配 ---------- */
  var LS_KEY = 'twb_v23_collab_v1';
  var LS_P = 'twb_v23_presence_v1';
  function lsAll() { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function lsSave(all) { try { localStorage.setItem(LS_KEY, JSON.stringify(all)); } catch (e) {} }
  function lsP() { try { return JSON.parse(localStorage.getItem(LS_P) || '{}') || {}; } catch (e) { return {}; } }
  function lsPSave(o) { try { localStorage.setItem(LS_P, JSON.stringify(o)); } catch (e) {} }

  async function kvAll(ns) {
    if (serverMode()) {
      var d = await Net.req('kv?ns=' + ns);
      var data = (d && d.ok && d.data) || {};
      Object.keys(data).forEach(function (k) { if (data[k] === null || data[k] === undefined) delete data[k]; });
      return data;
    }
    return ns === 'v23' ? lsAll() : lsP();
  }
  async function kvSet(ns, k, v) {
    if (serverMode()) {
      var d = await Net.req('kv', { method: 'POST', body: { ns: ns, k: k, v: v } });
      return !!(d && d.ok);
    }
    var all = ns === 'v23' ? lsAll() : lsP();
    all[k] = v;
    if (ns === 'v23') lsSave(all); else lsPSave(all);
    return true;
  }
  async function kvDel(ns, k) {
    if (serverMode()) {
      var d = await Net.req('kv', { method: 'POST', body: { ns: ns, k: k, v: null } });
      return !!(d && d.ok);
    }
    var all = ns === 'v23' ? lsAll() : lsP();
    delete all[k];
    if (ns === 'v23') lsSave(all); else lsPSave(all);
    return true;
  }

  /* ---------- 模板 ---------- */
  var TPLS = [
    { k: 'blank', name: '空白文档', type: 'doc', ico: 'doc' },
    { k: 'lesson', name: '教案', type: 'doc', ico: 'doc' },
    { k: 'observe', name: '听课记录', type: 'doc', ico: 'eye' },
    { k: 'research', name: '教研总结', type: 'doc', ico: 'chart' },
    { k: 'parenthub', name: '家长会方案', type: 'doc', ico: 'users' },
    { k: 'activity', name: '活动方案', type: 'doc', ico: 'award' },
    { k: 'leave', name: '请假单', type: 'sheet', ico: 'task' },
    { k: 'evaluate', name: '学生评价表', type: 'sheet', ico: 'star' },
    { k: 'duty', name: '值日安排表', type: 'sheet', ico: 'grid' },
    { k: 'minutes', name: '会议纪要', type: 'md', ico: 'edit' },
    { k: 'ppt', name: '演示大纲', type: 'ppt', ico: 'grid' },
    { k: 'md', name: 'Markdown', type: 'md', ico: 'edit' }
  ];

  function tplBody(k, type) {
    if (type === 'sheet') {
      if (k === 'leave') return { cols: 6, rows: [['请假单', '', '', '', '', ''], ['姓名', '', '班级', '', '日期', ''], ['请假事由', '', '', '', '', ''], ['起止时间', '', '共（天）', '', '家长电话', ''], ['班主任意见', '', '', '', '家长签字', ''], ['备注', '', '', '', '', '']] };
      if (k === 'evaluate') return { cols: 6, rows: [['学生评价表', '', '', '', '', ''], ['姓名', '班级', '德', '智', '体', '综合'], ['', '', '', '', '', ''], ['', '', '', '', '', ''], ['', '', '', '', '', ''], ['教师寄语', '', '', '', '', '']] };
      return { cols: 6, rows: [['值日安排表', '', '', '', '', ''], ['星期', '扫地', '拖地', '擦窗', '倒垃圾', '负责人'], ['周一', '', '', '', '', ''], ['周二', '', '', '', '', ''], ['周三', '', '', '', '', ''], ['周四', '', '', '', '', ''], ['周五', '', '', '', '', '']] };
    }
    if (type === 'ppt') return { slides: [{ title: '封面：课题', notes: '课题 · 年级学科 · 授课教师' }, { title: '学习目标', notes: '2–3 条可检测目标' }, { title: '情境导入', notes: '1 个问题 / 1 张图' }, { title: '新知探究', notes: '核心知识分 3 步' }, { title: '互动活动', notes: '小组任务 + 时间' }, { title: '当堂检测', notes: '2 基础 + 1 提升' }, { title: '小结与作业', notes: '思维导图 + 分层作业' }] };
    if (type === 'md') {
      if (k === 'minutes') return '# 会议纪要\n\n- 时间：\n- 地点：\n- 主持：\n- 记录：\n- 参会：\n\n## 一、议题\n\n## 二、讨论要点\n\n## 三、决议事项\n\n| 事项 | 负责人 | 完成时间 |\n| --- | --- | --- |\n|  |  |  |\n\n## 四、下次会议\n';
      return '# 标题\n\n正文……\n\n## 小标题\n\n- 要点 1\n- 要点 2\n';
    }
    var D = {
      blank: '<h2>标题</h2><p>开始写……</p>',
      lesson: '<h2>教案 · 课题</h2><p><b>学科 / 年级：</b>　　<b>课型：</b>　　<b>时长：</b></p><h3>一、教学目标</h3><ul><li>目标 1</li><li>目标 2</li></ul><h3>二、教学重难点</h3><p>重点：　难点：</p><h3>三、教学准备</h3><p></p><h3>四、教学过程</h3><table><tbody><tr><th>环节</th><th>时间</th><th>教师活动</th><th>学生活动</th></tr><tr><td>导入</td><td>5′</td><td></td><td></td></tr><tr><td>新授</td><td>15′</td><td></td><td></td></tr><tr><td>练习</td><td>12′</td><td></td><td></td></tr><tr><td>小结</td><td>3′</td><td></td><td></td></tr></tbody></table><h3>五、板书设计</h3><p></p><h3>六、分层作业</h3><p>A 基础：　B 提升：　C 拓展：</p><h3>七、教学反思</h3><p></p>',
      observe: '<h2>听课记录</h2><p><b>授课教师：</b>　<b>班级：</b>　<b>课题：</b>　<b>课型：</b></p><h3>一、课堂过程记录</h3><table><tbody><tr><th>时间</th><th>教学环节</th><th>观察记录</th><th>我的思考</th></tr><tr><td>0–5′</td><td></td><td></td><td></td></tr><tr><td>5–20′</td><td></td><td></td><td></td></tr><tr><td>20–35′</td><td></td><td></td><td></td></tr><tr><td>35–40′</td><td></td><td></td><td></td></tr></tbody></table><h3>二、亮点</h3><p></p><h3>三、建议</h3><p></p><h3>四、我的收获</h3><p></p>',
      research: '<h2>教研总结 · 主题</h2><h3>一、工作回顾</h3><p></p><h3>二、主要成果</h3><ul><li></li></ul><h3>三、存在问题</h3><ul><li></li></ul><h3>四、下一步计划</h3><ul><li></li></ul>',
      parenthub: '<h2>家长会方案 · 主题</h2><h3>一、时间地点</h3><p></p><h3>二、流程</h3><table><tbody><tr><th>环节</th><th>时长</th><th>内容</th><th>负责人</th></tr><tr><td>签到暖场</td><td>5′</td><td></td><td></td></tr><tr><td>学情反馈</td><td>15′</td><td></td><td></td></tr><tr><td>互动答疑</td><td>15′</td><td></td><td></td></tr><tr><td>个别沟通</td><td>10′</td><td></td><td></td></tr></tbody></table><h3>三、发言要点</h3><p></p><h3>四、会后跟进</h3><p></p>',
      activity: '<h2>活动方案 · 名称</h2><p><b>对象：</b>　<b>人数：</b>　<b>时间：</b>　<b>预算：</b></p><h3>一、活动目标</h3><p></p><h3>二、流程安排</h3><p></p><h3>三、人员分工</h3><p></p><h3>四、物资清单</h3><p></p><h3>五、安全预案</h3><p></p>'
    };
    return D[k] || D.blank;
  }

  /* ---------- 权限 ---------- */
  function canEdit(doc) {
    var u = me(); if (!u || !doc) return false;
    if (u.role === 'admin' || u.name === doc.owner) return true;
    var p = doc.perm || {};
    if (p.edit === 'all') return true;
    if (p.edit === 'teacher') return u.role === 'teacher';
    return false;
  }
  function canComment(doc) {
    var u = me(); if (!u || !doc) return false;
    if (u.role === 'admin' || u.name === doc.owner) return true;
    return (doc.perm || {}).comment !== 'none';
  }
  function canManage(doc) {
    var u = me(); if (!u || !doc) return false;
    return u.role === 'admin' || u.name === doc.owner;
  }
  function canView(doc) {
    var u = me();
    if (!doc) return false;
    var p = doc.perm || {};
    if (p.view === 'private') return !!u && (u.role === 'admin' || u.name === doc.owner);
    if (p.view === 'group') {
      if (!u) return false;
      if (u.role === 'admin' || u.name === doc.owner) return true;
      var gs = String(doc.group || '').split(/[,，、\s]+/).filter(Boolean);
      if (!gs.length) return true;
      return gs.some(function (g) { return g === Net.groupName() || g === u.name || g === u.role; });
    }
    return true;
  }

  /* ---------- 状态 ---------- */
  var CD = {
    docs: {}, list: [], loaded: false, loading: false, curId: '', tab: 'doc',
    dirty: false, saving: false, savedAt: 0, remoteNew: false, presence: [],
    cursor: '', timer: null, hbTimer: null, diff: null, msg: ''
  };
  window.CD = CD;

  function sortList() {
    CD.list = Object.keys(CD.docs).map(function (k) { return CD.docs[k]; })
      .filter(function (d) { return d && d.id && canView(d); })
      .sort(function (a, b) { return (b.updatedTs || 0) - (a.updatedTs || 0); });
  }
  function cur() { return CD.docs[CD.curId] || null; }

  async function loadDocs(silent) {
    if (CD.loading) return;
    CD.loading = true;
    try {
      var all = await kvAll('v23');
      var docs = {};
      Object.keys(all).forEach(function (k) {
        if (k.indexOf('doc_') === 0 && all[k] && all[k].id) docs[k.slice(4)] = all[k];
      });
      CD.docs = docs;
      sortList();
      CD.loaded = true;
    } catch (e) { CD.msg = '读取失败：' + e.message; }
    CD.loading = false;
    if (!silent) App.render();
  }

  function blankDoc(tpl) {
    var t = tpl || TPLS[0];
    var u = me();
    return {
      id: uid('d'), title: t.name === '空白文档' ? '未命名文档' : t.name + ' · 未命名',
      type: t.type, tpl: t.k, owner: u ? u.name : '访客', at: Date.now(), updatedTs: Date.now(), updatedBy: u ? u.name : '访客',
      rev: 1, body: tplBody(t.k, t.type), versions: [], comments: [], tasks: [],
      perm: { view: 'all', edit: 'teacher', comment: 'all', download: true, print: true },
      group: ''
    };
  }

  async function createDoc(tpl) {
    if (!me()) { toast('请先登录再新建文档'); return; }
    var d = blankDoc(tpl);
    var ok = await kvSet('v23', 'doc_' + d.id, d);
    if (!ok) return toast('创建失败，请重试');
    CD.docs[d.id] = d; sortList();
    CD.curId = d.id; CD.tab = 'doc'; CD.dirty = false;
    startPresence();
    App.render();
    toast('已创建「' + d.title + '」');
  }

  function snapshot(d) {
    d.versions = d.versions || [];
    var last = d.versions[d.versions.length - 1];
    var json = JSON.stringify(d.body);
    if (last && JSON.stringify(last.body) === json) return;
    d.versions.push({ rev: d.rev, at: d.updatedTs, by: d.updatedBy, body: JSON.parse(json) });
    if (d.versions.length > 20) d.versions = d.versions.slice(-20);
  }

  async function saveDoc(manual) {
    var d = cur();
    if (!d) return;
    if (!canEdit(d)) { if (manual) toast('你没有编辑权限（只读）'); return; }
    if (CD.saving) return;
    CD.saving = true;
    d.rev = (d.rev || 0) + 1;
    d.updatedTs = Date.now(); d.updatedBy = me().name;
    snapshot(d);
    var copy = JSON.parse(JSON.stringify(d));
    var ok = await kvSet('v23', 'doc_' + d.id, copy);
    CD.saving = false;
    if (ok) {
      CD.dirty = false; CD.savedAt = Date.now(); CD.remoteNew = false;
      var st = document.getElementById('cd-state');
      if (st) st.textContent = '已保存 ' + nowStr().slice(11);
      if (manual) toast('已保存 · v' + d.rev);
    } else if (manual) toast('保存失败（可能登录已过期）');
  }

  function scheduleSave() {
    CD.dirty = true;
    var st = document.getElementById('cd-state');
    if (st) st.textContent = '有未保存改动，3 秒后自动保存…';
    clearTimeout(CD.timer);
    CD.timer = setTimeout(function () { if (CD.dirty && canEdit(cur())) saveDoc(false); }, 3000);
  }

  /* ---------- 在线成员 / 光标 ---------- */
  function startPresence() {
    stopPresence();
    if (!CD.curId) return;
    heartbeat();
    CD.hbTimer = setInterval(heartbeat, 4000);
  }
  function stopPresence() {
    if (CD.hbTimer) clearInterval(CD.hbTimer);
    CD.hbTimer = null;
  }
  async function heartbeat() {
    var d = cur(); if (!d) return;
    var u = me(); if (!u) return;
    try {
      var k = 'p_' + d.id + '_' + encodeURIComponent(u.name).slice(0, 30);
      await kvSet('v23p', k, { d: d.id, u: u.name, r: u.role, at: Date.now(), cur: CD.cursor || '' });
      var all = await kvAll('v23p');
      var now = Date.now(), arr = [];
      Object.keys(all).forEach(function (kk) {
        var p = all[kk];
        if (p && p.d === d.id && now - (p.at || 0) < 15000) arr.push(p);
      });
      arr.sort(function (a, b) { return a.u < b.u ? -1 : 1; });
      var changed = JSON.stringify(arr.map(function (x) { return x.u + x.cur; })) !== JSON.stringify(CD.presence.map(function (x) { return x.u + x.cur; }));
      CD.presence = arr;
      if (changed) {
        var box = document.getElementById('cd-presence');
        if (box) box.innerHTML = presenceHtml();
      }
      /* 每 5 轮（约 20 秒）拉一次文档更新，避免频繁读大对象 */
      if ((CD._hb = (CD._hb || 0) + 1) % 5 === 0) checkRemote();
    } catch (e) {}
  }
  async function checkRemote() {
    var d = cur(); if (!d || CD.saving) return;
    var all = await kvAll('v23');
    var nd = all['doc_' + d.id];
    if (nd && (nd.updatedTs || 0) > (d.updatedTs || 0) && nd.updatedBy !== (me() ? me().name : '')) {
      if (CD.dirty) {
        CD.remoteNew = true;
        var b = document.getElementById('cd-remote');
        if (b) b.style.display = '';
      } else {
        CD.docs[d.id] = nd;
        App.render();
      }
    }
  }
  function presenceHtml() {
    var arr = CD.presence;
    if (!arr.length) return '<span class="cd-pill">暂无他人在线</span>';
    var names = arr.map(function (p) { return p.u; }).join('、');
    return '<span class="cd-pill ok">● ' + arr.length + ' 人在线</span>'
      + '<span class="cd-presence">' + arr.slice(0, 6).map(function (p) {
        return '<span class="cd-ava live" title="' + E(p.u) + (p.cur ? ' · ' + E(p.cur) : '') + '">' + E(String(p.u).slice(0, 1)) + '</span>';
      }).join('') + '</span>'
      + '<span class="row-s" style="font-size:11.5px;color:var(--mute)">' + E(names) + '</span>'
      + (arr.filter(function (p) { return p.cur; }).length ? '<span class="cd-cursor">' + E(arr.filter(function (p) { return p.cur; })[0].u) + '：' + E(arr.filter(function (p) { return p.cur; })[0].cur) + '</span>' : '');
  }

  /* ---------- 渲染：文档列表 ---------- */
  function listHtml() {
    if (!CD.loaded) return '<div class="v23-empty">正在读取文档…</div>';
    if (!CD.list.length) return '<div class="v23-empty">还没有文档。<br>点右上角「新建」，或从左侧模板一键创建。</div>';
    return CD.list.map(function (d) {
      var ico = d.type === 'sheet' ? 'grid' : (d.type === 'ppt' ? 'video' : (d.type === 'md' ? 'edit' : 'doc'));
      var tname = { doc: '文档', sheet: '表格', ppt: '演示', md: 'Markdown', text: '文本' }[d.type] || '文档';
      return '<div class="cd-doc-item' + (d.id === CD.curId ? ' on' : '') + '" data-act="cd-open" data-id="' + E(d.id) + '">'
        + '<b>' + icon(ico, 'i14') + ' ' + E(d.title) + '</b>'
        + '<small>' + tname + ' · v' + (d.rev || 1) + ' · ' + E(d.updatedBy || '') + ' · ' + ago(d.updatedTs) + '</small></div>';
    }).join('');
  }

  function docListPage() {
    return '<div class="cd-hero"><div><h1>协作文档 <span class="aw-badge-ai">v31.0 封闭论坛完善版</span></h1>'
      + '<p>一起写一份教案 / 听课记录 / 家长会方案：在线编辑、自动保存、版本对比、评论批注、任务分配、按教研组共享。<br>'
      + (serverMode() ? '当前：服务器共享模式 · 同事打开同一地址就能一起编辑。' : '当前：单机演示模式（只存本机）· 启动 server.py 后自动变成多人协作。') + '</p></div>'
      + '<div class="aw-actions"><button class="btn primary" data-act="cd-new" data-tpl="blank">+ 新建文档</button>'
      + '<button class="btn ghost" data-act="cd-refresh">刷新</button></div></div>'
      + '<div class="cd-layout"><aside class="card cd-side">'
      + '<h4>从模板新建</h4><div class="cd-tpls">' + TPLS.map(function (t) {
        return '<button class="cd-tpl" data-act="cd-new" data-tpl="' + t.k + '">' + E(t.name) + '</button>';
      }).join('') + '</div>'
      + '<h4>全部文档（' + CD.list.length + '）</h4><div class="cd-doc-list">' + listHtml() + '</div>'
      + '</aside><div class="cd-main"><div class="card"><div class="cd-panel">'
      + '<div class="aw-panel-h"><div><h3>选一份文档打开，或从模板新建</h3>'
      + '<p>模板已按学校常用格式写好骨架：教案、听课记录、教研总结、家长会方案、活动方案、请假单、学生评价表、值日安排、会议纪要。</p></div></div>'
      + '<div class="dc-grid2"><div class="cd-item"><div class="cd-item-h"><b>能做什么</b></div>'
      + '<ul class="aw-tip"><li>五种文档：富文本文档 / 表格 / 演示大纲 / Markdown / 纯文本</li>'
      + '<li>自动保存 + 最多 20 个历史版本，支持查看、恢复、逐行对比</li>'
      + '<li>评论批注（可标已解决）+ 任务分配（负责人 / 截止 / 完成）</li>'
      + '<li>权限：查看 / 编辑 / 评论 / 下载 / 打印 / 管理，可共享给教研组、年级组、班级</li></ul></div>'
      + '<div class="cd-item"><div class="cd-item-h"><b>怎么一起写</b></div>'
      + '<ul class="aw-tip"><li>两个人同时打开同一份文档，每 4 秒同步在线状态与光标位置</li>'
      + '<li>你改完 3 秒自动保存；别人已更新时会出现「拉取最新」提示</li>'
      + '<li>改错了别怕：版本历史里点「恢复」，当前内容会先存成新版本</li>'
      + '<li>学生姓名请用花名 / 小名；涉及成绩的表只对指定教研组可见</li></ul></div></div>'
      + '</div></div></div></div>';
  }

  /* ---------- 渲染：编辑器 ---------- */
  function editorHtml(d) {
    var ro = !canEdit(d);
    if (d.type === 'sheet') {
      var b = d.body || { cols: 6, rows: [[]] };
      var rows = b.rows || [];
      var cols = b.cols || 6;
      var trs = rows.map(function (r, ri) {
        var tds = '';
        for (var ci = 0; ci < cols; ci++) {
          tds += '<td><input data-cd-cell="' + ri + ',' + ci + '" value="' + E(r[ci] || '') + '"' + (ro ? ' readonly' : '') + '></td>';
        }
        return '<tr>' + tds + '</tr>';
      }).join('');
      return '<div class="cd-sheet"><table><tbody>' + trs + '</tbody></table>'
        + (ro ? '' : '<div class="aw-actions" style="margin-top:8px"><button class="btn xs" data-act="cd-sheet-row">+ 加一行</button><button class="btn xs" data-act="cd-sheet-col">+ 加一列</button></div>')
        + '</div>';
    }
    if (d.type === 'ppt') {
      var sl = (d.body && d.body.slides) || [];
      return '<div class="cd-slide-list">' + sl.map(function (s, i) {
        return '<div class="cd-slide"><small>第 ' + (i + 1) + ' 页 · 标题</small>'
          + '<textarea data-cd-slide="' + i + '" data-field="title"' + (ro ? ' readonly' : '') + ' placeholder="这一页的标题">' + E(s.title || '') + '</textarea>'
          + '<small style="margin-top:6px">要点 / 备注</small>'
          + '<textarea data-cd-slide="' + i + '" data-field="notes"' + (ro ? ' readonly' : '') + ' placeholder="要点、例子、互动">' + E(s.notes || '') + '</textarea></div>';
      }).join('') + (ro ? '' : '<div class="aw-actions"><button class="btn sm" data-act="cd-slide-add">+ 加一页</button></div>') + '</div>';
    }
    if (d.type === 'md' || d.type === 'text') {
      return '<textarea id="cd-editor" class="cd-editor" style="width:100%;border:0;resize:vertical;min-height:440px;font-family:ui-monospace,Consolas,monospace"'
        + (ro ? ' readonly' : '') + ' placeholder="开始写……">' + E(d.body || '') + '</textarea>';
    }
    return '<div id="cd-editor" class="cd-editor" contenteditable="' + (ro ? 'false' : 'true') + '" data-ph="开始写……" spellcheck="false">' + (d.body || '') + '</div>';
  }

  function tabContent(d) {
    if (CD.tab === 'versions') {
      var vs = (d.versions || []).slice().reverse();
      return '<div class="cd-panel"><div class="cd-vers">'
        + '<div class="cd-ver"><div><b>当前版本 v' + d.rev + '</b><small>' + E(d.updatedBy || '') + ' · ' + ago(d.updatedTs) + '</small></div><span class="cd-pill ok">正在使用</span></div>'
        + (vs.length ? vs.map(function (v) {
          return '<div class="cd-ver"><div><b>v' + v.rev + '</b><small>' + E(v.by || '') + ' · ' + ago(v.at) + '</small></div>'
            + '<div class="aw-actions"><button class="btn xs ghost" data-act="cd-ver-view" data-rev="' + v.rev + '">查看</button>'
            + '<button class="btn xs ghost" data-act="cd-ver-diff" data-rev="' + v.rev + '">对比当前</button>'
            + (canEdit(d) ? '<button class="btn xs" data-act="cd-ver-restore" data-rev="' + v.rev + '">恢复</button>' : '') + '</div></div>';
        }).join('') : '<div class="v23-empty">保存后会自动生成历史版本（最多保留 20 个）</div>')
        + '</div>' + (CD.diff ? '<div class="cd-diff">' + CD.diff + '</div>' : '') + '</div>';
    }
    if (CD.tab === 'comments') {
      var cs = d.comments || [];
      return '<div class="cd-panel">'
        + (cs.length ? cs.map(function (c) {
          return '<div class="cd-item' + (c.resolved ? ' done' : '') + '" style="' + (c.resolved ? 'opacity:.65' : '') + '">'
            + '<div class="cd-item-h"><b>' + E(c.by) + ' <small>' + ago(c.at) + '</small></b>'
            + '<div class="aw-actions"><button class="btn xs ghost" data-act="cd-cmt-resolve" data-id="' + c.id + '">' + (c.resolved ? '重新打开' : '标为已解决') + '</button>'
            + (canManage(d) || (me() && me().name === c.by) ? '<button class="btn xs ghost" data-act="cd-cmt-del" data-id="' + c.id + '">删除</button>' : '') + '</div></div>'
            + (c.quote ? '<div class="aw-quote" style="font-size:12.5px">' + E(c.quote) + '</div>' : '')
            + '<p>' + E(c.text) + '</p></div>';
        }).join('') : '<div class="v23-empty">还没有评论。写一句建议，或圈出要讨论的句子。</div>')
        + (canComment(d) ? '<div class="cd-item"><b style="font-size:12.5px">添加批注</b>'
          + '<div class="aw-form" style="margin-top:6px"><input id="cd-cmt-quote" type="text" placeholder="引用片段（可选）：如「教学目标第 2 条」">'
          + '<textarea id="cd-cmt-text" placeholder="写下你的建议 / 问题…"></textarea></div>'
          + '<button class="btn primary sm" data-act="cd-cmt-add">发表批注</button></div>'
          : '<div class="v23-empty">当前身份不能评论（请登录）</div>')
        + '</div>';
    }
    if (CD.tab === 'tasks') {
      var ts = d.tasks || [];
      return '<div class="cd-panel">'
        + (ts.length ? ts.map(function (t) {
          return '<div class="cd-item"><div class="cd-item-h"><b>' + (t.done ? '✓ ' : '○ ') + E(t.title) + '</b>'
            + '<div class="aw-actions"><span class="cd-pill' + (t.done ? ' ok' : '') + '">' + E(t.assignee || '未分配') + (t.due ? ' · ' + E(t.due) : '') + '</span>'
            + '<button class="btn xs ghost" data-act="cd-task-done" data-id="' + t.id + '">' + (t.done ? '标为未完成' : '标为完成') + '</button>'
            + '<button class="btn xs ghost" data-act="cd-task-del" data-id="' + t.id + '">删除</button></div></div></div>';
        }).join('') : '<div class="v23-empty">还没有任务。把「谁在什么时候做什么」写下来，协作才不会落空。</div>')
        + '<div class="cd-item"><b style="font-size:12.5px">新增任务</b><div class="aw-form" style="margin-top:6px">'
        + '<div class="aw-row"><input id="cd-task-title" type="text" placeholder="任务内容：如「补充第 3 题变式」">'
        + '<input id="cd-task-who" type="text" placeholder="负责人"></div>'
        + '<div class="aw-row"><input id="cd-task-due" type="text" placeholder="截止：如 周五 18:00">'
        + '<button class="btn primary sm" data-act="cd-task-add">添加任务</button></div></div></div>'
        + '</div>';
    }
    if (CD.tab === 'perm') {
      var p = d.perm || {};
      var dis = canManage(d) ? '' : ' disabled';
      return '<div class="cd-panel"><div class="aw-form">'
        + '<div class="aw-row"><label>谁可以查看<select id="cd-p-view"' + dis + '>'
        + [['all', '所有人（含访客）'], ['group', '仅指定教研组 / 年级组 / 班级'], ['private', '仅自己与管理员']].map(function (o) { return '<option value="' + o[0] + '"' + (p.view === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
        + '<label>谁可以编辑<select id="cd-p-edit"' + dis + '>'
        + [['all', '所有登录用户'], ['teacher', '仅教师 / 管理员'], ['owner', '仅创建者 / 管理员']].map(function (o) { return '<option value="' + o[0] + '"' + (p.edit === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label></div>'
        + '<div class="aw-row"><label>谁可以评论<select id="cd-p-cmt"' + dis + '>'
        + [['all', '所有登录用户'], ['none', '仅创建者 / 管理员']].map(function (o) { return '<option value="' + o[0] + '"' + (p.comment === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
        + '<label>共享给（教研组 / 年级组 / 班级，逗号分隔）<input id="cd-p-group" type="text" value="' + E(d.group || '') + '" placeholder="如：语文组,五年级组,三（2）班"' + dis + '></label></div>'
        + '<div class="aw-actions"><label style="flex-direction:row;align-items:center;gap:6px"><input id="cd-p-dl" type="checkbox"' + (p.download !== false ? ' checked' : '') + dis + '> 允许下载</label>'
        + '<label style="flex-direction:row;align-items:center;gap:6px"><input id="cd-p-print" type="checkbox"' + (p.print !== false ? ' checked' : '') + dis + '> 允许打印</label>'
        + (canManage(d) ? '<button class="btn primary sm" data-act="cd-perm-save">保存权限</button>' : '<span class="cd-pill warn">只有创建者 / 管理员可改权限</span>')
        + '</div></div><div class="dc-note">说明：权限是「界面 + 存储」双重约束；正式发布前请按学校规定复核。涉及学生姓名、成绩的文档，建议设为「仅指定教研组可见」。</div></div>';
    }
    return '';
  }

  function editorPage(d) {
    var ro = !canEdit(d);
    var typeName = { doc: '文档', sheet: '表格', ppt: '演示', md: 'Markdown', text: '文本' }[d.type] || '文档';
    return '<div class="cd-hero" style="margin-bottom:12px"><div>'
      + '<button class="btn sm ghost" data-act="cd-back" style="margin-bottom:6px">← 全部文档</button>'
      + '<h1>' + E(d.title) + '</h1>'
      + '<p>' + typeName + ' · 创建者 ' + E(d.owner || '') + ' · 当前 v' + d.rev + ' · 最后修改 ' + E(d.updatedBy || '') + ' · ' + ago(d.updatedTs)
      + (ro ? ' · <b>只读</b>' : '') + '</p></div>'
      + '<div class="aw-actions">' + (ro ? '<span class="cd-pill warn">只读 / 无编辑权限</span>' : '<button class="btn primary" data-act="cd-save">保存</button>')
      + '<button class="btn ghost" data-act="cd-export">导出</button>'
      + '<button class="btn ghost" data-act="cd-print">打印</button>'
      + '<button class="btn ghost" data-act="cd-refresh">刷新</button>'
      + (canManage(d) ? '<button class="btn ghost" data-act="cd-del">删除</button>' : '')
      + '</div></div>'
      + '<div class="cd-layout"><aside class="card cd-side">'
      + '<h4>文档</h4><div class="cd-doc-list">' + listHtml() + '</div>'
      + '<h4>协作</h4><div id="cd-presence" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">' + presenceHtml() + '</div>'
      + '<div class="dc-note">每 4 秒同步在线状态；15 秒无心跳自动离线。</div>'
      + '</aside><div class="cd-main">'
      + '<div class="cd-bar"><input id="cd-title" class="cd-title-in" value="' + E(d.title) + '"' + (ro ? ' readonly' : '') + ' aria-label="文档标题">'
      + '<span class="cd-pill" id="cd-state">' + (CD.dirty ? '有未保存改动' : (CD.savedAt ? '已保存 ' + nowStr().slice(11) : '自动保存已开启')) + '</span>'
      + '<span class="cd-pill">v' + d.rev + '</span>'
      + (d.type === 'doc' && !ro ? '<span class="aw-actions"><button class="btn xs ghost" data-act="cd-fmt" data-cmd="bold"><b>B</b></button><button class="btn xs ghost" data-act="cd-fmt" data-cmd="italic"><i>I</i></button><button class="btn xs ghost" data-act="cd-fmt" data-cmd="formatBlock" data-val="h2">H2</button><button class="btn xs ghost" data-act="cd-fmt" data-cmd="insertUnorderedList">• 列表</button><button class="btn xs ghost" data-act="cd-fmt" data-cmd="formatBlock" data-val="blockquote">引用</button></span>' : '')
      + '</div>'
      + '<div id="cd-remote" style="display:' + (CD.remoteNew ? '' : 'none') + ';margin-bottom:8px"><div class="fm-draft"><span>别人已更新这份文档。你本地有未保存改动，请选择：</span><span><button class="btn xs" data-act="cd-pull">拉取最新（放弃我的改动）</button> <button class="btn xs" data-act="cd-save">先保存我的</button></span></div></div>'
      + '<div class="cd-editor-wrap">' + editorHtml(d)
      + '<div class="cd-foot"><span>' + typeName + ' · ' + (d.type === 'doc' ? '富文本' : (d.type === 'sheet' ? '表格' : (d.type === 'ppt' ? '演示大纲' : '纯文本'))) + '</span>'
      + '<span>自动保存 · 版本 v' + d.rev + ' · 最多保留 20 个历史版本</span></div></div>'
      + '<div class="card" style="margin-top:12px"><div class="cd-tabs" style="padding:10px 14px 0">'
      + [['doc', '正文'], ['versions', '版本历史（' + (d.versions || []).length + '）'], ['comments', '评论批注（' + (d.comments || []).length + '）'], ['tasks', '任务（' + (d.tasks || []).length + '）'], ['perm', '权限与共享']].map(function (t) {
        return '<div class="cd-tab' + (CD.tab === t[0] ? ' on' : '') + '" data-act="cd-tab" data-tab="' + t[0] + '">' + t[1] + '</div>';
      }).join('') + '</div>' + tabContent(d) + '</div>'
      + '</div></div>';
  }

  Views.collabdocs = function () {
    if (!CD.loaded && !CD.loading) { loadDocs(); }
    var d = cur();
    if (!d) return docListPage();
    if (!canView(d)) { CD.curId = ''; return docListPage(); }
    return editorPage(d);
  };

  /* ---------- 动作 ---------- */
  Actions['cd-refresh'] = function () { loadDocs(true).then(function () { App.render(); toast('已刷新'); }); };
  Actions['cd-new'] = function (ds) {
    var t = TPLS.filter(function (x) { return x.k === ds.tpl; })[0] || TPLS[0];
    createDoc(t);
  };
  Actions['cd-open'] = function (ds) {
    var d = CD.docs[ds.id];
    if (!d) return;
    CD.curId = d.id; CD.tab = 'doc'; CD.dirty = false; CD.remoteNew = false; CD.diff = null; CD.cursor = '';
    startPresence();
    App.render();
  };
  Actions['cd-back'] = function () {
    stopPresence(); CD.curId = ''; CD.dirty = false; CD.remoteNew = false; CD.diff = null;
    App.render();
  };
  Actions['cd-tab'] = function (ds) { CD.tab = ds.tab; CD.diff = null; App.render(); };
  Actions['cd-save'] = function () { saveDoc(true); };
  Actions['cd-pull'] = async function () {
    var d = cur(); if (!d) return;
    var all = await kvAll('v23');
    var nd = all['doc_' + d.id];
    if (nd) { CD.docs[d.id] = nd; CD.dirty = false; CD.remoteNew = false; CD.savedAt = Date.now(); App.render(); toast('已拉取最新版本'); }
  };
  Actions['cd-del'] = async function () {
    var d = cur(); if (!d || !canManage(d)) return;
    if (!confirm('删除「' + d.title + '」？所有版本与评论都会一起删除，无法恢复。')) return;
    await kvDel('v23', 'doc_' + d.id);
    delete CD.docs[d.id]; sortList();
    stopPresence(); CD.curId = '';
    App.render(); toast('已删除');
  };
  Actions['cd-fmt'] = function (ds) {
    var ed = document.getElementById('cd-editor'); if (!ed) return;
    ed.focus();
    try { document.execCommand(ds.cmd, false, ds.val || null); } catch (e) {}
    scheduleSave();
  };
  Actions['cd-export'] = function () {
    var d = cur(); if (!d) return;
    if ((d.perm || {}).download === false && !canManage(d)) return toast('这份文档不允许下载');
    var txt = '', name = String(d.title).replace(/[\\/:*?"<>|]/g, '_');
    if (d.type === 'sheet') {
      txt = (d.body.rows || []).map(function (r) { return r.map(function (c) { return String(c || '').replace(/,/g, '，'); }).join(','); }).join('\n');
      name += '.csv';
    } else if (d.type === 'ppt') {
      txt = (d.body.slides || []).map(function (s, i) { return '第 ' + (i + 1) + ' 页 ' + (s.title || '') + '\n' + (s.notes || ''); }).join('\n\n');
      name += '.txt';
    } else if (d.type === 'md' || d.type === 'text') {
      txt = d.body || ''; name += '.md';
    } else {
      var tmp = document.createElement('div'); tmp.innerHTML = d.body || '';
      txt = tmp.innerText || ''; name += '.txt';
    }
    var blob = new Blob(['\ufeff' + txt], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    toast('已导出 ' + name);
  };
  Actions['cd-print'] = function () {
    var d = cur(); if (!d) return;
    if ((d.perm || {}).print === false && !canManage(d)) return toast('这份文档不允许打印');
    var html = '';
    if (d.type === 'sheet') {
      html = '<table border="1" cellspacing="0" cellpadding="6">' + (d.body.rows || []).map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + E(c || '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
    } else if (d.type === 'ppt') {
      html = (d.body.slides || []).map(function (s, i) { return '<h3>第 ' + (i + 1) + ' 页 ' + E(s.title || '') + '</h3><p>' + E(s.notes || '').replace(/\n/g, '<br>') + '</p>'; }).join('');
    } else if (d.type === 'md' || d.type === 'text') {
      html = '<pre style="white-space:pre-wrap;font:14px/1.8 inherit">' + E(d.body || '') + '</pre>';
    } else html = d.body || '';
    var w = window.open('', '_blank');
    if (!w) return toast('浏览器拦截了新窗口，请允许弹窗');
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>' + E(d.title) + '</title><style>body{font:15px/1.9 "Microsoft YaHei",sans-serif;max-width:780px;margin:30px auto;padding:0 20px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px 8px}footer{margin-top:24px;color:#777;font-size:12px;border-top:1px solid #eee;padding-top:8px}</style></head><body><h2>' + E(d.title) + '</h2>' + html + '<footer>燕丹学校 · 教学工作台 v23.0 协作文档 · 版本 v' + d.rev + ' · 导出于 ' + nowStr() + '</footer></body></html>');
    w.document.close(); setTimeout(function () { w.print(); }, 350);
  };

  /* 版本 */
  Actions['cd-ver-view'] = function (ds) {
    var d = cur(); if (!d) return;
    var v = (d.versions || []).filter(function (x) { return String(x.rev) === String(ds.rev); })[0];
    if (!v) return toast('找不到这一版');
    var tmp = document.createElement('div');
    if (d.type === 'sheet') tmp.innerHTML = '<table border="1" cellspacing="0" cellpadding="6">' + (v.body.rows || []).map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + E(c || '') + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
    else if (d.type === 'ppt') tmp.innerHTML = (v.body.slides || []).map(function (s, i) { return '<h4>第 ' + (i + 1) + ' 页 ' + E(s.title || '') + '</h4><p>' + E(s.notes || '').replace(/\n/g, '<br>') + '</p>'; }).join('');
    else if (d.type === 'md' || d.type === 'text') tmp.innerHTML = '<pre style="white-space:pre-wrap">' + E(v.body || '') + '</pre>';
    else tmp.innerHTML = v.body || '';
    openModal('<div class="modal-head"><h3>v' + v.rev + ' · ' + E(v.by || '') + ' · ' + ago(v.at) + '</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div style="max-height:60vh;overflow:auto;padding:4px 2px">' + tmp.innerHTML + '</div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">关闭</button></div>', true);
  };
  function toLines(d, body) {
    if (d.type === 'sheet') return (body.rows || []).map(function (r) { return r.join(' | '); });
    if (d.type === 'ppt') return (body.slides || []).map(function (s, i) { return '第' + (i + 1) + '页 ' + (s.title || '') + '：' + (s.notes || ''); });
    if (d.type === 'doc') { var tmp = document.createElement('div'); tmp.innerHTML = body || ''; return (tmp.innerText || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean); }
    return String(body || '').split(/\n/);
  }
  function lineDiff(a, b) {
    var n = a.length, m = b.length, dp = [];
    for (var i = 0; i <= n; i++) { dp[i] = []; for (var j = 0; j <= m; j++) dp[i][j] = 0; }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    var out = [], x = 0, y = 0;
    while (x < n && y < m) {
      if (a[x] === b[y]) { out.push(['same', a[x]]); x++; y++; }
      else if (dp[x + 1][y] >= dp[x][y + 1]) { out.push(['del', a[x]]); x++; }
      else { out.push(['add', b[y]]); y++; }
    }
    while (x < n) { out.push(['del', a[x]]); x++; }
    while (y < m) { out.push(['add', b[y]]); y++; }
    return out;
  }
  Actions['cd-ver-diff'] = function (ds) {
    var d = cur(); if (!d) return;
    var v = (d.versions || []).filter(function (x) { return String(x.rev) === String(ds.rev); })[0];
    if (!v) return toast('找不到这一版');
    var a = toLines(d, v.body), b = toLines(d, d.body);
    var res = lineDiff(a, b);
    var add = 0, del = 0;
    CD.diff = '<div style="margin-bottom:6px;font-family:inherit;font-size:12px;color:var(--mute)">v' + v.rev + ' → 当前 v' + d.rev + '：新增 ' + res.filter(function (r) { return r[0] === 'add'; }).length + ' 行，删除 ' + res.filter(function (r) { return r[0] === 'del'; }).length + ' 行</div>'
      + res.map(function (r) { return '<span class="' + r[0] + '">' + (r[0] === 'add' ? '+ ' : (r[0] === 'del' ? '− ' : '  ')) + E(r[1]) + '</span>'; }).join('');
    App.render();
  };
  Actions['cd-ver-restore'] = async function (ds) {
    var d = cur(); if (!d || !canEdit(d)) return;
    var v = (d.versions || []).filter(function (x) { return String(x.rev) === String(ds.rev); })[0];
    if (!v) return toast('找不到这一版');
    if (!confirm('恢复到 v' + v.rev + '？当前内容会先存成新版本，不会丢。')) return;
    d.body = JSON.parse(JSON.stringify(v.body));
    d.rev = (d.rev || 0) + 1; d.updatedTs = Date.now(); d.updatedBy = me().name;
    snapshot(d);
    await kvSet('v23', 'doc_' + d.id, JSON.parse(JSON.stringify(d)));
    CD.dirty = false; CD.diff = null;
    App.render(); toast('已恢复到 v' + v.rev + '（另存为 v' + d.rev + '）');
  };

  /* 评论 */
  Actions['cd-cmt-add'] = function () {
    var d = cur(); if (!d) return;
    if (!canComment(d)) return toast('当前身份不能评论');
    var q = (document.getElementById('cd-cmt-quote') || {}).value || '';
    var t = (document.getElementById('cd-cmt-text') || {}).value || '';
    if (!t.trim()) return toast('先写批注内容');
    d.comments = d.comments || [];
    d.comments.push({ id: uid('c'), by: me().name, at: Date.now(), text: t.trim(), quote: q.trim(), resolved: false });
    saveDoc(false).then(function () { App.render(); toast('批注已添加'); });
  };
  Actions['cd-cmt-resolve'] = function (ds) {
    var d = cur(); if (!d) return;
    (d.comments || []).forEach(function (c) { if (c.id === ds.id) c.resolved = !c.resolved; });
    saveDoc(false).then(function () { App.render(); });
  };
  Actions['cd-cmt-del'] = function (ds) {
    var d = cur(); if (!d) return;
    d.comments = (d.comments || []).filter(function (c) { return c.id !== ds.id; });
    saveDoc(false).then(function () { App.render(); });
  };

  /* 任务 */
  Actions['cd-task-add'] = function () {
    var d = cur(); if (!d) return;
    var t = (document.getElementById('cd-task-title') || {}).value || '';
    var w = (document.getElementById('cd-task-who') || {}).value || '';
    var due = (document.getElementById('cd-task-due') || {}).value || '';
    if (!t.trim()) return toast('先写任务内容');
    d.tasks = d.tasks || [];
    d.tasks.push({ id: uid('t'), title: t.trim(), assignee: w.trim(), due: due.trim(), done: false, by: me().name, at: Date.now() });
    saveDoc(false).then(function () { App.render(); toast('任务已添加'); });
  };
  Actions['cd-task-done'] = function (ds) {
    var d = cur(); if (!d) return;
    (d.tasks || []).forEach(function (t) { if (t.id === ds.id) t.done = !t.done; });
    saveDoc(false).then(function () { App.render(); });
  };
  Actions['cd-task-del'] = function (ds) {
    var d = cur(); if (!d) return;
    d.tasks = (d.tasks || []).filter(function (t) { return t.id !== ds.id; });
    saveDoc(false).then(function () { App.render(); });
  };

  /* 权限 */
  Actions['cd-perm-save'] = function () {
    var d = cur(); if (!d || !canManage(d)) return toast('只有创建者 / 管理员可改权限');
    d.perm = d.perm || {};
    d.perm.view = (document.getElementById('cd-p-view') || {}).value || 'all';
    d.perm.edit = (document.getElementById('cd-p-edit') || {}).value || 'teacher';
    d.perm.comment = (document.getElementById('cd-p-cmt') || {}).value || 'all';
    d.perm.download = !!(document.getElementById('cd-p-dl') || {}).checked;
    d.perm.print = !!(document.getElementById('cd-p-print') || {}).checked;
    d.group = ((document.getElementById('cd-p-group') || {}).value || '').trim();
    saveDoc(false).then(function () { App.render(); toast('权限已保存'); });
  };

  /* 表格 / 演示增行增列 */
  Actions['cd-sheet-row'] = function () {
    var d = cur(); if (!d || !canEdit(d)) return;
    d.body.rows = d.body.rows || [];
    var row = []; for (var i = 0; i < (d.body.cols || 6); i++) row.push('');
    d.body.rows.push(row); scheduleSave(); App.render();
  };
  Actions['cd-sheet-col'] = function () {
    var d = cur(); if (!d || !canEdit(d)) return;
    d.body.cols = (d.body.cols || 6) + 1;
    (d.body.rows || []).forEach(function (r) { r.push(''); });
    scheduleSave(); App.render();
  };
  Actions['cd-slide-add'] = function () {
    var d = cur(); if (!d || !canEdit(d)) return;
    d.body.slides = d.body.slides || [];
    d.body.slides.push({ title: '新的一页', notes: '' });
    scheduleSave(); App.render();
  };

  /* ---------- 输入监听：标题 / 富文本 / 表格 / 演示 / 纯文本 ---------- */
  document.addEventListener('input', function (e) {
    if (!CD.curId) return;
    var d = cur(); if (!d || !canEdit(d)) return;
    var el = e.target;
    if (!el || !el.id && !el.dataset) return;
    if (el.id === 'cd-title') { d.title = el.value; scheduleSave(); return; }
    if (el.id === 'cd-editor') { d.body = (d.type === 'md' || d.type === 'text') ? el.value : el.innerHTML; scheduleSave(); return; }
    if (el.dataset && el.dataset.cdCell) {
      var rc = el.dataset.cdCell.split(','), r = Number(rc[0]), c = Number(rc[1]);
      d.body.rows = d.body.rows || [];
      d.body.rows[r] = d.body.rows[r] || [];
      d.body.rows[r][c] = el.value; scheduleSave(); return;
    }
    if (el.dataset && el.dataset.cdSlide !== undefined) {
      var i = Number(el.dataset.cdSlide), f = el.dataset.field;
      d.body.slides = d.body.slides || [];
      d.body.slides[i] = d.body.slides[i] || { title: '', notes: '' };
      d.body.slides[i][f] = el.value; scheduleSave(); return;
    }
  });

  /* 光标位置（节流：只记录段落序号，用于在线显示） */
  document.addEventListener('selectionchange', function () {
    if (!CD.curId) return;
    var d = cur(); if (!d || d.type !== 'doc') return;
    var ed = document.getElementById('cd-editor');
    if (!ed) return;
    var sel = window.getSelection();
    if (!sel || !sel.anchorNode || !ed.contains(sel.anchorNode)) return;
    var node = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentNode;
    while (node && node.parentNode !== ed) node = node.parentNode;
    if (!node) return;
    var kids = Array.prototype.slice.call(ed.children);
    var idx = kids.indexOf(node);
    if (idx >= 0) CD.cursor = '第 ' + (idx + 1) + ' 段';
  });

  /* 离开页面前提示未保存（自动保存兜底） */
  window.addEventListener('beforeunload', function (e) {
    if (CD.curId && CD.dirty && canEdit(cur())) { saveDoc(false); }
  });

  /* 登录状态变化后重新读文档（权限可能变了） */
  if (window.Net && Net.applyBadge) {
    var _badge = Net.applyBadge.bind(Net);
    Net.applyBadge = function () { _badge(); try { CD.loaded = false; CD.docs = {}; } catch (e) {} };
  }

  window.COLLAB23 = { state: CD, tpls: TPLS, canEdit: canEdit, load: loadDocs };
})();
