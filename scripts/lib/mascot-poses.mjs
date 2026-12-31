import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { loadConfig } from './config.mjs';
import { pythonBin } from './env.mjs';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);

const {suiteRoot,workspacePaths} = loadConfig();
const refs = path.resolve(suiteRoot,workspacePaths.briefs,'../Reference Mascot/Mascot');
const master = path.join(refs,'00_Master_Reference','DUO_Master_Reference_V3.0.png');
const library = path.join(suiteRoot,'studio-library/private/mascot-poses');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const save = (file,obj) => fs.writeFileSync(file,JSON.stringify(obj,null,2)+'\n');
const slug = /^[a-z][a-z0-9-]{1,62}$/;
const isPose = value => typeof value==='string' && value.startsWith('pose:');
const roles = ['cung','cau'];
const angles = ['front','profile','three_quarter','back'];
const checks = ['identity','anatomy','mouthClosed','continuity'];
export function catalog(cache=library) {
  const manifest = path.resolve(suiteRoot,workspacePaths.assets,'mascots/hai-nhan-vat/rig-manifest.json');
  const drawings = fs.existsSync(manifest) ? read(manifest).sheets.flatMap(s=>s.sprites.map(x=>'mascots/hai-nhan-vat/'+x.file)) : [];
  const learned = fs.existsSync(cache) ? fs.readdirSync(cache).filter(f=>/^[0-9a-f]{64}\.json$/.test(f))
    .map(f=>read(path.join(cache,f)).spec) : [];
  return {drawings,learned};
}

// Inspect bytes only. Missing alpha, opaque background, cropped edges and damaged PNGs fail closed.
function inspect(bytes) {
  if(bytes.length>24*1024*1024) throw Error('PNG quá lớn.');
  const script = `import sys,io,json
from PIL import Image
data=sys.stdin.buffer.read()
im=Image.open(io.BytesIO(data),formats=["PNG"])
w,h=im.size
if min(w,h)<96 or max(w,h)>4096 or getattr(im,'is_animated',False): raise ValueError('PNG size/animation')
im.verify()
im=Image.open(io.BytesIO(data)).convert('RGBA')
alpha=im.getchannel('A')
box=alpha.point(lambda v:255 if v>16 else 0).getbbox()
if not box or min(box[0],box[1],w-box[2],h-box[3])<1 or alpha.getextrema()!=(0,255): raise ValueError('PNG alpha/crop')
if (box[3]-box[1])<h*.65 or (box[2]-box[0])<w*.22: raise ValueError('PNG framing')
print(json.dumps([w,h]))`;
  try {return JSON.parse(execFileSync(pythonBin,['-c',script],{input:bytes,timeout:15000,stdio:['pipe','pipe','pipe']}));}
  catch(e){throw Error('Kiểm tra PNG nền trong, biên, kích thước hoặc Pillow. '+(e.stderr?.toString().trim().split('\n').at(-1)||e.message));}
}

function usages(props) {
  const result = new Map();
  function visit(parent,field,actor,scene,atSec,kind='body',neighbors={}) {
    const ref=parent[field];
    if(!isPose(ref))return;
    const id=ref.slice(5);
    const need=props.poseNeeds?.[id];
    if(!slug.test(id)||!need||!roles.includes(need.actor)||actor && actor!==need.actor ||
        !angles.includes(need.angle)||typeof need.description!=='string'||!need.description.trim())
      throw Error('Thiếu mô tả, sai nhân vật hoặc góc của '+ref+' ở '+scene.id);
    if(scene.useRig)throw Error('Dùng tranh gốc cho '+ref);
    const rows=result.get(id)??[];
    rows.push({parent,field,context:{scene:scene.id,atSec,kind,...neighbors}});
    result.set(id,rows);
  }
  for(const s of props.scenes??[]){
    for(const role of roles){
      visit(s,role+'Sprite',role,s,0);
      const beats=[...(s[role+'Beats']??[])].sort((a,b)=>a.atSec-b.atSec);
      for(const [n,b] of beats.entries()){
        const before=beats[n-1]?.sprite??beats[n-1]?.gesture??s[role+'Sprite']??'neutral';
        const after=b.sprite??b.gesture??s[role+'Sprite']??'neutral';
        if(b.gesture&&b.gesture!=='still'&&isPose(b.sprite))throw Error('Chọn một trong gesture và pose: ở '+s.id);
        visit(b,'sprite',role,s,b.atSec);
        if(b.via!==undefined && (!Array.isArray(b.via)||b.via.some(x=>typeof x!=='string'||!x.trim())||
          !Number.isFinite(b.atSec)||b.atSec<0||b.atSec>=s.durationSec||
          (b.leadSec!=null&&!(Number.isFinite(b.leadSec)&&b.leadSec>0))))throw Error('Sai via hoặc leadSec ở '+s.id);
        b.via?.forEach((_,i)=>visit(b.via,i,role,s,b.atSec,'via',{before,after,order:i+1,total:b.via.length}));
      }
    }
    if(!s.actionVideo)s.actionFrames?.forEach((_,i)=>visit(s.actionFrames,i,null,s,null,'actionFrame',{
      order:i+1,before:s.actionFrames[i-1],after:s.actionFrames[i+1]}));
  }
  return result;
}

