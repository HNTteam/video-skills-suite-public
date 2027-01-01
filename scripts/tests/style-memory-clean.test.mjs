import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { pythonBin, suiteRoot } from '../lib/env.mjs';
import { loadCatalog } from '../lib/style-catalog.mjs';
import { matchStyles } from '../lib/style-match.mjs';
import { isProtected } from '../lib/cleanup.mjs';
import { purge, restore, moveToTrash, batches, walk } from '../lib/trash.mjs';
import { mergeDb, upgradeDb } from '../lib/lessons.mjs';

const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const put = (f, v = 'x') => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof v === 'string' || Buffer.isBuffer(v) ? v : JSON.stringify(v)); };
const DAY = 86400000;

/** Bộ Edit giả trong thư mục tạm: không đụng dự án hay sổ bài học thật. */
function suite(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'edit phong cách '));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const cwd = path.join(home, 'bo');
  for (const f of ['pipeline.config.json', 'package.json', 'scripts']) fs.cpSync(path.join(suiteRoot, f), path.join(cwd, f), { recursive: true });
  for (const n of ['01-remotion-social', '06-trading-chart']) put(path.join(cwd, 'tracks', n, 'package.json'), {});
  for (const n of ['07-audio-media-render/auto-sound-design', '10-talking-head-automation/add-sfx', '09-editing-craft-specs/match-cut', '09-editing-craft-specs/caption-animation']) put(path.join(cwd, n, 'SKILL.md'), '---\nname: x\n---\n');
  put(path.join(cwd, 'workspace.local.json'), { workspaceRoot: '.', workspacePaths: { projects: 'projects', delivery: '../Nghiem thu' }, pythonBin });
  const run = (script, ...a) => { const r = spawnSync(process.execPath, [`scripts/${script}`, ...a], { cwd, encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' } }); return { code: r.status, out: r.stdout + r.stderr }; };
  return { home, cwd, run, dir: (n) => path.join(cwd, 'projects', n) };
}

test('Câu mô tả tìm đúng phong cách, chất liệu lạ thì báo chưa có', () => {
  const cat = loadCatalog().filter((e) => !e.learned).map((e) => ({ ...e, delivered: 0 }));
  const cases = [
    ['hoạt hình màu nước', null], ['claymation đất sét', null], ['anime Nhật', null], ['phong cách Van Gogh', null], ['stop motion lego', null], ['múa rối bóng', null],
    ['hoạt hình hai nhân vật đối thoại', 'cartoon-edutainment'], ['biểu đồ nến phân tích kỹ thuật', 'trading-chart'], ['kể chuyện lịch sử 3D', 'cel-story-3d-viet'],
    ['người thật nói trước máy quay có phụ đề', 'talking-head-remotion-edit'], ['TVC sản phẩm một người kể', 'youtube-hyperframes'],
    ['reel ưu đãi 15 giây', 'reel-uu-dai-15s'], ['vẽ ranh đất flycam', 've-lo-dat-flycam'], ['người que giải thích', 'anim-stick-figure'], ['bản đồ 3D vẽ đường đi', 'anim-map-route'],
  ];
  for (const [q, want] of cases) assert.equal(matchStyles(q, cat).match, want, q);
  assert.equal(matchStyles('hoạt hình hai nhân vật', cat, { cast: 'dialogue' }).match, 'cartoon-edutainment');
  for (const e of cat) { assert.ok(e.label && e.track && e.bestFor && Array.isArray(e.needs) && Array.isArray(e.scriptRules), e.id); for (const c of e.fit.cannotMatch || []) assert.doesNotThrow(() => new RegExp(c.pattern, 'i')); }
});

test('Dự án mới phải tìm trước khi duyệt kế hoạch, dự án cũ chỉ được nhắc', (t) => {
  const s = suite(t);
  let r = s.run('pipeline.mjs', 'new', '--offline', '--name', 'lech', '--track', 'fast-media', '--style', 'trading-chart');
  assert.equal(r.code, 1); assert.match(r.out, /--track trading-chart --style trading-chart/); assert.ok(!fs.existsSync(s.dir('lech')));
  r = s.run('pipeline.mjs', 'new', '--offline', '--name', 'dung', '--style', 'trading-chart');
  assert.equal(r.code, 0, r.out); assert.equal(json(path.join(s.dir('dung'), 'pipeline.state.json')).track, 'trading-chart');
  assert.equal(json(path.join(s.dir('dung'), '01-research-style/style-search.json')).chon.id, 'trading-chart');

  r = s.run('pipeline.mjs', 'new', '--offline', '--name', 'la', '--track', 'remotion-social'); assert.equal(r.code, 0, r.out);
  const d = s.dir('la'); put(path.join(d, '01-research-style/phieu-cong-1.md'), 'Kế hoạch thử');
  const approve = () => s.run('pipeline.mjs', 'approve', '--project', 'la', '--gate', 'plan', '--note', 'Duyệt thử');
  r = approve(); assert.equal(r.code, 2); assert.match(r.out, /style:find/);
  r = s.run('style-find.mjs', 'hoạt hình màu nước', '--project', 'la', '--json'); assert.equal(JSON.parse(r.out).level, 'CHƯA CÓ');
  r = s.run('style-find.mjs', 'hoạt hình màu nước', '--project', 'la', '--tu-thiet-ke', '--ly-do', 'Không có sẵn'); assert.equal(r.code, 2); assert.match(r.out, /skills:hunt/);
  s.run('skill-hunter.mjs', 'hunt', '--offline', '--style', 'hoạt hình màu nước', '--project', 'la');
  assert.equal(json(path.join(d, '01-research-style/style-search.json')).tang.github.daTim, false);
  r = approve(); assert.equal(r.code, 2); assert.match(r.out, /Chưa tìm được trên GitHub/);
  r = s.run('style-find.mjs', 'hoạt hình màu nước', '--project', 'la', '--tu-thiet-ke', '--ly-do', 'Không có sẵn', '--bo-qua-github', 'Không cần tìm thêm'); assert.equal(r.code, 0, r.out);
  r = approve(); assert.equal(r.code, 0, r.out);

  const old = s.dir('cu'); put(path.join(old, '01-research-style/phieu-cong-1.md'), 'Kế hoạch cũ');
  put(path.join(old, 'pipeline.state.json'), { projectName: 'cu', track: 'remotion-social', stages: {}, activeSkills: [], approved: false });
  r = s.run('pipeline.mjs', 'approve', '--project', 'cu', '--gate', 'plan', '--note', 'Duyệt thử'); assert.equal(r.code, 0, r.out); assert.match(r.out, /vẫn cho duyệt/);
});

test('Phong cách trong gói Content lệch hướng dự án thì báo kèm lệnh đúng', (t) => {
  const s = suite(t);
  assert.equal(s.run('pipeline.mjs', 'new', '--offline', '--name', 'goi', '--track', 'remotion-social').code, 0);
  const brief = (x) => put(path.join(s.dir('goi'), '00-intake/script/E01-video-edit-brief.json'), x);
  brief({ edit_style: { style: 'trading-chart', label: 'Biểu đồ nến', track: 'trading-chart' } });
  let r = s.run('pipeline.mjs', 'intake', '--project', 'goi'); assert.match(r.out, /LỆCH PHONG CÁCH/); assert.match(r.out, /--track trading-chart --style trading-chart/);
  brief({ schema_version: 'ice-handoff-3' });
  r = s.run('pipeline.mjs', 'intake', '--project', 'goi'); assert.equal(r.code, 0, r.out); assert.match(r.out, /chưa ghi phong cách/);
});

test('Một ý một bài học; chỉ dự án hoặc bản khác mới tính là lặp lại', (t) => {
  const s = suite(t);
  for (const n of ['a', 'b']) put(path.join(s.dir(n), 'pipeline.state.json'), { projectName: n, track: 'remotion-social', demoVersion: 1, stages: {}, activeSkills: [] });
  const add = (n, note, ...more) => { const r = s.run('feedback-learn.mjs', '--project', n, '--note', note, ...more); assert.equal(r.code, 0, r.out); return json(path.join(s.cwd, 'studio-library/learned/lessons.json')).lessons; };
  let l = add('a', 'Chuyển cảnh và nhạc nền chưa mượt, hiệu ứng âm lặp lại nhiều', '--skill', 'match-cut,add-sfx');
  assert.equal(l.length, 1); assert.deepEqual(l[0].skill, ['match-cut', 'add-sfx']); assert.equal(l[0].hits, 1);
  l = add('a', 'Chuyển cảnh và nhạc nền chưa mượt, hiệu ứng âm lặp lại nhiều'); assert.equal(l.length, 1); assert.equal(l[0].hits, 1);
  l = add('b', 'Chuyển cảnh và nhạc nền chưa mượt, hiệu ứng âm lặp lại nhiều'); assert.equal(l.length, 1); assert.equal(l[0].hits, 2);
  l = add('b', 'Phụ đề quá nhỏ trên điện thoại'); assert.equal(l.length, 2);
  const r = s.run('feedback-learn.mjs', 'gop', '--id', l[1].id, '--vao', l[0].id); assert.equal(r.code, 0, r.out);
  assert.equal(json(path.join(s.cwd, 'studio-library/learned/lessons.json')).lessons.length, 1);
});

test('Sổ bài học dạng cũ gộp theo ý và không mất nguồn', () => {
  const old = { lessons: [{ id: '1', skill: 'a', text: 'Phụ đề quá nhỏ', hits: 1, sources: [{ project: 'x', version: 'v1' }] }, { id: '2', skill: 'b', text: 'Phụ đề quá nhỏ', hits: 1, sources: [{ project: 'x', version: 'v1' }] }] };
  const db = upgradeDb(structuredClone(old)); assert.equal(db.lessons.length, 1); assert.deepEqual([...db.lessons[0].skill].sort(), ['a', 'b']); assert.equal(db.lessons[0].hits, 1);
  assert.deepEqual(upgradeDb(structuredClone(db)).lessons, db.lessons);
  assert.equal(mergeDb(db, old).db.lessons.length, 1);
});

test('Demo sau phải có góp ý của bản trước hoặc lý do', (t) => {
  const s = suite(t); const f = path.join(s.dir('d'), 'pipeline.state.json');
  const st = (x) => put(f, { projectName: 'd', track: 'fast-media', demoVersion: 1, stages: {}, activeSkills: [], videoQc: { v1: 'ĐẠT' }, ...x });
  st({}); let r = s.run('pipeline.mjs', 'demo', '--project', 'd', '--no-editor'); assert.equal(r.code, 2); assert.match(r.out, /pipe:revise/);
  r = s.run('pipeline.mjs', 'demo', '--project', 'd', '--no-editor', '--khong-gop-y', 'Tự soi'); assert.doesNotMatch(r.out, /\[Góp ý\]/); assert.equal(json(f).noFeedback.v1.lyDo, 'Tự soi');
  st({ videoQc: { v1: 'CHƯA ĐẠT' } }); assert.doesNotMatch(s.run('pipeline.mjs', 'demo', '--project', 'd', '--no-editor').out, /\[Góp ý\]/);
});

/** Dự án đã giao, đủ mọi loại file phải giữ. */
function delivered(s, name, extra = {}) {
  const d = s.dir(name); const big = (c) => Buffer.alloc(1_200_000, c);
  const keep = ['00-intake/script/E01.txt', '00-intake/quay.mp4', '01-research-style/style-search.json', '02-assets/anh.png', '03-audio-voice/voice.wav', '03-audio-voice/words.json', '03-audio-voice/takes/1.wav',
    '04-build-render/props.json', '04-build-render/rendered.mp4', '04-build-render/engine/src/a.png', '05-client-demo/demo-v2.mp4', '05-client-demo/mix-v2.mp4', '05-client-demo/feedback-v1.md', '05-client-demo/qc-v2/a.jpg',
    '06-master-qa/master.mp4', '07-delivery/phim.mp4', 'editor/media/keo-vao.mp4', 'nhac.license.json', '08-ban-v1/voice.wav'];
  const drop = ['05-client-demo/demo-v1.mp4', '05-client-demo/mix-v1.mp4', '04-build-render/rendered-goc.mp4', '04-build-render/ra/tron-v1.mp4', 'chk/f1.png', 'editor/media/clean-picture.mp4', '08-ban-v1/ban-giao.mp4'];
  keep.forEach((f, i) => put(path.join(d, f), big(i + 1))); drop.forEach((f, i) => put(path.join(d, f), big(100 + i)));
  for (const f of ['06-master-qa/master.mp4', '07-delivery/phim.mp4', '08-ban-v1/ban-giao.mp4']) put(path.join(d, f), big(200));
  put(path.join(d, 'editor/timeline.json'), { revision: 2, importRevision: 2 });
  put(path.join(d, 'pipeline.state.json'), { projectName: name, track: 'fast-media', demoVersion: 2, approved: true, reviewSource: '05-client-demo/mix-v2.mp4', stages: { deliver: { status: 'DONE' } }, ...extra });
  const old = new Date(Date.now() - 3 * DAY); for (const f of walk(d)) fs.utimesSync(f, old, old);
  return { d, keep, drop };
}
const rel = (d) => walk(d).map((f) => path.relative(d, f).split(path.sep).join('/')).sort();

test('Dọn: mặc định chỉ liệt kê, chuyển đúng file, khôi phục nguyên vẹn', (t) => {
  const s = suite(t); const { d, drop } = delivered(s, 'xong'); const before = rel(d);
  let r = s.run('clean.mjs', '--project', 'xong', '--json'); assert.equal(r.code, 0, r.out);
  assert.deepEqual(JSON.parse(r.out).items.map((i) => i.file.replace('bo/projects/xong/', '')).sort(), [...drop].sort());
  assert.deepEqual(rel(d), before); assert.ok(!fs.existsSync(path.join(s.home, '_thung-cho')));
  assert.equal(s.run('clean.mjs', '--apply').code, 1);
  r = s.run('clean.mjs', '--project', 'xong', '--cac-nhom', 'demo-cu', '--json'); assert.equal(JSON.parse(r.out).files, 2);
  r = s.run('clean.mjs', '--project', 'xong', '--apply'); assert.equal(r.code, 0, r.out);
  assert.deepEqual(rel(d), before.filter((f) => !drop.includes(f)));
  const [b] = batches(s.home); assert.equal(b.files, drop.length); assert.equal(b.expired, false);
  r = s.run('clean.mjs', '--xoa-han', '--xac-nhan', b.batch); assert.equal(r.code, 1); assert.match(r.out, /30 ngày/);
  r = s.run('clean.mjs', '--khoi-phuc', b.batch); assert.equal(r.code, 0, r.out); assert.deepEqual(rel(d), before); assert.equal(batches(s.home).length, 0);
});

test('Dọn: bỏ qua dự án chưa giao, vừa đổi, chỉnh tay; không đi theo liên kết', (t) => {
  const s = suite(t);
  delivered(s, 'dang-lam', { stages: { deliver: { status: 'LOCKED' } } });
  const hot = delivered(s, 'vua-doi'); put(path.join(hot.d, 'ghi-chu.txt'));
  const hand = delivered(s, 'chinh-tay'); put(path.join(hand.d, 'editor/timeline.json'), { revision: 5, importRevision: 2 }); const old = new Date(Date.now() - 3 * DAY); fs.utimesSync(path.join(hand.d, 'editor/timeline.json'), old, old);
  const out = path.join(s.home, 'ngoai'); put(path.join(out, 'quan-trong.png'));
  fs.symlinkSync(out, path.join(hand.d, 'chk', 'lien-ket'), 'junction');
  const r = JSON.parse(s.run('clean.mjs', '--json').out);
  assert.ok(r.skipped.some((x) => /dang-lam: chưa giao/.test(x))); assert.ok(r.skipped.some((x) => /vua-doi: .*24 giờ/.test(x)));
  assert.ok(r.items.every((i) => i.owner === 'chinh-tay' && !/quan-trong|editor\/media/.test(i.file)));
  assert.throws(() => moveToTrash(s.home, [hand.d], [{ file: path.join(hand.d, 'chk/lien-ket/quan-trong.png'), group: 'x', redo: '' }]), /Không được chuyển/);
  for (const f of ['.env.local', 'voice.json', 'pipeline.state.json', '04-build-render/engine/a.png', '07-delivery/a.mp4']) assert.ok(isProtected(f, { demoVersion: 2 }), f);
});

test('Thùng chờ: lỗi giữa chừng trả lại hết, chỉ xóa lô quá hạn được nêu tên, không ghi đè khi khôi phục', (t) => {
  const s = suite(t); const a = path.join(s.cwd, 'a.png'); put(a, 'một');
  const items = [{ file: a, group: 'x', redo: '' }];
  assert.throws(() => moveToTrash(s.home, [s.cwd], items, { verify: () => 'đổi trạng thái' }), /trả lại toàn bộ/); assert.equal(fs.readFileSync(a, 'utf8'), 'một');
  const b = moveToTrash(s.home, [s.cwd], items, { now: new Date(Date.now() - 31 * DAY) });
  put(a, 'khác'); assert.throws(() => restore(s.home, b.batch), /đã có file khác/); assert.equal(fs.readFileSync(a, 'utf8'), 'khác');
  assert.throws(() => restore(s.home, '../bo')); assert.throws(() => purge(s.home, []));
  assert.match(s.run('clean.mjs', '--xoa-han').out, /Chưa xóa gì/); assert.equal(batches(s.home).length, 1);
  assert.equal(purge(s.home, [b.batch]).batches, 1); assert.equal(batches(s.home).length, 0);
});

const MANG_GIA = String.raw`
import fs from 'node:fs';
const mode = process.env.MANG_GIA, NL = String.fromCharCode(10); let n = 0;
const js = (o, h = {}, st = 200) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { status: st, headers: h });
const repo = (name, l) => ({ full_name: name, html_url: 'https://github.com/' + name, stargazers_count: 5, pushed_at: new Date().toISOString(), license: l && { spdx_id: l }, description: '', topics: [], default_branch: 'main' });
globalThis.fetch = async (u) => {
  u = decodeURIComponent(String(u)); fs.appendFileSync('goi.txt', u + NL); n++;
  if (mode === 'mat-mang') throw new TypeError('fetch failed');
  if (mode === 'het-luot' && n > 1) return js({}, { 'x-ratelimit-remaining': '0' }, 403);
  if (mode !== 'co') return js({ items: [], tree: [] });
  if (u.includes('/search/')) return js({ items: [repo('a/dung', 'MIT'), repo('b/lech', null)] });
  if (u.includes('/git/trees/')) return js({ tree: [{ type: 'blob', path: 'skills/x/SKILL.md' }] });
  return js(['---', 'name: x', 'description: ' + (u.includes('a/dung') ? 'watercolor animation' : 'charts'), '---', ''].join(NL));
};
`;
test('Tìm GitHub: chỉ gửi từ tiếng Anh, bỏ skill lệch phong cách, mạng hỏng không thành "không có"', (t) => {
  const s = suite(t), mock = path.join(s.cwd, 'mang-gia.mjs'), calls = path.join(s.cwd, 'goi.txt');
  fs.writeFileSync(mock, MANG_GIA);
  const go = (mode) => {
    fs.rmSync(calls, { force: true });
    const r = spawnSync(process.execPath, ['--import', pathToFileURL(mock).href, 'scripts/skill-hunter.mjs', 'hunt', '--style', 'hoạt hình màu nước'], { cwd: s.cwd, encoding: 'utf8', env: { ...process.env, GITHUB_TOKEN: '', GH_TOKEN: '', MANG_GIA: mode } });
    assert.equal(r.status, 0, r.stderr);
    return { ...JSON.parse(r.stdout.trim().split('\n').pop()), out: r.stdout, urls: fs.readFileSync(calls, 'utf8') };
  };
  const co = go('co');
  assert.deepEqual([co.githubSearched, co.candidates], [true, 1]);
  assert.match(co.out, /a\/dung[\s\S]*MIT[\s\S]*watercolor/); assert.doesNotMatch(co.out, /b\/lech/);
  assert.match(co.urls, /watercolor/); assert.doesNotMatch(co.urls, /hoat|nuoc/);
  assert.deepEqual(['rong', 'mat-mang', 'het-luot'].map((m) => go(m).githubSearched), [true, false, false]);
});
