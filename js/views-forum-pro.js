/* ==========================================================
   views-forum-pro.js · v4.0 论坛专业性增强层
   ----------------------------------------------------------
   不改动 net.js 一行：用「包装」方式在服务器模式论坛页前面追加
     1) 示范工程品牌横幅（学校定位 / 课标依据 / 对标说明）
     2) 论坛健康度统计条（帖子·回复·解决率·活跃教师·本周新增）
     3) 版块矩阵（10 个版块，带学段 / 学科 / 版块说明 / 发帖指引）
     4) 教研规范与当前身份权限条（含附件额度分级）
     5) 帖子详情的版块指导说明
   并把「发起讨论」升级为带学段、学科、帖子类型与指导性提纲的表单。
   对标：Discourse 分类+标签+发帖模板、科学课标(2022)四维核心素养、
         智慧校园示范校评估的「分级授权 + 伴随式数据」。
   ========================================================== */
(function(){
  if(typeof Views === 'undefined' || typeof Net === 'undefined') return;

  const FP = { guide: false, _asked: false };
  window.FP = FP;

  function meta(b){ return (Net.boardMeta && Net.boardMeta[b]) || null; }
  function boardList(){
    /* 版块矩阵以服务端元数据为准（10 个规范版块）。
       SF.boards 来自 /api/posts，是 {name,n} 对象数组且会带上历史版块名，
       直接拿来当字符串用会得到 [object Object]，不能混用。 */
    const fromMeta = Object.keys(Net.boardMeta || {});
    if(fromMeta.length) return fromMeta;
    return (SF.boards || []).map(b => (typeof b === 'string' ? b : (b && b.name) || ''))
      .filter(Boolean);
  }
  function boardCount(b){
    const s = Net.forumStats;
    const x = s && (s.byboard || []).find(y => y.name === b);
    return x ? x.n : 0;
  }

  function brandBanner(){
    return `
    <div class="demo-banner">
      <div class="demo-b-l">
        <div class="demo-emblem">燕</div>
        <div class="demo-b-txt">
          <div class="demo-kicker">北京市 · 昌平区 · 燕丹学校（中小学一体化 / 九年一贯制）</div>
          <h2>全学科教学与校务协同工作台 <span class="demo-ver">v31.0 封闭论坛完善版 · 示范工程</span></h2>
          <div class="demo-desc">以《义务教育科学课程标准（2022年版）》四维核心素养为纲，
            贯通小学 1–6 年级与初中 7–9 年级，构建「教研共同体 + 校务协同」一体化平台。</div>
        </div>
      </div>
      <div class="demo-b-r">
        <div class="demo-seal">教研<br>共同体</div>
        <div class="demo-mini">对标 Discourse 社区治理机制<br>智慧校园示范校评估框架</div>
      </div>
    </div>`;
  }

  function statBar(){
    const s = Net.forumStats;
    if(!s) return `<div class="fstats"><div class="fst loading">正在读取论坛健康度…</div></div>`;
    const items = [
      ['教研帖子', s.posts, '篇'], ['回复互动', s.replies, '条'],
      ['答疑解决率', s.solveRate, '%'], ['精华帖', s.essence, '篇'],
      ['活跃教师', s.users, '人'], ['本周新增', s.week, '篇']
    ];
    return `<div class="fstats">${items.map(([t,v,u]) => `
      <div class="fst"><div class="fst-v">${v}<small>${u}</small></div><div class="fst-t">${t}</div></div>`).join('')}
    </div>`;
  }

  function boardCards(){
    const list = boardList();
    const active = SF.board || 'all';
    /* v5.0：版块未读数与订阅状态来自消息中心那套接口（NT.boards / NT.subs） */
    const un = (typeof NT !== 'undefined' && NT.boards) ? NT.boards : {};
    const mysub = (typeof NT !== 'undefined' && NT.subs && NT.subs.subs) ? NT.subs.subs : [];
    // 按学段分组，体现中小学一体化；全学段版块放最后
    const groups = {};
    list.forEach(b => {
      const m = meta(b) || { stage:'全学段', subject:'全学科', icon:'msg', desc:'', guide:[] };
      (groups[m.stage] = groups[m.stage] || []).push({ b, m });
    });
    const order = ['小学 1–6 年级', '初中 7–9 年级', '全学段'];
    const keys = Object.keys(groups).sort((a,b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    return `<div class="bc-wrap">
      <div class="bc-head"><div class="bc-title">版块体系 <small>分类 + 标签 · 按学段与学科组织</small></div>
        <button class="btn xs ghost" data-act="fp-guide">${FP.guide ? '收起' : '发帖规范与指导'}</button></div>
      ${keys.map(k => `<div class="bc-group">
        <div class="bc-gl"><span class="bc-dot"></span>${esc(k)} <small>${groups[k].length} 个版块</small></div>
        <div class="bc-grid">${groups[k].map(({b,m}) => `
          <button class="bc-card ${active === b ? 'on' : ''}" data-act="fp-board" data-board="${esc(b)}">
            <div class="bc-top"><span class="bc-ico">${icon(m.icon || 'msg')}</span>
              <span class="bc-right"><span class="bc-n">${boardCount(b)} 帖</span>${
                un[b] ? `<span class="bc-new" title="你上次进入这个版块之后的新帖">${un[b]} 新</span>` : ''}</span></div>
            <div class="bc-t">${esc(b)}${mysub.indexOf(b) > -1 ? '<i class="bc-star" title="已订阅这个版块">★</i>' : ''}</div>
            <div class="bc-meta">${esc(m.subject || '全学科')} · ${(m.guide || []).length} 条发帖指引</div>
            <div class="bc-desc">${esc(m.desc || '')}</div>
          </button>`).join('')}</div>
      </div>`).join('')}
    </div>`;
  }

  function guideCard(){
    if(!FP.guide) return '';
    const G = Net.groups || {};
    const gid = Net.myGroup || 'guest';
    const g = G[gid] || { name:'访客', attach:0, caps:{}, note:'' };
    const capNames = { post:'发起新话题', reply:'回帖', attach:'上传附件',
                       collab:'协作编辑', download:'下载资源', search:'全站检索' };
    return `<div class="fg-card">
      <div class="fg-col">
        <div class="fg-h">教研规范 · 让每一条讨论都能被后来者检索到</div>
        <ol class="fg-ol">
          <li>先选版块与学段，标题写清「要解决的问题」，不要只写「请教」。</li>
          <li>按版块的<b>指导性提纲</b>写正文：现象 / 前概念 / 证据链 / 器材与安全 / 效果与困惑。</li>
          <li>技术类求助请附<b>环境、版本、完整报错、已尝试步骤</b>；解决后回来补一句结论。</li>
          <li>问题解决后点「标记已解决」并<b>采纳答案</b>，系统会给答主发站内提醒。</li>
          <li>涉及学生隐私的内容不进论坛、不进全站搜索；家校沟通请走「家校联系」。</li>
        </ol>
        <div class="fg-std">科学依据：科学观念 · 科学思维 · 探究实践 · 态度责任（课标 2022 四维核心素养）；
          学段划分 1–2 / 3–4 / 5–6 / 7–9 年级；跨学科概念含系统与模型、稳定与变化等。</div>
      </div>
      <div class="fg-col fg-right">
        <div class="fg-h">当前身份与权限</div>
        <div class="fg-me"><b>${esc(Net.me ? Net.me.name : '访客（未登录）')}</b>
          <span class="fg-grp">${esc(g.name)}</span></div>
        <div class="fg-note">${esc(g.note || '')}</div>
        <div class="fg-caps">${Object.keys(capNames).map(c =>
          `<span class="fg-cap ${g.caps && g.caps[c] ? 'on' : ''}">${g.caps && g.caps[c] ? '✓' : '—'} ${capNames[c]}</span>`).join('')}</div>
        <div class="fg-mb">单个附件上限 <b>${g.attach || 0} MB</b>
          <small>由服务端上传接口强制校验</small></div>
        ${Net.isForumAdmin ? `<div class="fg-admin">主理人 · 可进「校务管理」调整岗位与附件额度</div>` : ''}
      </div>
    </div>`;
  }
  function detailMeta(){
    if(!SF.detail) return '';
    const m = meta(SF.detail.board);
    if(!m) return '';
    return `<div class="dm-card">
      <span class="dm-ico">${icon(m.icon || 'msg')}</span>
      <div><div class="dm-t">${esc(SF.detail.board)} <small>${esc(m.stage)} · ${esc(m.subject)}</small></div>
        <div class="dm-d">${esc(m.desc)}</div></div>
    </div>`;
  }

  /* ---- 包装论坛列表视图 ---- */
  const origView = Views.forumServer;
  Views.forumServer = function(){
    const base = origView.apply(this, arguments);
    if(Net.mode !== 'server' || typeof base !== 'string') return base;
    if(!FP._asked){ FP._asked = true; Net.loadStats().then(() => App.render()); }
    const inject = brandBanner() + statBar() + boardCards() + guideCard() + detailMeta();
    return base.replace('<div class="page">', '<div class="page">' + inject);
  };

  Actions['fp-guide'] = () => { FP.guide = !FP.guide; App.render(); };
  Actions['fp-board'] = ds => {
    SF.board = ds.board; SF.page = 1;
    /* v5.0：进版块就打点，下次再看只剩「之后的新帖」算未读 */
    if(typeof Net !== 'undefined' && Net.mode === 'server' && Net.token){
      Net.req('boards/visit', { method: 'POST', body: { board: ds.board } }).then(() => {
        if(typeof NT !== 'undefined'){
          NT.boards = NT.boards || {};
          delete NT.boards[ds.board];
          if(typeof ntPaintBadge === 'function') ntPaintBadge();
        }
      });
    }
    SF.req_posts().then(() => { App.render(); window.scrollTo(0, 0); });
  };

  /* ---- 包装「发起讨论」：动态版块 + 学段/学科/类型 + 指导性提纲 ---- */
  const origNew = Actions['sf-new'];
  Actions['sf-new'] = () => {
    if(Net.mode !== 'server' || !Net.can('post')) return origNew();
    const list = boardList();
    const b = (SF.board && SF.board !== 'all' && list.indexOf(SF.board) >= 0)
            ? SF.board : (list[0] || '教学研讨');
    const m = meta(b) || { guide: [], subject: '全学科' };
    const tpl = (m.guide || []).map((x, i) => (i + 1) + '. ' + x + '：').join('\n');
    formModal({
      title: '发起讨论 · ' + b,
      wide: true,
      fields: [
        { k: 'title', label: '标题', req: true, ph: '一句话说清要研讨或请教的问题', span: true },
        { k: 'board', label: '版块', type: 'select', options: list, value: b },
        { k: 'stage', label: '学段', type: 'select',
          options: (Net.stages || []).length ? Net.stages : ['全学段'], value: m.stage || '全学段' },
        { k: 'subject', label: '学科', type: 'select',
          options: (Net.subjects || []).length ? Net.subjects : ['全学科'], value: m.subject || '全学科' },
        { k: 'ptype', label: '帖子类型', type: 'select',
          options: ['课例研讨', '问题求助', '资源分享', '经验总结', '通知公告'] },
        { k: 'tags', label: '补充标签', ph: '用逗号分隔，最多 5 个；学段/学科/类型会自动带上' },
        { k: 'body', label: '正文（已按版块放入指导性提纲，逐条补充即可）',
          type: 'textarea', span: true, value: tpl,
          hint: '提纲来自该版块的教研规范，目的是让讨论有证据、可检索、可复用' }
      ],
      submitText: '发布到全校',
      onSave: async v => {
        const tags = [v.stage, v.subject, v.ptype]
          .concat(String(v.tags || '').split(/[,，、\s]+/))
          .map(s => String(s).trim()).filter(Boolean).slice(0, 5);
        /* v32.4：统一写入现行社区话题库，避免旧版 posts 归档表产生新孤岛 */
        if(window.Discuss && typeof Discuss.publishToZone === 'function'){
          const zs = Discuss.zones || {};
          const zone = Object.keys(zs).filter(function(z){ return zs[z] && zs[z].t === v.board; })[0] || 'teaching';
          const r = await Discuss.publishToZone(zone, v.title, v.body, {
            tags: tags, board: zs[zone] ? zs[zone].board : zone
          });
          if(r && r.ok){
            if(typeof closeModal === 'function') closeModal();
            location.hash = '#/community';
            toast('已发布到「' + (zs[zone] ? zs[zone].t : '教学研讨') + '」，全校可见');
          }
          return;
        }
        const d = await Net.req('posts', { method: 'POST', body: {
          title: v.title, body: v.body, board: v.board, tags: tags }});
        if(!d.ok) return toast(d.error || '发布失败');
        await SF.req_posts(); await Net.loadStats();
        App.render(); toast('已发布，全校可见');
      }
    });
  };
})();

/* ==========================================================
   v4.0 论坛「像专业论坛」的三处细节
   1) 楼层号 #1 #2：讨论时能说「见 3 楼」，比 @昵称可靠
   2) 引用回复：把对方那几句带进来，长贴里不失上下文
   3) 草稿自动保存：写到一半切页/刷新，回来还在
   ========================================================== */
function fpThreadDecorate(){
  const reps = document.querySelectorAll('.sf-reps .sf-rep');
  if(!reps.length) return;
  reps.forEach((el, i) => {
    const h = el.querySelector('.sf-rep-h');
    if(!h) return;
    if(!h.querySelector('.sf-floor')){
      h.insertAdjacentHTML('afterbegin', `<span class="sf-floor" title="楼层号，讨论时可直接说第几楼">#${i + 1}</span>`);
    }
    if(!h.querySelector('[data-act="fp-quote"]')){
      const author = (h.querySelector('b') || {}).textContent || '';
      h.insertAdjacentHTML('beforeend',
        `<button class="btn xs ghost" data-act="fp-quote" data-author="${esc(author)}">引用</button>`);
    }
  });
  fpDraftBind();
}

/* 草稿：按帖子 id 分别存本机，提交成功后清掉 */
function fpDraftKey(pid){ return 'wb.draft.' + pid; }
function fpDraftBind(){
  const ta = document.getElementById('sf-reply-text');
  if(!ta || ta.dataset.draft === '1') return;
  const btn = document.querySelector('[data-act="sf-reply"][data-id]');
  const pid = btn && btn.dataset.id;
  if(!pid) return;
  ta.dataset.draft = '1';
  try{
    const v = localStorage.getItem(fpDraftKey(pid));
    if(v && !ta.value) ta.value = v;
  }catch(e){}
  ta.addEventListener('input', () => {
    try { localStorage.setItem(fpDraftKey(pid), ta.value.slice(0, 4000)); } catch(e){}
  });
  ta.addEventListener('keydown', e => {
    /* Ctrl/⌘ + Enter 直接发，长回复不用找按钮 */
    if((e.ctrlKey || e.metaKey) && e.key === 'Enter'){ e.preventDefault(); Actions['sf-reply']({ id: pid }); }
  });
}

Actions['fp-quote'] = (ds, el) => {
  const ta = document.getElementById('sf-reply-text');
  if(!ta) return toast('当前身份不能回复，先登录或让管理员开放回帖权限');
  const rep = el && el.closest ? el.closest('.sf-rep') : null;
  const body = rep ? ((rep.querySelector('.sf-rep-b') || {}).innerText || '') : '';
  const who = ds.author || '';
  const lines = body.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 4);
  const quote = (who ? `> ${who}：` : '> ') + (lines[0] || '') +
    (lines.slice(1).map(l => `\n> ${l}`).join(''));
  ta.value = quote + '\n\n' + ta.value;
  ta.focus();
  try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch(e){}
  toast('已引用 ' + (who ? who + ' ' : '') + '这段，接在下面写你的看法');
};

/* 提交成功清草稿，避免下次进来还看到已发出去的内容 */
(function fpReplyHook(){
  const orig = Actions['sf-reply'];
  if(typeof orig !== 'function') return;
  Actions['sf-reply'] = async ds => {
    const r = await orig(ds);
    try { localStorage.removeItem(fpDraftKey(ds.id)); } catch(e){}
    return r;
  };
})();

/* 渲染后统一补楼层号/引用/草稿：
   本文件比 app.js 先加载，拿不到 App，所以走「渲染后钩子」而不是包装 render。
   physics.js 会在每次渲染后统一执行 window.__afterRender，两边顺序不冲突。 */
window.__afterRender = window.__afterRender || [];
window.__afterRender.push(fpThreadDecorate);
