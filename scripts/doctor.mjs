#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadConfig } from './lib/config.mjs';
import { pythonBin, readLocalConfig } from './lib/env.mjs';
import { spawnCmd } from './lib/run-cmd.mjs';

const config = loadConfig();
const { suiteRoot, workspaceRoot } = config;

function checkCmd(cmd, args = ['--version']) {
  const res = spawnCmd(cmd, args, { encoding: 'utf8' });
  if (res.status === 0) {
    const firstLine = (res.stdout || res.stderr || '').split(/\r?\n/)[0]?.trim();
    return { ok: true, info: firstLine };
  }
  return { ok: false, info: 'NOT FOUND' };
}

console.log('=== VIDEO SKILLS SUITE — DOCTOR ===\n');
console.log(`Suite Root     : ${suiteRoot}`);
console.log(`Workspace Root : ${workspaceRoot}\n`);

const tools = [
  ['node', ['-v']],
  ['npm', ['-v']],
  ['ffmpeg', ['-version']],
  ['ffprobe', ['-version']],
];

let hasError = false;
console.log('[1] System Runtimes & CLI:');
for (const [cmd, args] of tools) {
  const r = checkCmd(cmd, args);
  console.log(`  ${r.ok ? 'OK  ' : 'FAIL'} ${cmd.padEnd(8)} -> ${r.info}`);
  if (!r.ok) hasError = true;
}

console.log('\n[1b] Optional Python Runtimes (for rea-video & talking-head automation):');
const pyCheck = checkCmd(pythonBin, ['--version']);
const py3Check = pyCheck.ok ? pyCheck : checkCmd('python3', ['--version']);
console.log(`  ${py3Check.ok ? 'OK  ' : 'INFO'} python   -> ${py3Check.info}`);
const reaCheck = checkCmd('rea-video', ['--help']);
console.log(`  ${reaCheck.ok ? 'OK  ' : 'INFO'} rea-video -> ${reaCheck.ok ? 'installed' : 'not installed (optional: node install.mjs --with-rea-video)'}`);

