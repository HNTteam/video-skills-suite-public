#!/usr/bin/env node
/**
 * Script-Driven Dynamic BGM Engine (v2.0)
 *
 * Không bị bó cứng vào 5 mood mặc định — tự phân tích `bgmVibe` / nội dung kịch bản (script)
 * để chọn hoặc tự tìm tải nhạc nền CC0/CC-BY phù hợp đúng vibe từng đoạn từ Freesound API
 * (miễn phí 100%, tự lưu cache vào `studio-library/bgm/vibes/` kèm `.license.json`),
 * hoặc sinh nhạc bằng Gemini Lyria 4 nếu có tài khoản trả phí.
 *
 * Cách dùng:
 *   npm run bgm:gen -- --list
 *   npm run bgm:gen -- --vibe "cà phê buổi sáng ấm áp mộc mạc" --free
 *   npm run bgm:gen -- --from-episode <episode.json> [--apply] [--free]
 *   npm run bgm:gen -- --project <ten-tap> [--apply] [--free]
 *   npm run bgm:gen -- --mood tense-market --free
 *
 * `--project … --apply` chỉ dành cho hướng cartoon-edutainment và phải chạy TRƯỚC Cổng 2,
 * vì lệnh ghi vào bảng cảnh. Hướng khác dùng `--vibe … --out projects/<tập>/03-audio-voice/bgm.mp3`.
 * Chỉ cần ghi `bgmVibe` ở cảnh đổi không khí; các cảnh sau giữ nhạc đó tới lần ghi kế tiếp.
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './lib/config.mjs';
import { refresh } from './lib/review-gates.mjs';
import { spawnCmd } from './lib/run-cmd.mjs';

const { suiteRoot, workspacePaths } = loadConfig();
const bgmDir = path.join(suiteRoot, 'studio-library', 'bgm');
const vibesDir = path.join(bgmDir, 'vibes');

// Tự nạp biến môi trường từ .env.local nếu chưa đặt sẵn trong shell
const envLocalPath = path.join(suiteRoot, '.env.local');
if (fs.existsSync(envLocalPath)) {
  for (const line of fs.readFileSync(envLocalPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    const val = m[2].replace(/^["']|["']$/g, '').trim();
    if (val && !process.env[m[1]]) process.env[m[1]] = val;
  }
}

function resolveGeminiBin() {
  const localBin = path.join(suiteRoot, '..', '.tools', 'gemini-api', process.platform === 'win32' ? 'gemini-api.exe' : 'gemini-api');
  return fs.existsSync(localBin) ? localBin : 'gemini-api';
}

const MOODS = {
  'upbeat-comedy': {
    prompt: 'Playful upbeat 2D cartoon edutainment background music, light pizzicato strings, marimba, subtle upright bass, cheerful comedic rhythm, 114 BPM, clean instrumental loop, no vocals.',
    freesoundQuery: 'upbeat cartoon comedy music loop',
  },
  'tense-market': {
    prompt: 'Light cartoon suspense background music for shocking financial chart news, quirky staccato bassoon and muted brass, rising curiosity, 122 BPM, clean instrumental, no vocals.',
    freesoundQuery: 'suspense tension music loop',
  },
  'chill-explainer': {
    prompt: 'Warm lo-fi acoustic explainer background music, soft electric piano, gentle brushed drums, clean unobtrusive mix leaving space for voiceover, 96 BPM, instrumental, no vocals.',
    freesoundQuery: 'chill lofi background music loop',
  },
  'dramatic-reveal': {
    prompt: 'Short playful dramatic reveal orchestral sting transitioning into confident upbeat groove, cartoon storytelling vibe, 118 BPM, instrumental, no vocals.',
    freesoundQuery: 'dramatic orchestral cinematic loop',
  },
  'happy-outro': {
    prompt: 'Bright cheerful cartoon outro theme, acoustic guitar, glockenspiel, claps, uplifting triumphant finish, 120 BPM, instrumental, no vocals.',
    freesoundQuery: 'happy acoustic guitar loop',
  },
};

// Từ điển dịch vibe tiếng Việt tự do → truy vấn nhạc cụ/không khí tiếng Anh chuẩn cho Freesound
const VIBE_DICT = [
  [/cà phê|nông sản|mộc mạc|đồng quê|buổi sáng|acoustic/i, 'warm acoustic guitar folk loop'],
  [/căng thẳng|sốc|khủng hoảng|biến động|sập|nguy hiểm|cảnh báo/i, 'tense suspense pulse music loop'],
  [/hài hước|dí dỏm|vui nhộn|troll|bò và gấu|hoạt hình/i, 'playful quirky pizzicato comedy loop'],
  [/công nghệ|tương lai|kỹ thuật|phần mềm|code|trí tuệ nhân tạo/i, 'modern electronic synth tech loop'],
  [/tài chính|biểu đồ|phân tích|số liệu|giải thích|chứng khoán|hàng hóa/i, 'clean minimal marimba corporate loop'],
  [/truyền cảm hứng|cảm động|sâu lắng|ấm áp|kể chuyện|hành trình/i, 'inspiring warm piano emotional loop'],
  [/bí ẩn|điều tra|thám tử|lật mở|bí mật/i, 'mysterious detective jazz bass loop'],
  [/nhanh|kịch tính|hành động|bùng nổ|cao trào/i, 'energetic dramatic orchestral action loop'],
  [/buồn|hụt hẫng|thất bại|trầm/i, 'soft melancholic piano ambient loop'],
  [/kết|outro|chào|theo dõi|tươi sáng/i, 'happy cheerful acoustic guitar loop'],
];

export function slugifyVibe(text) {
  return String(text || 'vibe')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'custom-vibe';
}

export function vibeToQuery(vibeText) {
  const s = String(vibeText || '').trim();
  const matched = [];
  for (const [re, en] of VIBE_DICT) {
    if (re.test(s)) matched.push(en);
  }
  if (matched.length) return matched.slice(0, 2).join(' ');
  // Nếu người dùng đã viết tiếng Anh tự do, giữ nguyên + thêm loop
  const ascii = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
  return ascii ? (ascii.toLowerCase().includes('loop') ? ascii : `${ascii} music loop`) : 'upbeat background music loop';
}

export function inferSceneVibe(scene) {
  if (scene.bgmVibe && String(scene.bgmVibe).trim()) {
    return { source: 'script', vibe: String(scene.bgmVibe).trim(), query: vibeToQuery(scene.bgmVibe) };
  }
  const text = `${scene.headline || ''} ${scene.caption || ''} ${(scene.words || []).map((w) => w.word).join(' ')}`.trim();
  if (scene.kind === 'cartoon_outro') return { source: 'kind', vibe: 'happy-outro', mood: 'happy-outro', query: MOODS['happy-outro'].freesoundQuery };
  if (scene.kind === 'explainer_prop_board') return { source: 'kind', vibe: 'chill-explainer', mood: 'chill-explainer', query: MOODS['chill-explainer'].freesoundQuery };
  if (scene.emotionFx === 'shock' || scene.kind === 'closeup_punch' || /sốc|sập|nguy|căng|mất|khủng hoảng/i.test(text)) {
    return { source: 'text', vibe: 'căng thẳng biến động', mood: 'tense-market', query: MOODS['tense-market'].freesoundQuery };
  }
  if (/bí mật|lật mở|sự thật|cao trào/i.test(text)) {
    return { source: 'text', vibe: 'lật mở kịch tính', mood: 'dramatic-reveal', query: MOODS['dramatic-reveal'].freesoundQuery };
  }
  // Kiểm tra xem nội dung có vibe riêng (cà phê, công nghệ, truyền cảm hứng...) không
  for (const [re, en] of VIBE_DICT) {
    if (re.test(text)) {
      return { source: 'text', vibe: en, query: en };
    }
  }
  return { source: 'default', vibe: 'upbeat-comedy', mood: 'upbeat-comedy', query: MOODS['upbeat-comedy'].freesoundQuery };
}

// Kịch bản có ghi bgmVibe: cảnh để trống giữ nhạc đang chạy, cảnh trước lần ghi đầu dùng luôn vibe đầu.
export function planVibes(scenes) {
  let current = scenes.find((s) => String(s.bgmVibe || '').trim())?.bgmVibe;
  if (!current) return scenes.map((s) => inferSceneVibe(s));
  return scenes.map((s) => {
    const own = String(s.bgmVibe || '').trim();
    if (own) current = own;
    return { ...inferSceneVibe({ bgmVibe: current }), source: own ? 'script' : 'giữ nhạc cảnh trước' };
  });
}

async function fetchFromFreesound(query, outPath, meta = {}) {
  const key = (process.env.FREESOUND_API_KEY || '').trim();
  if (!key) throw new Error('Thiếu FREESOUND_API_KEY trong .env.local.');
  const url = `https://freesound.org/apiv2/search/text/?query=${encodeURIComponent(query)}&filter=${encodeURIComponent('license:("Creative Commons 0" OR "Attribution") duration:[15 TO 120]')}&fields=id,name,username,license,duration,url,previews&page_size=6&token=${encodeURIComponent(key)}`;
  const resp = await fetch(url, { headers: { 'User-Agent': 'video-skills-suite' } });
  if (!resp.ok) throw new Error(`Freesound API lỗi HTTP ${resp.status}`);
  const results = (await resp.json()).results || [];
  const pick = results.find((r) => r.previews?.['preview-hq-mp3']);
  if (!pick) throw new Error(`Không tìm thấy nhạc nền CC0/BY phù hợp cho "${query}".`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const dl = await fetch(pick.previews['preview-hq-mp3'], { headers: { 'User-Agent': 'video-skills-suite' } });
  fs.writeFileSync(outPath, Buffer.from(await dl.arrayBuffer()));
  fs.writeFileSync(
    `${outPath}.license.json`,
    JSON.stringify({ nguon: 'Freesound API (free)', query, ...meta, title: pick.name, creator: pick.username, license: pick.license, duration_s: Number(pick.duration.toFixed(2)), url: pick.url }, null, 2) + '\n',
    'utf8',
  );
  return pick;
}

const argv = process.argv.slice(2);
const hasFlag = (f) => argv.includes(f);
const getArg = (f, fb = null) => {
  const i = argv.indexOf(f);
  return i !== -1 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fb;
};

const fallbackAudio = () => (['mp3', 'wav'].some((x) => fs.existsSync(path.join(bgmDir, `upbeat-comedy.${x}`))) ? 'audio/bgm/upbeat-comedy.wav' : null);

function guardProject(dir) {
  const stateFile = path.join(dir, 'pipeline.state.json');
  if (!fs.existsSync(stateFile)) return;
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8').replace(/^\uFEFF/, ''));
  if (state.track !== 'cartoon-edutainment') {
    throw new Error(`Hướng ${state.track} không đọc nhạc theo cảnh. Dùng: npm run bgm:gen -- --vibe "<mô tả>" --free --out projects/${path.basename(dir)}/03-audio-voice/bgm.mp3`);
  }
  refresh(dir, state);
  if (state.gates.voice && !hasFlag('--duyet-lai')) {
    throw new Error('Cổng 2 đã duyệt. Gắn lại nhạc sẽ đổi bảng cảnh và phải trình lại Cổng 2. Người dùng đồng ý thì chạy lại kèm --duyet-lai.');
  }
}

async function main() {
  const fromEp = getArg('--from-episode');
  const projName = getArg('--project');
  const vibeArg = getArg('--vibe');
  const moodArg = getArg('--mood');
  const promptArg = getArg('--prompt');

  if (fromEp || projName) {
    let epFile = fromEp ? path.resolve(fromEp) : null;
    if (!epFile && projName) {
      const pDir = path.resolve(suiteRoot, workspacePaths.projects, projName);
      epFile = ['04-build-render/props.json', '01-research-style/episode.json']
        .map((p) => path.join(pDir, p))
        .find((p) => fs.existsSync(p));
    }
    if (!epFile || !fs.existsSync(epFile)) throw new Error('Không tìm thấy file episode.json / props.json.');
    const apply = hasFlag('--apply');
    if (apply && projName) guardProject(path.resolve(suiteRoot, workspacePaths.projects, projName));
    const raw = JSON.parse(fs.readFileSync(epFile, 'utf8').replace(/^\uFEFF/, ''));
    const ep = raw.config ?? raw;
    const plan = [];
    const missing = [];
    const scenes = ep.scenes || [];
    const infos = planVibes(scenes);
    const failed = new Set();

    for (const [i, s] of scenes.entries()) {
      const info = infos[i];
      const slug = info.mood || slugifyVibe(info.vibe);
      const targetFile = info.mood
        ? path.join(bgmDir, `${info.mood}.mp3`)
        : path.join(vibesDir, `${slug}.mp3`);
      const publicAudio = info.mood ? `audio/bgm/${info.mood}.wav` : `audio/bgm/vibes/${slug}.wav`;
      const cached = fs.existsSync(targetFile) || fs.existsSync(targetFile.replace(/\.mp3$/, '.wav'));

      if (apply && !cached && !failed.has(targetFile)) {
        try {
          await fetchFromFreesound(info.query, targetFile, { vibe: info.vibe, sceneId: s.id });
        } catch (e) {
          failed.add(targetFile);
          console.warn(`  WARN [${s.id}] chưa tải được "${info.query}": ${e.message}`);
        }
      }
      const ready = fs.existsSync(targetFile) || fs.existsSync(targetFile.replace(/\.mp3$/, '.wav'));
      const chosenAudio = ready ? publicAudio : fallbackAudio();
      if (!ready) missing.push(s.id);
      if (apply) {
        if (chosenAudio) s.bgmAudio = chosenAudio;
        else delete s.bgmAudio;
      }
      plan.push({ sceneId: s.id, source: info.source, vibe: info.vibe, query: info.query, bgmAudio: chosenAudio, cached: ready });
    }
    if (apply) {
      fs.writeFileSync(epFile, JSON.stringify(raw, null, 2) + '\n', 'utf8');
    }
    const tracks = [...new Set(plan.map((p) => p.bgmAudio).filter(Boolean))];
    console.log(JSON.stringify({ episode: epFile, applied: apply, tracks, scenes: plan }, null, 2));
    if (tracks.length > 4) console.warn(`  WARN tập dùng ${tracks.length} bài nhạc. Nên 2–4: ghi bgmVibe ở những cảnh đổi không khí.`);
    if (missing.length) {
      console.warn(`  WARN ${missing.length} cảnh chưa có nhạc đúng vibe: ${missing.join(', ')}. ${fallbackAudio() ? 'Đang dùng nhạc dự phòng upbeat-comedy.' : 'Kho chưa có nhạc dự phòng nên các cảnh này để trống.'}`);
    }
    return;
  }

  if (hasFlag('--list') || (!moodArg && !vibeArg && !promptArg)) {
    console.log('=== BGM MOOD PRESETS & DYNAMIC VIBES ===');
    for (const [k, v] of Object.entries(MOODS)) {
      const exists = fs.existsSync(path.join(bgmDir, `${k}.mp3`)) || fs.existsSync(path.join(bgmDir, `${k}.wav`));
      console.log(`  - ${k.padEnd(16)} [${exists ? 'ĐÃ CÓ' : 'CHƯA CÓ'}] ${v.freesoundQuery}`);
    }
    const customVibes = fs.existsSync(vibesDir) ? fs.readdirSync(vibesDir).filter((f) => /\.(mp3|wav)$/i.test(f)) : [];
    console.log(`\n=== KHO VIBE THEO SCRIPT (${customVibes.length} file trong studio-library/bgm/vibes/) ===`);
    if (customVibes.length) console.log('  ' + customVibes.join(', '));
    console.log('\nChạy theo vibe tự do: npm run bgm:gen -- --vibe "cà phê ấm áp mộc mạc" --free');
    console.log('Tự khớp theo script:  npm run bgm:gen -- --from-episode <episode.json> --apply --free');
    return;
  }

  const preset = moodArg ? MOODS[moodArg] : null;
  if (moodArg && !preset) throw new Error(`Mood không hợp lệ: ${moodArg}. Dùng --list để xem danh sách.`);

  const query = vibeArg ? vibeToQuery(vibeArg) : (promptArg || preset?.freesoundQuery);
  const slug = moodArg || slugifyVibe(vibeArg || promptArg);
  const defaultOut = moodArg ? path.join(bgmDir, `${moodArg}.mp3`) : path.join(vibesDir, `${slug}.mp3`);
  const outPath = path.resolve(getArg('--out') || defaultOut);

  // Chế độ miễn phí mặc định nếu có --free hoặc không có GEMINI_API_KEY
  if (hasFlag('--free') || (!process.env.GEMINI_API_KEY && process.env.FREESOUND_API_KEY)) {
    const pick = await fetchFromFreesound(query, outPath, { vibe: vibeArg || moodArg || 'custom' });
    console.log(`→ Đã tải BGM miễn phí [${pick.name} — ${pick.username} — ${pick.duration.toFixed(1)}s]: ${outPath}`);
    return;
  }

  // Chế độ AI (Gemini Lyria 4 — paid tier)
  const aiPrompt = promptArg || preset?.prompt || `Instrumental background music matching vibe: ${vibeArg}, clean loop, no vocals.`;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const args = ['music', aiPrompt, '--out', outPath];
  if (hasFlag('--dry-run')) args.push('--dry-run');
  const res = spawnCmd(resolveGeminiBin(), args, { stdio: 'inherit', env: process.env });
  if (res.status !== 0) {
    console.error('\nChưa gọi được `gemini-api music`. Dùng `--free` để tải nhạc miễn phí qua Freesound API.');
    process.exit(res.status || 1);
  }
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('bgm-gen.mjs')) {
  main().catch((err) => {
    console.error('BGM-GEN ERROR:', err.message);
    process.exit(1);
  });
}
