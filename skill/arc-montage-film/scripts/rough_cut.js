// 卡点粗剪：按时间轴 JSON 把静帧和视频逐段渲染，再拼接、合入配乐。
// 用法: node rough_cut.js <timeline.json> [out.mp4]
// timeline.json:
// {
//   "fps": 25, "width": 1920, "height": 1080,
//   "font": "C:/Windows/Fonts/simsun.ttc",          // 字幕字体（中文要用含中文的字体）
//   "audio": "music.wav", "audioStart": 0,           // 可选：配乐及其起点（秒）
//   "aiTag": { "text": "AI 生成", "seconds": 2 },     // 可选：开头的小角标，之后淡出
//   "shots": [
//     { "end": 1.24, "src": "frames/05.jpg" },                         // 静帧
//     { "end": 2.88, "src": "i2v/fisher.mp4", "ss": 0.3, "speed": 1 },  // 视频：从 ss 秒开始，speed<1 表示放慢
//     { "end": 3.24, "src": "frames/07.jpg", "label": { "zh": "古樟祈福", "en": "Ancient Camphor Tree" } },
//     { "end": 19.0, "src": "frames/26.jpg", "endCard": { "small": "豫章故郡", "big": "南昌", "en": "N A N C H A N G", "note": "本片画面由 AI 生成", "at": 1.2 } }
//   ]
// }
// "end" 是镜头结束的绝对时间（秒），切点要对在配乐的音头上。字幕放在弧顶上方，字色按那块区域的亮度自动选深色或白色。
const { execFileSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const [tlF, outArg] = process.argv.slice(2);
const T = JSON.parse(fs.readFileSync(tlF, 'utf8')), base = path.dirname(path.resolve(tlF));
const FPS = T.fps || 25, OW = T.width || 1920, OH = T.height || 1080;
const OUT = path.resolve(outArg || T.out || 'rough_cut.mp4');
const rel = p => path.isAbsolute(p) ? p : path.join(base, p);
const font = T.font ? T.font.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:') : null;
const esc = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\u2019").replace(/:/g, '\\:').replace(/%/g, '\\%');
const apexY = Math.round(0.48 * OH);
const txt = (t, color, size, y, extra = '') => font
  ? `drawtext=fontfile='${font}':text='${esc(t)}':fontcolor=${color}:fontsize=${size}:x=(w-text_w)/2:y=${y}` + (color === 'white' ? ':shadowcolor=black@0.55:shadowx=0:shadowy=2' : '') + extra
  : null;
// 弧顶上方字幕区的平均亮度（0-255）
const regionLum = (inArgs) => {
  const b = execFileSync('ffmpeg', ['-v', 'error', ...inArgs, '-frames:v', '1', '-vf',
    `scale=${OW}:${OH},crop=${Math.round(OW * 0.27)}:${Math.round(OH * 0.083)}:${Math.round(OW * 0.365)}:${apexY - Math.round(OH * 0.10)},scale=1:1,format=gray`, '-f', 'rawvideo', '-']);
  return b[0];
};
const tmp = OUT.replace(/\.mp4$/, '') + '_parts'; fs.mkdirSync(tmp, { recursive: true });
let prevF = 0; const list = [];
T.shots.forEach((s, i) => {
  const f1 = Math.round(s.end * FPS), n = f1 - prevF, t0 = prevF / FPS; prevF = f1;
  if (n <= 0) throw new Error(`第 ${i + 1} 个镜头时长为 0，检查 end`);
  const src = rel(s.src), isVid = /\.(mp4|mov|webm|mkv)$/i.test(src);
  const inArgs = isVid ? ['-ss', String(s.ss || 0), '-i', src] : ['-loop', '1', '-i', src];
  let vf = `scale=${OW}:${OH}:force_original_aspect_ratio=increase:flags=lanczos,crop=${OW}:${OH}` + (isVid && s.speed && s.speed !== 1 ? `,setpts=PTS/${s.speed}` : '') + `,fps=${FPS}`;
  if (s.label && font) {
    const c = regionLum(inArgs) > 150 ? '#151515' : 'white';
    vf += ',' + txt(s.label.zh, c, Math.round(OH * 0.043), `${apexY - Math.round(OH * 0.118)}-text_h`);
    if (s.label.en) vf += ',' + txt(s.label.en, c, Math.round(OH * 0.02), String(apexY - Math.round(OH * 0.10)));
  }
  if (s.endCard && font) {
    const e = s.endCard, at = e.at ?? 1.2;
    if (e.small) vf += ',' + txt(e.small, 'white', Math.round(OH * 0.043), `${apexY - 88}-text_h`, `:enable='lt(t,${at})':alpha='min(1,t/0.4)'`);
    if (e.big) vf += ',' + txt(e.big, 'white', Math.round(OH * 0.11), `${apexY - 113}-text_h`, `:enable='gte(t,${at})':alpha='min(1,(t-${at})/0.5)'`);
    if (e.en) vf += ',' + txt(e.en, 'white', Math.round(OH * 0.024), String(apexY - 90), `:enable='gte(t,${at})':alpha='min(1,max(0,(t-${at}-0.2)/0.6))'`);
    if (e.note) vf += ',' + txt(e.note, 'white', Math.round(OH * 0.0185), String(apexY - 44), `:enable='gte(t,${at + 0.4})':alpha='0.6*min(1,(t-${at + 0.4})/0.6)'`);
  }
  if (T.aiTag && font && t0 < T.aiTag.seconds) {
    const end = T.aiTag.seconds - t0;
    vf += `,drawtext=fontfile='${font}':text='${esc(T.aiTag.text)}':fontcolor=white@0.7:fontsize=${Math.round(OH * 0.018)}:x=w-text_w-28:y=24:alpha='if(lt(t,${end - 0.4}),1,max(0,(${end}-t)/0.4))'`;
  }
  vf += ',format=yuv420p';
  const out = path.join(tmp, String(i + 1).padStart(2, '0') + '.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...inArgs, '-vf', vf, '-frames:v', String(n), '-an', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', String(FPS), out]);
  list.push(`file '${out.split(path.sep).join('/')}'`);
  console.log(String(i + 1).padStart(2), path.basename(src).padEnd(24), (n / FPS).toFixed(2) + 's', s.label ? s.label.zh : '');
});
const listF = path.join(tmp, 'list.txt'); fs.writeFileSync(listF, list.join('\n'));
const silent = T.audio ? OUT.replace(/\.mp4$/, '_silent.mp4') : OUT;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listF, '-c', 'copy', silent]);
if (T.audio) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', silent, '-ss', String(T.audioStart || 0), '-i', rel(T.audio), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', OUT]);
  fs.unlinkSync(silent);
}
console.log('完成', OUT, (prevF / FPS).toFixed(2) + 's');
