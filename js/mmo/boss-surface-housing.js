// Surface-conforming mounting skirt. Every bottom vertex has its own measured
// skin triangle; the rigid upper rim can no longer leave a planar air gap.
import * as T from '../../vendor/three/three.module.js';
import {bindBossSurfaceEmitter} from './boss-emitter.js';
export function bindHousingFeet(model,spec){
 if(!Array.isArray(spec?.housingFeet)||spec.housingFeet.length!==16)return null;
 const feet=spec.housingFeet.map(surface=>bindBossSurfaceEmitter(model,{node:spec.node,surface}));
 return feet.every(Boolean)?feet:null;
}
export function createSurfaceHousing(feet){
 const vertices=new Float32Array(6*8*3),indices=[];
 for(let row=0;row<5;row++)for(let n=0;n<8;n++){
  const a=row*8+n,b=row*8+(n+1)%8,c=a+8,d=b+8;indices.push(a,b,c,b,d,c);
 }
 for(const [row,radius,y]of [[2,.061,-.015],[3,.05,.004],[4,.038,-.005]])for(let n=0;n<8;n++){
  const a=n/8*Math.PI*2,i=(row*8+n)*3;vertices.set([Math.sin(a)*radius,y,Math.cos(a)*radius*1.2],i);
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage));geometry.setIndex(indices);
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0x302a23,roughness:.62,metalness:.55,flatShading:true}));mesh.userData.noCam=true;
 const point=new T.Vector3(),normal=new T.Vector3(),inverse=new T.Matrix4();
 return{mesh,feet,update(){
  mesh.updateWorldMatrix(true,false);inverse.copy(mesh.matrixWorld).invert();
  for(let n=0;n<16;n++){
   feet[n].worldPosition(point);feet[n].worldNormal(normal);
   // Half a millimetre into the skin avoids a raster crack at the shared edge.
   point.addScaledVector(normal,-.0005).applyMatrix4(inverse);point.toArray(vertices,n*3);
   if(n<8)point.toArray(vertices,(40+n)*3);
  }
  geometry.attributes.position.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();
 }};
}
