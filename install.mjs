#!/usr/bin/env node
/**
 * Portable Cross-Platform Installer for Video Skills Suite
 *
 * Works on Windows, macOS, and Linux, and configures Antigravity, Claude Code, Codex, and Cursor
 * with paths dynamically resolved to wherever this suite is installed.
 *
 * Usage:
 *   node install.mjs [options]
 *
 * Options:
 *   --workspace <dir>       Target workspace root (default: parent folder of this suite, or suite itself with --standalone)
 *   --standalone            Treat this suite directory itself as the workspace root
 *   --platform <list>       Comma-separated: all | antigravity | claude | codex | cursor (default: all)
 *   --tracks <list>         Comma-separated: all | none | remotion-social | motion-canvas-tech | 3d-cinematic | fast-media (default: all)
 *   --briefs <rel-or-abs>   Custom briefs folder path
 *   --content <rel-or-abs>  Custom content folder path
 *   --delivery <rel-or-abs> Custom final output/delivery folder path
 *   --offline               Không lên mạng lấy skill: bỏ tải skill ghim còn thiếu (pinned-skills.json) và bỏ sync
 *   --sync                  Kiểm tra ngay, vẫn phải qua kiểm tra bảo mật. --no-auto-sync để tắt.
 *   --skip-npm              Skip npm install steps (wire skills & configs only)
 *   --skip-system           Bỏ qua bước tự cài phụ thuộc hệ thống (ffmpeg/ffprobe, Python, pip requirements.txt)
 *   --skip-python           Chỉ cài ffmpeg, bỏ qua Python + pip
 *   --with-rea-video        Cài thêm rea-video (pip từ GitHub, tùy chọn)
 *   --with-anim-kit         Cài phụ thuộc kit/ cho 15 skill anim-* (npm three + playwright, Chromium/Chrome sẵn có, GSAP, HyperFrames)
 *   --with-web-capture      Cài phụ thuộc quay web của reanimate (~250 MB: Bun + playwright, pngjs, pixelmatch, ffmpeg-static, Chromium)
 *   --yes                   Không hỏi lại: tự đồng ý điều khoản winget/apt (cài không giám sát)
 *   --with-content          Thêm bộ Content Creator cạnh bộ này: clone HNTteam/content-creator-suite-public vào
 *                           "<thư mục cha>/Content Creator" nếu chưa có (đã có thì cập nhật), rồi chạy bộ cài của nó
 *
 * Chạy được từ BẤT KỲ thư mục nào: suite tự nhận vị trí từ chính file này.
 *   Windows : install.cmd   (hoặc: node D:\\path\\video-skills-suite\\install.mjs)
 *   macOS/Linux: ./install.sh
 */
import {installPartner} from './scripts/lib/safe-github.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ensureSystemDeps } from './scripts/lib/system-deps.mjs';
import { spawnCmd } from './scripts/lib/run-cmd.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const suiteRoot = __dirname;
const baseConfig = JSON.parse(fs.readFileSync(path.join(suiteRoot, 'pipeline.config.json'), 'utf8'));

const args = process.argv.slice(2);
const hasFlag = (f) => args.includes(f);
const getArg = (f, fallback = null) => {
  const idx = args.indexOf(f);
  return idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--') ? args[idx + 1] : fallback;
};

const toPosix = (p) => p.replace(/\\/g, '/');

// AGENTS.md / CLAUDE.md ở thư mục làm việc có thể dùng chung với bộ khác: chỉ thay khối của bộ này.
const BLOCK_ID = 'video-skills-suite';
function writeBlock(file, body) {
  const start = `<!-- ${BLOCK_ID}:start -->`;
  const end = `<!-- ${BLOCK_ID}:end -->`;
  const block = `${start}\n${body.trimEnd()}\n${end}\n`;
  let old = '';
  try { old = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''); } catch { /* chưa có */ }
  const re = new RegExp(`${start}[\\s\\S]*?${end}\\n?`);
  let out;
  if (re.test(old)) out = old.replace(re, () => block);
  else if (!old.trim() || /^# Quy tắc Vận hành (Hệ thống Dựng Video|Workspace)/.test(old)) out = block; // bản cũ do bộ cài này sinh
  else out = `${old.trimEnd()}\n\n${block}`;
  fs.writeFileSync(file, out, 'utf8');
}

// File chỉ đường dùng chung của hai bộ: ~/.editor-suites.json = { "edit": "<dir>", "content": "<dir>" }.
// Mỗi bộ cài chỉ ghi khoá của mình; ghi file tạm rồi đổi tên để không bao giờ để lại file ghi dở.
const pointerFile = process.env.EDITOR_SUITES_FILE || process.env.EDITOR_SUITES_POINTER || path.join(os.homedir(), '.editor-suites.json');
function readPointer() { try { return JSON.parse(fs.readFileSync(pointerFile, 'utf8')); } catch { return {}; } }
function writePointer(key, dir) {
  const d = readPointer();
  if (d[key] === dir) return;
  d[key] = dir;
  const tmp = `${pointerFile}.tmp-${process.pid}`;
  try { fs.writeFileSync(tmp, JSON.stringify(d, null, 2) + '\n', 'utf8'); fs.renameSync(tmp, pointerFile); console.log(`  OK  File chỉ đường: ${pointerFile} (${key})`); }
  catch (e) { try { fs.rmSync(tmp, { force: true }); } catch { /* bỏ qua */ } console.log(`  WARN Không ghi được ${pointerFile}: ${e.message}`); }
}
const relPosix = (from, to) => {
  const r = toPosix(path.relative(from, to));
  return r === '' ? '.' : r;
};

