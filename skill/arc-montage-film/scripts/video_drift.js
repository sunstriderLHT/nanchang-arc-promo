// 图生视频弧线漂移检查：每隔 step 秒抽一帧，粗测弧顶和两端的高度，找出弧线和第一帧保持一致的最长时段。
// 用法: node video_drift.js <clip.mp4> [step=0.25] [容差百分点=2]
// 原理同 arcmeasure.js：在中间和两侧三个竖条上找最强的横向亮度边缘。是粗测，画面里有更强的边缘（飞鸟、水花）时会误判，
// 拿不准的时间点请截帧人工看一眼。
const { execFileSync } = require('child_process');
const [file, stepS, tolS] = process.argv.slice(2);
const step = +(stepS || 0.25), tol = +(tolS || 2), W = 1920, H = 1080;
const dur = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim();
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `fps=1/${step},scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 30 });
const n = Math.floor(raw.length / (W * H * 3)), rows = [];
for (let k = 0; k < n; k++) {
  const off = k * W * H * 3;
  const L = (x, y) => { const i = off + (y * W + x) * 3; return 0.3 * raw[i] + 0.59 * raw[i + 1] + 0.11 * raw[i + 2]; };
  const edge = (x0, x1, ya, yb) => { let best = 0, by = 0; for (let y = ya; y < yb; y++) { let s = 0; for (let x = x0; x < x1; x += 2) s += Math.abs(L(x, y + 3) - L(x, y - 3)); if (s > best) { best = s; by = y; } } return by / 10.8; };
  rows.push({ t: k * step, c: edge(940, 980, 250, 800), l: edge(120, 160, 300, 950), r: edge(1760, 1800, 300, 950) });
}
const ref = rows[0];
rows.forEach(r => {
  r.ok = Math.abs(r.c - ref.c) <= tol && Math.abs(r.l - ref.l) <= tol * 2 && Math.abs(r.r - ref.r) <= tol * 2;
  console.log(r.t.toFixed(2).padStart(5) + 's', '弧顶', r.c.toFixed(0) + '%', '左', r.l.toFixed(0) + '%', '右', r.r.toFixed(0) + '%', r.ok ? '' : '← 漂移');
});
let best = [0, -1], s = null;
rows.forEach((r, i) => { if (r.ok) { if (s === null) s = i; if (i - s > best[1] - best[0]) best = [s, i]; } else s = null; });
console.log(`时长 ${dur.toFixed(2)}s；弧线稳定的最长时段约 ${rows[best[0]].t.toFixed(2)}s → ${(rows[best[1]].t + step).toFixed(2)}s（以第一帧为准，容差 ±${tol} 个百分点）`);
