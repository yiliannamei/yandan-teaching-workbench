/* ==========================================================
   mention.js · v5.0 @ 提及自动补全
   ----------------------------------------------------------
   以前要知道同事的准确姓名才敢 @，写错一个字就提醒不到人。
   现在在回复框 / 发帖正文里打一个 @ 就会列出同事，
   上下键选、回车插入，人名按服务端 /api/people 取（只含姓名与学科）。

   只在服务器模式生效；单机模式没有「别人」，不弹候选。
   ========================================================== */
(function(){
  if(typeof Views === 'undefined') return;

  const MU = { people: null, loading: false, items: [], idx: 0, ta: null, start: -1 };

  async function people(){
    if(MU.people || MU.loading) return MU.people || [];
    if(!window.Net || Net.mode !== 'server' || !Net.token) return [];
    MU.loading = true;
    const d = await Net.req('people');
    MU.loading = false;
    MU.people = (d && d.ok) ? (d.people || []) : [];
    return MU.people;
  }

  function pop(){
    let el = document.getElementById('mt-pop');
    if(!el){
      el = document.createElement('div');
      el.id = 'mt-pop';
      el.className = 'mt-pop';
      el.setAttribute('role', 'listbox');
      /* 用 mousedown：click 会先触发 textarea 的 blur 把候选藏起来 */
      el.addEventListener('mousedown', ev => {
        const b = ev.target.closest('.mt-item');
        if(!b) return;
        ev.preventDefault();
        pick(MU.items[+b.dataset.i]);
      });
      document.body.appendChild(el);
    }
    return el;
  }

  function hide(){
    const el = document.getElementById('mt-pop');
    if(el) el.style.display = 'none';
    MU.items = [];
    MU.idx = 0;
    MU.start = -1;
  }

  function place(ta){
    const el = pop();
    const r = ta.getBoundingClientRect();
    el.style.display = 'block';
    el.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 232)) + 'px';
    el.style.top = Math.min(r.bottom + 4, window.innerHeight - 180) + 'px';
  }

  function draw(){
    const el = pop();
    if(!MU.items.length){ el.style.display = 'none'; return; }
    el.innerHTML = MU.items.map((p, i) => `
      <button type="button" class="mt-item ${i === MU.idx ? 'on' : ''}" data-i="${i}" role="option">
        <span class="mt-av">${esc((p.name || '?').slice(0, 1))}</span>
        <span class="mt-nm">${esc(p.name)}</span>
        <span class="mt-sj">${esc(p.subject || '')}</span>
      </button>`).join('');
  }

  function pick(p){
    const ta = MU.ta;
    if(!ta || !p) return hide();
    const pos = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
    const s = MU.start >= 0 ? MU.start : pos;
    const before = ta.value.slice(0, s);
    const after = ta.value.slice(pos);
    const insert = '@' + p.name + ' ';
    ta.value = before + insert + after;
    const caret = (before + insert).length;
    try{ ta.setSelectionRange(caret, caret); }catch(e){}
    ta.focus();
    /* 让「草稿自动保存」这类 input 监听也能收到这次改动 */
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    hide();
  }

  /* 光标前面紧挨着的 @片段：必需是行首、空白或左括号之后的 @，避免邮箱 a@b 误触发 */
  function query(ta){
    const pos = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
    const head = ta.value.slice(Math.max(0, pos - 24), pos);
    const m = /(^|[\s(（\[【])@([^\s@]{0,20})$/.exec(head);
    if(!m) return null;
    return { q: m[2], start: pos - m[2].length - 1 };
  }

  async function onInput(e){
    const ta = e.target;
    if(!ta || ta.tagName !== 'TEXTAREA') return;
    if(!window.Net || Net.mode !== 'server' || !Net.token) return;
    const q = query(ta);
    if(!q){ hide(); return; }
    const all = await people();
    if(!all.length){ hide(); return; }
    const kw = q.q.toLowerCase();
    const hit = all.filter(p => !kw || (p.name || '').toLowerCase().indexOf(kw) > -1
                                     || (p.subject || '').toLowerCase().indexOf(kw) > -1).slice(0, 6);
    if(!hit.length){ hide(); return; }
    MU.ta = ta; MU.start = q.start; MU.items = hit; MU.idx = 0;
    place(ta);
    draw();
  }

  function onKey(e){
    if(!MU.items.length) return;
    const ta = e.target;
    if(!ta || ta.tagName !== 'TEXTAREA') return;
    if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){
      e.preventDefault();
      MU.idx = (MU.idx + (e.key === 'ArrowDown' ? 1 : MU.items.length - 1)) % MU.items.length;
      draw();
      return;
    }
    if(e.key === 'Enter' || e.key === 'Tab'){
      /* 候选开着时回车/Tab 是「选人」，不是换行 / 不是提交表单 */
      e.preventDefault();
      pick(MU.items[MU.idx]);
      return;
    }
    if(e.key === 'Escape'){ e.stopPropagation(); hide(); }
  }

  document.addEventListener('input', onInput);
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('focusout', e => {
    if(e.target && e.target.tagName === 'TEXTAREA') setTimeout(hide, 180);
  });
  window.addEventListener('scroll', () => { if(MU.items.length) hide(); }, true);
})();
