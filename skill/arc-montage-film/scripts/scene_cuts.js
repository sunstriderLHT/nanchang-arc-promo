// 原片拆解：用 ffmpeg 场景检测找切点，输出每个镜头的起止时间和时长统计，并按 0.1 秒档位统计时长分布。
// 用法: node scene_cuts.js <video> [阈值=0.3] [out.json]
// 阈值越低切点越多；快切片常有漏检或误检，务必再用 contact sheet 人工核对。
const { spawnSync } = require('child_process'); const fs = require('fs');
const [file, thS, outF] = process.argv.slice(2), th = +(thS || 0.3);
const dur = +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).stdout.toString().trim();
const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-filter:v', `select='gt(scene,${th})',showinfo`, '-f', 'null', '-'], { maxBuffer: 1 << 28 });
const cuts = [...r.stderr.toString().matchAll(/pts_time:([\d.]+)/g)].map(m => +m[1]);
const bounds = [0, ...cuts, dur], shots = [];
for (let i = 0; i < bounds.length - 1; i++) shots.push({ n: i + 1, start: +bounds[i].toFixed(3), end: +bounds[i + 1].toFixed(3), dur: +(bounds[i + 1] - bounds[i]).toFixed(3) });
const d = shots.map(s => s.dur), mean = d.reduce((a, b) => a + b, 0) / d.length;
console.log(`时长 ${dur.toFixed(2)}s，镜头 ${shots.length} 个，平均 ${mean.toFixed(3)}s，最短 ${Math.min(...d).toFixed(2)}s，最长 ${Math.max(...d).toFixed(2)}s`);
shots.forEach(s => console.log(String(s.n).padStart(3), s.start.toFixed(2).padStart(7), '→', s.end.toFixed(2).padStart(6), s.dur.toFixed(2) + 's'));
const hist = {}; d.forEach(x => { const k = (Math.round(x * 10) / 10).toFixed(1); hist[k] = (hist[k] || 0) + 1; });
console.log('时长分布:', Object.entries(hist).sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}s×${v}`).join('  '));
if (outF) fs.writeFileSync(outF, JSON.stringify({ file, duration: dur, threshold: th, shots }, null, 2));
