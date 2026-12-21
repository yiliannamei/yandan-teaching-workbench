/* ==========================================================
   roster.js · v7.0 学生名单服务端化
   ----------------------------------------------------------
   以前学生名单只存在这台电脑的浏览器里（localStorage）：
   换台电脑看不到，A 老师改的名字 B 老师不知道。
   学籍系统、健康上报、数据导出都要「全校一份名单」，
   所以这里做三件事：

     1) 登录后把服务器名单拉下来，覆盖本地缓存（页面照旧读 Store.db.students）
     2) 本地新增/修改/删除学生时，同步写服务器（包装 Store，不改 20 个视图）
     3) 提供「把本机名单搬到服务器」——一次性把旧数据搬上去

   原则：服务器为准，但绝不静默删本机数据；
        搬上去之前先给人数对比，让人看清楚再点。
   ========================================================== */

const Roster = {
  remote: null,        // {total, alive, byCls}
  err: '',
  busy: '',
  _pulled: false,
  _tok: '',
  _asked: false
};

/* 服务端行 → 本地 students 结构（视图只认 classId / gender / parent / no） */
function rsToLocal(r){
  return {
    id: r.id,
    no: r.sno || '',
    name: r.name || '',
    classId: r.cls || '',
    gender: r.sex || '',
    parent: r.guardian || '',
    phone: r.phone || '',
    note: r.note || ''
  };
}
/* 本地 → 服务端 */
function rsToRemote(s){
  return {
    id: s.id, sno: s.no || '', name: s.name || '', cls: s.classId || '',
    sex: s.gender || '', guardian: s.parent || '', phone: s.phone || '',
    note: s.note || '', birth: s.birth || ''
  };
}

/* 家长朋友档读不到全校名单，所以干脆不发这个请求 —— 既省一次往返，
   也不会在控制台留下一条 403 红字 */
Roster.inServer = () => !!(window.Net && Net.mode === 'server' && Net.me
                            && Net.myGroup !== 'guest');

async function rsLoad(force){
  if(!Roster.inServer()) return;
  if(Roster.remote && !force) return;
  try{
    const d = await Net.req('stu');
    if(d && d.ok) Roster.remote = d;
    else Roster.err = (d && d.error) || '';
  }catch(e){ Roster.err = (e && e.message) || ''; }
}

/* 服务端 → 本地：只在服务端确实有人时才覆盖，避免把本机名单清空 */
async function rsPull(force){
  if(!Roster.inServer()) return;
  try{
    const d = await Net.req('stu');
    if(!d || !d.ok) return;
    Roster.remote = d;
    const rows = d.rows || [];
    if(!rows.length) return;                    // 服务端空：不动本机，等用户点迁移
    const byId = {};
    rows.forEach(r => { byId[r.id] = rsToLocal(r); });
    const local = Store.db.students || [];
    const kept = local.filter(s => !byId[s.id]);  // 本机独有：先留着，不删
    Store.db.students = Object.values(byId).concat(kept);
    Store.persist();
    Roster._pulled = true;
    App.render();
  }catch(e){ /* 拉不到就用本机缓存，页面不能因此白屏 */ }
}

/* 本机 → 服务端：一次性迁移 */
async function rsPushLocal(){
  if(!Roster.inServer()){ toast('要连上服务器才能搬名单'); return; }
  const rows = (Store.db.students || []).map(rsToRemote);
  if(!rows.length){ toast('本机没有学生名单'); return; }
  if(Store.db.settings && Store.db.settings.seeded){
    toast('本机这份是示例名单（48 人），不要搬到服务器。请先按实际班级录入或导入真实名单');
    return;
  }
  Roster.busy = 'push'; App.render();
  try{
    const d = await Net.req('stu/bulk', { method: 'POST', body: { rows, mode: 'merge' } });
    if(d && d.ok){
      toast('已搬到服务器：新增 ' + (d.add || 0) + ' 人，更新 ' + (d.update || 0) + ' 人');
      await rsLoad(true); await rsPull(true);
    }else{
      toast((d && d.error) || '搬迁失败');
    }
  }catch(e){ toast((e && e.message) || '搬迁失败'); }
  Roster.busy = '';
  App.render();
}

