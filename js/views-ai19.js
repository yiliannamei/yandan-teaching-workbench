/* ==========================================================
   views-ai19.js · v19.0 五育评语 + AI 备课与讲评 + 真实使用证据
   ----------------------------------------------------------
     window.WYU.html()  教学百宝箱「五育评语」面板（勾选五育标签 → 生成 → 教师终审 + 留痕）
     Views.lessonai      #/lessonai  上传照片 → 错题表 → 讲评提纲 + 分层练习 → 审核入库
     Views.evidence      #/evidence  真实使用证据：时间账 / 参与账 / AI 账 / 反馈账
   数据来自 /api/ai/*（v19.0）；单文件离线版用本地模板降级，仍可演示。
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || typeof Views === 'undefined') return;
  window.Actions = window.Actions || {};

  function ICO(i){ return (window.icon ? icon(i) : ''); }
  function E(s){ return (window.esc ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s)); }
  function srv(){ return !!(window.Net && Net.mode === 'server'); }
  function curMe(){ return srv() ? (Net.me || null) : null; }
  function isTeacher(){ var m = curMe(); return !!(m && (m.role === 'teacher' || m.role === 'admin')); }
  function isAdmin(){ var m = curMe(); return !!(m && m.role === 'admin'); }
  function tag(t, tone){ return '<span class="gov-tag ' + (tone || '') + '">' + E(t) + '</span>'; }
  function pill(t, tone){ return '<span class="ai-pill ' + (tone || '') + '">' + E(t) + '</span>'; }
  function ago(s){
    if(!s) return '';
    var t = new Date(s).getTime();
    if(isNaN(t)) return String(s).slice(0, 16).replace('T', ' ');
    var d = Date.now() - t;
    if(d < 0) return '刚刚';
    if(d < 60000) return '刚刚';
    if(d < 3600000) return Math.floor(d / 60000) + ' 分钟前';
    if(d < 86400000) return Math.floor(d / 3600000) + ' 小时前';
    if(d < 86400000 * 30) return Math.floor(d / 86400000) + ' 天前';
    return String(s).slice(0, 10);
  }
  function hero(kicker, title, sub, acts, side){
    return '<section class="idn-hero">'
      + '<div class="idn-hero-main">'
      +   '<div class="idn-kicker">' + ICO('star') + E(kicker) + '</div>'
      +   '<h1>' + E(title) + '</h1>'
      +   '<p>' + sub + '</p>'
      +   (acts ? '<div class="idn-hero-acts">' + acts + '</div>' : '')
      + '</div>'
      + (side ? '<div class="idn-hero-side">' + side + '</div>' : '')
      + '</section>';
  }
  function emptyBox(ico, title, tip){
    return '<div class="card gov-empty">' + ICO(ico) + '<b>' + E(title) + '</b><span>' + E(tip) + '</span></div>';
  }
  function fileUrl(u){
    if(!u) return '';
    if(/^data:/.test(u)) return u;
    var tok = (srv() && Net.token) ? ('&t=' + encodeURIComponent(Net.token)) : '';
    return u + (u.indexOf('?') > -1 ? '&' : '?') + 'inline=1' + tok;
  }
  function promptPanel(p, title){
    if(!p) return '';
    var fs = (p.fewShot || []).map(function(f){
      return '<div class="ai-prompt-fs"><b>示例资料</b><div>' + E(f.q) + '</div><b>示例输出</b><div>' + E(f.a) + '</div></div>';
    }).join('');
    return '<details class="ai-prompt"><summary>' + ICO('doc') + ' 查看提示词设计（角色 / 约束 / few-shot / 拒答规则 / 离线降级）'
      + '<span class="ai-prompt-t">' + E(title || (p.name || '提示词')) + '</span></summary>'
      + '<div class="ai-prompt-in">'
      +   '<div class="ai-prompt-row"><b>角色</b><div>' + E(p.role) + '</div></div>'
      +   '<div class="ai-prompt-row"><b>约束（' + (p.constraints || []).length + ' 条）</b><ol>'
      +     (p.constraints || []).map(function(x){ return '<li>' + E(x) + '</li>'; }).join('') + '</ol></div>'
      +   (fs ? '<div class="ai-prompt-row"><b>few-shot 示例</b>' + fs + '</div>' : '')
      +   '<div class="ai-prompt-row"><b>拒答与纠偏规则</b><div>' + E(p.refusal) + '</div></div>'
      +   '<div class="ai-prompt-row"><b>模型不可用时的离线降级</b><div>' + E(p.fallback) + '</div></div>'
      +   (p.temperature != null ? '<div class="ai-prompt-row"><b>温度</b><div>' + E(p.temperature) + '（越低越稳定）</div></div>' : '')
      + '</div></details>';
  }

  /* ---------------- 配置（服务器优先，离线用内置） ---------------- */
  var FALLBACK_CFG = {"wuyu": {"dims": [{"k": "de", "name": "德", "label": "品德发展", "tags": [{"k": "de_respect", "t": "尊敬师长", "p": "尊敬师长，见到老师主动问好"}, {"k": "de_helper", "t": "乐于助人", "p": "乐于帮助同学，小组里总愿意搭把手"}, {"k": "de_rule", "t": "遵守规则", "p": "遵守课堂与校园规则，集体活动听指挥"}, {"k": "de_duty", "t": "责任心强", "p": "值日与班级事务认真负责，交给的事让人放心"}, {"k": "de_honest", "t": "诚实守信", "p": "待人真诚，做错事能主动承认并改正"}, {"k": "de_patriot", "t": "爱国爱校", "p": "积极参加升旗与主题活动，关心集体和家乡"}]}, {"k": "zhi", "name": "智", "label": "学业发展", "tags": [{"k": "zhi_base", "t": "基础扎实", "p": "基础知识扎实，课堂提问能准确作答"}, {"k": "zhi_think", "t": "善于思考", "p": "爱动脑筋，常能提出自己的问题与想法"}, {"k": "zhi_read", "t": "阅读广泛", "p": "阅读面广，表达时有内容、有例子"}, {"k": "zhi_improve", "t": "进步明显", "p": "近期学习进步明显，作业质量稳步提升"}, {"k": "zhi_focus", "t": "专注认真", "p": "上课专注，笔记记得清楚有序"}, {"k": "zhi_apply", "t": "学以致用", "p": "能把课堂所学用到观察与实践中"}]}, {"k": "ti", "name": "体", "label": "身心发展", "tags": [{"k": "ti_sport", "t": "热爱运动", "p": "喜欢运动，体育课和课间锻炼都很投入"}, {"k": "ti_persist", "t": "坚持锻炼", "p": "坚持每天锻炼，体质测试成绩稳步提高"}, {"k": "ti_team", "t": "团队合作", "p": "球类与集体项目中能与同伴配合"}, {"k": "ti_health", "t": "作息规律", "p": "作息规律、精神饱满，注意用眼卫生"}, {"k": "ti_sunny", "t": "阳光开朗", "p": "性格阳光开朗，遇到困难不轻易放弃"}, {"k": "ti_calm", "t": "情绪稳定", "p": "能管理自己的情绪，和同学相处融洽"}]}, {"k": "mei", "name": "美", "label": "审美素养", "tags": [{"k": "mei_art", "t": "艺术表现", "p": "绘画或手工有想法，作品有自己的风格"}, {"k": "mei_music", "t": "音乐表现", "p": "歌唱与节奏感好，音乐课上敢于展示"}, {"k": "mei_taste", "t": "审美感知", "p": "能发现生活中的美，作业与板书整洁美观"}, {"k": "mei_show", "t": "勇于展示", "p": "愿意在班级活动中展示自己的才艺"}, {"k": "mei_lang", "t": "语言之美", "p": "朗读有感情，习作语言生动"}, {"k": "mei_culture", "t": "文化传承", "p": "喜欢传统文化，古诗文诵读投入"}]}, {"k": "lao", "name": "劳", "label": "劳动实践", "tags": [{"k": "lao_duty", "t": "值日认真", "p": "值日认真，扫除与整理有条理"}, {"k": "lao_skill", "t": "动手能力强", "p": "动手能力强，实验与手工操作规范"}, {"k": "lao_home", "t": "家务参与", "p": "在家主动分担家务，自理能力好"}, {"k": "lao_practice", "t": "实践积极", "p": "实践活动与志愿服务积极参加"}, {"k": "lao_save", "t": "爱护公物", "p": "爱护公物，节约粮食与水电"}, {"k": "lao_plant", "t": "种植养护", "p": "班级种植角与绿植养护很上心"}]}], "prompt": {"name": "五育评语", "role": "你是燕丹学校班主任的评语助手，依据教师勾选的「五育」观察标签，为学生写一段期末/阶段评语。", "constraints": ["必须覆盖德、智、体、美、劳五个维度中教师勾选的内容，未勾选的维度不要编造表现；", "每条观察要落到具体行为与进步，不写空泛套话，不比较名次，不贴标签；", "用第二人称「你」称呼学生（开头用教师给的代号/化名，不写真实姓名）；", "不出现成绩排名、家庭隐私、健康缺陷、外貌评价；不承诺奖励或结果；", "先写闪光点，再写 1—2 条可执行的建议，结尾给一句鼓励；全文 160—260 字；", "信息不足（勾选维度少于 2 个且没有补充观察）时，不生成完整评语，提示老师再补充观察。"], "fewShot": [{"q": "代号：小宇｜六年级｜数学｜标签：德·乐于助人、智·进步明显、体·热爱运动、美·艺术表现、劳·值日认真｜补充：单元测验进步 8 分", "a": "小宇：这学期你在品德上乐于帮助同学，小组里总愿意搭把手；学习上进步明显，单元测验进步了 8 分，作业质量稳步提升；体育课上你热爱运动，篮球场上跑得最欢；美育方面，你的绘画有想法，作品有自己的风格；值日时你认真负责，打扫得干净又有条理。老师希望你下学期继续保持这份热情，把这份细心也用在审题上，你会更出色。继续加油，老师一直看好你！"}], "refusal": "勾选少于 2 个维度且无补充观察 → 不生成，提示「请再补充 1—2 条观察或维度」；出现真实姓名、成绩排名、家庭隐私 → 改用代号与行为描述，不输出敏感信息。", "fallback": "模型不可用时切到本地五育模板：按勾选标签的五育句式拼成一段，补充观察原样并入，并标注「离线模板」；教师仍可修改后终审入库。", "temperature": 0.5}, "styles": [{"k": "warm", "t": "温暖鼓励"}, {"k": "brief", "t": "简洁规范"}]}, "lesson": {"prompt": {"name": "AI 备课与讲评", "role": "你是学校学科教研员的备课助手，依据教师提供的错题统计（题号、知识点、错因、错人数），写讲评课提纲并设计分层练习。", "constraints": ["只使用教师给出的错题数据，不编造人数、题号与知识点；", "先列高频错题（错误率 ≥ 30% 或错误人数最多的 3 道），再按「导入—典型错例—归因—变式—当堂检测」写提纲并分配分钟；", "分层练习分「基础巩固 / 提高 / 拓展」三层，每题写清对应知识点、练什么、题量或题目要求；", "不出现学生姓名；题目为原创或改编建议，不能照搬付费试题；", "若只有 1 道错题，说明「样本较少，建议补充同单元错题」，仍给出简版提纲；", "输出 250—500 字，口吻面向授课老师，简洁可执行。"], "fewShot": [{"q": "五年级数学｜分数的加法和减法｜错题：第7题 异分母分数加减 概念不清 18/40；第9题 通分 计算错误 12/40", "a": "【高频错题】第 7 题《异分母分数加减》错误率 45%，第 9 题《通分》错误率 30%。\n【讲评提纲】①数据回顾（2 分钟）：出示两题错误率；②典型错例（10 分钟）：展示第 7 题「直接分子分母相加」的错解，对比画图说明先通分再相加；③归因（5 分钟）：概念不清—没有理解分数单位不同不能直接相加；计算错误—通分时找最小公倍数不熟练；④变式（10 分钟）：基础层 2 题同分母与异分母对比，提高层 1 题找错并改正，拓展层 1 题解决「剩多少」实际问题；⑤当堂检测（5 分钟）：3 道同类题。\n【分层练习】基础：异分母加减 4 题（写通分过程）；提高：判断并改正错解 2 题；拓展：用分数加减解决生活问题 1 题。"}], "refusal": "没有错题条目（或全部错人数为 0）→ 不生成提纲，提示老师补充错题或换一份卷子；数据互相矛盾时先提示核对，不猜测。", "fallback": "模型不可用时切到本地讲评模板：按错率排序取高频错题 → 套用「错因策略卡」（概念不清 / 计算错误 / 审题不清 / 表达不规范 / 方法不熟 / 粗心大意）生成提纲与三层练习框架，教师补充具体题目后审核入库。", "temperature": 0.3}, "errTypes": ["概念不清", "计算错误", "审题不清", "表达不规范", "方法不熟", "粗心大意"], "errCards": {"概念不清": {"why": "概念边界没分清，把相近的说法混在一起", "teach": "用对比表把易混概念并排呈现，先判断再解释", "basic": "辨一辨：给出 4 个相近表述，判断对错并说明理由", "plus": "变一变：换一个情境，仍用同一概念解释", "ext": "用一用：把概念讲给同伴听，并举一个生活中的例子"}, "计算错误": {"why": "算理不清或计算习惯不好（进位、退位、单位换算）", "teach": "先估后算，板书完整过程，标出易错步骤", "basic": "算一算：同类型计算 4 题，写出过程并验算", "plus": "改一改：给出含典型错误的解法，找出错在哪一步", "ext": "编一编：自编一道同类型题并给出标准解答"}, "审题不清": {"why": "没有圈画关键词，忽略题目条件或问法", "teach": "示范圈画关键词，比较「变了什么、没变什么」", "basic": "圈一圈：读题圈出关键词与问题，再说先求什么", "plus": "换一换：改写题目条件后再做，比较解法差异", "ext": "命一题：围绕同一知识点自拟一道容易审错条件的题"}, "表达不规范": {"why": "步骤、单位或结论书写不完整，答非所问", "teach": "给出评分要点与标准答案，对照修改", "basic": "补一补：把缺少步骤、单位或结论的解答补完整", "plus": "评一评：按评分要点给两份作答打分并说明理由", "ext": "写一写：用三句话写清解题思路，要求有依据"}, "方法不熟": {"why": "找不到切入点，缺少可迁移的方法", "teach": "归纳通用步骤：读题—找关系—列式或画图—检验", "basic": "仿一仿：按示例方法完成 2 道同类题", "plus": "换一换：改变问题顺序或条件，仍用同一方法", "ext": "用一用：把方法用到一道跨情境题里"}, "粗心大意": {"why": "抄错数、看错符号、漏做，检查习惯不足", "teach": "课堂限时小测 + 同桌互查，强调检查顺序", "basic": "查一查：给出一份有 3 处笔误的作业，逐处订正", "plus": "限时练：8 分钟完成 6 道基础题，先检查再交", "ext": "养习惯：设计一份个人检查清单并在下次作业中使用"}}}, "scenes": {"notice": "通知发布", "lesson": "备课与讲评", "comment": "评语撰写", "other": "其他"}};
  var TC = window.AI19CFG || (window.AI19CFG = { cfg: null, loaded: false, loading: null, err: '' });
  function cfgNow(){
    if(TC.cfg) return TC.cfg;
    var f = FALLBACK_CFG || {};
    TC.cfg = {
      ok: true, version: '19.0', offlineDemo: true,
      external: { configured: false, enabled: false, enabledByAdmin: false, model: '本地模板（离线可用）', visionConfigured: false, visionModel: '' },
      dataPolicy: '离线演示模式：所有内容只在本机浏览器内生成，不上传任何数据；服务器模式下默认数据不出校，只有管理员开启外部模型后才会调用外部模型。',
      wuyu: (f.wuyu || { dims: [], prompt: null, styles: [] }),
      lesson: (f.lesson || { prompt: null, errTypes: [], errCards: {} }),
      canUse: true, teacherName: '离线演示', scenes: (f.scenes || {})
    };
    return TC.cfg;
  }
  function cfgNeed(){ return srv() && !TC.loaded && !TC.loading && !TC.err; }
  function loadCfg(force){
    if(!srv()){ cfgNow(); return Promise.resolve(); }
    if(TC.loading) return TC.loading;
    if(TC.loaded && !force) return Promise.resolve();
    TC.loading = Net.req('ai/teach/config').then(function(d){
      TC.loading = null;
      if(d && d.ok){ TC.cfg = d; TC.err = ''; TC.loaded = true; }
      else { TC.err = (d && d.error) || '配置读取失败'; }
    }, function(){ TC.loading = null; TC.err = '连不上服务器，已切到本机模板'; cfgNow(); });
    return TC.loading;
  }

  /* ==========================================================
     一、五育评语（教学百宝箱 · 评语）
     ========================================================== */
  var WY = window.WUYUUI || (window.WUYUUI = {
    alias: '', grade: '', subject: '', term: '本学期', style: 'warm',
    tags: {}, extra: '', cur: null, editing: '', note: '',
    beforeMin: 20, afterMin: 5, busy: false,
    list: null, listTotal: 0, listApproved: 0, listLoading: false,
    localList: [], err: '', loadedOnce: false
  });

  function wyTags(){ return Object.keys(WY.tags).filter(function(k){ return WY.tags[k]; }); }
  function wyEnsure(){
    if(cfgNeed()){
      loadCfg().then(function(){ if(window.App && App.route === 'toolbox') App.render(); });
    }
    if(WY.loadedOnce || !srv() || !isTeacher()) return;
    WY.loadedOnce = true;
    WY.listLoading = true;
    Net.req('ai/wuyu?status=all').then(function(d){
      WY.listLoading = false;
      if(d && d.ok){ WY.list = d.list || []; WY.listTotal = d.total || 0; WY.listApproved = d.approved || 0; WY.err = ''; }
      else if(d && d.needLogin){ WY.list = []; }
      else { WY.err = (d && d.error) || ''; }
      if(window.App && App.route === 'toolbox') App.render();
    }, function(){ WY.listLoading = false; });
  }
  function wyReload(){
    if(!srv() || !isTeacher()) return Promise.resolve();
    return Net.req('ai/wuyu?status=all').then(function(d){
      if(d && d.ok){ WY.list = d.list || []; WY.listTotal = d.total || 0; WY.listApproved = d.approved || 0; }
    }, function(){});
  }
  function wyLocalGen(alias, ks, extra, style){
    var cfg = cfgNow();
    var dims = ((cfg.wuyu || {}).dims || []);
    var by = {};
    ks.forEach(function(k){
      dims.forEach(function(d){
        (d.tags || []).forEach(function(t){
          if(t.k === k && !by[d.k]) by[d.k] = [];
          if(t.k === k) by[d.k].push(t.p);
        });
      });
    });
    var lab = { de: '品德上', zhi: '学习上', ti: '体育与身心发展上', mei: '审美素养上', lao: '劳动实践上' };
    var parts = [];
    ['de', 'zhi', 'ti', 'mei', 'lao'].forEach(function(k){
      if(by[k] && by[k].length) parts.push('在' + lab[k] + '，你' + by[k].slice(0, 2).join('，'));
    });
    var body = parts.length ? parts.join('；') + '。' : '';
    if(extra) body += '老师还注意到：' + String(extra).replace(/[。\s]+$/, '') + '。';
    var tips = style === 'brief'
      ? '希望你继续保持这些好习惯，把优点带到下学期的每一天。'
      : '希望你继续保持这份认真与热情，把这份细心也用到容易忽略的地方，你会越来越出色。';
    var tail = style === 'brief' ? '继续加油！' : '老师一直看好你，新学期见！';
    var text = (String(alias || '同学').trim() + '：这学期，' + body + '老师建议：' + tips + tail).replace(/。+/g, '。');
    return text;
  }
  function wyTagLabel(t){ return (t.dimName || '') + '·' + (t.t || ''); }

  function wyHtml(){
    var cfg = cfgNow();
    wyEnsure();
    var dims = ((cfg.wuyu || {}).dims || []);
    var ks = wyTags();
    var ext = cfg.external || {};
    var online = !!ext.enabled;
    var tagsHtml = dims.map(function(d){
      return '<div class="wy-dim"><div class="wy-dim-h"><b>' + E(d.name) + '</b><span>' + E(d.label) + '</span></div>'
        + '<div class="wy-tags">' + (d.tags || []).map(function(t){
            var on = !!WY.tags[t.k];
            return '<label class="wy-tag' + (on ? ' on' : '') + '" title="' + E(t.p) + '">'
              + '<input type="checkbox" data-act="wy-tag" data-k="' + E(t.k) + '"' + (on ? ' checked' : '') + '><span>' + E(t.t) + '</span></label>';
          }).join('') + '</div></div>';
    }).join('');

    var outHtml = '';
    if(WY.cur){
      var r = WY.cur;
      var modeP = r.mode === 'online'
        ? pill('在线模型 · ' + (r.model || ''), 'ok')
        : (r.mode === 'local' ? pill('离线演示 · 本机模板', 'muted') : pill('本地五育模板 · 离线降级', 'ok'));
      outHtml = '<div class="wy-out">'
        + '<div class="wy-out-h"><b>' + ICO('bulb') + ' 评语草稿</b>'
        +   pill('AI 生成', 'ok') + modeP
        +   pill('耗时 ' + ((r.ms || 0) > 0 ? r.ms : '<1') + ' ms', 'muted')
        +   (r.tokensIn || r.tokensOut ? pill('tokens ' + (r.tokensIn || 0) + ' / ' + (r.tokensOut || 0), 'muted') : '')
        +   (r.tags && r.tags.length ? pill('五育标签 ' + r.tags.length + ' 个', 'muted') : '')
        + '</div>'
        + '<div class="wy-out-sub">AI 只依据你勾选的标签与补充观察起草，<b>请老师逐字审阅修改后再终审入库</b>；终审会记录审核人、时间、是否修订与内容哈希。</div>'
        + '<textarea id="wy-final" class="ai-ta wy-final" rows="7" maxlength="600">' + E(WY.editing || r.draft || '') + '</textarea>'
        + '<div class="wy-rev">'
        +   '<label>修订说明（选填）<input id="wy-note" class="ai-inp" type="text" maxlength="100" value="' + E(WY.note) + '" placeholder="如：把「乐于助人」换成具体事例"></label>'
        +   '<label>使用前耗时（分钟）<input id="wy-before" class="ai-inp" type="number" min="0" max="240" value="' + E(WY.beforeMin) + '"></label>'
        +   '<label>使用后耗时（分钟）<input id="wy-after" class="ai-inp" type="number" min="0" max="240" value="' + E(WY.afterMin) + '"></label>'
        + '</div>'
        + '<div class="wy-acts">'
        +   '<button type="button" class="btn primary" data-act="wy-approve">' + ICO('check') + ' 终审入库（记入评语库与时间账）</button>'
        +   '<button type="button" class="btn ghost" data-act="wy-copy">复制评语</button>'
        +   '<button type="button" class="btn ghost" data-act="wy-regen">重新生成</button>'
        + '</div>'
        + '<div class="ai-note-line">' + ICO('shield') + ' 学生姓名不出现在提示词里：代号/化名 + 五育标签 + 补充观察，' + (online ? '当前已开启外部模型（由管理员控制）' : '当前为本地模板生成，数据不出校') + '。</div>'
        + '</div>';
    }

    var listHtml = '';
    var arr = srv() ? (WY.list || []) : (WY.localList || []);
    var approved = srv() ? arr.filter(function(x){ return x.status === 'approved'; }) : arr;
    if(!srv() && !approved.length){ listHtml = ''; }
    else if(approved.length){
      listHtml = '<div class="wy-lib"><div class="wy-lib-h"><b>已终审入库的评语</b><span>共 ' + (srv() ? (WY.listApproved || approved.length) : approved.length) + ' 条 · 每条都带 AI 标识与修改留痕</span></div>'
        + approved.slice(0, 12).map(function(x){
            var rev = x.review || {};
            return '<div class="wy-lib-card">'
              + '<div class="wy-lib-top"><b>' + E(x.alias || '') + '</b>'
              +   '<span>' + E([x.grade, x.subject, x.term].filter(Boolean).join(' · ')) + '</span>'
              +   pill('AI 生成', 'ok') + pill(rev.edited || x.edited ? '老师修订' : '原文采纳', rev.edited || x.edited ? 'warn' : 'muted')
              +   '<span class="wy-lib-by">' + E(rev.by || x.by || '') + ' · ' + E(ago(rev.at || x.at)) + '</span></div>'
              + '<div class="wy-lib-txt">' + E(x.final || x.draft || '') + '</div>'
              + '<div class="wy-lib-meta">'
              +   (x.tags || []).map(function(t){ return tag((t.dimName || '') + '·' + (t.t || ''), ''); }).join(' ')
              +   (rev.note ? ' <span>修订说明：' + E(rev.note) + '</span>' : '')
              +   (rev.finalHash ? ' <span>终审哈希 ' + E(rev.finalHash) + '</span>' : '')
              +   ((x.beforeMin || x.afterMin) ? ' <span>耗时 ' + E(x.beforeMin || 0) + '→' + E(x.afterMin || 0) + ' 分钟</span>' : '')
              + '</div></div>';
          }).join('')
        + '</div>';
    } else if(WY.listLoading){
      listHtml = '<div class="wy-lib"><div class="wy-lib-h"><b>已终审入库的评语</b><span>读取中…</span></div></div>';
    } else {
      listHtml = '<div class="wy-lib"><div class="wy-lib-h"><b>已终审入库的评语</b><span>还没有。生成并终审后，评语会带留痕保存在这里。</span></div></div>';
    }

    var titleWarn = !WY.cur && ks.length < 2 && !String(WY.extra || '').trim() && (WY.alias || WY.extra)
      ? '<div class="wy-warn">' + ICO('shield') + ' 至少勾选 2 个五育标签，或补充 1 条具体观察，否则不会生成（提示词拒答规则）。</div>' : '';

    return '<section class="tb-card wy-card">'
      + '<div class="wy-head"><div><h3 class="wy-h3">' + ICO('edit') + ' 五育评语 <span>德 · 智 · 体 · 美 · 劳</span></h3>'
      +   '<p class="wy-sub">勾选五育标签 → 生成个性化评语草稿（' + (online ? '外部模型' : '本地模板') + '）→ 教师修改 → 终审留痕入库。学生只写代号或化名，不写真实姓名。</p></div>'
      +   '<div class="wy-head-tags">' + pill(online ? '已开启外部模型' : '数据不出校 · 本地模板', online ? 'warn' : 'ok')
      +     (srv() && !isTeacher() ? pill('当前账号不可生成（仅教师/管理员）', 'rose') : '') + '</div></div>'
      + '<div class="wy-form">'
      +   '<label><span>学生代号 / 化名 <i>必填</i></span><input id="wy-alias" class="ai-inp" type="text" maxlength="10" value="' + E(WY.alias) + '" placeholder="如：小宇（不要填真实姓名）"></label>'
      +   '<label>年级<input id="wy-grade" class="ai-inp" type="text" maxlength="8" value="' + E(WY.grade) + '" placeholder="如：六年级"></label>'
      +   '<label>学科<input id="wy-subject" class="ai-inp" type="text" maxlength="8" value="' + E(WY.subject) + '" placeholder="如：数学"></label>'
      +   '<label>学期<input id="wy-term" class="ai-inp" type="text" maxlength="12" value="' + E(WY.term) + '" placeholder="如：本学期"></label>'
      +   '<label>风格<select id="wy-style" class="ai-sel">'
      +     ((cfg.wuyu || {}).styles || []).map(function(s){
            return '<option value="' + E(s.k) + '"' + (WY.style === s.k ? ' selected' : '') + '>' + E(s.t) + '</option>';
          }).join('') + '</select></label>'
      + '</div>'
      + '<div class="wy-dims">' + tagsHtml + '</div>'
      + '<label class="wy-extra">补充 1—2 条具体观察（没有对应标签时必填）<textarea id="wy-extra" class="ai-ta" rows="2" maxlength="120" placeholder="如：这次单元测验进步了 8 分；主动帮同学讲题">' + E(WY.extra) + '</textarea></label>'
      + titleWarn
      + '<div class="wy-acts"><button type="button" id="wy-gen-btn" class="btn primary" data-act="wy-gen">' + ICO('bulb') + ' 生成评语草稿</button>'
      +   '<span class="ai-note-line">已勾选 <b id="wy-tagcount">' + ks.length + '</b> 个标签' + (srv() && isTeacher() ? '' : ' · 未登录教师账号时只能离线演示') + '</span></div>'
      + promptPanel((cfg.wuyu || {}).prompt, '五育评语提示词')
      + '<div class="ai-note-line">' + ICO('shield') + ' ' + E(cfg.dataPolicy || '') + '</div>'
      + outHtml
      + listHtml
      + '</section>';
  }

  window.WYU = { html: wyHtml, state: WY };

  Actions['wy-tag'] = function(ds, el){
    if(!el) return;
    WY.tags[ds.k] = !!el.checked;
    var box = el.parentNode;
    if(box && box.classList) box.classList.toggle('on', !!el.checked);
    var c = document.getElementById('wy-tagcount');
    if(c) c.textContent = String(wyTags().length);
  };
  function wyReadForm(){
    function v(id, key){
      var el = document.getElementById(id);
      if(el) WY[key] = String(el.value || '');
    }
    v('wy-alias', 'alias'); v('wy-grade', 'grade'); v('wy-subject', 'subject');
    v('wy-term', 'term'); v('wy-style', 'style'); v('wy-extra', 'extra');
    var fn = document.getElementById('wy-final'); if(fn) WY.editing = String(fn.value || '');
    var no = document.getElementById('wy-note'); if(no) WY.note = String(no.value || '');
    var bf = document.getElementById('wy-before'); if(bf && bf.value !== '') WY.beforeMin = Math.max(0, Math.min(240, parseInt(bf.value, 10) || 0));
    var af = document.getElementById('wy-after'); if(af && af.value !== '') WY.afterMin = Math.max(0, Math.min(240, parseInt(af.value, 10) || 0));
  }

  Actions['wy-gen'] = function(){
    wyReadForm();
    var ks = wyTags();
    if(!String(WY.alias).trim()){ toast('请填写学生代号或化名（不要填真实姓名）'); var a = document.getElementById('wy-alias'); if(a) a.focus(); return; }
    if(ks.length < 2 && !String(WY.extra).trim()){ toast('请至少勾选 2 个五育标签，或补充 1 条具体观察'); return; }
    if(!srv()){
      var t0 = Date.now();
      var draft = wyLocalGen(WY.alias, ks, WY.extra, WY.style);
      WY.cur = { id: 'local_' + t0, alias: WY.alias, draft: draft, mode: 'local', model: '本机模板', ms: Math.max(1, Date.now() - t0),
                 tags: ks.map(function(k){ return { k: k }; }), beforeMin: WY.beforeMin, afterMin: WY.afterMin };
      WY.editing = draft; WY.note = '';
      App.render();
      toast('已用离线模板生成（单文件演示版不联网）');
      return;
    }
    if(!isTeacher()){ toast('五育评语仅教师与管理员可用，请用教师账号登录'); if(!curMe() && Actions['net-login']) Actions['net-login'](); return; }
    if(WY.busy) return;
    WY.busy = true;
    var btn = document.getElementById('wy-gen-btn');
    if(btn){ btn.disabled = true; btn.textContent = '正在生成评语…'; }
    Net.req('ai/wuyu', { method: 'POST', body: {
      alias: WY.alias, grade: WY.grade, subject: WY.subject, term: WY.term, style: WY.style,
      tags: ks, extra: WY.extra
    } }).then(function(d){
      WY.busy = false;
      if(!d.ok){
        toast(d.error || '生成失败');
        if(btn){ btn.disabled = false; btn.textContent = '生成评语草稿'; }
        if(d.needLogin && Actions['net-login']) Actions['net-login']();
        return;
      }
      WY.cur = d.record || null;
      WY.editing = (WY.cur && WY.cur.draft) || '';
      WY.note = '';
      App.render();
      toast((WY.cur && WY.cur.mode === 'online') ? '已由外部模型生成，请老师审阅' : '已用本地模板生成（数据不出校），请老师审阅');
    }, function(){
      WY.busy = false;
      toast('网络异常，请稍后再试');
      if(btn){ btn.disabled = false; btn.textContent = '生成评语草稿'; }
    });
  };

  Actions['wy-regen'] = function(){
    WY.cur = null; WY.editing = ''; WY.note = '';
    App.render();
  };

  Actions['wy-copy'] = function(){
    wyReadForm();
    var txt = String(WY.editing || '').trim();
    if(!txt){ toast('还没有可复制的评语'); return; }
    try{
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      toast('已复制评语');
    }catch(e){ toast('复制失败，请手动选中复制'); }
  };

  Actions['wy-approve'] = function(){
    wyReadForm();
    var rec = WY.cur;
    if(!rec){ toast('请先生成评语草稿'); return; }
    var final = String(WY.editing || '').trim();
    if(final.length < 20){ toast('评语太短了，请补充后再终审入库（至少 20 字）'); return; }
    if(!srv()){
      WY.localList = WY.localList || [];
      WY.localList.unshift({ id: rec.id, alias: WY.alias, grade: WY.grade, subject: WY.subject, term: WY.term,
        final: final, draft: rec.draft, status: 'approved', edited: final !== rec.draft,
        review: { by: '离线演示', at: new Date().toISOString(), edited: final !== rec.draft, note: WY.note },
        tags: (rec.tags || []), mode: rec.mode, beforeMin: WY.beforeMin, afterMin: WY.afterMin, at: new Date().toISOString() });
      WY.cur = null; WY.editing = ''; WY.note = '';
      App.render();
      toast('已在本机演示入库（修改留痕仅演示，联网后写入评语库）');
      return;
    }
    if(!isTeacher()){ toast('仅教师与管理员可以终审评语'); return; }
    if(WY.busy) return;
    WY.busy = true;
    Net.req('ai/wuyu/' + encodeURIComponent(rec.id) + '/approve', { method: 'POST', body: {
      final: final, note: WY.note, beforeMin: WY.beforeMin, afterMin: WY.afterMin
    } }).then(function(d){
      WY.busy = false;
      if(!d.ok){ toast(d.error || '终审失败'); return; }
      var rr = d.record || {};
      toast((rr.edited ? '已终审入库（老师修订，留痕已保存）' : '已终审入库（原文采纳）') + '，时间账已记一笔');
      WY.cur = null; WY.editing = ''; WY.note = '';
      wyReload().then(function(){ if(App.route === 'toolbox') App.render(); });
    }, function(){ WY.busy = false; toast('网络异常，请稍后再试'); });
  };

  /* ==========================================================
     二、AI 备课与讲评（#/lessonai）
     ========================================================== */
  var LA = window.LESSONAI || (window.LESSONAI = {
    tab: 'new', cfgLoaded: false,
    photo: { dataUrl: '', url: '', note: '', mode: '', busy: false, name: '', visionUsed: false },
    form: { title: '', subject: '数学', grade: '五年级', topic: '', ctype: '试卷讲评', classSize: 40, beforeMin: 40 },
    items: [{ no: '7', topic: '', err: '概念不清', wrong: '', total: '', note: '' }],
    cur: null, edit: null, note: '', afterMin: 15,
    busy: false, list: null, listLoaded: false, listLoading: false, localList: [], err: ''
  });

  function laServerCall(path, body, cb, btnText){
    Net.req(path, { method: 'POST', body: body || {} }).then(function(d){
      cb(d);
    }, function(){ cb({ ok: false, error: '网络异常，请稍后再试', _net: true }); });
  }
  function laReadForm(){
    function v(id, key){ var el = document.getElementById(id); if(el) LA.form[key] = String(el.value || ''); }
    v('la-title', 'title'); v('la-subject', 'subject'); v('la-grade', 'grade'); v('la-topic', 'topic');
    var cs = document.getElementById('la-class'); if(cs && cs.value !== '') LA.form.classSize = Math.max(0, Math.min(200, parseInt(cs.value, 10) || 0));
    var bf = document.getElementById('la-before'); if(bf && bf.value !== '') LA.form.beforeMin = Math.max(0, Math.min(240, parseInt(bf.value, 10) || 0));
  }
  function laReadItems(){
    var els = document.querySelectorAll('.la-item');
    for(var i = 0; i < els.length; i++){
      var el = els[i], idx = parseInt(el.getAttribute('data-i'), 10), f = el.getAttribute('data-f');
      if(isNaN(idx) || !LA.items[idx] || !f) continue;
      LA.items[idx][f] = String(el.value || '');
    }
  }
  function laReadDraft(){
    function v(id, key){ var el = document.getElementById(id); if(el) LA.edit[key] = String(el.value || ''); }
    v('la-e-summary', 'summary'); v('la-e-outline', 'outlineText'); v('la-e-basic', 'basicText');
    v('la-e-plus', 'plusText'); v('la-e-ext', 'extText'); v('la-e-hw', 'homework');
    var tt = document.getElementById('la-e-title'); if(tt) LA.form.title = String(tt.value || '');
    var no = document.getElementById('la-e-note'); if(no) LA.note = String(no.value || '');
    var bf = document.getElementById('la-e-before'); if(bf && bf.value !== '') LA.form.beforeMin = Math.max(0, Math.min(240, parseInt(bf.value, 10) || 0));
    var af = document.getElementById('la-e-after'); if(af && af.value !== '') LA.afterMin = Math.max(0, Math.min(240, parseInt(af.value, 10) || 0));
  }
  function laLoadList(force){
    if(!srv()) return Promise.resolve();
    if(LA.listLoading) return LA.listLoading;
    if(LA.listLoaded && !force) return Promise.resolve();
    LA.listLoading = true;
    LA.listLoading = Net.req('ai/lessons?status=approved').then(function(d){
      LA.listLoading = false; LA.listLoaded = true;
      if(d && d.ok) LA.list = d.list || [];
      else { LA.list = []; LA.err = (d && d.error) || ''; }
      if(window.App && App.route === 'lessonai') App.render();
    }, function(){ LA.listLoading = false; LA.listLoaded = true; LA.list = []; });
    return LA.listLoading;
  }
  function laEnsure(){
    if(cfgNeed()){
      loadCfg().then(function(){ if(window.App && App.route === 'lessonai') App.render(); });
    }
    if(srv() && curMe() && LA.tab === 'lib') laLoadList();
  }
  /* v29：讲评提纲按学科与课型切换措辞，避免跨学科套话 */
  function laSubjectTip(subject, topic){
    var s = String(subject || '本学科').trim(), t = String(topic || '本单元').trim();
    var map = {
      '语文': { read: '朗读关键句并圈点批注', practice: '仿写一句并说明表达效果', trap: '把概括写成抄原文' },
      '数学': { read: '画图或列表梳理数量关系', practice: '完成 1 道同考点变式并写清算理', trap: '只套公式不问适用条件' },
      '英语': { read: '跟读画线句并替换关键词造句', practice: '同伴情景问答 1 组', trap: '逐字直译忽略句型与时态' },
      '科学': { read: '对照实验记录找证据', practice: '设计 1 组对照验证猜想', trap: '凭一次现象直接下结论' },
      '道德与法治': { read: '用「事实—规则—做法」辨析案例', practice: '写出 1 条可执行的改进做法', trap: '只表态不联系具体行为' },
      '物理': { read: '画受力 / 过程图并核对单位', practice: '改 1 道条件变化的计算题', trap: '忽略公式适用条件' },
      '化学': { read: '把实验现象与化学方程式对应', practice: '说明 1 个操作的安全理由', trap: '把现象直接当成结论' },
      '生物学': { read: '对照结构图说明结构与功能', practice: '用图表解释 1 个生理过程', trap: '只背名称不作观察' },
      '历史': { read: '把事件放回时间轴并核对史料', practice: '用 1 条史料支撑观点', trap: '脱离时代背景评价' },
      '地理': { read: '在地图上定位并读图分析要素', practice: '比较 2 个区域的差异与成因', trap: '只记地名不看图' }
    };
    var v = map[s] || { read: '回看核心概念与解题步骤', practice: '完成 1 道同考点变式题', trap: '只记结论不究过程' };
    return { s: s, t: t, read: v.read, practice: v.practice, trap: v.trap };
  }
  function laCtypeTip(ctype){
    var c = String(ctype || '试卷讲评');
    if(c === '作业讲评') return '聚焦作业中的共性错误与书写规范，先订正再变式，控制书面负担。';
    if(c === '单元复习讲评') return '先按知识结构梳理「单元主干」，再以错题定位薄弱点，最后做综合迁移。';
    if(c === '错题讲评') return '按错因分类讲评，先让学生自查错在第几步，再用同类题当场验证订正效果。';
    return '先通报各题错误率与高频错因，再剖析典型错例，最后分层变式巩固。';
  }
  function laLessonTexts(d){
    var lines = (d.outline || []).map(function(s){
      return (s.step || 0) + '. ' + (s.title || '') + '（' + (s.min || 0) + ' 分钟）：' + (s.points || []).join('；');
    });
    var ex = d.exercises || {};
    return { summary: d.summary || '', outlineText: lines.join('\n'),
      basicText: (ex.basic || []).join('\n'), plusText: (ex.plus || []).join('\n'),
      extText: (ex.ext || []).join('\n'), homework: d.homework || '' };
  }
  function laLocalLesson(items, classSize, subject, ctype, topic){
    var cfg = cfgNow();
    var sp = laSubjectTip(subject, topic);
    var cards = ((cfg.lesson || {}).errCards || {});
    var rows = items.map(function(it){
      var total = parseInt(it.total, 10) || parseInt(classSize, 10) || 0;
      var wrong = parseInt(it.wrong, 10) || 0;
      var rate = total ? Math.round(wrong * 100 / total) : 0;
      return { no: String(it.no || ''), topic: String(it.topic || '综合'), err: it.err || '方法不熟', wrong: wrong, total: total, note: String(it.note || ''), rate: Math.min(100, rate) };
    }).filter(function(r){ return r.wrong > 0 || r.total > 0; });
    if(!rows.length) return null;
    rows.sort(function(a, b){ return (b.rate - a.rate) || (b.wrong - a.wrong); });
    var high = rows.filter(function(r){ return r.rate >= 30; });
    if(!high.length) high = rows.slice(0, 3);
    var names = high.slice(0, 3).map(function(r){ return '第 ' + r.no + ' 题《' + r.topic + '》错误率 ' + r.rate + '%'; }).join('、');
    var summary = '【' + sp.s + ' · ' + (ctype || '试卷讲评') + '】本班共统计 ' + rows.length + ' 道错题，其中 ' + high.length + ' 道错误率≥30%（' + names + '）。样本' + (rows.length < 3 ? '较少，建议补充同单元错题' : '来自教师提供的错题统计') + '；' + laCtypeTip(ctype) + '本学科易错提醒：' + sp.trap + '。';
    var outline = [{ step: 1, title: '数据回顾', min: 2, points: ['出示高频错题与错误率，让学生先自查错在第几步', '明确本次讲评口径：' + (ctype || '试卷讲评')] }];
    var step = 2;
    high.slice(0, 3).forEach(function(r){
      var et = cards[r.err] || cards['方法不熟'] || {};
      outline.push({ step: step, title: '典型错例 · 第 ' + r.no + ' 题《' + r.topic + '》', min: 5,
        points: ['错因归因：' + (et.why || '方法不熟'), '讲评要点：' + (et.teach || ''), sp.read, '互动：请做对的同学说思路，同伴复述一遍'] });
      step += 1;
    });
    outline.push({ step: step, title: '错因归纳', min: 3, points: ['按错因分类张贴：概念 / 计算 / 审题 / 表达 / 方法 / 粗心', '结合' + sp.s + '常见误区「' + sp.trap + '」对比正确做法', '同类题「先判断错因，再动笔」'] });
    outline.push({ step: step + 1, title: '变式与分层练习', min: 10, points: ['基础层全员完成，提高层独立完成，拓展层选做', sp.practice, '教师巡视，重点看错题学生的订正过程'] });
    outline.push({ step: step + 2, title: '当堂检测与作业', min: 5, points: ['3 道同类题限时完成，当堂对答案、说错因', '作业：错题订正 + 同类题 2 道'] });
    var ex = { basic: [], plus: [], ext: [] };
    high.slice(0, 3).forEach(function(r){
      var et = cards[r.err] || cards['方法不熟'] || {};
      var lab = '第 ' + r.no + ' 题《' + r.topic + '》（' + r.err + '）：';
      ex.basic.push(lab + (et.basic || '') + ' 先辨析「' + sp.trap + '」。');
      ex.plus.push(lab + (et.plus || '') + ' ' + sp.practice + '。');
      ex.ext.push(lab + (et.ext || '') + ' 用' + sp.read + '，并说明判断依据。');
    });
    return { summary: summary, outline: outline, exercises: ex,
      homework: '订正本次错题并写清错因；完成同类题 2 道（基础层）；' + sp.practice + '（拓展层）。' };
  }

  function laHero(){
    var cfg = cfgNow();
    var ext = cfg.external || {};
    var online = !!ext.enabled;
    return hero('YANDAN · AI 备课与讲评',
      'AI 备课与讲评',
      '上传作业或试卷照片 → 确认高频错题 → 生成讲评提纲与分层练习 → <b>教师修改后审入资源库</b>。生成内容一律带「AI 生成」标识与修改留痕，并记入使用证据的时间账。',
      '',
      '<div class="ail-hero-side">'
      + pill(online ? '外部模型：' + (ext.model || '') : '数据不出校 · 本地模板', online ? 'warn' : 'ok')
      + '<div class="ail-hero-li">' + ICO('shield') + ' 照片与错题统计不上传学生姓名</div>'
      + '<div class="ail-hero-li">' + ICO('bulb') + ' 提示词公开可查（角色 / 约束 / few-shot / 拒答）</div>'
      + '<div class="ail-hero-li">' + ICO('check') + ' 教师终审入库，留痕可追溯</div>'
      + '</div>');
  }
  function laPhotoHtml(){
    var p = LA.photo || {};
    var img = (p.url || p.dataUrl) ? '<img class="ail-photo-img" alt="作业或试卷照片预览" src="' + E(fileUrl(p.url || p.dataUrl)) + '">' : '';
    var modePill = p.busy ? pill('上传并识别中…', 'warn')
      : (p.visionUsed ? pill('视觉模型已识别', 'ok')
      : (p.mode === 'vision' ? pill('视觉识别', 'ok')
      : (p.url ? pill('已留档 · 手动填写错题', 'muted') : '')));
    return '<div class="card ail-step">'
      + '<div class="ail-step-h"><i>1</i><div><b>上传作业或试卷照片（可选）</b><span>JPG / PNG / WebP，前端自动压缩到 3MB 以内；照片只存在校内服务器作留档</span></div>' + modePill + '</div>'
      + '<div class="ail-photo-row">'
      +   '<label class="btn ghost ail-upload">' + ICO('cloud') + ' 选择照片<input type="file" accept="image/*" data-act="la-photo" hidden></label>'
      +   (img ? '<button type="button" class="btn xs ghost" data-act="la-photo-clear">清除照片</button>' : '')
      +   '<span class="ai-note-line">' + (p.note ? E(p.note) : '没有照片也可以直接在下面填写错题表。') + '</span>'
      + '</div>'
      + (img ? '<div class="ail-photo-wrap">' + img + '</div>' : '')
      + '</div>';
  }
  function laItemsHtml(){
    var cfg = cfgNow();
    var errs = ((cfg.lesson || {}).errTypes || ['概念不清', '计算错误', '审题不清', '表达不规范', '方法不熟', '粗心大意']);
    var rows = LA.items.length ? LA.items : [];
    var table = rows.length ? '<div class="ail-tbl-wrap"><table class="ail-tbl"><thead><tr>'
      + '<th>题号</th><th>知识点</th><th>错因</th><th>错人数</th><th>总人数</th><th>备注（可选）</th><th></th></tr></thead><tbody>'
      + rows.map(function(it, i){
          return '<tr>'
            + '<td><input class="ai-inp la-item" data-i="' + i + '" data-f="no" data-act="la-item" type="text" maxlength="8" value="' + E(it.no) + '" placeholder="7"></td>'
            + '<td><input class="ai-inp la-item" data-i="' + i + '" data-f="topic" data-act="la-item" type="text" maxlength="30" value="' + E(it.topic) + '" placeholder="如：异分母分数加减"></td>'
            + '<td><select class="ai-sel la-item" data-i="' + i + '" data-f="err" data-act="la-item">'
              + errs.map(function(x){ return '<option value="' + E(x) + '"' + (it.err === x ? ' selected' : '') + '>' + E(x) + '</option>'; }).join('')
              + '</select></td>'
            + '<td><input class="ai-inp la-item num" data-i="' + i + '" data-f="wrong" data-act="la-item" type="number" min="0" max="200" value="' + E(it.wrong) + '" placeholder="18"></td>'
            + '<td><input class="ai-inp la-item num" data-i="' + i + '" data-f="total" data-act="la-item" type="number" min="0" max="200" value="' + E(it.total) + '" placeholder="40"></td>'
            + '<td><input class="ai-inp la-item" data-i="' + i + '" data-f="note" data-act="la-item" type="text" maxlength="60" value="' + E(it.note) + '" placeholder="错解摘要"></td>'
            + '<td><button type="button" class="btn xs ghost" data-act="la-del-row" data-i="' + i + '" title="删除这一行">×</button></td>'
            + '</tr>';
        }).join('') + '</tbody></table></div>'
      : '<div class="ail-empty-tip">还没有错题。点「+ 添加错题」或在上面上传照片由视觉模型识别（未开启外部模型时请手动填写）。</div>';
    return '<div class="card ail-step">'
      + '<div class="ail-step-h"><i>2</i><div><b>确认高频错题表</b><span>错误率 ≥ 30% 自动列为高频；只填写有错的题，总人数留空则按班级人数计算</span></div>'
      +   pill('已填 ' + rows.length + ' 道', 'muted') + '</div>'
      + table
      + '<div class="ail-step-acts"><button type="button" class="btn ghost" data-act="la-add-row">+ 添加错题</button>'
      + '<span class="ai-note-line">错因分类（6 类）：' + errs.map(function(x){ return E(x); }).join(' / ') + '</span></div>'
      + '</div>';
  }
  function laMetaHtml(){
    var f = LA.form;
    return '<div class="card ail-step">'
      + '<div class="ail-step-h"><i>3</i><div><b>课题信息与耗时</b><span>用于生成提纲与「使用证据 · 时间账」</span></div></div>'
      + '<div class="ail-form">'
      +   '<label>讲评标题（选填）<input id="la-title" class="ai-inp" data-act="la-form" data-f="title" type="text" maxlength="60" value="' + E(f.title) + '" placeholder="如：分数加减法讲评课"></label>'
      +   '<label>学科<input id="la-subject" class="ai-inp" data-act="la-form" data-f="subject" type="text" maxlength="10" value="' + E(f.subject) + '" placeholder="如：数学"></label>'
      +   '<label>年级<input id="la-grade" class="ai-inp" data-act="la-form" data-f="grade" type="text" maxlength="10" value="' + E(f.grade) + '" placeholder="如：五年级"></label>'
      +   '<label>讲评课型<select id="la-ctype" class="ai-inp" data-act="la-form" data-f="ctype">'
      +     ['试卷讲评', '作业讲评', '单元复习讲评', '错题讲评'].map(function(o){ return '<option' + (f.ctype === o ? ' selected' : '') + '>' + o + '</option>'; }).join('')
      +   '</select></label>'
      +   '<label>课题 / 单元<input id="la-topic" class="ai-inp" data-act="la-form" data-f="topic" type="text" maxlength="40" value="' + E(f.topic) + '" placeholder="如：分数的加法和减法"></label>'
      +   '<label>班级人数<input id="la-class" class="ai-inp" data-act="la-form" data-f="classSize" type="number" min="0" max="200" value="' + E(f.classSize) + '"></label>'
      +   '<label>使用前耗时（分钟）<input id="la-before" class="ai-inp" data-act="la-form" data-f="beforeMin" type="number" min="0" max="240" value="' + E(f.beforeMin) + '"></label>'
      + '</div></div>';
  }

  function laDraftHtml(){
    var r = LA.cur, cfg = cfgNow();
    var e = LA.edit || {};
    var modeP = r.mode === 'online' ? pill('在线模型 · ' + (r.model || ''), 'warn') : pill('离线降级 · 本地讲评模板', 'ok');
    var high = r.high || [];
    return '<div class="card ail-draft">'
      + '<div class="ail-draft-h"><div><b>' + ICO('bulb') + ' 讲评草稿</b>'
      +   '<div class="ail-draft-sub">' + ICO('shield') + ' 所有字段都可以直接改；改完点「审核入库」，系统会记录你改了哪些字段（修改留痕）。</div></div>'
      +   '<div class="ail-draft-pills">' + pill('AI 生成', 'ok') + modeP
      +   pill('耗时 ' + ((r.ms || 0) > 0 ? r.ms : '<1') + ' ms', 'muted')
      +   (r.tokensIn || r.tokensOut ? pill('tokens ' + (r.tokensIn || 0) + ' / ' + (r.tokensOut || 0), 'muted') : '')
      +   pill('高频错题 ' + high.length + ' 道', 'rose') + '</div></div>'
      + (high.length ? '<div class="ail-high">' + high.map(function(h){
          return '<span class="ail-high-i"><b>第 ' + E(h.no) + ' 题</b>《' + E(h.topic) + '》' + E(h.err) + ' · 错 ' + E(h.wrong) + '/' + E(h.total) + ' · 错误率 ' + E(h.rate) + '%</span>';
        }).join('') + '</div>' : '')
      + '<div class="ail-edit">'
      +   '<label>讲评标题<input id="la-e-title" class="ai-inp" type="text" maxlength="60" value="' + E(LA.form.title || r.title || '') + '"></label>'
      +   '<label><span>学情概述（<b>教师可改</b>）</span><textarea id="la-e-summary" class="ai-ta" rows="2" maxlength="300">' + E(e.summary || '') + '</textarea></label>'
      +   '<label><span>讲评提纲（按步骤，一行一步；<b>教师可改</b>）</span><textarea id="la-e-outline" class="ai-ta" rows="9" maxlength="4000">' + E(e.outlineText || '') + '</textarea></label>'
      +   '<div class="ail-edit-3">'
      +     '<label><span>基础巩固（<b>教师可改</b>）</span><textarea id="la-e-basic" class="ai-ta" rows="4" maxlength="2000">' + E(e.basicText || '') + '</textarea></label>'
      +     '<label><span>提高层（<b>教师可改</b>）</span><textarea id="la-e-plus" class="ai-ta" rows="4" maxlength="2000">' + E(e.plusText || '') + '</textarea></label>'
      +     '<label><span>拓展层（<b>教师可改</b>）</span><textarea id="la-e-ext" class="ai-ta" rows="4" maxlength="2000">' + E(e.extText || '') + '</textarea></label>'
      +   '</div>'
      +   '<label>课后作业<textarea id="la-e-hw" class="ai-ta" rows="2" maxlength="600">' + E(e.homework || '') + '</textarea></label>'
      +   '<div class="ail-rev">'
      +     '<label>修改说明（选填）<input id="la-e-note" class="ai-inp" type="text" maxlength="100" value="' + E(LA.note) + '" placeholder="如：补 3 道通分口算，删掉超纲题"></label>'
      +     '<label>使用前耗时（分钟）<input id="la-e-before" class="ai-inp" type="number" min="0" max="240" value="' + E(LA.form.beforeMin) + '"></label>'
      +     '<label>使用后耗时（分钟）<input id="la-e-after" class="ai-inp" type="number" min="0" max="240" value="' + E(LA.afterMin) + '"></label>'
      +   '</div>'
      + '</div>'
      + '<div class="ail-acts">'
      +   '<button type="button" class="btn primary" data-act="la-approve">' + ICO('check') + ' 审核入库（入资源库 + 记时间账）</button>'
      +   '<button type="button" class="btn ghost" data-act="la-reject">驳回</button>'
      +   '<button type="button" class="btn ghost" data-act="la-copy">复制全文</button>'
      +   '<button type="button" class="btn ghost" data-act="la-back">返回修改错题表</button>'
      + '</div>'
      + '<div class="ai-note-line">' + ICO('shield') + ' 入库留痕：审核人、时间、是否修订、修订说明、终审内容哈希；AI 生成标识会一直保留在资源库里。</div>'
      + '</div>';
  }

  function laLibCard(x, isLocal){
    var f = x.final || {};
    var rev = x.review || {};
    var high = x.high || [];
    var saved = (x.beforeMin || 0) - (x.afterMin || 0);
    return '<div class="ail-lib-card">'
      + '<div class="ail-lib-h"><b>' + E(x.title || '讲评课') + '</b>'
      +   pill('AI 生成', 'ok') + pill(x.edited || rev.edited ? '老师修订' : '原文采纳', x.edited || rev.edited ? 'warn' : 'muted')
      +   (isLocal ? pill('离线演示', 'muted') : '')
      +   '<span class="ail-lib-by">' + E(rev.by || x.by || '') + ' · ' + E(ago(rev.at || x.at || x.at0)) + '</span></div>'
      + '<div class="ail-lib-meta">'
      +   [x.subject, x.grade, x.topic].filter(Boolean).map(function(t){ return tag(t, ''); }).join(' ')
      +   (high.length ? ' <span>高频错题：' + high.map(function(h){ return '第 ' + E(h.no) + ' 题(' + E(h.rate) + '%)'; }).join('、') + '</span>' : '')
      +   ((x.beforeMin || x.afterMin) ? ' <span>耗时 ' + E(x.beforeMin || 0) + ' → ' + E(x.afterMin || 0) + ' 分钟' + (saved > 0 ? '（省 ' + E(saved) + ' 分钟）' : '') + '</span>' : '')
      + '</div>'
      + '<details class="ail-lib-det"><summary>查看教师终审版本（提纲 + 分层练习 + 留痕）</summary>'
      +   '<div class="ail-lib-body">'
      +     (f.summary ? '<div class="ail-lib-sec"><b>学情概述</b><p>' + E(f.summary) + '</p></div>' : '')
      +     '<div class="ail-lib-sec"><b>讲评提纲</b><pre>' + E(f.outlineText || '') + '</pre></div>'
      +     '<div class="ail-lib-sec3">'
      +       '<div><b>基础巩固</b><pre>' + E(f.basicText || '') + '</pre></div>'
      +       '<div><b>提高层</b><pre>' + E(f.plusText || '') + '</pre></div>'
      +       '<div><b>拓展层</b><pre>' + E(f.extText || '') + '</pre></div>'
      +     '</div>'
      +     (f.homework ? '<div class="ail-lib-sec"><b>课后作业</b><p>' + E(f.homework) + '</p></div>' : '')
      +     '<div class="ail-lib-trace">'
      +       (rev.note ? '<span>修改说明：' + E(rev.note) + '</span>' : '')
      +       (rev.finalHash ? '<span>终审哈希：' + E(rev.finalHash) + '</span>' : '')
      +       '<span>生成方式：' + E(x.mode === 'online' ? ('在线模型 ' + (x.model || '')) : '本地模板（离线降级）') + '</span>'
      +       (x.photoUrl ? ' <a class="ail-lib-photo" href="' + E(fileUrl(x.photoUrl)) + '" target="_blank" rel="noopener">查看原始照片</a>' : '')
      +     '</div>'
      +   '</div>'
      + '</details>'
      + '</div>';
  }
  function laLibHtml(){
    var cfg = cfgNow();
    var isLocal = !srv();
    var arr = isLocal ? (LA.localList || []) : (LA.list || []);
    var body;
    if(isLocal){
      body = arr.length ? arr.map(function(x){ return laLibCard(x, true); }).join('')
        : '<div class="ail-empty-tip">离线演示版还没有讲评记录。回到「制作讲评」生成一份并审核入库，就能在这里看到带留痕的卡片。</div>';
    } else if(!curMe()){
      body = '<div class="ail-empty-tip">请先登录后查看资源库里的讲评。</div>';
    } else if(LA.listLoading && !LA.list){
      body = '<div class="ail-empty-tip">正在读取资源库…</div>';
    } else {
      body = arr.length ? arr.map(function(x){ return laLibCard(x, false); }).join('')
        : '<div class="ail-empty-tip">资源库里还没有 AI 讲评。在「制作讲评」生成提纲、教师修改并审核入库后，就会出现在这里（同时也会出现在「资源库 → 教学资源」）。</div>';
    }
    return '<div class="ail-lib">'
      + '<div class="ail-lib-top2"><b>已入资源库的 AI 讲评</b><span>共 ' + arr.length + ' 份 · 教师终审后入库，带「AI 生成」标识与修改留痕</span></div>'
      + body + '</div>';
  }

  Views.lessonai = function(){
    laEnsure();
    var cfg = cfgNow();
    var teacher = isTeacher() || !srv();
    var tabs = '<div class="ai-tabs" role="tablist">'
      + '<button type="button" class="gov-tab' + (LA.tab === 'new' ? ' on' : '') + '" data-act="la-tab" data-tab="new">制作讲评</button>'
      + '<button type="button" class="gov-tab' + (LA.tab === 'lib' ? ' on' : '') + '" data-act="la-tab" data-tab="lib">已入资源库</button>'
      + '</div>';
    var body = '';
    if(LA.tab === 'lib'){
      body = '<div class="idn-page ail-page">' + laHero() + tabs + laLibHtml() + '</div>';
      return body;
    }
    if(LA.cur){
      body = laDraftHtml();
    } else {
      if(!teacher){
        /* 紧凑横幅：保留教师登录，同时把本页讨论区入口直接给到游客（登录后即可发帖回帖） */
        body = '<div class="card gov-empty ail-guest-banner">' + ICO('shield')
          + '<div class="ail-guest-txt"><b>仅教师与管理员可以制作 AI 讲评</b>'
          + '<span>你当前是' + E(curMe() && curMe().role === 'guest' ? '访客账号' : '未登录') + '，可查看「已入资源库」，也可在本页讨论区查看回帖、登录后发起话题。</span></div>'
          + '<div class="ail-guest-acts"><button type="button" class="btn primary sm" data-act="net-login">教师登录</button>'
          + '<button type="button" class="btn sm" data-act="dz-jump" data-zone="lessonai">去讨论区 · 查看回帖</button>'
          + '<button type="button" class="btn sm" data-act="dz-new" data-zone="lessonai">发起话题</button></div></div>';
      } else {
        body = laPhotoHtml() + laItemsHtml() + laMetaHtml()
          + '<div class="card ail-gen-card">'
          +   '<div class="ail-gen-row">'
          +     '<button type="button" id="la-gen-btn" class="btn primary" data-act="la-gen">' + ICO('bulb') + ' 生成讲评提纲与分层练习</button>'
          +     '<span class="ai-note-line">' + ICO('shield') + (cfg.external && cfg.external.enabled
                  ? ' 当前已开启外部模型：只发送错题统计（题号 / 知识点 / 错因 / 人数），不发送学生信息'
                  : ' 当前为本地模板（数据不出校）：按错因策略卡生成提纲 + 三层练习，教师可改') + '</span>'
          +   '</div>'
          +   promptPanel((cfg.lesson || {}).prompt, '讲评提示词')
          +   '<div class="ai-note-line">' + ICO('shield') + ' ' + E(cfg.dataPolicy || '') + '</div>'
          + '</div>';
      }
    }
    return '<div class="idn-page ail-page">' + laHero() + tabs + body + '</div>';
  };

  Actions['la-tab'] = function(ds){
    LA.tab = ds.tab === 'lib' ? 'lib' : 'new';
    if(LA.tab === 'lib') laLoadList(true);
    App.render();
  };
  Actions['la-add-row'] = function(){
    laReadItems();
    LA.items.push({ no: '', topic: '', err: '概念不清', wrong: '', total: '', note: '' });
    App.render();
  };
  Actions['la-del-row'] = function(ds){
    laReadItems();
    var i = parseInt(ds.i, 10);
    if(i >= 0){ LA.items.splice(i, 1); }
    App.render();
  };
  Actions['la-item'] = function(ds, el){
    var i = parseInt(ds.i, 10), f = ds.f;
    if(LA.items[i] && f && el) LA.items[i][f] = String(el.value || '');
  };
  Actions['la-form'] = function(ds, el){
    if(!el) return;
    var f = ds.f;
    if(f === 'classSize' || f === 'beforeMin') LA.form[f] = Math.max(0, parseInt(el.value, 10) || 0);
    else LA.form[f] = String(el.value || '');
  };
  Actions['la-photo-clear'] = function(){
    LA.photo = { dataUrl: '', url: '', note: '', mode: '', busy: false, name: '', visionUsed: false };
    App.render();
  };
  Actions['la-photo'] = function(ds, el){
    var f = el && el.files && el.files[0];
    if(!f) return;
    if(!/^image\//.test(f.type || '')){ toast('请选择图片文件（JPG / PNG / WebP）'); return; }
    laReadForm();
    var fr = new FileReader();
    fr.onerror = function(){ toast('读取照片失败，请重试'); };
    fr.onload = function(){
      var img = new Image();
      img.onerror = function(){ toast('这张图片打不开，请换一张 JPG/PNG'); };
      img.onload = function(){
        var maxW = 1280, w = img.width || 1, h = img.height || 1;
        if(w > maxW){ h = Math.round(h * maxW / w); w = maxW; }
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        try{ cv.getContext('2d').drawImage(img, 0, 0, w, h); }catch(e){}
        var q = 0.82, url = cv.toDataURL('image/jpeg', q);
        while(url.length * 0.75 > 2.6 * 1024 * 1024 && q > 0.4){ q -= 0.12; url = cv.toDataURL('image/jpeg', q); }
        LA.photo = { dataUrl: url, url: url, note: '', mode: 'local', busy: false, name: f.name || '', visionUsed: false };
        if(!srv()){
          LA.photo.note = '离线演示：照片只在本机预览、不上传；请手动填写下面的错题表';
          App.render();
          return;
        }
        if(!isTeacher()){ toast('仅教师与管理员可上传照片'); LA.photo.note = '当前账号不可上传识别，请用教师账号登录'; App.render(); return; }
        LA.photo.busy = true;
        App.render();
        Net.req('ai/lessons/photo', { method: 'POST', body: { dataUrl: url, subject: LA.form.subject } }).then(function(d){
          LA.photo.busy = false;
          if(!d.ok){
            LA.photo.note = d.error || '上传失败';
            toast(d.error || '上传失败');
            App.render();
            return;
          }
          LA.photo.url = d.photoUrl || url;
          LA.photo.mode = d.mode || 'offline';
          LA.photo.note = d.note || '';
          LA.photo.visionUsed = !!d.visionUsed;
          if(d.items && d.items.length){
            LA.items = d.items.map(function(x){
              return { no: x.no || '', topic: x.topic || '', err: x.err || '方法不熟', wrong: x.wrong || '', total: x.total || '', note: x.note || '' };
            });
          }
          App.render();
          toast(d.visionUsed ? '视觉模型已识别错题，请核对题号与人数' : '照片已留档（数据不出校），请填写错题表');
        }, function(){
          LA.photo.busy = false; LA.photo.note = '网络异常，照片未上传（仅本机预览）';
          App.render();
        });
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(f);
  };

  function laHigh(items, classSize){
    var rows = (items || []).map(function(it){
      var total = parseInt(it.total, 10) || parseInt(classSize, 10) || 0;
      var wrong = parseInt(it.wrong, 10) || 0;
      return { no: String(it.no || ''), topic: String(it.topic || '综合'), err: it.err, wrong: wrong, total: total,
               note: String(it.note || ''), rate: total ? Math.min(100, Math.round(wrong * 100 / total)) : 0 };
    }).filter(function(r){ return r.wrong > 0 || r.total > 0; });
    rows.sort(function(a, b){ return (b.rate - a.rate) || (b.wrong - a.wrong); });
    var high = rows.filter(function(r){ return r.rate >= 30; });
    if(!high.length) high = rows.slice(0, 3);
    return high;
  }
  function laEditedOf(draft, fin){
    var base = laLessonTexts(draft || {});
    var keys = ['summary', 'outlineText', 'basicText', 'plusText', 'extText', 'homework'];
    for(var i = 0; i < keys.length; i++){
      if(String((fin || {})[keys[i]] || '') !== String(base[keys[i]] || '')) return true;
    }
    return false;
  }

  Actions['la-gen'] = function(){
    laReadForm(); laReadItems();
    var items = (LA.items || []).filter(function(it){
      return (parseInt(it.wrong, 10) || 0) > 0 || (parseInt(it.total, 10) || 0) > 0;
    });
    if(!items.length){ toast('请至少填写 1 道错题（题号、知识点、错因、错人数）'); return; }
    if(!srv()){
      var t0 = Date.now();
      var draft = laLocalLesson(items, LA.form.classSize, LA.form.subject, LA.form.ctype, LA.form.topic);
      if(!draft){ toast('错题数据不足，请检查错人数'); return; }
      var title = String(LA.form.title || '').trim() || ([LA.form.grade, LA.form.topic || LA.form.subject || '作业'].join(' ').trim() + ' 讲评课');
      var txt = laLessonTexts(draft);
      LA.cur = {
        id: 'local_' + t0, title: title, subject: LA.form.subject, grade: LA.form.grade, topic: LA.form.topic,
        at: new Date().toISOString(), by: '离线演示', status: 'draft',
        source: LA.photo.url ? 'photo' : 'manual', photoUrl: /^data:/.test(LA.photo.url || '') ? LA.photo.url : '',
        classSize: LA.form.classSize, items: items, high: laHigh(items, LA.form.classSize), draft: draft,
        mode: 'local', model: '本机模板', ms: Math.max(1, Date.now() - t0), tokensIn: 0, tokensOut: 0,
        beforeMin: LA.form.beforeMin, afterMin: 0
      };
      LA.edit = txt; LA.note = ''; LA.afterMin = 15;
      App.render();
      toast('已用离线模板生成提纲与分层练习（单文件演示版不联网）');
      return;
    }
    if(!isTeacher()){ toast('仅教师与管理员可以制作 AI 讲评'); if(!curMe() && Actions['net-login']) Actions['net-login'](); return; }
    if(LA.busy) return;
    LA.busy = true;
    var btn = document.getElementById('la-gen-btn');
    if(btn){ btn.disabled = true; btn.textContent = '正在生成讲评提纲…'; }
    Net.req('ai/lessons/gen', { method: 'POST', body: {
      title: LA.form.title, subject: LA.form.subject, grade: LA.form.grade, topic: LA.form.topic, ctype: LA.form.ctype,
      classSize: parseInt(LA.form.classSize, 10) || 0, beforeMin: parseInt(LA.form.beforeMin, 10) || 40,
      photoUrl: /^\/share_files\//.test(LA.photo.url || '') ? LA.photo.url : '',
      items: items.map(function(it){
        return { no: it.no, topic: it.topic, err: it.err, wrong: parseInt(it.wrong, 10) || 0,
                 total: parseInt(it.total, 10) || 0, note: it.note };
      })
    } }).then(function(d){
      LA.busy = false;
      if(!d.ok){
        var errMsg = d.error || '生成失败';
        if(/429|操作过于频繁|too many/i.test(errMsg)) errMsg = '当前咨询较集中，请稍候 2 秒重试';
        toast(errMsg);
        if(btn){ btn.disabled = false; btn.textContent = '生成讲评提纲与分层练习'; }
        return;
      }
      LA.cur = d.record || null;
      LA.edit = (LA.cur && LA.cur.draftText) || {};
      /* v29：服务端模板返回后补一行学科与课型适配提示，供教师直接修改 */
      var sp = laSubjectTip(LA.form.subject, LA.form.topic);
      var tip = '【' + sp.s + ' · ' + (LA.form.ctype || '试卷讲评') + '适配提示】' + laCtypeTip(LA.form.ctype)
        + '本学科建议：' + sp.read + '；易错提醒：' + sp.trap + '。';
      if(LA.edit && typeof LA.edit.summary === 'string' && LA.edit.summary.indexOf('适配提示') < 0){
        LA.edit.summary = tip + '\n' + LA.edit.summary;
      }
      LA.note = ''; LA.afterMin = 15;
      App.render();
      toast((LA.cur && LA.cur.mode === 'online') ? '已由外部模型生成，请审阅修改' : '已用本地模板生成（数据不出校），请审阅修改');
    }, function(){
      LA.busy = false;
      toast('网络异常，请稍后再试');
      if(btn){ btn.disabled = false; btn.textContent = '生成讲评提纲与分层练习'; }
    });
  };

  Actions['la-approve'] = function(){
    laReadDraft();
    var cur = LA.cur;
    if(!cur){ toast('请先生成讲评草稿'); return; }
    var e = LA.edit || {};
    var fin = { summary: String(e.summary || ''), outlineText: String(e.outlineText || ''),
      basicText: String(e.basicText || ''), plusText: String(e.plusText || ''), extText: String(e.extText || ''),
      homework: String(e.homework || '') };
    if(fin.outlineText.trim().length < 10){ toast('讲评提纲太短，请补充后再入库（至少 10 字）'); return; }
    if(!(fin.basicText.trim() || fin.plusText.trim() || fin.extText.trim())){ toast('请至少保留一层练习（基础 / 提高 / 拓展）'); return; }
    if(!srv()){
      var ed = laEditedOf(cur.draft, fin);
      LA.localList = LA.localList || [];
      LA.localList.unshift({
        id: cur.id, title: String(LA.form.title || '').trim() || cur.title, subject: cur.subject, grade: cur.grade,
        topic: cur.topic, high: cur.high || [],
        beforeMin: LA.form.beforeMin, afterMin: LA.afterMin, final: fin, edited: ed, mode: 'local',
        status: 'approved', by: '离线演示', at: new Date().toISOString(),
        review: { by: '离线演示', at: new Date().toISOString(), edited: ed, note: LA.note }
      });
      LA.cur = null; LA.edit = null; LA.note = ''; LA.tab = 'lib';
      App.render();
      toast('已在本机演示入库（留痕仅演示；联网后写入资源库）');
      return;
    }
    if(!isTeacher()){ toast('仅教师与管理员可以审核入库'); return; }
    if(LA.busy) return;
    LA.busy = true;
    Net.req('ai/lessons/' + encodeURIComponent(cur.id) + '/approve', { method: 'POST', body: {
      final: fin, note: LA.note, beforeMin: parseInt(LA.form.beforeMin, 10) || 0, afterMin: parseInt(LA.afterMin, 10) || 0,
      title: LA.form.title
    } }).then(function(d){
      LA.busy = false;
      if(!d.ok){ toast(d.error || '入库失败'); return; }
      var rr = d.record || {};
      toast('已审核入库（' + (rr.edited ? '老师修订' : '原文采纳') + '），修改留痕已保存，时间账已记一笔');
      LA.cur = null; LA.edit = null; LA.note = '';
      LA.tab = 'lib'; LA.listLoaded = false;
      laLoadList(true);
      App.render();
    }, function(){ LA.busy = false; toast('网络异常，请稍后再试'); });
  };

  Actions['la-reject'] = function(){
    var cur = LA.cur;
    if(!cur){ return; }
    var no = document.getElementById('la-e-note');
    var note = no ? String(no.value || '').trim() : '';
    if(!srv()){
      LA.cur = null; LA.edit = null;
      App.render();
      toast('已放弃这份草稿（离线演示）');
      return;
    }
    Net.req('ai/lessons/' + encodeURIComponent(cur.id) + '/reject', { method: 'POST', body: { note: note } }).then(function(d){
      if(!d.ok){ toast(d.error || '驳回失败'); return; }
      LA.cur = null; LA.edit = null;
      App.render();
      toast('已驳回这份草稿，未进入资源库');
    }, function(){ toast('网络异常，请稍后再试'); });
  };

  Actions['la-copy'] = function(){
    laReadDraft();
    var e = LA.edit || {};
    var txt = [e.summary, '', '【讲评提纲】', e.outlineText, '', '【分层练习】', '基础：' + (e.basicText || ''), '提高：' + (e.plusText || ''), '拓展：' + (e.extText || ''), '', '【作业】', e.homework].join('\n');
    try{
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      toast('已复制讲评全文');
    }catch(err){ toast('复制失败，请手动选中复制'); }
  };

  Actions['la-back'] = function(){
    LA.cur = null; LA.edit = null;
    App.render();
    toast('已回到错题表（原草稿仍保留在服务器草稿箱）');
  };

  /* 资源库页面末尾追加「AI 讲评入库」区块：教师修改后入资源库，带 AI 标识与留痕 */
  function resAiBoxHtml(){
    var arr = [];
    if(srv() && curMe()) arr = (LA.list || []).filter(function(x){ return x.status === 'approved'; });
    else if(!srv()) arr = (LA.localList || []);
    var inner;
    if(!srv() && !arr.length){
      inner = '<div class="ail-empty-tip">离线演示版：在「AI 备课与讲评」审核入库后，会在这里与教学资源一起展示。</div>';
    } else if(arr.length){
      inner = arr.slice(0, 8).map(function(x){ return laLibCard(x, !srv()); }).join('');
    } else {
      inner = '<div class="ail-empty-tip">还没有 AI 讲评蝴评入库。到「AI 备课与讲评」上传照片、生成提纲、教师修改并审核入库后，会自动出现在这里（带「AI 生成」与「老师修订」标识）。</div>';
    }
    return '<div class="card ail-res-box" id="ail-res-box">'
      + '<div class="ail-res-h"><div><b>' + ICO('bulb') + ' AI 讲评（教师修改后入资源库）</b>'
      +   '<span>生成内容带「AI 生成」标识与修改留痕，教师终审后才进入资源库</span></div>'
      +   '<a class="btn xs ghost" href="#/lessonai">去制作讲评</a></div>'
      + '<div class="ail-res-list">' + inner + '</div></div>';
  }
  var _origResources = Views.resources;
  if(typeof _origResources === 'function'){
    Views.resources = function(){
      var html = _origResources.apply(this, arguments);
      if(srv() && curMe() && !LA.listLoaded && !LA.listLoading) laLoadList();
      try{ return html + resAiBoxHtml(); }catch(e){ return html; }
    };
  }

  /* ==========================================================
     三、真实使用证据（#/evidence）· 四本账一张表
     ========================================================== */
  var EV = window.EVIDENCEUI || (window.EVIDENCEUI = { data: null, loaded: false, loading: null, err: '', busy: false, consent: false });
  var ROLE_LABEL = { teacher: '教师', parent: '家长', student: '学生' };

  function evEnsure(force){
    if(force){ EV.loaded = false; EV.err = ''; }
    if(!srv()){ return; }
    if(EV.loading) return;
    if(EV.loaded) return;
    if(EV.err && !force) return;
    EV.loading = Net.req('ai/evidence').then(function(d){
      EV.loading = null;
      if(d && d.ok){ EV.data = d; EV.loaded = true; EV.err = ''; }
      else { EV.err = (d && d.error) || '使用证据读取失败'; }
      if(window.App && App.route === 'evidence') App.render();
    }, function(){
      EV.loading = null; EV.err = '连不上服务器，请稍后再试';
      if(window.App && App.route === 'evidence') App.render();
    });
  }

  function evSample(){
    return {
      ok: true, version: '19.0', sample: true, at: '离线演示数据',
      time: { count: 3, avgBefore: 28.3, avgAfter: 7.7, savedMin: 20.7,
        byScene: [
          { scene: 'lesson', label: '备课与讲评', n: 1, avgBefore: 40, avgAfter: 15, saved: 25 },
          { scene: 'notice', label: '通知发布', n: 1, avgBefore: 25, avgAfter: 3, saved: 22 },
          { scene: 'comment', label: '评语撰写', n: 1, avgBefore: 20, avgAfter: 5, saved: 15 }
        ], items: [] },
      participate: { users: 128, topics: 46, forumTopics: 22, communityTopics: 24, replies: 315, docs: 18, solvedRate: 74,
        notices: 21, homework: 36, receipts: 3120, noticeNeed: 3360, noticeGot: 3120, receiptRate: 93, familyViews: 1640, noticesTotal: 57 },
      ai: {
        wuyu: { total: 62, approved: 58, edited: 41, adoptionRate: 94, editRate: 71, avgMs: 820, tokensIn: 21000, tokensOut: 14500, online: 58, offline: 4 },
        lesson: { total: 24, approved: 23, edited: 19, adoptionRate: 96, editRate: 83, avgMs: 1100, tokensIn: 9800, tokensOut: 11200, online: 23, offline: 1 },
        qa: { total: 87, approved: 74, edited: 30, adoptionRate: 85, editRate: 41, avgMs: 380, tokensIn: 0, tokensOut: 0, online: 0, offline: 87 },
        tokens: 56500, estCostYuan: 0, costNote: '本地检索 / 本地模板运行成本≈0；开启外部模型后按 token 记录用量，可按服务商单价折算。', avgMs: 767
      },
      voices: [
        { id: 'v1', role: 'teacher', subject: '数学', grade: '五年级', text: '讲评提纲省了一大半时间，错因分类很实用，分层练习直接能用。', sign: '某数学教师', at: '2026-12-05' },
        { id: 'v2', role: 'teacher', subject: '语文', grade: '六年级', text: '五育评语把五个维度都照顾到了，改两句就能用，比之前一条条写好太多。', sign: '某语文教师', at: '2026-12-06' },
        { id: 'v3', role: 'teacher', subject: '科学', grade: '四年级', text: '照片上传后错题表能自己核对，讲评课前准备从 40 分钟缩到 15 分钟。', sign: '某科学教师', at: '2026-12-08' },
        { id: 'v4', role: 'parent', subject: '', grade: '五年级', text: '通知和作业在家长通道里一次看全，回执点一下就好，不用在群里刷屏找。', sign: '某五年级家长', at: '2026-12-07' },
        { id: 'v5', role: 'parent', subject: '', grade: '三年级', text: '孩子回来说老师评语里写到他帮助同学的事，他特别高兴。', sign: '某三年级家长', at: '2026-12-09' },
        { id: 'v6', role: 'student', subject: '', grade: '五年级', text: '讲评课上先讲我们错得最多的题，还知道自己是哪一步错了。', sign: '某五年级学生', at: '2026-12-08' },
        { id: 'v7', role: 'student', subject: '', grade: '六年级', text: '分层练习的基础题我都会做，提高题想一下也能做出来。', sign: '某六年级学生', at: '2026-12-09' }
      ]
    };
  }

  function evSec(title, sub){
    return '<tr class="ev-sec"><th colspan="3"><b>' + E(title) + '</b><span>' + E(sub) + '</span></th></tr>';
  }
  function evRow(name, val, note, cls){
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td class="ev-k">' + name + '</td><td class="ev-v">' + val + '</td><td class="ev-n">' + note + '</td></tr>';
  }

  function evTable(d){
    var t = d.time || {}, p = d.participate || {}, a = d.ai || {};
    var w = a.wuyu || {}, l = a.lesson || {}, q = a.qa || {};
    var rows = [];
    /* 时间账 */
    rows.push(evSec('时间账', '同样一件事，用 AI 之前 / 之后各花多少分钟（教师自报 + 终审时自动记）'));
    var bs = t.byScene || [];
    if(bs.length){
      bs.forEach(function(x){
        rows.push(evRow(E(x.label),
          '<b>' + E(x.avgBefore) + ' → ' + E(x.avgAfter) + '</b> 分钟',
          '省 ' + E(x.saved) + ' 分钟/次 · ' + E(x.n) + ' 次记录', 'ev-hot'));
      });
    } else {
      rows.push(evRow('（还没有时间记录）', '—', '在讲评 / 评语终审时填写使用前、使用后耗时会自动记入；也可在下方「记录时间账」补记'));
    }
    if(t.count){
      rows.push(evRow('平均（全部 ' + E(t.count) + ' 次）',
        '<b>' + E(t.avgBefore) + ' → ' + E(t.avgAfter) + '</b> 分钟',
        '平均每次省 ' + E(t.savedMin) + ' 分钟'));
    }
    /* 参与账 */
    rows.push(evSec('参与账', '校内真实使用：多少人、发了多少话题、家长看了多少、通知触达率'));
    rows.push(evRow('参与人数', '<b>' + E(p.users) + '</b> 人', '已激活账号数（教师 / 家长 / 学生）'));
    rows.push(evRow('话题数', '<b>' + E(p.topics) + '</b> 条', '教研论坛 ' + E(p.forumTopics) + ' + 社区 ' + E(p.communityTopics)));
    rows.push(evRow('回复数', '<b>' + E(p.replies) + '</b> 条', (p.forumReplies != null || p.socialReplies != null) ? ('论坛回复 ' + E(p.forumReplies || 0) + ' + 社区跟帖 ' + E(p.socialReplies || 0)) : '论坛回复与讨论跟帖'));
    rows.push(evRow('题目解决率', '<b>' + E(p.solvedRate) + '%</b>', '已标记解决的求助帖占比'));
    rows.push(evRow('家长阅读量', '<b>' + E(p.familyViews) + '</b> 次', '家长 / 访客打开「家长通道」公开页的次数'));
    rows.push(evRow('通知触达率', '<b>' + E(p.receiptRate) + '%</b>', '已回执 ' + E(p.noticeGot) + ' / 应回执 ' + E(p.noticeNeed) + '（通知 ' + E(p.notices) + ' 条 · 作业 ' + E(p.homework) + ' 项）'));
    rows.push(evRow('共享文档', '<b>' + E(p.docs) + '</b> 份', '协同办公文档 / 表格 / 演示'));
    /* AI 账 */
    rows.push(evSec('AI 账', 'AI 生成被教师采纳的比例、修改率、平均响应时间与用量'));
    function aiRows(label, x){
      rows.push(evRow(label + ' · 生成 / 采纳',
        '<b>' + E(x.approved) + ' / ' + E(x.total) + '</b> 条',
        '采纳率 <b>' + E(x.adoptionRate) + '%</b>（终审入库 ÷ 生成总数）'));
      rows.push(evRow(label + ' · 修改率', '<b>' + E(x.editRate) + '%</b>', '教师修订 ' + E(x.edited) + ' 条 ÷ 采纳 ' + E(x.approved) + ' 条'));
      rows.push(evRow(label + ' · 平均响应', '<b>' + (x.avgMs > 0 ? E(x.avgMs) + ' ms' : '<1 ms') + '</b>', '从提交到出草稿；在线 ' + E(x.online) + ' 条 · 本地降级 ' + E(x.offline) + ' 条'));
    }
    aiRows('五育评语', w); aiRows('AI 讲评', l); aiRows('小丹问答', q);
    rows.push(evRow('模型用量', '<b>' + E(a.tokens || 0) + '</b> tokens', '外部模型按 token 记录；成本估算 ' + E(a.estCostYuan || 0) + ' 元 · ' + E(a.costNote || '本地模板成本≈0')));
    /* 反馈账 */
    rows.push(evSec('反馈账', '教师、家长、学生各 3–5 条原话；均征得同意后匿名署名（如「某数学教师」）'));
    var vs = d.voices || [];
    ['teacher', 'parent', 'student'].forEach(function(rl){
      var arr = vs.filter(function(v){ return v.role === rl; });
      if(!arr.length){
        rows.push(evRow(ROLE_LABEL[rl] + '原话', '<span class="ev-todo">待补充</span>', '在下方「提交反馈原话」录入（需勾选同意匿名署名）'));
        return;
      }
      arr.slice(0, 5).forEach(function(v, i){
        rows.push(evRow(ROLE_LABEL[rl] + '原话 ' + (i + 1),
          '“' + E(v.text) + '”',
          '—— ' + E(v.sign || '某校教师') + (v.at ? ' · ' + E(String(v.at).slice(0, 10)) : '') + (v.subject ? ' · ' + E(v.subject) : ''), 'ev-quote'));
      });
    });
    return '<div class="card ev-table-card"><div class="card-t">' + ICO('chart') + ' 四本账 · 真实使用证据对比表'
      + (d.sample ? pill('离线演示数据 · 非真实统计', 'warn') : pill('数据来自校内服务器 · 实时聚合', 'ok')) + '</div>'
      + '<div class="ev-table-wrap"><table class="ev-table"><thead><tr><th>指标</th><th>数值</th><th>口径与来源</th></tr></thead>'
      + '<tbody>' + rows.join('') + '</tbody></table></div></div>';
  }

  function evKpis(d){
    var t = d.time || {}, a = d.ai || {};
    var arr = [];
    arr.push(['平均节省', (t.savedMin || 0) + ' 分钟', '每次任务 · ' + (t.count || 0) + ' 次时间记录']);
    var gen = 0, app = 0;
    ['wuyu', 'lesson', 'qa'].forEach(function(k){ var x = a[k] || {}; gen += (x.total || 0); app += (x.approved || 0); });
    arr.push(['AI 采纳率', (gen ? Math.round(app * 100 / gen) : 0) + '%', app + ' / ' + gen + ' 条经教师终审入库']);
    arr.push(['AI 生成总量', String(gen), '五育评语 + 讲评 + 小丹问答']);
    arr.push(['反馈原话', String((d.voices || []).length), '教师 / 家长 / 学生 · 已同意匿名署名']);
    return '<div class="ai-stat-grid">' + arr.map(function(x){
      return '<div class="card ai-stat"><span>' + E(x[0]) + '</span><b>' + E(x[1]) + '</b><i>' + E(x[2]) + '</i></div>';
    }).join('') + '</div>';
  }

  /* v22.4：使用证据「怎么用这一页」导读卡（用户反馈看不懂这页在做什么） */
  function evGuide(d){
    var t = d.time || {}, a = d.ai || {}, vs = d.voices || [];
    var canTime = srv() && isTeacher(), logged = srv() && !!curMe();
    return '<div class="card ev-guide">'
      + '<div class="card-t">' + ICO('bulb') + ' 怎么用这一页（3 步看懂「四本账」）</div>'
      + '<ol class="ev-guide-steps">'
      +   '<li><b>① 先看结论</b><span>顶部四张卡：平均每次省 <b>' + E(t.savedMin || 0) + ' 分钟</b>（' + E(t.count || 0) + ' 次记录）、'
      +     'AI 采纳率、AI 生成总量、反馈原话 ' + E(vs.length) + ' 条 —— 这一页是拿给检查组 / 家长看的「真实使用证据」。</span></li>'
      +   '<li><b>② 再看明细</b><span>下面一张表分四本账，每一行都写了「口径与来源」：'
      +     '<b>时间账</b>=同一件事用 AI 前后各花多少分钟；<b>参与账</b>=多少人用、发了多少话题、家长看了多少；'
      +     '<b>AI 账</b>=AI 生成多少、老师采纳 / 修改多少；<b>反馈账</b>=教师 / 家长 / 学生原话（匿名署名）。</span></li>'
      +   '<li><b>③ 你来补两笔（数据才会越来越真实）</b><span>'
      +     (canTime ? '<button type="button" class="btn sm primary" data-act="ev-goto" data-to="ev-time-form">去记录时间账</button>' : '<span class="ev-guide-tag">教师登录后可记录时间账</span>')
      +     (logged ? '<button type="button" class="btn sm ghost" data-act="ev-goto" data-to="ev-voice-form">去提交反馈原话</button>' : '<span class="ev-guide-tag">登录后可提交反馈原话</span>')
      +     '时间账：填「使用前 / 使用后」各几分钟，点「记入时间账」；反馈原话：选身份 → 写 8–200 字 → 勾选「已征得同意」→ 提交，系统自动匿名成「某数学教师」。</span></li>'
      + '</ol>'
      + '<div class="ev-guide-tip">' + ICO('shield') + '<span>未登录也能查看全部数据（顶部是实时聚合的校内统计）；表格每一行右边都写了数字怎么来的，不是估算。要交给检查组：点右上「打印这一页」可直接导出 PDF。</span></div>'
      + '</div>';
  }

  function evFormsHtml(d){
    var canTime = srv() && isTeacher();
    var canVoice = srv() && !!curMe();
    var scenes = (cfgNow().scenes || { notice: '通知发布', lesson: '备课与讲评', comment: '评语撰写', other: '其他' });
    var timeForm = '<div class="card ev-form" id="ev-time-form">'
      + '<div class="card-t">' + ICO('clock') + ' 记录时间账（使用前 / 使用后）</div>'
      + (canTime ? '<div class="ev-form-grid">'
          + '<label>场景<select id="ev-t-scene" class="ai-sel">' + Object.keys(scenes).map(function(k){
              return '<option value="' + E(k) + '">' + E(scenes[k]) + '</option>'; }).join('') + '</select></label>'
          + '<label>使用前（分钟）<input id="ev-t-before" class="ai-inp" type="number" min="0" max="240" placeholder="如 25"></label>'
          + '<label>使用后（分钟）<input id="ev-t-after" class="ai-inp" type="number" min="0" max="240" placeholder="如 3"></label>'
          + '<label>说明（选填）<input id="ev-t-note" class="ai-inp" type="text" maxlength="50" placeholder="如：家长会通知"></label>'
          + '<button type="button" class="btn primary" data-act="ev-time">记入时间账</button>'
          + '</div>'
          + '<div class="ai-note-line">口径示例：通知发布 25 → 3 分钟；备课与讲评 40 → 15 分钟；评语撰写 20 → 5 分钟。按实际填写即可，系统取平均值。</div>'
          : '<div class="ail-empty-tip">' + (srv() ? '登录教师 / 管理员账号后可以记录时间账。' : '离线演示版不保存数据；服务器模式下教师可在这里记录时间账。') + '</div>')
      + '</div>';
    var voiceForm = '<div class="card ev-form" id="ev-voice-form">'
      + '<div class="card-t">' + ICO('msg') + ' 提交反馈原话（征得同意后匿名署名）</div>'
      + (canVoice ? '<div class="ev-form-grid">'
          + '<label>身份<select id="ev-v-role" class="ai-sel">'
          +   (isTeacher() ? '<option value="teacher">教师</option>' : '')
          +   '<option value="parent">家长</option><option value="student">学生</option></select></label>'
          + '<label>学科（教师填）<input id="ev-v-subject" class="ai-inp" type="text" maxlength="8" placeholder="如：数学"></label>'
          + '<label>年级（家长/学生填）<input id="ev-v-grade" class="ai-inp" type="text" maxlength="8" placeholder="如：五年级"></label>'
          + '</div>'
          + '<label class="ev-voice-ta">原话（8–200 字，不写真实姓名与具体班级）<textarea id="ev-v-text" class="ai-ta" rows="2" maxlength="200" placeholder="如：讲评提纲省了一大半时间，错因分类很实用。"></textarea></label>'
          + '<label class="ev-consent"><input type="checkbox" data-act="ev-consent"' + (EV.consent ? ' checked' : '') + '> 已征得本人同意：可匿名署名展示（如「某数学教师」，不写真实姓名）</label>'
          + '<div class="ev-form-acts"><button type="button" class="btn primary" data-act="ev-voice">提交原话</button>'
          + '<span class="ai-note-line">署名规则：教师 → 某学科教师；家长 → 某年级家长；学生 → 某年级学生。</span></div>'
          : '<div class="ail-empty-tip">' + (srv() ? '登录任意账号后可提交反馈原话。' : '离线演示版不保存数据；服务器模式下登录后可提交。') + '</div>')
      + '</div>';
    return '<div class="ev-forms">' + timeForm + voiceForm + '</div>';
  }

  function evNotes(d){
    return '<div class="card ai-cmp ev-policy"><h4>' + ICO('shield') + ' 数据口径与隐私说明</h4>'
      + '<ul class="ev-ul">'
      + '<li><b>时间账</b>：教师在讲评 / 评语终审时填写「使用前 / 使用后耗时」自动记一笔，也可手工补记；展示的是<b>平均值</b>，不是最好成绩。</li>'
      + '<li><b>参与账</b>：账号数、话题、回复、文档来自站内真实数据；家长阅读量为家长 / 访客打开「家长通道」公开页的次数；通知触达率 = 已回执 ÷ 应回执。</li>'
      + '<li><b>AI 账</b>：采纳率 = 教师终审入库数 ÷ AI 生成总数；修改率 = 教师修订条数 ÷ 采纳条数；平均响应为提交到出草稿的耗时（毫秒）。</li>'
      + '<li><b>反馈账</b>：原话均经本人同意后匿名署名，不出现真实姓名、班级与学生个人信息。</li>'
      + '<li><b>数据不出校</b>：默认本地检索 / 本地模板；管理员可在「治理设置 → AI 助教设置」关闭外部模型（关闭后所有生成走本地模板）。</li>'
      + '</ul></div>';
  }

  Views.evidence = function(){
    evEnsure();
    /* 服务器模式只用真实聚合；首屏探测完成前（Net.mode 仍是 local）显示骨架/示例，绝不复用示例冒充真实数据 */
    var d = srv() ? EV.data : evSample();
    var head = hero('YANDAN · 真实使用证据',
      '真实使用证据 · 四本账',
      '不写空话，用一张对比表说话：<b>时间账</b>（同样的事省了多少分钟）、<b>参与账</b>（多少人用、家长看了多少）、<b>AI 账</b>（教师采纳率、修改率、平均响应）、<b>反馈账</b>（教师 / 家长 / 学生原话，征得同意后匿名署名）。',
      '<button type="button" class="btn ghost" data-act="ev-refresh">' + ICO('chart') + ' 刷新数据</button>'
      + '<button type="button" class="btn ghost" data-act="ev-print">' + ICO('doc') + ' 打印这一页</button>',
      '<div class="ail-hero-side">'
      + pill(srv() ? '服务器实时聚合' : '离线演示数据', srv() ? 'ok' : 'warn')
      + '<div class="ail-hero-li">' + ICO('clock') + ' 时间账 · 参与账 · AI 账 · 反馈账</div>'
      + '<div class="ail-hero-li">' + ICO('shield') + ' 不写真实姓名，原话均经同意后匿名署名</div>'
      + '<div class="ail-hero-li">' + ICO('check') + ' 与效果看板、AI 助教共用同一份校内数据</div>'
      + '</div>');
    if(!d){
      if(EV.err) return '<div class="idn-page ail-page">' + head + '<div class="card gov-empty">' + ICO('shield') + '<b>暂时读不到使用证据</b><span>' + E(EV.err) + '</span><div style="margin-top:10px"><button type="button" class="btn primary" data-act="ev-refresh">重新读取</button></div></div></div>';
      return '<div class="idn-page ail-page">' + head + '<div class="card idn-skel" style="height:220px"></div></div>';
    }
    return '<div class="idn-page ail-page ev-page">' + head
      + evGuide(d)
      + evKpis(d)
      + evTable(d)
      + '<div class="ev-src">' + ICO('shield') + ' 数据生成时间：' + E(d.at || '') + (d.sample ? ' · 当前为离线演示数据' : '') + ' · 匿名聚合，不含学生姓名</div>'
      + evFormsHtml(d)
      + evNotes(d)
      + '</div>';
  };

  Actions['ev-goto'] = function(ds){
    var el = document.getElementById(ds && ds.to);
    if(el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if(el){ var f = el.querySelector('input,select,textarea'); if(f) try{ f.focus({ preventScroll: true }); }catch(e){} }
  };
  Actions['ev-refresh'] = function(){
    if(!srv()){ toast('离线演示版只有示例数据；联网后显示校内真实统计'); return; }
    EV.loaded = false;
    evEnsure(true);
    toast('正在重新读取使用证据…');
  };
  Actions['ev-print'] = function(){ try{ window.print(); }catch(e){} };
  Actions['ev-consent'] = function(ds, el){
    EV.consent = !!(el && el.checked);
  };
  Actions['ev-time'] = function(){
    if(!srv() || !isTeacher()){ toast('请用教师或管理员账号登录后记录时间账'); return; }
    var sc = document.getElementById('ev-t-scene');
    var bf = document.getElementById('ev-t-before');
    var af = document.getElementById('ev-t-after');
    var nt = document.getElementById('ev-t-note');
    var before = Math.max(0, Math.min(240, parseInt(bf && bf.value, 10) || 0));
    var after = Math.max(0, Math.min(240, parseInt(af && af.value, 10) || 0));
    if(!before && !after){ toast('请填写使用前 / 使用后的耗时（分钟）'); return; }
    if(EV.busy) return;
    EV.busy = true;
    Net.req('ai/evidence/time', { method: 'POST', body: {
      scene: sc ? sc.value : 'other', beforeMin: before, afterMin: after, note: nt ? nt.value : ''
    } }).then(function(d){
      EV.busy = false;
      if(!d.ok){ toast(d.error || '记录失败'); return; }
      toast('已记入时间账：' + before + ' → ' + after + ' 分钟');
      EV.loaded = false; evEnsure(true);
    }, function(){ EV.busy = false; toast('网络异常，请稍后再试'); });
  };
  Actions['ev-voice'] = function(){
    if(!srv() || !curMe()){ toast('请先登录后再提交反馈原话'); if(Actions['net-login']) Actions['net-login'](); return; }
    var rl = document.getElementById('ev-v-role');
    var sb = document.getElementById('ev-v-subject');
    var gr = document.getElementById('ev-v-grade');
    var tx = document.getElementById('ev-v-text');
    var text = String(tx ? tx.value : '').trim();
    if(text.length < 8){ toast('请写 8 个字以上的真实感受'); if(tx) tx.focus(); return; }
    if(!EV.consent){ toast('请先勾选同意「可匿名署名展示」（不写真实姓名）'); return; }
    if(EV.busy) return;
    EV.busy = true;
    Net.req('ai/evidence/voice', { method: 'POST', body: {
      role: rl ? rl.value : 'teacher', subject: sb ? sb.value : '', grade: gr ? gr.value : '',
      text: text, consent: true
    } }).then(function(d){
      EV.busy = false;
      if(!d.ok){ toast(d.error || '提交失败'); return; }
      var v = d.voice || {};
      toast('已提交，署名「' + (v.sign || '匿名') + '」');
      EV.consent = false;
      EV.loaded = false; evEnsure(true);
    }, function(){ EV.busy = false; toast('网络异常，请稍后再试'); });
  };

})();
