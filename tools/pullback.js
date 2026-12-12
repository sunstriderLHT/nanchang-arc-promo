// 月亮拉远（通用）：高清月亮合成进全景，从“月亮上缘 = 方案 B 弧线”拉远到全景
// 用法: node pullback.js <wide.jpg> <moon_hd.jpg> <out.mp4|-> [--stills dir]
// 参数用环境变量 CFG 传 JSON：{"W":{cx,cy,r}, "H":{cx,cy,r}, "noOcc":y, "hold0":s, "move":s, "hold1":s}
const CFG = JSON.parse(process.env.CFG || '{}');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { load, savePNG, lum } = require('./img');

const [wideF, hdF, outF, ...rest] = process.argv.slice(2);
const stillsDir = rest[0] === '--stills' ? rest[1] : null;

// ---- 参数 ----
const OW = 1920, OH = 1080, FPS = 25;
const HOLD0 = CFG.hold0 ?? 0.5, MOVE = CFG.move ?? 3.5, HOLD1 = CFG.hold1 ?? 1.0;          // 秒
const APEX_Y = 0.48 * OH;                             // 方案 B：弧顶在 48%
const DIP = 0.13 * OH;                                // 两端下沉 13%
// 月亮圆（detect.js 测得）
const W = CFG.W || { cx: 998.9, cy: 339.4, r: 153.8 };
const H = CFG.H || { cx: 999.4, cy: 1002.6, r: 698.1 };
const NOOCC = CFG.noOcc ?? 285;
const HALO = CFG.halo ?? 6;  // 原图月亮外圈光晕的宽度（全景像素）

const wide = load(wideF), hd = load(hdF);
const S = OW / wide.w;                                // 全景 -> 输出 的基础缩放
const R0 = (OW / 2) ** 2 / (2 * DIP) + DIP / 2;       // 起始画面里月亮半径（输出像素）
const Z0 = R0 / (W.r * S);
console.log(`起始放大 ${Z0.toFixed(1)} 倍，高清月亮放大 ${(R0 / H.r).toFixed(2)} 倍`);

// ---- 双线性采样 ----
function sample(img, x, y, out) {
  const { w, h, d } = img;
  x = Math.min(Math.max(x, 0), w - 1.001); y = Math.min(Math.max(y, 0), h - 1.001);
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  const i00 = (y0 * w + x0) * 3, i10 = i00 + 3, i01 = i00 + w * 3, i11 = i01 + 3;
  for (let c = 0; c < 3; c++) {
    out[c] = (d[i00 + c] * (1 - fx) + d[i10 + c] * fx) * (1 - fy) + (d[i01 + c] * (1 - fx) + d[i11 + c] * fx) * fy;
  }
  return out;
}

// ---- 遮挡蒙版：逐像素判断“颜色像月亮”，再从上方月面做连通填充，楼阁挡住的地方为 0 ----
const occ = new Float32Array(wide.w * wide.h);
const ref = (() => { let r = 0, g = 0, b = 0, n = 0;
  for (let y = Math.max(0, Math.ceil(W.cy - W.r) + 10); y < NOOCC; y += 2) for (let x = 0; x < wide.w; x += 2) {
    if (Math.hypot(x - W.cx, y - W.cy) > W.r - 12) continue; const i = (y * wide.w + x) * 3; r += wide.d[i]; g += wide.d[i + 1]; b += wide.d[i + 2]; n++; }
  return { r: r / n, g: g / n, b: b / n }; })();
