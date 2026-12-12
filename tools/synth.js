// 卡点配乐合成：古筝式拨弦（Karplus-Strong）落在每个切点上，五声音阶逐步上行；
// 暖色铺底和弦贯穿全片；第三、四幕加低音鼓点和上升的噪声；15.5 秒骤停，16.7 秒“南昌”出现时一记钟声和长尾混响。
// 用法: node synth.js <out.wav>
const fs = require('fs');
const SR = 48000, DUR = 19.0, N = Math.round(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);
const ends = [1.20, 1.85, 3.15, 3.90, 4.90, 5.45, 6.00, 6.95, 7.45, 8.25, 8.65, 9.00, 9.50, 9.95, 10.40, 10.80, 11.60, 12.00, 12.40,
  12.75, 13.10, 13.45, 13.95, 14.25, 14.55, 14.80, 15.05, 15.28, 15.50];
const cuts = [0, ...ends.map(t => Math.round(t * 25) / 25)];   // 与画面相同的整帧切点
const D = 146.83;                                              // D3，D 宫五声音阶
const PENTA = [0, 2, 4, 7, 9];
const note = k => D * Math.pow(2, (PENTA[((k % 5) + 5) % 5] + 12 * Math.floor(k / 5)) / 12);
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

function add(buf, i, v) { if (i >= 0 && i < N) buf[i] += v; }
// 拨弦：Karplus-Strong，pan 为 -1..1
function pluck(t, f, amp, pan, decay = 0.996) {
  const p = Math.max(2, Math.round(SR / f)), line = new Float32Array(p);
  for (let i = 0; i < p; i++) line[i] = rnd();
  const s0 = Math.round(t * SR), len = Math.round(SR * 2.5);
  const gl = amp * Math.sqrt((1 - pan) / 2), gr = amp * Math.sqrt((1 + pan) / 2);
  let j = 0, prev = 0;
  for (let i = 0; i < len; i++) {
    const v = line[j]; const nv = decay * 0.5 * (v + prev); prev = v; line[j] = nv; j = (j + 1) % p;
    const env = Math.min(1, i / 40);
    add(L, s0 + i, v * gl * env); add(R, s0 + i, v * gr * env);
  }
}
// 低音鼓：下滑正弦
function kick(t, amp) {
  const s0 = Math.round(t * SR);
  for (let i = 0; i < SR * 0.35; i++) {
    const tt = i / SR, f = 45 + 90 * Math.exp(-tt * 30), env = Math.exp(-tt * 9);
    const v = Math.sin(2 * Math.PI * (45 * tt + 90 * (1 - Math.exp(-tt * 30)) / 30)) * env * amp;
    add(L, s0 + i, v); add(R, s0 + i, v);
  }
}
// 铺底：几个正弦叠加，慢起慢落
function pad(t0, t1, freqs, amp) {
  for (let i = Math.round(t0 * SR); i < Math.min(N, Math.round(t1 * SR)); i++) {
    const tt = i / SR, a = Math.min(1, (tt - t0) / 1.2, (t1 - tt) / 0.6);
    let v = 0; freqs.forEach((f, k) => { v += Math.sin(2 * Math.PI * f * tt + k) + 0.3 * Math.sin(2 * Math.PI * f * 2.003 * tt); });
    const trem = 1 + 0.08 * Math.sin(2 * Math.PI * 0.25 * tt);
    add(L, i, v * amp * a * trem / freqs.length); add(R, i, v * amp * a * (2 - trem) / freqs.length);
  }
}
// 钟声：非谐泛音
function bell(t, f, amp) {
  const parts = [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.93, 0.12], [0.5, 0.6]];
  const s0 = Math.round(t * SR);
  for (let i = 0; i < N - s0; i++) {
    const tt = i / SR; let v = 0;
    for (const [m, a] of parts) v += a * Math.sin(2 * Math.PI * f * m * tt) * Math.exp(-tt * (0.8 + m * 0.35));
    v *= amp * Math.min(1, i / 60);
    add(L, s0 + i, v); add(R, s0 + i, v * 0.92);
  }
}
// 上升噪声（第四幕冲刺）
function riser(t0, t1, amp) {
  let lp = 0;
  for (let i = Math.round(t0 * SR); i < Math.round(t1 * SR); i++) {
    const x = (i / SR - t0) / (t1 - t0), a = Math.pow(x, 2.2) * amp, c = 0.02 + 0.5 * x * x;
    lp += c * (rnd() - lp); add(L, i, lp * a); add(R, i, lp * a);
  }
}

// —— 编排 ——
pad(0, 15.5, [D / 2, D * 0.75, D * 1.122, D * 1.5], 0.10);             // D 宫铺底
pad(9.0, 15.5, [D, D * 1.335, D * 1.5 * 1.5], 0.05);                   // 第三幕加厚
cuts.slice(0, 29).forEach((t, k) => {
  const act = t < 3.9 ? 1 : t < 9 ? 2 : t < 12.4 ? 3 : 4;
  const seq = { 1: [5, 7, 9, 8], 2: [6, 8, 10, 9, 7, 9, 11, 10], 3: [10, 11, 12, 11, 12, 13, 14], 4: [12, 14, 13, 15, 14, 16, 15, 17, 16, 18] };
  const base = { 1: 0, 2: 4, 3: 12, 4: 19 }[act];
  const f = note(seq[act][k - base]);
  const amp = [0, 0.55, 0.5, 0.45, 0.4][act];
  pluck(t + 0.005, f, amp, Math.sin(k * 1.7) * 0.5, act === 4 ? 0.993 : 0.996);
  if (act <= 2) pluck(t + 0.09, f * 1.5, amp * 0.35, -Math.sin(k * 1.7) * 0.5);   // 前两幕带一个装饰音
  if (act >= 3) kick(t, act === 3 ? 0.55 : 0.7);
});
riser(12.4, 15.48, 0.35);
// 15.50 骤停：一个低音重拍，然后静默
kick(15.50, 0.9);
// 16.70 “南昌”：钟声 + 低八度拨弦
bell(16.68, D * 2, 0.22);
pluck(16.68, D, 0.5, 0, 0.998);
pad(16.7, 19.0, [D / 2, D * 0.75, D], 0.06);

// —— 混响（简单的梳状 + 全通）——
function reverb(x, mix) {
  const combs = [1557, 1617, 1491, 1422].map(d => ({ d, b: new Float32Array(d), i: 0, f: 0 }));
  const out = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    let s = 0;
    for (const c of combs) { const y = c.b[c.i]; c.f = y * 0.8 + c.f * 0.2; c.b[c.i] = x[n] + c.f * 0.82; c.i = (c.i + 1) % c.d; s += y; }
    out[n] = x[n] * (1 - mix) + s * 0.25 * mix;
  }
  return out;
}
const LL = reverb(L, 0.35), RR = reverb(R, 0.35);
// 收尾淡出、归一化
let peak = 0; for (let i = 0; i < N; i++) { const fo = Math.min(1, (N - i) / (SR * 0.8)); LL[i] *= fo; RR[i] *= fo; peak = Math.max(peak, Math.abs(LL[i]), Math.abs(RR[i])); }
const g = 0.89 / peak, buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, LL[i] * g)) * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, RR[i] * g)) * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2] || 'music.wav', buf);
console.log('cuts', cuts.length, 'peak', peak.toFixed(3));
