/* ==========================================================
   views-office.js · v11.0 办公中心（Word / Excel / PPT 在线编辑）
   ----------------------------------------------------------
   面向老师的"轻办公"：不装软件，打开浏览器就能写文档、做表格、备课件。
     · 文档：所见即所得富文本（标题、字体样式、列表、引用、表格、链接），
             导出 .doc（Word 可直接打开）/ 打印 PDF / 导入 .docx（mammoth）
     · 表格：20×10 网格可增删行列，支持 SUM / AVERAGE / MAX / MIN / COUNT
             与四则运算公式；导出 .xls / CSV，导入 CSV / XLSX（SheetJS）
     · 演示：多页幻灯片、5 套淡雅主题、2 种版式、全屏放映与翻页动画，
             导出独立 HTML 课件或 .pptx（PptxGenJS）
   数据：KV 命名空间 office（doc_ / sheet_ / deck_）；未登录或单机时存本机。
   ========================================================== */
(function(){
  'use strict';
  if(typeof Views === 'undefined') return;
  window.Actions = window.Actions || {};

  var NS = 'office';
  var LS = 'twb_office_v11';
  var OF = {
    tab: 'doc', loaded: false, _loading: null,
    docs: {}, sheets: {}, decks: {},
    cur: { doc: '', sheet: '', deck: '' },
    slideIdx: 0, dirty: false, _timer: null, savedAt: 0,
    deck: { theme: 0 }
  };
  window.OF = OF;

  function isServer(){ return !!(window.Net && Net.mode === 'server'); }
  function canCloud(){ return isServer() && !!(window.Net && Net.me); }
  function myName(){ return canCloud() ? Net.me.name : ((window.Store && Store.db.settings && Store.db.settings.teacher) || '本机教师'); }
  function uid(p){ return (p || 'o') + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function nowIso(){ return new Date().toISOString(); }
  function esc2(s){ return esc(String(s == null ? '' : s)); }
  function ago(s){
    if(!s) return '';
    var d = Date.now() - new Date(s).getTime();
    if(isNaN(d)) return '';
    if(d < 60000) return '刚刚';
    if(d < 3600000) return Math.floor(d / 60000) + ' 分钟前';
    if(d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
    var dt = new Date(s);
    return (dt.getMonth() + 1) + ' 月 ' + dt.getDate() + ' 日';
  }

  /* ==========================================================
     数据层
     ========================================================== */
  function localRead(){
    try{
      var raw = JSON.parse(localStorage.getItem(LS) || '{}') || {};
      OF.docs = raw.docs || {}; OF.sheets = raw.sheets || {}; OF.decks = raw.decks || {};
    }catch(e){ OF.docs = {}; OF.sheets = {}; OF.decks = {}; }
  }
  function localWrite(){
    try{ localStorage.setItem(LS, JSON.stringify({ docs: OF.docs, sheets: OF.sheets, decks: OF.decks })); }catch(e){}
  }
  function applyData(data){
    OF.docs = {}; OF.sheets = {}; OF.decks = {};
    Object.keys(data || {}).forEach(function(k){
      var v = data[k];
      if(!v || typeof v !== 'object' || v.deleted) return;
      if(k.indexOf('doc_') === 0) OF.docs[k.slice(4)] = v;
      else if(k.indexOf('sheet_') === 0) OF.sheets[k.slice(6)] = v;
      else if(k.indexOf('deck_') === 0) OF.decks[k.slice(5)] = v;
    });
  }
  function load(){
    if(OF._loading) return OF._loading;
    OF._loading = (function(){
      var p;
      if(isServer()){
        p = Net.req('kv?ns=' + NS).then(function(d){
          if(d && d.ok && d.data) applyData(d.data);
          else localRead();
        }, function(){ localRead(); });
      }else{
        localRead();
        p = Promise.resolve();
      }
      return p.then(function(){
        /* 首次使用给一份示例，帮助老师秒懂能做什么 */
        if(!Object.keys(OF.docs).length && !Object.keys(OF.sheets).length && !Object.keys(OF.decks).length){
          seedSamples();
          localWrite();
        }
        OF.loaded = true; OF._loading = null;
      });
    })();
    return OF._loading;
  }
  function seedSamples(){
    var at = nowIso();
    OF.docs['d_seed_plan'] = {
      id: 'd_seed_plan', title: '《水的三态变化》教学设计（示例）', author: '工作台示例', at: at,
      html: '<h2>一、教学目标</h2><p>1. 知道水在自然界有固态、液态、气态三种状态，能举例说明。</p><p>2. 通过观察与实验，描述水在温度变化时状态之间的相互转化。</p><h2>二、教学重难点</h2><p><strong>重点：</strong>水的三态变化及吸热、放热关系。<strong>难点：</strong>用分子间隙解释状态变化。</p><h2>三、教学过程</h2><ul><li>情境导入：出示冰、水、水蒸气的图片，提问“它们是同一种物质吗？”</li><li>探究活动：加热冰块，记录温度与状态变化。</li><li>小组交流：画出水的三态循环图。</li></ul><h2>四、板书设计</h2><p>水 → 冰（放热）　水 → 水蒸气（吸热）</p><h2>五、作业设计</h2><p>观察家中一顿饭里水的三种状态，用几句话记录下来。</p>'
    };
    OF.sheets['s_seed_score'] = {
      id: 's_seed_score', title: '班级成绩统计（示例）', author: '工作台示例', at: at,
      data: [
        ['姓名', '语文', '数学', '英语', '总分', '平均分'],
        ['张小明', '92', '95', '88', '=SUM(B2:D2)', '=AVERAGE(B2:D2)'],
        ['李小红', '86', '91', '93', '=SUM(B3:D3)', '=AVERAGE(B3:D3)'],
        ['王小龙', '78', '84', '80', '=SUM(B4:D4)', '=AVERAGE(B4:D4)'],
        ['班级平均', '=AVERAGE(B2:B4)', '=AVERAGE(C2:C4)', '=AVERAGE(D2:D4)', '=AVERAGE(E2:E4)', '=AVERAGE(F2:F4)']
      ]
    };
    OF.decks['k_seed_lesson'] = {
      id: 'k_seed_lesson', title: '水的三态变化 · 课堂演示（示例）', author: '工作台示例', at: at,
      slides: [
        { title: '水的三态变化', body: '小学科学 · 三年级\n观察 · 实验 · 归纳', layout: 'title', theme: 0 },
        { title: '今天我们要解决三个问题', body: '水有哪三种状态？\n状态变化时温度发生了什么变化？\n生活中哪些现象能说明水的三态变化？', layout: 'bullets', theme: 0 },
        { title: '实验：加热冰块', body: '观察温度计读数\n记录冰 → 水 → 水蒸气的时刻\n思考：这个过程需要吸热还是放热？', layout: 'bullets', theme: 1 },
        { title: '小结', body: '固态（冰）⇄ 液态（水）⇄ 气态（水蒸气）\n吸热与放热让状态发生变化\n水在自然界循环，总量基本不变', layout: 'bullets', theme: 2 }
      ]
    };
  }
  function persist(kind, item){
    item.at = nowIso();
    item.author = myName();
    var store = kind === 'doc' ? OF.docs : kind === 'sheet' ? OF.sheets : OF.decks;
    store[item.id] = item;
    if(canCloud()){
      return Net.req('kv', { method: 'POST', body: { ns: NS, k: kind + '_' + item.id, v: item } }).then(function(r){
        if(!r || !r.ok) throw new Error((r && r.error) || '云端保存失败');
        localWrite();
        return true;
      });
    }
    localWrite();
    return Promise.resolve(true);
  }

  /* ==========================================================
     公用：取当前项、状态条
     ========================================================== */
  function itemsOf(kind){
    var store = kind === 'doc' ? OF.docs : kind === 'sheet' ? OF.sheets : OF.decks;
    return Object.keys(store).map(function(id){ return store[id]; }).filter(function(x){ return x && !x.deleted; })
      .sort(function(a, b){ return String(b.at || '').localeCompare(String(a.at || '')); });
  }
  function curOf(kind){
    var store = kind === 'doc' ? OF.docs : kind === 'sheet' ? OF.sheets : OF.decks;
    var x = store[OF.cur[kind]];
    return (x && !x.deleted) ? x : null;
  }
  function setState(txt, cls){
    var el = document.getElementById('of-state');
    if(el){ el.textContent = txt; el.className = 'of-state ' + (cls || ''); }
  }
  function markDirty(){
    OF.dirty = true;
    setState('有修改未保存…', 'dirty');
    clearTimeout(OF._timer);
    OF._timer = setTimeout(function(){ ofSave(true); }, 2600);
  }
  /* 把 DOM 里的内容收集回当前 item（不落库） */
  function collect(){
    var kind = OF.tab;
    if(kind === 'doc'){
      var it = curOf('doc'); if(!it) return null;
      var t = document.getElementById('of-doc-title'); if(t) it.title = t.value.trim() || '未命名文档';
      var ed = document.getElementById('of-doc'); if(ed) it.html = ed.innerHTML;
      return it;
    }
    if(kind === 'sheet'){
      var sh = curOf('sheet'); if(!sh) return null;
      var st = document.getElementById('of-sheet-title'); if(st) sh.title = st.value.trim() || '未命名表格';
      return sh;
    }
    var dk = curOf('deck'); if(!dk) return null;
    var dt = document.getElementById('of-deck-title'); if(dt) dk.title = dt.value.trim() || '未命名演示';
    return dk;
  }
  function ofSave(silent){
    var kind = OF.tab;
    var it = collect();
    if(!it){ return Promise.resolve(); }
    clearTimeout(OF._timer);
    return persist(kind, it).then(function(){
      OF.dirty = false;
      var d = new Date();
      var hh = (d.getHours() < 10 ? '0' : '') + d.getHours();
      var mm = (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
      setState(canCloud() ? ('已保存到云端 · ' + hh + ':' + mm) : ('已保存到本机 · ' + hh + ':' + mm), 'ok');
      if(!silent) toast(canCloud() ? '已保存到云端，换台电脑也能打开' : '已保存到本机浏览器');
    }, function(e){
      setState('保存失败：' + (e.message || '网络错误'), 'err');
      if(!silent) toast(e.message || '保存失败');
    });
  }

  /* ==========================================================
     页面框架
     ========================================================== */
  var TABS = [
    { k: 'doc',   name: '文档 Word',   icon: 'doc',   desc: '教案、通知、计划与总结' },
    { k: 'sheet', name: '表格 Excel',  icon: 'chart', desc: '成绩、台账、统计与公式' },
    { k: 'deck',  name: '演示 PPT',    icon: 'video', desc: '课件、汇报与课堂展示' }
  ];

  Views.office = function(){
    if(!OF.loaded){
      load().then(function(){ if(App.route === 'office') App.render(); });
      return '<div class="page-head"><div><h1 class="page-title">办公中心</h1><div class="page-sub">正在打开你的文档、表格与演示…</div></div></div><div class="cm-skel"><div class="cm-skel-hero"></div></div>';
    }
    /* 默认选中最近一项 */
    ['doc', 'sheet', 'deck'].forEach(function(k){
      var arr = itemsOf(k);
      if(!OF.cur[k] && arr.length) OF.cur[k] = arr[0].id;
      if(OF.cur[k] && !curOf(k)) OF.cur[k] = arr.length ? arr[0].id : '';
    });
    var tab = OF.tab;
    var counts = { doc: itemsOf('doc').length, sheet: itemsOf('sheet').length, deck: itemsOf('deck').length };
    var head = '<div class="page-head">'
      + '<div><h1 class="page-title">办公中心</h1><div class="page-sub">Word · Excel · PPT 在线编辑：不用装软件，写完直接导出 .doc / .xls / .pptx，也可以在这里备好教案与课件</div></div>'
      + '<div class="head-acts"><span class="of-cloud ' + (canCloud() ? 'on' : '') + '">' + (canCloud() ? '● 云端同步（' + esc(myName()) + '）' : '● 本机保存') + '</span>'
      + '<button type="button" class="btn sm ghost" data-act="of-help">使用说明</button></div></div>';
    var hero = '<div class="of-hero">'
      + TABS.map(function(t){
          return '<button type="button" class="of-tab' + (tab === t.k ? ' on' : '') + '" data-act="of-tab" data-k="' + t.k + '">'
            + '<span class="of-tab-ico">' + (window.icon ? icon(t.icon) : '') + '</span>'
            + '<span class="of-tab-b"><b>' + t.name + '</b><small>' + t.desc + '</small></span>'
            + '<i class="of-tab-n">' + counts[t.k] + '</i></button>';
        }).join('')
      + '</div>';
    var items = itemsOf(tab);
    var side = '<aside class="of-side"><div class="of-side-head"><b>' + (TABS.filter(function(t){ return t.k === tab; })[0].name) + '</b>'
      + '<button type="button" class="btn sm primary" data-act="of-new" data-k="' + tab + '">' + (window.icon ? icon('plus') : '') + '新建</button></div>'
      + '<div class="of-items">'
      + (items.length ? items.map(function(it){
          return '<div class="of-item' + (OF.cur[tab] === it.id ? ' on' : '') + '">'
            + '<button type="button" class="of-item-b" data-act="of-open" data-k="' + tab + '" data-id="' + esc(it.id) + '">'
            + '<b>' + esc(it.title || '未命名') + '</b><span>' + ago(it.at) + ' · ' + esc(it.author || '') + '</span></button>'
            + '<button type="button" class="of-item-x" data-act="of-del" data-k="' + tab + '" data-id="' + esc(it.id) + '" title="删除" aria-label="删除">×</button>'
            + '</div>';
        }).join('') : '<div class="of-empty-list"><b>还没有内容</b><span>点「新建」开始，或使用模板</span></div>')
      + '</div></aside>';
    var main = '<section class="of-main">' + editorHtml(tab) + '</section>';
    return head + hero + '<div class="of-app">' + side + main + '</div>';
  };

  function editorHtml(kind){
    if(kind === 'doc') return docEditorHtml();
    if(kind === 'sheet') return sheetEditorHtml();
    return deckEditorHtml();
  }

  /* ==========================================================
     一、文档
     ========================================================== */
  var DOC_TPL = {
    plan: {
      title: '教学设计（新）',
      html: '<h2>一、教学目标</h2><p>1. </p><p>2. </p><h2>二、教学重难点</h2><p><strong>重点：</strong>　　<strong>难点：</strong>　　</p><h2>三、教学准备</h2><p></p><h2>四、教学过程</h2><ul><li>情境导入</li><li>探究活动</li><li>交流展示</li><li>总结提升</li></ul><h2>五、板书设计</h2><p></p><h2>六、作业设计</h2><p></p><h2>七、教学反思</h2><p></p>'
    },
    meeting: {
      title: '教研会议记录（新）',
      html: '<h2>会议基本信息</h2><p><strong>时间：</strong>　　<strong>地点：</strong>　　<strong>主持：</strong>　　<strong>记录：</strong></p><p><strong>参会人员：</strong></p><h2>一、会议议题</h2><p></p><h2>二、讨论要点</h2><ul><li></li><li></li></ul><h2>三、决议事项</h2><p></p><h2>四、待办分工</h2><p>负责人：　　完成时间：</p>'
    },
    study: {
      title: '学习计划（新）',
      html: '<h2>我的目标</h2><p></p><h2>每周安排</h2><ul><li>周一：</li><li>周二：</li><li>周三：</li><li>周四：</li><li>周五：</li></ul><h2>打卡记录</h2><p>第 1 周：　　第 2 周：　　第 3 周：</p>'
    }
  };
  function docEditorHtml(){
    var doc = curOf('doc');
    if(!doc){
      return '<div class="of-empty"><div class="of-empty-ico">' + (window.icon ? icon('doc') : '') + '</div>'
        + '<b>开始写一份文档</b><span>可以从空白开始，也可以套用下面的模板：</span>'
        + '<div class="of-tpls">'
        + '<button type="button" class="of-tpl" data-act="of-new" data-k="doc" data-tpl="blank"><b>空白文档</b><span>自由书写</span></button>'
        + '<button type="button" class="of-tpl" data-act="of-new" data-k="doc" data-tpl="plan"><b>教学设计</b><span>目标 · 过程 · 板书 · 反思</span></button>'
        + '<button type="button" class="of-tpl" data-act="of-new" data-k="doc" data-tpl="meeting"><b>教研会议记录</b><span>议题 · 要点 · 决议 · 分工</span></button>'
        + '<button type="button" class="of-tpl" data-act="of-new" data-k="doc" data-tpl="study"><b>学习计划</b><span>目标 · 周安排 · 打卡</span></button>'
        + '</div></div>';
    }
    var words = String(doc.html || '').replace(/<[^>]+>/g, '').replace(/\s+/g, '').length;
    return '<div class="of-doc-wrap">'
      + '<div class="of-topbar">'
      +   '<input id="of-doc-title" class="of-title" value="' + esc2(doc.title || '') + '" placeholder="文档标题" maxlength="60" aria-label="文档标题">'
      +   '<div class="of-topbar-r"><span id="of-state" class="of-state ok">' + (doc.at ? '上次保存 ' + ago(doc.at) : '新文档') + '</span>'
      +     '<button type="button" class="btn sm ghost" data-act="of-print">打印 / PDF</button>'
      +     '<button type="button" class="btn sm ghost" data-act="of-import">导入 Word / 文本</button>'
      +     '<button type="button" class="btn sm ghost" data-act="of-export-doc">导出 .doc</button>'
      +     '<button type="button" class="btn sm primary" data-act="of-save">保存</button>'
      +   '</div>'
      + '</div>'
      + '<div class="of-toolbar" role="toolbar" aria-label="格式工具栏">'
      +   '<button type="button" class="of-tb" data-act="of-cmd" data-cmd="undo" title="撤销">↶</button>'
      +   '<button type="button" class="of-tb" data-act="of-cmd" data-cmd="redo" title="重做">↷</button>'
      +   '<span class="of-tb-sep"></span>'
      +   '<button type="button" class="of-tb" data-act="of-cmd" data-cmd="bold" title="加粗"><b>B</b></button>'
      +   '<button type="button" class="of-tb" data-act="of-cmd" data-cmd="italic" title="斜体"><i>I</i></button>'
      +   '<button type="button" class="of-tb" data-act="of-cmd" data-cmd="underline" title="下划线"><u>U</u></button>'
      +   '<button type="button" class="of-tb" data-act="of-cmd" data-cmd="strikeThrough" title="删除线"><s>S</s></button>'
      +   '<span class="of-tb-sep"></span>'
      +   '<select id="of-block" class="of-block" aria-label="段落样式">'
      +     '<option value="p">正文</option><option value="h2">一级标题</option><option value="h3">二级标题</option><option value="blockquote">引用</option>'
      +   '</select>'
      +   '<button type="button" class="of-tb" data-act="of-cmd" data-cmd="insertUnorderedList" title="无序列表">• 列表</button>'
      +   '<button type="button" class="of-tb" data-act="of-cmd" data-cmd="insertOrderedList" title="有序列表">1. 列表</button>'
      +   '<span class="of-tb-sep"></span>'
      +   '<button type="button" class="of-tb" data-act="of-cmd" data-cmd="justifyLeft" title="左对齐">左</button>'
      +   '<button type="button" class="of-tb" data-act="of-cmd" data-cmd="justifyCenter" title="居中">中</button>'
      +   '<button type="button" class="of-tb" data-act="of-cmd" data-cmd="justifyRight" title="右对齐">右</button>'
      +   '<span class="of-tb-sep"></span>'
      +   '<button type="button" class="of-tb" data-act="of-link" title="插入链接">链接</button>'
      +   '<button type="button" class="of-tb" data-act="of-table" title="插入表格">表格</button>'
      +   '<button type="button" class="of-tb" data-act="of-cmd" data-cmd="removeFormat" title="清除格式">清除格式</button>'
      + '</div>'
      + '<div id="of-doc" class="of-doc" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="文档正文">' + (doc.html || '<p><br></p>') + '</div>'
      + '<div class="of-status">字数约 <b id="of-words">' + words + '</b> · 每 2.6 秒自动保存 · 支持 Ctrl+S 手动保存</div>'
      + '<input type="file" id="of-doc-file" accept=".docx,.txt,.md,.html,.htm" hidden>'
      + '</div>';
  }

  /* 选择区保存：点工具栏按钮时编辑器失焦，需要恢复选区 execCommand 才生效 */
  var DOC_RANGE = null;
  function saveRange(){
    try{
      var sel = window.getSelection();
      if(sel && sel.rangeCount){
        var r = sel.getRangeAt(0);
        var ed = document.getElementById('of-doc');
        if(ed && ed.contains(r.commonAncestorContainer)) DOC_RANGE = r.cloneRange();
      }
    }catch(e){}
  }
  function restoreRange(){
    var ed = document.getElementById('of-doc');
    if(!ed) return;
    ed.focus();
    if(DOC_RANGE){
      try{
        var sel = window.getSelection();
        sel.removeAllRanges(); sel.addRange(DOC_RANGE);
      }catch(e){}
    }
  }
  function execCmd(cmd, val){
    restoreRange();
    try{ document.execCommand(cmd, false, val || null); }catch(e){}
    saveRange();
    markDirty();
    if(cmd === 'insertUnorderedList' || cmd === 'insertOrderedList' || cmd === 'formatBlock'){
      /* 让编辑器继续响应输入 */
      var ed = document.getElementById('of-doc');
      if(ed) ed.focus();
    }
  }

  /* 导出 Word 可打开的 .doc（HTML 伪 Word，带 MSO 头，兼容 WPS / Office） */
  function exportDoc(){
    var doc = collect(); if(!doc) return;
    var title = doc.title || '未命名文档';
    var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>' + esc2(title) + '</title>'
      + '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->'
      + '<style>body{font-family:"Microsoft YaHei",SimSun,serif;font-size:12pt;line-height:1.7;color:#222}h1,h2,h3{font-family:"Microsoft YaHei",sans-serif}table{border-collapse:collapse}td,th{border:1px solid #888;padding:6px 8px}blockquote{border-left:3px solid #4E8C7A;margin:8px 0;padding:4px 12px;color:#555}</style></head><body>'
      + '<h1 style="text-align:center;font-size:18pt">' + esc2(title) + '</h1>'
      + (doc.html || '') + '</body></html>';
    download(title + '.doc', '\ufeff' + html, 'application/msword;charset=utf-8');
    toast('已导出 Word 文档：' + title + '.doc');
  }
  function download(name, content, mime){
    try{
      var blob = new Blob([content], { type: mime || 'application/octet-stream' });
      var a = document.createElement('a');
      var url = URL.createObjectURL(blob);
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function(){ URL.revokeObjectURL(url); a.remove(); }, 800);
    }catch(e){ toast('导出失败：' + e.message); }
  }
  function loadScript(src, check){
    return new Promise(function(resolve){
      if(check && check()) return resolve(true);
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = function(){ resolve(true); };
      s.onerror = function(){ resolve(false); };
      document.head.appendChild(s);
    });
  }
  function importDocFile(file){
    if(!file) return;
    var name = String(file.name || '').toLowerCase();
    var doc = curOf('doc'); if(!doc) return;
    if(name.endsWith('.docx')){
      toast('正在解析 Word 文档…');
      loadScript('https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js', function(){ return !!window.mammoth; }).then(function(ok){
        if(!ok || !window.mammoth){
          toast('解析 Word 需要联网加载组件；可先「另存为 .txt」再导入，或直接粘贴正文');
          return;
        }
        var reader = new FileReader();
        reader.onload = function(){
          try{
            window.mammoth.convertToHtml({ arrayBuffer: reader.result }).then(function(res){
              if(res && res.value){
                doc.html = res.value;
                if(!doc.title || doc.title.indexOf('未命名') === 0) doc.title = file.name.replace(/\.docx$/i, '');
                persist('doc', doc).then(function(){ toast('已导入 Word 内容'); App.render(); });
              }else toast('文档内容为空或无法解析');
            }, function(){ toast('解析失败，请检查文件是否损坏'); });
          }catch(e){ toast('解析失败：' + e.message); }
        };
        reader.readAsArrayBuffer(file);
      });
      return;
    }
    var reader = new FileReader();
    reader.onload = function(){
      var txt = String(reader.result || '');
      if(name.endsWith('.html') || name.endsWith('.htm')) doc.html = txt;
      else doc.html = txt.split(/\n{2,}/).map(function(p){ return '<p>' + esc2(p).replace(/\n/g, '<br>') + '</p>'; }).join('');
      if(!doc.title || doc.title.indexOf('未命名') === 0) doc.title = file.name.replace(/\.[^.]+$/, '');
      persist('doc', doc).then(function(){ toast('已导入文本内容'); App.render(); });
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ==========================================================
     二、表格
     ========================================================== */
  function colName(i){
    var s = '';
    i = i + 1;
    while(i > 0){ var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }
  function colIdx(name){
    var s = String(name || '').toUpperCase(), n = 0;
    for(var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
    return n - 1;
  }
  function sheetCalc(raw, data, depth){
    depth = depth || 0;
    if(depth > 12) return raw;
    if(typeof raw !== 'string') return raw == null ? '' : String(raw);
    if(raw.charAt(0) !== '=') return raw;
    var expr = raw.slice(1).trim();
    function rangeVals(rng){
      var m = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/i.exec(String(rng).trim());
      if(!m) return [];
      var c1 = colIdx(m[1]), r1 = parseInt(m[2], 10) - 1, c2 = colIdx(m[3]), r2 = parseInt(m[4], 10) - 1;
      var vals = [];
      for(var r = Math.min(r1, r2); r <= Math.max(r1, r2); r++){
        for(var c = Math.min(c1, c2); c <= Math.max(c1, c2); c++){
          var v = parseFloat(sheetCalc(data[r] && data[r][c], data, depth + 1));
          if(!isNaN(v)) vals.push(v);
        }
      }
      return vals;
    }
    function argsVals(a){
      var out = [];
      String(a).split(',').forEach(function(part){
        part = part.trim();
        if(!part) return;
        if(part.indexOf(':') > -1) out = out.concat(rangeVals(part));
        else{
          var n = parseFloat(sheetCalc(part, data, depth + 1));
          if(!isNaN(n)) out.push(n);
        }
      });
      return out;
    }
    expr = expr.replace(/(SUM|AVERAGE|AVG|MAX|MIN|COUNT)\(([^()]*)\)/gi, function(_, fn, args){
      var vals = argsVals(args), v = 0, f = fn.toUpperCase();
      if(f === 'SUM') v = vals.reduce(function(a, b){ return a + b; }, 0);
      else if(f === 'COUNT') v = vals.length;
      else if(f === 'MAX') v = vals.length ? Math.max.apply(null, vals) : 0;
      else if(f === 'MIN') v = vals.length ? Math.min.apply(null, vals) : 0;
      else v = vals.length ? vals.reduce(function(a, b){ return a + b; }, 0) / vals.length : 0;
      return String(Math.round(v * 10000) / 10000);
    });
    expr = expr.replace(/\b([A-Z]+)(\d+)\b/gi, function(_, col, row){
      var r = parseInt(row, 10) - 1, c = colIdx(col);
      var v = parseFloat(sheetCalc(data[r] && data[r][c], data, depth + 1));
      return isNaN(v) ? '0' : String(v);
    });
    if(!/^[0-9+\-*/().%\s]+$/.test(expr)) return raw;
    try{
      var out = Function('"use strict";return (' + expr + ')')();
      if(typeof out !== 'number' || !isFinite(out)) return raw;
      return String(Math.round(out * 10000) / 10000);
    }catch(e){ return raw; }
  }
  function sheetTableHtml(sheet){
    var data = sheet.data || [];
    var rows = Math.max(1, data.length), cols = Math.max(1, (data[0] || []).length);
    var html = '<table class="of-sheet" id="of-sheet"><thead><tr><th class="of-corner"></th>';
    for(var c = 0; c < cols; c++) html += '<th>' + colName(c) + '</th>';
    html += '</tr></thead><tbody>';
    for(var r = 0; r < rows; r++){
      html += '<tr><th class="of-rowh">' + (r + 1) + '</th>';
      for(var cc = 0; cc < cols; cc++){
        var raw = (data[r] && data[r][cc] != null) ? data[r][cc] : '';
        var disp = sheetCalc(raw, data, 0);
        html += '<td contenteditable="true" data-r="' + r + '" data-c="' + cc + '" data-raw="' + esc2(raw) + '">' + esc2(disp) + '</td>';
      }
      html += '</tr>';
    }
    return html + '</tbody></table>';
  }
  function sheetEditorHtml(){
    var sh = curOf('sheet');
    if(!sh){
      return '<div class="of-empty"><div class="of-empty-ico">' + (window.icon ? icon('chart') : '') + '</div>'
        + '<b>开始做一张表格</b><span>支持四则运算与 SUM / AVERAGE / MAX / MIN / COUNT 公式，例如 =SUM(B2:B10)</span>'
        + '<div class="of-tpls">'
        + '<button type="button" class="of-tpl" data-act="of-new" data-k="sheet" data-tpl="blank"><b>空白表格</b><span>20 行 × 10 列</span></button>'
        + '<button type="button" class="of-tpl" data-act="of-new" data-k="sheet" data-tpl="score"><b>成绩统计表</b><span>含总分与平均分公式</span></button>'
        + '</div></div>';
    }
    if(!sh.data || !sh.data.length) sh.data = [['']];
    var rows = sh.data.length, cols = (sh.data[0] || []).length;
    return '<div class="of-sheet-wrap">'
      + '<div class="of-topbar">'
      +   '<input id="of-sheet-title" class="of-title" value="' + esc2(sh.title || '') + '" placeholder="表格标题" maxlength="60" aria-label="表格标题">'
      +   '<div class="of-topbar-r"><span id="of-state" class="of-state ok">' + (sh.at ? '上次保存 ' + ago(sh.at) : '新表格') + '</span>'
      +     '<button type="button" class="btn sm ghost" data-act="of-sheet-import">导入 CSV / Excel</button>'
      +     '<button type="button" class="btn sm ghost" data-act="of-export-csv">导出 CSV</button>'
      +     '<button type="button" class="btn sm ghost" data-act="of-export-xls">导出 Excel</button>'
      +     '<button type="button" class="btn sm primary" data-act="of-save">保存</button>'
      +   '</div>'
      + '</div>'
      + '<div class="of-toolbar">'
      +   '<button type="button" class="of-tb" data-act="of-sheet-add" data-d="row">+ 行</button>'
      +   '<button type="button" class="of-tb" data-act="of-sheet-add" data-d="col">+ 列</button>'
      +   '<button type="button" class="of-tb" data-act="of-sheet-add" data-d="rrow">− 行</button>'
      +   '<button type="button" class="of-tb" data-act="of-sheet-add" data-d="rcol">− 列</button>'
      +   '<span class="of-tb-sep"></span>'
      +   '<span class="of-sheet-tip">公式示例：=SUM(B2:B10)　=AVERAGE(C2:C4)　=B2*0.6+C2*0.4　点击单元格即可编辑，失焦后自动计算</span>'
      + '</div>'
      + '<div class="of-sheet-scroll">' + sheetTableHtml(sh) + '</div>'
      + '<div class="of-status">' + rows + ' 行 × ' + cols + ' 列 · 导出的 CSV / Excel 为公式计算结果</div>'
      + '<input type="file" id="of-sheet-file" accept=".csv,.xlsx,.xls" hidden>'
      + '</div>';
  }
  function sheetData(){
    var sh = curOf('sheet'); if(!sh) return null;
    var table = document.getElementById('of-sheet');
    if(table){
      var rows = table.querySelectorAll('tbody tr');
      var data = [];
      Array.prototype.forEach.call(rows, function(tr){
        var arr = [];
        Array.prototype.forEach.call(tr.querySelectorAll('td'), function(td){
          arr.push(td.dataset.raw != null ? td.dataset.raw : td.textContent);
        });
        data.push(arr);
      });
      sh.data = data;
    }
    return sh;
  }
  function computedSheet(){
    var sh = sheetData(); if(!sh) return null;
    var data = (sh.data || []).map(function(row){
      return (row || []).map(function(raw){ return sheetCalc(raw, sh.data, 0); });
    });
    return { title: sh.title, data: data };
  }
  function csvCell(v){
    v = String(v == null ? '' : v);
    if(/[",\n]/.test(v)) return '"' + v.replace(/"/g, '""') + '"';
    return v;
  }
  function exportCsv(){
    var c = computedSheet(); if(!c) return;
    var csv = c.data.map(function(row){ return row.map(csvCell).join(','); }).join('\r\n');
    download((c.title || '表格') + '.csv', '\ufeff' + csv, 'text/csv;charset=utf-8');
    toast('已导出 CSV');
  }
  function exportXls(){
    var c = computedSheet(); if(!c) return;
    var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Sheet1</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head><body><table border="1">'
      + c.data.map(function(row){ return '<tr>' + row.map(function(v){
          var num = parseFloat(v);
          return '<td' + (!isNaN(num) && String(v).trim() !== '' ? ' x:num' : '') + '>' + esc2(v) + '</td>';
        }).join('') + '</tr>'; }).join('')
      + '</table></body></html>';
    download((c.title || '表格') + '.xls', '\ufeff' + html, 'application/vnd.ms-excel;charset=utf-8');
    toast('已导出 Excel 表格（.xls，Office / WPS 可直接打开）');
  }
  function parseCsv(text){
    var rows = [], row = [], cur = '', q = false;
    text = String(text || '').replace(/^\ufeff/, '');
    for(var i = 0; i < text.length; i++){
      var ch = text[i];
      if(q){
        if(ch === '"'){
          if(text[i + 1] === '"'){ cur += '"'; i++; }
          else q = false;
        }else cur += ch;
      }else if(ch === '"') q = true;
      else if(ch === ','){ row.push(cur); cur = ''; }
      else if(ch === '\n' || ch === '\r'){
        if(ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); cur = '';
        if(row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
      }else cur += ch;
    }
    if(cur !== '' || row.length){ row.push(cur); rows.push(row); }
    return rows;
  }
  function normalizeSheetRows(rows){
    var cols = 1;
    rows.forEach(function(r){ if(r.length > cols) cols = r.length; });
    return rows.map(function(r){
      var out = [];
      for(var i = 0; i < cols; i++) out.push(r[i] == null ? '' : String(r[i]));
      return out;
    });
  }
  function importSheetFile(file){
    if(!file) return;
    var sh = curOf('sheet'); if(!sh) return;
    var name = String(file.name || '').toLowerCase();
    if(name.endsWith('.csv') || name.endsWith('.txt')){
      var rd = new FileReader();
      rd.onload = function(){
        var rows = normalizeSheetRows(parseCsv(String(rd.result || '')));
        if(!rows.length){ toast('文件里没有可识别的数据'); return; }
        sh.data = rows;
        if(!sh.title || sh.title.indexOf('未命名') === 0) sh.title = file.name.replace(/\.[^.]+$/, '');
        persist('sheet', sh).then(function(){ toast('已导入 ' + rows.length + ' 行数据'); App.render(); });
      };
      rd.readAsText(file, 'utf-8');
      return;
    }
    toast('正在加载 Excel 解析组件…');
    loadScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js', function(){ return !!window.XLSX; }).then(function(ok){
      if(!ok || !window.XLSX){ toast('解析 Excel 需要联网加载组件；可先另存为 CSV 再导入'); return; }
      var rd = new FileReader();
      rd.onload = function(){
        try{
          var wb = window.XLSX.read(rd.result, { type: 'array' });
          var sheetName = wb.SheetNames[0];
          var arr = window.XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
          if(!arr.length){ toast('表格为空'); return; }
          sh.data = normalizeSheetRows(arr.map(function(r){ return r.map(function(v){ return v == null ? '' : String(v); }); }));
          if(!sh.title || sh.title.indexOf('未命名') === 0) sh.title = file.name.replace(/\.[^.]+$/, '');
          persist('sheet', sh).then(function(){ toast('已导入 Excel 数据'); App.render(); });
        }catch(e){ toast('解析失败：' + e.message); }
      };
      rd.readAsArrayBuffer(file);
    });
  }

  /* ==========================================================
     三、演示（PPT）
     ========================================================== */
  var THEMES = [
    { name: '雾绿', bg: 'linear-gradient(135deg,#EAF4EF,#D6EAE1 60%,#F7F3E8)', ink: '#2B3A35', accent: '#4E8C7A' },
    { name: '晴空', bg: 'linear-gradient(135deg,#E8EEFA,#D3E0F6 60%,#F5F8FC)', ink: '#26344D', accent: '#5B7FD6' },
    { name: '暖陶', bg: 'linear-gradient(135deg,#FAEFE8,#F0DACB 60%,#FBF6EF)', ink: '#4A3427', accent: '#C98A6D' },
    { name: '青岚', bg: 'linear-gradient(135deg,#E4F2F4,#CBE6EA 60%,#F5FAFA)', ink: '#234249', accent: '#3E97A6' },
    { name: '暮紫', bg: 'linear-gradient(135deg,#EFEAF8,#DBD1F0 60%,#F8F5FC)', ink: '#352B4D', accent: '#7B62C4' }
  ];
  function deckEditorHtml(){
    var dk = curOf('deck');
    if(!dk){
      return '<div class="of-empty"><div class="of-empty-ico">' + (window.icon ? icon('video') : '') + '</div>'
        + '<b>开始做一份课堂演示</b><span>多页幻灯片 · 5 套淡雅主题 · 一键全屏放映 · 可导出 .pptx 或独立 HTML 课件</span>'
        + '<div class="of-tpls">'
        + '<button type="button" class="of-tpl" data-act="of-new" data-k="deck" data-tpl="blank"><b>新建演示</b><span>封面 + 内容 + 总结 3 页</span></button>'
        + '</div></div>';
    }
    if(!dk.slides || !dk.slides.length) dk.slides = [{ title: '新幻灯片', body: '', layout: 'title', theme: 0 }];
    if(OF.slideIdx >= dk.slides.length) OF.slideIdx = dk.slides.length - 1;
    if(OF.slideIdx < 0) OF.slideIdx = 0;
    var idx = OF.slideIdx;
    var s = dk.slides[idx];
    var theme = THEMES[(s.theme || 0) % THEMES.length];
    var thumbs = dk.slides.map(function(x, i){
      var th = THEMES[(x.theme || 0) % THEMES.length];
      return '<button type="button" class="of-thumb' + (i === idx ? ' on' : '') + '" data-act="of-slide" data-i="' + i + '" style="--bg:' + th.bg + ';--ink:' + th.ink + '">'
        + '<i>' + (i + 1) + '</i><b>' + esc(String(x.title || '未命名').slice(0, 16)) + '</b></button>';
    }).join('');
    var lines = String(s.body || '').split('\n').length;
    return '<div class="of-deck-wrap">'
      + '<div class="of-topbar">'
      +   '<input id="of-deck-title" class="of-title" value="' + esc2(dk.title || '') + '" placeholder="演示标题" maxlength="60" aria-label="演示标题">'
      +   '<div class="of-topbar-r"><span id="of-state" class="of-state ok">' + (dk.at ? '上次保存 ' + ago(dk.at) : '新演示') + '</span>'
      +     '<button type="button" class="btn sm ghost" data-act="of-export-html">导出 HTML 课件</button>'
      +     '<button type="button" class="btn sm ghost" data-act="of-export-pptx">导出 .pptx</button>'
      +     '<button type="button" class="btn sm primary" data-act="of-present">' + (window.icon ? icon('video') : '') + '全屏放映</button>'
      +   '</div>'
      + '</div>'
      + '<div class="of-deck-body">'
      +   '<aside class="of-thumbs">'
      +     '<div class="of-thumbs-list">' + thumbs + '</div>'
      +     '<div class="of-thumbs-acts">'
      +       '<button type="button" class="btn sm ghost" data-act="of-slide-add">+ 新页</button>'
      +       '<button type="button" class="btn sm ghost" data-act="of-slide-op" data-op="up" title="上移">↑</button>'
      +       '<button type="button" class="btn sm ghost" data-act="of-slide-op" data-op="down" title="下移">↓</button>'
      +       '<button type="button" class="btn sm ghost" data-act="of-slide-op" data-op="dup" title="复制">复制</button>'
      +       '<button type="button" class="btn sm ghost danger" data-act="of-slide-op" data-op="del" title="删除">删除</button>'
      +     '</div>'
      +   '</aside>'
      +   '<div class="of-stage-wrap">'
      +     '<div class="of-slide-stage" id="of-slide-stage" style="--bg:' + theme.bg + ';--ink:' + theme.ink + ';--accent:' + theme.accent + '">'
      +       '<span class="of-slide-no">' + (idx + 1) + ' / ' + dk.slides.length + '</span>'
      +       '<div class="of-slide-inner layout-' + (s.layout || 'title') + '">'
      +         '<h2 id="of-slide-title" contenteditable="true" spellcheck="false" data-ph="输入本页标题">' + esc2(s.title || '') + '</h2>'
      +         '<div id="of-slide-body" contenteditable="true" spellcheck="false" data-ph="每行一个要点…" class="of-slide-text">' + esc2(s.body || '') + '</div>'
      +       '</div>'
      +     '</div>'
      +     '<div class="of-stage-tools">'
      +       '<div class="of-themes">' + THEMES.map(function(t, i){
              return '<button type="button" class="of-theme' + ((s.theme || 0) % THEMES.length === i ? ' on' : '') + '" data-act="of-theme" data-i="' + i + '" style="background:' + t.bg + '" title="' + t.name + '" aria-label="主题 ' + t.name + '"></button>';
            }).join('') + '</div>'
      +       '<div class="of-layout-seg">'
      +         '<button type="button" class="' + ((s.layout || 'title') === 'title' ? 'on' : '') + '" data-act="of-layout" data-l="title">封面 / 居中</button>'
      +         '<button type="button" class="' + ((s.layout || 'title') === 'bullets' ? 'on' : '') + '" data-act="of-layout" data-l="bullets">要点 / 左对齐</button>'
      +       '</div>'
      +     '</div>'
      +     '<div class="of-status">第 ' + (idx + 1) + ' 页 · 共 ' + lines + ' 行 · 直接点击标题与正文即可修改，正文每行会成为一个要点</div>'
      +   '</div>'
      + '</div>'
      + '</div>';
  }
  function collectDeck(){
    var dk = curOf('deck'); if(!dk) return null;
    var t = document.getElementById('of-deck-title'); if(t) dk.title = t.value.trim() || '未命名演示';
    var s = dk.slides[OF.slideIdx];
    if(s){
      var st = document.getElementById('of-slide-title');
      var sb = document.getElementById('of-slide-body');
      if(st) s.title = st.innerText.replace(/\n/g, ' ').trim();
      if(sb) s.body = sb.innerText.replace(/\r/g, '').replace(/\u00a0/g, ' ').replace(/\n+$/, '');
    }
    return dk;
  }
  function slideHtml(s, i, total){
    var th = THEMES[(s.theme || 0) % THEMES.length];
    var lines = String(s.body || '').split('\n').map(function(x){ return x.trim(); }).filter(Boolean);
    var body = (s.layout === 'title')
      ? '<div class="of-p-body center">' + lines.map(function(x){ return '<p>' + esc2(x) + '</p>'; }).join('') + '</div>'
      : '<ul class="of-p-body">' + lines.map(function(x){ return '<li>' + esc2(x) + '</li>'; }).join('') + '</ul>';
    return '<section class="of-pres-slide' + (i === 0 ? ' on' : '') + '" data-i="' + i + '" style="--bg:' + th.bg + ';--ink:' + th.ink + ';--accent:' + th.accent + '">'
      + '<div class="of-slide-inner layout-' + (s.layout || 'title') + '"><h2>' + esc2(s.title || '') + '</h2>' + body + '</div>'
      + '<span class="of-slide-no">' + (i + 1) + ' / ' + total + '</span></section>';
  }
  var PRES = { idx: 0, total: 0, slides: [] };
  function presentOpen(){
    var dk = collectDeck(); if(!dk) return;
    PRES.slides = dk.slides || [];
    if(!PRES.slides.length){ toast('还没有幻灯片'); return; }
    PRES.idx = 0; PRES.total = PRES.slides.length;
    var old = document.getElementById('of-present');
    if(old) old.remove();
    var host = document.createElement('div');
    host.id = 'of-present';
    host.className = 'of-present';
    host.innerHTML = '<div class="of-pres-stage">' + PRES.slides.map(function(s, i){ return slideHtml(s, i, PRES.total); }).join('') + '</div>'
      + '<div class="of-pres-bar"><button type="button" class="of-pres-b" data-act="of-pres-prev">← 上一页</button>'
      + '<span id="of-pres-n">1 / ' + PRES.total + '</span>'
      + '<button type="button" class="of-pres-b" data-act="of-pres-next">下一页 →</button>'
      + '<button type="button" class="of-pres-b of-pres-x" data-act="of-pres-close">退出放映（Esc）</button></div>';
    document.body.appendChild(host);
    document.body.style.overflow = 'hidden';
    try{ if(host.requestFullscreen) host.requestFullscreen().catch(function(){}); }catch(e){}
    setTimeout(function(){ host.classList.add('on'); }, 20);
  }
  function presentGo(step){
    var host = document.getElementById('of-present');
    if(!host) return;
    var next = PRES.idx + step;
    if(next < 0) next = 0;
    if(next >= PRES.total) next = PRES.total - 1;
    if(next === PRES.idx) return;
    var slides = host.querySelectorAll('.of-pres-slide');
    slides[PRES.idx].classList.remove('on');
    slides[PRES.idx].classList.add(step > 0 ? 'out-left' : 'out-right');
    slides[next].classList.remove('out-left', 'out-right');
    slides[next].classList.add('on');
    PRES.idx = next;
    var n = document.getElementById('of-pres-n');
    if(n) n.textContent = (PRES.idx + 1) + ' / ' + PRES.total;
  }
  function presentClose(){
    var host = document.getElementById('of-present');
    if(!host) return;
    try{ if(document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function(){}); }catch(e){}
    host.classList.remove('on');
    setTimeout(function(){ host.remove(); document.body.style.overflow = ''; }, 220);
  }

  function deckExportHtml(){
    var dk = collectDeck(); if(!dk) return;
    var titles = (dk.slides || []).map(function(s){ return esc2(s.title || ''); }).join(' · ');
    var slideHtmls = (dk.slides || []).map(function(s, i, arr){ return slideHtml(s, i, arr.length); }).join('\n');
    var css = 'html,body{margin:0;height:100%;background:#0f1f1b;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;overflow:hidden}'
      + '.wrap{position:relative;width:100vw;height:100vh;display:grid;place-items:center}'
      + '.of-pres-slide{position:absolute;inset:0;display:grid;place-items:center;opacity:0;transform:scale(.98);transition:opacity .45s ease,transform .55s cubic-bezier(.2,.8,.2,1);pointer-events:none}'
      + '.of-pres-slide.on{opacity:1;transform:none;pointer-events:auto}'
      + '.of-slide-inner{width:min(1100px,86vw);color:var(--ink)}'
      + '.of-slide-inner h2{font-size:clamp(28px,5vw,58px);margin:0 0 24px;line-height:1.2}'
      + '.of-slide-inner.layout-title{text-align:center}'
      + '.of-slide-inner.layout-title h2{font-size:clamp(38px,7vw,84px)}'
      + '.of-p-body{font-size:clamp(18px,2.5vw,30px);line-height:1.8;margin:0;padding-left:1.1em}'
      + '.of-p-body.center{list-style:none;padding:0;font-size:clamp(16px,2.2vw,26px);opacity:.85}'
      + '.of-p-body.center p{margin:6px 0}'
      + '.of-slide-no{position:absolute;right:32px;bottom:24px;font-size:14px;color:var(--ink);opacity:.45}'
      + '.hint{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);color:#fff;opacity:.55;font-size:13px;background:rgba(0,0,0,.35);padding:6px 14px;border-radius:999px}'
      + '@media (prefers-reduced-motion:reduce){.of-pres-slide{transition:none}}';
    var js = 'var i=0,sl=document.querySelectorAll(".of-pres-slide"),n=sl.length;'
      + 'function go(d){var x=Math.max(0,Math.min(n-1,i+d));if(x===i)return;sl[i].classList.remove("on");sl[x].classList.add("on");i=x;}'
      + 'document.addEventListener("keydown",function(e){if(e.key==="ArrowRight"||e.key===" "||e.key==="PageDown"){e.preventDefault();go(1)}if(e.key==="ArrowLeft"||e.key==="PageUp"){e.preventDefault();go(-1)}});'
      + 'document.addEventListener("click",function(){go(1)});';
    var html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
      + '<title>' + esc2(dk.title || '演示课件') + '</title><style>'
      + (function(){
          var bg = THEMES[((dk.slides[0] || {}).theme || 0) % THEMES.length].bg;
          return '.wrap{background:' + bg + '}';
        })() + css + '</style></head><body><div class="wrap">' + slideHtmls + '</div><div class="hint">→ / 空格 下一页 · ← 上一页 · 点击屏幕继续</div><script>' + js + '<\/script></body></html>';
    download((dk.title || '演示课件') + '.html', html, 'text/html;charset=utf-8');
    toast('已导出独立 HTML 课件：双击即可全屏演示，无需联网');
  }
  function deckExportPptx(){
    var dk = collectDeck(); if(!dk) return;
    toast('正在加载 PPT 生成组件…');
    loadScript('https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js', function(){ return !!window.PptxGenJS; }).then(function(ok){
      if(!ok || !window.PptxGenJS){
        toast('导出 .pptx 需要联网加载组件；可以先用「导出 HTML 课件」离线放映');
        return;
      }
      try{
        var pptx = new window.PptxGenJS();
        pptx.layout = 'LAYOUT_16x9';
        var colorMap = ['EAF4EF', 'E8EEFA', 'FAEFE8', 'E4F2F4', 'EFEAF8'];
        (dk.slides || []).forEach(function(s){
          var slide = pptx.addSlide();
          slide.background = { color: colorMap[(s.theme || 0) % colorMap.length] };
          var th = THEMES[(s.theme || 0) % THEMES.length];
          var textColor = String(th.ink || '#2B3A35').replace('#', '');
          if(s.layout === 'title'){
            slide.addText(String(s.title || ''), { x: 0.6, y: 2.0, w: 8.8, h: 1.3, fontSize: 40, bold: true, color: textColor, align: 'center', fontFace: 'Microsoft YaHei' });
            var lines = String(s.body || '').split('\n').filter(Boolean);
            if(lines.length) slide.addText(lines.join('\n'), { x: 0.9, y: 3.45, w: 8.2, h: 1.5, fontSize: 18, color: textColor, align: 'center', fontFace: 'Microsoft YaHei', lineSpacingMultiple: 1.3 });
          }else{
            slide.addText(String(s.title || ''), { x: 0.6, y: 0.45, w: 8.8, h: 1.0, fontSize: 30, bold: true, color: textColor, fontFace: 'Microsoft YaHei' });
            var items = String(s.body || '').split('\n').filter(Boolean);
            slide.addText(items.map(function(t){ return { text: t, options: { bullet: true, breakLine: true } }; }), { x: 0.8, y: 1.75, w: 8.4, h: 3.6, fontSize: 20, color: textColor, fontFace: 'Microsoft YaHei', lineSpacingMultiple: 1.4 });
          }
        });
        var fileName = (dk.title || '演示课件').replace(/[\\/:*?"<>|]/g, '_') + '.pptx';
        pptx.writeFile({ fileName: fileName }).then(function(){ toast('已导出：' + fileName); }, function(){ toast('导出失败，请重试'); });
      }catch(e){ toast('导出失败：' + e.message); }
    });
  }

  /* ==========================================================
     Actions
     ========================================================== */
  function newItem(kind, tpl){
    var id = uid(kind === 'doc' ? 'd' : kind === 'sheet' ? 's' : 'k');
    var item;
    if(kind === 'doc'){
      var t = tpl && DOC_TPL[tpl] ? DOC_TPL[tpl] : null;
      item = { id: id, title: t ? t.title : '未命名文档', html: t ? t.html : '<p><br></p>', author: myName(), at: nowIso() };
      OF.docs[id] = item;
    }else if(kind === 'sheet'){
      var data;
      if(tpl === 'score'){
        data = [
          ['姓名', '语文', '数学', '英语', '总分', '平均分'],
          ['', '', '', '', '=SUM(B2:D2)', '=AVERAGE(B2:D2)'],
          ['', '', '', '', '=SUM(B3:D3)', '=AVERAGE(B3:D3)'],
          ['', '', '', '', '=SUM(B4:D4)', '=AVERAGE(B4:D4)'],
          ['班级平均', '=AVERAGE(B2:B4)', '=AVERAGE(C2:C4)', '=AVERAGE(D2:D4)', '=AVERAGE(E2:E4)', '=AVERAGE(F2:F4)']
        ];
        data.forEach(function(r){ while(r.length < 10) r.push(''); });
        while(data.length < 20){ var rr = []; for(var q = 0; q < 10; q++) rr.push(''); data.push(rr); }
      }else{
        data = [];
        for(var r = 0; r < 20; r++){ data.push(['', '', '', '', '', '', '', '', '', '']); }
      }
      item = { id: id, title: tpl === 'score' ? '成绩统计表' : '未命名表格', data: data, author: myName(), at: nowIso() };
      OF.sheets[id] = item;
    }else{
      item = { id: id, title: '未命名演示', author: myName(), at: nowIso(), slides: [
        { title: '点击输入演示标题', body: '副标题 · 授课教师 · 日期', layout: 'title', theme: 0 },
        { title: '本页要点', body: '第一行要点\n第二行要点\n第三行要点', layout: 'bullets', theme: 0 },
        { title: '总结与作业', body: '回顾今天的重点\n布置课后练习\n预告下节课内容', layout: 'bullets', theme: 1 }
      ] };
      OF.decks[id] = item;
    }
    OF.cur[kind] = id;
    OF.tab = kind;
    OF.slideIdx = 0;
    persist(kind, item).then(function(){ App.render(); }, function(e){ toast(e.message || '新建失败'); });
  }

  Actions['of-tab'] = function(ds){
    ofSave(true);
    OF.tab = ds.k;
    App.render();
  };
  Actions['of-open'] = function(ds){
    ofSave(true);
    OF.cur[ds.k] = ds.id;
    OF.slideIdx = 0;
    OF.dirty = false;
    App.render();
  };
  Actions['of-new'] = function(ds){
    ofSave(true);
    newItem(ds.k || OF.tab, ds.tpl || 'blank');
  };
  Actions['of-del'] = function(ds){
    if(!window.confirm('删除后将无法恢复，确定删除吗？')) return;
    var store = ds.k === 'doc' ? OF.docs : ds.k === 'sheet' ? OF.sheets : OF.decks;
    delete store[ds.id];
    if(OF.cur[ds.k] === ds.id) OF.cur[ds.k] = '';
    localWrite();
    if(canCloud()){
      /* KV 接口没有删除，写入一条墓碑记录（title 为空 + deleted）避免重载后又出现 */
      Net.req('kv', { method: 'POST', body: { ns: NS, k: ds.k + '_' + ds.id, v: { id: ds.id, deleted: true, at: nowIso() } } }).catch(function(){});
    }
    toast('已删除');
    App.render();
  };
  Actions['of-save'] = function(){ ofSave(false); };

  /* 文档命令 */
  Actions['of-cmd'] = function(ds){
    if(ds.cmd === 'formatBlock'){
      /* 由 select change 处理，不在这里重复执行 */
      return;
    }
    execCmd(ds.cmd, ds.val || null);
  };
  Actions['of-link'] = function(){
    var url = window.prompt('输入链接地址（以 https:// 或 http:// 开头）', 'https://');
    if(!url) return;
    if(!/^https?:\/\//i.test(url)){ toast('链接需要以 http:// 或 https:// 开头'); return; }
    execCmd('createLink', url);
  };
  Actions['of-table'] = function(){
    var rows = parseInt(window.prompt('插入表格：行数（含表头）', '3'), 10) || 3;
    var cols = parseInt(window.prompt('插入表格：列数', '3'), 10) || 3;
    rows = Math.max(1, Math.min(20, rows)); cols = Math.max(1, Math.min(12, cols));
    var html = '<table class="of-doc-table"><thead><tr>';
    for(var c = 0; c < cols; c++) html += '<th>标题 ' + (c + 1) + '</th>';
    html += '</tr></thead><tbody>';
    for(var r = 1; r < rows; r++){
      html += '<tr>';
      for(var c2 = 0; c2 < cols; c2++) html += '<td><br></td>';
      html += '</tr>';
    }
    html += '</tbody></table><p><br></p>';
    execCmd('insertHTML', html);
  };
  Actions['of-print'] = function(){
    var doc = collect(); if(!doc) return;
    var w = window.open('', '_blank');
    if(!w){ toast('浏览器拦截了新窗口，请允许弹窗后再试'); return; }
    w.document.write('<html><head><meta charset="utf-8"><title>' + esc2(doc.title || '文档') + '</title><style>body{font-family:"Microsoft YaHei",sans-serif;line-height:1.75;padding:36px 48px;color:#222;max-width:820px;margin:0 auto}h1{text-align:center;font-size:22px}h2{font-size:18px;margin-top:20px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #888;padding:6px 8px}blockquote{border-left:3px solid #4E8C7A;margin:8px 0;padding:4px 12px;color:#555}</style></head><body><h1>' + esc2(doc.title || '') + '</h1>' + (doc.html || '') + '</body></html>');
    w.document.close();
    setTimeout(function(){ try{ w.focus(); w.print(); }catch(e){} }, 300);
  };
  Actions['of-export-doc'] = function(){ ofSave(true); exportDoc(); };
  Actions['of-import'] = function(){
    var inp = document.getElementById('of-doc-file');
    if(inp){ ofSave(true); inp.click(); }
  };
  document.addEventListener('change', function(e){
    if(!e.target) return;
    if(e.target.id === 'of-doc-file'){ importDocFile(e.target.files && e.target.files[0]); e.target.value = ''; }
    if(e.target.id === 'of-sheet-file'){ importSheetFile(e.target.files && e.target.files[0]); e.target.value = ''; }
    if(e.target.id === 'of-block'){
      var v = e.target.value;
      execCmd('formatBlock', v === 'p' ? '<p>' : '<' + v + '>');
      document.getElementById('of-doc') && document.getElementById('of-doc').focus();
    }
  });

  /* 表格操作 */
  Actions['of-sheet-add'] = function(ds){
    var sh = sheetData(); if(!sh) return;
    var data = sh.data || [['']];
    var cols = (data[0] || []).length || 1;
    if(ds.d === 'row'){
      var row = []; for(var i = 0; i < cols; i++) row.push('');
      data.push(row);
    }else if(ds.d === 'col'){
      data.forEach(function(r){ r.push(''); });
    }else if(ds.d === 'rrow'){
      if(data.length <= 1){ toast('至少保留一行'); return; }
      data.pop();
    }else if(ds.d === 'rcol'){
      if(cols <= 1){ toast('至少保留一列'); return; }
      data.forEach(function(r){ r.pop(); });
    }
    sh.data = data;
    OF.dirty = true;
    persist('sheet', sh).then(function(){ App.render(); }, function(e){ toast(e.message || '操作失败'); });
  };
  Actions['of-export-csv'] = function(){ ofSave(true); exportCsv(); };
  Actions['of-export-xls'] = function(){ ofSave(true); exportXls(); };
  Actions['of-sheet-import'] = function(){
    var inp = document.getElementById('of-sheet-file');
    if(inp){ ofSave(true); inp.click(); }
  };

  /* 演示操作 */
  Actions['of-slide'] = function(ds){
    collectDeck(); ofSave(true);
    OF.slideIdx = parseInt(ds.i, 10) || 0;
    App.render();
  };
  Actions['of-slide-add'] = function(){
    var dk = collectDeck(); if(!dk) return;
    dk.slides = dk.slides || [];
    var theme = (dk.slides[OF.slideIdx] || {}).theme || 0;
    dk.slides.push({ title: '新的一页', body: '点击这里输入要点\n每行一个要点', layout: 'bullets', theme: theme });
    OF.slideIdx = dk.slides.length - 1;
    persist('deck', dk).then(function(){ App.render(); });
  };
  Actions['of-slide-op'] = function(ds){
    var dk = collectDeck(); if(!dk || !dk.slides) return;
    var i = OF.slideIdx, arr = dk.slides, s = arr[i];
    if(ds.op === 'up' && i > 0){ arr[i] = arr[i - 1]; arr[i - 1] = s; OF.slideIdx = i - 1; }
    else if(ds.op === 'down' && i < arr.length - 1){ arr[i] = arr[i + 1]; arr[i + 1] = s; OF.slideIdx = i + 1; }
    else if(ds.op === 'dup'){ arr.splice(i + 1, 0, JSON.parse(JSON.stringify(s))); OF.slideIdx = i + 1; }
    else if(ds.op === 'del'){
      if(arr.length <= 1){ toast('至少保留一页'); return; }
      if(!window.confirm('删除当前幻灯片？')) return;
      arr.splice(i, 1); OF.slideIdx = Math.max(0, i - 1);
    }
    collectDeck();
    persist('deck', dk).then(function(){ App.render(); });
  };
  Actions['of-theme'] = function(ds){
    var dk = collectDeck(); if(!dk) return;
    dk.slides[OF.slideIdx].theme = parseInt(ds.i, 10) || 0;
    persist('deck', dk).then(function(){ App.render(); });
  };
  Actions['of-layout'] = function(ds){
    var dk = collectDeck(); if(!dk) return;
    dk.slides[OF.slideIdx].layout = ds.l || 'title';
    persist('deck', dk).then(function(){ App.render(); });
  };
  Actions['of-present'] = function(){ ofSave(true); presentOpen(); };
  Actions['of-pres-next'] = function(){ presentGo(1); };
  Actions['of-pres-prev'] = function(){ presentGo(-1); };
  Actions['of-pres-close'] = function(){ presentClose(); };
  Actions['of-export-html'] = function(){ ofSave(true); deckExportHtml(); };
  Actions['of-export-pptx'] = function(){ ofSave(true); deckExportPptx(); };
  Actions['of-help'] = function(){
    openModal('<div class="modal-head"><h3>' + (window.icon ? icon('doc') : '') + '办公中心使用说明</h3><button class="x" data-act="close-modal">×</button></div>'
      + '<div class="cm-rules-body">'
      + '<p><b>文档：</b>点工具栏设置标题、加粗、列表、对齐、表格与链接；支持导入 .docx（联网时自动调用解析组件）与导出 .doc，导出文件可用 Word / WPS 直接打开。</p>'
      + '<p><b>表格：</b>点击单元格直接输入，支持 <code>=SUM(B2:B10)</code>、<code>=AVERAGE(...)</code>、<code>=MAX</code>、<code>=MIN</code>、<code>=COUNT</code> 与加减乘除；可导入 CSV / Excel，导出 CSV / Excel。</p>'
      + '<p><b>演示：</b>每页填标题与要点（每行一个要点），右侧切换 5 套淡雅主题；点「全屏放映」投屏演示，方向键翻页；可导出 .pptx 或独立 HTML 课件（离线可用）。</p>'
      + '<p><b>保存：</b>登录后自动保存到学校服务器（换电脑也能打开）；未登录或单机模式保存在当前浏览器。每 2.6 秒自动保存，也可按 Ctrl+S。</p>'
      + '</div><div class="modal-foot"><button class="btn primary" data-act="close-modal">知道了</button></div>');
  };

  /* ==========================================================
     输入监听：自动保存 + 公式计算 + 字数统计
     ========================================================== */
  document.addEventListener('input', function(e){
    var t = e.target;
    if(!t) return;
    if(t.id === 'of-doc' || t.id === 'of-doc-title'){
      markDirty();
      if(t.id === 'of-doc'){
        var w = document.getElementById('of-words');
        if(w) w.textContent = String((t.innerText || '').replace(/\s+/g, '').length);
      }
      return;
    }
    if(t.id === 'of-sheet-title'){ markDirty(); return; }
    if(t.closest && t.closest('#of-sheet') && t.tagName === 'TD'){
      var sh = curOf('sheet');
      if(sh){
        var r = parseInt(t.dataset.r, 10), c = parseInt(t.dataset.c, 10);
        sh.data[r] = sh.data[r] || [];
        sh.data[r][c] = t.textContent;
        t.dataset.raw = t.textContent;
      }
      markDirty();
      return;
    }
    if(t.id === 'of-deck-title' || t.id === 'of-slide-title' || t.id === 'of-slide-body'){
      var dk = curOf('deck');
      if(dk){
        if(t.id === 'of-slide-title') dk.slides[OF.slideIdx].title = t.innerText.replace(/\n/g, ' ');
        if(t.id === 'of-slide-body') dk.slides[OF.slideIdx].body = t.innerText.replace(/\r/g, '');
      }
      markDirty();
    }
  });

  /* 表格：聚焦显示公式原文，失焦显示计算结果 */
  document.addEventListener('focusin', function(e){
    var t = e.target;
    if(t && t.tagName === 'TD' && t.closest('#of-sheet')){
      t.textContent = t.dataset.raw != null ? t.dataset.raw : t.textContent;
      t.classList.add('editing');
    }
  });
  document.addEventListener('focusout', function(e){
    var t = e.target;
    if(!t || t.tagName !== 'TD' || !t.closest || !t.closest('#of-sheet')) return;
    var sh = curOf('sheet'); if(!sh) return;
    var r = parseInt(t.dataset.r, 10), c = parseInt(t.dataset.c, 10);
    var raw = t.textContent;
    sh.data[r] = sh.data[r] || [];
    sh.data[r][c] = raw;
    t.dataset.raw = raw;
    t.textContent = sheetCalc(raw, sh.data, 0);
    t.classList.remove('editing');
    /* 重算整表，让引用该单元格的公式同步更新 */
    var table = t.closest('table');
    if(table){
      Array.prototype.forEach.call(table.querySelectorAll('tbody td'), function(td){
        var rr = parseInt(td.dataset.r, 10), cc = parseInt(td.dataset.c, 10);
        if(td === t) return;
        var rw = td.dataset.raw != null ? td.dataset.raw : '';
        if(String(rw).charAt(0) === '=') td.textContent = sheetCalc(rw, sh.data, 0);
      });
    }
    markDirty();
  });

  /* 编辑器选区跟踪与 Ctrl+S */
  document.addEventListener('mouseup', function(e){
    if(e.target && e.target.closest && e.target.closest('#of-doc')) saveRange();
  });
  document.addEventListener('keyup', function(e){
    if(e.target && e.target.id === 'of-doc') saveRange();
  });
  document.addEventListener('keydown', function(e){
    if((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')){
      if(App.route === 'office'){ e.preventDefault(); ofSave(false); return; }
    }
    if(document.getElementById('of-present')){
      if(e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown'){ e.preventDefault(); presentGo(1); }
      else if(e.key === 'ArrowLeft' || e.key === 'PageUp'){ e.preventDefault(); presentGo(-1); }
      else if(e.key === 'Escape'){ e.preventDefault(); presentClose(); }
    }
  });
  window.addEventListener('hashchange', function(){
    if(OF.loaded && OF.dirty){ ofSave(true); }
    if(document.getElementById('of-present')) presentClose();
  });
  window.addEventListener('beforeunload', function(){
    if(OF.loaded && OF.dirty) ofSave(true);
  });
})();