const refL = 0.299 * ref.r + 0.587 * ref.g + 0.114 * ref.b;
const cRG = (ref.r - ref.g) / refL, cGB = (ref.g - ref.b) / refL;
const TOL = CFG.colorTol ?? 0.16;
const looksMoon = (x, y) => { const i = (y * wide.w + x) * 3, r = wide.d[i], g = wide.d[i + 1], b = wide.d[i + 2];
  const L = 0.299 * r + 0.587 * g + 0.114 * b; if (L < refL * (CFG.minL ?? 0.45)) return false;
  return Math.abs((r - g) / L - cRG) < TOL && Math.abs((g - b) / L - cGB) < TOL; };
{ const inC = (x, y) => Math.hypot(x - W.cx, y - W.cy) <= W.r + 2, N = wide.w * wide.h;
  // 1) 楼阁：从底边的种子区间出发，沿“不像月亮”的像素连通
  const pav = new Uint8Array(N), q = new Int32Array(N); let qh = 0, qt = 0;
  const [sx0, sx1] = CFG.seedX || [wide.w * 0.4, wide.w * 0.6];
  for (let x = Math.round(sx0); x <= sx1; x++) { const p = (wide.h - 1) * wide.w + x; if (!looksMoon(x, wide.h - 1)) { pav[p] = 1; q[qt++] = p; } }
  while (qh < qt) { const p = q[qh++], x = p % wide.w, y = (p / wide.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= wide.w || yy >= wide.h) continue;
      const pp = yy * wide.w + xx; if (pav[pp] || !inC(xx, yy) || looksMoon(xx, yy)) continue; pav[pp] = 1; q[qt++] = pp; } }
  // 1b) 闭运算：先膨胀再腐蚀，把楼阁轮廓上细细的金色灯带（屋脊、檐口）补回楼阁
  { const RC = CFG.close ?? 5, w = wide.w, h = wide.h;
    const run = (src, val) => { // 方形核：先横后纵；val=1 膨胀，val=0 腐蚀
      const t = new Uint8Array(N), o = new Uint8Array(N);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let hit = !val; for (let k = -RC; k <= RC; k++) { const xx = Math.min(w - 1, Math.max(0, x + k)); if (src[y * w + xx] === val) { hit = !!val; break; } } t[y * w + x] = hit ? 1 : 0; }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let hit = !val; for (let k = -RC; k <= RC; k++) { const yy = Math.min(h - 1, Math.max(0, y + k)); if (t[yy * w + x] === val) { hit = !!val; break; } } o[y * w + x] = hit ? 1 : 0; }
      return o; };
    const closed = run(run(pav, 1), 0); for (let i = 0; i < N; i++) pav[i] = closed[i]; }
  // 1c) 手动标注：颜色无法区分的部分（如半透明屋脊）强制算作楼阁，CFG.forcePav = [[x0,y0,x1,y1], ...]（全景坐标）
  for (const [x0, y0, x1, y1] of (CFG.forcePav || [])) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) pav[y * wide.w + x] = 1;
  // 2) 月面：从上方无遮挡区出发，凡是没被楼阁占住的月盘像素都连通进来（月海暗斑也算月亮，楼阁内部的灯光不会被连到）
  const seen = new Uint8Array(N); qh = qt = 0;
  for (let y = 0; y < Math.min(NOOCC, wide.h); y++) for (let x = 0; x < wide.w; x++) if (inC(x, y) && !pav[y * wide.w + x]) { const p = y * wide.w + x; seen[p] = 1; occ[p] = 1; q[qt++] = p; }
  while (qh < qt) { const p = q[qh++], x = p % wide.w, y = (p / wide.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= wide.w || yy >= wide.h) continue;
      const pp = yy * wide.w + xx; if (seen[pp]) continue; seen[pp] = 1; if (inC(xx, yy) && !pav[pp]) { occ[pp] = 1; q[qt++] = pp; } } } }
// 月盘内孤立的小块“遮挡”（月面暗斑、噪点）并回月面：连通块小于 MINBLOB 像素就算月亮
{ const MINBLOB = CFG.minBlob ?? 600, lab = new Int32Array(wide.w * wide.h), st = [];
  for (let y0 = Math.max(0, NOOCC); y0 < wide.h; y0++) for (let x0 = 0; x0 < wide.w; x0++) {
    const p0 = y0 * wide.w + x0; if (occ[p0] || lab[p0] || Math.hypot(x0 - W.cx, y0 - W.cy) > W.r - 2) continue;
    const comp = [p0]; lab[p0] = 1; st.length = 0; st.push(p0); let big = false;
    while (st.length) { const p = st.pop(), x = p % wide.w, y = (p / wide.w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < NOOCC || xx >= wide.w || yy >= wide.h) { continue; }
        const pp = yy * wide.w + xx; if (occ[pp] || lab[pp] || Math.hypot(xx - W.cx, yy - W.cy) > W.r - 2) continue;
        lab[pp] = 1; st.push(pp); if (!big) { comp.push(pp); if (comp.length > MINBLOB) big = true; } } }
    if (!big) for (const p of comp) occ[p] = 1; } }
// 去掉楼阁内部零星的误判：3x3 内月亮像素少于 5 个的点清零（做两遍）
for (let pass = 0; pass < 2; pass++) { const c = Float32Array.from(occ);
  for (let y = Math.max(NOOCC, 1); y < wide.h - 1; y++) for (let x = 1; x < wide.w - 1; x++) { if (!c[y * wide.w + x]) continue;
    let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) n += c[(y + j) * wide.w + x + i]; if (n < 5) occ[y * wide.w + x] = 0; } }
