// Draws two composition templates (schematic + glow) as PNG, no dependencies.
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const outDir = process.argv[2];
const W = 1920, H = 1080;
// Option B geometry: apex at horizontal center, 48% down; edges dip 15% of frame height.
const apexX = W / 2, apexY = 0.48 * H, sag = 0.15 * H, half = W / 2;
const R = (half * half + sag * sag) / (2 * sag);
const cx = apexX, cy = apexY + R;

const crcTable = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = b => { let c = -1; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function savePNG(file, px) {
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}
const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// seeded noise for grain
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

function render(kind) {
  const px = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - cx, y - cy) - R;          // >0 above the curve, <0 below
    const ax = x - apexX, ay = y - apexY, r = Math.hypot(ax, ay);
    let c;
    if (kind === 'clean') {
      c = mix([92, 88, 80], [226, 216, 196], smooth(-1.2, 1.2, d));
    } else if (kind === 'schematic') {
      const above = mix([150, 112, 60], [222, 178, 108], smooth(0, apexY, y));  // flat warm gold, slightly lighter toward the curve
      const below = [12, 12, 10];
      c = mix(below, above, smooth(-1, 1, d));
      const line = 1 - smooth(2, 4, Math.abs(d));                               // ~5px crisp line
      c = mix(c, [255, 246, 222], line);
      const dot = 1 - smooth(9, 12, r);                                          // apex dot
      c = mix(c, [255, 255, 255], dot);
    } else {
      // above: warm haze, brightest around the apex, fading to dark amber at the top corners
      const glow = Math.exp(-((ax / (W * 0.5)) ** 2 + (ay / (H * 0.42)) ** 2));
      const nearCurve = Math.exp(-Math.max(d, 0) / 260);
      const t = Math.min(1, 0.15 + 0.65 * glow + 0.35 * nearCurve * glow);
      let above = t < 0.5 ? mix([34, 24, 12], [176, 124, 62], t / 0.5) : mix([176, 124, 62], [246, 214, 160], (t - 0.5) / 0.5);
      // below: deep dark green-brown, with a little light spill just under the curve
      const spill = Math.exp(Math.min(d, 0) / 45) * 0.35 * (0.4 + 0.6 * Math.exp(-((ax / 800) ** 2)));
      let below = mix([9, 11, 8], [120, 90, 50], spill);
      c = mix(below, above, smooth(-1.5, 1.5, d));
      // glowing line: crisp core + soft bloom, stronger near the apex
      const strength = 0.55 + 0.45 * Math.exp(-((ax / 700) ** 2));
      const core = (1 - smooth(1.5, 3.5, Math.abs(d))) * strength;
      const bloom = Math.exp(-Math.abs(d) / 14) * 0.55 * strength;
      c = c.map((v, i) => v + [255, 236, 200][i] * bloom * 0.6);
      c = mix(c, [255, 244, 222], core);
      // apex highlight
      const hot = Math.exp(-(r * r) / (2 * 10 * 10)) + 0.5 * Math.exp(-(r * r) / (2 * 40 * 40)) + 0.25 * Math.exp(-r / 160);
      c = c.map((v, i) => v + [255, 240, 210][i] * hot);
      // soft highlight roll-off, vignette, grain
      c = c.map(v => 255 * (1 - Math.exp(-v / 200)) * 1.18);
      const vx = (x / W - 0.5) * 2, vy = (y / H - 0.5) * 2;
      const vig = 1 - 0.38 * Math.min(1, (vx * vx * 0.8 + vy * vy) / 1.8);
      const grain = (rnd() - 0.5) * 9;
      c = c.map(v => v * vig + grain);
    }
    const o = (y * W + x) * 3; px[o] = clamp(c[0]); px[o + 1] = clamp(c[1]); px[o + 2] = clamp(c[2]);
  }
  return px;
}
savePNG(path.join(outDir, 'composition_template_clean.png'), render('clean'));
console.log('R =', R.toFixed(1), 'center =', cx, cy.toFixed(1));
