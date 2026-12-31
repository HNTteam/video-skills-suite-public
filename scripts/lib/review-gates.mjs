import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const plan = '01-research-style/phieu-cong-1.md';
const board = '01-research-style/bang-canh.md';
const render = '04-build-render/rendered.mp4';
const demo = '05-client-demo';
const scriptDir = '00-intake/script';
const read = f => fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '');
const json = f => JSON.parse(read(f));
const normalize = s => s.normalize('NFC').replace(/\s+/gu,' ').trim();
const digest = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const files = dir => fs.existsSync(dir) ? fs.readdirSync(dir, {withFileTypes:true})
  .filter(e => e.isFile()).map(e => e.name).sort() : [];

export function fileHash(file) {
  const fd = fs.openSync(file, 'r');
  const hash = createHash('sha256');
  const buf = Buffer.allocUnsafe(256 * 1024);
  try {
    let n;
    while ((n = fs.readSync(fd, buf)) > 0) hash.update(buf.subarray(0,n));
    return hash.digest('hex');
  } finally { fs.closeSync(fd); }
}

function snapshot(dir, names) {
  return digest(names.map(name => {
    const f = path.join(dir, name);
    return [name, fs.existsSync(f) ? fileHash(f) : null];
  }));
}

// A Content package is the independent reference, never a derived transcript.
export function reference(dir) {
  const folder = path.join(dir, scriptDir);
  const all = files(folder);
  const briefs = all.filter(f => f.endsWith('-video-edit-brief.json'));
  const sources = all.filter(f => f.endsWith('-voiceover.txt'));
  if (!briefs.length && !sources.length) return null;
  if (briefs.length !== 1 || sources.length !== 1) throw Error('Cần đúng một gói Content có brief và voiceover.');
  const brief = json(path.join(folder, briefs[0]));
  if (brief.status !== 'APPROVED_SCRIPT_ONLY' || briefs[0] !== brief.project + '-video-edit-brief.json'
      || sources[0] !== brief.project + '-voiceover.txt' || !Array.isArray(brief.segments)) {
    throw Error('Gói Content sai mã tập hoặc chưa duyệt lời.');
  }
  const file = path.join(folder,sources[0]);
  const lines = brief.segments.filter(s => !['TEXT','NONE'].includes(s.speaker)).map(s => s.text);
  if (normalize(read(file)) !== normalize(lines.join(' '))) throw Error('Lời sạch khác brief đã duyệt. Bàn giao lại từ Content.');
  return file;
}

export function verifyLines(dir, lines) {
  const original = reference(dir);
  if (original && normalize(read(original)) !== normalize(lines.join(' '))) {
    throw Error('Lời dựng khác bản Content đã duyệt. Sửa phát âm hoặc thu lại, không sửa lời để khớp bản đọc sai.');
  }
  return original;
}

function planKey(dir,state) {
  const inputs = files(path.join(dir,scriptDir)).map(f => scriptDir + '/' + f);
  return digest([state.track,state.styleId,snapshot(dir,[plan,'00-intake/brief.md',...inputs])]);
}

function voiceKey(dir,state) {
  const names = [board, '01-research-style/episode.json','01-research-style/trading-episode.json',
    '03-audio-voice/voice.json','03-audio-voice/words.json','03-audio-voice/speakers.json'];
  names.push('01-research-style/voice-script.txt');
  for (const folder of ['00-intake/voiceover','00-intake/voice','03-audio-voice']) {
    for (const f of files(path.join(dir,folder))) {
      if (folder !== '03-audio-voice' || /^voice\.(wav|m4a|mp3)$/i.test(f)) names.push(folder + '/' + f);
    }
  }
  if (state.track === 'cartoon-edutainment') names.push('04-build-render/props.json');
  return digest([state.gates.plan.key,snapshot(dir,names)]);
}

function renderKey(dir,state) {
  const names = [render,'04-build-render/props.json','04-build-render/main-video.json',
    '03-audio-voice/sfx-cues.json','03-audio-voice/sfx-mix.json'];
  for (const folder of ['00-intake/sound','03-audio-voice']) {
    for (const f of files(path.join(dir,folder))) {
      if (folder !== '03-audio-voice' || /^bgm\./i.test(f)) names.push(folder + '/' + f);
    }
  }
  return digest([state.gates.voice.key,snapshot(dir,names)]);
}

