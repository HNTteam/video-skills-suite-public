#!/usr/bin/env node
/**
 * Dây chuyền Sản xuất Video 8 Công đoạn Chuẩn Editor Thực chiến (v2.0.0)
 *
 *   [0] 00-intake         : Kiểm kê 8 loại nguyên liệu (Footage, Sound, Voice, Script, Voiceover, Font, VFX/SFX, Video mẫu) -> tự phân loại Chế độ A (full-assets) / Chế độ B (creative-from-partial)
 *   [1] 01-research-style : Học phong cách từ Video mẫu vào style-library/ & studio-library/learned/ + lên kịch bản
 *   [2] 02-assets         : SVGO + Satori + tự lấy font/SFX/BGM dự phòng từ studio-library/ nếu thiếu
 *   [3] 03-audio-voice    : Chuẩn bị Voiceover / BGM / Phụ đề (hoặc đánh dấu cần bù Voice TTS)
 *   [4] 04-build-render   : Render theo đúng Engine của Hướng Edit (Remotion / Editorial Mascot / 3D / Motion Canvas / FFmpeg)
 *   [5] 05-client-demo    : CỔNG DUYỆT KHÁCH — Xuất bản Demo nhẹ (watermark DEMO vN + timecode) + Storyboard 3x3 + feedback-vN.md
 *   [6] 06-master-qa      : Chỉ mở khóa khi đã APPROVED đúng phiên bản -> FFmpeg loudnorm -14 LUFS + yuv420p + cổng QC ffprobe
 *   [7] 07-delivery       : Bàn giao file hoàn chỉnh đã qua QC vào thư mục Nghiệm thu / Delivery
 *
 * Lệnh điều khiển:
 *   npm run pipe:new     -- --name <du-an> --track <huong-edit> [--style <style-id>] [--title "..."] [--ref <video.mp4>]
 *   npm run pipe:intake  -- --project <du-an>
 *   npm run pipe:align   -- --project <du-an> [--force] [--model small|medium] [--device auto|cpu|cuda]   (faster-whisper → sceneBounds → 04-build-render/props.json)
 *   pipe:run --stage render --input-render <video.mp4> nhận bản ngoài (Python / Code Reel / Remake).
 *   pipe:run --stage render --rebuild dựng lại Motion Canvas hoặc HyperFrames khi đã có MP4.
 *   pipe:run --stage demo --clean <video.mp4> so phụ đề với hình cùng timeline trước khi chèn chữ.
 *   npm run pipe:status  -- --project <du-an>
 *   npm run pipe:demo    -- --project <du-an> [--khong-gop-y "<lý do>"]   (bản sau cần góp ý của bản trước)
 *   npm run pipe:revise  -- --project <du-an> --note "[00:12] ...; [01:05] ..." [--skill <ten>]   (ghi feedback + tự học + mở vòng vN+1)
 *   npm run pipe:approve -- --project <du-an> --gate demo --version N --note "..." [--learn-rule "..."] [--skill <ten>]
 *   npm run pipe:run     -- --project <du-an> [--stage all|intake|assets|audio|render|demo|master|deliver]
 */
import fs from 'node:fs';
import * as review from './lib/review-gates.mjs';

function guard(action) {
  try { return action(); }
  catch (e) { console.error('[Duyệt] ' + e.message); process.exit(2); }
}

import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { resolvePoses } from './lib/mascot-poses.mjs';
import { prepareCartoon } from './lib/cartoon.mjs';
import { loadConfig } from './lib/config.mjs';
import { pythonBin, readLocalConfig } from './lib/env.mjs';
import { spawnCmd } from './lib/run-cmd.mjs';
import { skillsOf } from './lib/lessons.mjs';
import { findStyle, loadCatalog, readiness, resolveStyleAlias, styleOfProject } from './lib/style-catalog.mjs';
import { LEVELS } from './lib/style-match.mjs';
import { recordDelivery } from './lib/style-history.mjs';
import { cleanHint } from './lib/cleanup.mjs';
import { readSearch, searchProblem, updateSearch } from './lib/style-search.mjs';

const config = loadConfig();
const { suiteRoot } = config;
const projectsBase = path.resolve(suiteRoot, config.workspacePaths.projects);
const deliveryBase = path.resolve(suiteRoot, config.workspacePaths.delivery);
const styleLibDir = path.join(suiteRoot, 'style-library');
const studioLibDir = path.join(suiteRoot, 'studio-library');

const [command, ...rest] = process.argv.slice(2);
const hasFlag = (f) => rest.includes(f);
const getArg = (flag, fallback = null) => {
  const idx = rest.indexOf(flag);
  return idx !== -1 && rest[idx + 1] && !rest[idx + 1].startsWith('--') ? rest[idx + 1] : fallback;
};

const STAGE_DIRS = {
  intake: '00-intake',
  research: '01-research-style',
  assets: '02-assets',
  audio: '03-audio-voice',
  render: '04-build-render',
  demo: '05-client-demo',
  master: '06-master-qa',
  deliver: '07-delivery',
};

const INTAKE_SUBS = [
  'footage',
  'sound',
  'voice',
  'script',
  'voiceover',
  'fonts',
  'vfx-sfx-notes',
  'reference',
];

function loadState(projectDir) {
  const p = path.join(projectDir, 'pipeline.state.json');
  if (!fs.existsSync(p)) {
    throw new Error(`Không tìm thấy pipeline.state.json tại: ${projectDir}`);
  }
  const state = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (review.refresh(projectDir,state) && command !== 'status' && command !== 'check-plan') saveState(projectDir,state);
  return state;
}

function saveState(projectDir, state) {
  state.updatedAt = new Date().toISOString();
  fs.writeFileSync(path.join(projectDir, 'pipeline.state.json'), JSON.stringify(state, null, 2) + '\n', 'utf8');
}

function setStage(state, key, status, note = '') {
  state.stages[key] = { status, note, updatedAt: new Date().toISOString() };
}

function runCmd(cmd, args, cwd = suiteRoot) {
  const res = spawnCmd(cmd, args, { cwd, stdio: 'inherit' });
  if (res.error) console.error(`[pipeline] ${cmd}: ${res.error.message}`);
  return res.status ?? 1;
}

// Phong cách đã chọn rõ ràng (lúc tạo dự án hoặc ở bộ Content): ghi luôn nhật ký tìm phong cách.
function noteStyleChoice(projectDir, entry, moTa, lyDo) {
  const r = readiness(entry);
  updateSearch(projectDir, { moTa, tang: { coSan: { ketQua: entry.id, muc: r.level, ungVien: [{ id: entry.id, diem: 1 }] } },
    chon: { loai: entry.source === 'community' ? 'cong-dong' : 'co-san', id: entry.id, label: entry.label, muc: r.level, thieu: r.missing, lyDo } });
  return r;
}

/** Phong cách ghi trong gói bàn giao của bộ Content so với dự án này. */
function checkContentStyle(projectDir, state) {
  const dir = path.join(projectDir, STAGE_DIRS.intake, 'script');
  const file = listFiles(dir).find((f) => f.endsWith('-video-edit-brief.json'));
  if (!file) return;
  let es;
  try { es = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8').replace(/^\uFEFF/, '')).edit_style; } catch { return; }
  if (!es?.style) { console.log('\n[Phong cách] Gói Content chưa ghi phong cách edit. Tìm: npm run -s style:find -- "<mô tả>" --project ' + state.projectName); return; }
  const catalog = loadCatalog();
  const want = findStyle(catalog, es.style);
  const mine = styleOfProject(catalog, state);
  const track = want?.track || es.track;
  if (state.track !== track && state.track !== 'reference-remake') {
    console.warn(`\n[LỆCH PHONG CÁCH] Lời viết cho "${es.label || es.style}" (hướng ${track}), dự án đang ở hướng ${state.track}.`);
    console.warn(`  Tạo dự án đúng hướng: npm run pipe:new -- --name <tên> --track ${track} --style ${es.style}`);
    return;
  }
  if (!want) { console.warn(`\n[Phong cách] Danh mục trên máy này không có "${es.style}". Tìm lại: npm run -s style:find -- "${es.label || es.style}" --project ${state.projectName}`); return; }
  if (mine && mine.id !== want.id && (state.styleKey || state.styleId)) console.warn(`\n[Phong cách] Gói Content chọn "${want.label}", dự án ghi "${mine.label}". Hỏi người dùng giữ bên nào.`);
  const r = readiness(want);
  if (r.level !== LEVELS.ready) { console.warn(`\n[Phong cách] ${want.label}: ${r.level}: ${r.missing.join('; ')}`); return; }
  if (!readSearch(projectDir)?.chon) noteStyleChoice(projectDir, want, es.label || want.label, `Đã chọn ở bộ Content${es.note ? `: ${es.note}` : ''}`);
  console.log(`\n[Phong cách] ${want.label}: ${r.level}. ${es.ratio ? `Khung ${es.ratio}. ` : ''}Lời đã viết theo phong cách này.`);
}

// Bản demo sau phải nói được bản trước bị góp ý gì, nếu không thì sổ bài học bị hở.
function requireFeedback(projectDir, state) {
  const n = state.demoVersion || 0;
  if (!n) return;
  const v = `v${n}`;
  const why = getArg('--khong-gop-y');
  if (hasFlag('--khong-gop-y') && !why?.trim()) { console.error('--khong-gop-y cần lý do, ví dụ: --khong-gop-y "Tự soi lại, chưa gửi người xem"'); process.exit(2); }
  const qc = state.videoQc?.[v];
  if (['CHƯA ĐẠT', 'LỖI ĐO'].includes(qc) || state.stages?.demo?.status === 'UNCHECKED') return;
  if ((state.feedbackLog || []).some((f) => f.version === v) || state.noFeedback?.[v]) return;
  if (why) { state.noFeedback = { ...(state.noFeedback || {}), [v]: { lyDo: why.trim(), at: new Date().toISOString() } }; saveState(projectDir, state); return; }
  console.error(`[Góp ý] Demo ${v} chưa có góp ý nào được ghi, chưa xuất v${n + 1}.`);
  console.error(`  Có góp ý : npm run pipe:revise -- --project "${state.projectName}" --note "[00:12] ...; [01:05] ..."`);
  console.error(`  Không có : thêm --khong-gop-y "<lý do>" vào lệnh đang chạy`);
  process.exit(2);
}

function maybeAutoUpdateSkills() {
  if (hasFlag('--offline') || hasFlag('--no-sync') || (readLocalConfig()?.autoSync===false && !hasFlag('--sync'))) return;
  const r=spawnSync(process.execPath,[path.join(suiteRoot,'scripts/sync-upstream.mjs'),'auto','--cooldown-min','60',...(hasFlag('--sync')?['--force']:[])],{stdio:'inherit'});
  if(r.status!==0) console.warn('Không cập nhật được, tiếp tục với skill đã cài.');

}

// Bài học tự học từ feedback (studio-library/learned/lessons.json) liên quan tới hướng edit đang dùng
function printLessons(state) {
  const dbPath = path.join(studioLibDir, 'learned', 'lessons.json');
  if (!fs.existsSync(dbPath)) return;
  let db;
  try { db = JSON.parse(fs.readFileSync(dbPath, 'utf8')); } catch { return; }
  const trackSkills = new Set(((config.tracks[state.track] || {}).skills || []).map((s) => s.split('/').pop()));
  const rel = (db.lessons || [])
    .filter((l) => !skillsOf(l).length || skillsOf(l).some((s) => trackSkills.has(s)) || (state.styleId && (l.sources || []).some((x) => x.project === state.projectName)))
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 12);
  if (!rel.length) return;
  console.log('\n[Bài học cần nhớ — từ feedback các dự án trước (studio-library/LESSONS.md)]');
  for (const l of rel) console.log(`  ${l.hits >= 2 ? '★ BẮT BUỘC' : '·'} [${skillsOf(l).join(', ') || 'chung'}] ${l.text}`);
}

function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => !f.startsWith('.') && fs.statSync(path.join(dir, f)).isFile());
}

