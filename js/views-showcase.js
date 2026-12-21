/* ==========================================================
   views-showcase.js · v4.0 示范工程概览（汇报页 / 一屏讲清）
   给校长、区教研员、外校参观老师看的一页纸：
   定位依据 / 六大能力 / 权限分级 / 学段学科 / 校务场景 / 数据安全 / 推广路径
   ========================================================== */
const SHOW = { tab: 'value' };

const SHOW_TABS = [['value', '建设价值'], ['cap', '能力矩阵'], ['gov', '治理与安全'], ['spread', '推广路径']];

const SHOW_CAPS = [
  { i: 'flask', t: '小学科学特色', g: '学科',
    d: '以 2022 版科学课标四维核心素养为纲，版块内置「前概念—探究任务—证据链—安全预案—效果反思」指导性提纲，覆盖 1–2 / 3–4 / 5–6 年级观察、实验探究、测量、项目研究。' },
  { i: 'bulb', t: '电脑技术探讨', g: '技术',
    d: '技术求助专区要求「环境版本—现象—完整报错—已试步骤—最终解法」五段式，配合 FTS5 全文索引与采纳答案，让每一次排错都可检索、可复用。' },
  { i: 'msg', t: '专业教研论坛', g: '教研',
    d: '10 个版块 + 学段/学科/类型标签、置顶精华锁定、点赞收藏举报、@提及、信任等级与贡献积分、已采纳答案与解决率统计。' },
  { i: 'grid', t: '中小学一体化', g: '学段',
    d: '燕丹学校九年一贯制：小学 1–6 与初中 7–9 学段贯通，「初中理科教研」版块专门承接小学科学到初中理化生的概念进阶与衔接。' },
  { i: 'users', t: '校务日常管理', g: '管理',
    d: '作息放学公示、考勤迟到早退、签到与议事投票、课上与在校表现、师生互评，对标智慧校园示范校「校务/教务/评价/家校」四模块。' },
  { i: 'doc', t: '协同教研办公', g: '办公',
    d: '集体备课稿模板、版本快照与一键回滚、在线成员、Word/Markdown 导出、全站检索与整库备份，教研过程全程留痕。' }
];

Views.showcase = () => {
  const s = Net.forumStats || {};
  const head = `
  <div class="show-hero">
    <div class="show-emblem">燕</div>
    <div class="show-hero-t">
      <div class="show-kicker">北京市 · 昌平区 · 燕丹学校（中小学一体化）</div>
      <h1>全学科教学与校务协同工作台</h1>
      <div class="show-sub">教育数字化示范工程 · 可复制、可推广、可评估的学校级教研与治理平台</div>
      <div class="show-tags"><span>课标 2022 核心素养</span><span>Discourse 社区治理</span>
        <span>智慧校园示范校框架</span><span>分级授权</span><span>伴随式评价</span></div>
    </div>
    <div class="show-seal"><b>v7.0</b><small>示范工程</small></div>
  </div>`;

  return `<div class="page show-page">${head}
    <div class="show-metrics">
      ${[['帖子', s.posts || 0], ['回复', s.replies || 0], ['答疑解决率', (s.solveRate || 0) + '%'],
         ['活跃教师', s.users || 0], ['本周新增', s.week || 0]].map(([t,v]) =>
        `<div class="show-m"><b>${v}</b><span>${t}</span></div>`).join('')}
    </div>
    <div class="adm-tabs show-tabs">${SHOW_TABS.map(([k,t]) =>
      `<button class="adm-tab ${SHOW.tab === k ? 'on' : ''}" data-act="show-tab" data-t="${k}">${t}</button>`).join('')}</div>
    ${SHOW.tab === 'value' ? showValue() : ''}
    ${SHOW.tab === 'cap' ? showCap() : ''}
    ${SHOW.tab === 'gov' ? showGov() : ''}
    ${SHOW.tab === 'spread' ? showSpread() : ''}
  </div>`;
};

function showValue(){
  return `
  <div class="show-lead">
    <div class="show-lead-h">一句话定位</div>
    <p>把<b>教研共同体</b>、<b>校务协同</b>与<b>过程性评价</b>放在同一个平台：
      教师在一个入口完成备课、研讨、求助、协作、班级日常与家校沟通；
      管理者在同一套权限体系下看到真实、可追溯、可统计的过程数据。</p>
  </div>
  <div class="show-caps">${SHOW_CAPS.map(c => `
    <div class="show-cap">
      <div class="show-cap-i">${icon(c.i)}</div>
      <div class="show-cap-g">${esc(c.g)}</div>
      <div class="show-cap-t">${esc(c.t)}</div>
      <div class="show-cap-d">${esc(c.d)}</div>
    </div>`).join('')}</div>
  <div class="show-note"><b>为什么有示范意义</b>：不是把若干功能堆在一起，而是让
    「课标依据 → 教研设计 → 课堂实施 → 证据留存 → 评价改进」形成闭环；
    每一条讨论、考勤、表现与互评都带身份、时间与审计记录，可直接支撑区级典型应用案例申报。</div>`;
}

