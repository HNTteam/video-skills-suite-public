import fs from 'node:fs';
import path from 'node:path';
import { buildLipSyncFromWords, buildLipSyncFromRhubarb, runRhubarbOnAudio } from '../lipsync-vi.mjs';

const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const kinds = new Set(['dialogue_two_shot','closeup_punch','explainer_prop_board','comic_panel_split','auto_action_scene','cartoon_outro']);
const shapes = new Set(['a','ei','ou','small','mbp','rest']);

export function resolveCartoon(input, { voiceFrames, words = [], speakers = [], durationSec = 0 } = {}) {
  const props = structuredClone(input.config ?? input);
  const fps = Number(props.fps ?? 30);
  if (!Number.isFinite(fps) || fps <= 0 || !props.scenes?.length) throw Error('Track 11 cần fps hợp lệ và ít nhất một cảnh.');
  const wide = (props.width ?? 1080) > (props.height ?? 1920);
  props.width ??= wide ? 1920 : 1080;
  props.height ??= wide ? 1080 : 1920;
  props.fps = fps;
  // Remotion merges the sample's default props. Do not accidentally insert sample audio.
  props.bgmAudio ??= '';
  props.voiceAudio ??= '';
  const ids = new Set();
  const localWord = w => ({
    word: String(w.word || w.w || w.text || '').trim(),
    start: Number(w.start ?? w.startSec), end: Number(w.end ?? w.endSec),
    ...(w.speaker ? {speaker:w.speaker} : {}),
  });
  const timed = words.map(localWord);
  if (timed.some(w => !w.word || !Number.isFinite(w.start + w.end) || w.end < w.start)) {
    throw Error('words.json cần w/word/text và các mốc start, end hợp lệ.');
  }
  let cursor = 0;
  for (const [i, scene] of props.scenes.entries()) {
    scene.id ||= 'scene-' + (i+1);
    if (ids.has(scene.id) || !kinds.has(scene.kind) || !Number.isFinite(scene.durationSec) || scene.durationSec <= 0) {
      throw Error('Cảnh sai loại, trùng mã hoặc thiếu thời lượng tại ' + scene.id);
    }
    ids.add(scene.id);
    const length = Math.max(15, Math.round(scene.durationSec * fps));
    const from = cursor / fps;
    cursor += length;
    const until = cursor / fps;
    if (!['dialogue_two_shot','closeup_punch','explainer_prop_board'].includes(scene.kind)) continue;
    const turns = speakers.filter(s => s.end > from && s.start < until);
    const who = [...new Set(turns.map(s => s.who ?? s.speaker))];
    if (who.length > 1) throw Error('Tách cảnh theo lượt thoại ở ' + scene.id);
    scene.speaker ??= who[0];
    if (who[0] && scene.speaker !== who[0]) throw Error('Nhân vật khác speakers.json ở ' + scene.id);
    scene.speaker ??= scene.kind === 'closeup_punch' ? 'cau' : 'cung';
    if (!['cung','cau'].includes(scene.speaker)) throw Error('Sai nhân vật ở ' + scene.id);
    // A caption belongs to the scene where the word begins, even when it
    // straddles a cut. The phonetic timeline continues across the cut.
    const local = scene.words?.length ? scene.words.map(localWord)
      : timed.filter(w => w.start >= from && w.start < until && (!w.speaker || w.speaker === scene.speaker))
        .map(w => ({word:w.word, start:Math.max(0,w.start-from), end:Math.min(until,w.end)-from}));
    if (local.length) {
      // Keep punctuation and casing from the script if word boundaries agree.
      const labels = scene.caption?.trim().split(/\s+/).filter(s => /[\p{L}\p{N}]/u.test(s));
      const normalize = str => str.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
      if (labels?.length === local.length && labels.every((t,j) => normalize(t) === normalize(local[j].word))) {
        local.forEach((w,j) => { w.word = labels[j]; });
      }
      scene.words = local;
    }
    if (scene.visemeFrames?.length) {
      if (!scene.visemeFrames.every(v => shapes.has(v))) throw Error('Sai khẩu hình ở ' + scene.id);
      continue;
    }
    if (voiceFrames) {
      const labeled = timed.some(w => w.speaker);
      scene.visemeFrames = Array.from({length}, (_,j) => {
        const at = (cursor-length+j) / fps;
        if (speakers.length && !turns.some(s => at >= s.start && at < s.end)) return 'rest';
        if (labeled && !local.some(w => j >= Math.floor(w.start * fps) && j < Math.ceil(w.end * fps))) return 'rest';
        return voiceFrames[cursor-length+j] ?? 'rest';
      });
    } else if (local.length) {
      scene.visemeFrames = buildLipSyncFromWords(local, {fps, durationSec:length/fps}).frames.slice(0,length);
    }
  }
  if (durationSec > Math.max(30,cursor)/fps + 1/fps) {
    throw Error('Giọng dài hơn tổng thời lượng cảnh. Tăng durationSec để tránh cắt mất lời cuối.');
  }
  return { props, compId: wide ? 'CartoonEdutainment16x9' : 'CartoonEdutainment9x16' };
}

