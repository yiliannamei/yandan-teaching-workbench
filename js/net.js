/* ==============================================================
   net.js · 服务器模式接入层
   --------------------------------------------------------------
   作用：让同一套页面既能「单机跑」，也能「连服务器多人共享」。

   设计原则：不修改已有 20 个模块的任何一行代码，
             在加载后用「包装」的方式接管三个入口：
               Views.forum   → 服务器模式下换成远端论坛
               Views.collab  → 新增协作文档页
               Views.admin   → 多一个「数据库表」标签
             连不上服务器时全部回落到原来的本地逻辑，零副作用。
   ============================================================== */

const Net = {
  mode: 'local',          // 'local' | 'server'
  token: '',
  me: null,
  info: null,
  perms: null,            // 服务端下发的权限矩阵
  /* v3.0 岗位权限组：决定发帖/回帖/附件大小分级 */
  groups: null, myGroup: '', myCaps: null, attachLimitMB: 0,
  boardMeta: {}, stages: [], subjects: [], isForumAdmin: false, forumStats: null,
  _key: 'twb_token_v2',

  /* ---- 探测：能不能连上后端 ---- */
  async probe(){
    /* file:// 打开时不可能有后端，直接走单机，省一次必然失败的请求 */
    if(location.protocol === 'file:'){ this.mode = 'local'; return false; }
    try{
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 2600);
      const r = await fetch('api/ping', { signal: ctl.signal, cache: 'no-store' });
      clearTimeout(timer);
      if(!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if(!d || !d.ok || d.mode !== 'server') throw new Error('not server');
      this.mode = 'server';
      this.info = d;
      this.token = localStorage.getItem(this._key) || '';
      return true;
    }catch(e){
      this.mode = 'local';
      this.token = '';
      return false;
    }
  },

  /* ---- 统一请求 ---- */
  async req(path, opt = {}){
    const o = {
      method: opt.method || 'GET',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store'
    };
    if(this.token) o.headers['X-Token'] = this.token;
    if(opt.body !== undefined) o.body = JSON.stringify(opt.body);
    let d = {};
    try{
      const r = await fetch('api/' + path, o);
      try{ d = await r.json(); }catch(e){ d = { ok: false, error: '返回格式异常' }; }
      d.__status = r.status;
      /* v29：并发限流不向老师弹裸 429 / 后端术语，给出可执行的中文提示 */
      if(r.status === 429 && /操作过于频繁|too many requests/i.test(d.error || '')){
        d.error = '当前咨询较集中，请稍候 2 秒重试';
      }
      if(r.status === 401 && this.token){ this.clearToken(); }
    }catch(e){
      d = { ok: false, error: '连不上服务器（' + (e.message || '网络错误') + '）', __status: 0 };
    }
    return d;
  },

  clearToken(){
    this.token = '';
    this.me = null;
    try{ localStorage.removeItem(this._key); }catch(e){}
  },

  async login(name, pwd){
    const d = await this.req('auth/login', { method: 'POST', body: { name, pwd } });
    if(d.ok){
      this.token = d.token;
      this.me = d.user;
      try{ localStorage.setItem(this._key, d.token); }catch(e){}
    }
    return d;
  },

  async register(payload){
    const d = await this.req('auth/register', { method: 'POST', body: payload });
    if(d.ok){
      this.token = d.token;
      this.me = d.user;
      try{ localStorage.setItem(this._key, d.token); }catch(e){}
    }
    return d;
  },

  async logout(){
    await this.req('auth/logout', { method: 'POST', body: {} });
    this.clearToken();
  },

  async fetchMe(){
    if(!this.token){ this.me = null; return null; }
    const d = await this.req('auth/me');
    this.me = (d.ok && d.user) ? d.user : null;
    if(!this.me) this.clearToken();
    return this.me;
  },

  /* 当前身份能不能写 */
  /* 服务端权限矩阵；单机模式回落到本地角色 */
  can(cap){
    if(this.mode !== 'server') return canWrite();
    const role = this.me ? this.me.role : 'guest';
    const set = (this.perms || {})[role] || {};
    // 与服务端一致：角色矩阵 + 权限组上限双重判定（组数据未就绪时先按矩阵放行）
    if(this.myCaps) return !!set[cap] && !!this.myCaps[cap];
    return !!set[cap];
  },

  async loadPerms(){
    if(this.mode !== 'server') return;
    const [d, g, s] = await Promise.all([this.req('perms'), this.req('groups'), this.req('forum/stats')]);
    if(d.ok) this.perms = d.perms;
    if(g.ok){
      this.groups = g.groups; this.myGroup = g.myGroup; this.myCaps = g.myCaps || {};
      // v26.0：单附件硬顶 100MB——即便岗位组额度更高，前端也按 100MB 预检
      this.attachLimitMB = Math.min(g.attachLimitMB || 0, 100) || g.attachLimitMB || 0;
      this.boardMeta = g.boardMeta || {}; this.stages = g.stages || [];
      this.subjects = g.subjects || []; this.isForumAdmin = !!g.isForumAdmin;
    }
    if(s.ok) this.forumStats = s;
  },

  groupName(){
    return (this.groups && this.groups[this.myGroup] || {}).name || this.roleLabel();
  },
  attachMB(){ return this.attachLimitMB || 0; },
  async loadStats(){
    if(this.mode !== 'server') return;
    const s = await this.req('forum/stats');
    if(s.ok) this.forumStats = s;
  },

  /* 本地教学数据（作业/成绩/素养…）只有教师和管理员能改；
     论坛的"能不能回帖"单独用 can('reply') 判断，两者不混 */
  canWrite(){
    if(this.mode !== 'server') return canWrite();
    return !!(this.me && ['admin', 'schooladmin', 'leader', 'teacher', 'tech'].indexOf(this.me.role) >= 0);
  },

  /* 附件真上传：返回服务端地址，别人打开链接就能下载 */
  async upload(file){
    /* 前端先按岗位额度预检，省得传了 100MB 才被服务端打回；服务端仍会再校验一次 */
    if(this.mode === 'server' && this.attachLimitMB && file && file.size > this.attachLimitMB * 1048576){
      return { ok: false, error: '附件 %sMB 超限：当前身份「%s」上限 %dMB'
        .replace('%s', (file.size / 1048576).toFixed(1))
        .replace('%s', this.groupName()).replace('%d', this.attachLimitMB) };
    }
    if(this.mode === 'server' && this.myCaps && !this.myCaps.attach && file){
      return { ok: false, error: '当前身份没有上传附件的权限' };
    }
    /* v25.2：超过 3MB 走分片上传（公网隧道对单次请求体约 5MB 上限，直传会被 413 打回） */
    if(this.mode === 'server' && file && file.size > 3 * 1024 * 1024){
      return this.uploadChunked(file);
    }
    const r = await fetch('api/share/file?name=' + encodeURIComponent(file.name), {
      method: 'POST',
      headers: this.token ? { 'X-Token': this.token } : {},
      body: file
    });
    let d = {};
    try{ d = await r.json(); }catch(e){ d = { ok: false, error: '上传失败（HTTP ' + r.status + '）' }; }
    /* 兜底：隧道上限比预期更小时，自动改走分片 */
    if(r.status === 413 && file && file.size > 512 * 1024 && this.mode === 'server'){
      return this.uploadChunked(file);
    }
    return d;
  },

  /* v25.2：大文件分片上传 —— 3MB 一片顺序传，服务端拼回同一个文件，返回与直传一致 {ok,name,size,url} */
  uploadChunked(file, onProgress){
    const CH = 3 * 1024 * 1024;
    const n = Math.max(1, Math.ceil(file.size / CH));
    const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const self = this;
    return new Promise(function(resolve){
      let i = 0;
      function next(){
        if(i >= n){ resolve({ ok: false, error: '上传失败' }); return; }
        const start = i * CH, end = Math.min(file.size, start + CH);
        const blob = file.slice(start, end);
        const url = 'api/share/chunk?id=' + encodeURIComponent(id) + '&i=' + i + '&n=' + n
          + '&name=' + encodeURIComponent(file.name) + '&size=' + file.size;
        try{
          const x = new XMLHttpRequest();
          x.open('POST', url, true);
          if(self.token) x.setRequestHeader('X-Token', self.token);
          x.upload.onprogress = function(e){
            if(e && e.lengthComputable && typeof onProgress === 'function'){
              const loaded = start + e.loaded;
              try{ onProgress({ loaded: loaded, total: file.size, pct: Math.max(0, Math.min(100, Math.round(loaded * 100 / file.size))) }); }catch(err){}
            }
          };
          x.onload = function(){
            let d = {};
            try{ d = JSON.parse(x.responseText || '{}'); }catch(e){}
            if(x.status >= 200 && x.status < 300 && d && d.ok){
              if(i === n - 1){ resolve(d); return; }
              i += 1; next(); return;
            }
            resolve({ ok: false, error: (d && d.error) || ('上传失败（HTTP ' + x.status + '）') });
          };
          x.onerror = function(){ resolve({ ok: false, error: '网络中断，上传失败' }); };
          x.onabort = function(){ resolve({ ok: false, error: '上传已取消' }); };
          x.send(blob);
        }catch(err){
          resolve({ ok: false, error: '浏览器不支持分片上传：' + (err && err.message || err) });
        }
      }
      next();
    });
  },

  /* v16.9：带进度的上传（XHR）。onProgress({loaded,total,pct}) 用于影音上传进度条；
     其余预检与 upload() 保持一致，返回同样的 {ok,url,name,error}。 */
  uploadXhr(file, onProgress){
    if(this.mode === 'server' && this.attachLimitMB && file && file.size > this.attachLimitMB * 1048576){
      return Promise.resolve({ ok: false, error: '附件 ' + (file.size / 1048576).toFixed(1) + 'MB 超限：当前身份「' + this.groupName() + '」上限 ' + this.attachLimitMB + 'MB' });
    }
    if(this.mode === 'server' && this.myCaps && !this.myCaps.attach && file){
      return Promise.resolve({ ok: false, error: '当前身份没有上传附件的权限' });
    }
    /* v25.2：大文件走分片（带总进度） */
    if(this.mode === 'server' && file && file.size > 3 * 1024 * 1024){
      return this.uploadChunked(file, onProgress);
    }
    const self = this;
    return new Promise(function(resolve){
      try{
        var x = new XMLHttpRequest();
        x.open('POST', 'api/share/file?name=' + encodeURIComponent(file.name), true);
        if(Net.token) x.setRequestHeader('X-Token', Net.token);
        x.upload.onprogress = function(e){
          if(e && e.lengthComputable && typeof onProgress === 'function'){
            try{ onProgress({ loaded: e.loaded, total: e.total, pct: Math.max(0, Math.min(100, Math.round(e.loaded * 100 / e.total))) }); }catch(err){}
          }
        };
        x.onload = function(){
          var d = {};
          try{ d = JSON.parse(x.responseText || '{}'); }catch(e){ d = { ok: false, error: '上传失败（HTTP ' + x.status + '）' }; }
          if(x.status === 413 && file && file.size > 512 * 1024){
            self.uploadChunked(file, onProgress).then(resolve);
            return;
          }
          if(x.status >= 200 && x.status < 300 && !d.ok){ d.ok = false; }
          else if(x.status < 200 || x.status >= 300){ d = { ok: false, error: d.error || ('上传失败（HTTP ' + x.status + '）') }; }
          resolve(d);
        };
        x.onerror = function(){ resolve({ ok: false, error: '网络中断，上传失败' }); };
        x.onabort = function(){ resolve({ ok: false, error: '上传已取消' }); };
        x.send(file);
      }catch(err){
        resolve({ ok: false, error: '浏览器不支持进度上传：' + (err && err.message || err) });
      }
    });
  },

  isAdmin(){
    return this.mode === 'server' && !!(this.me && this.me.role === 'admin');
  },

  roleLabel(){
    if(this.mode !== 'server') return '单机模式';
    if(!this.me) return '未登录';
    return { admin: '超级管理员', schooladmin: '学校管理员', leader: '学校领导', bureau: '教委领导',
             teacher: '教师', tech: '技术爱好者', family: '家长', student: '学生', guest: '访客' }[this.me.role] || this.me.role;
  },

  /* ---- 侧栏底部身份徽标 ---- */
  applyBadge(){
    const sub = $('#brand-sub');
    if(sub){
      if(this.mode === 'server'){
        sub.innerHTML = `<span style="color:var(--primary-d);font-weight:600">● 服务器共享</span>`
          + (this.me ? ` · ${esc(this.me.name)}` : ' · 未登录');
      }else{
        const s = Store.db.settings || {};
        sub.textContent = `${s.teacher || '我'} · ${s.subject || ''} · 单机本地存储`;
      }
    }
    /* 侧栏底部加一个身份条 */
    const foot = $('.side-foot') || $('#side-foot');
    let bar = $('#net-bar');
    if(!bar){
      bar = document.createElement('div');
      bar.id = 'net-bar';
      bar.className = 'net-bar';
      const host = document.querySelector('.side') || document.body;
      host.appendChild(bar);
    }
    if(this.mode === 'server'){
      const r = this.me ? this.me.role : 'guest';
      bar.innerHTML = `<span class="net-dot on"></span><span class="net-mode">服务器</span>
        <b>${esc(this.me ? this.me.name : '游客')}</b>
        <button class="net-link" data-act="${this.me ? 'net-logout' : 'net-login'}">${this.me ? '退出' : '登录'}</button>`;
    }else{
      bar.innerHTML = `<span class="net-dot"></span><span class="net-off">单机模式 · 数据在本机</span>
        <button class="net-link" data-act="net-help">怎么变成多人共享</button>`;
    }
  },

  /* ---- 启动后接管 ---- */
  async afterBoot(){
    const on = await this.probe();
    if(on){
      await this.loadPerms();
      await this.fetchMe();
      this.applyBadge();
      document.body.classList.toggle('is-guest', !this.canWrite());
      App.render();
      /* v16.1 补丁：不再自动弹全屏登录框遮挡页面。
         访客可以自由浏览全部内容与讨论区；只有在主动发帖 / 回帖 /
         私信等写入操作时才由各模块的 requireLogin 引导登录。
         顶栏的「登录 / 注册」入口始终可见，需要时点一下即可。 */
    }else{
      this.applyBadge();
    }
    /* v11.0：启动实时推送（WebSocket → SSE → 轮询自动降级） */
    if(window.Realtime && Realtime.start) setTimeout(() => Realtime.start(), 30);
  }
};
window.Net = Net;

