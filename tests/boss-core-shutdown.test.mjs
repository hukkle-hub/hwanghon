import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../vendor/three/three.module.js';
import {createDeathRehearsal} from '../tools/3d/boss-death-rehearsal.mjs';
import {CELESTIAL_CORE_SURFACE as measuredSpec} from '../tools/3d/celestial-core-surface.mjs';
import {createReviewPoser} from '../tools/3d/boss-close-review.mjs';
import {createBossSurfaceCore} from '../js/mmo/boss-surface-core.js';
import {hideKitMotion,updateKitMotion} from '../js/mmo/kit-motion.js';
const spec=process.env.HW_CORE_SOCKET_NEGATIVE?JSON.parse(fs.readFileSync(process.env.HW_CORE_SOCKET_NEGATIVE)):measuredSpec;

test('nape socket stays above the torso plate in the visually identified head-base region',()=>{
 const p=new T.Vector3();spec.surface.rest.forEach((v,i)=>p.addScaledVector(new T.Vector3(...v),spec.surface.weights[i]));
 assert.ok(p.y>3.2&&p.y<3.5&&Math.abs(p.x)<.08&&p.z<-.10,'socket is on the torso plate rather than the head base');
});

test('death turns off owned light immediately and the kit/stage cannot relight the corpse',async()=>{
 const r=await createDeathRehearsal({skill:'fold',skillAt:1600,coreSurface:spec}),fx=r.o.kfx,core=fx.surfaceCore;assert.ok(core);assert.ok(fx.glow.intensity>0);assert.ok(core.crystal.material.emissiveIntensity>0);
 r.o.stage.aura=new T.Mesh(new T.CircleGeometry(1,8),new T.MeshBasicMaterial({opacity:.9}));fx.ringPool[0].active=true;fx.ringPool[0].m.visible=true;fx.ringActive=1;
 r.begin();if(process.env.HW_CORE_DEATH_NEGATIVE){fx.glow.intensity=.6;fx.glow.visible=true;} // Reproduce the former lit-corpse state deliberately.
 assert.equal(fx.glow.intensity,0,'owned glow survived death');assert.equal(fx.glow.visible,false);assert.equal(core.crystal.material.emissiveIntensity,0);assert.equal((core.light?.intensity??0),0);assert.equal(r.o.stage.rimK.value,0);
 assert.equal(fx.ringActive,0);assert.equal(fx.ringPool[0].m.visible,false,'already-active ring survived death');
 r.stage.event(r.o,'phase',{text:'late phase'});assert.equal(r.o.stage.rimK.value,0,'late phase relit dead actor');assert.equal(fx.ringActive,0,'late phase restarted a corpse effect');
 assert.equal(r.o.stage.aura.material.opacity,0,'aura survived core cut');
 for(let n=0;n<240;n++){r.step(1/120);assert.equal(fx.glow.intensity,0);assert.equal(core.crystal.material.emissiveIntensity,0);assert.equal((core.light?.intensity??0),0);assert.equal(r.o.stage.rimK.value,0,'rim relit dead actor');assert.equal(r.o.stage.aura.material.opacity,0);}
});

test('measured nape core follows actual deformed triangle, keeps depth testing and rejects stale geometry',async t=>{
 const r=await createDeathRehearsal({coreSurface:spec}),core=r.o.kfx.surfaceCore,mesh=r.o.model.getObjectByName('Boss_Mesh'),pose=createReviewPoser(r.o.model,r.gl.animations),point=new T.Vector3(),normal=new T.Vector3();let samples=0;
 r.o.root.rotation.set(.03,.7,.05);r.o.root.scale.set(1.2,.9,1.4);
 for(const clip of r.gl.animations)for(let time=0;time<=clip.duration;time+=.08){pose(clip.name,time);core.update(time*1000);const expected=core.socket.worldPosition(point).clone().addScaledVector(core.socket.worldNormal(normal),.035);assert.ok(core.group.position.distanceTo(expected)<1e-6);samples++;}
 assert.equal(core.group.children.length,2);assert.equal(core.crystal.material.depthTest,true);assert.equal(core.crystal.material.depthWrite,true);assert.equal(core.crystal.material.transparent,false);assert.equal(core.light,null);
 if(process.env.HW_CORE_LIGHT_NEGATIVE)core.group.add(new T.PointLight(0xffffff,1));
 let lights=0;core.group.traverse(o=>{if(o.isLight)lights++;});assert.equal(lights,0,'core adds a wall-leaking dynamic light');
 assert.equal(core.housing.material.depthTest,true);assert.equal(core.housing.material.depthWrite,true);assert.equal(core.housing.material.transparent,false);
 for(const mutate of [s=>s.surface.vertexCount--,s=>s.surface.vertices[0]++,s=>s.surface.rest[0][1]+=.01,s=>s.housingFeet.pop(),s=>s.housingFeet[9].rest[0][1]+=.01]){const bad=structuredClone(spec);mutate(bad);const count=r.scene.children.length;assert.equal(createBossSurfaceCore(r.o,r.scene,bad),null);assert.equal(r.scene.children.length,count);}
 const a=core.crystal.material;assert.notEqual(a,mesh.material);hideKitMotion(r.o);assert.equal(core.group.visible,false);assert.equal((core.light?.intensity??0),0);r.o.stage.dying=null;r.o.netAct={motion:'idle',x:0,z:0,yaw:0,startedAt:0};updateKitMotion(r.o,.016,5000);assert.equal(core.group.visible,true);assert.ok(a.emissiveIntensity>0,'new lifecycle fails to restore core');
 const disposed=[];for(const [name,resource]of Object.entries({gemGeometry:core.crystal.geometry,gemMaterial:a,socketGeometry:core.housing.geometry,socketMaterial:core.housing.material}))resource.addEventListener('dispose',()=>disposed.push(name));
 core.dispose();assert.equal(core.group.parent,null);assert.equal(disposed.length,4);t.diagnostic(JSON.stringify({samples,scope:'actual triangle/owned effect only; no original material or field approval'}));
});

