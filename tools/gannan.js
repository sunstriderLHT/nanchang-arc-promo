// 原创“赣南风”主题配乐：D 宫五声（D E F# A B），山歌式长腔与下滑拖腔，不引用任何现成曲调。
// 第一幕 竹笛散板长腔 + 古筝；第二幕 古筝分解 + 梆子；第三幕 大鼓进入、唢呐接旋律；
// 第四幕 唢呐上行冲刺 + 鼓滚奏 + 镲；15.5 秒重击后静默；16.7 秒大锣 + 竹笛尾音。
// 用法: node gannan.js <out.wav>
const fs = require('fs');
const SR = 48000, DUR = 19.0, N = Math.round(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);
const ends = [1.20, 1.85, 3.15, 3.90, 4.90, 5.45, 6.00, 6.95, 7.45, 8.25, 8.65, 9.00, 9.50, 9.95, 10.40, 10.80, 11.60, 12.00, 12.40,
  12.75, 13.10, 13.45, 13.95, 14.25, 14.55, 14.80, 15.05, 15.28, 15.50];
const C = [0, ...ends.map(t => Math.round(t * 25) / 25)];      // 画面切点（整帧）
const NOTE = { D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440, B4: 493.88, D5: 587.33, E5: 659.26, Fs5: 739.99, A5: 880, B5: 987.77, D6: 1174.66, A3: 220, D3: 146.83, B3: 246.94, Fs3: 185, E3: 164.81 };
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const put = (i, v, pan = 0) => { if (i < 0 || i >= N) return; L[i] += v * Math.sqrt((1 - pan) / 2) * 1.414; R[i] += v * Math.sqrt((1 + pan) / 2) * 1.414; };

