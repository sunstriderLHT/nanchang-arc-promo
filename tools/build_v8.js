// 粗剪 v8：按用户的 Crisp Stop 剪辑方案（音乐 20.0 秒起），静帧用 frames/xx.jpg，视频用 D:/视频/video，逐段渲染后拼接
const { execFileSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const OUT = process.argv[2] || '粗剪_v8_方案版.mp4';
const VID = 'D:/视频/video/';
const W = '#FFFFFF', K = '#151515';
// [结束秒, 镜头, 视频文件|null, 视频起点秒, 字幕, 字色]
const S = [
  // 用户剪辑方案（Crisp Stop 从 20.0 秒起），切点吸附到实测音头；最后一刀移到实测重拍 15.80
  [1.16, '05', '落霞孤鹜', 0.3], [1.92, '06'], [3.16, '03b', '渔民撒网', 0.0], [3.88, '12'],
  [5.00, '03', '南矶白鹤', 1.0], [5.52, 'Q11'], [6.12, '04'], [6.96, '17', '赣剧水袖', 0.0],
  [7.48, 'Q01'], [8.20, '18', '瓦罐汤', 1.0], [8.68, '07'], [8.96, '10'],
  [9.52, 'Q08', null, 0, '这里', K], [9.84, 'Q09', null, 0, '这里', W], [10.36, '27', null, 0, '这里', W],
  [10.80, 'Q10', null, 0, '还有更多', W], [11.56, '24', '摩天轮', 1.0, '还有更多', K], [11.92, 'Q03', null, 0, '还有更多', W],
  [12.32, '16', null, 0, '还有更多', W],
  [12.80, 'Q14', null, 0, '等你发现', K], [13.00, '28', null, 0, '等你发现', W], [13.40, '01', null, 0, '等你发现', K],
  [13.76, '25', '秋水喷泉', 1.0, '等你发现', W], [14.12, '20', null, 0, '等你发现', W], [14.52, '23', null, 0, '等你发现', W],
  [14.76, 'Q02', null, 0, '等你发现', W], [15.00, 'Q12', null, 0, '等你发现', W], [15.24, 'Q13', null, 0, '等你发现', W],
  [15.80, '02', null, 0, '等你发现', W],
  [19.00, '26', '滕王阁巨月', 0.0, 'END'],
];
const tmp = 'v8_parts'; fs.mkdirSync(tmp, { recursive: true });
const font = 'serif.ttf';
const txt = (t, c, size, y, extra = '') => `drawtext=fontfile=${font}:text='${t}':fontcolor=${c}:fontsize=${size}:x=(w-text_w)/2:y=${y}` + (c === W ? ':shadowcolor=black@0.55:shadowx=0:shadowy=2' : '') + extra;
// 统一的 AI 生成标识，盖在视频自带标识的同一位置，全片一致
const aiTag = `split[m][c];[c]crop=230:100:20:20,boxblur=20:3[b];[m][b]overlay=20:20,drawbox=x=40:y=44:w=176:h=56:color=black@0.45:t=fill,drawtext=fontfile=${font}:text='AI 生成':fontcolor=white@0.9:fontsize=30:x=40+(176-text_w)/2:y=44+(56-text_h)/2`;
let prevF = 0; const list = [];
S.forEach(([end, id, vid, ss, sub, col], i) => {
  const f1 = Math.round(end * 25), n = f1 - prevF; prevF = f1;
  const out = path.join(tmp, String(i + 1).padStart(2, '0') + '.mp4');
  const args = ['-v', 'error', '-y'];
  let vf;
  if (vid) {
    const slow = id === '26' ? ',setpts=PTS/0.85' : '';
    args.push('-ss', String(ss), '-i', VID + vid + '.mp4');
    vf = `scale=1920:1080:flags=lanczos${slow},fps=25`;
  } else {
    args.push('-loop', '1', '-i', `frames/${id}.jpg`);
    vf = 'scale=1920:1080,fps=25';
  }
  if (id === '23') vf += ",geq=lum='lum(X,Y)*if(lt(Y,500),0.72+0.28*Y/500,1)':cb='cb(X,Y)':cr='cr(X,Y)'";
  if (sub === 'END') {
    const d = n / 25;
    vf += `,eq=eval=frame:brightness='if(lt(t,1.2),-0.07,-0.07*max(0,1-(t-1.2)/2.0))'`;
    vf += ',' + txt('豫章故郡', W, 46, '430-text_h', `:enable='lt(t,1.2)':alpha='min(1,t/0.4)'`);
    vf += ',' + txt('南昌', W, 120, '405-text_h', `:enable='gte(t,1.2)':alpha='min(1,(t-1.2)/0.5)'`);
    vf += ',' + txt('N A N C H A N G', W, 26, '428', `:enable='gte(t,1.2)':alpha='min(1,(t-1.4)/0.6)'`);
  } else if (sub) vf += ',' + txt(sub, col, 64, '405-text_h');
  vf += ',' + aiTag + ',format=yuv420p';
  args.push('-vf', vf, '-frames:v', String(n), '-an', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', '25', out);
  execFileSync('ffmpeg', args);
  list.push(`file '${out.split(path.sep).join('/')}'`);
  console.log(String(i + 1).padStart(2), id.padEnd(4), (n / 25).toFixed(2) + 's', vid ? '视频' : '静帧', sub || '');
});
fs.writeFileSync('v8_list.txt', list.join('\n'));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'v8_list.txt', '-c', 'copy', OUT]);
console.log('done', OUT, prevF, 'frames');
