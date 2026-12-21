/* ==========================================================
   v22-tools.js · v22.0 教学百宝箱新增四件工具（来自 v21.0）
   ----------------------------------------------------------
   tbAiHtml()        AI 摘要 · 自动分类（本地规则，离线可用）
   tbTextHtml()      文本处理（字数统计 / 去重 / 排序 / 全半角）
   tbWatermarkHtml() 图片加水印（浏览器 canvas 本地处理，不上传）
   tbFeihuaHtml()    古诗词飞花令（内置诗库，含「AI 接一句」）
   全部纯前端 + 本站 /api/ai/*，不访问任何外网。
   ========================================================== */

/* 复制到剪贴板（不依赖工具箱内部函数） */
function v22Copy(text){
  text = String(text == null ? '' : text);
  if(navigator.clipboard && navigator.clipboard.writeText){
    return navigator.clipboard.writeText(text).catch(function(){ v22CopyFallback(text); });
  }
  v22CopyFallback(text);
  return Promise.resolve();
}
function v22CopyFallback(text){
  try{
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }catch(e){}
}

/* ==========================================================
   A. AI 摘要 · 自动分类
   ========================================================== */
const V22AI = { sum: null, cls: null, sumSrc: '', busy: false };

function v22LocalSummarize(text, maxLen){
  const raw = String(text || '').replace(/[ \t]+/g, ' ').trim();
  const sents = raw.split(/(?<=[。！？!?；;])|\n+/).map(s => s.trim()).filter(Boolean);
  if(!sents.length) sents.push(raw);
  const stop = '的了是在和与及或我你他她它们这那有不也就都而为之于以等请关于';
  const grams = [];
  const zh = raw.replace(/\s+/g, '').toLowerCase();
  for(let i = 0; i < zh.length - 1; i++){
    const g = zh.slice(i, i + 2);
    if(/[\u4e00-\u9fff]{2}/.test(g) && !stop.includes(g[0]) && !stop.includes(g[1])) grams.push(g);
  }
  const freq = {};
  grams.forEach(w => { freq[w] = (freq[w] || 0) + 1; });
  const scored = sents.map((sen, idx) => {
    let sc = 0, n = 0;
    for(let i = 0; i < sen.length - 1; i++){
      const g = sen.slice(i, i + 2);
      if(freq[g]){ sc += freq[g]; n++; }
    }
    return { idx: idx, sen: sen, score: sc / (n + 3) + (idx === 0 ? 1.5 : 0) };
  }).sort((a, b) => b.score - a.score);
  const picked = [];
  let total = 0;
  scored.forEach(x => {
    if(picked.length && total + x.sen.length > maxLen) return;
    picked.push(x); total += x.sen.length;
  });
  picked.sort((a, b) => a.idx - b.idx);
  let summary = picked.map(x => x.sen).join('');
  if(summary.length > maxLen + 20) summary = summary.slice(0, maxLen) + '…';
  const kws = Object.keys(freq).sort((a, b) => freq[b] - freq[a]).slice(0, 6);
  return { ok: true, summary: summary, keywords: kws, sentenceCount: sents.length, method: 'local-js',
    note: '本机规则抽取式摘要（词频 + 首句加权），未登录时自动启用；发布前请人工核对' };
}

const V22_AI_LEX = {
  notice: ['通知', '公告', '放假', '安排', '值班', '考试', '会议', '安全提醒', '提醒', '邀请函', '校务'],
  resource: ['教案', '课件', '微课', '课堂实录', '作业设计', '练习', '教研', '资源', '教学设计'],
  teaching: ['教学计划', '备课', '听课记录', '作业批改', '课后服务', '教学目标', '课堂'],
  moral: ['德育', '班会', '升旗', '礼仪', '宪法', '志愿', '文明', '习惯', '主题活动'],
  work: ['作品', '绘画', '水彩', '书法', '实验', '作文', '手工', '展评', '展示', '科学'],
  canteen: ['菜谱', '食堂', '午餐', '营养', '食材', '食谱', '膳食', '配餐'],
  family: ['家长', '请假', '留言', '孩子', '接送', '家校', '反馈', '建议', '作业量'],
  wb: ['充电', '充电头', '手机', '平板', '电脑外设', '键盘', '鼠标', '耳机', '硬件', '数码', '一体机', '外设'],
  tech: ['网络', '交换机', '系统', '驱动', '故障', '编程', '代码', '软件', 'wps', 'office', '打印机', '机房', '端口', '运维', '触控'],
  color: ['配色', '色卡', '调色', '海报', '字体', '摄影', '色温', '课件设计', '视觉', 'hsl'],
  ent: ['影视', '纪录片', '音乐', '合唱', '社团', '文娱', '兴趣', '好书', '电影'],
  post: ['讨论', '建议', '见闻', '分享', '推荐', '求助', '提问', '交流']
};
const V22_AI_LABEL = {
  notice: '校园通知', resource: '教学资源', teaching: '日常教学', moral: '德育活动', work: '学生展评',
  canteen: '食堂与健康', family: '家校联系', wb: 'WorkBuddy 专区', tech: '电脑技术专区',
  color: '配色坊', ent: '娱乐与兴趣分享', post: '综合讨论'
};

