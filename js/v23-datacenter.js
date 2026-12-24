/* ==========================================================
   js/v23-datacenter.js · v23.0 数据中台（#/datacenter）
   ----------------------------------------------------------
   把散落在各处的数据收成一张表：
     用户 / 帖子 / 评论 / 影音 / 文档 / 资源 / 论坛帖 / 校园五模块
   能力：
     · 统一检索：类型 / 时间 / 作者 / 栏目(zone·board) / 审核状态 / 关键词
     · 导出：CSV（Excel 可直接打开）/ JSON / Excel(.xls) / 打印 PDF
     · 统计：各类型数量、近 14 天活跃度、活跃作者 Top、存储占用估算
     · 体检：待审核数、重复标题、超大记录、悬空评论
     · 脱敏：一键隐藏手机号 / 身份证 / 长数字（导出与预览都生效）
   只读聚合：不修改任何业务数据；删除 / 审核仍走各业务页面。
   ========================================================== */
(function () {
  if (window.Views && Views.datacenter) return;

  function E(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function fmtTime(x) {
    if (!x) return '';
    if (typeof x === 'number') { var d = new Date(x); return d.toISOString().slice(0, 16).replace('T', ' '); }
    return String(x).replace('T', ' ').slice(0, 16);
  }
  function tsOf(x) {
    if (!x) return 0;
    if (typeof x === 'number') return x;
    var t = Date.parse(String(x).replace(' ', 'T'));
    return isNaN(t) ? 0 : t;
  }
  function sizeOf(v) { try { return JSON.stringify(v).length; } catch (e) { return 0; } }
  function serverMode() { return !!(window.Net && Net.mode === 'server'); }
  function isAdmin() { return !!(window.Net && Net.me && (Net.me.role === 'admin' || Net.isForumAdmin)); }

  var DC = {
    loaded: false, loading: false, records: [], err: '',
    f: { type: '', range: 'all', author: '', zone: '', status: '', q: '' },
    mask: false, tab: 'all', stats: null, audit: null, raw: null
  };
  window.DC = DC;

  function maskText(s) {
    s = String(s == null ? '' : s);
    if (!DC.mask) return s;
    return s.replace(/(?<!\d)(1[3-9]\d)\d{4}(\d{4})(?!\d)/g, '$1****$2')
      .replace(/(?<!\d)(\d{6})(\d{8})(\d{3}[\dXx])(?!\d)/g, '$1********$3')
      .replace(/(?<!\d)(\d{4})\d{8}(\d{4})(?!\d)/g, '$1********$2');
  }

  async function load() {
    if (DC.loading) return;
    DC.loading = true; DC.err = '';
    var recs = [], raw = {};
    try {
      if (serverMode() && window.Net && Net.req) {
        var reqs = [
          Net.req('kv?ns=social').catch(function () { return null; }),
          Net.req('kv?ns=multimedia').catch(function () { return null; }),
          Net.req('kv?ns=v23').catch(function () { return null; }),
          Net.req('kv?ns=v22').catch(function () { return null; }),
          Net.req('posts?limit=200&page=1&sort=new').catch(function () { return null; }),
          Net.req('share').catch(function () { return null; }),
          Net.req('v22').catch(function () { return null; })
        ];
        var res = await Promise.all(reqs);
        var social = (res[0] && res[0].ok && res[0].data) || {};
        var media = (res[1] && res[1].ok && res[1].data) || {};
        var docs = (res[2] && res[2].ok && res[2].data) || {};
        var v22kv = (res[3] && res[3].ok && res[3].data) || {};
        var forum = (res[4] && res[4].ok && (res[4].posts || res[4].items || res[4].rows)) || [];
        var share = (res[5] && res[5].ok && (res[5].items || [])) || [];
        var v22 = (res[6] && res[6].ok && res[6].data) || (res[6] && res[6].ok ? res[6] : {}) || {};
        raw = { social: social, media: media, docs: docs, v22kv: v22kv, forum: forum, share: share, v22: v22 };

        /* 社区帖子 */
        Object.keys(social).forEach(function (k) {
          var p = social[k];
          if (!p || typeof p !== 'object') return;
          if (k.indexOf('post_') === 0) {
            recs.push({ type: '帖子', id: p.id || k, title: p.title || '（无标题）', author: p.author || p.by || '', at: fmtTime(p.at || p.updated_at), ts: tsOf(p.at || p.updated_at), zone: p.zone || p.board || '', status: p.deleted ? '已删除' : (p.hidden || p.pending ? '待审核' : '正常'), text: [p.title, p.body, (p.tags || []).join(' ')].join(' '), size: sizeOf(p) });
          } else if (k.indexOf('cmt_') === 0 && Array.isArray(p)) {
            p.forEach(function (c, i) {
              recs.push({ type: '评论', id: c.id || (k + '#' + i), title: '回复：' + String(c.text || '').slice(0, 30), author: c.author || '', at: fmtTime(c.at), ts: tsOf(c.at), zone: k.replace('cmt_', ''), status: '正常', text: String(c.text || ''), size: sizeOf(c) });
            });
          }
        });
        /* 影音 */
        Object.keys(media).forEach(function (k) {
          var m = media[k];
          if (k.indexOf('item_') === 0 && m && typeof m === 'object') {
            recs.push({ type: '影音', id: m.id || k, title: m.title || '（无标题）', author: m.author || '', at: fmtTime(m.at), ts: tsOf(m.at), zone: m.kind || '影音', status: m.deleted ? '已删除' : '正常', text: [m.title, m.desc, (m.tags || []).join(' ')].join(' '), size: sizeOf(m) });
          } else if (k.indexOf('cmt_') === 0 && Array.isArray(m)) {
            m.forEach(function (c, i) {
              recs.push({ type: '评论', id: c.id || (k + '#' + i), title: '影音评论：' + String(c.text || '').slice(0, 26), author: c.author || '', at: fmtTime(c.at), ts: tsOf(c.at), zone: '影音', status: '正常', text: String(c.text || ''), size: sizeOf(c) });
            });
          }
        });
        /* 协作文档 */
        Object.keys(docs).forEach(function (k) {
          var d = docs[k];
          if (k.indexOf('doc_') === 0 && d && d.id) {
            recs.push({ type: '文档', id: d.id, title: d.title || '（无标题）', author: d.owner || '', at: fmtTime(d.updatedTs || d.at), ts: d.updatedTs || d.at || 0, zone: d.type || 'doc', status: (d.perm && d.perm.view === 'private') ? '仅自己' : '共享', text: [d.title, d.group || ''].join(' '), size: sizeOf(d) });
          }
        });
        /* 论坛帖（服务器表） */
        (Array.isArray(forum) ? forum : []).forEach(function (p) {
          recs.push({ type: '论坛帖', id: p.id, title: p.title || '（无标题）', author: p.author || '', at: fmtTime(p.created_at || p.at), ts: tsOf(p.created_at || p.at), zone: p.board || '', status: p.deleted ? '已删除' : '正常', text: [p.title, p.body].join(' '), size: sizeOf(p) });
        });
        /* 资源 */
        (Array.isArray(share) ? share : []).forEach(function (s) {
          recs.push({ type: '资源', id: s.id, title: s.title || '（无标题）', author: s.author || '', at: fmtTime(s.created_at), ts: tsOf(s.created_at), zone: s.kind || '资源', status: '正常', text: [s.title, s.desc, s.kind].join(' '), size: sizeOf(s) });
        });
        /* 校园五模块 */
        try {
          ['classrank', 'stuexpo', 'canteen', 'survey', 'copyright'].forEach(function (mod) {
            var arr = v22[mod] || (v22.data && v22.data[mod]) || (Array.isArray(v22) ? [] : []);
            if (Array.isArray(arr)) {
              arr.forEach(function (it, i) {
                if (!it || typeof it !== 'object') return;
                recs.push({ type: '校园', id: it.id || (mod + '#' + i), title: it.title || it.name || it.cls || (mod + ' 记录'), author: it.by || it.author || it.teacher || '', at: fmtTime(it.at || it.created_at || it.date), ts: tsOf(it.at || it.created_at || it.date), zone: mod, status: '正常', text: JSON.stringify(it).slice(0, 300), size: sizeOf(it) });
              });
            }
          });
        } catch (e) {}
      } else {
        /* 单机：从 localStorage 里读社区与文档 */
        try {
          var soc = JSON.parse(localStorage.getItem('twb_social_v1') || '{}');
          Object.keys(soc).forEach(function (k) { /* 仅展示数量，单机数据主要在 Store.db */ });
        } catch (e) {}
      }
    } catch (e) { DC.err = e.message; }
    DC.records = recs;
    DC.raw = raw;
    computeStats();
    DC.loaded = true; DC.loading = false;
    App.render();
  }

  function computeStats() {
    var byType = {}, byDay = {}, byAuthor = {};
    var now = Date.now(), days = [];
    for (var i = 13; i >= 0; i--) { var d = new Date(now - i * 86400000); days.push(d.toISOString().slice(5, 10)); byDay[d.toISOString().slice(5, 10)] = 0; }
    var pending = 0, dup = {}, dups = [], big = [], totalSize = 0;
    DC.records.forEach(function (r) {
      byType[r.type] = (byType[r.type] || 0) + 1;
      if (r.author) byAuthor[r.author] = (byAuthor[r.author] || 0) + 1;
      if (r.status === '待审核') pending++;
      totalSize += r.size || 0;
      if (r.ts) { var k = new Date(r.ts).toISOString().slice(5, 10); if (byDay[k] !== undefined) byDay[k]++; }
      var t = String(r.title || '').trim();
      if (t && t.length > 3) { dup[t] = (dup[t] || 0) + 1; if (dup[t] === 2) dups.push(t); }
      if ((r.size || 0) > 50000) big.push(r);
    });
    var topAuthors = Object.keys(byAuthor).map(function (k) { return [k, byAuthor[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8);
    var maxDay = Math.max.apply(null, days.map(function (d) { return byDay[d]; }).concat([1]));
    DC.stats = { total: DC.records.length, byType: byType, days: days, byDay: byDay, maxDay: maxDay, topAuthors: topAuthors, pending: pending, dups: dups.slice(0, 10), big: big.slice(0, 10), totalSize: totalSize };
  }

  function filtered() {
    var f = DC.f, now = Date.now();
    var lim = f.range === '7d' ? now - 7 * 86400000 : f.range === '30d' ? now - 30 * 86400000 : f.range === '90d' ? now - 90 * 86400000 : 0;
    return DC.records.filter(function (r) {
      if (DC.tab !== 'all' && r.type !== DC.tab) return false;
      if (f.type && r.type !== f.type) return false;
      if (lim && (!r.ts || r.ts < lim)) return false;
      if (f.author && String(r.author).indexOf(f.author) < 0) return false;
      if (f.zone && String(r.zone).indexOf(f.zone) < 0) return false;
      if (f.status && r.status !== f.status) return false;
      if (f.q) {
        var q = f.q.toLowerCase();
        if ((r.title + ' ' + r.text + ' ' + r.author).toLowerCase().indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  var TYPES = ['帖子', '评论', '影音', '文档', '论坛帖', '资源', '校园'];

  function statsHtml() {
    var s = DC.stats;
    if (!s) return '';
    return '<div class="dc-stats">'
      + '<div class="dc-stat"><b>' + s.total + '</b><span>统一记录总数</span><small>跨 7 类数据源实时聚合</small></div>'
      + '<div class="dc-stat"><b>' + (s.byType['帖子'] || 0) + '</b><span>社区帖子</span><small>含讨论区话题</small></div>'
      + '<div class="dc-stat"><b>' + ((s.byType['评论'] || 0)) + '</b><span>回帖 / 评论</span><small>社区 + 影音</small></div>'
      + '<div class="dc-stat"><b>' + (s.pending || 0) + '</b><span>待审核</span><small>' + (s.pending ? '请到审核与申诉处理' : '当前无积压') + '</small></div>'
      + '<div class="dc-stat"><b>' + (s.totalSize / 1024).toFixed(1) + ' KB</b><span>内容体量估算</span><small>JSON 序列化后大小</small></div>'
      + '</div>';
  }

  function activityHtml() {
    var s = DC.stats;
    var bars = s.days.map(function (d) {
      var v = s.byDay[d] || 0, h = Math.max(4, Math.round(v / s.maxDay * 54));
      return '<div title="' + d + '：' + v + ' 条" style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px">'
        + '<i style="display:block;width:100%;max-width:18px;height:' + h + 'px;border-radius:6px 6px 3px 3px;background:linear-gradient(180deg,var(--primary),var(--ai));opacity:' + (v ? .95 : .25) + '"></i>'
        + '<span style="font-size:9.5px;color:var(--mute)">' + d + '</span></div>';
    }).join('');
    var authors = s.topAuthors.map(function (a) {
      var w = Math.round(a[1] / s.topAuthors[0][1] * 100);
      return '<div class="dc-mini-row"><span style="width:72px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + E(a[0]) + '</span><span class="bar"><i style="width:' + w + '%"></i></span><b>' + a[1] + '</b></div>';
    }).join('');
    return '<div class="dc-grid2"><div class="card"><div class="card-h"><div class="card-t">近 14 天活跃度 <small>每天新增记录数</small></div></div>'
      + '<div style="display:flex;align-items:flex-end;gap:6px;height:84px">' + bars + '</div></div>'
      + '<div class="card"><div class="card-h"><div class="card-t">活跃作者 Top 8 <small>按记录数</small></div></div>'
      + '<div class="dc-mini">' + (authors || '<div class="v23-empty">暂无数据</div>') + '</div></div></div>';
  }

  function auditHtml() {
    var s = DC.stats, a = [];
    if (s.pending) a.push('<div class="cd-item"><b>待审核 ' + s.pending + ' 条</b><p>建议到「治理与开放 → 审核与申诉」逐条处理。</p></div>');
    if (s.dups.length) a.push('<div class="cd-item"><b>疑似重复标题 ' + s.dups.length + ' 组</b><p>' + s.dups.map(E).join('、') + '</p></div>');
    if (s.big.length) a.push('<div class="cd-item"><b>超大记录 ' + s.big.length + ' 条（>50KB）</b><p>' + s.big.map(function (r) { return E(r.type + '·' + r.title); }).join('、') + '</p></div>');
    if (!a.length) a.push('<div class="cd-item"><b>体检通过</b><p>未发现重复标题、超大记录或待审核积压。</p></div>');
    return '<div class="card"><div class="card-h"><div class="card-t">数据体检 <small>自动扫描</small></div></div><div class="cd-panel" style="padding:0">' + a.join('') + '</div></div>';
  }

  function tableHtml() {
    var rows = filtered();
    var head = '<tr><th>类型</th><th>标题</th><th>作者</th><th>时间</th><th>栏目 / 分类</th><th>状态</th><th>大小</th></tr>';
    var body = rows.slice(0, 300).map(function (r) {
      return '<tr><td><span class="dc-badge">' + E(r.type) + '</span></td>'
        + '<td>' + E(maskText(r.title)) + '</td><td>' + E(maskText(r.author)) + '</td>'
        + '<td style="white-space:nowrap">' + E(r.at) + '</td><td>' + E(r.zone || '—') + '</td>'
        + '<td><span class="dc-badge ' + (r.status === '正常' ? 'ok' : (r.status === '待审核' ? 'warn' : '')) + '">' + E(r.status) + '</span></td>'
        + '<td class="dc-mono">' + (r.size ? (r.size > 1024 ? (r.size / 1024).toFixed(1) + 'KB' : r.size + 'B') : '—') + '</td></tr>';
    }).join('');
    if (!rows.length) body = '<tr><td colspan="7"><div class="v23-empty">没有符合条件的记录</div></td></tr>';
    return '<div class="dc-table-wrap"><table class="dc-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>'
      + '<div class="dc-note" style="margin-top:6px">共 ' + rows.length + ' 条，表格最多显示前 300 条；导出包含全部筛选结果。' + (DC.mask ? ' <b>当前已开启脱敏预览。</b>' : '') + '</div>';
  }

  function exportRows() {
    return filtered().map(function (r) {
      return { 类型: r.type, 标题: maskText(r.title), 作者: maskText(r.author), 时间: r.at, 栏目: r.zone, 状态: r.status, 大小: r.size, 正文摘要: maskText(String(r.text || '').slice(0, 120)) };
    });
  }

  Views.datacenter = function () {
    if (!DC.loaded && !DC.loading) { load(); }
    if (DC.loading && !DC.loaded) {
      return '<div class="dc-hero"><div><h1>数据中台</h1><p>正在聚合各模块数据…</p></div></div><div class="card"><div class="v23-empty">读取中，请稍候…</div></div>';
    }
    if (!serverMode()) {
      return '<div class="dc-hero"><div><h1>数据中台 <span class="aw-badge-ai">v31.0 封闭论坛完善版</span></h1><p>需要连接校内服务器（server.py）才能聚合全校数据。</p></div></div>'
        + '<div class="card"><div class="empty"><b>当前是单机演示模式</b>请解压完整包后双击 start.bat，再打开本页。</div></div>';
    }
    var f = DC.f, s = DC.stats || { byType: {} };
    var chips = [['all', '全部', s.total]].concat(TYPES.map(function (t) { return [t, t, s.byType[t] || 0]; }));
    return '<div class="dc-hero"><div><h1>数据中台 <span class="aw-badge-ai">v31.0 封闭论坛完善版</span></h1>'
      + '<p>用户 / 帖子 / 评论 / 影音 / 文档 / 资源 / 校园五模块统一检索与导出；按时间、作者、栏目、审核状态、关键词筛选；支持 CSV / JSON / Excel / PDF 导出与脱敏。</p></div>'
      + '<div class="aw-actions"><button class="btn primary" data-act="dc-export" data-fmt="csv">导出 CSV</button>'
      + '<button class="btn" data-act="dc-export" data-fmt="xls">导出 Excel</button>'
      + '<button class="btn ghost" data-act="dc-export" data-fmt="json">导出 JSON</button>'
      + '<button class="btn ghost" data-act="dc-print">打印 / PDF</button>'
      + '<button class="btn ghost" data-act="dc-reload">刷新数据</button></div></div>'
      + statsHtml()
      + (window.aiDemoBarHtml ? window.aiDemoBarHtml() : '')
      + (window.aiUsageHtml ? '<div class="dc-ai-usage"><div class="aw-actions" style="margin-bottom:8px"><button class="btn ghost sm" data-act="route" data-route="leaderdesk">前往管理驾驶舱看 AI 使用与成效 →</button></div>' + window.aiUsageHtml() + '</div>' : '')
      + (DC.err ? '<div class="card" style="border-color:var(--danger)"><div class="v23-empty" style="color:var(--danger)">部分数据读取失败：' + E(DC.err) + '</div></div>' : '')
      + '<div class="card"><div class="dc-tabs">' + chips.map(function (c) {
        return '<button class="v23-chip' + (DC.tab === c[0] ? ' on' : '') + '" data-act="dc-tab" data-t="' + c[0] + '">' + c[1] + ' ' + (c[2] ? '<small style="opacity:.7">' + c[2] + '</small>' : '') + '</button>';
      }).join('') + '</div>'
      + '<div class="dc-filters">'
      + '<label>时间范围<select data-dc-f="range">' + [['all', '全部时间'], ['7d', '近 7 天'], ['30d', '近 30 天'], ['90d', '近 90 天']].map(function (o) { return '<option value="' + o[0] + '"' + (f.range === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
      + '<label>作者<select data-dc-f="author">' + [['', '全部作者']].concat((s.topAuthors || []).map(function (a) { return [a[0], a[0] + '（' + a[1] + '）']; })).map(function (o) { return '<option value="' + E(o[0]) + '"' + (f.author === o[0] ? ' selected' : '') + '>' + E(o[1]) + '</option>'; }).join('') + '</select></label>'
      + '<label>栏目 / 分类<input data-dc-f="zone" type="text" value="' + E(f.zone) + '" placeholder="如 edu / 影音 / doc"></label>'
      + '<label>审核状态<select data-dc-f="status">' + [['', '全部状态'], ['正常', '正常'], ['待审核', '待审核'], ['已删除', '已删除'], ['共享', '共享'], ['仅自己', '仅自己']].map(function (o) { return '<option value="' + o[0] + '"' + (f.status === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>'
      + '<label>关键词<input data-dc-f="q" type="text" value="' + E(f.q) + '" placeholder="标题 / 正文 / 作者"></label>'
      + '</div>'
      + '<div class="dc-bar"><button class="btn primary sm" data-act="dc-search">查询</button><button class="btn ghost sm" data-act="dc-reset">重置</button>'
      + '<label style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--ink2)"><input type="checkbox" data-act="dc-mask"' + (DC.mask ? ' checked' : '') + '> 脱敏预览（手机号 / 身份证 / 银行卡）</label>'
      + '<span class="dc-note">只读聚合，不改动业务数据；删除 / 审核请到对应页面。</span></div>'
      + tableHtml() + '</div>'
      + '<div style="margin-top:14px">' + activityHtml() + '</div>'
      + '<div style="margin-top:14px">' + auditHtml() + '</div>';
  };

  Actions['dc-reload'] = function () { DC.loaded = false; DC.loading = false; load(); };
  Actions['dc-tab'] = function (ds) { DC.tab = ds.t; App.render(); };
  Actions['dc-search'] = function () { App.render(); };
  Actions['dc-reset'] = function () { DC.f = { type: '', range: 'all', author: '', zone: '', status: '', q: '' }; DC.tab = 'all'; App.render(); };
  Actions['dc-mask'] = function (ds, el) { DC.mask = !!el.checked; App.render(); };
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.dcF) {
      DC.f[el.dataset.dcF] = el.value;
      App.render();
    }
  });
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.dcF && el.tagName === 'INPUT') {
      DC.f[el.dataset.dcF] = el.value;
      var tb = document.querySelector('.dc-table-wrap');
      if (tb) { var tmp = document.createElement('div'); tmp.innerHTML = tableHtml(); var nw = tmp.querySelector('.dc-table-wrap'); if (nw) tb.parentNode.replaceChild(nw, tb); }
    }
  });

  function download(name, mime, content) {
    var blob = new Blob([content], { type: mime });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }
  Actions['dc-export'] = function (ds) {
    var rows = exportRows();
    if (!rows.length) return toast('没有可导出的数据');
    var stamp = new Date().toISOString().slice(0, 10);
    if (ds.fmt === 'json') {
      download('燕丹学校-数据导出-' + stamp + '.json', 'application/json;charset=utf-8', JSON.stringify(rows, null, 2));
    } else if (ds.fmt === 'xls') {
      var th = Object.keys(rows[0]).map(function (k) { return '<th>' + E(k) + '</th>'; }).join('');
      var tr = rows.map(function (r) { return '<tr>' + Object.keys(r).map(function (k) { return '<td>' + E(r[k]) + '</td>'; }).join('') + '</tr>'; }).join('');
      download('燕丹学校-数据导出-' + stamp + '.xls', 'application/vnd.ms-excel;charset=utf-8', '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table border="1">' + '<tr>' + th + '</tr>' + tr + '</table></body></html>');
    } else {
      var keys = Object.keys(rows[0]);
      function cell(v) { v = String(v == null ? '' : v); return '"' + v.replace(/"/g, '""') + '"'; }
      var csv = '\ufeff' + keys.map(cell).join(',') + '\r\n' + rows.map(function (r) { return keys.map(function (k) { return cell(r[k]); }).join(','); }).join('\r\n');
      download('燕丹学校-数据导出-' + stamp + '.csv', 'text/csv;charset=utf-8', csv);
    }
    toast('已导出 ' + rows.length + ' 条' + (DC.mask ? '（已脱敏）' : ''));
  };
  Actions['dc-print'] = function () {
    var rows = filtered();
    if (!rows.length) return toast('没有可打印的数据');
    var w = window.open('', '_blank');
    if (!w) return toast('浏览器拦截了新窗口，请允许弹窗');
    var body = rows.slice(0, 500).map(function (r) {
      return '<tr><td>' + E(r.type) + '</td><td>' + E(maskText(r.title)) + '</td><td>' + E(maskText(r.author)) + '</td><td>' + E(r.at) + '</td><td>' + E(r.zone || '') + '</td><td>' + E(r.status) + '</td></tr>';
    }).join('');
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>数据导出 · 燕丹学校</title><style>body{font:13px/1.7 "Microsoft YaHei",sans-serif;margin:24px}h1{font-size:19px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:5px 7px;text-align:left;font-size:12px}footer{margin-top:14px;color:#666;font-size:11px}</style></head><body><h1>燕丹学校 · 数据中台导出</h1><p>筛选：类型 ' + E(DC.tab) + ' · 时间 ' + E(DC.f.range) + ' · 关键词 ' + E(DC.f.q || '无') + (DC.mask ? ' · 已脱敏' : '') + ' · 共 ' + rows.length + ' 条（打印前 500 条）</p><table><tr><th>类型</th><th>标题</th><th>作者</th><th>时间</th><th>栏目</th><th>状态</th></tr>' + body + '</table><footer>燕丹学校 · 教学工作台 v23.0 数据中台 · 导出于 ' + new Date().toLocaleString() + '</footer></body></html>');
    w.document.close(); setTimeout(function () { w.print(); }, 350);
  };

  window.DATACENTER23 = { state: DC, load: load, filtered: filtered };
})();
