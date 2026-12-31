// Kiểm thử skill trading-chart: chỉ báo, SMC, dữ liệu, mốc từ, bộ kiểm tra, định tuyến.
// Chạy: npm run test:trading   (Node 22.6+)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadConfig} from '../lib/config.mjs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const suite = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const L = (n) => import(pathToFileURL(path.join(suite, 'tracks', '01-remotion-social', 'src', 'templates', 'trading-chart', 'lib', n)).href);
const ind = await L('indicators.ts');
const smc = await L('smc.ts');
const data = await L('data.ts');
const res = await L('resolve.ts');
const chk = await L('check.ts');
const lay = await L('layout.ts');

const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);
const K = (o, h, l, c, v = 100) => ({ o, h, l, c, v });

/* ---------- chỉ báo ---------- */
test('SMA / EMA', () => {
  const s = ind.sma([1, 2, 3, 4, 5], 3);
  assert.ok(Number.isNaN(s[0]) && Number.isNaN(s[1])); assert.deepEqual(s.slice(2), [2, 3, 4]);
  const e = ind.ema([1, 2, 3, 4, 5, 6], 3);
  assert.ok(Number.isNaN(e[1])); assert.deepEqual(e.slice(2), [2, 3, 4, 5]);
  const e2 = ind.ema([NaN, NaN, 1, 2, 3, 4], 3); assert.equal(e2[4], 2); assert.equal(e2[5], 3);
});

test('RSI Wilder khớp ví dụ chuẩn (44,34 … → 70,46; bảng in sẵn làm tròn giữa chừng ghi 70,53)', () => {
  const p = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.00, 46.03, 46.41, 46.22];
  const r = ind.rsi(p, 14);
  assert.ok(Number.isNaN(r[13]));
  close(r[14], 70.464, 0.01); close(r[15], 66.250, 0.01); close(r[16], 66.481, 0.01); close(r[17], 69.347, 0.01); close(r[18], 66.295, 0.01);
  for (const [i, pub] of [[14, 70.53], [15, 66.32], [16, 66.55], [17, 69.41], [18, 66.36]]) close(r[i], pub, 0.1);
  assert.equal(ind.rsi([1, 2, 3, 4, 5, 6], 3)[5], 100);
});

test('MACD = EMA12 − EMA26, signal = EMA9 của MACD', () => {
  const p = Array.from({ length: 60 }, (_, i) => 100 + Math.sin(i / 4) * 5 + i * 0.2);
  const m = ind.macd(p);
  const e12 = ind.ema(p, 12), e26 = ind.ema(p, 26);
  close(m.line[40], e12[40] - e26[40]);
  assert.ok(Number.isNaN(m.signal[32]) && Number.isFinite(m.signal[33]));
  close(m.hist[50], m.line[50] - m.signal[50]);
});

test('ATR + volume profile (POC ở nơi khối lượng dồn, VA chứa POC)', () => {
  const c = [K(10, 11, 9, 10.5, 100), K(10.5, 10.6, 10.4, 10.5, 5000), K(10.5, 12, 10, 11, 100)];
  const vp = ind.volumeProfile(c, 0, 2, 20);
  assert.ok(vp.poc > 10.35 && vp.poc < 10.65, `POC ${vp.poc}`);
  assert.ok(vp.val <= vp.poc && vp.poc <= vp.vah);
  const tot = vp.bins.reduce((a, b) => a + b, 0); close(tot, 5200, 1e-6);
  const a = ind.atr([K(1, 2, 0, 1), K(1, 3, 1, 2), K(2, 2.5, 1.5, 2)], 2); close(a[1], (2 + 2) / 2); close(a[2], (2 * 1 + 1) / 2);
  assert.throws(() => ind.volumeProfile(c, 5, 9));
});

