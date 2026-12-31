import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const digest = text => createHash('sha256').update(text).digest('hex');
const stamp = text => text + '<!-- editor-suites:' + digest(text) + ' -->\n';

// Only refresh an untouched generated file. A local command with the same name wins.
export function installCommand(workspace, suite, name) {
  const template = path.join(suite, 'scripts', 'claude', name + '.md');
  if (!fs.existsSync(template)) return;
  const root = path.relative(workspace, suite).replaceAll('\\', '/') || '.';
  if (/["`\r\n]/.test(root)) throw Error('Tên thư mục không dùng được trong lệnh Claude.');
  const body = fs.readFileSync(template, 'utf8').replaceAll('{{suite}}', () => root).trimEnd() + '\n';
  const dir = path.join(workspace, '.claude', 'commands');
  const file = path.join(dir, name + '.md');
  for (const dest of [path.dirname(dir), dir, file]) {
    if (fs.lstatSync(dest, {throwIfNoEntry:false})?.isSymbolicLink()) {
      console.warn('Giữ liên kết riêng:', dest);
      return;
    }
  }
  fs.mkdirSync(dir, {recursive:true});
  const text = stamp(body);
  if (fs.existsSync(file)) {
    const old = fs.readFileSync(file, 'utf8').replaceAll('\r\n','\n');
    if (old === text) return;
    if (old !== stamp(old.replace(/<!-- editor-suites:[a-f0-9]{64} -->\n$/, ''))) {
      console.warn('Giữ lệnh riêng:', file);
      return;
    }
  }
  fs.writeFileSync(file, text, 'utf8');
  console.log('  OK  /' + name, file);
}
