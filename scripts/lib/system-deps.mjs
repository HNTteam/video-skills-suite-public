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
import { createHash } from 'node:crypto';
import { openSource, materialize, checkText, scanFolder } from './safe-github.mjs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { spawnCmd } from './run-cmd.mjs';
import { addAnimationDetection } from './rea-animation.mjs';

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

// The optional Python CLI has its own reviewed revision, independent of SKILL.md.
const reaCliCommit = 'fc2879f92e7392311aa312bbba2fe5c1a7c30362';
export function prepareReaCli(temp) {
  const repo = path.join(temp, 'git');
  const pkg = path.join(temp, 'package');
  const paths = ['pyproject.toml', 'rea_video', 'README.md', 'LICENSE', 'NOTICE'];
  openSource(repo, 'https://github.com/JuneYaooo/rea-video.git', reaCliCommit);
  if (materialize(repo, reaCliCommit, paths) !== 95) throw Error('Thiếu tệp nguồn Rea-Video');
  fs.mkdirSync(pkg);
  for (const p of paths) fs.cpSync(path.join(repo, p), path.join(pkg, p), {recursive: true, force: false, errorOnExist: true});
  verifyReaCli(pkg);
  guardReaGemini(pkg);
  addAnimationDetection(pkg);
  scanFolder(pkg);
  return pkg;
}

// Keep the provider in the cache key across gateway switches. Never forward API credentials on a redirect.
function guardReaGemini(pkg) {
  const file = path.join(pkg,'rea_video','gemini.py');
  const raw = fs.readFileSync(file,'utf8');
  const anchors = ['"reader": "gemini", "model": self.model', 'import urllib.request', 'class GeminiClient:', '        req = urllib.request.Request(url,', 'with urllib.request.urlopen(req, timeout=timeout) as r:'];
  if (anchors.some(s => raw.split(s).length !== 2)) throw Error('Mã Gemini đã thay đổi, cần rà lại');
  const result = raw
    .replace(anchors[0], '"reader": "gemini", "base_url": self.base, "model": self.model')
    .replace(anchors[1], 'import urllib.parse\nimport urllib.request')
    .replace(anchors[2], 'class _NoRedirect(urllib.request.HTTPRedirectHandler):\n    def redirect_request(self, *args, **kwargs):\n        return None\n\n\nclass GeminiClient:')
    .replace(anchors[3], '        target, base = urllib.parse.urlsplit(url), urllib.parse.urlsplit(self.base)\n        if target.scheme != "https" or base.scheme != "https" or not target.hostname or target.netloc != base.netloc or target.username is not None or "\\\\" in target.netloc:\n            raise GeminiError("Gemini requires HTTPS and the configured host")\n' + anchors[3])
    .replace(anchors[4], 'with urllib.request.build_opener(_NoRedirect()).open(req, timeout=timeout) as r:');
  fs.writeFileSync(file, result);
}

export function verifyReaCli(pkg) {
  // Compare all 95 reviewed UTF-8 files, including build metadata, before invoking pip.
  const hash = createHash('sha256');
  const visit = (dir, prefix = '') => fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
    const rel = prefix + entry.name;
    if (entry.isDirectory()) return visit(path.join(dir, entry.name), rel + '/');
    if (!entry.isFile()) throw Error('Không nhận liên kết trong gói Rea-Video');
    return [rel];
  });
  for (const rel of visit(pkg).sort()) {
    const text = new TextDecoder('utf8', {fatal:true, ignoreBOM:true}).decode(fs.readFileSync(path.join(pkg, rel))).replace(/\r\n/g,'\n');
    hash.update(rel + '\0').update(text).update('\0');
    // The pinned URL filter documents rejected schemes. Only omit that literal from the text check.
    const doc = '"""Links / images only to http(s) or relative paths (no javascript:, data: ...)."""';
    checkText(Buffer.from(rel === 'rea_video/report.py' ? text.replace(doc, '') : text), rel);
  }
  if (hash.digest('hex') !== 'e8310943515437032ab2a99eb152484ca779ecbefc34bc4c366cdb38f202990f') throw Error('Sai dấu kiểm tra gói Rea-Video');
  scanFolder(pkg);
}

function ensureReaCli(suiteRoot, python, report) {
  const local = path.resolve(suiteRoot, '..', '.tools', 'rea-video-env', isWin ? 'Scripts/rea-video.exe' : 'bin/rea-video');
  if ((fs.existsSync(local) && has(local, ['--help'])) || has('rea-video', ['--help']) || has(python, ['-m','rea_video','--help'])) {
    report.push(['OK  ', 'rea-video', 'đã có']);
    return;
  }
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'hct-rea-cli-'));
  try {
    const pkg = prepareReaCli(temp);
    const ok = runVisible(python, ['-m','pip','--isolated','install','--disable-pip-version-check','--no-input','--only-binary=:all:',pkg]);
    if (!ok || !has(python, ['-m','rea_video','--help'])) throw Error('Cài hoặc chạy thử CLI thất bại');
    report.push(['OK  ', 'rea-video', 'đã cài bản ghim ' + reaCliCommit.slice(0,10)]);
  } catch (error) {
    report.push(['WARN', 'rea-video', error.message]);
  } finally {
    fs.rmSync(temp, {recursive:true, force:true, maxRetries:4, retryDelay:250});
  }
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
  if (withReaVideo) ensureReaCli(suiteRoot, py.bin, report);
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