function v22LocalClassify(text, candidates){
  const raw = String(text || '').trim();
  const low = raw.toLowerCase();
  const grams = [];
  for(let i = 0; i < raw.length - 1; i++) grams.push(raw.slice(i, i + 2));
  const overlap = label => {
    const g = [];
    for(let i = 0; i < label.length - 1; i++) g.push(label.slice(i, i + 2));
    return g.filter(x => grams.indexOf(x) >= 0 || low.indexOf(x) >= 0).length;
  };
  if(candidates && candidates.length){
    const candScore = c => {
      let sc = overlap(c) * 2 + c.split('').filter(ch => raw.indexOf(ch) >= 0).length;
      Object.keys(V22_AI_LEX).forEach(k => {
        const lab = V22_AI_LABEL[k];
        if(lab === c || lab.indexOf(c) >= 0 || c.indexOf(lab) >= 0){
          sc += V22_AI_LEX[k].filter(w => low.indexOf(w.toLowerCase()) >= 0).length * 3;
        }
      });
      return sc;
    };
    const scored = candidates.map((c, i) => ({ label: c, score: candScore(c), i: i }))
      .sort((a, b) => (b.score - a.score) || (a.i - b.i));
    return { ok: true, label: scored[0].label, score: scored[0].score, scores: scored, method: 'local-js' };
  }
  const scored = Object.keys(V22_AI_LEX).map(k => {
    const hits = V22_AI_LEX[k].filter(w => low.indexOf(w.toLowerCase()) >= 0);
    return { kind: k, label: V22_AI_LABEL[k], score: hits.length * 3 + overlap(V22_AI_LABEL[k]), hits: hits.slice(0, 5) };
  }).sort((a, b) => b.score - a.score);
  const best = scored[0];
  return { ok: true, kind: best.kind, label: best.label, score: best.score, hits: best.hits,
    candidates: scored.slice(0, 4), method: 'local-js', note: '本机关键词规则分类，建议人工确认' };
}

function tbAiHtml(){
  const s = V22AI.sum, c = V22AI.cls;
  const sumOut = s ? `<div class="v22-ai-out">
      <div class="v22-ai-h">${icon('bulb')}摘要结果 <small>${s.method === 'local-extractive' ? '服务端本地规则' : '浏览器本地规则'} · ${s.sentenceCount} 句 → ${String(s.summary || '').length} 字</small></div>
      <div class="v22-ai-sum">${esc(s.summary || '')}</div>
      ${(s.keywords || []).length ? `<div class="v22-ai-kw"><b>关键词</b>${s.keywords.map(k => `<span class="v22-dim">${esc(k)}</span>`).join('')}</div>` : ''}
      <div class="adm-sub">${esc(s.note || '')}</div>
      <div class="v22-ai-btns"><button type="button" class="btn xs ghost" data-act="v22-ai-copy" data-which="sum">复制摘要</button></div>
    </div>` : '';
  const clsOut = c ? `<div class="v22-ai-out">
      <div class="v22-ai-h">${icon('check')}分类结果 <small>${esc(c.method === 'local-rules' ? '服务端本地规则' : '浏览器本地规则')}</small></div>
      <div class="v22-ai-cls"><b>${esc(c.label || '')}</b>${(c.hits || []).length ? `<span>命中关键词：${c.hits.map(h => esc(h)).join('、')}</span>` : ''}</div>
      ${(c.candidates || c.scores || []).length ? `<div class="v22-ai-cands">${(c.candidates || c.scores).slice(0, 5).map(x => `<span class="v22-dim">${esc(x.label)} <b>${x.score}</b></span>`).join('')}</div>` : ''}
      <div class="adm-sub">${esc(c.note || '可直接在发帖 / 通知表单里参考这个分类')}</div>
    </div>` : '';
  return `<section class="tb-mini v22-tool">
    <h3>AI 摘要 · 自动分类</h3>
    <div class="tb-mini-sub">把一段长通知、教案说明或帖子正文粘进来，一键提炼 60–160 字摘要，并判断它属于哪类内容（通知 / 教学 / 德育 / 展评 / 食堂 / 家校 / 技术 / 配色……）。全部用本地规则计算，不调用外网大模型，断网可用。</div>
    <div class="tb-mini-row" style="margin-top:12px"><label for="v22-ai-text">原文</label></div>
    <textarea id="v22-ai-text" rows="6" placeholder="粘贴需要摘要或分类的文字（建议 50 字以上）">${esc(V22AI._text || '')}</textarea>
    <div class="tb-mini-row" style="margin-top:10px">
      <label for="v22-ai-len">摘要长度</label>
      <select id="v22-ai-len">${[60, 80, 120, 160].map(n => `<option value="${n}">${n} 字</option>`).join('')}</select>
      <button type="button" class="btn primary" data-act="v22-ai-sum">生成摘要</button>
      <button type="button" class="btn ghost" data-act="v22-ai-cls">自动分类</button>
    </div>
    <div class="tb-mini-row" style="margin-top:8px"><label for="v22-ai-cand">候选分类（可选）</label>
      <input type="text" id="v22-ai-cand" style="flex:1;min-width:200px" placeholder="用顿号或逗号分隔，留空则按内置 12 类判断"></div>
    ${sumOut}${clsOut}
  </section>`;
}

async function v22AiReadText(){
  const el = document.getElementById('v22-ai-text');
  const text = el ? el.value : '';
  V22AI._text = text;
  if(!text.trim()){ toast('请先粘贴需要处理的文字'); return null; }
  return text;
}

