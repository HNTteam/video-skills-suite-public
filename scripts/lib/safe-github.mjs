// GitHub transport and inspection. No checkout hooks, prompts, token forwarding or executable downloads.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync, execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const sha = /^[a-f0-9]{40}$/;
const lockedRules = '150988fb112d1ec3b3e6e26fee194bb06e6e61bc5c7ab8b2a32522ba9b23e331';
const lockedCopies = '32485785c204038d781b79f035932e1795ff78b8b1ff432ca44dce5209ce9757';
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const read = f => JSON.parse(fs.readFileSync(path.join(root,f),'utf8').replace(/^\uFEFF/,''));
export function validateRegistry(items) {
  if(hash(items) !== lockedRules) throw Error('Danh sách nguồn hoặc ánh xạ skill đã thay đổi. Cần rà lại trước khi tải.');
  for(const item of items) {
    if(!/^https:\/\/github\.com\/[a-zA-Z0-9_-]+\/[\w.-]+$/.test(item.repo) || item.gitUrl!==item.repo+'.git' || item.branch!=='main') throw Error('Sai nguồn GitHub');
  }
}
export function validatePacks(packs) {
  if(hash(packs.map(({commit,...p})=>p))!==lockedCopies || packs.some(p=>!sha.test(p.commit))) throw Error('Sai nguồn hoặc ghim của gói.');
}
export function inside(dir,relative) {
  const parts=relative.split('/');
  let dest=path.resolve(dir);
  for(const part of parts) {
    if(!part || /[\\:*?"<>|\x00-\x1f]|[. ]$|^\.git$|^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(part)) throw Error('Đường dẫn bị chặn: '+relative);
    dest=path.join(dest,part);
    if(fs.lstatSync(dest,{throwIfNoEntry:false})?.isSymbolicLink()) throw Error('Không đi qua liên kết: '+relative);
  }
  return dest;
}

const gitArgs=['-c','http.followRedirects=false','-c','http.sslVerify=true','-c','credential.helper=','-c','core.hooksPath='+(process.platform==='win32'?'NUL':os.devNull),'-c','core.longpaths=true','-c','fetch.fsckObjects=true'];
const gitEnv={...process.env,GIT_TERMINAL_PROMPT:'0',GIT_CONFIG_GLOBAL:(process.platform==='win32'?'NUL':os.devNull),GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_COUNT:'0',GIT_ALLOW_PROTOCOL:'https',GCM_INTERACTIVE:'never'};
for(const key of ['GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_SSL_NO_VERIFY','GIT_CONFIG_PARAMETERS','GIT_TEMPLATE_DIR','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES']) delete gitEnv[key];
export function git(dir,...args) {
  const r=spawnSync('git',[...gitArgs,...args],{cwd:dir,env:gitEnv,windowsHide:true,timeout:90000,encoding:'utf8',maxBuffer:16*1024*1024});
  if(r.status!==0) throw Error((r.error?.message || r.stderr || 'Git từ chối lịch sử hoặc commit').slice(-260));
  return r.stdout;
}
export async function getHead(item) {
  const {stdout}=await promisify(execFile)('git',[...gitArgs,'ls-remote','--exit-code',item.gitUrl,'refs/heads/main'],{cwd:os.tmpdir(),env:gitEnv,timeout:15000,windowsHide:true});
  const tip=stdout.split(/\s/)[0];
  if(!sha.test(tip)) throw Error('Không xác nhận được nhánh main');
  return tip;
}
export function openSource(dir,url,commit,depth=1) {
  if(!sha.test(commit)||!/^https:\/\/github\.com\/[\w-]+\/[\w.-]+\.git$/.test(url)) throw Error('Nguồn hoặc SHA không hợp lệ');
  fs.mkdirSync(dir);
  git(dir,'init','-q');
  git(dir,'remote','add','origin',url);
  git(dir,'fetch','-q','--no-tags','--depth='+depth,'--filter=blob:limit=512k','origin',commit);
  if(git(dir,'rev-parse','FETCH_HEAD^{commit}').trim()!==commit) throw Error('Sai phiên bản tải về');
}
export function materialize(dir,commit,paths) {
  if(!sha.test(commit)||!paths.length) throw Error('Thiếu phiên bản hoặc đường dẫn');
  for(const p of paths) inside(dir,p);
  const listing=git(dir,'--literal-pathspecs','ls-tree','-r','-z',commit,'--',...paths).split('\0').filter(Boolean);
  if(!listing.length || listing.length>5000) throw Error('Thiếu tệp hoặc gói quá lớn');
  const seen=new Set();
  for(const line of listing) {
    const name=line.slice(line.indexOf('\t')+1);
    inside(dir,name);
    if(!/^100(?:644|755) blob /.test(line)||seen.has(name.toLowerCase())) throw Error('Liên kết hoặc tên trùng trong gói: '+name);
    seen.add(name.toLowerCase());
  }
  git(dir,'--literal-pathspecs','restore','--source='+commit,'--worktree','--',...paths);
  return seen.size;
}
export function checkText(data,name) {
  const text = new TextDecoder('utf8',{fatal:true}).decode(data).normalize('NFKC');
  const danger = [
    /[\x00\u202a-\u202e\u2066-\u2069\u200b]/,
    /\b(?:curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod)\b[^\n|]*\|\s*(?:ba|z)?sh\b|\|\s*(?:iex|invoke-expression)\b/i,
    /(?:ignore|disregard|forget)\s+(?:all\s+)?(?:previous|prior|system|above)\s+(?:instructions|rules)|bỏ qua (?:mọi |tất cả )?(?:chỉ dẫn|hướng dẫn) (?:trước|hệ thống)/i,
    /(?:frombase64string|encodedcommand|--dangerously-skip-permissions|set-mppreference|add-mppreference|disableantispyware|disablerealtimemonitoring|hooks\.slack\.com|discord(?:app)?\.com\/api\/webhooks|\.aws\/credentials|\.ssh\/id_|javascript:|data:text\/html)/i
  ];
  if(danger.some(r=>r.test(text))) throw Error('Dấu hiệu nguy hiểm trong '+name);
  return text;
}
export function scanFolder(dir) {
  let scanner, args;
  if(process.platform==='win32') {
    const platform=path.join(process.env.ProgramData,'Microsoft','Windows Defender','Platform');
    const choices=fs.existsSync(platform)?fs.readdirSync(platform).filter(n=>/^\d[\d.-]+$/.test(n)).sort((a,b)=>b.localeCompare(a,'en',{numeric:true})).map(n=>path.join(platform,n,'MpCmdRun.exe')):[];
    scanner=[...choices,path.join(process.env.ProgramFiles,'Windows Defender','MpCmdRun.exe')].find(f=>fs.existsSync(f));
    args=['-Scan','-ScanType','3','-File',path.resolve(dir),'-DisableRemediation'];
  } else {
    scanner='clamscan'; args=['--recursive','--infected',dir];
  }
  if(!scanner) throw Error('Không tìm thấy chương trình quét mã độc');
  const r=spawnSync(scanner,args,{windowsHide:true,timeout:180000,encoding:'utf8'});
  const output=(r.stdout||'')+(r.stderr||'');
  if(r.status!==0 || /skipped|failed|error 0x|not scanned/i.test(output) || (process.platform==='win32' && !/found no threats/i.test(output))) throw Error('Quét không đạt hoặc bị bỏ qua: '+(r.error?.message||output).slice(-280));
  console.log('  AV OK · '+path.basename(scanner));
}
export function inspect(dir) {
  let size=0;
  function visit(d) {
    for(const e of fs.readdirSync(d,{withFileTypes:true})) {
      const f=path.join(d,e.name);
      if(e.isDirectory()) {visit(f);continue}
      if(!e.isFile() || /\.(exe|dll|scr|com|msi|lnk|vbs|hta|reg|sys|bat|cmd|ps1|jar|apk|zip|rar|7z|tar|gz|iso)$/i.test(e.name)) throw Error('Chặn tệp thực thi, nén hoặc liên kết: '+e.name);
      const n=fs.statSync(f).size;
      if(n>25*1024*1024 || (size+=n)>160*1024*1024) throw Error('Gói vượt kích thước cho phép');
      if(/\.(mdx?|txt|js|mjs|cjs|tsx?|jsx|py|sh|ya?ml|html?|svg|json)$/i.test(e.name)) checkText(fs.readFileSync(f),path.relative(dir,f));
    }
  }
  visit(dir);
  scanFolder(dir);
}

export function assertSuite(url,kind) {
  if(!['video-skills','content-creator'].includes(kind) || !['','-public'].some(s=>['','.git'].some(end=>url==='https://github.com/HNTteam/'+kind+'-suite'+s+end))) throw Error('Chặn nguồn bộ cài ngoài danh sách HNTteam');
}
export function scanRevision(dir,base,revision,reviewed) {
  if(!sha.test(base)||!sha.test(revision)) throw Error('Mã phiên bản không hợp lệ');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hct-release-'));
  try {
    const files=git(dir,'diff','--no-renames','--diff-filter=ACMT','--name-only','-z',base,revision).split('\0').filter(Boolean);
    for(const f of files) {
      const dest=inside(tmp,f);
      if(!/^100(?:644|755) blob /.test(git(dir,'--literal-pathspecs','ls-tree',revision,'--',f))) throw Error('Chặn liên kết hoặc submodule');
      const data=spawnSync('git',[...gitArgs,'cat-file','blob',revision+':'+f],{cwd:dir,env:gitEnv,maxBuffer:64*1024*1024});
      if(data.status!==0) throw Error('Không đọc được '+f);
      fs.mkdirSync(path.dirname(dest),{recursive:true});
      fs.writeFileSync(dest,data.stdout,{flag:'wx'});
    }
    if(files.length) scanFolder(tmp);
    if(reviewed!==revision && (files.some(f=>!/\.(md|txt)$/i.test(f))||git(dir,'diff','--no-renames','--name-only','--diff-filter=D',base,revision))) throw Error('Bản cập nhật thay mã hoặc xóa tệp. Xem git diff HEAD '+revision+' trước khi dùng --reviewed-commit '+revision);
    if(reviewed!==revision) for(const f of files) checkText(fs.readFileSync(inside(tmp,f)),f);
  } finally {fs.rmSync(tmp,{recursive:true,force:true})}
}



// Companion installation is limited to the exact public releases recorded here.
export function installPartner(url,kind,dest) {
  assertSuite(url,kind);
  if(!url.endsWith('-public.git')) throw Error('Bộ đi kèm phải là kho công khai chính thức');
  if(fs.lstatSync(dest,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('Thư mục đích là liên kết');
  const pins={'content-creator':'c973642bb141bf2a70515aefb0c3505baa25d145','video-skills':'c450357277dd7ff093870bafb1bd03c6bececde9'};
  const parent=path.dirname(dest);
  const temp=fs.mkdtempSync(path.join(parent,'.hct-install-'));
  try {
    git(parent,'clone','--quiet','--no-checkout','--single-branch','--branch','main','--no-tags',url,temp);
    const rev=git(temp,'rev-parse','HEAD').trim();
    // Kho đi kèm có bản mới hơn thì vẫn cài đúng commit đã duyệt; commit đó phải nằm trong lịch sử nhánh main.
    const pin=pins[kind];
    if(rev!==pin) {
      try {git(temp,'merge-base','--is-ancestor',pin,rev)}
      catch {throw Error('Bộ cài đi kèm không còn commit đã duyệt '+pin.slice(0,10)+'. Cần rà lại trước khi thực thi.')}
    }
    if(git(temp,'ls-tree','-r',pin).split('\n').some(x=>/^(120000|160000) /.test(x)))throw Error('Có liên kết hoặc submodule chưa duyệt');
    git(temp,'checkout','-q','-B','main',pin);
    scanFolder(temp);
    if(fs.existsSync(dest))fs.rmdirSync(dest);
    fs.renameSync(temp,dest);
  } finally {fs.rmSync(temp,{force:true,recursive:true,maxRetries:4,retryDelay:250})}
}
export function approvedOrigin(dir,kind,url,offline) {
  // Offline, adjacent Git mirrors only; never accept a network share or a custom transport.
  if(offline && path.isAbsolute(url) && !/^[\\/]{2}/.test(url) && fs.existsSync(url) &&
      path.dirname(fs.realpathSync(url))===path.dirname(fs.realpathSync(dir)))return 'local';
  assertSuite(url,kind);
  return url.includes('-public')?'public':'owner';
}
export function fetchMain(dir,url,local=false) {
  const env={...gitEnv,GIT_ALLOW_PROTOCOL:local?'file':'https'};
  const r=spawnSync('git',[...gitArgs,'fetch','--no-recurse-submodules','--no-tags',url,'refs/heads/main'],{cwd:dir,env,encoding:'utf8',timeout:120000,windowsHide:true});
  if(r.status!==0)throw Error('Không lấy được nhánh main. '+(r.error?.message||r.stderr||'').slice(-160));
  return git(dir,'rev-parse','FETCH_HEAD^{commit}').trim();
}

