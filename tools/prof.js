const { load, lum } = require('./img'); const img = load(process.argv[2]);
for (const x of [1005, 850, 700, 600, 1160, 1310, 1410]) { let s = ''; for (let y = 200; y < 560; y += 6) s += Math.round(lum(img.d, (y * img.w + x) * 3) / 10).toString(36); console.log(x, s); }
