// 把原图以弧顶 (ax, ay) 为中心放大 z 倍，弧顶移到 (50%, 48%)，输出 1920x1080 参考图
// 上方超出原图的部分：用原图顶部几行的模糊色填充（天空或黑底），并叠方案 B 基准线到 *_check.png
// 用法: node recompose.js <src> <out.jpg> z ax ay
const { load, savePNG } = require('./img');
const { execFileSync } = require('child_process');
const [src, out, z, ax, ay] = process.argv.slice(2);
const img = load(src), Z = +z, AX = +ax, AY = +ay, OW = 1920, OH = 1080;
const k = OW / img.w * Z;                           // 原图像素 -> 输出像素
// 顶部填充色：原图前 12 行按列平均，再横向模糊
const top = new Float32Array(img.w * 3);
for (let x = 0; x < img.w; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let y = 0; y < 12; y++) s += img.d[(y * img.w + x) * 3 + c]; top[x * 3 + c] = s / 12; }
const topB = new Float32Array(top.length), rad = 40;
for (let x = 0; x < img.w; x++) for (let c = 0; c < 3; c++) { let s = 0, n = 0; for (let i = -rad; i <= rad; i++) { const xx = x + i; if (xx < 0 || xx >= img.w) continue; s += top[xx * 3 + c]; n++; } topB[x * 3 + c] = s / n; }
const o = Buffer.alloc(OW * OH * 3);
for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) {
  const sx = Math.min(img.w - 1, Math.max(0, Math.round(AX + (x - OW / 2) / k)));
  const sy = Math.round(AY + (y - 0.48 * OH) / k);
  const i = (y * OW + x) * 3;
  if (sy < 0) { for (let c = 0; c < 3; c++) o[i + c] = topB[sx * 3 + c]; }
  else { const j = (Math.min(img.h - 1, sy) * img.w + sx) * 3; o[i] = img.d[j]; o[i + 1] = img.d[j + 1]; o[i + 2] = img.d[j + 2]; }
}
const tmp = out.replace(/\.jpg$/, '_tmp.png');
savePNG({ w: OW, h: OH, d: o }, tmp);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-q:v', '2', out]);
const R = 960 * 960 / (2 * 140.4) + 70.2;
for (let x = 0; x < OW; x++) { if ((x >> 4) % 2) continue; const y = Math.round(518.4 + R - Math.sqrt(R * R - (x - 960) ** 2)); for (let t = -1; t <= 1; t++) { const i = ((y + t) * OW + x) * 3; o[i] = 255; o[i + 1] = 30; o[i + 2] = 30; } }
savePNG({ w: OW, h: OH, d: o }, out.replace(/\.jpg$/, '_check.png'));
require('fs').unlinkSync(tmp);