const standalone = hasFlag('--standalone');
const workspaceRoot = path.resolve(
  getArg('--workspace', standalone ? suiteRoot : path.resolve(suiteRoot, '..')),
);
const platformArg = (getArg('--platform', 'all') || 'all').toLowerCase();
const platforms = platformArg === 'all'
  ? ['antigravity', 'claude', 'codex', 'cursor']
  : platformArg.split(',').map((s) => s.trim()).filter(Boolean);

// Chạy lại (cập nhật) mà không nêu --tracks: giữ đúng các hướng đã chọn lần cài trước.
const prevTracks = (() => { try { const l = JSON.parse(fs.readFileSync(path.join(suiteRoot, 'workspace.local.json'), 'utf8')); return Array.isArray(l.selectedTracks) ? (l.selectedTracks.length ? l.selectedTracks.join(',') : 'none') : null; } catch { return null; } })();
const tracksArg = (getArg('--tracks', prevTracks || 'all') || 'all').toLowerCase();
const allTrackIds = Object.keys(baseConfig.tracks);
const selectedTracks = tracksArg === 'all'
  ? allTrackIds
  : tracksArg === 'none'
    ? []
    : tracksArg.split(',').map((s) => s.trim()).filter((id) => baseConfig.tracks[id]);

const skipNpm = hasFlag('--skip-npm') || hasFlag('--offline');
const skipSystem = hasFlag('--skip-system');
const assumeYes = hasFlag('--yes') || hasFlag('-y');
const offline = hasFlag('--no-sync') || hasFlag('--offline');
const savedSync = (()=>{try{return JSON.parse(fs.readFileSync(path.join(suiteRoot,'workspace.local.json'),'utf8')).autoSync}catch{return true}})();
const autoSync = !hasFlag('--no-auto-sync') && (hasFlag('--auto-sync') || savedSync!==false);
const noSync = offline || (!autoSync && !hasFlag('--sync'));

if (!offline) {
  console.log('[0/5] Tải skill bên thứ ba còn thiếu, đúng commit ghim (pinned-skills.json; thêm --offline để bỏ qua)...');
  const fp = spawnSync(process.execPath, [path.join(suiteRoot, 'scripts', 'fetch-pinned-skills.mjs')], { stdio: 'inherit' });
  if (fp.status !== 0) console.warn('Cảnh báo: chưa tải đủ skill ghim — các skill khác vẫn dùng được.\n');

}

if (!noSync) {
  console.log('[0/5] Kiểm tra nguồn và quét bản cập nhật GitHub...\n');
  const syncRes = spawnSync('node', [path.join(suiteRoot, 'scripts', 'sync-upstream.mjs'), hasFlag('--sync')?'sync':'auto', '--installing'], {
    stdio: 'inherit',
  });
  if (syncRes.status !== 0) {
    console.warn('Cảnh báo: Có nguồn chưa cập nhật, xem thông báo ở trên. Giữ bản đang dùng.\n');
  }
}

// [0b] Tự cài phụ thuộc hệ thống (ffmpeg/ffprobe, Python >= 3.10, pip requirements.txt) — không bao giờ chặn cài đặt
const prevLocalPath = path.join(suiteRoot, 'workspace.local.json');
let prevLocal = {};
try { prevLocal = fs.existsSync(prevLocalPath) ? JSON.parse(fs.readFileSync(prevLocalPath, 'utf8')) : {}; } catch { prevLocal = {}; }
let sysDeps = { binPaths: prevLocal.binPaths || [], pythonBin: prevLocal.pythonBin || null };
if (skipSystem || hasFlag('--offline')) {
  console.log('[0b/5] Bỏ qua tự cài phụ thuộc hệ thống (--skip-system) — giữ đường dẫn công cụ đã ghi trước đó.\n');
} else {
  console.log('[0b/5] Kiểm tra & tự cài phụ thuộc hệ thống (ffmpeg/ffprobe, Python, faster-whisper, vieneu)...');
  try {
    const r = ensureSystemDeps({
      suiteRoot,
      yes: assumeYes,
      withReaVideo: hasFlag('--with-rea-video'),
      skipPython: hasFlag('--skip-python'),
    });
    sysDeps = {
      binPaths: [...new Set([...(r.binPaths || []), ...(sysDeps.binPaths || [])])].filter((d) => fs.existsSync(d)),
      pythonBin: r.pythonBin || sysDeps.pythonBin,
    };
  } catch (e) {
    console.warn(`  Cảnh báo: bước tự cài phụ thuộc gặp lỗi (${e.message}) — tiếp tục cài skill.`);
  }
  console.log('');
}

// Phụ thuộc TUỲ CHỌN (không nằm trong cài mặc định — tải nặng, chỉ chạy khi người dùng bật cờ)
if (!hasFlag('--offline') && hasFlag('--with-anim-kit')) {
  const kitDir = path.join(suiteRoot, 'kit');
  console.log('[0c/5] Cài phụ thuộc kit/ cho 15 skill anim-* ...');
  if (!fs.existsSync(path.join(kitDir, 'anim.py'))) {
    console.warn('  Chưa có kit/ — chạy: npm run skills:sync -- --only claude-animation-skills --force');
  } else {
    const r = process.platform === 'win32'
      ? spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(kitDir, 'setup.ps1')], { stdio: 'inherit' })
      : spawnSync('bash', [path.join(kitDir, 'setup.sh')], { stdio: 'inherit' });
    console.log(r.status === 0 ? '  OK   kit/ sẵn sàng' : '  WARN kit/setup lỗi — xem log phía trên, chạy lại sau');
  }
  console.log('');
}
if (!hasFlag('--offline') && hasFlag('--with-web-capture')) {
  console.log('[0d/5] Cài phụ thuộc quay web (reanimate) ...');
  const r = spawnSync('node', [path.join(suiteRoot, 'scripts', 'web-capture.mjs'), 'setup'], { stdio: 'inherit' });
  console.log(r.status === 0 ? '' : '  WARN web-capture setup lỗi (cần Bun: winget install Oven-sh.Bun) — chạy lại: npm run web:setup\n');
}