function demoKey(dir,state) {
  const v = 'v' + state.demoVersion;
  const qc = demo + '/qc-' + v + '/qc-video.json';
  const report = json(path.join(dir,qc));
  if (!['ĐẠT','CÓ CẢNH BÁO'].includes(report.ketLuan) || report.ketLuan !== state.videoQc?.[v]
      || report.muc?.some(m => m.muc === 'CHƯA ĐẠT')) throw Error('QC demo chưa đạt.');
  const names = [demo + '/demo-' + v + '.mp4',qc];
  if (state.reviewSource !== render) names.push(state.reviewSource);
  if (names.some(n => !n || !fs.statSync(path.join(dir,n)).size)) throw Error('Thiếu demo hoặc tệp kiểm tra.');
  return digest([state.renderKey,v,snapshot(dir,names)]);
}

function finalKey(dir,state) {
  if (state.approvedBy !== 'editor') return state.demoKey;
  const et = state.editorTimeline;
  if (!et?.useEdited || et.preparedForDemo !== state.demoVersion ||
      json(path.join(dir,'editor/timeline.json')).revision !== et.revision) throw Error('Timeline đã thay đổi.');
  const v = 'edit-v' + state.demoVersion + '-r' + et.revision;
  const qc = demo + '/qc-' + v + '/qc-video.json';
  if (!['ĐẠT','CÓ CẢNH BÁO'].includes(json(path.join(dir,qc)).ketLuan)) throw Error('QC bản chỉnh chưa đạt.');
  return digest([state.demoKey, et.revision, snapshot(dir,[et.file,'editor/timeline.json',qc])]);
}

function lock(state,stage,note) {
  state.stages[stage] = {status:'LOCKED',note,updatedAt:new Date().toISOString()};
}
export function resetDemo(state) {
  delete state.demoKey;
  delete state.reviewSource;
  delete state.gates.demo;
  delete state.masterKey;
  delete state.approvedBy;
  state.approved = false;
  if (state.editorTimeline) state.editorTimeline.useEdited = false;
  lock(state,'demo','Cần xuất và kiểm tra demo mới.');
  lock(state,'master','Chờ duyệt demo.');
  lock(state,'deliver','Chờ Master đạt QC.');
}
export function resetRender(state) {
  resetDemo(state);
  delete state.renderKey;
  lock(state,'render','Cần dựng hoặc nhận lại bản dựng.');
}

// Invalidate from the first changed input. A status query can do this in memory only.
export function refresh(dir,state) {
  state.gates ??= {};
  const g = state.gates;
  let reason;
  if (g.plan && g.plan.key !== planKey(dir,state)) {
    delete g.plan;
    reason = 'Kế hoạch hoặc đầu vào đã đổi.';
  }
  if (g.voice && (!g.plan || g.voice.key !== voiceKey(dir,state))) {
    delete g.voice;
    lock(state,'research','Cần duyệt lại bảng cảnh.');
    reason ??= 'Giọng hoặc bảng cảnh đã đổi.';
  }
  if (state.renderKey && (!g.voice || state.renderKey !== renderKey(dir,state))) {
    resetRender(state);
    reason ??= 'Bản dựng hoặc âm thanh đã đổi.';
  }
  if (state.demoKey) {
    try {
      if (!state.renderKey || state.demoKey !== demoKey(dir,state)) throw Error('Demo đã đổi.');
    } catch (e) { resetDemo(state); reason ??= e instanceof SyntaxError ? 'Báo cáo QC không đọc được.' : e.message; }
  }
  if (state.approved || g.demo) {
    try {
      if (!state.approved || !state.demoKey || state.stages.demo?.status !== 'APPROVED' || !g.demo || g.demo.version !== state.demoVersion ||
          g.demo.key !== finalKey(dir,state)) throw Error('Cần duyệt lại đúng phiên bản.');
    } catch (e) { resetDemo(state); reason ??= e.message; }
  }
  if (state.masterKey && state.masterKey !== masterKey(dir,state)) {
    delete state.masterKey;
    lock(state,'deliver','Master đã thay đổi, cần kiểm tra lại.');
    state.stages.master = {status:'READY',note:'Dựng lại Master.',updatedAt:new Date().toISOString()};
    reason ??= 'Tệp Master hoặc báo cáo QC đã thay đổi.';
  }
  if (reason) console.warn('[Duyệt] ' + reason);
  return reason;
}

