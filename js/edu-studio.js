/* =============================================================
   教学工坊 · v28.0   11 个真实可交互教学模块
   - 零外部依赖、所有输入转义、作品可保存 / 下载 / 发布到论坛
   - 论文式数据色（色盲安全 6 色）+ 直标 + 网格线，WCAG AA
   - v28：每个模块一键示范生成、可读正文发到本页讨论区、作品库预览摘要
   ============================================================= */
(function(){
  'use strict';
  var NS = 'v23', PREFIX = 'edu_art|';
  var CAT = ['#087971','#955900','#804CAB','#C6CC63','#74D1FF','#FFA4CC'];
  var MODS = [
    { id:'viz',      no:'01', t:'评奖级可视化工具' },
    { id:'game',     no:'02', t:'展示级互动游戏' },
    { id:'sim',      no:'03', t:'仿真教学场景' },
    { id:'course',   no:'04', t:'高阶交互课件' },
    { id:'exam',     no:'05', t:'个性化原创命题' },
    { id:'diag',     no:'06', t:'错题归因诊断' },
    { id:'intervene',no:'07', t:'学困生干预方案' },
    { id:'pbl',      no:'08', t:'跨学科 PBL 设计' },
    { id:'daily',    no:'09', t:'日常可视化小工具' },
    { id:'quick',    no:'10', t:'随堂互动小游戏' },
    { id:'asset',    no:'11', t:'基础素材生成' }
  ];
  var S = { mod:'viz', sub:'', data:{}, state:{}, arts:[], demo:[], slide:0, game:null, examSeed:0 };

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];
    });
  }
  function v(id){ var e=document.getElementById(id); return e ? e.value.trim() : ''; }
  function setHTML(id, h){ var e=document.getElementById(id); if(e) e.innerHTML=h; }
  function toast(msg){
    var t=document.createElement('div'); t.className='es-toast'; t.textContent=msg;
    document.body.appendChild(t); setTimeout(function(){ t.remove(); }, 3200);
  }
  function meName(){
    return (window.Net && Net.me && Net.me.name) || (window.S && S.me && S.me.name) || '教师';
  }
  function zoneBoard(){
    var z = window.Discuss && Discuss.ZONES && Discuss.ZONES.edustudio;
    return (z && z.board) || 'edu';
  }
  function boot(){
    if(!window.Net || !Net.req) return;
    Net.req('kv?ns=' + encodeURIComponent(NS)).then(function(r){
      var d = (r && r.data) || {};
      S.arts = Object.keys(d).filter(function(k){ return k.indexOf(PREFIX)===0; })
        .map(function(k){ return d[k]; }).filter(Boolean)
        .sort(function(a,b){ return String(b.at||'').localeCompare(String(a.at||'')); });
      initDemos();
      App.render();
    }).catch(function(){
      initDemos();
      App.render();
    });
  }
  function initDemos(){
    S.demo = [
      { id:'demo-viz', type:'viz', title:'示范 · 五（2）班单元测评各维度得分率',
        summary:'条形图 + 网格线 + 直标数值，采用色盲安全 6 色与数据表回退；概念理解 88、计算能力 76、应用迁移 69、审题习惯 82、表达规范 91，可直接改数据生成评奖级图表。',
        payload:{ title:'五（2）班单元测评各维度得分率', kind:'bar',
          rows:'概念理解，88\n计算能力，76\n应用迁移，69\n审题习惯，82\n表达规范，91' },
        at:'2026-12-23', author:'教学工坊', demo:true },
      { id:'demo-pbl', type:'pbl', title:'示范 · 校园雨水花园跨学科 PBL',
        summary:'科学 + 数学 + 语文 + 美术，围绕校园雨水收集与利用给出驱动性问题、子问题链、5 阶段课时安排与 4 维度 4 级评价量规，适合五年级 3 周项目化学习。',
        payload:{ topic:'校园雨水花园设计', subs:'科学,数学,语文,美术', grade:'五年级', weeks:'3',
          questions:'校园哪些区域在暴雨时容易积水？\n一平方米花园能滞蓄多少雨水？\n怎样用图表和倡议书说服校方？\n如何兼顾美观、造价与后期维护？' },
        at:'2026-12-23', author:'教学工坊', demo:true },
      { id:'demo-diag', type:'diag', title:'示范 · 五年级分数应用题错题归因',
        summary:'按概念性、程序性、审题、计算、迁移五类归因统计 31 次错题，定位单位“1”找错与等量关系列错为首要薄弱点，并给出概念建模、三步审题与微专题巩固建议。',
        payload:{ topic:'五年级分数应用题',
          rows:'单位“1”找错，概念性错误，9\n等量关系列错，程序性错误，7\n漏看“比…多”，审题偏差，5\n通分算错，计算失误，6\n变式不会迁移，迁移困难，4' },
        at:'2026-12-23', author:'教学工坊', demo:true }
    ];
  }
  function saveArt(type, title, summary, payload){
    if(!window.Net || !Net.req){ toast('当前为离线模式，请使用下载功能保存'); return; }
    var rec = {
      id: PREFIX + Date.now().toString(36) + Math.random().toString(36).slice(2,5),
      type: type, title: title, summary: summary, payload: payload,
      author: meName(), at: new Date().toISOString()
    };
    Net.req('kv', { method:'POST', body:{ ns:NS, k:rec.id, v:rec } }).then(function(r){
      if(!r || !r.ok) throw new Error((r && r.error) || '保存失败');
      S.arts.unshift(rec); toast('已保存到教学工坊作品库'); render();
    }).catch(function(e){ toast('保存失败：' + e.message); });
  }
  function publish(zone, title, body, tags){
    if(window.Net && Net.mode === 'server' && !Net.me){
      toast('请先登录，登录后即可发布到「教学工坊 · 讨论区」');
      if(window.Actions && Actions['net-login']) Actions['net-login']();
      return;
    }
    if(window.Net && Net.mode === 'server' && Net.can && !Net.can('post')){
      toast('当前账号没有发帖权限，请联系管理员'); return;
    }
    if(window.Discuss && typeof window.Discuss.publishToZone === 'function'){
      try{
        return window.Discuss.publishToZone(zone, title, body, tags).then(function(){
          toast('已发布到「教学工坊 · 讨论区」，欢迎同事回帖');
          if(window.App && App.render) App.render();
        }).catch(function(e){ toast('发布失败：' + (e && e.message || '请稍后重试')); });
      }catch(e){ /* 接口签名不兼容时回退到内置发布 */ }
    }
    if(!window.Social || !Social.putPost){ toast('社区模块未就绪'); return; }
    var now = new Date().toISOString();
    var p = {
      id:'p_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),
      board: zoneBoard(), zone: zone || 'edustudio',
      title:String(title).slice(0,120),
      body:String(body).slice(0,6000), tags:tags||['教学工坊'],
      author:meName(), at:now, updatedAt:now,
      likes:[], reacts:{}, views:0, attach:null, attaches:[]
    };
    Social.putPost(p).then(function(){
      toast('已发布到「教学工坊 · 讨论区」，欢迎同事回帖');
      /* 社区首次加载可能与发帖并发，补一次延后重绘避免新帖被旧快照覆盖 */
      var refresh=function(){
        if(window.Social && Social.posts && !Social.posts[p.id]) Social.posts[p.id]=p;
        if(window.App && App.render) App.render();
      };
      refresh();
      setTimeout(refresh, 450);
    }).catch(function(e){ toast('发布失败：' + e.message); });
  }
  function download(name, content, mime){
    var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 3000);
    toast('已下载 ' + name);
  }
  function named(id){ return MODS.filter(function(m){ return m.id===id; })[0] || MODS[0]; }
  function actions(type, extra){
    return '<div class="es-mod-actions">' +
      '<button class="es-btn es-btn-demo es-btn-sm" data-es="demo-run" data-type="'+type+'">一键示范生成</button>' +
      (extra||'') +
      '<button class="es-btn es-btn-sm" data-es="save" data-type="'+type+'">保存到工坊</button>' +
      '<button class="es-btn es-btn-sm es-btn-p" data-es="publish" data-type="'+type+'">发布到论坛</button></div>';
  }
  function outHead(title, cap){
    return '<div class="es-out-h"><h3>'+esc(title)+'</h3><span>'+esc(cap||'')+'</span></div>';
  }

  /* ---------------- 11 个模块的真实教学示范数据集 ---------------- */
  var DEMOS = {
    viz:function(){ S.mod='viz'; S.data.viz={
      title:'五（2）班单元测评各维度得分率', kind:'bar',
      rows:'概念理解，88\n计算能力，76\n应用迁移，69\n审题习惯，82\n表达规范，91' }; },
    game:function(){ S.mod='game'; S.state.game={
      theme:'food', level:1, score:100, err:0, done:[], step:0, idx:0, picked:null, basket:[] }; },
    sim:function(){ S.mod='sim'; S.data.sim={
      scene:'ohm', u:12, r:6, ph:7, acid:5, base:5, votes:'12,9,4' }; },
    course:function(){ S.mod='course'; S.data.course={
      title:'五年级《分数的意义》', subject:'数学', grade:'五年级', hours:'1', kind:'新授课',
      decl:'从分月饼到分图形，建立单位“1”的模型。',
      points:'把整体看作单位“1”\n平均分若干份，取其中一份或几份\n分数单位与分子分母的含义\n用分数表示部分与整体的关系',
      quiz:'判断单位“1”时，第一步应该做什么？' }; },
    exam:function(){ S.mod='exam'; S.examSeed=0; S.data.exam={
      title:'五年级数学《分数加减法》分层试卷', grade:'五年级', subject:'数学',
      ks:'同分母分数加减法,异分母分数加减法,通分,分数意义,结果约分,解决问题', n:6 }; },
    diag:function(){ S.mod='diag'; S.data.diag={
      topic:'五年级分数应用题',
      rows:'单位“1”找错，概念性错误，9\n等量关系列错，程序性错误，7\n漏看“比…多”，审题偏差，5\n通分算错，计算失误，6\n变式不会迁移，迁移困难，4' }; },
    intervene:function(){ S.mod='intervene'; S.data.iv={
      name:'四年级计算薄弱学生（代号 S-04）', focus:'计算薄弱',
      base:56, homework:62, join:55, t1:52, t2:58, t3:63 }; },
    pbl:function(){ S.mod='pbl'; S.data.pbl={
      topic:'校园雨水花园设计', subs:'科学,数学,语文,美术', grade:'五年级', weeks:'3',
      questions:'校园哪些区域在暴雨时容易积水？\n一平方米花园能滞蓄多少雨水？\n怎样用图表和倡议书说服校方？\n如何兼顾美观、造价与后期维护？' }; },
    daily:function(){ S.mod='daily'; S.state.daily={
      sub:'rank', title:'五（2）班课堂表现积分榜与值日轮转表',
      names:'张丽娟,李伟,陈晓,王芳,赵磊,刘敏,周航,林小雨,陈一鸣,王主任',
      picked:'', groups:'', score:{'第一组':14,'第二组':11,'第三组':16,'第四组':12},
      duty:['周一：张丽娟、李伟','周二：陈晓、王芳','周三：赵磊、刘敏','周四：周航、林小雨','周五：陈一鸣、王主任'],
      left:300, running:false }; },
    quick:function(){ S.mod='quick'; S.state.quick={
      sub:'quiz', title:'五（2）班随堂抢答与计时器',
      q:'“单位 1”在分数应用题中指什么？', a:'一个整体（可以是单个物体，也可以是多个物体组成的整体）',
      pts:6, votes:{'A 理解并会举例':6,'B 听说过但不熟':3,'C 完全不懂':1},
      chain:'春天', used:[], show:true, left:60, running:false }; },
    asset:function(){ S.mod='asset'; S.data.asset={
      kind:'board', demoPack:true, title:'五（2）班 · 书香伴我成长',
      name:'燕丹学校五（2）班', note:'读书节课堂板书 · 让阅读成为每天的习惯',
      date:'2026年12月', student:'林小雨', award:'阅读之星' }; }
  };

  /* ---------------- 01 评奖级可视化工具 ---------------- */
  function parseRows(txt){
    return String(txt||'').split(/\r?\n/).map(function(l){ return l.trim(); }).filter(Boolean).map(function(l){
      var p=l.split(/[,，\t]/); return { label:(p[0]||'').trim(), val:Number(p[1]) };
    }).filter(function(r){ return r.label && isFinite(r.val); }).slice(0,12);
  }
  function chartSVG(rows, title, kind){
    if(!rows.length) return '';
    var max = Math.max.apply(null, rows.map(function(r){ return Math.abs(r.val); })) || 1;
    var step = Math.pow(10, Math.floor(Math.log10(max)));
    var top = Math.ceil(max/step)*step;
    var W=720, H=340, L=54, R=24, T=30, B=64, iw=W-L-R, ih=H-T-B;
    var g='';
    for(var k=0;k<=4;k++){
      var y=T+ih-ih*k/4, val=(top*k/4);
      g+='<line x1="'+L+'" y1="'+y.toFixed(1)+'" x2="'+(W-R)+'" y2="'+y.toFixed(1)+'" stroke="#E8D4DE" stroke-width="1"/>'+
         '<text x="'+(L-8)+'" y="'+(y+4).toFixed(1)+'" text-anchor="end" font-size="11" fill="#5E5563">'+esc(val.toFixed(val<10?1:0))+'</text>';
    }
    var body='';
    if(kind==='line'){
      var pts=rows.map(function(r,i){
        var x=rows.length===1?L+iw/2:L+iw*i/(rows.length-1);
        var y=T+ih-ih*(Math.max(0,r.val)/top);
        return {x:x,y:y,r:r};
      });
      body+='<polyline fill="none" stroke="'+CAT[0]+'" stroke-width="2.5" points="'+pts.map(function(p){return p.x.toFixed(1)+','+p.y.toFixed(1);}).join(' ')+'"/>';
      pts.forEach(function(p,i){
        body+='<circle cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="5" fill="'+CAT[i%CAT.length]+'" stroke="#FFFFFF" stroke-width="1.5"/>'+
          '<text x="'+p.x.toFixed(1)+'" y="'+(p.y-12).toFixed(1)+'" text-anchor="middle" font-size="12" font-weight="700" fill="#2B2430">'+esc(p.r.val)+'</text>'+
          '<text x="'+p.x.toFixed(1)+'" y="'+(H-B+22)+'" text-anchor="middle" font-size="12" fill="#2B2430">'+esc(p.r.label)+'</text>';
      });
    }else{
      var bw=Math.min(72, iw/rows.length*0.56);
      rows.forEach(function(r,i){
        var cx=L+iw*(i+0.5)/rows.length, h=ih*Math.max(0,r.val)/top, y=T+ih-h;
        body+='<rect x="'+(cx-bw/2).toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+h.toFixed(1)+'" rx="2" fill="'+CAT[i%CAT.length]+'"/>'+
          '<text x="'+cx.toFixed(1)+'" y="'+(y-8).toFixed(1)+'" text-anchor="middle" font-size="12" font-weight="700" fill="#2B2430">'+esc(r.val)+'</text>'+
          '<text x="'+cx.toFixed(1)+'" y="'+(H-B+22)+'" text-anchor="middle" font-size="12" fill="#2B2430">'+esc(r.label)+'</text>';
      });
    }
    return '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(title)+'">'+
      '<title>'+esc(title)+'</title><desc>'+esc(rows.map(function(r){return r.label+' '+r.val;}).join('；'))+'</desc>'+
      '<text x="'+L+'" y="18" font-size="14" font-weight="700" fill="#2B2430">'+esc(title)+'</text>'+g+body+'</svg>'+
      '<table class="es-table" style="margin-top:10px"><thead><tr><th>类别</th><th>数值</th></tr></thead><tbody>'+
      rows.map(function(r){ return '<tr><td>'+esc(r.label)+'</td><td>'+esc(r.val)+'</td></tr>'; }).join('')+'</tbody></table>';
  }
  function viewViz(){
    if(!S.data.viz) DEMOS.viz();
    var d = S.data.viz;
    var svg = chartSVG(parseRows(d.rows), d.title, d.kind);
    return '<div class="es-form">'+
      '<div class="es-field span"><label for="es-viz-title">图表标题</label><input class="es-input" id="es-viz-title" value="'+esc(d.title)+'"></div>'+
      '<div class="es-field"><label for="es-viz-kind">图表类型</label><select class="es-select" id="es-viz-kind">'+
        '<option value="bar"'+(d.kind==='bar'?' selected':'')+'>条形图（直标 + 网格线）</option>'+
        '<option value="line"'+(d.kind==='line'?' selected':'')+'>折线图（趋势对照）</option></select></div>'+
      '<div class="es-field"><label for="es-viz-rows">数据（每行「标签，数值」，≤12 组）</label><textarea class="es-textarea" id="es-viz-rows">'+esc(d.rows)+'</textarea></div>'+
      '</div><button class="es-btn es-btn-p" data-es="viz-run">生成图表</button>'+
      '<div class="es-out">'+outHead('图表预览','色盲安全 6 色 · 网格线 + 数值直标 + 数据表回退')+
      (svg?'<div class="es-chart">'+svg+'<div class="es-chart-cap">图形带 title/desc 与数据表回退，可直接嵌入课件或打印参评。</div></div>'+
        '<div class="es-mod-actions" style="margin-top:12px"><button class="es-btn es-btn-sm" data-es="viz-dl">下载 SVG</button></div>'
        :'<div class="es-empty"><b>还没有可绘制的数据</b>请按「标签,数值」格式至少输入一组数据</div>')+'</div>';
  }
  function runViz(){
    S.data.viz={ title:v('es-viz-title')||'数据对照图', kind:v('es-viz-kind'), rows:v('es-viz-rows') };
    render();
  }
  function vizDownload(){
    var d=S.data.viz, svg=chartSVG(parseRows(d.rows), d.title, d.kind);
    var m=svg.match(/<svg[\s\S]*?<\/svg>/); download('评奖级图表.svg', m?m[0]:'', 'image/svg+xml;charset=utf-8');
  }

  /* ---------------- 02 展示级互动游戏（4 关情境） ---------------- */
  var GAME_THEMES = {
    food:{ name:'小小店员成长记 · 健康饮食', story:'阳光超市新开业，应聘小小店员，通过四关成为金牌店员。',
      items:[['米饭','谷物'],['面包','谷物'],['鸡肉','蛋白质'],['鸡蛋','蛋白质'],['青菜','蔬菜'],['胡萝卜','蔬菜'],['苹果','水果'],['香蕉','水果']],
      q:[{q:'哪种食物属于谷物货架？',o:['米饭','青菜','苹果','鸡肉'],a:0},{q:'想要补充蛋白质，应选哪一样？',o:['香蕉','鸡蛋','胡萝卜','面包'],a:1},
         {q:'下面哪一组全是蔬菜？',o:['苹果、香蕉','米饭、面包','青菜、胡萝卜','鸡肉、鸡蛋'],a:2},{q:'健康餐盘里应当包含什么？',o:['只吃肉','只吃水果','谷物+蛋白质+蔬果','只喝饮料'],a:3}] },
    english:{ name:'魔法图书馆 · 文具与课本', story:'魔法图书馆找书、整理书架，成为图书小管理员。',
      items:[['pen','文具'],['ruler','文具'],['notebook','书本'],['dictionary','书本'],['storybook','书本'],['pencil','文具'],['map','资料'],['atlas','资料']],
      q:[{q:'Which one is a stationery(文具)?',o:['dictionary','pen','atlas','storybook'],a:1},{q:'找一本可以查单词的书：',o:['ruler','pencil','dictionary','map'],a:2},
         {q:'Put "notebook" on which shelf?',o:['书本','文具','资料','玩具'],a:0},{q:'Which sentence is right?',o:['I am a ruler.','This is my pen.','They is map.','Book are pen.'],a:1}] },
    science:{ name:'校园安全实验室 · 分类与规范', story:'实验室开放日，完成安全辨识与器材归位，获得实验小卫士认证。',
      items:[['护目镜','防护'],['手套','防护'],['烧杯','玻璃'],['量筒','玻璃'],['滴管','玻璃'],['灭火器','安全'],['急救箱','安全'],['试管','玻璃']],
      q:[{q:'加热实验前必须佩戴？',o:['护目镜','耳机','手套（随意）','帽子'],a:0},{q:'量取液体体积应使用？',o:['烧杯','量筒','试管','滴管'],a:1},
         {q:'器材应放到哪个区域？烧杯 →',o:['防护','玻璃','安全','资料'],a:1},{q:'发生小烫伤首先应？',o:['继续实验','用冷水冲并报告老师','用手涂抹','隐瞒'],a:1}] }
  };
  function initGame(){
    var g=S.state.game;
    if(!g){ g={ theme:'food', level:1, score:100, err:0, done:[], step:0, idx:0, picked:null }; S.state.game=g; }
    return g;
  }
  function viewGame(){
    var g=initGame(), T=GAME_THEMES[g.theme], q=T.q[g.idx%T.q.length];
    var lvNames=['词汇认知 · 仓库找货','分类整理 · 货架入架','任务执行 · 清单核对','复习巩固 · 店长考核'];
    var stage='';
    if(g.level===1){
      stage='<p class="es-note">'+esc(T.story)+' <b>关卡 1：'+esc(lvNames[0])+'</b> —— 找到属于「'+esc(T.items[g.idx%T.items.length][1])+'」的物件。</p>'+
        '<div class="es-opts">'+T.items.slice(0,4).map(function(it,i){
          var pick=g.picked===i;
          return '<button class="es-opt '+(pick?(it[1]===T.items[g.idx%T.items.length][1]?'ok':'bad'):'')+'" data-es="g-item" data-i="'+i+'" '+(pick?'disabled':'')+'>'+esc(it[0])+'</button>';
        }).join('')+'</div>';
    }else if(g.level===2){
      var it=T.items[g.idx%T.items.length];
      stage='<p class="es-note"><b>关卡 2：'+esc(lvNames[1])+'</b> —— 把「'+esc(it[0])+'」放到正确的货架。</p>'+
        '<div class="es-opts">'+Array.from(new Set(T.items.map(function(x){return x[1];}))).map(function(cat,i){
          var pick=g.picked===i;
          return '<button class="es-opt '+(pick?(cat===it[1]?'ok':'bad'):'')+'" data-es="g-cat" data-v="'+esc(cat)+'" data-i="'+i+'" '+(pick?'disabled':'')+'>'+esc(cat)+' 货架</button>';
        }).join('')+'</div>';
    }else if(g.level===3){
      var need=T.items.slice(0,4).map(function(x){return x[0];});
      stage='<p class="es-note"><b>关卡 3：'+esc(lvNames[2])+'</b> —— 按清单依次点击 Collect：'+esc(need.join(' / '))+'</p>'+
        '<div class="es-opts">'+T.items.slice(0,6).map(function(x,i){
          var got=(g.basket||[]).indexOf(x[0])>-1;
          return '<button class="es-opt '+(got?'ok':'')+'" data-es="g-buy" data-v="'+esc(x[0])+'" '+(got?'disabled':'')+'>'+esc(x[0])+(got?' ✓':'')+'</button>';
        }).join('')+'</div>';
    }else{
      stage='<p class="es-note"><b>关卡 4：'+esc(lvNames[3])+'</b> —— 综合考核第 '+(g.idx+1)+' / '+T.q.length+' 题</p>'+
        '<p style="font-weight:700;font-size:16px">'+esc(q.q)+'</p><div class="es-opts">'+
        q.o.map(function(o,i){ var pick=g.picked===i;
          return '<button class="es-opt '+(pick?(i===q.a?'ok':'bad'):'')+'" data-es="g-q" data-i="'+i+'" '+(pick?'disabled':'')+'>'+esc(o)+'</button>';
        }).join('')+'</div>';
    }
    var rating = g.err<=1?'⭐⭐⭐ 金牌':(g.err<=3?'⭐⭐ 优秀':(g.err<=5?'⭐ 良好':'💪 继续练习'));
    var done = g.done.indexOf(g.level)>-1;
    return '<div class="es-form">'+
      '<div class="es-field"><label for="es-g-theme">情境主题</label><select class="es-select" id="es-g-theme">'+
        Object.keys(GAME_THEMES).map(function(k){return '<option value="'+k+'"'+(g.theme===k?' selected':'')+'>'+esc(GAME_THEMES[k].name)+'</option>';}).join('')+
      '</select></div><div class="es-field"><label>闯关规则</label><div class="hint">4 关递进（认知→分类→任务→考核），每次错误扣 15 分，支持随时重置反复练习。</div></div></div>'+
      '<div class="es-levels">'+lvNames.map(function(n,i){
        return '<button data-es="g-level" data-l="'+(i+1)+'" aria-current="'+(g.level===i+1)+'" class="'+(g.done.indexOf(i+1)>-1?'done':'')+'">'+(i+1)+'. '+esc(n)+'</button>';
      }).join('')+'</div>'+
      '<div class="es-stage"><div class="es-stage-bar"><span class="es-live">得分 <b>'+Math.max(0,g.score)+'</b> · 错误 <b>'+g.err+'</b> 次 · 评级 <b>'+esc(rating)+'</b></span>'+
        '<button class="es-btn es-btn-sm" data-es="g-reset">重新开始</button></div>'+stage+
        (g.fb?'<div class="es-feedback '+g.fb.k+'">'+esc(g.fb.t)+'</div>':'')+
        '<div class="es-mod-actions" style="margin-top:14px">'+
        (done?'<button class="es-btn es-btn-sm" data-es="g-next">进入下一关 →</button>':'')+
        '<button class="es-btn es-btn-sm" data-es="g-advance">下一题 / 完成本关</button></div></div>';
  }
  function gErr(g,msg){ g.err++; g.score=Math.max(0,g.score-15); g.fb={k:'bad',t:'❌ '+msg+'（扣 15 分）'}; render(); }
  function gOk(g,msg){ g.fb={k:'ok',t:'✓ '+msg}; g.idx++; g.picked=null;
    if(g.idx>=4){ g.done.push(g.level); g.fb={k:'ok',t:'✓ '+msg+'　本关完成！可进入下一关或重玩。'}; }
    render();
  }
  function gameClick(el){
    var g=initGame(), T=GAME_THEMES[g.theme], act=el.getAttribute('data-es');
    if(act==='g-level'){ g.level=Number(el.getAttribute('data-l')); g.idx=0; g.picked=null; g.fb=null; g.basket=[]; render(); return; }
    if(act==='g-reset'){ S.state.game=null; initGame(); render(); return; }
    if(act==='g-next'){ g.level=Math.min(4,g.level+1); g.idx=0; g.picked=null; g.fb=null; g.basket=[]; render(); return; }
    if(act==='g-advance'){ g.idx++; g.picked=null; g.fb=null; g.basket=[]; render(); return; }
    var i=Number(el.getAttribute('data-i')||0);
    if(act==='g-item'){
      var target=T.items[g.idx%T.items.length]; g.picked=i;
      if(T.items[i][1]===target[1]) gOk(g,'找对了！'+target[0]+' 属于'+target[1]);
      else gErr(g,'这是 '+T.items[i][0]+'，再想想 '+target[1]+' 区');
    }else if(act==='g-cat'){
      var it=T.items[g.idx%T.items.length], cat=el.getAttribute('data-v'); g.picked=i;
      if(cat===it[1]) gOk(g,'分类正确：'+it[0]+' → '+cat);
      else gErr(g,it[0]+' 不属于 '+cat);
    }else if(act==='g-buy'){
      var val=el.getAttribute('data-v'); g.basket=g.basket||[];
      if(g.basket.indexOf(val)<0) g.basket.push(val);
      var need=T.items.slice(0,4).map(function(x){return x[0];});
      if(g.basket.length>=need.length){ g.done.push(3); g.fb={k:'ok',t:'✓ 购物清单完成，收银结算成功！'}; }
      else g.fb={k:'ok',t:'已加入购物车：'+val+'（'+g.basket.length+'/'+need.length+'）'};
      render();
    }else if(act==='g-q'){
      var q=T.q[g.idx%T.q.length]; g.picked=i;
      if(i===q.a) gOk(g,'回答正确！'); else gErr(g,'正确答案是：'+q.o[q.a]);
    }
  }

  /* ---------------- 03 仿真教学场景 ---------------- */
  function viewSim(){
    if(!S.data.sim) DEMOS.sim();
    var d=S.data.sim;
    var out='';
    if(d.scene==='ohm'){
      var I=d.r>0?(d.u/d.r):0, P=d.u*I;
      out=outHead('欧姆定律实时仿真','I = U / R · P = U × I')+
        '<div class="es-chart">'+chartSVG([{label:'电流 I (A)',val:Number(I.toFixed(2))},{label:'功率 P (W)',val:Number(P.toFixed(2))}],'U='+d.u+'V / R='+d.r+'Ω 的电路响应','bar')+'</div>'+
        '<div class="es-feedback ok">现象解释：串联电路电压 '+d.u+' V、电阻 '+d.r+' Ω 时，电流约 '+I.toFixed(2)+' A，灯泡功率 '+P.toFixed(2)+' W。'+
        '保持电压不变增大电阻，电流按反比减小。<br>课堂追问：若把电阻降为一半，电流和功率分别变成多少？</div>';
    }else if(d.scene==='ph'){
      var net=d.base-d.acid, ph=net>0?7+Math.log10(net+1):(net<0?7-Math.log10(Math.abs(net)+1):7);
      out=outHead('酸碱中和仿真','强酸强碱等体积混合近似模型（教学示意）')+
        '<div class="es-bars">'+[['酸 H⁺',d.acid,CAT[1]],['碱 OH⁻',d.base,CAT[0]]].map(function(x){
          return '<div class="es-bar"><span>'+x[0]+'</span><div class="es-bar-track"><div class="es-bar-fill" style="width:'+Math.min(100,x[1]*10)+'%;background:'+x[2]+'"></div></div><span class="es-bar-val">'+x[1]+' mL</span></div>';
        }).join('')+'</div>'+
        '<div class="es-feedback '+(Math.abs(ph-7)<0.5?'ok':'')+'">预测 pH ≈ '+ph.toFixed(2)+'（'+(ph<6.5?'酸性':(ph>7.5?'碱性':'接近中性'))+'）。'+
        '当酸碱物质的量相等时恰好中和。<br>课堂追问：哪种情况需要再加碱才能使溶液接近中性？</div>';
    }else{
      var vs=parseRows(d.votes), tot=vs.reduce(function(a,b){return a+Math.max(0,b.val);},0)||1;
      var top=vs.slice().sort(function(a,b){return b.val-a.val;})[0];
      var cons = top ? Math.round(top.val/tot*100) : 0;
      out=outHead('班级议事仿真','共识度 = 最高票数 / 总票数')+
        '<div class="es-bars">'+vs.map(function(x,i){
          return '<div class="es-bar"><span>'+esc(x.label)+'</span><div class="es-bar-track"><div class="es-bar-fill" style="width:'+Math.round(Math.max(0,x.val)/tot*100)+'%;background:'+CAT[i%CAT.length]+'"></div></div><span class="es-bar-val">'+(Math.round(Math.max(0,x.val)/tot*100))+'%</span></div>';
        }).join('')+'</div>'+
        '<div class="es-feedback ok">共识度 '+cons+'%，当前倾向：'+esc(top?top.label:'无')+'。'+
        '建议：'+(cons>=60?'可形成班规草案并进入表决':'需开展分组协商，补充少数意见后再投票')+'。</div>';
    }
    var controls = d.scene==='ohm'
      ? '<div class="es-field"><label for="es-u">电压 U（V）：<b id="es-u-v">'+d.u+'</b></label><input class="es-input" type="range" id="es-u" min="1" max="24" value="'+d.u+'"></div>'+
        '<div class="es-field"><label for="es-r">电阻 R（Ω）：<b id="es-r-v">'+d.r+'</b></label><input class="es-input" type="range" id="es-r" min="1" max="20" value="'+d.r+'"></div>'
      : d.scene==='ph'
      ? '<div class="es-field"><label for="es-acid">酸（mL）：<b id="es-acid-v">'+d.acid+'</b></label><input class="es-input" type="range" id="es-acid" min="1" max="20" value="'+d.acid+'"></div>'+
        '<div class="es-field"><label for="es-base">碱（mL）：<b id="es-base-v">'+d.base+'</b></label><input class="es-input" type="range" id="es-base" min="1" max="20" value="'+d.base+'"></div>'
      : '<div class="es-field span"><label for="es-votes">议事方案与票数（每行「方案，票数」）</label><textarea class="es-textarea" id="es-votes">'+esc(d.votes)+'</textarea></div>';
    return '<div class="es-form">'+
      '<div class="es-field span"><label for="es-scene">仿真场景</label><select class="es-select" id="es-scene">'+
        '<option value="ohm"'+(d.scene==='ohm'?' selected':'')+'>物理 · 欧姆定律电路实验</option>'+
        '<option value="ph"'+(d.scene==='ph'?' selected':'')+'>化学 · 酸碱中和滴定</option>'+
        '<option value="vote"'+(d.scene==='vote'?' selected':'')+'>德育 · 班级议事与共识度</option></select></div>'+controls+'</div>'+
      '<button class="es-btn es-btn-p" data-es="sim-run">运行仿真</button>'+
      '<div class="es-out">'+out+'</div>';
  }
  function runSim(){
    var d=S.data.sim; d.scene=v('es-scene');
    if(v('es-u')) d.u=Number(v('es-u')); if(v('es-r')) d.r=Number(v('es-r'));
    if(v('es-acid')) d.acid=Number(v('es-acid')); if(v('es-base')) d.base=Number(v('es-base'));
    if(v('es-votes')) d.votes=v('es-votes');
    render();
  }

  /* ---------------- 04 高阶交互课件（单文件 HTML 生成） ---------------- */
  function buildCourseHTML(o){
    var lines=String(o.points||'').split(/\r?\n/).map(function(s){return s.trim();}).filter(Boolean);
    var quiz=String(o.quiz||'').split(/\r?\n/).map(function(s){return s.trim();}).filter(Boolean)[0]||'本课最重要的结论是什么？';
    var slide=function(num,title,body){
      return '<section class="slide"><div class="sn">'+num+'</div><h2>'+esc(title)+'</h2><div class="sb">'+body+'</div></section>';
    };
    return '<!-- 编辑说明：直接改下方 <section> 内文字；配色集中在 :root；动画节奏改 .slide 的 transition；增删页复制一个 <section> 即可。 -->\n'+
      '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<title>'+esc(o.title)+'</title><style>'+
      ':root{--ink:#2B2430;--paper:#FFF7FA;--accent:#B84570;--line:#E8D4DE;--muted:#5E5563}'+
      '*{box-sizing:border-box}body{margin:0;font:16px/1.7 system-ui,"Microsoft YaHei",sans-serif;background:var(--paper);color:var(--ink)}'+
      '#deck{height:100dvh;display:flex;flex-direction:column}.slide{flex:1;display:none;flex-direction:column;padding:4vh 6vw;animation:in .2s ease}'+
      '.slide.on{display:flex}@keyframes in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}'+
      '.sn{font:600 13px/1 monospace;color:var(--accent);letter-spacing:.14em}.slide h2{font-size:clamp(22px,3vw,38px);margin:1vh 0 2vh;padding-bottom:1vh;border-bottom:1px solid var(--line)}'+
      '.sb{flex:1;display:flex;flex-direction:column;justify-content:center;gap:2vh}.big{font-size:clamp(28px,4vw,54px);font-weight:700;line-height:1.2}'+
      '.meta{color:var(--muted);font-size:15px}.pt{padding:1.4vh 2vw;border-left:3px solid var(--accent);background:#fff}'+
      'nav{display:flex;justify-content:space-between;align-items:center;padding:1.6vh 6vw;border-top:1px solid var(--line);background:#fff}'+
      'button{min-height:44px;padding:8px 18px;border:1px solid var(--line);border-radius:6px;background:#fff;cursor:pointer;font:inherit}'+
      'button.primary{background:var(--accent);border-color:var(--accent);color:#fff}.opt{min-height:52px;width:100%;text-align:left;margin:.6vh 0}'+
      '.fb{margin-top:1vh;font-weight:600}.dots i{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--line);margin:0 3px}.dots i.on{background:var(--accent)}'+
      '@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}'+
      '</style></head><body><div id="deck">'+
      slide('01 · 封面',esc(o.title),'<div class="big">'+esc(o.title)+'</div><div class="meta">'+esc(o.subject)+' · '+esc(o.grade)+' · '+esc(o.hours)+'课时 · '+esc(o.kind)+'</div><div class="meta">'+esc(o.decl||'一页一得，边看边练。')+'</div>')+
      slide('02 · 学习目标','三维学习目标','<div class="pt"><b>知识与技能</b>：说出「'+esc(o.title)+'」的核心概念与适用条件</div>'+
        '<div class="pt"><b>过程与方法</b>：通过观察、比较与互动练习完成知识建构</div><div class="pt"><b>情感态度价值观</b>：能联系校园与生活情境说明其价值</div>')+
      slide('03 · 知识图谱','核心知识点',lines.map(function(l,i){return '<div class="pt"><b>'+(i+1)+'.</b> '+esc(l)+'</div>';}).join('')||'<div class="pt">请填写知识点</div>')+
      slide('04 · 互动练习','随堂判分练习','<p>'+esc(quiz)+'</p><button class="opt" data-a="1">A. 先理解适用条件，再套用方法</button>'+
        '<button class="opt" data-a="0">B. 不看条件直接背结论</button><div class="fb" id="fb"></div><button id="reset">重新作答</button>')+
      slide('05 · 小结与作业','课堂小结与分层作业','<div class="pt"><b>小结</b>：'+esc(lines[0]||esc(o.title))+'</div>'+
        '<div class="pt"><b>基础作业</b>：完成教材对应练习并写出解题依据</div><div class="pt"><b>提升作业</b>：举一个生活中的反例并说明原因</div>')+
      '<nav><button id="prev">← 上一页</button><span class="dots" id="dots"></span><button class="primary" id="next">下一页 →</button></nav></div>'+
      '<script>(function(){var s=document.querySelectorAll(".slide"),i=0,d=document.getElementById("dots");'+
      'for(var k=0;k<s.length;k++){var x=document.createElement("i");d.appendChild(x)}'+
      'function show(n){i=Math.max(0,Math.min(s.length-1,n));s.forEach(function(el,k){el.classList.toggle("on",k===i)});'+
      'Array.from(d.children).forEach(function(el,k){el.classList.toggle("on",k===i)})}show(0);'+
      'document.getElementById("prev").onclick=function(){show(i-1)};document.getElementById("next").onclick=function(){show(i+1)};'+
      'document.addEventListener("keydown",function(e){if(e.key==="ArrowRight"||e.key===" ")show(i+1);if(e.key==="ArrowLeft")show(i-1)});'+
      'var touchX=0;document.addEventListener("touchstart",function(e){touchX=e.touches[0].clientX});'+
      'document.addEventListener("touchend",function(e){var dx=e.changedTouches[0].clientX-touchX;if(Math.abs(dx)>50)show(i+(dx<0?1:-1))});'+
      'document.querySelectorAll(".opt").forEach(function(b){b.onclick=function(){var ok=b.getAttribute("data-a")==="1";'+
      'document.getElementById("fb").textContent=ok?"✓ 正确：条件优先于结论":"✗ 再想想：先判断适用条件";document.getElementById("fb").style.color=ok?"#1F6E5A":"#A43B3B"}});'+
      'document.getElementById("reset").onclick=function(){document.getElementById("fb").textContent=""};})();<\/script></body></html>';
  }
  function viewCourse(){
    if(!S.data.course) DEMOS.course();
    var d=S.data.course;
    var pts=String(d.points||'').split(/\r?\n/).map(function(s){return s.trim();}).filter(Boolean);
    return '<div class="es-form">'+
      '<div class="es-field span"><label for="es-c-title">课件标题</label><input class="es-input" id="es-c-title" value="'+esc(d.title)+'"></div>'+
      '<div class="es-field"><label for="es-c-sub">学科</label><input class="es-input" id="es-c-sub" value="'+esc(d.subject)+'"></div>'+
      '<div class="es-field"><label for="es-c-grade">年级</label><input class="es-input" id="es-c-grade" value="'+esc(d.grade)+'"></div>'+
      '<div class="es-field"><label for="es-c-decl">一句话导语</label><input class="es-input" id="es-c-decl" value="'+esc(d.decl)+'"></div>'+
      '<div class="es-field"><label for="es-c-pts">核心知识点（每行一条）</label><textarea class="es-textarea" id="es-c-pts">'+esc(d.points)+'</textarea></div>'+
      '<div class="es-field"><label for="es-c-quiz">互动判断题题干</label><input class="es-input" id="es-c-quiz" value="'+esc(d.quiz)+'"></div>'+
      '</div><button class="es-btn es-btn-p" data-es="c-gen">生成 5 页互动课件</button>'+
      '<div class="es-out">'+outHead('单文件互动课件预览','铺满大屏 · 分步动画 · 键盘/触屏翻页 · 判分与重新作答')+
      '<div class="es-course-outline"><b>5 页课件大纲：</b>01 封面「'+esc(d.title)+'」 · 02 三维学习目标 · 03 知识图谱（'+pts.length+' 条） · 04 互动练习「'+esc(d.quiz)+'」 · 05 小结与分层作业。<br>'+
      '<span>'+esc(d.subject)+' · '+esc(d.grade)+' · '+esc(d.hours)+'课时 · '+esc(d.kind)+'：'+esc(d.decl)+'</span></div>'+
      '<div class="es-stage" style="padding:0;overflow:hidden"><iframe title="互动课件预览" id="es-c-frame" style="width:100%;height:460px;border:0" srcdoc="'+esc(buildCourseHTML(d))+'"></iframe></div>'+
      '<div class="es-mod-actions" style="margin-top:12px"><button class="es-btn es-btn-sm" data-es="c-dl">下载 HTML 课件</button></div></div>';
  }
  function genCourse(){
    S.data.course={ title:v('es-c-title')||'互动课件', subject:v('es-c-sub'), grade:v('es-c-grade'),
      hours:'1', kind:'新授课', decl:v('es-c-decl'), points:v('es-c-pts'), quiz:v('es-c-quiz') };
    render(); toast('已生成 5 页互动课件');
  }

  /* ---------------- 05 个性化原创命题 ---------------- */
  var EXAM_SEED = ['观察下列实例，指出其共同特征并归纳概念','若条件改变一项，结论会如何变化？说明理由',
    '把生活情境转化为模型并计算结果','比较两种方案的优劣并给出建议','找出解答中的一处逻辑错误并订正'];
  function buildExam(opts, seed){
    var ks=String(opts.ks||'').split(/[,，\n]/).map(function(s){return s.trim();}).filter(Boolean).slice(0,8);
    if(!ks.length) ks=['核心概念','基本方法','综合应用'];
    var out=[], nn=Number(opts.n)||5;
    for(var i=0;i<nn;i++){
      var k=ks[i%ks.length], d=i%3===0?'基础':(i%3===1?'提升':'综合');
      if(i%3===0) out.push({ type:'选择题', k:k, d:d,
        q:'关于「'+k+'」，下列说法正确的一项是（　）',
        o:['A. 先明确适用条件，再依据定义判断','B. 无需条件，直接套用固定结论','C. 与已学知识没有联系','D. 只适用于单一题型'],
        a:'A', exp:'考查「'+k+'」的概念辨析，须先核对适用条件。' });
      else if(i%3===1) out.push({ type:'填空题', k:k, d:d,
        q:'在「'+k+'」的学习中，决定结论是否成立的关键前提是 ______。', a:'适用条件 / 定义要素',
        exp:'引导学生从记忆结论转向理解条件。' });
      else out.push({ type:'简答/应用题', k:k, d:d,
        q:EXAM_SEED[(i+seed)%EXAM_SEED.length]+'（围绕「'+k+'」作答）',
        a:'评分要点：概念准确 3 分、推理完整 3 分、举例恰当 2 分、表达清晰 2 分',
        exp:'分层评价，允许不同解法，重在说理。' });
    }
    return out;
  }
  function examMatrix(qs){
    var ks=[], ds=['基础','提升','综合'];
    qs.forEach(function(q){ if(ks.indexOf(q.k)<0) ks.push(q.k); });
    return '<table class="es-table es-matrix" style="margin-top:14px"><thead><tr><th>双向细目表 · 知识点 \\ 难度</th>'+
      ds.map(function(d){return '<th>'+d+'</th>';}).join('')+'<th>合计</th></tr></thead><tbody>'+
      ks.map(function(k){
        var cs=ds.map(function(d){ return qs.filter(function(q){return q.k===k && q.d===d;}).length; });
        return '<tr><td>'+esc(k)+'</td>'+cs.map(function(n){return '<td>'+n+'</td>';}).join('')+'<td><b>'+cs.reduce(function(a,b){return a+b;},0)+'</b></td></tr>';
      }).join('')+'</tbody></table>';
  }
  function viewExam(){
    if(!S.data.exam) DEMOS.exam();
    var d=S.data.exam; var qs=buildExam(d,S.examSeed);
    return '<div class="es-form">'+
      '<div class="es-field"><label for="es-e-grade">年级</label><input class="es-input" id="es-e-grade" value="'+esc(d.grade)+'"></div>'+
      '<div class="es-field"><label for="es-e-sub">学科</label><input class="es-input" id="es-e-sub" value="'+esc(d.subject)+'"></div>'+
      '<div class="es-field span"><label for="es-e-ks">知识点清单（逗号或换行分隔，≤8 个）</label><input class="es-input" id="es-e-ks" value="'+esc(d.ks)+'"></div>'+
      '<div class="es-field"><label for="es-e-n">题量</label><input class="es-input" type="number" id="es-e-n" min="3" max="12" value="'+(Number(d.n)||6)+'"></div>'+
      '</div><div class="es-mod-actions" style="margin:0 0 20px"><button class="es-btn es-btn-p" data-es="e-gen">按知识点命题</button>'+
      '<button class="es-btn" data-es="e-more">换一组变式</button></div>'+
      '<div class="es-out">'+outHead('原创试卷与双向细目表','共 '+qs.length+' 题 · 难度按 基础/提升/综合 分层')+
      '<table class="es-table"><thead><tr><th>#</th><th>题型</th><th>知识点</th><th>难度</th><th>题目与参考答案</th></tr></thead><tbody>'+
      qs.map(function(x,i){ return '<tr><td>'+(i+1)+'</td><td>'+esc(x.type)+'</td><td>'+esc(x.k)+'</td><td>'+esc(x.d)+'</td>'+
        '<td>'+esc(x.q)+(x.o?'<br>'+esc(x.o.join('　')):'')+'<br><small style="color:#1F6E5A">答案：'+esc(x.a)+'｜'+esc(x.exp)+'</small></td></tr>'; }).join('')+
      '</tbody></table>'+examMatrix(qs)+
      '<div class="es-mod-actions" style="margin-top:12px"><button class="es-btn es-btn-sm" data-es="e-dl">导出试卷文本</button></div></div>';
  }
  function genExam(more){
    if(more) S.examSeed++;
    S.data.exam={ title:S.data.exam && S.data.exam.title, grade:v('es-e-grade'), subject:v('es-e-sub'), ks:v('es-e-ks'), n:Number(v('es-e-n'))||6 };
    render();
  }
  function examText(){
    var d=S.data.exam, qs=buildExam(d,S.examSeed);
    return (d.title||(d.grade+' '+d.subject+' · 原创命题（教学工坊）'))+'\n\n'+qs.map(function(x,i){
      return (i+1)+'. ['+x.type+'｜'+x.k+'｜'+x.d+'] '+x.q+(x.o?'\n   '+x.o.join('  '):'')+'\n   答案：'+x.a+'　解析：'+x.exp;
    }).join('\n\n');
  }

  /* ---------------- 06 错题归因诊断 ---------------- */
  var ERR_TYPES=['概念性错误','程序性错误','审题偏差','计算失误','迁移困难'];
  function viewDiag(){
    if(!S.data.diag) DEMOS.diag();
    var d=S.data.diag;
    var rows=String(d.rows||'').split(/\r?\n/).map(function(l){return l.trim();}).filter(Boolean).map(function(l){
      var p=l.split(/[,，]/); return { point:(p[0]||'').trim(), type:(p[1]||'').trim(), n:Number(p[2])||0 };
    }).filter(function(r){return r.point;});
    var sum=ERR_TYPES.map(function(t){ return { label:t, val:rows.filter(function(r){return r.type===t;}).reduce(function(a,b){return a+b.n;},0) }; });
    var tot=sum.reduce(function(a,b){return a+b.val;},0)||1;
    var top=rows.slice().sort(function(a,b){return b.n-a.n;})[0];
    var main=sum.slice().sort(function(a,b){return b.val-a.val;})[0];
    var advice={
      '概念性错误':'回到定义与直观模型，先做「举例—反例」对比，再进变式练习。',
      '程序性错误':'提供分步流程图与解题模板，要求每步写出依据，限时逐步撤除支架。',
      '审题偏差':'训练「圈关键词—复述条件—画示意」三步审题法，错题旁标注漏读词。',
      '计算失误':'每日 5 分钟口算与验算习惯，错题只订正计算步骤，不重复整题。',
      '迁移困难':'设计同构变式与跨情境类比，引导学生说出「这题和哪题结构相同」。'
    }[main.label]||'先做学情访谈确认障碍点。';
    return '<div class="es-form">'+
      '<div class="es-field"><label for="es-d-topic">诊断专题</label><input class="es-input" id="es-d-topic" value="'+esc(d.topic)+'"></div>'+
      '<div class="es-field"><label>归因分类</label><div class="hint">'+ERR_TYPES.join(' · ')+'</div></div>'+
      '<div class="es-field span"><label for="es-d-rows">错题记录（每行「薄弱点，归因类别，频次」）</label><textarea class="es-textarea" id="es-d-rows">'+esc(d.rows)+'</textarea></div>'+
      '</div><button class="es-btn es-btn-p" data-es="d-run">生成归因诊断</button>'+
      '<div class="es-out">'+outHead('归因分布与干预建议','共 '+rows.length+' 类薄弱点 · 累计 '+tot+' 次错误')+
      (rows.length?'<div class="es-chart">'+chartSVG(sum,'「'+d.topic+'」错因分布', 'bar')+'</div>'+
        '<div class="es-feedback"><b>首要归因：'+esc(main.label)+'</b>（占 '+Math.round(main.val/tot*100)+'%）。'+esc(advice)+
        '<br><b>高频薄弱点：</b>'+esc(top.point)+'（'+top.n+' 次）。建议本周安排 2 次 10 分钟微专题巩固。</div>'
        :'<div class="es-empty"><b>暂无错题记录</b>请按格式输入至少一行数据</div>')+'</div>';
  }
  function runDiag(){ S.data.diag={ topic:v('es-d-topic'), rows:v('es-d-rows') }; render(); }

  /* ---------------- 07 学困生干预方案 ---------------- */
  function intervenePlan(d){
    var focus=d.focus||'基础计算与概念';
    return [
      ['第 1 周','摸底与建立信任：一对一访谈，锁定 2 个最易得分的基础点（重点：'+focus+'）；作业减量至 60% 且面批。'],
      ['第 2 周','基础过关：每日 10 分钟'+focus+'微练，正确率达 80% 后逐步加量，错题只订正关键步骤。'],
      ['第 3 周','方法支架：教「审题三步骤 + 错题归因卡」，同伴互助结对完成 1 次小测讲评。'],
      ['第 4 周','巩固与复盘：一次 15 分钟限时小测，对比首测；家校沟通一次，明确下月 1 个可达目标。']
    ];
  }
  function viewIntervene(){
    if(!S.data.iv) DEMOS.intervene();
    var d=S.data.iv;
    var avg=((Number(d.t1)||0)+(Number(d.t2)||0)+(Number(d.t3)||0))/3;
    var score=Number(d.base)*0.3+Number(d.homework)*0.25+Number(d.join)*0.2+avg*0.25;
    var tier=score<60?'A · 基础巩固型':(score<75?'B · 方法提升型':'C · 稳定发展型');
    var trend=(Number(d.t3)||0)-(Number(d.t1)||0);
    var plan=intervenePlan(d);
    return '<div class="es-form">'+
      '<div class="es-field"><label for="es-i-name">学生代号（请勿填真实姓名）</label><input class="es-input" id="es-i-name" value="'+esc(d.name)+'"></div>'+
      '<div class="es-field"><label for="es-i-base">基础诊断分（0-100）</label><input class="es-input" type="number" id="es-i-base" min="0" max="100" value="'+(Number(d.base)||0)+'"></div>'+
      '<div class="es-field"><label for="es-i-hw">作业完成率（%）</label><input class="es-input" type="number" id="es-i-hw" min="0" max="100" value="'+(Number(d.homework)||0)+'"></div>'+
      '<div class="es-field"><label for="es-i-join">课堂参与（%）</label><input class="es-input" type="number" id="es-i-join" min="0" max="100" value="'+(Number(d.join)||0)+'"></div>'+
      '<div class="es-field span"><label for="es-i-t">近三次测验分（逗号分隔）</label><input class="es-input" id="es-i-t" value="'+esc([d.t1,d.t2,d.t3].join(','))+'"></div>'+
      '</div><button class="es-btn es-btn-p" data-es="i-run">生成分层干预方案</button>'+
      '<div class="es-out">'+outHead('学困生分层干预方案','综合指数 '+score.toFixed(1)+' · 分层：'+tier+' · 三次测验趋势 '+(trend>=0?'+':'')+trend+' 分')+
      '<table class="es-table"><thead><tr><th>周期</th><th>具体任务与支架</th></tr></thead><tbody>'+
      plan.map(function(x){return '<tr><td>'+x[0]+'</td><td>'+x[1]+'</td></tr>';}).join('')+'</tbody></table>'+
      '<div class="es-feedback ok"><b>家校协同：</b>每周五发送 1 条正向反馈（具体进步点 + 下周 1 个可执行动作），避免横向排名。'+
      '<br><b>退出判据：</b>连续 3 次基础题正确率 ≥85%、作业按时率 ≥90% 且主动提问 ≥2 次/周，转入常规分层教学。</div></div>';
  }
  function runIv(){
    var ts=String(v('es-i-t')||'').split(/[,，]/).map(Number);
    S.data.iv={ name:v('es-i-name'), focus:S.data.iv && S.data.iv.focus,
      base:Number(v('es-i-base'))||0, homework:Number(v('es-i-hw'))||0,
      join:Number(v('es-i-join'))||0, t1:ts[0]||0, t2:ts[1]||0, t3:ts[2]||0 };
    render();
  }

  /* ---------------- 08 跨学科 PBL 设计 ---------------- */
  function viewPbl(){
    if(!S.data.pbl) DEMOS.pbl();
    var d=S.data.pbl;
    var subs=String(d.subs||'').split(/[,，]/).map(function(s){return s.trim();}).filter(Boolean);
    var weeks=Math.max(1,Math.min(6,Number(d.weeks)||3));
    var rows=[
      ['入项 · 1 课时','驱动性问题发布 + 校园实地勘察，形成问题清单',subs[0]||'科学'],
      ['探究 1 · 2 课时','收集数据、测量场地与降雨量，建立雨水滞蓄数学模型',(subs[1]||'数学')+' + '+(subs[0]||'科学')],
      ['探究 2 · 2 课时','查阅资料、撰写校园雨水花园倡议书与设计说明',subs[2]||'语文'],
      ['制作 · 2 课时','绘制平面图与模型，制作雨水花园方案展板',subs[3]||'美术'],
      ['展示 · 1 课时','公开展评、答辩与同伴互评，形成改进版',subs.join(' / ')]
    ];
    var qs=String(d.questions||'').split(/\r?\n/).map(function(s){return s.trim();}).filter(Boolean);
    return '<div class="es-form">'+
      '<div class="es-field span"><label for="es-p-topic">PBL 项目主题</label><input class="es-input" id="es-p-topic" value="'+esc(d.topic)+'"></div>'+
      '<div class="es-field"><label for="es-p-subs">参与学科（逗号分隔）</label><input class="es-input" id="es-p-subs" value="'+esc(d.subs)+'"></div>'+
      '<div class="es-field"><label for="es-p-grade">年级</label><input class="es-input" id="es-p-grade" value="'+esc(d.grade)+'"></div>'+
      '<div class="es-field span"><label for="es-p-weeks">周期（周，1-6）</label><input class="es-input" type="number" id="es-p-weeks" min="1" max="6" value="'+weeks+'"></div>'+
      '</div><button class="es-btn es-btn-p" data-es="p-run">生成 PBL 设计方案</button>'+
      '<div class="es-out">'+outHead('跨学科项目化学习设计','驱动性问题 · 子问题链 · 课时安排 · 评价量规')+
      '<div class="es-feedback"><b>驱动性问题：</b>我们怎样用 '+esc(subs.join('、'))+' 的知识，为校园设计一座能收集并利用雨水的花园，并向校方说服落地？'+
      (qs.length?'<br><b>子问题链：</b>'+qs.map(function(q,i){return (i+1)+'. '+esc(q);}).join('　'):'')+'</div>'+
      '<table class="es-table" style="margin-top:14px"><thead><tr><th>阶段 / 课时</th><th>学习活动</th><th>主责学科</th></tr></thead><tbody>'+
      rows.map(function(x){return '<tr><td>'+x[0]+'</td><td>'+esc(x[1])+'</td><td>'+esc(x[2])+'</td></tr>';}).join('')+'</tbody></table>'+
      '<h4 style="margin:18px 0 8px;font-size:15px">评价量规（4 维度 × 4 级）</h4>'+
      '<table class="es-table"><thead><tr><th>维度</th><th>优秀(4)</th><th>良好(3)</th><th>合格(2)</th><th>待改进(1)</th></tr></thead><tbody>'+
      [['跨学科理解','能整合 3 科以上并说明关联','整合 2 科','仅单一学科','缺少依据'],
       ['数据与论证','数据真实、模型合理','数据较完整','有数据但论证弱','无数据'],
       ['合作与分工','角色清晰、记录完整','分工较清','偶有搭便车','分工混乱'],
       ['表达与反思','展示有说服力且含改进','表达清楚','基本完整','难以理解']]
      .map(function(x){return '<tr>'+x.map(function(c){return '<td>'+esc(c)+'</td>';}).join('')+'</tr>';}).join('')+'</tbody></table>'+
      '<div class="es-feedback ok"><b>最终成果：</b>场地测量表 + 雨水花园平面设计图 + 倡议书 + 3 分钟答辩。总时长建议 '+weeks+' 周（每周 2 课时 + 课外实践）。</div></div>';
  }
  function runPbl(){ S.data.pbl={ topic:v('es-p-topic'), subs:v('es-p-subs'), grade:v('es-p-grade'), weeks:v('es-p-weeks'), questions:S.data.pbl && S.data.pbl.questions }; render(); }

  /* ---------------- 09 日常可视化小工具 ---------------- */
  function viewDaily(){
    if(!S.state.daily) DEMOS.daily();
    var st=S.state.daily;
    var tabs=[['rank','课堂积分榜 / 值日轮转'],['roll','随机点名'],['group','随机分组'],['timer','课堂倒计时']];
    var inner='';
    if(st.sub==='roll'){
      inner='<div class="es-form"><div class="es-field span"><label for="es-d-names">名册（逗号或换行分隔）</label><textarea class="es-textarea" id="es-d-names">'+esc(st.names)+'</textarea></div></div>'+
        '<button class="es-btn es-btn-p" data-es="d-roll">抽取一位</button>'+
        (st.picked?'<div class="es-feedback ok" style="font-size:20px;font-weight:700">本次抽中：'+esc(st.picked)+'</div>':'<div class="es-empty"><b>等待抽取</b>点击上方按钮开始随机点名</div>');
    }else if(st.sub==='group'){
      inner='<div class="es-form"><div class="es-field span"><label for="es-d-gnames">名册</label><textarea class="es-textarea" id="es-d-gnames">'+esc(st.names)+'</textarea></div>'+
        '<div class="es-field"><label for="es-d-gn">分几组</label><input class="es-input" type="number" id="es-d-gn" min="2" max="12" value="4"></div></div>'+
        '<button class="es-btn es-btn-p" data-es="d-group">随机分组</button>'+
        (st.groups?'<div class="es-gallery" style="margin-top:14px">'+st.groups.map(function(g,i){
          return '<div class="es-item"><h4>第 '+(i+1)+' 组</h4><p>'+esc(g.join('、'))+'</p></div>';
        }).join('')+'</div>':'<div class="es-empty"><b>尚未分组</b>设置组数后点「随机分组」</div>');
    }else if(st.sub==='timer'){
      inner='<div class="es-stage"><div class="big" style="font-size:56px;font-weight:700;font-variant-numeric:tabular-nums" id="es-clock">'+Math.floor(st.left/60)+':'+String(st.left%60).padStart(2,'0')+'</div>'+
        '<div class="es-mod-actions" style="margin-top:16px"><button class="es-btn es-btn-p" data-es="d-tstart">'+(st.running?'暂停':'开始')+'</button>'+
        '<button class="es-btn" data-es="d-treset">重置 5:00</button></div></div>';
    }else{
      var mx=Math.max.apply(null,Object.values(st.score).map(Number))||1;
      var duty=st.duty||['周一：第一组','周二：第二组','周三：第三组','周四：第四组','周五：全班复盘'];
      inner='<p class="es-note">'+esc(st.title||'班级课堂表现积分榜与值日轮转表')+'：小组每获一次表扬记 1 分，课代表课后核对，周五公布并轮换值日。</p>'+
        '<div class="es-bars">'+Object.keys(st.score).sort(function(a,b){return st.score[b]-st.score[a];}).map(function(k,i){
          return '<div class="es-bar"><span>'+esc(k)+'</span><div class="es-bar-track"><div class="es-bar-fill" style="width:'+Math.round(st.score[k]/mx*100)+'%;background:'+CAT[i%CAT.length]+'"></div></div><span class="es-bar-val">'+st.score[k]+' 分</span></div>';
        }).join('')+'</div>'+
        '<h4 style="margin:18px 0 8px;font-size:15px">本周值日轮转表</h4>'+
        '<table class="es-table"><thead><tr><th>日期</th><th>值日安排</th></tr></thead><tbody>'+
        duty.map(function(x){var p=x.split('：');return '<tr><td>'+esc(p[0])+'</td><td>'+esc(p.slice(1).join('：'))+'</td></tr>';}).join('')+'</tbody></table>'+
        '<div class="es-form" style="margin-top:16px"><div class="es-field"><label for="es-rk-name">小组名称</label><input class="es-input" id="es-rk-name" placeholder="例如：第一组"></div>'+
        '<div class="es-field"><label for="es-rk-delta">增减分</label><input class="es-input" type="number" id="es-rk-delta" value="1"></div></div>'+
        '<button class="es-btn es-btn-p" data-es="d-rank">记分</button>';
    }
    return '<div class="es-levels">'+tabs.map(function(x){
      return '<button data-es="d-sub" data-v="'+x[0]+'" aria-current="'+(st.sub===x[0])+'">'+x[1]+'</button>';
    }).join('')+'</div><div class="es-out">'+outHead('日常课堂工具 · 即时可视化','积分榜与值日表同屏呈现 · 可现场记分与轮换')+inner+'</div>';
  }
  function dailyTick(){
    var st=S.state.daily;
    if(!st || !st.running){ clearInterval(S.state.timerId); S.state.timerId=null; return; }
    st.left=Math.max(0,st.left-1);
    if(st.left===0){ st.running=false; clearInterval(S.state.timerId); S.state.timerId=null; }
    var e=document.getElementById('es-clock');
    if(e) e.textContent=Math.floor(st.left/60)+':'+String(st.left%60).padStart(2,'0');
    else { clearInterval(S.state.timerId); S.state.timerId=null; }
  }
  function dailyClick(el){
    var st=S.state.daily, act=el.getAttribute('data-es');
    if(act==='d-sub'){ st.sub=el.getAttribute('data-v'); render(); return; }
    var names=function(id){ return String(v(id)||'').split(/[,，\r\n]/).map(function(s){return s.trim();}).filter(Boolean); };
    if(act==='d-roll'){
      var ns=names('es-d-names'); if(!ns.length){ toast('请先输入名册'); return; }
      st.names=v('es-d-names'); st.picked=ns[Math.floor(Math.random()*ns.length)]; render();
    }else if(act==='d-group'){
      st.names=v('es-d-gnames'); var ns2=names('es-d-gnames'), gn=Math.max(2,Math.min(12,Number(v('es-d-gn'))||4));
      var sh=ns2.slice().sort(function(){return Math.random()-.5;});
      st.groups=Array.from({length:gn},function(){return [];});
      sh.forEach(function(n,i){ st.groups[i%gn].push(n); }); render();
    }else if(act==='d-tstart'){
      st.running=!st.running;
      if(st.running && !S.state.timerId) S.state.timerId=setInterval(dailyTick,1000);
      if(!st.running){ clearInterval(S.state.timerId); S.state.timerId=null; }
      render();
    }else if(act==='d-treset'){
      st.running=false; clearInterval(S.state.timerId); S.state.timerId=null; st.left=300; render();
    }else if(act==='d-rank'){
      var k=v('es-rk-name'), dt=Number(v('es-rk-delta'))||1;
      if(!k){ toast('请输入小组名称'); return; }
      st.score[k]=Math.max(0,(Number(st.score[k])||0)+dt); render();
    }
  }

  /* ---------------- 10 随堂互动小游戏 ---------------- */
  function viewQuick(){
    if(!S.state.quick) DEMOS.quick();
    var st=S.state.quick;
    var tabs=[['quiz','快问抢答 + 计时器'],['poll','选项举手'],['chain','词语接龙'],['dice','骰子抽题']];
    var inner='';
    if(st.sub==='quiz'){
      inner='<div class="es-form"><div class="es-field span"><label for="es-q-q">抢答题</label><input class="es-input" id="es-q-q" value="'+esc(st.q)+'"></div>'+
        '<div class="es-field span"><label for="es-q-a">参考答案</label><input class="es-input" id="es-q-a" value="'+esc(st.a)+'"></div></div>'+
        '<div class="es-stage"><div class="es-stage-bar"><span class="es-live">抢答倒计时 <b id="es-q-clock">'+Math.floor(st.left/60)+':'+String(st.left%60).padStart(2,'0')+'</b> · 累计 <b>'+st.pts+'</b> 分</span>'+
        '<span class="es-mod-actions"><button class="es-btn es-btn-sm" data-es="q-tstart">'+(st.running?'暂停计时':'开始计时')+'</button>'+
        '<button class="es-btn es-btn-sm" data-es="q-treset">重置 1:00</button></span></div>'+
        '<p style="font-weight:700;font-size:16px;margin:0 0 10px">'+esc(st.q)+'</p>'+
        '<div class="es-mod-actions"><button class="es-btn es-btn-p" data-es="q-show">显示 / 隐藏答案</button><button class="es-btn" data-es="q-plus">+1 分</button></div>'+
        (st.show?'<div class="es-feedback ok">参考答案：'+esc(st.a)+'</div>':'<div class="es-empty"><b>答案已隐藏</b>学生作答后点击「显示 / 隐藏答案」核对</div>')+'</div>';
    }else if(st.sub==='poll'){
      var tot=Object.values(st.votes).reduce(function(a,b){return a+Number(b||0);},0)||1;
      inner='<p class="es-note">课堂上让学生举手，教师点选累计，实时生成条形统计。</p><div class="es-bars">'+
        Object.keys(st.votes).map(function(k,i){
          return '<div class="es-bar"><span>'+esc(k)+'</span><div class="es-bar-track"><div class="es-bar-fill" style="width:'+Math.round(st.votes[k]/tot*100)+'%;background:'+CAT[i%CAT.length]+'"></div></div><span class="es-bar-val">'+st.votes[k]+' 人</span></div>'+
            '<div style="margin:-4px 0 6px 132px"><button class="es-btn es-btn-sm" data-es="q-vote" data-v="'+esc(k)+'">+1 举手</button></div>';
        }).join('')+'</div><button class="es-btn es-btn-sm" data-es="q-vreset" style="margin-top:8px">清零重计</button>';
    }else if(st.sub==='chain'){
      inner='<div class="es-form"><div class="es-field"><label for="es-q-word">接龙词</label><input class="es-input" id="es-q-word" value="'+esc(st.chain)+'"></div></div>'+
        '<button class="es-btn es-btn-p" data-es="q-chain">提交并校验首字</button>'+
        (st.cfb?'<div class="es-feedback '+st.cfb.k+'">'+esc(st.cfb.t)+'</div>':'')+
        (st.used.length?'<div class="es-note" style="margin-top:14px">已接：'+esc(st.used.join(' → '))+'</div>':'');
    }else{
      var bank=String(st.bank||v('es-q-bank')||'').split(/\r?\n/).filter(Boolean);
      if(!bank.length) bank=['说出本课的 1 个易错点','举例说明单位“1”','把今天的知识讲给同桌听','设计一道变式题考考小组'];
      inner='<div class="es-form"><div class="es-field span"><label for="es-q-bank">题库（每行一题）</label><textarea class="es-textarea" id="es-q-bank">'+
        esc(st.bank||'说出本课的 1 个易错点\n举例说明单位“1”\n把今天的知识讲给同桌听\n设计一道变式题考考小组')+'</textarea></div></div>'+
        '<button class="es-btn es-btn-p" data-es="q-dice">掷骰子抽题</button>'+
        (st.pick?'<div class="es-feedback ok" style="font-size:18px">第 '+(st.diceNo||1)+' 题：'+esc(st.pick)+'</div>':'');
    }
    return '<div class="es-levels">'+tabs.map(function(x){
      return '<button data-es="q-sub" data-v="'+x[0]+'" aria-current="'+(st.sub===x[0])+'">'+x[1]+'</button>';
    }).join('')+'</div><div class="es-out">'+outHead('随堂互动 · 抢答与即时统计','抢答计时 · 举手统计 · 词语接龙 · 随机抽题')+inner+'</div>';
  }
  function quickTick(){
    var st=S.state.quick;
    if(!st || !st.running){ clearInterval(S.state.quickTimerId); S.state.quickTimerId=null; return; }
    st.left=Math.max(0,st.left-1);
    if(st.left===0){ st.running=false; clearInterval(S.state.quickTimerId); S.state.quickTimerId=null; }
    var e=document.getElementById('es-q-clock');
    if(e) e.textContent=Math.floor(st.left/60)+':'+String(st.left%60).padStart(2,'0');
    else { clearInterval(S.state.quickTimerId); S.state.quickTimerId=null; }
  }
  function quickClick(el){
    var st=S.state.quick, act=el.getAttribute('data-es');
    if(act==='q-sub'){ st.sub=el.getAttribute('data-v'); render(); return; }
    if(act==='q-show'){ st.show=!st.show; render(); }
    else if(act==='q-plus'){ st.pts++; render(); }
    else if(act==='q-tstart'){
      st.running=!st.running;
      if(st.running && !S.state.quickTimerId) S.state.quickTimerId=setInterval(quickTick,1000);
      if(!st.running){ clearInterval(S.state.quickTimerId); S.state.quickTimerId=null; }
      render();
    }
    else if(act==='q-treset'){ st.running=false; clearInterval(S.state.quickTimerId); S.state.quickTimerId=null; st.left=60; render(); }
    else if(act==='q-vote'){ var k=el.getAttribute('data-v'); st.votes[k]=(st.votes[k]||0)+1; render(); }
    else if(act==='q-vreset'){ Object.keys(st.votes).forEach(function(k){st.votes[k]=0;}); render(); }
    else if(act==='q-chain'){
      var w=v('es-q-word'); if(!w){ toast('请输入词语'); return; }
      var last=st.used.length?st.used[st.used.length-1]:st.chain;
      if(w[0]!==last[last.length-1]) st.cfb={k:'bad',t:'首字需接「'+last[last.length-1]+'」'};
      else if(st.used.indexOf(w)>-1) st.cfb={k:'bad',t:'这个词已经用过了'};
      else { st.used.push(w); st.chain=w; st.cfb={k:'ok',t:'接龙成功！下一字：「'+w[w.length-1]+'」'}; }
      render();
    }else if(act==='q-dice'){
      st.bank=v('es-q-bank'); var bank=st.bank.split(/\r?\n/).map(function(s){return s.trim();}).filter(Boolean);
      if(!bank.length){ toast('请先输入至少一道题'); return; }
      var n=Math.floor(Math.random()*bank.length)+1; st.diceNo=n; st.pick=bank[n-1]; render();
    }
  }

  /* ---------------- 11 基础素材生成 ---------------- */
  function assetSVG(d, kind){
    if(kind==='cert'){
      return '<svg viewBox="0 0 720 460" role="img" aria-label="'+esc(d.title)+'奖状"><rect x="8" y="8" width="704" height="444" fill="#FFF7FA" stroke="#B84570" stroke-width="2"/>'+
        '<rect x="20" y="20" width="680" height="420" fill="none" stroke="#E8D4DE" stroke-width="1"/>'+
        '<text x="360" y="92" text-anchor="middle" font-size="38" font-weight="700" fill="#8A2E52">'+esc(d.award||d.title)+'</text>'+
        '<line x1="250" y1="112" x2="470" y2="112" stroke="#B84570" stroke-width="2"/>'+
        '<text x="360" y="190" text-anchor="middle" font-size="22" fill="#2B2430">'+esc(d.student||d.name)+'</text>'+
        '<text x="360" y="250" text-anchor="middle" font-size="18" fill="#5E5563">'+esc(d.note)+'</text>'+
        '<text x="590" y="385" text-anchor="end" font-size="16" fill="#5E5563">'+esc(d.date)+'</text>'+
        '<circle cx="620" cy="360" r="34" fill="none" stroke="#B84570" stroke-width="1.5"/>'+
        '<text x="620" y="366" text-anchor="middle" font-size="13" fill="#8A2E52">燕丹学校</text></svg>';
    }else if(kind==='badge'){
      return '<svg viewBox="0 0 420 420" role="img" aria-label="'+esc(d.title)+'徽章"><circle cx="210" cy="210" r="180" fill="#FFF7FA" stroke="#B84570" stroke-width="3"/>'+
        '<circle cx="210" cy="210" r="150" fill="none" stroke="#E8D4DE" stroke-width="1.5"/>'+
        '<text x="210" y="196" text-anchor="middle" font-size="34" font-weight="700" fill="#8A2E52">'+esc(d.title)+'</text>'+
        '<text x="210" y="240" text-anchor="middle" font-size="16" fill="#5E5563">'+esc(d.name)+'</text></svg>';
    }else if(kind==='seat'){
      var seats=['张丽娟','李伟','陈晓','王芳','赵磊','刘敏','周航','林小雨','陈一鸣','王主任','孙悦','周子涵'];
      var cells='';
      for(var r=0;r<3;r++) for(var c=0;c<4;c++){
        var x=40+c*165, y=72+r*92, nm=seats[r*4+c]||'空位';
        cells+='<rect x="'+x+'" y="'+y+'" width="145" height="72" rx="3" fill="#FFFFFF" stroke="#E8D4DE"/>'+
          '<text x="'+(x+72)+'" y="'+(y+43)+'" text-anchor="middle" font-size="16" fill="#2B2430">'+esc(nm)+'</text>';
      }
      return '<svg viewBox="0 0 720 360" role="img" aria-label="五（2）班座位表"><rect x="8" y="8" width="704" height="344" fill="#FFF7FA" stroke="#087971" stroke-width="2"/>'+
        '<text x="360" y="44" text-anchor="middle" font-size="22" font-weight="700" fill="#087971">'+esc(d.name||'五（2）班座位表')+' · 座位表</text>'+
        cells+'<text x="360" y="340" text-anchor="middle" font-size="13" fill="#5E5563">讲台</text></svg>';
    }
    return '<svg viewBox="0 0 720 300" role="img" aria-label="'+esc(d.title)+'黑板报标题"><rect x="8" y="8" width="704" height="284" fill="#1F6E5A" stroke="#087971" stroke-width="2"/>'+
      '<text x="360" y="146" text-anchor="middle" font-size="44" font-weight="700" fill="#FFF7FA">'+esc(d.title)+'</text>'+
      '<line x1="230" y1="172" x2="490" y2="172" stroke="#C6CC63" stroke-width="3"/>'+
      '<text x="360" y="220" text-anchor="middle" font-size="18" fill="#FFE4EE">'+esc(d.note)+'</text></svg>';
  }
  function viewAsset(){
    if(!S.data.asset) DEMOS.asset();
    var d=S.data.asset;
    var svg=assetSVG(d, d.kind);
    var pack = d.demoPack
      ? '<div class="es-asset-pack"><h4>示范素材三件套（板书 / 奖状 / 座位表，均可单独下载）</h4><div class="es-gallery">'+
        [['board','课堂板书'],['cert','阅读之星奖状'],['seat','班级座位表']].map(function(x){
          return '<div class="es-item"><h4>'+x[1]+'</h4><div class="es-chart">'+assetSVG(d, x[0])+'</div>'+
            '<div class="es-mod-actions" style="margin-top:8px"><button class="es-btn es-btn-sm" data-es="a-dl" data-kind="'+x[0]+'">下载 SVG</button></div></div>';
        }).join('')+'</div></div>'
      : '';
    return '<div class="es-form">'+
      '<div class="es-field"><label for="es-a-kind">素材类型</label><select class="es-select" id="es-a-kind">'+
        '<option value="cert"'+(d.kind==='cert'?' selected':'')+'>奖状 / 证书</option>'+
        '<option value="badge"'+(d.kind==='badge'?' selected':'')+'>班级徽章</option>'+
        '<option value="board"'+(d.kind==='board'?' selected':'')+'>黑板报标题 / 课堂板书</option>'+
        '<option value="seat"'+(d.kind==='seat'?' selected':'')+'>班级座位表</option></select></div>'+
      '<div class="es-field"><label for="es-a-title">主标题</label><input class="es-input" id="es-a-title" value="'+esc(d.title)+'"></div>'+
      '<div class="es-field"><label for="es-a-name">署名 / 副标题</label><input class="es-input" id="es-a-name" value="'+esc(d.name)+'"></div>'+
      '<div class="es-field"><label for="es-a-date">日期 / 落款</label><input class="es-input" id="es-a-date" value="'+esc(d.date)+'"></div>'+
      '<div class="es-field span"><label for="es-a-note">说明文字</label><input class="es-input" id="es-a-note" value="'+esc(d.note)+'"></div></div>'+
      '<button class="es-btn es-btn-p" data-es="a-gen">生成素材</button>'+
      '<div class="es-out">'+outHead('SVG 素材预览','纯矢量、可无损打印、可下载复用')+
      '<div class="es-chart">'+svg+'</div>'+
      '<div class="es-mod-actions" style="margin-top:12px"><button class="es-btn es-btn-sm" data-es="a-dl">下载 SVG</button></div>'+pack+'</div>';
  }
  function genAsset(){
    S.data.asset={ kind:v('es-a-kind'), title:v('es-a-title'), name:v('es-a-name'), date:v('es-a-date'), note:v('es-a-note'),
      demoPack:false, student:S.data.asset && S.data.asset.student, award:S.data.asset && S.data.asset.award };
    render();
  }

  /* ---------------- 可读成品文本（发到讨论区 / 作品库下载） ---------------- */
  function capture(type, src){
    type = type || S.mod;
    var t, summary='', payload=null, lines=[];
    var cur=function(k){
      if(src) return src;
      return (k==='game'||k==='daily'||k==='quick') ? (S.state[k]||{}) : (S.data[k]||{});
    };
    if(type==='viz'){
      var vz=cur('viz'); var rows=parseRows(vz.rows);
      t=vz.title||'数据可视化图表';
      payload=vz;
      summary='评奖级图表「'+t+'」：'+rows.length+' 组数据，'+(vz.kind==='line'?'折线':'条形')+'图 + 网格线 + 数值直标 + 色盲安全 6 色与数据表回退。'+
        (rows.length?'最高 '+rows.slice().sort(function(a,b){return b.val-a.val;})[0].label+' '+rows.slice().sort(function(a,b){return b.val-a.val;})[0].val+'，最低 '+rows.slice().sort(function(a,b){return a.val-b.val;})[0].label+' '+rows.slice().sort(function(a,b){return a.val-b.val;})[0].val+'。':'');
      lines.push('【图表类型】'+(vz.kind==='line'?'折线图':'条形图（直标 + 网格线）'));
      lines.push('【数据明细】');
      rows.forEach(function(r,i){ lines.push('  '+(i+1)+'. '+r.label+'：'+r.val); });
      if(rows.length){
        var avg=rows.reduce(function(a,b){return a+b.val;},0)/rows.length;
        var hi=rows.slice().sort(function(a,b){return b.val-a.val;})[0], lo=rows.slice().sort(function(a,b){return a.val-b.val;})[0];
        lines.push('【数据解读】平均 '+avg.toFixed(1)+'；最高为「'+hi.label+'」（'+hi.val+'），最低为「'+lo.label+'」（'+lo.val+'），两者相差 '+(hi.val-lo.val)+'。');
        lines.push('【教学建议】优先围绕「'+lo.label+'」设计下周微专题与分层练习，对「'+hi.label+'」的做法进行课堂经验分享，并在下次单元测评复测对照。');
      }
    }else if(type==='game'){
      var g=cur('game'), T=GAME_THEMES[g.theme]||GAME_THEMES.food;
      t='展示级互动游戏 · '+T.name;
      payload=Object.assign({},g);
      var rating=g.err<=1?'⭐⭐⭐ 金牌':(g.err<=3?'⭐⭐ 优秀':(g.err<=5?'⭐ 良好':'💪 继续练习'));
      summary='阳光超市情境 4 关闯关游戏「'+T.name+'」：当前第 '+g.level+' 关，得分 '+Math.max(0,g.score)+'，错误 '+g.err+' 次，评级 '+rating+'；支持认知、分类、清单核对与综合考核递进练习。';
      lines.push('【情境故事】'+T.story);
      lines.push('【关卡设计】1. 词汇认知·仓库找货 → 2. 分类整理·货架入架 → 3. 任务执行·清单核对 → 4. 复习巩固·店长考核');
      lines.push('【当前进度】第 '+g.level+' / 4 关，已完成关卡：'+(g.done.length?g.done.join('、'):'尚未通关')+'；得分 '+Math.max(0,g.score)+'，错误 '+g.err+' 次，评级 '+rating+'。');
      lines.push('【规则与评价】每次错误扣 15 分，可随时重置反复练习；课堂建议 2 人一组轮流操作，通关后口述分类依据。');
    }else if(type==='sim'){
      var sm=cur('sim');
      payload=sm;
      if(sm.scene==='ohm'){
        var I=sm.r>0?(sm.u/sm.r):0, P=sm.u*I;
        t='欧姆定律串联电路仿真（U='+sm.u+'V / R='+sm.r+'Ω）';
        summary='串联电路仿真：电压 '+sm.u+' V、电阻 '+sm.r+' Ω，实时计算电流 '+I.toFixed(2)+' A 与灯泡功率 '+P.toFixed(2)+' W，附现象解释与课堂追问。';
        lines.push('【实验参数】串联电路，电源电压 U = '+sm.u+' V，定值电阻 R = '+sm.r+' Ω。');
        lines.push('【计算结果】电流 I = U / R = '+I.toFixed(2)+' A；灯泡功率 P = U × I = '+P.toFixed(2)+' W。');
        lines.push('【现象解释】串联电路中电流处处相等；保持电压不变增大电阻，电流按反比减小，灯泡随之变暗。可让学生拖动滑块观察电压/电阻变化对电流和功率的共同影响。');
        lines.push('【课堂追问】若把电阻降为一半，电流和功率分别变成多少？请说出推理依据。');
      }else if(sm.scene==='ph'){
        var net=sm.base-sm.acid, ph=net>0?7+Math.log10(net+1):(net<0?7-Math.log10(Math.abs(net)+1):7);
        t='酸碱中和滴定仿真（酸 '+sm.acid+'mL / 碱 '+sm.base+'mL）';
        summary='强酸强碱等体积混合近似模型：酸 '+sm.acid+' mL、碱 '+sm.base+' mL，预测 pH ≈ '+ph.toFixed(2)+'（'+(ph<6.5?'酸性':(ph>7.5?'碱性':'接近中性'))+'），附中和判断与追问。';
        lines.push('【实验参数】酸 H⁺ '+sm.acid+' mL，碱 OH⁻ '+sm.base+' mL（强酸强碱等体积混合教学近似模型）。');
        lines.push('【预测结果】pH ≈ '+ph.toFixed(2)+'，溶液呈'+(ph<6.5?'酸性':(ph>7.5?'碱性':'接近中性'))+'。');
        lines.push('【现象解释】当酸碱物质的量相等时恰好中和；哪一方过量，溶液就显示哪一方的酸碱性。');
        lines.push('【课堂追问】哪种配比需要再加碱才能使溶液接近中性？');
      }else{
        var vs=parseRows(sm.votes), tot=vs.reduce(function(a,b){return a+Math.max(0,b.val);},0)||1;
        var top=vs.slice().sort(function(a,b){return b.val-a.val;})[0], cons=top?Math.round(top.val/tot*100):0;
        t='班级议事共识度仿真';
        summary='班级议事仿真：统计各方案票数并计算共识度 '+cons+'%，当前倾向「'+(top?top.label:'无')+'」，据此给出班规草案或分组协商建议。';
        lines.push('【票数统计】'+vs.map(function(x){return x.label+' '+x.val+' 票（'+Math.round(Math.max(0,x.val)/tot*100)+'%）';}).join('；'));
        lines.push('【共识判断】共识度 '+cons+'%，当前倾向：'+(top?top.label:'无')+'。');
        lines.push('【行动建议】'+(cons>=60?'可形成班规草案并进入表决':'需开展分组协商，补充少数意见后再投票')+'。');
      }
    }else if(type==='course'){
      var co=cur('course'); var cpts=String(co.points||'').split(/\r?\n/).map(function(s){return s.trim();}).filter(Boolean);
      t=co.title||'高阶交互课件';
      payload=co;
      summary='五年级《分数的意义》5 页单文件互动课件：'+(co.decl||'一页一得')+'；包含封面、三维目标、知识图谱（'+cpts.length+' 条）、随堂判分练习与分层作业，支持键盘/触屏翻页。';
      lines.push('【基本信息】'+[co.subject,co.grade,co.hours+'课时',co.kind].filter(Boolean).join(' · ')+'；导语：'+(co.decl||'一页一得，边看边练。'));
      lines.push('【5 页大纲】');
      lines.push('  01 封面：'+t);
      lines.push('  02 学习目标：知识与技能、过程与方法、情感态度价值观三维目标');
      lines.push('  03 知识图谱：'+cpts.map(function(p,i){return (i+1)+'. '+p;}).join('；'));
      lines.push('  04 互动练习：'+(co.quiz||'本课最重要的结论是什么？')+'（含判分反馈与重新作答）');
      lines.push('  05 小结与分层作业：基础作业为教材对应练习并写依据，提升作业为举生活反例并说明原因');
      lines.push('【使用说明】下载 HTML 后双击即可离线播放，支持键盘方向键/空格与触屏左右滑动翻页。');
    }else if(type==='exam'){
      var ex=cur('exam'), qs=buildExam(ex,S.examSeed);
      t=ex.title||(ex.grade+' '+ex.subject+'《分数加减法》分层试卷');
      payload=ex;
      summary='五年级数学《分数加减法》原创分层试卷，共 '+qs.length+' 题，覆盖 '+
        String(ex.ks||'').split(/[,，\n]/).filter(Boolean).join('、')+'，按基础/提升/综合分组并附双向细目表、参考答案与评分要点。';
      lines.push('【命题范围】'+(ex.grade||'五年级')+' '+(ex.subject||'数学')+'；知识点：'+String(ex.ks||'').split(/[,，\n]/).filter(Boolean).join('、')+'；题量 '+qs.length+' 题。');
      lines.push('【试卷题目与参考答案】');
      qs.forEach(function(x,i){
        lines.push('  '+(i+1)+'. ['+x.type+'｜'+x.k+'｜'+x.d+'] '+x.q+(x.o?'  ' + x.o.join(' '):''));
        lines.push('     答案：'+x.a+'；解析：'+x.exp);
      });
      lines.push('【双向细目表】按「知识点 × 基础/提升/综合」统计题量，确保每个核心知识点均有覆盖并体现难度梯度。');
    }else if(type==='diag'){
      var dg=cur('diag');
      var drows=String(dg.rows||'').split(/\r?\n/).map(function(l){return l.trim();}).filter(Boolean).map(function(l){
        var p=l.split(/[,，]/); return { point:(p[0]||'').trim(), type:(p[1]||'').trim(), n:Number(p[2])||0 };
      }).filter(function(r){return r.point;});
      var dsum=ERR_TYPES.map(function(k){ return { label:k, val:drows.filter(function(r){return r.type===k;}).reduce(function(a,b){return a+b.n;},0) }; });
      var dtot=dsum.reduce(function(a,b){return a+b.val;},0)||1;
      var dmain=dsum.slice().sort(function(a,b){return b.val-a.val;})[0];
      t=(dg.topic||'分数应用题')+'错题归因诊断';
      payload=dg;
      summary='五年级分数应用题五类归因诊断：累计 '+dtot+' 次错误，首要归因为「'+dmain.label+'」（'+dmain.val+' 次，占 '+Math.round(dmain.val/dtot*100)+'%），附高频薄弱点与针对性干预建议。';
      lines.push('【诊断专题】'+(dg.topic||'分数应用题')+'，累计 '+dtot+' 次错误记录。');
      lines.push('【五类归因分布】'+dsum.map(function(x){return x.label+' '+x.val+' 次（'+Math.round(x.val/dtot*100)+'%）';}).join('；'));
      lines.push('【高频薄弱点】'+drows.slice().sort(function(a,b){return b.n-a.n;}).slice(0,3).map(function(r){return r.point+'（'+r.type+'，'+r.n+' 次）';}).join('；'));
      lines.push('【首要归因与干预】'+dmain.label+'：回到定义与直观模型，先做举例—反例对比，本周安排 2 次 10 分钟微专题巩固；审题坚持「圈关键词—复述条件—画示意」三步法。');
    }else if(type==='intervene'){
      var iv=cur('iv'), ivplan=intervenePlan(iv);
      var iavg=((Number(iv.t1)||0)+(Number(iv.t2)||0)+(Number(iv.t3)||0))/3;
      var iscore=Number(iv.base)*0.3+Number(iv.homework)*0.25+Number(iv.join)*0.2+iavg*0.25;
      var itier=iscore<60?'A · 基础巩固型':(iscore<75?'B · 方法提升型':'C · 稳定发展型');
      t='学困生分层干预方案 · '+(iv.name||'学生 A');
      payload=iv;
      summary='四年级「'+(iv.focus||'计算薄弱')+'」学生 4 周分层任务与家校协同计划：综合指数 '+iscore.toFixed(1)+'，分层 '+itier+'，近三次测验 '+(iv.t1||0)+'→'+(iv.t2||0)+'→'+(iv.t3||0)+'，含退出判据。';
      lines.push('【学情画像】'+(iv.name||'学生 A')+'；基础诊断 '+iv.base+' 分、作业完成率 '+iv.homework+'%、课堂参与 '+iv.join+'%；近三次测验 '+(iv.t1||0)+'/'+ (iv.t2||0)+'/'+(iv.t3||0)+' 分。');
      lines.push('【综合评估】综合指数 '+iscore.toFixed(1)+'，分层：'+itier+'，重点突破：'+(iv.focus||'基础计算与概念')+'。');
      lines.push('【4 周分层任务】');
      ivplan.forEach(function(x){ lines.push('  '+x[0]+'：'+x[1]); });
      lines.push('【家校协同】每周五发送 1 条正向反馈（具体进步点 + 下周 1 个可执行动作），避免横向排名。');
      lines.push('【退出判据】连续 3 次基础题正确率 ≥85%、作业按时率 ≥90% 且主动提问 ≥2 次/周，转入常规分层教学。');
    }else if(type==='pbl'){
      var pb=cur('pbl'), psubs=String(pb.subs||'').split(/[,，]/).map(function(s){return s.trim();}).filter(Boolean);
      t='跨学科 PBL · '+(pb.topic||'校园雨水花园设计');
      payload=pb;
      summary='校园雨水花园跨学科 PBL（'+psubs.join('+')+'）：含驱动性问题、4 个子问题链、5 阶段 '+(pb.weeks||3)+' 周课时链与跨学科理解/数据论证/合作/表达 4 维度评价量规。';
      lines.push('【项目主题】'+(pb.topic||'校园雨水花园设计')+'；'+(pb.grade||'五年级')+'，'+(pb.weeks||3)+' 周，参与学科：'+psubs.join('、')+'。');
      lines.push('【驱动性问题】我们怎样用 '+psubs.join('、')+' 的知识，为校园设计一座能收集并利用雨水的花园，并向校方说服落地？');
      var pqs=String(pb.questions||'').split(/\r?\n/).map(function(s){return s.trim();}).filter(Boolean);
      if(pqs.length) lines.push('【子问题链】'+pqs.map(function(q,i){return (i+1)+'. '+q;}).join('；'));
      lines.push('【课时链】入项（勘察与问题清单）→ 探究 1（测量与滞蓄模型）→ 探究 2（资料与倡议书）→ 制作（平面图与展板）→ 展示（答辩与互评改进）。');
      lines.push('【评价量规】4 维度 × 4 级：跨学科理解、数据与论证、合作与分工、表达与反思（优秀 4 分至待改进 1 分）。');
      lines.push('【最终成果】场地测量表 + 雨水花园平面设计图 + 倡议书 + 3 分钟答辩。');
    }else if(type==='daily'){
      var dl=cur('daily'), dscore=dl.score||{};
      t=dl.title||'班级课堂表现积分榜与值日轮转表';
      payload=dl;
      summary='日常课堂可视化工具「'+t+'」：积分榜 '+Object.keys(dscore).map(function(k){return k+' '+dscore[k]+'分';}).join('、')+'，并附一周值日轮转安排，可现场记分与轮换。';
      lines.push('【工具说明】'+t+'，用于随堂即时表扬记分与值日轮换公示。');
      lines.push('【课堂积分榜】'+Object.keys(dscore).sort(function(a,b){return dscore[b]-dscore[a];}).map(function(k){return k+' '+dscore[k]+' 分';}).join('；'));
      lines.push('【值日轮转】'+(dl.duty||[]).join('；'));
      lines.push('【使用方法】小组每获一次表扬记 1 分，课代表课后核对，周五公布并轮换值日；可切换随机点名、随机分组与课堂倒计时。');
    }else if(type==='quick'){
      var qk=cur('quick');
      t=qk.title||'随堂抢答与计时器';
      payload=qk;
      summary='随堂互动小游戏「'+t+'」：抢答题「'+(qk.q||'单位“1”')+'」+ 60 秒抢答计时器 + 举手统计，当前累计 '+(qk.pts||0)+' 分，可立即进入可操作状态。';
      lines.push('【抢答题】'+(qk.q||'“单位 1”在分数应用题中指什么？'));
      lines.push('【参考答案】'+(qk.a||'一个整体'));
      lines.push('【课堂组织】开启 60 秒抢答计时器，学生举手作答后点「显示 / 隐藏答案」核对，答对加 1 分，当前累计 '+(qk.pts||0)+' 分。');
      lines.push('【拓展互动】可切换选项举手统计、词语接龙与骰子抽题，适配不同课型的随堂检测。');
    }else{
      var as=cur('asset');
      t=(as.title||'课堂素材')+' · SVG 素材';
      payload=as;
      summary='燕丹学校课堂 SVG 素材「'+(as.title||'')+'」：包含课堂板书、阅读之星奖状与班级座位表三件套，纯矢量可无损打印与下载复用，落款 '+(as.date||'2026年12月')+'。';
      lines.push('【素材类型】课堂板书 / 奖状 / 班级座位表（纯矢量 SVG，可无损打印与下载复用）。');
      lines.push('【主标题】'+(as.title||'')+'；署名：'+(as.name||'')+'；落款：'+(as.date||'')+'。');
      lines.push('【说明文字】'+(as.note||'')+'。');
      lines.push('【使用建议】板书用于主题导入，奖状用于阅读之星等即时激励，座位表张贴于教室门口便于值日与分组管理。');
    }
    if(lines.length < 3) lines.push('本作品由燕丹学校教学工坊生成，可载入后继续修改并保存到作品库。');
    return { type:type, title:t, summary:summary, payload:payload, text:lines.join('\n') };
  }
  function recordText(a){
    /* 完全按作品记录自身的 payload 还原人类可读正文，不读取当前模块状态 */
    return capture(a.type, a.payload || {}).text;
  }
  function saveCurrent(type){
    var c=capture(type);
    saveArt(c.type, c.title, c.summary, c.payload);
    S._current = c;
    return c;
  }
  function publishCurrent(type){
    /* 直接基于当前数据生成人类可读正文，绝不依赖异步 saveCurrent 的竞态 */
    var c=capture(type);
    S._current=c;
    saveArt(c.type, c.title, c.summary, c.payload);
    publish('edustudio', '【教学工坊】'+c.title,
      c.text+'\n\n—— 由教学工坊生成，欢迎回帖交流改进建议。',
      ['教学工坊', named(type).t]);
  }
  function publishArt(a){
    if(!a) return;
    publish('edustudio', '【教学工坊】'+a.title,
      recordText(a)+'\n\n—— 由教学工坊生成，欢迎回帖交流改进建议。',
      ['教学工坊', named(a.type).t]);
  }
  function artPreview(a){
    var s=String(a.summary||'').trim();
    if(s.length<60) s=recordText(a).replace(/\n+/g,'；').slice(0,220);
    return s;
  }
  function downloadArt(a){
    if(!a) return;
    var d=a.payload||{};
    if(a.type==='course' && d.title) return download((d.title||'互动课件')+'.html', buildCourseHTML(d), 'text/html;charset=utf-8');
    if(a.type==='viz' && d.rows){
      var svg=chartSVG(parseRows(d.rows), d.title||'评奖级图表', d.kind);
      var m=svg.match(/<svg[\s\S]*?<\/svg>/);
      if(m) return download((d.title||'评奖级图表')+'.svg', m[0], 'image/svg+xml;charset=utf-8');
    }
    if(a.type==='asset' && d.title) return download((d.title||'教学素材')+'.svg', assetSVG(d, d.kind||'cert'), 'image/svg+xml;charset=utf-8');
    download((a.title||'教学工坊作品').replace(/[\\/:*?"<>|]/g,'_')+'.txt', recordText(a), 'text/plain;charset=utf-8');
  }
  function loadArt(a){
    if(!a) return;
    S.mod=a.type;
    if(a.type==='game' && a.payload){ S.state.game=Object.assign({},a.payload); }
    else if((a.type==='daily'||a.type==='quick') && a.payload){ S.state[a.type]=Object.assign({},a.payload); }
    else if(a.payload){ S.data[a.type]=Object.assign({},a.payload); }
    if(typeof a.demoRun==='string' && DEMOS[a.demoRun]) DEMOS[a.demoRun]();
    render(); toast('已载入实物：'+a.title);
  }

  /* ---------------- 作品库 + 主渲染 ---------------- */
  function viewGallery(){
    var all=S.demo.concat(S.arts);
    return '<div class="es-out es-gallery-wrap" style="margin-top:32px">'+
      outHead('示范与我的作品库','示范 '+S.demo.length+' 份 · 我保存 '+S.arts.length+' 份 · 载入即刻出实物、下载、发到讨论区')+
      (all.length?'<div class="es-gallery">'+all.map(function(a){
        return '<div class="es-item"><h4>'+esc(a.title)+'</h4><span class="es-tag">'+esc(named(a.type).no+' '+named(a.type).t)+'</span>'+
          '<p class="es-preview">'+esc(artPreview(a))+'</p><div class="es-item-foot">'+
          '<span class="es-time">'+esc(a.author||'')+' · '+esc(String(a.at||'').slice(0,16).replace('T',' '))+'</span>'+
          '<div class="es-mod-actions"><button class="es-btn es-btn-sm" data-es="art-load" data-id="'+esc(a.id)+'">载入</button>'+
          '<button class="es-btn es-btn-sm" data-es="art-dl" data-id="'+esc(a.id)+'">下载</button>'+
          '<button class="es-btn es-btn-sm es-btn-p" data-es="art-pub" data-id="'+esc(a.id)+'">发到讨论区</button></div></div></div>';
      }).join('')+'</div>':'<div class="es-empty">暂无作品</div>')+'</div>';
  }
  var RENDER = { viz:viewViz, game:viewGame, sim:viewSim, course:viewCourse, exam:viewExam,
    diag:viewDiag, intervene:viewIntervene, pbl:viewPbl, daily:viewDaily, quick:viewQuick, asset:viewAsset };
  function buildHTML(){
    var m=named(S.mod);
    var main=(RENDER[S.mod]||viewViz)();
    return '<div class="es-wrap" id="es-root">'+
      '<a class="es-skip" href="#es-main">跳到主内容</a>'+
      '<div class="es-head"><div><p class="es-kicker">YANDAN · EDU STUDIO / v31.0 封闭论坛完善版</p>'+
      '<h1 class="es-title">教学工坊</h1><p class="es-decl">把教学工具做成案头活页手册：11 类可亲手操作的资源，一键出实物、可下载、可发到本页讨论区一起研讨。</p></div>'+
      '<div class="es-head-meta"><div class="es-stat"><b>11</b><span>互动模块</span></div><div class="es-stat"><b>'+S.arts.length+'</b><span>我的作品</span></div></div></div>'+
      '<div class="es-body"><nav class="es-nav" aria-label="教学工坊模块">'+
      '<div class="es-nav-h">MODULE INDEX</div>'+
      MODS.map(function(x){return '<button type="button" data-es="mod" data-v="'+x.id+'" aria-current="'+(S.mod===x.id)+'">'+
        '<span class="es-no">'+x.no+'</span><span>'+esc(x.t)+'</span></button>';}).join('')+'</nav>'+
      '<main class="es-main" id="es-main"><div class="es-mod-head"><span class="es-stamp">'+m.no+'</span>'+
      '<div><h2 class="es-mod-title">'+esc(m.t)+'</h2><p class="es-mod-sub">一键示范生成，立即出可见成果；保存到工坊或发到本页讨论区</p></div>'+
      actions(m.id)+'</div>'+main+viewGallery()+'</main></div></div>';
  }
  function render(){
    var host=document.getElementById('es-root');
    if(host){ host.outerHTML=buildHTML(); return; }
    var view=document.getElementById('view');
    if(view) view.insertAdjacentHTML('afterbegin', buildHTML());
  }
  function clearTimers(){
    clearInterval(S.state.timerId); S.state.timerId=null;
    clearInterval(S.state.quickTimerId); S.state.quickTimerId=null;
    if(S.state.daily) S.state.daily.running=false;
    if(S.state.quick) S.state.quick.running=false;
  }
  function findArt(id){
    return S.arts.filter(function(x){return x.id===id;})[0]||S.demo.filter(function(x){return x.id===id;})[0];
  }
  function onClick(e){
    var el=e.target.closest('[data-es]'); if(!el || !el.closest('#es-root')) return;
    var act=el.getAttribute('data-es');
    if(act==='mod'){
      clearTimers();
      S.mod=el.getAttribute('data-v'); render(); return;
    }
    if(act==='demo-run'){
      var dt=el.getAttribute('data-type')||S.mod;
      if(DEMOS[dt]){ clearTimers(); DEMOS[dt](); render(); toast('已一键生成示范成果：'+named(dt).t); }
      return;
    }
    if(act==='save'){ saveCurrent(el.getAttribute('data-type')); return; }
    if(act==='publish'){ publishCurrent(el.getAttribute('data-type')); return; }
    if(act==='viz-run') return runViz();
    if(act==='viz-dl') return vizDownload();
    if(act==='sim-run') return runSim();
    if(act==='c-gen') return genCourse();
    if(act==='c-dl'){ var d=S.data.course||{}; download((d.title||'互动课件')+'.html', buildCourseHTML(d), 'text/html;charset=utf-8'); return; }
    if(act==='e-gen') return genExam(false);
    if(act==='e-more') return genExam(true);
    if(act==='e-dl') return download('原创命题.txt', examText(), 'text/plain;charset=utf-8');
    if(act==='d-run') return runDiag();
    if(act==='i-run') return runIv();
    if(act==='p-run') return runPbl();
    if(act==='a-gen') return genAsset();
    if(act==='a-dl'){
      var kind=el.getAttribute('data-kind')||(S.data.asset||{}).kind||'cert';
      var ad=S.data.asset||{};
      return download('教学素材-'+kind+'.svg', assetSVG(ad, kind), 'image/svg+xml;charset=utf-8');
    }
    if(act==='art-load') return loadArt(findArt(el.getAttribute('data-id')));
    if(act==='art-dl') return downloadArt(findArt(el.getAttribute('data-id')));
    if(act==='art-pub') return publishArt(findArt(el.getAttribute('data-id')));
    if(act.indexOf('g-')===0) return gameClick(el);
    if(act.indexOf('d-')===0) return dailyClick(el);
    if(act.indexOf('q-')===0) return quickClick(el);
  }
  function onChange(e){
    var id=e.target && e.target.id;
    if(id==='es-g-theme' && S.state.game){ S.state.game=null; initGame(); S.state.game.theme=e.target.value; render(); }
    if(id && id.indexOf('es-')===0 && e.target.type==='range') render();
  }
  function init(){
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    if(window.Views) window.Views.edustudio = buildHTML;
    boot();
  }
  window.EduStudio = { html:buildHTML, render:render, init:init, MODS:MODS, boot:boot, DEMOS:DEMOS };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