// Called on the final phoneme timeline, including manually authored visemes.
export function checkSpeech(props){
  const fps=props.fps??30;
  for(const s of props.scenes)for(const role of roles){
    const ordered=[...(s[role+'Beats']??[])].sort((a,b)=>a.atSec-b.atSec);
    if(!ordered.some(b=>b.via?.length||b.gesture==='bend'||isPose(b.sprite))&&!isPose(s[role+'Sprite']))continue;
    // Keep the timing function inside the self-contained engine copied to each project.
    // Other tracks can run even on a minimal install without Remotion templates.
    const {bridgeAt}=require('../../tracks/01-remotion-social/src/templates/cartoon-edutainment/bridge.cjs');
    const frames=Math.max(15,Math.round(s.durationSec*fps));
    for(let f=0;f<frames;f++){
      const via=bridgeAt(ordered,f,fps);
      const active=ordered.filter(b=>Math.round(b.atSec*fps)<=f).at(-1);
      const drawing=via??(active?.gesture&&active.gesture!=='still'?null:active?.sprite??s[role+'Sprite']);
      const shape=s.visemeFrames?.[f]??'rest';
      if(s.speaker===role && shape!=='rest' && (isPose(drawing)||(!via&&active?.gesture==='bend')))
        throw Error('Dáng khép miệng trùng thoại ở '+s.id+', khung '+f+'. Dời sang khoảng nghỉ hoặc dùng dáng có neo.');
    }
  }
}

export function resolvePoses(props,project,{pub,cache=library,reference=master,accept,checked}={}){
  const dir=path.join(project,'02-assets','mascot-poses');
  const plan=path.join(dir,'requests.json');
  const used=usages(props);
  if(accept&&!used.has(accept))throw Error('Dáng không được dùng trong tập.');
  if(!used.size){if(fs.existsSync(plan))save(plan,{tasks:[]});return [];}
  fs.mkdirSync(dir,{recursive:true});
  const tasks=[];
  const base=fs.existsSync(reference)?hash(fs.readFileSync(reference)):null;
  for(const [id,rows] of used){
    const need=props.poseNeeds[id];
    const spec={actor:need.actor,angle:need.angle,description:need.description.trim()};
    const key=hash(JSON.stringify([1,base,spec]));
    const meta=path.join(cache,key+'.json');
    const candidate=path.join(dir,id+'.png');
    const review=path.join(dir,id+'.review.json');
    if(!base)throw Error('Thiếu ảnh nhận diện gốc '+reference);
    if(id===accept){
      const bytes=fs.readFileSync(candidate);
      const digest=hash(bytes), qa=read(review);
      if(checked!==digest||qa.sha256!==digest||qa.request!==key||checks.some(k=>qa[k]!==true))
        throw Error('Thiếu kiểm tra bằng mắt hoặc ảnh đã thay đổi. Xem lại '+candidate);
      const size=inspect(bytes);
      fs.mkdirSync(cache,{recursive:true});
      const png=path.join(cache,digest+'.png');
      if(!fs.existsSync(png))fs.writeFileSync(png,bytes,{flag:'wx'});
      if(hash(fs.readFileSync(png))!==digest)throw Error('Ảnh kho bị thay đổi.');
      save(meta,{spec,base,digest,size,qa,acceptedAt:new Date().toISOString()});
    }
    if(!fs.existsSync(meta)){
      const sha256=fs.existsSync(candidate)?hash(fs.readFileSync(candidate)):null;
      const task={id,spec,reference,candidate,review,uses:rows.map(r=>r.context),
        prompt:'Vẽ duy nhất một dáng toàn thân '+spec.actor+' góc '+spec.angle+' theo ảnh gốc và hai dáng kề. '+spec.description+
        '. Giữ tỷ lệ, màu, trang phục, phụ kiện, nét viền và đế giày. Khép miệng đúng mẫu. Na giữ liền ranh giới xanh trắng. Nền trong, chừa viền, không chữ.',
        reviewTemplate:{request:key,sha256,identity:false,anatomy:false,mouthClosed:false,continuity:false}};
      tasks.push(task);
      continue;
    }
    const item=read(meta), {digest,qa}=item;
    if(!/^[a-f0-9]{64}$/.test(digest)||qa?.request!==key||qa.sha256!==digest||checks.some(k=>qa[k]!==true))
      throw Error('Sai hồ sơ hình đã duyệt '+id);
    const bytes=fs.readFileSync(path.join(cache,digest+'.png'));
    if(hash(bytes)!==digest)throw Error('Ảnh trong kho bị thay đổi '+id);
    if(pub){
      const rel='track11/poses/'+digest+'.png';
      fs.mkdirSync(path.join(pub,'track11/poses'),{recursive:true});
      fs.writeFileSync(path.join(pub,rel),bytes);
      for(const row of rows)row.parent[row.field]=rel;
    }
  }
  save(plan,{tasks});
  if(tasks.length&&pub)throw Error('Agent bổ sung '+tasks.map(t=>t.id).join(', ')+' theo '+plan+' rồi chạy lại.');
  return tasks;
}
