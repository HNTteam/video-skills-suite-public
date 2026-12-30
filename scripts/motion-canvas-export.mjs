import {chromium} from '../kit/node_modules/playwright/index.mjs';
import {spawn} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {once} from 'node:events';
const root=fileURLToPath(new URL('..',import.meta.url));
const engine=path.resolve(process.argv[2]), output=path.resolve(process.argv[3]);
const {createServer}=await import(pathToFileURL(path.join(engine,'node_modules/vite/dist/node/index.js')));
process.chdir(engine);
const server=await createServer({root:engine,logLevel:'error',server:{host:'127.0.0.1',port:0,open:false},plugins:[{
  name:'export-local',
  // Headless renders need production bootstrap, without the optional editor UI.
  transform(code,id){if(id.endsWith('/src/project.ts?project'))return code.replace(/\beditorBootstrap\b/g,'bootstrap')},
  configureServer(vite){
    vite.middlewares.use('/export.html',(_,res)=>{res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><body></body></html>')});
  },
  resolveId(id){if(id==='/mc-export.js')return path.join(engine,'src','mc-export.js')},
  load(id){if(id.endsWith('/src/mc-export.js')||id.endsWith('\\src\\mc-export.js'))return `
    import project from "./project.ts?project";
    import {Renderer} from "@motion-canvas/core";
    export async function run(){
      project.logger.onLogged.subscribe(e=>{if(e.level==='error')console.error(e.message)});
      const opts=project.meta.getFullRenderingSettings();
      const renderer=new Renderer(project);
      let result;
      renderer.onFinished.subscribe(r=>result=r);
      project.meta.rendering.exporter.exporters.push({id:"local-png",create:()=>({
        async handleFrame(canvas){await window.sendFrame(canvas.toDataURL('image/png').split(',')[1])}
      })});
      await renderer.render({...opts,name:'project',fps:30,exporter:{name:'local-png',options:{}}});
      if(result!==0)throw Error("Motion Canvas render failed: "+result);
    }`;}
}]});
let browser, encoder;
try {
  await server.listen();
  const bin = path.join(root, 'tracks/01-remotion-social/node_modules/.remotion');
  const rel = fs.existsSync(bin) && fs.readdirSync(bin, {recursive:true}).find(x =>
    /chrome-headless-shell(\.exe)?$/.test(x) && fs.statSync(path.join(bin, x)).isFile());
  const custom = process.env.REMOTION_BROWSER_EXECUTABLE;
  const executablePath = custom && fs.existsSync(custom) ? custom : rel ? path.join(bin, rel) : undefined;
  browser = await chromium.launch({headless:true, executablePath, timeout:90000});
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

  let count = 0;
  encoder = spawn('ffmpeg', [
    '-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '30', '-i', 'pipe:0',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', output,
  ], {stdio:['pipe','ignore','inherit']});
  const finished = once(encoder, 'close').catch(err => { errors.push(err.message); return [1]; });
  encoder.stdin.on('error', err => errors.push(err.message));
  await page.exposeFunction('sendFrame', async data => {
    if (errors.length) throw Error(errors.join('\n'));
    if (!encoder.stdin.write(Buffer.from(data, 'base64'))) await once(encoder.stdin, 'drain');
    count++;
  });
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/export.html');
  await page.evaluate(async () => {
    const {run} = await import('/mc-export.js');
    await run();
  });
  encoder.stdin.end();
  const [code] = await finished;
  if (errors.length) throw Error(errors.join('\n'));
  if (!count || code !== 0) throw Error('Motion Canvas failed: ' + count + ' frames, FFmpeg ' + code);
  console.log('Motion Canvas:', count, 'frames');
} finally {
  if (encoder && encoder.exitCode === null) encoder.kill();
  await browser?.close();
  await server.close();
}

