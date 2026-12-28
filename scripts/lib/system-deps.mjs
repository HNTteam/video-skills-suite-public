/**
 * Tự cài phụ thuộc hệ thống cho video-skills-suite (gọi từ install.mjs).
 *
 *   ffmpeg/ffprobe : có sẵn → dùng; thiếu → winget Gyan.FFmpeg / brew / apt; vẫn thiếu → ffmpeg-static + ffprobe-static (npm)
 *   Python >= 3.10 : có sẵn → dùng; thiếu → winget Python.Python.3.12 / brew python@3.12 / apt python3 python3-pip
 *   pip            : python -m pip install -r requirements.txt (faster-whisper, vieneu) [+ rea-video nếu --with-rea-video]
 *
 * Nguyên tắc: idempotent (chạy lại không cài trùng), KHÔNG BAO GIỜ làm hỏng cả bộ cài vì 1 gói tùy chọn — chỉ cảnh báo.
 * Kết quả trả về { binPaths, pythonBin, report[] } để install.mjs ghi vào workspace.local.json.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { spawnCmd } from './run-cmd.mjs';

const isWin = process.platform === 'win32';
const isMac = process.platform === 'darwin';

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, { encoding: 'utf8', ...opts });
  return { ok: res.status === 0, status: res.status, out: `${res.stdout || ''}${res.stderr || ''}`.trim(), error: res.error };
}

function runVisible(cmd, args) {
  const res = spawnCmd(cmd, args, { stdio: 'inherit' });
  return res.status === 0;
}

function has(cmd, args = ['-version']) {
  return run(cmd, args).ok;
}

function firstExisting(paths) {
  return paths.find((p) => p && fs.existsSync(p)) || null;
}

function wingetLinksDir() {
  return isWin && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links') : null;
}

/** Tìm ffmpeg.exe mà winget vừa cài (PATH của tiến trình hiện tại chưa được nạp lại). */
function findWingetFfmpegDir() {
  const links = wingetLinksDir();
  if (links && fs.existsSync(path.join(links, 'ffmpeg.exe'))) return links;
  const pkgRoot = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Packages') : null;
  if (!pkgRoot || !fs.existsSync(pkgRoot)) return null;
  for (const pkg of fs.readdirSync(pkgRoot).filter((d) => /^Gyan\.FFmpeg/i.test(d))) {
    const base = path.join(pkgRoot, pkg);
    for (const sub of fs.readdirSync(base)) {
      const bin = path.join(base, sub, 'bin');
      if (fs.existsSync(path.join(bin, 'ffmpeg.exe'))) return bin;
    }
  }
  return null;
}

function pkgManagerInstall({ winget, brew, apt }, yes) {
  if (isWin && winget && has('winget', ['--version'])) {
    const args = ['install', '-e', '--id', winget, '--source', 'winget'];
    if (yes) args.push('--accept-package-agreements', '--accept-source-agreements', '--silent');
    return runVisible('winget', args);
  }
  if (isMac && brew && has('brew', ['--version'])) return runVisible('brew', ['install', ...brew]);
  if (!isWin && !isMac && apt && has('apt-get', ['--version'])) {
    const sudo = process.getuid && process.getuid() === 0 ? [] : ['sudo'];
    const cmd = sudo.length ? 'sudo' : 'apt-get';
    const pre = sudo.length ? ['apt-get'] : [];
    runVisible(cmd, [...pre, 'update']);
    return runVisible(cmd, [...pre, 'install', ...(yes ? ['-y'] : []), ...apt]);
  }
  return false;
}

// ---------------------------------------------------------------------------
// FFmpeg
// ---------------------------------------------------------------------------
function ensureFfmpeg({ suiteRoot, yes, report, binPaths }) {
  if (has('ffmpeg') && has('ffprobe')) {
    report.push(['OK  ', 'ffmpeg/ffprobe', 'đã có trên PATH']);
    return;
  }
  // Có thể đã cài bằng winget nhưng PATH chưa nạp lại
  const wDir = isWin ? findWingetFfmpegDir() : null;
  if (wDir) {
    binPaths.push(wDir);
    report.push(['OK  ', 'ffmpeg/ffprobe', `tìm thấy bản winget: ${wDir}`]);
    return;
  }
  console.log('  -> Chưa có ffmpeg — đang cài bằng trình quản lý gói của hệ điều hành...');
  pkgManagerInstall({ winget: 'Gyan.FFmpeg', brew: ['ffmpeg'], apt: ['ffmpeg'] }, yes);
  if (has('ffmpeg') && has('ffprobe')) {
    report.push(['OK  ', 'ffmpeg/ffprobe', 'vừa cài xong']);
    return;
  }
  const wDir2 = isWin ? findWingetFfmpegDir() : null;
  if (wDir2) {
    binPaths.push(wDir2);
    report.push(['OK  ', 'ffmpeg/ffprobe', `vừa cài bằng winget: ${wDir2} (mở lại terminal để PATH nhận)`]);
    return;
  }
  // Dự phòng: ffmpeg-static + ffprobe-static trong node_modules của suite
  console.log('  -> Không cài được qua winget/brew/apt — dùng dự phòng ffmpeg-static/ffprobe-static (npm)...');
  const npmOk = runVisible('npm', ['--prefix', suiteRoot, 'install', '--no-save', '--no-audit', '--no-fund', 'ffmpeg-static', 'ffprobe-static']);
  const ffDir = path.join(suiteRoot, 'node_modules', 'ffmpeg-static');
  const ffBin = firstExisting([path.join(ffDir, isWin ? 'ffmpeg.exe' : 'ffmpeg')]);
  const probeRoot = path.join(suiteRoot, 'node_modules', 'ffprobe-static', 'bin', process.platform, process.arch);
  const fpBin = firstExisting([path.join(probeRoot, isWin ? 'ffprobe.exe' : 'ffprobe')]);
  if (npmOk && ffBin && fpBin) {
    binPaths.push(path.dirname(ffBin), path.dirname(fpBin));
    report.push(['OK  ', 'ffmpeg/ffprobe', 'dùng bản dự phòng ffmpeg-static/ffprobe-static (node_modules)']);
  } else {
    report.push(['WARN', 'ffmpeg/ffprobe', 'chưa cài được — cài tay: https://ffmpeg.org/download.html rồi chạy lại install']);
  }
}

