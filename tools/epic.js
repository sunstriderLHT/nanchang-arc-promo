// 原创“赣南风”史诗版配乐：在 gannan.js 的旋律上加铜管、合唱、弦乐、太鼓、超低频和大厅混响。
// 旋律全部原创（D 宫五声），不引用任何现成曲调。用法: node epic.js <out.wav>
const fs = require('fs');
const SR = 48000, DUR = 19.0, N = Math.round(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);       // 主声部（进混响）
const DL = new Float32Array(N), DR = new Float32Array(N);     // 干声（鼓、超低频，少混响）
const ends = [1.20, 1.85, 3.15, 3.90, 4.90, 5.45, 6.00, 6.95, 7.45, 8.25, 8.65, 9.00, 9.50, 9.95, 10.40, 10.80, 11.60, 12.00, 12.40,
  12.75, 13.10, 13.45, 13.95, 14.25, 14.55, 14.80, 15.05, 15.28, 15.50];
const C = [0, ...ends.map(t => Math.round(t * 25) / 25)];
const ST = { D: 0, E: 2, Fs: 4, G: 5, A: 7, B: 9 };
const hz = n => { const m = n.match(/^([A-G]s?)(\d)$/); return 293.66 * Math.pow(2, (ST[m[1]] + 12 * (+m[2] - 4)) / 12); };
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const put = (i, v, pan = 0, dry = false) => { if (i < 0 || i >= N) return; const a = dry ? DL : L, b = dry ? DR : R; a[i] += v * Math.sqrt((1 - pan) / 2) * 1.414; b[i] += v * Math.sqrt((1 + pan) / 2) * 1.414; };
const env = (tt, t0, t1, a, r) => Math.max(0, Math.min(1, (tt - t0) / a, (t1 - tt) / r));