const pyBin = pyCheck.ok ? pythonBin : 'python3';
const fw = spawnSync(pyBin, ['-c', 'import faster_whisper'], { encoding: 'utf8' });
console.log(`  ${fw.status === 0 ? 'OK  ' : 'INFO'} faster-whisper -> ${fw.status === 0 ? `installed (pipe:align khớp giọng từng từ; model ${readLocalConfig().whisperModel || 'small'} — đổi bằng whisperModel trong workspace.local.json hoặc --model medium khi clone/bản cuối)` : 'chưa cài: pip install faster-whisper (thiếu thì pipe:align ước lượng nhịp)'}`);
const vn = spawnSync(pyBin, ['-c', 'import vieneu'], { encoding: 'utf8' });
console.log(`  ${vn.status === 0 ? 'OK  ' : 'INFO'} vieneu (TTS) -> ${vn.status === 0 ? 'installed' : 'chưa cài: pip install vieneu'}`);
{
  // VietASR: bộ nghe thứ 2 khi tự chọn bản đọc (tùy chọn, venv riêng) — thiếu thì chỉ dùng faster-whisper
  let va = process.env.VSS_VIETASR_PYTHON || '';
  const tools = path.join(suiteRoot, '..', '.tools');
  if (!va && fs.existsSync(tools)) {
    for (const d of fs.readdirSync(tools).filter((n) => n.startsWith('viet-asr'))) {
      const c = path.join(tools, d, process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
      if (fs.existsSync(c)) { va = c; break; }
    }
  }
  console.log(`  ${va ? 'OK  ' : 'INFO'} VietASR (tùy chọn) -> ${va ? va : 'chưa có — clone-voice chỉ dùng faster-whisper để chấm bản đọc'}`);
  const es = path.join(tools, 'earshot-env', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  const vsd = path.join(tools, 'voicestudio'); const vsOk = fs.existsSync(path.join(vsd, 'app', 'resources', 'backend', 'main.py')) && fs.existsSync(path.join(vsd, 'runtime', 'venv'));
  console.log(`  ${vsOk ? 'OK  ' : 'INFO'} VoiceStudio (tùy chọn, chương trình riêng AGPL; OmniVoice CC-BY-NC) -> ${vsOk ? vsd : 'chưa có — lệnh voice dùng VieNeu'}`);
  console.log(`  ${fs.existsSync(es) ? 'OK  ' : 'INFO'} earshot SFX (tùy chọn) -> ${fs.existsSync(es) ? es : 'chưa có — sfx:find dùng bộ sẵn có (sfx:synth) hoặc --online (Openverse)'}`);
  const sfx = fs.existsSync(path.join(suiteRoot, 'studio-library', 'sfx', 'uisfx-glass', 'swipe.mp3'));
  console.log(`  ${sfx ? 'OK  ' : 'INFO'} SFX uisfx-glass (CC0) -> ${sfx ? 'có' : 'thiếu — trading-chart dùng SFX tự sinh'}`);
}

const reqPath = path.join(suiteRoot, 'requirements.txt');
console.log(`  ${fs.existsSync(reqPath) ? 'OK  ' : 'INFO'} requirements.txt -> ${fs.existsSync(reqPath) ? 'có (install.mjs tự pip install)' : 'thiếu'}`);

console.log('\n[1c] Script tự động v2.6–3.0 (tự cài · săn skill · tự học feedback · so chuyển động theo vùng + easing):');
for (const [label, rel] of [
  ['skill-hunter (skills:hunt / skills:adopt)', 'scripts/skill-hunter.mjs'],
  ['feedback-learn (npm run feedback)', 'scripts/feedback-learn.mjs'],
  ['system-deps (install.mjs tự cài ffmpeg/Python/pip)', 'scripts/lib/system-deps.mjs'],
  ['motion-compare (library:motion — so chuyển động sau mỗi demo)', 'scripts/motion-compare.mjs'],
  ['motion-regions (vùng nhỏ + easing từng chuyển động, v2.8)', 'scripts/lib/motion-regions.mjs'],
  ['web-capture (web:* — bọc reanimate cho Windows, v2.8)', 'scripts/web-capture.mjs'],
  ['kit/ của 15 skill anim-* (upstream MIT, kèm LICENSE)', 'kit/LICENSE.upstream.txt'],
  ['reanimate (skill upstream MIT, kèm LICENSE)', '08-video-analysis-reverse/reanimate/LICENSE'],
]) {
  const ok = fs.existsSync(path.join(suiteRoot, rel));
  console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${label}`);
  if (!ok) hasError = true;
}
console.log(`  ${fs.existsSync(path.join(suiteRoot, 'studio-library/LESSONS.md')) ? 'OK  ' : 'INFO'} LESSONS.md (sổ bài học chung) -> ${fs.existsSync(path.join(suiteRoot, 'studio-library/LESSONS.md')) ? 'có' : 'chưa có — tự tạo sau phản hồi đầu tiên (npm run feedback)'}`);

{
  const bun = spawnSync('bun', ['--version'], { encoding: 'utf8', shell: process.platform === 'win32' });
  const reaMods = fs.existsSync(path.join(suiteRoot, '08-video-analysis-reverse', 'reanimate', 'scripts', 'node_modules', 'playwright'));
  const webState = bun.status !== 0 ? 'cần Bun — không bắt buộc, library:motion chạy bằng Node' : reaMods ? `Bun ${bun.stdout.trim()} + thư viện đã cài → npm run web:capture / web:compare / web:easing` : `Bun ${bun.stdout.trim()} có sẵn, chưa cài thư viện → node install.mjs --with-web-capture (~250 MB, hỏi chủ dự án trước)`;
  console.log(`  INFO quay trang web/WebGL (reanimate, tuỳ chọn) -> ${webState}`);
  const kitMods = fs.existsSync(path.join(suiteRoot, 'kit', 'node_modules'));
  console.log(`  INFO kit cho 15 skill anim-* -> ${kitMods ? 'đã cài (render bằng HyperFrames; Windows gọi python thay cho python3)' : 'chưa cài thư viện → node install.mjs --with-anim-kit (hỏi chủ dự án trước)'}`);
}

console.log('\n[1e] Xưởng Dựng — chỉnh tay sau demo rồi Xuất hoàn thiện (v3.2, npm run pipe:edit / editor.cmd):');
{
  const ed = path.join(suiteRoot, 'apps', 'editor');
  for (const [label, rel] of [
    ['mã nguồn (server · giao diện · composition dùng chung)', 'apps/editor/server/server.mjs'],
    ['CLI cho agent (editor:import / editor:cli)', 'scripts/editor-cli.mjs'],
    ['skill editor-studio', '00-orchestrator/editor-studio/SKILL.md'],
    ['mang chỉnh tay sang bản dựng mới (rebase)', 'apps/editor/server/rebase.mjs'],
    ['tách lớp editorial-mascot', 'apps/editor/server/adapters/editorial-mascot.mjs'],
    ['tách lớp remotion-social (MainVideo)', 'apps/editor/server/adapters/remotion-social.mjs'],
    ['tách lớp talking-head (đoạn cắt trên footage gốc)', 'apps/editor/server/adapters/talking-head.mjs'],
  ]) {
    const ok = fs.existsSync(path.join(suiteRoot, rel));
    console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${label}`);
    if (!ok) hasError = true;
  }
  {
    const mv = path.join(suiteRoot, 'tracks', '01-remotion-social', 'src', 'MainVideo.tsx');
    const ok = fs.existsSync(mv) && fs.readFileSync(mv, 'utf8').includes('hideText = false');
    console.log(`  ${ok ? 'OK  ' : 'WARN'} MainVideo có công tắc hideText (mặc định tắt → render như cũ) -> ${ok ? 'có' : 'thiếu — remotion-social chỉ mở được dạng ĐÃ GỘP'}`);
  }
  const mods = ['remotion', '@remotion/player', '@remotion/renderer', '@remotion/bundler', 'react', 'react-dom', 'esbuild'].filter((m) => !fs.existsSync(path.join(ed, 'node_modules', m, 'package.json')));
  console.log(`  ${mods.length ? 'INFO' : 'OK  '} thư viện npm -> ${mods.length ? `thiếu ${mods.join(', ')} (npm run editor tự cài lần đầu)` : 'đủ'}`);
  console.log(`  ${fs.existsSync(path.join(ed, 'public', 'app.js')) ? 'OK  ' : 'INFO'} giao diện đã build -> ${fs.existsSync(path.join(ed, 'public', 'app.js')) ? 'có' : 'chưa (npm run editor tự build)'}`);
  const shellRoots = [path.join(suiteRoot, 'tracks', '01-remotion-social', 'node_modules', '.remotion'), path.join(ed, 'node_modules', '.remotion')];
  const hasShell = shellRoots.some((r) => fs.existsSync(r) && fs.readdirSync(r).some((n) => n.startsWith('chrome-headless-shell')));
  console.log(`  ${hasShell ? 'OK  ' : 'INFO'} trình duyệt render (chrome-headless-shell) -> ${hasShell ? 'có sẵn, xuất video không cần tải thêm' : 'chưa có — lần xuất đầu tiên Remotion sẽ tự tải (~100 MB)'}`);
}

