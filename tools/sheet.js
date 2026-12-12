// 联系表：每张缩成 480x270，叠上方案 B 基准弧线（红色虚线），左上角标文件名
const { execFileSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const { savePNG } = require('./img');
const [dir, out, font] = process.argv.slice(2);
const files = fs.readdirSync(dir).filter(f => /\.jpe?g$/i.test(f)).sort();
const TW = 480, TH = 270, COLS = 6, ROWS = Math.ceil(files.length / COLS);
const sheet = Buffer.alloc(TW * COLS * TH * ROWS * 3);
const R = 960 * 960 / (2 * 140.4) + 70.2;
files.forEach((f, k) => {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(dir, f), '-vf',
    `scale=${TW}:${TH},drawtext=fontfile=${font}:text='${f.replace(/\.jpg$/i, '')}':x=8:y=6:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.6`,
    '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: TW * TH * 3 + 1024 });
  for (let x = 0; x < TW; x++) {
    if ((x >> 3) % 2) continue;
    const X = x * 4, y = Math.round((518.4 + R - Math.sqrt(R * R - (X - 960) ** 2)) / 4);
    for (let t = 0; t <= 1; t++) { const i = ((y + t) * TW + x) * 3; raw[i] = 255; raw[i + 1] = 40; raw[i + 2] = 40; }
  }
  const c = k % COLS, r = Math.floor(k / COLS);
  for (let y = 0; y < TH; y++) raw.copy(sheet, ((r * TH + y) * TW * COLS + c * TW) * 3, y * TW * 3, (y + 1) * TW * 3);
});
savePNG({ w: TW * COLS, h: TH * ROWS, d: sheet }, out);
console.log(files.length, 'files');
