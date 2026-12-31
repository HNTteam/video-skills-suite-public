import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pythonBin} from '../lib/env.mjs';
import {resolvePoses,checkSpeech} from '../lib/mascot-poses.mjs';
import {bridgeAt} from '../../tracks/01-remotion-social/src/templates/cartoon-edutainment/bridge.cjs';

const fixture=()=>({
  fps:24,poseNeeds:{step:{actor:'cau',angle:'profile',description:'Bước ngắn, chân trước vừa chạm đất'}},
  scenes:[{id:'walk',durationSec:2,kind:'dialogue_two_shot',speaker:'cau',
    cauBeats:[{atSec:0},{atSec:1,via:['pose:step','pose:step'],leadSec:.25}]}]
});
function setup(t){
  const project=fs.mkdtempSync(path.join(os.tmpdir(),'poses-'));
  t.after(()=>fs.rmSync(project,{recursive:true,force:true}));
  const reference=path.join(project,'master');
  fs.writeFileSync(reference,'test master');
  return {project,reference,pub:path.join(project,'public'),cache:path.join(project,'private')};
}
test('Dáng trung gian vào đúng khung và không lặp lại sau mốc đích',()=>{
  for(const fps of [24,30,60]){
    const beats=[{atSec:.25},{atSec:1,via:['a','b','c'],leadSec:.5}];
    const seq=Array.from({length:fps+1},(_,i)=>bridgeAt(beats,i,fps));
    assert.deepEqual([...new Set(seq.filter(Boolean))],['a','b','c']);
    assert.equal(seq.at(-1),undefined);
    assert.equal(bridgeAt(beats,fps-1,fps),'c');
    assert.equal(bridgeAt(beats,0,fps),undefined);
  }
  assert.throws(()=>bridgeAt([{atSec:.03,via:['a','b']}],0,24),/Thiếu khung/);
});
test('Khóa tranh khép miệng trong lượt thoại, cho phép ở quãng nghỉ và người nghe',()=>{
  const props=fixture(),scene=props.scenes[0];
  scene.visemeFrames=Array(48).fill('rest');
  scene.visemeFrames[24]='a';
  checkSpeech(props);
  scene.visemeFrames[21]='mbp';
  assert.throws(()=>checkSpeech(props),/khung 21/);
  scene.speaker='cung';
  checkSpeech(props);
});
test('Chỉ yêu cầu tranh có sử dụng, gom lần dùng, chặn sai nhân vật và đường dẫn',t=>{
  const {project,reference,cache,pub}=setup(t),props=fixture();
  props.poseNeeds.unused={...props.poseNeeds.step};
  const [task]=resolvePoses(props,project,{reference,cache});
  assert.equal(task.id,'step');
  assert.equal(task.uses.length,2);
  assert.throws(()=>resolvePoses(props,project,{reference,cache,pub}),/Agent bổ sung/);
  props.poseNeeds.step.actor='cung';
  assert.throws(()=>resolvePoses(props,project),/nhân vật/);
  props.scenes[0].cauBeats[1].via=['pose:../../x'];
  assert.throws(()=>resolvePoses(props,project),/nhân vật/);
});
test('Kiểm duyệt đúng tệp, tái sử dụng giữa các tập, mất hiệu lực khi đổi mẫu hoặc tệp',t=>{
  const {project,reference,cache,pub}=setup(t),props=fixture();
  const plan=()=>resolvePoses(props,project,{reference,cache});
  const [task]=plan();
  const fixturePng=opaque=>execFileSync(pythonBin,['-c',
    "import sys;from PIL import Image;im=Image.new('RGBA',(160,180),(0,0,0,"+opaque+"));im.paste((50,60,70,255),(12,12,148,168));im.save(sys.argv[1],format='PNG')",task.candidate]);
  const approve=(pass=true)=>{
    const [{reviewTemplate}]=plan();
    fs.writeFileSync(task.review,JSON.stringify({...reviewTemplate,identity:true,anatomy:true,mouthClosed:pass,continuity:true}));
    return resolvePoses(props,project,{reference,cache,accept:'step',checked:reviewTemplate.sha256});
  };
  fixturePng(255);
  assert.throws(()=>approve(),/PNG/);
  fixturePng(0);
  assert.throws(()=>approve(false),/bằng mắt/);
  assert.deepEqual(approve(),[]);
  const next=structuredClone(props);
  assert.deepEqual(resolvePoses(next,path.join(project,'next'),{reference,cache,pub}),[]);
  const rel=next.scenes[0].cauBeats[1].via[0];
  assert.match(rel,/^track11\/poses\/[0-9a-f]{64}\.png$/);
  assert.ok(fs.existsSync(path.join(pub,rel)));
  assert.equal(props.scenes[0].cauBeats[1].via[0],'pose:step');
  fs.writeFileSync(reference,'changed');
  assert.equal(plan().length,1);
  fs.writeFileSync(reference,'test master');
  fs.appendFileSync(path.join(cache,path.basename(rel)),'tamper');
  assert.throws(plan,/thay đổi/);
});
