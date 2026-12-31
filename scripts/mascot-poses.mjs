import fs from 'node:fs';
import path from 'node:path';
import {loadConfig} from './lib/config.mjs';
import {catalog,resolvePoses} from './lib/mascot-poses.mjs';

const {suiteRoot,workspacePaths}=loadConfig();
const args=process.argv.slice(2);
const option=name=>args.includes(name)?args[args.indexOf(name)+1]:undefined;
function main(){
  if(args.includes('--catalog')){
    console.log(JSON.stringify(catalog(),null,2));
    return;
  }
  const name=option('--project');
  if(!name||name==='.'||name==='..'||/[\\/:]/.test(name))throw Error('Cần --project <tên> hoặc --catalog.');
  const project=path.resolve(suiteRoot,workspacePaths.projects,name);
  const file=['04-build-render/props.json','01-research-style/episode.json']
    .map(p=>path.join(project,p)).find(p=>fs.existsSync(p));
  if(!file) throw Error('Thiếu props.json hoặc episode.json.');
  const input=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
  const tasks=resolvePoses(input.config??input,project,{accept:option('--accept'),checked:option('--checked')});
  console.log(JSON.stringify({missing:tasks.length,tasks},null,2));
}
try {main();} catch(error){console.error(error.message);process.exitCode=1;}