/**
 * Báo cáo của skill add-sfx (`<out>.sfxreport.json`: n_cues + gain_db) trong 04-build-render (bỏ qua engine/).
 * Có báo cáo = SFX (kể cả whoosh chuyển đoạn) đã nằm sẵn trong tiếng của rendered.mp4 → master KHÔNG tự thêm whoosh nữa.
 */
function findAddSfxReport(projectDir) {
  const root = path.join(projectDir, '04-build-render');
  const walk = (dir, depth) => {
    let ents = [];
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return null; }
    for (const e of ents) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (depth < 3 && !['engine', 'node_modules', 'editor'].includes(e.name)) { const r = walk(p, depth + 1); if (r) return r; } continue; }
      if (!e.name.endsWith('.json') || e.name === 'props.json') continue;
      try { const j = JSON.parse(fs.readFileSync(p, 'utf8')); if (j && j.n_cues !== undefined && j.gain_db !== undefined) return p; } catch {}
    }
    return null;
  };
  return walk(root, 0);
}

function findFirstFile(dir, exts) {
  for (const f of listFiles(dir)) {
    const lower = f.toLowerCase();
    if (exts.some((e) => lower.endsWith(e))) return path.join(dir, f);
  }
  return null;
}

function probeVideo(filePath) {
  const res = spawnSync(
    'ffprobe',
    [
      '-v', 'error',
      '-show_entries', 'format=duration,size,bit_rate:stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate,sample_rate,channels',
      '-of', 'json',
      filePath,
    ],
    { encoding: 'utf8' },
  );
  if (res.status !== 0) return null;
  return JSON.parse(res.stdout);
}

function measureLoudness(filePath) {
  const res = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', filePath, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  const text = `${res.stdout || ''}\n${res.stderr || ''}`;
  const lufsMatches = [...text.matchAll(/I:\s+(-?[\d.]+)\s+LUFS/g)];
  const peakMatches = [...text.matchAll(/Peak:\s+(-?[\d.]+)\s+dBFS/g)];
  return {
    integratedLufs: lufsMatches.length ? Number(lufsMatches[lufsMatches.length - 1][1]) : null,
    truePeakDbfs: peakMatches.length ? Number(peakMatches[peakMatches.length - 1][1]) : null,
  };
}

