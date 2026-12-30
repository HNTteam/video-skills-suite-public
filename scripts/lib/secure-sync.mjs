import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomUUID,createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {validateRegistry,validatePacks,inside,getHead,openSource,materialize,checkText,inspect,git} from './safe-github.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const file=name=>inside(root,name);
const json=(f,d)=>fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')):d;
const statePath=file('.sync-state.json');
const lockPath=file('upstream.lock.json');
const normalize=x=>x.replace(/\r\n/g,'\n');
function atomic(dest,data) {
  const stage=dest+'.'+randomUUID()+'.tmp';
  try {fs.writeFileSync(stage,data,{flag:'wx'});fs.renameSync(stage,dest)}
  finally {fs.rmSync(stage,{force:true})}
}
function save(dest,value) {atomic(dest,JSON.stringify(value,null,2)+'\n')}
function mapFile(item,src) {
  for(const rule of item.syncRules) {
    const prefix=rule.sourceSubdir==='.'?'':rule.sourceSubdir+'/';
    if(!src.startsWith(prefix))continue;
    let tail=src.slice(prefix.length);
    let dest=rule.destName;
    if(rule.mode==='children') {
      const [child,...parts]=tail.split('/');
      if(!parts.length)return null;
      dest=(rule.prefix||'')+child;
      tail=parts.join('/');
      if(rule.exclude?.includes(dest)||item.preserveLocal?.includes(dest))return null;
    }
    if(!dest || rule.destPath || item.exclude?.some(p=>tail===p||tail.startsWith(p+'/')))return null;
    const relative=item.targetGroup+'/'+dest+'/'+tail;
    inside(root,relative);
    return {src,relative,dest,tail};
  }
  return null;
}
export function safeChange(before,after,name) {
  const text=checkText(Buffer.from(after),name);
  const prior=new Set(normalize(before).split('\n'));
  const additions=normalize(text).split('\n').filter(line=>!prior.has(line)).join('\n');
  if(/(?:https?:|ftp:|file:|\/\/\w|<script|\b(?:npm|npx|pip|pip3|python3?|curl|wget|bash|powershell|cmd\.exe|sudo|eval|exec|ssh|base64|git clone|chmod|upload|webhook)\b|\.env\b|(?:api|access)[_ -]?(?:key|token)|\bsecret[s]?\b|<iframe|!\[[^\]]*\]\(|\]\([^)]*:\S)/i.test(additions)) throw Error('Có lệnh, liên kết hoặc nội dung cần rà tay: '+name);
}
export function publish(changes,dir) {
  const applied=[];
  try {
    for(const c of changes) {
      const dest=file(c.relative);
      if(!fs.readFileSync(dest).equals(c.previous))throw Error('Tệp đã thay đổi trên máy: '+c.relative);
      const keep=inside(dir,c.relative);
      fs.mkdirSync(path.dirname(keep),{recursive:true});
      fs.writeFileSync(keep,c.previous,{flag:'wx'});
      atomic(dest,c.next);
      applied.push(c);
    }
  } catch(e) {
    for(const c of applied.reverse())atomic(file(c.relative),c.previous);
    throw e;
  }
}
function prepare(item,old,tip,temp,content) {
  const repo=path.join(temp,'source');
  openSource(repo,item.gitUrl,tip,64);
  git(repo,'merge-base','--is-ancestor',old,tip);
  const changed=git(repo,'diff','--no-renames','--name-status','-z',old,tip).split('\0');
  const files=[];
  for(let i=0;i+1<changed.length;i+=2) {
    const mapped=mapFile(item,changed[i+1]);
    if(!mapped)continue;
    if(changed[i]!=='M'||!/(?:\.md|\.txt)$/i.test(mapped.tail)||mapped.tail.split('/').some(s=>s.startsWith('.'))) throw Error('Thêm, xóa hoặc đổi tệp ngoài tài liệu: '+mapped.src);
    files.push(mapped);
  }
  if(!files.length)return [];
  if(files.length>100)throw Error('Thay đổi quá rộng, cần rà riêng');
  const stage=path.join(temp,'stage');
  fs.mkdirSync(stage);
  const paths=files.map(f=>f.src);
  materialize(repo,tip,paths);
  for(const f of files) {
    const dest=inside(stage,f.relative);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.copyFileSync(inside(repo,f.src),dest,fs.constants.COPYFILE_EXCL);
  }
  inspect(stage);
  materialize(repo,old,paths);
  const result=[];
  for(const f of files) {
    const prev=fs.readFileSync(file(f.relative));
    const local=normalize(prev.toString('utf8'));
    const transform=s=>{
      const raw=normalize(s);
      if(f.tail!=='SKILL.md')return raw;
      if(!/^---\n[\s\S]*?\n---/m.test(raw)||!/^description:\s*\S/m.test(raw)||!/^name:\s*\S/m.test(raw))throw Error('Thiếu thông tin SKILL.md: '+f.src);
      return content||item.syncRules.some(r=>r.prefix)?raw.replace(/^name:.*$/m,'name: '+f.dest):raw;
    };
    const base=transform(fs.readFileSync(inside(repo,f.src),'utf8'));
    const next=transform(fs.readFileSync(inside(stage,f.relative),'utf8'));
    if(local===next)continue;
    if(base!==local)throw Error('Giữ chỉnh sửa trên máy: '+f.relative);
    safeChange(base,next,f.relative);
    result.push({relative:f.relative,previous:prev,next:Buffer.from(prev.includes('\r\n')?next.replace(/\n/g,'\r\n'):next)});
  }
  return result;
}

