// 粗测弧线：在中间(940-980)和两侧(120-160 / 1760-1800)三个竖条上找最强的横向亮度边缘，报告 y 的百分比
const { load } = require('./img'); const fs = require('fs');
const dir = process.argv[2];
for (const f of fs.readdirSync(dir).filter(f => /^[^_]+\.jpg$/.test(f)).sort()) {
  const im = load(dir + '/' + f);
  const L = (x, y) => { const i = (y * im.w + x) * 3; return 0.3 * im.d[i] + 0.59 * im.d[i + 1] + 0.11 * im.d[i + 2]; };
  const edge = (x0, x1, ya, yb) => { let best = 0, by = 0; for (let y = ya; y < yb; y++) { let s = 0; for (let x = x0; x < x1; x++) s += Math.abs(L(x, y + 3) - L(x, y - 3)); if (s > best) { best = s; by = y; } } return by; };
  const c = edge(940, 980, 250, 800), l = edge(120, 160, 300, 950), r = edge(1760, 1800, 300, 950);
  console.log(f.replace('.jpg', '').padEnd(4), 'apex', (c / 10.8).toFixed(0) + '%', 'L', (l / 10.8).toFixed(0) + '%', 'R', (r / 10.8).toFixed(0) + '%');
}
