// Offline measurement only: bind a socket's inner/outer footprint to the actual
// rest surface. No asset, animation, texture or combat data is rewritten.
import fs from 'node:fs';
import * as T from '../../vendor/three/three.module.js';
import {GLTFLoader} from '../../vendor/three/GLTFLoader.js';
import {bindBossSurfaceEmitter} from '../../js/mmo/boss-emitter.js';
import {CELESTIAL_CORE_SURFACE as spec} from './celestial-core-surface.mjs';
const out=process.argv[2];if(!out||fs.existsSync(out))throw Error('New output file required');
const source='art/review/part1/celestial-recovery-study.glb',bytes=fs.readFileSync(source),loader=new GLTFLoader();
loader.register(()=>({name:'qa-no-textures',loadTexture:()=>Promise.resolve(new T.Texture())}));
const gl=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),''),socket=bindBossSurfaceEmitter(gl.scene,spec);
const centre=socket.worldPosition(new T.Vector3()),normal=socket.worldNormal(new T.Vector3()),basis=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),normal),mesh=socket.node,g=mesh.geometry,index=g.index,p=g.attributes.position;
const triangle=new T.Triangle(),q=new T.Vector3(),bary=new T.Vector3(),feet=[];
for(const radius of [.038,.056])for(let segment=0;segment<8;segment++){
 const angle=segment/8*Math.PI*2,target=new T.Vector3(Math.sin(angle)*radius,0,Math.cos(angle)*radius*1.2).applyQuaternion(basis).add(centre);
 let best=null;
 for(let n=0;n<index.count/3;n++){
  const ids=[0,1,2].map(i=>index.getX(n*3+i));
  [triangle.a,triangle.b,triangle.c].forEach((v,i)=>mesh.getVertexPosition(ids[i],v).applyMatrix4(mesh.matrixWorld));
  // Opposite-facing nearby armour must not pull a mount across the neck.
  if(triangle.getNormal(q).dot(normal)<.1)continue;
  triangle.closestPointToPoint(target,q);const distance=q.distanceTo(target);if(best&&distance>=best.distance)continue;
  triangle.getBarycoord(q,bary);const weights=bary.toArray().map(w=>Math.max(0,Math.min(1,w))),sum=weights.reduce((a,b)=>a+b,0);
  best={distance,point:q.toArray(),triangle:n,vertexCount:p.count,vertices:ids,weights:weights.map(w=>w/sum),rest:ids.map(i=>new T.Vector3().fromBufferAttribute(p,i).toArray())};
 }
 if(!best||best.distance>.07)throw Error('Footprint misses local surface: '+segment+' '+best?.distance);
 feet.push({radius,segment,...best});
}
fs.writeFileSync(out,JSON.stringify({source,centre:centre.toArray(),normal:normal.toArray(),feet},null,2));
console.log(JSON.stringify({out,maxGap:Math.max(...feet.map(f=>f.distance)),triangles:feet.map(f=>f.triangle)}));