// —— 音色 ——
// 合奏铺底：多支失谐锯齿波 + 随时间张开的低通（铜管“开花”），用于弦乐/铜管/braam
function ensemble(t0, t1, notes, amp, { att = 0.8, rel = 0.6, cut0 = 600, cut1 = 2500, bloom = 1.0, det = 0.006, voices = 5, pan = 0.6 } = {}) {
  const s0 = Math.round(t0 * SR), s1 = Math.min(N, Math.round((t1 + rel) * SR));
  notes.forEach((n, k) => {
    const f = typeof n === 'number' ? n : hz(n);
    for (let v = 0; v < voices; v++) {
      const df = 1 + det * (v - (voices - 1) / 2) / ((voices - 1) / 2 || 1), p = ((v * 0.37 + k * 0.11) % 1), pn = pan * ((v / (voices - 1 || 1)) * 2 - 1);
      let ph = p, lp1 = 0, lp2 = 0;
      for (let i = s0; i < s1; i++) {
        const tt = i / SR, e = env(tt, t0, t1, att, rel);
        ph += f * df / SR; ph -= Math.floor(ph);
        const saw = 2 * ph - 1;
        const cut = cut0 + (cut1 - cut0) * Math.min(1, (tt - t0) / bloom) * e;
        const c = 1 - Math.exp(-2 * Math.PI * cut / SR);
        lp1 += c * (saw - lp1); lp2 += c * (lp1 - lp2);
        put(i, lp2 * e * amp / voices, pn);
      }
    }
  });
}
// 合唱“啊”：锯齿波 + 三个共振峰带通
function choir(t0, t1, notes, amp, att = 1.2) {
  const F = [[730, 90, 1], [1090, 110, 0.5], [2440, 160, 0.25]];
  notes.forEach((n, k) => {
    const f = hz(n);
    for (let v = 0; v < 3; v++) {
      let ph = v * 0.3; const bq = F.map(([fc, bw, g]) => { const w = 2 * Math.PI * fc / SR, al = Math.sin(w) / (2 * (fc / bw)); return { b0: al, a0: 1 + al, a1: -2 * Math.cos(w), a2: 1 - al, g, x1: 0, x2: 0, y1: 0, y2: 0 }; });
      for (let i = Math.round(t0 * SR); i < Math.min(N, Math.round((t1 + 0.8) * SR)); i++) {
        const tt = i / SR, e = env(tt, t0, t1, att, 0.8), vib = 1 + 0.004 * Math.sin(2 * Math.PI * (4.6 + v * 0.4) * tt + v);
        ph += f * (1 + (v - 1) * 0.004) * vib / SR; ph -= Math.floor(ph); const x = 2 * ph - 1;
        let y = 0; for (const q of bq) { const o = (q.b0 * x - q.b0 * q.x2 - q.a1 * q.y1 - q.a2 * q.y2) / q.a0; q.x2 = q.x1; q.x1 = x; q.y2 = q.y1; q.y1 = o; y += o * q.g; }
        put(i, y * e * amp, (v - 1) * 0.5 + (k % 2 ? 0.1 : -0.1));
      }
    }
  });
}
// 旋律声部：竹笛 / 唢呐，带滑音和颤音
function melody(notes, voice, pan, amp0 = 1) {
  let ph = 0, lp = 0;
  notes.forEach(([t0, n, d, amp, slideTo], k) => {
    const f0 = hz(n), f1 = slideTo ? hz(slideTo) : f0, prevF = k > 0 ? hz(notes[k - 1][4] || notes[k - 1][1]) : f0;
    const s0 = Math.round(t0 * SR), len = Math.round(d * SR);
    for (let i = 0; i < len + SR * 0.15; i++) {
      const tt = i / SR, x = Math.min(1, tt / d);
      let f = tt < 0.06 ? prevF + (f0 - prevF) * (tt / 0.06) : f0;
      if (slideTo && x > 0.65) f = f0 + (f1 - f0) * Math.pow((x - 0.65) / 0.35, 1.5);
      const vib = 1 + (voice === 'dizi' ? 0.012 : 0.018) * Math.min(1, Math.max(0, tt - 0.2) / 0.3) * Math.sin(2 * Math.PI * (voice === 'dizi' ? 5.2 : 6.2) * tt);
      ph += 2 * Math.PI * f * vib / SR;
      const att = Math.min(1, tt / (voice === 'dizi' ? 0.05 : 0.03)), rel = tt > d ? Math.max(0, 1 - (tt - d) / 0.15) : 1;
      let v;
      if (voice === 'dizi') { v = Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.08 * Math.sin(3 * ph); lp += 0.15 * (rnd() - lp); v += lp * 0.06; }
      else { v = 0; for (let h = 1; h <= 12; h++) { const form = Math.exp(-Math.pow((f * h - 1400) / 900, 2)) * 1.6 + 1 / h; v += Math.sin(h * ph) * form / h * 1.6; } v = Math.tanh(v * 1.2) * 0.8; }
      put(s0 + i, v * amp * amp0 * att * rel, pan);
    }
  });
}
function zheng(t, n, amp, pan = 0, decay = 0.997) {
  const f = typeof n === 'number' ? n : hz(n), p = Math.max(2, Math.round(SR / f)), line = new Float32Array(p);
  for (let i = 0; i < p; i++) line[i] = rnd();
  let j = 0, prev = 0; const s0 = Math.round(t * SR);
  for (let i = 0; i < SR * 2.2; i++) { const v = line[j], nv = decay * 0.5 * (v + prev); prev = v; line[j] = nv; j = (j + 1) % p; put(s0 + i, v * amp * Math.min(1, i / 30), pan); }
}
// 太鼓：低频下滑 + 鼓皮噪声 + 超低频
function taiko(t, amp, pitch = 1) {
  const s0 = Math.round(t * SR); let lp = 0;
  for (let i = 0; i < SR * 1.1; i++) {
    const tt = i / SR; lp += 0.04 * (rnd() - lp);
    const body = Math.sin(2 * Math.PI * pitch * (48 * tt + 80 * (1 - Math.exp(-tt * 18)) / 18)) * Math.exp(-tt * 3.2);
    const skin = lp * Math.exp(-tt * 22) * 3;
    put(s0 + i, (body + skin) * amp, 0, true);
    put(s0 + i, (body * 0.3 + skin * 0.5) * amp * 0.5, 0);          // 一点送进混响
  }
}
function snareRoll(t0, t1, amp) { let t = t0; while (t < t1) { const x = (t - t0) / (t1 - t0); const s0 = Math.round(t * SR); for (let i = 0; i < SR * 0.07; i++) put(s0 + i, rnd() * Math.exp(-i / SR * 45) * amp * (0.15 + 0.85 * x * x), 0.2); t += 0.09 - 0.055 * x; } }
function cymbal(t, amp, dec = 2) { const s0 = Math.round(t * SR); let a = 0; for (let i = 0; i < SR * 3; i++) { const tt = i / SR, x = rnd(); a += 0.6 * (x - a); put(s0 + i, (x - a) * Math.exp(-tt * dec) * amp, (i % 2) ? 0.4 : -0.4); } }
function gong(t, amp) { const s0 = Math.round(t * SR); const parts = [[1, 1], [1.48, 0.6], [2.13, 0.45], [2.89, 0.3], [4.1, 0.2], [0.5, 0.5]]; for (let i = 0; i < N - s0; i++) { const tt = i / SR, bend = 1 - 0.04 * (1 - Math.exp(-tt * 2)); let v = 0; for (const [m, a] of parts) v += a * Math.sin(2 * Math.PI * 82 * m * bend * tt) * Math.exp(-tt * (0.45 + m * 0.2)); put(s0 + i, v * amp * Math.min(1, i / 500), 0); } }
function sub(t0, t1, f, amp) { for (let i = Math.round(t0 * SR); i < Math.min(N, Math.round(t1 * SR)); i++) { const tt = i / SR; put(i, Math.sin(2 * Math.PI * f * tt) * amp * env(tt, t0, t1, 0.05, 1.5), 0, true); } }
function riser(t0, t1, amp) { let lp = 0; for (let i = Math.round(t0 * SR); i < Math.round(t1 * SR); i++) { const x = (i / SR - t0) / (t1 - t0); lp += (0.01 + 0.4 * x * x) * (rnd() - lp); put(i, lp * Math.pow(x, 2) * amp, Math.sin(i / SR * 9) * 0.5); } }
// 弦乐顿弓：按时间网格的短音，制造推进感
function ostinato(t0, t1, notes, step, amp) { let k = 0; for (let t = t0; t < t1 - 0.02; t += step, k++) ensemble(t, t + step * 0.6, [notes[k % notes.length]], amp, { att: 0.01, rel: 0.08, cut0: 900, cut1: 2200, bloom: 0.1, voices: 3, pan: 0.4 }); }

