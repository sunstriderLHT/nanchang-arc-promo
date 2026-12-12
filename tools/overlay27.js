// 在原图上画出“放大 z 倍后正好是方案 B”的弧线，看哪条贴合拱肋
const { load, savePNG } = require('./img');
const img = load(process.argv[2]); const out = process.argv[3];
const S = 1920 / img.w, RB = 960 * 960 / (2 * 140.4) + 70.2;   // 方案B在输出里的半径
const cands = JSON.parse(process.argv[4]);                      // [[apexY, z, r,g,b], ...]
const cx = +(process.env.CX || 1005);
for (const [ay, z, r, g, b] of cands) {
  const R = RB / z / S, cy = ay + R;
  for (let x = 0; x < img.w; x++) {
    const dx = x - cx; if (Math.abs(dx) >= R) continue;
    const y = Math.round(cy - Math.sqrt(R * R - dx * dx));
    for (let t = -2; t <= 2; t++) { const yy = y + t; if (yy < 0 || yy >= img.h) continue; const i = (yy * img.w + x) * 3; img.d[i] = r; img.d[i + 1] = g; img.d[i + 2] = b; }
  }
}
savePNG(img, out);
