#!/usr/bin/env node
/**
 * Làm sạch tiếng cho footage, file thu, video mẫu. File gốc chỉ ĐỌC; mỗi lần ra file mới + bao-cao.json.
 *
 *   npm run voice:clean -- --in <file>                       lọc ồn (ffmpeg, không cần mô hình)
 *   npm run voice:clean -- --in <file> --muc nhe|vua|manh    độ lọc, mặc định vua
 *   npm run voice:clean -- --in <video> --ghep-video         thêm bản video giữ nguyên hình, thay tiếng đã lọc
 *   npm run voice:clean -- --in <file> --tach-nhac           tách giọng / nhạc nền (Demucs trong VoiceStudio)
 *   npm run voice:clean -- --kiem                            chỉ kiểm công cụ và mô hình
 *   Thêm: --video-mau (file của người khác, chỉ để phân tích) · --out <thư mục> · --force (ghi đè kết quả cũ)
 *
 * Không tự tải mô hình: thiếu thì dừng, in tên, dung lượng, nguồn.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { suiteRoot } from './lib/env.mjs';

export const MODEL = {
  ten: 'htdemucs', repo: 'adefossez/HTDemucs', files: ['htdemucs.yaml', '955717e8.safetensors'], hubFile: '955717e8-8726e21a.th',
  dungLuong: '84 MB', nguon: 'https://huggingface.co/adefossez/HTDemucs',
};
const MUC = { nhe: 8, vua: 14, manh: 22 };
const RATE = 16000;

/** Mức nền (phần lặng nhất) và mức lời (phần to) theo khung 20 ms, đơn vị dBFS. */
export function levels(pcm, rate = RATE) {
  const step = Math.round(rate / 50), db = [];
  for (let i = 0; i + step <= pcm.length; i += step) {
    let s = 0;
    for (let k = i; k < i + step; k++) s += pcm[k] * pcm[k];
    db.push(10 * Math.log10(s / step + 1e-10));
  }
  if (!db.length) return null;
  db.sort((a, b) => a - b);
  const at = (q) => db[Math.min(db.length - 1, Math.floor(q * db.length))];
  const r = (x) => Math.round(x * 10) / 10;
  return { nenDb: r(at(0.1)), loiDb: r(at(0.9)), chenhDb: r(at(0.9) - at(0.1)) };
}

/** Ngưỡng ồn cho afftdn: theo nền đo được, luôn thấp hơn lời ít nhất 15 dB để không ăn vào giọng. */
export const noiseFloor = (m) => Math.round(Math.max(-80, Math.min(-20, m.nenDb + 8, m.loiDb - 15)));

export function parseArgs(argv) {
  const val = (f) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; };
  const o = { in: val('--in'), out: val('--out'), muc: val('--muc') || 'vua', tach: argv.includes('--tach-nhac'), ghep: argv.includes('--ghep-video'),
    mau: argv.includes('--video-mau'), force: argv.includes('--force'), kiem: argv.includes('--kiem') };
  if (!MUC[o.muc]) throw Error('--muc nhận: nhe, vua, manh.');
  if (!o.kiem && !o.in) throw Error('Thiếu --in <file>.');
  if (o.tach && o.ghep) throw Error('--ghep-video chỉ dùng khi lọc ồn.');
  return o;
}