// —— 编排 ——
// 第一幕（0–3.9）：超低频与合唱在远处升起，竹笛山歌长腔
sub(0, 9.0, 36.7, 0.18);
choir(0.0, 9.0, ['D3', 'A3', 'D4'], 0.05, 2.5);
ensemble(0.0, 9.0, ['D2', 'A2', 'D3', 'Fs3'], 0.06, { att: 2.5, cut0: 300, cut1: 900, bloom: 4 });
melody([
  [0.00, 'A5', 1.10, 0.20, null], [1.20, 'B5', 0.30, 0.20, null], [1.50, 'A5', 0.35, 0.19, 'Fs5'],
  [1.84, 'E5', 1.25, 0.18, null], [3.16, 'Fs5', 0.25, 0.17, null], [3.40, 'E5', 0.50, 0.17, 'D5'],
], 'dizi', -0.1);
[0, 1.2, 1.84, 3.16].forEach((t, k) => { zheng(t, ['D3', 'A2', 'B2', 'Fs2'][k], 0.35, 0.3, 0.998); taiko(t, 0.25, 0.8); });
// 第二幕（3.9–9）：弦乐顿弓推进，古筝分解，鼓点逐渐变重
ostinato(3.92, 9.0, ['D3', 'D3', 'A3', 'D3', 'E3', 'D3', 'A3', 'B3'], 0.25, 0.10);
const arp2 = [['D4', 'Fs4', 'A4'], ['E4', 'A4', 'B4'], ['D4', 'Fs4', 'B4'], ['E4', 'A4', 'D5'], ['Fs4', 'A4', 'E5'], ['D4', 'A4', 'D5'], ['E4', 'B4', 'E5'], ['A3', 'E4', 'A4']];
C.slice(4, 12).forEach((t, k) => { arp2[k].forEach((n, j) => zheng(t + j * 0.06, n, 0.24, -0.3 + j * 0.3)); taiko(t, 0.35 + 0.04 * k); });
melody([
  [3.92, 'D5', 0.95, 0.16, null], [4.92, 'E5', 0.45, 0.16, null], [5.44, 'Fs5', 0.50, 0.17, null], [6.00, 'A5', 0.90, 0.18, 'Fs5'],
  [6.96, 'E5', 0.45, 0.16, null], [7.44, 'Fs5', 0.75, 0.17, 'E5'], [8.24, 'D5', 0.70, 0.16, null],
], 'dizi', -0.1);
riser(7.4, 9.0, 0.25);
// 第三幕（9–12.4）：BRAAM + 全体合唱 + 铜管与唢呐齐奏主旋律
taiko(9.0, 1.0, 0.9); cymbal(9.0, 0.10, 1.2); sub(9.0, 12.4, 36.7, 0.30);
ensemble(9.0, 10.6, ['D2', 'A2', 'D3', 'A3', 'Fs4'], 0.30, { att: 0.05, rel: 0.8, cut0: 400, cut1: 3200, bloom: 0.6, voices: 6 });   // braam
choir(9.0, 15.5, ['D4', 'Fs4', 'A4', 'D5'], 0.07, 0.6);
ensemble(9.0, 15.5, ['D3', 'A3', 'D4'], 0.07, { att: 0.6, cut0: 800, cut1: 2000, bloom: 2 });
ostinato(9.0, 15.48, ['D3', 'A3', 'D4', 'A3'], 0.125, 0.10);
const mel3 = [[9.00, 'A4', 0.45, 0.10, null], [9.48, 'B4', 0.44, 0.10, null], [9.96, 'D5', 0.42, 0.11, null], [10.40, 'E5', 0.38, 0.11, 'D5'],
  [10.80, 'Fs5', 0.78, 0.12, null], [11.60, 'E5', 0.38, 0.11, null], [12.00, 'D5', 0.38, 0.11, 'B4']];
