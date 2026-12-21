/* ============================================================
   治理基座：审计日志 · 回收站 · 数据字典 · 角色与权限
   ------------------------------------------------------------
   设计原则：不动任何既有模块的调用代码。
   只在 Store 的写入方法外面包一层，顺手记一笔账。
   ============================================================ */

/* 集合中文名（导航到校务管理时显示人类可读的名字） */
const COLL_CN = {
  students: '学生名册', courses: '课表', events: '日程', todos: '待办',
  assignments: '作业', notices: '通知', contacts: '家校沟通', meetings: '教研活动',
  exams: '测试', scores: '成绩', behaviors: '行为记录', resources: '教学资源',
  reviews: '每周复盘', shares: '共享资源', experiments: '实验台账', literacy: '素养评价',
  pro: '专业成长', projects: '项目', reflections: '教学反思', posts: '论坛帖子',
  replies: '回帖', videos: '微课', notes: '听课笔记', observe: '听评课', audit: '审计日志', trash: '回收站'
};

/* ---------- 审计日志 ---------- */
const Audit = {
  CAP: 400,
  push(action, coll, id, label){
    const db = Store.db;
    if(!Array.isArray(db.audit)) db.audit = [];
    db.audit.push({
      id: uid(),
      at: new Date().toISOString(),
      action, coll, id: id || '',
      label: String(label || '').slice(0, 60),
      who: (db.settings && db.settings.teacher) || '我',
      role: (db.settings && db.settings.viewRole) || 'admin'
    });
    if(db.audit.length > this.CAP) db.audit.splice(0, db.audit.length - this.CAP);
    /* 用原始 persist，避免触发整页重渲染 */
    try { LS.setItem(KEY_DB, JSON.stringify(db)); } catch(e){}
  },
  all(){ return (Store.db.audit || []).slice().reverse(); },
  count(){ return (Store.db.audit || []).length; },
  clear(){ Store.db.audit = []; Store.persist(); }
};

/* ---------- 回收站（软删除） ---------- */
const Trash = {
  DAYS: 7,
  put(coll, item){
    const db = Store.db;
    if(!Array.isArray(db.trash)) db.trash = [];
    db.trash.unshift({ id: uid(), coll, item: JSON.parse(JSON.stringify(item)), at: new Date().toISOString() });
    /* 只留最近 200 条 / 7 天 */
    const cut = Date.now() - this.DAYS * 86400000;
    db.trash = db.trash.filter(t => new Date(t.at).getTime() >= cut).slice(0, 200);
  },
  all(){ return (Store.db.trash || []).slice(); },
  count(){ return (Store.db.trash || []).length; },
  restore(tid){
    const db = Store.db;
    const i = (db.trash || []).findIndex(t => t.id === tid);
    if(i < 0) return false;
    const t = db.trash[i];
    if(!Array.isArray(db[t.coll])) db[t.coll] = [];
    db[t.coll].push(t.item);
    db.trash.splice(i, 1);
    Store.persist();
    Audit.push('恢复', t.coll, t.item.id, this.labelOf(t.item));
    return true;
  },
  purge(tid){
    const db = Store.db;
    db.trash = (db.trash || []).filter(t => t.id !== tid);
    Store.persist();
  },
  empty(){
    Store.db.trash = [];
    Store.persist();
  },
  labelOf(item){
    return item && (item.title || item.name || item.topic || item.content || item.body || '') || '';
  }
};

/* ---------- 给 Store 装钩子 ---------- */
(function hookStore(){
  const oAdd = Store.add, oUpdate = Store.update, oRemove = Store.remove;

  Store.add = function(coll, obj){
    const it = oAdd.call(this, coll, obj);
    if(coll !== 'audit' && coll !== 'trash'){
      Audit.push('新增', coll, it.id, Trash.labelOf(it));
    }
    return it;
  };

  Store.update = function(coll, id, patch){
    const before = this.get(coll, id);
    const it = oUpdate.call(this, coll, id, patch);
    if(coll !== 'audit' && coll !== 'trash'){
      const keys = Object.keys(patch || {}).slice(0, 3).join('、');
      Audit.push('修改', coll, id, (Trash.labelOf(it) || '') + (keys ? '（' + keys + '）' : ''));
    }
    return it;
  };

  Store.remove = function(coll, id){
    const it = this.get(coll, id);
    if(it && coll !== 'audit' && coll !== 'trash') Trash.put(coll, it);
    const r = oRemove.call(this, coll, id);
    if(it) Audit.push('删除', coll, id, Trash.labelOf(it));
    return r;
  };
})();

/* ---------- 数据字典：从真实数据里反推字段 ---------- */
function dictOf(coll){
  const rows = Store.all(coll);
  const map = new Map();
  rows.forEach(r => {
    Object.keys(r || {}).forEach(k => {
      if(!map.has(k)) map.set(k, { k, types: new Set(), filled: 0, samples: new Set() });
      const f = map.get(k);
      const v = r[k];
      const t = Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v;
      f.types.add(t);
      const empty = v === '' || v == null || (Array.isArray(v) && !v.length);
      if(!empty){
        f.filled++;
        if(f.samples.size < 3 && (typeof v === 'string' || typeof v === 'number')){
          const s = String(v);
          if(s.length <= 28) f.samples.add(s);
        }
      }
    });
  });
  const fields = [...map.values()].map(f => ({
    k: f.k,
    type: [...f.types].filter(t => t !== 'null').join('|') || 'null',
    fill: rows.length ? Math.round(f.filled / rows.length * 100) : 0,
    samples: [...f.samples]
  })).sort((a, b) => b.fill - a.fill);
  return { rows: rows.length, fields };
}

/* 全库容量概览 */
function storageOverview(){
  let bytes = 0;
  try { bytes = (LS.getItem(KEY_DB) || '').length * 2; } catch(e){}
  const cols = Object.keys(COLL_CN).filter(k => Array.isArray(Store.db[k]) && COLL_CN[k] !== '审计日志' && COLL_CN[k] !== '回收站');
  const total = cols.reduce((n, k) => n + Store.all(k).length, 0);
  return { bytes, kb: Math.round(bytes / 1024), cols: cols.length, total };
}

/* ---------- 角色与权限（演示用，纯前端） ---------- */
const ROLES = {
  admin:   { n: '管理员', d: '可增删改一切内容、管理数据、看审计日志', badge: '管理员' },
  teacher: { n: '教师',   d: '可发帖、回帖、记教学数据，不能删除他人内容与校务管理', badge: '教师' },
  guest:   { n: '访客',   d: '只读浏览，所有新建 / 编辑 / 删除入口自动隐藏', badge: '访客·只读' }
};
function currentRole(){
  return (Store.db.settings && Store.db.settings.viewRole) || 'admin';
}
function setRole(r){
  if(!ROLES[r]) return;
  Store.db.settings.viewRole = r;
  Store.persist();
  App.render();
  toast(r === 'guest' ? '已切换为访客视角：现在只能看，不能改' : '已切换为' + ROLES[r].n + '视角');
}
/* 访客模式下要藏起来的动作关键词 */
const GUEST_BLOCK = ['-new','-add','-edit','-del','-save','-import','-upload','-pin','-reset','-clear','contact-add','notice-add','media-add'];
function isGuest(){ return currentRole() === 'guest'; }
function canWrite(){ return !isGuest(); }
