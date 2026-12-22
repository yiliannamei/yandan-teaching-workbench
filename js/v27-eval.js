/* ==========================================================
   v27-eval.js · AI 评测看板 / 管理员模型开关 / 流量治理提示
   ----------------------------------------------------------
   · GET /api/ai/eval              评测指标与样例（失败显示"待同步"）
   · GET|POST /api/ai/provider     管理员配置（密钥不入库不回显）
   · GET /api/usage                用量与 70% / 90% 预警条
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || !window.Actions || !window.App) return;
  var EV = window.EV27 = { eval: null, usage: null, provider: null, fail: {} };
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function ic(n){ return window.icon ? window.icon(n) : ''; }
  function online(){ return !!(window.Net && Net.mode === 'server'); }
  function api(path, opt){
    if(!online()) return Promise.resolve(null);
    var k = (opt && opt.method || 'GET') + ' ' + path;
    if(EV.fail[k] && Date.now() < EV.fail[k]) return Promise.resolve(null);
    return Net.req(path, opt || {}).then(function(d){
      if(!d || !d.ok){ EV.fail[k] = Date.now() + 45000; return null; }
      return d;
    }).catch(function(){ EV.fail[k] = Date.now() + 45000; return null; });
  }
  function pct(n){ return Math.round((Number(n) || 0) * 100); }
  function fmtBytes(n){
    n = Number(n) || 0;
    return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1024).toFixed(1) + ' KB';
  }

  /* ---------- 评测看板 ---------- */
  function evalHtml(){
    var d = EV.eval;
    if(!d) return '<section class="card v27-eval"><div class="card-h"><div class="card-t">' + ic('chart') + 'AI 评测看板 <small>等待后端同步</small></div></div>'
      + '<div class="empty" style="padding:24px">评测服务暂未就绪，本地演示仍可使用「一拍即备课」。</div></section>';
    var cases = Array.isArray(d.cases) ? d.cases.slice(0, 4) : [];
    return '<section class="card v27-eval"><div class="card-h"><div class="card-t">' + ic('chart') + 'AI 评测看板 <small>离线评测优先 · 真实样例可追溯</small></div>'
      + '<span class="v27-badge">共 ' + (d.total || 0) + ' 题</span></div>'
      + '<div class="v27-metrics">'
      + '<div><b>' + pct(d.hit_rate) + '%</b><span>命中率</span></div>'
      + '<div><b>' + pct(d.citation_rate) + '%</b><span>引用率</span></div>'
      + '<div><b>' + pct(d.hallucination_rate) + '%</b><span>幻觉率</span></div>'
      + '<div><b>' + pct(d.blocked_rate) + '%</b><span>安全拦截率</span></div>'
      + '</div>'
      + (cases.length ? '<div class="v27-cases"><h4>评测样例</h4>' + cases.map(function(c){
          return '<div class="v27-case"><b>' + esc(c.question || c.q || '样例') + '</b>'
            + '<p>' + esc((c.answer || c.a || '').slice(0, 140)) + '</p>'
            + '<small>' + esc(c.result || c.status || (c.hit ? '命中' : '待核')) + '</small></div>';
        }).join('') + '</div>' : '<p class="v27-note">暂无评测样例，老师提问并审核后会自动累积。</p>')
      + '</section>';
  }
  function appendEval(viewName){
    if(!window.Views || !Views[viewName]) return;
    var orig = Views[viewName];
    Views[viewName] = function(){
      var html = orig.apply(this, arguments);
      if(!EV.eval){
        api('ai/eval').then(function(d){ if(d){ EV.eval = d; if(App.route === viewName) App.render(); } });
      }
      return (typeof html === 'string' ? html : '') + evalHtml();
    };
  }
  appendEval('impact');
  appendEval('evidence');

  /* ---------- 管理员模型开关 ---------- */
  function isAdmin(){
    if(!window.Net) return false;
    if(typeof Net.isAdmin === 'function' && Net.isAdmin()) return true;
    return Net.isAdmin === true || !!(Net.me && /admin|schooladmin/.test(Net.me.role || ''));
  }
  function providerHtml(){
    var admin = isAdmin();
    if(!admin) return '';
    var d = EV.provider || {};
    return '<section class="card v27-provider" id="v27-provider"><div class="card-h"><div class="card-t">' + ic('gear') + 'AI 模型接入（管理员）</div></div>'
      + '<p class="v27-note">密钥不入库、不回显：请由管理员在服务器环境变量或本机配置文件中设置；这里只保存开关、地址与模型名。</p>'
      + '<div class="v27-fields">'
      + '<label><span>启用外部模型</span><input type="checkbox" id="pv-enabled" ' + (d.enabled ? 'checked' : '') + ' /></label>'
      + '<label><span>接口地址 Base URL</span><input id="pv-base" value="' + esc(d.base_url || '') + '" placeholder="https://…/v1" /></label>'
      + '<label><span>模型名</span><input id="pv-model" value="' + esc(d.model || '') + '" placeholder="例如 qwen-plus" /></label>'
      + '<label><span>知情同意说明</span><input id="pv-consent" value="' + esc(d.consent || '') + '" placeholder="仅校内公开资料出校" /></label>'
      + '</div>'
      + '<div class="v27-btns"><button type="button" class="btn sm primary" data-act="pv-save">保存配置</button>'
      + '<span class="v27-badge ' + (d.enabled ? 'ai' : '') + '">' + (d.enabled ? '外部模型已开启' : '当前：本地规则引擎') + '</span></div></section>';
  }
  if(window.Views && Views.admin){
    var _admin = Views.admin;
    Views.admin = function(){
      var html = _admin.apply(this, arguments);
      if(isAdmin() && !EV.provider){
        api('ai/provider').then(function(d){ if(d){ EV.provider = d.provider || d; if(App.route === 'admin' || App.route === 'adminhub') App.render(); } });
      }
      return providerHtml() + (typeof html === 'string' ? html : '');
    };
  }
  Actions['pv-save'] = function(){
    if(!isAdmin()){ if(window.toast) toast('仅管理员可修改模型配置'); return; }
    var g = function(id){ var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    var ck = document.getElementById('pv-enabled');
    var body = {
      enabled: !!(ck && ck.checked), base_url: g('pv-base'),
      model: g('pv-model'), consent: g('pv-consent')
    };
    api('ai/provider', { method: 'POST', body: body }).then(function(d){
      if(!d){ if(window.toast) toast('配置暂未保存（后端未就绪）'); return; }
      EV.provider = d.provider || d || body;
      if(window.toast) toast('模型配置已保存（密钥仍由环境变量管理）');
      App.render();
    });
  };

  /* ---------- 流量治理：全局预警条 ---------- */
  function usageHtml(){
    var u = EV.usage;
    if(!u) return '';
    var level = u.warn_level || 'ok';
    var label = level === 'red' ? '红色预警（≥90%）' : level === 'yellow' ? '黄色预警（≥70%）' : '正常';
    var pctUsed = Math.min(100, Math.max(0, Math.round((Number(u.bytes_out) || 0) / (1024 * 1024 * 1024) * 100)));
    var width = Math.max(pctUsed, level === 'red' ? 90 : level === 'yellow' ? 70 : 4);
    return '<div class="v27-usage ' + level + '" role="status">'
      + '<b>' + ic('cloud') + '本月流量 · ' + esc(u.month || '') + ' · ' + label + '</b>'
      + '<span>出站 ' + fmtBytes(u.bytes_out) + ' · 请求 ' + (u.requests || 0) + ' 次 · 已用 ' + pctUsed + '% / 1 GB</span>'
      + '<span class="v27-usage-bar" aria-hidden="true"><i style="width:' + width + '%"></i><em class="y70"></em><em class="r90"></em></span></div>';
  }
  function injectUsage(){
    var old = document.getElementById('v27-usage'); if(old) old.remove();
    var host = document.getElementById('view'); if(!host) return;
    var html = usageHtml(); if(!html) return;
    var el = document.createElement('div'); el.innerHTML = html;
    host.insertBefore(el.firstChild, host.firstChild);
  }
  function loadUsage(){
    api('usage').then(function(d){ if(d){ EV.usage = d; injectUsage(); } });
  }
  var _render = App.render.bind(App);
  App.render = function(){
    var r = _render.apply(this, arguments);
    setTimeout(injectUsage, 0);
    return r;
  };
  loadUsage();
  setInterval(loadUsage, 120000);
})();
