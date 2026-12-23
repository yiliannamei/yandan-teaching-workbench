/* ==========================================================
   views-help.js · v4.0 帮助中心
   一个新老师打开这个平台，最需要三件事：
   1) 我要做的事在哪一页 2) 我这个身份能做什么 3) 快捷键与常见问题
   全部静态内容 + 读取已有权限配置，不新增接口，不会白屏
   ========================================================== */

const HELP_MAP = [
  ['教学', [
    ['overview', '今日校园', '早上第一眼看这里：今天几节课、哪些作业没批、哪些家长要回'],
    ['dash', '数据驾驶舱', '班级与学科的整体走势，周/月对比'],
    ['schedule', '课表日程', '上课、听课、教研活动的时间点'],
    ['homework', '作业反馈', '布置、收齐、批改、反馈四步留痕']
  ]],
  ['学科', [
    ['science', '科学教学', '四维素养目标、实验清单、探究任务与安全提示'],
    ['literacy', '素养评价', '按维度打分，生成班级素养画像'],
    ['students', '学情成绩', '成绩录入与小题分析，找薄弱知识点'],
    ['subjects', '全学科模板', '语数英科等学科的通用发帖与备课提纲']
  ]],
  ['教研', [
    ['forum', '互动教研', '发帖、回帖、采纳最佳答案、精华与置顶'],
    ['search', '站内搜索', '中文全文检索，可按版块/作者/时间筛'],
    ['collab', '协同编辑', '多人改同一份稿，带版本与回滚'],
    ['observe', '听评课', '听课记录、维度评分、改进建议'],
    ['workbuddy', 'WorkBuddy 专区', 'AI 备课与写作的用法与提示词'],
    ['multimedia', '多媒体技术', '微课录制、格式转换、一体机排障'],
    ['media', '微课视频', '视频、音频、动画播放与整理'],
    ['pro', '专业成长', '公开课、论文、培训与荣誉的记录'],
    ['tech', '技术分享', '设备与软件的经验贴']
  ]],
  ['管理', [
    ['campus', '校园日常', '作息放学、迟到早退、签到投票、在校表现、师生互评'],
    ['class', '班级事务', '座位、值日、班干部、家访记录'],
    ['family', '家校联系', '通知回执、作业公示、家长沟通'],
    ['board', '便签墙', '临时小事随手贴，重力落位，可拖动甩出'],
    ['resources', '教学资源', '课件、教案、试卷的归档与检索'],
    ['share', '资源共享', '校内外共享盘、上传下载与附件额度'],
    ['review', '每周复盘', '一周做成了什么、下周改什么']
  ]],
  ['设计', [
    ['colorlab', '配色坊', '雾彩四色、六个配色方法、试配台与对比度自测']
  ]],
  ['输出 · 治理', [
    ['showcase', '示范概览', '给校长/教研员看的一屏汇报'],
    ['report', '学期汇报', '自动汇总本学期数据，可导出'],
    ['admin', '校务管理', '用户、岗位、版块、举报、数据库备份'],
    ['settings', '设置备份', '本机数据、导入导出、演示复位']
  ]]
];

const HELP_KEYS = [
  ['Ctrl / ⌘ + K', '打开全站搜索（在输入框里也生效）'],
  ['Esc', '关闭弹窗 / 取消当前操作'],
  ['Tab', '在按钮与输入框之间移动，焦点有描边'],
  ['Enter', '在弹窗里提交表单'],
  ['拖动便签后松手', '按甩出速度飞出，落地回弹'],
  ['双击便签内容', '修改这张便签（也可用「改」按钮）']
];

const HELP_FAQ = [
  ['配色坊发不了帖怎么办？', '配色坊页头和页尾都有「发起话题」，页尾还有讨论区话题列表，点开即可回帖。若按钮没反应，先看上方自检卡：游客需先登录；登录后仍显示「不可发帖」，说明当前岗位没有发帖权限，请让管理员在后台调岗。'],
  ['为什么我发不了帖？', '平台按「角色 × 岗位」双重校验。新芽教师默认只能回帖不能发帖，附件上限也小；需要发帖请让主理人在后台把你的岗位调到「学科导师」及以上。'],
  ['附件传不上去，提示超限？', '每个身份有单独的附件额度（例如领航教师 1024MB、新芽教师 256MB），单个文件硬顶 100MB（与公网隧道请求体上限一致）。压缩图片或分卷上传即可，也可以改用「资源共享」登记链接。'],
  ['家长能看到什么？', '家长公开页只显示作息与放学、通知公告（含回执进度）、作业公示、投票结果；考勤、表现记录、师生互评、沟通记录一律不公开，也不进全站搜索。'],
  ['重新发布会丢数据吗？', '公网演示沙箱没有持久卷，重新发布会覆盖线上库。正式使用请先到后台「数据库表 → 下载整库备份」留底，长期运行建议装在校内常开电脑上。'],
  ['搜不到很短的词？', '中文全文索引对 1–2 个字的词会降级为模糊匹配，属于正常现象；三个字以上走索引，速度更快、结果更准。'],
  ['重力特效关了会不会影响功能？', '不会。关闭只是停止动画，便签仍然可以新增、拖动、修改、取下；系统开启「减少动态效果」时也会自动关闭。'],
  ['换电脑后我的数据还在吗？', '服务器模式下数据在服务端，登录即见；单机模式的数据在本机浏览器里，换设备需要用「设置备份 → 导出」再导入。'],
  ['怎么把平台交给其他学科用？', '版块、学段、学科、评价维度都是配置项。后台改版块名与权限，各学科按「全学科模板」里的提纲发帖即可，不需要改代码。']
];