/* ==============================================================
   登录 / 注册面板
   ============================================================== */
const LoginPanel = {
  tab: 'login',
  open(tab){
    closeModal();
    this.tab = (tab === 'register') ? 'register' : 'login';
    this.render();
  },
  render(){
    const isLogin = this.tab === 'login';
    const html = `
      <div class="modal-head"><h3>${isLogin ? '登录' : '注册新账号'}</h3>
        <button class="x" data-act="close-modal">×</button></div>
      <div class="login-wrap">
        <div class="login-hero">
          <div class="lh-t">燕丹教师工作台</div>
          <div class="lh-s">已连接校内服务器 · ${esc((Net.info && Net.info.host) || '')}</div>
          <div class="lh-list">
            <div>· 帖子、协作文档是<b>全校共享</b>的，不是各自本地</div>
            <div>· 管理员能置顶、锁帖、删帖，教师能发帖回帖</div>
            <div>· 先以游客身份浏览，发帖 / 回帖时点「登录」一步进入</div>
          </div>
          <div class="lh-stat">
            <span><b>${(Net.info && Net.info.users) || 0}</b> 位用户</span>
            <span><b>${(Net.info && Net.info.posts) || 0}</b> 篇帖子</span>
            <span><b>${(Net.info && Net.info.docs) || 0}</b> 份协作稿</span>
          </div>
        </div>
        <div class="login-form">
          <div class="login-tabs">
            <button class="login-tab ${isLogin ? 'on' : ''}" data-act="net-tab" data-tab="login">登录</button>
            <button class="login-tab ${!isLogin ? 'on' : ''}" data-act="net-tab" data-tab="register">注册</button>
          </div>
          <div class="field"><label>姓名 / 用户名</label>
            <input id="lg-name" placeholder="例如：宁老师" autocomplete="username"></div>
          <div class="field"><label>密码</label>
            <input id="lg-pwd" type="password" placeholder="至少 6 位" autocomplete="current-password"></div>
          ${isLogin ? '' : `
          <div class="field"><label>身份（九类角色）</label>
            <select id="lg-role">
              <option value="teacher">教师 — 发布教学资源 / 德育活动 / 班级内容 / 技术教程 / 投票问卷</option>
              <option value="tech">技术爱好者（教师用户）— 锅巴专区 / 电脑技术专区 / 配色坊发帖回帖</option>
              <option value="family">家长 — 查看班级通知 / 作业 / 活动 / 食堂 / 家校留言，提交请假与反馈</option>
              <option value="student">学生（需管理口令，由学校管理员或教师创建）— 查看资源 / 参与展示与投票</option>
              <option value="guest">访客 — 只读：公开新闻 / 活动 / 资源 / 工具说明</option>
              <option value="leader">学校领导（需管理口令）— 查看全校情况与统计报表，发布重要通知和批示</option>
              <option value="bureau">教委领导（需管理口令）— 授权范围内只读查看成果、活动、安全与统计数据</option>
              <option value="schooladmin">学校管理员（需管理口令）— 审核内容、发布通知、管理栏目 / 班级 / 教师 / 学生</option>
              <option value="admin">超级管理员（需管理口令）— 管理全部栏目、用户、权限、内容、文件、系统设置、日志与备份</option>
            </select></div>
          <div class="field"><label>任教学科（选填）</label>
            <input id="lg-subject" placeholder="例如：科学"></div>
          <div class="field" id="lg-code-wrap" style="display:none"><label>管理口令</label>
            <input id="lg-code" placeholder="向管理员索取，或看 server 窗口打印">
            <div class="hint">口令在启动服务的那个黑窗口里会打印，也存在 data/admin_code.txt</div></div>`}
          <div id="lg-msg" class="login-msg"></div>
          <button class="btn primary lg-submit" data-act="net-submit">${isLogin ? '登录' : '注册并进入'}</button>
          ${isLogin ? '<button class="btn sm demo-login" data-act="net-demo" style="width:100%;margin-top:8px">填入管理员姓名（口令看 data/admin_code.txt）</button>' : ''}
          <div class="login-foot">
            <button class="btn sm ghost" data-act="net-skip">先以游客身份看看</button>
            <button class="btn sm ghost" data-act="route" data-route="agreement">《服务与安全协议》</button>
          </div>
        </div>
      </div>`;
    openModal(html, true);
    const role = $('#lg-role');
    if(role){
      role.addEventListener('change', () => {
        const w = $('#lg-code-wrap');
        if(w) w.style.display = ['admin', 'schooladmin', 'leader', 'bureau', 'student'].indexOf(role.value) >= 0 ? '' : 'none';
      });
    }
    const pwd = $('#lg-pwd');
    if(pwd) pwd.addEventListener('keydown', e => { if(e.key === 'Enter') Actions['net-submit'](); });
  },
  msg(t, bad){
    const el = $('#lg-msg');
    if(el){ el.textContent = t; el.className = 'login-msg' + (bad ? ' bad' : ''); }
  }
};