// —— 乐器 ——
// 旋律线：[[起始秒, 音名, 时长, 力度, 下滑到的音名?]]，音与音之间做滑音（山歌拖腔）
function melody(notes, voice, pan) {
  let ph = 0, lp = 0;
  notes.forEach(([t0, n, d, amp, slideTo], k) => {
    const f0 = NOTE[n], f1 = slideTo ? NOTE[slideTo] : f0;
    const prevF = k > 0 ? NOTE[notes[k - 1][4] || notes[k - 1][1]] : f0;
    const s0 = Math.round(t0 * SR), len = Math.round(d * SR);
    for (let i = 0; i < len + SR * 0.12; i++) {
      const tt = i / SR, x = Math.min(1, tt / d);
      // 起音时从上一个音滑进来（60ms），结尾若有拖腔则在后 35% 下滑
      let f = tt < 0.06 ? prevF + (f0 - prevF) * (tt / 0.06) : f0;
      if (slideTo && x > 0.65) f = f0 + (f1 - f0) * Math.pow((x - 0.65) / 0.35, 1.5);
      const vibD = voice === 'dizi' ? 0.012 : 0.02, vib = 1 + vibD * Math.min(1, Math.max(0, tt - 0.2) / 0.3) * Math.sin(2 * Math.PI * (voice === 'dizi' ? 5.2 : 6.5) * tt);
      ph += 2 * Math.PI * f * vib / SR;
      const att = Math.min(1, tt / (voice === 'dizi' ? 0.05 : 0.025)), rel = tt > d ? Math.max(0, 1 - (tt - d) / 0.12) : 1;
      let v;
      if (voice === 'dizi') {
        v = Math.sin(ph) + 0.22 * Math.sin(2 * ph) + 0.08 * Math.sin(3 * ph);
        lp += 0.15 * (rnd() - lp); v += lp * 0.06;                       // 气声
      } else {                                                           // 唢呐：亮而鼻音重
        v = 0; for (let h = 1; h <= 12; h++) { const fh = f * h, form = Math.exp(-Math.pow((fh - 1400) / 900, 2)) * 1.6 + 1 / h; v += Math.sin(h * ph) * form / h * 1.6; }
        v = Math.tanh(v * 1.2) * 0.8;
      }
      put(s0 + i, v * amp * att * rel, pan);
    }
  });
}
// 古筝：Karplus-Strong 拨弦
function zheng(t, n, amp, pan = 0, decay = 0.997) {
  const f = NOTE[n] || n, p = Math.max(2, Math.round(SR / f)), line = new Float32Array(p);
  for (let i = 0; i < p; i++) line[i] = rnd();
  let j = 0, prev = 0; const s0 = Math.round(t * SR);
  for (let i = 0; i < SR * 2.2; i++) { const v = line[j], nv = decay * 0.5 * (v + prev); prev = v; line[j] = nv; j = (j + 1) % p; put(s0 + i, v * amp * Math.min(1, i / 30), pan); }
}
function gliss(t, notes, amp, step = 0.035) { notes.forEach((n, k) => zheng(t + k * step, n, amp * (0.6 + 0.4 * k / notes.length), -0.4 + 0.8 * k / notes.length)); }
// 大鼓
function drum(t, amp) { const s0 = Math.round(t * SR); let lp = 0; for (let i = 0; i < SR * 0.5; i++) { const tt = i / SR; lp += 0.05 * (rnd() - lp); const v = (Math.sin(2 * Math.PI * (60 * tt + 70 * (1 - Math.exp(-tt * 25)) / 25)) * Math.exp(-tt * 7) + lp * Math.exp(-tt * 30) * 2) * amp; put(s0 + i, v, 0); } }
// 梆子（木鱼声）
function bangzi(t, amp, pan = 0.3) { const s0 = Math.round(t * SR); for (let i = 0; i < SR * 0.08; i++) { const tt = i / SR; put(s0 + i, (Math.sin(2 * Math.PI * 1150 * tt) + 0.5 * Math.sin(2 * Math.PI * 2650 * tt)) * Math.exp(-tt * 60) * amp, pan); } }
// 镲：高频噪声
function cymbal(t, amp, dec = 3) { const s0 = Math.round(t * SR); let a = 0, b = 0; for (let i = 0; i < SR * 2; i++) { const tt = i / SR, x = rnd(); a += 0.6 * (x - a); b = x - a; put(s0 + i, b * Math.exp(-tt * dec) * amp, (i % 2) ? 0.3 : -0.3); } }
// 大锣：非谐泛音，音高微降
function gong(t, amp) { const s0 = Math.round(t * SR); const parts = [[1, 1], [1.48, 0.6], [2.13, 0.45], [2.89, 0.3], [4.1, 0.2]]; for (let i = 0; i < N - s0; i++) { const tt = i / SR, bend = 1 - 0.04 * (1 - Math.exp(-tt * 2)); let v = 0; for (const [m, a] of parts) v += a * Math.sin(2 * Math.PI * 98 * m * bend * tt) * Math.exp(-tt * (0.6 + m * 0.25)); put(s0 + i, v * amp * Math.min(1, i / 400), 0); } }
// 弦乐铺底
function strings(t0, t1, ns, amp) { for (let i = Math.round(t0 * SR); i < Math.min(N, Math.round(t1 * SR)); i++) { const tt = i / SR, a = Math.min(1, (tt - t0) / 1.0, (t1 - tt) / 0.4); let v = 0; ns.forEach((n, k) => { const f = NOTE[n]; for (const dt of [-0.004, 0.004]) { const ph = 2 * Math.PI * f * (1 + dt) * tt + k; v += (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.2 * Math.sin(3 * ph)) * 0.5; } }); put(i, v * amp * a / ns.length, Math.sin(tt) * 0.2); } }
// 鼓滚奏 + 上升噪声
function roll(t0, t1, amp) { let t = t0; while (t < t1) { const x = (t - t0) / (t1 - t0); drum(t, amp * (0.25 + 0.75 * x * x)); t += 0.16 - 0.11 * x; } }

