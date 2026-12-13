// Opt-in presentation study: the boss consumes its OWN stored cores (EP17).
// No player pickups, loot, HP/phase authority or external corpse absorption.
// Inward-flow prototype only: grate motion, baked cache-light depletion and
// four-wing reconstruction are still absent. No live KIT registers this study.
import * as T from '../../vendor/three/three.module.js';
import {bindBossSurfaceEmitter} from './boss-emitter.js';
export function createCelestialAbsorption(o,scene,spec){
 const intake=bindBossSurfaceEmitter(o.model,spec);if(!intake)return null;
 // Enlarged front/oblique inspection: the cache is the narrow lower cage,
 // not the entire torso/arm span. These are internal rack positions.
 const count=32,sources=Array.from({length:count},(_,i)=>new T.Vector3((i%4-1.5)*.05,2.23+Math.floor(i/4)*.045,.185));
 const geometry=new T.OctahedronGeometry(1,0),material=new T.MeshStandardMaterial({color:0xa1541b,roughness:.42,metalness:.15,emissive:0xffad42,emissiveIntensity:.35,flatShading:true});
 const mesh=new T.InstancedMesh(geometry,material,count);mesh.name='StoredCoreAbsorptionStudy';mesh.visible=false;mesh.userData.noCam=true;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
 const point=new T.Vector3(),target=new T.Vector3(),normal=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),matrix=new T.Matrix4(),up=new T.Vector3(0,1,0);
 let blocked=false,disposed=false,time=0,state={remaining:count,feeding:0,consumed:0,blocked:false};
 const progress=(seconds,i)=>Math.max(0,Math.min(1,(seconds-.8-i*.065)/.75));
 function refreshTarget(){
  intake.worldPosition(target);intake.worldNormal(normal);target.addScaledVector(normal,-.018);
 }
 function position(i,seconds,out){
  out.copy(sources[i]).applyMatrix4(intake.node.matrixWorld);
  const u=progress(seconds,i),k=u*u*(3-2*u);return out.lerp(target,k);
 }
 function cancel(){blocked=true;mesh.visible=false;state={...state,blocked:true};}
 function setTime(seconds,{cancelled=false,dying=false}={}){
  if(disposed)throw Error('Absorption study disposed');
  if(!Number.isFinite(seconds)||seconds<0)throw Error('Finite non-negative absorption time required');
  if(cancelled||dying||o.stage?.dying||!o.root.visible)cancel();
  if(blocked)return{...state};if(seconds<time)throw Error('Reset absorption before rewinding');time=seconds;refreshTarget();let remaining=0,feeding=0,consumed=0;
  for(let i=0;i<count;i++){
   const u=progress(seconds,i);if(u===1)consumed++;else{remaining++;if(u>0)feeding++;}
   position(i,seconds,point);scale.setScalar(.012*Math.sqrt(1-u));q.setFromAxisAngle(up,i*2.399963+seconds*.6);matrix.compose(point,q,scale);mesh.setMatrixAt(i,matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.visible=remaining>0;
  state={remaining,feeding,consumed,blocked:false};return{...state};
 }
 return{mesh,intake,count,sources:sources.map(v=>v.clone()),setTime,cancel,reset(){if(disposed)throw Error('Absorption study disposed');blocked=false;mesh.visible=false;time=0;state={remaining:count,feeding:0,consumed:0,blocked:false};},sample(i,out){if(!Number.isInteger(i)||i<0||i>=count)throw Error('Unknown stored core');refreshTarget();return position(i,time,out);},state:()=>({...state}),dispose(){if(disposed)return;disposed=true;cancel();mesh.removeFromParent();mesh.dispose();geometry.dispose();material.dispose();}};
}
