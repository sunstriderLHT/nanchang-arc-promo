// 26 片尾拉远：高清月亮合成进全景，从“月亮上缘 = 方案 B 弧线”拉远到古今同框全景
// 用法: node pullback26.js <wide.jpg> <moon_hd.jpg> <out.mp4> [--stills dir]
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { load, savePNG, lum } = require('./img');

const [wideF, hdF, outF, ...rest] = process.argv.slice(2);
const stillsDir = rest[0] === '--stills' ? rest[1] : null;

// ---- 参数 ----
const OW = 1920, OH = 1080, FPS = 25;
const HOLD0 = 0.5, MOVE = 3.5, HOLD1 = 1.0;          // 秒
const APEX_Y = 0.48 * OH;                             // 方案 B：弧顶在 48%
const DIP = 0.13 * OH;                                // 两端下沉 13%
// 月亮圆（detect.js 测得）
const W = { cx: 998.9, cy: 339.4, r: 153.8 };
const H = { cx: 999.4, cy: 1002.6, r: 698.1 };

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

// ---- 遮挡蒙版：按列找楼顶，楼顶以下都算被楼挡住 ----
const occ = new Float32Array(wide.w * wide.h);
const notMoon = (x, y) => {
  const i = (y * wide.w + x) * 3, r = wide.d[i], g = wide.d[i + 1], b = wide.d[i + 2];
  return lum(wide.d, i) < 85 || !(r >= g - 10 && g >= b - 8);
};
const tops = new Map();
for (let x = Math.floor(W.cx - W.r - 4); x <= W.cx + W.r + 4; x++) {
  const half = Math.sqrt(Math.max(0, (W.r + 3) ** 2 - (x - W.cx) ** 2));
  const yA = Math.ceil(W.cy - half), yB = Math.floor(W.cy + half);
  let top = yB + 1;
  for (let y = Math.max(yA, 285); y <= yB - 3; y++) {
    if (Math.hypot(x - W.cx, y - W.cy) > W.r - 3) continue;   // 只在月盘内部判断
    if (notMoon(x, y) && notMoon(x, y + 1) && notMoon(x, y + 2) && notMoon(x, y + 3)) { top = y; break; }
  }
  tops.set(x, { top, yA, yB });
}
const xL = Math.ceil(W.cx - W.r + 4), xR = Math.floor(W.cx + W.r - 4);   // 月盘最左/右几列查不到楼顶，借用相邻列
for (const [x, t] of tops) {
  let top = x > xR ? tops.get(xR).top : x < xL ? tops.get(xL).top : t.top;
  for (let k = -2; k <= 2; k++) { const n = tops.get(x + k); if (n) top = Math.min(top, n.top); }
  for (let y = t.yA; y <= t.yB; y++) occ[y * wide.w + x] = y < top ? 1 : 0;
}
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
  for (let y = Math.floor(W.cy - W.r - 8); y <= W.cy + W.r + 8; y++) for (let x = Math.floor(W.cx - W.r - 8); x <= W.cx + W.r + 8; x++) {
    const dx = x - W.cx, dy = y - W.cy, d = Math.hypot(dx, dy);
    if (d > W.r + 6) continue;
    let s;
    if (d < W.r + 3 && occB[y * wide.w + x] < 0.5) {               // 被楼挡住的部分
      if (d < W.r - 5) continue;                                     // 楼保持原样
      s = (W.r - 7) / Math.max(d, 1);                                // 擦掉楼面上残留的月亮轮廓
    } else s = (W.r + 7) / Math.max(d, 1);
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
for (let y = Math.ceil(W.cy - W.r); y < 285; y++) for (let x = Math.ceil(W.cx - W.r); x < W.cx + W.r; x++) {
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
  cx = Math.min(Math.max(cx, hw), wide.w - hw); cy = Math.min(Math.max(cy, hh), wide.h - hh);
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
