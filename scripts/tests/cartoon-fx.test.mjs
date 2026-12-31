import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { prepareFx } from '../lib/cartoon.mjs';
import { buildSfxCues } from '../../tracks/01-remotion-social/src/templates/cartoon-edutainment/sfxCues.ts';

const real = {file:'sfx/cartoon/record-scratch.wav',volume:.38,offsetFrames:1};
const punch = (id,extra={}) => ({id,kind:'closeup_punch',durationSec:3,...extra});

test('Tiếng thật không lặp trong 8 giây, giữa chừng dùng tiếng cơ bản', () => {
  const files = buildSfxCues([punch('a'),punch('b'),punch('c'),punch('d')],30,true,{closeup_punch:real}).map(c => c[0].file);
  assert.deepEqual(files,[real.file,'sfx/impact.wav','sfx/impact.wav',real.file]);
});

test('Sốc, con số, SFX tay đúng khung; tắt autoSfx chỉ còn SFX tay', () => {
  const scene = {id:'a',kind:'dialogue_two_shot',durationSec:3,callout:{text:'120 triệu',atSec:1},
    cauBeats:[{atSec:2,emotionFx:'shock'}],sfxCues:[{atSec:.5,file:'x.wav'}]};
  const map = {emotion_shock:real,callout_number:{file:'cash.wav',volume:.3}};
  assert.deepEqual(buildSfxCues([scene],30,true,map)[0].map(c => [c.file,c.from]),[[real.file,61],['cash.wav',30],['x.wav',15]]);
  assert.deepEqual(buildSfxCues([scene],30,false,map)[0].map(c => c.file),['x.wav']);
  assert.equal(buildSfxCues([scene],30,true)[0][0].file,'sfx/ding.wav');
});

test('Bước dựng chỉ nhận file có thật và chặn hiệu ứng không chạy được', t => {
  const pub = fs.mkdtempSync(path.join(os.tmpdir(),'fx-'));
  t.after(() => fs.rmSync(pub,{recursive:true,force:true}));
  fs.writeFileSync(path.join(pub,'co.wav'),''); fs.writeFileSync(path.join(pub,'khoi.webm'),'');
  const mapFile = path.join(pub,'map.json');
  fs.writeFileSync(mapFile,JSON.stringify({events:{closeup_punch:{sfx:'co.wav',volume:.4},insert_prop:{sfx:'thieu.wav',volume:.3}}}));
  const run = (scene,extra={}) => prepareFx({autoSfx:true,scenes:[punch('a',scene)],...extra},pub,{mapFile,probe:() => 2.5});
  const out = run({vfxOverlays:[{src:'khoi.webm'}]},{filmGrain:true});
  assert.deepEqual(Object.keys(out.sfxMap),['closeup_punch']);
  assert.equal(out.scenes[0].vfxOverlays[0].clipSec,2.5);
  assert.equal(out.filmGrain,false);
  assert.throws(() => run({sfxCues:[{atSec:1,file:'thieu.wav'}]}),/SFX sai/);
  assert.throws(() => run({sfxCues:[{atSec:4,file:'co.wav'}]}),/SFX sai/);
  assert.throws(() => run({vfxOverlays:[{src:'no.json'}]}),/no\.json/);
});

test('Cắt cùng chỗ thì nhân vật đứng yên, sang chỗ khác thì vào cảnh', () => {
  const talk = (id,bgPreset) => ({id,kind:'dialogue_two_shot',durationSec:3,bgPreset});
  const {scenes} = prepareFx({scenes:[talk('a','studio'),talk('b','studio'),talk('c','warm'),punch('d'),talk('e','warm')]},'.');
  assert.deepEqual(scenes.map(s => s.actorEnter),[undefined,'none',undefined,undefined,undefined]);
});

test('Lottie .json một file thì nhận, thiếu lớp hình, cần ảnh rời hoặc bản .lottie nén thì chặn', t => {
  const pub = fs.mkdtempSync(path.join(os.tmpdir(),'fx-'));
  t.after(() => fs.rmSync(pub,{recursive:true,force:true}));
  const put = (name,data) => fs.writeFileSync(path.join(pub,name),JSON.stringify(data));
  put('sao.json',{fr:30,ip:0,op:30,w:100,h:100,layers:[{}]}); put('hong.json',{fr:30});
  put('anh.json',{fr:30,layers:[{}],assets:[{u:'images/',p:'a.png'}]}); fs.writeFileSync(path.join(pub,'nen.lottie'),'x');
  const run = src => prepareFx({scenes:[punch('a',{vfxOverlays:[{src}]})]},pub,{probe:() => 2.5});
  assert.equal(run('sao.json').scenes[0].vfxOverlays[0].src,'sao.json');
  assert.throws(() => run('hong.json'),/không đọc được/);
  assert.throws(() => run('anh.json'),/ảnh rời/);
  assert.throws(() => run('nen.lottie'),/\.json/);
});
