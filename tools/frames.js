// 按 shots.json 把每张图对齐到 1920x1080：以 (ax, ay) 为弧顶放大 z 倍，弧顶落在 (50%, 48%)
// 每项 [id, src, z, ax?, ay?]，ax/ay 用原图坐标，缺省为 (宽/2, 高×0.48)；src 里的 @ 代表图片缓存目录
const fs = require('fs'), { execFileSync } = require('child_process'), path = require('path');
const [cfgPath, outDir, only] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
for (const [id, src0, z, ax, ay] of cfg.shots) {
  if (only && !only.split(',').includes(id)) continue;
  const src = src0.replace('@', cfg.I);
  const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', src]).toString().trim().split(',').map(Number);
  const tmp = path.join(outDir, id + '_src.png');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, tmp]);
  execFileSync('node', [path.join(__dirname, 'recompose.js'), tmp, path.join(outDir, id + '.jpg'), String(z), String(ax ?? w / 2), String(ay ?? h * 0.48)]);
  fs.unlinkSync(tmp);
  console.log(id, w + 'x' + h, 'z=' + z);
}
