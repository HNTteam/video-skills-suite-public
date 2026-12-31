import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {suiteRoot, pythonBin} from '../lib/env.mjs';
import * as review from '../lib/review-gates.mjs';
import {installCommand} from '../lib/claude-command.mjs';

function temp(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'edit duyệt '));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  return root;
}
const save = (p,obj) => fs.writeFileSync(p, JSON.stringify(obj));
const load = p => JSON.parse(fs.readFileSync(p,'utf8'));
function setup(t,track='code-reel-animations') {
  const cwd = temp(t);
  const dir = path.join(cwd,'projects','test');
  const file = name => path.join(dir,name);
  for (const sub of ['00-intake/script','01-research-style','03-audio-voice','04-build-render','05-client-demo','06-master-qa','07-delivery']) {
    fs.mkdirSync(file(sub),{recursive:true});
  }
  for (const f of ['pipeline.config.json','scripts/lib','scripts/pipeline.mjs','scripts/lipsync-vi.mjs',
    'scripts/video-qc.py','scripts/scene-bounds.mjs','tracks/04-ffmpeg-media-pipeline/scripts/mix-and-export.mjs']) {
    fs.cpSync(path.join(suiteRoot,f),path.join(cwd,f),{recursive:true});
  }
  save(path.join(cwd,'workspace.local.json'),{workspaceRoot:'.',workspacePaths:{projects:'projects',delivery:'out'},pythonBin});
  save(file('pipeline.state.json'),{projectName:'test',track,approved:false,stages:{},activeSkills:[]});
  const run = (expected,cmd,...args) => {
    const r = spawnSync(process.execPath,['scripts/pipeline.mjs',cmd,'--project','test','--offline','--no-editor',...args],
      {cwd,encoding:'utf8',env:{...process.env,PYTHONUTF8:'1'},timeout:90000});
    assert.equal(r.status,expected,r.stdout+r.stderr);
    return load(file('pipeline.state.json'));
  };
  const approve = (code,gate,...args) => run(code,'approve','--gate',gate,'--note','Đồng ý bản thử',...args);
  return {cwd,dir,file,run,approve};
}

test('Cổng 1 → 2 → demo → master → bàn giao trên bản sao tạm', {timeout:180000}, t => {
  const {cwd,dir,file,run,approve} = setup(t);
  approve(2,'plan');
  fs.writeFileSync(file('01-research-style/phieu-cong-1.md'),'Kế hoạch');
  fs.writeFileSync(file('01-research-style/bang-canh.md'),'Hình thử, tín hiệu kiểm âm');
  approve(2,'voice');
  run(2,'align');
  approve(0,'plan');
  run(2,'run','--stage','render','--force');
  approve(0,'voice');
  approve(2,'demo','--version','1');
  run(2,'run','--stage','master','--force');
  const input = file('source.mp4');
  const ff = spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=s=180x320:r=25:d=3',
    '-f','lavfi','-i','sine=frequency=440:duration=3','-c:v','libx264','-c:a','aac',input]);
  assert.equal(ff.status,0,ff.stderr.toString());
  run(0,'run','--stage','render,demo','--input-render',input,'--no-qc');
  approve(2,'demo','--version','1');
  run(0,'demo');
  approve(2,'demo','--version','1');
  approve(2,'demo');
  const waiting = load(file('pipeline.state.json'));
  const failed = structuredClone(waiting);
  failed.videoQc.v2 = 'CHƯA ĐẠT';
  assert.throws(() => review.requireDemo(dir,failed,2),/QC/);
  const state = approve(0,'demo','--version','2');
  assert.equal(state.gates.demo.version,2);
  for (const [f,gate] of [['01-research-style/phieu-cong-1.md','plan'],['01-research-style/bang-canh.md','voice'],
    ['04-build-render/rendered.mp4','demo'],['05-client-demo/demo-v2.mp4','demo'],['05-client-demo/qc-v2/qc-video.json','demo']]) {
    const copy = structuredClone(state);
    const original = fs.readFileSync(file(f));
    fs.appendFileSync(file(f),'x');
    review.refresh(dir,copy);
    assert.equal(copy.approved,false);
    assert.equal(copy.gates[gate],undefined);
    fs.writeFileSync(file(f),original);
  }
  const edited = structuredClone(waiting);
  fs.mkdirSync(file('editor'));
  const editQc = file('05-client-demo/qc-edit-v2-r3');
  fs.mkdirSync(editQc);
  save(path.join(editQc,'qc-video.json'),{ketLuan:'ĐẠT'});
  save(file('editor/timeline.json'),{revision:3});
  edited.editorTimeline = {useEdited:true,revision:3,preparedForDemo:2,file:'source.mp4'};
  review.approveDemo(dir,edited,'editor','Thử kiểm tra phiên bản');
  edited.stages.demo.status = 'APPROVED';
  assert.equal(review.refresh(dir,edited),undefined);
  save(file('editor/timeline.json'),{revision:4});
  review.refresh(dir,edited);
  assert.equal(edited.approved,false);
  run(2,'run','--stage','deliver','--force');
  const result = run(0,'run','--stage','all');
  assert.equal(result.stages.deliver.status,'DONE');
  assert.equal(result.demoVersion,2);
  assert.equal(load(file('06-master-qa/qc-report.json')).passed,true);
  assert.equal(review.fileHash(file('06-master-qa/master.mp4')),review.fileHash(path.join(cwd,'out/test.mp4')));
  fs.appendFileSync(file('06-master-qa/master.mp4'),'x');
  run(2,'run','--stage','deliver');
});

