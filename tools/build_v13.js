// 粗剪 v9：按用户第二版 Crisp Stop 剪辑方案（24 镜，音乐 20.0 秒起），静帧用 frames/xx.jpg，视频用 D:/视频/video，逐段渲染后拼接
// v13：每个镜头加中英文小字幕（参考图样式），居中在弧顶上方
// v12b：配乐全部换成新音频（2:08.1–2:23.9 正片 + 2:59.1 结尾），切点吸附到新音频的音头
// v10c：AI 生成角标只在开头约 2 秒出现后淡出，片尾保留“本片画面由 AI 生成”
const { execFileSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const OUT = process.argv[2] || '粗剪_v13.mp4';
const VID = 'D:/视频/video/';
const W = '#FFFFFF', K = '#151515';
// [结束秒, 镜头, 视频文件|null, 视频起点秒, 字幕, 字色]
const S = [
  // v10：在 v9 前半段的三个拨弦快拍区插入连续快切（慢→快切→慢的波浪），切点全部对在实测音头上
  [1.24, '05', '落霞孤鹜', 0.3], [1.92, '06'],                         // 取消开头三连快切，荷叶单独 0.64 秒
  [2.88, '03b', '渔民撒网', 0.0], [3.24, '07'],                         // 樟树挪到渔民之后的强音头上（0.40 秒）
  [3.76, '12'], [4.48, '03', '南矶白鹤', 1.0], [5.00, 'Q02'],           // 大闸蟹挪到白鹤之后（0.40 秒）
  [5.36, 'Q11'], [5.60, '04'], [5.88, '16'], [6.24, 'Q10'],           // 快切 ②：四连
  [7.24, '17', '赣剧水袖', 0.0],
  [7.76, 'Q01'], [8.12, '20'],                                       // 快切 ③：两连
  [8.88, '18', '瓦罐汤', 1.0],
  [9.60, 'Q08', null, 0, '这里', K], [10.16, 'Q09', null, 0, '这里', W], [10.76, '27', null, 0, '这里', W],
  [11.52, '24', '摩天轮', 1.0, '还有更多', K], [12.12, '10', null, 0, '还有更多', W], [12.52, 'Q03', null, 0, '还有更多', W],
  [12.92, 'Q14', null, 0, '等你发现', K], [13.52, '28', null, 0, '等你发现', W], [14.12, '25', '秋水喷泉', 1.0, '等你发现', W],
  [14.48, '23', null, 0, '等你发现', W], [14.76, 'Q12', null, 0, '等你发现', W], [15.24, 'Q13', null, 0, '等你发现', W],
  [15.80, '02', null, 0, '等你发现', W],
  [19.00, '26', '滕王阁巨月', 0.0, 'END'],
];
const tmp = 'v13_parts'; fs.mkdirSync(tmp, { recursive: true });
const font = 'serif.ttf';
const txt = (t, c, size, y, extra = '') => `drawtext=fontfile=${font}:text='${t}':fontcolor=${c}:fontsize=${size}:x=(w-text_w)/2:y=${y}` + (c === W ? ':shadowcolor=black@0.55:shadowx=0:shadowy=2' : '') + extra;
// AI 生成标识（小号半透明，不加底框）：视频先用右侧画面镜像羽化盖住素材自带的标签框，再写同一位置；字色按角落亮度深浅自动选
const cornerLum = (args) => { const b = execFileSync('ffmpeg', ['-v', 'error', ...args, '-frames:v', '1', '-vf', 'scale=1920:1080,crop=300:140:0:0,scale=1:1,format=gray', '-f', 'rawvideo', '-']); return b[0]; };
const aiTag = (isVid, lum, t0) => (isVid ? "split[m][c];[c]crop=300:170:300:0,hflip,boxblur=14:3,format=yuva444p,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='255*min(1,min((W-1-X)/80,(H-1-Y)/65))'[b];[m][b]overlay=0:0,format=yuv420p," : '')
  + (t0 >= 2.5 ? 'null' : `drawtext=fontfile=${font}:text='AI 生成':fontsize=22:x=48:y=48:enable='lt(t+${t0},2.5)':alpha='max(0,min(1,(2.5-(t+${t0}))/0.5))':` + (lum > 128 ? 'fontcolor=0x151515@0.5' : 'fontcolor=white@0.6:shadowcolor=black@0.3:shadowx=0:shadowy=1'));
// 每个镜头的小字幕（中文名 + 英文名），居中放在弧顶上方
const LABEL = {
  '05': ['落霞孤鹜', 'Sunset Clouds and a Lone Wild Duck'], '06': ['百花洲荷影', 'Lotus of Baihuazhou, Donghu Lake'],
  '03b': ['军山湖渔民', 'Fisherman of Junshan Lake'], '07': ['古樟祈福', 'Ancient Camphor Tree'],
  '12': ['海昏侯马蹄金', 'Haihun Marquis Gold Hoof'], '03': ['南矶湿地白鹤', 'Siberian Cranes of Nanji Wetland'],
  'Q02': ['军山湖大闸蟹', 'Junshan Lake Hairy Crab'], 'Q11': ['滕王阁线稿', 'Sketch of Tengwang Pavilion'],
  '04': ['梅岭', 'Meiling Mountain'], '16': ['赣剧团扇', 'Gan Opera Fan'],
  'Q10': ['海昏侯金饼', 'Haihun Marquis Gold Cake'], '17': ['赣剧水袖', 'Gan Opera Water Sleeves'],
  'Q01': ['白鹤羽翼', 'Wing of the Crane'], '20': ['南昌拌粉', 'Nanchang Mixed Rice Noodles'],
  '18': ['瓦罐汤', 'Clay Pot Soup'], 'Q08': ['八大山人', 'Ink of Bada Shanren'],
  'Q09': ['海昏侯漆盘', 'Haihun Marquis Lacquer Plate'], '27': ['南昌东站', 'Nanchang East Railway Station'],
  '24': ['南昌之星', 'Star of Nanchang'], '10': ['海昏侯五铢钱', 'Haihun Marquis Wuzhu Coins'],
  'Q03': ['李渡烧酒', 'Lidu Baijiu'], 'Q14': ['赣鄱稻穗', 'Rice of Gan-Po'],
  '28': ['八一起义', 'Nanchang Uprising'], '25': ['秋水广场', 'Qiushui Square Fountain'],
  '23': ['文港毛笔', 'Wengang Writing Brush'], 'Q12': ['南昌 VR', 'VR in Nanchang'],
  'Q13': ['赣剧凤冠', 'Gan Opera Headdress'], '02': ['南矶湿地', 'Nanji Wetland'],
};
// 字幕区域亮度，决定深字还是白字
const labelLum = (args) => { const b = execFileSync('ffmpeg', ['-v', 'error', ...args, '-frames:v', '1', '-vf', 'scale=1920:1080,crop=520:90:700:410,scale=1:1,format=gray', '-f', 'rawvideo', '-']); return b[0]; };
let prevF = 0; const list = [];
S.forEach(([end, id, vid, ss, sub, col], i) => {
  const f1 = Math.round(end * 25), n = f1 - prevF, t0 = prevF / 25; prevF = f1;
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
    vf += ',' + txt('本片画面由 AI 生成', W, 20, '474', `:enable='gte(t,1.6)':alpha='0.6*min(1,(t-1.6)/0.6)'`);
    vf += ',' + txt('N A N C H A N G', W, 26, '428', `:enable='gte(t,1.2)':alpha='min(1,(t-1.4)/0.6)'`);
  } else if (sub) vf += ',' + txt(sub, col, 64, '368-text_h');   // 大字幕上移，和下方小字幕拉开距离
  if (LABEL[id]) {
    const ll = vid ? labelLum(['-ss', String(ss + 0.3), '-i', VID + vid + '.mp4']) : labelLum(['-i', `frames/${id}.jpg`]);
    const lc = sub && sub !== 'END' ? col : (ll > 140 ? K : W);
    // 有大字幕的镜头：小字幕紧贴大字幕下方；没有大字幕的：放在大字幕的位置，离弧线和主体远一些
    const hasBig = sub && sub !== 'END';
    vf += ',' + txt(LABEL[id][0], lc, 30, hasBig ? '446-text_h' : '400-text_h');
    vf += ',' + txt(LABEL[id][1], lc, 16, hasBig ? '454' : '408');
  }
  const lum = vid ? cornerLum(['-ss', String(ss + 0.3), '-i', VID + vid + '.mp4']) : cornerLum(['-i', `frames/${id}.jpg`]);
  vf += ',' + aiTag(!!vid, lum, t0) + ',format=yuv420p';
  args.push('-vf', vf, '-frames:v', String(n), '-an', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', '25', out);
  execFileSync('ffmpeg', args);
  list.push(`file '${out.split(path.sep).join('/')}'`);
  console.log(String(i + 1).padStart(2), id.padEnd(4), (n / 25).toFixed(2) + 's', vid ? '视频' : '静帧', sub || '');
});
fs.writeFileSync('v13_list.txt', list.join('\n'));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'v13_list.txt', '-c', 'copy', OUT]);
console.log('done', OUT, prevF, 'frames');
