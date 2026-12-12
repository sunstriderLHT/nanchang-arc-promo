// 片尾“混响收尾”：不加新乐器，把原曲在收尾点附近的最后一个和弦送进长混响，
// 原曲干声随即淡出，留下同一音色的余音慢慢散开——剪辑里常用的自然收尾方式。
// 用法: node reverb_tail.js <in_f32le_stereo_48k> <out.f32> [收尾点秒=17.0] [余音增益=1.6]
const fs = require('fs');
const SR = 48000, TC = +(process.argv[4] || 17.0), WG = +(process.argv[5] || 1.6);
const raw = fs.readFileSync(process.argv[2]);
const N = raw.length / 8, L = new Float32Array(N), R = new Float32Array(N);
for (let i = 0; i < N; i++) { L[i] = raw.readFloatLE(i * 8); R[i] = raw.readFloatLE(i * 8 + 4); }
const sm = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
// 干声：16.4 前不变，16.4–17.2 降到 55%，17.2–18.0 淡出
const dryG = t => t < 16.4 ? 1 : t < 17.2 ? 1 - 0.45 * sm(16.4, 17.2, t) : 0.55 * (1 - sm(17.2, 18.0, t));
// 送进混响的部分：只取收尾点前后 0.9 秒（最后一个和弦），平滑开关
const sendG = t => sm(TC - 0.5, TC - 0.2, t) * (1 - sm(TC + 0.3, TC + 0.6, t));
function hall(x, off, fb) {
  const cb = [1687, 1601, 2053, 2251, 1931, 2399, 2617, 2797].map(d => ({ d: d + off, b: new Float32Array(d + off), i: 0, f: 0 }));
  const ap = [556, 441, 341, 225].map(d => ({ d: d + (off >> 1), b: new Float32Array(d + (off >> 1)), i: 0 }));
  const o = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    let s = 0; for (const c of cb) { const y = c.b[c.i]; c.f = y * 0.45 + c.f * 0.55; c.b[c.i] = x[n] + c.f * fb; c.i = (c.i + 1) % c.d; s += y; }
    s *= 0.09; for (const a of ap) { const y = a.b[a.i], v = s + y * 0.6; a.b[a.i] = v; a.i = (a.i + 1) % a.d; s = y - 0.6 * v; }
    o[n] = s;
  }
  return o;
}
const sL = new Float32Array(N), sR = new Float32Array(N);
for (let i = 0; i < N; i++) { const g = sendG(i / SR); sL[i] = L[i] * g; sR[i] = R[i] * g; }
const wL = hall(sL, 0, 0.93), wR = hall(sR, 37, 0.93);
// 混响整体再做一个缓慢的高频收敛（越往后越暗），最后 0.4 秒归零
let lpL = 0, lpR = 0; const OL = new Float32Array(N), OR = new Float32Array(N);
for (let i = 0; i < N; i++) {
  const t = i / SR, cut = 6000 - 4800 * sm(TC, N / SR, t), c = 1 - Math.exp(-2 * Math.PI * cut / SR);
  lpL += c * (wL[i] - lpL); lpR += c * (wR[i] - lpR);
  const end = Math.min(1, (N - i) / (SR * 0.4)), wg = WG * sm(TC - 0.4, TC + 0.2, t);
  OL[i] = (L[i] * dryG(t) + lpL * wg) * end; OR[i] = (R[i] * dryG(t) + lpR * wg) * end;
}
const buf = Buffer.alloc(N * 8);
for (let i = 0; i < N; i++) { buf.writeFloatLE(OL[i], i * 8); buf.writeFloatLE(OR[i], i * 8 + 4); }
fs.writeFileSync(process.argv[3], buf);
console.log('ok', N / SR);