test('all16 mounting contacts stay on actual skin through every clip and nonuniform parent transforms',async t=>{
 const r=await createDeathRehearsal({coreSurface:spec}),core=r.o.kfx.surfaceCore,mesh=r.o.model.getObjectByName('Boss_Mesh'),pose=createReviewPoser(r.o.model,r.gl.animations);
 r.o.root.rotation.set(.03,.7,.05);r.o.root.scale.set(1.2,.9,1.4);
 const actual=new T.Vector3(),expected=new T.Vector3(),normal=new T.Vector3(),corners=[new T.Vector3(),new T.Vector3(),new T.Vector3()];let maxError=0,samples=0,staticSkirt;
 for(const clip of r.gl.animations)for(let time=0;time<=clip.duration;time+=.08){
  pose(clip.name,time);core.update(time*1000);core.housing.updateWorldMatrix(true,false);
  const attr=core.housing.geometry.attributes.position;
  if(process.env.HW_CORE_FEET_NEGATIVE){staticSkirt??=attr.array.slice();attr.array.set(staticSkirt);} // Reproduce a rigid skirt after deformation.
  for(let n=0;n<16;n++){
   const f=spec.housingFeet[n];expected.set(0,0,0);
   for(let i=0;i<3;i++){mesh.getVertexPosition(f.vertices[i],corners[i]).applyMatrix4(mesh.matrixWorld);expected.addScaledVector(corners[i],f.weights[i]);}
   normal.subVectors(corners[1],corners[0]).cross(corners[2].sub(corners[0])).normalize();expected.addScaledVector(normal,-.0005);
   actual.fromBufferAttribute(attr,n).applyMatrix4(core.housing.matrixWorld);const error=actual.distanceTo(expected);maxError=Math.max(maxError,error);
   assert.ok(error<1e-6,clip.name+' mounting foot '+n+' detached by '+error+'m');
  }
  samples++;
 }
 t.diagnostic(JSON.stringify({samples,contacts:16,maxErrorM:maxError,scope:'contact geometry only; visual surface integration still reviewed separately'}));
});

test('mount contacts remain attached after the stage moves the dying actor in the actual frame order',async t=>{
 const r=await createDeathRehearsal({skill:'fold',skillAt:1600,coreSurface:spec}),core=r.o.kfx.surfaceCore,mesh=r.o.model.getObjectByName('Boss_Mesh');
 const actual=new T.Vector3(),expected=new T.Vector3(),normal=new T.Vector3(),corners=[new T.Vector3(),new T.Vector3(),new T.Vector3()];let maxError=0;
 r.begin();const frames=Math.ceil(r.o.stage.dying.timing.finishAt*30)+3;for(let frame=0;frame<frames;frame++){
  r.step(1/30);core.housing.updateWorldMatrix(true,false);
  if(!r.o.root.visible)assert.equal(core.group.visible,false,'removed body leaves a floating core for one rendered frame');
  for(let n=0;n<16;n++){
   const f=spec.housingFeet[n];expected.set(0,0,0);
   for(let i=0;i<3;i++){mesh.getVertexPosition(f.vertices[i],corners[i]).applyMatrix4(mesh.matrixWorld);expected.addScaledVector(corners[i],f.weights[i]);}
   normal.subVectors(corners[1],corners[0]).cross(corners[2].sub(corners[0])).normalize();expected.addScaledVector(normal,-.0005);
   actual.fromBufferAttribute(core.housing.geometry.attributes.position,n).applyMatrix4(core.housing.matrixWorld);const error=actual.distanceTo(expected);maxError=Math.max(maxError,error);
   assert.ok(error<1e-6,'actual frame '+frame+' foot '+n+' detached by '+error+'m');
  }
 }
 assert.equal(r.sample().removed,true);t.diagnostic(JSON.stringify({runtimeFrames:frames,maxErrorM:maxError,order:'kit -> stage movement/removal -> rendered surface'}));
});
