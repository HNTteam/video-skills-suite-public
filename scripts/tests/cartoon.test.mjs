import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLipSyncFromWords, buildLipSyncFromRhubarb } from '../lipsync-vi.mjs';
import { resolveCartoon } from '../lib/cartoon.mjs';

const scene = (id, extra = {}) => ({id, kind:'dialogue_two_shot', durationSec:1, ...extra});
const input = {fps:30, scenes:[scene('a'), scene('b')]};

test('Lời Whisper dùng w, word hoặc text và giữ đoạn nghỉ cuối', () => {
  const outputs = ['w','word','text'].map(k =>
    buildLipSyncFromWords([{[k]:'mưa', start:.1, end:.6}], {durationSec:19.07, fps:30}).frames);
  assert.deepEqual(outputs[0], outputs[1]);
  assert.deepEqual(outputs[1], outputs[2]);
  assert.equal(outputs[0].length,573);
  assert.ok(outputs[0].includes('mbp'));
  assert.ok(outputs[0].slice(18).every(v => v === 'rest'));
  assert.throws(() => buildLipSyncFromWords([{start:0,end:1}]),/lời thoại/);
});

test('Rhubarb có sáu khẩu hình và khoảng nghỉ', () => {
  const mouthCues = ['X','A','B','D','C','F'].map((value,i) => ({start:i, end:i+1, value}));
  const out = buildLipSyncFromRhubarb({mouthCues},{fps:1});
  assert.deepEqual(out.frames,['rest','mbp','small','a','ei','ou']);
});

test('Hai tỷ lệ và props mẫu không bị sửa', () => {
  const {props,compId} = resolveCartoon(input);
  assert.equal(compId,'CartoonEdutainment9x16');
  assert.deepEqual([props.width,props.height,props.bgmAudio],[1080,1920,'']);
  assert.equal(input.width,undefined);
  assert.equal(resolveCartoon({...input,width:1920,height:1080}).compId,'CartoonEdutainment16x9');
});

test('Chia giọng theo thời gian, đổi vai và im lặng ngoài lượt nói', () => {
  const voiceFrames = [...Array(30).fill('a'),...Array(30).fill('ei')];
  const speakers = [{who:'cau',start:.2,end:.8},{who:'cung',start:1.1,end:1.7}];
  const words = [{w:'Một',start:.2,end:.8},{word:'Hai',start:1.1,end:1.7}];
  const [a,b] = resolveCartoon(input,{words,speakers,voiceFrames}).props.scenes;
  assert.deepEqual([a.speaker,b.speaker],['cau','cung']);
  assert.deepEqual([a.visemeFrames[0],a.visemeFrames[9],b.visemeFrames[6],b.visemeFrames[29]],['rest','a','ei','rest']);
  assert.equal(a.words[0].word,'Một');
  assert.ok(Math.abs(b.words[0].start-.1)<1e-8);
  assert.equal(b.words[0].word,'Hai');
});

test('Cảnh không thoại vẫn chiếm đúng số khung trước cảnh tiếp theo', () => {
  const scenes = [scene('panel',{kind:'comic_panel_split',durationSec:.2}),scene('b',{kind:'closeup_punch'})];
  const voiceFrames = [...Array(15).fill('mbp'),'ou'];
  const b = resolveCartoon({scenes},{voiceFrames}).props.scenes[1];
  assert.equal(b.speaker,'cau');
  assert.equal(b.visemeFrames[0],'ou');
  assert.equal(b.visemeFrames[1],'rest');
});

test('Tôn trọng khẩu hình thủ công và chặn dữ liệu sai', () => {
  const scenes = [scene('x',{visemeFrames:['ou']})];
  assert.deepEqual(resolveCartoon({scenes},{voiceFrames:['a']}).props.scenes[0].visemeFrames,['ou']);
  assert.throws(() => resolveCartoon(input,{durationSec:3}),/dài hơn/);
  assert.throws(() => resolveCartoon({scenes:[scene('x'),scene('x')]}),/trùng mã/);
  assert.throws(() => resolveCartoon(input,{speakers:[{who:'cau',start:0,end:.4},{who:'cung',start:.5,end:.8}]}),/Tách cảnh/);
});

test('Chỉ có mốc từ vẫn nhép đúng và không đọc lại từ đầu mỗi cảnh', () => {
  const words = [{w:'ba',start:.2,end:.4},{w:'ôi',start:1.3,end:1.8}];
  const [a,b] = resolveCartoon(input,{words}).props.scenes;
  assert.equal(a.visemeFrames[6],'mbp');
  assert.equal(b.visemeFrames[0],'rest');
  assert.equal(b.visemeFrames[12],'ou');
  assert.equal(b.visemeFrames.length,30);
});

test('Một từ vắt qua điểm cắt chỉ xuất hiện một lần', () => {
  const words = [{w:'đâu,',start:.64,end:1.16},{w:'sao',start:1.16,end:1.5}];
  const {props} = resolveCartoon(input,{words});
  assert.deepEqual(props.scenes.flatMap(s => s.words.map(w => w.word)),['đâu,','sao']);
  assert.equal(props.scenes[0].words[0].end,1);
});