function showCap(){
  const G = Net.groups || {};
  const ids = Object.keys(G).sort((a,b) => (G[a].order||0) - (G[b].order||0));
  const capN = { post:'发起新话题', reply:'回帖', attach:'上传附件', collab:'协作编辑',
                 download:'下载资源', search:'全站检索' };
  return `
  <div class="show-lead"><div class="show-lead-h">能力矩阵 · 一切能力都可在后台配置</div>
    <p>按「角色总开关 × 岗位权限组」双重判定，服务端强制校验；管理员可实时调整，改动立即生效。</p></div>
  <div class="db-wrap"><table class="adm-tb show-tb"><thead><tr>
    <th>岗位</th>${Object.keys(capN).map(k => `<th>${capN[k]}</th>`).join('')}<th>单附件上限</th><th>治理范围</th>
  </tr></thead><tbody>${ids.map(gid => { const g = G[gid]; return `<tr>
    <td><b>${esc(g.name)}</b>${gid === Net.myGroup ? ' <span class="tag">当前</span>' : ''}</td>
    ${Object.keys(capN).map(k => `<td>${g.caps[k] ? '<span class="yn y">✓</span>' : '<span class="adm-dim">—</span>'}</td>`).join('')}
    <td><b>${g.attach} MB</b></td><td class="adm-sub">${esc(g.note || '')}</td>
  </tr>`; }).join('')}</tbody></table></div>
  <div class="show-note"><b>附件分级是真实的安全边界</b>：上传接口按当前岗位返回不同上限，
    超限直接 413 并说明「当前身份与额度」，前端也做预检；不是把按钮藏起来的界面装饰。</div>`;
}

function showGov(){
  return `
  <div class="show-caps show-caps-s">
    ${[
      ['数据落库', '账号、帖子、回复、协作稿、版本快照、考勤与评价全部落在 SQLite 单文件库，重启不丢；支持管理员一键下载整库一致性备份。'],
      ['权限与隐私', '访客不可读家校与校园日常数据；学生考勤、表现、互评不进全站搜索；权限变更会作废该用户已有登录凭证。'],
      ['审计留痕', '发帖、改权限、考勤登记、发起投票、采纳答案等动作写入审计日志，可按人、按时间回溯。'],
      ['检索内核', 'SQLite FTS5 + trigram 中文索引、BM25 相关度、片段高亮、短词降级与查询语法注入防护；索引异常自动回退，搜索永不失效。'],
      ['内容治理', '举报队列、版块管理、置顶精华锁定、回收站、版本回滚、信任等级与贡献徽章，形成社区自组织治理。'],
      ['无障碍与降级', '系统开启「减少动态效果」时全量降级；单文件离线版可脱离服务器独立演示，不依赖外网资源。']
    ].map(([t,d],i) => `<div class="show-cap sm">
      <div class="show-cap-n">0${i+1}</div><div class="show-cap-t">${t}</div>
      <div class="show-cap-d">${d}</div></div>`).join('')}
  </div>`;
}

function showSpread(){
  return `
  <div class="show-steps">
    ${[
      ['单校试点', '燕丹学校校内常开电脑部署，账号按岗位分级，领航教师带头发帖与公示作息。'],
      ['校内推广', '各学科组按版块开展每周一次课例研讨，班级导师用考勤与表现模块做过程性记录。'],
      ['全区复用', '六类校务数据结构与权限骨架不变，换学校只需改学部、班级与作息口径。'],
      ['案例沉淀', '用解决率、活跃度、伴随式评价数据形成典型数字应用场景与教育管理案例。']
    ].map(([t,d],i) => `<div class="show-step"><div class="show-step-n">${i+1}</div>
      <div><div class="show-step-t">${t}</div><div class="show-step-d">${d}</div></div></div>`).join('')}
  </div>
  <div class="show-note"><b>投入与用心体现在哪里</b>：版块按课标设计指导性提纲、技术求助强制可复现格式、
    投票签到服务端去重、附件按岗位分级、每一步都有审计与备份；
    这些不是装饰性功能，而是让平台能被真实教学场景长期使用、能被检查、能被推广的工程细节。</div>`;
}

Actions['show-tab'] = ds => { SHOW.tab = ds.t || 'value'; App.render(); };
