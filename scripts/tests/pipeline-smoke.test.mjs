import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {loadConfig} from '../lib/config.mjs';

const cfg = loadConfig();
const base = path.resolve(cfg.suiteRoot, cfg.workspacePaths.projects);

function approve(id, gate, expected = 0, version) {
  const r = spawnSync(process.execPath,['scripts/pipeline.mjs','approve','--project',id,'--gate',gate,
    '--note','Duyệt trong dự án kiểm thử', ...(version ? ['--version',String(version)] : [])],
    {cwd:cfg.suiteRoot, encoding:'utf8'});
  assert.equal(r.status,expected,r.stdout + r.stderr);
}
function signInputs(dir) {
  const folder = path.join(dir,'01-research-style');
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'phieu-cong-1.md'),'Kế hoạch thử');
  fs.writeFileSync(path.join(folder,'bang-canh.md'),'Cảnh thử');
  approve(path.basename(dir),'plan');
  approve(path.basename(dir),'voice');
}

// Exercise the real Node -> FFmpeg boundary, including non-ASCII paths and an embedded quote.
test('fast-media | đường dẫn có dấu, QC và khóa master', {timeout: 180000}, (t) => {
  fs.mkdirSync(base, {recursive: true});
  const dir = fs.mkdtempSync(path.join(base, 'test bánh mì & giá '));
  const id = path.basename(dir);
  t.after(() => {
    if (path.dirname(dir) === base && id.startsWith('test bánh mì & giá ')) fs.rmSync(dir, {recursive: true, force: true});
  });
  const state = path.join(dir, 'pipeline.state.json');
  fs.writeFileSync(state, JSON.stringify({projectName: id, title: 'Bánh "nửa giá" & cà phê', track:'fast-media',
    engineDir:'tracks/04-ffmpeg-media-pipeline', stages:{}, activeSkills:[], approved:false}));
  for (const folder of ['02-assets/cards', '04-build-render', '05-client-demo']) {
    fs.mkdirSync(path.join(dir, folder), {recursive:true});
  }
  function run(stages, expected) {
    const p = spawnSync(process.execPath, ['scripts/pipeline.mjs','run','--project',id,'--stage',stages,'--offline','--no-editor'],
      {cwd:cfg.suiteRoot, encoding:'utf8', timeout:120000, env:{...process.env,PYTHONUTF8:'1'}});
    assert.equal(p.status, expected, p.stdout + p.stderr);
  }
  run('assets,render', 2);
  signInputs(dir);
  approve(id,'demo',2,1);
  run('assets,render', 0);
  for (const f of ['02-assets/cards/title-card.png','04-build-render/rendered.mp4']) assert.ok(fs.statSync(path.join(dir,f)).size > 100);
  // A silent title card is a real negative fixture. Never report success on failed QC.
  run('demo', 3);
  approve(id,'demo',2,1);
  assert.equal(JSON.parse(fs.readFileSync(state, 'utf8')).videoQc.v1,'CHƯA ĐẠT');
  for (const f of ['demo-v1.mp4','storyboard-v1.jpg','qc-v1/qc-video.json']) assert.ok(fs.statSync(path.join(dir,'05-client-demo',f)).size > 100);
  // A voice longer than the default three-second card must not be cut off.
  const audio = path.join(dir,'00-intake','voiceover');
  fs.mkdirSync(audio, {recursive:true});
  const tone = spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=440:duration=3.7',path.join(audio,'giọng thử.wav')]);
  assert.equal(tone.status, 0);
  run('render,demo', 2);
  approve(id,'voice');
  run('render,demo', 0);
  const info = spawnSync('ffprobe',['-v','error','-show_entries','stream=codec_type,pix_fmt:format=duration','-of','json',path.join(dir,'05-client-demo','demo-v2.mp4')],{encoding:'utf8'});
  const media = JSON.parse(info.stdout);
  assert.ok(media.streams.some(s => s.codec_type === 'audio'));
  assert.ok(media.streams.some(s => s.pix_fmt === 'yuv420p'));
  assert.ok(Math.abs(Number(media.format.duration) - 3.7) < .1);
  run('master', 2);
  approve(id,'demo',2,1);
  approve(id,'demo',0,2);
  fs.appendFileSync(path.join(dir,'05-client-demo/demo-v2.mp4'),'changed');
  run('master', 2);
  assert.ok(!fs.existsSync(path.join(dir,'06-master-qa/master.mp4')));
});


test('Nhận render | phân biệt chờ tệp, tệp lỗi và MP4 có tiếng', {timeout: 180000}, (t) => {
  fs.mkdirSync(base, {recursive:true});
  const dir = fs.mkdtempSync(path.join(base, 'test nhận video '));
  const id = path.basename(dir);
  t.after(() => {
    if (path.dirname(dir) === base && id.startsWith('test nhận video ')) fs.rmSync(dir, {recursive:true, force:true});
  });
  const state = path.join(dir, 'pipeline.state.json');
  fs.writeFileSync(state, JSON.stringify({projectName:id, track:'code-reel-animations', stages:{}, activeSkills:[], approved:false}));
  const build = path.join(dir,'04-build-render');
  fs.mkdirSync(build);
  const file = path.join(build,'đầu vào & hình.mp4');
  function run(expected, status, ...args) {
    const r = spawnSync(process.execPath, ['scripts/pipeline.mjs','run','--project',id,'--stage','render','--offline',...args],
      {cwd:cfg.suiteRoot, encoding:'utf8', timeout:30000});
    assert.equal(r.status, expected, r.stdout+r.stderr);
    const saved = JSON.parse(fs.readFileSync(state,'utf8'));
    assert.equal(saved.stages.render.status, status);
    return saved;
  }
  signInputs(dir);
  run(2,'PENDING');
  fs.writeFileSync(file, 'mp4?');
  run(1,'FAILED','--input-render',file);
  assert.ok(!fs.existsSync(path.join(build,'rendered.mp4')));
  const r = spawnSync('ffmpeg',['-y','-v','error','-f','lavfi','-i','color=black:s=180x320:r=30:d=1',
    '-f','lavfi','-i','sine=frequency=440:duration=1','-c:v','libx264','-c:a','aac',file]);
  assert.equal(r.status,0);
  assert.equal(run(0,'DONE','--input-render',file).audioEmbedded,true);
  const saved = fs.readFileSync(path.join(build,'rendered.mp4'));
  fs.writeFileSync(file,'partial');
  run(1,'FAILED','--input-render',file);
  assert.deepEqual(fs.readFileSync(path.join(build,'rendered.mp4')), saved);
  const qc = spawnSync(process.execPath,['scripts/pipeline.mjs','run','--project',id,'--stage','demo','--no-editor','--offline'],
    {cwd:cfg.suiteRoot, encoding:'utf8',timeout:30000,env:{...process.env,PYTHONUTF8:'1'}});
  assert.equal(qc.status,3,qc.stdout+qc.stderr);
  const report = JSON.parse(fs.readFileSync(path.join(dir,'05-client-demo/qc-v1/qc-video.json'),'utf8'));
  assert.ok(report.muc.some(m => m.ten === 'khung-den' && m.muc === 'CHƯA ĐẠT'));
});