/* 单个学生写服务器（包装 Store 后自动调用，失败只提示不阻断本地保存） */
Roster.save = async function(item){
  if(!Roster.inServer() || !item) return;
  try{
    const d = await Net.req('stu/save', { method: 'POST', body: { item: rsToRemote(item) } });
    if(d && d.ok && !item.id) item.id = d.id;
  }catch(e){ /* 服务器暂时不通：本地已经存了，下次迁移会补上 */ }
};
Roster.del = async function(id){
  if(!Roster.inServer() || !id) return;
  try{ await Net.req('stu/del', { method: 'POST', body: { id } }); }catch(e){}
};

/* ---------- 包装 Store：只加同步，不改原有行为 ---------- */
(function wrapStore(){
  if(!window.Store || Store._rosterWrapped) return;
  Store._rosterWrapped = true;
  const add = Store.add.bind(Store);
  const update = Store.update.bind(Store);
  const remove = Store.remove.bind(Store);
  Store.add = function(coll, obj){
    const r = add(coll, obj);
    if(coll === 'students') Roster.save(r);
    return r;
  };
  Store.update = function(coll, id, patch){
    const r = update(coll, id, patch);
    if(coll === 'students' && r) Roster.save(r);
    return r;
  };
  Store.remove = function(coll, id){
    if(coll === 'students') Roster.del(id);
    return remove(coll, id);
  };
})();

/* ---------- 学生档案页顶部的「数据源」条 ---------- */
function rosterBar(){
  if(!Roster.inServer()){
    return `<div class="rs-bar off">
      <b>名单存在这台电脑</b>
      <span>现在是单机模式。换电脑、换浏览器都看不到这份名单；连上服务器后可全校共用。</span>
    </div>`;
  }
  const local = (Store.db.students || []).length;
  const rem = Roster.remote ? (Roster.remote.total || 0) : null;
  if(rem === null){
    return `<div class="rs-bar"><b>正在核对服务器名单…</b><span>本机 ${local} 人</span></div>`;
  }
  if(!rem && local){
    return `<div class="rs-bar warn">
      <b>服务器上还没有名单</b>
      <span>本机有 ${local} 人。点右边按钮一次搬上去，之后全校共用一份，健康晨检和学籍导出才有数据。</span>
      <button class="btn xs primary" data-act="rs-push" ${Roster.busy === 'push' ? 'disabled' : ''}>
        ${Roster.busy === 'push' ? '搬迁中…' : '名单搬到服务器'}</button>
    </div>`;
  }
  const extra = Math.max(0, local - rem);
  /* 本机是示例库时绝不能提示「补齐」—— 一点就把 48 个示例学生推上全校名单 */
  const seeded = !!(Store.db.settings && Store.db.settings.seeded);
  return `<div class="rs-bar ok">
    <b>名单在服务器</b>
    <span>全校 ${rem} 人${extra ? ' · 本机另有 ' + extra + ' 人不在服务器' : ''} · 增改删会自动同步${
      extra && seeded ? '（本机是示例名单，不用往上搬）' : ''}</span>
    ${extra && !seeded ? `<button class="btn xs" data-act="rs-push">补齐本机多出的 ${extra} 人</button>` : ''}
  </div>`;
}

/* ---------- 动作 ---------- */
Actions['rs-push'] = () => rsPushLocal();
Actions['rs-refresh'] = async () => { await rsLoad(true); await rsPull(true); toast('已按服务器名单刷新'); };

/* 登录后自动拉一次（只拉一次，避免每次渲染都打接口） */
(function autoPull(){
  if(!window.__afterRender) window.__afterRender = [];
  window.__afterRender.push(function(){
    if(!Roster.inServer()) return;
    if(Roster._pulled && Roster._tok === Net.token) return;
    Roster._tok = Net.token;
    setTimeout(() => { rsLoad(true).then(() => rsPull(true)); }, 300);
  });
})();