const HELP_CAPS = [
  ['主理人', '发帖 · 回帖 · 附件 · 协作 · 检索', '2048MB', '全部版块，可置顶/精华/锁定/处理举报'],
  ['领航教师', '发帖 · 回帖 · 附件 · 协作 · 检索', '1024MB', '本学科/本年级版块，可推荐精华'],
  ['学科导师', '发帖 · 回帖 · 附件 · 协作 · 检索', '512MB', '所教学科版块'],
  ['班级导师', '发帖 · 回帖 · 附件 · 协作', '512MB', '班级管理与德育、家校共育'],
  ['新芽教师', '回帖 · 附件（小）', '256MB', '可读可回，发帖需审核或升岗'],
  ['家长朋友', '回帖（可署名）', '64MB', '只读公开版块与家长公开页']
];

/* ==========================================================
   v16.6 数据服务自检
   ----------------------------------------------------------
   论坛能不能发帖、回帖，取决于三件事：服务连通、社区数据可读、
   当前账号权限。这里直接把三项结果摆出来，不用猜「是不是坏了」。
   ========================================================== */
const HP_SVC = { busy: false, data: null };

function hpForumCoverage(){
  /* v22.3：按「实际可访问路由」逐条统计 —— 口径与全站巡检脚本一致：
     路由全集 = 左侧导航 + 7 个工作区的全部子页 + 搜索/我的/待办/多媒体/互动教研；
     覆盖 = 原生论坛（nhj / WorkBuddy 社区 / 光影社区 / 互动教研）
          + 顶层页讨论区（ZONES 直接命中）
          + 工作区子页讨论区（叶子路由经 HUB_OF 归到所属工作区，该工作区在 ZONES 中）。 */
  const hubs = window.HUBS || {};
  const Z = (window.Discuss && Discuss.ZONES) || {};
  const HUB_OF = window.HUB_OF || {};
  const NATIVE = ['community', 'wbcommunity', 'mediahub', 'forum'];
  const nav = (typeof NAV !== 'undefined' ? NAV : []);
  const routes = [];
  nav.forEach(x => routes.push(x.r));
  Object.keys(hubs).forEach(k => (hubs[k].tabs || []).forEach(t => routes.push(t[0])));
  ['search', 'me', 'todos', 'multimedia', 'forum'].forEach(r => routes.push(r));
  const uniq = routes.filter((r, i) => r && routes.indexOf(r) === i);
  let native = 0, zoneTop = 0, hubTabs = 0;
  const miss = [];
  uniq.forEach(r => {
    if(NATIVE.indexOf(r) > -1){ native++; return; }
    if(Z[r]){ zoneTop++; return; }
    const h = HUB_OF[r];
    if(h && Z[h]){ hubTabs++; return; }
    miss.push(r);
  });
  return { total: uniq.length, native: native, zones: Object.keys(Z).length,
           hubZones: Object.keys(hubs).filter(k => Z[k]).length,
           tabCovered: hubTabs, tabTotal: uniq.length, zoneTop: zoneTop,
           covered: native + zoneTop + hubTabs, miss: miss };
}