export function requireGate(state,gate) {
  const help = {plan:'Cổng 1: duyệt kế hoạch',voice:'Cổng 2: duyệt giọng và bảng cảnh',demo:'Cổng 3: duyệt demo'};
  if (!state.gates?.[gate] || (gate === 'demo' && !state.approved)) {
    throw Error(help[gate] + ' trước khi tiếp tục (pipe:approve --gate ' + gate + ').');
  }
}

export function approveInput(dir,state,gate,note,voice) {
  const doc = gate === 'plan' ? plan : board;
  const file = path.join(dir,doc);
  if (!fs.existsSync(file) || !read(file).trim()) throw Error('Thiếu ' + doc);
  const original = reference(dir);
  if (gate === 'plan') {
    delete state.gates.voice;
    if (original) fs.copyFileSync(original,path.join(dir,'01-research-style/voice-script.txt'));
  } else {
    requireGate(state,'plan');
    if (original && normalize(read(original)) !== normalize(read(path.join(dir,'01-research-style/voice-script.txt')))) {
      throw Error('Bản đối chiếu đã thay đổi. Khôi phục từ voiceover gốc của Content.');
    }
    if (original && normalize(read(original)) && !voice) throw Error('Thiếu bản giọng để duyệt.');
    if (voice && !fs.statSync(voice).size) throw Error('Bản giọng rỗng.');
    const episode = path.join(dir,'01-research-style/episode.json');
    const props = path.join(dir,'04-build-render/props.json');
    const input = state.track === 'cartoon-edutainment' && fs.existsSync(props) ? props : episode;
    if (original && state.track === 'editorial-mascot' && !fs.existsSync(input)) throw Error('Thiếu episode.json để đối chiếu lời.');
    if (original && fs.existsSync(input)) {
      const data = json(input);
      const scenes = (data.config ?? data).scenes || [];
      const lines = scenes.map(s => s.voiceText ?? s.caption).filter(Boolean);
      if (lines.length || ['editorial-mascot','cartoon-edutainment'].includes(state.track)) verifyLines(dir,lines);
      if (state.track === 'cartoon-edutainment' && scenes.some(s => s.caption)) {
        verifyLines(dir,scenes.map(s => s.caption).filter(Boolean));
      }
    }
  }
  state.gates[gate] = {note,at:new Date().toISOString(),key:gate === 'plan' ? planKey(dir,state) : voiceKey(dir,state)};
  resetRender(state);
}

export function recordRender(dir,state) {
  requireGate(state,'voice');
  state.renderKey = renderKey(dir,state);
}
export function requireRender(dir,state) {
  requireGate(state,'voice');
  if (!state.renderKey || state.renderKey !== renderKey(dir,state)) throw Error('Hãy dựng lại sau Cổng 2.');
}
export function recordDemo(dir,state,source) {
  refresh(dir,state);
  requireRender(dir,state);
  state.reviewSource = path.relative(dir,source).replaceAll('\\','/');
  state.demoKey = demoKey(dir,state);
}
export function requireDemo(dir,state,version) {
  requireRender(dir,state);
  if (!state.demoVersion || String(version) !== String(state.demoVersion) ||
      state.stages.demo?.status !== 'AWAITING_APPROVAL' || !state.demoKey ||
      state.demoKey !== demoKey(dir,state)) throw Error('Thiếu demo chờ duyệt, QC hoặc sai --version N.');
}
export function approveDemo(dir,state,by,note) {
  state.approvedBy = by;
  state.gates.demo = {version:state.demoVersion,at:new Date().toISOString(),note,key:finalKey(dir,state)};
  state.approved = true;
}
export function masterKey(dir,state) {
  return digest([state.gates.demo.key, snapshot(dir,['06-master-qa/master.mp4','06-master-qa/qc-report.json'])]);
}