function runIntakeScan(projectDir, state) {
  const intakeDir = path.join(projectDir, STAGE_DIRS.intake);
  const inventory = {};
  for (const sub of INTAKE_SUBS) {
    inventory[sub] = listFiles(path.join(intakeDir, sub));
  }

  const hasFootage = inventory.footage.length > 0;
  const hasVoice = inventory.voice.length > 0 || inventory.voiceover.length > 0;
  const hasScript = inventory.script.length > 0;
  const hasSound = inventory.sound.length > 0;
  const hasFonts = inventory.fonts.length > 0;
  const hasVfxNotes = inventory['vfx-sfx-notes'].length > 0;
  const hasRef = inventory.reference.length > 0;

  const editorMode = hasFootage && hasVoice ? 'full-assets' : 'creative-from-partial';
  const missingActions = [];

  if (!hasFootage) missingActions.push('Thiếu Footage -> AI tự dựng hình bằng code/motion/3D/storyboard theo phong cách đã chọn');
  if (!hasVoice) missingActions.push('Thiếu Voice/Voiceover -> cần thu giọng đọc hoặc sinh Voice TTS vào 03-audio-voice/');
  if (!hasSound) missingActions.push('Thiếu Sound/BGM -> tự động lấy nhạc nền/SFX dự phòng từ studio-library/');
  if (!hasFonts) missingActions.push('Thiếu Font riêng -> tự động dùng font chuẩn từ studio-library/fonts/');
  if (!hasScript) missingActions.push('Thiếu Script -> lên kịch bản 4 nhịp bằng nhóm 12-youtube-research-script vào 01-research-style/script.md');
  if (!hasVfxNotes) missingActions.push('Chưa có yêu cầu VFX/SFX riêng -> áp dụng bộ hiệu ứng chuẩn của Style Profile');

  // Auto-learn from reference video if present in 00-intake/reference/
  let learnedStyleId = state.styleId || null;
  if (hasRef) {
    const refFile = findFirstFile(path.join(intakeDir, 'reference'), ['.mp4', '.mov', '.mkv', '.webm']);
    if (refFile) {
      // Luôn học vào hồ sơ RIÊNG của dự án để không làm bẩn phong cách gốc (lỗi cũ: video 16:9 bị gộp vào mẫu 9:16)
      learnedStyleId = state.refStyleId || `${state.projectName}-ref`;
      console.log(`Phát hiện Video mẫu (${path.basename(refFile)}) -> Tự động học vào style-library & studio-library...`);
      runCmd('node', [
        path.join(suiteRoot, 'scripts', 'style-learner.mjs'),
        'learn',
        '--video', refFile,
        '--style', learnedStyleId,
        '--track', state.track,
      ]);
      state.refStyleId = learnedStyleId;
      state.refVideo = path.relative(projectDir, refFile).replace(/\\/g, '/');
      if (!state.styleId) state.styleId = learnedStyleId;
      setStage(state, 'research', 'DONE', `Đã học video gốc → style-library/${learnedStyleId}.style.json + ${learnedStyleId}.clone.json (dùng rea-video để điền VIDEO.md)`);
    }
  }

  const report = {
    scannedAt: new Date().toISOString(),
    editorMode,
    editorModeLabel: editorMode === 'full-assets'
      ? 'Chế độ A (Đủ nguyên liệu): Chọn đúng phong cách rồi dựng thẳng'
      : 'Chế độ B (Thiếu nguyên liệu): Dựng theo mẫu kèm AI tự sáng tạo & lấy bù từ studio-library',
    linkedStyle: learnedStyleId,
    inventory,
    missingActions,
  };

  fs.writeFileSync(path.join(intakeDir, 'inventory.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  state.editorMode = editorMode;
  setStage(state, 'intake', 'DONE', `${report.editorModeLabel} | Thiếu: ${missingActions.length} mục`);
  saveState(projectDir, state);

  console.log('\n=== BÁO CÁO KIỂM KÊ 8 ĐẦU VÀO (00-intake/inventory.json) ===');
  console.log(`Chế độ Editor : ${report.editorModeLabel}`);
  console.log(`Phong cách    : ${learnedStyleId || '(chưa gắn — dùng --style hoặc thả video mẫu vào 00-intake/reference/)'}`);
  for (const sub of INTAKE_SUBS) {
    console.log(`  - ${sub.padEnd(14)}: ${inventory[sub].length} file(s)`);
  }
  if (missingActions.length > 0) {
    console.log('\nPhương án xử lý nguyên liệu thiếu:');
    for (const a of missingActions) console.log(`  • ${a}`);
  }
  return report;
}

function generateClientDemo(projectDir, state) {
  guard(() => review.requireRender(projectDir,state));
  review.resetDemo(state);
  saveState(projectDir,state);
  let renderIn = path.join(projectDir, STAGE_DIRS.render, 'rendered.mp4');
  if (!fs.existsSync(renderIn)) {
    console.error(`Chưa có video render tại ${renderIn}. Hãy chạy công đoạn render trước.`);
    process.exit(1);
  }

  const demoDir = path.join(projectDir, STAGE_DIRS.demo);
  fs.mkdirSync(demoDir, { recursive: true });
  const nextVer = (state.demoVersion || 0) + 1;
  const verTag = `v${nextVer}`;
  const demoOut = path.join(demoDir, `demo-${verTag}.mp4`);
  const boardOut = path.join(demoDir, `storyboard-${verTag}.jpg`);
  const fbOut = path.join(demoDir, `feedback-${verTag}.md`);

  const meta = probeVideo(renderIn);
  const durationSec = Number(meta?.format?.duration || 3);

  // Freeze the same soundtrack for the demo, QC and master. Never introduce music after approval.
  const hasAudio = meta?.streams?.some(s => s.codec_type === 'audio');
  if (!state.audioEmbedded || !hasAudio) {
    const audioDir = path.join(projectDir, STAGE_DIRS.audio);
    const voice = findVoice(projectDir);
    const bgm = findFirstFile(audioDir, ['bgm.mp3', 'bgm.wav', 'bgm.m4a']) ||
      findFirstFile(path.join(projectDir, STAGE_DIRS.intake, 'sound'), ['.mp3', '.wav', '.m4a']) ||
      ((voice || hasAudio) && findFirstFile(path.join(studioLibDir, 'bgm'), ['.mp3', '.wav']));
    if (voice || bgm || hasAudio) {
      const preview = path.join(demoDir, 'mix-' + verTag + '.mp4');
      const mixArgs = [path.join(suiteRoot,'tracks/04-ffmpeg-media-pipeline/scripts/mix-and-export.mjs'),
        '--video',renderIn,'--out',preview,'--lufs','-14'];
      if (voice) mixArgs.push('--voice', voice);
      if (bgm) mixArgs.push('--bgm', bgm, '--bgm-vol', '0.14');
      if (hasAudio && (state.track === 'talking-head-vi' || (!voice && !bgm))) mixArgs.push('--keep-audio');
      const hasSfx = state.track === 'talking-head-vi' && findAddSfxReport(projectDir);
      if (!hasSfx && !state.noAutoSfx) mixArgs.push('--auto-sfx-cuts', path.join(studioLibDir, 'sfx'));
      const cues = path.join(audioDir, 'sfx-cues.json');
      if (fs.existsSync(cues)) mixArgs.push('--sfx-cues', cues);
      const code = runCmd(process.execPath,mixArgs);
      if (code) process.exit(code);
      renderIn = preview;
    }
  }

  // Locate fallback font for drawtext watermark + timecode
  const fontCandidates = [
    path.join(studioLibDir, 'fonts', 'BeVietnamPro-ExtraBold.ttf'),
    'C:/Windows/Fonts/arialbd.ttf',
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  ];
  const fontFile = fontCandidates.find((p) => fs.existsSync(p));
  const ffFont = fontFile ? fontFile.replace(/\\/g, '/').replace(':', '\\:') : '';

  const vfParts = ['scale=540:-2:out_range=tv', 'format=yuv420p'];
  if (ffFont) {
    vfParts.push(
      `drawtext=fontfile='${ffFont}':text='DEMO ${verTag.toUpperCase()} - CHUA CHOT':fontsize=26:fontcolor=white@0.75:box=1:boxcolor=black@0.45:boxborderw=8:x=20:y=20`,
      `drawtext=fontfile='${ffFont}':text='%{pts\\:hms}':fontsize=24:fontcolor=yellow@0.9:box=1:boxcolor=black@0.55:boxborderw=6:x=w-tw-20:y=20`,
    );
  }

  console.log(`\n[Stage 5: client-demo] Xuất bản Demo ${verTag} (540p + watermark + timecode)...`);
  const code = runCmd('ffmpeg', [
    '-y', '-v', 'error', '-i', renderIn,
    '-vf', vfParts.join(','),
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '26', '-pix_fmt', 'yuv420p',
    '-color_range', 'tv', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
    demoOut,
  ]);
  if (code !== 0) process.exit(code);

  // Generate 3x3 storyboard contact sheet for quick visual sign-off
  const step = Math.max(1 / 30, durationSec / 9);
  const boardCode = runCmd('ffmpeg', [
    '-y', '-v', 'error', '-i', renderIn,
    '-vf', `fps=1/${step.toFixed(2)},scale=320:-1,tile=3x3`,
    '-frames:v', '1', '-update', '1',
    boardOut,
  ]);

  if (boardCode !== 0 || !fs.existsSync(boardOut) || !fs.statSync(boardOut).size) {
    throw new Error('Không xuất được storyboard: ' + boardOut);
  }
  if (!fs.existsSync(fbOut)) {
    fs.writeFileSync(
      fbOut,
      `# Nhật ký Duyệt Khách — Demo ${verTag} (${state.projectName})\n\n- **File Demo gửi khách:** \`demo-${verTag}.mp4\`\n- **Bảng ảnh Storyboard:** \`storyboard-${verTag}.jpg\`\n- **Trạng thái:** ĐANG CHỜ DUYỆT (AWAITING_APPROVAL)\n\n## Ghi chú chỉnh sửa của khách (theo timecode)\n- [00:00] ...\n\n## Lệnh khi khách yêu cầu SỬA (tự ghi bài học + mở vòng kế tiếp)\n\`\`\`bash\nnpm run pipe:revise -- --project ${state.projectName} --note "[00:12] ...; [01:05] ..."\n\`\`\`\n\n## Lệnh chốt duyệt sau khi khách OK\n\`\`\`bash\nnpm run pipe:approve -- --project ${state.projectName} --gate demo --version ${nextVer} --note "Khách đã duyệt ${verTag}" --learn-rule "<bài học rút ra cho lần sau>"\n\`\`\`\n`,
      'utf8',
    );
  }

  if (state.refVideo && fs.existsSync(path.join(projectDir, state.refVideo))) {
    runCmd('node', [
      path.join(suiteRoot, 'scripts', 'style-learner.mjs'), 'compare',
      '--ref', path.join(projectDir, state.refVideo),
      '--video', renderIn,
      '--out', path.join(demoDir, `compare-vs-ref-${verTag}.jpg`),
    ]);
    // v2.7: so CHUYỂN ĐỘNG khung-theo-khung (ý tưởng từ reanimate) — không đạt chỉ CẢNH BÁO, không chặn dây chuyền
    const motionDir = path.join(demoDir, `motion-vs-ref-${verTag}`);
    console.log(`\n[Stage 5: motion-compare] So nhịp chuyển động bản dựng với video gốc...`);
    const mc = runCmd('node', [
      path.join(suiteRoot, 'scripts', 'motion-compare.mjs'),
      '--ref', path.join(projectDir, state.refVideo),
      '--video', renderIn,
      '--out', motionDir,
    ]);
    const motionReport = path.join(motionDir, 'report.md');
    state.motionCompare = state.motionCompare || {};
    try {
      const mj = JSON.parse(fs.readFileSync(path.join(motionDir, 'report.json'), 'utf8'));
      state.motionCompare[verTag] = { verdict: mj.verdict, timingErrorMs: mj.timingErrorMs, matchedRatio: mj.events?.matchedRatio, meanMismatch: mj.meanMismatch, mode: mj.mode, regions: (mj.regions || []).length, easingDiff: (mj.regions || []).flatMap((g) => g.events.filter((e) => e.sameEasingFamily === false).map((e) => `vùng ${g.id}@${e.refSec[0]}s ${e.easingRef.family}→${e.easingClone.family}`)), report: path.relative(projectDir, motionReport).replace(/\\/g, '/') };
    } catch {
      state.motionCompare[verTag] = { verdict: 'LỖI ĐO', report: null };
    }
    if (mc !== 0) {
      console.warn(`[CẢNH BÁO] Chuyển động chưa khớp gốc (${mc === 3 ? 'CHƯA ĐẠT' : 'lỗi khi đo'}) — xem ${motionReport}`);
      console.warn('           reference-clone: sửa đoạn lệch nhất → render lại → pipe:demo (tối đa 5 vòng), rồi báo phần còn lệch.');
    }
  }

  state.demoVersion = nextVer;
  state.approved = false;
  delete state.approvedBy;
  if (state.editorTimeline) state.editorTimeline.useEdited = false;
  setStage(state, 'demo', 'AWAITING_APPROVAL', `Đã xuất demo-${verTag}.mp4 + storyboard-${verTag}.jpg — chờ khách duyệt (pipe:approve)`);
  saveState(projectDir, state);

  console.log(`\n=== ĐÃ XUẤT BẢN DEMO ${verTag.toUpperCase()} ===`);
  console.log(`Video Demo : ${demoOut}`);
  console.log(`Storyboard : ${boardOut}`);
  const mcv = state.motionCompare?.[verTag];
  if (mcv) console.log(`Chuyển động: ${mcv.verdict}${mcv.timingErrorMs != null ? ` — sai số ${mcv.timingErrorMs} ms` : ''} (${mcv.report || 'không có báo cáo'})`);
  console.log(`Feedback   : ${fbOut}`);
  const prep = prepareEditorTimeline(projectDir, state);
  const qcCode = runVideoQc(projectDir, state, renderIn, verTag);
  if (qcCode || hasFlag('--no-qc')) {
    setStage(state,'demo',qcCode ? 'FAILED' : 'UNCHECKED','Chưa thể duyệt. Cần bản demo qua kiểm tra.');
    saveState(projectDir,state);
    if (qcCode) process.exit(qcCode);
    console.warn('Bản xem thử chưa kiểm tra, không dùng để duyệt.');
    return;
  }
  guard(() => review.recordDemo(projectDir,state,renderIn));
  saveState(projectDir,state);
  console.log(`\nKhách DUYỆT : npm run pipe:approve -- --project ${state.projectName} --gate demo --version ${nextVer} --note "<lời duyệt>" [--learn-rule "<bài học>"]`);
  console.log(`Khách SỬA   : npm run pipe:revise -- --project ${state.projectName} --note "[00:12] ...; [01:05] ..."   (tự học vào LESSONS.md + skill, rồi dựng v${nextVer + 1})`);
  if (prep.ok) console.log(`CHỈNH TAY   : npm run pipe:edit -- --project ${state.projectName}   (hoặc bấm đúp editor.cmd — dự án này nằm đầu danh sách) → chỉnh → bấm "Xuất hoàn thiện"`);
}

// ============================================================================
// XƯỞNG DỰNG: sau mỗi demo tự chuẩn bị timeline để chỉnh tay (lỗi chỉ cảnh báo, không chặn demo)
// ============================================================================
// Giữ demo để tra lỗi. Chỉ cho duyệt sau khi video-qc.py trả về báo cáo hợp lệ.
function runVideoQc(projectDir, state, video, verTag) {
  if (hasFlag('--no-qc') && !verTag.startsWith('edit-')) return 0;
  const out = path.join(projectDir, STAGE_DIRS.demo, `qc-${verTag}`);
  const suppliedClean = getArg('--clean');
  const clean = suppliedClean ? path.resolve(suppliedClean) : path.join(projectDir, 'editor', 'media', 'clean-picture.mp4');
  if (suppliedClean && !fs.existsSync(clean)) throw Error('Thiếu video chưa chèn phụ đề: ' + clean);
  const script = review.reference(projectDir) || path.join(projectDir, STAGE_DIRS.research, 'voice-script.txt');
  // hình sạch phải thuộc đúng lượt render này, không thì trừ khung sẽ ra số sai
  const cleanOk = !verTag.startsWith('edit-') && fs.existsSync(clean) && (suppliedClean || fs.statSync(clean).mtimeMs >= fs.statSync(video).mtimeMs);
  console.log('\n[Kiểm tra video] Vùng an toàn, phụ đề đè hình, khung đen, khoảng lặng, nghe lại so với kịch bản...');
  const args = [path.join(suiteRoot, 'scripts', 'video-qc.py'), '--video', video, '--out', out];
  if (cleanOk) args.push('--clean', clean);
  if (fs.existsSync(script)) args.push('--script', script);
  const r = spawnSync(pythonBin, args, { cwd: suiteRoot, stdio: 'inherit' });
  let verdict;
  try { verdict = JSON.parse(fs.readFileSync(path.join(out, 'qc-video.json'), 'utf8')).ketLuan; } catch {}
  const code = r.status === 3 || verdict === 'CHƯA ĐẠT' ? 3
    : r.status === 0 && ['ĐẠT', 'CÓ CẢNH BÁO'].includes(verdict) ? 0 : 1;
  state.videoQc = { ...(state.videoQc || {}), [verTag]: code === 0 ? verdict : code === 3 ? 'CHƯA ĐẠT' : 'LỖI ĐO' };
  saveState(projectDir, state);
  if (code !== 0) console.warn(`[CẢNH BÁO] ${code === 3 ? 'Có mục CHƯA ĐẠT: sửa rồi dựng lại trước khi gửi khách' : 'Chưa kiểm tra được video'} — xem ${out}`);
  return code;
}

// Mục đích dùng do chủ kênh khai ở studio-library/voice-use.json ("personal" | "commercial"); không có file = coi như thương mại
function voiceUse() {
  try { return JSON.parse(fs.readFileSync(path.join(studioLibDir, 'voice-use.json'), 'utf8')).use; } catch { return 'commercial'; }
}

// Giọng từ mô hình cấm thương mại (OmniVoice CC-BY-NC) → chỉ xuất master/bàn giao khi chủ kênh khai dùng cá nhân
function nonCommercialVoice(projectDir) {
  const dir = path.join(projectDir, STAGE_DIRS.audio);
  if (!fs.existsSync(dir)) return null;
  for (const n of fs.readdirSync(dir)) {
    if (!n.endsWith('.license.json')) continue;
    try { const j = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')); if (j.commercial === false) return { file: n, ...j }; } catch { return { file: n, engine: 'không đọc được thẻ giấy phép' }; }
  }
  return null;
}

function prepareEditorTimeline(projectDir, state) {
  const cli = path.join(suiteRoot, 'scripts', 'editor-cli.mjs');
  if (hasFlag('--no-editor') || !fs.existsSync(cli)) return { ok: false };
  if (!fs.existsSync(path.join(suiteRoot, 'apps', 'editor', 'node_modules', '@remotion', 'renderer'))) {
    console.log('\n[Xưởng Dựng] Chưa cài thư viện trình edit — chạy "npm run editor" một lần để cài, rồi "npm run pipe:edit".');
    return { ok: false };
  }
  console.log('\n[Xưởng Dựng] Chuẩn bị timeline để chỉnh tay (hình sạch + giọng + phụ đề + SFX + nhạc tách track)...');
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [cli, 'prepare', '--project', state.projectName, '--quiet'], { cwd: suiteRoot, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const sec = Math.round((Date.now() - t0) / 1000);
  const out = `${r.stdout || ''}`.trim();
  const logFile = path.join(projectDir, 'editor', 'prepare.log');
  try { fs.mkdirSync(path.dirname(logFile), { recursive: true }); fs.writeFileSync(logFile, `${new Date().toISOString()} exit ${r.status}\n${out}\n${r.stderr || ''}${r.error ? `\n${r.error.message}` : ''}`); } catch {}
  if (r.status !== 0) {
    const msg = `${r.stderr || ''}`.split('\n').find((l) => /LỖI|Error|error/.test(l)) || `${r.stderr || out}`.trim().split('\n').slice(-2).join(' ');
    console.warn(`[CẢNH BÁO] Chưa chuẩn bị được timeline (${sec}s): ${msg.trim()} — chi tiết: ${path.relative(suiteRoot, logFile)}`);
    console.warn('           Demo vẫn dùng bình thường. Thử lại: npm run editor:import -- --project ' + state.projectName);
    return { ok: false };
  }
  if (out) console.log(out.split('\n').map((l) => `  ${l}`).join('\n'));
  console.log(`  (thêm ${sec}s vào lượt demo)`);
  // editor-cli đã ghi preparedForDemo vào pipeline.state.json → nạp lại để không ghi đè
  Object.assign(state, loadState(projectDir));
  return { ok: true };
}


// ============================================================================
// GIỌNG ĐỌC → faster-whisper → sceneBounds → props.json (module dữ liệu tập)
// ============================================================================
function convertVoice(source, dest) {
  if (runCmd('ffmpeg', ['-y', '-v', 'error', '-i', source, '-ar', '48000', '-ac', '2', dest])) {
    throw new Error('Không chuyển được giọng đọc: ' + source);
  }
}

function findVoice(projectDir) {
  return (
    findFirstFile(path.join(projectDir, STAGE_DIRS.audio), ['voice.wav', 'voice.mp3', 'voice.m4a']) ||
    findFirstFile(path.join(projectDir, STAGE_DIRS.intake, 'voiceover'), ['.wav', '.mp3', '.m4a']) ||
    findFirstFile(path.join(projectDir, STAGE_DIRS.intake, 'voice'), ['.wav', '.mp3', '.m4a'])
  );
}

function runAlign(projectDir, state, forceAlign = false) {
  const episode = path.join(projectDir, STAGE_DIRS.research, 'episode.json');
  if (state.track === 'trading-chart' || state.track === 'cartoon-edutainment') {
    // Trading Chart: chỉ cần words.json (mốc từ); trading:build tự căn kịch bản + giải mốc + kiểm tra
    const audioDir = path.join(projectDir, STAGE_DIRS.audio);
    fs.mkdirSync(audioDir, { recursive: true });
    const voiceSrc = findVoice(projectDir);
    const voiceWav = path.join(audioDir, 'voice.wav');
    const wordsJson = path.join(audioDir, 'words.json');
    if (voiceSrc && path.resolve(voiceSrc) !== path.resolve(voiceWav)) convertVoice(voiceSrc, voiceWav);
    state.hasVoice = fs.existsSync(voiceWav);
    if (state.hasVoice && (forceAlign || !fs.existsSync(wordsJson) || fs.statSync(wordsJson).mtimeMs < fs.statSync(voiceWav).mtimeMs)) {
      const lc = readLocalConfig();
      const code = runCmd(pythonBin, [path.join(suiteRoot, 'scripts', 'voice-align.py'), '--audio', voiceWav, '--out', wordsJson, '--model', getArg('--model', lc.whisperModel || 'small'), '--device', getArg('--device', lc.whisperDevice || 'auto')]);
      if (code !== 0 && state.track === 'cartoon-edutainment') {
        console.warn('[align] Chưa lấy được mốc từ. Track 11 dùng Rhubarb cho khẩu hình.');
        return null;
      }
      if (code !== 0) console.warn('[align] faster-whisper lỗi/thiếu → trading:build sẽ dùng mốc ước lượng từ voice-script.txt.');
    }
    if (state.track === 'cartoon-edutainment') {
      return fs.existsSync(wordsJson) ? wordsJson : null;
    }
    console.log(state.hasVoice ? `[align] words.json: ${wordsJson}` : '[align] Chưa có giọng → trading:build ước lượng mốc từ voice-script.txt.');
    return null;
  }
  if (!fs.existsSync(episode)) {
    console.log('[align] Chưa có 01-research-style/episode.json — bỏ qua khớp giọng.');
    return null;
  }
  const audioDir = path.join(projectDir, STAGE_DIRS.audio);
  fs.mkdirSync(audioDir, { recursive: true });
  // Lời đọc gộp từ episode.json → dùng cho vieneu-tts-voice (1 giọng cố định) hoặc người thu âm
  try {
    const ep = JSON.parse(fs.readFileSync(episode, 'utf8'));
    const lines = ((ep.config ?? ep).scenes || []).map(sc => sc.voiceText ||
      (sc.captions || []).map(c => c.words.join(' ')).join(' ')).filter(Boolean);
    const original = review.verifyLines(projectDir,lines);
    if (!original && lines.length) fs.writeFileSync(path.join(projectDir, STAGE_DIRS.research, 'voice-script.txt'), lines.join('\n') + '\n', 'utf8');
  } catch (e) {
    console.error('[align] Không thể khớp lời: ' + e.message);
    process.exit(1);
  }
  const voiceSrc = findVoice(projectDir);
  const voiceWav = path.join(audioDir, 'voice.wav');
  const wordsJson = path.join(audioDir, 'words.json');
  if (voiceSrc && path.resolve(voiceSrc) !== path.resolve(voiceWav)) {
    // Chỉ đổi định dạng 48 kHz stereo — KHÔNG atempo, KHÔNG nén
    convertVoice(voiceSrc, voiceWav);
  }
  const hasVoice = fs.existsSync(voiceWav);
  if (hasVoice && (forceAlign || !fs.existsSync(wordsJson) || fs.statSync(wordsJson).mtimeMs < fs.statSync(voiceWav).mtimeMs)) {
    const py = pythonBin;
    // Mô hình mặc định: small (CPU int8, ~0,9× thời lượng giọng trên máy GTX 1050/CPU). Bản chốt/clone: --model medium
    // (~3,3× thời lượng, ít nhận sai hơn). Đặt cố định: workspace.local.json › whisperModel / whisperDevice.
    const lc = readLocalConfig();
    const model = getArg('--model', lc.whisperModel || 'small');
    const device = getArg('--device', lc.whisperDevice || 'auto');
    console.log(`[align] faster-whisper model=${model} device=${device}...`);
    const code = runCmd(py, [path.join(suiteRoot, 'scripts', 'voice-align.py'), '--audio', voiceWav, '--out', wordsJson, '--model', model, '--device', device]);
    if (code !== 0) console.warn('[align] faster-whisper lỗi/thiếu (pip install faster-whisper) → dùng ước lượng nhịp đọc.');
  }
  const propsOut = path.join(projectDir, STAGE_DIRS.render, 'props.json');
  const boundsOut = path.join(projectDir, STAGE_DIRS.render, 'sceneBounds.json');
  const args = [path.join(suiteRoot, 'scripts', 'scene-bounds.mjs'), '--episode', episode, '--out', propsOut, '--bounds', boundsOut];
  if (hasVoice && fs.existsSync(wordsJson) && fs.statSync(wordsJson).mtimeMs >= fs.statSync(voiceWav).mtimeMs) args.push('--words', wordsJson);
  else if (hasVoice) args.push('--audio-duration', String(Number(probeVideo(voiceWav)?.format?.duration || 0).toFixed(3)));
  const code = runCmd('node', args);
  if (code !== 0) process.exit(code);
  state.hasVoice = hasVoice;
  return propsOut;
}

/** Chuẩn bị public/ của engine: SFX + BGM + voice, rồi ghi audio vào props */
function prepareEngineAudio(projectDir, engineDir, propsPath, state) {
  if (runCmd('node', [path.join(suiteRoot, 'tracks', '01-remotion-social', 'scripts', 'sync-public.mjs')], engineDir)) throw new Error('Không chuẩn bị được âm thanh.');
  const pub = path.join(engineDir, 'public');
  fs.mkdirSync(path.join(pub, 'audio'), { recursive: true });
  const voiceWav = path.join(projectDir, STAGE_DIRS.audio, 'voice.wav');
  if (fs.existsSync(voiceWav)) fs.copyFileSync(voiceWav, path.join(pub, 'audio', 'voice.wav'));
  const clientBgm =
    findFirstFile(path.join(projectDir, STAGE_DIRS.audio), ['bgm.wav', 'bgm.mp3', 'bgm.m4a']) ||
    findFirstFile(path.join(projectDir, STAGE_DIRS.intake, 'sound'), ['.mp3', '.wav', '.m4a']);
  if (clientBgm && runCmd('ffmpeg', ['-y', '-v', 'error', '-i', clientBgm, '-ar', '48000', '-ac', '2', path.join(pub, 'audio', 'bgm.wav')])) {
    throw new Error('Không chuyển được nhạc nền: ' + clientBgm);
  }
  const sfxDir = path.join(pub, 'sfx');
  const availableSfx = fs.existsSync(sfxDir) ? fs.readdirSync(sfxDir).filter((f) => f.endsWith('.wav')).map((f) => f.replace(/\.wav$/, '')) : [];
  const props = JSON.parse(fs.readFileSync(propsPath, 'utf8'));
  const cfg = props.config ?? props;
  cfg.audio = {
    bgmVolume: 0.16,
    bgmDuckVolume: 0.07,
    autoSfx: true,
    ...(cfg.audio || {}),
    voiceSrc: fs.existsSync(voiceWav) ? 'audio/voice.wav' : undefined,
    bgmSrc: fs.existsSync(path.join(pub, 'audio', 'bgm.wav')) ? 'audio/bgm.wav' : undefined,
    availableSfx,
  };
  fs.writeFileSync(propsPath, JSON.stringify(props.config ? props : { config: cfg }, null, 2) + '\n', 'utf8');
  state.audioEmbedded = true;
  return { availableSfx: availableSfx.length, voice: Boolean(cfg.audio.voiceSrc), bgm: Boolean(cfg.audio.bgmSrc) };
}

// ============================================================================
// COMMAND: new
// ============================================================================
if (command === 'new') {
  maybeAutoUpdateSkills();
  const rawName = getArg('--name');
  const wantStyle = getArg('--style');
  const styleEntry = wantStyle ? findStyle(loadCatalog(), wantStyle) : null;
  const trackId = getArg('--track', styleEntry?.track || 'editorial-mascot');
  const styleId = resolveStyleAlias(styleEntry?.styleId || wantStyle || (trackId === 'editorial-mascot' ? 'editorial-mascot-paper' : null));
  const title = getArg('--title', rawName || 'Dự án Video Mới');
  const refVideo = getArg('--ref');

  if (!rawName || !config.tracks[trackId]) {
    console.error('Cách dùng: npm run pipe:new -- --name <ten-du-an> --track <huong-edit> [--style <style-id>] [--title "..."] [--ref <video.mp4>]');
    console.error('Các hướng edit:', Object.keys(config.tracks).join(', '));
    process.exit(1);
  }

  if (styleEntry && styleEntry.track !== trackId && trackId !== 'reference-remake') {
    console.error(`Phong cách ${styleEntry.id} (${styleEntry.label}) thuộc hướng ${styleEntry.track}, không phải ${trackId}.`);
    console.error(`Dùng: npm run pipe:new -- --name ${rawName} --track ${styleEntry.track} --style ${styleEntry.id}`);
    process.exit(1);
  }

  const safeName = rawName.replace(/[^a-zA-Z0-9_-]/g, '-');
  const projectDir = path.join(projectsBase, safeName);
  if (fs.existsSync(projectDir)) {
    console.error(`Dự án đã tồn tại: ${projectDir}`);
    process.exit(1);
  }

  const track = config.tracks[trackId];
  fs.mkdirSync(projectDir, { recursive: true });

  for (const sub of Object.values(STAGE_DIRS)) {
    fs.mkdirSync(path.join(projectDir, sub), { recursive: true });
  }
  for (const sub of INTAKE_SUBS) {
    fs.mkdirSync(path.join(projectDir, STAGE_DIRS.intake, sub), { recursive: true });
  }
  for (const sub of ['raw-svg', 'clean-svg', 'cards', 'mascot']) {
    fs.mkdirSync(path.join(projectDir, STAGE_DIRS.assets, sub), { recursive: true });
  }

  // Copy reference video into 00-intake/reference/ if passed via --ref
  if (refVideo && fs.existsSync(path.resolve(refVideo))) {
    const absRef = path.resolve(refVideo);
    fs.copyFileSync(absRef, path.join(projectDir, STAGE_DIRS.intake, 'reference', path.basename(absRef)));
  }

  // Copy engine template into 04-build-render/engine
  const engineSrc = path.join(suiteRoot, track.engineDir);
  const engineDest = path.join(projectDir, STAGE_DIRS.render, 'engine');
  fs.cpSync(engineSrc, engineDest, {
    recursive: true,
    filter: (src) => {
      const base = path.basename(src);
      return base !== 'node_modules' && base !== 'out';
    },
  });

  const srcNm = path.join(engineSrc, 'node_modules');
  const destNm = path.join(engineDest, 'node_modules');
  if (fs.existsSync(srcNm) && !fs.existsSync(destNm)) {
    try {
      fs.symlinkSync(srcNm, destNm, process.platform === 'win32' ? 'junction' : 'dir');
    } catch {
      // fallback to template engineDir
    }
  }

  fs.writeFileSync(
    path.join(projectDir, STAGE_DIRS.intake, 'brief.md'),
    `# Brief Dự án: ${title}\n\n- **Mã dự án:** \`${safeName}\`\n- **Hướng Edit:** \`${trackId}\` (${track.label})\n- **Hồ sơ Phong cách:** \`${styleId || '(tự học từ video mẫu)'}\`\n\n## Thả nguyên liệu đầu vào vào đúng 8 thư mục con trong \`00-intake/\`:\n1. \`footage/\` — Video quay thô, B-roll, màn hình quay\n2. \`sound/\` — Nhạc nền (BGM), hiệu ứng âm thanh (SFX)\n3. \`voice/\` — Giọng thu trực tiếp\n4. \`script/\` — Kịch bản chữ (.md, .txt, .docx)\n5. \`voiceover/\` — File đọc lời bình hoàn chỉnh (.wav, .mp3)\n6. \`fonts/\` — Font chữ thương hiệu (.ttf, .otf)\n7. \`vfx-sfx-notes/\` — Ghi chú yêu cầu hiệu ứng VFX/SFX/Effect\n8. \`reference/\` — Video mẫu để AI tự học phong cách vào \`style-library/\` & \`studio-library/\`\n\nSau khi thả nguyên liệu, chạy: \`npm run pipe:intake -- --project ${safeName}\`\n`,
    'utf8',
  );

  fs.writeFileSync(
    path.join(projectDir, STAGE_DIRS.research, 'script.md'),
    `# Kịch bản: ${title}\n\n## 1. Hook (0–3s)\n...\n\n## 2. Demo / Bằng chứng (3–15s)\n...\n\n## 3. Nội dung chính (15–45s)\n...\n\n## 4. Chốt & CTA (3–5s cuối)\n...\n`,
    'utf8',
  );

  if (trackId === 'trading-chart') {
    // Tập mẫu trading-episode.json + voice-script.txt (AI chỉ sửa 2 file này, KHÔNG sửa engine)
    runCmd('node', [path.join(suiteRoot, 'scripts', 'trading-chart.mjs'), 'new', '--project', projectDir]);
  }

  if (trackId === 'editorial-mascot') {
    // Module dữ liệu tập (< 400 dòng): AI chỉ sửa file này, KHÔNG sửa engine
    const starter = {
      kickerTag: 'MẸO AI',
      kickerTopic: title,
      brandName: 'Tên kênh',
      brandHandle: '@ten_kenh',
      outroDurationSec: 2.5,
      audio: { bgmVolume: 0.16, bgmDuckVolume: 0.07, autoSfx: true },
      scenes: [
        {
          id: 'hook',
          voiceText: 'Câu hook vào thẳng nỗi đau trong 3 giây đầu.',
          headlineLine1: 'Câu hook ngắn',
          headlineLine2Italic: 'đánh trúng nỗi đau?',
          mascotPose: 'shocked',
          mascotBeats: [{ atSec: 1.5, pose: 'confused' }],
          stage: { type: 'hero-card', title: 'Vấn đề người xem gặp', lines: ['Một dòng mô tả ngắn'], highlightText: 'Điểm nhấn 6–10 chữ', stamp: { text: 'SAI RỒI', tone: 'danger', delaySec: 1.0 } },
        },
        {
          id: 'proof',
          voiceText: 'Bằng chứng hoặc so sánh đúng sai rõ ràng.',
          headlineLine1: '1. So sánh nhanh',
          headlineLine2Italic: 'đúng và sai',
          mascotPose: 'thinking',
          mascotBeats: [{ atSec: 1.6, pose: 'pointing' }],
          stage: { type: 'compare', stepCurrent: 1, stepTotal: 3, wrongText: 'Cách làm sai phổ biến', rightText: 'Cách làm đúng', rightSubtext: 'Kết quả đo được' },
        },
        {
          id: 'demo',
          voiceText: 'Chạy một câu lệnh là xong.',
          headlineLine1: '2. Làm thử',
          headlineLine2Italic: 'trong 1 lệnh',
          mascotPose: 'laptop',
          stage: { type: 'terminal', badge: 'Terminal', command: 'npm run demo', outputLines: ['✓ Bước 1 xong', '✓ Bước 2 xong'], pill: { text: 'Dưới 1 phút', tone: 'success' } },
        },
        {
          id: 'cta',
          voiceText: 'Lưu lại và theo dõi để xem mẹo tiếp theo.',
          headlineLine1: 'Lưu lại ngay,',
          headlineLine2Italic: 'dùng cho lần sau',
          mascotPose: 'thumbs-up',
          stage: { type: 'checklist', items: ['Ý chính 1', 'Ý chính 2', 'Ý chính 3'] },
        },
      ],
    };
    fs.writeFileSync(path.join(projectDir, STAGE_DIRS.research, 'episode.json'), JSON.stringify(starter, null, 2) + '\n', 'utf8');
  }

  if (trackId === 'cartoon-edutainment') {
    const starter = {
      title,
      channelBadge: 'NA & MÍT',
      fps: 30,
      width: 1080,
      height: 1920,
      autoSfx: true,
      bgmVolume: 0.07,
      poseNeeds: {},
      scenes: [
        {
          id: 'hook',
          kind: 'dialogue_two_shot',
          durationSec: 3.5,
          bgPreset: 'studio',
          bgBlur: 3.5,
          framing: 'full_body',
          cameraPan: 'zoom_in',
          transitionOut: 'none',
          speaker: 'cau',
          captionStyle: 'karaoke',
          caption: 'Giá tăng sốc như vậy mà anh vẫn bình tĩnh được sao?',
          cungBeats: [{ atSec: 0, gesture: 'still' }, { atSec: 1.8, gesture: 'reach', gestureSec: 1.0 }],
          cauBeats: [{ atSec: 0, gesture: 'ask', gestureSec: 1.4 }, { atSec: 1.8, gesture: 'point', gestureSec: 1.1 }],
        },
        {
          id: 'explain',
          kind: 'explainer_prop_board',
          durationSec: 3.5,
          bgPreset: 'market',
          bgBlur: 3.5,
          framing: 'full_body',
          speaker: 'cung',
          headline: 'NHÌN KỸ CUNG - CẦU 3 QUÝ',
          captionStyle: 'karaoke',
          caption: 'Cứ nhìn thẳng vào số liệu sản lượng 3 quý này là rõ ngay.',
          cungBeats: [{ atSec: 0, gesture: 'reach', gestureSec: 1.2 }],
          chartData: [
            { label: 'QUÝ 1', value: 48, color: '#38BDF8' },
            { label: 'QUÝ 2', value: 72, color: '#FACC15' },
            { label: 'QUÝ 3', value: 96, color: '#F87171' },
          ],
        },
        {
          id: 'outro',
          kind: 'cartoon_outro',
          durationSec: 2.5,
          bgPreset: 'warm',
          framing: 'full_body',
          speaker: 'cung',
          ctaText: 'THEO DÕI CUNG & CẦU',
          caption: 'Bấm theo dõi để đón tập tiếp theo nhé!',
        },
      ],
    };
    fs.writeFileSync(path.join(projectDir, STAGE_DIRS.research, 'episode.json'), JSON.stringify(starter, null, 2) + '\n', 'utf8');
  }

  const state = {
    schemaVersion: 3,
    gates: {},
    projectName: safeName,
    title,
    track: trackId,
    trackLabel: track.label,
    styleId: styleId || null,
    ...(styleEntry ? { styleKey: styleEntry.id } : {}),
    styleSearchRequired: true,
    editorMode: null,
    demoVersion: 0,
    approved: false,
    engineDir: track.engineDir,
    activeSkills: track.skills,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    stages: {
      intake: { status: 'PENDING', note: 'Thả nguyên liệu vào 00-intake/ rồi chạy pipe:intake', updatedAt: null },
      research: { status: 'PENDING', note: 'Nghiên cứu/học phong cách & viết 01-research-style/script.md', updatedAt: null },
      assets: { status: 'PENDING', note: 'Chạy SVGO + Satori (hoặc lấy bù từ studio-library/)', updatedAt: null },
      audio: { status: 'PENDING', note: 'Kiểm tra Voice/BGM (hoặc tạo TTS nếu thiếu)', updatedAt: null },
      render: { status: 'PENDING', note: 'Render video thô -> 04-build-render/rendered.mp4', updatedAt: null },
      demo: { status: 'PENDING', note: 'Xuất Demo gửi khách duyệt (pipe:demo) -> xác nhận (pipe:approve)', updatedAt: null },
      master: { status: 'LOCKED', note: 'Đang khóa chờ duyệt Demo (pipe:approve)', updatedAt: null },
      deliver: { status: 'LOCKED', note: 'Đang khóa chờ hoàn tất Master & QC Gate', updatedAt: null },
    },
  };
  saveState(projectDir, state);
  const ready = styleEntry ? noteStyleChoice(projectDir, styleEntry, styleEntry.label, 'Chỉ định phong cách khi tạo dự án') : null;

  console.log('=== ĐÃ KHỞI TẠO DỰ ÁN TRÊN DÂY CHUYỀN 8 CÔNG ĐOẠN ===');
  console.log(`Dự án      : ${projectDir}`);
  console.log(`Hướng Edit : ${trackId} — ${track.label}`);
  console.log(`Phong cách : ${styleEntry?.label || styleId || '(chưa gắn)'}${ready ? ` · ${ready.level}${ready.missing.length ? `: ${ready.missing.join('; ')}` : ''}` : ''}`);
  if (!styleEntry) console.log(`  Trước Cổng 1: npm run -s style:find -- "<mô tả phong cách>" --project ${safeName}`);
  printLessons(state);
  console.log('\nBước tiếp theo:');
  console.log(`  1. Kiểm kê 8 đầu vào : npm run pipe:intake -- --project ${safeName}`);
  console.log(`  2. Xem bảng tiến độ  : npm run pipe:status -- --project ${safeName}`);
  process.exit(0);
}

// ============================================================================
// COMMAND: intake
// ============================================================================
if (command === 'intake') {
  const name = getArg('--project');
  if (!name) {
    console.error('Cách dùng: npm run pipe:intake -- --project <ten-du-an>');
    process.exit(1);
  }
  const projectDir = path.join(projectsBase, name);
  const state = loadState(projectDir);
  runIntakeScan(projectDir, state);
  checkContentStyle(projectDir, state);
  printLessons(state);
  process.exit(0);
}

// ============================================================================
// COMMAND: align
// ============================================================================
if (command === 'check-plan') {
  const dir = path.resolve(getArg('--dir') || '.');
  guard(() => review.requireGate(loadState(dir),'plan'));
  process.exit(0);
}

if (command === 'align') {
  const name = getArg('--project');
  if (!name) {
    console.error('Cách dùng: npm run pipe:align -- --project <ten-du-an> [--force]');
    process.exit(1);
  }
  const projectDir = path.join(projectsBase, name);
  const state = loadState(projectDir);
  guard(() => review.requireGate(state,'plan'));
  const out = runAlign(projectDir, state, hasFlag('--force'));
  review.refresh(projectDir,state);
  if (out) setStage(state, 'audio', 'DONE', state.track === 'cartoon-edutainment' ? 'Đã đọc 03-audio-voice/words.json' : `sceneBounds khớp giọng -> 04-build-render/props.json${state.hasVoice ? '' : ' (ước lượng, chưa có voice)'}`);
  saveState(projectDir, state);
  process.exit(0);
}

// ============================================================================
// COMMAND: demo
// ============================================================================
if (command === 'demo') {
  const name = getArg('--project');
  if (!name) {
    console.error('Cách dùng: npm run pipe:demo -- --project <ten-du-an>');
    process.exit(1);
  }
  const projectDir = path.join(projectsBase, name);
  const state = loadState(projectDir);
  requireFeedback(projectDir, state);
  generateClientDemo(projectDir, state);
  process.exit(0);
}

// ============================================================================
// COMMAND: revise (Khách yêu cầu SỬA → ghi feedback-vN.md + TỰ HỌC + mở vòng Demo kế tiếp)
// ============================================================================
if (command === 'revise') {
  const name = getArg('--project');
  const noteArg = getArg('--note');
  const skillArg = getArg('--skill');
  if (!name) {
    console.error('Cách dùng: npm run pipe:revise -- --project <ten-du-an> --note "[00:12] ...; [01:05] ..." [--skill <ten-skill>]');
    console.error('  (không --note → đọc mục "Ghi chú chỉnh sửa" trong 05-client-demo/feedback-vN.md mới nhất)');
    process.exit(1);
  }
  const projectDir = path.join(projectsBase, name);
  const state = loadState(projectDir);
  const ver = `v${state.demoVersion || 1}`;
  const fbFile = path.join(projectDir, STAGE_DIRS.demo, `feedback-${ver}.md`);
  if (noteArg) {
    const items = noteArg.split(/\s*;\s*|\s+(?=\[\d{1,2}:\d{2})/).filter(Boolean);
    fs.mkdirSync(path.dirname(fbFile), { recursive: true });
    let md = fs.existsSync(fbFile) ? fs.readFileSync(fbFile, 'utf8') : `# Nhật ký Duyệt Khách — Demo ${ver} (${state.projectName})\n\n## Ghi chú chỉnh sửa của khách (theo timecode)\n`;
    md = md.replace(/\n- \[00:00\] \.\.\.\n/, '\n');
    const add = items.map((x) => `- ${x}`).join('\n') + '\n';
    const hdr = md.match(/## Ghi chú chỉnh sửa[^\n]*\n/);
    if (hdr) {
      // Chèn cuối danh sách ghi chú (trước mục ## kế tiếp), giữ đúng thứ tự thời gian
      const startIdx = hdr.index + hdr[0].length;
      const nextIdx = md.indexOf('\n## ', startIdx);
      const cut = nextIdx === -1 ? md.length : nextIdx + 1;
      const head = md.slice(0, cut).replace(/\n*$/, '\n');
      md = `${head}${add}${nextIdx === -1 ? '' : '\n'}${md.slice(cut)}`;
    } else {
      md = `${md}\n## Ghi chú chỉnh sửa của khách (theo timecode)\n${add}`;
    }
    md = md.replace('ĐANG CHỜ DUYỆT (AWAITING_APPROVAL)', 'YÊU CẦU SỬA (REVISION_REQUESTED)');
    fs.writeFileSync(fbFile, md, 'utf8');
  }
  const code = runCmd('node', [
    path.join(suiteRoot, 'scripts', 'feedback-learn.mjs'), 'add',
    '--project', name, '--version', ver,
    ...(noteArg ? ['--note', noteArg] : []),
    ...(skillArg ? ['--skill', skillArg] : []),
  ]);
  if (code !== 0) process.exit(code);
  const fresh = loadState(projectDir); // feedback-learn đã ghi feedbackLog / paramOverrides
  review.resetDemo(fresh);
  setStage(fresh, 'demo', 'REVISION_REQUESTED', `Khách yêu cầu sửa ${ver} — đã tự học vào LESSONS.md; dựng lại rồi xuất v${(fresh.demoVersion || 1) + 1}`);
  if (fresh.stages.render) setStage(fresh, 'render', 'READY', 'Dựng lại theo feedback (đọc paramOverrides + bài học bắt buộc trước khi sửa module dữ liệu)');
  saveState(projectDir, fresh);
  console.log(`\n=== ĐÃ GHI FEEDBACK ${ver.toUpperCase()} & TỰ HỌC ===`);
  console.log(`Feedback   : ${fbFile}`);
  console.log(`Thông số đã chỉnh: ${Object.keys(fresh.paramOverrides || {}).join(', ') || '(không có thông số đo được)'}`);
  console.log(`Tiếp theo  : sửa module dữ liệu tập → npm run pipe:run -- --project ${name} --stage render,demo  (ra demo-v${(fresh.demoVersion || 1) + 1})`);
  process.exit(0);
}

// ============================================================================
// COMMAND: approve
// ============================================================================
// ============================================================================
// COMMAND: edit (mở Xưởng Dựng đúng dự án; chưa có timeline thì chuẩn bị trước)
// ============================================================================
if (command === 'edit') {
  const name = getArg('--project');
  if (!name) { console.error('Cách dùng: npm run pipe:edit -- --project <ten-du-an>'); process.exit(1); }
  const r = spawnSync(process.execPath, [path.join(suiteRoot, 'scripts', 'editor-cli.mjs'), 'open', '--project', name, ...rest.filter((x) => x === '--no-open')], { stdio: 'inherit', cwd: suiteRoot });
  process.exit(r.status ?? 0);
}

// ============================================================================
// COMMAND: finalize-edited — CHỈ máy chủ Xưởng Dựng gọi, sau khi NGƯỜI DÙNG bấm "Xuất hoàn thiện" và xác nhận.
// Bấm nút = người dùng duyệt đúng bản đó. Agent không được tự gọi lệnh này thay người dùng.
// ============================================================================
if (command === 'finalize-edited') {
  const name = getArg('--project');
  const file = getArg('--file');
  const revision = Number(getArg('--revision'));
  if (!name || !file || process.env.VSS_EDITOR_FINALIZE !== '1') {
    console.error('Lệnh nội bộ của Xưởng Dựng: chỉ chạy khi người dùng bấm "Xuất hoàn thiện" trong trình edit.');
    process.exit(1);
  }
  const projectDir = path.join(projectsBase, name);
  const state = loadState(projectDir);
  const rel = path.relative(projectDir, path.resolve(file)).replace(/\\/g, '/');
  if (rel.startsWith('..')) { console.error('File bản chỉnh phải nằm trong dự án'); process.exit(1); }
  guard(() => {
    review.requireDemo(projectDir,state,state.demoVersion);
    const timeline = JSON.parse(fs.readFileSync(path.join(projectDir,'editor/timeline.json'),'utf8'));
    if (timeline.revision !== revision || state.editorTimeline?.preparedForDemo !== state.demoVersion) {
      throw Error('Bản chỉnh không khớp demo hiện tại. Mở lại đúng phiên bản.');
    }
  });
  const qc = runVideoQc(projectDir,state,path.resolve(file),'edit-v' + state.demoVersion + '-r' + revision);
  if (qc) process.exit(qc);
  state.editorTimeline = { ...(state.editorTimeline || {}), useEdited: true, file: rel, revision, finalizedAt: new Date().toISOString() };
  review.approveDemo(projectDir,state,'editor','Xuất hoàn thiện rev ' + revision);
  setStage(state, 'demo', 'APPROVED', `Người dùng bấm "Xuất hoàn thiện" trong Xưởng Dựng (timeline rev ${revision})`);
  setStage(state, 'master', 'READY', 'Đã mở khoá bằng "Xuất hoàn thiện"');
  saveState(projectDir, state);
  const r = spawnSync(process.execPath, [process.argv[1], 'run', '--project', name, '--stage', 'master,deliver', '--no-sync'], { stdio: 'inherit', cwd: suiteRoot });
  process.exit(r.status ?? 0);
}

if (command === 'approve') {
  const name = getArg('--project');
  const note = getArg('--note','').trim();
  const gate = getArg('--gate', 'demo');
  if (!note || !['plan','voice','demo'].includes(gate)) {
    console.error('Cần --gate plan|voice|demo và --note ghi đúng lời duyệt.');
    process.exit(2);
  }
  const learnRule = getArg('--learn-rule');
  if (!name) {
    console.error('Cách dùng: npm run pipe:approve -- --project <ten-du-an> --gate demo --version N --note "..." [--learn-rule "..."]');
    process.exit(1);
  }
  const projectDir = path.join(projectsBase, name);
  const state = loadState(projectDir);

  if (gate !== 'demo') {
    if (gate === 'plan') {
      const miss = searchProblem(projectDir, name);
      if (miss && state.styleSearchRequired) { console.error(`[Phong cách] ${miss}`); process.exit(2); }
      if (miss) console.warn('[Phong cách] Dự án cũ chưa có nhật ký tìm phong cách, vẫn cho duyệt.');
    }
    guard(() => review.approveInput(projectDir,state,gate,note,findVoice(projectDir)));
    if (gate === 'plan') setStage(state,'research','PENDING','Chờ duyệt giọng và bảng cảnh.');
    if (gate === 'voice') setStage(state,'research','DONE','Đã duyệt kế hoạch, giọng và bảng cảnh.');
    saveState(projectDir,state);
    console.log('Đã ghi nhận duyệt ' + (gate === 'plan' ? 'kế hoạch' : 'giọng và bảng cảnh'));
    process.exit(0);
  }
  guard(() => review.requireDemo(projectDir,state,getArg('--version')));
  review.approveDemo(projectDir,state,'chat',note);
  setStage(state, 'demo', 'APPROVED', `Đã chốt Demo v${state.demoVersion || 1}: ${note}`);
  if (state.stages.master?.status === 'LOCKED') {
    setStage(state, 'master', 'READY', 'Đã mở khóa — sẵn sàng chạy Master & QC Gate');
  }

  saveState(projectDir, state);

  if (learnRule) {
    // Tự học: ghi bài học vào LESSONS.md + skill phụ trách + style (feedback-learn)
    const skillArg = getArg('--skill');
    runCmd('node', [
      path.join(suiteRoot, 'scripts', 'feedback-learn.mjs'), 'add',
      '--project', name,
      '--rule', learnRule,
      ...(skillArg ? ['--skill', skillArg] : []),
    ]);
  }

  const tlFile = path.join(projectDir, 'editor', 'timeline.json');
  if (fs.existsSync(tlFile)) {
    try {
      const tl = JSON.parse(fs.readFileSync(tlFile, 'utf8'));
      if (tl.importRevision != null && tl.revision > tl.importRevision && !(state.editorTimeline?.useEdited && state.editorTimeline.revision === tl.revision)) {
        console.warn(`[LƯU Ý] Timeline trong Xưởng Dựng có chỉnh tay (rev ${tl.revision}) chưa "Xuất hoàn thiện" — master sẽ dùng bản demo gốc.`);
        console.warn(`        Muốn dùng bản chỉnh tay: mở npm run pipe:edit -- --project ${name} và bấm "Xuất hoàn thiện".`);
      }
    } catch {}
  }
  console.log(`=== ĐÃ DUYỆT DEMO CHO DỰ ÁN "${name}" ===`);
  console.log(`Mở khóa bước chốt cuối: npm run pipe:run -- --project ${name} --stage master,deliver`);
  process.exit(0);
}

// ============================================================================
// COMMAND: status
// ============================================================================
if (command === 'status') {
  const name = getArg('--project');
  if (!name) {
    console.error('Cách dùng: npm run pipe:status -- --project <ten-du-an>');
    process.exit(1);
  }
  const projectDir = path.join(projectsBase, name);
  const state = loadState(projectDir);

  console.log(`=== TRẠNG THÁI DÂY CHUYỀN: ${state.projectName} (${state.track}) ===`);
  console.log(`Tiêu đề    : ${state.title}`);
  console.log(`Chế độ     : ${state.editorMode || 'chưa kiểm kê (chạy pipe:intake)'}`);
  console.log(`Phong cách : ${state.styleId || '(chưa gắn)'}`);
  console.log('Kế hoạch   : ' + (state.gates.plan ? 'ĐÃ DUYỆT' : 'CHƯA DUYỆT'));
  console.log('Giọng/cảnh : ' + (state.gates.voice ? 'ĐÃ DUYỆT' : 'CHƯA DUYỆT'));
  console.log(`Duyệt Demo : ${state.approved ? `APPROVED${state.approvedBy === 'editor' ? ' qua nút "Xuất hoàn thiện" trong Xưởng Dựng' : ' (Đã mở khóa Master)'}` : `CHƯA DUYỆT (Demo v${state.demoVersion || 0})`}`);
  if (state.demoVersion && !state.renderKey && !state.gates.voice) {
    console.log('Thiếu bản ghi duyệt đầu vào. Xem hướng dẫn Dự án cũ ở Mục C trong MASTER_PROMPT_VI.md.');
  }
  const et = state.editorTimeline;
  console.log(`Xưởng Dựng : ${!et ? 'chưa chuẩn bị (npm run pipe:edit)' : et.useEdited ? `master dùng bản chỉnh tay rev ${et.revision} (${et.file})` : `timeline sẵn sàng cho demo v${et.preparedForDemo ?? '?'} — mở: npm run pipe:edit -- --project ${name}`}\n`);

  const order = ['intake', 'research', 'assets', 'audio', 'render', 'demo', 'master', 'deliver'];
  for (let i = 0; i < order.length; i++) {
    const k = order[i];
    const st = state.stages[k] || { status: 'PENDING', note: '' };
    console.log(`  [${i}] ${k.padEnd(10)} | ${st.status.padEnd(17)} | ${st.note}`);
  }
  process.exit(0);
}

// ============================================================================
// COMMAND: run
// ============================================================================
if (command === 'run') {
  maybeAutoUpdateSkills();
  const name = getArg('--project');
  const stageArg = (getArg('--stage', 'all') || 'all').toLowerCase();
  if (!name) {
    console.error('Cách dùng: npm run pipe:run -- --project <ten-du-an> [--stage all|intake|assets|audio|render|demo|master|deliver]');
    process.exit(1);
  }

  const projectDir = path.join(projectsBase, name);
  const state = loadState(projectDir);
  const requested = stageArg === 'all'
    ? (state.approved ? ['master', 'deliver'] : ['intake', 'assets', 'audio', 'render', 'demo'])
    : stageArg.split(',').map((s) => s.trim()).filter(Boolean);

  console.log(`=== CHẠY DÂY CHUYỀN: ${state.projectName} | Các chặng: ${requested.join(' -> ')} ===`);
  printLessons(state);
  if (state.paramOverrides && Object.keys(state.paramOverrides).length) {
    console.log(`[Thông số đã chỉnh theo feedback] ${Object.entries(state.paramOverrides).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(' · ')}`);
  }
  console.log('');

  guard(() => {
    if (requested.some(k => ['assets','audio','render','demo'].includes(k))) review.requireGate(state,'plan');
    if (requested.some(k => ['assets','render','demo'].includes(k))) review.requireGate(state,'voice');
    if (requested.some(k => ['master','deliver'].includes(k))) {
      if (requested.some(k => !['master','deliver'].includes(k))) throw Error('Xuất master riêng sau khi duyệt đúng demo.');
      review.requireGate(state,'demo');
    }
  });
  if (requested.includes('demo')) requireFeedback(projectDir, state);
  if (requested.includes('intake')) {
    runIntakeScan(projectDir, state);
    checkContentStyle(projectDir, state);
    if (review.refresh(projectDir,state)) {
      saveState(projectDir,state);
      if (requested.length > 1) guard(() => review.requireGate(state,'plan'));
    }
  }

  if (requested.includes('assets')) {
    console.log('\n[Stage 2: assets] Chạy SVGO & Satori...');
    const rawSvgDir = path.join(projectDir, STAGE_DIRS.assets, 'raw-svg');
    const cleanSvgDir = path.join(projectDir, STAGE_DIRS.assets, 'clean-svg');
    const svgFiles = listFiles(rawSvgDir).filter((f) => f.endsWith('.svg'));
    if (svgFiles.length > 0) {
      const code = runCmd('npx', ['svgo', '--config', path.join(suiteRoot, 'svgo.config.mjs'), '-f', rawSvgDir, '-o', cleanSvgDir]);
      if (code !== 0) process.exit(code);
    }

    const cardOut = path.join(projectDir, STAGE_DIRS.assets, 'cards', 'title-card.png');
    const cardCode = runCmd('node', [
      path.join(suiteRoot, 'scripts', 'generate-card.mjs'),
      '--title', state.title,
      '--subtitle', `${state.track}${state.styleId ? ' • ' + state.styleId : ''}`,
      '--width', '1080',
      '--height', '1920',
      '--out', cardOut,
    ]);
    if (cardCode !== 0) process.exit(cardCode);
    if (state.track === 'cartoon-edutainment' && !hasFlag('--input-render')) {
      const src = ['04-build-render/props.json','01-research-style/episode.json']
        .map(file => path.join(projectDir,file)).find(file => fs.existsSync(file));
      if (src) {
        const episode = JSON.parse(fs.readFileSync(src,'utf8').replace(/^\uFEFF/,''));
        const tasks = resolvePoses(episode.config ?? episode,projectDir);
        if (tasks.length) throw Error('Agent tạo ' + tasks.map(t=>t.id).join(', ') +
          ' theo 02-assets/mascot-poses/requests.json, kiểm tra rồi chạy lại assets.');
      }
    }
    setStage(state, 'assets', 'DONE', `SVGO (${svgFiles.length} svg) + Satori card -> 02-assets/cards/title-card.png`);
    saveState(projectDir, state);
  }

  if (requested.includes('audio')) {
    console.log('\n[Stage 3: audio] Kiểm tra Voiceover & BGM...');
    const voiceFound =
      findFirstFile(path.join(projectDir, STAGE_DIRS.audio), ['.wav', '.mp3', '.m4a']) ||
      findFirstFile(path.join(projectDir, STAGE_DIRS.intake, 'voiceover'), ['.wav', '.mp3', '.m4a']) ||
      findFirstFile(path.join(projectDir, STAGE_DIRS.intake, 'voice'), ['.wav', '.mp3', '.m4a']);
    const aligned = runAlign(projectDir, state);
    review.refresh(projectDir,state);
    if (aligned) {
      setStage(state, 'audio', 'DONE', state.track === 'cartoon-edutainment' ? 'Đã đọc 03-audio-voice/words.json' : `sceneBounds khớp giọng -> 04-build-render/props.json${state.hasVoice ? '' : ' (ước lượng, chưa có voice)'}`);
    } else if (voiceFound) {
      setStage(state, 'audio', 'DONE', `Đã có âm thanh: ${path.basename(voiceFound)}`);
    } else {
      setStage(state, 'audio', 'SKIPPED', 'Chưa có file voice (dựng không lời hoặc bổ sung TTS sau)');
    }
    saveState(projectDir, state);
  }

  if (requested.includes('render')) {
    guard(() => review.requireGate(state,'voice'));
    // A failed import leaves the previous render intact. Keep its fingerprint for a fresh demo.
    review.resetDemo(state);
    saveState(projectDir,state);
    console.log(`\n[Stage 4: render] Render theo hướng "${state.track}"...`);
    const renderOut = path.join(projectDir, STAGE_DIRS.render, 'rendered.mp4');
    const engineDir = path.join(projectDir, STAGE_DIRS.render, 'engine');
    const hasEngineNm = fs.existsSync(path.join(engineDir, 'node_modules'));
    const buildDir = path.dirname(renderOut);
    const mainProps = path.join(buildDir, 'main-video.json');
    const remake = state.track === 'reference-remake' && !hasFlag('--input-render') && fs.existsSync(mainProps);
    const cartoon = state.track === 'cartoon-edutainment' && !hasFlag('--input-render');
    const runEngineDir = remake || (cartoon && !hasEngineNm) ? path.join(suiteRoot, 'tracks/01-remotion-social')
      : hasEngineNm ? engineDir : path.join(suiteRoot, state.engineDir || '.');

    if (!hasFlag('--input-render') && state.track === 'fast-media') {
      const rawClip = findFirstFile(path.join(projectDir, STAGE_DIRS.intake, 'footage'), ['.mp4', '.mov', '.mkv']);
      const cardImg = path.join(projectDir, STAGE_DIRS.assets, 'cards', 'title-card.png');
      state.audioEmbedded = false;
      const narration = findVoice(projectDir);
      if (rawClip) {
        fs.copyFileSync(rawClip, renderOut);
      } else if (fs.existsSync(cardImg)) {
        // Preview the actual narration. Keep the master mix sourced from the original voice.
        const duration = narration ? Number(probeVideo(narration)?.format?.duration) : 3;
        if (!Number.isFinite(duration) || duration <= 0) throw new Error('Không đọc được thời lượng giọng đọc.');
        const code = runCmd('ffmpeg', [
          '-y', '-v', 'error', '-loop', '1', '-i', cardImg,
          ...(narration ? ['-i', narration, '-c:a', 'aac', '-ar', '48000'] : []), '-t', String(duration),
          '-vf', 'scale=1080:1920,format=yuv420p',
          '-c:v', 'libx264', '-r', '30', '-pix_fmt', 'yuv420p',
          renderOut,
        ]);
        if (code !== 0) process.exit(code);
      } else {
        console.error('Cần có video trong 00-intake/footage/ hoặc chạy chặng assets trước.');
        process.exit(1);
      }
      state.hasVoice = Boolean(narration);
      setStage(state, 'render', 'DONE', 'Đã render clip gốc -> 04-build-render/rendered.mp4');
    } else if (!hasFlag('--input-render') && state.track === 'trading-chart') {
      // trading:build = giải mốc từ + bộ kiểm tra (lỗi → dừng) → props.json + public/ riêng của dự án
      const tc = path.join(suiteRoot, 'scripts', 'trading-chart.mjs');
      const code = runCmd('node', [tc, 'render', '--project', projectDir, '--out', renderOut]);
      if (code !== 0) process.exit(code);
      state.audioEmbedded = true;
      setStage(state, 'render', 'DONE', 'Đã render Remotion (TradingChartReel) -> 04-build-render/rendered.mp4');
    } else if (!hasFlag('--input-render') && (state.track === 'editorial-mascot' || state.track === 'remotion-social' || state.track === '3d-cinematic' || remake || cartoon)) {
      let episode;
      if (cartoon) {
        const sync = path.join(suiteRoot,'tracks/01-remotion-social/scripts/sync-public.mjs');
        if (runCmd('node', [sync, '--cartoon'], runEngineDir)) throw Error('Không đồng bộ được Mascot.');
        const bgm = findFirstFile(path.join(projectDir, STAGE_DIRS.audio), ['bgm.wav','bgm.mp3','bgm.m4a'])
          || findFirstFile(path.join(projectDir, STAGE_DIRS.intake, 'sound'), ['.wav','.mp3','.m4a']);
        episode = prepareCartoon(projectDir, runEngineDir, findVoice(projectDir), bgm);
        state.audioEmbedded = episode.audioEmbedded;
        state.hasVoice = episode.hasVoice;
      }
      const compId = cartoon ? episode.compId : state.track === 'editorial-mascot' ? 'EditorialMascotReel' : state.track === '3d-cinematic' ? 'Scene3D' : 'MainVideo';
      const entryFile = path.join(runEngineDir, 'src', 'index.ts');
      const renderArgs = ['render', entryFile, compId, renderOut, '--log=error', '--timeout=90000'];
      if (cartoon) renderArgs.push('--props=' + episode.file, '--public-dir=' + episode.pub, '--concurrency=2');
      if (compId === 'MainVideo' && fs.existsSync(mainProps)) renderArgs.push('--props=' + mainProps);
      if (state.track === 'editorial-mascot') {
        let propsPath = path.join(projectDir, STAGE_DIRS.render, 'props.json');
        if (review.reference(projectDir) || !fs.existsSync(propsPath)) propsPath = runAlign(projectDir, state) || propsPath;
        if (fs.existsSync(propsPath)) {
          const a = prepareEngineAudio(projectDir, runEngineDir, propsPath, state);
          console.log(`[render] Âm thanh tự động: voice=${a.voice} bgm=${a.bgm} sfx=${a.availableSfx} file`);
          renderArgs.push(`--props=${propsPath}`);
        } else {
          runCmd('node', [path.join(suiteRoot, 'tracks', '01-remotion-social', 'scripts', 'sync-public.mjs')], runEngineDir);
          state.audioEmbedded = true;
          console.log('[render] Chưa có episode.json → render dữ liệu mẫu (sampleData.ts).');
        }
      }
      const cli = path.join(runEngineDir, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
      const browser = process.env.REMOTION_BROWSER_EXECUTABLE;
      const launch = (extra) => {
        const args = [...renderArgs, ...extra];
        const usingCli = fs.existsSync(cli);
        const result = spawnCmd(usingCli ? process.execPath : 'npx', [usingCli ? cli : 'remotion', ...args], {
          cwd: runEngineDir, encoding: 'utf8', env: { ...process.env, REMOTION_BROWSER_EXECUTABLE: '' }, maxBuffer: 16 * 1024 * 1024,
        });
        const log = [result.stdout, result.stderr, result.error?.message].filter(Boolean).join('\n');
        if (log) console.log(log);
        return { code: result.status ?? 1, log };
      };
      let attempt = launch(browser && fs.existsSync(browser) ? [`--browser-executable=${browser}`] : []);
      if (attempt.code && browser && fs.existsSync(browser) && /connect to the browser|launch the browser|browser executable|spawn .*ENOENT/i.test(attempt.log)) {
        console.warn('[render] Trình duyệt chỉ định không khởi động được, thử trình duyệt đi kèm Remotion.');
        attempt = launch([]);
      }
      const { code } = attempt;
      if (code !== 0) process.exit(code);
      setStage(state, 'render', 'DONE', `Đã render Remotion (${compId}) -> 04-build-render/rendered.mp4`);
    } else {
      const input = getArg('--input-render');
      const tmp = path.join(buildDir, 'render-' + process.pid + '.mp4');
      const hf = path.join(buildDir, 'hyperframes');
      const talkingHead = path.join(buildDir, 'talking-head', 'final.mp4');
      let source = input ? path.resolve(input) : renderOut;
      let code = 0;
      if (hasFlag('--input-render') && !input) throw Error('Thiếu đường dẫn MP4 sau --input-render');
      if (!input && state.track === 'motion-canvas-tech' && (hasFlag('--rebuild') || !fs.existsSync(renderOut)) &&
          fs.existsSync(path.join(runEngineDir, 'src/project.ts'))) {
        source = tmp;
        code = runCmd(process.execPath, [path.join(suiteRoot, 'scripts/motion-canvas-export.mjs'), runEngineDir, tmp]);
      } else if (!input && state.track === 'youtube-hyperframes' && fs.existsSync(path.join(hf, 'index.html')) &&
                 (hasFlag('--rebuild') || !fs.existsSync(renderOut))) {
        source = tmp;
        const args = [...(hasFlag('--offline') ? ['--offline'] : []), '--yes', 'hyperframes@0.8.179'];
        code = runCmd('npx', [...args, 'check', hf]);
        if (!code) code = runCmd('npx', [...args, 'render', hf, '-o', tmp, '--fps', '30', '-q', 'high']);
      } else if (!input && state.track === 'talking-head-vi' && (hasFlag('--rebuild') || !fs.existsSync(renderOut))) {
        source = talkingHead;
      } else if (!input && hasFlag('--rebuild')) {
        console.error('Thiếu nguồn dựng lại. Chỉ định MP4 mới bằng --input-render.');
        code = 1;
      }
      const info = !code && fs.existsSync(source) && probeVideo(source);
      if (!info?.streams?.some(v => v.codec_type === 'video' && v.width && v.height) || !(Number(info?.format?.duration) > 0)) {
        const status = !code && !fs.existsSync(source) ? 'PENDING' : 'FAILED';
        const msg = (code ? 'Lỗi dựng ' + state.track : 'Thiếu video hoặc video không hợp lệ tại ' + source) +
          '. Dùng --input-render <file.mp4> để nhận bản đã dựng.';
        setStage(state, 'render', status, msg);
        saveState(projectDir, state);
        console.error(msg);
        process.exit(status === 'PENDING' ? 2 : 1);
      }
      // A truncated faststart MP4 can have valid metadata but unreadable frames.
      if (source !== renderOut && source !== tmp &&
          runCmd('ffmpeg', ['-v', 'error', '-xerror', '-i', source, '-map', '0:v:0', '-map', '0:a?', '-f', 'null', '-'])) {
        setStage(state, 'render', 'FAILED', 'Không giải mã được ' + source);
        saveState(projectDir, state);
        process.exit(1);
      }
      if (source !== renderOut) {
        if (source !== tmp) fs.copyFileSync(source, tmp);
        fs.renameSync(tmp, renderOut);
      }
      state.audioEmbedded = info.streams.some(v => v.codec_type === 'audio');
      setStage(state, 'render', 'DONE', 'Đã nhận 04-build-render/rendered.mp4');
    }
    delete state.renderKey;
    review.refresh(projectDir,state);
    guard(() => review.recordRender(projectDir,state));
    saveState(projectDir, state);
  }

  if (requested.includes('demo')) {
    generateClientDemo(projectDir, state);
  }

  if (requested.includes('master') || requested.includes('deliver')) {
    const nc = nonCommercialVoice(projectDir);
    if (nc && voiceUse() === 'personal') {
      console.log(`\n[Giọng] Có câu đọc bằng ${nc.engine} (${nc.license}): xuất theo khai báo DÙNG CÁ NHÂN, không dùng video này để quảng bá hay kiếm tiền.`);
    } else if (nc) {
      console.error(`\n[CHẶN BẢN QUYỀN] Giọng đang dùng có câu đọc bằng ${nc.engine} (${nc.license || 'cấm thương mại'}): chỉ được nghe thử nội bộ.`);
      console.error('  Đọc lại các câu đó bằng VieNeu (Apache-2.0) rồi xóa thẻ ' + nc.file + '.');
      process.exit(4);
    }
  }

  if (requested.includes('master')) {
    console.log('\n[Stage 6: master-qa] Master âm thanh/hình ảnh + Cổng kiểm duyệt QC ffprobe...');
    const edited = state.editorTimeline?.useEdited && state.editorTimeline.file ? path.join(projectDir, state.editorTimeline.file) : null;
    const usingEdited = !!(edited && fs.existsSync(edited));
    if (state.editorTimeline?.useEdited && !usingEdited) {
      console.error(`Thiếu bản đã chỉnh trong Xưởng Dựng: ${edited} — xuất hoàn thiện lại trong trình edit.`);
      process.exit(1);
    }
    const renderIn = usingEdited ? edited : path.join(projectDir, state.reviewSource);
    if (!fs.existsSync(renderIn)) {
      console.error(`Thiếu file render: ${renderIn}`);
      process.exit(1);
    }
    if (usingEdited) console.log(`  Nguồn: BẢN ĐÃ CHỈNH trong Xưởng Dựng (timeline rev ${state.editorTimeline.revision}) — không dùng rendered.mp4 của demo.`);

    const masterOut = path.join(projectDir, STAGE_DIRS.master, 'master.mp4');
    const mixArgs = [
      path.join(suiteRoot, 'tracks', '04-ffmpeg-media-pipeline', 'scripts', 'mix-and-export.mjs'),
      '--video', renderIn,
      '--out', masterOut,
      '--lufs', '-14',
    ];
    mixArgs.push('--keep-audio');
    const mixCode = runCmd('node', mixArgs);
    if (mixCode !== 0) process.exit(mixCode);

    const meta = probeVideo(masterOut);
    const vStream = (meta?.streams || []).find((s) => s.codec_type === 'video');
    const aStream = (meta?.streams || []).find((s) => s.codec_type === 'audio');
    const duration = Number(meta?.format?.duration || 0);
    const loudness = aStream ? measureLoudness(masterOut) : { integratedLufs: null, truePeakDbfs: null };
    const loudnessOk = !aStream || (Number.isFinite(loudness.integratedLufs)
      && loudness.integratedLufs >= -16 && loudness.integratedLufs <= -13
      && Number.isFinite(loudness.truePeakDbfs) && loudness.truePeakDbfs <= -0.5);

    const qcReport = {
      checkedAt: new Date().toISOString(),
      file: masterOut,
      passed: Boolean(vStream && vStream.pix_fmt === 'yuv420p' && duration > 0 && loudnessOk && (!state.hasVoice || aStream)),
      loudnessTarget: '-14 LUFS (chấp nhận -16..-13) / True Peak <= -0.5 dBFS',
      loudnessPassed: loudnessOk,
      video: vStream ? { codec: vStream.codec_name, width: vStream.width, height: vStream.height, pix_fmt: vStream.pix_fmt, fps: vStream.r_frame_rate } : null,
      audio: aStream
        ? {
            codec: aStream.codec_name,
            sample_rate: aStream.sample_rate,
            channels: aStream.channels,
            integratedLufs: loudness.integratedLufs,
            truePeakDbfs: loudness.truePeakDbfs,
          }
        : null,
      durationSec: Number(duration.toFixed(2)),
      source: usingEdited ? { kind: 'editor', timelineRevision: state.editorTimeline.revision, file: state.editorTimeline.file } : { kind: 'render', file: state.reviewSource },
    };
    fs.writeFileSync(path.join(projectDir, STAGE_DIRS.master, 'qc-report.json'), JSON.stringify(qcReport, null, 2) + '\n', 'utf8');
    if (!qcReport.passed) {
      console.error('QC GATE FAILED: Kiểm tra hình, tiếng và mức âm trong qc-report.json.');
      process.exit(1);
    }
    const loudNote = aStream && loudness.integratedLufs !== null
      ? `, ${loudness.integratedLufs} LUFS / peak ${loudness.truePeakDbfs} dBFS`
      : '';
    review.refresh(projectDir,state);
    guard(() => review.requireGate(state,'demo'));
    state.masterKey = review.masterKey(projectDir,state);
    setStage(state,'deliver','READY','Master đã đạt QC.');
    setStage(state, 'master', 'DONE', `${usingEdited ? `[bản chỉnh tay rev ${state.editorTimeline.revision}] ` : ''}Master & QC PASS (${qcReport.video.width}x${qcReport.video.height}, ${qcReport.video.pix_fmt}, ${qcReport.durationSec}s${loudNote})`);
    saveState(projectDir, state);
  }

  if (requested.includes('deliver')) {
    review.refresh(projectDir,state);
    guard(() => {
      review.requireGate(state,'demo');
      if (state.stages.master?.status !== 'DONE' || state.masterKey !== review.masterKey(projectDir,state)) {
        throw Error('Master chưa được kiểm tra cho đúng demo này hoặc đã bị thay đổi.');
      }
    });
    console.log('\n[Stage 7: deliver] Bàn giao bản hoàn chỉnh...');
    const masterIn = path.join(projectDir, STAGE_DIRS.master, 'master.mp4');
    const qcIn = path.join(projectDir, STAGE_DIRS.master, 'qc-report.json');
    if (!fs.existsSync(masterIn)) {
      console.error(`Thiếu file master: ${masterIn}`);
      process.exit(1);
    }

    const report = JSON.parse(fs.readFileSync(qcIn, 'utf8'));
    if (!report.passed || !report.loudnessPassed || fs.statSync(qcIn).mtimeMs < fs.statSync(masterIn).mtimeMs) {
      throw new Error('Bản master chưa có kết quả QC hợp lệ. Hãy chạy lại bước master.');
    }
    fs.copyFileSync(masterIn, path.join(projectDir, STAGE_DIRS.deliver, `${state.projectName}.mp4`));
    if (fs.existsSync(qcIn)) {
      fs.copyFileSync(qcIn, path.join(projectDir, STAGE_DIRS.deliver, `${state.projectName}.qc.json`));
    }
    fs.mkdirSync(deliveryBase, { recursive: true });
    const finalDeliver = path.join(deliveryBase, `${state.projectName}.mp4`);
    fs.copyFileSync(masterIn, finalDeliver);

    setStage(state, 'deliver', 'DONE', `Đã bàn giao -> ${finalDeliver}`);
    saveState(projectDir, state);
    console.log(`ĐÃ BÀN GIAO: ${finalDeliver}`);
    // Ghi nhớ và gợi ý dọn là việc phụ: lỗi ở đây không làm hỏng bản đã giao.
    try { recordDelivery(projectDir, state); } catch (e) { console.warn(`[Ghi nhớ] Chưa ghi được lịch sử phong cách: ${e.message}`); }
    try { const line = cleanHint(projectDir); if (line) console.log(line); } catch { /* không tính được thì thôi */ }
  }

  console.log('\n=== HOÀN TẤT LƯỢT CHẠY DÂY CHUYỀN ===');
  process.exit(0);
}

console.error('Cách dùng: node scripts/pipeline.mjs <new|intake|align|status|demo|revise|approve|run> [options]');
process.exit(1);
