import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three/three.module.js';
import {loadStorageStudy,maximumTriangleEdgeStrain,partitionCutEdges} from '../tools/3d/storage-panel-audit.mjs';
import {createDeathRehearsal} from '../tools/3d/boss-death-rehearsal.mjs';
import {CELESTIAL_CORE_SURFACE} from '../tools/3d/celestial-core-surface.mjs';
import {CELESTIAL_STORAGE_SURFACE} from '../tools/3d/celestial-storage-surface.mjs';
import {createCelestialAbsorption} from '../js/mmo/celestial-absorption.js';
const path='art/review/part1/celestial-storage-open-study-v2.glb';

test('all original indexed faces survive exactly once across the body and rigid panel',async()=>{
 const source=await loadStorageStudy('art/review/part1/celestial-recovery-study.glb'),c=await loadStorageStudy(path),a=source.scene.getObjectByName('Boss_Mesh'),b=c.scene.getObjectByName('Boss_Mesh'),p=c.scene.getObjectByName('StoragePanel'),selected=c.json.extras.storagePanelTriangles,used=c.json.extras.storagePanelVertices;
 assert.equal(c.json.extras.reviewOnly,true);assert.equal(source.animations.length,11);assert.equal(c.animations.length,12);assert.equal(c.bin.subarray(0,source.bin.length).equals(source.bin),true,'source binary changed');
 const chosen=new Set(selected);let cursor=0;
 for(let i=0;i<a.geometry.index.count;i+=3){const old=[0,1,2].map(k=>a.geometry.index.getX(i+k)),now=[0,1,2].map(k=>b.geometry.index.getX(i+k));
  if(chosen.has(i/3)){assert.equal(now[0],now[1]);assert.equal(now[1],now[2]);assert.deepEqual([0,1,2].map(k=>used[p.geometry.index.getX(cursor+k)]),old);cursor+=3;}else assert.deepEqual(now,old);
 }
 assert.equal(cursor,p.geometry.index.count);assert.equal(p.geometry.attributes.position.count,used.length);assert.ok(used.length<2000,'unused whole-body vertices copied into moving panel');
});

test('all11 old clips preserve actual skin and extracted face positions, including short reactions',async t=>{
 const s=await loadStorageStudy('art/review/part1/celestial-recovery-study.glb'),c=await loadStorageStudy(path),a=s.scene.getObjectByName('Boss_Mesh'),b=c.scene.getObjectByName('Boss_Mesh'),p=c.scene.getObjectByName('StoragePanel'),ids=c.json.extras.storagePanelVertices,x=new T.Vector3(),y=new T.Vector3();
 let max=0,poses=0;
 for(const clip of s.animations){const times=[...new Set([0,.25,.5,.75,1].map(f=>clip.duration*f).concat(clip.tracks.flatMap(t=>Array.from(t.times))))];
  for(const time of times){poses++;s.pose(clip.name,time);c.pose(clip.name,time);s.scene.updateMatrixWorld(true);c.scene.updateMatrixWorld(true);
   // All body vertices, not just a bound box or a scalar morph weight.
   for(let i=0;i<a.geometry.attributes.position.count;i++){a.getVertexPosition(i,x).applyMatrix4(a.matrixWorld);b.getVertexPosition(i,y).applyMatrix4(b.matrixWorld);max=Math.max(max,x.distanceTo(y));}
   for(let i=0;i<ids.length;i++){a.getVertexPosition(ids[i],x).applyMatrix4(a.matrixWorld);p.getVertexPosition(i,y).applyMatrix4(p.matrixWorld);max=Math.max(max,x.distanceTo(y));}
  }
 }
 assert.ok(max<1e-6,'old clip face seam/morph regression: '+max);
 t.diagnostic(JSON.stringify({clips:11,poses,bodyVertices:a.geometry.attributes.position.count,panelVertices:ids.length,maxWorldPositionError:max}));
});

test('opening moves a rigid grille and returns closed; a torn triangle must fail edge-strain acceptance',async()=>{
 const c=await loadStorageStudy(path),p=c.scene.getObjectByName('StoragePanel'),hinge=c.scene.getObjectByName('StorageHinge'),body=c.scene.getObjectByName('Boss_Mesh'),before=body.geometry.attributes.position.array.slice();
 const zero=()=>c.pose('absorb_storage',0),open=()=>{c.pose('absorb_storage',.75);if(process.env.HW_STORAGE_TEAR_NEGATIVE){const q=p.geometry.attributes.position;q.setX(0,q.getX(0)+.5);}};
 const result=maximumTriangleEdgeStrain(p,zero,open);assert.ok(result.maxRelativeEdgeChange<1e-5,'Storage panel triangle stretch: '+result.maxRelativeEdgeChange);
 assert.ok(Math.abs(hinge.quaternion.x)>.5,'grille stayed closed');assert.deepEqual(body.geometry.attributes.position.array,before);
 c.pose('absorb_storage',4.4);assert.ok(hinge.quaternion.angleTo(new T.Quaternion())<1e-6);
 // Partition is a study, not a sealed storage compartment. Do not accept it on strain alone.
 const source=await loadStorageStudy('art/review/part1/celestial-recovery-study.glb');assert.ok(partitionCutEdges(source.scene.getObjectByName('Boss_Mesh'),c.json.extras.storagePanelTriangles).length>0);
});

test('real nape/16 mounting feet and intake bindings survive the face partition',async()=>{
 const r=await createDeathRehearsal({source:path,coreSurface:CELESTIAL_CORE_SURFACE});assert.ok(r.o.kfx.surfaceCore,'nape/feet binding rejected');
 const fx=createCelestialAbsorption(r.o,r.scene,CELESTIAL_STORAGE_SURFACE);assert.ok(fx,'intake binding rejected');fx.setTime(4);assert.equal(fx.state().consumed,32);fx.dispose();r.o.kfx.surfaceCore.dispose();
});
