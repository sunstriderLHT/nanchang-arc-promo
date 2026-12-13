// 放大预览：以 (cx, apexY) 为弧顶放大 z 倍、弧顶移到 (50%, 48%)，裁成 1920x1080，并叠基准弧线（红色虚线）。
// 用来确认放大后弧线是否贴合基准、画质是否还撑得住。原图上方不够时会报告需要补多少背景。
// 用法: node zoom_check.js <src> <out.png> <z> <cx> <apexY> [dip=0.13]
const { execFileSync } = require('child_process'); const { load, savePNG, probe } = require('./img');
const [src, out, z, cx, ay, dipS] = process.argv.slice(2);
const Z = +z, { w: IW, h: IH } = probe(src), DIP = +(dipS || 0.13);
const w = IW / Z, h = w * 9 / 16, x0 = +cx - w / 2, y0 = +ay - 0.48 * h;
if (y0 < 0) console.log(`注意：弧顶上方差 ${(-y0).toFixed(0)} 原图像素，需要先补背景（代码渐变或向上扩图），或改用下摇揭示`);
if (y0 + h > IH) console.log(`注意：画面底部超出原图 ${(y0 + h - IH).toFixed(0)} 像素`);
const vf = `crop=${w.toFixed(1)}:${h.toFixed(1)}:${Math.max(0, x0).toFixed(1)}:${Math.max(0, y0).toFixed(1)},scale=1920:1080:flags=lanczos`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', vf, out]);
const img = load(out), dipPx = DIP * 1080, R = 960 * 960 / (2 * dipPx) + dipPx / 2;
for (let x = 0; x < 1920; x++) { if ((x >> 4) % 2) continue; const y = Math.round(518.4 + R - Math.sqrt(R * R - (x - 960) ** 2));
  for (let t = -1; t <= 1; t++) { const i = ((y + t) * 1920 + x) * 3; img.d[i] = 255; img.d[i + 1] = 30; img.d[i + 2] = 30; } }
savePNG(img, out);
console.log(`裁切窗口 ${w.toFixed(0)}x${h.toFixed(0)} 原图像素 → 1920x1080（放大到原图宽度的 ${(1920 / w).toFixed(2)} 倍像素）`);