Actions['v22-ai-sum'] = async function(){
  const text = await v22AiReadText();
  if(!text) return;
  const lenEl = document.getElementById('v22-ai-len');
  const maxLen = Number(lenEl ? lenEl.value : 80) || 80;
  V22AI.busy = true; App.render();
  let r = null;
  if(typeof Net !== 'undefined' && Net.mode === 'server' && Net.token){
    const d = await Net.req('ai/summarize', { method: 'POST', body: { text: text, maxLen: maxLen } });
    if(d && d.ok) r = d;
  }
  if(!r) r = v22LocalSummarize(text, maxLen);
  V22AI.sum = r; V22AI.busy = false;
  App.render();
};

Actions['v22-ai-cls'] = async function(){
  const text = await v22AiReadText();
  if(!text) return;
  const candEl = document.getElementById('v22-ai-cand');
  const cands = String(candEl ? candEl.value : '').split(/[、,，\s]+/).map(s => s.trim()).filter(Boolean);
  V22AI.busy = true; App.render();
  let r = null;
  if(typeof Net !== 'undefined' && Net.mode === 'server' && Net.token){
    const d = await Net.req('ai/classify', { method: 'POST', body: { text: text, candidates: cands.length ? cands : undefined } });
    if(d && d.ok) r = d;
  }
  if(!r) r = v22LocalClassify(text, cands);
  V22AI.cls = r; V22AI.busy = false;
  App.render();
};

Actions['v22-ai-copy'] = function(ds){
  const s = V22AI.sum;
  if(!s || !s.summary){ toast('还没有摘要'); return; }
  v22Copy(s.summary);
  toast('摘要已复制');
};

/* ==========================================================
   B. 文本处理
   ========================================================== */
const V22TX = { out: '', stat: '', src: '' };

function tbTextHtml(){
  const src = V22TX.src || '';
  return `<section class="tb-mini v22-tool">
    <h3>文本处理</h3>
    <div class="tb-mini-sub">班主任和家长会最常用的几件小事：统计字数、按行去重、排序、去空行、转大小写、全角转半角。全部在浏览器里完成，文字不会上传。</div>
    <div class="tb-mini-row" style="margin-top:12px"><label for="v22-tx-src">原文</label></div>
    <textarea id="v22-tx-src" rows="7" placeholder="粘贴名单、评语或通知文字，每行一条">${esc(src)}</textarea>
    <div class="v22-tx-acts">
      <button type="button" class="btn sm primary" data-act="v22-tx" data-op="stat">字数统计</button>
      <button type="button" class="btn sm" data-act="v22-tx" data-op="uniq">按行去重</button>
      <button type="button" class="btn sm" data-act="v22-tx" data-op="sort">升序排列</button>
      <button type="button" class="btn sm" data-act="v22-tx" data-op="rsort">降序排列</button>
      <button type="button" class="btn sm" data-act="v22-tx" data-op="blank">去空行</button>
      <button type="button" class="btn sm" data-act="v22-tx" data-op="trim">去首尾空格</button>
      <button type="button" class="btn sm" data-act="v22-tx" data-op="upper">转大写</button>
      <button type="button" class="btn sm" data-act="v22-tx" data-op="lower">转小写</button>
      <button type="button" class="btn sm" data-act="v22-tx" data-op="half">全角转半角</button>
      <button type="button" class="btn sm" data-act="v22-tx" data-op="clear">清空</button>
    </div>
    ${V22TX.stat ? `<div class="v22-tx-stat">${esc(V22TX.stat)}</div>` : ''}
    <div class="tb-mini-row" style="margin-top:10px"><label for="v22-tx-out">结果</label>
      <button type="button" class="btn sm ghost" data-act="v22-tx-copy">复制结果</button></div>
    <textarea id="v22-tx-out" rows="7" readonly placeholder="处理结果会显示在这里">${esc(V22TX.out)}</textarea>
  </section>`;
}

function v22FullToHalf(s){
  return String(s || '').replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0)).replace(/\u3000/g, ' ');
}

