// Grounded phase-one knockdown/recovery. Source and completed death are immutable.
import fs from 'node:fs';
import crypto from 'node:crypto';
import * as T from '../../vendor/three/three.module.js';
const source='art/review/part1/celestial-settle-study.glb',output='art/review/part1/celestial-recovery-study.glb';
const bytes=fs.readFileSync(source),jn=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+jn)),bin=bytes.subarray(28+jn,28+jn+bytes.readUInt32LE(20+jn));
if(fs.existsSync(output))throw Error('Refusing to overwrite recovery candidate');
const p=j.meshes[0].primitives[0],mesh=j.nodes.findIndex(n=>n.name==='Boss_Mesh'),pivot=j.nodes.findIndex(n=>n.name==='KitMechanicalMotion');
if(p.targets.length!==9||j.animations.some(a=>a.name==='down'||a.name==='getup'))throw Error('Unexpected recovery source');
function read(index){const a=j.accessors[index],v=j.bufferViews[a.bufferView],dim={SCALAR:1,VEC3:3,VEC4:4}[a.type];if(a.componentType!==5126||v.byteStride)throw Error('Unsupported accessor');return Array.from({length:a.count*dim},(_,i)=>bin.readFloatLE((v.byteOffset||0)+(a.byteOffset||0)+i*4));}
const chunks=[bin];let length=bin.length;
function add(values,type){const dim={SCALAR:1,VEC3:3,VEC4:4}[type],data=Buffer.from(new Float32Array(values).buffer),view=j.bufferViews.length,index=j.accessors.length,min=Array(dim).fill(Infinity),max=Array(dim).fill(-Infinity);values.forEach((v,i)=>{min[i%dim]=Math.min(min[i%dim],v);max[i%dim]=Math.max(max[i%dim],v);});j.bufferViews.push({buffer:0,byteOffset:length,byteLength:data.length});chunks.push(data);length+=data.length;j.accessors.push({bufferView:view,componentType:5126,count:values.length/dim,type,min,max});return index;}
const pos=read(p.attributes.POSITION),morphs=p.targets.map(t=>read(t.POSITION)),smooth=u=>u*u*(3-2*u);
function curve(keys,t){if(t<=keys[0][0])return keys[0].slice(1);for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){const a=keys[i-1],b=keys[i],u=smooth((t-a[0])/(b[0]-a[0]));return a.slice(1).map((v,k)=>v+(b[k+1]-v)*u);}return keys.at(-1).slice(1);}
// Stay alert on the wings/appendages rather than relaxing into the dead pose.
const downW=[.52,0,.36,0,.82,0,0,0,0],downR=[1.27,.10,.14];
const defs={
 down:{w:[[0,0,0,0,0,0,0,0,0,0],[.16,.25,0,.05,0,.12,0,0,0,0],[.48,0,.55,.52,0,.5,0,0,0,0],[.90,...downW],[1.35,...downW]],r:[[0,0,0,0],[.16,.12,.02,-.08],[.48,.62,.06,-.14],[.90,...downR],[1.35,...downR]]},
 // A fresh wing drive and appendage load precede lifting the trunk. This is
 // authored separately from down, not a backwards death/fall playback.
 getup:{w:[[0,...downW],[.22,.68,0,.42,0,1,0,0,0,0],[.48,0,.90,0,.64,1,0,0,0,0],[.90,.2,0,0,.85,.65,0,0,0,0],[1.35,.35,0,.32,0,.18,0,0,0,0],[1.65,0,.45,0,.45,0,0,0,0,0],[2.10,0,0,0,0,0,0,0,0,0]],r:[[0,...downR],[.22,1.30,.10,.12],[.48,1.20,.08,.06],[.90,.78,.04,-.02],[1.35,.22,-.02,-.06],[1.65,-.04,0,.01],[2.10,0,0,0]]}
};
for(const[name,def]of Object.entries(defs)){
 const duration=def.w.at(-1)[0],times=[...new Set([...Array.from({length:Math.ceil(duration*240)+1},(_,i)=>Math.min(i/240,duration)),...def.w.map(k=>k[0]),...def.r.map(k=>k[0])])].sort((a,b)=>a-b),ws=[],qs=[],translations=[],point=new T.Vector3();
 for(const t of times){const w=curve(def.w,t),q=new T.Quaternion().setFromEuler(new T.Euler(...curve(def.r,t)));let low=Infinity;for(let i=0;i<pos.length;i+=3){point.fromArray(pos,i);for(let k=0;k<9;k++){point.x+=morphs[k][i]*w[k];point.y+=morphs[k][i+1]*w[k];point.z+=morphs[k][i+2]*w[k];}low=Math.min(low,point.applyQuaternion(q).y);}ws.push(...w);qs.push(...q.toArray());translations.push(0,-low-.00028885697247460485,0);}
 const input=add(times,'SCALAR');j.animations.push({name,samplers:[{input,output:add(ws,'SCALAR'),interpolation:'LINEAR'},{input,output:add(qs,'VEC4'),interpolation:'LINEAR'},{input,output:add(translations,'VEC3'),interpolation:'LINEAR'}],channels:[{sampler:0,target:{node:mesh,path:'weights'}},{sampler:1,target:{node:pivot,path:'rotation'}},{sampler:2,target:{node:pivot,path:'translation'}}]});
}
j.extras={...j.extras,reviewOnly:true,recoveryStudy:'phase-one grounded knockdown, wing/appendage brace then asymmetric push-up; flight height owned by runtime; not live approval'};j.buffers[0].byteLength=length;
let json=Buffer.from(JSON.stringify(j));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+length,8);header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);const bh=Buffer.alloc(8);bh.writeUInt32LE(length);bh.writeUInt32LE(0x004e4942,4);const out=Buffer.concat([header,json,bh,...chunks]);fs.writeFileSync(output,out,{flag:'wx'});
console.log(JSON.stringify({source,output,sourceSha256:crypto.createHash('sha256').update(bytes).digest('hex'),sha256:crypto.createHash('sha256').update(out).digest('hex'),clips:j.animations.map(a=>a.name),approved:false},null,2));
