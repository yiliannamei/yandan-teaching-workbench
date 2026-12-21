/* ==========================================================
   files.js · 附件与视频的本地二进制存储
   说明：正文、元数据仍存 localStorage；文件本体存 IndexedDB，
        避免 localStorage 5MB 上限被一个视频撑爆。
        数据全部留在本机，不上传任何服务器。
   ========================================================== */
const Files = {
  _db: null,
  _pending: null,
  MAX_IMG: 8 * 1024 * 1024,      // 单张图片 / 文档 8MB
  MAX_VIDEO: 300 * 1024 * 1024,  // 单个视频 300MB

  supported(){
    try { return !!window.indexedDB; } catch(e){ return false; }
  },

  open(){
    if(this._pending) return this._pending;
    this._pending = new Promise((resolve, reject) => {
      if(!this.supported()){ reject(new Error('当前浏览器不支持本地附件库')); return; }
      let req;
      try { req = indexedDB.open('twb-files', 1); } catch(e){ reject(e); return; }
      req.onupgradeneeded = () => {
        const db = req.result;
        if(!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' });
      };
      req.onsuccess = () => { this._db = req.result; resolve(this._db); };
      req.onerror = () => reject(req.error || new Error('打开本地附件库失败'));
      req.onblocked = () => reject(new Error('本地附件库被其他标签页占用'));
    });
    return this._pending;
  },

  async _tx(mode){
    const db = await this.open();
    return db.transaction('files', mode).objectStore('files');
  },

  /* 存：id 由调用方给出（与 localStorage 里的附件元数据一一对应） */
  async put(id, blob, meta){
    const store = await this._tx('readwrite');
    return new Promise((resolve, reject) => {
      const req = store.put(Object.assign({ id, blob, at: new Date().toISOString() }, meta || {}));
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  },

  async get(id){
    const store = await this._tx('readonly');
    return new Promise((resolve, reject) => {
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  },

  async del(id){
    const store = await this._tx('readwrite');
    return new Promise((resolve, reject) => {
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  },

  async count(){
    const store = await this._tx('readonly');
    return new Promise((resolve, reject) => {
      const req = store.count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => reject(req.error);
    });
  }
};

/* ---------- 附件动作：下载 / 预览 / 删除 ---------- */
const Attach = {
  pick(accept){
    return new Promise(resolve => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = accept || '';
      inp.style.display = 'none';
      document.body.appendChild(inp);
      inp.addEventListener('change', () => {
        const f = inp.files && inp.files[0];
        inp.remove();
        resolve(f || null);
      });
      inp.click();
    });
  },

  fmtSize(n){
    const v = Number(n) || 0;
    if(v < 1024) return v + ' B';
    if(v < 1024 * 1024) return (v / 1024).toFixed(0) + ' KB';
    return (v / 1024 / 1024).toFixed(1) + ' MB';
  },

  /* 按扩展名给个类型，用于图标与预览方式 */
  kindOf(name, type){
    const ext = String(name || '').split('.').pop().toLowerCase();
    if(/^(png|jpg|jpeg|gif|webp|bmp|svg)$/.test(ext) || /^image\//.test(type || '')) return 'img';
    if(/^(mp4|webm|mov|m4v)$/.test(ext) || /^video\//.test(type || '')) return 'video';
    if(/^(mp3|wav|m4a|aac|ogg|oga|opus|flac|amr)$/.test(ext) || /^audio\//.test(type || '')) return 'audio';
    if(ext === 'pdf') return 'pdf';
    if(/^(ppt|pptx|key)$/.test(ext)) return 'ppt';
    if(/^(doc|docx)$/.test(ext)) return 'doc';
    if(/^(xls|xlsx|csv)$/.test(ext)) return 'sheet';
    return 'file';
  },

  async save(file, limit){
    if(!file) return null;
    if(!Files.supported()){
      toast('当前浏览器不支持本地附件存储，请用 Chrome / Edge 打开');
      return null;
    }
    const cap = limit || (this.kindOf(file.name, file.type) === 'video' ? Files.MAX_VIDEO : Files.MAX_IMG);
    if(file.size > cap){
      toast(`文件超过 ${this.fmtSize(cap)} 上限，请压缩后再传`);
      return null;
    }
    const meta = {
      id: uid(),
      name: file.name,
      size: file.size,
      type: file.type || '',
      kind: this.kindOf(file.name, file.type)
    };
    try {
      await Files.put(meta.id, file, { name: meta.name, type: meta.type });
      return meta;
    } catch(e){
      toast('保存附件失败：' + e.message);
      return null;
    }
  },

  async open(meta){
    try {
      const rec = await Files.get(meta.id);
      if(!rec || !rec.blob){ toast('本机找不到这个文件（可能已被清理或换过浏览器）'); return; }
      const url = URL.createObjectURL(rec.blob);
      if(meta.kind === 'img' || meta.kind === 'video' || meta.kind === 'audio' || meta.kind === 'pdf'){
        openModal(`<div class="modal-head"><h3>${esc(meta.name)}</h3><button class="x" data-act="close-modal">×</button></div>
          <div class="attach-view">
            ${meta.kind === 'img' ? `<img src="${url}" alt="${esc(meta.name)}">` : ''}
            ${meta.kind === 'video' ? `<video src="${url}" controls autoplay playsinline></video>` : ''}
            ${meta.kind === 'audio'
              ? `<div class="audio-view"><div class="audio-ic">🎵</div><b>${esc(meta.name)}</b>
                   <audio src="${url}" controls autoplay preload="metadata"></audio>
                   <i>${esc(this.fmtSize(meta.size))} · 仅在本机播放，未上传</i></div>`
              : ''}
            ${meta.kind === 'pdf' ? `<iframe src="${url}" title="${esc(meta.name)}"></iframe>` : ''}
          </div>
          <div class="modal-foot">
            <span class="attach-hint">${esc(this.fmtSize(meta.size))} · 仅在本机打开，未上传</span>
            <a class="btn primary" href="${url}" download="${esc(meta.name)}">下载</a>
            <button class="btn" data-act="close-modal">关闭</button>
          </div>`, true);
      } else {
        const a = document.createElement('a');
        a.href = url; a.download = meta.name;
        document.body.appendChild(a); a.click(); a.remove();
        toast('已开始下载');
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch(e){
      toast('打开失败：' + e.message);
    }
  },

  iconOf(kind){
    return { img: '🖼', video: '🎬', audio: '🎵', pdf: '📄', ppt: '📊', doc: '📝', sheet: '📈', file: '📎' }[kind] || '📎';
  }
};

/* ==========================================================
   示例附件：首次运行时用 canvas 生成两张真实的记录单图片，
   外加一份 CSV 记录表，写进本机 IndexedDB。
   目的：演示时点附件能真的打开看到内容，而不是「文件不存在」。
   生成失败（如无 canvas 环境）静默跳过，不影响任何功能。
   ========================================================== */
function _cv(w, h){
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function _txt(g, text, x, y, size, color, bold){
  g.font = (bold ? '700 ' : '') + size + 'px "Microsoft YaHei","PingFang SC",sans-serif';
  g.fillStyle = color;
  g.fillText(text, x, y);
}
function _wrap(g, text, x, y, maxW, lh, size, color){
  g.font = size + 'px "Microsoft YaHei","PingFang SC",sans-serif';
  g.fillStyle = color;
  let line = '', yy = y;
  for(const ch of String(text)){
    if(g.measureText(line + ch).width > maxW){ g.fillText(line, x, yy); line = ch; yy += lh; }
    else line += ch;
  }
  if(line) g.fillText(line, x, yy);
  return yy;
}
function _blobOf(canvas){
  return new Promise(res => {
    if(!canvas.toBlob) return res(null);
    canvas.toBlob(b => res(b), 'image/png');
  });
}

/* 生成一段 6 秒的 WAV 测试音（三音上行，带淡入淡出）
   用途：让「音频通道」有东西可点，一按就能听见；不是伪造课堂录音。 */
function _wavTestTone(){
  const rate = 22050, sec = 6, n = rate * sec;
  const buf = new ArrayBuffer(44 + n * 2);
  const dv = new DataView(buf);
  const str = (off, s2) => { for(let i = 0; i < s2.length; i++) dv.setUint8(off + i, s2.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true);
  dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  str(36, 'data'); dv.setUint32(40, n * 2, true);

  const notes = [523.25, 659.25, 783.99];   /* C5 E5 G5 */
  for(let i = 0; i < n; i++){
    const t = i / rate;
    const seg = Math.min(2, Math.floor(t / 2));
    const local = t - seg * 2;
    const env = Math.min(1, local / 0.06) * Math.max(0, 1 - (local - 1.55) / 0.45);
    const f = notes[seg];
    const v = (Math.sin(2 * Math.PI * f * t) * 0.5 + Math.sin(2 * Math.PI * f * 2 * t) * 0.12) * env * 0.42;
    dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

function _drawRecordSheet(){
  const c = _cv(1120, 800), g = c.getContext('2d');
  g.fillStyle = '#FBFDFC'; g.fillRect(0, 0, 1120, 800);
  g.fillStyle = '#4E8C7A'; g.fillRect(0, 0, 1120, 12);

  _txt(g, '磁铁的两极 · 实验记录单', 64, 92, 34, '#2B3A35', true);
  _txt(g, '燕丹学校 · 二年级科学 · 第 4 单元', 64, 130, 17, '#7C8F88');
  _txt(g, '姓名 ______________   小组 ______   日期 ______', 64, 160, 16, '#7C8F88');
  g.strokeStyle = '#DCE7E1'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(64, 182); g.lineTo(1056, 182); g.stroke();

  const rows = [
    ['① 我的预测', '两块磁铁靠近，哪一面会吸在一起？先画出来，再动手。'],
    ['② 我怎么做', '把两块磁铁翻来翻去试 4 次，每次记录“吸住 / 推开”。'],
    ['③ 我看到什么', '写证据，不写“很好玩”：第几次、哪两面、吸住还是推开。']
  ];
  let y = 206;
  rows.forEach(([k, v], i) => {
    g.fillStyle = i % 2 ? '#FFFFFF' : '#F5FAF7';
    g.fillRect(64, y, 992, 96);
    g.strokeStyle = '#E6EFEA'; g.lineWidth = 1.5;
    g.strokeRect(64, y, 992, 96);
    _txt(g, k, 88, y + 40, 19, '#3F7566', true);
    _wrap(g, v, 88, y + 70, 930, 24, 15, '#6B7E77');
    y += 96;
  });

  _txt(g, '④ 一句话结论', 64, 556, 19, '#3F7566', true);
  g.strokeStyle = '#DCE7E1'; g.setLineDash([6, 6]);
  g.strokeRect(64, 574, 992, 120);
  g.setLineDash([]);
  _wrap(g, '提示：结论要说清“什么情况下吸、什么情况下推”，不能只写“磁铁很好玩”。', 84, 614, 950, 26, 15, '#A8B5B0');

  _txt(g, '样例文件 · 由工作台自动生成，用于演示附件预览', 64, 750, 13, '#B6C3BE');
  return c;
}

function _drawDiarySheet(){
  const c = _cv(1120, 800), g = c.getContext('2d');
  g.fillStyle = '#FFFDF9'; g.fillRect(0, 0, 1120, 800);
  g.fillStyle = '#C98A6D'; g.fillRect(0, 0, 1120, 12);

  _txt(g, '观察日记：三段式范文与批注', 64, 92, 32, '#3A322B', true);
  _txt(g, '看到的 · 想到的 · 还想知道的 —— 每段只写一句，反而更像真的', 64, 128, 16, '#8C7B6B');
  g.strokeStyle = '#EADFD2'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(64, 150); g.lineTo(1056, 150); g.stroke();

  const blocks = [
    ['我看到的', '叶子的边上有小锯齿，摸上去有点扎手；背面比正面浅，还有一层细细的毛。', '#4E8C7A'],
    ['我想到的', '锯齿会不会是用来保护自己的？就像小刺一样，虫子咬它就扎嘴。', '#C98A6D'],
    ['我还想知道', '如果把叶子背面的毛擦掉，它还能不能挡住水？', '#7FA8C6']
  ];
  blocks.forEach(([t, v, color], i) => {
    const x = 64 + i * 344;
    g.fillStyle = '#FFFFFF';
    g.fillRect(x, 182, 312, 300);
    g.strokeStyle = '#EFE6DA'; g.lineWidth = 2;
    g.strokeRect(x, 182, 312, 300);
    g.fillStyle = color; g.fillRect(x, 182, 312, 6);
    _txt(g, t, x + 24, 226, 21, '#3A322B', true);
    _wrap(g, v, x + 24, 268, 264, 32, 17, '#5C5148');
    _txt(g, '学生原稿', x + 24, 452, 13, '#B6A797');
  });

  g.fillStyle = '#F6FBF8'; g.fillRect(64, 512, 992, 130);
  g.strokeStyle = '#DCE7E1'; g.lineWidth = 2; g.strokeRect(64, 512, 992, 130);
  _txt(g, '教师批注', 88, 548, 17, '#3F7566', true);
  _wrap(g, '第二段写出了“猜想 + 理由”，这是三年级最该表扬的地方。“擦掉毛还能不能挡水”可以直接变成下节课的对比实验——从日记里长出一节探究课。', 88, 582, 940, 26, 15, '#6B7E77');

  _txt(g, '样例文件 · 由工作台自动生成，用于演示附件预览', 64, 750, 13, '#C0B4A5');
  return c;
}

function _drawLeafBook(){
  const c = _cv(1120, 800), g = c.getContext('2d');
  g.fillStyle = '#FFFEFB'; g.fillRect(0, 0, 1120, 800);
  g.fillStyle = '#6FA37A'; g.fillRect(0, 0, 1120, 12);

  _txt(g, '我的叶子朋友 · 观察手账', 64, 92, 32, '#2F3A33', true);
  _txt(g, '一年级科学 · 连续 5 天 · 每天只写一句，不会的字用拼音', 64, 128, 15, '#8C9C96');
  g.strokeStyle = '#E6EFE7'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(64, 150); g.lineTo(1056, 150); g.stroke();

  /* 叶子简笔 */
  g.save();
  g.translate(238, 420);
  g.beginPath();
  g.moveTo(0, -158);
  g.bezierCurveTo(116, -96, 116, 96, 0, 158);
  g.bezierCurveTo(-116, 96, -116, -96, 0, -158);
  g.closePath();
  g.fillStyle = '#B7D8BE'; g.fill();
  g.strokeStyle = '#6FA37A'; g.lineWidth = 3; g.stroke();
  g.beginPath(); g.moveTo(0, -152); g.lineTo(0, 152); g.strokeStyle = '#5C8F6C'; g.lineWidth = 2; g.stroke();
  for(let i = -3; i <= 3; i++){
    const y = i * 40;
    g.beginPath();
    g.moveTo(0, y);
    g.quadraticCurveTo(46, y - 16, 88, y - 42);
    g.moveTo(0, y);
    g.quadraticCurveTo(-46, y - 16, -88, y - 42);
    g.strokeStyle = '#7FB388'; g.lineWidth = 1.4; g.stroke();
  }
  g.restore();
  _txt(g, '（此处贴一片真的叶子，或按形状画下来）', 108, 610, 13, '#A8B5B0');

  /* 右侧 5 天记录 */
  const days = [
    ['第 1 天', '我认领了操场东边那棵树，叶子边上有一圈小锯齿。'],
    ['第 2 天', '叶子的背面比正面颜色浅，还有一层细细的毛。'],
    ['第 3 天', '下过雨，叶子上有水珠，滚来滚去不掉下去。'],
    ['第 4 天', '有一片叶子被虫子咬了个小洞，洞的边是褐色的。'],
    ['第 5 天', '量身高：6 个回形针那么长，比同桌的长 1 个。']
  ];
  let y = 196;
  days.forEach(([d, t], i) => {
    g.fillStyle = i % 2 ? '#FFFFFF' : '#F7FBF8';
    g.fillRect(404, y, 652, 88);
    g.strokeStyle = '#E9F1EA'; g.lineWidth = 1.5;
    g.strokeRect(404, y, 652, 88);
    _txt(g, d, 424, y + 34, 16, '#4E8C7A', true);
    _wrap(g, t, 424, y + 62, 600, 24, 15, '#5C6E68');
    y += 88;
  });

  /* 回形针量尺 */
  _txt(g, '量身高：6 个回形针', 404, 668, 16, '#C0924F', true);
  for(let i = 0; i < 6; i++){
    const x = 604 + i * 40;
    g.strokeStyle = '#C9B79A'; g.lineWidth = 3;
    g.beginPath();
    g.roundRect ? g.roundRect(x, 650, 30, 14, 7) : g.rect(x, 650, 30, 14);
    g.stroke();
  }
  _txt(g, '样例文件 · 由工作台自动生成，用于演示附件预览', 64, 750, 13, '#B6C3BE');
  return c;
}

async function seedDemoFiles(){
  if(!Files.supported()) return;
  const ids = ['demo-a1', 'demo-a2', 'demo-a3', 'demo-s1', 'demo-s2', 'demo-s3'];
  try {
    const has = await Promise.all(ids.map(id => Files.get(id)));
    if(has.every(Boolean)) return;
  } catch(e){ return; }

  /* 论坛帖子里的手账样例 */
  try {
    const b0 = await _blobOf(_drawLeafBook());
    if(b0) await Files.put('demo-a1', b0, { name: '叶子朋友观察手账_样例.png', type: 'image/png' });
  } catch(e){}
  try {
    const csv0 = '\ufeff日期,姓名,叶子长度(回形针),叶脉清楚,有没有小洞,一句话发现\n'
      + '第1天,示例1,5,是,无,叶子边上有小锯齿\n'
      + '第2天,示例2,6,是,有,背面有细毛\n'
      + '第3天,示例3,4,一般,无,下雨后水珠不掉\n'
      + '第4天,示例4,7,是,有,被虫咬的洞是褐色\n'
      + '第5天,示例5,6,是,无,比同桌长一个回形针\n'
      + '（本行为模板说明：把“示例”换成学生姓名即可直接统计）, , , , ,\n';
    await Files.put('demo-a2', new Blob([csv0], { type: 'text/csv' }),
      { name: '观察记录汇总表_模板.csv', type: 'text/csv' });
  } catch(e){}
  /* 音频通道示例：微课列表里那条「示例音频」 */
  try {
    await Files.put('demo-a3', _wavTestTone(), { name: '示例音频_测试音.wav', type: 'audio/wav' });
  } catch(e){}

  try {
    const b1 = await _blobOf(_drawRecordSheet());
    if(b1) await Files.put('demo-s1', b1, { name: '磁铁实验记录单_样例.png', type: 'image/png' });
  } catch(e){}
  try {
    const b2 = await _blobOf(_drawDiarySheet());
    if(b2) await Files.put('demo-s2', b2, { name: '观察日记范文与批注_样例.png', type: 'image/png' });
  } catch(e){}
  try {
    const csv = '\ufeff日期,株高(cm),叶片数,今天的变化,异常与我的猜测\n'
      + '第1天,0,0,播种，浇透水,\n'
      + '第2天,0,0,土面有细小的裂纹,是不是水少了？\n'
      + '第3天,0.5,2,顶出土面，弯着腰,为什么是弯的？\n'
      + '第4天,1.2,2,直起来了，颜色偏黄,光不够？\n'
      + '第5天,2.0,4,叶子张开,长得比昨天快\n'
      + '第7天,4.5,6,茎变粗,-\n'
      + '第10天,8.0,8,开始互相遮挡,要不要间苗？\n'
      + '第14天,12.5,10,可以采收了,下次想试不同光照\n';
    await Files.put('demo-s3', new Blob([csv], { type: 'text/csv' }),
      { name: '芽苗菜生长记录表.csv', type: 'text/csv' });
  } catch(e){}
}
