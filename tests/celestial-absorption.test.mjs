import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three/three.module.js';
import {createDeathRehearsal} from '../tools/3d/boss-death-rehearsal.mjs';
import {createCelestialAbsorption} from '../js/mmo/celestial-absorption.js';
import {CELESTIAL_STORAGE_SURFACE as spec} from '../tools/3d/celestial-storage-surface.mjs';

test('32 drawn stored cores start inside the visually identified lower cache, not beside the arms',async()=>{
 const r=await createDeathRehearsal(),fx=createCelestialAbsorption(r.o,r.scene,spec),matrix=new T.Matrix4(),point=new T.Vector3(),inverse=fx.intake.node.matrixWorld.clone().invert();
 const authority=JSON.stringify({boss:r.o.b,action:r.o.netAct}),material=r.o.model.getObjectByName('Boss_Mesh').material;
 assert.equal(fx.count,32);assert.equal(fx.mesh.isInstancedMesh,true);assert.equal(fx.mesh.material.transparent,false);assert.equal(fx.mesh.material.depthTest,true);assert.equal(fx.mesh.material.depthWrite,true);
 fx.setTime(0);
 if(process.env.HW_ABSORB_RACK_NEGATIVE){matrix.makeTranslation(...new T.Vector3(-.225,2.15,.185).applyMatrix4(fx.intake.node.matrixWorld).toArray());fx.mesh.setMatrixAt(0,matrix);} // Reproduce rejected broad torso/arm rack.
 for(let i=0;i<32;i++){
  fx.mesh.getMatrixAt(i,matrix);point.setFromMatrixPosition(matrix).applyMatrix4(inverse);
  assert.ok(Math.abs(point.x)<.09&&point.y>2.21&&point.y<2.57&&point.z>.15&&point.z<.2,'drawn core '+i+' is outside the storage cage');
 }
 assert.equal(JSON.stringify({boss:r.o.b,action:r.o.netAct}),authority);assert.equal(r.o.model.getObjectByName('Boss_Mesh').material,material);fx.dispose();
});

test('drawn cores move monotonically inward to the actual intake and all32 are consumed',async()=>{
 const r=await createDeathRehearsal();r.o.root.rotation.y=.7;r.o.root.scale.set(1.2,.9,1.4);r.scene.updateMatrixWorld(true);
 const fx=createCelestialAbsorption(r.o,r.scene,spec),matrix=new T.Matrix4(),point=new T.Vector3(),target=new T.Vector3(),normal=new T.Vector3(),last=Array(32).fill(Infinity);
 fx.intake.worldPosition(target);fx.intake.worldNormal(normal);target.addScaledVector(normal,-.018);
 let previousConsumed=0;
 for(let frame=0;frame<=240;frame++){
  const state=fx.setTime(frame/60);assert.equal(state.remaining+state.consumed,32);assert.ok(state.consumed>=previousConsumed);previousConsumed=state.consumed;
  for(let i=0;i<32;i++){fx.mesh.getMatrixAt(i,matrix);assert.ok(matrix.elements.every(Number.isFinite));point.setFromMatrixPosition(matrix);const distance=point.distanceTo(target);assert.ok(distance<=last[i]+1e-5,'stored core travels away from intake');last[i]=distance;}
 }
 assert.equal(fx.state().consumed,32);assert.equal(fx.mesh.visible,false);assert.ok(last.every(d=>d<1e-5));fx.dispose();
});

test('cancel/death/hide latch across late updates; rewind requires an explicit fresh study reset',async()=>{
 const r=await createDeathRehearsal(),fx=createCelestialAbsorption(r.o,r.scene,spec);
 for(const cause of ['cancel','death','hidden','stage']){
  fx.reset();fx.setTime(1);assert.equal(fx.mesh.visible,true);
  if(cause==='hidden')r.o.root.visible=false;if(cause==='stage')r.o.stage.dying={};
  fx.setTime(1.5,{cancelled:cause==='cancel',dying:cause==='death'});assert.equal(fx.mesh.visible,false);
  r.o.root.visible=true;r.o.stage.dying=null;fx.setTime(3);assert.equal(fx.state().blocked,true);assert.equal(fx.mesh.visible,false);
 }
 fx.reset();fx.setTime(2);assert.throws(()=>fx.setTime(1),/rewinding/);
 for(const invalid of [-1,NaN,Infinity,'2'])assert.throws(()=>fx.setTime(invalid),/Finite/);
 fx.reset();assert.equal(fx.setTime(0).remaining,32);fx.dispose();
});

test('stale storage geometry fails without allocation and disposal cannot revive GPU resources',async()=>{
 const r=await createDeathRehearsal(),children=r.scene.children.length;
 for(const change of [s=>s.surface.vertexCount--,s=>s.surface.vertices[0]++,s=>s.surface.rest[0][1]+=.01]){const bad=structuredClone(spec);change(bad);assert.equal(createCelestialAbsorption(r.o,r.scene,bad),null);assert.equal(r.scene.children.length,children);}
 const fx=createCelestialAbsorption(r.o,r.scene,spec),disposed=[];for(const resource of [fx.mesh,fx.mesh.geometry,fx.mesh.material])resource.addEventListener('dispose',()=>disposed.push(resource));
 fx.setTime(1);fx.dispose();fx.dispose();assert.equal(disposed.length,3);assert.equal(fx.mesh.parent,null);assert.throws(()=>fx.setTime(0),/disposed/);assert.throws(()=>fx.reset(),/disposed/);
});