// Auto-detect common workspace folders if not explicitly overridden
function resolveWorkspaceFolder(flagName, candidates, fallbackRelToSuite) {
  const explicit = getArg(flagName);
  if (explicit) {
    const abs = path.isAbsolute(explicit) ? explicit : path.resolve(workspaceRoot, explicit);
    return relPosix(suiteRoot, abs);
  }
  for (const cand of candidates) {
    const abs = path.join(workspaceRoot, cand);
    if (fs.existsSync(abs)) {
      return relPosix(suiteRoot, abs);
    }
  }
  return fallbackRelToSuite;
}

const workspacePaths = {
  briefs: resolveWorkspaceFolder('--briefs', ['Phòng Edit/Brief', 'briefs', 'Brief'], baseConfig.defaultWorkspacePaths.briefs),
  content: resolveWorkspaceFolder('--content', ['Phòng Content', 'content', 'Content'], baseConfig.defaultWorkspacePaths.content),
  delivery: resolveWorkspaceFolder('--delivery', ['Nghiệm thu', 'output', 'exports', 'Output'], baseConfig.defaultWorkspacePaths.delivery),
  projects: baseConfig.defaultWorkspacePaths.projects,
  assets: baseConfig.defaultWorkspacePaths.assets,
};

const suiteRelFromWorkspace = relPosix(workspaceRoot, suiteRoot);
const suitePrefixCmd = suiteRelFromWorkspace === '.' ? 'npm' : `npm --prefix "${suiteRelFromWorkspace}"`;
const briefsRelFromWorkspace = relPosix(workspaceRoot, path.resolve(suiteRoot, workspacePaths.briefs));
const contentRelFromWorkspace = relPosix(workspaceRoot, path.resolve(suiteRoot, workspacePaths.content));
const deliveryRelFromWorkspace = relPosix(workspaceRoot, path.resolve(suiteRoot, workspacePaths.delivery));
const projectsRelFromWorkspace = relPosix(workspaceRoot, path.resolve(suiteRoot, workspacePaths.projects));

console.log('=== VIDEO SKILLS SUITE — PORTABLE INSTALLER ===');
console.log(`Suite Root     : ${suiteRoot}`);
console.log(`Workspace Root : ${workspaceRoot}`);
console.log(`Suite Rel Path : ${suiteRelFromWorkspace}`);
console.log(`Platforms      : ${platforms.join(', ')}`);
console.log(`Tracks         : ${selectedTracks.length ? selectedTracks.join(', ') : '(none)'}`);
console.log(`Briefs         : ${briefsRelFromWorkspace}`);
console.log(`Delivery       : ${deliveryRelFromWorkspace}\n`);

fs.mkdirSync(workspaceRoot, { recursive: true });

// 1. Write workspace.local.json inside suiteRoot (local machine binding, gitignored)
const localConfig = {
  installedAt: new Date().toISOString(),
  workspaceRoot: relPosix(suiteRoot, workspaceRoot),
  platforms,
  selectedTracks,
  autoSync,
  workspacePaths,
  binPaths: sysDeps.binPaths || [],
  ...(sysDeps.pythonBin ? { pythonBin: sysDeps.pythonBin } : {}),
};
fs.writeFileSync(path.join(suiteRoot, 'workspace.local.json'), JSON.stringify(localConfig, null, 2), 'utf8');
console.log('[1/5] Wrote local workspace binding: workspace.local.json');

// 2. Collect all skills from every skill group in pipeline.config.json
const discoveredSkills = [];
for (const group of baseConfig.skillGroups) {
  const groupDir = path.join(suiteRoot, group);
  if (!fs.existsSync(groupDir)) continue;
  for (const entry of fs.readdirSync(groupDir, { withFileTypes: true })) {
    const skillDir = path.join(groupDir, entry.name);
    if (entry.isDirectory() && fs.existsSync(path.join(skillDir, 'SKILL.md'))) {
      discoveredSkills.push({ name: entry.name, group, dir: skillDir });
    }
  }
}

// Helper to link or copy a skill directory cross-platform
function linkOrCopySkill(srcDir, destDir) {
  fs.mkdirSync(path.dirname(destDir), { recursive: true });
  if (fs.existsSync(destDir)) {
    fs.rmSync(destDir, { recursive: true, force: true });
  }
  try {
    fs.symlinkSync(srcDir, destDir, process.platform === 'win32' ? 'junction' : 'dir');
    return 'linked';
  } catch {
    fs.cpSync(srcDir, destDir, { recursive: true });
    return 'copied';
  }
}

// 3. Configure AI Platforms
console.log(`[2/5] Wiring ${discoveredSkills.length} modular skills for platforms: ${platforms.join(', ')}...`);

if (platforms.includes('antigravity') || platforms.includes('codex')) {
  const agentsDir = path.join(workspaceRoot, '.agents');
  fs.mkdirSync(agentsDir, { recursive: true });
  const entries = baseConfig.skillGroups.map((group) => ({
    path: suiteRelFromWorkspace === '.' ? group : `${suiteRelFromWorkspace}/${group}`,
  }));
  fs.writeFileSync(path.join(agentsDir, 'skills.json'), JSON.stringify({ entries }, null, 2) + '\n', 'utf8');
  console.log(`  OK  Antigravity / Codex -> ${relPosix(workspaceRoot, path.join(agentsDir, 'skills.json'))}`);
}

