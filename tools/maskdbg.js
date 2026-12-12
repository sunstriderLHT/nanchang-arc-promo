const { load, savePNG, lum } = require('./img');
const wide = load(process.argv[2]);
const W = { cx: 998.9, cy: 339.4, r: 153.8 };
const x0 = 830, y0 = 170, cw = 340, chh = 320, out = Buffer.alloc(cw * 2 * chh * 3);
for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) {
  const i = ((y + y0) * wide.w + x + x0) * 3, o = (y * cw * 2 + x) * 3, o2 = o + cw * 3;
  for (let c = 0; c < 3; c++) out[o + c] = wide.d[i + c];
  const d = Math.hypot(x + x0 - W.cx, y + y0 - W.cy);
  const L = lum(wide.d, i); const r = wide.d[i], g = wide.d[i + 1], b = wide.d[i + 2];
  const warm = r >= g - 10 && g >= b - 8;
  const m = d > W.r + 3 ? 0 : (warm ? Math.min(1, Math.max(0, (L - 85) / 35)) : 0);
  out[o2] = out[o2 + 1] = out[o2 + 2] = m * 255; if (d > W.r + 3) out[o2 + 2] = 60;
}
savePNG({ w: cw * 2, h: chh, d: out }, process.argv[3]);
