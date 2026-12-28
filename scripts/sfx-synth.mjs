#!/usr/bin/env node
/**
 * Bộ sinh SFX + Nhạc nền dự phòng (thuần Node.js, không cần tải mạng, không bản quyền)
 *
 * Tạo sẵn bộ âm thanh chuẩn để dây chuyền luôn có SFX/Music tự động kể cả khi khách không gửi:
 *   studio-library/sfx/  whoosh.wav, whoosh-soft.wav, pop.wav, click.wav, type.wav, thud.wav,
 *                        ding.wav, tick.wav, riser.wav, swipe.wav, impact.wav, bubble.wav
 *   studio-library/bgm/  bed-lofi-90bpm.wav (vòng lặp 32 giây, êm, để duck dưới giọng đọc)
 *                        bed-chart-pulse-100bpm.wav (giọng thứ, vòng lặp 19,2 s, cho video biểu đồ/tài chính)
 *
 * Cách dùng:
 *   npm run sfx:synth             # chỉ tạo file còn thiếu
 *   npm run sfx:synth -- --force  # tạo lại toàn bộ
 * File do người dùng tự thêm (pixabay/freesound...) cùng tên sẽ KHÔNG bị ghi đè nếu không có --force.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './lib/env.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const suiteRoot = path.resolve(__dirname, '..');
const SR = 48000;
const force = process.argv.includes('--force');

// Bộ sinh số ngẫu nhiên cố định (mỗi lần chạy ra cùng một âm thanh)
let seed = 1337;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const noise = () => rand() * 2 - 1;

function writeWav(file, left, right = left) {
  const n = left.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 4, 40);
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  const g = peak > 0 ? 0.89 / peak : 1; // chuẩn hóa đỉnh ~ -1 dBFS
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, left[i] * g)) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, right[i] * g)) * 32767), 46 + i * 4);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
}

const len = (sec) => Math.round(sec * SR);
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));

// Bộ lọc thông thấp 1 cực có tần số cắt thay đổi theo thời gian
function sweepNoise(sec, fromHz, toHz, attack, release, curve = 1) {
  const n = len(sec);
  const out = new Float32Array(n);
  let y = 0;
  let y2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = Math.pow(i / n, curve);
    const fc = fromHz * Math.pow(toHz / fromHz, p);
    const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
    y += a * (noise() - y);
    y2 += a * (y - y2);
    const e = t < attack ? Math.sin((t / attack) * Math.PI * 0.5) : Math.max(0, 1 - (t - attack) / release);
    out[i] = (y - y2 * 0.6) * e * e;
  }
  return out;
}

function stereoize(mono, widthMs = 6) {
  const d = Math.round((widthMs / 1000) * SR);
  const r = new Float32Array(mono.length);
  for (let i = 0; i < mono.length; i++) r[i] = i >= d ? mono[i - d] : 0;
  return [mono, r];
}

const SFX = {
  // Chuyển cảnh chính
  whoosh: () => stereoize(sweepNoise(0.42, 300, 5200, 0.16, 0.26, 0.7), 9),
  'whoosh-soft': () => stereoize(sweepNoise(0.34, 500, 2600, 0.12, 0.22, 0.8).map((v) => v * 0.6), 7),
  swipe: () => stereoize(sweepNoise(0.2, 2000, 7000, 0.05, 0.15), 4),
  // Thẻ/pill bật ra
  pop: () => {
    const n = len(0.14);
    const o = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 180 + 620 * Math.exp(-t / 0.018);
      ph += (2 * Math.PI * f) / SR;
      o[i] = Math.sin(ph) * env(t, 0.002, 0.035);
    }
    return stereoize(o, 1);
  },
  bubble: () => {
    const n = len(0.18);
    const o = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 420 + 900 * (1 - Math.exp(-t / 0.03));
      ph += (2 * Math.PI * f) / SR;
      o[i] = Math.sin(ph) * env(t, 0.004, 0.05);
    }
    return stereoize(o, 1);
  },
  // Gõ phím terminal / click chuột
  click: () => {
    const n = len(0.03);
    const o = new Float32Array(n);
    let y = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      y += 0.5 * (noise() - y);
      o[i] = (noise() - y) * env(t, 0.0005, 0.004) + Math.sin(2 * Math.PI * 2400 * t) * env(t, 0.0005, 0.003) * 0.4;
    }
    return stereoize(o, 0);
  },
  type: () => {
    const n = len(0.05);
    const o = new Float32Array(n);
    let y = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      y += 0.25 * (noise() - y);
      o[i] = y * env(t, 0.001, 0.008) + Math.sin(2 * Math.PI * 180 * t) * env(t, 0.001, 0.012) * 0.5;
    }
    return stereoize(o, 0);
  },
  tick: () => {
    const n = len(0.08);
    const o = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      o[i] = (Math.sin(2 * Math.PI * 1800 * t) + 0.5 * Math.sin(2 * Math.PI * 3600 * t)) * env(t, 0.001, 0.018);
    }
    return stereoize(o, 1);
  },
  // Đóng dấu / nhấn mạnh
  thud: () => {
    const n = len(0.45);
    const o = new Float32Array(n);
    let ph = 0;
    let y = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 45 + 85 * Math.exp(-t / 0.05);
      ph += (2 * Math.PI * f) / SR;
      y += 0.18 * (noise() - y);
      o[i] = Math.sin(ph) * env(t, 0.002, 0.12) + y * env(t, 0.001, 0.025) * 0.9;
    }
    return stereoize(o, 2);
  },
  impact: () => {
    const n = len(0.9);
    const o = new Float32Array(n);
    let ph = 0;
    let y = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 38 + 70 * Math.exp(-t / 0.08);
      ph += (2 * Math.PI * f) / SR;
      y += 0.08 * (noise() - y);
      o[i] = Math.sin(ph) * env(t, 0.003, 0.28) + y * env(t, 0.002, 0.18) * 1.2;
    }
    return stereoize(o, 5);
  },
  // Tích xanh / kết quả đúng
  ding: () => {
    const n = len(0.9);
    const o = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      o[i] =
        (Math.sin(2 * Math.PI * 1318.5 * t) * 0.7 + Math.sin(2 * Math.PI * 2637 * t) * 0.25 + Math.sin(2 * Math.PI * 3951 * t) * 0.08) *
        env(t, 0.003, 0.22);
    }
    return stereoize(o, 3);
  },
  // Dồn nén trước outro / hé lộ
  riser: () => {
    const n = len(1.2);
    const o = new Float32Array(n);
    let ph = 0;
    const nz = sweepNoise(1.2, 400, 9000, 1.1, 0.1, 1.4);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 220 * Math.pow(4, t / 1.2);
      ph += (2 * Math.PI * f) / SR;
      const e = Math.pow(t / 1.2, 2) * (t > 1.12 ? Math.max(0, 1 - (t - 1.12) / 0.08) : 1);
      o[i] = Math.sin(ph) * e * 0.35 + nz[i] * 0.8;
    }
    return stereoize(o, 8);
  },
};

// Nhạc nền lo-fi êm 90 BPM, vòng lặp 32s (Cmaj7 - Am7 - Fmaj7 - G6), có kick/hat nhẹ
function bedLofi() {
  const bpm = 90;
  const beat = 60 / bpm;
  const bars = 12; // 12 nhịp 4/4 = 32 giây
  const n = len(bars * 4 * beat);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const chords = [
    [48, 55, 59, 64],
    [45, 52, 55, 60],
    [41, 48, 52, 57],
    [43, 50, 52, 59],
  ];
  for (let bar = 0; bar < bars; bar++) {
    const ch = chords[bar % 4];
    const t0 = bar * 4 * beat;
    const dur = 4 * beat;
    ch.forEach((m, vi) => {
      const f = mtof(m + 12);
      for (let i = len(t0); i < Math.min(n, len(t0 + dur + 0.6)); i++) {
        const t = i / SR - t0;
        const a = Math.min(1, t / 0.35) * Math.exp(-t / 3.2) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.6) : 1);
        const vib = 1 + 0.002 * Math.sin(2 * Math.PI * 4.5 * t + vi);
        const s = (Math.sin(2 * Math.PI * f * vib * t) + 0.18 * Math.sin(4 * Math.PI * f * t)) * a * 0.16;
        L[i] += s * (vi % 2 ? 0.7 : 1);
        R[i] += s * (vi % 2 ? 1 : 0.7);
      }
    });
    // Bass
    const bf = mtof(ch[0] - 12);
    for (let b = 0; b < 4; b += 2) {
      const tb = t0 + b * beat;
      for (let i = len(tb); i < Math.min(n, len(tb + beat * 1.8)); i++) {
        const t = i / SR - tb;
        const s = Math.sin(2 * Math.PI * bf * t) * Math.min(1, t / 0.01) * Math.exp(-t / 0.9) * 0.3;
        L[i] += s;
        R[i] += s;
      }
    }
    // Kick nhẹ phách 1,3 + hat phách lẻ
    for (let b = 0; b < 4; b++) {
      const tb = t0 + b * beat;
      if (b % 2 === 0) {
        let ph = 0;
        for (let i = len(tb); i < Math.min(n, len(tb + 0.25)); i++) {
          const t = i / SR - tb;
          ph += (2 * Math.PI * (50 + 70 * Math.exp(-t / 0.03))) / SR;
          const s = Math.sin(ph) * Math.exp(-t / 0.08) * 0.32;
          L[i] += s;
          R[i] += s;
        }
      }
      for (const off of [0.5, 0.75]) {
        const th = tb + off * beat;
        let y = 0;
        for (let i = len(th); i < Math.min(n, len(th + 0.05)); i++) {
          const t = i / SR - th;
          y += 0.6 * (noise() - y);
          const s = (noise() - y) * Math.exp(-t / 0.012) * 0.05;
          L[i] += s * 0.8;
          R[i] += s;
        }
      }
    }
  }
  // Fade nối vòng lặp mượt
  const fade = len(0.05);
  for (let i = 0; i < fade; i++) {
    const g = i / fade;
    L[i] *= g;
    R[i] *= g;
    L[n - 1 - i] *= g;
    R[n - 1 - i] *= g;
  }
  return [L, R];
}

// Nhạc nền "chart pulse" 100 BPM, giọng thứ (Am - F - C - G), pad mềm + nhịp đếm nhẹ: hợp video tài chính.
// Vòng lặp 19,2 s (8 nhịp). Không trống mạnh để không giành chỗ với giọng đọc.
function bedChartPulse() {
  const bpm = 100, beat = 60 / bpm, bars = 8;
  const n = len(bars * 4 * beat);
  const L = new Float32Array(n), R = new Float32Array(n);
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 52, 55, 60], [55, 59, 62, 67]];
  for (let bar = 0; bar < bars; bar++) {
    const ch = chords[Math.floor(bar / 2) % 4];
    const t0 = bar * 4 * beat, dur = 4 * beat;
    // pad: hai sóng sin lệch nhẹ, mở/đóng chậm
    ch.forEach((m, vi) => {
      const f = mtof(m);
      for (let i = len(t0); i < Math.min(n, len(t0 + dur + 0.4)); i++) {
        const t = i / SR - t0;
        const a = Math.min(1, t / 0.6) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.4) : 1) * 0.06;
        const s = (Math.sin(2 * Math.PI * f * t) + 0.6 * Math.sin(2 * Math.PI * f * 1.003 * t + vi)) * a;
        L[i] += s * (vi % 2 ? 0.75 : 1); R[i] += s * (vi % 2 ? 1 : 0.75);
      }
    });
    // pluck đếm nhịp nửa phách: nốt của hợp âm, tắt nhanh
    for (let k = 0; k < 8; k++) {
      const tp = t0 + k * beat * 0.5; const f = mtof(ch[[0, 2, 1, 3, 2, 1, 3, 2][k]] + 12);
      for (let i = len(tp); i < Math.min(n, len(tp + 0.35)); i++) {
        const t = i / SR - tp;
        const s = Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.09) * Math.min(1, t / 0.004) * (k % 2 ? 0.035 : 0.05);
        L[i] += s * (k % 2 ? 1 : 0.6); R[i] += s * (k % 2 ? 0.6 : 1);
      }
    }
    // bass xung phách 1 và 3 + hat rất nhẹ
    const bf = mtof(ch[0] - 24);
    for (let b = 0; b < 4; b++) {
      const tb = t0 + b * beat;
      if (b % 2 === 0) for (let i = len(tb); i < Math.min(n, len(tb + beat * 1.6)); i++) { const t = i / SR - tb; const s = Math.sin(2 * Math.PI * bf * t) * Math.min(1, t / 0.02) * Math.exp(-t / 0.7) * 0.22; L[i] += s; R[i] += s; }
      const th = tb + 0.5 * beat; let y = 0;
      for (let i = len(th); i < Math.min(n, len(th + 0.04)); i++) { const t = i / SR - th; y += 0.6 * (noise() - y); const s = (noise() - y) * Math.exp(-t / 0.01) * 0.03; L[i] += s * 0.8; R[i] += s; }
    }
  }
  const fade = len(0.05);
  for (let i = 0; i < fade; i++) { const g = i / fade; L[i] *= g; R[i] *= g; L[n - 1 - i] *= g; R[n - 1 - i] *= g; }
  return [L, R];
}

const sfxDir = path.join(suiteRoot, 'studio-library', 'sfx');
const bgmDir = path.join(suiteRoot, 'studio-library', 'bgm');
let made = 0;
for (const [name, fn] of Object.entries(SFX)) {
  const file = path.join(sfxDir, `${name}.wav`);
  if (fs.existsSync(file) && !force) continue;
  const [l, r] = fn();
  writeWav(file, l, r);
  made++;
}
const bedFile = path.join(bgmDir, 'bed-lofi-90bpm.wav');
if (!fs.existsSync(bedFile) || force) {
  const [l, r] = bedLofi();
  writeWav(bedFile, l, r);
  made++;
}
const bed2 = path.join(bgmDir, 'bed-chart-pulse-100bpm.wav');
if (!fs.existsSync(bed2) || force) {
  const [l, r] = bedChartPulse();
  writeWav(bed2, l, r);
  made++;
}
console.log(`[sfx:synth] Đã tạo ${made} file âm thanh vào studio-library/sfx + studio-library/bgm (bỏ qua file đã có).`);