export function prepareCartoon(project, engine, voice, music) {
  const build = path.join(project,'04-build-render');
  const audio = path.join(project,'03-audio-voice');
  const src = [path.join(build,'props.json'), path.join(project,'01-research-style','episode.json')].find(f => fs.existsSync(f));
  if (!src) throw Error('Cần 04-build-render/props.json hoặc 01-research-style/episode.json cho Track 11.');
  const raw = read(src);
  const input = raw.config ?? raw;
  const pub = path.join(build, 'cartoon-public');
  const original = path.join(engine,'public');
  // Project-local media. Never copy narration back into the shared engine.
  fs.mkdirSync(pub,{recursive:true});
  fs.cpSync(original, pub, {recursive:true, filter(file) {
    const dst = path.join(pub,path.relative(original,file));
    if (!fs.existsSync(dst)) return true;
    const st = fs.statSync(file);
    return st.isDirectory() || st.size !== fs.statSync(dst).size || st.mtimeMs > fs.statSync(dst).mtimeMs;
  }});
  function media(field, file) {
    const value = input[field];
    if (value) {
      const choices = [path.resolve(original,value), path.resolve(project,value), path.resolve(build,value)];
      file = choices.find(f => fs.existsSync(f) && fs.statSync(f).isFile()) || file;
      if (!file) throw Error('Không tìm thấy ' + field + ' ' + value);
    }
    if (!file) return null;
    const rel = 'track11/' + field + path.extname(file);
    fs.mkdirSync(path.join(pub,'track11'),{recursive:true});
    fs.copyFileSync(file,path.join(pub,rel));
    input[field] = rel;
    return file;
  }
  const narration = media('voiceAudio',voice);
  media('bgmAudio',music);
  const wordsPath = path.join(audio,'words.json');
  const data = fs.existsSync(wordsPath) ? read(wordsPath) : {};
  const words = Array.isArray(data) ? data : data.words ?? [];
  let voiceFrames;
  const fps = Number(input.fps ?? 30);
  if (narration) {
    try {
      voiceFrames = buildLipSyncFromRhubarb(runRhubarbOnAudio(narration),{fps}).frames;
    } catch (error) {
      if (!words.length && !input.scenes?.some(s => s.visemeFrames?.length || s.words?.length)) throw error;
      console.warn('[cartoon] Rhubarb không khả dụng, dùng dữ liệu khẩu hình hoặc mốc từ.',error.message);
    }
  }
  const speakerFile = path.join(audio, 'speakers.json');
  const turns = fs.existsSync(speakerFile) ? read(speakerFile) : [];
  const speakers = Array.isArray(turns) ? turns.filter(s => ['cung','cau'].includes(s.who ?? s.speaker)) : [];
  const resolved = resolveCartoon(input, {words,speakers,voiceFrames,durationSec:voiceFrames?.length / fps || 0});
  const file = path.join(build,'cartoon-render.json');
  fs.writeFileSync(file,JSON.stringify(resolved.props,null,2)+'\n');
  return { file, pub, compId:resolved.compId, hasVoice:Boolean(narration), audioEmbedded:Boolean(narration || input.bgmAudio) };
}
