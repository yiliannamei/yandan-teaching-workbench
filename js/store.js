/* ==========================================================
   store.js · 本地数据层
   所有数据保存在浏览器 localStorage（不入云、不出本机）
   ========================================================== */
const KEY_DB = 'twb.db.v1';
const KEY_AUTO = 'twb.autobackup.v1';
const DB_VERSION = 3;

/* 存储适配：某些浏览器以 file:// 打开时会禁用 localStorage，此时降级为内存存储（关闭页面即丢失） */
const LS = (() => {
  try {
    localStorage.setItem('__twb_t', '1');
    localStorage.removeItem('__twb_t');
    return localStorage;
  } catch(e) {
    const mem = {};
    window.__NO_LOCAL_STORAGE__ = true;
    return {
      getItem: k => (k in mem ? mem[k] : null),
      setItem: (k, v) => { mem[k] = String(v); },
      removeItem: k => { delete mem[k]; }
    };
  }
})();

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- 日期工具 ---------- */
const D = {
  pad: n => String(n).padStart(2, '0'),
  str(d){ return `${d.getFullYear()}-${D.pad(d.getMonth()+1)}-${D.pad(d.getDate())}`; },
  parse(s){ if(!s) return null; const p = String(s).slice(0,10).split('-').map(Number); return new Date(p[0], (p[1]||1)-1, p[2]||1); },
  today(){ const d = new Date(); d.setHours(0,0,0,0); return d; },
  ts(){ return D.str(D.today()); },
  add(s, n){ const d = D.parse(s); if(!d) return ''; d.setDate(d.getDate()+n); return D.str(d); },
  diff(a, b){ const x = D.parse(a), y = D.parse(b); if(!x||!y) return 0; return Math.round((y-x)/86400000); },
  wd(s){ const d = D.parse(s); return d ? d.getDay() : 0; },
  mon(s){ const d = D.parse(s); const w = (d.getDay()+6)%7; d.setDate(d.getDate()-w); return D.str(d); },
  cn(s){ if(!s) return ''; const d = D.parse(s); return `${d.getMonth()+1}月${d.getDate()}日 周${'日一二三四五六'[d.getDay()]}`; },
  md(s){ if(!s) return ''; const d = D.parse(s); return `${d.getMonth()+1}/${d.getDate()}`; },
  mdw(s){ if(!s) return ''; const d = D.parse(s); return `${d.getMonth()+1}/${d.getDate()} 周${'日一二三四五六'[d.getDay()]}`; },
  month(s){ const d = D.parse(s); return { y: d.getFullYear(), m: d.getMonth() }; },
  daysInMonth(y, m){ return new Date(y, m+1, 0).getDate(); },
  ago(s){ // 过去时间点 → 「N天前」
    if(!s) return '';
    const n = -D.diff(D.ts(), s);
    if(n === 0) return '今天';
    if(n > 0) return `${n}天前`;
    return `${-n}天后`;
  },
  rel(s){ // 相对今天的口语描述
    if(!s) return '';
    const n = D.diff(D.ts(), s);
    if(n === 0) return '今天';
    if(n === 1) return '明天';
    if(n === 2) return '后天';
    if(n === -1) return '昨天';
    if(n < 0) return `逾期${-n}天`;
    return `${n}天后`;
  }
};

/* ==========================================================
   学段与评价口径
   依据：义务教育科学课程标准（2022 年版）以核心素养为评价维度；
   小学一、二年级不进行纸笔考试，以过程性评价、等级呈现为主。
   ========================================================== */
const CN_NUM = { '一':1, '二':2, '三':3, '四':4, '五':5, '六':6 };
function gradeOf(cls){
  const m = String(cls || '').match(/^\s*([一二三四五六])/);
  return m ? CN_NUM[m[1]] : 0;
}
function gradeName(cls){
  const m = String(cls || '').match(/^\s*([一二三四五六])/);
  return m ? m[1] + '年级' : '未分年级';
}
/* 一二年级：等级制 + 过程性记录；三年级：分数 + 等级 */
function isLevelGrade(cls){ const g = gradeOf(cls); return g > 0 && g <= 2; }
function evalModeOf(cls){ return isLevelGrade(cls) ? 'level' : 'score'; }

const LEVELS = ['优秀', '良好', '合格', '待努力'];
const LEVEL_TONE = { '优秀': 'g', '良好': 'p', '合格': '', '待努力': 'd' };
const STAR_NAME = { 4: '优秀', 3: '良好', 2: '合格', 1: '待努力' };
function starName(n){ return STAR_NAME[Math.max(1, Math.min(4, Math.round(n || 0)))] || '合格'; }
function levelTone(l){ return LEVEL_TONE[l] || ''; }

/* 科学核心素养四维（2022 版课标） */
const DIMS = [
  { k: 'a', t: '科学观念', d: '形成物质、能量、生命、地球宇宙等基本认识' },
  { k: 'b', t: '科学思维', d: '比较分类、推理论证、模型建构' },
  { k: 'c', t: '探究实践', d: '提出问题、设计操作、记录证据、表达交流' },
  { k: 'd', t: '态度责任', d: '好奇心与探究兴趣、合作、实事求是、爱护环境' }
];

/* ---------- 默认设置 ---------- */
function defaultSettings(){
  return {
    teacher: '宁老师',
    subject: '科学',
    school: '燕丹学校',
    term: '2026—2027 学年第一学期',
    role: '科学教师（科任）',
    grades: '一、二、三年级',
    mainGrades: '一、二年级',
    classes: ['一(1)班', '一(2)班', '二(1)班', '二(2)班', '三(1)班'],
    periods: [
      '08:00-08:40','08:50-09:30','09:50-10:30','10:40-11:20',
      '13:30-14:10','14:20-15:00','15:20-16:00','16:10-16:50'
    ],
    backupDays: 7,
    lastBackup: '',
    seeded: true
  };
}

/* ---------- 工具 ---------- */
const CN_NAMES = [
  '林一诺','陈思远','周语桐','吴亦航','郑可儿','王梓萱','李承泽','黄诗涵','徐子墨','孙嘉禾',
  '马予安','何雨桐','高牧之','杨知微','赵亦可','唐果果','邓宇航','范书瑶','曹清和','许诺言',
  '姜文博','沈知夏','方与之','谢雨辰','郝思齐','孔令仪','崔行知','侯若谷','钟羽白','谭星野',
  '苏念安','龚书阳','金可心','贺清川','席若初','万思齐','卓亦然','滕予宁','曲知远','柴雨青',
  '苗一鸣','章向北','云舒然','管路遥','裴小满','魏晨曦','柳知行','邵清和'
];

/* 各学科共享资源（跨学科示例，用于演示「一个库装全校」）
   带 files 的三条会在首次运行时由 seedDemoFiles() 生成真实可打开的文件 */