Actions['net-login'] = () => LoginPanel.open('login');
Actions['net-tab'] = ds => { LoginPanel.tab = ds.tab; LoginPanel.render(); };
/* 演示账号一键填入：只填输入框，仍需点登录，避免误操作直接进入管理身份 */
Actions['net-demo'] = () => {
  /* 公网安全：只填姓名，不在前端硬编码任何口令（口令只在服务端 data/admin_code.txt） */
  const n = $('#lg-name');
  if(n){ n.value = '管理员'; n.focus(); }
  const p = $('#lg-pwd');
  if(p){ p.value = ''; p.focus(); }
  LoginPanel.msg('已填入姓名「管理员」，请输入管理口令（启动窗口打印，或见 data/admin_code.txt）', false);
};
Actions['net-skip'] = () => { closeModal(); toast('以访客身份浏览：可查看公开的新闻、活动、资源与工具说明；发帖回帖请点右上角「登录」'); };
Actions['net-logout'] = async () => {
  await Net.loadPerms();
  await Net.logout();
  Net.applyBadge();
  document.body.classList.add('is-guest');
  App.render();
  Social && (Social.loaded = false, Social.members = null);
  if(window.Realtime && Realtime.identify) Realtime.identify();
  toast('已退出登录，可换其他教师账号登录');
  LoginPanel.open('login');
};
Actions['net-help'] = () => {
  textModal({ title: '怎么变成多人共享', html: `
    <div class="stack">
      <div>现在是<b>单机模式</b>：数据存在你这台电脑的浏览器里，别人看不到。</div>
      <div style="margin-top:8px">要变成「同一办公室的人都能看见」：</div>
      <div class="help-steps">
        <div><b>1</b> 在解压后的文件夹里双击 <code>start.bat</code>（或命令行 <code>python server.py</code>）</div>
        <div><b>2</b> 看黑窗口打印的地址，形如 <code>http://192.168.x.x:5173</code></div>
        <div><b>3</b> 把地址发给同事，他们打开后注册账号，就能看到同一批帖子和协作稿</div>
        <div><b>4</b> 管理口令也在那个窗口里，注册管理员账号时用</div>
      </div>
      <div style="margin-top:10px;font-size:12.5px;color:var(--muted)">
        注意：必须连同一个 Wi-Fi / 校内网；关掉黑窗口服务就停了。
      </div>
    </div>` });
};
Actions['net-submit'] = async () => {
  const name = ($('#lg-name') || {}).value || '';
  const pwd = ($('#lg-pwd') || {}).value || '';
  const role = ($('#lg-role') || {}).value || 'teacher';
  const code = ($('#lg-code') || {}).value || '';
  const subject = ($('#lg-subject') || {}).value || '';
  if(!name.trim()) return LoginPanel.msg('请填姓名', true);
  if(pwd.length < 6) return LoginPanel.msg('密码至少 6 位', true);
  LoginPanel.msg('正在提交…');
  const d = LoginPanel.tab === 'login'
    ? await Net.login(name.trim(), pwd)
    : await Net.register({ name: name.trim(), pwd, role, code: code.trim(), subject: subject.trim() });
  if(!d.ok) return LoginPanel.msg(d.error || '失败', true);
  closeModal();
  await Net.loadPerms();
  Net.applyBadge();
  document.body.classList.toggle('is-guest', !Net.canWrite());
  /* 登录后重置社区缓存：游客阶段只存在内存里的示例帖，会在登录状态下重新加载并写入服务器 */
  if(window.Social){ Social.loaded = false; Social._loading = null; Social._seedSaved = false; Social.members = null; }
  App.render();
  if(window.Realtime && Realtime.identify) Realtime.identify();
  toast(`已登录：${d.user.name}（${Net.roleLabel()}）`);
  /* 登录后自动续接：游客阶段想发起的话题 / 想回帖的动作在这里恢复 */
  if(window.Discuss && Discuss.resume) Discuss.resume();
};

/* ==============================================================
   远端论坛
   ============================================================== */
const SF = {
  posts: [],
  loaded: false,
  loading: false,
  detail: null,
  draftAttach: [],
  guestName: '',
  q: '',
  board: 'all',
  sort: 'new',
  limit: 20,
  page: 1,
  total: 0,
  all: 0,
  pages: 1,
  boards: [],
  async load(force){
    if(this.loading) return;
    if(this.loaded && !force) return;
    this.loading = true;
    await this.req_posts();
    this.loading = false;
    App.render();
  },
  async req_posts(){
    const qs = 'posts?page=' + (this.page || 1) + '&limit=' + (this.limit || 20)
      + '&sort=' + encodeURIComponent(this.sort || 'new')
      + '&board=' + encodeURIComponent(this.board || 'all')
      + (String(this.q || '').trim() ? '&q=' + encodeURIComponent(String(this.q).trim()) : '');
    const d = await Net.req(qs);
    if(d.ok){
      this.posts = d.posts || [];
      this.total = d.total != null ? d.total : this.posts.length;
      this.all = d.all != null ? d.all : this.total;
      this.pages = d.pages || 1;
      this.boards = d.boards || [];
      this.loaded = true;
    }else { toast(d.error || '加载失败'); }
    return d;
  },
  async open(id){
    const d = await Net.req('posts/' + id);
    if(!d.ok){ toast(d.error || '打不开'); return; }
    this.detail = d.post;
    App.render();
  },
  close(){ this.detail = null; App.render(); }
};

Views.forumServer = () => {
  if(SF.detail) return forumServerDetail(SF.detail);
  if(!SF.loaded && !SF.loading){ SF.load(); }
  const canW = Net.can('post');
  const canR = Net.can('reply');
  const hasQ = String(SF.q || '').trim() !== '';
  const board = SF.board || 'all';
  const boards = (SF.boards && SF.boards.length) ? SF.boards
    : [...new Set(SF.posts.map(p => p.board).filter(Boolean))].map(b => ({ name: b, n: 0 }));
  const total = SF.total || SF.posts.length;
  const page = SF.page || 1, pages = Math.max(1, SF.pages || 1);

  const rows = SF.posts.map(p => `
    <div class="row" data-act="sf-open" data-id="${esc(p.id)}" style="cursor:pointer">
      <div class="row-main">
        <div class="row-t">
          ${p.pinned ? tag('置顶', 'g') : ''}${p.essence ? tag('精华', 'g') : ''}${p.locked ? tag('已锁', 'w') : ''}
          ${esc(p.title)}
        </div>
        <div class="row-s">
          ${esc(p.author)} · ${esc((p.createdAt || '').replace('T', ' ').slice(0, 16))}
          · ${esc(p.board)} · <b>${p.replies || 0}</b> 回复 · ${p.views || 0} 浏览
          ${p.likes ? ' · ♥ ' + p.likes : ''}
          ${(p.attach || []).length ? ' · 📎 ' + p.attach.length : ''}
        </div>
        ${(p.tags || []).length ? `<div style="margin-top:4px">${p.tags.map(t => tag(t)).join(' ')}</div>` : ''}
      </div>
      <div class="row-act">
        <button class="btn sm ${p.locked ? 'ghost' : ''}" data-act="sf-open" data-id="${esc(p.id)}">${p.locked ? '查看' : (canR ? '回帖' : '查看')}</button>
      </div>
    </div>`).join('');

  const sorts = [['new', '最新'], ['hot', '最热'], ['reply', '回复多'], ['like', '赞多']];

  return `
  <div class="page">
    <div class="page-head">
      <div>
        <h1>互动教研 <span class="srv-chip">服务器共享</span></h1>
        <div class="page-sub">这里的帖子全校可见 —— 同一服务器上的人刷新就能看到${canR && !Net.me ? '，不登录也能回帖' : ''}</div>
      </div>
      <div class="page-act">
        ${canW ? `<button class="btn primary" data-act="sf-new">+ 发起讨论</button>`
               : `<span class="role-badge ${canR ? 'r-teacher' : 'r-guest'}">${canR ? '访客可回帖' : '访客只读'}</span>`
                 + (Net.me ? '' : `<button class="btn primary" data-act="net-login">登录后发起讨论</button>`)}
        <button class="btn ghost" data-act="sf-refresh">刷新</button>
      </div>
    </div>

    <div class="card">
      <div class="card-h" style="align-items:flex-start;flex-wrap:wrap;gap:10px">
        <div class="card-t">全部讨论 <small>${total} 帖${hasQ ? '（搜到）' : ''}${pages > 1 ? ' · 第 ' + page + '/' + pages + ' 页' : ''}</small></div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <div class="fsearch">${icon('search')}
            <input id="sf-q" placeholder="搜标题、正文、作者…" value="${esc(SF.q || '')}">
          </div>
          <div class="row-s">${SF.loading ? '加载中…' : '每 15 秒自动刷新'}</div>
        </div>
      </div>
      <div class="board-chips">
        <button class="bchip ${board === 'all' ? 'on' : ''}" data-act="sf-board" data-board="all">全部 ${SF.all || SF.total || 0}</button>
        ${boards.map(b => `<button class="bchip ${board === b.name ? 'on' : ''}" data-act="sf-board" data-board="${esc(b.name)}">${esc(b.name)} ${b.n || 0}</button>`).join('')}
        <span style="flex:1"></span>
        ${sorts.map(([k, t]) => `<button class="bchip ${SF.sort === k ? 'on' : ''}" data-act="sf-sort" data-s="${k}">${t}</button>`).join('')}
      </div>
      ${rows ? `<div class="rows">${rows}</div>` : emptyBox(hasQ ? '没有搜到，换个词试试' : '服务器上还没有帖子' + (canW ? '，点右上角「+ 发起讨论」写第一条' : ''))}
      ${pages > 1 ? `<div class="pager">
        <button class="btn sm ghost" data-act="sf-page" data-p="${page - 1}" ${page <= 1 ? 'disabled' : ''}>上一页</button>
        <span class="row-s">第 ${page} / ${pages} 页</span>
        <button class="btn sm ghost" data-act="sf-page" data-p="${page + 1}" ${page >= pages ? 'disabled' : ''}>下一页</button>
      </div>` : ''}
    </div>
  </div>`;
};

let _sfTimer = null;
document.addEventListener('input', e => {
  if(!e.target || e.target.id !== 'sf-q') return;
  SF.q = e.target.value;
  if(_sfTimer) clearTimeout(_sfTimer);
  _sfTimer = setTimeout(async () => {
    SF.page = 1;
    await SF.req_posts();
    App.render();
    const el = $('#sf-q');
    if(el){ el.focus(); el.selectionStart = el.value.length; }
  }, 420);
});

Actions['sf-board'] = async ds => {
  SF.board = ds.board;
  SF.page = 1;
  await SF.req_posts();
  App.render();
};
Actions['sf-sort'] = async ds => {
  SF.sort = ds.s || 'new';
  SF.page = 1;
  await SF.req_posts();
  App.render();
};
Actions['sf-page'] = async ds => {
  const p = Number(ds.p || 1);
  if(p < 1 || p > (SF.pages || 1)) return;
  SF.page = p;
  await SF.req_posts();
  App.render();
  window.scrollTo(0, 0);
};