function hpServiceCheck(){
  if(HP_SVC.busy || HP_SVC.data) return;
  HP_SVC.busy = true;
  const finish = data => {
    HP_SVC.busy = false;
    HP_SVC.data = data;
    if(window.App && App.route === 'help') try{ App.render(); }catch(e){}
  };
  if(window.Net && Net.mode === 'server'){
    Promise.all([Net.req('ping'), Net.req('kv?ns=social')]).then(([ping, kv]) => {
      const d = (kv && kv.data) || {};
      finish({
        mode: '服务器共享', ver: ping.ver || (Net.info && Net.info.version) || '—',
        live: !!(ping.ok && kv.ok),
        posts: Object.keys(d).filter(k => k.indexOf('post_') === 0).length,
        cmts: Object.keys(d).filter(k => k.indexOf('cmt_') === 0).length,
        who: Net.me ? Net.me.name : '游客（登录后可发帖）',
        canPost: !!Net.can('post'), canReply: !!Net.can('reply'),
        detail: ping.ok ? '服务连通 · 社区数据已读取' : (ping.error || '服务未响应')
      });
    });
  }else{
    const S = window.Social || { posts: {}, cmts: {} };
    finish({
      mode: '单机模式', ver: '本机', live: true,
      posts: Object.keys(S.posts || {}).length, cmts: Object.keys(S.cmts || {}).length,
      who: '本机教师', canPost: true, canReply: true,
      detail: '数据暂存在本机浏览器；连接服务器后多人共享'
    });
  }
}

function hpServiceHtml(){
  if(!HP_SVC.data && !HP_SVC.busy) setTimeout(hpServiceCheck, 0);
  const cov = hpForumCoverage();
  const d = HP_SVC.data;
  const cell = (t, v, cls) => `<div class="hp-svc-c"><span>${esc(t)}</span><b class="${cls || ''}">${esc(String(v))}</b></div>`;
  return `<section class="hp-svc" aria-label="数据服务自检">
    <div class="hp-svc-h">
      <div><b>${icon('gear')} 数据服务自检</b><span>发帖 / 回帖链路与全站讨论区覆盖情况</span></div>
      <button class="btn sm" data-act="hp-svc-check">重新检测</button>
    </div>
    ${d ? `<div class="hp-svc-grid">
      ${cell('服务模式', d.mode, d.live ? 'ok' : 'bad')}
      ${cell('服务版本', d.ver)}
      ${cell('社区话题', d.posts + ' 个')}
      ${cell('回帖线程', d.cmts + ' 个')}
      ${cell('当前身份', d.who)}
      ${cell('发帖 / 回帖权限', (d.canPost ? '可发帖' : '不可发帖') + ' · ' + (d.canReply ? '可回帖' : '不可回帖'))}
    </div>
    <div class="hp-svc-note">${esc(d.detail)}。全站 ${cov.total} 个可访问路由：${cov.native} 个原生论坛（nhj / WorkBuddy 社区 / 光影社区 / 互动教研）+ ${cov.zoneTop} 个顶层页讨论区（含 ${cov.hubZones} 个工作区入口）+ ${cov.tabCovered} 个工作区子页讨论区，合计覆盖 ${cov.covered}/${cov.total} 页${cov.miss && cov.miss.length ? '（待补：' + esc(cov.miss.join('、')) + '）' : '，无遗漏'}；各页话题与回帖共用同一份社区数据，一处发布，处处可见。未登录访客在各页均能看到入口，登录后即可发帖与回帖。<br>口径说明：话题 = 未删除的 post_ 记录；回帖线程 = 有评论的 cmt_ 记录；旧版帖文库（posts / replies 表）仅作历史归档，不计入此处；以上数字实时取自服务器。</div>`
      : `<div class="hp-svc-load">${HP_SVC.busy ? '正在检测服务与社区数据…' : '准备检测…'}</div>`}
  </section>`;
}

Actions['hp-svc-check'] = () => {
  HP_SVC.data = null;
  if(window.App) try{ App.render(); }catch(e){}
  setTimeout(hpServiceCheck, 0);
};