// 3x3 模糊，边缘柔和
const occB = new Float32Array(occ.length);
for (let y = 1; y < wide.h - 1; y++) for (let x = 1; x < wide.w - 1; x++) {
  let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += occ[(y + j) * wide.w + x + i];
  occB[y * wide.w + x] = s / 9;
}
function sampleOcc(x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, w = wide.w;
  if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= wide.h - 1) return 0;
  const i = y0 * w + x0;
  return (occB[i] * (1 - fx) + occB[i + 1] * fx) * (1 - fy) + (occB[i + w] * (1 - fx) + occB[i + w + 1] * fx) * fy;
}

// ---- 去掉原月亮后的底图，以及它的模糊版本（大倍数放大时用，避免放大噪点和条纹）----
const nm = { w: wide.w, h: wide.h, d: Buffer.from(wide.d) };
{ const t = [0, 0, 0];
  for (let y = Math.max(0, Math.floor(W.cy - W.r - HALO - 2)); y <= Math.min(wide.h - 1, W.cy + W.r + HALO + 2); y++) for (let x = Math.max(0, Math.floor(W.cx - W.r - HALO - 2)); x <= Math.min(wide.w - 1, W.cx + W.r + HALO + 2); x++) {
    const dx = x - W.cx, dy = y - W.cy, d = Math.hypot(dx, dy);
    if (d > W.r + HALO) continue;
    let s;
    if (d < W.r + 3 && occB[y * wide.w + x] < 0.5) {               // 被楼挡住的部分
      if (d < W.r - 5) continue;                                     // 楼保持原样
      s = (W.r - 7) / Math.max(d, 1);                                // 擦掉楼面上残留的月亮轮廓
    } else s = (W.r + HALO + 1) / Math.max(d, 1);
    sample(wide, W.cx + dx * s, W.cy + dy * s, t);
    const i = (y * wide.w + x) * 3; nm.d[i] = t[0]; nm.d[i + 1] = t[1]; nm.d[i + 2] = t[2];
  } }
function boxBlur(src, rad) {
  const { w, h } = src, a = new Float32Array(w * h * 3), out = new Float32Array(w * h * 3);
  for (let i = 0; i < a.length; i++) a[i] = src.d[i];
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) for (let c = 0; c < 3; c++) {          // 横向
      let acc = 0; const row = y * w;
      for (let x = -rad; x <= rad; x++) acc += a[(row + Math.min(w - 1, Math.max(0, x))) * 3 + c];
      for (let x = 0; x < w; x++) { out[(row + x) * 3 + c] = acc / (2 * rad + 1);
        acc += a[(row + Math.min(w - 1, x + rad + 1)) * 3 + c] - a[(row + Math.max(0, x - rad)) * 3 + c]; }
    }
    for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {          // 纵向
      let acc = 0;
      for (let y = -rad; y <= rad; y++) acc += out[(Math.min(h - 1, Math.max(0, y)) * w + x) * 3 + c];
      for (let y = 0; y < h; y++) { a[(y * w + x) * 3 + c] = acc / (2 * rad + 1);
        acc += out[(Math.min(h - 1, y + rad + 1) * w + x) * 3 + c] - out[(Math.max(0, y - rad) * w + x) * 3 + c]; }
    }
  }
  return { w, h, d: Buffer.from(Uint8Array.from(a, v => Math.round(v))) };
}
const nmBlur = boxBlur(nm, 3);

// ---- 颜色匹配：高清月亮 -> 全景里月亮上半部分的均值/对比度 ----
const KH = H.r / W.r;                                 // 全景坐标 -> 高清坐标
const stat = () => ({ s: [0, 0, 0], q: [0, 0, 0], n: 0 });
const sw = stat(), sh = stat(), tmp = [0, 0, 0];
for (let y = Math.max(0, Math.ceil(W.cy - W.r)); y < NOOCC; y++) for (let x = Math.max(0, Math.ceil(W.cx - W.r)); x < Math.min(wide.w, W.cx + W.r); x++) {
  if (Math.hypot(x - W.cx, y - W.cy) > W.r * 0.92) continue;
  const i = (y * wide.w + x) * 3;
  sample(hd, H.cx + (x - W.cx) * KH, H.cy + (y - W.cy) * KH, tmp);
  for (let c = 0; c < 3; c++) {
    sw.s[c] += wide.d[i + c]; sw.q[c] += wide.d[i + c] ** 2;
    sh.s[c] += tmp[c]; sh.q[c] += tmp[c] ** 2;
  }
  sw.n++; sh.n++;
}
const gain = [0, 0, 0], off = [0, 0, 0];
for (let c = 0; c < 3; c++) {
  const mw = sw.s[c] / sw.n, mh = sh.s[c] / sh.n;
  const dw = Math.sqrt(sw.q[c] / sw.n - mw * mw), dh = Math.sqrt(sh.q[c] / sh.n - mh * mh);
  gain[c] = Math.sqrt(dw / dh);                       // 对比度只匹配一半，保留高清细节
  off[c] = mw - mh * gain[c];
}
console.log('颜色匹配 gain', gain.map(v => v.toFixed(2)).join(','), 'off', off.map(v => v.toFixed(1)).join(','));

