/* ==========================================================
   views-export.js · v6.0 数据导出与归档（v6.1 维护）
   ----------------------------------------------------------
   平台里攒了一学期的帖子、考勤、签到、投票、表现、互评，
   以前只能「在网页上看」——交不上交、报不了表。
   这一页做三件事：
     1) 把每一类数据变成能交的表：CSV（Excel 直接开）
     2) 有些表要进档案盒：A4 横向打印页，带签字栏
     3) 说清范围与留痕：谁能导、导了什么都有记录
   权限在服务端判定（/api/export 自己校验），前端只按 can 画锁，
   不靠藏按钮来"保护"数据。
   ========================================================== */

const EX = {
  meta: null,
  loading: false,
  err: '',
  busy: '',
  _lastTok: '',
  _asked: false
};

function exSets(){ return (EX.meta && EX.meta.sets) || []; }
function exNum(n){ return (Number(n) || 0).toLocaleString('zh-CN'); }

const EX_SCOPE_TIP = {
  admin: '你是主理人：全校范围都能导出，含成员岗位与操作留痕。',
  lead: '你是领航教师：可导出全校教学记录；成员岗位与留痕归管理员。',
  self: '你导出的是「本人」名下那部分：自己发的帖、自己记的考勤与表现。全校汇总请找管理员。'
};