/* ---- v5.0 附件在线预览：能直接在页面里看的类型 ----
   和白名单在服务端的 INLINE_EXT / INLINE_TEXT_EXT 一一对应，
   服务端没放行的类型（html/svg/docx…）这里也不会给「预览」按钮，
   避免出现「点了预览却变成下载」的困惑。 */
const PV_EXT = {
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico'],
  pdf:   ['pdf'],
  video: ['mp4', 'webm', 'ogv', 'm4v', 'mov'],
  audio: ['mp3', 'wav', 'm4a', 'ogg', 'aac'],
  text:  ['txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'log', 'py', 'js',
          'css', 'java', 'c', 'h', 'ini', 'yml', 'yaml', 'xml', 'sql', 'bat', 'sh']
};
function pvKind(name){
  const ext = String(name || '').toLowerCase().split('.').pop();
  return Object.keys(PV_EXT).find(k => PV_EXT[k].indexOf(ext) >= 0) || '';
}
/* 附件地址带上令牌：下载走的是「下载资源」权限，没登录的访客在权限收紧后会 403 */
function pvUrl(url, inline){
  let u = String(url || '');
  /* 追加参数必须基于已拼接的 u 判断分隔符，否则 t 与 inline 同时追加时
     会拼出 "?t=xxx?inline=1"，inline=1 被吞进 t 的参数值而不生效。 */
  if (Net.token) u += (u.indexOf('?') > -1 ? '&' : '?') + 't=' + encodeURIComponent(Net.token);
  if (inline) u += (u.indexOf('?') > -1 ? '&' : '?') + 'inline=1';
  return u;
}

/* v26.1 附件缩略图：图片 / 视频封面走 /api/thumb，失败 onerror 回退原图。 */
function attThumbUrl(url){
  const tk = Net.token ? '&t=' + encodeURIComponent(Net.token) : '';
  return '/api/thumb?url=' + encodeURIComponent(String(url || '')) + '&w=320&h=240' + tk;
}
function attThumbFallback(url){
  /* <img> 请求不会带 X-Token，回退原图同样要拼 &t= 才不会 403 */
  const u = pvUrl(String(url || ''), true);
  return ' data-fallback="' + esc(u) + '"';
}
document.addEventListener('error', function(e){
  const img = e && e.target;
  if(!img || img.tagName !== 'IMG') return;
  const fb = img.getAttribute('data-fallback');
  if(!fb) return;
  img.removeAttribute('data-fallback');
  if(img.getAttribute('src') !== fb) img.src = fb;
}, true);
function attIsVideo(a){
  const name = String((a && a.name) || '');
  return /\.(mp4|webm|mov|m4v|mkv|ogv)(\?|$)/i.test(name)
    || !!(a && a.kind === 'media' && !/\.(mp3|wav|m4a|ogg|aac|flac)(\?|$)/i.test(name));
}
function attChips(list){
  if(!list || !list.length) return '';
  return `<div class="att-chips">${list.map(a => {
    const href = a.url ? esc(a.url) : '';
    if(!href){
      return `<span class="att-pair"><span class="att-chip">📎 ${esc(a.name)}<i>${Attach.fmtSize(a.size)} · 仅本机</i></span></span>`;
    }
    const k = pvKind(a.name);
    const video = attIsVideo(a);
    const thumb = (k === 'image' || video) ? `<span class="att-chip-cover">`
      + `<img src="${esc(attThumbUrl(a.url))}" alt="" loading="lazy"${attThumbFallback(a.url)}>`
      + (video ? '<span class="att-chip-play" aria-hidden="true"></span>' : '')
      + `</span>` : '<span class="att-ico">📎</span>';
    return `<span class="att-pair"><a class="att-chip" href="${href}" target="_blank" rel="noopener">${thumb}${esc(a.name)}<i>${Attach.fmtSize(a.size)}</i></a>${
      k ? `<button type="button" class="att-pv" data-act="att-preview" data-url="${href}"
        data-name="${esc(a.name)}" data-kind="${k}" title="不下载，直接在这里看">预览</button>` : ''}</span>`;
  }).join('')}</div>`;
}

/* 预览弹窗：图片/PDF/音视频/文本各用各的查看方式，都是浏览器原生能力，不引第三方库 */
Actions['att-preview'] = async ds => {
  const name = ds.name || '附件';
  const url = pvUrl(ds.url, true);
  const kind = ds.kind || pvKind(name);
  let inner = '';
  if(kind === 'image'){
    inner = `<img class="pv-img" src="${esc(url)}" alt="${esc(name)}">`;
  } else if(kind === 'pdf'){
    inner = `<iframe class="pv-frame" src="${esc(url)}" title="${esc(name)}"></iframe>`;
  } else if(kind === 'video'){
    inner = `<video class="pv-vid" src="${esc(url)}" controls playsinline preload="metadata"></video>`;
  } else if(kind === 'audio'){
    inner = `<audio class="pv-aud" src="${esc(url)}" controls preload="metadata"></audio>`;
  } else if(kind === 'text'){
    inner = `<pre class="pv-pre" id="pv-pre">正在读取…</pre>`;
  } else {
    inner = `<div class="empty">这种格式浏览器不能直接显示，点下面的「下载」用本地软件打开。</div>`;
  }
  openModal(`<div class="modal-head"><h3>${esc(name)}</h3>
      <button class="x" data-act="close-modal">×</button></div>
    <div class="pv-body">${inner}</div>
    <div class="modal-foot pv-foot">
      <span class="pv-hint">预览用浏览器原生渲染，不会改动文件</span>
      <a class="btn sm ghost" href="${esc(pvUrl(ds.url, false))}" target="_blank" rel="noopener">新窗口打开</a>
      <a class="btn sm" href="${esc(pvUrl(ds.url, false))}" download="${esc(name)}">下载</a>
      <button class="btn sm ghost" data-act="close-modal">关闭</button>
    </div>`, true);

  if(kind === 'text'){
    const pre = document.getElementById('pv-pre');
    try{
      const r = await fetch(url, { cache: 'no-store' });
      if(!r.ok) throw new Error('HTTP ' + r.status);
      let txt = await r.text();
      if(txt.length > 200000) txt = txt.slice(0, 200000) + '\n\n…（文件较大，只显示前 20 万字符，完整内容请下载）';
      if(pre) pre.textContent = txt || '（空文件）';
    }catch(e){
      if(pre) pre.textContent = '读取失败：' + (e.message || '网络错误') + '\n可以点下面「下载」用本地软件打开。';
    }
  }
};

function forumServerDetail(p){
  const reps = p.replyList || [];
  const canReply = Net.can('reply');
  const canAttach = Net.can('attach');
  const isAdmin = Net.isAdmin();
  const draft = SF.draftAttach || [];
  const myName = Net.me ? Net.me.name : '';
  const isMine = !!(Net.me && Net.me.name === p.author);
  const canEdit = isAdmin || Net.isForumAdmin || (isMine && Net.can('post'));
  const canRevs = isAdmin || Net.isForumAdmin || isMine;

  return `
  <div class="page">
    <div class="page-head">
      <div>
        <button class="btn sm ghost" data-act="sf-close" style="margin-bottom:6px">← 返回列表</button>
        <h1>${p.pinned ? tag('置顶', 'g') + ' ' : ''}${p.essence ? tag('精华', 'g') + ' ' : ''}${p.solved ? '<span class="sf-solved">✓ 已解决</span> ' : ''}${esc(p.title)}</h1>
        <div class="page-sub">${esc(p.author)} · ${esc((p.createdAt || '').replace('T', ' ').slice(0, 16))} · ${esc(p.board)} · ${p.views || 0} 浏览${p.locked ? ' · 已锁定' : ''}</div>
      </div>
      <div class="page-act">
        ${(isAdmin || isMine) ? `<button class="btn sm ghost" data-act="sf-solve" data-id="${esc(p.id)}">${p.solved ? '取消已解决' : '标记已解决'}</button>` : ''}
        ${canEdit ? `<button class="btn sm ghost" data-act="sf-edit" data-id="${esc(p.id)}">编辑</button>` : ''}
        ${canRevs ? `<button class="btn sm ghost" data-act="sf-revs" data-id="${esc(p.id)}">历史版本</button>` : ''}
        ${isAdmin ? `
          <button class="btn sm ghost" data-act="sf-op" data-op="pin" data-id="${esc(p.id)}">${p.pinned ? '取消置顶' : '置顶'}</button>
          <button class="btn sm ghost" data-act="sf-op" data-op="lock" data-id="${esc(p.id)}">${p.locked ? '解锁' : '锁帖'}</button>
          <button class="btn sm ghost" data-act="sf-op" data-op="del" data-id="${esc(p.id)}">删除</button>` : ''}
      </div>
    </div>

    <div class="card">
      <div class="sf-body">${esc(p.body || '').replace(/\n/g, '<br>')}</div>
      ${attChips(p.attach)}
      ${(p.tags || []).length ? `<div style="margin-top:10px">${p.tags.map(t => tag(t)).join(' ')}</div>` : ''}
      <div class="sf-actions">
        <button class="sf-act ${p.liked ? 'on' : ''}" data-act="sf-like" data-id="${esc(p.id)}">
          <span class="sf-ico">♥</span><b>${p.likes || 0}</b><span>${p.liked ? '已赞' : '有用'}</span>
        </button>
        <button class="sf-act ${p.marked ? 'on' : ''}" data-act="sf-mark" data-id="${esc(p.id)}">
          <span class="sf-ico">${p.marked ? '★' : '☆'}</span><span>${p.marked ? '已收藏' : '收藏'}</span>
        </button>
        <button class="sf-act" data-act="sf-report" data-id="${esc(p.id)}" data-kind="post">
          <span class="sf-ico">⚑</span><span>举报</span>
        </button>
        <button class="sf-act" data-act="sp-inpost" data-id="${esc(p.id)}">
          <span class="sf-ico">⌕</span><span>在本帖内搜</span>
        </button>
        ${(Net.me && (isAdmin || Net.me.role === 'teacher')) ? `
        <button class="sf-act" data-act="sf-op" data-op="essence" data-id="${esc(p.id)}">
          <span class="sf-ico">✦</span><span>${p.essence ? '取消精华' : '标为精华'}</span>
        </button>` : ''}
      </div>
    </div>

    <div class="card" style="margin-top:12px">
      <div class="card-h"><div class="card-t">回复 <small>${reps.length} 条</small></div></div>
      ${reps.length ? `<div class="sf-reps">${reps.map(r => `
        <div class="sf-rep ${p.accepted && p.accepted === r.id ? 'best' : ''}">
          <div class="sf-rep-h"><b>${esc(r.author)}</b>
            ${r.guest ? '<span class="guest-tag">访客</span>' : ''}
            ${p.accepted && p.accepted === r.id ? '<span class="sf-best">✓ 最佳答案</span>' : ''}
            <span class="row-s">${esc((r.createdAt || '').replace('T', ' ').slice(0, 16))}</span>
            ${(isAdmin || (Net.me && Net.me.name === p.author)) ? `<button class="btn xs ghost" data-act="sf-accept" data-rid="${esc(r.id)}" data-id="${esc(p.id)}">${p.accepted === r.id ? '取消采纳' : '采纳为答案'}</button>` : ''}
            ${(isAdmin || r.mine) ? `<button class="btn xs ghost" data-act="sf-reply-edit" data-rid="${esc(r.id)}" data-pid="${esc(p.id)}">改</button>` : ''}
            ${(isAdmin || r.mine) ? `<button class="btn xs ghost" data-act="sf-op" data-op="reply-del" data-rid="${esc(r.id)}" data-id="${esc(p.id)}">删除</button>` : ''}
            <button class="btn xs ghost" data-act="sf-report" data-id="${esc(r.id)}" data-kind="reply">举报</button>
          </div>
          <div class="sf-rep-b">${esc(r.body || '').replace(/\n/g, '<br>').replace(/@([\u4e00-\u9fa5A-Za-z0-9_·]{1,20})/g, '<span class="at">@$1</span>')}</div>
          ${attChips(r.attach)}
        </div>`).join('')}</div>` : emptyBox('还没有回复')}
    </div>

    <div class="card" style="margin-top:12px">
      ${p.locked ? `
        <div class="lock-tip">🔒 该帖已锁定，暂停回复${isAdmin ? '（管理员可解锁）' : ''}</div>` :
        (canReply ? `
        <div class="card-t" style="margin-bottom:10px">写下你的看法${Net.me ? '' : '<small> · 未登录也可以回，署名后立即生效</small>'}</div>
        ${Net.me ? '' : `<input id="sf-reply-name" class="guest-name" maxlength="16" placeholder="你的称呼（如：三(1)班家长，可留空）" value="${esc(SF.guestName || '')}">`}
        <div class="reply-box">
          <textarea id="sf-reply-text" placeholder="可以从这三处入手：你试过什么 · 效果如何 · 还有什么没想通"></textarea>
          <div class="rb-bar">
            ${canAttach ? `<button class="btn sm ghost" data-act="sf-attach" data-scope="reply">📎 添加附件</button>` : ''}
            <span class="rb-hint">${draft.length ? `已选 ${draft.length} 个附件` : '回复立即对全校可见'}</span>
            <button class="btn primary sm" data-act="sf-reply" data-id="${esc(p.id)}">发表回复</button>
          </div>
          ${attChips(draft)}
        </div>` : `<div class="lock-tip">当前身份没有回帖权限（管理员可在后台开放）</div>`)}
    </div>
  </div>`;
}

