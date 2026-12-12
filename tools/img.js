// 图像读写与月亮检测的共用函数（依赖本机 ffmpeg / ffprobe）
const { execFileSync, spawn } = require('child_process');

function probe(file) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]).toString().trim();
  const [w, h] = out.split(',').map(Number);
  return { w, h };
}

// 读成 RGB24 原始像素
function load(file) {
  const { w, h } = probe(file);
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: w * h * 3 + 1024 });
  return { w, h, d: buf };
}

function savePNG(img, file) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${img.w}x${img.h}`, '-i', '-', file], { input: img.d });
}

// 最小二乘拟合圆（Kasa 法）
function fitCircle(pts) {
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0;
  const n = pts.length;
  for (const [x, y] of pts) {
    const z = x * x + y * y;
    sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sxz += x * z; syz += y * z; sz += z;
  }
  // 解 [sxx sxy sx; sxy syy sy; sx sy n] [a b c]^T = [sxz syz sz]
  const M = [[sxx, sxy, sx, sxz], [sxy, syy, sy, syz], [sx, sy, n, sz]];
  for (let i = 0; i < 3; i++) {
    let p = i; for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = 0; r < 3; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c < 4; c++) M[r][c] -= f * M[i][c]; }
  }
  const a = M[0][3] / M[0][0], b = M[1][3] / M[1][1], c = M[2][3] / M[2][2];
  const cx = a / 2, cy = b / 2, r = Math.sqrt(c + cx * cx + cy * cy);
  return { cx, cy, r };
}

const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

// 月亮像素：亮、暖色（R≥G≥B），排除饱和的彩色灯光
function isMoon(d, i) {
  const r = d[i], g = d[i + 1], b = d[i + 2];
  const L = 0.299 * r + 0.587 * g + 0.114 * b;
  return L > 115 && r >= g - 8 && g >= b - 5 && (r - b) < 110 && (Math.max(r, g, b) - Math.min(r, g, b)) < 120;
}

// 在区域内沿每一列从上往下找第一个月亮像素，再用左右两侧沿行找边缘，拟合圆
function detectMoon(img, box) {
  const { w, d } = img;
  const pts = [];
  for (let x = box.x0; x <= box.x1; x++) {
    for (let y = box.y0; y <= box.y1; y++) {
      const i = (y * w + x) * 3;
      if (isMoon(d, i)) {
        // 要求下面连续几行也是月亮，避免噪点
        let ok = true;
        for (let k = 1; k <= 4; k++) if (!isMoon(d, ((y + k) * w + x) * 3)) { ok = false; break; }
        if (ok) { pts.push([x, y]); }
        break;
      }
    }
  }
  return pts;
}

module.exports = { probe, load, savePNG, fitCircle, isMoon, lum, detectMoon, spawn };
