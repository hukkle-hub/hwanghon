// Review-only continuation: release the braced lower appendages after contact.
// Preserve source, torso/head support, attacks and existing independent arm release.
import fs from 'node:fs';
import crypto from 'node:crypto';
import * as T from '../../vendor/three/three.module.js';
const source='art/review/part1/celestial-rest-study.glb',output='art/review/part1/celestial-settle-study.glb';
const bytes=fs.readFileSync(source),jn=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+jn)),bin=bytes.subarray(28+jn,28+jn+bytes.readUInt32LE(20+jn));
const p=j.meshes[0].primitives[0];
if(p.targets.length!==7)throw Error('Expected latest independent-arm rest source');
if(fs.existsSync(output))throw Error('Refusing to overwrite a settle candidate');
function read(index){const a=j.accessors[index],v=j.bufferViews[a.bufferView],dim={SCALAR:1,VEC3:3,VEC4:4}[a.type],size=a.componentType===5123?2:4;return Array.from({length:a.count*dim},(_,i)=>{const off=(v.byteOffset||0)+(a.byteOffset||0)+Math.floor(i/dim)*(v.byteStride||dim*size)+i%dim*size;return a.componentType===5126?bin.readFloatLE(off):size===2?bin.readUInt16LE(off):bin.readUInt32LE(off);});}
const chunks=[bin];let length=bin.length;
function add(values,type){const dim={SCALAR:1,VEC3:3,VEC4:4}[type],data=Buffer.from(new Float32Array(values).buffer),view=j.bufferViews.length,index=j.accessors.length,min=Array(dim).fill(Infinity),max=Array(dim).fill(-Infinity);values.forEach((v,i)=>{min[i%dim]=Math.min(min[i%dim],v);max[i%dim]=Math.max(max[i%dim],v);});j.bufferViews.push({buffer:0,byteOffset:length,byteLength:data.length});chunks.push(data);length+=data.length;j.accessors.push({bufferView:view,componentType:5126,count:values.length/dim,type,min,max});return index;}
const pos=read(p.attributes.POSITION),ix=read(p.indices),oldMorphs=p.targets.map(t=>read(t.POSITION)),smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u);},axis=new T.Vector3(1,0,0);
const death=j.animations.find(a=>a.name==='death'),wc=death.channels.find(c=>c.target.path==='weights'),rc=death.channels.find(c=>c.target.path==='rotation'),tc=death.channels.find(c=>c.target.path==='translation'),ws=death.samplers[wc.sampler],times=read(ws.input),weights=read(ws.output),qs=read(death.samplers[rc.sampler].output),translations=read(death.samplers[tc.sampler].output);
function normals(positions){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(ix);g.computeVertexNormals();const n=Array.from(g.attributes.normal.array);g.dispose();return n;}
const settled=pos.map((v,i)=>v+oldMorphs.reduce((sum,m,k)=>sum+m[i]*weights.at(-7+k),0)),baseNormals=normals(settled),deltas=[];
for(const sign of [-1,1]){
 const delta=[];
 for(let i=0;i<pos.length;i+=3){const[x,y,z]=pos.slice(i,i+3),leg=(1-smooth(1.12,1.65,y))*(1-smooth(.24,.48,Math.abs(x))),gate=x*sign>0?smooth(0,.015,Math.abs(x)):0;
  const bend=angle=>new T.Vector3(x,y-1.25,z).applyAxisAngle(axis,angle).add(new T.Vector3(0,1.25,0));
  const before=bend(leg*.78),after=bend(leg*(.78+(.03-.78)*gate));delta.push(after.x-before.x,after.y-before.y,after.z-before.z);
 }
 const n=normals(settled.map((v,i)=>v+delta[i]));p.targets.push({POSITION:add(delta,'VEC3'),NORMAL:add(n.map((v,i)=>v-baseNormals[i]),'VEC3')});deltas.push(delta);
}
j.meshes[0].weights=Array(9).fill(0);j.meshes[0].extras.targetNames.push('LeftLegRelease','RightLegRelease');
const point=new T.Vector3(),direction=new T.Vector3(),expanded=[];let finalCaps;
for(let k=0;k<times.length;k++){
 const w=weights.slice(k*7,k*7+7),q=new T.Quaternion().fromArray(qs,k*4),caps=[1,1];
 // Contact caps are per appendage: never lift the torso to make a foot fit.
 for(let i=0;i<pos.length;i+=3){point.fromArray(pos,i);for(let n=0;n<7;n++){point.x+=oldMorphs[n][i]*w[n];point.y+=oldMorphs[n][i+1]*w[n];point.z+=oldMorphs[n][i+2]*w[n];}const y=point.applyQuaternion(q).y+translations[k*3+1];for(let s=0;s<2;s++){const dy=direction.fromArray(deltas[s],i).applyQuaternion(q).y;if(dy<0)caps[s]=Math.min(caps[s],Math.max(0,(y+.00028885697247460485)/-dy));}}
 w.push(caps[0]*smooth(1.65,2.30,times[k]),caps[1]*smooth(1.85,2.50,times[k]));expanded.push(...w);if(k===times.length-1)finalCaps=caps;
}
ws.output=add(expanded,'SCALAR');
for(const a of j.animations)if(a!==death)for(const c of a.channels)if(c.target.path==='weights'){const s=a.samplers[c.sampler],old=read(s.output),out=[];for(let i=0;i<old.length;i+=7)out.push(...old.slice(i,i+7),0,0);s.output=add(out,'SCALAR');}
j.extras={...j.extras,reviewOnly:true,legSettleStudy:'independent post-contact lower appendage release; original torso/head/wing/arm support retained; not live approval',legRelease:{left:[1.65,2.30],right:[1.85,2.50],finalCaps}};j.buffers[0].byteLength=length;
let json=Buffer.from(JSON.stringify(j));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+length,8);header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);const bh=Buffer.alloc(8);bh.writeUInt32LE(length);bh.writeUInt32LE(0x004e4942,4);const out=Buffer.concat([header,json,bh,...chunks]);fs.writeFileSync(output,out,{flag:'wx'});
console.log(JSON.stringify({source,output,sourceSha256:crypto.createHash('sha256').update(bytes).digest('hex'),sha256:crypto.createHash('sha256').update(out).digest('hex'),finalCaps,clips:j.animations.map(a=>a.name),approved:false},null,2));
