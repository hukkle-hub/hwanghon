// Opt-in presentation only. A validated deforming surface owns the socket;
// topology/LOD mismatches fail closed. No combat authority or wall-piercing halo.
import * as T from '../../vendor/three/three.module.js';
import {bindBossSurfaceEmitter} from './boss-emitter.js';
export function createBossSurfaceCore(o,scene,spec,reduced=false){
 const socket=bindBossSurfaceEmitter(o.model,spec);if(!socket)return null;
 const group=new T.Group();group.name='BossSurfaceCore';group.userData.noCam=true;group.visible=false;scene.add(group);
 const material=new T.MeshStandardMaterial({color:0x392715,roughness:.6,metalness:.2,emissive:spec.color??0xffa349,emissiveIntensity:0});
 const crystal=new T.Mesh(new T.OctahedronGeometry(1,0),material);crystal.scale.set(.045,.075,.045);crystal.userData.noCam=true;group.add(crystal);
 const light=new T.PointLight(spec.color??0xffa349,0,.85,2);light.castShadow=false;group.add(light);
 const position=new T.Vector3(),normal=new T.Vector3(),up=new T.Vector3(0,1,0);let alive=false;
 function setAlive(value){alive=!!value;if(!alive){material.emissiveIntensity=0;light.intensity=0;light.visible=false;}}
 function update(now,charge=0){
  socket.worldPosition(position);socket.worldNormal(normal);group.position.copy(position).addScaledVector(normal,.035);group.quaternion.setFromUnitVectors(up,normal);
  group.visible=o.root.visible;setAlive(o.root.visible&&!o.stage?.dying);
  if(alive){const power=.8+.12*Math.sin(now*.004)+Math.max(0,Math.min(1,charge))*.5;material.emissiveIntensity=power;light.visible=true;light.intensity=power*(reduced ? .25 : .65);}
 }
 return{group,crystal,light,socket,update,setAlive,hide(){group.visible=false;setAlive(false);},dispose(){group.removeFromParent();crystal.geometry.dispose();material.dispose();}};
}