if (platforms.includes('claude')) {
  const claudeSkillsDir = path.join(workspaceRoot, '.claude', 'skills');
  let mode = 'linked';
  for (const skill of discoveredSkills) {
    mode = linkOrCopySkill(skill.dir, path.join(claudeSkillsDir, skill.name));
  }
  // Gỡ liên kết mồ côi: skill đã chuyển vào lưu trữ (bản 4.0.0) mà junction cũ vẫn trỏ tới thư mục không còn.
  // Chỉ gỡ LIÊN KẾT trỏ vào bộ skill này và đích đã mất; không đụng skill người dùng tự cài.
  const known = new Set(discoveredSkills.map((s) => s.name));
  for (const e of fs.existsSync(claudeSkillsDir) ? fs.readdirSync(claudeSkillsDir) : []) {
    if (known.has(e)) continue;
    const p = path.join(claudeSkillsDir, e);
    let target;
    try { if (!fs.lstatSync(p).isSymbolicLink()) continue; target = path.resolve(claudeSkillsDir, fs.readlinkSync(p)); } catch { continue; }
    if (!target.toLowerCase().startsWith(suiteRoot.toLowerCase()) || fs.existsSync(target)) continue;
    try { fs.unlinkSync(p); } catch { try { fs.rmdirSync(p); } catch { continue; } }
    console.log(`  --  Gỡ liên kết skill đã lưu trữ: ${e}`);
  }
  const claudeMdPath = path.join(workspaceRoot, 'CLAUDE.md');
  const claudeMdContent = `# Quy tắc Vận hành Workspace (Claude Code — Chuẩn Tiếng Việt)\n\nLuôn tuân thủ quy trình dây chuyền 8 công đoạn tại [AGENTS.md](./AGENTS.md) và sổ tay hệ thống tại [SYSTEM_GUIDE_VI.md](./${suiteRelFromWorkspace === '.' ? 'SYSTEM_GUIDE_VI.md' : `${suiteRelFromWorkspace}/SYSTEM_GUIDE_VI.md`}).\nToàn bộ ${discoveredSkills.length} skill độc lập đã được cài tại \`.claude/skills/\` (nguồn từ \`${suiteRelFromWorkspace}\`). Luôn giao tiếp, lập kế hoạch và báo cáo bằng **Tiếng Việt thống nhất**.\n`;
  writeBlock(claudeMdPath, claudeMdContent);
  console.log(`  OK  Claude Code -> .claude/skills (${discoveredSkills.length} skills ${mode}) + CLAUDE.md`);
}

if (platforms.includes('cursor')) {
  const cursorRulesDir = path.join(workspaceRoot, '.cursor', 'rules');
  fs.mkdirSync(cursorRulesDir, { recursive: true });
  const routerPath = suiteRelFromWorkspace === '.'
    ? '00-orchestrator/video-pipeline-router/SKILL.md'
    : `${suiteRelFromWorkspace}/00-orchestrator/video-pipeline-router/SKILL.md`;
  const guidePath = suiteRelFromWorkspace === '.'
    ? 'SYSTEM_GUIDE_VI.md'
    : `${suiteRelFromWorkspace}/SYSTEM_GUIDE_VI.md`;
  const mdc = `---
description: Quy tắc Dây chuyền Dựng Video 8 Công đoạn (Chuẩn Tiếng Việt)
alwaysApply: true
---

Khi xử lý mọi yêu cầu nghiên cứu kịch bản, dựng video, hoạt hình, 3D, âm thanh hoặc FFmpeg trong workspace này:
1. Luôn giao tiếp, lập kế hoạch và báo cáo tiến độ bằng **Tiếng Việt thống nhất**.
2. Đọc \`AGENTS.md\` ở thư mục gốc và sổ tay vận hành \`${guidePath}\`.
3. Kích hoạt \`${routerPath}\` trước tiên, chọn đúng 1 trong 11 hướng edit trong \`${suiteRelFromWorkspace === '.' ? 'pipeline.config.json' : `${suiteRelFromWorkspace}/pipeline.config.json`}\` và chỉ nạp các skill thuộc hướng đó.
`;
  fs.writeFileSync(path.join(cursorRulesDir, 'video-pipeline.mdc'), mdc, 'utf8');
  console.log('  OK  Cursor -> .cursor/rules/video-pipeline.mdc');
}

// 4. Generate dynamic AGENTS.md tailored to THIS installation's exact relative paths
const suiteLabel = suiteRelFromWorkspace === '.' ? 'thư mục hiện tại (`.`)' : `\`${suiteRelFromWorkspace}\``;
const routerRel = suiteRelFromWorkspace === '.'
  ? '00-orchestrator/video-pipeline-router/SKILL.md'
  : `${suiteRelFromWorkspace}/00-orchestrator/video-pipeline-router/SKILL.md`;
const configRel = suiteRelFromWorkspace === '.'
  ? 'pipeline.config.json'
  : `${suiteRelFromWorkspace}/pipeline.config.json`;
const guideRel = suiteRelFromWorkspace === '.'
  ? 'SYSTEM_GUIDE_VI.md'
  : `${suiteRelFromWorkspace}/SYSTEM_GUIDE_VI.md`;
const masterPromptRel = suiteRelFromWorkspace === '.'
  ? 'MASTER_PROMPT_VI.md'
  : `${suiteRelFromWorkspace}/MASTER_PROMPT_VI.md`;