function seedShareData(t){
  const plat = 'https://basic.smartedu.cn/';
  return [
    { id: 'sh1', subject: '科学', grade: '二年级', type: '课件',
      title: '《磁铁的两极》课件 + 实验记录单',
      desc: '三个递进实验：相吸相斥 → 隔物吸引 → 磁力大小比较；记录单只留两格，逼学生写证据。',
      files: [{ id: 'demo-s1', name: '磁铁实验记录单_样例.png', size: 186000, kind: 'img', type: 'image/png' }],
      by: '宁老师', at: D.add(t, -2), tags: ['物质科学', '实验', '二年级'] },
    { id: 'sh2', subject: '语文', grade: '三年级', type: '学习单',
      title: '观察日记怎么写：三段式范文与批注',
      desc: '看到的 / 想到的 / 还想知道的，三段各一句；附两篇学生原稿和我的批注，可直接投影讲评。',
      files: [{ id: 'demo-s2', name: '观察日记范文与批注_样例.png', size: 210000, kind: 'img', type: 'image/png' }],
      by: '陈老师', at: D.add(t, -4), tags: ['习作', '跨学科'] },
    { id: 'sh3', subject: '劳动', grade: '三年级', type: '观察记录',
      title: '芽苗菜 14 天生长记录表（可直接打印）',
      desc: '每天一行：日期 / 高度 / 叶片数 / 一句话变化。最后两栏留给“异常与猜测”。',
      files: [{ id: 'demo-s3', name: '芽苗菜生长记录表.csv', size: 1200, kind: 'sheet', type: 'text/csv' }],
      by: '宁老师', at: D.add(t, -6), tags: ['种植', '长期观察'] },
    { id: 'sh4', subject: '数学', grade: '一年级', type: '模板',
      title: '回形针尺子打印版（解决不会读刻度）',
      desc: 'A4 打印后剪开，每个刻度对齐一颗回形针；先量“几个回形针”，再过渡到厘米。',
      link: plat, files: [], by: '马老师', at: D.add(t, -8), tags: ['测量', '量感'] },
    { id: 'sh5', subject: '英语', grade: '三年级', type: '课件',
      title: 'Unit 3 Body parts：TPR 课堂活动卡',
      desc: '12 张指令卡，配动作图解；每张背面写一句可延伸的追问，避免只做游戏不开口。',
      link: plat, files: [], by: '李老师', at: D.add(t, -9), tags: ['口语', '活动'] },
    { id: 'sh6', subject: '艺术（音乐·美术）', grade: '二年级', type: '图片',
      title: '叶子拓印与拼贴范例 8 张',
      desc: '同一片叶子的三种表现：单色拓印、多色叠印、拼贴成动物。用于打开思路，不要求照抄。',
      files: [], by: '吴老师', at: D.add(t, -10), tags: ['造型', '自然材料'] },
    { id: 'sh7', subject: '体育与健康', grade: '一年级', type: '教案',
      title: '原地拍球 4 课时递进设计',
      desc: '第 1 课时只练“按得下去、弹得起来”，不追求连续拍；每课时留 3 分钟自由玩，保护兴趣。',
      files: [], by: '王老师', at: D.add(t, -12), tags: ['球类', '低年级'] },
    { id: 'sh8', subject: '信息科技', grade: '五年级', type: '模板',
      title: '成绩统计表模板（COUNTIFS 交叉分析）',
      desc: '填完等级自动出班级 × 维度交叉表；注意中文等级后面带空格会统计不到，模板里已做下拉校验。',
      files: [], by: '张老师', at: D.add(t, -14), tags: ['数据', '表格'] },
    { id: 'sh9', subject: '艺术（音乐·美术）', grade: '二年级', type: '视频',
      title: '节奏游戏《拍手歌》课堂实录片段',
      desc: '用于教研切片：看教师如何用一次“突然停”把注意力收回来。链接可替换为校本视频。',
      link: plat, files: [], by: '周老师', at: D.add(t, -16), tags: ['节奏', '课堂管理'] },
    { id: 'sh10', subject: '道德与法治', grade: '一年级', type: '课件',
      title: '校园安全：找一找身边的“会咬人”',
      desc: '带学生拍 10 张校园里的危险点（门缝、台阶、插座），做成班级安全地图。',
      files: [], by: '何老师', at: D.add(t, -18), tags: ['安全', '项目式'] },
    { id: 'sh11', subject: '物理', grade: '八年级', type: '习题',
      title: '《光的反射》光路作图练习纸（含错例）',
      desc: '先用一面小镜子做“打靶”实验，再动笔画法线；附 6 个典型错例，讲评时直接投影。',
      files: [], by: '赵老师', at: D.add(t, -20), tags: ['初中', '光学'] },
    { id: 'sh12', subject: '生物学', grade: '七年级', type: '模板',
      title: '显微镜操作 8 步口诀卡（对开可打印）',
      desc: '取镜安放 → 对光 → 压片 → 先低后高 → 调细准焦；每步配一张手绘图，贴在实验室墙上。',
      files: [], by: '刘老师', at: D.add(t, -22), tags: ['初中', '实验技能'] }
  ];
}