/* ---------- SMC ---------- */
// lên tới đỉnh 3 (12), hạ về đáy 6 (8), phá đỉnh ở nến 9 (BOS), rồi rơi thủng đáy 6 ở nến 14 (CHoCH)
const SMC = [
  K(9, 10, 8.8, 9.8), K(9.8, 10.8, 9.6, 10.6), K(10.6, 11.5, 10.4, 11.2), K(11.2, 12, 11, 11.4), K(11.4, 11.6, 10.6, 10.8),
  K(10.8, 11, 9.4, 9.6), K(9.6, 9.8, 8, 8.4), K(8.4, 9.5, 8.3, 9.4), K(9.4, 11.5, 9.3, 11.4), K(11.4, 13.5, 11.8, 13.2),
  K(13.2, 13.8, 12.6, 13), K(13, 13.2, 11.6, 11.8), K(11.8, 12, 10, 10.2), K(10.2, 10.4, 8.6, 8.8), K(8.8, 9, 7.2, 7.4),
  K(7.4, 7.8, 6.8, 7), K(7, 7.6, 6.9, 7.5),
];
test('Swing high/low', () => {
  const s = smc.swings(SMC, 2);
  assert.ok(s.some((x) => x.kind === 'high' && x.i === 3 && x.price === 12));
  assert.ok(s.some((x) => x.kind === 'low' && x.i === 6 && x.price === 8));
});
test('BOS rồi CHoCH (đóng cửa vượt swing)', () => {
  const st = smc.structure(SMC, 2);
  const up = st.find((x) => x.dir === 'up'); const dn = st.find((x) => x.dir === 'down');
  assert.equal(up.kind, 'bos'); assert.equal(up.i, 9); assert.equal(up.level, 12);
  assert.equal(dn.kind, 'choch'); assert.equal(dn.level, 8); assert.equal(dn.i, 14);
});
test('FVG 3 nến + lấp gap', () => {
  const g = smc.fairValueGaps(SMC);
  const f = g.find((x) => x.i === 8 && x.dir === 'up'); // low nến 9 (11,8) > high nến 7 (9,5)
  assert.ok(f); assert.equal(f.bottom, 9.5); assert.equal(f.top, 11.8); assert.equal(f.filledAt, 13);
});
test('Order block = nến ngược màu cuối trước cú phá', () => {
  const ob = smc.orderBlocks(SMC, 2);
  const bull = ob.find((x) => x.dir === 'up'); assert.equal(bull.i, 6); assert.equal(bull.breakAt, 9);
  const bear = ob.find((x) => x.dir === 'down'); assert.equal(bear.i, 9); // nến tăng gần nhất trước cú phá ở nến 14
});
test('Thanh khoản đỉnh bằng nhau + bị quét', () => {
  const c = [K(1, 2, 0.9, 1.5), K(1.5, 3, 1.4, 2.8), K(2.8, 5, 2.7, 4), K(4, 4.2, 3, 3.2), K(3.2, 3.4, 2, 2.2), K(2.2, 4.4, 2.1, 4), K(4, 5.005, 3.9, 4.2), K(4.2, 4.3, 3, 3.1), K(3.1, 3.2, 2.5, 2.6), K(2.6, 6, 2.5, 5.8)];
  const lq = smc.liquidity(c, 2, 0.003).filter((x) => x.kind === 'high');
  assert.equal(lq.length, 1); assert.equal(lq[0].a, 2); assert.equal(lq[0].b, 6); assert.equal(lq[0].sweptAt, 9);
});

/* ---------- dữ liệu ---------- */
test('CSV tiếng Việt, dấu ; và số kiểu 1.234,5', () => {
  const c = data.parseCSV('Ngày;Mở cửa;Cao nhất;Thấp nhất;Đóng cửa;Khối lượng\n01/12;1.234,5;1.250;1.230;1.240;10.000\n02/12;1240;1260;1235;1255;12000\n03/12;1255;1270;1250;1262;9000\n04/12;1262;1265;1240;1245;8000\n05/12;1245;1250;1230;1232;7000\n');
  assert.equal(c.length, 5); assert.equal(c[0].o, 1234.5); assert.equal(c[0].h, 1250); assert.equal(c[0].v, 10000); assert.equal(c[0].t, '01/12');
  assert.throws(() => data.parseCSV('open,high,low,close\n10,9,8,9.5\n1,2,0,1\n1,2,0,1\n1,2,0,1\n1,2,0,1'), /high\/low/);
  assert.throws(() => data.parseCSV('open,close\n1,2'), /thiếu cột|CSV/);
});
test('JSON dạng mảng + đối tượng', () => {
  const a = data.parseJSON([[1, 1, 2, 0.5, 1.5, 10], [2, 1.5, 2, 1, 1.8, 10], [3, 1.8, 2.2, 1.7, 2, 10], [4, 2, 2.1, 1.6, 1.7, 10], [5, 1.7, 1.9, 1.5, 1.6, 10]]);
  assert.equal(a[0].t, '1'); assert.equal(a[2].h, 2.2);
  const b = data.parseJSON(Array.from({ length: 5 }, () => ({ open: 1, high: 2, low: 0.5, close: 1.5, volume: 3 })));
  assert.equal(b[4].v, 3);
});
test('Nến minh hoạ: cùng seed ra y hệt, khác seed khác', () => {
  const p = [{ kind: 'up', bars: 10 }, { kind: 'range', bars: 6 }, { kind: 'spike-down', bars: 3 }];
  assert.deepEqual(data.illustrative(p, 3), data.illustrative(p, 3));
  assert.notDeepEqual(data.illustrative(p, 3), data.illustrative(p, 4));
  for (const x of data.illustrative(p, 3)) assert.ok(x.h >= Math.max(x.o, x.c) && x.l <= Math.min(x.o, x.c));
  assert.equal(data.fmtPrice(1234.5, 2), '1.234,50');
});