async function exLoad(force){
  if(EX.loading) return;
  if(EX.meta && !force) return;
  EX.loading = true;
  EX.err = '';
  try{
    const d = await Net.req('export/meta');
    if(d.ok){ EX.meta = d; }
    else { EX.err = d.error || '读不到导出清单'; }
  }catch(e){
    EX.err = (e && e.message) || '网络错误';
  }
  EX.loading = false;
  if(/^#\/export/.test(location.hash)) App.render();
}

/* 拿二进制并落盘：走 fetch 带 X-Token，不让令牌出现在地址栏与浏览历史 */
async function exDownload(what, name, fmt){
  EX.busy = what;
  App.render();
  try{
    const r = await fetch('api/export?what=' + encodeURIComponent(what) +
                          (fmt ? '&fmt=' + fmt : ''), { headers: { 'X-Token': Net.token } });
    if(!r.ok){
      let msg = '下载失败（HTTP ' + r.status + '）';
      try{ const j = await r.json(); msg = j.error || msg; }catch(e){}
      toast(msg);
      return;
    }
    const blob = await r.blob();
    const ext = fmt === 'html' ? '.html' : '.csv';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name + '_' + new Date().toISOString().slice(0, 10) + ext;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('已导出 ' + a.download + '（' + Math.max(1, Math.round(blob.size / 1024)) + ' KB）');
    /* 留痕是服务端写的，刷新一次让「最近导出」立刻有这条 */
    setTimeout(() => exLoad(true), 600);
  }catch(e){
    toast('下载失败：' + ((e && e.message) || e));
  }finally{
    EX.busy = '';
    if(/^#\/export/.test(location.hash)) App.render();
  }
}

/* 打印视图：服务端回的是完整 HTML，这里写进新窗口，直接 Ctrl+P */
async function exPrint(what){
  EX.busy = what + ':print';
  App.render();
  try{
    const r = await fetch('api/export?what=' + encodeURIComponent(what) + '&fmt=html',
                          { headers: { 'X-Token': Net.token } });
    if(!r.ok){
      let msg = '打开失败（HTTP ' + r.status + '）';
      try{ const j = await r.json(); msg = j.error || msg; }catch(e){}
      toast(msg);
      return;
    }
    const html = await r.text();
    const w = window.open('', '_blank');
    if(!w){ toast('浏览器拦了新窗口，请允许弹窗后重试'); return; }
    w.document.open();
    w.document.write(html);
    w.document.close();
  }catch(e){
    toast('打开失败：' + ((e && e.message) || e));
  }finally{
    EX.busy = '';
    if(/^#\/export/.test(location.hash)) App.render();
  }
}

function exRow(s){
  const empty = !s.rows;
  const act = s.can
    ? `<div class="ex-act">
         <button class="btn xs" data-act="ex-down" data-what="${esc(s.k)}" data-name="${esc(s.name)}"
                 ${EX.busy === s.k ? 'disabled' : ''}>${EX.busy === s.k ? '导出中…' : '下载 CSV'}</button>
         <button class="btn xs ghost" data-act="ex-print" data-what="${esc(s.k)}"
                 ${EX.busy === s.k + ':print' ? 'disabled' : ''}>打印视图</button>
       </div>`
    : `<div class="ex-act"><span class="ex-lock">${icon('shield')} ${esc(s.who)}</span></div>`;
  return `<tr class="${s.can ? '' : 'off'}">
    <td class="ex-name"><b>${esc(s.name)}</b>
      ${s.mine ? '<i class="ex-own">仅本人</i>' : ''}
      ${s.can && !s.mine && s.own ? '<i class="ex-own lead">可按权限导全校</i>' : ''}
    </td>
    <td class="ex-note">${esc(s.note)}</td>
    <td class="ex-num">${empty ? '<span class="ex-zero">暂无</span>' : exNum(s.rows) + ' 行'}</td>
    <td>${act}</td>
  </tr>`;
}

Views['export'] = () => {
  if(Net.mode !== 'server'){
    return `<div class="page">
      <div class="page-head"><div>
        <h1 class="page-title">${skUnderline('数据导出')}</h1>
        <div class="page-sub">把记录变成能交的表</div>
      </div></div>
      ${skHr('wave')}
      <div class="card"><div class="empty">
        <b>单机模式下用「设置备份 → 导出 JSON」</b><br>
        单机版的数据都在这台电脑的浏览器里，没有全校记录可汇总；<br>
        要出 CSV 报表，请让学校在服务器上运行工作台后再用这一页。
      </div></div>
    </div>`;
  }
  if(!Net.me){
    return `<div class="page">
      <div class="page-head"><div>
        <h1 class="page-title">${skUnderline('数据导出')}</h1>
        <div class="page-sub">登录后按你的身份导出</div>
      </div></div>
      ${skHr('wave')}
      <div class="card"><div class="empty">
        <b>还没登录</b><br>考勤、表现这些是学校内部记录，要登录并按岗位校验。<br><br>
        <button class="btn primary" data-act="net-login">登录 / 注册</button>
      </div></div>
    </div>`;
  }

  if(!EX.meta && !EX.loading) exLoad();
  const m = EX.meta || {};
  const sets = exSets();
  const recent = m.recent || [];
  const canDump = !!m.canDump;

  const head = `<div class="page-head">
    <div>
      <h1 class="page-title">${skUnderline('数据导出与归档')}</h1>
      <div class="page-sub">一学期的记录变成能交的表：CSV 进 Excel，打印页进档案盒 —— 范围按岗位收紧，导出留痕</div>
    </div>
    <div class="page-act">
      ${m.me ? `<span class="role-badge">${esc(m.me.group)}</span>` : ''}
      <button class="btn sm ghost" data-act="ex-refresh">重新统计</button>
    </div>
  </div>`;

  if(!EX.meta){
    /* 两种"读不到"要分开说：网络/服务问题值得重试；
       身份没权限重试一百次也没用，直接告诉他找谁 */
    const denied = !!EX.err && /没有导出权限/.test(EX.err);
    return `<div class="page">${head}${skHr('wave')}
      <div class="card"><div class="empty">
        ${denied
          ? `<b>${esc(EX.err)}</b><br><br>
             导出是给校内岗位用的：管理员与领航教师导全校，其他老师导本人那部分。<br>
             需要开通请找主理人（校务管理 → 用户与权限）。`
          : (EX.err ? esc(EX.err) : '正在统计各类记录的行数…')}
        ${EX.err && !denied ? `<br><br><button class="btn" data-act="ex-refresh">重试</button>` : ''}
        ${denied ? `<br><br><button class="btn ghost" data-act="route" data-route="help">看帮助中心</button>` : ''}
      </div></div>
    </div>`;
  }

  return `<div class="page">
    ${head}
    ${skHr('wave')}

    <div class="ex-tip">${icon('shield')}
      <span>${esc(EX_SCOPE_TIP[m.scope] || '')}</span>
    </div>

    <div class="ex-wrap">
      <div class="card ex-main">
        <div class="card-h"><div class="card-t">${icon('doc')} 可导出的 11 类记录
          <small>CSV 带 BOM，双击就是 Excel；打印页是 A4 横向，带签字栏</small></div></div>
        <table class="ex-tb">
          <thead><tr><th>项目</th><th>包含内容</th><th>现有</th><th>操作</th></tr></thead>
          <tbody>${sets.map(exRow).join('')}</tbody>
        </table>
        <div class="ex-foot">
          说明：行数是「按你的权限能看到的行数」，不是全库总数；
          导出的 CSV 与网页上看到的口径一致（已删除的帖子和回复单独标状态，不混进正常记录）。
        </div>
      </div>

      <div class="ex-side">
        <div class="card ex-help">
          <div class="card-t">${icon('bulb')} 三条边界</div>
          <ol class="ex-ol">
            <li><b>谁能导</b>：管理员与领航教师导全校；其他老师导本人名下那部分。服务端逐次校验，改地址栏也绕不过去。</li>
            <li><b>导了有痕</b>：「操作留痕」里会记下谁、什么时候、导了哪一类、多少行。</li>
            <li><b>未成年人数据</b>：考勤、表现、互评只在校内流通，家长公开页不含这些字段。</li>
          </ol>
        </div>

        <div class="card ex-arch">
          <div class="card-t">${icon('cloud')} 整库归档</div>
          ${canDump
            ? `<div class="ex-dim">换机器、重装、上级检查前留底：整库一个文件搬走，含帖子与附件索引。</div>
               <button class="btn primary sm" data-act="sdt-dump">下载整库备份 (.db)</button>
               <div class="ex-dim">建议每月一次，学期末必做。</div>`
            : `<div class="ex-dim">整库备份含全部账号与附件，只有主理人能下载。
                 需要留底请找管理员，或者用上面的 CSV 交你自己那部分。</div>`}
        </div>

        <div class="card ex-recent">
          <div class="card-t">${icon('clock')} 最近导出</div>
          ${recent.length ? `<ul class="ex-log">${recent.map(r => `
            <li><span>${esc(String(r.at || '').slice(5, 16))}</span>
              <b>${esc(r.who || '')}</b>
              <i>${esc(String(r.action || '').replace('数据导出·', ''))}</i>
              <em>${esc(r.detail || '')}</em></li>`).join('')}</ul>`
          : `<div class="ex-dim">还没有导出记录。点上面的「下载 CSV」就会在这里留一条。</div>`}
        </div>
      </div>
    </div>
  </div>`;
};

Actions['ex-refresh'] = () => { EX.meta = null; EX.loading = false; exLoad(true); };
Actions['ex-down'] = ds => exDownload(ds.what, ds.name || '导出', 'csv');
Actions['ex-print'] = ds => exPrint(ds.what);

/* 登录状态变化后自动重取清单：和消息中心同一套做法，
   本文件比 app.js 先加载，不能直接包 App.render */
window.__afterRender = window.__afterRender || [];
window.__afterRender.push(function exAuto(){
  if(typeof Net === 'undefined' || Net.mode !== 'server' || !Net.token) return;
  if(EX._lastTok === Net.token) return;
  EX._lastTok = Net.token;
  EX.meta = null;
  exLoad(true);
});
