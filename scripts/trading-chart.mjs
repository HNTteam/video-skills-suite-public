#!/usr/bin/env node
/**
 * Bộ công cụ skill trading-chart (video biểu đồ giao dịch, chữ bám đúng từ trong lời đọc).
 *
 *   npm run trading:check  -- --episode <tap.json> [--words <words.json>] [--script <voice-script.txt>]
 *   npm run trading:build  -- --project <du-an>          → 04-build-render/props.json + public/ (giọng, clip góc)
 *   npm run trading:render -- --project <du-an> [--out <file.mp4>] [--still <giây> --format 9:16|1:1|16:9]
 *   npm run trading:new    -- --project <du-an>          → chép tập mẫu vào 01-research-style/trading-episode.json
 *
 * Bộ kiểm tra chặn render khi: thiếu cụm từ, quá nhiều chữ cùng lúc, chữ đè phụ đề/khung góc, số trên màn
 * không có trong lời, dữ liệu không cho thấy điều kịch bản nói, hoặc lời hứa lãi / tỷ lệ thắng.
 * Cần Node 22.6+ (chạy thẳng file .ts của engine).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const suiteRoot = path.resolve(__dirname, '..');
const trackDir = path.join(suiteRoot, 'tracks', '01-remotion-social');
const libDir = path.join(trackDir, 'src', 'templates', 'trading-chart', 'lib');
const lib = async (n) => import(pathToFileURL(path.join(libDir, n)).href);

const args = process.argv.slice(2);
const cmd = args[0] && !args[0].startsWith('--') ? args.shift() : 'help';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const flag = (k) => args.includes('--' + k);
const readJSON = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));

const projectDir = () => {
  const p = opt('project'); if (!p) die('Thiếu --project <du-an>');
  const d = path.isAbsolute(p) ? p : path.join(suiteRoot, 'projects', p);
  if (!fs.existsSync(d)) die(`Không thấy dự án: ${d}`);
  return d;
};
function die(m) { console.error('✗ ' + m); process.exit(1); }

/** words.json thật nếu có; không thì ước lượng từ kịch bản (báo rõ). */
async function loadWords(wordsPath, scriptPath) {
  const { estimateWords, alignToScript } = await lib('resolve.ts');
  if (wordsPath && fs.existsSync(wordsPath)) {
    const wf = readJSON(wordsPath);
    if (scriptPath && fs.existsSync(scriptPath) && !flag('no-script-align')) {
      // nhận dạng hay nghe nhầm thuật ngữ (EMA, RSI...) → giữ CHỮ của kịch bản, lấy THỜI GIAN của giọng
      const a = alignToScript(fs.readFileSync(scriptPath, 'utf8').replace(/^\uFEFF/, ''), wf.words);
      const rate = a.matched / Math.max(1, a.total);
      console.log(`[trading-chart] Khớp kịch bản với giọng: ${a.matched}/${a.total} chữ (${a.exact} trùng hẳn), còn lại nội suy.`);
      if (rate < 0.6) die(`Chỉ khớp ${(rate * 100).toFixed(0)}% chữ kịch bản với giọng — giọng không đọc đúng kịch bản này? Kiểm tra voice-script.txt.`);
      return { wf: { ...wf, words: a.words }, estimated: false };
    }
    return { wf, estimated: false };
  }
  if (scriptPath && fs.existsSync(scriptPath)) return { wf: estimateWords(fs.readFileSync(scriptPath, 'utf8').replace(/^\uFEFF/, '')), estimated: true };
  die('Cần words.json (npm run pipe:align) hoặc --script <voice-script.txt> để ước lượng mốc thời gian.');
}

function inlineData(ep, baseDir) {
  if (ep.data?.source === 'csv' && !ep.data.csvText) {
    if (!ep.data.file) die('data.source = csv cần data.file (đường dẫn CSV)');
    const f = path.isAbsolute(ep.data.file) ? ep.data.file : path.join(baseDir, ep.data.file);
    if (!fs.existsSync(f)) die(`Không thấy file CSV: ${f}`);
    ep.data.csvText = fs.readFileSync(f, 'utf8');
  }
  if (ep.data?.source === 'json' && !ep.data.candles && ep.data.file) {
    const f = path.isAbsolute(ep.data.file) ? ep.data.file : path.join(baseDir, ep.data.file);
    ep.data.candles = readJSON(f);
  }
  return ep;
}

