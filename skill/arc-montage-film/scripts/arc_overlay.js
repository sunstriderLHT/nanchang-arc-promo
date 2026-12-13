// 弧线诊断：在原图上画出若干候选弧线，每条 = “以弧顶为中心放大 z 倍后，正好是基准弧线”的形状。
// 看哪条贴合画面里的结构线（拱、屋檐、地平线……），就知道该对齐哪条线、要放大几倍。
// 用法: node arc_overlay.js <src> <out.png> <cx> '[[apexY, z], ...]' [dip=0.13]
//   cx、apexY 用原图像素坐标；dip 是基准弧线两端下沉占画面高度的比例
const { load, savePNG } = require('./img');
const [src, out, cxs, candS, dipS] = process.argv.slice(2);
const img = load(src), cx = +cxs, cands = JSON.parse(candS), DIP = +(dipS || 0.13);
const S = 1920 / img.w, dipPx = DIP * 1080, RB = 960 * 960 / (2 * dipPx) + dipPx / 2;
const COLORS = [[255, 0, 0], [255, 0, 255], [0, 255, 255], [0, 255, 0], [255, 255, 0], [0, 128, 255], [255, 128, 0]];
cands.forEach(([ay, z], k) => {
  const [r, g, b] = COLORS[k % COLORS.length], R = RB / z / S, cy = ay + R;
  for (let x = 0; x < img.w; x++) {
    const dx = x - cx; if (Math.abs(dx) >= R) continue;
    const y = Math.round(cy - Math.sqrt(R * R - dx * dx));
    for (let t = -2; t <= 2; t++) { const yy = y + t; if (yy < 0 || yy >= img.h) continue; const i = (yy * img.w + x) * 3; img.d[i] = r; img.d[i + 1] = g; img.d[i + 2] = b; }
  }
  console.log(`候选 ${k + 1}: 弧顶 y=${ay}, 放大 ${z} 倍, 颜色 rgb(${r},${g},${b})`);
});
savePNG(img, out);