/* ---------- mốc từ ---------- */
const W = (s, t0 = 0) => s.split(' ').map((w, i) => ({ w, start: t0 + i * 0.3, end: t0 + i * 0.3 + 0.25 }));
test('Tìm cụm từ, lần thứ n, báo lỗi rõ khi thiếu', () => {
  const w = W('Giá phá đỉnh, rồi giá phá đỉnh lần nữa.');
  assert.equal(res.findPhrase(w, 'phá đỉnh').start, 0.3);
  assert.equal(res.findPhrase(w, 'Phá Đỉnh', 2).start, 1.5);
  assert.throws(() => res.findPhrase(w, 'phá đáy'), /Không thấy cụm từ "phá đáy".*Gần giống: "phá đỉnh/);
  assert.throws(() => res.findPhrase(w, 'phá đỉnh', 3), /lần 3, chỉ có 2/);
});
test('Khớp kịch bản vào giọng nghe nhầm thuật ngữ', () => {
  const heard = [{ w: 'Em', start: 0, end: 0.2 }, { w: 'mở', start: 0.2, end: 0.4 }, { w: 'A20', start: 0.4, end: 0.9 }, { w: 'đỡ', start: 1, end: 1.2 }, { w: 'giá.', start: 1.2, end: 1.5 }];
  const a = res.alignToScript('EMA hai mươi đỡ giá.', heard);
  assert.equal(a.words.length, 5); assert.equal(a.words[3].w, 'đỡ'); assert.equal(a.words[3].start, 1);
  assert.ok(a.words[0].start >= 0 && a.words[2].end <= 1.0001, JSON.stringify(a.words));
});
const EP = (over = {}) => ({
  format: '9:16', data: { source: 'illustrative', seed: 1, pattern: [{ kind: 'up', bars: 30, move: 12 }, { kind: 'down', bars: 20, move: 10 }] },
  scenes: [{ id: 'a', at: { sec: 0 }, overlays: [] }, { id: 'b', at: 'giảm', overlays: [] }], ...over,
});
const WF = { durationSec: 6, words: W('Giá tăng mạnh rồi giảm hai mươi phần trăm.') };
test('resolveEpisode: thiếu cụm từ / sai thứ tự cảnh / chỉ số nến sai → dừng', () => {
  const r = res.resolveEpisode(EP(), WF); assert.equal(r.scenes[1].t0, 1.2); assert.equal(r.total, 6);
  assert.throws(() => res.resolveEpisode(EP({ scenes: [{ id: 'a', at: 'không có' }] }), WF), /cảnh a.*Không thấy cụm từ/);
  assert.throws(() => res.resolveEpisode(EP({ scenes: [{ id: 'a', at: 'giảm' }, { id: 'b', at: 'tăng' }] }), WF), /trước cảnh liền trước/);
  assert.throws(() => res.resolveEpisode(EP({ scenes: [{ id: 'a', at: { sec: 0 }, overlays: [{ type: 'marker', at: 'tăng', target: { i: 99 } }] }] }), WF), /ngoài dữ liệu/);
});

/* ---------- bộ kiểm tra ---------- */
const run = (ep, wf = WF) => chk.checkEpisode(res.resolveEpisode(ep, wf), ep);
const codes = (is) => is.filter((x) => x.level === 'error').map((x) => x.code);
test('Chặn lời hứa lãi / tỷ lệ thắng, không bắt nhầm lời cảnh báo', () => {
  assert.ok(chk.guardScript('Làm theo cách này chắc chắn lãi').length);
  assert.ok(chk.guardScript('tỷ lệ thắng 90% mỗi tháng').length);
  assert.ok(chk.guardScript('Lãi 5% mỗi ngày đều đặn').length);
  assert.ok(chk.guardScript('chiến lược không bao giờ thua').length);
  assert.equal(chk.guardScript('Ví dụ minh họa, không phải lời khuyên đầu tư. Rủi ro một phần trăm mỗi lệnh.').length, 0);
});
test('Đọc số trong lời', () => {
  const n = (s) => chk.spokenNumbers(s.split(' '));
  assert.ok(n('hai mươi lăm').includes(25)); assert.ok(n('một trăm hai mươi').includes(120));
  assert.ok(n('hai phẩy năm').includes(2.5)); assert.ok(n('giá 1.250 đồng').includes(1250)); assert.ok(n('mười lăm').includes(15));
  assert.ok(n('một nghìn hai trăm năm mươi').includes(1250));
  assert.deepEqual(chk.numbersIn('Giảm 2,5% về 1.250'), [2.5, 1250]);
});
test('Số trên màn phải có trong lời', () => {
  const ok = run(EP({ scenes: [{ id: 'a', at: { sec: 0 } }, { id: 'b', at: 'giảm', overlays: [{ type: 'stat', at: 'giảm', label: 'Giảm', value: '20%' }] }] }));
  assert.ok(!codes(ok).includes('number'));
  const bad = run(EP({ scenes: [{ id: 'a', at: { sec: 0 } }, { id: 'b', at: 'giảm', overlays: [{ type: 'stat', at: 'giảm', label: 'Giảm', value: '35%' }] }] }));
  assert.ok(codes(bad).includes('number'));
});
test('Dữ liệu phải cho thấy điều kịch bản nói', () => {
  const good = run(EP({ scenes: [{ id: 'a', at: { sec: 0 }, claims: [{ kind: 'trend', dir: 'up', from: 0, to: 29 }] }, { id: 'b', at: 'giảm', claims: [{ kind: 'trend', dir: 'down', from: 30, to: 49 }] }] }));
  assert.ok(!codes(good).includes('claim'), JSON.stringify(good));
  const bad = run(EP({ scenes: [{ id: 'a', at: { sec: 0 }, claims: [{ kind: 'trend', dir: 'down', from: 0, to: 29 }] }] }));
  assert.ok(codes(bad).includes('claim'));
  const lvl = run(EP({ scenes: [{ id: 'a', at: { sec: 0 }, overlays: [{ type: 'level', at: 'tăng', price: 50, role: 'support' }] }] }));
  assert.ok(codes(lvl).includes('claim'));
  const pos = run(EP({ scenes: [{ id: 'a', at: { sec: 0 }, overlays: [{ type: 'position', at: 'tăng', side: 'long', entry: 100, sl: 105, tp: 110, from: 1, to: 5 }] }] }));
  assert.ok(codes(pos).includes('position'));
});
test('Biểu đồ đường: claim tăng/đi ngang/mạnh hơn', () => {
  const lines = { series: [{ name: 'A', values: [100, 110, 125] }, { name: 'B', values: [100, 96, 94] }, { name: 'C', values: [100, 101, 102] }] };
  const mk = (claims) => EP({ lines, scenes: [{ id: 'a', at: { sec: 0 }, chart: 'line', claims }] });
  assert.ok(!codes(run(mk([{ kind: 'series', name: 'A', dir: 'up', beats: 'C' }, { kind: 'series', name: 'C', dir: 'flat' }, { kind: 'series', name: 'B', dir: 'down' }]))).includes('claim'));
  assert.ok(codes(run(mk([{ kind: 'series', name: 'B', dir: 'flat' }]))).includes('claim'));
  assert.ok(codes(run(mk([{ kind: 'series', name: 'C', beats: 'A' }]))).includes('claim'));
});
test('Quá nhiều chữ cùng lúc / chữ đè phụ đề & khung góc', () => {
  const many = run(EP({ scenes: [{ id: 'a', at: { sec: 0 }, headline: 'A', overlays: [1, 2, 3, 4].map((k) => ({ type: 'callout', at: { sec: k * 0.6 }, text: 'X' + k, target: { i: k * 5 } })) }] }));
  assert.ok(codes(many).includes('text-count'));
  // 9:16: hộp stat thứ 2 cột phải (x 410–760) không đè góc; khung 1:1 hộp stat thứ 3 chạm khung góc
  const sq = run(EP({ format: '1:1', corner: { video: 'x.mp4' }, scenes: [{ id: 'a', at: { sec: 0 }, overlays: [0, 1, 2].map((k) => ({ type: 'stat', at: { sec: k }, label: 'Mức', value: 'A' })) }] }));
  assert.ok(codes(sq).includes('overlap-corner'), JSON.stringify(sq));
  const g = lay.geometry('9:16'); assert.ok(!lay.overlaps(lay.statBox(g, 1, 'Mức', 'A'), lay.circleRect(g.corner)));
});
test('Nhãn minh hoạ không tắt được; dữ liệu thật phải ghi nguồn', () => {
  assert.ok(codes(run(EP({ illustrativeLabel: false }))).includes('illustrative'));
  const csv = 'open,high,low,close,volume\n' + Array.from({ length: 30 }, (_, i) => `${10 + i},${11 + i},${9 + i},${10.5 + i},100`).join('\n');
  const real = EP({ data: { source: 'csv', csvText: csv } });
  assert.ok(codes(run(real)).includes('source'));
  assert.ok(!codes(run({ ...real, data: { ...real.data, sourceNote: 'Nguồn: sàn X, 24/12/2026' } })).includes('source'));
});
test('Camera chuyển mượt + nến mọc dần', () => {
  const e = res.resolveEpisode(EP({ startVisible: 5, scenes: [{ id: 'a', at: { sec: 0 }, view: { from: 0, to: 20 }, reveal: { to: 20, perCandle: 0.1 } }, { id: 'b', at: 'giảm', view: { from: 20, to: 49 } }] }), WF);
  assert.equal(lay.visibleCount(e, 0), 5); close(lay.visibleCount(e, 0.5), 10); assert.equal(lay.visibleCount(e, 5), 21);
  const c0 = lay.cameraAt(e, 1.19), c1 = lay.cameraAt(e, 1.2 + 0.4), c2 = lay.cameraAt(e, 3);
  assert.equal(c0.from, 0); assert.ok(c1.from > 0 && c1.from < 20); assert.equal(c2.from, 20);
});

/* ---------- định tuyến ---------- */
test('Định tuyến: config + skill-hunter nhận ra phong cách Trading Chart', t => {
  const projects = path.resolve(suite,loadConfig().workspacePaths.projects);
  fs.mkdirSync(projects,{recursive:true});
  const tmp = fs.mkdtempSync(path.join(projects,'test-hunt-'));
  t.after(() => fs.rmSync(tmp,{recursive:true,force:true}));
  const cfg = JSON.parse(fs.readFileSync(path.join(suite, 'pipeline.config.json'), 'utf8'));
  assert.equal(cfg.styleMatrix['trading-chart']?.track, 'trading-chart');
  assert.ok(cfg.tracks['trading-chart'].skills.includes('11-viral-blueprints/trading-chart'));
  assert.ok(fs.existsSync(path.join(suite, '11-viral-blueprints', 'trading-chart', 'SKILL.md')));
  for (const style of ['Trading Chart', 'biểu đồ nến chứng khoán', 'candlestick crypto chart']) {
    const r = spawnSync(process.execPath, [path.join(suite, 'scripts', 'skill-hunter.mjs'), 'hunt', '--offline', '--project', path.basename(tmp), '--style', style], { encoding: 'utf8', cwd: suite });
    const last = r.stdout.trim().split('\n').pop();
    const j = JSON.parse(last);
    assert.equal(j.verdict, 'HAVE', `${style}: ${last}`); assert.match(j.skill, /trading-chart/);
  }
  const router = fs.readFileSync(path.join(suite, '00-orchestrator', 'video-pipeline-router', 'SKILL.md'), 'utf8');
  assert.match(router, /trading-chart/);
});

/* ---------- 4.3: số đọc tiếng Việt, đo chữ thật, ô phụ 9:16, âm thanh ---------- */
const vn = await L('vnum.ts');
const snd = await L('sound.ts');
const fm = await L('fontMetrics.ts');
test('Số đọc tiếng Việt: gấp đôi, nửa, phần ba, rưỡi, phần trăm, thập phân, số lớn', () => {
  const n = (s) => vn.spokenNumbers(s.split(' '));
  const has = (s, v, tol = 0.01) => assert.ok(n(s).some((x) => Math.abs(x - v) <= tol), `${s} → ${JSON.stringify(n(s))} thiếu ${v}`);
  has('hai mốt', 21); has('một trăm linh năm', 105); has('một trăm mười tám phẩy chín', 118.9);
  has('một triệu rưỡi', 1500000); has('hai rưỡi', 2.5); has('hai trăm rưỡi', 250); has('hai tỷ ba trăm triệu', 2.3e9);
  has('tăng gấp đôi', 2); has('tăng gấp đôi', 100); has('gấp rưỡi', 1.5); has('còn một nửa', 50); has('còn một nửa', 0.5);
  has('một phần ba', 33.3, 0.1); has('ba phần tư', 75); has('năm phần trăm', 5);
  assert.deepEqual(vn.shownDecimals('110,50 và 1.250'), [2, 0]);
  assert.ok(vn.matchesSpoken(110.5, 2, n('một trăm mười phẩy năm')));
  assert.ok(!vn.matchesSpoken(110.5, 2, n('một trăm mười')));
});
test('Số tự sinh trên hình (giá VÀO/SL/TP, RSI) phải được đọc — hoặc ẩn đi', () => {
  const pos = { type: 'position', at: 'giảm', side: 'long', entry: 100, sl: 95, tp: 110, from: 20, to: 40 };
  const mk = (o, extra = {}) => run(EP({ scenes: [{ id: 'a', at: { sec: 0 } }, { id: 'b', at: 'giảm', overlays: [o] }], ...extra }));
  const warns = (is) => is.filter((x) => x.code === 'auto-number');
  assert.ok(warns(mk(pos)).length >= 3);
  assert.equal(warns(mk({ ...pos, showPrices: false, showRR: false })).length, 0);
  assert.ok(codes(mk(pos, { autoNumbers: 'error' })).includes('auto-number'));
  assert.equal(warns(mk(pos, { autoNumbers: 'off' })).length, 0);
});
test('Chữ quá dài so với khung (đo bằng font thật) → chặn', () => {
  const long = run(EP({ scenes: [{ id: 'a', at: { sec: 0 }, headline: 'MỘT TIÊU ĐỀ RẤT RẤT DÀI KHÔNG THỂ NÀO VỪA HAI DÒNG TRÊN KHUNG DỌC ĐƯỢC ĐÂU' }, { id: 'b', at: 'giảm' }] }));
  assert.ok(codes(long).includes('text-fit'));
  const ok = run(EP({ scenes: [{ id: 'a', at: { sec: 0 }, headline: 'ĐỈNH SAU CAO HƠN' }, { id: 'b', at: 'giảm' }] }));
  assert.ok(!codes(ok).includes('text-fit'));
});
test('Đo chữ: bảng font thật, chữ đậm rộng hơn, chữ hoa có dấu đủ rộng', () => {
  assert.ok(fm.FONT_METRICS.chars.includes('Ỗ') && fm.FONT_METRICS.upm > 0);
  const w7 = lay.textW('KHỐI LƯỢNG', 40, 700), w9 = lay.textW('KHỐI LƯỢNG', 40, 900);
  assert.ok(w9 > w7 && w7 > 150 && w9 < 400, `${w7} ${w9}`);
  assert.ok(lay.textW('WWW', 40) > lay.textW('iii', 40) * 2);
  assert.equal(lay.lineCount('MỘT HAI BA', 40, 2000), 1); assert.ok(lay.lineCount('MỘT HAI BA BỐN NĂM SÁU', 40, 200) >= 3);
});
test('9:16: ô phía dưới tự lấp (khối lượng / RSI / số liệu), khung góc nằm cạnh phụ đề', () => {
  const g = lay.geometry('9:16', 'br', true), g0 = lay.geometry('9:16', 'br', false);
  assert.ok(g.lower && g.lower.y >= g.panel.y + g.panel.h);
  assert.ok(!lay.overlaps(g.caption, lay.circleRect(g.corner)), 'phụ đề đè khung góc');
  assert.ok(g0.caption.w > g.caption.w, 'không có khung góc → phụ đề rộng hơn');
  const sc = (o) => ({ overlays: [], ...o });
  assert.equal(lay.lowerUse(g, sc({})), 'volume');
  assert.equal(lay.lowerUse(g, sc({ panes: ['rsi'] })), 'panes');
  assert.equal(lay.lowerUse(g, sc({ overlays: [{ type: 'stat' }] })), 'stats');
  assert.equal(lay.lowerUse(g, sc({ overlays: [{ type: 'stat', t0: 5 }] }), 4), 'volume', 'trước khi số liệu hiện: ô dưới vẫn có khối lượng');
  assert.equal(lay.lowerUse(g, sc({ overlays: [{ type: 'stat', t0: 5 }] }), 5.2), 'stats');
  assert.equal(lay.lowerUse(g, sc({ chart: 'line' })), 'none');
  assert.equal(lay.lowerUse(g, sc({ lower: 'none' })), 'none');
  const a = lay.plotAreas(g, ['rsi'], 'panes');
  assert.ok(a.subs.rsi && a.subs.rsi.y >= g.lower.y && a.price.h > lay.plotAreas(lay.geometry('1:1'), ['rsi']).price.h, 'RSI phải nằm trong ô dưới, giá được cao hết khung');
  assert.ok(lay.plotAreas(g, ['volume'], 'volume').volInLower);
  assert.ok(!lay.overlaps(lay.statBox(g, 0, 'Rủi ro mỗi lệnh', '1%'), lay.statBox(g, 1, 'R:R', '1:3')));
});
test('SFX theo sự kiện biểu đồ + nhạc nền hạ dưới lời', () => {
  const e = res.resolveEpisode(EP({ sound: {}, scenes: [
    { id: 'a', at: { sec: 0 }, overlays: [{ type: 'callout', at: 'tăng', text: 'TĂNG', target: { i: 10 } }, { type: 'marker', at: 'mạnh', target: { i: 12 } }] },
    { id: 'b', at: 'giảm', overlays: [{ type: 'level', at: 'hai', price: 105, role: 'support' }] }] }), WF);
  const q = snd.sfxCues(e);
  // tiếng gần nhau < 0,35 s bị gộp; tiếng ít quan trọng trong 0,9 s sau một tiếng khác bị bỏ (marker 0,6 s, level 1,5 s)
  assert.deepEqual(q.map((c) => c.why), ['callout (a)', 'đổi cảnh → b'], JSON.stringify(q));
  assert.ok(q.every((c, i) => i === 0 || c.t - q[i - 1].t >= 0.35));
  assert.ok(q.some((c) => c.file.endsWith('complete.mp3')), 'cảnh cuối có âm kết');
  assert.ok(q.every((c) => c.vol > 0 && c.vol <= 1));
  const words = [{ w: 'a', start: 2, end: 3 }];
  const v = (t) => snd.bgmVolumeAt(t, words, 6);
  assert.ok(v(2.5) < v(1.2) && Math.abs(v(2.5) - 0.05) < 1e-6 && v(0) < 0.01 && v(6) < 0.01);
  assert.equal(snd.sfxCues(res.resolveEpisode(EP({ sound: { sfx: false } }), WF)).length, 0);
});

test('Mũi tên dùng hai điểm nến, khoảng chỉ số dùng số nguyên', () => {
  const check = overlay => res.resolveEpisode(EP({scenes: [{id:'a', at:{sec:0}, overlays:[{at:'tăng', ...overlay}]}]}), WF);
  const arrow = {type:'arrow', from:{i:1, at:'low'}, to:{i:5, at:'high'}};
  assert.doesNotThrow(() => check(arrow));
  assert.throws(() => check({...arrow, from:{i:-1}}), /ngoài dữ liệu/);
  assert.throws(() => check({...arrow, to:{i:99}}), /ngoài dữ liệu/);
  assert.throws(() => check({type:'zone', from:2, to:99, top:5, bottom:2}), /ngoài dữ liệu/);
});
