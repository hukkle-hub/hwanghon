import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import * as T from '../vendor/three/three.module.js';
import {GLTFLoader} from '../vendor/three/GLTFLoader.js';
import {createReviewPoser} from '../tools/3d/boss-close-review.mjs';
async function load(file){const bytes=fs.readFileSync(file),loader=new GLTFLoader();loader.register(()=>({name:'skip-textures',loadTexture:()=>Promise.resolve(new T.Texture())}));return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');}
test('post-contact legs release separately without lifting established body contacts or changing earlier poses',async t=>{
 const source='art/review/part1/celestial-rest-study.glb',candidate=process.env.HW_CELESTIAL_SETTLE_NEGATIVE||'art/review/part1/celestial-settle-study.glb';
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(source)).digest('hex'),'a86440989390334769065fac5fe4ef4ba4126d00438baaedc0489e96a3f7f73d');
 const a=await load(source),b=await load(candidate),am=a.scene.getObjectByName('Boss_Mesh'),m=b.scene.getObjectByName('Boss_Mesh'),pa=createReviewPoser(a.scene,a.animations),pb=createReviewPoser(b.scene,b.animations),p=m.geometry.attributes.position,v=new T.Vector3(),u=new T.Vector3();
 const heights=mesh=>{const h=[-Infinity,-Infinity];for(let i=0;i<p.count;i++)if(p.getY(i)<.8&&Math.abs(p.getX(i))<.24){const side=p.getX(i)>0?1:0;h[side]=Math.max(h[side],mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).y);}return h;};
 pa('death',2.6);pb('death',2.6);const oldHeights=heights(am),newHeights=heights(m),relaxed=ys=>ys.forEach((y,i)=>assert.ok(y<oldHeights[i]-.30,'lower appendage remains rigidly braced above the settled torso'));
 relaxed(newHeights);assert.throws(()=>relaxed(oldHeights));
 assert.deepEqual(a.animations.map(c=>c.name),b.animations.map(c=>c.name));
 for(const clip of a.animations)for(let s=0;s<(clip.name==='death'?1.65:clip.duration);s+=.13){pa(clip.name,s);pb(clip.name,s);for(let i=0;i<p.count;i+=127)assert.ok(am.getVertexPosition(i,v).applyMatrix4(am.matrixWorld).distanceTo(m.getVertexPosition(i,u).applyMatrix4(m.matrixWorld))<1e-5,'earlier animation changed');}
 pa('death',2.0);pb('death',2.0);const oldEarly=heights(am),newEarly=heights(m),drops=oldEarly.map((y,i)=>y-newEarly[i]);assert.ok(drops[0]>drops[1]+.15,'both legs release in lockstep');
 let lowest=Infinity,highest=-Infinity,minEdge=1,maxEdge=1,maxStep=0,last=null;const ix=m.geometry.index;
 for(let frame=0;frame<=1248;frame++){
  const time=frame/480;pb('death',time);b.scene.updateMatrixWorld(true);let low=Infinity;const pts=[];
  if(frame%48===0)pa('death',time);
  for(let i=0;i<p.count;i++){m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);low=Math.min(low,v.y);if(frame%48===0){pts.push(v.clone());if(p.getY(i)>=1.65||Math.abs(p.getX(i))>=.48)assert.ok(am.getVertexPosition(i,u).applyMatrix4(am.matrixWorld).distanceTo(v)<1e-5,'leg release moved established torso/head/wing/arm contact');}if(i%127===0&&last)maxStep=Math.max(maxStep,v.distanceTo(last[i/127]));}
  lowest=Math.min(lowest,low);highest=Math.max(highest,low);assert.ok(low>=-.002&&low<=.002,`surface left floor at${time}: ${low}`);
  last=Array.from({length:Math.ceil(p.count/127)},(_,i)=>m.getVertexPosition(i*127,new T.Vector3()).applyMatrix4(m.matrixWorld));
  if(frame%48===0)for(let i=0;i<ix.count;i+=3)for(let k=0;k<3;k++){const ai=ix.getX(i+k),bi=ix.getX(i+(k+1)%3),d=v.fromBufferAttribute(p,ai).distanceTo(u.fromBufferAttribute(p,bi));if(d<.002)continue;const ratio=pts[ai].distanceTo(pts[bi])/d;minEdge=Math.min(minEdge,ratio);maxEdge=Math.max(maxEdge,ratio);assert.ok(ratio>.35&&ratio<2,'leg release tears/crushes connected surface');}
 }
 assert.ok(maxStep<.035,'surface jumps more than3.5cm at480Hz');
 const end=last;pb('death',2.50);b.scene.updateMatrixWorld(true);for(let i=0;i<end.length;i++)assert.ok(m.getVertexPosition(i*127,v).applyMatrix4(m.matrixWorld).distanceTo(end[i])<1e-6,'corpse keeps moving after settling');
 assert.ok(!fs.readFileSync('js/mmo/zones.js','utf8').includes('celestial-settle-study'));
 t.diagnostic(JSON.stringify({oldHeights,newHeights,earlyDrops:drops,lowest,highest,minEdge,maxEdge,maxStep,visualApproved:false}));
});
