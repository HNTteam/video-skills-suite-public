#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sync } from './lib/secure-sync.mjs';
import { spawnCmd } from './lib/run-cmd.mjs';
const suiteRoot=fileURLToPath(new URL('../',import.meta.url));
const readJson=f=>JSON.parse(fs.readFileSync(path.join(suiteRoot,f),'utf8').replace(/^\uFEFF/,''));
const registry=readJson('sources.registry.json');
// Bản công khai kèm upstream.base.json (mốc nguồn của lần phát hành) thay cho file khóa của máy chính.
// Chưa có file khóa, hoặc vừa cập nhật sang lần phát hành khác: lấy lại mốc từ đó.
if(fs.existsSync(path.join(suiteRoot,'upstream.base.json'))) {
  const base=readJson('upstream.base.json');
  const dest=path.join(suiteRoot,'upstream.lock.json');
  if(!fs.existsSync(dest)||readJson('upstream.lock.json').base!==base.base) fs.writeFileSync(dest,JSON.stringify(base,null,2)+'\n');
}
const lock=readJson('upstream.lock.json');
const [command='check',...rest]=process.argv.slice(2);
const hasFlag=flag=>rest.includes(flag);
if (command === 'sources') {
  console.log('=== GITHUB REPOSITORIES ===\n');
  console.log('[A] Agent Skills Upstream (auto-syncable via "npm run skills:sync"):');
  for (const s of registry.skillsUpstream) {
    const localSha = lock.skillsUpstream?.[s.id]?.commit?.slice(0, 7) || 'unknown';
    console.log(`  - ${s.name.padEnd(18)} | ${s.repo} (local: ${localSha})`);
  }
  console.log('\n[B] Core Libraries & Engines :');
  for (const lib of registry.librariesUpstream) {
    console.log(`  - ${lib.name.padEnd(22)} | ${lib.repo}`);
  }
  process.exit(0);
}


if (['auto','sync','check'].includes(command)) {
  try {await sync(command,rest)}
  catch(e){console.error('DỪNG:',e.message); process.exitCode=1}
  if(command==='check' && hasFlag('--deps')) spawnCmd(process.execPath,[fileURLToPath(import.meta.url),'deps'],{stdio:'inherit'});
} else if (command === 'deps') {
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
    const npmCmd = upgrade ? ['--prefix', item.dir, 'update', '--ignore-scripts', '--no-audit', '--no-fund'] : ['--prefix', item.dir, 'outdated'];
    spawnCmd('npm', npmCmd, { stdio: 'inherit' });
  }
  process.exit(0);
}

else { console.error(`Unknown command: ${command}. Use: check | sync | deps | sources`);
process.exit(1); }