const agentsMd = `# Quy tắc Vận hành Hệ thống Dựng Video (Chuẩn Tiếng Việt)

> File này được tự động sinh bởi \`install.mjs\` theo đúng vị trí cài đặt thực tế của workspace hiện tại.
> Khi chuyển bộ skill sang máy hoặc thư mục khác, chỉ cần chạy lại \`node install.mjs\` để tự cập nhật toàn bộ đường dẫn.

- **Sổ tay vận hành chi tiết 15 bộ phận & 8 công đoạn (bắt buộc đọc khi cần tra cứu vai trò bộ phận):** \`${guideRel}\`
- **Master Prompt khởi chạy nhanh công việc:** \`${masterPromptRel}\`
- **Ngôn ngữ thống nhất:** AI Agent luôn lập kế hoạch, đặt mô tả công đoạn, phân tích và phản hồi bằng **Tiếng Việt thống nhất** (giữ nguyên tên kỹ thuật, lệnh CLI, đường dẫn file).
- **Giao diện hỏi–đáp dạng Click chuột (Bắt buộc):** Mọi câu hỏi cần người dùng chọn/xác nhận (chọn Hướng Edit, Phong cách, Tỉ lệ khung hình, Chế độ bù nguyên liệu, Duyệt Demo v1/v2) **bắt buộc dùng công cụ câu hỏi lựa chọn click chuột (\`ask_question\` / \`AskUserQuestion\`)** kèm phương án đề xuất ở đầu — không viết đoạn câu hỏi dài trên khung chat.
- **Skill bên thứ ba:** Kiểm tra GitHub khi cài, khi tạo dự án và chạy dựng, tối đa một lần mỗi giờ. Chỉ nhận tài liệu đủ điều kiện sau khi quét. Dùng --offline để bỏ qua.
- **Thư mục trung tâm điều phối quy trình dựng video:** ${suiteLabel}.

## Bản đồ thư mục của Workspace này

- **Bộ Skill & Engine gốc:** \`${suiteRelFromWorkspace}\`
- **Brief / Nguyên liệu đầu vào:** \`${briefsRelFromWorkspace}\`
- **Kho nội dung (Content):** \`${contentRelFromWorkspace}\`
- **Dự án đang dựng:** \`${projectsRelFromWorkspace}\`
- **Thư mục xuất bản / Nghiệm thu:** \`${deliveryRelFromWorkspace}\`

## Quy trình làm việc bắt buộc khi nhận yêu cầu Edit Video

1. **Đọc Brief & Chọn Hướng Edit (Track):**
   - Kiểm tra nguyên liệu/brief trong \`${briefsRelFromWorkspace}\` và \`${contentRelFromWorkspace}\` (nếu có).
   - Xác định đúng **1 trong 11 hướng edit** trong \`${configRel}\`:
     - \`remotion-social\`: Video Social/Shorts/Promo/UI/Captions (Remotion + Motion + GSAP + Lottie/Rive)
     - \`motion-canvas-tech\`: Video giải thích kỹ thuật, sơ đồ, code (Motion Canvas)
     - \`3d-cinematic\`: Video 3D Product Reveal, vật lý, hậu kỳ (Remotion + Three.js + R3F + Drei + Rapier + Postprocessing)
     - \`fast-media\`: Cắt ghép nhanh footage có sẵn, title card Satori, trộn audio/voice, xuất MP4 (FFmpeg + Mediabunny + Howler)
     - \`talking-head-vi\`: Video người nói tiếng Việt tự động (cắt khoảng lặng/ậm ừ, sub karaoke Be Vietnam Pro, zoom bám mặt SAFE ZONE, SFX, blueprint viral & Remotion)
     - \`reference-remake\`: Phân tích ngược video mẫu (\`rea-video\` -> \`VIDEO.md\` + báo cáo) rồi lên kế hoạch remake
     - \`youtube-hyperframes\`: Nghiên cứu kênh/hook/kịch bản (\`ytb-research-skills\`) + dựng video từ voiceover theo Design System bằng HyperFrames (\`ytb-edit-kit\`)
     - \`code-reel-animations\`: Dựng Reels/Shorts 9:16 hoạt hình thuần code không cần footage theo 15 phong cách viral (\`claude-animation-skills\`)
     - \`editorial-mascot\`: Mẫu sẵn Editorial Paper + Chibi Mascot 9:16 (nền kem \`#F5F0E6\`, Serif+Italic cam đất, 4 tầng, 5 loại thẻ, sub karaoke theo từng từ, mascot khớp xương 13 pose có nhép miệng + SFX/nhạc tự động)
     - \`trading-chart\`: Trading Chart (biểu đồ nến/chứng khoán/crypto, chữ bám đúng từ trong lời, người nói thật ở góc)
     - \`cartoon-edutainment\`: Hoạt hình kể chuyện **9:16 Reels/TikTok (mặc định chuẩn Safe Zone)** & **16:9 YouTube** kiểu hai nhân vật đối thoại 100% tự động với Mascot Na & Mít (\`mascot:pack\` + \`mascot:lipsync\` + \`render:cartoon\` / \`render:cartoon:16x9\`)
   - Có video gốc cần làm giống → đọc thêm skill \`reference-clone\` (clone nhịp/màu/âm/bố cục, so sánh \`library:compare\` + \`library:motion\` trước khi gửi duyệt; \`pipe:demo\` tự chạy cả hai khi dự án có video gốc).
   - Mọi hướng có render → đọc thêm skill \`auto-sound-design\` (SFX theo sự kiện hình + nhạc duck dưới giọng + master -14 LUFS).
   - Phong cách video mẫu CHƯA có trong bộ skill → skill \`skill-hunter\`: \`${suitePrefixCmd} run skills:hunt -- --project <ten-du-an> --style "<mô tả phong cách>"\` (đã có → dùng luôn; chưa có → tìm trên GitHub công khai → hiện danh sách ứng viên → người dùng XÁC NHẬN từng skill → \`skills:adopt\`).
   - Trước khi làm & sau MỌI feedback → skill \`feedback-learning\`: đọc \`${suiteRelFromWorkspace === '.' ? '' : suiteRelFromWorkspace + '/'}studio-library/LESSONS.md\` + \`references/lessons.md\` của skill đang dùng; ghi bài học: \`${suitePrefixCmd} run feedback -- --project <ten-du-an> --skill <ten-skill> --note "[00:12] ..."\`.
   - Nếu người dùng chưa chỉ rõ hướng edit, đề xuất 1 hướng phù hợp nhất dựa trên brief rồi mới triển khai.

2. **Chỉ kích hoạt đúng Skill của hướng đã chọn:**
   - Luôn bắt đầu bằng \`video-pipeline-router\` (\`${routerRel}\`).
   - Không nạp toàn bộ ${discoveredSkills.length} skill cùng lúc; chỉ đọc các skill được liệt kê trong \`tracks.<track>.skills\` của \`${configRel}\`.

3. **Chạy theo Dây chuyền 8 Công đoạn Chuẩn Editor (\`pipeline.mjs\` & \`style-learner.mjs\`):**
   - Khởi tạo dự án mới (tạo đủ 8 thư mục đầu vào \`00-intake/\`): \`${suitePrefixCmd} run pipe:new -- --name <ten-du-an> --track <ten-huong> --title "<tieu-de>"\`
   - Kiểm kê 8 đầu vào & tự phân chế độ (Đủ nguyên liệu / Thiếu nguyên liệu cần tự sáng tạo) + tự học từ Video mẫu: \`${suitePrefixCmd} run pipe:intake -- --project <ten-du-an>\`
   - Tự học phong cách & nhịp cắt/âm thanh từ video gốc vào \`style-library/\` & \`studio-library/\`: \`${suitePrefixCmd} run library:learn -- --video <ref.mp4> --style <ten-phong-cach>\`
   - Khớp giọng từng mili-giây (faster-whisper → sceneBounds → props.json): \`${suitePrefixCmd} run pipe:align -- --project <ten-du-an>\`
   - Sinh/Bổ sung bộ SFX + nhạc nền dự phòng (không bản quyền): \`${suitePrefixCmd} run sfx:synth\`
   - So bản dựng với video gốc (nhịp + contact-sheet cạnh nhau): \`${suitePrefixCmd} run library:compare -- --ref <goc.mp4> --video <demo.mp4>\`
   - So CHUYỂN ĐỘNG khung-theo-khung (sai số thời gian ms, sự kiện thiếu, đoạn lệch nhất; ý tưởng từ skill \`reanimate\`): \`${suitePrefixCmd} run library:motion -- --ref <goc.mp4> --video <ban-dung.mp4> [--level motion|exact]\` — đạt khi lệch ≤ 80 ms; lệch → sửa đoạn lệch nhất, render lại, so lại (tối đa 5 vòng).
   - Tự tìm VÙNG chuyển động nhỏ + easing từng chuyển động (ước lượng). Đọc easing của gốc trước khi dựng: \`${suitePrefixCmd} run library:motion -- --ref <goc.mp4> --easing-only\` → dùng dòng gợi ý Remotion interpolate/spring làm điểm xuất phát.
   - Sau demo: đưa 2 nút **Duyệt luôn** | **Mở trình edit để chỉnh** (Xưởng Dựng, skill \`editor-studio\`, chỉ chỉnh bản đã dựng — không dựng từ đầu): \`${suitePrefixCmd} run pipe:edit -- --project <ten-du-an>\` (hoặc editor.cmd); pipe:demo đã tự chuẩn bị timeline. Người dùng tự bấm "Xuất hoàn thiện" (= duyệt; agent không bấm thay). Agent sửa giùm trên timeline đang mở: \`${suitePrefixCmd} run editor:cli -- show|apply --project <ten-du-an> --ops ops.json [--dry-run]\`. Tách lớp được: editorial-mascot, remotion-social (mẫu MainVideo), talking-head-vi (chép file kế hoạch JSON của cut-silence/zoom/sub/add-sfx vào 04-build-render/talking-head/); hướng khác → 1 clip ĐÃ GỘP.
   - Quay trang web/WebGL (reanimate, số easing chính xác): \`${suitePrefixCmd} run web:capture|web:compare|web:easing -- ...\` (cài 1 lần khi người dùng đồng ý: \`node install.mjs --with-web-capture\`). Skill anim-* cần \`--with-anim-kit\`; trên Windows gọi \`python\` thay cho \`python3\`.
   - Chạy dây chuyền tới bản Demo duyệt khách (gắn watermark \`DEMO v1\` + timecode + storyboard): \`${suitePrefixCmd} run pipe:run -- --project <ten-du-an> --stage all\`
   - Khách yêu cầu sửa → ghi feedback + tự học + mở vòng Demo kế tiếp: \`${suitePrefixCmd} run pipe:revise -- --project <ten-du-an> --note "[00:12] ..." [--skill <ten-skill>]\`
   - Khách duyệt xong -> mở khóa Master & Bàn giao (kèm ghi nhớ bài học cho lần sau): \`${suitePrefixCmd} run pipe:approve -- --project <ten-du-an> --learn-rule "<bài học>"\` → \`${suitePrefixCmd} run pipe:run -- --project <ten-du-an> --stage master,deliver\`
   - Xem tiến độ / Kiểm tra môi trường / Đồng bộ GitHub: \`${suitePrefixCmd} run pipe:status -- --project <ten-du-an>\` · \`${suitePrefixCmd} run doctor\` · \`${suitePrefixCmd} run skills:check\` · \`${suitePrefixCmd} run skills:sync\`

4. **Nghiệm thu & Bàn giao:**
   - Mọi file video xuất cuối phải đạt chuẩn \`yuv420p\` + \`+faststart\` (kiểm tra qua \`${suitePrefixCmd} run media:probe -- <file.mp4>\`).
   - Xuất hoặc copy bản hoàn chỉnh cuối cùng vào \`${deliveryRelFromWorkspace}\`.
`;

