// 沿列从上往下找拱窗玻璃的第一个亮像素，拟合圆
const { load, fitCircle, lum } = require('./img');
const img = load(process.argv[2]);
const pts = [];
for (let x = 520; x <= 1480; x += 4) {
  for (let y = 180; y < 700; y++) {
    let ok = true;
    for (let k = 0; k < 6; k++) if (lum(img.d, ((y + k) * img.w + x) * 3) < 215) { ok = false; break; }
    if (ok) { pts.push([x, y]); break; }
  }
}
let c, p = pts;
for (let it = 0; it < 6; it++) {
  c = fitCircle(p);
  const res = p.map(([x, y]) => Math.abs(Math.hypot(x - c.cx, y - c.cy) - c.r));
  const s = [...res].sort((a, b) => a - b), thr = Math.max(3, s[Math.floor(s.length * 0.7)] * 1.5);
  p = p.filter((_, i) => res[i] <= thr);
}
console.log(JSON.stringify({ w: img.w, h: img.h, cx: +c.cx.toFixed(1), cy: +c.cy.toFixed(1), r: +c.r.toFixed(1), n: p.length, of: pts.length }));
console.log(pts.filter((_, i) => i % 20 === 0).map(q => q.join(',')).join(' '));
