/* ==========================================================
   views-poetry.js · v22.5 古诗词 · 成语 AI
   ----------------------------------------------------------
   路由：poetry（左侧导航「教学教研 → 古诗词 · 成语」）
   能力：
     · 诗库 180+ 首（中小学必背 + 经典名篇/文言名句/现代诗），含白话译文、场景标签、怎么用
     · 成语库 190+ 条（朗朗上口 · 课堂常用），含拼音、释义、例句、近反义、易错提示
     · 34 类常用场景速查：春天 / 秋天 / 送别 / 思乡 / 爱国 / 励志 / 读书 / 评语 / 升旗 / 毕业 …
     · 「白话 → 诗句 / 成语 AI」：输入大白话（如「形容学生这学期进步很大」），
       本地打分匹配场景与词句，给出贴切诗句 + 成语 + 白话解读 + 课堂/评语/作文/发言稿应用示例
     · 复制、朗读（zh-CN 语音合成）、收藏摘抄（本机 localStorage）、成语接龙
     · 纯前端规则引擎，不联网也能用（单文件版同样可用），不采集学生个人信息
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || typeof Views === 'undefined') return;

  var ICO = function(i){ return (window.icon ? icon(i) : ''); };
  function esc2(s){ return (window.esc ? esc(String(s == null ? '' : s)) : String(s == null ? '' : s)); }
  function toast2(m){ if(typeof window.toast === 'function') window.toast(m); }

  /* ---------------- 1. 数据解析 ---------------- */
  function joinLines(arr){
    var out = '';
    arr.forEach(function(x){
      if(!out) out = x;
      else if(/[。！？；：”」』]$/.test(out)) out += x;
      else out += '，' + x;
    });
    return out;
  }
  function parsePoems(raw){
    var out = [];
    String(raw || '').split('\n').forEach(function(line){
      line = line.trim();
      if(!line || line.charAt(0) === '#') return;
      var f = line.split('|');
      if(f.length < 8) return;
      var parts = f[4].split('/').map(function(x){ return x.trim(); }).filter(Boolean);
      var lines = [], stars = [];
      parts.forEach(function(x){
        if(x.charAt(0) === '*'){ stars.push(lines.length); lines.push(x.slice(1)); }
        else lines.push(x);
      });
      if(!lines.length) return;
      var qArr = stars.length ? stars.map(function(i){ return lines[i]; }) : lines.slice(0, Math.min(2, lines.length));
      out.push({
        i: out.length, t: f[0], a: f[1], d: f[2], s: f[3],
        lines: lines, star: stars, q: joinLines(qArr), full: joinLines(lines),
        tr: f[5], sc: f[6].split(',').map(function(x){ return x.trim(); }).filter(Boolean), use: f[7]
      });
    });
    return out;
  }
  function parseIdioms(raw){
    var out = [];
    String(raw || '').split('\n').forEach(function(line){
      line = line.trim();
      if(!line || line.charAt(0) === '#') return;
      var f = line.split('|');
      if(f.length < 8) return;
      out.push({
        i: out.length, w: f[0], py: f[1], def: f[2],
        sc: f[3].split(',').map(function(x){ return x.trim(); }).filter(Boolean),
        ex: f[4], syn: f[5] === '—' ? '' : f[5], ant: f[6] === '—' ? '' : f[6], note: f[7] === '—' ? '' : f[7]
      });
    });
    return out;
  }
  var POEMS = parsePoems(window.PT_POEMS_RAW);
  var IDIOMS = parseIdioms(window.PT_IDIOMS_RAW);
  var POEM_BY_T = {}, IDIOM_BY_W = {};
  POEMS.forEach(function(p){ POEM_BY_T[p.t] = p; });
  IDIOMS.forEach(function(d){ IDIOM_BY_W[d.w] = d; });

  /* ---------------- 2. 场景表 ---------------- */
  var SCENES = [
    { k: '春天', d: '写春景、新学期、生机与希望', tip: '适合开学第一课、春日写景作文、春游与植树活动开头。', kw: ['春', '花', '柳', '燕', '绿', '新芽', '开学', '生机', '希望', '播种', '踏青', '万物复苏'] },
    { k: '夏天', d: '写夏景、荷塘、蝉鸣、六一', tip: '适合夏日写景、荷塘主题、六一与期末总结的开头。', kw: ['夏', '荷', '莲', '蝉', '暑', '烈日', '池塘', '蜻蜓', '六一', '雷雨'] },
    { k: '秋天', d: '写秋景、丰收、枫叶、成熟', tip: '适合秋季开学、丰收节、秋游、期中总结。', kw: ['秋', '枫', '落叶', '丰收', '成熟', '霜', '菊花', '大雁', '金黄', '硕果'] },
    { k: '冬天', d: '写雪景、寒梅、坚持与蓄力', tip: '适合冬季写景、期末冲刺、梅花精神主题班会。', kw: ['冬', '雪', '梅', '寒', '冰', '腊月', '风雪', '蓄力'] },
    { k: '明月', d: '中秋、月夜、思念、团圆', tip: '适合中秋班会、写月亮的作文、思念远方亲人。', kw: ['月', '中秋', '团圆', '月光', '明月', '赏月', '夜晚', '星空'] },
    { k: '思乡', d: '思念家乡、亲人与远方', tip: '适合写乡愁、感恩家乡、家长会寄语。', kw: ['家', '乡', '思乡', '故乡', '想家', '老家', '思念', '远方', '漂泊', '离乡', '乡愁'] },
    { k: '送别', d: '毕业、离别、朋友远行', tip: '适合毕业典礼、同学录、送别实习老师与转学同学。', kw: ['送别', '离别', '毕业', '告别', '远行', '再见', '珍重', '道别', '送行', '离开'] },
    { k: '友情', d: '同学情、朋友、合作', tip: '适合写同学情、班级活动、友谊主题班会。', kw: ['朋友', '同学', '友谊', '友情', '伙伴', '知己', '同桌', '陪伴', '交往'] },
    { k: '亲情', d: '父母、家人、感恩', tip: '适合感恩教育、母亲节父亲节、家长会。', kw: ['妈妈', '母亲', '爸爸', '父亲', '父母', '家人', '亲情', '孝顺', '奶奶', '爷爷', '家书', '家长会', '家校'] },
    { k: '爱国', d: '祖国、家国情怀、升旗', tip: '适合升旗仪式、国庆、主题班会、演讲比赛。', kw: ['祖国', '爱国', '国家', '中华', '民族', '家国', '复兴', '山河', '升旗', '国旗', '国庆', '英雄', '时代', '神州'] },
    { k: '励志', d: '鼓励进步、拼搏、迎难而上', tip: '适合考前动员、期中期末总结、学生评语与成长寄语。', kw: ['努力', '坚持', '拼搏', '加油', '进步', '成长', '梦想', '奋斗', '考试', '冲刺', '鼓励', '挫折', '困难', '失败', '成功', '改变', '提高', '成绩', '超越', '磨炼', '进步很大', '不放弃'] },
    { k: '惜时', d: '珍惜时间、勤奋、莫虚度', tip: '适合开学第一课、期末总结、劝学主题班会。', kw: ['时间', '珍惜', '惜时', '勤奋', '虚度', '年华', '青春', '少年', '早起', '光阴', '岁月', '效率', '来不及'] },
    { k: '读书', d: '读书、学习、思考、方法', tip: '适合读书节、阅读课、学习方法指导、复习动员。', kw: ['读书', '阅读', '学习', '读书节', '书', '知识', '思考', '复习', '练习', '方法', '学问', '钻研', '课堂', '作业', '笔记', '探究', '期末复习'] },
    { k: '尊师', d: '老师、感恩、教导', tip: '适合教师节、感谢老师、家长会致谢、退休欢送。', kw: ['老师', '教师', '教师节', '师恩', '教导', '母校', '讲台', '引路', '尊师', '园丁', '班主任'] },
    { k: '合作', d: '团结、合作、集体、班级', tip: '适合班会、运动会、小组合作、班级评语。', kw: ['团结', '合作', '集体', '班级', '小组', '团队', '一起', '同心', '协作', '互助', '共同', '拔河', '接力'] },
    { k: '毕业', d: '毕业季、成长、未来', tip: '适合毕业典礼、毕业寄语、同学录。', kw: ['毕业', '毕业季', '同学录', '典礼', '前程', '启程', '扬帆', '中学', '小学', '升学'] },
    { k: '校园', d: '校园生活、课堂、放学、运动会', tip: '适合写校园生活、运动会、课间、开学第一天。', kw: ['校园', '学校', '操场', '教室', '课间', '运动会', '比赛', '跑道', '广播操', '社团', '上课', '放学', '班级', '同学'] },
    { k: '劳动', d: '劳动、耕耘、勤俭、珍惜', tip: '适合劳动教育、光盘行动、值日与家务。', kw: ['劳动', '打扫', '值日', '种植', '耕耘', '农忙', '辛勤', '汗水', '节俭', '珍惜', '粮食', '光盘', '家务', '收割', '采莲', '养蚕', '种树'] },
    { k: '山水', d: '写景、自然、旅行、壮阔', tip: '适合写景作文、研学旅行、地理与语文融合课。', kw: ['山', '水', '江', '河', '湖', '海', '瀑布', '风景', '山水', '旅游', '研学', '自然', '登高', '远眺', '草原', '沙漠', '田野', '壮观'] },
    { k: '田园', d: '乡村、田野、自然、宁静', tip: '适合写乡村、劳动、田园生活。', kw: ['乡村', '田园', '农家', '田野', '村庄', '牧童', '耕', '农', '炊烟', '乡间', '农村'] },
    { k: '边塞', d: '边关、将士、戍边、豪情', tip: '适合爱国主题、边塞诗专题、历史课融合。', kw: ['边塞', '边关', '将士', '长城', '大漠', '战场', '塞外', '将军', '戍边', '沙场', '铁马', '关山', '战士'] },
    { k: '历史', d: '历史兴亡、朝代、思辨', tip: '适合历史课、阅读经典、思辨讨论。', kw: ['历史', '朝代', '古人', '兴亡', '王朝', '秦汉', '唐宋', '典故', '古迹', '长安', '洛阳', '古代', '传统'] },
    { k: '哲理', d: '道理、思辨、看问题角度', tip: '适合班会讨论、议论文、科学探究。', kw: ['道理', '哲理', '思考', '思辨', '角度', '真相', '启示', '明白', '懂得', '认识', '观点', '现象', '本质', '为什么', '科学', '观察', '实验', '换个角度'] },
    { k: '创新', d: '创新、探索、不拘一格、科技', tip: '适合科技节、创新大赛、信息科技课。', kw: ['创新', '科技', '探索', '发明', '发现', '创造', '奇思妙想', '机器人', '编程', '人工智能', '变革', '未来', '科技节'] },
    { k: '宁静', d: '安静、淡泊、独处、心境', tip: '适合写宁静校园、阅读课、心理班会。', kw: ['安静', '宁静', '平静', '寂静', '淡泊', '静心', '独处', '清静', '悠闲', '闲适', '放松', '心境', '修身', '静下来'] },
    { k: '品格', d: '诚信、清白、高洁、担当', tip: '适合德育主题班会、诚信教育、评优评先。', kw: ['品格', '诚信', '清白', '高洁', '正直', '善良', '品德', '担当', '责任', '气节', '廉洁', '修身', '德行', '品质', '做人'] },
    { k: '节日', d: '春节、清明、端午、中秋、重阳', tip: '适合传统节日主题班会与手抄报。', kw: ['节日', '春节', '新年', '元旦', '清明', '端午', '中秋', '重阳', '元宵', '除夕', '过节', '传统节日'] },
    { k: '自然', d: '风、雨、雪、云、动物、观察', tip: '适合科学观察日记、写景作文。', kw: ['风', '雨', '雪', '云', '雷', '雾', '彩虹', '动物', '鸟', '鹅', '蝶', '蜂', '观察', '自然', '天气', '气象', '季节'] },
    { k: '乐观', d: '豁达、乐观、面对风雨', tip: '适合考前心理疏导、班会、评语。', kw: ['乐观', '豁达', '开朗', '积极', '阳光', '心情', '快乐', '开心', '微笑', '风雨', '坦然', '从容', '心态'] },
    { k: '勇气', d: '勇敢、挑战、突破、担当', tip: '适合运动会、演讲、挑战自我主题。', kw: ['勇敢', '勇气', '挑战', '突破', '无畏', '大胆', '敢于', '冲锋', '挑战自我', '尝试', '不怕'] },
    { k: '感恩', d: '感恩父母、老师、社会', tip: '适合感恩主题班会、家长会、毕业致辞。', kw: ['感恩', '感谢', '谢谢', '回报', '爱心', '付出', '奉献', '关爱', '帮助', '温暖', '感动'] },
    { k: '实践', d: '动手、实践、躬行、实验', tip: '适合劳动实践、科学实验、研学活动。', kw: ['实践', '动手', '实验', '操作', '体验', '研学', '活动', '躬行', '锻炼', '制作', '手工'] },
    { k: '课堂', d: '课堂开场、结课、提问、导入', tip: '适合课堂开场、结课总结、公开课导入。', kw: ['课堂', '上课', '开场', '导入', '结课', '公开课', '讲课', '提问', '发言', '课件', '板书', '教学', '开场白'] },
    { k: '作文', d: '作文开头结尾、引用、升格', tip: '适合作文指导、开头结尾引用、素材积累。', kw: ['作文', '开头', '结尾', '写作', '引用', '素材', '描写', '记叙', '议论', '升格', '段落', '好词好句', '写一段'] },
    { k: '评语', d: '学生评语、寄语、鼓励', tip: '适合期末评语、作业批语、成长寄语。', kw: ['评语', '寄语', '批语', '学生', '孩子', '期末', '总结', '表扬', '期待', '进步很大', '作业本'] }
  ];
  var SCENE_BY_K = {};
  SCENES.forEach(function(s){ SCENE_BY_K[s.k] = s; });

  /* v28：同义词 / 白话加权表——覆盖全部 35 类场景与教师常用口语，
     长词权重高于单字，避免「学生进步很大」被「春/花」之类的单字误吸走。 */
  var EXTRA_KW = {
    '春天': [['春天',6],['春景',6],['春日',5],['新学期',4],['开学第一课',5],['春游',5],['春风',3],['万物复苏',6],['踏青',5]],
    '夏天': [['夏天',6],['夏日',5],['盛夏',5],['荷塘',5],['蝉鸣',5],['六一儿童节',5],['雷雨',4]],
    '秋天': [['秋天',6],['秋景',6],['秋日',5],['秋天校园',8],['金秋',5],['枫叶',5],['落叶',4],['丰收节',5],['期中总结',4]],
    '冬天': [['冬天',6],['冬日',5],['雪景',5],['下雪',5],['寒梅',5],['期末冲刺',4],['梅花精神',5]],
    '明月': [['月亮',6],['月夜',6],['赏月',5],['月光',4],['宁静夜晚',6],['星空',4],['团圆',4]],
    '思乡': [['想家',6],['思乡',6],['故乡',5],['想念家乡',6],['远方亲人',6],['中秋思乡',8],['乡愁',6]],
    '送别': [['离别',6],['送别',6],['告别',5],['转学',5],['实习老师',5],['送行',5],['依依不舍',5]],
    '友情': [['同学情',6],['好朋友',5],['友谊',6],['同桌',5],['伙伴',4],['一起玩',4],['知心朋友',5]],
    '亲情': [['父母',5],['妈妈',5],['爸爸',5],['母亲节',6],['父亲节',6],['家人的爱',5],['亲情',6],['家长会',3]],
    '爱国': [['祖国',6],['爱国',6],['升旗仪式',8],['国旗下讲话',8],['国庆节',6],['家国情怀',6],['英雄',4],['少年志向',5]],
    '励志': [['学生进步',8],['进步很大',8],['进步明显',8],['成绩提高',7],['成绩提升',7],['鼓励',6],['激励',5],['加油打气',5],['迎难而上',5],['不放弃',6],['进步',6],['成长',5],['拼搏',5],['奋斗',5],['冲刺',5],['考试',4],['挫折',5],['失败',5],['磨炼',5],['超越',5],['提高',4],['成功',4],['考前动员',7]],
    '惜时': [['珍惜时间',7],['抓紧时间',6],['不要虚度',6],['光阴',6],['少年时光',5],['时间管理',6],['早起',4],['一寸光阴',6]],
    '读书': [['读书',6],['阅读',6],['看书',6],['读书节',7],['学习方法',6],['复习',5],['作业',4],['知识竞赛',5],['钻研',5],['书包',3],['课堂笔记',5]],
    '尊师': [['感恩老师',8],['感谢老师',8],['老师付出',7],['教师节',8],['师恩',7],['班主任',5],['教导',5],['园丁',6],['润物细无声',7],['退休欢送',6]],
    '合作': [['团结合作',8],['团结',6],['合作',6],['小组合作',7],['班级凝聚力',7],['拔河',6],['接力赛',6],['齐心协力',6],['互助',5],['集体活动',5]],
    '毕业': [['毕业',7],['毕业季',7],['毕业典礼',8],['毕业寄语',8],['升学',5],['前程',5],['同学录',5],['扬帆起航',6]],
    '校园': [['校园',6],['校园生活',7],['操场',5],['课间',5],['运动会',6],['上课',4],['放学',4],['社团',5],['开学第一天',6]],
    '劳动': [['劳动',6],['劳动教育',7],['值日',5],['打扫',5],['光盘行动',6],['家务',5],['种树',5],['珍惜粮食',6],['汗水',4],['种植',5]],
    '山水': [['写景',6],['风景',6],['山河',5],['旅行',5],['研学',5],['登高',5],['大海',5],['瀑布',5],['田野',4]],
    '田园': [['乡村',6],['田园',6],['农家',5],['炊烟',5],['牧童',5],['农村生活',6]],
    '边塞': [['边塞',7],['边关',6],['将士',5],['长城',5],['大漠',6],['戍边',6],['沙场',5]],
    '历史': [['历史',6],['朝代',5],['古人',4],['兴亡',6],['古迹',5],['典故',5],['传统文化',5]],
    '哲理': [['道理',5],['哲理',6],['思辨',6],['换个角度',6],['启示',5],['看问题',5],['科学探究',5]],
    '创新': [['创新',6],['科技',6],['科技节',7],['探索',5],['发明',5],['机器人',5],['编程',5],['人工智能',5]],
    '宁静': [['安静',6],['宁静',6],['平静',5],['静心',5],['独处',5],['静下来',5],['淡泊',5]],
    '品格': [['品格',6],['诚信',6],['清白',5],['正直',5],['担当',5],['责任',5],['德育班会',6],['评优评先',5]],
    '节日': [['节日',6],['春节',6],['新年',5],['元旦',5],['清明',5],['端午',5],['中秋',5],['重阳',5],['传统节日',7],['手抄报',4]],
    '自然': [['天气',5],['观察日记',6],['彩虹',5],['动物',4],['小鸟',4],['风雨',4],['大自然',6]],
    '乐观': [['乐观',6],['豁达',5],['积极',5],['阳光心态',6],['微笑',5],['心态',5],['坦然',5],['考前心理',6]],
    '勇气': [['勇敢',6],['勇气',6],['挑战',5],['突破',5],['挑战自我',7],['不怕',4],['敢于',4]],
    '感恩': [['感恩',6],['感谢',5],['谢谢',5],['回报',5],['奉献',5],['关爱',5],['感动',5],['温暖',4]],
    '实践': [['实践',6],['动手',5],['实验',5],['躬行',6],['研学活动',6],['手工',5],['劳动实践',7]],
    '课堂': [['课堂开场',8],['课堂',6],['公开课',7],['导入',5],['结课',5],['开场白',6],['板书',5],['讲课',5]],
    '作文': [['作文',6],['作文开头',8],['作文结尾',8],['开头',5],['结尾',5],['写作',6],['好词好句',7],['素材',5],['升格',5]],
    '评语': [['评语',7],['学生评语',8],['期末评语',8],['寄语',6],['批语',6],['表扬',5],['鼓励学生',7],['成长寄语',7],['作业批语',6]]
  };
  /* v28：高精度白话短语规则（命中即加权重分，锁定场景、诗句与成语） */
  var PHRASE_RULES = [
    { re: /(学生|孩子|同学).{0,8}(进步|成长|提高|变化)|进步很大|进步明显|成绩提高|成绩提升|有进步|鼓励评语|成长寄语/,
      theme: '进步与成长', tip: '看见努力、肯定变化，适合评语与成长寄语',
      scenes: { '励志': 14, '评语': 11, '尊师': 3 },
      poems: { '登鹳雀楼': 16, '望岳': 13, '生于忧患，死于安乐（节选）': 11, '长歌行（节选）': 10, '竹石': 9, '己亥杂诗（浩荡离愁）': 8, '无题（相见时难别亦难）': 7 },
      idioms: { '循序渐进': 170, '勤能补拙': 130, '再接再厉': 16, '百尺竿头，更进一步': 15, '厚积薄发': 13, '力争上游': 12, '名列前茅': 9, '蒸蒸日上': 170, '突飞猛进': 170 }
    },
    { re: /秋天.{0,4}校园|校园.{0,4}秋天|秋天的校园/,
      theme: '秋日校园', tip: '写秋色与校园生活',
      scenes: { '秋天': 14, '校园': 10 },
      poems: { '山行': 14, '秋词': 12, '山居秋暝': 10, '赠刘景文': 9 },
      idioms: { '秋高气爽': 14, '硕果累累': 14, '层林尽染': 14, '丹桂飘香': 14 }
    },
    { re: /团结|合作|小组|拔河|接力|齐心协力/,
      theme: '团结与合作', tip: '赞美协作、凝聚集体',
      scenes: { '合作': 14, '校园': 5 },
      poems: { '论语（三人行）': 12 },
      idioms: { '齐心协力': 14, '同心协力': 14, '众志成城': 12, '团结一致': 12 }
    },
    { re: /毕业|同学录|送别实习老师|告别同学/,
      theme: '离别与祝福', tip: '珍惜情谊、祝福未来',
      scenes: { '毕业': 14, '送别': 12 },
      poems: { '送元二使安西': 12, '黄鹤楼送孟浩然之广陵': 12, '己亥杂诗（浩荡离愁）': 10 },
      idioms: { '前程似锦': 14, '依依不舍': 12, '一帆风顺': 12 }
    },
    { re: /坚持|不放弃|迎难而上|面对失败|挫折|磨炼/,
      theme: '坚持与拼搏', tip: '鼓励坚持、直面困难',
      scenes: { '励志': 14, '勇气': 8 },
      poems: { '竹石': 14, '行路难（节选）': 12, '梅花': 10, '生于忧患，死于安乐（节选）': 10 },
      idioms: { '锲而不舍': 14, '持之以恒': 13, '百折不挠': 13, '坚韧不拔': 12, '水滴石穿': 11, '迎难而上': 11 }
    },
    { re: /感恩老师|感谢老师|老师付出|师恩|教师节|赞美老师/,
      theme: '感恩与尊师', tip: '表达感谢、致敬付出',
      scenes: { '尊师': 16, '感恩': 10 },
      poems: { '无题（相见时难别亦难）': 16, '己亥杂诗（浩荡离愁）': 14, '春夜喜雨': 12 },
      idioms: { '春风化雨': 14, '呕心沥血': 13, '无私奉献': 12, '润物无声': 12 }
    },
    { re: /中秋|思乡|想家|远方亲人|团圆/,
      theme: '明月与思乡', tip: '写月夜、写团圆与思念',
      scenes: { '明月': 14, '思乡': 13, '节日': 6 },
      poems: { '静夜思': 16, '泊船瓜洲': 12, '水调歌头（节选）': 12 },
      idioms: { '思念家乡': 10, '阖家团圆': 12, '月圆人圆': 12 }
    },
    { re: /运动会|加油助威|赛场|跑步|夺冠/,
      theme: '运动与赛场', tip: '写赛场、写拼搏',
      scenes: { '校园': 12, '励志': 8, '勇气': 8 },
      poems: { '少年中国说（节选）': 10 },
      idioms: { '全力以赴': 14, '勇往直前': 13, '分秒必争': 12, '力争上游': 12 }
    },
    { re: /读书|阅读|读书节|书的乐趣|读书之乐/,
      theme: '读书与学习', tip: '谈读书、谈方法',
      scenes: { '读书': 16, '惜时': 5 },
      poems: { '观书有感（其一）': 14, '观书有感（其二）': 12, '长歌行（节选）': 9 },
      idioms: { '手不释卷': 14, '博览群书': 13, '厚积薄发': 12, '循序渐进': 10, '学以致用': 12 }
    },
    { re: /惜时|珍惜时间|不要虚度|时间管理/,
      theme: '惜时与勤奋', tip: '劝惜时、劝勤学',
      scenes: { '惜时': 16, '励志': 6 },
      poems: { '长歌行（节选）': 16, '满江红（节选）': 12, '浣溪沙（山下兰芽短浸溪）': 10 },
      idioms: { '争分夺秒': 14, '只争朝夕': 14, '分秒必争': 13, '闻鸡起舞': 11 }
    },
    { re: /安静|宁静|夜晚|静下来|平静/,
      theme: '宁静与心境', tip: '写静景、写心境',
      scenes: { '宁静': 15, '明月': 5 },
      poems: { '山居秋暝': 14, '鹿柴': 12, '宿建德江': 12 },
      idioms: { '宁静致远': 14, '心平气和': 12, '安安静静': 10 }
    },
    { re: /爱国|祖国|升旗|国庆|家国/,
      theme: '家国情怀', tip: '抒发爱国情、少年志',
      scenes: { '爱国': 16, '励志': 5 },
      poems: { '少年中国说（节选）': 16, '满江红（节选）': 12, '春望': 10 },
      idioms: { '国泰民安': 14, '发愤图强': 13, '自强不息': 12, '精忠报国': 12 }
    },
    { re: /劳动|值日|光盘|家务|种树|珍惜粮食/,
      theme: '劳动与珍惜', tip: '赞美劳动、珍惜成果',
      scenes: { '劳动': 16, '品格': 5 },
      poems: { '悯农（锄禾日当午）': 14, '悯农（春种一粒粟）': 12, '四时田园杂兴（其三十一）': 12 },
      idioms: { '勤俭节约': 14, '脚踏实地': 12, '辛勤劳动': 12 }
    },
    { re: /亲情|父母|妈妈|爸爸|母亲节|父亲节|感恩父母/,
      theme: '思亲与感恩', tip: '感念家人、表达孝心',
      scenes: { '亲情': 16, '感恩': 10 },
      poems: { '游子吟': 16, '别老母': 10 },
      idioms: { '寸草春晖': 14, '孝心可嘉': 12, '饮水思源': 12 }
    },
    { re: /作文|开头|结尾|写作|素材/,
      theme: '作文引用', tip: '作文开头结尾引用',
      scenes: { '作文': 16, '哲理': 6 },
      poems: { '登鹳雀楼': 10, '观书有感（其一）': 10, '酬乐天扬州初逢席上见赠（节选）': 10 },
      idioms: { '画龙点睛': 14, '恰如其分': 12, '引人入胜': 12 }
    }
  ];
  var SEASON_SCENES = { '春天': 1, '夏天': 1, '秋天': 1, '冬天': 1 };

  /* ---------------- 3. 意图与文体模板 ---------------- */
  var INTENTS = [
    { kw: ['进步', '成长', '提高', '变化', '改变', '超越'], label: '进步与成长', tip: '看见努力、肯定变化' },
    { kw: ['坚持', '努力', '加油', '拼搏', '考试', '冲刺', '失败', '挫折', '困难', '不放弃', '磨炼'], label: '坚持与拼搏', tip: '鼓励坚持、直面困难' },
    { kw: ['团结', '合作', '集体', '小组', '团队', '拔河', '接力'], label: '团结与合作', tip: '赞美协作、凝聚集体' },
    { kw: ['送别', '离别', '毕业', '告别', '同学录', '前程'], label: '离别与祝福', tip: '珍惜情谊、祝福未来' },
    { kw: ['想家', '思乡', '家乡', '故乡', '乡愁', '思念'], label: '思乡与亲情', tip: '表达思念、感念家人' },
    { kw: ['老师', '教师', '师恩', '感谢', '感恩', '父母', '妈妈', '爸爸'], label: '感恩与尊师', tip: '表达感谢、致敬付出' },
    { kw: ['爱国', '祖国', '升旗', '国旗', '民族', '家国', '国庆'], label: '家国情怀', tip: '抒发爱国情、少年志' },
    { kw: ['春天', '春景', '开学', '新生', '生机'], label: '春天与希望', tip: '写新生、写开始' },
    { kw: ['秋天', '秋景', '丰收', '枫叶', '落叶'], label: '秋天与收获', tip: '写收获、写成熟' },
    { kw: ['冬天', '雪', '梅花', '寒'], label: '冬天与坚韧', tip: '写雪景、写坚守' },
    { kw: ['月亮', '中秋', '团圆', '明月'], label: '明月与团圆', tip: '写月夜、写团圆' },
    { kw: ['读书', '学习', '阅读', '复习', '知识', '读书节'], label: '读书与学习', tip: '谈读书、谈方法' },
    { kw: ['时间', '珍惜', '惜时', '虚度', '青春'], label: '惜时与勤奋', tip: '劝惜时、劝勤学' },
    { kw: ['安静', '宁静', '平静', '静'], label: '宁静与心境', tip: '写静景、写心境' },
    { kw: ['品格', '诚信', '正直', '清白', '担当', '责任'], label: '品格与担当', tip: '谈品格、谈做人' },
    { kw: ['创新', '科技', '探索', '发明', '未来'], label: '创新与探索', tip: '谈科技、谈探索' },
    { kw: ['勇敢', '勇气', '挑战', '突破'], label: '勇气与挑战', tip: '鼓励勇敢、突破自我' },
    { kw: ['运动会', '比赛', '操场', '跑步', '夺冠'], label: '运动与赛场', tip: '写赛场、写拼搏' },
    { kw: ['劳动', '打扫', '种植', '值日', '光盘'], label: '劳动与珍惜', tip: '赞美劳动、珍惜成果' },
    { kw: ['家长会', '家长', '家校'], label: '家校沟通', tip: '家长会、家校共育' },
    { kw: ['评语', '寄语', '批语', '表扬', '鼓励学生'], label: '学生评语', tip: '写评语、写寄语' },
    { kw: ['作文', '开头', '结尾', '写作', '素材', '描写'], label: '作文引用', tip: '作文开头结尾引用' },
    { kw: ['课堂', '上课', '开场', '导入', '公开课', '结课'], label: '课堂用语', tip: '课堂开场、结课引用' },
    { kw: ['班会', '主题班会', '德育'], label: '主题班会', tip: '班会导入、讨论引题' }
  ];
  var STYLES = [
    { k: '家长会', kw: ['家长会', '家校', '家长'] },
    { k: '升旗发言', kw: ['升旗', '国旗', '国旗下', '演讲', '发言稿', '爱国', '祖国'] },
    { k: '毕业寄语', kw: ['毕业', '典礼', '同学录', '前程', '升学'] },
    { k: '课堂开场', kw: ['课堂', '上课', '开场', '导入', '公开课', '讲课', '课件'] },
    { k: '作文开头', kw: ['作文', '开头', '记叙', '议论', '写作'] },
    { k: '作文结尾', kw: ['结尾', '收尾', '升华'] },
    { k: '评语', kw: ['评语', '寄语', '批语', '表扬', '鼓励学生', '期末', '学期', '学生'] },
    { k: '主题班会', kw: ['班会', '主题班会', '德育'] },
    { k: '祝福语', kw: ['祝福', '考试', '加油', '新年', '中秋', '节日'] }
  ];

  function styleOf(text){
    var t = String(text || '');
    for(var i = 0; i < STYLES.length; i++){
      for(var j = 0; j < STYLES[i].kw.length; j++){
        if(t.indexOf(STYLES[i].kw[j]) >= 0) return STYLES[i].k;
      }
    }
    return '通用引用';
  }
  function applyText(p, style){
    var q = p.q, src = p.a + '《' + p.t + '》';
    switch(style){
      case '评语': return '这一学期，你的努力老师都看在眼里。正如' + src + '所写：「' + q + '」——' + p.tr + '愿你带着这份劲头，继续向前。';
      case '毕业寄语': return '亲爱的同学，' + src + '里说：「' + q + '」。' + p.tr + '愿你们带着这份心意奔赴下一程，前程似锦。';
      case '作文开头': return '“' + q + '”——' + src + '。' + p.tr + '每当想到这一幕，我的思绪便回到了那一天……';
      case '作文结尾': return '正如' + src + '所写：“' + q + '”。' + p.tr + '这一刻我才真正明白，成长就在点滴之间。';
      case '升旗发言': return '老师们、同学们：' + src + '中有这样一句——“' + q + '”。' + p.tr + '作为新时代的少年，我们更应把这份情怀化作脚踏实地的行动。';
      case '家长会': return '各位家长，' + src + '说：“' + q + '”。' + p.tr + '孩子的成长正如这诗句，需要我们一起耐心陪伴、静待花开。';
      case '主题班会': return '同学们，' + src + '有言：“' + q + '”。' + p.tr + '今天我们就围绕这个主题聊一聊：在你的生活里，哪一刻让你想到了它？';
      case '课堂开场': return '同学们，上课前先送大家一句' + src + '的诗：“' + q + '”。' + p.tr + '今天这节课，我们就带着这样的心情开始。';
      case '祝福语': return '送你一句' + src + '：“' + q + '”。' + p.tr + '愿你一切顺利，所愿皆成。';
      default: return src + '：“' + q + '”。' + p.tr + '（怎么用：' + p.use + '）';
    }
  }
  function idiomApply(d, style){
    if(style === '评语') return '希望你再接再厉，正如「' + d.w + '」所说——' + d.def + '。' + d.ex;
    if(style === '毕业寄语') return '愿你们带着「' + d.w + '」的劲头奔赴未来——' + d.def + '。' + d.ex;
    if(style === '作文开头') return '用一个词形容那一刻，我想到了「' + d.w + '」——' + d.def + '。' + d.ex;
    if(style === '课堂开场') return '今天我们先来认识一个成语——「' + d.w + '」：' + d.def + '。' + d.ex;
    if(style === '升旗发言') return '少年当有「' + d.w + '」的志气——' + d.def + '。' + d.ex;
    return '「' + d.w + '」：' + d.def + '。例句：' + d.ex;
  }

  /* ---------------- 4. 匹配引擎（本地规则） ---------------- */
  function bigrams(s){
    var t = String(s || '').replace(/[\s，。！？、；：""''（）()《》〈〉…—\-,.!?;:]/g, '');
    var out = [];
    for(var i = 0; i < t.length - 1; i++) out.push(t.substr(i, 2));
    if(t.length === 1) out.push(t);
    return out;
  }
  /* v28：匹配前剥离【E2E-V28】等方括号标记，保证标记不改变推荐语义 */
  function cleanQuery(s){ return String(s || '').replace(/[【】\[\]（）()「」『』]/g, ' ').trim(); }
  function matchedRules(t){
    var out = [];
    for(var i = 0; i < PHRASE_RULES.length; i++){
      if(PHRASE_RULES[i].re.test(t)) out.push(PHRASE_RULES[i]);
    }
    return out;
  }
  function sceneHitsOf(text){
    var t = cleanQuery(text), hits = {};
    SCENES.forEach(function(sc){
      var c = 0, multi = 0;
      (EXTRA_KW[sc.k] || []).forEach(function(r){ if(t.indexOf(r[0]) >= 0) c += r[1]; });
      sc.kw.forEach(function(w){
        if(t.indexOf(w) >= 0){
          if(w.length >= 3) c += 4;
          else if(w.length === 2) c += 2;
          else multi++;   /* 单字词仅作辅助，避免「家/山/风」单字误吸场景 */
        }
      });
      if(t.indexOf(sc.k) >= 0){ c += 6; multi++; }
      if(c > 0 || (multi > 0 && t.length <= 4)) hits[sc.k] = c || multi;
    });
    return hits;
  }
  function scorePoem(p, text, grams, hits, boosts){
    var s = 0;
    p.sc.forEach(function(x){ if(hits[x]) s += 3 * Math.min(hits[x], 24); });
    /* 未命中季节场景时，主动压低季节标签，避免「春天」静默抢走励志/评语结果 */
    p.sc.forEach(function(x){ if(SEASON_SCENES[x] && !hits[x]) s -= 7; });
    if(boosts && boosts[p.t]) s += boosts[p.t];
    var hay = p.t + p.a + p.d + p.lines.join('') + p.tr + p.use + p.sc.join('');
    grams.forEach(function(g){ if(hay.indexOf(g) >= 0) s += 0.8; });
    if(text && text.length >= 2){
      for(var i = 0; i + 4 <= text.length; i++){
        if(p.lines.join('').indexOf(text.substr(i, 4)) >= 0){ s += 8; break; }
      }
    }
    return s;
  }
  var NEG_IDIOMS = { '三心二意': 1, '半途而废': 1, '虎头蛇尾': 1, '囫囵吞枣': 1, '不求甚解': 1, '走马观花': 1, '南辕北辙': 1, '掩耳盗铃': 1, '自相矛盾': 1, '拔苗助长': 1, '守株待兔': 1, '刻舟求剑': 1, '井底之蛙': 1, '坐井观天': 1, '骄傲自满': 1, '心浮气躁': 1, '舍本逐末': 1 };
  function scoreIdiom(d, text, grams, hits, penalizeNeg, boosts){
    var s = 0;
    d.sc.forEach(function(x){ if(hits[x]) s += 2.5 * Math.min(hits[x], 24); });
    d.sc.forEach(function(x){ if(SEASON_SCENES[x] && !hits[x]) s -= 6; });
    if(boosts && boosts[d.w]) s += boosts[d.w];
    var hay = d.w + d.def + d.ex + d.sc.join('') + d.syn + d.note;
    grams.forEach(function(g){ if(hay.indexOf(g) >= 0) s += 1.0; });
    if(text && d.w && text.indexOf(d.w) >= 0) s += 30;
    if(penalizeNeg && NEG_IDIOMS[d.w]) s = s * 0.15;
    return s;
  }
  function intentOf(text, sc, rules){
    var t = cleanQuery(text);
    if(rules && rules.length && rules[0].theme) return { label: rules[0].theme, tip: rules[0].tip || '' };
    for(var i = 0; i < INTENTS.length; i++){
      for(var j = 0; j < INTENTS[i].kw.length; j++){
        if(t.indexOf(INTENTS[i].kw[j]) >= 0) return INTENTS[i];
      }
    }
    if(sc && sc.length) return { label: '围绕「' + sc[0] + '」', tip: (SCENE_BY_K[sc[0]] || {}).tip || '' };
    return { label: '自由表达', tip: '说说你的场景或心情，AI 帮你配诗句与成语' };
  }
  /* 未命中任何场景时按二元组相似度找最接近的场景，并显式提示，不静默错配 */
  function nearestScenes(t){
    var g = bigrams(t), ranked = SCENES.map(function(sc){
      var hay = sc.k + sc.d + sc.tip + sc.kw.join('') + ((EXTRA_KW[sc.k] || []).map(function(r){ return r[0]; }).join(''));
      var s = 0;
      g.forEach(function(x){ if(hay.indexOf(x) >= 0) s += 1; });
      return { k: sc.k, s: s };
    }).sort(function(a, b){ return b.s - a.s; });
    var top = ranked.filter(function(x){ return x.s > 0; }).slice(0, 2).map(function(x){ return x.k; });
    return top.length ? top : ['励志', '校园'];
  }
  function recommend(text, mode){
    var raw = String(text || '').trim();
    if(!raw) return null;
    var t = cleanQuery(raw);
    var rules = matchedRules(t);
    var hits = sceneHitsOf(t), grams = bigrams(t);
    /* 短语规则给出强场景权重 */
    rules.forEach(function(r){
      Object.keys(r.scenes || {}).forEach(function(k){ hits[k] = (hits[k] || 0) + r.scenes[k]; });
    });
    var style = styleOf(t);
    var boost = {
      '家长会': ['亲情', '感恩'], '评语': ['励志', '尊师'], '毕业寄语': ['毕业', '送别'],
      '升旗发言': ['爱国'], '课堂开场': ['校园', '读书'], '作文开头': ['哲理', '山水'],
      '作文结尾': ['哲理', '惜时'], '主题班会': ['合作', '品格'], '祝福语': ['节日', '明月']
    }[style] || [];
    boost.forEach(function(k){ hits[k] = (hits[k] || 0) + 2; });
    var sc = Object.keys(hits).sort(function(a, b){ return hits[b] - hits[a]; });
    var fallback = false, note = '';
    if(!sc.length){
      fallback = true;
      var near = nearestScenes(t);
      near.forEach(function(k, idx){ hits[k] = idx === 0 ? 5 : 3; });
      sc = near;
      note = '未精确匹配，为你推荐最接近的场景：' + near.join('、');
    }
    var poemBoost = {}, idiomBoost = {};
    rules.forEach(function(r){
      Object.keys(r.poems || {}).forEach(function(k){ poemBoost[k] = (poemBoost[k] || 0) + r.poems[k]; });
      Object.keys(r.idioms || {}).forEach(function(k){ idiomBoost[k] = (idiomBoost[k] || 0) + r.idioms[k]; });
    });
    var posQ = /乐趣|快乐|开心|喜欢|赞美|表扬|鼓励|进步|成长|成功|温暖|美好|团结|优秀|美丽|有趣|幸福|精彩|榜样|感动|喜悦/.test(t);
    var penalizeNeg = posQ || fallback;   /* 回退场景也优先给正向成语，避免误推贬义 */
    var pi = POEMS.map(function(p){ return { i: p.i, s: scorePoem(p, t, grams, hits, poemBoost) }; })
      .filter(function(x){ return x.s > 0; })
      .sort(function(a, b){ return b.s - a.s; })
      .map(function(x){ return x.i; });
    if(!pi.length && sc.length){
      pi = POEMS.filter(function(p){ return p.sc.indexOf(sc[0]) >= 0; }).map(function(p){ return p.i; });
    }
    if(!pi.length) pi = POEMS.slice(0, 3).map(function(p){ return p.i; });
    var ii = IDIOMS.map(function(d){
      if(fallback && !posQ && NEG_IDIOMS[d.w]) return { i: d.i, s: -1 };
      return { i: d.i, s: scoreIdiom(d, t, grams, hits, penalizeNeg, idiomBoost) };
    })
      .filter(function(x){ return x.s > 0; })
      .sort(function(a, b){ return b.s - a.s; })
      .map(function(x){ return x.i; });
    if(!ii.length && sc.length){
      ii = IDIOMS.filter(function(d){ return d.sc.indexOf(sc[0]) >= 0 && !(penalizeNeg && NEG_IDIOMS[d.w]); }).map(function(d){ return d.i; });
    }
    if(!ii.length) ii = IDIOMS.slice(0, 5).map(function(d){ return d.i; });
    if(ii.length < 3){
      ['温故知新', '循序渐进', '厚积薄发', '持之以恒', '自强不息', '齐心协力'].forEach(function(w){
        var d = IDIOM_BY_W[w];
        if(d && ii.length < 3 && ii.indexOf(d.i) < 0) ii.push(d.i);
      });
    }
    return {
      q: raw, intent: intentOf(t, sc, rules), scenes: sc.slice(0, 4),
      poems: mode === 'idiom' ? [] : pi.slice(0, 3),
      idioms: mode === 'poem' ? [] : ii.slice(0, 5),
      style: style, fallback: fallback, note: note
    };
  }
  /* 场景回退：某些场景（课堂 / 作文 / 评语）没有单独打标的诗句，自动借用相近场景 */
  var SCENE_REL = {
    '课堂': ['读书', '校园', '哲理'], '作文': ['哲理', '山水', '惜时'], '评语': ['励志', '校园', '成长'],
    '夏天': ['校园', '自然', '春天'], '明月': ['思乡', '亲情', '节日'], '田园': ['山水', '劳动', '宁静'],
    '边塞': ['爱国', '勇气', '冬天'], '乐观': ['励志', '宁静', '勇气'], '创新': ['哲理', '读书', '山水'],
    '思乡': ['亲情', '明月', '送别'], '节日': ['明月', '春天', '亲情'], '惜时': ['读书', '励志'],
    '毕业': ['送别', '励志', '校园'], '校园': ['春天', '合作', '励志'], '感恩': ['亲情', '尊师', '友情']
  };
  function scenePoems(k, n){
    n = n || 6;
    var out = [], seen = {};
    function push(list){ list.forEach(function(p){ if(out.length < n && !seen[p.i]){ seen[p.i] = 1; out.push(p.i); } }); }
    push(POEMS.filter(function(p){ return p.sc.indexOf(k) >= 0; }));
    (SCENE_REL[k] || []).forEach(function(k2){ if(out.length < n) push(POEMS.filter(function(p){ return p.sc.indexOf(k2) >= 0; })); });
    return out;
  }
  function sceneIdioms(k, n){
    n = n || 6;
    var out = [], seen = {};
    function push(list){ list.forEach(function(d){ if(out.length < n && !seen[d.i]){ seen[d.i] = 1; out.push(d.i); } }); }
    push(IDIOMS.filter(function(d){ return d.sc.indexOf(k) >= 0; }));
    (SCENE_REL[k] || []).forEach(function(k2){ if(out.length < n) push(IDIOMS.filter(function(d){ return d.sc.indexOf(k2) >= 0; })); });
    return out;
  }
  function searchPoems(q, stage){
    q = String(q || '').trim();
    var pool = POEMS.filter(function(p){ return !stage || p.s === stage; });
    if(!q) return pool.map(function(p){ return p.i; });
    var hits = sceneHitsOf(q), grams = bigrams(q);
    return pool.map(function(p){ return { i: p.i, s: scorePoem(p, q, grams, hits) }; })
      .filter(function(x){ return x.s > 0; })
      .sort(function(a, b){ return b.s - a.s; })
      .map(function(x){ return x.i; });
  }
  function searchIdioms(q){
    q = String(q || '').trim();
    if(!q) return IDIOMS.map(function(d){ return d.i; });
    var hits = sceneHitsOf(q), grams = bigrams(q);
    return IDIOMS.map(function(d){ return { i: d.i, s: scoreIdiom(d, q, grams, hits) }; })
      .filter(function(x){ return x.s > 0; })
      .sort(function(a, b){ return b.s - a.s; })
      .map(function(x){ return x.i; });
  }
  function idiomChainNext(word){
    var w = String(word || '').trim();
    if(!w) return null;
    var last = w.charAt(w.length - 1);
    var cand = IDIOMS.filter(function(d){ return d.w.charAt(0) === last && d.w !== w; });
    if(!cand.length) return null;
    return cand[Math.floor(Math.random() * cand.length)];
  }

  /* v28：飞花令常见名句补充（诗库之外的高频名句，同样纳入校验） */
  var FAMOUS_LINES = [
    ['春眠不觉晓', '孟浩然《春晓》'], ['春风又绿江南岸', '王安石《泊船瓜洲》'],
    ['春色满园关不住', '叶绍翁《游园不值》'], ['春江水暖鸭先知', '苏轼《惠崇春江晚景》'],
    ['春潮带雨晚来急', '韦应物《滁州西涧》'], ['春种一粒粟', '李绅《悯农》'],
    ['春蚕到死丝方尽', '李商《无题》'], ['等闲识得东风面', '朱熹《春日》'],
    ['谁言寸草心', '孟郊《游子吟》'], ['报得三春晖', '孟郊《游子吟》'],
    ['忽如一夜春风来', '岑参《白雪歌送武判官归京》'], ['国破山河在', '杜甫《春望》'],
    ['床前明月光', '李白《静夜思》'], ['举头望明月', '李白《静夜思》'],
    ['明月几时有', '苏轼《水调歌头》'], ['明月松间照', '王维《山居秋暝》'],
    ['海上生明月', '张九龄《望月怀远》'], ['月落乌啼霜满天', '张继《枫桥夜泊》'],
    ['春花秋月何时了', '李煜《虞美人》'], ['我寄愁心与明月', '李白《闻王昌龄左迁龙标遥有此寄》'],
    ['花间一壶酒', '李白《月下独酌》'], ['人间四月芳菲尽', '白居易《大林寺桃花》'],
    ['落花不是无情物', '龚自珍《己亥杂诗》'], ['山重水复疑无路', '陆游《游山西村》'],
    ['山光悦鸟性', '常建《题破山寺后禅院》'], ['山外青山楼外楼', '林升《题临安邸》'],
    ['白日依山尽', '王之涣《登鹳雀楼》'], ['会当凌绝顶', '杜甫《望岳》'],
    ['水光潋滟晴方好', '苏轼《饮湖上初晴后雨》'], ['问渠那得清如许', '朱熹《观书有感》'],
    ['风急天高猿啸哀', '杜甫《登高》'], ['长风破浪会有时', '李白《行路难》'],
    ['风吹草低见牛羊', '北朝民歌《敕勒歌》'], ['云横秦岭家何在', '韩愈《左迁至蓝关示侄孙湘》'],
    ['远上寒山石径斜', '杜牧《山行》'], ['孤舟蓑笠翁', '柳宗元《江雪》'],
    ['窗含西岭千秋雪', '杜甫《绝句》'], ['梅花香自苦寒来', '《警世贤文》'],
    ['千树万树梨花开', '岑参《白雪歌送武判官归京》'], ['柴门闻犬吠', '刘长卿《逢雪宿芙蓉山主人》']
  ];
  var FF_CHARS = ['春', '月', '花', '山', '水', '风', '云', '雪', '秋', '夜', '江', '天'];
  var DOC_USES = ['课堂开场', '学生评语', '作文开头结尾', '升旗发言', '家长会', '毕业寄语'];
  function defaultPrac(){
    return {
      ffChar: '春', ffIn: '', ffScore: 0, ffHits: [], ffMsg: '选一个字，对出含这个字的诗句，诗库与常见名句即时判分。',
      quiz: null, quizIn: '', quizMsg: '',
      chain: null, chainIn: '', chainHint: '',
      docUse: '课堂开场', docScene: '励志', docText: '', docTitle: ''
    };
  }
  function normLine(s){ return String(s || '').replace(/[\s，。！？、；：""''（）()《》〈〉…—\-,.!?;:]/g, ''); }
  function stripPunct(s){ return String(s || '').replace(/[【】\[\]（）()「」『』]/g, ' ').trim(); }

  /* ---------------- 5. 朗读 / 复制 / 收藏 ---------------- */
  function speakZh(text, rate){
    if(!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined'){
      toast2('当前浏览器不支持语音朗读，请使用 Chrome / Edge'); return false;
    }
    try{
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text || ''));
      u.lang = 'zh-CN'; u.rate = rate || 0.85;
      var vs = window.speechSynthesis.getVoices() || [];
      var zh = vs.filter(function(v){ return /^zh(-|_)?/i.test(v.lang || ''); })[0];
      if(zh) u.voice = zh;
      window.speechSynthesis.speak(u);
      return true;
    }catch(e){ toast2('朗读失败：' + (e.message || '')); return false; }
  }
  function copyText(v){
    v = String(v == null ? '' : v);
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(v).then(function(){ toast2('已复制'); }, function(){ fallbackCopy(v); });
    } else fallbackCopy(v);
  }
  function fallbackCopy(v){
    try{
      var ta = document.createElement('textarea'); ta.value = v; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
      toast2('已复制');
    }catch(e){ toast2('复制失败，请手动选择'); }
  }
  var FAV_LS = 'twb_poetry_fav_v1';
  function loadFav(){
    try{
      var o = JSON.parse(localStorage.getItem(FAV_LS) || '{}') || {};
      return { p: Array.isArray(o.p) ? o.p : [], i: Array.isArray(o.i) ? o.i : [] };
    }catch(e){ return { p: [], i: [] }; }
  }
  function saveFav(){ try{ localStorage.setItem(FAV_LS, JSON.stringify(ST.fav)); }catch(e){} }

  var ST = window.PTS || (window.PTS = {
    tab: 'scene', scene: '春天', mode: 'both', q: '', res: null, style: '',
    limit: 18, qp: '', qi: '', stage: '', fav: loadFav(), recent: [],
    chainIn: '', chain: [], chainMsg: '', prac: defaultPrac()
  });
  if(!ST.fav) ST.fav = loadFav();
  if(!ST.prac) ST.prac = defaultPrac();

  /* ---------------- 5b. 一键发到本页讨论区（v28） ---------------- */
  function publishPoetry(title, body, tags){
    if(!window.Discuss || !Discuss.publishToZone){
      toast2('发帖接口尚未就绪，请稍后再试'); return Promise.resolve({ ok:false });
    }
    return Discuss.publishToZone('poetry', title, body, { tags: tags || ['古诗词 · 成语'] });
  }
  function poemPostLine(i, n){
    var p = POEMS[i]; if(!p) return '';
    return n + '. ' + p.q + ' —— ' + p.a + '《' + p.t + '》（' + p.d + '）\n   白话：' + p.tr + '\n   怎么用：' + p.use;
  }
  function idiomPostLine(i, n){
    var d = IDIOMS[i]; if(!d) return '';
    return n + '. ' + d.w + '（' + d.py + '）：' + d.def + '。例句：' + d.ex;
  }
  function resultPostBody(){
    var r = ST.res;
    if(!r) return '';
    var out = '白话场景：' + r.q + '\nAI 理解：' + r.intent.label + ' · ' + r.intent.tip
      + '\n命中场景：' + (r.scenes.join('、') || '自由表达')
      + (r.fallback && r.note ? '\n提示：' + r.note : '');
    if(r.poems.length){
      out += '\n\n【推荐诗句】\n' + r.poems.map(function(i, n){ return poemPostLine(i, n + 1); }).join('\n');
      var ap = document.getElementById('pt-apply-txt');
      if(ap && ap.textContent) out += '\n\n【应用示例（' + (ST.style || r.style || '通用引用') + '）】\n' + ap.textContent.trim();
    }
    if(r.idioms.length){
      out += '\n\n【推荐成语】\n' + r.idioms.map(function(i, n){ return idiomPostLine(i, n + 1); }).join('\n');
    }
    return out + '\n\n—— 由「古诗词 · 成语」本地知识库生成，欢迎回帖交流课堂用法。';
  }
  function scenePostBody(){
    var k = ST.scene || '春天', sc = SCENE_BY_K[k] || SCENES[0];
    var pi = scenePoems(k, 4), ii = sceneIdioms(k, 5);
    return '场景：' + sc.k + ' · ' + sc.d + '\n适用建议：' + sc.tip
      + (ST.q ? '\n关联白话：' + ST.q : '')
      + '\n\n【场景诗句】\n' + pi.map(function(i, n){ return poemPostLine(i, n + 1); }).join('\n')
      + '\n\n【场景成语】\n' + ii.map(function(i, n){ return idiomPostLine(i, n + 1); }).join('\n')
      + '\n\n—— 来自「古诗词 · 成语」场景速查，欢迎回帖补充教学应用。';
  }
  function favPostBody(){
    var ps = ST.fav.p.map(function(t){ return POEM_BY_T[t]; }).filter(Boolean);
    var ds = ST.fav.i.map(function(w){ return IDIOM_BY_W[w]; }).filter(Boolean);
    return '我的诗词成语摘抄（诗词 ' + ps.length + ' 句 · 成语 ' + ds.length + ' 条）'
      + (ps.length ? '\n\n【收藏诗句】\n' + ps.map(function(p, n){ return poemPostLine(p.i, n + 1); }).join('\n') : '')
      + (ds.length ? '\n\n【收藏成语】\n' + ds.map(function(d, n){ return idiomPostLine(d.i, n + 1); }).join('\n') : '')
      + '\n\n—— 来自「古诗词 · 成语」我的摘抄，欢迎回帖交流。';
  }

  /* ---------------- 6. 卡片渲染 ---------------- */
  function starPoem(p){ return p.star.length ? p.star : [0]; }
  function poemCard(idx, compact){
    var p = POEMS[idx];
    if(!p) return '';
    var fav = ST.fav.p.indexOf(p.t) >= 0;
    var tags = p.sc.map(function(x){ return '<span class="pt-tag">' + esc2(x) + '</span>'; }).join('');
    var linesHtml = compact ? '' : '<div class="pt-plines">' + p.lines.map(function(l, i){
      return '<span class="' + (starPoem(p).indexOf(i) >= 0 ? 'hl' : '') + '">' + esc2(l) + '</span>';
    }).join('') + '</div>';
    return '<article class="pt-pcard" data-poem="' + p.i + '">'
      + '<div class="pt-pcard-top">'
      +   '<div class="pt-pquote">' + esc2(p.q) + '</div>'
      +   '<div class="pt-pmeta"><b>' + esc2(p.a) + '</b>《' + esc2(p.t) + '》 · ' + esc2(p.d) + ' · ' + esc2(p.s) + '</div>'
      + '</div>'
      + linesHtml
      + '<p class="pt-ptr"><i>白话</i>' + esc2(p.tr) + '</p>'
      + '<p class="pt-puse"><i>怎么用</i>' + esc2(p.use) + '</p>'
      + '<div class="pt-tags">' + tags + '</div>'
      + '<div class="pt-acts">'
      +   '<button type="button" class="btn sm primary" data-act="pt-copy-line" data-i="' + p.i + '">复制名句</button>'
      +   '<button type="button" class="btn sm ghost" data-act="pt-copy-poem" data-i="' + p.i + '">复制含出处</button>'
      +   '<button type="button" class="btn sm ghost" data-act="pt-say-poem" data-i="' + p.i + '">' + ICO('msg') + '朗读</button>'
      +   '<button type="button" class="btn sm ' + (fav ? 'primary' : 'ghost') + '" data-act="pt-fav-poem" data-t="' + esc2(p.t) + '">' + (fav ? '★ 已收藏' : '☆ 收藏') + '</button>'
      + '</div>'
      + '</article>';
  }
  function idiomCard(idx, compact){
    var d = IDIOMS[idx];
    if(!d) return '';
    var fav = ST.fav.i.indexOf(d.w) >= 0;
    var tags = d.sc.map(function(x){ return '<span class="pt-tag">' + esc2(x) + '</span>'; }).join('');
    var rel = [];
    if(d.syn) rel.push('<span><i>近义</i>' + esc2(d.syn) + '</span>');
    if(d.ant) rel.push('<span><i>反义</i>' + esc2(d.ant) + '</span>');
    if(d.note) rel.push('<span class="warn"><i>易错/出处</i>' + esc2(d.note) + '</span>');
    return '<article class="pt-icard" data-idiom="' + d.i + '">'
      + '<div class="pt-itop"><b class="pt-idiom">' + esc2(d.w) + '</b><span class="pt-ipy">' + esc2(d.py) + '</span></div>'
      + '<p class="pt-idef"><i>释义</i>' + esc2(d.def) + '</p>'
      + (compact ? '' : '<p class="pt-iex"><i>例句</i>' + esc2(d.ex) + '</p>')
      + '<div class="pt-itags">' + tags + '</div>'
      + (compact ? '' : '<div class="pt-irel">' + rel.join('') + '</div>')
      + '<div class="pt-acts">'
      +   '<button type="button" class="btn sm primary" data-act="pt-copy-idiom" data-i="' + d.i + '">复制成语+释义</button>'
      +   '<button type="button" class="btn sm ghost" data-act="pt-say-idiom" data-i="' + d.i + '">' + ICO('msg') + '朗读</button>'
      +   '<button type="button" class="btn sm ' + (fav ? 'primary' : 'ghost') + '" data-act="pt-fav-idiom" data-w="' + esc2(d.w) + '">' + (fav ? '★ 已收藏' : '☆ 收藏') + '</button>'
      + '</div>'
      + '</article>';
  }

  /* ---------------- 7. 结果区 ---------------- */
  function applyBoxHtml(){
    var r = ST.res;
    if(!r || !r.poems.length) return '';
    var p = POEMS[r.poems[0]];
    var style = ST.style || r.style || '通用引用';
    var styles = ['评语', '作文开头', '课堂开场', '升旗发言', '毕业寄语', '通用引用'];
    var txt = applyText(p, style);
    return '<div class="pt-apply">'
      + '<div class="pt-apply-h"><b>' + ICO('edit') + ' 应用示例</b><span>把「' + esc2(p.q) + '」直接用到' + esc2(style) + '里</span></div>'
      + '<div class="pt-apply-styles">' + styles.map(function(s){
          return '<button type="button" class="pt-chip' + (s === style ? ' on' : '') + '" data-act="pt-style" data-s="' + s + '">' + s + '</button>';
        }).join('') + '</div>'
      + '<p class="pt-apply-txt" id="pt-apply-txt">' + esc2(txt) + '</p>'
      + '<div class="pt-acts">'
      +   '<button type="button" class="btn sm primary" data-act="pt-copy-apply">复制这段示例</button>'
      +   '<button type="button" class="btn sm ghost" data-act="pt-say-apply">' + ICO('msg') + '朗读</button>'
      + '</div></div>';
  }
  function resultHtml(){
    var r = ST.res;
    if(!r) return '';
    var scHtml = r.scenes.length ? r.scenes.map(function(x){ return '<span class="pt-tag on">' + esc2(x) + '</span>'; }).join('') : '<span class="pt-tag">自由表达</span>';
    var h = '<div class="pt-res">'
      + '<div class="pt-res-head">'
      +   '<div><b>' + ICO('bulb') + ' AI 理解</b><span>' + esc2(r.intent.label) + ' · ' + esc2(r.intent.tip) + '</span></div>'
      +   '<div class="pt-res-sc">命中场景：' + scHtml + '</div>'
      + '</div>';
    if(r.fallback && r.note){
      h += '<div class="pt-chain-msg">' + ICO('bulb') + ' ' + esc2(r.note) + '。可点下方「场景速查」直接选场景，或把白话写得更具体。</div>';
    }
    h += '<div class="pt-acts" style="margin-top:2px">'
      + '<button type="button" class="btn sm primary" data-act="pt-post">' + ICO('msg') + ' 发到本页讨论区</button>'
      + '<span class="pt-hint" style="align-self:center">把命中的诗句、成语与白话用法整理成帖子，发完即可回帖交流</span>'
      + '</div>';
    if(r.poems.length){
      h += '<div class="pt-block-h">' + ICO('star') + ' 最贴切的诗句 <span>共 ' + r.poems.length + ' 句 · 按贴合度排序</span></div>'
        + '<div class="pt-poems">' + r.poems.map(function(i){ return poemCard(i, false); }).join('') + '</div>'
        + applyBoxHtml();
    }
    if(r.idioms.length){
      h += '<div class="pt-block-h">' + ICO('check') + ' 朗朗上口的成语 <span>共 ' + r.idioms.length + ' 条 · 含释义与例句</span></div>'
        + '<div class="pt-idioms">' + r.idioms.map(function(i){ return idiomCard(i, false); }).join('') + '</div>';
      var d0 = IDIOMS[r.idioms[0]];
      if(d0){
        h += '<div class="pt-apply pt-apply-i"><div class="pt-apply-h"><b>' + ICO('edit') + ' 成语用法示例</b><span>' + esc2(d0.w) + '</span></div>'
          + '<p class="pt-apply-txt" id="pt-apply-i-txt">' + esc2(idiomApply(d0, ST.style || r.style || '通用引用')) + '</p>'
          + '<div class="pt-acts"><button type="button" class="btn sm primary" data-act="pt-copy-apply-i">复制这段示例</button></div></div>';
      }
    }
    h += '</div>';
    return h;
  }

  /* ---------------- 8. 各标签页面板 ---------------- */
  var EXAMPLES = [
    ['学生进步', '形容学生这学期进步很大'],
    ['秋天校园', '描写秋天的校园'],
    ['团结合作', '大家团结合作完成比赛'],
    ['毕业寄语', '送给毕业班的一句话'],
    ['坚持不放弃', '形容坚持不放弃'],
    ['春天新生', '写春天和新的开始'],
    ['感恩老师', '感恩老师的付出'],
    ['中秋思乡', '中秋思念远方的亲人'],
    ['宁静夜晚', '描写安静的夜晚'],
    ['面对失败', '鼓励同学勇敢面对失败'],
    ['读书之乐', '形容读书的乐趣'],
    ['运动会', '运动会加油助威']
  ];

  function aiCardHtml(){
    var recent = (ST.recent || []).slice(0, 6);
    return '<section class="card pt-ai" aria-label="古诗词成语 AI">'
      + '<div class="pt-ai-h">' + ICO('bulb') + '<b>白话 → 诗句 / 成语 AI</b><span class="pt-hint">本地知识库 · 离线可用 · 不采集学生信息</span></div>'
      + '<div class="pt-modes" role="tablist" aria-label="推荐模式">'
      +   [['both', '诗句 + 成语'], ['poem', '只找诗句'], ['idiom', '只找成语']].map(function(m){
            return '<button type="button" role="tab" aria-selected="' + (ST.mode === m[0]) + '" class="pt-mode' + (ST.mode === m[0] ? ' on' : '') + '" data-act="pt-mode" data-k="' + m[0] + '">' + m[1] + '</button>';
          }).join('')
      + '</div>'
      + '<label class="pt-lab" for="pt-ai-in">用大白话说说你要表达什么（场景 / 心情 / 用途）</label>'
      + '<textarea id="pt-ai-in" class="pt-ta" rows="3" placeholder="例如：形容学生这学期进步很大 / 描写秋天的校园 / 大家团结合作完成比赛 / 送给毕业班的一句话">' + esc2(ST.q || '') + '</textarea>'
      + '<div class="pt-ex"><span>试试：</span>' + EXAMPLES.map(function(e){
          return '<button type="button" class="pt-chip" data-act="pt-ex" data-v="' + esc2(e[1]) + '">' + esc2(e[0]) + '</button>';
        }).join('') + '</div>'
      + '<div class="pt-ai-btns">'
      +   '<button type="button" class="btn primary" data-act="pt-run">' + ICO('search') + ' AI 推荐</button>'
      +   '<button type="button" class="btn ghost" data-act="pt-rand">随机给我一句</button>'
      +   '<button type="button" class="btn ghost" data-act="pt-clear">清空</button>'
      + '</div>'
      + (recent.length ? '<div class="pt-recent"><span>最近：</span>' + recent.map(function(x){
          return '<button type="button" class="pt-chip" data-act="pt-ex" data-v="' + esc2(x) + '">' + esc2(x.length > 12 ? x.slice(0, 12) + '…' : x) + '</button>';
        }).join('') + '</div>' : '')
      + resultHtml()
      + '</section>';
  }

  function scenePanelHtml(){
    var k = ST.scene || '春天';
    var sc = SCENE_BY_K[k] || SCENES[0];
    var pi = scenePoems(k, 6), ii = sceneIdioms(k, 6);
    var chips = '<div class="pt-scenes" role="tablist" aria-label="常用场景">' + SCENES.map(function(s){
      return '<button type="button" role="tab" aria-selected="' + (s.k === k) + '" class="pt-scene' + (s.k === k ? ' on' : '') + '" data-act="pt-scene" data-k="' + esc2(s.k) + '">' + esc2(s.k) + '</button>';
    }).join('') + '</div>';
    var body = '<div class="pt-scene-panel">'
      + '<div class="pt-scene-head"><b>' + esc2(sc.k) + '</b><span>' + esc2(sc.d) + '</span>'
      +   '<button type="button" class="btn sm primary" data-act="pt-post-scene" style="margin-left:auto">' + ICO('msg') + ' 发到本页讨论区</button></div>'
      + '<p class="pt-scene-tip">' + ICO('bulb') + ' ' + esc2(sc.tip) + '</p>'
      + '<div class="pt-block-h">' + ICO('star') + ' 「' + esc2(sc.k) + '」场景诗句 <span>' + pi.length + ' 句</span></div>'
      + (pi.length ? '<div class="pt-poems">' + pi.map(function(i){ return poemCard(i, false); }).join('') + '</div>' : '<div class="pt-empty">这个场景暂无诗句，试试 AI 输入</div>')
      + '<div class="pt-block-h">' + ICO('check') + ' 「' + esc2(sc.k) + '」场景成语 <span>' + ii.length + ' 条</span></div>'
      + (ii.length ? '<div class="pt-idioms">' + ii.map(function(i){ return idiomCard(i, true); }).join('') + '</div>' : '<div class="pt-empty">这个场景暂无成语，试试 AI 输入</div>')
      + '</div>';
    return chips + body;
  }

  function poemLibHtml(){
    var list = searchPoems(ST.qp, ST.stage);
    var shown = list.slice(0, ST.limit);
    var stages = [['', '全部学段'], ['小学', '小学'], ['初中', '初中']];
    return '<div class="pt-lib-bar">'
      + '<input id="pt-qp" class="pt-inp" placeholder="搜题目 / 作者 / 诗句 / 白话 / 场景，如：月亮、送别、坚持" value="' + esc2(ST.qp || '') + '">'
      + '<button type="button" class="btn sm primary" data-act="pt-search-poem">' + ICO('search') + '搜索</button>'
      + '<div class="pt-stage">' + stages.map(function(s){
          return '<button type="button" class="pt-chip' + (ST.stage === s[0] ? ' on' : '') + '" data-act="pt-stage" data-k="' + s[0] + '">' + s[1] + '</button>';
        }).join('') + '</div>'
      + '<span class="pt-count">共 ' + list.length + ' 首' + (ST.qp ? '（关键词：' + esc2(ST.qp) + '）' : '') + '</span>'
      + '</div>'
      + (shown.length ? '<div class="pt-poems">' + shown.map(function(i){ return poemCard(i, false); }).join('') + '</div>' : '<div class="pt-empty">没有找到相关诗词，换个关键词试试（如：月、春、送别、读书）</div>')
      + (list.length > shown.length ? '<div class="pt-more"><button type="button" class="btn" data-act="pt-more">加载更多（还有 ' + (list.length - shown.length) + ' 首）</button></div>' : '');
  }
  function chainHtml(){
    var list = (ST.chain || []).map(function(w, i){
      return '<span class="pt-chain-w' + (i === ST.chain.length - 1 ? ' on' : '') + '">' + esc2(w) + '</span>';
    }).join('<i>→</i>');
    return '<section class="pt-chain" aria-label="成语接龙">'
      + '<div class="pt-chain-h">' + ICO('loop') + '<b>成语接龙</b><span>末字接首字 · 词库 ' + IDIOMS.length + ' 条</span></div>'
      + '<div class="pt-chain-in">'
      +   '<input id="pt-chain-in" class="pt-inp" placeholder="输入一个成语开局，例如：一鼓作气" value="' + esc2(ST.chainIn || '') + '">'
      +   '<button type="button" class="btn sm primary" data-act="pt-chain-run">开局</button>'
      +   '<button type="button" class="btn sm ghost" data-act="pt-chain-ai">AI 接一个</button>'
      +   '<button type="button" class="btn sm ghost" data-act="pt-chain-reset">重来</button>'
      + '</div>'
      + (list ? '<div class="pt-chain-list">' + list + '</div>' : '')
      + (ST.chainMsg ? '<div class="pt-chain-msg">' + esc2(ST.chainMsg) + '</div>' : '')
      + '</section>';
  }
  function idiomLibHtml(){
    var list = searchIdioms(ST.qi);
    var shown = list.slice(0, ST.limit);
    return chainHtml()
      + '<div class="pt-lib-bar">'
      + '<input id="pt-qi" class="pt-inp" placeholder="搜成语 / 释义 / 场景 / 例句，如：坚持、团结、春天、读书" value="' + esc2(ST.qi || '') + '">'
      + '<button type="button" class="btn sm primary" data-act="pt-search-idiom">' + ICO('search') + '搜索</button>'
      + '<span class="pt-count">共 ' + list.length + ' 条' + (ST.qi ? '（关键词：' + esc2(ST.qi) + '）' : '') + '</span>'
      + '</div>'
      + (shown.length ? '<div class="pt-idioms">' + shown.map(function(i){ return idiomCard(i, false); }).join('') + '</div>' : '<div class="pt-empty">没有找到相关成语，换个关键词试试（如：坚持、团结、春天、诚信）</div>')
      + (list.length > shown.length ? '<div class="pt-more"><button type="button" class="btn" data-act="pt-more">加载更多（还有 ' + (list.length - shown.length) + ' 条）</button></div>' : '');
  }
  function favHtml(){
    var ps = ST.fav.p.map(function(t){ return POEM_BY_T[t]; }).filter(Boolean);
    var ds = ST.fav.i.map(function(w){ return IDIOM_BY_W[w]; }).filter(Boolean);
    if(!ps.length && !ds.length) return '<div class="pt-empty">还没有收藏。在任意诗句或成语卡片上点「☆ 收藏」，就会出现在这里；摘抄保存在本机浏览器，不采集学生信息。</div>';
    var all = ps.map(function(p){ return p.q + '——' + p.a + '《' + p.t + '》\n' + p.tr; }).join('\n')
      + (ds.length ? '\n' + ds.map(function(d){ return d.w + '：' + d.def; }).join('\n') : '');
    return '<div class="pt-fav-bar"><b>我的摘抄</b><span>诗词 ' + ps.length + ' 句 · 成语 ' + ds.length + ' 条</span>'
      + '<button type="button" class="btn sm primary" data-act="pt-post-fav">' + ICO('msg') + ' 发到本页讨论区</button>'
      + '<button type="button" class="btn sm ghost" data-act="pt-fav-copy">复制全部</button>'
      + '<button type="button" class="btn sm ghost" data-act="pt-fav-clear">清空</button></div>'
      + (ps.length ? '<div class="pt-block-h">' + ICO('star') + ' 收藏的诗句</div><div class="pt-poems">' + ps.map(function(p){ return poemCard(p.i, false); }).join('') + '</div>' : '')
      + (ds.length ? '<div class="pt-block-h">' + ICO('check') + ' 收藏的成语</div><div class="pt-idioms">' + ds.map(function(d){ return idiomCard(d.i, false); }).join('') + '</div>' : '')
      + '<div class="pt-fav-all" hidden>' + esc2(all) + '</div>';
  }

  /* ---------------- 8b. 课堂实战（v28：4 个可在线操作的小工具） ---------------- */
  function practicePanelHtml(){
    var P = ST.prac;
    /* ① 飞花令对答 */
    var ff = '<section class="pt-scene-panel" aria-label="飞花令对答">'
      + '<div class="pt-scene-head"><b>① 飞花令对答</b><span>校验 ' + POEMS.length + ' 首诗库 + ' + FAMOUS_LINES.length + ' 条常见名句</span>'
      +   '<span class="pt-tag on" style="margin-left:auto">得分 ' + P.ffScore + ' · 已对 ' + P.ffHits.length + ' 句</span></div>'
      + '<div class="pt-scenes" role="group" aria-label="选择飞花令指定字">' + FF_CHARS.map(function(c){
          return '<button type="button" class="pt-scene' + (c === P.ffChar ? ' on' : '') + '" data-act="pt-ff-char" data-k="' + c + '">' + c + '</button>';
        }).join('') + '</div>'
      + '<div class="pt-chain-in">'
      +   '<input id="pt-ff-in" class="pt-inp" placeholder="输入含「' + esc2(P.ffChar) + '」的诗句，如：' + (P.ffChar === '春' ? '春眠不觉晓' : '含「' + esc2(P.ffChar) + '」的名句') + '" value="' + esc2(P.ffIn || '') + '">'
      +   '<button type="button" class="btn sm primary" data-act="pt-ff-check">对一句</button>'
      +   '<button type="button" class="btn sm ghost" data-act="pt-ff-reset">重来</button>'
      +   '<button type="button" class="btn sm" data-act="pt-ff-post">' + ICO('msg') + ' 发到本页讨论区</button>'
      + '</div>'
      + '<div class="pt-chain-msg">' + esc2(P.ffMsg || '') + '</div>'
      + (P.ffHits.length ? '<div class="pt-chain-list">' + P.ffHits.map(function(h){
          return '<span class="pt-chain-w on">' + esc2(h.line) + ' <small>' + esc2(h.src) + '</small></span>';
        }).join('') + '</div>' : '')
      + '</section>';
    /* ② 诗句填空小测 */
    var q = P.quiz, quizHtml = '';
    if(!q){
      quizHtml = '<div class="pt-chain-msg">从内置 ' + POEMS.length + ' 首诗库随机抽 10 道名句填空题，给上句填下句或给下句填上句，即时判错并显示正确答案与出处。</div>'
        + '<div class="pt-acts"><button type="button" class="btn sm primary" data-act="pt-qz-start">开始 10 题小测</button></div>';
    }else if(q.idx >= q.qs.length){
      quizHtml = '<div class="pt-chain-msg"><b>小测完成：答对 ' + q.score + ' / ' + q.qs.length + ' 题，得分 ' + (q.score * 10) + ' 分。</b>'
        + (q.score >= 8 ? ' 名句功底很扎实！' : (q.score >= 5 ? ' 再复习几首就更稳了。' : ' 多读几遍经典名句，下次会更好。')) + '</div>'
        + '<div class="pt-acts"><button type="button" class="btn sm primary" data-act="pt-qz-start">重新出题</button>'
        + '<button type="button" class="btn sm" data-act="pt-qz-post">' + ICO('msg') + ' 发到本页讨论区</button></div>';
    }else{
      var cur = q.qs[q.idx], rec = q.records[q.idx];
      quizHtml = '<div class="pt-scene-head"><b>第 ' + (q.idx + 1) + ' / ' + q.qs.length + ' 题</b>'
        + '<span>当前得分 ' + (q.score * 10) + ' 分 · 答对 ' + q.score + ' 题</span>'
        + '<span class="pt-tag on" style="margin-left:auto">' + esc2(cur.dir) + '</span></div>'
        + '<p class="pt-pquote" style="margin:2px 0">' + esc2(cur.prompt) + '</p>'
        + '<p class="pt-pmeta">出处提示：' + esc2(cur.src) + '（' + esc2(cur.stage) + '）</p>'
        + '<div class="pt-chain-in">'
        +   '<input id="pt-qz-in" class="pt-inp" placeholder="请写出' + esc2(cur.dir) + '" value="' + esc2(rec ? rec.given : (P.quizIn || '')) + '"' + (rec ? ' disabled' : '') + '>'
        +   (rec ? '<button type="button" class="btn sm primary" data-act="pt-qz-next">' + (q.idx + 1 === q.qs.length ? '查看成绩' : '下一题 →') + '</button>'
              : '<button type="button" class="btn sm primary" data-act="pt-qz-check">提交本题</button>')
        + '</div>'
        + (rec ? '<div class="pt-chain-msg">' + (rec.ok ? '✓ 答对了！' : '✗ 正确答案：' + esc2(cur.answer)) + ' 出处：' + esc2(cur.src) + ' · ' + esc2(cur.tr) + '</div>' : '')
        + (P.quizMsg ? '<div class="pt-chain-msg">' + esc2(P.quizMsg) + '</div>' : '');
    }
    var quiz = '<section class="pt-scene-panel" aria-label="诗句填空小测">'
      + '<div class="pt-scene-head"><b>② 诗句填空小测</b><span>10 题随机出题 · 即时判错 · 显示出处与白话</span></div>'
      + quizHtml + '</section>';
    /* ③ 成语接龙实战 */
    var ch = P.chain, chLast = ch ? ch.list[ch.list.length - 1] : '', target = chLast ? chLast.charAt(chLast.length - 1) : '';
    var chainHtml2 = '<section class="pt-scene-panel" aria-label="成语接龙实战">'
      + '<div class="pt-scene-head"><b>③ 成语接龙实战</b><span>校验 ' + IDIOMS.length + ' 条成语库 · 首字接末字</span>'
      +   (ch ? '<span class="pt-tag on" style="margin-left:auto">得分 ' + ch.score + ' · 接 ' + (ch.list.length - 1) + ' 条</span>' : '') + '</div>';
    if(!ch){
      chainHtml2 += '<div class="pt-chain-msg">系统随机出一条成语开局，输入首字相接的成语即时判分；可随时要提示。</div>'
        + '<div class="pt-acts"><button type="button" class="btn sm primary" data-act="pt-pc-start">随机开局</button></div>';
    }else{
      chainHtml2 += '<div class="pt-chain-list">' + ch.list.map(function(w, i){
          return '<span class="pt-chain-w' + (i === ch.list.length - 1 ? ' on' : '') + '">' + esc2(w) + '</span>';
        }).join('<i>→</i>') + '</div>'
        + '<div class="pt-chain-in">'
        +   '<input id="pt-pc-in" class="pt-inp" placeholder="接一个以「' + esc2(target) + '」开头的成语" value="' + esc2(P.chainIn || '') + '">'
        +   '<button type="button" class="btn sm primary" data-act="pt-pc-check">接上它</button>'
        +   '<button type="button" class="btn sm ghost" data-act="pt-pc-hint">提示</button>'
        +   '<button type="button" class="btn sm ghost" data-act="pt-pc-ai">AI 示范</button>'
        +   '<button type="button" class="btn sm ghost" data-act="pt-pc-reset">换一题</button>'
        +   '<button type="button" class="btn sm" data-act="pt-pc-post">' + ICO('msg') + ' 发到本页讨论区</button>'
        + '</div>'
        + '<div class="pt-chain-msg">' + esc2(ch.msg || '') + (P.chainHint ? ' 提示：' + esc2(P.chainHint) : '') + '</div>';
    }
    chainHtml2 += '</section>';
    /* ④ 一键成品文案 */
    var doc = '<section class="pt-scene-panel" aria-label="一键成品文案">'
      + '<div class="pt-scene-head"><b>④ 一键成品文案</b><span>选用途 + 场景 → 诗句 + 成语 + 白话成品，随手复制或发帖</span></div>'
      + '<div class="pt-lib-bar">'
      +   '<label class="pt-lab" for="pt-doc-use">用途</label>'
      +   '<select id="pt-doc-use" class="pt-inp">' + DOC_USES.map(function(u){
            return '<option' + (u === P.docUse ? ' selected' : '') + '>' + esc2(u) + '</option>';
          }).join('') + '</select>'
      +   '<label class="pt-lab" for="pt-doc-scene">场景</label>'
      +   '<select id="pt-doc-scene" class="pt-inp">' + SCENES.map(function(s){
            return '<option' + (s.k === P.docScene ? ' selected' : '') + '>' + esc2(s.k) + '</option>';
          }).join('') + '</select>'
      +   '<button type="button" class="btn sm primary" data-act="pt-doc-gen">' + ICO('edit') + ' 生成成品文案</button>'
      + '</div>'
      + '<div class="pt-apply-txt" id="pt-doc-out" style="white-space:pre-wrap">' + (P.docText ? esc2(P.docText) : '选择用途与场景后点「生成成品文案」，这里会出现一段含诗句、出处、成语与白话用法的完整文本，可直接复制、朗读或发到本页讨论区。') + '</div>'
      + '<div class="pt-acts">'
      +   '<button type="button" class="btn sm primary" data-act="pt-doc-copy">复制全文</button>'
      +   '<button type="button" class="btn sm" data-act="pt-doc-post">' + ICO('msg') + ' 发到本页讨论区</button>'
      + '</div></section>';
    return ff + quiz + chainHtml2 + doc;
  }

  /* ---------------- 9. 页面 ---------------- */
  Views.poetry = function(){
    var tab = ST.tab || 'scene';
    var tabs = [['scene', '场景速查'], ['practice', '课堂实战'], ['poems', '诗词库'], ['idioms', '成语库'], ['fav', '我的摘抄']];
    var panel = tab === 'practice' ? practicePanelHtml() : tab === 'poems' ? poemLibHtml() : tab === 'idioms' ? idiomLibHtml() : tab === 'fav' ? favHtml() : scenePanelHtml();
    return '<div class="idn-page pt-page">'
      + '<section class="idn-hero pt-hero"><div class="idn-hero-main">'
      +   '<div class="idn-kicker">' + ICO('star') + 'POETRY &amp; IDIOM AI · 古诗词 · 成语</div>'
      +   '<h1>什么场景用什么诗，什么心情用什么成语</h1>'
      +   '<p>内置 ' + POEMS.length + ' 首中小学必背与经典名篇、' + IDIOMS.length + ' 条朗朗上口的成语，覆盖 ' + SCENES.length + ' 类常用场景。用大白话说出你的场景或心情，AI 帮你挑诗句、配成语，给出白话译文、适用场景，以及课堂开场、学生评语、作文开头结尾、升旗发言、家长会、毕业寄语的现成用法。</p>'
      +   '<div class="idn-hero-acts">'
      +     '<button type="button" class="btn primary" data-act="pt-guide">' + ICO('help') + '使用说明</button>'
      +     '<button type="button" class="btn ghost" data-act="pt-rand">随机来一句</button>'
      +     '<button type="button" class="btn ghost" data-act="route" data-route="subjecttools">学科工具（全学科 AI）</button>'
      +     '<button type="button" class="btn ghost" data-act="route" data-route="toolbox">教学百宝箱 · 飞花令</button>'
      +   '</div>'
      + '</div><div class="idn-hero-side gov-side">'
      +   '<div class="gov-side-n"><b>' + POEMS.length + '</b><span>诗词名篇</span></div>'
      +   '<div class="gov-side-n"><b>' + IDIOMS.length + '</b><span>成语词库</span></div>'
      +   '<div class="gov-side-n"><b>' + SCENES.length + '</b><span>常用场景</span></div>'
      + '</div></section>'
      + '<div class="pt-guide-strip">' + ICO('bulb')
      +   '<div><b>四步用起来</b><span>① 选场景或直接说白话 → ② 看推荐诗句 / 成语与白话解读 → ③ 在「课堂实战」对飞花令、做填空、接成语、生成成品文案 → ④ 一键复制、朗读或发到本页讨论区回帖交流</span></div>'
      +   '<button type="button" class="btn sm ghost" data-act="pt-guide">使用说明</button>'
      + '</div>'
      + aiCardHtml()
      + '<div class="pt-tabs" role="tablist" aria-label="古诗词成语">' + tabs.map(function(t){
          return '<button type="button" role="tab" aria-selected="' + (tab === t[0]) + '" class="pt-tab' + (tab === t[0] ? ' on' : '') + '" data-act="pt-tab" data-k="' + t[0] + '">' + t[1] + '</button>';
        }).join('') + '</div>'
      + '<div class="pt-panel" role="tabpanel">' + panel + '</div>'
      + '<div class="card gov-note">' + ICO('bulb') + '<div><b>使用小贴士</b><span>诗句与成语推荐由本机规则引擎完成，断网也能用；复制后可贴进课堂板书、评语、作文素材或本页下方讨论区。想和人聊聊怎么用，直接在本页讨论区发帖即可（登录后可发帖回帖）。</span></div></div>'
      + '</div>';
  };

  /* ---------------- 10. 动作 ---------------- */
  function readVal(id){ var el = document.getElementById(id); return el ? el.value : ''; }
  function runQuery(text){
    var t = String(text || '').trim();
    if(!t){ toast2('先写一句大白话，例如：形容学生这学期进步很大'); return; }
    ST.q = t;
    ST.res = recommend(t, ST.mode);
    ST.style = '';
    ST.recent = [t].concat((ST.recent || []).filter(function(x){ return x !== t; })).slice(0, 8);
    App.render();
  }
  Actions['pt-tab'] = function(ds){ ST.tab = ds.k || 'scene'; ST.limit = 18; App.render(); };
  Actions['pt-mode'] = function(ds){
    var v = readVal('pt-ai-in'); if(v) ST.q = v;
    ST.mode = ds.k || 'both';
    if(ST.res && ST.res.q) ST.res = recommend(ST.res.q, ST.mode);
    App.render();
  };
  Actions['pt-scene'] = function(ds){ ST.scene = ds.k || '春天'; App.render(); };
  Actions['pt-ex'] = function(ds){ runQuery(ds.v || ''); };
  Actions['pt-run'] = function(){ runQuery(readVal('pt-ai-in')); };
  Actions['pt-clear'] = function(){ ST.q = ''; ST.res = null; ST.style = ''; App.render(); };
  Actions['pt-rand'] = function(){
    var sc = SCENES[Math.floor(Math.random() * SCENES.length)];
    var pi = scenePoems(sc.k, 3), ii = sceneIdioms(sc.k, 4);
    if(!pi.length) pi = [Math.floor(Math.random() * POEMS.length)];
    ST.tab = 'scene'; ST.scene = sc.k;
    ST.q = '随机推荐：' + sc.k;
    ST.res = { q: ST.q, intent: { label: '随机 · ' + sc.k, tip: sc.tip }, scenes: [sc.k], poems: pi, idioms: ii, style: '通用引用' };
    ST.style = '';
    App.render();
  };
  Actions['pt-style'] = function(ds){ ST.style = ds.s || '通用引用'; App.render(); };
  Actions['pt-copy-line'] = function(ds){
    var p = POEMS[parseInt(ds.i, 10)]; if(!p) return;
    copyText(p.q); toast2('已复制名句：' + p.q);
  };
  Actions['pt-copy-poem'] = function(ds){
    var p = POEMS[parseInt(ds.i, 10)]; if(!p) return;
    copyText(p.q + '——' + p.a + '《' + p.t + '》\n' + p.tr); toast2('已复制（含出处与白话）');
  };
  Actions['pt-copy-idiom'] = function(ds){
    var d = IDIOMS[parseInt(ds.i, 10)]; if(!d) return;
    copyText(d.w + '（' + d.py + '）：' + d.def + '。例句：' + d.ex); toast2('已复制成语：' + d.w);
  };
  Actions['pt-copy-apply'] = function(){
    var el = document.getElementById('pt-apply-txt');
    if(el){ copyText(el.textContent || ''); toast2('已复制应用示例'); }
  };
  Actions['pt-copy-apply-i'] = function(){
    var el = document.getElementById('pt-apply-i-txt');
    if(el){ copyText(el.textContent || ''); toast2('已复制成语示例'); }
  };
  Actions['pt-say-poem'] = function(ds){
    var p = POEMS[parseInt(ds.i, 10)]; if(!p) return;
    if(speakZh(p.full || p.q)) toast2('正在朗读：' + p.t);
  };
  Actions['pt-say-idiom'] = function(ds){
    var d = IDIOMS[parseInt(ds.i, 10)]; if(!d) return;
    if(speakZh(d.w + '。' + d.def)) toast2('正在朗读：' + d.w);
  };
  Actions['pt-say-apply'] = function(){
    var el = document.getElementById('pt-apply-txt');
    if(el && speakZh(el.textContent || '')) toast2('正在朗读应用示例');
  };
  function toggleFav(arr, key){
    var i = arr.indexOf(key);
    if(i >= 0){ arr.splice(i, 1); return false; }
    arr.push(key); return true;
  }
  Actions['pt-fav-poem'] = function(ds){
    var t = ds.t || ''; if(!t) return;
    var on = toggleFav(ST.fav.p, t); saveFav();
    toast2(on ? '已收藏诗句：' + t : '已取消收藏');
    App.render();
  };
  Actions['pt-fav-idiom'] = function(ds){
    var w = ds.w || ''; if(!w) return;
    var on = toggleFav(ST.fav.i, w); saveFav();
    toast2(on ? '已收藏成语：' + w : '已取消收藏');
    App.render();
  };
  Actions['pt-fav-copy'] = function(){
    var box = document.querySelector('.pt-fav-all');
    if(box){ copyText(box.textContent || ''); toast2('已复制全部摘抄'); }
  };
  Actions['pt-fav-clear'] = function(){
    ST.fav = { p: [], i: [] }; saveFav(); toast2('已清空摘抄'); App.render();
  };
  Actions['pt-search-poem'] = function(){ ST.qp = readVal('pt-qp'); ST.limit = 18; App.render(); };
  Actions['pt-search-idiom'] = function(){ ST.qi = readVal('pt-qi'); ST.limit = 18; App.render(); };
  Actions['pt-stage'] = function(ds){ ST.stage = ds.k || ''; ST.limit = 18; App.render(); };
  Actions['pt-more'] = function(){ ST.limit = (ST.limit || 18) + 18; App.render(); };

  /* 成语接龙（小工具，放在「成语库」下方） */
  Actions['pt-chain-run'] = function(){
    var w = String(readVal('pt-chain-in') || '').trim();
    if(!w){ toast2('先输入一个成语，例如：一鼓作气'); return; }
    if(!IDIOM_BY_W[w]){ toast2('词库里没有「' + w + '」，换一个常用成语试试'); return; }
    ST.chain = [w]; ST.chainMsg = '开局：' + w;
    App.render();
  };
  Actions['pt-chain-ai'] = function(){
    var cur = ST.chain.length ? ST.chain[ST.chain.length - 1] : String(readVal('pt-chain-in') || '').trim();
    if(!cur){ toast2('先输入一个成语开局'); return; }
    var nxt = idiomChainNext(cur);
    if(!nxt){ ST.chainMsg = 'AI 接不上了！「' + cur + '」的末字在词库里找不到可接的成语，换一个开局试试。'; App.render(); return; }
    if(ST.chain.indexOf(nxt.w) >= 0){ ST.chainMsg = '接龙回到了「' + nxt.w + '」，本局结束，共接 ' + ST.chain.length + ' 个成语。'; App.render(); return; }
    ST.chain.push(nxt.w); ST.chainMsg = 'AI 接：' + nxt.w + '（' + nxt.def + '）';
    App.render();
  };
  Actions['pt-chain-reset'] = function(){ ST.chain = []; ST.chainMsg = ''; ST.chainIn = ''; App.render(); };

  /* ---------------- 10b. 一键发到本页讨论区（v28） ---------------- */
  function qSuffix(){ return ST.q ? ' · ' + String(ST.q).replace(/\s+/g, ' ').slice(0, 26) : ''; }
  Actions['pt-post'] = function(){
    if(!ST.res) return toast2('请先点「AI 推荐」生成结果');
    var r = ST.res;
    var title = '【古诗词 · 成语】' + r.intent.label + qSuffix();
    publishPoetry(title, resultPostBody(), ['古诗词 · 成语', r.scenes[0] || '通用']).then(function(x){
      if(x && x.ok) toast2('推荐结果已发到本页讨论区，可去回帖');
    });
  };
  Actions['pt-post-scene'] = function(){
    var k = ST.scene || '春天';
    var title = '【古诗词 · 成语】场景速查 · ' + k + qSuffix();
    publishPoetry(title, scenePostBody(), ['古诗词 · 成语', k]).then(function(x){
      if(x && x.ok) toast2('场景内容已发到本页讨论区');
    });
  };
  Actions['pt-post-fav'] = function(){
    if(!ST.fav.p.length && !ST.fav.i.length) return toast2('还没有收藏，先点几张卡片的「☆ 收藏」吧');
    publishPoetry('【古诗词 · 成语】我的摘抄' + qSuffix(), favPostBody(), ['古诗词 · 成语', '摘抄']).then(function(x){
      if(x && x.ok) toast2('摘抄已发到本页讨论区');
    });
  };

  /* ---------------- 10c. 课堂实战：飞花令 / 填空 / 接龙 / 成品文案 ---------------- */
  function ffLookup(line, ch){
    var clean = normLine(line);
    if(!clean) return null;
    var pool = [];
    POEMS.forEach(function(p){
      p.lines.forEach(function(l){ if(l.indexOf(ch) >= 0) pool.push({ line: l, src: p.a + '《' + p.t + '》' }); });
    });
    FAMOUS_LINES.forEach(function(x){ if(x[0].indexOf(ch) >= 0) pool.push({ line: x[0], src: x[1] }); });
    for(var i = 0; i < pool.length; i++) if(normLine(pool[i].line) === clean) return pool[i];
    for(var j = 0; j < pool.length; j++){
      var cl = normLine(pool[j].line);
      if(clean.length >= 4 && cl.indexOf(clean) >= 0) return pool[j];
    }
    for(var k = 0; k < pool.length; k++){
      var cl2 = normLine(pool[k].line);
      if(cl2.length >= 4 && clean.indexOf(cl2) >= 0) return pool[k];
    }
    return null;
  }
  Actions['pt-ff-char'] = function(ds){
    var P = ST.prac, c = ds.k || '春';
    P.ffChar = c; P.ffIn = ''; P.ffScore = 0; P.ffHits = [];
    P.ffMsg = '本轮指定「' + c + '」字，对出含这个字的诗句即可得分（+10 分/句）。';
    App.render();
  };
  Actions['pt-ff-check'] = function(){
    var P = ST.prac, ch = P.ffChar, raw = String(readVal('pt-ff-in') || '').trim();
    P.ffIn = raw;
    if(!raw) return toast2('先写一句含「' + ch + '」的诗句');
    if(raw.indexOf(ch) < 0){ P.ffMsg = '这句里没有「' + ch + '」字，请对一句含「' + ch + '」的诗句。'; App.render(); return; }
    var clean = normLine(raw);
    if(P.ffHits.some(function(h){ return h.clean === clean; })){
      P.ffMsg = '这句已经对过啦，换一句新的含「' + ch + '」诗句。'; App.render(); return;
    }
    var hit = ffLookup(raw, ch);
    if(!hit){
      P.ffMsg = '「' + raw + '」暂未在内置 ' + POEMS.length + ' 首诗库与常见名句中校验通过，请核对字词或换一句经典名句。';
      App.render(); return;
    }
    if(P.ffHits.some(function(h){ return h.line === hit.line; })){
      P.ffMsg = '这句「' + hit.line + '」本轮已经对过啦，换一句新的。'; App.render(); return;
    }
    P.ffHits.push({ line: hit.line, src: hit.src, clean: normLine(hit.line), pts: 10 });
    P.ffScore += 10;
    P.ffMsg = '✓ 命中诗库 / 名句：' + hit.line + ' —— ' + hit.src + '（+10 分，当前 ' + P.ffScore + ' 分）';
    P.ffIn = '';
    App.render();
  };
  Actions['pt-ff-reset'] = function(){
    var P = ST.prac;
    P.ffIn = ''; P.ffScore = 0; P.ffHits = [];
    P.ffMsg = '本轮已重来，继续对含「' + P.ffChar + '」的诗句吧。';
    App.render();
  };
  Actions['pt-ff-post'] = function(){
    var P = ST.prac;
    var body = '课堂实战 · 飞花令「' + P.ffChar + '」\n当前得分：' + P.ffScore + ' 分，共对出 ' + P.ffHits.length + ' 句。'
      + (P.ffHits.length ? '\n\n【对出的诗句】\n' + P.ffHits.map(function(h, i){ return (i + 1) + '. ' + h.line + ' —— ' + h.src + '（+10 分）'; }).join('\n')
        : '\n\n还没对出诗句，欢迎回帖接第一句！')
      + '\n\n—— 由「古诗词 · 成语」课堂实战本地即时判分，欢迎回帖继续飞花令。';
    publishPoetry('【古诗词 · 成语 · 课堂实战】飞花令「' + P.ffChar + '」' + qSuffix(), body, ['古诗词 · 成语', '课堂实战', '飞花令']).then(function(x){
      if(x && x.ok) toast2('飞花令成绩已发到本页讨论区');
    });
  };

  function buildQuiz(){
    var pool = POEMS.filter(function(p){ return p.star.length && p.lines.length >= 2; });
    var qs = [], used = {}, guard = 0;
    while(qs.length < 10 && guard < 600){
      guard++;
      var p = pool[Math.floor(Math.random() * pool.length)];
      if(!p || used[p.t]) continue;
      var si = p.star[Math.floor(Math.random() * p.star.length)];
      var dir, prompt, answer;
      if(si > 0){ dir = '补写下句'; prompt = p.lines[si - 1]; answer = p.lines[si]; }
      else if(si + 1 < p.lines.length){ dir = '补写上句'; prompt = p.lines[si + 1]; answer = p.lines[si]; }
      else continue;
      qs.push({ t: p.t, dir: dir, prompt: prompt, answer: answer, src: p.a + '《' + p.t + '》', stage: p.s, tr: p.tr });
      used[p.t] = 1;
    }
    return { qs: qs, idx: 0, score: 0, records: {} };
  }
  Actions['pt-qz-start'] = function(){
    ST.prac.quiz = buildQuiz(); ST.prac.quizIn = ''; ST.prac.quizMsg = '';
    App.render();
  };
  Actions['pt-qz-check'] = function(){
    var P = ST.prac, q = P.quiz;
    if(!q || q.idx >= q.qs.length) return;
    var cur = q.qs[q.idx], raw = String(readVal('pt-qz-in') || '').trim();
    if(!raw){ P.quizMsg = '先写出' + cur.dir.replace('补写', '') + '再提交。'; App.render(); return; }
    var given = normLine(raw), answer = normLine(cur.answer);
    var ok = given === answer || (given.length >= 4 && answer.indexOf(given) >= 0);
    q.records[q.idx] = { given: raw, ok: ok };
    if(ok) q.score++;
    P.quizMsg = ''; P.quizIn = '';
    App.render();
    toast2(ok ? '答对了！+10 分' : '答错了，已显示正确答案与出处');
  };
  Actions['pt-qz-next'] = function(){
    var q = ST.prac.quiz;
    if(!q) return;
    q.idx++;
    ST.prac.quizIn = ''; ST.prac.quizMsg = '';
    App.render();
  };
  Actions['pt-qz-post'] = function(){
    var q = ST.prac.quiz;
    if(!q) return toast2('先开始小测');
    var lines = q.qs.map(function(x, i){
      var rec = q.records[i] || {};
      return (i + 1) + '. 上句：' + x.prompt + ' ｜ ' + x.dir + '：' + x.answer
        + '（' + (rec.ok ? '✓ 答对' : (rec.given ? '✗ 答作「' + rec.given + '」' : '未作答')) + '，' + x.src + '）';
    }).join('\n');
    var body = '课堂实战 · 诗句填空小测\n得分：' + (q.score * 10) + ' 分（答对 ' + q.score + ' / ' + q.qs.length + ' 题）'
      + '\n\n【题目与答案】\n' + lines
      + '\n\n—— 由「古诗词 · 成语」课堂实战本地即时判分，欢迎回帖挑战。';
    publishPoetry('【古诗词 · 成语 · 课堂实战】填空小测 ' + q.score + '/' + q.qs.length + qSuffix(), body, ['古诗词 · 成语', '课堂实战', '填空小测']).then(function(x){
      if(x && x.ok) toast2('小测成绩已发到本页讨论区');
    });
  };

  function startChainGame(){
    var cands = IDIOMS.filter(function(d){
      return IDIOMS.filter(function(x){ return x.w.charAt(0) === d.w.charAt(d.w.length - 1) && x.w !== d.w; }).length >= 2;
    });
    var pool = cands.length ? cands : IDIOMS;
    var start = pool[Math.floor(Math.random() * pool.length)].w;
    var used = {}; used[start] = 1;
    ST.prac.chain = {
      list: [start], score: 0, used: used,
      msg: '开局成语：' + start + '（' + IDIOM_BY_W[start].def + '）。请接以「' + start.charAt(start.length - 1) + '」开头的成语。'
    };
    ST.prac.chainIn = ''; ST.prac.chainHint = '';
  }
  function chainCandidates(){
    var P = ST.prac, ch = P.chain;
    if(!ch) return [];
    var last = ch.list[ch.list.length - 1], target = last.charAt(last.length - 1);
    return IDIOMS.filter(function(d){ return d.w.charAt(0) === target && !ch.used[d.w]; });
  }
  Actions['pt-pc-start'] = function(){ startChainGame(); App.render(); };
  Actions['pt-pc-check'] = function(){
    var P = ST.prac, ch = P.chain;
    if(!ch) return startChainGame();
    var w = String(readVal('pt-pc-in') || '').trim();
    P.chainIn = w;
    if(!w) return toast2('先输入一个成语');
    var last = ch.list[ch.list.length - 1], target = last.charAt(last.length - 1);
    var d = IDIOM_BY_W[w];
    if(!d){ ch.msg = '「' + w + '」不在内置 ' + IDIOMS.length + ' 条成语库中，换一条常用成语试试。'; App.render(); return; }
    if(w.charAt(0) !== target){ ch.msg = '接龙要以「' + target + '」开头，「' + w + '」接不上哦。'; App.render(); return; }
    if(ch.used[w]){ ch.msg = '「' + w + '」已经用过了，换一条新的。'; App.render(); return; }
    ch.used[w] = 1; ch.list.push(w); ch.score += 10;
    ch.msg = '✓ 接上了！' + w + '（' + d.py + '）：' + d.def + '（+10 分，当前 ' + ch.score + ' 分）';
    P.chainIn = ''; P.chainHint = '';
    App.render();
  };
  Actions['pt-pc-hint'] = function(){
    var P = ST.prac;
    if(!P.chain) return startChainGame();
    var c = chainCandidates();
    if(!c.length){ P.chain.msg = '这一条没有可接的成语了，点「换一题」重新开局。'; App.render(); return; }
    var d = c[Math.floor(Math.random() * c.length)];
    P.chainHint = '可接：' + d.w.slice(0, 2) + '…（' + d.py + '，' + d.def + '）';
    App.render();
  };
  Actions['pt-pc-ai'] = function(){
    var P = ST.prac;
    if(!P.chain) return startChainGame();
    var c = chainCandidates();
    if(!c.length){ P.chain.msg = 'AI 也接不上了，点「换一题」吧。'; App.render(); return; }
    var d = c[Math.floor(Math.random() * c.length)];
    P.chain.used[d.w] = 1; P.chain.list.push(d.w); P.chainHint = '';
    P.chain.msg = 'AI 示范：' + d.w + '（' + d.py + '）：' + d.def + '（示范不计分，轮到你接「' + d.w.charAt(d.w.length - 1) + '」）';
    App.render();
  };
  Actions['pt-pc-reset'] = function(){ startChainGame(); App.render(); };
  Actions['pt-pc-post'] = function(){
    var ch = ST.prac.chain;
    if(!ch) return toast2('先点「随机开局」');
    var body = '课堂实战 · 成语接龙\n当前得分：' + ch.score + ' 分，共接 ' + (ch.list.length - 1) + ' 条'
      + '\n\n【接龙记录】\n' + ch.list.map(function(w, i){
          var d = IDIOM_BY_W[w];
          return (i + 1) + '. ' + w + (d ? '（' + d.py + '）：' + d.def : '');
        }).join('\n')
      + '\n\n—— 由「古诗词 · 成语」课堂实战本地即时判分，欢迎回帖继续接龙。';
    publishPoetry('【古诗词 · 成语 · 课堂实战】成语接龙 ' + ch.score + ' 分' + qSuffix(), body, ['古诗词 · 成语', '课堂实战', '成语接龙']).then(function(x){
      if(x && x.ok) toast2('接龙成绩已发到本页讨论区');
    });
  };

  function makeDoc(use, scene){
    var sc = SCENE_BY_K[scene] || SCENES[0];
    var pi = scenePoems(scene, 6).filter(function(i){ return !NEG_IDIOMS[POEMS[i].t]; });
    var ii = sceneIdioms(scene, 8).filter(function(i){ return !NEG_IDIOMS[IDIOMS[i].w]; });
    var p = POEMS[pi[0] || 0], d = IDIOMS[ii[0] || 0], d2 = IDIOMS[ii[1] || ii[0] || 0];
    if(!p || !d) return '';
    var style = use === '作文开头结尾' ? '作文开头' : (DOC_USES.indexOf(use) >= 0 ? use : '通用引用');
    var main = applyText(p, style);
    var idiom1 = idiomApply(d, style);
    var idiom2 = d2 && d2.w !== d.w ? '再送一个贴合场景的成语——「' + d2.w + '（' + d2.py + '）」：' + d2.def + '。例句：' + d2.ex : '';
    return '【' + use + ' · ' + sc.k + '】\n\n' + main
      + '\n\n' + idiom1 + (idiom2 ? '\n\n' + idiom2 : '')
      + '\n\n（适用场景：' + sc.d + '。' + sc.tip + ' 诗句与成语均出自本站「古诗词 · 成语」本地知识库，正式使用前请结合班级实际微调。）';
  }
  Actions['pt-doc-gen'] = function(){
    var P = ST.prac;
    P.docUse = readVal('pt-doc-use') || P.docUse || '课堂开场';
    P.docScene = readVal('pt-doc-scene') || P.docScene || '励志';
    P.docText = makeDoc(P.docUse, P.docScene);
    App.render();
    toast2('成品文案已生成，可复制或发到本页讨论区');
  };
  Actions['pt-doc-copy'] = function(){
    var P = ST.prac;
    if(!P.docText) return toast2('请先点「生成成品文案」');
    copyText(P.docText);
  };
  Actions['pt-doc-post'] = function(){
    var P = ST.prac;
    if(!P.docText) P.docText = makeDoc(P.docUse, P.docScene);
    if(!P.docText) return toast2('生成失败，请重试');
    var title = '【古诗词 · 成语 · 成品文案】' + P.docUse + ' · ' + P.docScene + qSuffix();
    var body = P.docText + '\n\n—— 由「古诗词 · 成语」一键成品文案生成，欢迎回帖分享使用心得。';
    publishPoetry(title, body, ['古诗词 · 成语', '成品文案', P.docScene]).then(function(x){
      if(x && x.ok) toast2('成品文案已发到本页讨论区');
    });
  };

  /* 使用说明弹窗 */
  Actions['pt-guide'] = function(){
    var top = SCENES.slice(0, 12).map(function(s){
      var p = POEMS[scenePoems(s.k, 1)[0]];
      return '<tr><td><b>' + esc2(s.k) + '</b></td><td>' + esc2(s.d) + '</td><td>' + (p ? esc2(p.q) + '<small>（' + esc2(p.a) + '《' + esc2(p.t) + '》）</small>' : '—') + '</td></tr>';
    }).join('');
    var h = '<div class="modal-head"><h3>' + ICO('bulb') + ' 古诗词 · 成语 AI 使用说明</h3><button class="x" data-act="close-modal" aria-label="关闭">×</button></div>'
      + '<div class="pt-guide">'
      + '<h4>一、这页是做什么的</h4>'
      + '<p>把「什么场景用什么诗、什么心情用什么成语」做成随手可查的工具：内置 ' + POEMS.length + ' 首中小学必背与经典名篇、' + IDIOMS.length + ' 条常用成语、' + SCENES.length + ' 类场景。所有推荐在本机完成，断网也能用，不采集学生信息。</p>'
      + '<h4>二、三步用起来</h4>'
      + '<ol>'
      + '<li><b>说白话</b>：在「白话 → 诗句 / 成语 AI」输入框里写下你的场景或用途，如「形容学生这学期进步很大」「描写秋天的校园」「送给毕业班的一句话」；也可以直接点下面的示例标签。</li>'
      + '<li><b>看推荐</b>：上方显示「AI 理解」（它把你的话归到哪个主题、命中了哪些场景），下面给出最贴切的诗句（名句、出处、白话、怎么用）和朗朗上口的成语（拼音、释义、例句、近反义、易错）。</li>'
      + '<li><b>直接用</b>：在「应用示例」里切换评语 / 作文开头 / 课堂开场 / 升旗发言 / 毕业寄语，点「复制」就能贴进评语、教案、课件或发言稿；点「朗读」可听普通话示范。</li>'
      + '</ol>'
      + '<h4>三、课堂实战与另外三种查法</h4>'
      + '<ul>'
      + '<li><b>课堂实战</b>：飞花令对答（校验诗库与常见名句即时判分）、10 题诗句填空小测、成语接龙实战、一键成品文案，全部可在课堂在线操作并一键发到讨论区。</li>'
      + '<li><b>场景速查</b>：点「春天 / 送别 / 思乡 / 爱国 / 励志 / 评语 / 升旗 / 毕业」等 ' + SCENES.length + ' 个场景标签，直接看这个场景的诗句与成语，并可一键发帖。</li>'
      + '<li><b>诗词库 / 成语库</b>：支持按题目、作者、诗句、白话、场景搜索，可按小学 / 初中筛选。</li>'
      + '<li><b>我的摘抄</b>：在卡片上点「☆ 收藏」，喜欢的诗句与成语会保存在本机浏览器，可一键复制全部或发帖分享。</li>'
      + '</ul>'
      + '<h4>四、常用场景速查表（节选）</h4>'
      + '<table class="pt-guide-tb"><thead><tr><th>场景</th><th>什么时候用</th><th>示例诗句</th></tr></thead><tbody>' + top + '</tbody></table>'
      + '<h4>五、常见问题</h4>'
      + '<ul>'
      + '<li><b>为什么推荐的不是我想要的？</b>把白话写得更具体（加上「学生 / 评语 / 作文开头 / 升旗 / 中秋」等词），或改用「场景速查」直接点场景。</li>'
      + '<li><b>能发帖讨论吗？</b>可以。推荐结果、场景速查、我的摘抄与每项课堂实战都有「发到本页讨论区」按钮，登录后一键成帖；页面最下方就是本页讨论区，可直接回帖；未登录会提示登录引导。</li>'
      + '<li><b>手机能用吗？</b>能。页面在手机端自动改为单列排版，按钮与卡片都适配触屏。</li>'
      + '</ul>'
      + '<p class="pt-guide-tip">' + ICO('bulb') + ' 提示：诗句译文为教学大意，正式引用请以教材原文为准；成语易错提示已标在卡片上，评语中尽量用褒义成语。</p>'
      + '</div>';
    openModal(h, true);
  };

  /* ---------------- 11. 对外接口（供学科工具「语文 AI」复用） ---------------- */
  window.PT = {
    POEMS: POEMS, IDIOMS: IDIOMS, SCENES: SCENES,
    recommend: recommend, scenePoems: scenePoems, sceneIdioms: sceneIdioms,
    searchPoems: searchPoems, searchIdioms: searchIdioms,
    applyText: applyText, idiomApply: idiomApply, styleOf: styleOf,
    idiomChainNext: idiomChainNext, speakZh: speakZh, bigrams: bigrams,
    sceneHitsOf: sceneHitsOf, matchedRules: matchedRules, nearestScenes: nearestScenes,
    poemByTitle: function(t){ return POEM_BY_T[t]; }, idiomByWord: function(w){ return IDIOM_BY_W[w]; }
  };
})();