// ---------------------------------------------------------------------------
// Python
// ---------------------------------------------------------------------------
function pyVersion(bin) {
  const r = run(bin, ['-c', 'import sys;print("%d.%d"%sys.version_info[:2])']);
  if (!r.ok) return null;
  const m = r.out.match(/(\d+)\.(\d+)/);
  return m ? { major: Number(m[1]), minor: Number(m[2]), text: m[0] } : null;
}

function findPython() {
  const cands = isWin ? ['python', 'py', 'python3'] : ['python3', 'python'];
  if (isWin && process.env.LOCALAPPDATA) {
    const base = path.join(process.env.LOCALAPPDATA, 'Programs', 'Python');
    if (fs.existsSync(base)) {
      for (const d of fs.readdirSync(base).sort().reverse()) cands.push(path.join(base, d, 'python.exe'));
    }
  }
  for (const c of cands) {
    const v = pyVersion(c);
    if (v && (v.major > 3 || (v.major === 3 && v.minor >= 10))) return { bin: c, v };
  }
  return null;
}

function ensurePython({ suiteRoot, yes, report, withReaVideo }) {
  let py = findPython();
  if (!py) {
    console.log('  -> Chưa có Python >= 3.10 — đang cài Python 3.12...');
    pkgManagerInstall({ winget: 'Python.Python.3.12', brew: ['python@3.12'], apt: ['python3', 'python3-pip', 'python3-venv'] }, yes);
    py = findPython();
  }
  if (!py) {
    report.push(['WARN', 'python', 'chưa có Python >= 3.10 — cài tay https://www.python.org/downloads/ rồi chạy lại install (pipe:align sẽ ước lượng nhịp)']);
    return null;
  }
  report.push(['OK  ', 'python', `${py.bin} (${py.v.text})`]);

  const req = path.join(suiteRoot, 'requirements.txt');
  const mods = [['faster_whisper', 'faster-whisper'], ['vieneu', 'vieneu']];
  const missing = mods.filter(([m]) => !run(py.bin, ['-c', `import ${m}`]).ok);
  if (missing.length === 0) {
    report.push(['OK  ', 'pip', 'faster-whisper + vieneu đã có']);
  } else if (fs.existsSync(req)) {
    console.log(`  -> pip install -r requirements.txt (thiếu: ${missing.map((x) => x[1]).join(', ')})...`);
    runVisible(py.bin, ['-m', 'pip', 'install', '--disable-pip-version-check', '-r', req]);
    for (const [m, label] of mods) {
      const ok = run(py.bin, ['-c', `import ${m}`]).ok;
      report.push([ok ? 'OK  ' : 'WARN', label, ok ? 'đã cài' : `pip install ${label} lỗi — xem log phía trên (gói tùy chọn, không chặn cài đặt)`]);
    }
  }
  if (withReaVideo) {
    if (spawnCmd('rea-video', ['--help'], { encoding: 'utf8' }).status === 0) {
      report.push(['OK  ', 'rea-video', 'đã có']);
    } else {
      runVisible(py.bin, ['-m', 'pip', 'install', '--disable-pip-version-check', 'git+https://github.com/JuneYaooo/rea-video.git']);
      report.push(['INFO', 'rea-video', 'đã thử pip install từ GitHub (tùy chọn)']);
    }
  }
  return py.bin;
}

export function ensureSystemDeps({ suiteRoot, yes = false, withReaVideo = false, skipPython = false }) {
  const report = [];
  const binPaths = [];
  console.log(`  Hệ điều hành: ${os.type()} ${os.release()} (${process.platform}/${process.arch}) · Node ${process.version}`);
  const major = Number(process.versions.node.split('.')[0]);
  report.push([major >= 18 ? 'OK  ' : 'WARN', 'node', `${process.version}${major >= 18 ? '' : ' — cần >= 18 (chạy install.cmd / install.sh để tự cài Node LTS)'}`]);

  try { ensureFfmpeg({ suiteRoot, yes, report, binPaths }); } catch (e) { report.push(['WARN', 'ffmpeg', String(e.message || e)]); }

  // Nạp ngay vào PATH của tiến trình này để các bước sau (npm, doctor) dùng được
  if (binPaths.length) {
    const sep = isWin ? ';' : ':';
    const key = Object.keys(process.env).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
    process.env[key] = [...binPaths, process.env[key] || ''].join(sep);
  }

  let pythonBin = null;
  if (!skipPython) {
    try { pythonBin = ensurePython({ suiteRoot, yes, report, withReaVideo }); } catch (e) { report.push(['WARN', 'python', String(e.message || e)]); }
  }

  console.log('\n  Kết quả phụ thuộc hệ thống:');
  for (const [st, name, info] of report) console.log(`    ${st} ${name.padEnd(15)} -> ${info}`);
  return { binPaths, pythonBin, report };
}