{
  // trading-chart: CLI chạy thẳng file .ts của engine → cần Node có type stripping (22.6+)
  const [maj, min] = process.versions.node.split('.').map(Number);
  const ok = maj > 22 || (maj === 22 && min >= 6);
  console.log(`\n[1c+] trading-chart -> ${ok ? 'OK  ' : 'WARN'} Node ${process.versions.node}${ok ? '' : ' (cần 22.6+ cho npm run trading:*)'}; composition TradingChartReel ${fs.existsSync(path.join(suiteRoot, 'tracks', '01-remotion-social', 'src', 'templates', 'trading-chart', 'TradingChartReel.tsx')) ? 'có' : 'THIẾU'}`);
}

console.log('\n[1f] Hoạt hình 2D Na & Mít (Track 11 — mascot:pack · mascot:poses · rhubarb · cartoon:qa):');
{
  for (const [label, rel] of [
    ['mascot-packer (tách nền & đóng gói sprite)', 'scripts/mascot-packer.py'],
    ['mascot-poses (dáng trung gian & poseNeeds)', 'scripts/mascot-poses.mjs'],
    ['lipsync-vi (6 khẩu hình tiếng Việt)', 'scripts/lipsync-vi.mjs'],
    ['cartoon-qa (contact sheet + safe-zone + audio gate)', 'scripts/cartoon-qa.mjs'],
    ['engine GestureArt + MouthLayer', 'tracks/01-remotion-social/src/templates/cartoon-edutainment/GestureArt.tsx'],
  ]) {
    const ok = fs.existsSync(path.join(suiteRoot, rel));
    console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${label}`);
    if (!ok) hasError = true;
  }
  const manifestPath = path.join(suiteRoot, 'workspace', 'assets', 'mascots', 'hai-nhan-vat', 'rig-manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      const mf = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const totalSprites = (mf.sheets || []).reduce((acc, s) => acc + (s.sprites?.length || 0), 0);
      console.log(`  OK   rig-manifest.json -> ${(mf.sheets || []).length} sheets / ${totalSprites} sprites (schema ${mf.schemaVersion || '?'})`);
    } catch {
      console.log('  WARN rig-manifest.json -> không đọc được JSON (chạy lại: npm run mascot:pack)');
    }
  } else {
    console.log('  INFO rig-manifest.json -> chưa có (đặt ảnh vào Reference Mascot/Mascot rồi chạy: npm run mascot:pack)');
  }
  const rhRoot = path.join(suiteRoot, '..', '.tools', 'rhubarb');
  const hasRhubarb = fs.existsSync(rhRoot) && fs.readdirSync(rhRoot).some((d) => fs.existsSync(path.join(rhRoot, d, process.platform === 'win32' ? 'rhubarb.exe' : 'rhubarb')));
  console.log(`  ${hasRhubarb ? 'OK  ' : 'INFO'} Rhubarb Lip-Sync CLI -> ${hasRhubarb ? 'đã cài' : 'chưa có (chạy: npm run mascot:setup)'}`);
}

console.log('\n[1d] Kho âm thanh & VFX tự động (studio-library):');
for (const sub of ['sfx', 'bgm']) {
  const d = path.join(suiteRoot, 'studio-library', sub);
  const n = fs.existsSync(d) ? fs.readdirSync(d).filter((f) => /\.(wav|mp3)$/i.test(f)).length : 0;
  console.log(`  ${n ? 'OK  ' : 'INFO'} ${sub.padEnd(4)} -> ${n} file${n ? '' : ' (chạy: npm run sfx:synth)'}`);
}
{
  const ovDir = path.join(suiteRoot, 'studio-library', 'vfx', 'overlays');
  const ovCount = fs.existsSync(ovDir) ? fs.readdirSync(ovDir).filter((f) => /\.(mp4|webm)$/i.test(f)).length : 0;
  const hasBgmGen = fs.existsSync(path.join(suiteRoot, 'scripts', 'bgm-gen.mjs'));
  const hasVfxFind = fs.existsSync(path.join(suiteRoot, 'scripts', 'vfx-find.mjs'));
  const hasFxMap = fs.existsSync(path.join(suiteRoot, 'studio-library', 'cartoon-fx-map.json'));
  const hasEnvLocal = fs.existsSync(path.join(suiteRoot, '.env.local'));
  console.log(`  ${ovCount ? 'OK  ' : 'INFO'} vfx/overlays -> ${ovCount} file${ovCount ? '' : ' (chạy: npm run setup:audio-vfx)'}`);
  console.log(`  ${hasBgmGen && hasVfxFind && hasFxMap ? 'OK  ' : 'WARN'} Dynamic BGM & VFX tools (bgm:gen · vfx:find · cartoon-fx-map) -> ${hasBgmGen && hasVfxFind && hasFxMap ? 'có' : 'thiếu'}`);
  console.log(`  ${hasEnvLocal ? 'OK  ' : 'INFO'} .env.local (API key Freesound/Pixabay miễn phí) -> ${hasEnvLocal ? 'đã cấu hình cục bộ' : 'chưa có (copy .env.local.example -> .env.local để mở rộng tìm online)'}`);
}

console.log(`\n[2] Modular Skills Registry (${config.skillGroups.length} Groups):`);
let skillCount = 0;
for (const group of config.skillGroups) {
  const dir = path.join(suiteRoot, group);
  const subs = fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'SKILL.md')))
    : [];
  skillCount += subs.length;
  let pinnedGroup = false;
  try { pinnedGroup = JSON.parse(fs.readFileSync(path.join(suiteRoot, 'pinned-skills.json'), 'utf8')).packs.some((p) => p.copy.some((c) => c.to.startsWith(`${group}/`))); } catch { /* không có */ }
  const optional = (config.optionalSkillGroups || []).includes(group) || (pinnedGroup && subs.length === 0);
  console.log(`  ${subs.length > 0 ? 'OK  ' : optional ? 'INFO' : 'FAIL'} ${group} (${subs.length} skills${optional && subs.length === 0 ? (pinnedGroup ? ' — skill ghim chưa tải: node scripts/fetch-pinned-skills.mjs' : ' — nhóm skill cộng đồng, thêm bằng skills:hunt → skills:adopt') : ''})`);
  if (subs.length === 0 && !optional) hasError = true;
}
// Skill bên thứ ba tải theo commit ghim (pinned-skills.json): thiếu → chỉ nhắc, không phải lỗi.
try {
  const pinned = JSON.parse(fs.readFileSync(path.join(suiteRoot, 'pinned-skills.json'), 'utf8'));
  for (const p of pinned.packs) {
    const miss = p.copy.filter((c) => !fs.existsSync(path.join(suiteRoot, c.to))).length;
    console.log(`  ${miss ? 'INFO' : 'OK  '} skill ghim ${p.id} (${p.repo}@${p.commit.slice(0, 7)}) -> ${miss ? `thiếu ${miss} mục — tải: node scripts/fetch-pinned-skills.mjs` : 'có'}`);
  }
} catch { /* bản không dùng skill ghim */ }
console.log(`  TOTAL SKILLS IN SUITE: ${skillCount}`);

console.log('\n[3] Workspace & Platform Integration:');
const checks = [
  ['AGENTS.md', path.join(workspaceRoot, 'AGENTS.md')],
  ['Antigravity (.agents/skills.json)', path.join(workspaceRoot, '.agents', 'skills.json')],
  ['Claude Code (.claude/skills)', path.join(workspaceRoot, '.claude', 'skills')],
  ['Cursor (.cursor/rules/video-pipeline.mdc)', path.join(workspaceRoot, '.cursor', 'rules', 'video-pipeline.mdc')],
  ['Local workspace config (workspace.local.json)', path.join(suiteRoot, 'workspace.local.json')],
];
for (const [label, p] of checks) {
  console.log(`  ${fs.existsSync(p) ? 'OK  ' : 'INFO'} ${label}`);
}

// Windows không chạy được file .exe có đường dẫn dài quá 260 ký tự (Remotion mở trình duyệt render ở rất sâu trong node_modules).
if (process.platform === 'win32') {
  const deepest = path.join(suiteRoot, 'tracks', '01-remotion-social', 'node_modules', '.remotion', 'chrome-headless-shell', '158.0.0000.0-remotion-v3', 'win64', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
  if (deepest.length > 259) {
    console.log(`\n  FAIL đường dẫn bộ quá dài (${suiteRoot.length} ký tự): Windows sẽ không mở được trình duyệt render (giới hạn 260 ký tự).\n       Chuyển bộ sang chỗ ngắn hơn, vd. D:\\Editor\\video-skills-suite (tối đa ~${259 - (deepest.length - suiteRoot.length)} ký tự).`);
    hasError = true;
  }
}

console.log('\n[4] Installed Dependencies (Root & Edit Tracks):');
const pkgDirs = [
  { label: 'root-toolkit (SVGO/Satori/GSAP/Motion/Anime/Howler/Mediabunny)', dir: suiteRoot },
  { label: 'track-01 (remotion-social)', dir: path.join(suiteRoot, 'tracks/01-remotion-social') },
  { label: 'track-02 (motion-canvas-tech)', dir: path.join(suiteRoot, 'tracks/02-motion-canvas-tech') },
  { label: 'track-03 (3d-r3f-cinematic)', dir: path.join(suiteRoot, 'tracks/03-3d-r3f-cinematic') },
  { label: 'track-04 (ffmpeg-media-pipeline — uses system FFmpeg + root toolkit)', dir: path.join(suiteRoot, 'tracks/04-ffmpeg-media-pipeline'), noModules: true },
];

for (const item of pkgDirs) {
  if (item.noModules) {
    console.log(`  OK   ${item.label}`);
    continue;
  }
  const hasNm = fs.existsSync(path.join(item.dir, 'node_modules'));
  // Hướng không chọn lúc cài (--tracks) thì thiếu node_modules là bình thường: INFO, không tính lỗi.
  const tid = (item.label.match(/\(([a-z0-9-]+)\)/) || [])[1];
  const chosen = (() => { try { const l = JSON.parse(fs.readFileSync(path.join(suiteRoot, 'workspace.local.json'), 'utf8')); return Array.isArray(l.selectedTracks) ? l.selectedTracks : null; } catch { return null; } })();
  if (!hasNm && tid && chosen && !chosen.includes(tid)) {
    console.log(`  INFO ${item.label} — chưa chọn khi cài; cần thì: node install.mjs --yes --tracks ${[...chosen, tid].join(',')}`);
    continue;
  }
  console.log(`  ${hasNm ? 'OK  ' : 'MISS'} ${item.label}`);
  if (!hasNm) hasError = true;
}

console.log('\n' + (hasError ? 'STATUS: Some checks need attention. Run "node install.mjs" to fix.' : 'STATUS: ALL READY FOR VIDEO PRODUCTION!'));
process.exit(hasError ? 1 : 0);