function seedData(){
  const s = defaultSettings();
  const t = D.ts();
  const db = {
    meta: { version: DB_VERSION, createdAt: new Date().toISOString() },
    settings: s,
    students: [], courses: [], events: [], todos: [], assignments: [],
    notices: [], contacts: [], meetings: [], exams: [], scores: [],
    behaviors: [], resources: [], reviews: [], shares: [],
    experiments: [], literacy: [], pro: [], projects: [], reflections: [],
    posts: [], replies: [], videos: [], notes: []
  };

  /* 学生：一(1)10 一(2)10 二(1)9 二(2)9 三(1)10 —— 共 48 人 */
  const dist = [['一(1)班', 10], ['一(2)班', 10], ['二(1)班', 9], ['二(2)班', 9], ['三(1)班', 10]];
  let ni = 0, no = 1;
  dist.forEach(([cls, n]) => {
    for(let i = 0; i < n; i++){
      const name = CN_NAMES[ni++] || ('学生' + no);
      db.students.push({
        id: 'stu' + no,
        name, no: String(2027 - gradeOf(cls)) + String(no).padStart(2, '0'),
        gender: i % 2 === 0 ? '女' : '男',
        classId: cls,
        parent: ['妈妈', '爸爸', '外婆'][i % 3],
        phone: '138' + String(10000000 + no * 137).slice(0, 8),
        note: i === 3 ? '对动手操作兴趣浓，书面表达偏弱' : (i === 6 ? '观察记录细致，表达需鼓励' : '')
      });
      no++;
    }
  });
  const byCls = {};
  dist.forEach(([cls]) => { byCls[cls] = db.students.filter(x => x.classId === cls); });

  /* 周课表：5 个班各 2 节 + 科学社团 + 科学阅读 = 12 节 */
  const plan = [
    [1,1,'一(1)班'],[4,3,'一(1)班'],
    [2,2,'一(2)班'],[5,1,'一(2)班'],
    [1,4,'二(1)班'],[3,2,'二(1)班'],
    [2,5,'二(2)班'],[4,6,'二(2)班'],
    [3,4,'三(1)班'],[5,3,'三(1)班']
  ];
  plan.forEach(([day, period, cls], i) => {
    db.courses.push({ id: 'c' + i, day, period, classId: cls, subject: '科学', room: '科学实验室' });
  });
  db.courses.push({ id: 'c90', day: 3, period: 7, classId: '科学社团', subject: '科技社团', room: '科学实验室' });
  db.courses.push({ id: 'c91', day: 4, period: 7, classId: '一(1)班', subject: '科学阅读', room: '阅览室' });

  /* 校历 / 个人日程 */
  db.events.push(
    { id: 'e1', date: D.add(t, 1), title: '科学组集体备课（第四单元）', type: 'school', place: '科学办公室', note: '带单元整体教学设计稿' },
    { id: 'e2', date: D.add(t, 3), title: '一年级家长开放日（科学课展示）', type: 'school', place: '科学实验室', note: '准备《用感官观察》器材 20 套' },
    { id: 'e3', date: D.add(t, 6), title: '校科技节布展', type: 'school', place: '综合楼一层', note: '低年级作品区' },
    { id: 'e4', date: D.add(t, -4), title: '区小学科学“新课标落地”教研', type: 'school', place: '区教师发展中心', note: '带观察记录单样本' },
    { id: 'e5', date: D.add(t, 9), title: '实验器材学期清点', type: 'personal', place: '科学实验室', note: '' }
  );

  /* 待办 */
  db.todos.push(
    { id: 't1', title: '批改三(1)班科学单元练习（三）', due: D.add(t, -1), priority: 'high', status: 'todo', cat: '教学', note: '重点看第 4 大题' },
    { id: 't2', title: '准备《用感官观察》分组器材 20 套', due: t, priority: 'high', status: 'todo', cat: '教学', note: '家长开放日要用' },
    { id: 't3', title: '整理一年级观察记录单，归档过程性评价', due: t, priority: 'high', status: 'todo', cat: '教学', note: '' },
    { id: 't4', title: '联系陈思远妈妈，反馈实验课参与情况', due: t, priority: 'mid', status: 'todo', cat: '家校', note: '' },
    { id: 't5', title: '填写本学期实验教学台账（区里检查用）', due: D.add(t, 2), priority: 'mid', status: 'todo', cat: '教学', note: '按基本目录核对' },
    { id: 't6', title: '上传本月教研听课记录', due: D.add(t, -3), priority: 'mid', status: 'done', cat: '教学', note: '' },
    { id: 't7', title: '补充实验室危化品台账与安全提示牌', due: D.add(t, 4), priority: 'low', status: 'todo', cat: '教学', note: '' }
  );

  /* 作业 / 学习任务（一二年级不布置书面家庭作业，用观察与实践任务替代） */
  db.assignments.push(
    { id: 'a1', title: '科学单元练习（三）', classId: '三(1)班', subject: '科学', assignDate: D.add(t,-3), dueDate: t, status: '批改中',
      points: '第 4 题「蒸发与沸腾的区别」错误集中；实验步骤排序需再讲一遍。', st: {} },
    { id: 'a2', title: '家庭小观察：阳台上的植物（一周记录）', classId: '一(2)班', subject: '科学', assignDate: D.add(t,-2), dueDate: D.add(t,2), status: '待提交',
      points: '', st: {} },
    { id: 'a3', title: '学习单：给材料分类', classId: '二(1)班', subject: '科学', assignDate: D.add(t,-4), dueDate: D.add(t,-1), status: '批改中',
      points: '部分学生把“光滑/粗糙”与“软/硬”混在一起，讲评时用实物对比。', st: {} },
    { id: 'a4', title: '实验报告：加快溶解的方法', classId: '三(1)班', subject: '科学', assignDate: D.add(t,-8), dueDate: D.add(t,-2), status: '已完成',
      points: '变量控制表述不规范，全班统一格式再写一次。', st: {} },
    { id: 'a5', title: '亲子小实验：让纸片动起来（静电）', classId: '一(1)班', subject: '科学', assignDate: D.add(t,-1), dueDate: D.add(t,1), status: '待提交',
      points: '', st: {} }
  );
  const fill = (ai, cls, rule) => {
    const o = {}; byCls[cls].forEach((x, i) => { o[x.id] = rule(i); });
    db.assignments[ai].st = o;
  };
  fill(0, '三(1)班', i => i < 10 ? (i < 4 ? 2 : 1) : 0);
  fill(1, '一(2)班', i => i < 3 ? 1 : 0);
  fill(2, '二(1)班', i => i < 8 ? (i < 5 ? 2 : 1) : 0);
  fill(3, '三(1)班', () => 2);
  fill(4, '一(1)班', i => i < 2 ? 1 : 0);

  /* 通知 */
  db.notices.push(
    { id: 'n1', title: '科技节作品征集（低年级组）', classId: '一(1)班', date: D.add(t,-5), channel: '微信群', content: '每人一件小制作或观察作品，下周五前交到科学实验室。鼓励用身边的废旧材料，不追求精致，重在说明“我的想法”。', important: true },
    { id: 'n2', title: '科学课材料收集：干净的塑料瓶与纸盒', classId: '二(1)班', date: D.add(t,-3), channel: '微信群', content: '下周《材料》单元需要，请协助带 1—2 个洗净的塑料瓶或纸盒，标注姓名。', important: false },
    { id: 'n3', title: '实验课安全提醒：不尝、不直接闻', classId: '一(2)班', date: D.add(t,-8), channel: '班级板报', content: '科学课上所有材料都不能放进嘴里；闻气味要用“扇闻法”。请家长在家也提一句。', important: false }
  );

  /* 家校沟通 */
  db.contacts.push(
    { id: 'k1', studentId: byCls['三(1)班'][1].id, date: D.add(t,-2), channel: '电话', person: '妈妈', topic: '实验课参与度',
      content: '分组实验时多次离开座位，已重新演示安全规范并安排其担任器材管理员。家长表示会提醒。', result: '约定每天放学问一句“今天科学课做了什么”', followUp: t, done: false },
    { id: 'k2', studentId: byCls['一(1)班'][4].id, date: D.add(t,-6), channel: '微信', person: '爸爸', topic: '观察记录完成情况',
      content: '连续两次未带观察记录单，了解到家中无人提醒。已发电子版，可打印或手写。', result: '家长认可，愿意配合', followUp: '', done: true },
    { id: 'k3', studentId: byCls['二(1)班'][0].id, date: D.add(t,-9), channel: '面谈', person: '妈妈', topic: '科学兴趣与社团',
      content: '孩子在实验课表现积极，提问有质量，建议报名校科技社团。', result: '已报名', followUp: '', done: true },
    { id: 'k4', studentId: byCls['二(2)班'][2].id, date: D.add(t,-1), channel: '家访', person: '外婆', topic: '小组合作中的情绪',
      content: '近期与同伴在分组时有摩擦，家中由外婆照看，沟通需更耐心，先肯定再提要求。', result: '下周再跟进一次', followUp: D.add(t,1), done: false }
  );

  /* 往来记录示例：家长留言 → 我回复，可多轮（演示“在线联系/回复”长什么样） */
  db.contacts[0].msgs = [
    { id: 'm1', who: 'pa', at: D.add(t,-2), text: '老师您好，孩子说这周当上了器材管理员，回家特别高兴，晚上主动收拾书包了。' },
    { id: 'm2', who: 'me', at: D.add(t,-2), text: '他整理器材很细心，天平归位时还提醒同伴轻放。这个岗位继续让他做两周，观察一下责任心能不能迁移到别的环节。' },
    { id: 'm3', who: 'pa', at: D.add(t,-1), text: '好的，我们在家也让他负责整理自己的书桌，配合老师。' }
  ];
  db.contacts[3].msgs = [
    { id: 'm4', who: 'pa', at: D.add(t,-1), text: '老师，孩子昨天回来说小组里没人愿意跟他一组，情绪不太好，是不是他哪里做得不对？' }
  ];

  /* 教研、社团与活动 */
  db.meetings.push(
    { id: 'm1', date: D.add(t,2), title: '科学组集体备课：第四单元整体设计', type: '教研', place: '科学办公室', agenda: '1. 单元大概念梳理 2. 实验开出与器材核对 3. 素养评价点分工', status: '计划' },
    { id: 'm2', date: D.add(t,9), title: '科技社团：水火箭试射', type: '社团', place: '操场东侧', agenda: '分组制作、安全距离、记录飞行距离', status: '计划' },
    { id: 'm3', date: D.add(t,-5), title: '一年级科学课家长开放日筹备', type: '活动', place: '科学实验室', agenda: '确定展示环节、器材清单、家长观察单', status: '已完成' }
  );

  /* 三年级：分数制（3 次） */
  const examDefs = [
    { id: 'x1', name: '第一单元检测', subject: '科学', date: D.add(t,-56), base: 78 },
    { id: 'x2', name: '第二单元检测', subject: '科学', date: D.add(t,-33), base: 82 },
    { id: 'x3', name: '期中质量检测', subject: '科学', date: D.add(t,-12), base: 85 }
  ];
  let sd = 20240711;
  const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; };
  const ability = {};
  byCls['三(1)班'].forEach((st, i) => { ability[st.id] = 58 + i * 2.2 + rnd() * 8; });
  examDefs.forEach(ex => {
    db.exams.push({ id: ex.id, name: ex.name, subject: ex.subject, date: ex.date, classId: '三(1)班', full: 100, mode: 'score' });
    byCls['三(1)班'].forEach(st => {
      let v = ability[st.id] + (ex.base - 78) + (rnd() * 16 - 8);
      if(st.id === 'stu3') v -= 6;
      if(st.id === 'stu1') v += 4;
      v = Math.max(35, Math.min(100, Math.round(v)));
      db.scores.push({ id: 's' + ex.id + st.id, examId: ex.id, studentId: st.id, score: v });
    });
  });

  /* 一二年级：等级制单元测评（不打分） */
  const lvDefs = [
    { id: 'y1', name: '第一单元过程性评价', classId: '一(1)班', date: D.add(t,-48) },
    { id: 'y2', name: '第二单元过程性评价', classId: '一(1)班', date: D.add(t,-16) },
    { id: 'y3', name: '第一单元过程性评价', classId: '二(1)班', date: D.add(t,-45) },
    { id: 'y4', name: '第二单元过程性评价', classId: '二(1)班', date: D.add(t,-14) }
  ];
  lvDefs.forEach(ex => {
    db.exams.push({ id: ex.id, name: ex.name, subject: '科学', date: ex.date, classId: ex.classId, full: 0, mode: 'level' });
    byCls[ex.classId].forEach((st, i) => {
      const r = rnd();
      const lv = i % 7 === 3 ? '待努力' : r > 0.62 ? '优秀' : r > 0.28 ? '良好' : '合格';
      db.scores.push({ id: 's' + ex.id + st.id, examId: ex.id, studentId: st.id, level: lv });
    });
  });

  /* 行为记录（课堂观察，含好的与需改进的） */
  const bd = [
    [0, 'good', '课堂表现', '主动提出「为什么热水冒白气而冷水不冒」的问题，带动全班讨论', ''],
    [1, 'bad', '作业', '连续两次未交观察记录单', '已单独谈话，约定补交时间'],
    [1, 'bad', '作业', '记录单仍未补交', '已电话联系家长'],
    [2, 'good', '合作', '小组实验时主动帮同伴固定漏斗', ''],
    [3, 'bad', '课堂表现', '实验课上擅自离开座位操作器材', '重新演示安全规范，安排其担任器材管理员'],
    [4, 'good', '劳动', '主动整理实验台，清洗烧杯', ''],
    [5, 'bad', '纪律', '排队进实验室时推挤', '与家长沟通，本周由小组长提醒'],
    [0, 'good', '课堂表现', '能用自己的话说出蒸发与沸腾的两点区别', ''],
    [6, 'good', '作业', '观察记录连续一周按时完成且记录细致', ''],
    [3, 'bad', '课堂表现', '小组讨论时打断同伴发言', '安排「倾听记录员」角色'],
    [7, 'good', '合作', '在小组汇报中主动承担讲解', '']
  ];
  const cls31 = byCls['三(1)班'];
  bd.forEach((b, i) => {
    db.behaviors.push({
      id: 'b' + i, studentId: cls31[b[0]].id, date: D.add(t, -(2 + i * 2)),
      type: b[1], tag: b[2], desc: b[3], action: b[4]
    });
  });

  /* 实验教学台账（按《中小学实验教学基本目录》思路登记；单元名以本校教材为准） */
  const EXPS = [
    ['用感官观察一杯水', '一(1)班', '第一单元 用感官观察', '演示实验', -34, '已完成', true, 8,
      '透明水杯、白瓷盘、闻气味瓶（醋/清水）、眼罩', '强调「扇闻法」，禁止直接凑近闻；不品尝任何材料'],
    ['观察校园里的一棵树', '一(2)班', '第一单元 用感官观察', '分组实验', -27, '已完成', true, 10,
      '放大镜、观察记录单、标尺、彩色铅笔', '户外活动前明确边界，两人一组同进同出'],
    ['用拃测量课桌的长度', '一(1)班', '第二单元 比较与测量', '分组实验', 2, '待开展', true, 10,
      '无（用身体尺）、纸带、记录单', '提醒统一用同一只手，减少误差争议'],
    ['观察并描述不同的材料', '二(1)班', '第一单元 材料', '分组实验', -21, '已完成', true, 9,
      '金属片、塑料片、木片、玻璃片、布片、砂纸', '玻璃片边缘需用胶带包裹，教师提前检查'],
    ['制作简易天平比较轻重', '二(2)班', '第一单元 材料', '分组实验', -9, '已补做', true, 9,
      '衣架、细线、纸杯、回形针、待测小物件', '细线易缠绕，准备剪刀并示范收线'],
    ['水的三态变化观察', '三(1)班', '第一单元 水', '演示实验', -30, '已完成', true, 0,
      '烧杯、三脚架、石棉网、酒精灯、冰、玻璃片', '明火操作，教师全程站位；备灭火毯'],
    ['加快溶解的方法', '三(1)班', '第一单元 水', '分组实验', -23, '已完成', true, 10,
      '烧杯、食盐、搅拌棒、热水（50℃ 以下）、计时器', '热水由教师统一分发，禁止学生自行接开水'],
    ['空气占据空间', '三(1)班', '第二单元 空气', '分组实验', -8, '已完成', true, 10,
      '水槽、塑料杯、纸巾、乒乓球', '水槽周边铺防滑垫，及时擦干地面'],
    ['观察并描述今天的天气', '一(2)班', '第三单元 天气', '分组实验', -5, '已完成', false, 10,
      '天气符号卡、观察记录单', '窗边观察，不将身体探出窗外'],
    ['测量并记录一天的气温', '三(1)班', '第三单元 天气', '分组实验', 4, '待开展', false, 10,
      '温度计 10 支、支架、记录表', '温度计轻拿轻放，破损立即报告，不用手触碰水银']
  ];
  EXPS.forEach((e, i) => {
    db.experiments.push({
      id: 'x' + (i + 1), name: e[0], classId: e[1], grade: gradeName(e[1]), unit: e[2], type: e[3],
      date: D.add(t, e[4]), status: e[5], required: e[6], groups: e[7],
      equip: e[8], safety: e[9], note: '', lib: '实验 ' + String(i + 1).padStart(2, '0')
    });
  });

  /* 素养评价（一二年级过程性记录；四维 1—4 星） */
  let sd2 = 51123;
  const rnd2 = () => { sd2 = (sd2 * 1103515245 + 12345) % 2147483648; return sd2 / 2147483648; };
  const lowGrade = db.students.filter(st => isLevelGrade(st.classId));
  const scenes = ['课堂观察', '实验操作', '观察记录', '项目成果'];
  lowGrade.forEach((st, i) => {
    for(let k = 0; k < 2; k++){
      const dims = {};
      DIMS.forEach(dm => {
        let v = 2 + Math.round(rnd2() * 1.6);
        if(i % 9 === 4) v -= 1;
        if(i % 11 === 6) v += 1;
        dims[dm.k] = Math.max(1, Math.min(4, v));
      });
      const avg = (dims.a + dims.b + dims.c + dims.d) / 4;
      db.literacy.push({
        id: 'l' + st.id + k, studentId: st.id,
        date: D.add(t, -(5 + i * 2 + k * 11)),
        scene: scenes[(i + k) % scenes.length], dims,
        level: starName(avg), note: ''
      });
    }
  });

  /* 教师专业发展档案 */
  const PRO = [
    ['听课', '区级研究课《我们来做“热气球”》', -36, '区教师发展中心', 2, '学习者', '重点看低年级实验的组织与秩序管理'],
    ['听课', '校内同课异构《空气占据空间》', -22, '燕丹学校', 2, '学习者', '记录两种引入方式的差异'],
    ['公开课', '校级公开课《用感官观察》', -15, '燕丹学校', 1, '执教', '一年级，听课 12 人，含家长开放日'],
    ['培训', '小学科学新课标解读与单元整体教学', -56, '市教科院', 6, '参训', ''],
    ['培训', '实验教学安全与危化品管理', -77, '区教委', 3, '参训', '已获结业证书'],
    ['课题', '《低年级科学观察记录的支架设计》区级微型课题', -84, '区教育科学规划办', 0, '主持', '2026 年 9 月立项，在研'],
    ['论文', '《一年级科学“玩中学”的活动设计策略》', -30, '区教育学会', 0, '独著', '区二等奖'],
    ['荣誉', '校“教学新秀”', -84, '燕丹学校', 0, '个人', '']
  ];
  PRO.forEach((p, i) => {
    db.pro.push({ id: 'p' + i, type: p[0], title: p[1], date: D.add(t, p[2]), org: p[3], hours: p[4], role: p[5], note: p[6] });
  });

  /* 跨学科主题学习（新课标要求各科用不少于 10% 课时开展） */
  db.projects.push(
    { id: 'j1', title: '校园里的秋天', grades: '一年级', subjects: '科学 + 语文 + 美术', periods: 6,
      start: D.add(t,-24), end: D.add(t,6), status: '实施中',
      outcome: '树叶观察册 + 一句话描述 + 树叶拼贴画', note: '秋天的校园有什么变化？' },
    { id: 'j2', title: '给班级设计一个雨水收集器', grades: '二、三年级', subjects: '科学 + 数学 + 劳动', periods: 8,
      start: D.add(t,14), end: D.add(t,45), status: '设计中',
      outcome: '设计图 + 简易模型 + 集水量测量记录', note: '对接《水》《材料》单元，需总务处配合固定装置' }
  );

  /* 教学反思 */
  db.reflections.push(
    { id: 'f1', date: D.add(t,-3), lesson: '用感官观察一杯水', what: '让学生蒙眼闻气味时，有 4 个孩子直接凑到瓶口深吸，而不是扇闻。',
      why: '示范时我站在讲台上做，后排看不清手部动作；也没有让学生先空手模仿一遍。',
      next: '改为分组示范 + 全班空手同步模仿，再发材料；把“扇闻”做成一张图贴在实验台。' },
    { id: 'f2', date: D.add(t,-11), lesson: '给材料分类', what: '学生把“光滑/粗糙”和“软/硬”混为一谈，分类标准来回变。',
      why: '我只给了一堆材料，没有先让他们说出“可以按什么分”，标准是我想给的，不是他们生成的。',
      next: '先集体讨论出 2—3 个分类标准写在黑板上，再分组按指定标准分一次、按自选标准分一次，最后对比结果。' }
  );

  /* 教学资源 */
  const resDefs = [
    ['《用感官观察》教学设计', '教案', '一年级', '物质科学', '第一单元', '含 3 个体验活动与观察记录单'],
    ['《材料》单元整体教学设计', '教案', '二年级', '物质科学', '第一单元', '大概念：材料的特点决定用途'],
    ['用感官观察 · 课堂课件', '课件', '一年级', '物质科学', '第一单元', '16 页，图多字少'],
    ['《水的三态变化》教学设计', '教案', '三年级', '物质科学', '第一单元', '含 3 个演示实验'],
    ['观察记录单（低年级·图文版）', '讲义', '一、二年级', '通用', '全学期', 'A4 一页 2 份，可涂画'],
    ['科学实验安全规范 · 讲义', '讲义', '一至三年级', '通用', '开学第一课', '配图版，贴在实验室'],
    ['低年级科学题库（选择+连线）', '题库', '二年级', '通用', '单元复习', '不用填空，降低书写负担'],
    ['小组合作评价表（可打印）', '其他', '通用', '通用', '班级管理', 'A4 一页 4 份']
  ];
  resDefs.forEach((r, i) => {
    db.resources.push({
      id: 'r' + i, title: r[0], type: r[1], grade: r[2], subject: r[3], topic: r[4], note: r[5],
      link: '', star: i < 2, updatedAt: D.add(t, -(i * 3 + 1))
    });
  });

  /* 上周复盘 */
  const lastMon = D.add(D.mon(t), -7);
  db.reviews.push({
    id: 'v1', weekStart: lastMon,
    done: '完成《材料》《空气》单元共 5 课时教学\n完成 8 项实验的开出与台账登记\n整理一年级观察记录单 2 批\n与 3 位家长完成沟通',
    problems: '一年级分组实验人数偏多，个别学生动手机会少\n过程性评价记录滞后，靠回忆补写\n跨学科主题“校园里的秋天”进度落后一周',
    actions: '实验课改为 4 人一组，设器材管理员轮值\n当天课末用 3 分钟按四维打星，不攒到最后\n把主题学习拆成 3 个小任务，每周落实一个',
    next: '完成第三单元《天气》前两课时\n筹备一年级家长开放日展示环节\n补齐观察记录单并归档'
  });


  /* ===== 互动教研社区 ===== */
  const postDefs = [
    {
      id: 'p1', board: 'notice', pinned: true, author: '宁老师', role: '科学教研组',
      title: '【第 14 周】科学组集体备课：低年级“观察与描述”专题',
      body: '时间：12 月 15 日（周二）第 5 节\n地点：科学实验室（东楼 302）\n\n议程：\n1. 观课：《观察一棵植物》第一课时，20 分钟微课\n2. 议课：围绕“学生说得出来吗”做 15 分钟课堂切片分析\n3. 共建：产出低年级“观察—描述”句式卡 3 张，下周进课堂试用\n\n请带：本班 2 份学生观察记录单、一支红笔。\n需要调课的老师请在下方回帖说明班级与节次，我统一报教导处。',
      tags: ['集体备课', '低年级'], likes: 6, views: 48, at: D.add(t, -2)
    },
    {
      id: 'p2', board: 'research', pinned: true, author: '宁老师', role: '科学教师',
      title: '低年级“观察与描述”怎么教才不流于形式？——以《观察一棵植物》为例',
      body: '一年级学生说“叶子是绿的”，这不算错，但没有观察的痕迹。我的做法是先给“观察支架”，再要求表达：\n\n一、把“看”拆成四个可执行的动作\n摸一摸（软硬、粗糙/光滑）、闻一闻（用扇闻法）、比一比（和同桌的叶子比大小）、找一找（叶脉、边缘、有没有小洞）。\n\n二、给句式，不给形容词\n“我的叶子像____，摸上去____，边上____。”学生只需要填空，不用组织整段话。\n\n三、用“证据”追问一次\n学生说“它很软”，就追问“你从哪里看出来的？”逼他把感觉和证据连起来。这一问是低年级科学思维真正的起点。\n\n效果：一(1)班 10 人，从平均说出 1.2 个特征，到 2 周后能说出 3.4 个，且有 7 人能主动给出证据。\n\n困惑：句式卡用久了会不会变成新的“套话”？想听听大家的做法。',
      tags: ['课例', '观察', '一年级'], likes: 12, views: 126, at: D.add(t, -6)
    },
    {
      id: 'p3', board: 'research', author: '李老师', role: '二年级科学',
      title: '同一节课两种上法：《认识空气》先做后说 vs 先说后做',
      body: '二(1) 和二(2) 我做了对照：\n\nA 班（先做后说）：直接发塑料袋、扇子、水槽，让学生“把空气找出来”，10 分钟后再组织交流。\nB 班（先说后做）：先讨论“空气在哪里”，再动手验证。\n\n结果：A 班找到 6 种方法，包括“把袋子兜住跑”“往水里挤气泡”，但交流时秩序乱、结论散。B 班方法只有 3 种，都是我先提示的，但记录单写得整齐。\n\n我的判断：低年级“先做”更能出真问题，但需要配一个硬约束——每人只能在记录单上画 2 格，逼他们选最重要的证据。下次想试试“先做 8 分钟 + 停一次 + 再补做 5 分钟”的两段式。',
      tags: ['课例', '对照实验', '二年级'], likes: 9, views: 87, at: D.add(t, -4)
    },
    {
      id: 'p4', board: 'student', author: '宁老师', role: '科学教师',
      title: '一年级“我的叶子朋友”观察手账（12 份样例）',
      body: '这是第一单元结束后的一次长作业：每人认领一棵校园里的树，连续 5 天记录一片叶子的变化。\n\n要求只有三条：\n1. 每天画一次，可以不漂亮，但要标日期；\n2. 写一句“今天我发现……”，不会写的字用拼音；\n3. 最后一天给叶子量一次“身高”（用回形针当尺子）。\n\n惊喜的地方：有个孩子发现叶子背面有细毛，用放大镜看了 3 分钟；还有孩子把落叶按颜色排成一排，自己做了一个“颜色渐变”。\n\n附件是 12 份扫描样例，可作为下届的范例墙素材（已隐去姓名）。',
      tags: ['学生作品', '长作业', '观察记录'], likes: 15, views: 203, at: D.add(t, -8),
      attach: [{ id: 'demo-a1', name: '叶子朋友观察手账_样例.png', size: 268000, type: 'image/png', kind: 'img' }]
    },
    {
      id: 'p5', board: 'tech', author: '王老师', role: '信息技术',
      title: '用手机拍好实验现象：三个机位 + 一个夹子 + 30 秒补光',
      body: '很多老师拍的实验视频“看不清”，问题基本不在手机，而在机位和光。\n\n一、三个必拍机位\n① 俯拍（正上方 30cm）：适合溶解、纸片吸水、电路连接\n② 侧平视（与桌面同高）：适合水面上升、气泡、摆的运动\n③ 特写（10cm 内）：适合结晶、霉菌、昆虫结构\n\n二、一个夹子\n把手机夹在台灯臂或书立上，比手持稳 10 倍。俯拍时垫两本书，让镜头与桌面平行，画面才不变形。\n\n三、补光 30 秒\n关掉教室顶灯，用一张白纸当反光板放在实验器材对侧。透明度、颜色变化立刻出来。\n\n四、剪辑只做两件事\n掐头去尾 + 1.5 倍速。不要加转场和音乐，课堂上看的是现象，不是片子。\n\n附：我用这套方法拍的《水的三态变化》片段已上传到“微课视频”，可直接对比。',
      tags: ['拍摄', '微课', '工具'], likes: 18, views: 156, at: D.add(t, -5)
    },
    {
      id: 'p6', board: 'qa', author: '张老师', role: '三年级科学',
      title: '分组实验器材只有 6 套，8 个组怎么轮？',
      body: '三年级《材料》单元，学校只配了 6 套材料，我 8 个组，每组 5 人。试过三种办法：\n\n1. 两组共用一套 —— 结果一组做、一组看，看的组基本在走神。\n2. 分两轮，每轮 4 组 —— 时间不够，一轮 12 分钟，两轮就吃掉半节课。\n3. 拆任务 —— 6 套器材给 6 个“实验组”，另外 2 组做“记录组”和“质疑组”，下一课时轮换。\n\n目前用第 3 种，效果最好，但“质疑组”容易变成“挑刺组”，需要给一张提问卡约束。有没有更好的轮转设计？',
      tags: ['器材', '分组', '课堂管理'], likes: 7, views: 92, at: D.add(t, -3)
    },
    {
      id: 'p7', board: 'tech', author: '宁老师', role: '科学教师',
      title: '用一张表 3 分钟汇总全班观察记录（附函数模板）',
      body: '以前收 48 份观察记录单，手动统计要一节课。现在改成先让学生把关键信息填进一张共享表，再用三个函数：\n\n① COUNTIF：统计“有几人有记录”\n② COUNTIFS：按“维度 + 等级”交叉计数，直接得四维分布\n③ TEXTJOIN + IF：把没交的名单一次拼出来，贴到群里催\n\n关键是表格只留 5 列：学号、姓名、日期、维度、等级。多了学生就乱填。\n\n这套表已经放进“教学资源”，需要直接在下面回帖留班级，我发你一份改好的版本。',
      tags: ['表格', '效率', '评价'], likes: 11, views: 134, at: D.add(t, -7),
      attach: [{ id: 'demo-a2', name: '观察记录汇总表_模板.csv', size: 1900, type: 'text/csv', kind: 'sheet' }]
    }
  ];
  postDefs.forEach(p => {
    db.posts.push(Object.assign({
      attach: [], tags: [], likes: 0, views: 0, pinned: false,
      at: D.add(t, -3), author: '宁老师', role: '科学教师'
    }, p));
  });

  const replyDefs = [
    { postId: 'p2', author: '陈老师', role: '语文教师', at: D.add(t, -5), likes: 3,
      body: '句式卡这个担心很真实。我们语文组做过对比：固定句式用 3 周后，学生的句子会“齐”但不“活”。后来改成“半开放”——开头给，后半句必须自己写；再后来只给动词（摸、闻、比），形容词全部自己找。建议你第 3 周就撤掉一半支架，看学生能不能自己补上。' },
    { postId: 'p2', author: '李老师', role: '二年级科学', at: D.add(t, -4), likes: 5,
      body: '补一个低成本做法：让同桌互当“追问员”。A 说完，B 只能问一句“你怎么知道的”。一分钟一轮，全班同时进行，比老师一个个追问效率高得多。我班上完后，学生自己开始用“因为”了。' },
    { postId: 'p2', author: '宁老师', role: '科学教师', at: D.add(t, -3), likes: 2,
      body: '下周就试“同桌追问员”，一分钟一轮这个节奏很好。撤支架的时间点我按你说的第 3 周做，届时把两班数据贴回来。' },
    { postId: 'p3', author: '张老师', role: '三年级科学', at: D.add(t, -3), likes: 4,
      body: '两段式我试过，关键在“停”的那一次怎么问。如果只问“你们发现了什么”，学生会报流水账；改成“你们组最想证明哪一件事”，后面的补做才有方向。另外记录单只给 2 格这个约束很妙，直接借走了。' },
    { postId: 'p4', author: '周老师', role: '一年级班级导师', at: D.add(t, -7), likes: 6,
      body: '回形针当尺子这个设计太好了，解决了一年级不会读刻度的问题。建议再加一条：让孩子给叶子“称重”（用手掂一掂，和一颗石子比），把“轻/重”也变成可比较的证据。' },
    { postId: 'p5', author: '宁老师', role: '科学教师', at: D.add(t, -4), likes: 3,
      body: '补一个避坑点：俯拍时别用广角，手机默认镜头边缘会拉伸，量杯的刻度会看起来不准。如果手机有“长焦/人像”档，用 2 倍变焦拍特写，形变更小。' },
    { postId: 'p5', author: '吴老师', role: '美术教师', at: D.add(t, -3), likes: 2,
      body: '白纸反光板这个方法在美术课也通用。另外提醒：拍结晶、霉菌这类需要几天的现象，用“定时拍摄”比录像省电，最后合成 10 秒延时，学生一看就懂“变化是连续的”。' },
    { postId: 'p6', author: '李老师', role: '二年级科学', at: D.add(t, -2), likes: 5,
      body: '我们学校是“主器材组 + 观察员”制：6 套器材固定给 6 个组，另外 2 组各派 2 名观察员进驻器材组，带着一张“三问卡”（你们在验证什么／看到什么证据／有什么反常）。观察员不动手，只记录和提问，下一课时整体轮换。走神问题基本消失。' },
    { postId: 'p6', author: '宁老师', role: '科学教师', at: D.add(t, -2), likes: 4,
      body: '“观察员带三问卡”这个比我的“质疑组”稳，因为它有具体任务而不是评价别人。三问卡能不能发一份？我想改成低年级版，把“反常”换成“哪里和想的不一样”。' },
    { postId: 'p7', author: '张老师', role: '三年级科学', at: D.add(t, -6), likes: 2,
      body: 'COUNTIFS 交叉统计这个思路好。提醒一句：如果学生填的等级是“优/良/合格”这种中文，统计时要用通配符或者先做数据验证下拉，否则手打的“优 ”带空格会统计不到。' },
    { postId: 'p1', author: '陈老师', role: '语文教师', at: D.add(t, -1), likes: 1,
      body: '周二第 5 节我有一(2)班语文，需要调课，麻烦宁老师一起报教导处。另外想问：句式卡能不能做成语文/科学共用的？我们也在练“说清楚”。' }
  ];
  replyDefs.forEach((r, i) => {
    db.replies.push(Object.assign({ id: 'rp' + (i + 1), attach: [] }, r));
  });
  db.posts.forEach(p => { p.replies = db.replies.filter(r => r.postId === p.id).length; });

  /* ===== 微课视频 ===== */
  const videoDefs = [
    { id: 'v-water', title: '水的三态变化', type: 'anim', anim: 'water', dur: 36,
      subject: '科学', grade: '三年级', chapter: '第一单元 · 水',
      desc: '用分子模型演示冰、水、水蒸气三态下微粒排列与运动的变化，配合温度轴，帮助学生建立“状态变化是微粒运动改变”的初步观念。',
      tags: ['物质科学', '动画演示', '演示实验'], views: 214, likes: 17 },
    { id: 'v-seed', title: '种子发芽需要什么', type: 'anim', anim: 'seed', dur: 30,
      subject: '科学', grade: '一年级', chapter: '第二单元 · 植物',
      desc: '对比两组种子（有水/无水、有光/无光）在 7 天里的发芽过程，用于引导学生说出“变量”和“证据”，不做结论灌输。',
      tags: ['生命科学', '对比实验', '低年级'], views: 186, likes: 21 },
    { id: 'v-shadow', title: '一天中影子的变化', type: 'anim', anim: 'shadow', dur: 28,
      subject: '科学', grade: '二年级', chapter: '第三单元 · 太阳与影子',
      desc: '把太阳高度角与影子长度同时呈现，学生能直观看到“太阳高—影子短”的对应关系，为后续制作日晷打基础。',
      tags: ['地球与宇宙', '动画演示', '观测'], views: 173, likes: 14 },
    { id: 'v-magnet', title: '磁铁的两极与磁感线', type: 'anim', anim: 'magnet', dur: 32,
      subject: '科学', grade: '二年级', chapter: '第四单元 · 磁铁',
      desc: '铁屑在条形磁铁周围自动排列出磁感线形态，配合“同名相斥、异名相吸”的动画，弥补实物的不可见性。',
      tags: ['物质科学', '动画演示', '不可见现象'], views: 158, likes: 19 },
    { id: 'v-class', title: '外链视频示例：粘一个地址就能播', type: 'embed',
      embed: 'https://media.w3.org/2010/05/sintel/trailer.mp4',
      dur: 0, subject: '科学', grade: '一年级', chapter: '外链通道演示',
      desc: '这条用来演示「外链视频」通道：地址可以是校本视频、国家中小学智慧教育平台的课例、或任何 mp4 直链。正式使用时点「编辑 → 外链地址」换成自己的即可；断网时外链打不开，动画微课不受影响。',
      tags: ['课堂实录', '课例', '教研'], views: 96, likes: 8 },
    { id: 'v-audio', title: '示例音频：6 秒测试音（验证音频通道）', type: 'local', fileId: 'demo-a3', kind: 'audio',
      dur: 6, subject: '科学', grade: '通用', chapter: '音频通道演示',
      desc: '这条用来验证音频播放：点开即播、可拖进度。正式使用时点「上传本机视频 / 音频」，选一段手机录的学生口述或课堂片段替换即可；文件只存在本机，不上传。',
      tags: ['音频', '通道演示'], views: 12, likes: 2 }
  ];
  videoDefs.forEach(v => {
    db.videos.push(Object.assign({ id: uid(), type: 'anim', dur: 0, notes: 0, at: D.add(t, -10), author: '宁老师' }, v));
  });

  db.notes.push(
    { id: 'n1', videoId: 'v-water', t: 8, text: '停在 0:08：先让学生预测“加热后微粒会怎样”，再继续播放。', at: D.add(t, -6) },
    { id: 'n2', videoId: 'v-water', t: 24, text: '0:24 处可暂停，追问“水蒸气看得见吗？白气是什么？”', at: D.add(t, -6) },
    { id: 'n3', videoId: 'v-seed', t: 12, text: '两组对照只差一个条件，提醒学生找“唯一不同”。', at: D.add(t, -4) }
  );

  db.shares = seedShareData(t);

  return db;
}