/* v2.2 问答闭环：发帖人/管理员可标记已解决、采纳某条回复为最佳答案 */
Actions['sf-solve'] = async ds => {
  const d = await Net.req('posts/' + ds.id + '/solve', { method: 'POST', body: {} });
  if(!d.ok){ toast(d.error || '操作失败'); return; }
  toast(d.solved ? '已标记为「已解决」' : '已取消已解决');
  await SF.open(ds.id);
};
Actions['sf-accept'] = async ds => {
  const d = await Net.req('posts/' + ds.id + '/accept', { method: 'POST', body: { rid: ds.rid } });
  if(!d.ok){ toast(d.error || '操作失败'); return; }
  toast(d.accepted ? '已采纳为最佳答案，对方会收到站内提醒' : '已取消采纳');
  await SF.open(ds.id);
};

Actions['sf-refresh'] = async () => { await SF.req_posts(); App.render(); toast('已刷新'); };
Actions['sf-open'] = ds => SF.open(ds.id);
Actions['sf-close'] = () => SF.close();
Actions['sf-new'] = () => {
  if(!Net.can('post')) return toast('当前身份不能发起新话题');
  formModal({
    title: '发起讨论',
    fields: [
      { k: 'title', label: '标题', req: true, ph: '一句话说清你想请教什么', span: true },
      { k: 'board', label: '板块', type: 'select', options: ['教学研讨', '实验教学', '跨学科', '技术求助', '资源共享'] },
      { k: 'tags', label: '标签', ph: '用逗号分隔，如：三年级,观察' },
      { k: 'body', label: '正文', type: 'textarea', ph: '把情况说具体一点，别人才能帮上忙', span: true }
    ],
    submitText: '发布',
    onSave: async v => {
      const d = await Net.req('posts', { method: 'POST', body: {
        title: v.title, body: v.body, board: v.board,
        tags: String(v.tags || '').split(/[,，]/).map(s => s.trim()).filter(Boolean)
      }});
      if(!d.ok) return toast(d.error || '发布失败');
      await SF.req_posts();
      App.render();
      toast('已发布，全校可见');
    }
  });
};
Actions['sf-reply'] = async ds => {
  const el = $('#sf-reply-text');
  const txt = el ? el.value.trim() : '';
  if(!txt) return toast('回复不能为空');
  const nameEl = $('#sf-reply-name');
  if(nameEl) SF.guestName = nameEl.value.trim();
  /* 无附件时不带 attach 字段：既省一次附件策略查询，也避免旧版后端在 _DB_LOCK 内重入 */
  const body = { body: txt };
  const draftAtt = SF.draftAttach || [];
  if(draftAtt.length) body.attach = draftAtt;
  if(!Net.me) body.guestName = SF.guestName;
  const d = await Net.req('posts/' + ds.id + '/reply', { method: 'POST', body });
  if(!d.ok) return toast(d.error || '回复失败');
  SF.draftAttach = [];
  await SF.open(ds.id);
  const box = $('#sf-reply-text');
  if(box) box.value = '';
  App.render();
  toast('已回复，全校可见');
};

/* 回复框里加附件：真上传到服务器，别人点链接就能下载 */
Actions['sf-attach'] = async () => {
  const f = await Attach.pick();
  if(!f) return;
  /* 与服务端 MAX_UPLOAD(100MB) 及 forum-attach.js 的预检保持一致；
     岗位额度更低时按岗位额度走，不再硬编码 40MB。 */
  var capMB = Net.attachMB && Net.attachMB() ? Math.min(Net.attachMB(), 100) : 100;
  if(f.size > capMB * 1024 * 1024) return toast('单个附件不超过 ' + capMB + 'MB');
  toast('正在上传…');
  const d = await Net.upload(f);
  if(!d.ok) return toast(d.error || '上传失败');
  SF.draftAttach = (SF.draftAttach || []).concat([{
    name: d.name || f.name, size: f.size || d.size || 0,
    type: f.type || '', url: d.url
  }]);
  App.render();
  toast('附件已上传');
};

Actions['sf-edit'] = ds => {
  const p = SF.detail;
  if(!p) return;
  const boards = (SF.boards && SF.boards.length)
    ? SF.boards.map(b => b.name || b).filter(Boolean)
    : ['教学研讨', '实验教学', '跨学科', '技术求助', '资源共享'];
  if(p.board && boards.indexOf(p.board) < 0) boards.unshift(p.board);
  formModal({
    title: '编辑帖子',
    fields: [
      { k: 'title', label: '标题', req: true, span: true },
      { k: 'board', label: '板块', type: 'select', options: boards },
      { k: 'tags', label: '标签', ph: '用逗号分隔，如：三年级,观察' },
      { k: 'body', label: '正文', type: 'textarea', req: true, span: true }
    ],
    values: { title: p.title, board: p.board, tags: (p.tags || []).join(', '), body: p.body },
    submitText: '保存',
    wide: true,
    onSave: async v => {
      /* v26.1：统一走 PUT /api/posts/<id>，服务端生成历史版本与 diff 统计 */
      const d = await Net.req('posts/' + encodeURIComponent(ds.id), { method: 'PUT', body: {
        title: v.title, body: v.body,
        tags: String(v.tags || '').split(/[,，]/).map(s => s.trim()).filter(Boolean),
        board: v.board
      }});
      if(!d.ok) return toast(d.error || '保存失败');
      await SF.open(ds.id);
      SF.loaded = false;
      await SF.req_posts();
      App.render();
      if(d.diff_add != null || d.diff_del != null){
        toast('已保存，变更 +' + (d.diff_add || 0) + ' / -' + (d.diff_del || 0) + ' 行');
      }else{
        toast('已保存');
      }
    }
  });
};