export const voiceStudioDir = () => process.env.VSS_VOICESTUDIO || path.resolve(suiteRoot, '..', '.tools', 'voicestudio');
const venvPython = (root) => path.join(root, 'runtime', 'venv', ...(process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python']));

/** Nơi có sẵn mô hình: { kieu: 'hf' | 'torch', dir } hoặc null. Chỉ nhìn đĩa, không gọi mạng. */
export function findModel(hfDirs, torchDirs) {
  for (const dir of hfDirs) {
    const snaps = path.join(dir, `models--${MODEL.repo.replace('/', '--')}`, 'snapshots');
    const ok = fs.existsSync(snaps) && fs.readdirSync(snaps).some((s) => MODEL.files.every((f) => fs.existsSync(path.join(snaps, s, f))));
    if (ok) return { kieu: 'hf', dir };
  }
  const dir = torchDirs.find((d) => fs.existsSync(path.join(d, 'hub', 'checkpoints', MODEL.hubFile)));
  return dir ? { kieu: 'torch', dir } : null;
}

function separator() {
  const root = voiceStudioDir(), py = venvPython(root);
  const demucs = fs.existsSync(py) && ['Lib/site-packages', ...['3.10', '3.11', '3.12', '3.13'].map((v) => `lib/python${v}/site-packages`)]
    .some((d) => fs.existsSync(path.join(root, 'runtime', 'venv', d, 'demucs')));
  const cache = path.join(os.homedir(), '.cache');
  const model = findModel([process.env.HF_HUB_CACHE, path.join(root, 'cache'), path.join(root, 'cache', 'hf', 'hub'), path.join(cache, 'huggingface', 'hub')].filter(Boolean),
    [process.env.TORCH_HOME, path.join(root, 'cache', 'torch'), path.join(cache, 'torch')].filter(Boolean));
  return { py, demucs, model };
}

const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 29, windowsHide: true, ...opts });
function ff(args, opts) {
  const r = run('ffmpeg', ['-hide_banner', '-nostdin', '-v', 'error', ...args], opts);
  if (r.status !== 0) throw Error(`ffmpeg lỗi: ${String(r.stderr || r.error?.message || '').trim().slice(-300)}`);
  return r;
}
function measure(file) {
  const b = ff(['-i', file, '-map', '0:a:0', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { encoding: 'buffer' }).stdout;
  const pcm = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length - (b.length % 4))));
  return { giay: Math.round((pcm.length / RATE) * 1000) / 1000, ...levels(pcm) };
}

