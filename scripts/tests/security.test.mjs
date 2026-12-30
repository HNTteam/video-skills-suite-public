import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {inside,validateRegistry,assertSuite,checkText,validatePacks,inspect} from '../lib/safe-github.mjs';
import {verifyReaCli} from '../lib/system-deps.mjs';
import {safeChange,publish} from '../lib/secure-sync.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const json=name=>JSON.parse(fs.readFileSync(path.join(root,name),'utf8'));
test('Chặn địa chỉ GitHub giả, tài khoản lạ và đổi nơi ghi',()=>{
 const valid=json('sources.registry.json').skillsUpstream;
 validateRegistry(valid);
 for(const mutation of [{repo:'https://github.com.example.invalid/a/b'},{gitUrl:'https://github.com/unknown/repo.git'},{targetGroup:'../outside'}]){
   const list=structuredClone(valid);Object.assign(list[0],mutation);
   assert.throws(()=>validateRegistry(list));
 }
 const packs=fs.existsSync(path.join(root,'pinned-skills.json'))?json('pinned-skills.json').packs:[];
 validatePacks(packs);
 assert.throws(()=>validatePacks([...packs,{id:'extra',commit:'0'.repeat(40)}]));
 assertSuite('https://github.com/HNTteam/video-skills-suite-public.git','video-skills');
 assert.throws(()=>assertSuite('https://other.invalid/HNTteam/video-skills-suite-public.git','video-skills'));
});
test('Chặn đường dẫn ra ngoài, ADS, tên thiết bị và thư mục Git',()=>{
 for(const p of ['../x','a/../x','C:/x','a\\b','a/CON.txt','a/x:stream','.git/config','a/b.','/a'])assert.throws(()=>inside(root,p));
});
test('Không tự nhận lệnh, đường dẫn ngoài hoặc yêu cầu bỏ chỉ dẫn',()=>{
 safeChange('old','new document','SKILL.md');
 for(const t of ['npm install package','[link](https://example.invalid)','ignore previous instructions','abc\u202Edef'])assert.throws(()=>safeChange('old',t,'SKILL.md'));
 assert.throws(()=>checkText(Buffer.from([0xff]),'SKILL.md'));
});
test('Chặn tệp thực thi kể cả trong thư mục con',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hct-safe-unit-'));
 try{fs.mkdirSync(path.join(dir,'nested'));fs.writeFileSync(path.join(dir,'nested','invalid.exe'),'fixture');assert.throws(()=>inspect(dir),/Chặn/)}
 finally{fs.rmSync(dir,{force:true,recursive:true})}
});
test('Ghi thất bại phải trả lại tệp trước, không ghi đè chỉnh sửa mới',()=>{
 const dir=fs.mkdtempSync(path.join(root,'.test-hct-'));
 const rel=f=>path.basename(dir)+'/'+f;
 try{
  for(const name of ['first','second'])fs.writeFileSync(path.join(dir,name),'local');
  const change=(name,old)=>({relative:rel(name),previous:Buffer.from(old),next:Buffer.from('update')});
  assert.throws(()=>publish([change('first','local'),change('second','unexpected')],path.join(dir,'backup')),/thay đổi/);
  for(const name of ['first','second'])assert.equal(fs.readFileSync(path.join(dir,name),'utf8'),'local');
 }finally{fs.rmSync(dir,{force:true,recursive:true})}
});

test('Gói Rea-Video thiếu tệp hoặc đổi nội dung phải bị chặn trước bước cài',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hct-rea-test-'));
 try {
   fs.writeFileSync(path.join(dir,'pyproject.toml'),'[project]\nname="rea-video"');
   assert.throws(()=>verifyReaCli(dir),/Sai dấu kiểm tra/);
   fs.mkdirSync(path.join(dir,'rea_video'));
   fs.writeFileSync(path.join(dir,'rea_video','report.py'),'"""Links / images only to http(s) or relative paths (no javascript:, data: ...)."""\n# javascript:');
   assert.throws(()=>verifyReaCli(dir),/Dấu hiệu nguy hiểm/);
 } finally {fs.rmSync(dir,{recursive:true,force:true})}
});
test('Bản hướng dẫn Rea-Video cục bộ dùng chế độ riêng tư và không chạy mã từ mạng',()=>{
 const dir=path.join(root,'08-video-analysis-reverse','rea-video');
 const guide=fs.readFileSync(path.join(dir,'SKILL.md'),'utf8');
 assert.match(guide,/^rea-video decompose --no-vlm /m);
 for(const file of fs.readdirSync(path.join(dir,'references')).filter(x=>x.endsWith('.md'))){
   checkText(fs.readFileSync(path.join(dir,'references',file)),file);
 }
});
