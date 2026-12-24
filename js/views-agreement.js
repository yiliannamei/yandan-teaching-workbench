/* ==========================================================
   views-agreement.js · 独立《服务与安全协议》（#/agreement）
   ----------------------------------------------------------
   面向教师、学生、家长与访客的统一服务与安全说明；
   与社区模块《nhj 社区公约》互为补充，不替代具体版务规则。
   ========================================================== */
(function(){
  'use strict';
  if(typeof window === 'undefined' || typeof Views === 'undefined') return;

  function E(s){
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function I(n){ try { return window.icon ? window.icon(n) : ''; } catch(e){ return ''; } }

  var SECTIONS = [
    { id: 'minor', ico: 'heart', t: '一、未成年人保护与家长知情同意',
      items: [
        '本平台面向北京市昌平区燕丹学校校内教学与家校协同使用。学生账号由学校管理员或教师统一创建，需经家长知情同意后方可开通；学生账号默认只读，不对外发布话题、评论或附件。',
        '涉及学生作品、活动照片、班级展示的内容，须由教师审核并脱敏后公开，不展示学生真实姓名、成绩排名、健康记录、家庭住址与联系方式。',
        '家长可在家校共育与家长通道查看本班公开通知与孩子相关反馈；发现不当公开内容，可立即向班主任或管理员举报并要求下架。'
      ]},
    { id: 'privacy', ico: 'shield', t: '二、隐私与个人信息脱敏',
      items: [
        '平台只收集履行教学与校务所必需的信息：账号姓名、岗位角色、任教 / 班级信息、发布内容与操作日志。不采集与教学无关的个人敏感信息。',
        '公开页面（学生频道、班级圈、访客导览、讨论区等）展示的内容一律按「最小必要」脱敏：隐藏手机号、证件号、家庭住址、成绩明细与家长留言。',
        '认证凭据采用服务端会话令牌，不写入可长期暴露的第三方脚本；请勿在公共电脑上保存登录状态，离开时点「退出登录」。',
        '数据保存在学校自己的服务器，按岗位分级授权；除法律要求或学校授权的管理需要外，不向校外共享个人信息。'
      ]},
    { id: 'moderate', ico: 'check', t: '三、先审后发与举报机制',
      items: [
        '教学任务、校园公告、班级圈、德育活动、家长通知等面向学生与家长的内容实行「先审后发」：教师提交后由管理员审核通过才会公开。',
        '论坛话题与讨论区遵守《nhj 社区公约》：友善表达、不发布隐私与未经核实的消息、不刷屏、不发布与学习无关的广告。',
        '办公文档、音视频与外链附件进入人工审核队列；图片与压缩包按策略自动放行，审核与退回均留痕并通知作者。',
        '任何用户发现违法违规、欺凌、泄露隐私或侵权内容，可在话题详情点「举报」或前往「审核与申诉」提交；管理员在职责范围内核查处置，支持申诉复核与回收站恢复。'
      ]},
    { id: 'attach', ico: 'folder', t: '四、附件与版权规范',
      items: [
        '单个附件上限 100MB（与公网隧道上限一致），超过 3MB 自动分片上传；禁止上传脚本、可执行程序与改扩展名伪装文件，服务端会做扩展名白名单与文件魔数校验。',
        '上传的教学课件、图片、音视频应为自己创作或已获授权使用的资源；引用他人文章、图片、影音须注明作者与出处，不得侵犯著作权与肖像权。',
        '附件按「谁上传、谁负责」登记台账与操作日志；管理员可下架违规附件、清理长期无引用的孤儿附件，清理前会生成清单快照。',
        '请勿上传含学生完整姓名与身份信息的表格、成绩单或证件扫描件；确需流转时请先在离线文件中脱敏。'
      ]},
    { id: 'ai', ico: 'bulb', t: '五、AI 助教使用边界与数据不出校',
      items: [
        '「AI 助教小丹」与 AI 备课讲评默认使用校内本地规则引擎与校本资料库，数据不出校；未获学校管理员明确开启与知情同意前，不向外部大模型发送任何师生数据。',
        '如管理员按学校审批开启外部模型，仅允许传输经脱敏的公开教学资料，严禁输入学生姓名、成绩、健康、家庭信息与校内保密文件。',
        'AI 生成内容仅作备课与学习辅助，事实、公式、引用与评价结论须由教师人工复核后使用；不得将 AI 输出直接作为成绩评定、评优或处分依据。',
        '学生不得用 AI 代写检举、考试作答或绕过作业要求；教师应引导学生说明来源、诚实使用工具。'
      ]},
    { id: 'account', ico: 'gear', t: '六、账号安全与数据备份',
      items: [
        '账号按岗位授予最小权限（教师、管理员、家长、学生、访客等），管理口令由学校统一保管，不得转借或公开传播。',
        '密码建议不少于 6 位并定期更换；发现账号异常、误删或越权访问，请立即联系管理员核查操作日志。',
        '管理员应定期通过「导出备份」生成全量 JSON 备份并妥善离线留存；服务器数据按策略备份，重要教学材料请同时保留本地副本。',
        '退出登录后，访客仅可浏览公开内容；学生与游客账号只读，不发布话题、回帖或附件。'
      ]},
    { id: 'update', ico: 'cal', t: '七、协议更新与生效日期',
      items: [
        '本协议自 2026 年 12 月 22 日起生效，适用于燕丹学校教学工作台 v31.0 封闭论坛完善版及后续兼容版本。',
        '学校可根据法律法规与教学管理需要修订本协议；修订后会在本页更新版本号与生效日期，重要变更将通过站内通知告知师生与家长。',
        '继续使用本平台即视为知悉并同意当前版本；如不同意，请停止使用并联系管理员导出个人可公开数据。'
      ]}
  ];

  Views.agreement = function(){
    var toc = SECTIONS.map(function(s){
      return '<a class="ag-toc-item" href="#ag-' + E(s.id) + '" data-act="ag-jump" data-id="' + E(s.id) + '">'
        + I(s.ico) + '<span>' + E(s.t) + '</span></a>';
    }).join('');
    var body = SECTIONS.map(function(s){
      return '<section class="card ag-sec" id="ag-' + E(s.id) + '">'
        + '<h2>' + I(s.ico) + E(s.t) + '</h2>'
        + '<ul>' + s.items.map(function(x){ return '<li>' + E(x) + '</li>'; }).join('') + '</ul>'
        + '</section>';
    }).join('');
    return '<div class="ag-page">'
      + '<div class="idn-hero">'
      +   '<div class="idn-hero-main"><div class="idn-kicker">SAFETY &amp; SERVICE · 全站统一约定</div>'
      +   '<h1>服务与安全协议</h1>'
      +   '<p>面向教师、学生、家长与访客：明确未成年人保护、隐私脱敏、内容审核、附件版权、AI 使用边界与账号安全。</p>'
      +   '<div class="idn-hero-acts">'
      +     '<button type="button" class="btn primary" data-act="route" data-route="community">阅读《nhj 社区公约》 →</button>'
      +     '<button type="button" class="btn" data-act="route" data-route="modqueue">审核与申诉</button>'
      +   '</div></div>'
      +   '<div class="idn-hero-side gov-side">'
      +     '<div class="gov-side-n"><b>v31.0</b><span>封闭论坛完善版</span></div>'
      +     '<div class="gov-side-n"><b>2026-12-22</b><span>生效日期</span></div>'
      +     '<div class="gov-side-n"><b>校内</b><span>数据留存</span></div>'
      +   '</div>'
      + '</div>'
      + '<div class="ag-grid">'
      +   '<aside class="card ag-toc"><h3>' + I('shield') + ' 协议目录</h3>' + toc
      +     '<div class="ag-toc-note">本协议与 <button type="button" class="cm-link" data-act="route" data-route="community">《nhj 社区公约》</button> 互为补充：公约约定发帖礼仪，本协议约定服务边界与安全责任。</div>'
      +   '</aside>'
      +   '<div class="ag-main">' + body
      +     '<section class="card ag-foot-card"><h3>' + I('msg') + ' 疑问与反馈</h3>'
      +     '<p>对隐私、内容处置或账号权限有疑问，请联系学校管理员，或在「审核与申诉」提交工单。</p>'
      +     '<div class="ag-foot-acts">'
      +       '<button type="button" class="btn sm" data-act="route" data-route="modqueue">提交申诉 / 举报</button>'
      +       '<button type="button" class="btn sm ghost" data-act="route" data-route="overview">返回今日校园</button>'
      +     '</div></section>'
      +   '</div>'
      + '</div>'
      + '</div>';
  };

  Actions['ag-jump'] = function(ds){
    var el = document.getElementById('ag-' + String(ds.id || '').replace(/[^a-z0-9_-]/gi, ''));
    if(el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
})();
