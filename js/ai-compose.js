/* ============================================================
   ai-compose.js · AI 发帖助手（本地智能 · 零 Key · 不编造）
   ------------------------------------------------------------
   在发帖弹窗内注入一组实用能力，数据全部来自站内真实帖子：
     1) 相似话题查重：中文二元分词 + Jaccard 相似度，避免重复发帖，
        并可直接跳到已有话题回帖。
     2) 智能标签推荐：按板块与正文关键词推荐标签，一键填入。
     3) 标题体检：检查长度 / 场景 / 提问结构，给出可执行建议。
   零外部请求、零模型密钥，失败时静默降级，绝不影响发帖本身。
   依赖：window.Net（可选）、window.Actions（可选）
   ============================================================ */
(function () {
  'use strict';

  var CACHE = { posts: [], at: 0, loading: false };

  /* ---------- 中文二元切分 + 英文数字整词 ---------- */
  var STOP = { '的':1,'了':1,'和':1,'是':1,'在':1,'有':1,'我':1,'你':1,'他':1,'们':1,'这':1,'那':1,'吗':1,'呢':1,'啊':1,'吧':1,'与':1,'及':1,'或':1,'一个':1 };
  function tokens(s) {
    var t = String(s || '').toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9]+/g, ' ');
    var out = [];
    t.split(/\s+/).forEach(function (seg) {
      if (!seg) return;
      if (/^[a-z0-9]+$/.test(seg)) { if (seg.length > 1) out.push(seg); return; }
      for (var i = 0; i < seg.length - 1; i++) {
        var bi = seg.slice(i, i + 2);
        if (!STOP[bi]) out.push(bi);
      }
    });
    return out;
  }

  function sim(a, b) {
    var A = tokens(a), B = tokens(b);
    if (!A.length || !B.length) return 0;
    var setB = {}, inter = 0;
    B.forEach(function (x) { setB[x] = 1; });
    var seen = {};
    A.forEach(function (x) {
      if (seen[x]) return;
      seen[x] = 1;
      if (setB[x]) inter++;
    });
    var uni = Object.keys(seen).length + Object.keys(setB).length - inter;
    return uni ? inter / uni : 0;
  }

  /* ---------- 读取站内真实帖子 ---------- */
  function collectLocal() {
    var arr = [];
    // Social.posts 是「post_xxx -> 帖子对象」字典；SF.posts 是数组，两者都要兼容
    try {
      if (window.Social && window.Social.posts) {
        var sp = window.Social.posts;
        if (Array.isArray(sp)) arr = arr.concat(sp);
        else Object.keys(sp).forEach(function (k) { arr.push(sp[k]); });
      }
    } catch (e) {}
    try {
      if (window.SF && Array.isArray(window.SF.posts)) arr = arr.concat(window.SF.posts);
    } catch (e) {}
    var seen = {}, out = [];
    arr.forEach(function (p) {
      if (!p || !p.title || p.deleted) return;
      var id = String(p.id || p.pid || p.title);
      if (seen[id]) return;
      seen[id] = 1;
      out.push({ id: id, title: String(p.title), body: String(p.body || ''), board: p.board || '' });
    });
    return out;
  }

  function loadPosts(cb) {
    var local = collectLocal();
    // 始终合并本地最新话题（含刚刚发布的），再叠加 /api/posts 的帖子
    if (Date.now() - CACHE.at < 60000 && CACHE.posts.length) {
      var seen0 = {}, merged0 = [];
      local.concat(CACHE.posts).forEach(function (p) {
        if (!seen0[p.id]) { seen0[p.id] = 1; merged0.push(p); }
      });
      CACHE.posts = merged0; cb(merged0); return;
    }
    if (local.length) { CACHE.posts = local; CACHE.at = Date.now(); cb(local); }
    if (CACHE.loading) return;
    CACHE.loading = true;
    var req = (window.Net && Net.req) ? Net.req('posts') : fetch('/api/posts').then(function (r) { return r.json(); });
    Promise.resolve(req).then(function (d) {
      CACHE.loading = false;
      var list = (d && (d.posts || d.list || d.items)) || [];
      if (Array.isArray(list) && list.length) {
        var merged = collectLocal();
        var seen = {};
        list.forEach(function (p) {
          var id = String(p.id || p.title);
          if (p.title && !seen[id]) {
            seen[id] = 1;
            merged.push({ id: id, title: String(p.title), body: String(p.body || ''), board: p.board || '' });
          }
        });
        CACHE.posts = merged;
        CACHE.at = Date.now();
        cb(merged);
      } else if (!CACHE.posts.length) {
        CACHE.posts = local; CACHE.at = Date.now(); cb(local);
      }
    }).catch(function () { CACHE.loading = false; cb(CACHE.posts); });
  }

  /* ---------- 标签推荐词典 ---------- */
  var LEX = [
    ['科学', '科学 实验 探究 课堂 观察 现象'],
    ['小组合作', '小组 合作 分工 讨论 协作'],
    ['实验教学', '实验 操作 器材 安全 记录'],
    ['分数应用题', '分数 应用题 单位 数学 解题'],
    ['数学', '数学 计算 几何 应用题 公式'],
    ['语文', '语文 阅读 作文 古诗 识字'],
    ['英语', '英语 单词 语法 听力 口语'],
    ['作业设计', '作业 练习 批改 反馈 分层'],
    ['班级管理', '班级 纪律 常规 评比 班干部'],
    ['家校沟通', '家长 家校 通知 沟通 回执'],
    ['德育', '德育 习惯 礼仪 班会 活动'],
    ['备课', '备课 教案 课件 教学设计'],
    ['AI工具', 'ai 人工智能 大模型 智能 助手 小丹'],
    ['编程开发', '编程 代码 python 脚本 程序'],
    ['办公技巧', 'excel word ppt 表格 文档 办公'],
    ['影音资源', '音乐 视频 电影 微课 纪录片'],
    ['学生作品', '作品 展示 学生 创作 绘画']
  ];

  function suggestTags(title, body, board, current) {
    var text = String(title || '') + ' ' + String(body || '');
    var low = text.toLowerCase();
    var out = [];
    LEX.forEach(function (pair) {
      var words = pair[1].split(' ');
      for (var i = 0; i < words.length; i++) {
        if (low.indexOf(words[i]) >= 0) { out.push(pair[0]); return; }
      }
    });
    if (board === 'tech' && out.indexOf('办公技巧') < 0 && out.indexOf('编程开发') < 0) out.push('电脑技术');
    if (board === 'media' && out.indexOf('影音资源') < 0) out.push('影音分享');
    var cur = String(current || '').split(/[,，\s]+/).filter(Boolean);
    return out.filter(function (x) { return cur.indexOf(x) < 0; }).slice(0, 5);
  }

  function titleAdvice(title, body) {
    var t = String(title || '').trim();
    var tips = [];
    if (!t) return ['先写一句标题，助手会帮你检查是否清晰、具体。'];
    if (t.length < 8) tips.push('标题偏短（' + t.length + ' 字），建议补上「场景 + 具体问题」，例如「科学课小组实验，怎么让每个孩子都动手？」');
    if (t.length > 45) tips.push('标题偏长（' + t.length + ' 字），建议压到 12–30 字，把细节放到正文。');
    if (!/怎么|如何|为什么|吗|？|\?|经验|分享|建议|讨论|求助|求教|方案/.test(t)) {
      tips.push('可以尝试点明「提问」或「分享」意图，更容易吸引同好回帖。');
    }
    if (String(body || '').trim().length < 20) tips.push('正文还比较短，补一句背景或你已经试过的办法，讨论会更深入。');
    if (!tips.length) tips.push('标题清晰、意图明确，适合发布 ✓');
    return tips;
  }

  /* ---------- 注入与渲染 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function mount() {
    var host = document.getElementById('modal-host');
    if (!host) return;
    var title = document.getElementById('cm-f-title') || document.getElementById('dz-f-title');
    if (!title || host.querySelector('.ac-bar')) return;

    var body = document.getElementById('cm-f-body') || document.getElementById('dz-f-body');
    var tags = document.getElementById('cm-f-tags');
    var row = title.parentElement;
    if (!row || !row.parentNode) return;

    var bar = document.createElement('div');
    bar.className = 'ac-bar';
    bar.innerHTML = ''
      + '<span class="ac-label">AI 发帖助手</span>'
      + '<button type="button" class="ac-btn" data-ac="dup">相似话题查重</button>'
      + '<button type="button" class="ac-btn" data-ac="tags">智能标签</button>'
      + '<button type="button" class="ac-btn" data-ac="title">标题体检</button>'
      + '<span class="ac-mode">本地智能 · 数据不出校</span>';
    row.parentNode.insertBefore(bar, row.nextSibling);

    var panel = document.createElement('div');
    panel.className = 'ac-panel';
    panel.hidden = true;
    bar.parentNode.insertBefore(panel, bar.nextSibling);

    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ac]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      var act = b.getAttribute('data-ac');
      if (act === 'dup') showDup(title, body, panel);
      else if (act === 'tags') showTags(title, body, tags, panel);
      else if (act === 'title') showTitle(title, body, panel);
    });

    // 标题输入停止后自动查重一次（轻量提示），不打断输入
    var timer = null;
    title.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (title.value.trim().length >= 6) showDup(title, body, panel, true);
      }, 700);
    });
  }

  function showDup(title, body, panel, silent) {
    var q = (title.value || '').trim();
    if (!q) { panel.hidden = false; panel.innerHTML = '<div class="ac-panel-t">相似话题查重</div>先输入标题，助手会在站内已有话题里帮你查重。'; return; }
    loadPosts(function (posts) {
      var ranked = posts.map(function (p) {
        var s = Math.max(sim(q, p.title), sim(q + ' ' + (body ? body.value : ''), p.title + ' ' + p.body) * 0.85);
        return { p: p, s: s };
      }).filter(function (x) { return x.s >= 0.16; })
        .sort(function (a, b) { return b.s - a.s; }).slice(0, 3);

      var h = '<div class="ac-panel-t">相似话题查重 · 站内 ' + posts.length + ' 条真实话题</div>';
      if (!ranked.length) {
        h += '<div class="ac-ok">未发现高度相似的话题，可以放心发起新话题。</div>';
      } else {
        h += '<div>找到 ' + ranked.length + ' 个相关话题，建议先看一眼，避免重复发帖；也可以直接去已有话题下回帖：</div>';
        h += '<ul class="ac-list">';
        ranked.forEach(function (x) {
          h += '<li class="ac-item">'
            + '<b title="' + esc(x.p.title) + '">' + esc(x.p.title) + '</b>'
            + '<span class="ac-score">相似度 ' + Math.round(x.s * 100) + '%</span>'
            + '<button type="button" class="ac-jump" data-ac-jump="' + esc(x.p.id) + '">去回帖</button>'
            + '</li>';
        });
        h += '</ul>';
      }
      panel.hidden = false;
      panel.innerHTML = h;
      panel.querySelectorAll('[data-ac-jump]').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          var id = btn.getAttribute('data-ac-jump');
          if (window.closeModal) closeModal();
          if (window.Actions && Actions['cm-open']) Actions['cm-open']({ id: id });
          else location.hash = '#/community?post=' + encodeURIComponent(id);
        });
      });
    });
  }

  function showTags(title, body, tags, panel) {
    var board = (document.querySelector('.cm-ftab.on') || {}).getAttribute
      ? document.querySelector('.cm-ftab.on').getAttribute('data-b') : '';
    var list = suggestTags(title.value, body ? body.value : '', board, tags ? tags.value : '');
    panel.hidden = false;
    if (!list.length) {
      panel.innerHTML = '<div class="ac-panel-t">智能标签</div>没找到可推荐的新标签（可能已填过，或正文关键词较少）。';
      return;
    }
    panel.innerHTML = '<div class="ac-panel-t">智能标签推荐 · 点击填入</div>'
      + '<div class="ac-tagpick">' + list.map(function (t) {
          return '<button type="button" class="ac-tag" data-ac-tag="' + esc(t) + '">+ ' + esc(t) + '</button>';
        }).join('') + '</div>';
    panel.querySelectorAll('[data-ac-tag]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (!tags) return;
        var cur = tags.value.split(/[,，\s]+/).filter(Boolean);
        var t = btn.getAttribute('data-ac-tag');
        if (cur.indexOf(t) < 0) cur.push(t);
        tags.value = cur.slice(0, 5).join(', ');
        btn.disabled = true;
        btn.textContent = '已加 ✓';
      });
    });
  }

  function showTitle(title, body, panel) {
    var tips = titleAdvice(title.value, body ? body.value : '');
    panel.hidden = false;
    panel.innerHTML = '<div class="ac-panel-t">标题体检</div>'
      + '<ul class="ac-list">' + tips.map(function (t) {
          return '<li class="ac-item"><b>' + esc(t) + '</b></li>';
        }).join('') + '</ul>';
  }

  function boot() {
    var host = document.getElementById('modal-host');
    if (!host) return;
    var mo = new MutationObserver(function () { mount(); });
    mo.observe(host, { childList: true, subtree: true });
    mount();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