async function runCheck(ep, wf, raw) {
  const { resolveEpisode } = await lib('resolve.ts');
  const { checkEpisode } = await lib('check.ts');
  let r;
  try { r = resolveEpisode(ep, wf); } catch (e) { console.error('✗ ' + e.message); return { ok: false, issues: [{ level: 'error', code: 'resolve', msg: e.message }] }; }
  const issues = checkEpisode(r, raw ?? ep);
  const errs = issues.filter((x) => x.level === 'error'), warns = issues.filter((x) => x.level === 'warn');
  console.log(`[trading-chart] ${r.candles.length} nến (${r.illustrative ? 'MINH HOẠ' : 'dữ liệu thật'}), ${r.scenes.length} cảnh, ${r.total.toFixed(2)} s, khung ${r.format}`);
  for (const s of r.scenes) console.log(`  cảnh ${s.id.padEnd(14)} ${s.t0.toFixed(2).padStart(6)}–${s.t1.toFixed(2).padStart(6)} s  ${s.overlays.map((o) => `${o.type}@${o.t0.toFixed(2)}`).join(' ')}`);
  for (const x of errs) console.log(`  ✗ [${x.code}]${x.t !== undefined ? ` ${x.t.toFixed(2)} s` : ''} ${x.msg}`);
  for (const x of warns) console.log(`  ! [${x.code}]${x.t !== undefined ? ` ${x.t.toFixed(2)} s` : ''} ${x.msg}`);
  if (r.sound?.pack) { const { sfxCues } = await lib('sound.ts'); const cs = sfxCues(r); console.log(`  âm thanh: ${cs.length} SFX (${[...new Set(cs.map((c) => c.file.split('/').pop()))].join(', ')})${r.sound.bgm ? ' + nhạc nền' : ''}`); }
  console.log(errs.length ? `✗ ${errs.length} lỗi, ${warns.length} cảnh báo — sửa tập rồi chạy lại.` : `✓ Đạt kiểm tra (${warns.length} cảnh báo).`);
  return { ok: !errs.length, issues, r };
}

/** SFX theo sự kiện (uisfx "glass", CC0) + nhạc nền tự sinh, chép vào public của dự án. Tắt: "sound": {"sfx": false, "bgm": false}. */
function prepareSound(ep, pd, pub) {
  const snd = (ep.sound = { ...(ep.sound ?? {}) });
  const lib = path.join(suiteRoot, 'studio-library');
  if (snd.sfx !== false) {
    const glass = path.join(lib, 'sfx', 'uisfx-glass');
    const dst = path.join(pub, 'sfx-tc'); fs.mkdirSync(dst, { recursive: true });
    const names = ['swipe', 'select', 'snap', 'check', 'notification', 'complete', 'press'];
    if (names.every((n) => fs.existsSync(path.join(glass, n + '.mp3')))) { for (const n of names) fs.copyFileSync(path.join(glass, n + '.mp3'), path.join(dst, n + '.mp3')); snd.ext = 'mp3'; }
    else {
      // dự phòng: SFX tự tổng hợp của suite (npm run sfx:synth)
      const alt = { swipe: 'whoosh-soft', select: 'pop', snap: 'tick', check: 'ding', notification: 'ding', complete: 'ding', press: 'click' };
      const synth = path.join(lib, 'sfx');
      if (!fs.existsSync(path.join(synth, 'pop.wav'))) spawnSync(process.execPath, [path.join(suiteRoot, 'scripts', 'sfx-synth.mjs')], { stdio: 'inherit' });
      for (const n of names) fs.copyFileSync(path.join(synth, alt[n] + '.wav'), path.join(dst, n + '.wav'));
      snd.ext = 'wav'; console.warn('! Không thấy studio-library/sfx/uisfx-glass → dùng SFX tự tổng hợp.');
    }
    snd.pack = 'sfx-tc';
  }
  if (snd.bgm !== false) {
    const own = ['bgm.wav', 'bgm.mp3'].map((f) => path.join(pd, '03-audio-voice', f)).find((f) => fs.existsSync(f));
    const given = typeof snd.bgm === 'string' && !/^https?:/.test(snd.bgm) ? (path.isAbsolute(snd.bgm) ? snd.bgm : path.join(pd, snd.bgm)) : null;
    const bed = path.join(lib, 'bgm', 'bed-chart-pulse-100bpm.wav');
    if (!given && !own && !fs.existsSync(bed)) spawnSync(process.execPath, [path.join(suiteRoot, 'scripts', 'sfx-synth.mjs')], { stdio: 'inherit' });
    const src = given ?? own ?? bed;
    if (!fs.existsSync(src)) die(`Không thấy nhạc nền: ${src}`);
    const name = 'bgm' + path.extname(src); fs.copyFileSync(src, path.join(pub, name)); snd.bgm = name;
    console.log(`  nhạc nền: ${path.relative(suiteRoot, src)} (tự hạ khi có lời)`);
  }
}

