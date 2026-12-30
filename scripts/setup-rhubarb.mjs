#!/usr/bin/env node
// Verified release only. Nothing from the archive is executed by this installer.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {scanFolder,inside} from './lib/safe-github.mjs';

const version='1.14.0';
const builds={
  win32:['Windows',87374842,'62fa416a8d5e382a3828ee4bef358ce520d0b4cabdeaea75a7ac266d098d1fe3'],
  linux:['Linux',87225003,'a9a9074862cff47b2d59b8bf399a678a3b0b74f9452ad6ad94cb292913dd8667'],
  darwin:['macOS',86870942,'f991deacac6c973a14a4431a16a58b842f436531e120cfaea142c87c0d3ab4c5'],
};
function unpack(zip,out) {
  const win=process.platform==='win32';
  fs.mkdirSync(out);
  const run=win?path.join(process.env.SystemRoot,'System32','tar.exe'):'unzip';
  const args=win?['-xf',zip,'-C',out]:['-q',zip,'-d',out];
  const r=spawnSync(run,args,{windowsHide:true,timeout:150000,encoding:'utf8',env:{...process.env,HCT_ARCHIVE:zip,HCT_EXTRACT:out}});
  if(r.status!==0)throw Error('Không giải nén được Rhubarb: '+(r.stderr||r.error));
}
async function download(name,size) {
  let url='https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v'+version+'/'+name;
  const signal=AbortSignal.timeout(600000);
  const headers={'User-Agent':'video-skills-suite'};
  let response=await fetch(url,{redirect:'manual',signal,headers});
  if([301,302,307,308].includes(response.status)){
    const target=new URL(response.headers.get('location'));
    if(target.protocol!=='https:'||target.username||target.password||!['release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(target.host))throw Error('Chuyển hướng ngoài GitHub');
    response=await fetch(target,{redirect:'error',signal,headers});
  }
  if(!response.ok)throw Error('GitHub HTTP '+response.status);
  const chunks=[];
  let total=0;
  for await(const chunk of response.body){
    total+=chunk.length;
    if(total>size)throw Error('Sai kích thước tải');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function main(){
  const [platform,size,digest]=builds[process.platform]||[];
  if(!platform)throw Error('Hệ điều hành không được hỗ trợ');
  const label='Rhubarb-Lip-Sync-'+version+'-'+platform;
  const exe=process.platform==='win32'?'rhubarb.exe':'rhubarb';
  const parent=fileURLToPath(new URL('../../',import.meta.url));
  const dir=inside(parent,'.tools/rhubarb');
  const installed=inside(dir,label+'/'+exe);
  if(fs.existsSync(installed)){
    if(process.platform==='win32' && createHash('sha256').update(fs.readFileSync(installed)).digest('hex')!=='9e289c6b5939ef6b306a61e8105ec721fd8d52b3ce950d08891ea3cc7df5718d')throw Error('Rhubarb hiện có khác tệp thực thi đã kiểm tra');
    console.log('Đã có Rhubarb '+version);
    return;
  }
  if(fs.existsSync(path.join(dir,label)))throw Error('Có sẵn thư mục chưa đủ tệp, giữ nguyên để kiểm tra.');
  const data=await download(label+'.zip',size);
  if(data.length!==size||createHash('sha256').update(data).digest('hex')!==digest)throw Error('Sai mã kiểm tra Rhubarb');
  fs.mkdirSync(dir,{recursive:true});
  const temp=fs.mkdtempSync(path.join(dir,'.download-'));
  try{
    const zip=path.join(temp,'download.zip');
    const output=path.join(temp,'extracted');
    fs.writeFileSync(zip,data,{flag:'wx'});
    unpack(zip,output);
    if(!fs.statSync(inside(output,label+'/'+exe)).isFile())throw Error('Thiếu tệp Rhubarb');
    scanFolder(output);
    fs.renameSync(path.join(output,label),path.join(dir,label));
    console.log('Đã cài Rhubarb '+version);
  }finally{fs.rmSync(temp,{recursive:true,force:true,maxRetries:3})}
}
main().catch(e=>{console.error('DỪNG: '+e.message);process.exitCode=1});

