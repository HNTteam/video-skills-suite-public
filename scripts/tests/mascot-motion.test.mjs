import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';

const track = new URL('../../tracks/01-remotion-social/', import.meta.url);
const typescript = createRequire(new URL('package.json', track))('typescript');
const source = fs.readFileSync(new URL('src/templates/mascotMotion.ts', track), 'utf8');
const compiled = typescript.transpileModule(source, {
  compilerOptions: {module: typescript.ModuleKind.ESNext, target: typescript.ScriptTarget.ES2022},
}).outputText;
const { acting, actionTravel, motionForRig, reaction, samplePose, speechAccent, mixPair, drawingChanges, swapSquash } =
  await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

test('Đổi hướng giữa động tác vẫn tiếp tục từ đúng vị trí tay', () => {
  const first = {at: 0.5, value: [110, -128]};
  const next = {at: 0.59, value: [-10, 10]};
  const sample = (t, keys) => samplePose(t, [0, 0], keys, mixPair);
  assert.deepEqual(sample(next.at, [first]), sample(next.at, [first, next]));
  assert.deepEqual(sample(1, [first, next]), next.value);
  assert.deepEqual(sample(.1, [first]), [0, 0]);
});

test('Lấy đà, bật lên và dừng hẳn sau phản ứng', () => {
  assert.ok(acting(0.95, [1]).squash < 0);
  assert.ok(acting(1.11, [1]).squash > 0);
  assert.ok(acting(1.19, [1]).follow > .9);
  assert.deepEqual(acting(2, [1]), {squash:0, nod:0, follow:0});
  assert.deepEqual(reaction(.6), {lift:0, landing:0, shake:0});
});

test('Các khớp có cùng vị trí khi đổi tốc độ khung hình, không phụ thuộc thứ tự dựng', () => {
  for (const whale of [true, false]) {
    const poses = ['idle','point','thinking','explain','coffee','panic','cheer'].map((value,i) => ({at:i*.4,value}));
    const rig = (frame, fps) => motionForRig(whale, frame/fps, poses, 'idle', frame/fps, .7, false, true);
    for (let n=0; n<19; n++) {
      const sample = rig(n*4,24);
      assert.deepEqual(sample,rig(n*5,30));
      assert.deepEqual(sample,rig(n*10,60));
      assert.ok(Object.values(sample).every(Number.isFinite));
      assert.ok(sample.squashY > .93 && sample.squashY < 1.07);
    }
  }
});

test('Chuyển động theo nhịp nói tắt ở khoảng nghỉ, giữ nguyên khẩu hình nguồn', () => {
  const mouth = Object.freeze(['rest','mbp','a','a','a','ou','ei','small','rest']);
  assert.equal(speechAccent(mouth,15,30),0);
  assert.ok(speechAccent(mouth,3,30) > .7);
  assert.equal(speechAccent(['mbp','rest'],0,30),0);
  assert.equal(speechAccent(undefined,0,24),0);
});

test('Dáng chạy đúng thứ tự, chân tăng giảm tốc, không đổi số bước khi đổi fps', () => {
  for (const fps of [24,30,60]) {
    const run = Array.from({length:2*fps},(_,k)=>actionTravel(k,fps,2*fps,4));
    assert.equal(run[0].x,-140);
    assert.equal(run.at(-1).x,140);
    assert.ok(run.every((v,i)=>!i || v.x>=run[i-1].x));
    assert.deepEqual(run.filter((v,i)=>!i||v.index!==run[i-1].index).map(v=>v.index),[0,1,2,3,0,1,2,3,0,1]);
    assert.equal(actionTravel(5,fps,60,0).index,0);
  }
});

test('Chỉ nhún ở chỗ thật sự đổi tranh, có dáng trung gian thì thôi, xong lại đứng yên', () => {
  const beats = [{atSec:0,gesture:'reach'},{atSec:1,gesture:'receive'},{atSec:2,sprite:'b'},{atSec:3,sprite:'c',via:['m']},{atSec:4,sprite:'c'}];
  assert.deepEqual(drawingChanges(beats,'a'),[2]);
  assert.equal(swapSquash(1.5,[2]),0);
  assert.ok(swapSquash(2,[2]) > .9);
  assert.equal(swapSquash(2.5,[2]),0);
});
