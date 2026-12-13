// 用法: node detect.js <图片> x0 y0 x1 y1
// 在框内沿列找月亮的上边缘点，迭代剔除离群点后拟合圆
const { load, fitCircle, detectMoon } = require('./img');
const [file, x0, y0, x1, y1] = process.argv.slice(2);
const img = load(file);
let pts = detectMoon(img, { x0: +x0, y0: +y0, x1: +x1, y1: +y1 });
let c;
for (let it = 0; it < 6; it++) {
  c = fitCircle(pts);
  const res = pts.map(([x, y]) => Math.abs(Math.hypot(x - c.cx, y - c.cy) - c.r));
  const sorted = [...res].sort((a, b) => a - b);
  const thr = Math.max(2, sorted[Math.floor(sorted.length * 0.8)] * 1.5);
  pts = pts.filter((_, i) => res[i] <= thr);
}
c = fitCircle(pts);
console.log(JSON.stringify({ file, w: img.w, h: img.h, cx: +c.cx.toFixed(1), cy: +c.cy.toFixed(1), r: +c.r.toFixed(1), n: pts.length }));