/* v26.1 历史版本：列表 → 单版本 unified diff。所有文本逐行 esc 后再拼 DOM。 */
function sfDiffHtml(diff){
  const lines = String(diff == null ? '' : diff).split(/\r?\n/);
  return lines.map(line => {
    const cls = line.indexOf('@@') === 0 ? ' hunk'
      : line.charAt(0) === '+' ? ' add'
      : line.charAt(0) === '-' ? ' del' : '';
    return `<span class="dl${cls}">${esc(line)}</span>`;
  }).join('');
}
Actions['sf-revs'] = async ds => {
  const id = ds.id || (SF.detail && SF.detail.id);
  if(!id) return;
  const d = await Net.req('posts/' + encodeURIComponent(id) + '/revs');
  if(!d.ok) return toast(d.error || '读取历史版本失败');
  const revs = d.revs || [];
  const list = revs.length ? `<div class="post-revs">${revs.map(r => `
    <button type="button" class="post-rev" data-act="sf-rev-view" data-id="${esc(id)}" data-rev="${esc(r.rev)}">
      <span class="pr-v">r${esc(r.rev)}</span>
      <span class="pr-m"><b>${esc(r.title || SF.detail && SF.detail.title || '')}</b>
        <i>${esc(r.at || '')} · ${esc(r.by_name || r.by || '佚名')}</i></span>
      <span class="pr-d">+${esc(r.diff_add || 0)} / -${esc(r.diff_del || 0)}</span>
    </button>`).join('')}</div>`
    : `<div class="empty">尚无编辑记录，当前为初始版本</div>`;
  openModal(`<div class="modal-head"><h3>历史版本</h3>
      <button class="x" data-act="close-modal">×</button></div>
    <div class="stack">${list}
      <div class="row-s">点任一版本查看改动；${revs.length ? '当前版本 r' + esc(revs[0].rev) : '当前为初始版本'}</div></div>
    <div class="modal-foot"><button class="btn" data-act="close-modal">关闭</button></div>`, true);
};
Actions['sf-rev-view'] = async ds => {
  const d = await Net.req('posts/' + encodeURIComponent(ds.id) + '/revs/' + encodeURIComponent(ds.rev));
  if(!d.ok) return toast(d.error || '读取版本失败');
  openModal(`<div class="modal-head"><h3>版本 r${esc(d.rev != null ? d.rev : ds.rev)} · 改动明细</h3>
      <button class="x" data-act="close-modal">×</button></div>
    <div class="stack"><pre class="post-diff">${sfDiffHtml(d.diff || '')}</pre></div>
    <div class="modal-foot"><button class="btn" data-act="sf-revs" data-id="${esc(ds.id)}">返回版本列表</button>
      <button class="btn primary" data-act="close-modal">关闭</button></div>`, true);
};
Actions['sf-op'] = async ds => {
  const body = { op: ds.op };
  if(ds.rid) body.rid = ds.rid;
  const d = await Net.req('posts/' + ds.id + '/op', { method: 'POST', body });
  if(!d.ok) return toast(d.error || '操作失败');
  if(ds.op === 'del'){ SF.detail = null; await SF.req_posts(); }
  else await SF.open(ds.id);
  App.render();
  toast('已完成');
};

/* ---- 点赞 / 收藏 / 举报 / 改回复（v2.1） ---- */
Actions['sf-like'] = async ds => {
  if(!Net.me) return LoginPanel.open('login');
  const d = await Net.req('posts/' + ds.id + '/like', { method: 'POST', body: {} });
  if(!d.ok) return toast(d.error || '操作失败');
  if(SF.detail && SF.detail.id === ds.id){
    SF.detail.likes = d.likes;
    SF.detail.liked = !!d.liked;
  }
  const p = SF.posts.find(x => x.id === ds.id);
  if(p){ p.likes = d.likes; p.liked = !!d.liked; }
  App.render();
  toast(d.liked ? '已点赞' : '已取消点赞');
};

Actions['sf-mark'] = async ds => {
  if(!Net.me) return LoginPanel.open('login');
  const d = await Net.req('posts/' + ds.id + '/bookmark', { method: 'POST', body: {} });
  if(!d.ok) return toast(d.error || '操作失败');
  if(SF.detail && SF.detail.id === ds.id){ SF.detail.marked = !!d.marked; }
  App.render();
  toast(d.marked ? '已收藏，在「我的主页」里能找到' : '已取消收藏');
};

Actions['sf-report'] = ds => {
  formModal({
    title: '举报这条内容',
    fields: [
      { k: 'reason', label: '原因', type: 'select', span: true,
        options: ['广告灌水', '与教学无关', '人身攻击', '涉嫌侵权', '重复发帖', '其他'] },
      { k: 'detail', label: '补充说明（选填）', type: 'textarea', span: true,
        ph: '写清楚哪一句有问题，管理员处理更快' }
    ],
    values: { reason: '广告灌水' },
    submitText: '提交举报',
    onSave: async v => {
      const d = await Net.req('report', {
        method: 'POST',
        body: { kind: ds.kind || 'post', id: ds.id, reason: v.reason, detail: v.detail }
      });
      toast(d.ok ? (d.msg || '已提交') : (d.error || '提交失败'));
    }
  });
};

Actions['sf-reply-edit'] = ds => {
  const r = ((SF.detail && SF.detail.replyList) || []).find(x => x.id === ds.rid);
  if(!r) return toast('找不到这条回复');
  formModal({
    title: '改这条回复',
    fields: [{ k: 'body', label: '内容', type: 'textarea', req: true, span: true }],
    values: { body: r.body },
    submitText: '保存',
    onSave: async v => {
      const d = await Net.req('replies/' + ds.rid, { method: 'PUT', body: { body: v.body } });
      if(!d.ok) return toast(d.error || '保存失败');
      await SF.open(ds.pid || (SF.detail && SF.detail.id));
      toast('已改好');
    }
  });
};

/* ==============================================================
   协同编辑
   ============================================================== */
/* 新建协作稿的模板：让会员不用从白纸开始 */
const SC_TPL = {
  blank: { t: '空白稿', body: '' },
  lesson: { t: '集体备课', body:
`课题：
主备人：
参与人：
时间：

一、教材与学情分析

二、教学目标（核心素养导向）
1.
2.
3.

三、教学重难点
重点：
难点：

四、教学准备

五、教学过程
环节一 · 导入（　分钟）

环节二 · 探究（　分钟）

环节三 · 研讨（　分钟）

六、板书设计

七、作业设计（分层）
基础：
提升：
实践：

八、教学反思
` },
  observe: { t: '听评课记录', body:
`授课教师：　　班级：　　时间：
课题：

一、教学目标是否达成

二、教师行为（提问 / 演示 / 指导 / 评价）

三、学生表现（参与度 / 思维 / 合作）

四、课堂亮点

五、改进建议

六、我准备迁移到自己课上的一条做法
` },
  activity: { t: '活动方案', body:
`活动名称：
适用年级：
组织人：
时间地点：

一、活动目标

二、准备清单

三、流程安排
时间　内容　负责人

四、安全与预案

五、评价与成果呈现

六、经费与物资
` },
  research: { t: '教研活动记录', body:
`主题：
时间：　　地点：
主持：　　记录：
参加人：

一、本次要解决的问题

二、发言要点
1.
2.
3.

三、形成的共识

四、下次教研要跟进的事
事项　　负责人　　完成时间
` }
};

const SC = {
  list: [],
  loaded: false,
  cur: null,       // { id, title, body, rev, updated_by, updated_at }
  dirty: false,
  timer: null,
  members: [],
  _ptimer: null,

  async load(){
    const d = await Net.req('docs');
    if(d.ok){ this.list = d.docs || []; this.loaded = true; }
    else toast(d.error || '加载失败');
    App.render();
  },
  async open(id){
    const d = await Net.req('docs/' + id);
    if(!d.ok) return toast(d.error || '打不开');
    this.cur = {
      id: d.doc.id, title: d.doc.title, body: d.doc.body || '',
      rev: d.doc.rev, by: d.doc.updated_by, at: d.doc.updated_at, log: d.log || []
    };
    this.dirty = false;
    App.render();
    this.watch();
    this.startPresence();
  },
  /* ---- 在线成员：谁正在改这份稿子 ---- */
  async touch(){
    if(!this.cur) return;
    const d = await Net.req('presence', { method: 'POST', body: { doc: this.cur.id } });
    if(!d.ok) return;
    this.members = d.members || [];
    const el = $('#sc-members');
    if(el) el.innerHTML = this.membersHtml();
  },
  membersHtml(){
    if(!this.members.length) return '';
    const names = this.members.map(m => m.me ? '你' : esc(m.name)).join('、');
    return `<span class="sc-live"><i></i>${this.members.length} 人在线：${names}</span>`;
  },
  startPresence(){
    if(this._ptimer) clearInterval(this._ptimer);
    this.touch();
    this._ptimer = setInterval(() => this.touch(), 20000);
  },
  stopPresence(){
    if(this._ptimer) clearInterval(this._ptimer);
    this._ptimer = null;
    this.members = [];
  },
  watch(){
    if(this.timer) clearInterval(this.timer);
    this.timer = setInterval(async () => {
      if(!this.cur || this.dirty) return;
      const d = await Net.req('docs/' + this.cur.id);
      if(d.ok && d.doc.rev > this.cur.rev){
        this.cur.rev = d.doc.rev;
        this.cur.body = d.doc.body || '';
        this.cur.by = d.doc.updated_by;
        this.cur.at = d.doc.updated_at;
        this.cur.log = d.log || [];
        App.render();
        toast(`${d.doc.updated_by} 刚更新了这份稿子，已同步到最新`);
      }
    }, 8000);
  },
  stop(){ if(this.timer) clearInterval(this.timer); this.timer = null; this.stopPresence(); },

  async save(){
    if(!this.cur) return;
    const ta = $('#sc-body');
    const body = ta ? ta.value : this.cur.body;
    const d = await Net.req('docs/' + this.cur.id, {
      method: 'PUT', body: { body, rev: this.cur.rev }
    });
    if(!d.ok){
      if(d.conflict){
        toast('有人刚改过，正在拉取最新版…');
        await this.open(this.cur.id);
        return;
      }
      return toast(d.error || '保存失败');
    }
    this.cur.rev = d.rev;
    this.cur.body = body;
    this.cur.by = d.by;
    this.cur.at = d.at;
    this.dirty = false;
    await this.load();
    toast('已保存（v' + d.rev + '）');
  },

  async create(){
    formModal({
      title: '新建协作稿',
      fields: [
        { k: 'title', label: '标题', req: true, span: true, ph: '例如：三上科学《水》单元集体备课' },
        { k: 'tpl', label: '模板', type: 'select', span: true,
          options: Object.keys(SC_TPL).map(k => ({ v: k, t: SC_TPL[k].t })),
          hint: '建好后还能随便改，模板只是先把框架搭上' }
      ],
      values: { tpl: 'lesson' },
      submitText: '创建',
      onSave: async v => {
        const d = await Net.req('docs', { method: 'POST', body: { title: v.title } });
        if(!d.ok) return toast(d.error || '创建失败');
        const tpl = SC_TPL[v.tpl];
        if(tpl && tpl.body){
          await Net.req('docs/' + d.id, { method: 'PUT', body: { body: tpl.body, rev: 1 } });
        }
        await this.load();
        await this.open(d.id);
        toast('已按「' + (tpl ? tpl.t : '空白') + '」建好，直接往里填');
      }
    });
  }
};

