// Measure the upper storage intake on the original surface; no asset rewrite.
import fs from 'node:fs';
import * as T from '../../vendor/three/three.module.js';
import {GLTFLoader} from '../../vendor/three/GLTFLoader.js';
const out=process.argv[2];if(!out||fs.existsSync(out))throw Error('New measurement output required');
const bytes=fs.readFileSync('art/review/part1/celestial-recovery-study.glb'),loader=new GLTFLoader();loader.register(()=>({name:'qa-no-textures',loadTexture:()=>Promise.resolve(new T.Texture())}));
const gl=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),''),mesh=gl.scene.getObjectByName('Boss_Mesh'),g=mesh.geometry,target=new T.Vector3(0,2.95,.2),tri=new T.Triangle(),point=new T.Vector3(),normal=new T.Vector3(),w=new T.Vector3();let best;
mesh.updateWorldMatrix(true,false);
for(let n=0;n<g.index.count/3;n++){
 const ids=[0,1,2].map(i=>g.index.getX(n*3+i));[tri.a,tri.b,tri.c].forEach((v,i)=>mesh.getVertexPosition(ids[i],v));
 if(tri.getNormal(normal).z<.25)continue;tri.closestPointToPoint(target,point);const distance=point.distanceTo(target);if(best&&distance>=best.distance)continue;
 tri.getBarycoord(point,w);const weights=w.toArray().map(v=>Math.max(0,Math.min(1,v))),sum=weights.reduce((a,b)=>a+b,0);
 best={distance,point:point.toArray(),normal:normal.toArray(),spec:{node:mesh.name,surface:{triangle:n,vertexCount:g.attributes.position.count,vertices:ids,weights:weights.map(v=>v/sum),rest:ids.map(i=>new T.Vector3().fromBufferAttribute(g.attributes.position,i).toArray())}}};
}
if(!best||best.distance>.1)throw Error('Storage intake not found');fs.writeFileSync(out,JSON.stringify(best,null,2));console.log(JSON.stringify(best));