melody(mel3, 'suona', 0.15);
mel3.forEach(([t, n, d]) => ensemble(t, t + d, [hz(n) / 2, hz(n) / 4], 0.12, { att: 0.04, rel: 0.12, cut0: 700, cut1: 3000, bloom: 0.2, voices: 4, pan: 0.3 }));   // 铜管低八度齐奏
C.slice(12, 19).forEach((t, k) => { taiko(t, 0.7); taiko(t + (C[13 + k] - t) / 2, 0.35, 1.2); });
// 第四幕（12.4–15.5）：唢呐上行冲刺，铜管和弦逐个升高，太鼓密集，军鼓滚奏
const run = ['A4', 'B4', 'D5', 'E5', 'Fs5', 'E5', 'Fs5', 'A5', 'B5', 'D6'];
const chords = [['D3', 'A3', 'Fs4'], ['E3', 'B3', 'E4'], ['Fs3', 'A3', 'D4'], ['A3', 'E4', 'A4'], ['D3', 'A3', 'Fs4'], ['B2', 'Fs3', 'D4'], ['D3', 'A3', 'Fs4'], ['E3', 'A3', 'E4'], ['Fs3', 'B3', 'D4'], ['A3', 'D4', 'Fs4']];
C.slice(19, 29).forEach((t, k) => {
  const d = (C[20 + k] || 15.5) - t;
  melody([[t, run[k], d - 0.01, 0.13 + 0.005 * k, null]], 'suona', 0.15);
  ensemble(t, t + d - 0.01, chords[k], 0.16 + 0.01 * k, { att: 0.02, rel: 0.1, cut0: 1200, cut1: 3500, bloom: 0.15, voices: 4 });
  taiko(t, 0.85); zheng(t, run[k], 0.2, 0.4);
});
snareRoll(12.4, 15.48, 0.22); riser(12.4, 15.48, 0.45); sub(12.4, 15.5, 36.7, 0.30);
choir(12.4, 15.5, ['A4', 'D5', 'Fs5'], 0.06, 2.5);
// 15.50：全奏大击——太鼓、braam、镲、超低频下坠
taiko(15.50, 1.2, 0.8); taiko(15.52, 0.8, 0.6); cymbal(15.50, 0.16, 0.9);
ensemble(15.50, 16.2, ['D2', 'A2', 'D3', 'A3', 'D4', 'Fs4'], 0.32, { att: 0.02, rel: 1.4, cut0: 600, cut1: 3500, bloom: 0.3, voices: 6 });
for (let i = Math.round(15.5 * SR); i < Math.round(17 * SR); i++) { const tt = i / SR - 15.5; put(i, Math.sin(2 * Math.PI * (55 * tt - 10 * tt * tt)) * Math.exp(-tt * 1.6) * 0.45, 0, true); }
// 16.70：“南昌”——大锣，D 大和弦全体合奏缓缓铺开，竹笛在最上方
gong(16.66, 0.45); taiko(16.68, 0.7, 0.7);
ensemble(16.7, 19.0, ['D2', 'A2', 'D3', 'Fs3', 'A3', 'D4'], 0.20, { att: 0.9, rel: 0.6, cut0: 500, cut1: 2400, bloom: 1.5, voices: 6 });
choir(16.7, 19.0, ['D4', 'Fs4', 'A4', 'D5'], 0.08, 1.0);
sub(16.7, 19.0, 36.7, 0.22);
melody([[16.75, 'A5', 0.7, 0.14, null], [17.45, 'D6', 1.5, 0.14, null]], 'dizi', 0);
zheng(16.70, 'D3', 0.3, -0.2, 0.999); zheng(16.74, 'A3', 0.25, 0.2, 0.999);