export async function sync(command,args) {
  const registry=json(file('sources.registry.json'));
  const items=registry.skillsUpstream;
  validateRegistry(items);
  const packs=json(file('pinned-skills.json'),{packs:[]}).packs;
  validatePacks(packs);
  const only=args.includes('--only')?args[args.indexOf('--only')+1]:null;
  if(args.includes('--only')&&!items.some(x=>x.id===only))throw Error('Mã nguồn không hợp lệ');
  const isAuto=command==='auto';
  const check=command==='check';
  const plan=check||args.includes('--dry-run');
  if(args.includes('--offline')||args.includes('--no-sync'))return;
  const mutex=file('.sync-running');
  if(!plan) {
    try {fs.mkdirSync(mutex)}
    catch(e) {if(e.code==='EEXIST'&&isAuto){console.log('Đang đồng bộ ở phiên khác.');return}throw e}
  }
  try {
    const state=json(statePath,{});
    const current=json(lockPath);
    const age=(Date.now()-Date.parse(state.lastCheckedAt))/60000;
    const minutes=args.includes('--cooldown-min')?Number(args[args.indexOf('--cooldown-min')+1]):60;
    if(isAuto&&!only&&!args.includes('--force')&&age>=0&&age<minutes){console.log('Đã kiểm tra gần đây, dùng bản trên máy.');return}
    const targets=items.filter(x=>!only||x.id===only);
    const heads=new Map();
    for(let i=0;i<targets.length;i+=5)await Promise.all(targets.slice(i,i+5).map(async x=>{
      if(!heads.has(x.gitUrl))heads.set(x.gitUrl,getHead(x).catch(()=>null));
      await heads.get(x.gitUrl);
    }));
    let errors=0,updates=0;
    const report=[];
    for(const item of targets) {
      const prev=current.skillsUpstream[item.id];
      const tip=await heads.get(item.gitUrl);
      const note=(status,detail='')=>{
        console.log(status.padEnd(10),item.id,tip?.slice(0,10)||'',detail);
        report.push({id:item.id,repo:item.repo,base:prev?.commit,tip,status,detail});
      };
      if(!tip){errors++;note('OFFLINE','Giữ bản đang dùng');continue}
      if(!prev||prev.repo!==item.repo||!/^[a-f0-9]{40}$/.test(prev.commit)){errors++;note('BLOCK','Thiếu mốc tin cậy');continue}
      if(tip===prev.commit){note('OK');continue}
      const fixed=item.pin||packs.find(p=>p.id===item.id)?.commit;
      const cached=state.lastReview?.find(r=>r.id===item.id&&r.tip===tip&&r.base===prev.commit);
      if((isAuto||check)&&!args.includes('--force')&&cached&&['SAME','HOLD','PIN'].includes(cached.status)){
        if(!check&&cached.status==='HOLD')errors++;
        note(cached.status,cached.detail);continue;
      }
      if(check){note(fixed?'PIN':'NEW',item.repo);continue}
      const temp=fs.mkdtempSync(path.join(os.tmpdir(),'hct-review-'));
      try {
        const changes=prepare(item,prev.commit,tip,temp,Boolean(registry.referenceUpstream));
        if(fixed){note('PIN','Đã kiểm tra, giữ phiên bản ghim '+fixed.slice(0,10));continue}
        if(!changes.length){note('SAME','Không đổi tệp skill đang dùng');continue}
        if(plan){note('READY',changes.map(c=>c.relative).join(', '));continue}
        const saved=file('_cap-nhat-sao-luu/skills-'+randomUUID());
        const next=structuredClone(current);
        Object.assign(next.skillsUpstream[item.id],{commit:tip,commitDate:git(path.join(temp,'source'),'log','-1','--format=%cI',tip).trim(),syncedAt:new Date().toISOString()});
        const lockBytes=fs.readFileSync(lockPath);
        if(hashLock(JSON.parse(lockBytes.toString().replace(/^\uFEFF/,'')))!==hashLock(current))throw Error('Tệp khóa vừa được sửa');
        publish([...changes,{relative:'upstream.lock.json',previous:lockBytes,next:Buffer.from((JSON.stringify(next,null,2)+'\n').replace(/\n/g,lockBytes.includes('\r\n')?'\r\n':'\n'))}],saved);
        current.skillsUpstream=next.skillsUpstream;
        state.files??={};
        for(const c of changes)state.files[c.relative]=createHash('sha1').update(c.next).digest('hex');
        updates++;
        note('UPDATED',changes.map(c=>c.relative).join(', '));
      } catch(e) {errors++;note('HOLD',e.message)}
      finally {fs.rmSync(temp,{recursive:true,force:true,maxRetries:4,retryDelay:250})}
    }
    if(!plan) {
      if(!only)state.lastCheckedAt=new Date().toISOString();
      state.lastReview=only?[...(state.lastReview||[]).filter(x=>x.id!==only),...report]:report;
      save(statePath,state);
      fs.appendFileSync(file('.sync-log.txt'),JSON.stringify({at:new Date().toISOString(),report})+'\n');
      if(updates&&!args.includes('--installing')) {
        const cfg=json(file('workspace.local.json'));
        if(cfg) {
          const opts=registry.referenceUpstream?['--relink']:['--skip-npm','--skip-system','--offline'];
          const r=spawnSync(process.execPath,[file('install.mjs'),'--workspace',path.resolve(root,cfg.workspaceRoot),'--platform',cfg.platforms.join(','),...opts],{cwd:root,stdio:'inherit'});
          if(r.status!==0)throw Error('Chưa nối lại được skill sau cập nhật');
        }
      }
    }
    console.log('Đã kiểm tra '+targets.length+' nhóm. Đã cập nhật '+updates+', giữ lại '+report.filter(x=>x.status==='HOLD'||x.status==='PIN').length+', ngoại tuyến '+report.filter(x=>x.status==='OFFLINE').length+'.');
    if(errors&&!isAuto)process.exitCode=1;
  } finally {if(!plan)fs.rmdirSync(mutex)}
}
function hashLock(v){return JSON.stringify(v)}

