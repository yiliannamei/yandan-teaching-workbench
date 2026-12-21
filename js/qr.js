/* ==========================================================
   js/qr.js · v22.0 离线二维码编码器（来自 v21.0 融合包）
   ----------------------------------------------------------
   纯 JS：GF(256) 0x11D / Reed-Solomon / 8 掩码罚分 / BCH 格式位，
   Byte 模式 · 纠错等级 M · 版本 1-10（约 213 字节）。
   不访问任何外网接口 —— 学校内网 / 断网机房同样可以生成二维码。
   用法：QR.toSvg(text, px) → {version, mask, size, svg}
         QR.toDataURL(text, px) → data:image/svg+xml,...
   ========================================================== */
/* QR-BEGIN 纯 JS 二维码编码器：Byte 模式 / 纠错等级 M / 版本 1-10（最多约 213 字节），零依赖 */
const QR = (function () {
  // GF(256) 指数/对数表，本原多项式 0x11D
  const EXP = new Array(512), LOG = new Array(256);
  (function () {
    let x = 1;
    for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  const gmul = (a, b) => (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];

  function rsGen(n) {
    let g = [1];
    for (let i = 0; i < n; i++) {
      const ng = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= gmul(g[j], EXP[i]); }
      g = ng;
    }
    return g;
  }
  function rsEncode(data, n) {
    const g = rsGen(n), res = new Array(n).fill(0);
    for (const b of data) {
      const f = b ^ res.shift();
      res.push(0);
      if (f) for (let i = 0; i < n; i++) res[i] ^= gmul(g[i + 1], f);
    }
    return res;
  }

  // 版本表：ecPerBlock, 各块数据码字数（纠错等级 M）
  const VER = {
    1: { ec: 10, data: [16] },
    2: { ec: 16, data: [28] },
    3: { ec: 26, data: [44] },
    4: { ec: 18, data: [32, 32] },
    5: { ec: 24, data: [43, 43] },
    6: { ec: 16, data: [27, 27, 27, 27] },
    7: { ec: 18, data: [31, 31, 31, 31] },
    8: { ec: 22, data: [38, 38, 39, 39] },
    9: { ec: 22, data: [36, 36, 36, 37, 37] },
    10: { ec: 26, data: [43, 43, 43, 43, 44] }
  };
  const ALIGN = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
    6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50]
  };

  function utf8Bytes(str) {
    const out = [];
    for (const ch of String(str)) {
      const c = ch.codePointAt(0);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  function bchFormat(mask) {
    // 纠错等级 M 的格式位为 00；data = (00 << 3) | mask
    const data = mask;
    let d = data << 10;
    for (let i = 14; i >= 10; i--) if ((d >>> i) & 1) d ^= 0x537 << (i - 10);
    return ((data << 10) | d) ^ 0x5412;
  }
  function bchVersion(v) {
    let d = v << 12;
    for (let i = 17; i >= 12; i--) if ((d >>> i) & 1) d ^= 0x1f25 << (i - 12);
    return (v << 12) | d;
  }

  function encode(text) {
    const bytes = utf8Bytes(text == null ? "" : text);
    // 选最小可容纳版本
    let version = 0;
    for (let v = 1; v <= 10; v++) {
      const cap = VER[v].data.reduce((a, b) => a + b, 0);
      const cci = v <= 9 ? 8 : 16;
      const needBits = 4 + cci + bytes.length * 8;
      if (needBits <= cap * 8) { version = v; break; }
    }
    if (!version) throw new Error("内容过长：最多约 213 字节（版本 10-M）");
    const spec = VER[version];
    const cap = spec.data.reduce((a, b) => a + b, 0);
    const cci = version <= 9 ? 8 : 16;

    // 位流：模式 0100 + 字符计数 + 数据 + 终止符 + 补零 + 填充码字
    const bits = [];
    const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    push(4, 4);
    push(bytes.length, cci);
    for (const b of bytes) push(b, 8);
    const capBits = cap * 8;
    const term = Math.min(4, capBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const dataCw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataCw.push(b);
    }
    const pads = [0xec, 0x11];
    let pi = 0;
    while (dataCw.length < cap) dataCw.push(pads[pi++ % 2]);

    // 分块 + RS 纠错 + 交错
    const dataBlocks = [], ecBlocks = [];
    let off = 0;
    for (const dl of spec.data) {
      const blk = dataCw.slice(off, off + dl); off += dl;
      dataBlocks.push(blk);
      ecBlocks.push(rsEncode(blk, spec.ec));
    }
    const maxData = Math.max(...spec.data);
    const out = [];
    for (let i = 0; i < maxData; i++) for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
    for (let i = 0; i < spec.ec; i++) for (const blk of ecBlocks) out.push(blk[i]);

    const size = 17 + version * 4;
    const m = [], res = [];
    for (let r = 0; r < size; r++) { m.push(new Array(size).fill(0)); res.push(new Array(size).fill(false)); }
    const setF = (r, c, v) => { if (r >= 0 && r < size && c >= 0 && c < size) { m[r][c] = v ? 1 : 0; res[r][c] = true; } };

    // 定位图形 + 分隔符
    function finder(r0, c0) {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inRing = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark = inRing && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        setF(rr, cc, dark);
      }
    }
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    // 时序图形
    for (let i = 8; i < size - 8; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
    // 校正图形
    const ac = ALIGN[version];
    for (const r of ac) for (const c of ac) {
      if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8)) continue;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
        setF(r + dr, c + dc, dark);
      }
    }
    // 格式信息保留区（仅保留真正写格式位的模块，不碰 (6,8)/(8,6) 时序图形）+ 暗模块
    for (let i = 0; i <= 5; i++) { setF(8, i, 0); setF(i, 8, 0); }
    setF(8, 7, 0); setF(8, 8, 0); setF(7, 8, 0);
    for (let i = 0; i < 8; i++) { setF(8, size - 1 - i, 0); setF(size - 1 - i, 8, 0); }
    for (let i = 8; i <= 14; i++) setF(8, size - 15 + i, 0);
    setF(size - 8, 8, 1);
    // 版本信息（版本 >= 7）
    if (version >= 7) {
      const vinfo = bchVersion(version);
      for (let i = 0; i < 18; i++) {
        const b = (vinfo >>> i) & 1;
        const r = Math.floor(i / 3), c = i % 3;
        setF(r, size - 11 + c, b);
        setF(size - 11 + c, r, b);
      }
    }
    // 数据放置（之字形）
    const cwBits = [];
    for (const b of out) for (let i = 7; i >= 0; i--) cwBits.push((b >>> i) & 1);
    let bi = 0, up = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < size; i++) {
        const row = up ? size - 1 - i : i;
        for (let k = 0; k < 2; k++) {
          const cc = col - k;
          if (!res[row][cc]) {
            const dark = bi < cwBits.length ? cwBits[bi] : 0;
            m[row][cc] = dark;
            bi++;
          }
        }
      }
      up = !up;
    }
    // 掩码选择
    const maskFns = [
      (i, j) => (i + j) % 2 === 0,
      (i, j) => i % 2 === 0,
      (i, j) => j % 3 === 0,
      (i, j) => (i + j) % 3 === 0,
      (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
      (i, j) => (i * j) % 2 + (i * j) % 3 === 0,
      (i, j) => ((i * j) % 2 + (i * j) % 3) % 2 === 0,
      (i, j) => ((i + j) % 2 + (i * j) % 3) % 2 === 0
    ];
    function penalty(mat) {
      let p = 0;
      // N1 行/列同色连续 >=5
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (mat[r][c] === mat[r][c - 1]) run++;
          else { if (run >= 5) p += 3 + (run - 5); run = 1; }
        }
        if (run >= 5) p += 3 + (run - 5);
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (mat[r][c] === mat[r - 1][c]) run++;
          else { if (run >= 5) p += 3 + (run - 5); run = 1; }
        }
        if (run >= 5) p += 3 + (run - 5);
      }
      // N2 2x2 同色块
      for (let r = 0; r < size - 1; r++) for (let c = 0; c < size - 1; c++) {
        const v = mat[r][c];
        if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) p += 3;
      }
      // N3 类似定位图形 1011101 0000 / 0000 1011101
      const pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
      const pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
      const match = (arr, start, ptn) => { for (let k = 0; k < 11; k++) if (arr[start + k] !== ptn[k]) return false; return true; };
      for (let r = 0; r < size; r++) {
        const row = mat[r];
        for (let c = 0; c <= size - 11; c++) { if (match(row, c, pat) || match(row, c, pat2)) p += 40; }
      }
      for (let c = 0; c < size; c++) {
        const col = []; for (let r = 0; r < size; r++) col.push(mat[r][c]);
        for (let r = 0; r <= size - 11; r++) { if (match(col, r, pat) || match(col, r, pat2)) p += 40; }
      }
      // N4 深色比例
      let dark = 0;
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark += mat[r][c];
      p += Math.floor(Math.abs(dark * 100 / (size * size) - 50) / 5) * 10;
      return p;
    }
    let best = -1, bestP = Infinity, bestMat = null;
    for (let mk = 0; mk < 8; mk++) {
      const fn = maskFns[mk];
      const mat = m.map((row, r) => row.map((v, c) => (!res[r][c] && fn(r, c)) ? (v ? 0 : 1) : v));
      // 写入格式信息
      const fmt = bchFormat(mk);
      const put = (r, c, bit) => { mat[r][c] = bit ? 1 : 0; };
      for (let i = 0; i <= 5; i++) put(i, 8, (fmt >>> i) & 1);
      put(7, 8, (fmt >>> 6) & 1);
      put(8, 8, (fmt >>> 7) & 1);
      put(8, 7, (fmt >>> 8) & 1);
      for (let i = 9; i <= 14; i++) put(8, 14 - i, (fmt >>> i) & 1);
      for (let i = 0; i <= 7; i++) put(8, size - 1 - i, (fmt >>> i) & 1);
      for (let i = 8; i <= 14; i++) put(size - 15 + i, 8, (fmt >>> i) & 1);
      put(size - 8, 8, 1);
      const pn = penalty(mat);
      if (pn < bestP) { bestP = pn; best = mk; bestMat = mat; }
    }
    return { version, size, mask: best, modules: bestMat };
  }

  function toSvg(text, px) {
    const q = encode(text);
    const quiet = 4, n = q.size + quiet * 2;
    const w = px || 220, cell = w / n;
    let path = "";
    for (let r = 0; r < q.size; r++) for (let c = 0; c < q.size; c++) {
      if (q.modules[r][c]) path += "M" + (c + quiet) + "," + (r + quiet) + "h1v1h-1z";
    }
    return { version: q.version, mask: q.mask, size: q.size,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + w + '" viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges" role="img" aria-label="二维码"><rect width="' + n + '" height="' + n + '" fill="#fff"/><path d="' + path + '" fill="#111"/></svg>' };
  }
  return { encode, toSvg, _rsGen:rsGen, _rsEncode:rsEncode, _fmt:bchFormat, _ver:bchVersion };
})();
/* QR-END */

/* v22.0：把 SVG 包成 data URL，直接给 <img src> 用（离线） */
QR.toDataURL = function (text, px) {
  var r = QR.toSvg(text, px);
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(r.svg);
};
window.QR = QR;
