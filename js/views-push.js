/* ==========================================================
   views-push.js · v7.0 消息外发（企业微信群机器人）
   ----------------------------------------------------------
   老师不一定开着网页，但手机在手上。
   这一页把「站内提醒 → 手机通知」这一段接起来：
     1) 填一条群机器人地址，测试发送，通了就启用；
     2) 之后 @我、回复我、答案被采纳、晨检异常，都会推到群里；
     3) 队列、失败原因、重发都在这里看得到。

   三条边界：
     1) 网页本身发不了手机推送（国内浏览器与微信内不支持 Web Push），
        必须借企业微信这条通道，这是现实，不是偷懒；
     2) 企业微信限制 20 条/分钟，所以一律先排队、合并后发送；
     3) 服务器要能出外网，内网机器只能「导出文件再上传」。
   ========================================================== */

const PU = {
  cfg: null,
  log: null,
  err: '',
  busy: '',
  _lastTok: '',
  _asked: false
};

function puStat(s){
  const map = { new: '待发', sent: '已发', fail: '失败', dead: '已放弃' };
  return map[s] || s;
}

async function puLoad(force){
  if(!(window.Net && Net.mode === 'server' && Net.me)) return;
  /* 只有主理人能看：后端判的就是这个档，前端按同一口径，别用 role==='admin' 去猜 */
  if(Net.myGroup !== 'forum_admin') return;
  if(PU.cfg && !force) return;
  try{
    const [cfg, log] = await Promise.all([Net.req('push/config'), Net.req('push/log')]);
    if(cfg && cfg.ok) PU.cfg = cfg; else PU.err = (cfg && cfg.error) || '读不到配置';
    if(log && log.ok) PU.log = log;
  }catch(e){
    PU.err = (e && e.message) || '网络错误';
  }
  if(/^#\/push/.test(location.hash)) App.render();
}

function puPage(){
  if(!(window.Net && Net.mode === 'server')){
    return `<div class="page"><div class="page-head"><div>
      <h1 class="page-title">${skUnderline('消息推送')}</h1>
      <div class="page-sub">把站内提醒发到老师手机上</div></div></div>
      ${skHr('wave')}
      <div class="card"><div class="empty">
        <b>单机模式没有推送可配</b><br>推送是服务器往外发消息，本地浏览器做不到。<br>
        请让学校在服务器上运行工作台后再用这一页。</div></div></div>`;
  }
  if(!Net.me){
    return `<div class="page"><div class="page-head"><div>
      <h1 class="page-title">${skUnderline('消息推送')}</h1>
      <div class="page-sub">登录后配置</div></div></div>
      ${skHr('wave')}
      <div class="card"><div class="empty"><b>还没登录</b><br>推送配置涉及全校通知渠道，需要管理员身份。<br><br>
      <button class="btn primary" data-act="net-login">登录 / 注册</button></div></div></div>`;
  }

  const c = PU.cfg || {};
  const noPerm = /权限|管理员/.test(PU.err || '');
  if(noPerm){
    return `<div class="page"><div class="page-head"><div>
      <h1 class="page-title">${skUnderline('消息推送')}</h1>
      <div class="page-sub">手机通知通道配置</div></div></div>
      ${skHr('wave')}
      <div class="card"><div class="empty">
        <b>这一页归管理员</b><br>${esc(PU.err)}<br><br>
        手机推送要填学校的群机器人地址，属全校配置，只有管理员能改。<br>
        如果你需要用手机收提醒，找管理员开通，不用自己配。</div></div></div>`;
  }

  const rows = (PU.log && PU.log.rows) || [];
  const stat = (PU.log && PU.log.stat) || {};
  const enabled = !!c.enabled;
  const hasHook = !!c.hasHook;

  const logHtml = rows.length ? rows.map(r => `
    <tr>
      <td><span class="pu-k">${esc(r.kindName || r.kind)}</span></td>
      <td class="pu-tx">${esc((r.text || '').slice(0, 46))}</td>
      <td><span class="pu-st s-${esc(r.status)}">${esc(puStat(r.status))}</span></td>
      <td class="pu-er">${esc((r.err || '').slice(0, 40))}</td>
      <td class="pu-at">${esc((r.at || '').replace('T', ' ').slice(5, 16))}</td>
    </tr>`).join('') : `<tr><td colspan="5"><div class="empty"><b>还没有外发记录</b>发一条测试消息，这里就会出现</div></td></tr>`;

  return `<div class="page">
    <div class="page-head"><div>
      <h1 class="page-title">${skUnderline('消息推送')}</h1>
      <div class="page-sub">站内提醒管「打开网页能看到」，这一页管「手机响一下」——两条腿都要有</div>
    </div></div>
    ${skHr('wave')}

    <div class="grid g2">
      <div class="card">
        <div class="card-t">${icon('bell', 'sk-ico')}企业微信群机器人
          <span class="pu-badge ${enabled && hasHook ? 'on' : ''}">${enabled && hasHook ? '已启用' : (hasHook ? '已填未启用' : '未配置')}</span></div>
        <div class="pu-form">
          <label class="pu-f"><span>Webhook 地址</span>
            <input id="pu-hook" placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=…"
              value="${esc(c.webhook || '')}">
            <i>${hasHook ? '已保存（显示为脱敏形式）。要换就整条粘新的，改动会覆盖。' : '群设置 → 群机器人 → 添加机器人 → 复制 Webhook 地址'}</i>
          </label>
          <label class="pu-f"><span>工作台对外地址</span>
            <input id="pu-base" placeholder="例如 https://yandan-teaching.app.workbuddy.host"
              value="${esc(c.baseUrl || '')}">
            <i>填了才会在消息里带「查看」链接，手机上点一下直接跳到对应页面</i>
          </label>
          <label class="pu-f pu-sw"><span>启用推送</span>
            <input id="pu-on" type="checkbox" ${enabled ? 'checked' : ''}>
            <i>关掉不影响站内提醒，只是不再往手机发</i>
          </label>
        </div>
        <div class="pu-act">
          <button class="btn" data-act="pu-test" ${PU.busy === 'test' ? 'disabled' : ''}>
            ${PU.busy === 'test' ? '发送中…' : '发一条测试'}</button>
          <button class="btn primary" data-act="pu-save" ${PU.busy === 'save' ? 'disabled' : ''}>
            ${PU.busy === 'save' ? '保存中…' : '保存设置'}</button>
          <button class="btn xs" data-act="pu-flush">立即发送待发</button>
        </div>
        ${PU.err ? `<div class="pu-err">${esc(PU.err)}</div>` : ''}
      </div>

      <div class="card">
        <div class="card-t">${icon('help', 'sk-ico')}三步接通（当天可完成）</div>
        <ol class="pu-steps">
          <li><b>建群</b>：在企业微信里建一个「燕丹 · 工作提醒」群，把要收通知的老师拉进去。</li>
          <li><b>加机器人</b>：群右上角 → 群机器人 → 添加 → 起名「工作台」→ 复制 Webhook 地址。</li>
          <li><b>粘过来测</b>：地址填到左边，点「发一条测试」，群里响一下就成了，再点保存。</li>
        </ol>
        <div class="pu-tip">
          <b>会推哪些事</b>
          <span>@我 · 有人回复我的帖 · 答案被采纳 · 举报处理结果 · 公告 · 晨检异常</span>
        </div>
        <div class="pu-tip warn">
          <b>两个硬限制</b>
          <span>① 企业微信限制 20 条/分钟，所以先排队合并，不会一条条刷屏；<br>
          ② 服务器要能出外网。内网机器发不出去，会显示「连不上外网」，此时改用「导出 CSV 再上传」。</span>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:14px">
      <div class="card-t">${icon('doc', 'sk-ico')}外发记录
        <span class="pu-hint">待发 ${stat.new || 0} · 已发 ${stat.sent || 0} · 失败 ${(stat.fail || 0) + (stat.dead || 0)}</span></div>
      <div class="pu-tbwrap">
      <table class="pu-tb">
        <thead><tr><th>类型</th><th>内容</th><th>状态</th><th>失败原因</th><th>时间</th></tr></thead>
        <tbody>${logHtml}</tbody>
      </table>
      </div>
    </div>
  </div>`;
}

Views['push'] = () => {
  if(!PU._asked){ PU._asked = true; setTimeout(() => puLoad(), 0); }
  return puPage();
};

Actions['pu-save'] = async () => {
  PU.busy = 'save'; App.render();
  const hook = ($('#pu-hook') || {}).value || '';
  const base = ($('#pu-base') || {}).value || '';
  const on = ($('#pu-on') || {}).checked;
  try{
    const d = await Net.req('push/config', { method: 'POST', body: {
      webhook: hook.trim(), baseUrl: base.trim(), enabled: !!on, channel: 'wecom_bot'
    }});
    if(d.ok){ PU.cfg = d; toast(on ? '已保存，推送已开启' : '已保存，推送处于关闭状态'); }
    else { toast(d.error || '保存失败'); }
  }catch(e){ toast((e && e.message) || '保存失败'); }
  PU.busy = '';
  puLoad(true);
};

Actions['pu-test'] = async () => {
  PU.busy = 'test'; App.render();
  try{
    const d = await Net.req('push/test', { method: 'POST', body: {} });
    if(d.ok) toast('已发到群里，去看看手机');
    else toast(d.error || '发送失败');
  }catch(e){ toast((e && e.message) || '发送失败'); }
  PU.busy = '';
  puLoad(true);
};

Actions['pu-flush'] = async () => {
  try{
    const d = await Net.req('push/flush', { method: 'POST', body: {} });
    if(d.skipped) toast(d.skipped);
    else if(d.ok) toast('已发送 ' + (d.sent || 0) + ' 条');
    else toast(d.error || '发送失败');
  }catch(e){ toast((e && e.message) || '发送失败'); }
  puLoad(true);
};
