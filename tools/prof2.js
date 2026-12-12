const { load, lum } = require('./img'); const img = load(process.argv[2]);
for (const x of [1005, 800, 600, 400, 200, 40, 1210, 1410, 1610, 1810, 1960]) { let s = ''; for (let y = 0; y < 600; y += 6) s += Math.min(35, Math.round(lum(img.d, (y * img.w + x) * 3) / 8)).toString(36); console.log(String(x).padStart(4), s); }