/* ---------- Store ---------- */
const Store = {
  db: null,
  load(){
    let raw = null;
    try { raw = LS.getItem(KEY_DB); } catch(e){}
    if(raw){
      try { this.db = JSON.parse(raw); } catch(e){ this.db = null; }
    }
    if(!this.db || typeof this.db !== 'object'){ this.db = seedData(); this.persist(); }
    this.ensure();
  },
  ensure(){
    const d = this.db;
    if(!d.meta) d.meta = { version: 1 };
    const COLLS = ['students','courses','events','todos','assignments','notices','contacts','meetings',
      'exams','scores','behaviors','resources','reviews','shares','experiments','literacy','pro','projects','reflections',
      'posts','replies','videos','notes','observe','audit','trash',
      'plans','progress','tutors','units','swaps','specs','specItems'];
    COLLS.forEach(k => { if(!Array.isArray(d[k])) d[k] = []; });

    /* 老示例库升级：补一份跨学科共享资源，避免新模块空着；
       已录入真实数据的库不塞示例，保持干净 */
    if(d.settings && d.settings.seeded && d.shares.length === 0){
      d.shares = seedShareData(D.ts());
      try { LS.setItem(KEY_DB, JSON.stringify(d)); } catch(e){}
    }

    const v = Number(d.meta.version || 1);
    if(v < DB_VERSION){
      /* 旧版仍是示例数据（seeded=true）：直接按新的学科口径重建，旧数据另存一份备查 */
      if(d.settings && d.settings.seeded){
        try { LS.setItem(KEY_DB + '.v' + v + '.bak', JSON.stringify(d)); } catch(e){}
        this.db = seedData();
        this.persist();
        return;
      }
      /* 已录入真实数据：只补字段，不动内容 */
      d.exams.forEach(e => { if(!e.mode) e.mode = evalModeOf(e.classId); });
      d.meta.version = DB_VERSION;
    }

    d.settings = Object.assign(defaultSettings(), d.settings || {});
    if(!Array.isArray(d.settings.classes) || !d.settings.classes.length) d.settings.classes = ['一(1)班'];
    d.assignments.forEach(a => { if(!a.st || typeof a.st !== 'object') a.st = {}; });
    d.exams.forEach(e => { if(!e.mode) e.mode = evalModeOf(e.classId); });
    d.projects.forEach(p => { if(p.periods == null) p.periods = 0; });
  },
  persist(){
    try {
      LS.setItem(KEY_DB, JSON.stringify(this.db));
      return true;
    } catch(e){
      toast('本地保存失败：存储空间可能已满，建议先导出备份');
      return false;
    }
  },
  save(){ this.persist(); if(window.App) App.render(); },
  all(coll){ return this.db[coll] || []; },
  get(coll, id){ return this.all(coll).find(x => x.id === id) || null; },
  add(coll, obj){
    const item = Object.assign({ id: uid(), createdAt: new Date().toISOString() }, obj);
    this.db[coll].push(item); this.save(); return item;
  },
  update(coll, id, patch){
    const it = this.get(coll, id);
    if(it){ Object.assign(it, patch); this.save(); }
    return it;
  },
  remove(coll, id){
    const arr = this.db[coll];
    const i = arr.findIndex(x => x.id === id);
    if(i > -1) arr.splice(i, 1);
    this.save();
  }
};

