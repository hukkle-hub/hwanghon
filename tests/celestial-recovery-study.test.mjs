import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../vendor/three/three.module.js';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {createReviewPoser,surfaceBounds} from '../tools/3d/boss-close-review.mjs';
import {setupKitMotion,applyKitAction,prepareKitMotion,updateKitMotion,hideKitMotion} from '../js/mmo/kit-motion.js';
import KIT from '../server/field-boss-kit.cjs';
import {createRecoveryRehearsal} from '../tools/3d/boss-recovery-rehearsal.mjs';
async function load(file='celestial-recovery-study'){const bytes=fs.readFileSync('art/review/part1/'+file+'.glb'),l=new GLTFLoader();l.register(()=>({name:'skip',loadTexture:()=>Promise.resolve(new T.Texture())}));return l.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');}
test('recovery export first surface includes its flight parent transform before stepping',async()=>{
 const r=await createRecoveryRehearsal(),first=r.begin(),next=r.step(0);
 assert.ok(Math.abs(first.low-3.4)<.002,'first exported surface omitted flight parent');assert.ok(Math.abs(first.low-next.low)<1e-6,'first export teleports at zero elapsed time');
});
test('grounded knockdown holds and independently authored recovery returns to rest without changing completed takes',async t=>{
 const a=await load('celestial-settle-study'),b=await load(),am=a.scene.getObjectByName('Boss_Mesh'),m=b.scene.getObjectByName('Boss_Mesh'),pa=createReviewPoser(a.scene,a.animations),pb=createReviewPoser(b.scene,b.animations),p=m.geometry.attributes.position,v=new T.Vector3(),u=new T.Vector3();
 for(const c of a.animations)for(let s=0;s<=c.duration;s+=.15){pa(c.name,s);pb(c.name,s);for(let i=0;i<p.count;i+=127)assert.ok(am.getVertexPosition(i,v).applyMatrix4(am.matrixWorld).distanceTo(m.getVertexPosition(i,u).applyMatrix4(m.matrixWorld))<1e-6,'completed take changed');}
 const sample=()=>Array.from({length:Math.ceil(p.count/127)},(_,i)=>m.getVertexPosition(i*127,new T.Vector3()).applyMatrix4(m.matrixWorld));
 pb('down',1.35);const held=sample();pb('getup',0);sample().forEach((p,i)=>assert.ok(p.distanceTo(held[i])<1e-6,'down/getup seam'));
 let low=Infinity,high=-Infinity,maxStep=0;
 for(const name of ['down','getup']){let last=null;const c=b.animations.find(c=>c.name===name);assert.ok(c);for(let f=0;f<=Math.round(c.duration*480);f++){pb(name,Math.min(f/480,c.duration));const bounds=surfaceBounds(b.scene);low=Math.min(low,bounds.min.y);high=Math.max(high,bounds.min.y);assert.ok(bounds.min.y>=-.002&&bounds.min.y<=.002,`ground support ${name}@${f/480}: ${bounds.min.y}`);const now=sample();if(last)now.forEach((v,i)=>maxStep=Math.max(maxStep,v.distanceTo(last[i])));last=now;}}
 assert.ok(maxStep<.035,'recovery surface jumps');pb('getup',2.1);const recovered=sample();pb('idle',0);sample().forEach((p,i)=>assert.ok(p.distanceTo(recovered[i])<1e-6,'getup/idle seam'));
 pb('getup',.48);const pushed=sample();pb('down',.87);assert.ok(sample().some((p,i)=>p.distanceTo(pushed[i])>.15),'getup is only reversed fall');
 t.diagnostic(JSON.stringify({lowest:low,highestMinimum:high,maxStep,visualApproved:false}));
});
test('real flying kit descends for authored down, holds ground and takes off after recovery push',async t=>{
 const gl=await load(),scene=new T.Scene(),root=new T.Group(),model=gl.scene,baseY=-surfaceBounds(model).min.y;model.position.y=baseY;root.position.y=3.4;root.add(model);scene.add(root);
 const o={b:{id:'celestial2',fly:3.4},root,model};setupKitMotion(o,gl,model,scene,KIT.KITS.celestial2);o.mixer.update(.2);
 const action=(motion,seq,startedAt)=>({motion,seq,startedAt,x:0,z:0,yaw:0});
 function step(now){prepareKitMotion(o,now);o.mixer.update(1/120);updateKitMotion(o,1/120,now);scene.updateMatrixWorld(true);return surfaceBounds(model).min.y;}
 applyKitAction(o,action('down',1,0),0);for(let n=1;n<=240;n++)step(n*1000/120);
 assert.ok(Math.abs(root.position.y)<1e-6,'authored knocked-down flier is still suspended at fly height');assert.ok(Math.abs(step(5000))<.002,'down does not hold actual ground contact');
 applyKitAction(o,action('getup',2,5000),5000);for(let n=1;n<=144;n++)assert.ok(step(5000+n*1000/120)>=-.002,'recovery brace penetrates floor');assert.ok(Math.abs(root.position.y)<1e-6,'lift begins before recovery brace/push');
 for(let n=145;n<=276;n++)assert.ok(step(5000+n*1000/120)>=-.002,'recovery penetrates floor');assert.ok(Math.abs(root.position.y-3.4)<1e-6,'flier fails to regain authored fly height');
 applyKitAction(o,action('down',3,8000),8000);for(let n=1;n<=120;n++)step(8000+n*1000/120);hideKitMotion(o);assert.equal(root.position.y,3.4,'respawn inherits knockdown height');
 // A grounded dive may already have removed model lift. Moving that offset to
 // the reaction root must preserve world height, not subtract fly height twice.
 applyKitAction(o,{...action('skill',4,10000),skill:'dive',fromX:0,fromZ:0,shift:0},11800);prepareKitMotion(o,11800);o.mixer.update(.2);updateKitMotion(o,.2,11800);
 const before=root.position.y+model.position.y;applyKitAction(o,action('down',5,11800),11800);assert.ok(Math.abs(root.position.y+model.position.y-before)<1e-6,'grounded skill handoff teleports total height');
 for(let n=1;n<=120;n++)assert.ok(step(11800+n*1000/120)>=-.002,'interrupted grounded dive sinks below floor');
 applyKitAction(o,action('hit',6,12800),12800);for(let n=1;n<=60;n++)step(12800+n*1000/120);assert.ok(Math.abs(root.position.y-3.4)<1e-6,'interrupted grounded reaction strands flier');
 t.diagnostic('actual production kit, actual candidate surface; no field/AI/server approval');
});
