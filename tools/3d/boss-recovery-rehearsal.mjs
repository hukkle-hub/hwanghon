// Actual production kit/mixer call order, with an explicit QA down -> hold -> getup timeline.
// This does not add a server knockdown rule or register a candidate in the game.
import fs from 'node:fs';
import * as T from '../../vendor/three/three.module.js';
import {GLTFLoader} from '../../vendor/three/GLTFLoader.js';
import {setupKitMotion,applyKitAction,prepareKitMotion,updateKitMotion} from '../../js/mmo/kit-motion.js';
import {addWindRig} from '../../js/mmo/windup.js';
import {surfaceBounds} from './boss-close-review.mjs';
import KIT from '../../server/field-boss-kit.cjs';
export async function createRecoveryRehearsal({source='art/review/part1/celestial-recovery-study.glb'}={}){
 const bytes=fs.readFileSync(source),loader=new GLTFLoader();loader.register(()=>({name:'skip-textures',loadTexture:()=>Promise.resolve(new T.Texture())}));const gl=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),''),model=gl.scene,scene=new T.Scene(),root=new T.Group(),b=surfaceBounds(model);model.position.y=-b.min.y;root.position.y=3.4;root.add(model);scene.add(root);
 const o={b:{id:'celestial2',fly:3.4},root,model,h:b.max.y-b.min.y};setupKitMotion(o,gl,model,scene,KIT.KITS.celestial2);addWindRig(T,o);o.mixer.update(.2);let time=0,phase=0;
 const action=(motion,seq,startedAt)=>({motion,seq,startedAt,x:0,z:0,yaw:0});
 function sample(){scene.updateMatrixWorld(true);const b=surfaceBounds(model);return{time,low:b.min.y,high:b.max.y,rootY:root.position.y,modelY:model.position.y,motion:o.netAct?.motion,clipTime:o.kfx.clip.time};}
 return{T,gl,scene,o,duration:4.4,begin(){applyKitAction(o,action('down',1,0),0);return sample();},step(dt){time+=dt;const now=time*1000;if(!phase&&now>=2000-1e-6){phase=1;applyKitAction(o,action('getup',2,2000),now);}if(phase===1&&now>=4100-1e-6){phase=2;applyKitAction(o,action('idle',3,4100),now);}prepareKitMotion(o,now);o.mixer.update(dt);updateKitMotion(o,dt,now);scene.updateMatrixWorld(true);return sample();},sample};
}