Views.help = () => {
  /* 服务器模式优先显示真实配置，读不到就用静态说明，绝不让页面空白 */
  let caps = HELP_CAPS, live = false;
  try{
    if(window.Net && Net.mode === 'server' && Net.groups && Object.keys(Net.groups).length){
      live = true;
      caps = Object.keys(Net.groups).map(k => {
        const g = Net.groups[k] || {};
        const c = g.caps || {};
        const on = ['post', 'reply', 'attach', 'collab', 'search'].filter(x => c[x])
          .map(x => ({ post: '发帖', reply: '回帖', attach: '附件', collab: '协作', search: '检索' }[x]));
        return [g.name || k, on.length ? on.join(' · ') : '只读', (g.attach || 0) + 'MB', g.note || ''];
      });
    }
  }catch(e){}

  const mapHtml = HELP_MAP.map(([g, items]) => `
    <div class="hp-group">
      <div class="hp-g-t">${esc(g)}</div>
      <div class="hp-links">
        ${items.map(([r, t, d]) => `<button class="hp-link" data-act="route" data-route="${esc(r)}" title="${esc(d)}">
          <b>${esc(t)}</b><span>${esc(d)}</span></button>`).join('')}
      </div>
    </div>`).join('');

  return `<div class="page hp-page">
    <div class="page-head">
      <div>
        <h1 class="page-title">${skUnderline('帮助中心')}</h1>
        <div class="page-sub">30 秒找到要去的页面 · 看清自己身份的权限 · 常见问题一次说清</div>
      </div>
    </div>

    ${skHr('wave')}

    ${typeof DEMO_ROUTE !== 'undefined' ? `<section class="demo-route" aria-label="领导演示路线">
      <div class="demo-route-h"><b>领导演示路线 · 6 站</b>
        <span>今日校园 → 安全协议 → AI 工作台 → 教学工坊 → 教学任务驾驶舱 → AI 能力大屏</span></div>
      <div class="demo-route-acts">
        <button type="button" class="btn sm primary" data-act="demo-route-start">查看 6 站路线</button>
        <button type="button" class="btn sm" data-act="demo-route-next">下一站 →</button>
        <span class="demo-route-tip">公网首访提示：首次打开点 Visit to continue，之后 7 天免打扰</span>
      </div>
    </section>` : ''}

    <div class="hp-top">
      <div class="hp-quick">
        <div class="hp-q-t">${icon('search')} 最快的三种找法</div>
        <ol class="hp-ol">
          <li><b>Ctrl / ⌘ + K</b>：直接搜帖子、资源、老师名字</li>
          <li><b>左侧导航</b>：按「教学 / 学科 / 教研 / 管理 / 输出」分组，鼠标停一下有说明</li>
          <li><b>右上角搜索框</b>：想找某位老师发过的课例，搜名字更快</li>
        </ol>
      </div>
      <div class="hp-quick">
        <div class="hp-q-t">${icon('shield')} 一分钟看懂权限</div>
        <p class="hp-p">平台用<strong>角色（管理员 / 教师 / 访客）× 岗位（六档）</strong>双重判定：角色决定大方向，岗位决定能发帖、能传多大附件。两者都放行才算有权限，所以「看着是老师但发不了帖」通常是岗位没调。</p>
      </div>
    </div>

    ${skHrLabel('模块地图 · 点一下直接去', 'wave')}
    <div class="hp-map">${mapHtml}</div>

    ${skHrLabel('讨论区与数据服务', 'wave')}
    ${hpServiceHtml()}

    ${skHr('wave')}
    <div class="grid g2">
      <div class="card">
        <div class="card-h"><div class="card-t">${icon('board')} 六档岗位能做什么 ${live ? '<small>· 读取自当前配置</small>' : ''}</div></div>
        <div class="hp-table">
          <div class="hp-tr hp-th"><span>岗位</span><span>能力</span><span>附件额度（单文件≤100MB）</span><span>范围</span></div>
          ${caps.map(c => `<div class="hp-tr">
            <span><b>${esc(c[0])}</b></span><span>${esc(c[1])}</span>
            <span class="hp-mb">${esc(String(c[2]))}</span><span class="hp-dim">${esc(c[3] || '—')}</span>
          </div>`).join('')}
        </div>
      </div>
      <div class="card">
        <div class="card-h"><div class="card-t">${icon('gear')} 快捷键</div></div>
        <div class="hp-keys">
          ${HELP_KEYS.map(k => `<div class="hp-key"><kbd>${esc(k[0])}</kbd><span>${esc(k[1])}</span></div>`).join('')}
        </div>
        ${skHr('dash')}
        <div class="hp-note">${icon('heart')} 所有动效都遵守系统「减少动态效果」；关掉重力不影响任何功能。</div>
      </div>
    </div>

    ${skHrLabel('常见问题', 'wave')}
    <div class="hp-faq">
      ${HELP_FAQ.map((f, i) => `<details class="hp-qa" ${i === 0 ? 'open' : ''}>
        <summary>${esc(f[0])}</summary>
        <p>${esc(f[1])}</p>
      </details>`).join('')}
    </div>

    ${skHr('wave')}
    <div class="card hp-end">
      <div class="card-t">${icon('msg')} 还没解决？</div>
      <p class="hp-p">到「互动教研 → 技术求助」发一帖，写清三件事：<b>你在哪一页</b>、<b>点了什么</b>、<b>看到什么提示</b>。管理员能看到你的岗位与附件额度，通常一轮就能定位。</p>
      <div class="hp-acts">
        <button class="btn primary sm" data-act="route" data-route="community">去发帖</button>
        <button class="btn sm ghost" data-act="route" data-route="admin">管理员进后台</button>
      </div>
    </div>
  </div>`;
};