/* ---- 版本历史 / 回滚 / 导出 Markdown（v2.1） ---- */
Actions['sc-revs'] = async () => {
  if(!SC.cur) return;
  const d = await Net.req('docs/' + SC.cur.id + '/revs');
  if(!d.ok) return toast(d.error || '取版本失败');
  const revs = d.revs || [];
  openModal(`
    <div class="modal-head"><h3>版本历史 · ${esc(SC.cur.title)}</h3>
      <button class="x" data-act="close-modal">×</button></div>
    <div class="stack">
      <div class="row-s">每次保存都留一份完整快照 —— 可以先看，再决定要不要回滚。回滚不会丢内容，它会先存成新的一版。</div>
      ${revs.length ? `<div class="rows">${revs.map(r => `
        <div class="row">
          <div class="row-main">
            <div class="row-t">v${r.rev} · ${esc(r.by_name || '')}</div>
            <div class="row-s">${esc((r.at || '').replace('T', ' ').slice(0, 16))} · ${r.len || 0} 字</div>
          </div>
          <div class="row-act">
            <button class="btn xs ghost" data-act="sc-peek" data-rev="${r.rev}">看</button>
            <button class="btn xs ghost" data-act="sc-roll" data-rev="${r.rev}">回滚到这版</button>
          </div>
        </div>`).join('')}</div>` : emptyBox('还没有历史版本')}
    </div>
    <div class="modal-foot"><button class="btn" data-act="close-modal">关闭</button></div>`, true);
};

Actions['sc-peek'] = async ds => {
  if(!SC.cur) return;
  const d = await Net.req('docs/' + SC.cur.id + '/rev/' + ds.rev);
  if(!d.ok) return toast(d.error || '取不到这一版');
  textModal({
    title: `v${ds.rev} 的正文 · ${d.rev.by_name || ''}`,
    wide: true,
    html: `<pre class="sc-pre">${esc(d.rev.body || '（这一版还是空的）')}</pre>`
  });
};

Actions['sc-roll'] = async ds => {
  if(!SC.cur) return;
  if(!confirmDo(`回滚到 v${ds.rev}？\n当前内容会先存成新版本，不会丢。`)) return;
  const d = await Net.req('docs/' + SC.cur.id + '/rollback',
    { method: 'PUT', body: { rev: Number(ds.rev) } });
  if(!d.ok) return toast(d.error || '回滚失败');
  closeModal();
  await SC.open(SC.cur.id);
  toast('已回滚，现在是 v' + d.rev);
};