// ---- 镜头轨迹：对数放大 + 弧顶在屏幕上平滑移动 ----
const A = { x: W.cx, y: W.cy - W.r };                  // 月亮顶点（全景坐标）
const pStart = { x: OW / 2, y: APEX_Y };
const cEnd = { x: wide.w / 2, y: wide.h / 2 };
const pEnd = { x: OW / 2 + S * (A.x - cEnd.x), y: OH / 2 + S * (A.y - cEnd.y) };
const ease = t => t * t * (3 - 2 * t);
const easeIO = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function camera(u) {                                   // u: 0..1
  const z = Math.exp(Math.log(Z0) * (1 - u));
  const k = S * z;                                     // 全景像素 -> 输出像素
  const px = pStart.x + (pEnd.x - pStart.x) * u, py = pStart.y + (pEnd.y - pStart.y) * u;
  let cx = A.x - (px - OW / 2) / k, cy = A.y - (py - OH / 2) / k;
  // 不让画面露出全景之外
  const hw = OW / 2 / k, hh = OH / 2 / k;
  cx = hw * 2 >= wide.w ? wide.w / 2 : Math.min(Math.max(cx, hw), wide.w - hw);
  cy = hh * 2 >= wide.h ? wide.h / 2 : Math.min(Math.max(cy, hh), wide.h - hh);
  return { z, k, cx, cy };
}

const frame = Buffer.alloc(OW * OH * 3);
const cw = [0, 0, 0], ch = [0, 0, 0], cb = [0, 0, 0];
function render(u) {
  const { k, cx, cy } = camera(u);
  const Rout = W.r * k;
  const bl = Math.min(1, Math.max(0, (camera(u).z - 2.5) / 4));
  let seed = (u * 1e6) | 0 || 1;
  for (let oy = 0; oy < OH; oy++) {
    const qy = cy + (oy + 0.5 - OH / 2) / k;
    for (let ox = 0; ox < OW; ox++) {
      const qx = cx + (ox + 0.5 - OW / 2) / k;
      const dx = qx - W.cx, dy = qy - W.cy;
      const d = Math.hypot(dx, dy);
      // 底图：去掉原月亮的全景；放大越多越多用模糊版
      sample(nm, qx, qy, cw);
      if (bl > 0) { sample(nmBlur, qx, qy, cb); for (let c = 0; c < 3; c++) cw[c] += (cb[c] - cw[c]) * bl; }
      // 高清月亮：边缘按输出像素做抗锯齿，弧线锐利
      let a = Math.min(1, Math.max(0, 0.5 + (Rout - d * k)));
      if (a > 0) {
        a *= sampleOcc(qx, qy);
        if (a > 0) {
          const s = KH * 0.997;
          sample(hd, H.cx + dx * s, H.cy + dy * s, ch);
          for (let c = 0; c < 3; c++) cw[c] = cw[c] * (1 - a) + Math.min(255, Math.max(0, ch[c] * gain[c] + off[c])) * a;
        }
      }
      const o = (oy * OW + ox) * 3;
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      const g = ((seed & 1023) / 1023 - 0.5) * 7;
      frame[o] = Math.min(255, Math.max(0, cw[0] + g)); frame[o + 1] = Math.min(255, Math.max(0, cw[1] + g)); frame[o + 2] = Math.min(255, Math.max(0, cw[2] + g));
    }
  }
  return frame;
}

if (stillsDir) {
  fs.mkdirSync(stillsDir, { recursive: true });
  for (const u of (process.env.US ? process.env.US.split(',').map(Number) : [0, 0.35, 0.6, 0.8, 1])) {
    render(u);
    savePNG({ w: OW, h: OH, d: frame }, path.join(stillsDir, `u${String(Math.round(u * 100)).padStart(3, '0')}.png`));
    console.log('still', u, 'zoom', camera(u).z.toFixed(2));
  }
}

if (outF && outF !== '-') {
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${OW}x${OH}`, '-r', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', outF], { stdio: ['pipe', 'inherit', 'inherit'] });
  const N = Math.round((HOLD0 + MOVE + HOLD1) * FPS);
  (async () => {
    for (let f = 0; f < N; f++) {
      const t = f / FPS;
      const u = t < HOLD0 ? 0 : t > HOLD0 + MOVE ? 1 : easeIO((t - HOLD0) / MOVE);
      const buf = Buffer.from(render(u));
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
    ff.on('close', code => console.log('done', outF, 'frames', N, 'code', code));
  })();
}
