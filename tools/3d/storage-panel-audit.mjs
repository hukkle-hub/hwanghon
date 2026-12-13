// Actual indexed-mesh checks. Numeric success never grants visual approval.
import fs from 'node:fs';
import * as T from '../../vendor/three/three.module.js';
import {GLTFLoader} from '../../vendor/three/GLTFLoader.js';
import {createReviewPoser} from './boss-close-review.mjs';
export async function loadStorageStudy(path){
 const bytes=fs.readFileSync(path),n=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+n));
 const loader=new GLTFLoader();loader.register(()=>({name:'qa-no-textures',loadTexture:()=>Promise.resolve(new T.Texture())}));
 const gl=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 return{...gl,json,bytes,bin:bytes.subarray(28+n),pose:createReviewPoser(gl.scene,gl.animations)};
}
export function maximumTriangleEdgeStrain(mesh,poseA,poseB){
 const ids=mesh.geometry.index,rest=[],a=new T.Vector3(),b=new T.Vector3();
 poseA();mesh.updateWorldMatrix(true,false);
 for(let i=0;i<ids.count;i+=3)for(let k=0;k<3;k++){
  mesh.getVertexPosition(ids.getX(i+k),a).applyMatrix4(mesh.matrixWorld);mesh.getVertexPosition(ids.getX(i+(k+1)%3),b).applyMatrix4(mesh.matrixWorld);rest.push(a.distanceTo(b));
 }
 poseB();mesh.updateWorldMatrix(true,false);let max=0,at=-1;
 for(let i=0,r=0;i<ids.count;i+=3)for(let k=0;k<3;k++,r++){
  if(rest[r]<1e-7)continue;mesh.getVertexPosition(ids.getX(i+k),a).applyMatrix4(mesh.matrixWorld);mesh.getVertexPosition(ids.getX(i+(k+1)%3),b).applyMatrix4(mesh.matrixWorld);
  const strain=Math.abs(a.distanceTo(b)/rest[r]-1);if(strain>max){max=strain;at=i/3;}
 }
 return{maxRelativeEdgeChange:max,triangle:at};
}
export function partitionCutEdges(source,selected){
 const index=source.geometry.index,edge=new Map(),chosen=new Set(selected);
 for(let i=0;i<index.count;i+=3)for(let k=0;k<3;k++){
  const a=index.getX(i+k),b=index.getX(i+(k+1)%3),key=a<b?a+','+b:b+','+a;
  const value=edge.get(key)||[0,0];value[chosen.has(i/3)?0:1]++;edge.set(key,value);
 }
 return[...edge.entries()].filter(([,v])=>v[0]>0&&v[1]>0).map(([key])=>key.split(',').map(Number));
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/storage-panel-audit.mjs')){
 const source=await loadStorageStudy('art/review/part1/celestial-recovery-study.glb'),candidate=await loadStorageStudy(process.argv[2]),panel=candidate.scene.getObjectByName('StoragePanel'),body=source.scene.getObjectByName('Boss_Mesh');
 const report={candidate:process.argv[2],clips:candidate.animations.map(c=>c.name),panelTriangles:panel.geometry.index.count/3,
  edge:maximumTriangleEdgeStrain(panel,()=>candidate.pose('absorb_storage',0),()=>candidate.pose('absorb_storage',.75)),
  uncappedCutEdges:partitionCutEdges(body,candidate.json.extras.storagePanelTriangles).length,
  visualApproval:false,reason:'Rigid partition avoids stretched triangles, but exposed cut edges and an open-through cavity still fail enlarged visual review. No game registration.'};
 if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2),{flag:'wx'});console.log(JSON.stringify(report,null,2));
}