Actions['sc-md'] = () => {
  if(!SC.cur) return;
  const ta = $('#sc-body');
  const body = ta ? ta.value : SC.cur.body;
  const text = `# ${SC.cur.title}\n\n> 版本 v${SC.cur.rev} · 最后由 ${SC.cur.by || ''} 修改 ${(SC.cur.at || '').replace('T', ' ')}\n\n${body || ''}\n`;
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = String(SC.cur.title).replace(/[\\/:*?"<>|]/g, '_') + '.md';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 900);
  toast('已导出 Markdown，可用 Word/WPS 打开');
};

Views.collab = () => {
  if(Net.mode !== 'server'){
    return `
    <div class="page">
      <div class="page-head"><div><h1>协同编辑</h1>
        <div class="page-sub">需要连接校内服务器才能用</div></div></div>
      <div class="card">
        <div class="empty">
          <div style="font-size:15px;font-weight:600;margin-bottom:8px">这一项需要「服务器模式」</div>
          <div style="line-height:1.9">协同编辑的意义是<b>两个人改同一份稿子</b>，
            所以必须有一个共同的服务器存这份稿子。<br>
            在解压后的文件夹里双击 <code>start.bat</code>，
            然后把地址发给同事，你们就能同时编辑同一份集体备课稿了。</div>
          <div style="margin-top:14px"><button class="btn primary" data-act="net-help">看具体步骤</button></div>
        </div>
      </div>
    </div>`;
  }
  if(!SC.loaded){ SC.load(); }
  const cur = SC.cur;
  if(!cur){
    return `
    <div class="page">
      <div class="page-head">
        <div><h1>协同编辑 <span class="srv-chip">服务器共享</span></h1>
          <div class="page-sub">两个人能改同一份稿子，谁先存、谁后存，版本号帮你盯着</div></div>
        <div class="page-act">${Net.can('collab') ? `<button class="btn primary" data-act="sc-new">+ 新建协作稿</button>` : ''}</div>
      </div>
      <div class="card">
        <div class="card-h"><div class="card-t">全部协作稿 <small>${SC.list.length} 份</small></div></div>
        ${SC.list.length ? `<div class="rows">${SC.list.map(d => `
          <div class="row" data-act="sc-open" data-id="${esc(d.id)}" style="cursor:pointer">
            <div class="row-main">
              <div class="row-t">${esc(d.title)}</div>
              <div class="row-s">${esc(d.owner || '—')} 创建 · 最后更新 ${esc((d.updated_at || '').replace('T', ' ').slice(0, 16))}
                · <b>${esc(d.updated_by || '')}</b> · v${d.rev} · ${d.len || 0} 字</div>
            </div>
            <div class="row-act"><button class="btn sm" data-act="sc-open" data-id="${esc(d.id)}">打开</button></div>
          </div>`).join('')}</div>` : emptyBox('还没有协作稿，点右上角新建一份集体备课稿')}
      </div>
    </div>`;
  }
  return `
  <div class="page">
    <div class="page-head">
      <div>
        <button class="btn sm ghost" data-act="sc-back" style="margin-bottom:6px">← 返回列表</button>
        <h1>${esc(cur.title)}</h1>
        <div class="page-sub">版本 v${cur.rev} · 最后由 <b>${esc(cur.by || '')}</b> 修改
          ${esc((cur.at || '').replace('T', ' ').slice(0, 16))} · 每 8 秒自动检测他人更新</div>
        <div class="page-sub" id="sc-members">${SC.membersHtml()}</div>
      </div>
      <div class="page-act">
        ${Net.can('collab') ? `<button class="btn primary" data-act="sc-save">保存</button>` : '<span class="role-badge r-guest">访客只读</span>'}
        <button class="btn ghost" data-act="sc-revs">版本历史</button>
        <button class="btn ghost" data-act="sc-export">导出 Word</button>
        <button class="btn ghost" data-act="sc-md">导出 Markdown</button>
        <button class="btn ghost" data-act="sc-reload">拉最新</button>
      </div>
    </div>
    <div class="card">
      <textarea id="sc-body" class="sc-editor" ${Net.can('collab') ? '' : 'readonly'}
        placeholder="在这里写集体备课稿…（保存后同事刷新就能看到）">${esc(cur.body)}</textarea>
      <div class="sc-bar">
        <span id="sc-state" class="row-s">${Net.can('collab') ? '改动后点右上角「保存」' : '只读'}</span>
        <span class="row-s">${(cur.body || '').length} 字</span>
      </div>
    </div>
    <div class="card" style="margin-top:12px">
      <div class="card-h"><div class="card-t">最近修改 <small>改了什么、谁改的</small></div></div>
      ${(cur.log || []).length ? `<div class="rows">${cur.log.map(l => `
        <div class="row"><div class="row-main">
          <div class="row-t">v${l.rev} · ${esc(l.by_name || '')}</div>
          <div class="row-s">${esc((l.at || '').replace('T', ' ').slice(0, 16))} · ${l.chars || 0} 字</div>
        </div></div>`).join('')}</div>` : emptyBox('还没有修改记录')}
    </div>
  </div>`;
};

Actions['sc-new'] = () => SC.create();
Actions['sc-open'] = ds => SC.open(ds.id);
Actions['sc-back'] = () => { SC.stop(); SC.cur = null; SC.dirty = false; App.render(); };
Actions['sc-reload'] = () => { if(SC.cur) SC.open(SC.cur.id); };
Actions['sc-save'] = async () => {
  if(!Net.can('collab')) return toast('当前身份不能参与协作编辑');
  await SC.save();
};

/* 编辑器输入时提示未保存 */
document.addEventListener('input', e => {
  if(e.target && e.target.id === 'sc-body'){
    SC.dirty = true;
    const st = $('#sc-state');
    if(st){ st.textContent = '有未保存的改动'; st.style.color = 'var(--warn, #D9A441)'; }
  }
});

/* ==============================================================
   包装：不改原文件，接管三个入口
   ============================================================== */
(function wrap(){
  const f = Views.forum;
  Views.forum = () => (Net.mode === 'server' ? Views.forumServer() : f());
})();

/* ==============================================================
   数据库表 · 真正的数据库后台（管理员 · 服务器模式）
   ============================================================== */
const SDT = { tables: [], cur: '', cols: [], rows: [], editable: [], loading: false,
              sql: '', sqlRes: null, q: '' };

async function sdtTables(){
  if(SDT.loading) return;
  SDT.loading = true;
  const d = await Net.req('admin/tables');
  SDT.loading = false;
  if(d.ok){ SDT.tables = d.tables || []; App.render(); }
  else toast(d.error || '读取失败');
}

async function sdtRows(t){
  SDT.loading = true;
  const d = await Net.req('admin/rows?t=' + encodeURIComponent(t) + '&limit=100');
  SDT.loading = false;
  if(!d.ok) return toast(d.error || '读取失败');
  SDT.cur = t; SDT.cols = d.cols || []; SDT.rows = d.rows || [];
  SDT.editable = d.editable || []; SDT.sqlRes = null;
  App.render();
}

function sdtCell(v){
  if(v === null || v === undefined) return '<span class="adm-dim">NULL</span>';
  let s = String(v);
  if(s.length > 46) s = s.slice(0, 46) + '…';
  return esc(s);
}

function adminDbPage(){
  if(!SDT.tables.length && !SDT.loading) sdtTables();
  const list = SDT.tables || [];
  const cur = SDT.cur;

  const tablePick = `
    <div class="db-tbls">
      ${list.map(t => `<button class="db-tbl ${t.name === cur ? 'on' : ''}" data-act="sdt-pick" data-t="${esc(t.name)}">
        <b>${esc(t.name)}</b><i>${t.rows}</i></button>`).join('') || '<span class="adm-dim">读取中…</span>'}
    </div>`;

  let body = '';
  if(!cur){
    body = `<div class="empty" style="padding:34px 20px">
      <div style="font-weight:600;margin-bottom:6px">上面这些表，就是这台服务器真正存数据的地方</div>
      <div class="row-s">点任意一张表，可以直接看行、改值、删行 —— 改完所有登录的人立刻看到变化。<br>
      想按条件查，用下面的 SQL 框。</div></div>`;
  }else{
    const cols = SDT.cols.filter(c => c !== '_rowid');
    body = `
      <div class="db-meta">
        <span>表 <code>${esc(cur)}</code> · ${SDT.rows.length} 行（最多显示 100 行）</span>
        <span class="adm-dim">${SDT.editable.length ? '可改字段：' + SDT.editable.map(esc).join(' / ') : '该表只读'}</span>
        <button class="btn xs ghost" data-act="sdt-refresh">刷新</button>
      </div>
      <div class="db-wrap">
      <table class="adm-tb db-tb db-tb-act">
        <thead><tr><th style="width:56px">rowid</th>${cols.map(c => `<th>${esc(c)}</th>`).join('')}<th style="width:110px">操作</th></tr></thead>
        <tbody>
        ${SDT.rows.length ? SDT.rows.map(r => {
          const rid = r._rowid;
          return `<tr>
            <td class="adm-dim">${esc(rid)}</td>
            ${cols.map(c => `<td>${sdtCell(r[c])}</td>`).join('')}
            <td>
              ${SDT.editable.length ? `<button class="btn xs ghost" data-act="sdt-edit" data-id="${esc(rid)}">改</button>
              <button class="btn xs ghost" data-act="sdt-del" data-id="${esc(rid)}">删</button>` : '<span class="adm-dim">只读</span>'}
            </td>
          </tr>`;
        }).join('') : `<tr><td colspan="${cols.length + 2}" class="adm-dim">这张表还没有数据</td></tr>`}
        </tbody>
      </table>
      </div>`;
  }

  const sqlRes = SDT.sqlRes;
  return `
  <div class="db-meta" style="margin-bottom:8px">
    <span class="adm-dim">换机器、重装、重新发布之前，先把整库下载下来 —— 一个 .db 文件就是全部数据</span>
    <button class="btn xs primary" data-act="sdt-dump">下载整库备份</button>
  </div>
  ${tablePick}
  ${body}
  <div class="card" style="margin-top:14px">
    <div class="card-h"><div class="card-t">只读 SQL 查询 <small>SELECT 可用，写操作会被服务端拒绝</small></div></div>
    <div class="db-sqlbar">
      <input id="db-sql" class="db-sql" placeholder="SELECT board, COUNT(*) n FROM posts WHERE deleted=0 GROUP BY board" value="${esc(SDT.sql)}">
      <button class="btn primary sm" data-act="sdt-sql">执行</button>
    </div>
    <div class="db-sqlhint">试试：<button class="db-chip" data-act="sdt-sample" data-q="SELECT name, role, last_login FROM users ORDER BY id">用户与最后登录</button>
      <button class="db-chip" data-act="sdt-sample" data-q="SELECT board, COUNT(*) n FROM posts WHERE deleted=0 GROUP BY board">各板块帖数</button>
      <button class="db-chip" data-act="sdt-sample" data-q="SELECT author, COUNT(*) n FROM replies WHERE deleted=0 GROUP BY author ORDER BY n DESC">谁回得最多</button>
      <button class="db-chip" data-act="sdt-sample" data-q="SELECT action, COUNT(*) n FROM audit GROUP BY action ORDER BY n DESC">审计动作分布</button>
    </div>
    ${sqlRes ? (sqlRes.ok ? `
      <div class="db-wrap" style="margin-top:10px">
        <table class="adm-tb db-tb">
          <thead><tr>${sqlRes.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
          <tbody>${sqlRes.rows.length ? sqlRes.rows.map(r => `<tr>${sqlRes.cols.map(c => `<td>${sdtCell(r[c])}</td>`).join('')}</tr>`).join('')
            : `<tr><td colspan="${sqlRes.cols.length || 1}" class="adm-dim">查询没有结果</td></tr>`}</tbody>
        </table>
      </div>
      <div class="row-s" style="margin-top:6px">返回 ${sqlRes.count} 行</div>` : `
      <div class="login-msg bad" style="margin-top:8px">${esc(sqlRes.error || '查询失败')}</div>`) : ''}
  </div>`;
}

Actions['sdt-pick'] = ds => sdtRows(ds.t);

/* 整库下载：拿 fetch 带 token 取二进制，再本地存成 .db，
   不走 window.open，避免 token 出现在地址栏和浏览历史里 */
Actions['sdt-dump'] = async () => {
  try{
    toast('正在打包整库…');
    const r = await fetch('api/admin/db', { headers: { 'X-Token': Net.token } });
    if(!r.ok){ toast('下载失败：HTTP ' + r.status); return; }
    const blob = await r.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'workbench-' + new Date().toISOString().slice(0, 10) + '.db';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('已下载 ' + Math.round(blob.size / 1024) + ' KB，请妥善保存');
  }catch(e){ toast('下载失败：' + (e && e.message || e)); }
};

Actions['sdt-refresh'] = () => { if(SDT.cur) sdtRows(SDT.cur); if(SDT.cur) { const d = null; } };
Actions['sdt-sample'] = ds => { SDT.sql = ds.q; App.render(); setTimeout(() => Actions['sdt-sql'](), 60); };

Actions['sdt-edit'] = async ds => {
  const row = SDT.rows.find(r => String(r._rowid) === String(ds.id));
  if(!row) return;
  const fields = SDT.editable.map(k => ({
    k, label: k,
    type: (k === 'body' || k === 'desc' || k === 'detail') ? 'textarea' : 'text',
    span: (k === 'body' || k === 'desc' || k === 'detail')
  }));
  const values = {};
  SDT.editable.forEach(k => values[k] = row[k] == null ? '' : row[k]);
  formModal({
    title: `修改 ${SDT.cur} · rowid ${ds.id}`,
    fields, values, wide: true, submitText: '写回数据库',
    onSave: async v => {
      const d = await Net.req('admin/row', { method: 'POST', body: {
        table: SDT.cur, op: 'update', id: Number(ds.id), values: v
      }});
      if(!d.ok) return toast(d.error || '写入失败');
      toast('已写入数据库');
      await sdtRows(SDT.cur);
      SF.loaded = false; SC.loaded = false;
    }
  });
};

Actions['sdt-del'] = async ds => {
  if(!confirmDo(`确定从表 ${SDT.cur} 删除 rowid=${ds.id} 这一行？此操作不可撤销。`)) return;
  const d = await Net.req('admin/row', { method: 'POST', body: {
    table: SDT.cur, op: 'delete', id: Number(ds.id)
  }});
  if(!d.ok) return toast(d.error || '删除失败');
  toast('已删除');
  await sdtRows(SDT.cur);
  SF.loaded = false; SC.loaded = false;
};

Actions['sdt-sql'] = async () => {
  const el = $('#db-sql');
  const q = el ? el.value.trim() : SDT.sql;
  if(!q) return toast('请输入查询语句');
  SDT.sql = q;
  const d = await Net.req('admin/sql?q=' + encodeURIComponent(q));
  SDT.sqlRes = d;
  App.render();
};


/* 论坛搜索：输入即筛，不请求服务器 */
document.addEventListener('input', e => {
  if(!e.target || e.target.id !== 'sf-q') return;
  SF.q = e.target.value;
  SF.limit = 20;
  const pos = e.target.selectionStart;
  App.render();
  const el = document.getElementById('sf-q');
  if(el){ el.focus(); try{ el.setSelectionRange(pos, pos); }catch(err){} }
});

/* 论坛列表每 15 秒自动拉一次；详情页有输入框，不打断 */
setInterval(async () => {
  if(Net.mode !== 'server') return;
  if(!Net.token) return;              /* 退出登录后别再拿旧令牌去撞接口 */
  if(!/^#\/forum/.test(location.hash)) return;
  if(SF.detail || SF.loading) return;
  await SF.req_posts();
  App.render();
}, 15000);

/* 协作稿导出成 Word 能读的文件（.doc，Word/WPS 直接打开，无需插件） */
Actions['sc-export'] = () => {
  const cur = SC.cur;
  if(!cur) return;
  const html = `<html xmlns:w="urn:schemas-microsoft-com:office:word"><head>
<meta charset="utf-8"><title>${esc(cur.title)}</title>
<style>body{font-family:"宋体",serif;font-size:12pt;line-height:1.9;margin:2.4cm}
h1{font-family:"黑体";font-size:16pt;text-align:center;margin-bottom:6pt}
.m{font-size:9pt;color:#666;text-align:center;margin-bottom:18pt;border-bottom:1px solid #ccc;padding-bottom:8pt}
p{margin:0 0 10pt;text-indent:2em;text-align:justify}</style></head><body>
<h1>${esc(cur.title)}</h1>
<div class="m">燕丹学校 · 集体备课稿　版本 v${cur.rev}　最后修改：${esc(cur.by || '')} ${esc((cur.at || '').replace('T', ' ').slice(0, 16))}</div>
${(cur.body || '').split(/\n+/).filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')}
</body></html>`;
  const blob = new Blob(['\ufeff' + html], { type: 'application/msword' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (cur.title || '集体备课稿') + '.doc';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('已导出，可用 Word / WPS 打开');
};

Actions['sc-print'] = () => {
  const cur = SC.cur;
  if(!cur) return;
  const w = window.open('', '_blank');
  if(!w) return toast('浏览器拦截了新窗口，请允许弹窗');
  w.document.write(`<html><head><meta charset="utf-8"><title>${esc(cur.title)}</title>
<style>body{font-family:"宋体",serif;font-size:12pt;line-height:1.9;margin:2.4cm}
h1{font-family:"黑体";font-size:16pt;text-align:center}
.m{font-size:9pt;color:#666;text-align:center;margin-bottom:18pt;border-bottom:1px solid #ccc;padding-bottom:8pt}
p{margin:0 0 10pt;text-indent:2em;text-align:justify}</style></head><body>
<h1>${esc(cur.title)}</h1><div class="m">燕丹学校 · 集体备课稿　v${cur.rev}　${esc(cur.by || '')}</div>
${(cur.body || '').split(/\n+/).filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')}</body></html>`);
  w.document.close();
  setTimeout(() => w.print(), 400);
};
