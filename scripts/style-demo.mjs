#!/usr/bin/env node
/**
 * Demo ngắn (~8–10 giây) cho một phong cách trong style-library/, nội dung mẫu trung tính.
 *
 *   npm run style:demo -- --list
 *   npm run style:demo -- --style <style-id> [--out <file.mp4>]
 *   npm run style:demo -- --all
 *
 * Dựng bằng track 01 (Remotion, cài sẵn khi chọn hướng remotion-social):
 *   - editorial-mascot-paper  → EditorialMascotReel (bố cục 4 tầng, mascot, phụ đề karaoke)
 *   - phong cách biểu đồ nến  → TradingChartReel (10 giây đầu của tập mẫu)
 *   - phong cách khác         → StyleDemo: đúng khung hình, bảng màu, độ dài shot, kiểu chuyển cảnh của phong cách
 * File ra: workspace/style-demos/<style-id>.mp4. Demo chỉ để xem nhanh phong cách, không phải bản dựng.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const argOf = (f) => (args.includes(f) ? args[args.indexOf(f) + 1] : null);
const readJson = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { return d; } };
const sl = path.join(root, 'style-library');
const engine = path.join(root, 'tracks', '01-remotion-social');
const outDir = path.join(root, 'workspace', 'style-demos');

const styles = fs.existsSync(sl) ? fs.readdirSync(sl).filter((f) => f.endsWith('.style.json')).map((f) => readJson(path.join(sl, f))).filter(Boolean) : [];
if (args.includes('--list') || (!argOf('--style') && !args.includes('--all'))) {
  console.log('Phong cách có trong style-library/ (demo: npm run style:demo -- --style <id>):');
  for (const s of styles) console.log(`  ${s.id.padEnd(30)} ${s.name || "(chưa đặt tên — học trên máy này)"}${s.goodFor ? `\n  ${''.padEnd(30)} hợp: ${s.goodFor}` : ''}`);
  process.exit(styles.length ? 0 : 1);
}

const lum = (hex) => {
  const n = parseInt(String(hex || '#000000').replace('#', ''), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const dims = (ar) => (ar === '16:9' ? [1280, 720] : ar === '1:1' ? [960, 960] : ar === '4:5' ? [864, 1080] : [720, 1280]);
const kindOf = (s) => s.demoKind
  || (s.id === 'editorial-mascot-paper' || s.visualSystem?.layout?.startsWith('4 tầng') ? 'editorial'
    : s.recommendedTrack === 'trading-chart' || /phan-tich-ky-thuat|trading|bieu-do-nen/.test(s.id) ? 'trading' : 'style');

// Nội dung mẫu trung tính, dùng chung cho mọi phong cách.
const SAMPLE = [
  { title: 'Ba cách tiết kiệm 10 phút mỗi sáng', kind: 'title' },
  { title: 'Chuẩn bị từ tối hôm trước', kind: 'card', sub: 'Để sẵn đồ, sạc điện thoại, ghi việc đầu tiên.' },
  { title: 'Gom việc giống nhau', kind: 'list', items: ['Trả lời tin nhắn một lần', 'Đọc email một lần', 'Tắt thông báo lặt vặt'] },
  { title: 'Đo kết quả sau một tuần', kind: 'number', sub: '30' },
  { title: 'Bắt đầu từ việc nhỏ nhất', kind: 'card', sub: 'Chọn một mẹo, làm đủ bảy ngày rồi mới thêm.' },
];

function styleProps(s) {
  const ar = s.visualSystem?.aspectRatio || s.measuredSpecs?.aspectRatio || s.targetSpecs?.aspectRatio || '9:16';
  const [width, height] = dims(ar);
  const median = s.measuredSpecs?.medianShotSec ?? s.measuredSpecs?.avgShotLengthSec ?? 3;
  const shotSec = Math.min(4, Math.max(0.9, median));
  const count = Math.max(3, Math.min(10, Math.round(9 / shotSec)));
  const fast = median < 1.5;
  const soft = /cross-dissolve|soft|mềm/.test(JSON.stringify([s.motionRules, s.paramHistory]));
  const bg = s.visualSystem?.background || '#F5F0E6';
  const accent = s.visualSystem?.accent || '#C95A2E';
  const ink = s.visualSystem?.primaryInk || (lum(bg) > 0.35 ? '#1A1917' : '#F4F1EA');
  return {
    width, height, fps: 30, bg, accent, ink, label: s.id,
    transition: fast ? 'cut' : soft ? 'soft' : 'slide',
    character: s.recommendedTrack === 'editorial-mascot',
    shots: Array.from({ length: count }, (_, i) => ({ ...SAMPLE[i % SAMPLE.length], sec: shotSec })),
  };
}

const EDITORIAL = {
  kickerIcon: '✦', kickerTag: 'MẸO NHANH', kickerTopic: 'Demo phong cách', brandName: 'Kênh Mẫu', brandHandle: '@kenh_mau', outroDurationSec: 1.5,
  audio: { bgmSrc: 'audio/bgm.wav', bgmVolume: 0.14, bgmDuckVolume: 0.07, autoSfx: true },
  scenes: [
    { id: 'hook', durationSec: 3.5, headlineLine1: 'Mất 10 phút mỗi sáng', headlineLine2Italic: 'vì tìm đồ?', mascotPose: 'shocked', mascotBeats: [{ atSec: 1.8, pose: 'thinking' }],
      stage: { type: 'hero-card', title: 'Buổi sáng gọn hơn', lines: ['Chuẩn bị từ tối hôm trước.'], stamp: { text: 'THỬ NGAY', tone: 'accent', delaySec: 1.2 } },
      captions: [{ startSec: 0, endSec: 1.7, words: ['Mất', 'mười', 'phút', 'mỗi', 'sáng'] }, { startSec: 1.7, endSec: 3.5, words: ['chỉ', 'vì', 'tìm', 'đồ?'] }] },
    { id: 'compare', durationSec: 4, headlineLine1: 'Đúng và sai', headlineLine2Italic: 'chỉ một bước', mascotPose: 'pointing',
      stage: { type: 'compare', wrongText: 'Sáng dậy mới tìm chìa khoá', rightText: 'Để chìa khoá cạnh cửa từ tối', rightSubtext: 'Đỡ vội, đỡ quên' },
      captions: [{ startSec: 0, endSec: 2, words: ['Đừng', 'đợi', 'tới', 'sáng'] }, { startSec: 2, endSec: 4, words: ['để', 'sẵn', 'từ', 'tối'] }] },
  ],
};

function cli() {
  const pkg = readJson(path.join(engine, 'node_modules', '@remotion', 'cli', 'package.json'));
  if (!pkg) return null;
  const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.remotion;
  return bin ? path.join(engine, 'node_modules', '@remotion', 'cli', bin) : null;
}

function render(s, out) {
  const remotion = cli();
  if (!remotion) { console.log('  LỖI: chưa cài track 01 (Remotion). Chạy: node install.mjs --yes --tracks remotion-social'); return false; }
  fs.mkdirSync(outDir, { recursive: true });
  spawnSync(process.execPath, [path.join(engine, 'scripts', 'sync-public.mjs')], { cwd: engine, stdio: 'ignore' });
  const kind = kindOf(s);
  const propsFile = path.join(outDir, `${s.id}.props.json`);
  let comp; const extra = [];
  if (kind === 'editorial') { comp = 'EditorialMascotReel'; fs.writeFileSync(propsFile, JSON.stringify({ config: EDITORIAL })); }
  else if (kind === 'trading') { comp = 'TradingChartReel'; extra.push('--frames=0-299'); fs.writeFileSync(propsFile, '{}'); }
  else { comp = 'StyleDemo'; fs.writeFileSync(propsFile, JSON.stringify(styleProps(s))); }
  console.log(`  ${s.id}: ${comp}${kind === 'style' ? ` (${styleProps(s).width}x${styleProps(s).height}, ${styleProps(s).shots.length} shot × ${styleProps(s).shots[0].sec}s, chuyển cảnh ${styleProps(s).transition})` : ''}`);
  const r = spawnSync(process.execPath, [remotion, 'render', 'src/index.ts', comp, out, `--props=${propsFile}`, '--log=error', ...extra], { cwd: engine, stdio: 'inherit' });
  if (r.status !== 0) { console.log(`  LỖI: render ${s.id} không thành công.`); return false; }
  console.log(`  OK  ${out}`);
  return true;
}

const pickList = args.includes('--all') ? styles : styles.filter((s) => s.id === argOf('--style'));
if (!pickList.length) { console.log(`Không thấy phong cách "${argOf('--style')}". Xem: npm run style:demo -- --list`); process.exit(1); }
let ok = true;
for (const s of pickList) ok = render(s, argOf('--out') && pickList.length === 1 ? path.resolve(argOf('--out')) : path.join(outDir, `${s.id}.mp4`)) && ok;
process.exit(ok ? 0 : 1);