async function build(pd) {
  const epPath = path.join(pd, '01-research-style', 'trading-episode.json');
  if (!fs.existsSync(epPath)) die(`Chưa có ${epPath} — chạy: npm run trading:new -- --project ${path.basename(pd)}`);
  const ep = inlineData(readJSON(epPath), path.dirname(epPath));
  const { wf, estimated } = await loadWords(path.join(pd, '03-audio-voice', 'words.json'), path.join(pd, '01-research-style', 'voice-script.txt'));
  if (estimated) console.warn('! Chưa có words.json → mốc thời gian ƯỚC LƯỢNG (chỉ để duyệt hình). Có giọng thì chạy pipe:align trước.');
  const pub = path.join(pd, '04-build-render', 'public');
  fs.mkdirSync(pub, { recursive: true });
  const voice = path.join(pd, '03-audio-voice', 'voice.wav');
  if (!ep.voice && fs.existsSync(voice) && !estimated) { fs.copyFileSync(voice, path.join(pub, 'voice.wav')); ep.voice = 'voice.wav'; }
  if (ep.corner?.video && !/^https?:/.test(ep.corner.video)) {
    const v = path.isAbsolute(ep.corner.video) ? ep.corner.video : path.join(pd, ep.corner.video);
    if (!fs.existsSync(v)) die(`Không thấy clip người nói ở góc: ${v}`);
    const name = 'corner' + path.extname(v); fs.copyFileSync(v, path.join(pub, name)); ep.corner.video = name;
  }
  prepareSound(ep, pd, pub);
  const res = await runCheck(ep, wf);
  if (!res.ok) process.exit(1);
  const out = path.join(pd, '04-build-render', 'props.json');
  fs.writeFileSync(out, JSON.stringify({ episode: ep, words: wf }));
  console.log(`✓ props: ${out}\n  public: ${pub}`);
  return { out, pub, r: res.r };
}

function remotion(argv) {
  const entry = path.join(trackDir, 'src', 'index.ts');
  const full = ['remotion', ...argv.slice(0, 1), entry, ...argv.slice(1), '--log=error'];
  if (process.env.REMOTION_BROWSER_EXECUTABLE) full.push(`--browser-executable=${process.env.REMOTION_BROWSER_EXECUTABLE}`);
  const r = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', full, { cwd: trackDir, stdio: 'inherit', shell: process.platform === 'win32' });
  return r.status ?? 1;
}

const q = (s) => (process.platform === 'win32' ? `"${s}"` : s);

if (cmd === 'check') {
  const e = opt('episode'); if (!e) die('Thiếu --episode <tap.json>');
  const ep = inlineData(readJSON(e), path.dirname(path.resolve(e)));
  const { wf, estimated } = await loadWords(opt('words'), opt('script'));
  if (estimated) console.warn('! Đang dùng mốc ƯỚC LƯỢNG từ kịch bản.');
  const r = await runCheck(ep, wf);
  process.exit(r.ok ? 0 : 1);
} else if (cmd === 'build') {
  await build(projectDir());
} else if (cmd === 'render') {
  const pd = projectDir(); const { out: props, pub } = await build(pd);
  const still = opt('still'); const fmt = opt('format');
  let propsFile = props;
  if (fmt) { const p = readJSON(props); p.episode.format = fmt; propsFile = props.replace(/\.json$/, `.${fmt.replace(':', 'x')}.json`); fs.writeFileSync(propsFile, JSON.stringify(p)); }
  if (still !== undefined) {
    const o = opt('out', path.join(pd, '04-build-render', `still-${(fmt ?? 'auto').replace(':', 'x')}-${still}s.png`));
    process.exit(remotion(['still', 'TradingChartReel', q(o), `--props=${q(propsFile)}`, `--public-dir=${q(pub)}`, `--frame=${Math.round(Number(still) * 30)}`]));
  }
  const o = opt('out', path.join(pd, '04-build-render', 'rendered.mp4'));
  process.exit(remotion(['render', 'TradingChartReel', q(o), `--props=${q(propsFile)}`, `--public-dir=${q(pub)}`, ...(flag('fast') ? ['--concurrency=50%'] : [])]));
} else if (cmd === 'new') {
  const pd = projectDir(); const dst = path.join(pd, '01-research-style', 'trading-episode.json');
  if (fs.existsSync(dst) && !flag('force')) die(`${dst} đã có (thêm --force để ghi đè — bản cũ được đổi tên .bak)`);
  if (fs.existsSync(dst)) fs.renameSync(dst, dst + '.' + Date.now() + '.bak');
  const { SAMPLE_EPISODE, SAMPLE_SCRIPT } = await import(pathToFileURL(path.join(libDir, '..', 'sampleData.ts')).href);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, JSON.stringify(SAMPLE_EPISODE, null, 2));
  const sp = path.join(pd, '01-research-style', 'voice-script.txt');
  if (!fs.existsSync(sp)) fs.writeFileSync(sp, SAMPLE_SCRIPT.replace(/([.?!]) /g, '$1\n') + '\n');
  console.log(`✓ Tập mẫu: ${dst}\n  Kịch bản: ${sp}`);
} else {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
}