/* ---------- 查询辅助（全局） ---------- */
const Q = {
  students(cls){ return Store.all('students').filter(s => !cls || s.classId === cls); },
  roster(cls){ return this.students(cls); },
  student(id){ return Store.get('students', id); },
  sname(id){ const s = Store.get('students', id); return s ? s.name : '（已删除学生）'; },
  sphone(id){ const s = Store.get('students', id); return s ? (s.phone || '') : ''; },
  sub(a){ return Object.values(a.st || {}).filter(v => v >= 1).length; },
  graded(a){ return Object.values(a.st || {}).filter(v => v >= 2).length; },
  total(a){ return this.roster(a.classId).length; },
  openTodos(){ return Store.all('todos').filter(t => t.status !== 'done'); },
  hwTodo(){ return Store.all('assignments').filter(a => this.sub(a) > this.graded(a)); },
  followUps(){ return Store.all('contacts').filter(c => c.followUp && !c.done); },

  /* 实验教学 */
  exps(cls){ return Store.all('experiments').filter(e => !cls || e.classId === cls); },
  expDone(e){ return e.status === '已完成' || e.status === '已补做'; },
  expStat(list){
    const all = list || Store.all('experiments');
    const done = all.filter(e => this.expDone(e)).length;
    const required = all.filter(e => e.required);
    const reqDone = required.filter(e => this.expDone(e)).length;
    const overdue = all.filter(e => !this.expDone(e) && e.date && e.date < D.ts()).length;
    return {
      total: all.length, done, pending: all.length - done,
      rate: all.length ? Math.round(done / all.length * 1000) / 10 : 0,
      reqTotal: required.length, reqDone,
      reqRate: required.length ? Math.round(reqDone / required.length * 1000) / 10 : 0,
      groups: all.reduce((n, e) => n + (Number(e.groups) || 0), 0),
      overdue
    };
  },
  /* 素养评价 */
  litOf(sid){ return Store.all('literacy').filter(x => x.studentId === sid).sort((a, b) => (a.date || '') < (b.date || '') ? -1 : 1); },
  litAvg(rec){
    if(!rec) return 0;
    const v = DIMS.map(d => Number(rec.dims && rec.dims[d.k]) || 0);
    return v.reduce((a, b) => a + b, 0) / DIMS.length;
  },
  /* 每生四维均分（取最近一次记录，缺则用全部均值） */
  litDims(sid){
    const list = this.litOf(sid);
    if(!list.length) return null;
    const last = list[list.length - 1];
    const out = {};
    DIMS.forEach(d => { out[d.k] = Number(last.dims && last.dims[d.k]) || 0; });
    return out;
  },
  litClassAvg(cls){
    const list = Store.all('literacy').filter(x => {
      const st = this.student(x.studentId);
      return st && (!cls || st.classId === cls);
    });
    if(!list.length) return null;
    const out = { n: list.length };
    DIMS.forEach(d => { out[d.k] = Math.round(list.reduce((n, x) => n + (Number(x.dims && x.dims[d.k]) || 0), 0) / list.length * 100) / 100; });
    return out;
  },
  /* 专业成长 */
  proStat(){
    const list = Store.all('pro');
    const by = t => list.filter(p => p.type === t);
    return {
      listen: by('听课').length,
      open: by('公开课').length,
      train: by('培训').length,
      hours: list.reduce((n, p) => n + (Number(p.hours) || 0), 0),
      topic: by('课题').length,
      paper: by('论文').length,
      award: by('荣誉').length,
      total: list.length
    };
  }
};
