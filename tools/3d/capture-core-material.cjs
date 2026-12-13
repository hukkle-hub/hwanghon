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
const storageCandidate=process.env.QA_STORAGE_CANDIDATE;if(storageCandidate&&storageCandidate!=='v2')throw Error('Unknown storage candidate');
const asset=storageCandidate==='v2'?'art/review/part1/celestial-storage-open-study-v2.glb':'art/review/part1/celestial-recovery-study.glb';
const report={method:'Original textures + production rim/core/kit/stage; fixed render samples, not realtime playback',errors:[],samples:[],sourceSHA256:createHash('sha256').update(fs.readFileSync(path.join(repo,asset))).digest('hex')};
let browser;
(async()=>{try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1000,height:850}});
 page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 await page.goto('http://127.0.0.1:'+server.address().port+'/tools/3d/core-material-review.html'+(storageCandidate?'?storage='+storageCandidate:''));
 await page.waitForFunction(()=>!!window.coreReview,{},{timeout:120000});
 async function capture(name,options){const state=await page.evaluate(options=>window.coreReview.render(options),options);
  assert.ok(state.originalTextureCount>0,'Original body textures missing');assert.equal(state.shaderErrors,0,'Shader failed');
  if(state.dead){for(const key of ['emissiveIntensity','coreLightIntensity','kitGlowIntensity','aura'])assert.equal(state[key],0,key+' survived death');
   if(!state.removed)assert.equal(state.rim,0,'visible dying body rim relit');else{assert.equal(state.bodyVisible,false);assert.equal(state.coreVisible,false,'removed body left a floating core');}}
  const png=await page.evaluate(()=>window.coreReview.png());fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
  report.samples.push({file:name+'.png',options,...state});console.log(name);
 }
 if(process.env.QA_ABSORPTION==='1'){
  if(process.env.QA_ABSORB_INTERRUPTS==='1'){
   for(const [label,time,options]of [['live',1,{}],['cancel',1.5,{cancelled:true}],['late-cancel',3,{}],['fresh',0,{}],['death',1.5,{dying:true}],['late-death',3,{}]]){
    const state=await page.evaluate(({time,options})=>window.coreReview.absorption(time,options),{time,options}),png=await page.evaluate(()=>window.coreReview.png());
    if(label.includes('cancel')||label.includes('death'))assert.equal(state.storedCores.blocked,true);
    const file=label+'.png';fs.writeFileSync(path.join(out,file),Buffer.from(png.split(',')[1],'base64'));report.samples.push({file,...state});
   }
   assert.deepEqual(report.errors,[]);report.complete=true;return;
  }
  const film=process.env.QA_FILM==='1',samples=film?Array.from({length:storageCandidate?133:121},(_,i)=>i/30):[0,.8,1.5,2.5,3.6,4,...(storageCandidate?[4.4]:[])];
  if(film)fs.mkdirSync(path.join(out,'film'));
  for(let i=0;i<samples.length;i++){
   const state=await page.evaluate(t=>window.coreReview.absorption(t),samples[i]);assert.equal(state.shaderErrors,0);
   if(i===samples.length-1){assert.equal(state.storedCores.consumed,32);assert.equal(state.storedCores.remaining,0);}
   const file=film?'film/pose-'+String(i).padStart(3,'0')+'.png':'absorb-'+samples[i]+'.png',png=await page.evaluate(()=>window.coreReview.png());
   fs.writeFileSync(path.join(out,file),Buffer.from(png.split(',')[1],'base64'));report.samples.push({file,...state});console.log(file);
  }
  const state=await page.evaluate(()=>window.coreReview.absorption(1.5,{yaw:45})),png=await page.evaluate(()=>window.coreReview.png());fs.writeFileSync(path.join(out,'absorb-side.png'),Buffer.from(png.split(',')[1],'base64'));report.samples.push({file:'absorb-side.png',...state});
  for(const [label,options]of [['whole',{view:'whole',focusLocal:null}],['landscape',{view:'whole',focusLocal:null,width:750,height:298}]]){
   const state=await page.evaluate(options=>window.coreReview.absorption(1.5,options),options),png=await page.evaluate(()=>window.coreReview.png());fs.writeFileSync(path.join(out,label+'.png'),Buffer.from(png.split(',')[1],'base64'));report.samples.push({file:label+'.png',...state});
  }
  assert.deepEqual(report.errors,[]);report.complete=true;return;
 }
 if(process.env.QA_STORAGE_FRONT==='1'){
  const showAttackFX=process.env.QA_STORAGE_CLEAN!=='1';
  for(const yaw of [0,45,315])await capture('storage-front-'+yaw,{yaw,focusLocal:[0,2.5,.1],showCore:false,showAttackFX});
  await capture('front-whole',{yaw:0,view:'whole',showCore:false,showAttackFX});assert.deepEqual(report.errors,[]);report.complete=true;return;
 }
 if(process.env.QA_FRAME_PATCH==='1'){
  fs.mkdirSync(path.join(out,'film'));for(const frame of [0,60,132,133,134,135])await capture('film/pose-'+String(frame).padStart(3,'0'),{at:frame<15?-1:(frame-15)/30});
  await capture('dead-whole',{at:4,view:'whole'});assert.deepEqual(report.errors,[]);report.complete=true;return;
 }
 if(process.env.QA_REMOVAL_TAIL==='1'){
  fs.mkdirSync(path.join(out,'film'));for(let frame=135;frame<=171;frame++)await capture('film/pose-'+String(frame).padStart(3,'0'),{at:(frame-15)/30});
  await capture('removed-whole',{at:5.2,view:'whole'});assert.deepEqual(report.errors,[]);report.complete=true;return;
 }
 // Force a conventional overlay bug: disabled depth AND draw after the wall.
 // Depth disabled alone may still be covered by a subsequently drawn wall.
 if(process.env.QA_DEPTH_NEGATIVE==='1')await page.evaluate(()=>{const core=window.coreReview.o.kfx.surfaceCore;for(const m of [core.crystal,core.housing]){m.material.depthTest=false;m.material.depthWrite=false;m.renderOrder=1000;}});
 await capture('occlusion-core-on',{occluded:true});await capture('occlusion-core-hidden',{occluded:true,showCore:false});
 assert.ok(fs.readFileSync(path.join(out,'occlusion-core-on.png')).equals(fs.readFileSync(path.join(out,'occlusion-core-hidden.png'))),'Occluded core changes pixels through opaque blocker');
 report.opaqueBlockerPixelEquality=true;
 if(process.env.QA_CONTACT_PEAKS==='1'){
  const clips=await page.evaluate(()=>window.coreReview.contactPeaks());report.contactPeaks=clips;
  const samples=clips.map(c=>({name:c.name,time:c.peak,label:'peak'}));
  for(const fraction of [.25,.5,.75,1]){const c=clips.find(c=>c.name==='death');samples.push({name:c.name,time:c.duration*fraction,label:'normal-'+fraction});}
  for(const sample of samples){
   const state=await page.evaluate(({name,time})=>window.coreReview.poseStudy(name,time,{normalView:true}),sample);
   const file='clip-'+sample.name+'-'+sample.label+'.png',png=await page.evaluate(()=>window.coreReview.png());
   fs.writeFileSync(path.join(out,file),Buffer.from(png.split(',')[1],'base64'));report.samples.push({file,...state});console.log(file);
  }
  assert.deepEqual(report.errors,[]);report.complete=true;return;
 }
 if(process.env.QA_CONTACT_CLIPS==='1'){
  const clips=await page.evaluate(()=>window.coreReview.clips);
  for(const clip of clips)for(const fraction of [.25,.5,.75,1]){
   const options={yaw:120,elevation:0},state=await page.evaluate(({name,time,options})=>window.coreReview.poseStudy(name,time,options),{name:clip.name,time:clip.duration*fraction,options});
   const file='clip-'+clip.name+'-'+fraction+'.png',png=await page.evaluate(()=>window.coreReview.png());
   fs.writeFileSync(path.join(out,file),Buffer.from(png.split(',')[1],'base64'));report.samples.push({file,...state});console.log(file);
  }
  assert.deepEqual(report.errors,[]);report.complete=true;return;
 }
 if(process.env.QA_OCCLUSION_ONLY==='1'){assert.deepEqual(report.errors,[]);report.complete=true;return;}
 for(const yaw of [150,180,240])await capture('alive-close-'+yaw,{yaw});
 if(process.env.QA_CONTACT_VIEWS==='1')for(const yaw of [90,120,150,180,210,240])await capture('contact-side-'+yaw,{yaw,elevation:0});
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
