/* ==========================================================
   js/forum-attach.js · v25.3 论坛附件中心（发帖 / 回帖通用）
   ----------------------------------------------------------
   能力：
     · 发帖、回帖都可带多个附件：图片 / 音频 / 视频 / 办公文档（doc/xls/ppt/pdf…）/ 压缩包 / 任意文件
     · 选择、拖拽、Ctrl+V 粘贴截图；图片自动 OCR（识别文字随附件保存、可检索）
     · 大文件自动分片上传（走 Net.uploadXhr，>3MB 自动分片，公网隧道也能传）
     · 详情页按类型渲染：图片画廊、音频播放器、视频播放器、文档卡片（打开 / 下载）
   ----------------------------------------------------------
   数据：attaches = [{ name, url, size, type, kind, ocrText?, ocrConf?, ocrAt? }]
     kind: image | audio | video | doc | file
   ========================================================== */
(function(){
  'use strict';

  var CHUNK_HINT = 4 * 1024 * 1024;   // v26.0：4MB/片，隧道 100MB 请求体上限内稳定传输
  var MAX_FILES = 9;
  var queues = { post: [], comment: [] };
  // v26.0：可扩展的附件 scope 注册表。默认 post/comment 保持原样，
  // 讨论区发帖用独立 scope 'dz'，避免与社区发帖队列串台。
  var SCOPES = {
    post:    { slotId: 'cm-f-slot', inputId: 'cm-f-file', bodyId: 'cm-f-body' },
    comment: { slotId: 'cm-c-slot', inputId: 'cm-c-file', bodyId: 'cm-c-input' }
  };
  function registerScope(name, cfg){
    if(!name || !cfg) return;
    SCOPES[name] = {
      slotId:  cfg.slotId  || ('fa-slot-' + name),
      inputId: cfg.inputId || ('fa-file-' + name),
      bodyId:  cfg.bodyId  || ''
    };
    if(!queues[name]) queues[name] = [];
  }

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ico(n, cls){
    if (typeof window.icon === 'function') { try { return window.icon(n, cls || ''); } catch (e) {} }
    return '';
  }
  function extOf(name){
    var m = /\.([a-z0-9]{1,8})$/i.exec(String(name || ''));
    return m ? m[1].toLowerCase() : '';
  }
  function kindOf(name, type){
    var ext = extOf(name), t = String(type || '');
    if (t === 'external' || ext === 'external') return 'external';
    if (/^image\//.test(t) || /^(png|jpe?g|gif|webp|bmp|svg|ico|heic|avif)$/.test(ext)) return 'image';
    if (/^audio\//.test(t) || /^(mp3|m4a|wav|flac|aac|ogg|oga|opus|wma)$/.test(ext)) return 'audio';
    if (/^video\//.test(t) || /^(mp4|webm|mov|m4v|mkv|avi|wmv|flv)$/.test(ext)) return 'video';
    if (/^(pdf|doc|docx|xls|xlsx|ppt|pptx|wps|et|dps|odt|ods|odp|rtf|txt|md|csv|tsv|zip|rar|7z|tar|gz)$/.test(ext)) return 'doc';
    return 'file';
  }
  function kindLabel(k){
    return { image: '图片', audio: '音频', video: '视频', doc: '文档', file: '文件', external: '外链' }[k] || '文件';
  }
  function kindIcon(k){
    return { image: 'image', audio: 'volume', video: 'video', doc: 'doc', file: 'folder', external: 'link' }[k] || 'doc';
  }
  function fmtSize(n){
    n = Number(n) || 0;
    if (n >= 1073741824) return (n / 1073741824).toFixed(2) + ' GB';
    if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
    if (n >= 1024) return Math.round(n / 1024) + ' KB';
    return n + ' B';
  }
  function isServer(){
    return !!(window.Net && Net.mode === 'server');
  }
  function toast(msg){
    if (typeof window.toast === 'function') window.toast(msg);
  }
  function slotId(scope){ return (SCOPES[scope] || SCOPES.post).slotId; }
  function inputId(scope){ return (SCOPES[scope] || SCOPES.post).inputId; }
  function bodyId(scope){ return (SCOPES[scope] || SCOPES.post).bodyId; }
  function nowIso(){ return new Date().toISOString(); }
  function uid(){ return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------------- 队列 ---------------- */
  function list(scope){ return queues[scope] || []; }

  function add(scope, files, opts){
    opts = opts || {};
    var q = queues[scope] || (queues[scope] = []);
    var arr = [];
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (!f) continue;
      if (q.length >= MAX_FILES) { toast('最多添加 ' + MAX_FILES + ' 个附件，多余的已忽略'); break; }
      var name = f.name || ('附件' + (q.length + 1));
      var kind = kindOf(name, f.type);
      // v26.0：前端预检——100MB 硬顶（客户端先行拦截，服务端仍二次校验）
      var capMB = (window.Net && typeof Net.attachMB === 'function' && Net.attachMB())
                  || 100;
      if (f.size > capMB * 1048576 || f.size > 100 * 1048576) {
        toast('「' + name + '」' + (f.size / 1048576).toFixed(1) + 'MB 超过 100MB 上限，'
              + '请压缩 / 拆分，或传网盘后贴链接');
        continue;
      }
      var item = {
        id: uid(), file: f, name: name, size: f.size || 0, type: f.type || '', kind: kind,
        status: 'ready', pct: 0, err: '', ocrText: '', ocrConf: 0, ocrState: ''
      };
      if (opts.ocrText != null && arr.length === 0 && files.length === 1) {
        item.ocrText = opts.ocrText || '';
        item.ocrConf = opts.ocrConf || 0;
        item.ocrState = item.ocrText ? 'done' : '';
      }
      q.push(item);
      arr.push(item);
      /* 图片自动 OCR（本地引擎，失败不影响上传） */
      if (kind === 'image' && !item.ocrText && window.XDOcr && XDOcr.supported && XDOcr.supported()) {
        runItemOcr(item);
      }
    }
    render(scope);
  }

  function runItemOcr(item){
    if (!item || item.kind !== 'image' || item.ocrState === 'busy' || item.ocrState === 'done') return;
    item.ocrState = 'busy';
    try {
      XDOcr.full(item.file, { name: item.name, skipAnalyze: true }).then(function(out){
        var t = (out && out.ocr && out.ocr.text) || '';
        item.ocrText = t;
        item.ocrConf = (out && out.ocr && out.ocr.conf) || 0;
        item.ocrState = t.trim() ? 'done' : 'empty';
        render(item._scope || currentScope(item));
      }, function(){
        item.ocrState = 'empty';
        render(item._scope || currentScope(item));
      });
    } catch (e) { item.ocrState = 'empty'; }
  }
  function currentScope(item){
    for (var sc in queues) {
      if (queues.hasOwnProperty(sc) && (queues[sc] || []).indexOf(item) >= 0) return sc;
    }
    return 'post';
  }

  function remove(scope, id){
    var q = queues[scope] || [];
    for (var i = 0; i < q.length; i++) {
      if (q[i].id === id) { q.splice(i, 1); break; }
    }
    render(scope);
  }
  function clear(scope){
    if (scope) { queues[scope] = []; render(scope); }
    else { queues.post = []; queues.comment = []; render('post'); render('comment'); }
  }

  /* ---------------- 渲染队列 ---------------- */
  function queueHtml(scope){
    var q = list(scope);
    if (!q.length) return '';
    return '<div class="fa-list" data-scope="' + scope + '">' + q.map(function(it){
      var st = it.status;
      var lab = st === 'up' ? ('上传中 ' + (it.pct || 0) + '%')
        : st === 'done' ? '已上传'
        : st === 'err' ? ('失败：' + (it.err || '请重试'))
        : it.ocrState === 'busy' ? '正在识别图中文字…'
        : (it.kind === 'image' && it.ocrText ? ('已识别图中文字 ' + it.ocrText.replace(/\s/g, '').length + ' 字') : '');
      return '<div class="fa-row' + (st === 'err' ? ' is-err' : '') + '" data-id="' + esc(it.id) + '">'
        + '<span class="fa-ico k-' + it.kind + '">' + ico(kindIcon(it.kind)) + '</span>'
        + '<div class="fa-meta">'
        +   '<div class="fa-name">' + esc(it.name) + '<span class="fa-tag k-' + it.kind + '">' + kindLabel(it.kind) + '</span></div>'
        +   '<div class="fa-sub">' + fmtSize(it.size) + (lab ? ' · ' + esc(lab) : '') + '</div>'
        +   (st === 'up' ? '<div class="fa-bar"><i style="width:' + (it.pct || 0) + '%"></i></div>' : '')
        + '</div>'
        + (it.ocrText && it.kind === 'image' ? '<button type="button" class="fa-btn" data-act="fa-ocr-insert" data-scope="' + scope + '" data-id="' + esc(it.id) + '" title="把识别出的文字插入正文">插入文字</button>' : '')
        + (st === 'up' ? '' : '<button type="button" class="fa-x" data-act="fa-remove" data-scope="' + scope + '" data-id="' + esc(it.id) + '" aria-label="移除 ' + esc(it.name) + '">×</button>')
        + '</div>';
    }).join('') + '</div>';
  }

  function render(scope){
    scope = scope || 'post';
    var slot = document.getElementById(slotId(scope));
    if (slot) slot.innerHTML = queueHtml(scope);
  }

  /* ---------------- 上传 ---------------- */
  function uploadAll(scope, onProgress){
    var q = (queues[scope] || []).filter(function(it){ return it.status !== 'err'; });
    if (!q.length) return Promise.resolve({ ok: true, attaches: [] });
    if (!isServer() || !window.Net || !Net.uploadXhr) {
      return Promise.resolve({ ok: false, error: '当前为单机演示模式，不支持上传附件（启动 server.py 后可用）' });
    }
    var out = [];
    var idx = 0;
    return new Promise(function(resolve){
      function step(){
        if (idx >= q.length) { resolve({ ok: true, attaches: out }); return; }
        var it = q[idx];
        if (it.status === 'done' && it.url) { out.push(it._att); idx += 1; step(); return; }
        it.status = 'up'; it.pct = 0; it.err = ''; render(scope);
        Net.uploadXhr(it.file, function(p){
          it.pct = p && p.pct != null ? p.pct : it.pct;
          render(scope);
        }).then(function(r){
          if (r && r.ok) {
            it.status = 'done'; it.pct = 100; it.url = r.url || ('/share_files/' + encodeURIComponent(r.name || it.name));
            var att = { name: r.name || it.name, url: it.url, size: r.size || it.size, type: it.type || '', kind: it.kind };
            if (it.ocrText && it.ocrText.trim()) { att.ocrText = it.ocrText; att.ocrConf = it.ocrConf || 0; att.ocrAt = nowIso(); }
            it._att = att;
            out.push(att);
            idx += 1;
            render(scope);
            step();
          } else {
            it.status = 'err'; it.err = (r && r.error) || '上传失败';
            render(scope);
            resolve({ ok: false, error: it.name + '：' + it.err, attaches: out });
          }
        }, function(){
          it.status = 'err'; it.err = '网络中断';
          render(scope);
          resolve({ ok: false, error: it.name + '：网络中断', attaches: out });
        });
      }
      step();
    });
  }

  /* ---------------- 展示（详情 / 评论） ---------------- */
  function normalize(listOrOne){
    var arr = [];
    if (Array.isArray(listOrOne)) arr = listOrOne.slice();
    else if (listOrOne && listOrOne.url) arr = [listOrOne];
    return arr.filter(function(a){ return a && a.url; }).map(function(a){
      var k = a.kind || kindOf(a.name || a.url, a.type || '');
      return { name: a.name || '附件', url: a.url, size: a.size || 0, type: a.type || '', kind: k,
               ocrText: a.ocrText || '', ocrConf: a.ocrConf || 0, desc: a.desc || '',
               status: a.status || '' };
    });
  }

  function imageBlock(a){
    var _ocr = String(a.ocrText || '').trim();
    var ocrHtml = _ocr ? '<details class="cm-ocr-detail"><summary>' + ico('scan') + '图片文字识别（' + _ocr.replace(/\s/g, '').length + ' 字）· 点击展开</summary>'
      + '<div class="tx fa-ocr-tx">' + esc(_ocr) + '</div></details>' : '';
    return '<figure class="fa-fig cm-figure">'
      + '<a href="' + esc(a.url) + '" target="_blank" rel="noopener" class="fa-img-link"><img class="cm-img cm-img-big" src="' + esc(a.url) + '" alt="' + esc(a.name) + '" loading="lazy"></a>'
      + '<figcaption>' + ico('image') + esc(a.name) + (a.size ? ' <i>' + fmtSize(a.size) + '</i>' : '') + (_ocr ? ' <span class="cm-badge-ocr">' + ico('scan') + '已识别图中文字</span>' : '') + '</figcaption>'
      + ocrHtml + '</figure>';
  }

  /* 附件播放 / 下载地址：播放器必须带 inline=1 + 令牌，服务端才返回
     audio/* 或 video/* 与 inline 处置；下载 / 不支持回退只带令牌，不触发内联播放。
     不直接复用 net.js 的 pvUrl：pvUrl 对 t 与 inline 分别基于原始 url 判断分隔符，
     同时追加时会拼出 "?t=xxx?inline=1"，导致 inline=1 被吞进 t 参数而不生效。
     这里按累计参数正确用 "&" 连接，语义与 pvUrl 一致且兼容其后续修复。 */
  function pvSafe(url, inline){
    var u = String(url || '');
    var q = [];
    if (window.Net && Net.token) q.push('t=' + encodeURIComponent(Net.token));
    if (inline) q.push('inline=1');
    return q.length ? u + (u.indexOf('?') > -1 ? '&' : '?') + q.join('&') : u;
  }

  function audioBlock(a){
    var play = esc(pvSafe(a.url, true)), dl = esc(pvSafe(a.url, false));
    return '<div class="fa-media fa-audio">'
      + '<div class="fa-media-h">' + ico('volume') + '<b>' + esc(a.name) + '</b><span>' + fmtSize(a.size) + '</span>'
      + '<a class="fa-dl" href="' + dl + '" download="' + esc(a.name) + '">' + ico('upload') + '下载</a></div>'
      + '<audio controls preload="metadata" src="' + play + '">你的浏览器不支持音频播放，<a href="' + dl + '" target="_blank">点此下载</a></audio>'
      + '</div>';
  }

  function videoBlock(a){
    var play = esc(pvSafe(a.url, true)), dl = esc(pvSafe(a.url, false));
    return '<div class="fa-media fa-video">'
      + '<div class="fa-media-h">' + ico('video') + '<b>' + esc(a.name) + '</b><span>' + fmtSize(a.size) + '</span>'
      + '<a class="fa-dl" href="' + dl + '" download="' + esc(a.name) + '">' + ico('upload') + '下载</a></div>'
      + '<video controls preload="metadata" playsinline src="' + play + '">你的浏览器不支持视频播放，<a href="' + dl + '" target="_blank">点此下载</a></video>'
      + '</div>';
  }

  function docBlock(a){
    var ext = extOf(a.name) || 'FILE';
    return '<a class="fa-doc" href="' + esc(a.url) + '" target="_blank" rel="noopener" download="' + esc(a.name) + '">'
      + '<span class="fa-doc-ico"><b>' + esc(ext.toUpperCase()) + '</b>' + ico('doc') + '</span>'
      + '<span class="fa-doc-meta"><b>' + esc(a.name) + '</b><span>' + fmtSize(a.size) + ' · 点击打开 / 下载</span></span>'
      + '<span class="fa-doc-go">' + ico('eye') + '查看</span></a>';
  }

  function externalBlock(a){
    var desc = String(a.desc || '').trim();
    var bad = a.status && a.status !== 'approved';
    return '<a class="fa-doc fa-external' + (bad ? ' is-pending' : '') + '" href="' + esc(a.url)
      + '" target="_blank" rel="noopener noreferrer">'
      + '<span class="fa-doc-ico"><b>LINK</b>' + ico('link') + '</span>'
      + '<span class="fa-doc-meta"><b>' + esc(a.name) + '</b><span>'
      + (bad ? '外链待审核' : (desc ? esc(desc.slice(0, 80)) : '外部托管链接 · 本平台不保证长期可用'))
      + '</span></span>'
      + '<span class="fa-doc-go">' + ico('link') + '打开</span></a>';
  }

  function renderAttaches(listOrOne, opts){
    opts = opts || {};
    var arr = normalize(listOrOne);
    if (!arr.length) return '';
    var imgs = arr.filter(function(a){ return a.kind === 'image'; });
    var medias = arr.filter(function(a){ return a.kind === 'audio' || a.kind === 'video'; });
    var links = arr.filter(function(a){ return a.kind === 'external'; });
    var docs = arr.filter(function(a){ return a.kind !== 'image' && a.kind !== 'audio' && a.kind !== 'video' && a.kind !== 'external'; });
    var h = '<div class="fa-atts' + (opts.compact ? ' is-compact' : '') + '" data-n="' + arr.length + '">';
    if (imgs.length) {
      h += '<div class="fa-gallery' + (imgs.length > 1 ? ' is-multi' : '') + '">' + imgs.map(imageBlock).join('') + '</div>';
    }
    if (medias.length) h += '<div class="fa-medias">' + medias.map(function(a){ return a.kind === 'audio' ? audioBlock(a) : videoBlock(a); }).join('') + '</div>';
    if (docs.length) h += '<div class="fa-docs">' + docs.map(docBlock).join('') + '</div>';
    if (links.length) h += '<div class="fa-docs">' + links.map(externalBlock).join('') + '</div>';
    h += '</div>';
    return h;
  }

  function kindsOf(post){
    var arr = normalize(post && (post.attaches || post.attach));
    var set = {};
    arr.forEach(function(a){ set[a.kind] = true; });
    return Object.keys(set);
  }
  function countOf(post){
    return normalize(post && (post.attaches || post.attach)).length;
  }
  /* 搜索用：附件名 + 图片识别文字 */
  function searchText(post){
    return normalize(post && (post.attaches || post.attach)).map(function(a){ return a.name + ' ' + (a.ocrText || ''); }).join(' ');
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('change', function(e){
    var t = e.target;
    if (!t || !t.files || !t.files.length) return;
    for (var sc in SCOPES) {
      if (SCOPES.hasOwnProperty(sc) && t.id === SCOPES[sc].inputId) {
        add(sc, Array.prototype.slice.call(t.files)); t.value = ''; return;
      }
    }
  });

  document.addEventListener('click', function(e){
    var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'fa-pick') {
      var sc = el.getAttribute('data-scope') || 'post';
      var inp = document.getElementById(inputId(sc));
      if (inp) inp.click();
    } else if (act === 'fa-remove') {
      remove(el.getAttribute('data-scope') || 'post', el.getAttribute('data-id'));
    } else if (act === 'fa-ocr-insert') {
      var scope = el.getAttribute('data-scope') || 'post';
      var id = el.getAttribute('data-id');
      var q = list(scope), it = null;
      for (var i = 0; i < q.length; i++) if (q[i].id === id) it = q[i];
      if (!it || !it.ocrText) return;
      var ta = document.getElementById(bodyId(scope));
      if (ta) {
        var cur = ta.value || '';
        ta.value = cur ? (cur.replace(/\s*$/, '\n') + '\n' + it.ocrText) : it.ocrText;
        try { ta.dispatchEvent(new Event('input', { bubbles: true })); } catch (err) {}
        toast('已把识别文字插入正文');
      }
    }
  });

  /* 当前弹窗里存在的附件 scope（v26.0：注册表遍历） */
  function activeScope(){
    for (var sc in SCOPES) {
      if (SCOPES.hasOwnProperty(sc) && document.getElementById(SCOPES[sc].slotId)) return sc;
    }
    return '';
  }

  /* 拖拽到发帖 / 回帖弹窗 */
  document.addEventListener('dragover', function(e){
    var t = e.target && e.target.closest ? e.target.closest('.modal') : null;
    if (t && activeScope()) e.preventDefault();
  });
  document.addEventListener('drop', function(e){
    var t = e.target && e.target.closest ? e.target.closest('.modal') : null;
    if (!t) return;
    var scope = activeScope();
    if (!scope) return;
    var fs = e.dataTransfer && e.dataTransfer.files;
    if (!fs || !fs.length) return;
    e.preventDefault();
    add(scope, Array.prototype.slice.call(fs));
  });

  /* 粘贴截图：弹窗打开时把剪贴板里的图片加入队列 */
  document.addEventListener('paste', function(e){
    var scope = activeScope();
    if (!scope) return;
    var items = (e.clipboardData && e.clipboardData.items) || [];
    var fs = [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && /^image\//.test(items[i].type)) {
        var f = items[i].getAsFile();
        if (f) fs.push(new File([f], '粘贴的图片-' + Date.now() + '.png', { type: f.type || 'image/png' }));
      }
    }
    if (!fs.length) return;
    e.preventDefault();
    add(scope, fs);
    toast('已添加粘贴的图片，发布时随帖上传');
  });

  window.FA = {
    add: add, list: list, remove: remove, clear: clear, render: render,
    uploadAll: uploadAll, renderAttaches: renderAttaches, normalize: normalize,
    kindsOf: kindsOf, countOf: countOf, searchText: searchText,
    kindOf: kindOf, fmtSize: fmtSize, registerScope: registerScope,
    activeScope: activeScope, slots: SCOPES
  };
})();
