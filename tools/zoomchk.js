// 按 z 倍以 (cx, apexY) 为弧顶裁切到 1920x1080，并画方案 B 基准线（红色细线）
const { execFileSync } = require('child_process'); const { load, savePNG } = require('./img');
const [src, out, z, cx, ay] = process.argv.slice(2); const Z = +z;
const w = 2000 / Z, h = w * 9 / 16, x0 = +cx - w / 2, y0 = +ay - 0.48 * h;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', `crop=${w.toFixed(1)}:${h.toFixed(1)}:${x0.toFixed(1)}:${y0.toFixed(1)},scale=1920:1080:flags=lanczos`, out]);
const img = load(out), R = 960 * 960 / (2 * 140.4) + 70.2;
for (let x = 0; x < 1920; x += 1) { if ((x >> 4) % 2) continue; const y = Math.round(518.4 + R - Math.sqrt(R * R - (x - 960) ** 2));
  for (let t = -1; t <= 1; t++) { const i = ((y + t) * 1920 + x) * 3; img.d[i] = 255; img.d[i + 1] = 30; img.d[i + 2] = 30; } }
savePNG(img, out);