function main() {
  const o = parseArgs(process.argv.slice(2));
  const sep = o.kiem || o.tach ? separator() : null;
  const missing = `Chưa có mô hình ${MODEL.ten} (${MODEL.dungLuong}) trên máy. Nguồn: ${MODEL.nguon}. Lệnh này không tự tải; hỏi người dùng trước.`;
  if (o.kiem) {
    console.log(`Lọc ồn (ffmpeg): ${run('ffmpeg', ['-version']).status === 0 ? 'sẵn sàng' : 'THIẾU ffmpeg'}`);
    console.log(`Tách nhạc: ${!sep.demucs ? `chưa có VoiceStudio kèm Demucs ở ${voiceStudioDir()}` : sep.model ? 'sẵn sàng' : missing}`);
    return;
  }
  const src = path.resolve(o.in);
  if (!fs.existsSync(src)) throw Error(`Không thấy file: ${src}`);
  if (o.tach && !sep.demucs) throw Error(`Chưa có VoiceStudio kèm Demucs ở ${voiceStudioDir()}. Lọc ồn vẫn dùng được: bỏ --tach-nhac.`);
  if (o.tach && !sep.model) throw Error(missing);

  const name = path.parse(src).name;
  const dir = path.resolve(o.out || path.join(suiteRoot, 'workspace', 'voice-clean', `${name}-${o.tach ? 'tach' : 'loc'}`));
  const videoOut = path.join(dir, `tieng-sach${path.extname(src)}`);
  const outs = o.tach ? [path.join(dir, 'giong.wav'), path.join(dir, 'nhac-nen.wav')] : [path.join(dir, 'tieng-sach.wav'), ...(o.ghep ? [videoOut] : [])];
  const report = path.join(dir, 'bao-cao.json');
  if (outs.includes(src)) throw Error('Kết quả trùng file gốc. Chọn --out khác.');
  const old = [...outs, report].find((f) => fs.existsSync(f));
  if (old && !o.force) throw Error(`Đã có kết quả cũ: ${old}. Chọn --out khác hoặc thêm --force.`);
  fs.mkdirSync(dir, { recursive: true });

  const truoc = measure(src);
  const t = Date.now();
  let congCu;
  if (o.tach) {
    const tmp = fs.mkdtempSync(path.join(dir, '.tam-'));
    try {
      const wav = path.join(tmp, 'vao.wav');
      ff(['-i', src, '-map', '0:a:0', '-ac', '2', '-ar', '44100', wav]);
      const env = { ...process.env, HF_HUB_OFFLINE: '1', PYTHONIOENCODING: 'utf-8', [sep.model.kieu === 'hf' ? 'HF_HUB_CACHE' : 'TORCH_HOME']: sep.model.dir };
      const r = run(sep.py, ['-m', 'demucs.separate', '--two-stems', 'vocals', '-n', MODEL.ten, '-d', 'cpu', '-o', tmp, wav], { env, cwd: tmp });
      if (r.status !== 0) throw Error(`Demucs lỗi: ${String(r.stderr || r.error?.message || '').trim().slice(-400)}`);
      ['vocals.wav', 'no_vocals.wav'].forEach((f, i) => fs.copyFileSync(path.join(tmp, MODEL.ten, 'vao', f), outs[i]));
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    congCu = { ten: 'Demucs (chạy trong môi trường VoiceStudio, CPU)', moHinh: MODEL.ten, giayPhep: 'Mã Demucs: MIT. Trọng số không ghi giấy phép riêng: không mặc định coi là dùng thương mại được', nguon: MODEL.nguon };
  } else {
    ff(['-y', '-i', src, '-map', '0:a:0', '-af', `highpass=f=70,afftdn=nr=${MUC[o.muc]}:nf=${noiseFloor(truoc)}`, '-ar', '48000', '-c:a', 'pcm_s16le', outs[0]]);
    if (o.ghep) ff(['-y', '-i', src, '-i', outs[0], '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', videoOut]);
    congCu = { ten: 'ffmpeg (highpass + afftdn)', moHinh: null, muc: o.muc, giayPhep: 'LGPL/GPL theo bản ffmpeg của máy' };
  }
  const files = Object.fromEntries(outs.map((f) => [path.basename(f), measure(f)]));
  const lech = Math.max(...Object.values(files).map((m) => Math.abs(m.giay - truoc.giay)));
  const ghiChu = [];
  if (lech > 0.05) ghiChu.push(`Thời lượng lệch ${lech.toFixed(3)} giây, kiểm lại trước khi ghép hình.`);
  if (o.mau) ghiChu.push('File của người khác: chỉ dùng để phân tích nhịp, không đưa vào thành phẩm.');
  if (o.tach) ghiChu.push('Không clone giọng tách ra khi người nói chưa đồng ý. Nhạc tách ra vẫn thuộc bản quyền của nhạc gốc.');
  const bc = { goc: src, chiPhanTich: o.mau, congCu, giayMay: Math.round((Date.now() - t) / 100) / 10, truoc, sau: files, lechGiay: lech, ghiChu };
  fs.writeFileSync(report, `${JSON.stringify(bc, null, 2)}\n`, 'utf8');
  console.log(`Xong (${congCu.ten}): ${dir}`);
  console.log(`  Gốc: nền ${truoc.nenDb} dB, lời ${truoc.loiDb} dB, ${truoc.giay} giây`);
  for (const [f, m] of Object.entries(files)) console.log(`  ${f}: nền ${m.nenDb} dB, lời ${m.loiDb} dB, ${m.giay} giây`);
  for (const g of ghiChu) console.log(`  Lưu ý: ${g}`);
}

if (process.argv[1] && path.basename(process.argv[1]) === 'voice-clean.mjs') {
  try { main(); } catch (e) { console.error(`[voice:clean] ${e.message}`); process.exitCode = 1; }
}
