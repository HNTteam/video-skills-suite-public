#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './lib/config.mjs';

const config = loadConfig();
const { suiteRoot } = config;

const [command, ...rest] = process.argv.slice(2);
const getArg = (flag, fallback = null) => {
  const idx = rest.indexOf(flag);
  return idx !== -1 && rest[idx + 1] ? rest[idx + 1] : fallback;
};

if (!command || command === 'list') {
  console.log('=== AVAILABLE EDITING TRACKS ===\n');
  for (const [id, track] of Object.entries(config.tracks)) {
    console.log(`• ${id}`);
    console.log(`  ${track.label}`);
    console.log(`  Engine: ${track.engineDir}`);
    console.log(`  Phù hợp: ${track.bestFor.join(' | ')}`);
    console.log(`  Skills (${track.skills.length}): ${track.skills.map((s) => path.basename(s)).join(', ')}\n`);
  }
  console.log('Khởi tạo dự án mới:');
  console.log('  npm run track:init -- --track <track-id> --name <ten-du-an>');
  process.exit(0);
}

if (command === 'init') {
  const trackId = getArg('--track');
  const projectName = getArg('--name');

  if (!trackId || !config.tracks[trackId] || !projectName) {
    console.error('Usage: npm run track:init -- --track <remotion-social|motion-canvas-tech|3d-cinematic|fast-media> --name <project-name>');
    process.exit(1);
  }

  const safeName = projectName.replace(/[^a-zA-Z0-9_-]/g, '-');
  const track = config.tracks[trackId];
  const templateDir = path.join(suiteRoot, track.engineDir);
  const projectsBase = path.resolve(suiteRoot, config.workspacePaths.projects);
  const destDir = path.join(projectsBase, safeName);

  if (fs.existsSync(destDir)) {
    console.error(`Project already exists: ${destDir}`);
    process.exit(1);
  }

  fs.mkdirSync(destDir, { recursive: true });

  fs.cpSync(templateDir, destDir, {
    recursive: true,
    filter: (src) => {
      const base = path.basename(src);
      return base !== 'node_modules' && base !== 'out';
    },
  });

  const templateNm = path.join(templateDir, 'node_modules');
  const destNm = path.join(destDir, 'node_modules');
  let linkedModules = false;
  if (fs.existsSync(templateNm) && !fs.existsSync(destNm)) {
    try {
      fs.symlinkSync(templateNm, destNm, process.platform === 'win32' ? 'junction' : 'dir');
      linkedModules = true;
    } catch {
      linkedModules = false;
    }
  }

  const profile = {
    projectName: safeName,
    track: trackId,
    label: track.label,
    createdAt: new Date().toISOString(),
    suiteRootRelative: path.relative(destDir, suiteRoot).replace(/\\/g, '/'),
    activeSkills: track.skills,
    deliveryDirRelative: path.relative(destDir, path.resolve(suiteRoot, config.workspacePaths.delivery)).replace(/\\/g, '/'),
  };
  fs.writeFileSync(path.join(destDir, 'EDIT_PROFILE.json'), JSON.stringify(profile, null, 2), 'utf8');

  console.log(`Created project: ${destDir}`);
  console.log(`Track: ${track.label}`);
  console.log(`Active skills (${track.skills.length}): ${track.skills.map((s) => path.basename(s)).join(', ')}`);
  if (!linkedModules && fs.existsSync(templateNm)) {
    console.log(`Note: Symlink/junction skipped. Run "npm install" inside ${destDir} if needed.`);
  }
  process.exit(0);
}

console.error(`Unknown command: ${command}. Use "list" or "init".`);
process.exit(1);
