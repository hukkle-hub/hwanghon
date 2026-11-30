// QA adapter around the production kit/mixer/stage call order. Never registers a model.
import fs from 'node:fs';
import * as T from '../../vendor/three/three.module.js';
import {GLTFLoader} from '../../vendor/three/GLTFLoader.js';
import {createBossStage} from '../../js/mmo/boss-stage.js';
import {setupKitMotion,applyKitAction,prepareKitMotion,updateKitMotion} from '../../js/mmo/kit-motion.js';
import {addWindRig} from '../../js/mmo/windup.js';
import {surfaceBounds} from './boss-close-review.mjs';
import KIT from '../../server/field-boss-kit.cjs';
function stageDocument(){const ids=new Map();function element(){const e={style:{},dataset:{},children:[],hidden:false,innerHTML:'',textContent:'',get id(){return this._id;},set id(v){this._id=v;ids.set(v,this);},appendChild(c){this.children.push(c);return c;},getContext:()=>null,classList:{add(){},remove(){},toggle(){}}};return e;}return{head:element(),body:element(),createElement:element,getElementById:id=>ids.get(id)||null};}
export async function createDeathRehearsal({source='art/review/part1/celestial-recovery-study.glb',skill='dive',skillAt=1800,coreSurface=null}={}){
 const bytes=fs.readFileSync(source),loader=new GLTFLoader();loader.register(()=>({name:'qa-no-textures',loadTexture:()=>Promise.resolve(new T.Texture())}));const gl=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),''),scene=new T.Scene(),root=new T.Group(),model=gl.scene;
 const bounds=surfaceBounds(model),baseY=-bounds.min.y,h=bounds.max.y-bounds.min.y;model.position.y=baseY;root.position.y=3.4;root.add(model);scene.add(root);
 const o={b:{id:'celestial2',name:'셀레스티얼 검수',fly:3.4},root,model,h};setupKitMotion(o,gl,model,scene,coreSurface?{...KIT.KITS.celestial2,coreSurface}:KIT.KITS.celestial2);addWindRig(T,o);
 const cam=new T.PerspectiveCamera(60,4/3,.01,500),stage=createBossStage({THREE:T,scene,cam,doc:stageDocument(),player:()=>new T.Vector3(0,0,100),sfx:()=>null});stage.attach(o);
 // Complete idle fade before establishing an authoritative paused attack sample.
 o.mixer.update(.2);const a={motion:'skill',skill,seq:7,startedAt:0,endsAt:10000,x:0,z:0,fromX:0,fromZ:0,yaw:0,shift:0};applyKitAction(o,a,skillAt);prepareKitMotion(o,skillAt);o.mixer.update(.2);updateKitMotion(o,.2,skillAt);scene.updateMatrixWorld(true);
 const before=surfaceBounds(model);let time=0,removed=false;
 function sample(){const b=surfaceBounds(model);return{time,low:b.min.y,high:b.max.y,rootY:root.position.y,modelY:model.position.y,clipTime:o.mixer.clipAction(o.deathClip).time,removed};}
 return{T,gl,scene,o,stage,before,baseY,begin(){stage.death(o,()=>{removed=true;root.visible=false;});return sample();},step(dt){time+=dt;const now=skillAt+time*1000;prepareKitMotion(o,now);o.mixer.update(dt);updateKitMotion(o,dt,now);stage.tick(dt,now);scene.updateMatrixWorld(true);return sample();},sample};
}
if(process.argv[1]&&new URL(import.meta.url).pathname.toLowerCase().endsWith(process.argv[1].replaceAll('\\','/').split('/').at(-1).toLowerCase())){
 const rows=[];for(const [skill,skillAt]of [['dive',500],['dive',1800],['gust',1000],['fold',1600]]){const r=await createDeathRehearsal({skill,skillAt}),samples=[r.begin()];let lowest=samples[0].low;for(let i=1;i<=Math.floor(r.o.stage.dying.timing.motion*120);i++){const s=r.step(1/120);lowest=Math.min(lowest,s.low);if([1,10,22,48,132,204,444].includes(i))samples.push(s);}rows.push({skill,skillAt,before:r.before.min.y,lowestBeforeDissolve:lowest,samples});}console.log(JSON.stringify(rows,null,2));
}