writeBlock(path.join(workspaceRoot, 'AGENTS.md'), agentsMd);
writePointer('edit', suiteRoot);
console.log('[3/5] Generated dynamic AGENTS.md tailored to this workspace.');

// 4b. Bản tải bằng git clone: bật chốt chặn đẩy nhầm lịch sử riêng lên kho "-public" (scripts/git-hooks/pre-push).
if (fs.existsSync(path.join(suiteRoot, '.git')) && fs.existsSync(path.join(suiteRoot, 'scripts', 'git-hooks', 'pre-push'))) {
  const cur = spawnSync('git', ['-C', suiteRoot, 'config', '--get', 'core.hooksPath'], { encoding: 'utf8' });
  if (!(cur.stdout || '').trim()) {
    const r = spawnSync('git', ['-C', suiteRoot, 'config', 'core.hooksPath', 'scripts/git-hooks'], { encoding: 'utf8' });
    console.log(`  ${r.status === 0 ? 'OK  ' : 'WARN'} git hooks -> scripts/git-hooks (chặn đẩy lên kho -public từ thư mục có lịch sử riêng)`);
  }
}

// 5. Install npm dependencies sequentially (safe on Windows/macOS/Linux)
if (skipNpm) {
  console.log('[4/5] Skipped npm install (--skip-npm).');
} else {
  console.log('[4/5] Installing npm dependencies sequentially...');
  const seenDirs = new Set([suiteRoot]);
  const installTargets = [{ label: 'root-toolkit', dir: suiteRoot }];
  // Xưởng Dựng (trình dựng timeline): Remotion Player/renderer + React + esbuild, phiên bản ghim cứng
  if (fs.existsSync(path.join(suiteRoot, 'apps', 'editor', 'package.json'))) installTargets.push({ label: 'editor (Xưởng Dựng)', dir: path.join(suiteRoot, 'apps', 'editor') });
  for (const id of selectedTracks) {
    if (id === 'fast-media') continue;
    const dir = path.join(suiteRoot, baseConfig.tracks[id].engineDir);
    if (!seenDirs.has(dir) && fs.existsSync(path.join(dir, 'package.json'))) {
      seenDirs.add(dir);
      installTargets.push({ label: id, dir });
    }
  }

  for (const target of installTargets) {
    console.log(`  -> Installing ${target.label} (${target.dir})...`);
    // Cài mới dùng npm ci. Không chạy script do gói npm khai báo.
    // Đã có node_modules (cập nhật) → npm install; nếu npm vẫn viết lại file khoá thì trả nguyên bản của kho,
    // để git status sạch và `git pull` / cap-nhat không bị chặn.
    const lockFile = path.join(target.dir, 'package-lock.json');
    const lockBefore = fs.existsSync(lockFile) ? fs.readFileSync(lockFile) : null;
    const useCi = Boolean(lockBefore) && !fs.existsSync(path.join(target.dir, 'node_modules'));
    if (!lockBefore) throw Error('Thiếu package-lock.json của '+target.label);
    const packages=JSON.parse(lockBefore.toString('utf8')).packages;
    for(const [key,dep] of Object.entries(packages)) {
      if(!key)continue;
      if(!dep.resolved?.startsWith('https://registry.npmjs.org/') || !/^sha(256|384|512)-/.test(dep.integrity||'')) throw Error('Phụ thuộc ngoài nguồn hoặc thiếu mã kiểm tra: '+key);
    }
    const res = spawnCmd('npm', ['--prefix',target.dir,useCi?'ci':'install','--no-audit','--no-fund','--ignore-scripts','--registry=https://registry.npmjs.org/'],{stdio:'inherit'});
    if (lockBefore && fs.existsSync(lockFile) && !fs.readFileSync(lockFile).equals(lockBefore)) {
      fs.writeFileSync(lockFile, lockBefore);
      console.log(`  (giữ nguyên package-lock.json của ${target.label} như trong kho)`);
    }
    if (res.status !== 0) {
      console.error(`Failed installing dependencies for ${target.label}`);
      process.exit(res.status ?? 1);
    }
  }
  // Gộp thư viện trùng giữa các engine bằng hard link (cùng bản → 1 bản trên đĩa, ~500 MB); lỗi thì bỏ qua, không chặn cài
  if (installTargets.length > 1) {
    console.log('  -> Gộp thư viện trùng giữa các engine (deps:dedupe)...');
    spawnSync('node', [path.join(suiteRoot, 'scripts', 'deps-dedupe.mjs')], { stdio: 'inherit' });
  }
}

