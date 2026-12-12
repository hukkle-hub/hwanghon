// Opt-in presentation only. A validated deforming surface owns the socket;
// topology/LOD mismatches fail closed. No combat authority or wall-piercing halo.
import * as T from '../../vendor/three/three.module.js';
import {bindBossSurfaceEmitter} from './boss-emitter.js';
export function createBossSurfaceCore(o,scene,spec,reduced=false){
 const socket=bindBossSurfaceEmitter(o.model,spec);if(!socket)return null;
 const group=new T.Group();group.name='BossSurfaceCore';group.userData.noCam=true;group.visible=false;scene.add(group);
 const material=new T.MeshStandardMaterial({color:0x8d4e15,roughness:.38,metalness:.15,emissive:spec.color??0xffa349,emissiveIntensity:0,flatShading:true});
 // A shallow inset gem and an opaque socket instead of a floating spike.
 // Local Y is the measured surface normal; the socket base meets that surface.
 const crystal=new T.Mesh(new T.OctahedronGeometry(1,0),material);crystal.scale.set(.036,.026,.048);crystal.position.y=-.005;crystal.userData.noCam=true;group.add(crystal);
 const profile=[[.038,-.025],[.056,-.030],[.061,-.015],[.05,.004],[.038,-.005]].map(p=>new T.Vector2(...p));
 const housing=new T.Mesh(new T.LatheGeometry(profile,8),new T.MeshStandardMaterial({color:0x302a23,roughness:.62,metalness:.55,flatShading:true}));
 housing.scale.z=1.2;housing.userData.noCam=true;group.add(housing);
 // Emission is depth-tested surface radiance. Do not add an unshadowed light
 // which illuminates across walls, or another per-actor shadow-map budget.
 const light=null;
 const position=new T.Vector3(),normal=new T.Vector3(),up=new T.Vector3(0,1,0);let alive=false;
 function setAlive(value){alive=!!value;if(!alive)material.emissiveIntensity=0;}
 function update(now,charge=0){
  socket.worldPosition(position);socket.worldNormal(normal);group.position.copy(position).addScaledVector(normal,.035);group.quaternion.setFromUnitVectors(up,normal);
  group.visible=o.root.visible;setAlive(o.root.visible&&!o.stage?.dying);
  if(alive)material.emissiveIntensity=.20+.025*Math.sin(now*.004)+Math.max(0,Math.min(1,charge))*.12;
 }
 return{group,crystal,housing,light,socket,update,setAlive,hide(){group.visible=false;setAlive(false);},dispose(){group.removeFromParent();crystal.geometry.dispose();material.dispose();housing.geometry.dispose();housing.material.dispose();}};
}