Actions['v22-tx'] = function(ds){
  const el = document.getElementById('v22-tx-src');
  const src = el ? el.value : '';
  V22TX.src = src;
  const op = ds.op || 'stat';
  const lines = src.split(/\r?\n/);
  const nonEmpty = lines.filter(x => x.trim());
  if(op === 'clear'){ V22TX.src = ''; V22TX.out = ''; V22TX.stat = ''; App.render(); return; }
  if(op === 'stat'){
    const chars = src.replace(/\s/g, '').length;
    const zh = (src.match(/[\u4e00-\u9fff]/g) || []).length;
    const words = (src.match(/[A-Za-z0-9]+/g) || []).length;
    const punct = (src.match(/[，。！？；：、,.!?;:"'“”‘’（）()《》—…]/g) || []).length;
    V22TX.stat = `总字符 ${src.length} · 不含空白 ${chars} · 汉字 ${zh} · 英文/数字词 ${words} · 标点 ${punct} · 行数 ${lines.length}（非空 ${nonEmpty.length} 行）`;
    V22TX.out = src;
    App.render(); return;
  }
  let out = src;
  if(op === 'uniq'){ const seen = {}; out = lines.filter(l => { const k = l.trim(); if(!k) return false; if(seen[k]) return false; seen[k] = 1; return true; }).join('\n'); }
  else if(op === 'sort') out = nonEmpty.slice().sort((a, b) => a.localeCompare(b, 'zh-Hans-CN')).join('\n');
  else if(op === 'rsort') out = nonEmpty.slice().sort((a, b) => b.localeCompare(a, 'zh-Hans-CN')).join('\n');
  else if(op === 'blank') out = nonEmpty.join('\n');
  else if(op === 'trim') out = lines.map(l => l.trim()).join('\n');
  else if(op === 'upper') out = src.toUpperCase();
  else if(op === 'lower') out = src.toLowerCase();
  else if(op === 'half') out = v22FullToHalf(src);
  const before = lines.length, after = out.split(/\r?\n/).filter(x => x.trim()).length;
  V22TX.out = out;
  V22TX.stat = `处理完成：${before} 行 → ${after} 行，${src.length} 字符 → ${out.length} 字符`;
  App.render();
};

Actions['v22-tx-copy'] = function(){
  if(!V22TX.out){ toast('还没有可复制的结果'); return; }
  v22Copy(V22TX.out);
  toast('结果已复制');
};

/* ==========================================================
   C. 图片加水印（canvas 本地处理）
   ========================================================== */
const V22WM = { img: null, name: '', info: '', out: '', w: 0, h: 0 };

function tbWatermarkHtml(){
  const w = V22WM;
  return `<section class="tb-mini v22-tool">
    <h3>图片加水印</h3>
    <div class="tb-mini-sub">给课件截图、活动照片、学生作品图加上「仅供教学使用」「燕丹学校」等文字水印，防止外传被冒用。图片只在你的浏览器里用 canvas 处理，<b>不会上传到任何服务器</b>。</div>
    <div class="tb-mini-row" style="margin-top:12px"><label for="v22-wm-file">选择图片</label>
      <input type="file" id="v22-wm-file" accept="image/*">
      <span class="adm-sub">${w.img ? esc(w.name) + ' · ' + esc(w.info) : '支持 JPG / PNG / WebP'}</span></div>
    <div class="tb-mini-row"><label for="v22-wm-text">水印文字</label>
      <input type="text" id="v22-wm-text" style="flex:1;min-width:200px" maxlength="40" value="燕丹学校 · 仅供教学使用"></div>
    <div class="tb-mini-row">
      <label for="v22-wm-pos">位置</label>
      <select id="v22-wm-pos"><option value="br">右下角</option><option value="center">居中大字</option><option value="tile">全图平铺</option><option value="tl">左上角</option></select>
      <label for="v22-wm-op" style="margin-left:10px">不透明度</label>
      <input type="range" id="v22-wm-op" min="10" max="90" value="40" style="width:120px">
      <label for="v22-wm-size" style="margin-left:10px">字号</label>
      <input type="range" id="v22-wm-size" min="3" max="12" value="5" style="width:100px">
      <button type="button" class="btn primary" data-act="v22-wm-run">生成水印图</button>
    </div>
    ${w.out ? `<div class="v22-wm-out">
        <img src="${w.out}" alt="水印预览">
        <div class="v22-wm-side">
          <b>水印已生成</b>
          <div class="adm-sub">${esc(w.name)} · ${w.w}×${w.h} 像素</div>
          <a class="btn sm primary" href="${w.out}" download="水印-${esc(w.name.replace(/\.[^.]+$/, ''))}.jpg">下载水印图</a>
          <div class="adm-sub">右键图片也可「图片另存为」</div>
        </div>
      </div>` : ''}
  </section>`;
}

document.addEventListener('change', function(e){
  const t = e.target;
  if(!t || t.id !== 'v22-wm-file') return;
  const f = t.files && t.files[0];
  if(!f) return;
  if(!/^image\//.test(f.type)){ toast('请选择图片文件（JPG / PNG / WebP）'); return; }
  const fr = new FileReader();
  fr.onload = function(){
    const img = new Image();
    img.onload = function(){
      V22WM.img = img; V22WM.name = f.name; V22WM.out = '';
      V22WM.w = img.naturalWidth; V22WM.h = img.naturalHeight;
      V22WM.info = img.naturalWidth + '×' + img.naturalHeight + ' · ' + Math.max(1, Math.round(f.size / 1024)) + ' KB';
      App.render();
    };
    img.onerror = function(){ toast('这张图片读不出来，换一张试试'); };
    img.src = fr.result;
  };
  fr.readAsDataURL(f);
});

Actions['v22-wm-run'] = function(){
  const img = V22WM.img;
  if(!img){ toast('请先选择一张图片'); return; }
  const gv = id => { const el = document.getElementById(id); return el ? el.value : ''; };
  const text = String(gv('v22-wm-text') || '').trim() || '燕丹学校';
  const pos = gv('v22-wm-pos') || 'br';
  const op = Math.max(0.1, Math.min(0.9, Number(gv('v22-wm-op') || 40) / 100));
  const size = Math.max(3, Math.min(12, Number(gv('v22-wm-size') || 5))) / 100;
  try{
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const fs = Math.max(14, Math.round(cv.width * size));
    ctx.font = '600 ' + fs + 'px "Microsoft YaHei","PingFang SC",sans-serif';
    ctx.textBaseline = 'middle';
    const draw = (x, y, rot) => {
      ctx.save(); ctx.translate(x, y); if(rot) ctx.rotate(rot);
      ctx.lineWidth = Math.max(1, fs / 12);
      ctx.strokeStyle = 'rgba(0,0,0,' + (op * 0.55).toFixed(2) + ')';
      ctx.fillStyle = 'rgba(255,255,255,' + op.toFixed(2) + ')';
      ctx.strokeText(text, 0, 0); ctx.fillText(text, 0, 0);
      ctx.restore();
    };
    if(pos === 'center'){
      ctx.textAlign = 'center';
      const big = Math.round(cv.width * Math.max(0.08, size * 1.6));
      ctx.font = '700 ' + big + 'px "Microsoft YaHei","PingFang SC",sans-serif';
      ctx.save(); ctx.translate(cv.width / 2, cv.height / 2); ctx.rotate(-Math.PI / 9);
      ctx.lineWidth = Math.max(1, big / 16);
      ctx.strokeStyle = 'rgba(0,0,0,' + (op * 0.5).toFixed(2) + ')';
      ctx.fillStyle = 'rgba(255,255,255,' + (op * 0.85).toFixed(2) + ')';
      ctx.strokeText(text, 0, 0); ctx.fillText(text, 0, 0);
      ctx.restore();
    } else if(pos === 'tile'){
      ctx.textAlign = 'center';
      const tw = ctx.measureText(text).width + fs * 3;
      const stepX = Math.max(tw, cv.width / 3), stepY = Math.max(fs * 5, cv.height / 5);
      let row = 0;
      for(let y = stepY / 2; y < cv.height + stepY; y += stepY){
        for(let x = (row % 2 ? 0 : -stepX / 2); x < cv.width + stepX; x += stepX) draw(x, y, -Math.PI / 8);
        row++;
      }
    } else {
      const tw = ctx.measureText(text).width;
      const pad = Math.round(fs * 0.8);
      if(pos === 'tl'){ ctx.textAlign = 'left'; draw(pad, pad + fs / 2, 0); }
      else { ctx.textAlign = 'right'; draw(cv.width - pad, cv.height - pad - fs / 2, 0); }
    }
    V22WM.out = cv.toDataURL('image/jpeg', 0.92);
    V22WM.w = cv.width; V22WM.h = cv.height;
    App.render();
    toast('水印已生成，可点「下载水印图」保存');
  }catch(err){
    toast('生成失败：' + (err.message || err));
  }
};

/* ==========================================================
   D. 古诗词飞花令（内置诗库 + AI 接句）
   ========================================================== */
const FH_POEMS = [
  ['静夜思', '李白', '床前明月光/疑是地上霜/举头望明月/低头思故乡'],
  ['春晓', '孟浩然', '春眠不觉晓/处处闻啼鸟/夜来风雨声/花落知多少'],
  ['咏柳', '贺知章', '碧玉妆成一树高/万条垂下绿丝绦/不知细叶谁裁出/二月春风似剪刀'],
  ['回乡偶书', '贺知章', '少小离家老大回/乡音无改鬓毛衰/儿童相见不相识/笑问客从何处来'],
  ['凉州词', '王之涣', '黄河远上白云间/一片孤城万仞山/羌笛何须怨杨柳/春风不度玉门关'],
  ['登鹳雀楼', '王之涣', '白日依山尽/黄河入海流/欲穷千里目/更上一层楼'],
  ['望庐山瀑布', '李白', '日照香炉生紫烟/遥看瀑布挂前川/飞流直下三千尺/疑是银河落九天'],
  ['早发白帝城', '李白', '朝辞白帝彩云间/千里江陵一日还/两岸猿声啼不住/轻舟已过万重山'],
  ['黄鹤楼送孟浩然之广陵', '李白', '故人西辞黄鹤楼/烟花三月下扬州/孤帆远影碧空尽/唯见长江天际流'],
  ['望天门山', '李白', '天门中断楚江开/碧水东流至此回/两岸青山相对出/孤帆一片日边来'],
  ['赠汪伦', '李白', '李白乘舟将欲行/忽闻岸上踏歌声/桃花潭水深千尺/不及汪伦送我情'],
  ['独坐敬亭山', '李白', '众鸟高飞尽/孤云独去闲/相看两不厌/只有敬亭山'],
  ['春夜洛城闻笛', '李白', '谁家玉笛暗飞声/散入春风满洛城/此夜曲中闻折柳/何人不起故园情'],
  ['绝句', '杜甫', '两个黄鹂鸣翠柳/一行白鹭上青天/窗含西岭千秋雪/门泊东吴万里船'],
  ['春夜喜雨', '杜甫', '好雨知时节/当春乃发生/随风潜入夜/润物细无声'],
  ['江畔独步寻花', '杜甫', '黄四娘家花满蹊/千朵万朵压枝低/留连戏蝶时时舞/自在娇莺恰恰啼'],
  ['江南逢李龟年', '杜甫', '岐王宅里寻常见/崔九堂前几度闻/正是江南好风景/落花时节又逢君'],
  ['山行', '杜牧', '远上寒山石径斜/白云生处有人家/停车坐爱枫林晚/霜叶红于二月花'],
  ['清明', '杜牧', '清明时节雨纷纷/路上行人欲断魂/借问酒家何处有/牧童遥指杏花村'],
  ['江南春', '杜牧', '千里莺啼绿映红/水村山郭酒旗风/南朝四百八十寺/多少楼台烟雨中'],
  ['泊秦淮', '杜牧', '烟笼寒水月笼沙/夜泊秦淮近酒家/商女不知亡国恨/隔江犹唱后庭花'],
  ['秋夕', '杜牧', '银烛秋光冷画屏/轻罗小扇扑流萤/天阶夜色凉如水/卧看牵牛织女星'],
  ['枫桥夜泊', '张继', '月落乌啼霜满天/江枫渔火对愁眠/姑苏城外寒山寺/夜半钟声到客船'],
  ['泊船瓜洲', '王安石', '京口瓜洲一水间/钟山只隔数重山/春风又绿江南岸/明月何时照我还'],
  ['元日', '王安石', '爆竹声中一岁除/春风送暖入屠苏/千门万户曈曈日/总把新桃换旧符'],
  ['梅花', '王安石', '墙角数枝梅/凌寒独自开/遥知不是雪/为有暗香来'],
  ['题西林壁', '苏轼', '横看成岭侧成峰/远近高低各不同/不识庐山真面目/只缘身在此山中'],
  ['饮湖上初晴后雨', '苏轼', '水光潋滟晴方好/山色空蒙雨亦奇/欲把西湖比西子/淡妆浓抹总相宜'],
  ['六月二十七日望湖楼醉书', '苏轼', '黑云翻墨未遮山/白雨跳珠乱入船/卷地风来忽吹散/望湖楼下水如天'],
  ['惠崇春江晚景', '苏轼', '竹外桃花三两枝/春江水暖鸭先知/蒌蒿满地芦芽短/正是河豚欲上时'],
  ['水调歌头（节选）', '苏轼', '明月几时有/把酒问青天/但愿人长久/千里共婵娟'],
  ['小池', '杨万里', '泉眼无声惜细流/树阴照水爱晴柔/小荷才露尖尖角/早有蜻蜓立上头'],
  ['晓出净慈寺送林子方', '杨万里', '毕竟西湖六月中/风光不与四时同/接天莲叶无穷碧/映日荷花别样红'],
  ['宿新市徐公店', '杨万里', '篱落疏疏一径深/树头新绿未成阴/儿童急走追黄蝶/飞入菜花无处寻'],
  ['稚子弄冰', '杨万里', '稚子金盆脱晓冰/彩丝穿取当银钲/敲成玉磬穿林响/忽作玻璃碎地声'],
  ['村居', '高鼎', '草长莺飞二月天/拂堤杨柳醉春烟/儿童散学归来早/忙趁东风放纸鸢'],
  ['悯农', '李绅', '锄禾日当午/汗滴禾下土/谁知盘中餐/粒粒皆辛苦'],
  ['江雪', '柳宗元', '千山鸟飞绝/万径人踪灭/孤舟蓑笠翁/独钓寒江雪'],
  ['草', '白居易', '离离原上草/一岁一枯荣/野火烧不尽/春风吹又生'],
  ['忆江南', '白居易', '江南好/风景旧曾谙/日出江花红胜火/春来江水绿如蓝/能不忆江南'],
  ['暮江吟', '白居易', '一道残阳铺水中/半江瑟瑟半江红/可怜九月初三夜/露似真珠月似弓'],
  ['池上', '白居易', '小娃撑小艇/偷采白莲回/不解藏踪迹/浮萍一道开'],
  ['九月九日忆山东兄弟', '王维', '独在异乡为异客/每逢佳节倍思亲/遥知兄弟登高处/遍插茱萸少一人'],
  ['鹿柴', '王维', '空山不见人/但闻人语响/返景入深林/复照青苔上'],
  ['送元二使安西', '王维', '渭城朝雨浥轻尘/客舍青青柳色新/劝君更尽一杯酒/西出阳关无故人'],
  ['竹里馆', '王维', '独坐幽篁里/弹琴复长啸/深林人不知/明月来相照'],
  ['鸟鸣涧', '王维', '人闲桂花落/夜静春山空/月出惊山鸟/时鸣春涧中'],
  ['山居秋暝', '王维', '空山新雨后/天气晚来秋/明月松间照/清泉石上流'],
  ['相思', '王维', '红豆生南国/春来发几枝/愿君多采撷/此物最相思'],
  ['画', '王维（传）', '远看山有色/近听水无声/春去花还在/人来鸟不惊'],
  ['出塞', '王昌龄', '秦时明月汉时关/万里长征人未还/但使龙城飞将在/不教胡马度阴山'],
  ['芙蓉楼送辛渐', '王昌龄', '寒雨连江夜入吴/平明送客楚山孤/洛阳亲友如相问/一片冰心在玉壶'],
  ['从军行', '王昌龄', '青海长云暗雪山/孤城遥望玉门关/黄沙百战穿金甲/不破楼兰终不还'],
  ['游子吟', '孟郊', '慈母手中线/游子身上衣/临行密密缝/意恐迟迟归/谁言寸草心/报得三春晖'],
  ['春日', '朱熹', '胜日寻芳泗水滨/无边光景一时新/等闲识得东风面/万紫千红总是春'],
  ['观书有感', '朱熹', '半亩方塘一鉴开/天光云影共徘徊/问渠那得清如许/为有源头活水来'],
  ['题临安邸', '林升', '山外青山楼外楼/西湖歌舞几时休/暖风熏得游人醉/直把杭州作汴州'],
  ['示儿', '陆游', '死去元知万事空/但悲不见九州同/王师北定中原日/家祭无忘告乃翁'],
  ['游山西村', '陆游', '莫笑农家腊酒浑/丰年留客足鸡豚/山重水复疑无路/柳暗花明又一村'],
  ['秋夜将晓出篱门迎凉有感', '陆游', '三万里河东入海/五千仞岳上摩天/遗民泪尽胡尘里/南望王师又一年'],
  ['四时田园杂兴', '范成大', '昼出耘田夜绩麻/村庄儿女各当家/童孙未解供耕织/也傍桑阴学种瓜'],
  ['村晚', '雷震', '草满池塘水满陂/山衔落日浸寒漪/牧童归去横牛背/短笛无腔信口吹'],
  ['石灰吟', '于谦', '千锤万凿出深山/烈火焚烧若等闲/粉骨碎身浑不怕/要留清白在人间'],
  ['竹石', '郑燮', '咬定青山不放松/立根原在破岩中/千磨万击还坚劲/任尔东西南北风'],
  ['墨梅', '王冕', '我家洗砚池头树/朵朵花开淡墨痕/不要人夸好颜色/只留清气满乾坤'],
  ['己亥杂诗', '龚自珍', '九州生气恃风雷/万马齐喑究可哀/我劝天公重抖擞/不拘一格降人才'],
  ['蜂', '罗隐', '不论平地与山尖/无限风光尽被占/采得百花成蜜后/为谁辛苦为谁甜'],
  ['夜书所见', '叶绍翁', '萧萧梧叶送寒声/江上秋风动客情/知有儿童挑促织/夜深篱落一灯明'],
  ['游园不值', '叶绍翁', '应怜屐齿印苍苔/小扣柴扉久不开/春色满园关不住/一枝红杏出墙来'],
  ['敕勒歌', '北朝民歌', '敕勒川/阴山下/天似穹庐/笼盖四野/天苍苍/野茫茫/风吹草低见牛羊'],
  ['凉州词', '王翰', '葡萄美酒夜光杯/欲饮琵琶马上催/醉卧沙场君莫笑/古来征战几人回'],
  ['塞下曲', '卢纶', '月黑雁飞高/单于夜遁逃/欲将轻骑逐/大雪满弓刀'],
  ['望洞庭', '刘禹锡', '湖光秋月两相和/潭面无风镜未磨/遥望洞庭山水翠/白银盘里一青螺'],
  ['秋词', '刘禹锡', '自古逢秋悲寂寥/我言秋日胜春朝/晴空一鹤排云上/便引诗情到碧霄'],
  ['浪淘沙', '刘禹锡', '九曲黄河万里沙/浪淘风簸自天涯/如今直上银河去/同到牵牛织女家'],
  ['竹枝词', '刘禹锡', '杨柳青青江水平/闻郎江上唱歌声/东边日出西边雨/道是无晴却有晴'],
  ['别董大', '高适', '千里黄云白日曛/北风吹雁雪纷纷/莫愁前路无知己/天下谁人不识君'],
  ['嫦娥', '李商隐', '云母屏风烛影深/长河渐落晓星沉/嫦娥应悔偷灵药/碧海青天夜夜心'],
  ['乐游原', '李商隐', '向晚意不适/驱车登古原/夕阳无限好/只是近黄昏'],
  ['夜雨寄北', '李商隐', '君问归期未有期/巴山夜雨涨秋池/何当共剪西窗烛/却话巴山夜雨时'],
  ['饮酒（节选）', '陶渊明', '结庐在人境/而无车马喧/采菊东篱下/悠然见南山'],
  ['长歌行（节选）', '汉乐府', '青青园中葵/朝露待日晞/阳春布德泽/万物生光辉/少壮不努力/老大徒伤悲'],
  ['观沧海（节选）', '曹操', '东临碣石/以观沧海/水何澹澹/山岛竦峙/树木丛生/百草丰茂/秋风萧瑟/洪波涌起/日月之行/若出其中/星汉灿烂/若出其里'],
  ['次北固山下', '王湾', '客路青山外/行舟绿水前/潮平两岸阔/风正一帆悬/海日生残夜/江春入旧年'],
  ['天净沙·秋思', '马致远', '枯藤老树昏鸦/小桥流水人家/古道西风瘦马/夕阳西下/断肠人在天涯'],
  ['寻隐者不遇', '贾岛', '松下问童子/言师采药去/只在此山中/云深不知处'],
  ['江上渔者', '范仲淹', '江上往来人/但爱鲈鱼美/君看一叶舟/出没风波里'],
  ['风', '李峤', '解落三秋叶/能开二月花/过江千尺浪/入竹万竿斜']
];

const FH_LINES = (function(){
  const out = [];
  FH_POEMS.forEach(function(p){
    p[2].split('/').forEach(function(l){
      const line = l.trim();
      if(line.length >= 4) out.push({ l: line, t: p[0], a: p[1] });
    });
  });
  return out;
})();

const V22FH = { key: '月', used: [], user: 0, ai: 0, msg: '', hint: '', last: '', input: '' };
const FH_KEYS = ['花', '月', '风', '雨', '雪', '山', '水', '春', '江', '日', '云', '夜', '天', '人', '心', '白', '青', '红'];

function fhNorm(s){
  return String(s || '').replace(/[\s，。！？、；：,.!?;:"'“”‘’（）()《》〈〉—…·]/g, '');
}
function fhPool(key){
  return FH_LINES.filter(function(x){ return x.l.indexOf(key) >= 0; });
}

function tbFeihuaHtml(){
  const key = V22FH.key;
  const pool = fhPool(key);
  const usedSet = {};
  V22FH.used.forEach(function(u){ usedSet[u] = 1; });
  const left = pool.filter(function(x){ return !usedSet[fhNorm(x.l)]; });
  const usedHtml = V22FH.used.length
    ? V22FH.used.map(function(u){ return '<span class="v22-fh-used">' + esc(u) + '</span>'; }).join('')
    : '<span class="adm-sub">还没有人接令，先说一句带「' + esc(key) + '」字的诗句吧</span>';
  return `<section class="tb-mini v22-tool v22-fh">
    <h3>古诗词飞花令</h3>
    <div class="tb-mini-sub">围绕令字轮流说出含这个字的诗句，内置 ${FH_POEMS.length} 首小学—初中必背古诗（${FH_LINES.length} 句），可人机对战：你说一句，AI 接一句。</div>
    <div class="v22-fh-top">
      <div class="v22-fh-key"><span>令字</span><b>${esc(key)}</b></div>
      <div class="v22-fh-meta">诗库中含「${esc(key)}」字的诗句 <b>${pool.length}</b> 句 · 还剩 <b>${left.length}</b> 句</div>
      <div class="v22-fh-score"><span>你 <b>${V22FH.user}</b> 句</span><span>AI <b>${V22FH.ai}</b> 句</span></div>
    </div>
    <div class="tb-mini-row">
      <label for="v22-fh-key">换令字</label>
      <select id="v22-fh-key">${FH_KEYS.map(function(k){ return '<option value="' + k + '"' + (k === key ? ' selected' : '') + '>' + k + '</option>'; }).join('')}</select>
      <input type="text" id="v22-fh-custom" maxlength="1" style="width:70px" placeholder="自定一字">
      <button type="button" class="btn sm ghost" data-act="v22-fh-set">开始新一局</button>
      <button type="button" class="btn sm ghost" data-act="v22-fh-hint">AI 提示</button>
    </div>
    <div class="v22-fh-say">
      <input type="text" id="v22-fh-in" placeholder="输入含「${esc(key)}」字的诗句，例如：床前明月光" value="${esc(V22FH.input || '')}">
      <button type="button" class="btn primary" data-act="v22-fh-say">接令</button>
      <button type="button" class="btn" data-act="v22-fh-ai">AI 接一句</button>
    </div>
    ${V22FH.msg ? `<div class="v22-fh-msg">${esc(V22FH.msg)}</div>` : ''}
    ${V22FH.hint ? `<div class="v22-fh-hint">提示：${esc(V22FH.hint)}</div>` : ''}
    <div class="v22-fh-list"><b>已接诗句（${V22FH.used.length}）</b><div class="v22-fh-chips">${usedHtml}</div></div>
  </section>`;
}

Actions['v22-fh-set'] = function(){
  const sel = document.getElementById('v22-fh-key');
  const cus = document.getElementById('v22-fh-custom');
  let key = sel ? sel.value : V22FH.key;
  const c = cus ? String(cus.value || '').trim() : '';
  if(c) key = c.slice(0, 1);
  if(!key) key = '月';
  if(fhPool(key).length < 3){ toast('诗库里带「' + key + '」字的诗句太少，换一个字试试'); return; }
  V22FH.key = key; V22FH.used = []; V22FH.user = 0; V22FH.ai = 0;
  V22FH.msg = '新一局开始！令字：' + key + ' —— 请先接令'; V22FH.hint = ''; V22FH.input = '';
  App.render();
};

Actions['v22-fh-say'] = function(){
  const el = document.getElementById('v22-fh-in');
  const raw = el ? el.value : '';
  V22FH.input = raw;
  const key = V22FH.key;
  const norm = fhNorm(raw);
  if(!norm){ toast('请先输入一句诗'); return; }
  if(norm.indexOf(key) < 0){ V22FH.msg = '这句里没有「' + key + '」字，换一句试试。'; App.render(); return; }
  if(V22FH.used.indexOf(norm) >= 0){ V22FH.msg = '这句已经说过了，换一句吧。'; App.render(); return; }
  const hit = fhPool(key).filter(function(x){ return fhNorm(x.l) === norm; })[0];
  if(!hit){
    V22FH.msg = '诗库里没有找到这句 —— 检查一下有没有错别字，或点「AI 提示」看一句。';
    App.render(); return;
  }
  V22FH.used.push(norm); V22FH.user++;
  V22FH.input = '';
  V22FH.msg = '✔ 接令成功：' + hit.l + ' —— ' + hit.t + ' · ' + hit.a;
  V22FH.hint = '';
  App.render();
};

Actions['v22-fh-ai'] = function(){
  const key = V22FH.key;
  const usedSet = {};
  V22FH.used.forEach(function(u){ usedSet[u] = 1; });
  const left = fhPool(key).filter(function(x){ return !usedSet[fhNorm(x.l)]; });
  if(!left.length){
    V22FH.msg = 'AI 认输！诗库里带「' + key + '」字的诗句都被你说完了，换一个令字再来一局。';
    App.render(); return;
  }
  const pick = left[Math.floor(Math.random() * left.length)];
  V22FH.used.push(fhNorm(pick.l)); V22FH.ai++;
  V22FH.msg = 'AI 接：' + pick.l + ' —— ' + pick.t + ' · ' + pick.a;
  V22FH.hint = '';
  App.render();
};

Actions['v22-fh-hint'] = function(){
  const key = V22FH.key;
  const usedSet = {};
  V22FH.used.forEach(function(u){ usedSet[u] = 1; });
  const left = fhPool(key).filter(function(x){ return !usedSet[fhNorm(x.l)]; });
  if(!left.length){ V22FH.hint = '诗库里带「' + key + '」字的句子已经用完了'; App.render(); return; }
  const pick = left[Math.floor(Math.random() * left.length)];
  V22FH.hint = '「' + pick.l.slice(0, 2) + '……」（' + pick.t + ' · ' + pick.a + '，共 ' + pick.l.length + ' 字）';
  App.render();
};