// 5b. SFX + nhạc nền dự phòng không bản quyền: không đóng sẵn trong bản portable (sinh lại vài giây, nhẹ zip ~10 MB)
if (!fs.existsSync(path.join(suiteRoot, 'studio-library', 'bgm', 'bed-lofi-90bpm.wav'))) {
  console.log('  -> Sinh SFX + nhạc nền dự phòng (sfx:synth)...');
  spawnSync('node', [path.join(suiteRoot, 'scripts', 'sfx-synth.mjs')], { stdio: 'inherit' });
}

// 5b2. Tự động đóng gói kho Mascot Reference (V3.0, V3.1 và mọi ảnh mascot mới thêm) — incremental, không chặn cài nếu chưa có thư mục Ref
const mascotPacker = path.join(suiteRoot, 'scripts', 'mascot-packer.py');
if (fs.existsSync(mascotPacker)) {
  console.log('  -> Tự động đồng bộ kho Mascot Reference (mascot:pack)...');
  const pyBin = sysDeps.pythonBin || 'python';
  const mp = spawnSync(pyBin, [mascotPacker], { stdio: 'inherit' });
  if (mp.status !== 0) {
    console.warn('  WARN Chưa đồng bộ được kho Mascot (chưa có thư mục Ref hoặc thiếu Pillow/numpy) — bỏ qua.');
  }
}
if (!offline && !skipSystem && fs.existsSync(path.join(suiteRoot, 'scripts', 'setup-rhubarb.mjs'))) {
  console.log('  -> Kiểm tra / cài đặt Rhubarb Lip-Sync CLI (mascot:setup)...');
  const rhubarb = spawnSync(process.execPath, [path.join(suiteRoot, 'scripts', 'setup-rhubarb.mjs')], { stdio: 'inherit' });
  if(rhubarb.status!==0)console.warn('Chưa cài được Rhubarb, xem thông báo kiểm tra phía trên.');
}

