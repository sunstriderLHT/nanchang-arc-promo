// 片尾收尾音（原创）：在“南昌”出现时（默认 17.0 秒）进入的降 E 大调开放和弦长音
// 低音拨弦 + 钢琴式击弦 + 缓慢展开的弦乐垫 + 高音钟声泛音 + 长混响，自然衰减到片尾
// 用法: node sting.js <out.wav> [起始秒=17.0] [总长秒=19.0]
const fs = require('fs');
const SR = 48000, T0 = +(process.argv[3] || 17.0), DUR = +(process.argv[4] || 19.0), N = Math.round(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);
const put = (i, v, pan = 0) => { if (i < 0 || i >= N) return; L[i] += v * Math.cos((pan + 1) * Math.PI / 4); R[i] += v * Math.sin((pan + 1) * Math.PI / 4); };
const s0 = Math.round(T0 * SR);
const Eb = { Eb2: 77.78, Bb2: 116.54, Eb3: 155.56, G3: 196.0, Bb3: 233.08, Eb4: 311.13, G4: 392.0, Bb4: 466.16, Eb5: 622.25 };

// 钢琴式击弦：多泛音、高泛音衰减快，轻微失谐
function piano(f, amp, pan, delay = 0) {
  const d = Math.round(delay * SR);
  for (let i = 0; i < N - s0 - d; i++) {
    const t = i / SR; let v = 0;
    for (let h = 1; h <= 8; h++) { const fh = f * h * Math.sqrt(1 + 0.0004 * h * h); v += Math.sin(2 * Math.PI * fh * t) * Math.exp(-t * (0.9 + h * 0.6)) / (h * h * 0.6 + 0.4); }
    put(s0 + d + i, v * amp * Math.min(1, i / 60), pan);
  }
}
// 弦乐垫：多支失谐锯齿波 + 低通，0.6 秒缓起，长尾
function pad(f, amp, pan) {
  const vo = 4; for (let k = 0; k < vo; k++) {
    let ph = k * 0.23, lp = 0, lp2 = 0; const df = 1 + 0.004 * (k - 1.5);
    for (let i = 0; i < N - s0; i++) {
      const t = i / SR; ph += f * df / SR; ph -= Math.floor(ph);
      const c = 1 - Math.exp(-2 * Math.PI * 1400 / SR); lp += c * (2 * ph - 1 - lp); lp2 += c * (lp - lp2);
      const e = Math.min(1, t / 0.6) * Math.exp(-Math.max(0, t - 0.6) * 0.45);
      put(s0 + i, lp2 * e * amp / vo, pan * (k / 1.5 - 1));
    }
  }
}
// 钟声：非谐泛音，亮而短的起音，长尾
function bell(f, amp, pan, delay = 0) {
  const d = Math.round(delay * SR), parts = [[1, 1], [2.0, 0.5], [2.76, 0.35], [4.07, 0.2], [5.4, 0.1]];
  for (let i = 0; i < N - s0 - d; i++) { const t = i / SR; let v = 0; for (const [m, a] of parts) v += a * Math.sin(2 * Math.PI * f * m * t) * Math.exp(-t * (0.7 + m * 0.5)); put(s0 + d + i, v * amp * Math.min(1, i / 40), pan); }
}

piano(Eb.Eb2, 0.30, 0); piano(Eb.Bb2, 0.20, -0.2, 0.012); piano(Eb.Eb3, 0.18, 0.2, 0.02); piano(Eb.G3, 0.10, -0.3, 0.03); piano(Eb.Bb3, 0.12, 0.3, 0.04);
pad(Eb.Eb3, 0.10, 0.6); pad(Eb.Bb3, 0.08, 0.6); pad(Eb.Eb4, 0.06, 0.6); pad(Eb.G4, 0.035, 0.6);
bell(Eb.Eb5, 0.10, 0.25, 0.0); bell(Eb.Bb4, 0.06, -0.25, 0.08);
// 低频托底
for (let i = 0; i < N - s0; i++) { const t = i / SR; put(s0 + i, Math.sin(2 * Math.PI * 38.89 * t) * Math.min(1, t / 0.05) * Math.exp(-t * 1.2) * 0.25, 0); }

// 长混响
function hall(x, off) {
  const cb = [1687, 1601, 2053, 2251, 1931, 2399].map(d => ({ d: d + off, b: new Float32Array(d + off), i: 0, f: 0 }));
  const ap = [556, 441, 341].map(d => ({ d, b: new Float32Array(d), i: 0 })); const o = new Float32Array(N);
  for (let n = 0; n < N; n++) { let s = 0; for (const c of cb) { const y = c.b[c.i]; c.f = y * 0.55 + c.f * 0.45; c.b[c.i] = x[n] + c.f * 0.9; c.i = (c.i + 1) % c.d; s += y; } s *= 0.1; for (const a of ap) { const y = a.b[a.i], v = s + y * 0.5; a.b[a.i] = v; a.i = (a.i + 1) % a.d; s = y - 0.5 * v; } o[n] = s; }
  return o;
}
const wl = hall(L, 0), wr = hall(R, 31); let pk = 0;
const OL = new Float32Array(N), OR = new Float32Array(N);
for (let i = 0; i < N; i++) { const fo = Math.min(1, (N - i) / (SR * 0.3)); OL[i] = (L[i] * 0.8 + wl[i]) * fo; OR[i] = (R[i] * 0.8 + wr[i]) * fo; pk = Math.max(pk, Math.abs(OL[i]), Math.abs(OR[i])); }
const g = 0.7 / pk, buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(OL[i] * g * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(OR[i] * g * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2] || 'sting.wav', buf);
console.log('ok', T0, DUR);
