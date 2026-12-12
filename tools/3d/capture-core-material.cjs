/* Local deterministic GPU-path QA. Uses a fresh headless profile, no user tabs.
   PLAYWRIGHT_MODULE may point at an already installed external tool dependency. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const repo=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]);
assert.ok(process.argv[2],'Output directory required');assert.ok(!fs.existsSync(out),'Refusing to overwrite QA evidence');
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.cjs':'text/javascript','.glb':'model/gltf-binary','.json':'application/json'};
const server=http.createServer((req,res)=>{
 const file=path.resolve(repo,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(repo+path.sep)||!['GET','HEAD'].includes(req.method)){res.writeHead(403).end();return;}
 fs.stat(file,(err,s)=>{if(err||!s.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);});
});
const report={method:'Original textures + production rim/core/kit/stage; fixed render samples, not realtime playback',errors:[],samples:[],sourceSHA256:createHash('sha256').update(fs.readFileSync(path.join(repo,'art/review/part1/celestial-recovery-study.glb'))).digest('hex')};
let browser;
(async()=>{try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1000,height:850}});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 await page.goto('http://127.0.0.1:'+server.address().port+'/tools/3d/core-material-review.html');
 await page.waitForFunction(()=>!!window.coreReview,{},{timeout:120000});
 async function capture(name,options){const state=await page.evaluate(options=>window.coreReview.render(options),options);
  assert.ok(state.originalTextureCount>0,'Original body textures missing');assert.equal(state.shaderErrors,0,'Shader failed');
  if(state.dead)for(const key of ['emissiveIntensity','coreLightIntensity','kitGlowIntensity','rim','aura'])assert.equal(state[key],0,key+' survived death');
  const png=await page.evaluate(()=>window.coreReview.png());fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
  report.samples.push({file:name+'.png',options,...state});console.log(name);
 }
 // Force a conventional overlay bug: disabled depth AND draw after the wall.
 // Depth disabled alone may still be covered by a subsequently drawn wall.
 if(process.env.QA_DEPTH_NEGATIVE==='1')await page.evaluate(()=>{const core=window.coreReview.o.kfx.surfaceCore;for(const m of [core.crystal,core.housing]){m.material.depthTest=false;m.material.depthWrite=false;m.renderOrder=1000;}});
 await capture('occlusion-core-on',{occluded:true});await capture('occlusion-core-hidden',{occluded:true,showCore:false});
 assert.ok(fs.readFileSync(path.join(out,'occlusion-core-on.png')).equals(fs.readFileSync(path.join(out,'occlusion-core-hidden.png'))),'Occluded core changes pixels through opaque blocker');
 report.opaqueBlockerPixelEquality=true;
 if(process.env.QA_OCCLUSION_ONLY==='1'){assert.deepEqual(report.errors,[]);report.complete=true;return;}
 for(const yaw of [150,180,240])await capture('alive-close-'+yaw,{yaw});
 await capture('alive-whole',{view:'whole'});
 await capture('alive-occluded',{occluded:true});await capture('alive-occluded-light-off',{occluded:true,light:false});
 await capture('alive-landscape',{width:750,height:298,view:'whole'});
 const frames=process.env.QA_FILM==='1'?121:0;
 if(frames){fs.mkdirSync(path.join(out,'film'));for(let i=0;i<15;i++)await capture('film/pose-'+String(i).padStart(3,'0'),{});for(let i=0;i<frames;i++)await capture('film/pose-'+String(i+15).padStart(3,'0'),{at:i/30});}
 else for(const at of [0,.2,1,2,3.7])await capture('death-'+at,{at});
 await capture('dead-whole',{at:4,view:'whole'});
 assert.deepEqual(report.errors,[],'Browser errors');report.complete=true;
 }catch(e){report.failure=e.message;throw e;}finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