// 5c. --with-content: bộ Content Creator nằm cạnh bộ này (không gọi ngược --with-edit, nên không lặp).
const CONTENT_REPO = 'https://github.com/HNTteam/content-creator-suite-public.git';
const CONTENT_PKG = 'hct-content-creator-suite';
const isContent = (d) => { try { return JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).name === CONTENT_PKG; } catch { return false; } };
let contentFailed = false;
if (hasFlag('--with-content') && !offline) {
  console.log('\n[5c] Bộ Content Creator (--with-content)...');
  const parent = path.dirname(suiteRoot);
  const fromPointer = readPointer().content;
  let contentDir = [fromPointer, ...fs.readdirSync(parent).map((n) => path.join(parent, n))].find((d) => d && isContent(d)) || null;
  if (contentDir && fs.existsSync(path.join(contentDir, '.git'))) {
    console.log(`  Đã có ở ${contentDir}: cập nhật.`);
    const r = spawnSync(process.execPath, [path.join(suiteRoot, 'scripts', 'update-from-github.mjs'), '--only-content', contentDir], { stdio: 'inherit' });
    contentFailed = r.status !== 0;
  } else if (contentDir) {
    console.log(`  Đã có ở ${contentDir} (bản zip, không cập nhật được): chạy lại bộ cài của nó.`);
    contentFailed = spawnSync(process.execPath, [path.join(contentDir, 'install.mjs'), '--offline', ...(skipSystem ? ['--skip-system'] : [])], { cwd: contentDir, stdio: 'inherit' }).status !== 0;
  } else {
    contentDir = path.join(parent, 'Content Creator');
    if (fs.existsSync(contentDir) && fs.readdirSync(contentDir).length) {
      console.log(`  DỪNG: "${contentDir}" đã có và không phải bộ Content. Không ghi đè. Chỉ định chỗ khác hoặc dọn thư mục đó rồi chạy lại.`);
      contentFailed = true;
    } else if (spawnSync('git', ['--version'], { encoding: 'utf8' }).status !== 0) {
      console.log('  LỖI: chưa có Git. Cài Git (Windows: winget install -e --id Git.Git) rồi chạy lại với --with-content.');
      contentFailed = true;
    } else {
      console.log(`  Tải ${CONTENT_REPO} -> ${contentDir}`);
      try {
        installPartner(CONTENT_REPO,'content-creator',contentDir);
        contentFailed = spawnSync(process.execPath, [path.join(contentDir,'install.mjs'),'--offline',...(skipSystem?['--skip-system']:[])],{cwd:contentDir,stdio:'inherit'}).status!==0;
      } catch(e) {console.error('DỪNG:',e.message);contentFailed=true}
    }
  }
  if (contentDir && isContent(contentDir)) writePointer('content', contentDir);
  console.log(contentFailed ? '  WARN Bộ Content chưa xong — xem dòng LỖI/DỪNG ở trên.' : `  OK  Bộ Content: ${contentDir}`);
}

// 6. Run doctor verification
console.log('\n[5/5] Running doctor verification...\n');
const doc = spawnSync('node', [path.join(suiteRoot, 'scripts', 'doctor.mjs')], {
  stdio: 'inherit',
});
// Kiểm lần cuối: skill ghim phải có đủ (trừ khi cố ý --offline).
let pinnedMissing = false;
if (!offline) {
  const pc = spawnSync(process.execPath, [path.join(suiteRoot, 'scripts', 'fetch-pinned-skills.mjs'), '--check'], { encoding: 'utf8' });
  const miss = (pc.stdout || '').split(/\r?\n/).filter((l) => l.includes('THIẾU'));
  if (miss.length) {
    pinnedMissing = true;
    console.log(`\nLỖI: còn thiếu skill ghim sau khi cài:\n${miss.join('\n')}\n  Chạy lại: node scripts/fetch-pinned-skills.mjs (cần mạng tới github.com) rồi chạy lại bộ cài.`);
  }
}
process.exit((doc.status ?? 0) || (contentFailed || pinnedMissing ? 1 : 0));
