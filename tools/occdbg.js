const { load, lum } = require('./img');
const w = load(process.argv[2]); const W = { cx: 998.9, cy: 339.4, r: 153.8 };
for (const x of [1110,1120,1125,1130,1140,1148]) { let s=''; for (let y=280;y<=400;y+=10){const i=(y*w.w+x)*3; s+=`${y}:${w.d[i]},${w.d[i+1]},${w.d[i+2]} `;} console.log(x, s); }