// —— 编排（全部原创）——
// 第一幕：竹笛散板，山歌式高起长腔，下滑落到主音
melody([
  [0.00, 'A5', 1.10, 0.20, null],
  [1.20, 'B5', 0.30, 0.20, null],
  [1.50, 'A5', 0.35, 0.19, 'Fs5'],
  [1.84, 'E5', 1.25, 0.18, null],
  [3.16, 'Fs5', 0.25, 0.17, null],
  [3.40, 'E5', 0.50, 0.17, 'D5'],
], 'dizi', -0.15);
[0, 1.2, 1.84, 3.16].forEach((t, k) => zheng(t, ['D4', 'A3', 'B3', 'Fs3'][k], 0.35, 0.3));
strings(0.2, 9.1, ['D3', 'A3', 'Fs4'], 0.05);
// 第二幕：古筝分解和弦按切点推进，梆子点切点，竹笛第二句
const arp2 = [['D4', 'Fs4', 'A4'], ['E4', 'A4', 'B4'], ['D4', 'Fs4', 'B4'], ['E4', 'A4', 'D5'], ['Fs4', 'A4', 'E5'], ['D4', 'A4', 'D5'], ['E4', 'B4', 'E5'], ['A3', 'E4', 'A4']];
C.slice(4, 12).forEach((t, k) => { arp2[k].forEach((n, j) => zheng(t + j * 0.07, n, 0.28, -0.3 + j * 0.3)); bangzi(t, 0.22); });
melody([
  [3.92, 'D5', 0.95, 0.16, null],
  [4.92, 'E5', 0.45, 0.16, null],
  [5.44, 'Fs5', 0.50, 0.17, null],
  [6.00, 'A5', 0.90, 0.18, 'Fs5'],
  [6.96, 'E5', 0.45, 0.16, null],
  [7.44, 'Fs5', 0.75, 0.17, 'E5'],
  [8.24, 'D5', 0.70, 0.16, null],
], 'dizi', -0.15);
// 第三幕：大鼓进入，唢呐接旋律
strings(9.0, 15.5, ['D3', 'A3', 'D4', 'Fs4'], 0.07);
C.slice(12, 19).forEach((t, k) => { drum(t, 0.55); bangzi(t + 0.0, 0.18, -0.3); if (k % 2) bangzi(t + (C[13 + k] - t) / 2, 0.12, 0.3); });
melody([
  [9.00, 'A4', 0.45, 0.10, null],
  [9.48, 'B4', 0.44, 0.10, null],
  [9.96, 'D5', 0.42, 0.11, null],
  [10.40, 'E5', 0.38, 0.11, 'D5'],
  [10.80, 'Fs5', 0.78, 0.12, null],
  [11.60, 'E5', 0.38, 0.11, null],
  [12.00, 'D5', 0.38, 0.11, 'B4'],
], 'suona', 0.1);
// 第四幕：唢呐上行冲刺，每个切点一个音，鼓滚奏推到 15.5
const run = ['A4', 'B4', 'D5', 'E5', 'Fs5', 'E5', 'Fs5', 'A5', 'B5', 'D6'];
melody(C.slice(19, 29).map((t, k) => [t, run[k], (C[20 + k] || 15.5) - t - 0.01, 0.12 + 0.004 * k, null]), 'suona', 0.1);
C.slice(19, 29).forEach((t, k) => { zheng(t, run[k], 0.25, 0.4); drum(t, 0.6); });
roll(12.4, 15.48, 0.4);
cymbal(13.95, 0.06, 4);
// 15.50：全奏重击，然后静默
drum(15.50, 1.0); cymbal(15.50, 0.12, 1.8); gliss(15.50, ['D4', 'E4', 'Fs4', 'A4', 'B4', 'D5'], 0.25, 0.02);
// 16.70：“南昌”——大锣 + 竹笛尾音 + 古筝泛音
gong(16.66, 0.35);
melody([[16.72, 'D5', 2.0, 0.13, null]], 'dizi', 0);
zheng(16.70, 'D4', 0.3, -0.2, 0.999); zheng(16.74, 'A4', 0.22, 0.2, 0.999);
strings(16.7, 19.0, ['D3', 'A3', 'D4'], 0.05);

// —— 混响 ——
function reverb(x, mix) { const combs = [1557, 1617, 1491, 1422, 1277].map(d => ({ d, b: new Float32Array(d), i: 0, f: 0 })); const out = new Float32Array(N); for (let n = 0; n < N; n++) { let s = 0; for (const c of combs) { const y = c.b[c.i]; c.f = y * 0.7 + c.f * 0.3; c.b[c.i] = x[n] + c.f * 0.84; c.i = (c.i + 1) % c.d; s += y; } out[n] = x[n] * (1 - mix) + s * 0.2 * mix; } return out; }
const LL = reverb(L, 0.3), RR = reverb(R, 0.3);
let peak = 0; for (let i = 0; i < N; i++) { const fo = Math.min(1, (N - i) / (SR * 0.6)); LL[i] *= fo; RR[i] *= fo; peak = Math.max(peak, Math.abs(LL[i]), Math.abs(RR[i])); }
const g = 0.89 / peak, buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, LL[i] * g)) * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, RR[i] * g)) * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2] || 'gannan.wav', buf);
console.log('ok peak', peak.toFixed(2));
