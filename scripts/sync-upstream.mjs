#!/usr/bin/env node
/**
 * Upstream GitHub Registry & Auto-Sync Tool for Video Skills Suite
 *
 * Dual-mode architecture:
 *   - Local stable snapshot (offline-safe, works out of the box)
 *   - GitHub upstream sync (pulls latest official skill & library updates on demand)
 *
 * Usage:
 *   node scripts/sync-upstream.mjs check [--deps]          Check GitHub for newer skill commits (read-only)
 *   node scripts/sync-upstream.mjs sync [--force] [--only <id>]  Pull latest skills from GitHub into local suite
 *   node scripts/sync-upstream.mjs deps [--upgrade]        Check (or upgrade) npm packages across tracks
 *   node scripts/sync-upstream.mjs sources                 Print all 20 official GitHub repository links
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const suiteRoot = path.resolve(__dirname, '..');
const registryPath = path.join(suiteRoot, 'sources.registry.json');
const lockPath = path.join(suiteRoot, 'upstream.lock.json');

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const registry = readJson(registryPath);
const lock = fs.existsSync(lockPath)
  ? readJson(lockPath)
  : { schemaVersion: 1, lastCheckedAt: null, skillsUpstream: {} };

const [command = 'check', ...rest] = process.argv.slice(2);
const hasFlag = (f) => rest.includes(f);
const getArg = (f, fallback = null) => {
  const idx = rest.indexOf(f);
  return idx !== -1 && rest[idx + 1] && !rest[idx + 1].startsWith('--') ? rest[idx + 1] : fallback;
};

function appendDescription(skillMd, extra) {
  if (!fs.existsSync(skillMd)) return false;
  const t = fs.readFileSync(skillMd, 'utf8');
  if (t.includes(extra)) return false;
  const u = t.replace(/^(description:[ \t]*)(["']?)(.+?)\2[ \t]*$/m, (m, k, q, v) => `${k}${q}${v} ${extra}${q}`);
  if (u === t) return false;
  fs.writeFileSync(skillMd, u, 'utf8');
  return true;
}

function getRemoteHead(gitUrl) {
  const res = spawnSync('git', ['ls-remote', gitUrl, 'HEAD'], { encoding: 'utf8', timeout: 8000 });
  if (res.status !== 0) {
    return { ok: false, error: (res.stderr || 'git ls-remote failed').trim() };
  }
  const sha = (res.stdout || '').trim().split(/\s+/)[0];
  return sha ? { ok: true, sha } : { ok: false, error: 'Empty remote HEAD' };
}

function syncSkillRepo(item, tmpBase) {
  const cloneDir = path.join(tmpBase, item.id);
  const sparsePaths = [...new Set(item.syncRules.filter((r) => !r.isFile).map((r) => r.sourceSubdir).filter(Boolean))];
  console.log(`  -> Sparse-cloning ${item.gitUrl} (${sparsePaths.join(', ')})...`);
  const clone = spawnSync(
    'git',
    ['clone', '--depth', '1', '--filter=blob:none', '--sparse', item.gitUrl, cloneDir],
    { encoding: 'utf8', timeout: 60000 },
  );
  if (clone.status !== 0) {
    throw new Error(`Failed to clone ${item.gitUrl}: ${(clone.stderr || '').trim()}`);
  }
  if (sparsePaths.length > 0) {
    const sp = spawnSync('git', ['-C', cloneDir, 'sparse-checkout', 'set', ...sparsePaths], {
      encoding: 'utf8',
      timeout: 60000,
    });
    if (sp.status !== 0) {
      throw new Error(`Failed sparse-checkout for ${item.id}: ${(sp.stderr || '').trim()}`);
    }
  }

  // Ghim commit (item.pin): lấy đúng commit đã duyệt thay vì HEAD mới nhất
  if (item.pin) {
    const f = spawnSync('git', ['-C', cloneDir, 'fetch', '--depth', '1', '--filter=blob:none', 'origin', item.pin], { encoding: 'utf8', timeout: 60000 });
    const co = f.status === 0 ? spawnSync('git', ['-C', cloneDir, 'checkout', '-q', item.pin], { encoding: 'utf8', timeout: 60000 }) : f;
    if (co.status !== 0) throw new Error(`Không lấy được commit ghim ${item.pin} của ${item.id}: ${(co.stderr || '').trim()}`);
  }

  const sha = spawnSync('git', ['-C', cloneDir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
  const commitDate = spawnSync('git', ['-C', cloneDir, 'log', '-1', '--format=%cI'], { encoding: 'utf8' }).stdout.trim();

  const targetDir = path.join(suiteRoot, item.targetGroup);
  fs.mkdirSync(targetDir, { recursive: true });

  // CHỈ thay các thư mục do chính nguồn này quản lý (tên sẽ chép lần này + tên đã chép ở lần đồng bộ trước,
  // ghi trong upstream.lock.json › managed). Skill tạo tại chỗ (vd. editor-studio) không bao giờ bị xoá.
  const preserveSet = new Set(item.preserveLocal || []);
  const incoming = new Set();
  for (const rule of item.syncRules) {
    const srcPath = path.join(cloneDir, rule.sourceSubdir);
    if (!fs.existsSync(srcPath) || (rule.mode === 'single' && rule.destPath)) continue;
    if (rule.mode === 'single') incoming.add(rule.destName);
    else if (rule.mode === 'children') for (const ch of fs.readdirSync(srcPath, { withFileTypes: true })) if (ch.isDirectory()) incoming.add(`${rule.prefix || ''}${ch.name}`); // tên trong exclude cũng xoá nếu còn sót
  }
  const managedBefore = lock.skillsUpstream?.[item.id]?.managed || [];
  for (const name of new Set([...incoming, ...managedBefore])) {
    if (preserveSet.has(name)) continue;
    const d = path.join(targetDir, name);
    if (fs.existsSync(d) && fs.statSync(d).isDirectory()) fs.rmSync(d, { recursive: true, force: true });
  }

  let copiedCount = 0;
  for (const rule of item.syncRules) {
    const srcPath = path.join(cloneDir, rule.sourceSubdir);
    if (!fs.existsSync(srcPath)) continue;

    if (rule.mode === 'single' && rule.destPath) {
      // Thư mục/tệp dùng chung đặt theo đường dẫn từ gốc suite (vd. kit/ mà 15 skill anim-* tìm ở <skill>/../../kit).
      // Đồng bộ lại thì thay mã nguồn nhưng GIỮ phần đã cài tại chỗ (node_modules, vendor, models, .venv).
      const destPath = path.join(suiteRoot, rule.destPath);
      const keep = new Set(rule.keepInstalled || ['node_modules', 'vendor', 'models', '.venv']);
      if (fs.existsSync(destPath) && fs.statSync(destPath).isDirectory()) {
        for (const e of fs.readdirSync(destPath)) if (!keep.has(e)) fs.rmSync(path.join(destPath, e), { recursive: true, force: true });
      }
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.cpSync(srcPath, destPath, { recursive: true });
      continue;
    }
    if (rule.mode === 'single') {
      const destPath = path.join(targetDir, rule.destName);
      fs.cpSync(srcPath, destPath, { recursive: true });
      copiedCount++;
    } else if (rule.mode === 'children') {
      for (const child of fs.readdirSync(srcPath, { withFileTypes: true })) {
        if (!child.isDirectory()) continue;
        const origName = child.name;
        const destName = `${rule.prefix || ''}${origName}`;
        // exclude: skill đã lưu trữ khi tinh gọn (bản 4.0.0) — đồng bộ không đem lại
        if ((rule.exclude || []).includes(destName)) continue;
        const destPath = path.join(targetDir, destName);
        fs.cpSync(path.join(srcPath, origName), destPath, { recursive: true });

        if (rule.prefix) {
          const skillMd = path.join(destPath, 'SKILL.md');
          if (fs.existsSync(skillMd)) {
            const content = fs.readFileSync(skillMd, 'utf8');
            const updated = content.replace(new RegExp(`^name:\\s*["']?${origName}["']?\\s*$`, 'm'), `name: ${destName}`);
            fs.writeFileSync(skillMd, updated, 'utf8');
          }
        }
        // descriptionAppend: từ khoá gọi tiếng Việt thêm vào mô tả skill upstream (bản 4.0.1) — đồng bộ lại vẫn giữ.
        const extra = rule.descriptionAppend?.[destName];
        if (extra) appendDescription(path.join(destPath, 'SKILL.md'), extra);
        copiedCount++;
      }
    }
  }

  lock.skillsUpstream[item.id] = {
    repo: item.repo,
    commit: sha,
    commitDate,
    syncedAt: new Date().toISOString(),
    managed: [...incoming].filter((n) => !preserveSet.has(n)).sort(),
  };

  console.log(`  OK  ${item.name}: synced ${copiedCount} skills -> ${item.targetGroup} (${sha.slice(0, 7)})`);
}

if (command === 'sources') {
  console.log('=== 20 OFFICIAL GITHUB REPOSITORIES ===\n');
  console.log('[A] Agent Skills Upstream (auto-syncable via "npm run skills:sync"):');
  for (const s of registry.skillsUpstream) {
    const localSha = lock.skillsUpstream?.[s.id]?.commit?.slice(0, 7) || 'unknown';
    console.log(`  - ${s.name.padEnd(18)} | ${s.repo} (local: ${localSha})`);
  }
  console.log('\n[B] Core Libraries & Engines (17 repos):');
  for (const lib of registry.librariesUpstream) {
    console.log(`  - ${lib.name.padEnd(22)} | ${lib.repo}`);
  }
  process.exit(0);
}

if (command === 'check') {
  console.log('=== CHECKING UPSTREAM GITHUB SKILLS ===\n');
  let updatesAvailable = 0;
  let offlineCount = 0;

  for (const item of registry.skillsUpstream) {
    const localSha = lock.skillsUpstream?.[item.id]?.commit || '';
    const remote = getRemoteHead(item.gitUrl);
    if (!remote.ok) {
      offlineCount++;
      console.log(`  OFFLINE ${item.id.padEnd(18)} -> Using local stable snapshot (${localSha.slice(0, 7) || 'n/a'})`);
      continue;
    }
    if (remote.sha === localSha) {
      console.log(`  LATEST  ${item.id.padEnd(18)} -> ${remote.sha.slice(0, 7)} (${item.repo})`);
    } else {
      updatesAvailable++;
      console.log(`  UPDATE! ${item.id.padEnd(18)} -> local ${localSha.slice(0, 7) || 'none'} => GitHub ${remote.sha.slice(0, 7)} (${item.repo})`);
    }
  }

  lock.lastCheckedAt = new Date().toISOString();
  fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n', 'utf8');

  if (updatesAvailable > 0) {
    console.log(`\n${updatesAvailable} upstream skill repo(s) have newer versions. Run: npm run skills:sync`);
  } else if (offlineCount > 0) {
    console.log('\nNetwork unavailable — local stable snapshot is active and ready to use.');
  } else {
    console.log('\nAll upstream skills are up to date with GitHub.');
  }

  if (hasFlag('--deps')) {
    console.log('\n=== CHECKING NPM PACKAGE UPDATES ===');
    const dirs = [
      suiteRoot,
      path.join(suiteRoot, 'tracks/01-remotion-social'),
      path.join(suiteRoot, 'tracks/02-motion-canvas-tech'),
      path.join(suiteRoot, 'tracks/03-3d-r3f-cinematic'),
    ];
    for (const d of dirs) {
      if (!fs.existsSync(path.join(d, 'node_modules'))) continue;
      console.log(`\n[${path.relative(suiteRoot, d) || 'root-toolkit'}]`);
      spawnSync('npm', ['--prefix', d, 'outdated'], { stdio: 'inherit', shell: true });
    }
  }
  process.exit(0);
}

if (command === 'sync' || command === 'auto') {
  const isAuto = command === 'auto';
  const force = hasFlag('--force');
  const onlyId = getArg('--only');
  const cooldownMin = Number(getArg('--cooldown-min', isAuto ? '60' : '0'));

  if (isAuto && !force && cooldownMin > 0 && lock.lastCheckedAt) {
    const elapsedMin = (Date.now() - new Date(lock.lastCheckedAt).getTime()) / 60000;
    if (elapsedMin >= 0 && elapsedMin < cooldownMin) {
      console.log(`[Auto-Sync] Đã kiểm tra GitHub ${Math.round(elapsedMin)} phút trước (cooldown ${cooldownMin}p) — dùng bản local.`);
      process.exit(0);
    }
  }

  const targets = onlyId
    ? registry.skillsUpstream.filter((x) => x.id === onlyId)
    : registry.skillsUpstream;

  if (targets.length === 0) {
    console.error(`Unknown skill upstream id: ${onlyId}`);
    process.exit(1);
  }

  console.log(isAuto ? '=== TỰ ĐỘNG KIỂM TRA & CẬP NHẬT SKILL TỪ GITHUB ===\n' : '=== SYNCING SKILLS FROM UPSTREAM GITHUB ===\n');
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'video-skills-sync-'));
  let syncedAny = false;

  try {
    for (const item of targets) {
      const localSha = lock.skillsUpstream?.[item.id]?.commit || '';
      const remote = getRemoteHead(item.gitUrl);
      if (!remote.ok) {
        console.log(`  SKIP ${item.id}: không kết nối được GitHub — giữ nguyên bản ổn định local.`);
        continue;
      }
      if (item.pin) remote.sha = item.pin; // nguồn ghim commit: chỉ đổi khi sửa "pin" trong sources.registry.json
      if (!force && remote.sha === localSha) {
        if (!isAuto) console.log(`  OK   ${item.id}: already at latest commit (${remote.sha.slice(0, 7)}).`);
        continue;
      }
      console.log(`  NEW! ${item.id}: phát hiện commit mới (${localSha.slice(0, 7) || 'none'} -> ${remote.sha.slice(0, 7)}), đang cập nhật...`);
      syncSkillRepo(item, tmpBase);
      syncedAny = true;
    }

    lock.lastCheckedAt = new Date().toISOString();
    fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n', 'utf8');
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }

  // Re-wire workspace platforms if workspace.local.json exists and something changed
  const localCfgPath = path.join(suiteRoot, 'workspace.local.json');
  if (syncedAny && fs.existsSync(localCfgPath)) {
    const localCfg = JSON.parse(fs.readFileSync(localCfgPath, 'utf8'));
    const wsRoot = path.resolve(suiteRoot, localCfg.workspaceRoot || '..');
    const platforms = (localCfg.platforms || ['all']).join(',');
    console.log('\nĐang tự động nối lại bản skill mới cho các nền tảng AI...');
    spawnSync('node', [path.join(suiteRoot, 'install.mjs'), '--workspace', wsRoot, '--platform', platforms, '--no-sync', '--skip-npm', '--skip-system'], {
      stdio: 'inherit',
    });
  }
  if (syncedAny) {
    // Bản upstream mới ghi đè thư mục skill → chép lại bài học tự học (lessons.md + khối "Bài học bắt buộc") từ CSDL
    spawnSync('node', [path.join(suiteRoot, 'scripts', 'feedback-learn.mjs'), 'reapply'], { stdio: 'inherit' });
  }

  console.log(syncedAny ? '\nĐã tự động cập nhật xong các bản skill mới từ GitHub.' : '\nToàn bộ skill đã ở phiên bản mới nhất.');
  process.exit(0);
}

if (command === 'deps') {
  const upgrade = hasFlag('--upgrade');
  const dirs = [
    { label: 'root-toolkit', dir: suiteRoot },
    { label: 'track-01 (remotion-social)', dir: path.join(suiteRoot, 'tracks/01-remotion-social') },
    { label: 'track-02 (motion-canvas-tech)', dir: path.join(suiteRoot, 'tracks/02-motion-canvas-tech') },
    { label: 'track-03 (3d-r3f-cinematic)', dir: path.join(suiteRoot, 'tracks/03-3d-r3f-cinematic') },
  ];

  for (const item of dirs) {
    if (!fs.existsSync(path.join(item.dir, 'node_modules'))) {
      console.log(`SKIP ${item.label}: node_modules not installed.`);
      continue;
    }
    console.log(`\n=== ${upgrade ? 'UPDATING' : 'CHECKING'} ${item.label} ===`);
    const npmCmd = upgrade ? ['--prefix', item.dir, 'update', '--no-audit', '--no-fund'] : ['--prefix', item.dir, 'outdated'];
    spawnSync('npm', npmCmd, { stdio: 'inherit', shell: true });
  }
  process.exit(0);
}

console.error(`Unknown command: ${command}. Use: check | sync | deps | sources`);
process.exit(1);