// —— 大厅混响（立声道错开的梳状 + 全通，长尾）——
function hall(x, off) {
  const combs = [1687, 1601, 2053, 2251, 1931, 2399].map(d => ({ d: d + off, b: new Float32Array(d + off), i: 0, f: 0 }));
  const aps = [556, 441, 341].map(d => ({ d: d + (off >> 2), b: new Float32Array(d + (off >> 2)), i: 0 }));
  const out = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    let s = 0; for (const c of combs) { const y = c.b[c.i]; c.f = y * 0.6 + c.f * 0.4; c.b[c.i] = x[n] + c.f * 0.88; c.i = (c.i + 1) % c.d; s += y; }
    s *= 0.12; for (const a of aps) { const y = a.b[a.i], v = s + y * 0.5; a.b[a.i] = v; a.i = (a.i + 1) % a.d; s = y - 0.5 * v; }
    out[n] = s;
  }
  return out;
}
const wl = hall(L, 0), wr = hall(R, 23);
const OL = new Float32Array(N), OR = new Float32Array(N); let peak = 0;
for (let i = 0; i < N; i++) {
  const fo = Math.min(1, (N - i) / (SR * 0.8));
  OL[i] = (L[i] * 0.75 + wl[i] * 0.9 + DL[i]) * fo; OR[i] = (R[i] * 0.75 + wr[i] * 0.9 + DR[i]) * fo;
  peak = Math.max(peak, Math.abs(OL[i]), Math.abs(OR[i]));
}
// 软削波后归一化
const g = 1.2 / peak, buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(Math.tanh(OL[i] * g) * 0.95 * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(Math.tanh(OR[i] * g) * 0.95 * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2] || 'epic.wav', buf);
console.log('ok peak', peak.toFixed(2));
