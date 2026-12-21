/* ==========================================================
   js/xiaodan-ocr.js · v25.0 小丹 · 图片 OCR 引擎（浏览器端）
   ----------------------------------------------------------
   零依赖、离线可用：Tesseract.js 5.1.1（WASM）+ 本地语言包
     js/vendor/tesseract/tesseract.min.js
     js/vendor/tesseract/worker.min.js
     js/vendor/tesseract/tesseract-core-simd-lstm.wasm.js
     js/vendor/tesseract/chi_sim.traineddata  (tessdata_fast)
     js/vendor/tesseract/eng.traineddata
   本地资源缺失时自动回退到 jsDelivr CDN（需要联网）。
   能力：
     · 图片预处理（缩放 / 灰度 / 对比度拉伸 / 二值化）
     · 中英文混合识别（chi_sim+eng），返回逐行文字 + 置信度 + 文字框 bbox
     · 两次识别择优（原图 vs 增强图），提高模糊 / 低对比度图片的准确率
     · 图片元信息统计（亮度 / 对比度 / 白底占比 / 清晰度 / 主色 / 场景提示）
   ========================================================== */
(function () {
  'use strict';
  if (window.XDOcr) return;

  var VENDOR = 'js/vendor/tesseract/';
  var CDN_JS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/';
  var CDN_CORE = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.0/';
  var CDN_LANG = 'https://tessdata.projectnaptha.com/4.0.0/';

  var ST = {
    loading: null, worker: null, engine: '', ready: false, err: '',
    progress: null, cache: {}, last: null, lang: 'chi_sim+eng'
  };

  function abs(u) {
    try { return new URL(u, document.baseURI).href; } catch (e) { return u; }
  }

  function loadScript(src) {
    return new Promise(function (ok, bad) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { ok(); };
      s.onerror = function () { bad(new Error('脚本加载失败：' + src)); };
      document.head.appendChild(s);
    });
  }

  function haveLocal() {
    /* 同源探测一个很小的文件，判断本地 OCR 资源是否已随站点发布 */
    return fetch(VENDOR + 'worker.min.js', { method: 'HEAD', cache: 'no-store' }).then(function (r) {
      return !!(r && r.ok);
    }, function () { return false; });
  }

  function createWorkerWith(opts) {
    var T = window.Tesseract;
    if (!T || !T.createWorker) throw new Error('Tesseract 未加载');
    return T.createWorker(ST.lang, 1, opts);
  }

  function setProgress(p) {
    ST.progress = p;
    if (typeof ST.onProgress === 'function') {
      try { ST.onProgress(p); } catch (e) {}
    }
  }

  /** 初始化识别引擎（单例）：先本地资源，失败回退 CDN */
  function init() {
    if (ST.worker) return Promise.resolve(ST.worker);
    if (ST.loading) return ST.loading;
    ST.err = '';
    ST.loading = haveLocal().then(function (local) {
      var base = local ? VENDOR : CDN_JS;
      return loadScript(local ? (VENDOR + 'tesseract.min.js') : (CDN_JS + 'tesseract.min.js')).then(function () {
        if (local) {
          return createWorkerWith({
            workerPath: VENDOR + 'worker.min.js',
            corePath: VENDOR + 'tesseract-core-simd-lstm.wasm.js',
            langPath: VENDOR.replace(/\/$/, ''),
            gzip: false, workerBlobURL: false,
            logger: function (m) { if (m && m.status) setProgress({ stage: m.status, p: m.progress || 0 }); }
          });
        }
        return createWorkerWith({
          workerPath: CDN_JS + 'worker.min.js',
          corePath: CDN_CORE + 'tesseract-core-simd-lstm.wasm.js',
          langPath: CDN_LANG, gzip: true, workerBlobURL: false,
          logger: function (m) { if (m && m.status) setProgress({ stage: m.status, p: m.progress || 0 }); }
        });
      }).then(function (w) {
        ST.worker = w; ST.engine = local ? 'local' : 'cdn'; ST.ready = true;
        return w;
      }, function (e) {
        /* 本地初始化失败时再试一次 CDN */
        if (local) {
          ST.loading = null;
          return loadScript(CDN_JS + 'tesseract.min.js').then(function () {
            return createWorkerWith({
              workerPath: CDN_JS + 'worker.min.js',
              corePath: CDN_CORE + 'tesseract-core-simd-lstm.wasm.js',
              langPath: CDN_LANG, gzip: true, workerBlobURL: false,
              logger: function (m) { if (m && m.status) setProgress({ stage: m.status, p: m.progress || 0 }); }
            });
          }).then(function (w) {
            ST.worker = w; ST.engine = 'cdn'; ST.ready = true; return w;
          });
        }
        throw e;
      });
    }).catch(function (e) {
      ST.loading = null;
      ST.err = (e && e.message) ? e.message : 'OCR 引擎加载失败';
      throw e;
    });
    return ST.loading;
  }

  /* ---------------- 图片读取与预处理 ---------------- */
  function loadImage(file) {
    return new Promise(function (ok, bad) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { ok({ img: img, url: url }); };
      img.onerror = function () { URL.revokeObjectURL(url); bad(new Error('图片无法读取，请换成 JPG / PNG / WebP 格式')); };
      img.src = url;
    });
  }

  function fitSize(w, h, maxSide, minSide) {
    maxSide = maxSide || 1800;
    minSide = minSide || 900;
    var s = 1;
    var long = Math.max(w, h);
    if (long > maxSide) s = maxSide / long;
    else if (Math.max(w, h) < minSide && long > 0) s = Math.min(2.2, minSide / long);
    return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)), scale: s };
  }

  /** 预处理：原图 / 灰度增强 / 二值化 */
  function prepCanvas(img, mode) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var z = fitSize(iw, ih, 1800, 1000);
    var cv = document.createElement('canvas');
    cv.width = z.w; cv.height = z.h;
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    if (mode && mode !== 'orig') {
      var d = ctx.getImageData(0, 0, cv.width, cv.height);
      var p = d.data;
      /* 亮度统计 */
      var sum = 0, n = (p.length / 4) | 0, i;
      for (i = 0; i < p.length; i += 4) {
        sum += 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      }
      var mean = sum / n;
      var minV = 255, maxV = 0;
      for (i = 0; i < p.length; i += 4) {
        var g = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
        if (g < minV) minV = g;
        if (g > maxV) maxV = g;
      }
      var lo = Math.max(0, minV + (mean - minV) * 0.35);
      var hi = Math.min(255, maxV - (maxV - mean) * 0.15);
      if (hi - lo < 40) { lo = Math.max(0, mean - 70); hi = Math.min(255, mean + 70); }
      var k = 255 / Math.max(1, hi - lo);
      for (i = 0; i < p.length; i += 4) {
        var y = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
        var v = (y - lo) * k;
        if (v < 0) v = 0; if (v > 255) v = 255;
        if (mode === 'binary') v = v > 150 ? 255 : 0;
        p[i] = p[i + 1] = p[i + 2] = v;
      }
      ctx.putImageData(d, 0, 0);
    }
    return { canvas: cv, scale: z.scale, w: cv.width, h: cv.height };
  }

  /** 图片元信息统计：亮度 / 对比度 / 白底占比 / 清晰度 / 主色 / 场景提示 */
  function stats(img) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var W = 220, H = Math.max(1, Math.round(ih / iw * W));
    if (H > 400) { H = 400; W = Math.max(1, Math.round(iw / ih * H)); }
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(img, 0, 0, W, H);
    var d;
    try { d = ctx.getImageData(0, 0, W, H); } catch (e) { return { w: iw, h: ih, ratio: +(iw / Math.max(1, ih)).toFixed(2), hint: '' }; }
    var p = d.data, n = W * H, i;
    var sum = 0, sum2 = 0, white = 0, sat = 0, grad = 0;
    var lum = new Float32Array(n);
    var buckets = {};
    for (i = 0; i < n; i++) {
      var r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2];
      var y = 0.299 * r + 0.587 * g + 0.114 * b;
      lum[i] = y;
      sum += y; sum2 += y * y;
      var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      var s = mx === 0 ? 0 : (mx - mn) / mx;
      sat += s;
      if (y > 218 && s < 0.16) white++;
      /* 主色量化到 4bit/通道 */
      var key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      buckets[key] = (buckets[key] || 0) + 1;
    }
    for (var yy = 1; yy < H; yy++) {
      for (var xx = 1; xx < W; xx++) {
        var idx = yy * W + xx;
        grad += Math.abs(lum[idx] - lum[idx - 1]) + Math.abs(lum[idx] - lum[idx - W]);
      }
    }
    var mean = sum / n;
    var std = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
    var top = Object.keys(buckets).sort(function (a, b) { return buckets[b] - buckets[a]; }).slice(0, 4).map(function (k) {
      var kk = +k;
      var r = ((kk >> 8) & 15) * 17, g = ((kk >> 4) & 15) * 17, b = (kk & 15) * 17;
      return '#' + [r, g, b].map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
    var whiteRatio = white / n, colorfulness = sat / n;
    var sharp = grad / (n * 2 * 255);
    var ratio = +(iw / Math.max(1, ih)).toFixed(2);
    var hint = 'photo';
    if (whiteRatio > 0.55 && colorfulness < 0.14) hint = 'doc';
    else if (ratio < 0.72 && whiteRatio > 0.32) hint = 'screenshot';
    else if (colorfulness > 0.30) hint = 'colorful';
    return {
      w: iw, h: ih, ratio: ratio,
      bright: +(mean / 255).toFixed(3), contrast: +(std / 255).toFixed(3),
      whiteRatio: +whiteRatio.toFixed(3), sharpness: +sharp.toFixed(4),
      colorfulness: +colorfulness.toFixed(3), hint: hint, colors: top
    };
  }

  /* ---------------- 识别 ---------------- */
  function parseBlocks(data) {
    var lines = [];
    try {
      var blocks = data.blocks || [];
      for (var bi = 0; bi < blocks.length; bi++) {
        var paras = blocks[bi].paragraphs || [];
        for (var pi = 0; pi < paras.length; pi++) {
          var lns = paras[pi].lines || [];
          for (var li = 0; li < lns.length; li++) {
            var ln = lns[li];
            var t = String(ln.text || '').replace(/\s+/g, ' ').trim();
            if (!t) continue;
            lines.push({ text: t, bbox: ln.bbox || null, conf: Math.round(ln.confidence || 0) });
          }
        }
      }
    } catch (e) {}
    if (!lines.length) {
      String(data.text || '').split(/\n+/).forEach(function (t) {
        t = t.replace(/\s+/g, ' ').trim();
        if (t) lines.push({ text: t, bbox: null, conf: Math.round(data.confidence || 0) });
      });
    }
    return lines;
  }

  function runOnce(img, mode, onProgress) {
    var prep = prepCanvas(img, mode);
    var t0 = Date.now();
    return ST.worker.recognize(prep.canvas, {}, { blocks: true, text: true }).then(function (r) {
      var data = (r && r.data) || {};
      var lines = parseBlocks(data);
      var text = String(data.text || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
      var conf = Math.round(data.confidence || 0);
      return {
        text: text, conf: conf, lines: lines, pass: mode || 'orig',
        ms: Date.now() - t0, w: prep.w, h: prep.h, scale: prep.scale,
        engine: ST.engine || 'local'
      };
    });
  }

  function scoreOf(r) {
    var chars = (r.text || '').replace(/\s/g, '').length;
    if (!chars) return 0;
    return r.conf + Math.min(18, chars / 8) + (r.pass === 'orig' ? 1.5 : 0);
  }

  /**
   * 识别图片：原图先识别；置信度低或字数很少时，再做一次灰度增强识别，择优返回。
   * @param {HTMLImageElement} img
   * @param {Function} onProgress ({stage, p, text})
   */
  function recognize(img, onProgress) {
    onProgress = onProgress || function () {};
    var t0 = Date.now();
    return init().then(function () {
      onProgress({ stage: '识别中', p: 0.05, text: '正在识别图片中的文字…' });
      ST.onProgress = function (m) {
        onProgress({ stage: '识别中', p: 0.05 + (m.p || 0) * 0.6, text: '正在识别图片中的文字…' });
      };
      return runOnce(img, 'orig', onProgress);
    }).then(function (r1) {
      var need2 = (r1.conf < 84 || r1.text.replace(/\s/g, '').length < 14);
      if (!need2) { onProgress({ stage: '识别完成', p: 1, text: '识别完成' }); return r1; }
      onProgress({ stage: '二次识别', p: 0.68, text: '首次识别置信度一般，正在增强对比度后二次识别…' });
      ST.onProgress = function (m) {
        onProgress({ stage: '二次识别', p: 0.68 + (m.p || 0) * 0.3, text: '正在增强对比度后二次识别…' });
      };
      return runOnce(img, 'gray').then(function (r2) {
        var best = scoreOf(r2) > scoreOf(r1) ? r2 : r1;
        best.tried = ['orig', 'gray'];
        best.ms = Date.now() - t0;
        onProgress({ stage: '识别完成', p: 1, text: '识别完成' });
        return best;
      }, function () {
        r1.ms = Date.now() - t0;
        onProgress({ stage: '识别完成', p: 1, text: '识别完成' });
        return r1;
      });
    }).then(function (r) {
      ST.onProgress = null;
      r.totalMs = Date.now() - t0;
      ST.last = r;
      return r;
    }, function (e) {
      ST.onProgress = null;
      throw e;
    });
  }

  /* ---------------- 后端智能分析 ---------------- */
  function analyze(ocr, st, name) {
    if (!(window.Net && Net.req)) return Promise.resolve({ ok: false, offline: true });
    var body = {
      text: (ocr && ocr.text) || '',
      image: st || {},
      ocr: {
        conf: (ocr && ocr.conf) || 0,
        engine: 'browser-tesseract',
        lang: ST.lang,
        lines: (ocr && ocr.lines) ? ocr.lines.length : 0,
        ms: (ocr && ocr.totalMs) || 0
      },
      name: name || ''
    };
    return Net.req('ai/vision/analyze', { method: 'POST', body: body }).then(function (d) {
      if (d && d.ok && d.analysis) return { ok: true, analysis: d.analysis };
      return { ok: false, error: (d && d.error) || '分析服务暂时不可用', offline: !d || d.__status === 0 || d.__status >= 500 };
    }, function () {
      return { ok: false, error: '连不上服务器', offline: true };
    });
  }

  function cacheKey(file) {
    return [file.name || '', file.size || 0, file.lastModified || 0].join(':');
  }

  /**
   * 完整流水线：文件 → 图片 → 统计 → OCR → 后端智能分析
   * @param {File|Blob} file
   * @param {Object} opts { name, onProgress, skipAnalyze, useCache }
   */
  function full(file, opts) {
    opts = opts || {};
    var onP = opts.onProgress || function () {};
    if (!file) return Promise.reject(new Error('没有选择图片'));
    if (!/^image\//.test(file.type || '') && !/\.(png|jpe?g|webp|bmp|gif)$/i.test(file.name || '')) {
      return Promise.reject(new Error('只支持图片文件（JPG / PNG / WebP / BMP）'));
    }
    if (file.size > 20 * 1024 * 1024) return Promise.reject(new Error('图片太大了（请小于 20MB）'));
    var key = cacheKey(file);
    if (opts.useCache !== false && ST.cache[key] && !opts.force) {
      onP({ stage: '识别完成', p: 1, text: '使用刚才的识别结果' });
      return Promise.resolve(ST.cache[key]);
    }
    onP({ stage: '读取图片', p: 0.02, text: '正在读取图片…' });
    return loadImage(file).then(function (x) {
      var st = stats(x.img);
      onP({ stage: '加载引擎', p: 0.06, text: '正在加载离线识别引擎（首次约 2–4 秒）…' });
      return recognize(x.img, onP).then(function (ocr) {
        if (opts.skipAnalyze) {
          var out0 = { img: x.img, url: x.url, stats: st, ocr: ocr, analysis: null };
          ST.cache[key] = out0;
          return out0;
        }
        onP({ stage: '智能分析', p: 0.96, text: '正在判断图片类型、学科、题目并生成解答…' });
        return analyze(ocr, st, opts.name || file.name || '').then(function (res) {
          var out = { img: x.img, url: x.url, stats: st, ocr: ocr,
            analysis: res && res.ok ? res.analysis : null,
            analysisErr: res && !res.ok ? (res.error || '') : '', offline: !!(res && res.offline) };
          ST.cache[key] = out;
          onP({ stage: '完成', p: 1, text: '识别完成' });
          return out;
        });
      });
    });
  }

  function reset() {
    try { if (ST.worker) ST.worker.terminate(); } catch (e) {}
    ST.worker = null; ST.ready = false; ST.loading = null; ST.engine = '';
  }

  window.XDOcr = {
    VENDOR: VENDOR,
    state: ST,
    init: init, recognize: recognize, stats: stats, analyze: analyze, full: full,
    loadImage: loadImage, prepCanvas: prepCanvas, reset: reset,
    supported: function () { return typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined'; }
  };
})();
