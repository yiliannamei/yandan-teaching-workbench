/* ==========================================================
   views-attach.js · v26.0 附件管理后台（#/attachments）
   ----------------------------------------------------------
   六个标签页：附件台账 / 审核队列 / 分类管理 / 清理中心 / 策略配置 / 统计报表
   纯前端：数据全部走 /api/attachments* 接口，沿用樱雾·青瓷配色与无障碍规范。
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || typeof Views === 'undefined') return;

  /* 独立 HTML 转义：ui.js 的 esc 是顶层 const，并未挂到 window 上；
     旧版用 window.esc ? esc(...) : String(...) 时实际走了 String 分支，
     导致文件名里的引号截断 onerror 属性，触发 "Unexpected end of input" 崩溃并留下 XSS 口子。 */
  function E(s){
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function I(n, cls){ try { return window.icon ? icon(n, cls || '') : ''; } catch(e){ return ''; } }
  function T(m){ if(window.toast) toast(m); }
  /* 安全解析：空体 / 403 / 非 JSON 一律返回友好错误对象，绝不抛异常 */
  function safeJson(text, fallback){
    try {
      var v = JSON.parse(text || '');
      return (v && typeof v === 'object') ? v : (fallback || { ok: false, error: '服务器返回格式异常' });
    } catch(e){
      return fallback || { ok: false, error: '服务器返回为空或不是有效数据（可能无权限或请求被拦截）' };
    }
  }
  function api(path, opt){
    return Net.req(path, opt || {}).then(function(d){
      if(d && d.__status === 403) return { ok: false, error: '当前身份无权访问该附件资源（403）', __status: 403 };
      if(d && !d.ok && !d.error) d.error = '服务器返回为空或请求被拦截，请检查权限后重试';
      return d;
    });
  }

  /* v26.1 缩略图：服务端 /api/thumb 失败时回退原图（inline=1）。
     改用 data-fallback + 委托 error 监听，不生成内联 JS 属性，彻底杜绝空体 / 引号导致的语法崩溃。 */
  function withToken(u){
    var s = String(u || '');
    if(!s) return '';
    var tk = (window.Net && Net.token) || '';
    if(!tk || s.indexOf('t=') > -1) return s;
    return s + (s.indexOf('?') > -1 ? '&' : '?') + 't=' + encodeURIComponent(tk);
  }
  function thumbUrl(url, w, h){
    var u = String(url || '');
    if(!u) return '';
    var tk = (window.Net && Net.token) || '';
    return '/api/thumb?url=' + encodeURIComponent(u) + '&w=' + (w || 320) + '&h=' + (h || 240)
      + (tk ? '&t=' + encodeURIComponent(tk) : '');
  }
  function inlineUrl(url){
    var u = String(url || '');
    if(!u) return '';
    return withToken(u + (u.indexOf('?') > -1 ? '&' : '?') + 'inline=1');
  }
  function imgFallback(url){
    return ' data-fallback="' + E(inlineUrl(url)) + '"';
  }
  document.addEventListener('error', function(e){
    var img = e && e.target;
    if(!img || img.tagName !== 'IMG') return;
    var fb = img.getAttribute('data-fallback');
    if(!fb) return;
    img.removeAttribute('data-fallback');
    if(img.getAttribute('src') !== fb) img.src = fb;
  }, true);
  function isVideo(a){
    var name = String((a && a.name) || '');
    if(/\.(mp4|webm|mov|m4v|mkv|ogv)(\?|$)/i.test(name)) return true;
    return !!(a && a.kind === 'media' && !/\.(mp3|wav|m4a|ogg|aac|flac)(\?|$)/i.test(name));
  }
  function fmtSize(n){
    n = Number(n) || 0;
    if(n >= 1073741824) return (n/1073741824).toFixed(2)+' GB';
    if(n >= 1048576) return (n/1048576).toFixed(1)+' MB';
    if(n >= 1024) return Math.round(n/1024)+' KB';
    return n+' B';
  }
  function hero(kicker, title, sub, acts, side){
    return '<div class="idn-hero">'
      + '<div class="idn-hero-main"><div class="idn-kicker">'+E(kicker)+'</div>'
      + '<h1>'+E(title)+'</h1><p>'+E(sub)+'</p>'
      + (acts ? '<div class="idn-hero-acts">'+acts+'</div>' : '') + '</div>'
      + (side || '') + '</div>';
  }
  function emptyBox(ico, title, tip){
    return '<div class="empty">'+I(ico)+'<b>'+E(title)+'</b><span>'+E(tip)+'</span></div>';
  }

  var S = {
    tab: 'ledger', loaded: false, loading: false,
    page: 1, total: 0, items: [],
    q: '', status: '', kind: '', category: '', orphan: false,
    cfg: null, stats: null, cleanupPreview: null,
    admin: false, me: null, loadError: '', upload: { open: false, pct: 0, msg: '', busy: false }
  };

  function serverMode(){ return !!(window.Net && Net.mode === 'server'); }
  function isAdm(){
    var me = S.me || (window.Net && Net.me);
    return !!(me && (me.role === 'admin' || me.role === 'schooladmin'));
  }
  function isSuper(){ return !!(S.me && S.me.role === 'admin'); }

  function load(){
    if(!serverMode()){ S.loaded = true; return; }
    S.loading = true;
    try { if(window.Net && Net.me) S.me = Net.me; } catch(e){}
    Promise.all([
      api('attachments?page='+S.page
        + (S.q?'&q='+encodeURIComponent(S.q):'')
        + (S.status?'&status='+encodeURIComponent(S.status):'')
        + (S.kind?'&kind='+encodeURIComponent(S.kind):'')
        + (S.category?'&category='+encodeURIComponent(S.category):'')
        + (S.orphan?'&orphan=1':'')),
      api('attach/config'),
      api('attachments/stats').catch(function(){ return {ok:false}; })
    ]).then(function(r){
      S.loading = false; S.loaded = true;
      S.loadError = (r[0] && !r[0].ok) ? (r[0].error || '读取附件台账失败') : '';
      if(r[0] && r[0].ok){ S.items = r[0].items||[]; S.total = r[0].total||0; S.admin = !!r[0].admin; }
      if(r[1] && r[1].ok) S.cfg = r[1].config;
      if(r[2] && r[2].ok) S.stats = r[2].stats;
      try { if(window.Net && Net.me) S.me = Net.me; } catch(e){}
      if(window.App) App.render();
    }, function(){
      S.loading = false; S.loaded = true;
      S.loadError = '附件服务暂时不可用，请稍后刷新重试';
      if(window.App) App.render();
    });
  }
  function reload(){ S.loaded = false; if(window.App) App.render(); setTimeout(load, 0); }

  var TABS = [
    ['ledger',  '附件台账', 'folder'],
    ['audit',   '审核队列', 'check'],
    ['category','分类管理', 'tag'],
    ['cleanup', '清理中心', 'shield'],
    ['config',  '策略配置', 'gear'],
    ['stats',   '统计报表', 'chart']
  ];

  function tabBar(){
    var pend = 0;
    (S.items||[]).forEach(function(x){ if(x.status==='pending') pend++; });
    return '<div class="gov-tabs" role="tablist">' + TABS.map(function(t){
      var badge = t[0]==='audit' ? pend : '';
      return '<button type="button" role="tab" aria-selected="'+(S.tab===t[0])+'" '
        + 'class="gov-tab'+(S.tab===t[0]?' on':'')+'" data-act="att-tab" data-t="'+t[0]+'">'
        + I(t[2])+' '+E(t[1]) + (badge?'<i>'+badge+'</i>':'') + '</button>';
    }).join('') + '</div>';
  }

  var KIND_CN = { image:'图片', archive:'压缩包', office:'办公文档', media:'音视频', doc:'文档/文本', external:'外链', file:'文件' };
  var STAT_CN = { approved:'已通过', pending:'待审核', rejected:'已退回', taken_down:'已下架', deleted:'回收站' };

  function ledgerPanel(){
    var filters = '<div class="att-filters">'
      + '<input id="att-q" type="search" placeholder="搜文件名 / 图片识别文字" value="'+E(S.q)+'" aria-label="搜索附件">'
      + '<select id="att-status" aria-label="按状态筛选"><option value="">全部状态</option>'
      + Object.keys(STAT_CN).map(function(k){ return '<option value="'+k+'"'+(S.status===k?' selected':'')+'>'+STAT_CN[k]+'</option>'; }).join('')
      + '</select>'
      + '<select id="att-kind" aria-label="按类型筛选"><option value="">全部类型</option>'
      + Object.keys(KIND_CN).map(function(k){ return '<option value="'+k+'"'+(S.kind===k?' selected':'')+'>'+KIND_CN[k]+'</option>'; }).join('')
      + '</select>'
      + '<label class="att-chk"><input type="checkbox" id="att-orphan"'+(S.orphan?' checked':'')+'> 仅孤儿附件</label>'
      + '<button type="button" class="btn primary sm" data-act="att-filter">筛选</button>'
      + '</div>';
    if(S.loading) return filters + '<div class="card">'+emptyBox('loader','正在加载附件…','')+'</div>';
    if(!S.items.length) return filters + '<div class="card">'+emptyBox('folder','没有符合条件的附件','上传的附件会登记在这里，支持按类型、状态、分类筛选与检索。')+'</div>';
    var rows = S.items.map(function(a){
      var st = STAT_CN[a.status] || a.status;
      var links = (a.links||[]).map(function(l){ return E(l.target_type)+':'+E(String(l.target_id).slice(0,12)); }).join('、') || '—';
      var url = a.url ? String(a.url) : '';
      var preview;
      if(a.kind === 'image' && url){
        preview = '<a href="'+E(inlineUrl(url))+'" target="_blank" rel="noopener" title="打开原图">'
          + '<img src="'+E(thumbUrl(url, 320, 240))+'" alt="'+E(a.name)+'" class="att-thumb" loading="lazy"'+imgFallback(url)+'></a>';
      }else if(isVideo(a) && url){
        preview = '<a href="'+E(inlineUrl(url))+'" target="_blank" rel="noopener" class="att-cover" title="打开原视频">'
          + '<img src="'+E(thumbUrl(url, 320, 240))+'" alt="'+E(a.name)+' 视频封面" class="att-thumb" loading="lazy"'+imgFallback(url)+'>'
          + '<span class="att-play" aria-hidden="true"></span></a>';
      }else{
        preview = I(a.kind==='external'?'link':(a.kind==='media'?'volume':'doc'));
      }
      return '<div class="att-row" data-aid="'+E(a.id)+'">'
        + '<div class="att-preview">'+preview+'</div>'
        + '<div class="att-meta"><b>'+E(a.name)+'</b>'
        +   '<span>'+E(KIND_CN[a.kind]||a.kind)+' · '+fmtSize(a.size)+' · '+E(a.owner)+'</span>'
        +   '<span class="att-links">关联：'+links+'</span>'
        +   (a.reason ? '<span class="att-reason">'+E(a.reason)+'</span>' : '')
        + '</div>'
        + '<div class="att-actions">'
        +   '<span class="att-status s-'+E(a.status)+'">'+E(st)+'</span>'
        +   '<a class="btn sm ghost" href="'+E(withToken(a.url))+'" target="_blank" rel="noopener" title="下载">'+I('upload')+'</a>'
        +   '<button type="button" class="btn sm ghost" data-act="att-detail" data-id="'+E(a.id)+'">详情</button>'
        +   (isAdm() && a.status!=='approved' ? '<button type="button" class="btn sm primary" data-act="att-approve" data-id="'+E(a.id)+'">通过</button>' : '')
        +   (isAdm() ? '<button type="button" class="btn sm ghost" data-act="att-delete" data-id="'+E(a.id)+'">删除</button>' : '')
        + '</div></div>';
    }).join('');
    var pages = Math.ceil(S.total/50);
    var pager = pages>1 ? '<div class="att-pager">'
      + '<button type="button" class="btn sm" data-act="att-page" data-p="'+(S.page-1)+'"'+(S.page<=1?' disabled':'')+'>上一页</button>'
      + '<span>第 '+S.page+' / '+pages+' 页 · 共 '+S.total+' 个</span>'
      + '<button type="button" class="btn sm" data-act="att-page" data-p="'+(S.page+1)+'"'+(S.page>=pages?' disabled':'')+'>下一页</button>'
      + '</div>' : '';
    return filters + '<div class="att-list">' + rows + '</div>' + pager;
  }

  function auditPanel(){
    var pend = (S.items||[]).filter(function(a){ return a.status==='pending'; });
    if(!isAdm()) return '<div class="card">'+emptyBox('shield','需要管理员权限','附件审核仅超级管理员 / 学校管理员可执行。')+'</div>';
    if(!pend.length) return '<div class="card">'+emptyBox('check','暂无待审附件','办公文档 / 音视频与新提交的外链默认进入人工审核，通过 / 退回都会通知作者。')+'</div>';
    return '<div class="card att-note">'+I('check')+'<div><b>审核规则</b><span>图片 / 压缩包在「先发后审」策略下随帖自动放行；办公文档 / 音视频一律人工审核；外链卡片必须审核域名与描述。退回必须填写原因。</span></div></div>'
      + '<div class="att-list">' + pend.map(function(a){
        return '<div class="att-row" data-aid="'+E(a.id)+'">'
          + '<div class="att-preview">'+I(a.kind==='external'?'link':'doc')+'</div>'
          + '<div class="att-meta"><b>'+E(a.name)+'</b>'
          + '<span>'+E(KIND_CN[a.kind]||a.kind)+' · '+fmtSize(a.size)+' · 作者 '+E(a.owner)+'</span>'
          + (a.external_url?'<span class="att-links">'+E(a.external_url)+'</span>':'')
          + '</div>'
          + '<div class="att-actions">'
          + '<button type="button" class="btn sm primary" data-act="att-approve" data-id="'+E(a.id)+'">通过</button>'
          + '<button type="button" class="btn sm ghost" data-act="att-reject" data-id="'+E(a.id)+'">退回</button>'
          + '</div></div>';
      }).join('') + '</div>';
  }

  function categoryPanel(){
    var byCat = (S.stats && S.stats.byCategory) || {};
    var cats = Object.keys(byCat);
    if(!cats.length) cats = ['未分类','图片','压缩包','教学素材','通知附件','外链','其他'];
    return '<div class="card att-note">'+I('tag')+'<div><b>分类管理</b><span>附件按分类统计与检索。可在「附件台账」里点「详情」修改单个附件的分类。</span></div></div>'
      + '<div class="att-cats">' + cats.map(function(c){
        return '<div class="att-cat"><span class="att-cat-ic">'+I('folder')+'</span>'
          + '<b>'+E(c)+'</b><span>'+(byCat[c]||0)+' 个附件</span></div>';
      }).join('') + '</div>';
  }

  function cleanupPanel(){
    var cfg = S.cfg && S.cfg.cleanup;
    var pv = S.cleanupPreview;
    return '<div class="card att-note">'+I('shield')+'<div><b>定期清理</b><span>清理只处理无引用的孤儿附件、超过保留期的回收站与长期待审附件。执行前自动写清单快照，可从备份恢复。</span></div></div>'
      + '<div class="card att-cleanup">'
      + '<div class="att-field"><label>孤儿附件保留（天）</label><input id="cl-orphan" type="number" min="0" max="3650" value="'+((cfg&&cfg.orphan_days)||30)+'"></div>'
      + '<div class="att-field"><label>回收站保留（天）</label><input id="cl-deleted" type="number" min="0" max="3650" value="'+((cfg&&cfg.deleted_days)||7)+'"></div>'
      + '<div class="att-field"><label>待审附件保留（天）</label><input id="cl-pending" type="number" min="0" max="3650" value="'+((cfg&&cfg.pending_days)||90)+'"></div>'
      + '<div class="att-actions att-cleanup-btns">'
      +   '<button type="button" class="btn primary" data-act="att-clean-preview">扫描预览</button>'
      +   '<button type="button" class="btn ghost" data-act="att-clean-exec">执行清理（需二次确认）</button>'
      + '</div>'
      + (pv ? '<div class="att-preview-box"><b>扫描结果：'+pv.count+' 个附件可清理，预计释放 '+fmtSize(pv.freedBytes)+'</b>'
          + (pv.previewItems&&pv.previewItems.length?'<ul>'+pv.previewItems.map(function(x){return '<li>'+E(x.name)+' · '+fmtSize(x.size)+' · '+E(STAT_CN[x.status]||x.status)+'</li>';}).join('')+'</ul>':'')
          + '</div>' : '')
      + '</div>';
  }

  function configPanel(){
    var c = S.cfg || {};
    if(!isSuper()) return '<div class="card">'+emptyBox('gear','仅超级管理员可改策略','附件白名单、大小上限、每帖数量与清理策略由超级管理员统一配置。')+'</div>';
    var allow = (c.allow_ext||[]).join(', ');
    return '<div class="card att-config">'
      + '<div class="att-field"><label>单个附件上限（MB，硬顶 100）</label><input id="cfg-max" type="number" min="1" max="100" value="'+Math.round((c.max_size||104857600)/1048576)+'"></div>'
      + '<div class="att-field"><label>每帖附件数量</label><input id="cfg-count" type="number" min="1" max="20" value="'+(c.max_per_post||9)+'"></div>'
      + '<div class="att-field"><label>分片大小（MB）</label><input id="cfg-chunk" type="number" min="1" max="32" value="'+Math.round((c.chunk_size||4194304)/1048576)+'"></div>'
      + '<div class="att-field att-field-wide"><label>允许的扩展名（逗号分隔，不能有脚本 / 可执行文件）</label><textarea id="cfg-allow" rows="3">'+E(allow)+'</textarea></div>'
      + '<div class="att-field att-field-wide"><label>超限引导文案</label><textarea id="cfg-hint" rows="2">'+E(c.external_hint||'')+'</textarea></div>'
      + '<label class="att-chk"><input type="checkbox" id="cfg-manual"'+(c.office_media_manual!==false?' checked':'')+'> 办公文档 / 音视频一律人工审核</label>'
      + '<div class="att-actions"><button type="button" class="btn primary" data-act="att-cfg-save">保存策略</button></div>'
      + '</div>';
  }

  function statsPanel(){
    var s = S.stats;
    if(!s) return '<div class="card">'+emptyBox('chart','统计加载中或需要权限','统计报表仅管理员 / 领导可见。')+'</div>';
    var kv = function(obj){ return Object.keys(obj||{}).map(function(k){ return '<div class="att-stat"><b>'+(obj[k])+'</b><span>'+E(k)+'</span></div>'; }).join(''); };
    var recent = [];
    if(s.cleanupRuns && s.cleanupRuns.length){
      recent = s.cleanupRuns.slice(0,8).map(function(r){
        return '<div class="att-run">'+E(String(r.at||'').slice(0,19))+' · 清理 '+r.deleted+' 个 · 释放 '+fmtSize(r.freed_bytes)+' · '+E(r.operator)+'</div>';
      }).join('');
    }
    return '<div class="att-stats">'
      + '<div class="att-stat-cards">'
      +   '<div class="att-stat big"><b>'+s.total+'</b><span>附件总数</span></div>'
      +   '<div class="att-stat big"><b>'+fmtSize(s.totalBytes)+'</b><span>总占用</span></div>'
      +   '<div class="att-stat big"><b>'+s.orphanCount+'</b><span>孤儿附件</span></div>'
      +   '<div class="att-stat big"><b>'+s.externalCount+'</b><span>外链卡片</span></div>'
      + '</div>'
      + '<div class="card"><h3>类型分布</h3><div class="att-stat-grid">'+kv(s.byKind)+'</div></div>'
      + '<div class="card"><h3>状态分布</h3><div class="att-stat-grid">'+kv(s.byStatus)+'</div></div>'
      + '<div class="card"><h3>分类分布</h3><div class="att-stat-grid">'+kv(s.byCategory)+'</div></div>'
      + '<div class="card"><h3>去重节省</h3><div class="att-stat-grid"><div class="att-stat"><b>'+fmtSize(s.dedupSavedBytes)+'</b><span>重复引用节省空间</span></div></div></div>'
      + (recent?'<div class="card"><h3>最近清理</h3>'+recent+'</div>':'')
      + '</div>';
  }

  function detailModal(a){
    var links = (a.links||[]).map(function(l){ return '<li>'+E(l.target_type)+' / '+E(l.target_id)+'（位置 '+E(l.slot||0)+'）</li>'; }).join('') || '<li>暂无关联</li>';
    var ops = (a.ops||[]).map(function(o){ return '<li>'+E(String(o.at||'').slice(0,19))+' · '+E(o.op)+' · '+E(o.actor)+(o.reason?'：'+E(o.reason):'')+'</li>'; }).join('') || '<li>暂无操作记录</li>';
    var h = '<div class="modal-head"><h3>附件详情</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="att-detail"><p><b>文件名：</b>'+E(a.name)+'</p>'
      + '<p><b>类型：</b>'+E(KIND_CN[a.kind]||a.kind)+' · '+fmtSize(a.size)+'</p>'
      + '<p><b>上传者：</b>'+E(a.owner)+'（'+E(a.owner_role||'')+'）</p>'
      + '<p><b>状态：</b>'+E(STAT_CN[a.status]||a.status)+(a.reason?' · '+E(a.reason):'')+'</p>'
      + (a.sha256?'<p><b>SHA-256：</b><code>'+E(String(a.sha256).slice(0,24))+'…</code></p>':'')
      + (a.external_url?'<p><b>外链：</b><a href="'+E(a.external_url)+'" target="_blank" rel="noopener">'+E(a.external_url)+'</a></p>':'')
      + '<h4>关联内容</h4><ul>'+links+'</ul>'
      + '<h4>操作记录</h4><ul>'+ops+'</ul>'
      + '<div class="att-actions"><button type="button" class="btn primary" data-act="att-edit" data-id="'+E(a.id)+'">改名 / 分类</button></div>'
      + '</div>';
    if(window.openModal) openModal(h, true);
  }

  function promptReason(id, op){
    var tip = op==='reject' ? '退回原因（必填，会通知作者）' : '删除原因（可选）';
    var h = '<div class="modal-head"><h3>'+(op==='reject'?'退回附件':'删除附件')+'</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="dz-form"><label>'+tip+'</label><textarea id="att-reason" rows="4" maxlength="200"></textarea></div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>'
      + '<button class="btn primary" data-act="att-reason-ok" data-id="'+E(id)+'" data-op="'+op+'">确定</button></div>';
    if(window.openModal) openModal(h, true);
  }

  function canUpload(){
    if(!serverMode()) return false;
    if(!Net.can) return !!Net.me;
    return !!Net.can('attach');
  }
  function uploadCapMB(){
    return (window.Net && typeof Net.attachMB === 'function' && Net.attachMB()) || 100;
  }
  function uploadModal(){
    var cap = Math.min(100, uploadCapMB() || 100);
    var h = '<div class="modal-head"><h3>'+I('upload')+' 上传附件</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="att-upload-box">'
      + '<p class="dz-tip">附件直接进入全站附件台账：图片 / 压缩包自动放行，办公文档与音视频进入人工审核；单个文件上限 '+cap+'MB（硬顶 100MB），禁止脚本与可执行伪装文件。</p>'
      + '<label class="att-upload-drop" for="att-upload-file">'
      + '<input id="att-upload-file" type="file" aria-label="选择要上传的附件">'
      + '<span>'+I('cloud')+'</span><b>点击选择文件</b><small>支持拖拽文件到此处 · 走服务端鉴权与内容校验</small></label>'
      + '<div id="att-upload-prog" class="att-upload-prog" hidden><div class="att-upload-bar"><i id="att-upload-bar-fill"></i></div>'
      + '<span id="att-upload-pct">0%</span><small id="att-upload-msg">准备上传…</small></div>'
      + '</div>'
      + '<div class="modal-foot"><button class="btn" data-act="close-modal">取消</button>'
      + '<button class="btn primary" data-act="att-upload-go">'+I('upload')+' 开始上传</button></div>';
    if(window.openModal) openModal(h, true);
  }
  function runUpload(){
    var inp = document.getElementById('att-upload-file');
    var f = inp && inp.files && inp.files[0];
    if(!f){ T('请先选择要上传的文件'); return; }
    if(!canUpload()){ T('当前身份没有上传附件的权限'); return; }
    var cap = Math.min(100, uploadCapMB() || 100);
    if(f.size > cap * 1048576 || f.size > 100 * 1048576){
      T('「'+f.name+'」超过 '+cap+'MB 上限（硬顶 100MB），请压缩或拆分后再传'); return;
    }
    if(S.upload.busy) return;
    S.upload.busy = true;
    var box = document.getElementById('att-upload-prog');
    var fill = document.getElementById('att-upload-bar-fill');
    var pct = document.getElementById('att-upload-pct');
    var msg = document.getElementById('att-upload-msg');
    var btn = document.querySelector('[data-act="att-upload-go"]');
    if(box) box.hidden = false;
    if(btn) btn.disabled = true;
    if(msg) msg.textContent = '正在上传「'+f.name+'」…';
    Net.uploadXhr(f, function(p){
      var n = (p && p.pct) || 0;
      if(fill) fill.style.width = n + '%';
      if(pct) pct.textContent = n + '%';
      if(msg) msg.textContent = '正在上传「'+f.name+'」… '+n+'%';
    }).then(function(r){
      S.upload.busy = false;
      if(btn) btn.disabled = false;
      if(r && r.ok){
        var nm = r.name || f.name;
        var isMedia = /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|mp4|m4v|mov|webm|mkv)$/i.test(nm);
        var manual = !S.cfg || S.cfg.office_media_manual !== false;
        var fallbackPending = !isAdm() && isMedia && manual;
        var finish = function(pending){
          var tip;
          if(isMedia && pending){
            tip = '上传成功，已提交审核；管理员通过后将在音乐中心与影音资产同步展示';
            if(isAdm()) tip += ' · 可在「审核队列」通过';
          }else{
            tip = isAdm() ? '已发布：附件「'+nm+'」上传成功' : '附件「'+nm+'」上传成功';
          }
          if(msg) msg.textContent = tip;
          if(window.closeModal) closeModal();
          T(tip);
          S.tab = (isMedia && pending && isAdm()) ? 'audit' : 'ledger';
          S.page = 1; reload();
        };
        if(isMedia){
          /* 上传接口不返回审核状态，回查台账确认实际状态后再提示 */
          api('attachments?q=' + encodeURIComponent(nm)).then(function(d){
            var hit = (d && d.ok && Array.isArray(d.items))
              ? d.items.filter(function(x){ return x.name === nm; })[0] : null;
            finish(hit ? (hit.status === 'pending') : fallbackPending);
          }, function(){ finish(fallbackPending); });
        }else finish(false);
      }else{
        var err = (r && r.error) || '上传失败，请重试';
        if(msg) msg.textContent = err;
        T(err);
      }
    }, function(){
      S.upload.busy = false;
      if(btn) btn.disabled = false;
      if(msg) msg.textContent = '网络异常，上传失败';
      T('网络异常，上传失败');
    });
  }

  Views.attachments = function(){
    if(!serverMode()){
      return hero('ATTACHMENT CENTER · 附件中心','附件管理','附件管理需要服务器模式：启动 server.py 后可用。')
        + '<div class="card">'+emptyBox('folder','当前是浏览器本地演示模式','附件上传与后台管理需要服务端数据库支持。')+'</div>';
    }
    if(!S.loaded && !S.loading){ setTimeout(load, 0); }
    var acts = '<button type="button" class="btn primary" data-act="att-upload-open">' + I('upload') + ' 上传附件</button>';
    var body = S.tab==='ledger' ? ledgerPanel()
      : S.tab==='audit' ? auditPanel()
      : S.tab==='category' ? categoryPanel()
      : S.tab==='cleanup' ? cleanupPanel()
      : S.tab==='config' ? configPanel()
      : statsPanel();
    if(S.loadError) body = '<div class="card att-note">'+I('shield')+'<div><b>加载提示</b><span>'+E(S.loadError)+'</span></div></div>' + body;
    var side = '<div class="idn-hero-side gov-side">'
      + '<div class="gov-side-n"><b>'+(S.total||0)+'</b><span>附件总数</span></div>'
      + '<div class="gov-side-n"><b>'+(S.stats?fmtSize(S.stats.totalBytes):'—')+'</b><span>总占用</span></div>'
      + '<div class="gov-side-n"><b>'+((S.stats&&S.stats.orphanCount)||0)+'</b><span>孤儿附件</span></div>'
      + '</div>';
    return '<div class="idn-page att-page">'
      + hero('ATTACHMENT CENTER · 附件中心','附件管理','全站发帖 / 回帖附件的统一管理：上传、查看、下载、审核、分类、清理、统计，每一步都留痕。', acts, side)
      + tabBar()
      + '<div class="gov-body" role="tabpanel">'+body+'</div>'
      + '</div>';
  };

  /* ---------- 事件 ---------- */
  document.addEventListener('click', function(e){
    var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if(!el) return;
    var act = el.getAttribute('data-act');
    var id = el.getAttribute('data-id');
    if(act === 'att-upload-open'){
      if(!canUpload()){ T('当前身份没有上传附件的权限（学生 / 游客只读）'); return; }
      S.upload = { open: true, pct: 0, msg: '', busy: false };
      uploadModal();
    }
    else if(act === 'att-upload-go'){ runUpload(); }
    else if(act === 'att-tab'){ S.tab = el.getAttribute('data-t'); if(window.App) App.render(); }
    else if(act === 'att-filter'){
      S.q = (document.getElementById('att-q')||{}).value||'';
      S.status = (document.getElementById('att-status')||{}).value||'';
      S.kind = (document.getElementById('att-kind')||{}).value||'';
      S.orphan = !!(document.getElementById('att-orphan')||{}).checked;
      S.page = 1; reload();
    }
    else if(act === 'att-page'){ S.page = Math.max(1, parseInt(el.getAttribute('data-p'),10)||1); reload(); }
    else if(act === 'att-detail'){
      Net.req('attachments/'+encodeURIComponent(id)).then(function(r){
        if(r&&r.ok) detailModal(r.item); else T((r&&r.error)||'读取失败');
      });
    }
    else if(act === 'att-approve'){
      if(!window.confirm('确定通过附件「'+id+'」？')) return;
      Net.req('attachments/audit',{method:'POST',body:{id:id,op:'approve'}}).then(function(r){
        T(r&&r.ok?'已通过':'操作失败'); reload();
      });
    }
    else if(act === 'att-reject'){ promptReason(id,'reject'); }
    else if(act === 'att-delete'){ promptReason(id,'delete'); }
    else if(act === 'att-reason-ok'){
      var reason = (document.getElementById('att-reason')||{}).value||'';
      var op2 = el.getAttribute('data-op');
      if(op2==='reject' && !reason.trim()){ T('退回必须填写原因'); return; }
      var path2 = op2==='reject' ? 'attachments/audit' : 'attachments/'+encodeURIComponent(id)+'/delete';
      var body2 = op2==='reject' ? {id:id,op:'reject',reason:reason} : {reason:reason};
      Net.req(path2,{method:'POST',body:body2}).then(function(r){
        if(window.closeModal) closeModal();
        T(r&&r.ok?'操作成功':((r&&r.error)||'操作失败')); reload();
      });
    }
    else if(act === 'att-edit'){
      var name = window.prompt('新文件名：', '');
      if(name===null) return;
      var cat = window.prompt('分类（留空不变）：', '');
      var b = {};
      if(name.trim()) b.name = name.trim();
      if(cat && cat.trim()) b.category = cat.trim();
      if(!Object.keys(b).length) return;
      Net.req('attachments/'+encodeURIComponent(id),{method:'POST',body:b}).then(function(r){
        T(r&&r.ok?'已保存':((r&&r.error)||'保存失败'));
        if(window.closeModal) closeModal(); reload();
      });
    }
    else if(act === 'att-clean-preview'){
      var body3 = {
        orphan_days: parseInt((document.getElementById('cl-orphan')||{}).value,10)||30,
        deleted_days: parseInt((document.getElementById('cl-deleted')||{}).value,10)||7,
        pending_days: parseInt((document.getElementById('cl-pending')||{}).value,10)||90
      };
      Net.req('attachments/cleanup',{method:'POST',body:body3}).then(function(r){
        S.cleanupPreview = (r&&r.ok)?r:null;
        T(r&&r.ok?'扫描完成':'扫描失败'); if(window.App) App.render();
      });
    }
    else if(act === 'att-clean-exec'){
      if(!window.confirm('确定执行清理？将删除符合条件的附件文件，操作会写入清理清单快照。')) return;
      var body4 = {
        op:'execute',
        orphan_days: parseInt((document.getElementById('cl-orphan')||{}).value,10)||30,
        deleted_days: parseInt((document.getElementById('cl-deleted')||{}).value,10)||7,
        pending_days: parseInt((document.getElementById('cl-pending')||{}).value,10)||90
      };
      Net.req('attachments/cleanup',{method:'POST',body:body4}).then(function(r){
        S.cleanupPreview = null;
        T(r&&r.ok?('已清理 '+(r.count||0)+' 个附件'):((r&&r.error)||'清理失败')); reload();
      });
    }
    else if(act === 'att-cfg-save'){
      var allowStr = (document.getElementById('cfg-allow')||{}).value||'';
      var cfgBody = {
        max_size: (parseInt((document.getElementById('cfg-max')||{}).value,10)||100)*1048576,
        max_per_post: parseInt((document.getElementById('cfg-count')||{}).value,10)||9,
        chunk_size: (parseInt((document.getElementById('cfg-chunk')||{}).value,10)||4)*1048576,
        allow_ext: allowStr.split(/[,，]/).map(function(s){return s.trim().toLowerCase();}).filter(Boolean),
        external_hint: (document.getElementById('cfg-hint')||{}).value||'',
        office_media_manual: !!(document.getElementById('cfg-manual')||{}).checked
      };
      api('attach/config',{method:'POST',body:cfgBody}).then(function(r){
        T(r&&r.ok?'策略已保存':((r&&r.error)||'保存失败')); reload();
      });
    }
  });

  /* 拖拽文件到上传弹窗的选择区 */
  document.addEventListener('dragover', function(e){
    var drop = e.target && e.target.closest ? e.target.closest('.att-upload-drop') : null;
    if(drop){ e.preventDefault(); drop.classList.add('over'); }
  });
  document.addEventListener('dragleave', function(e){
    var drop = e.target && e.target.closest ? e.target.closest('.att-upload-drop') : null;
    if(drop) drop.classList.remove('over');
  });
  document.addEventListener('drop', function(e){
    var drop = e.target && e.target.closest ? e.target.closest('.att-upload-drop') : null;
    if(!drop) return;
    e.preventDefault(); drop.classList.remove('over');
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    var inp = document.getElementById('att-upload-file');
    if(f && inp){
      try{ inp.files = e.dataTransfer.files; }catch(err){}
      T('已选择「'+f.name+'」，点「开始上传」继续');
    }
  });

  window.ATT16 = { reload: reload, state: S };
})();