test('Lời Content không bị ghi đè khi khớp giọng hoặc sửa bảng cảnh', t => {
  const {file,run,approve} = setup(t,'editorial-mascot');
  const src = 'Bản gốc đã duyệt';
  const ref = file('01-research-style/voice-script.txt');
  const episode = file('01-research-style/episode.json');
  fs.writeFileSync(file('01-research-style/phieu-cong-1.md'),'Kế hoạch');
  fs.writeFileSync(file('01-research-style/bang-canh.md'),'Cảnh 1');
  fs.writeFileSync(file('00-intake/script/A-voiceover.txt'),src);
  save(file('00-intake/script/A-video-edit-brief.json'),{project:'A',status:'APPROVED_SCRIPT_ONLY',segments:[{text:src}]});
  approve(0,'plan');
  save(episode,{scenes:[{id:'hook',voiceText:'Bản đọc sai'}]});
  run(1,'align');
  approve(2,'voice');
  assert.equal(fs.readFileSync(ref,'utf8'),src);
  assert.ok(!fs.existsSync(file('04-build-render/props.json')));
  save(episode,{scenes:[{id:'hook',voiceText:src}]});
  run(0,'align');
  assert.equal(fs.readFileSync(ref,'utf8'),src);
  fs.writeFileSync(file('00-intake/script/A-voiceover.txt'),'Đã đổi');
  run(2,'align');
  approve(2,'plan');
});

test('Lệnh Claude theo thư mục cài, không ghi đè bản sửa',t => {
  const cwd = temp(t);
  const suite = path.join(cwd,'Bộ dựng');
  fs.cpSync(path.join(suiteRoot,'scripts/claude'),path.join(suite,'scripts/claude'),{recursive:true});
  const f = path.join(cwd,'.claude/commands/edit.md');
  installCommand(cwd,suite,'edit');
  assert.match(fs.readFileSync(f,'utf8'),/--prefix "Bộ dựng"/);
  const moved = path.join(cwd,'Dựng mới');
  fs.renameSync(suite,moved);
  installCommand(cwd,moved,'edit');
  assert.match(fs.readFileSync(f,'utf8'),/--prefix "Dựng mới"/);
  fs.appendFileSync(f,'tuỳ chỉnh');
  installCommand(cwd,moved,'edit');
  assert.match(fs.readFileSync(f,'utf8'),/tuỳ chỉnh$/);
});

test('Mọi hướng dùng đường dẫn đầy đủ, tìm ngoại tuyến trả về hướng tương ứng', t => {
  const cfg = load(path.join(suiteRoot,'pipeline.config.json'));
  const cases = new Map();
  const privateNames = fs.existsSync(path.join(suiteRoot,'public-export.json'))
      ? load(path.join(suiteRoot,'public-export.json')).dropSkills : [];
  for (const [track,v] of Object.entries(cfg.tracks)) for (const ref of v.skills) {
    assert.match(ref,/^[^/]+\/[^/]+$/);
    if (['remotion-motion-recipes','motion-styles-20',...privateNames].includes(path.basename(ref))) {
      if (!cases.has(ref)) cases.set(ref,[]);
      cases.get(ref).push(track);
    }
  }
  const cwd = temp(t);
  for (const f of ['pipeline.config.json','scripts/skill-hunter.mjs','scripts/lib']) {
    fs.cpSync(path.join(suiteRoot,f),path.join(cwd,f),{recursive:true});
  }
  for (const ref of cases.keys()) {
    fs.cpSync(path.join(suiteRoot,ref,'SKILL.md'),path.join(cwd,ref,'SKILL.md'));
  }
  assert.ok(cases.size >= 2);
  for (const [ref,tracks] of cases) {
    const r = spawnSync(process.execPath,['scripts/skill-hunter.mjs','hunt','--offline','--style',path.basename(ref)],{cwd,encoding:'utf8'});
    assert.equal(r.status,0,r.stderr);
    const result = JSON.parse(r.stdout.trim().split('\n').at(-1));
    assert.equal(result.skill,ref);
    assert.deepEqual(result.tracks.sort(),tracks.sort());
    assert.ok(tracks.includes(result.track));
  }
});
