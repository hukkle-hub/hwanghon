// Review-only rigid panel study. Never modifies its source or a previous output.
// The rejected spatial-weight morph stretched connected triangles into sheets.
// This version partitions existing faces and hinges them without edge stretch.
import fs from 'node:fs';
import crypto from 'node:crypto';
const source='art/review/part1/celestial-recovery-study.glb',output=process.argv[2];
if(!output||fs.existsSync(output))throw Error('New candidate output required');
const bytes=fs.readFileSync(source),jn=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+jn)),bin=bytes.subarray(28+jn,28+jn+bytes.readUInt32LE(20+jn)),p=j.meshes[0].primitives[0],node=j.nodes.findIndex(n=>n.name==='Boss_Mesh');
if(p.targets.length!==9||j.animations.length!==11)throw Error('Expected latest11clip/9morph source');
function read(i){const a=j.accessors[i],v=j.bufferViews[a.bufferView],dim={SCALAR:1,VEC2:2,VEC3:3}[a.type],size={5126:4,5125:4,5123:2}[a.componentType];if(v.byteStride||a.sparse)throw Error('Unsupported accessor');return Array.from({length:a.count*dim},(_,k)=>{const q=(v.byteOffset||0)+(a.byteOffset||0)+k*size;return a.componentType===5126?bin.readFloatLE(q):size===4?bin.readUInt32LE(q):bin.readUInt16LE(q);});}
const chunks=[bin];let length=bin.length;
function add(values,type,componentType=5126){const dim={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[type],ArrayType=componentType===5125?Uint32Array:Float32Array,data=Buffer.from(new ArrayType(values).buffer),view=j.bufferViews.length,index=j.accessors.length,min=Array(dim).fill(Infinity),max=Array(dim).fill(-Infinity);for(let i=0;i<values.length;i++){min[i%dim]=Math.min(min[i%dim],values[i]);max[i%dim]=Math.max(max[i%dim],values[i]);}j.bufferViews.push({buffer:0,byteOffset:length,byteLength:data.length});chunks.push(data);length+=data.length;j.accessors.push({bufferView:view,componentType,count:values.length/dim,type,min,max});return index;}
const pos=read(p.attributes.POSITION),indices=read(p.indices),body=indices.slice(),panel=[],selected=[];
for(let i=0;i<indices.length;i+=3){const ids=indices.slice(i,i+3),c=[0,1,2].map(k=>ids.reduce((s,id)=>s+pos[id*3+k]/3,0));
 if(Math.abs(c[0])<.18&&c[1]>2.20&&c[1]<2.78&&c[2]>.18){selected.push(i/3);panel.push(...ids);body[i+1]=body[i+2]=body[i];}
}
if(panel.length<300)throw Error('Storage face selection empty');
// Keep original vertex/triangle numbering for validated nape/intake bindings.
// Selected body faces are degenerate; their sole visible copies are on the panel.
const patchMesh=j.meshes.length,patchNode=j.nodes.length,hingeNode=patchNode+1;
const used=[...new Set(panel)],remap=new Map(used.map((v,i)=>[v,i]));
function compact(attributes){return Object.fromEntries(Object.entries(attributes).map(([key,index])=>{const type=j.accessors[index].type,dim={VEC2:2,VEC3:3}[type],old=read(index);return[key,add(used.flatMap(i=>old.slice(i*dim,i*dim+dim)),type)];}));}
j.meshes.push({...structuredClone(j.meshes[0]),name:'StoragePanel',primitives:[{...structuredClone(p),attributes:compact(p.attributes),targets:p.targets.map(compact),indices:add(panel.map(i=>remap.get(i)),'SCALAR',5125)}]});
p.indices=add(body,'SCALAR',5125);
j.nodes.push({name:'StoragePanel',mesh:patchMesh,translation:[0,-2.77,-.15]},{name:'StorageHinge',translation:[0,2.77,.15],children:[patchNode]});
const parent=j.nodes.find(n=>n.children?.includes(node));if(!parent)throw Error('Missing mesh parent');parent.children.push(hingeNode);
for(const a of j.animations)for(const c of [...a.channels])if(c.target.node===node&&c.target.path==='weights')a.channels.push({...c,target:{...c.target,node:patchNode}});
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const times=Array.from({length:265},(_,i)=>i/60),values=[];
for(const t of times){const angle=-1.35*smooth(0,.75,t)*(1-smooth(3.65,4.4,t));values.push(Math.sin(angle/2),0,0,Math.cos(angle/2));}
j.animations.push({name:'absorb_storage',samplers:[{input:add(times,'SCALAR'),output:add(values,'VEC4'),interpolation:'LINEAR'}],channels:[{sampler:0,target:{node:hingeNode,path:'rotation'}}]});
j.extras={...j.extras,reviewOnly:true,storageStudy:'Rigid existing-face grille partition; border, inner walls, cache-light depletion and four-wing reconstruction unapproved',storagePanelTriangles:selected,storagePanelVertices:used};j.buffers[0].byteLength=length;
let json=Buffer.from(JSON.stringify(j));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);const head=Buffer.alloc(20);head.writeUInt32LE(0x46546c67);head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+length,8);head.writeUInt32LE(json.length,12);head.writeUInt32LE(0x4e4f534a,16);const bh=Buffer.alloc(8);bh.writeUInt32LE(length);bh.writeUInt32LE(0x004e4942,4);const out=Buffer.concat([head,json,bh,...chunks]);fs.writeFileSync(output,out,{flag:'wx'});
console.log(JSON.stringify({source,output,panelTriangles:selected.length,sourceSHA256:crypto.createHash('sha256').update(bytes).digest('hex'),sha256:crypto.createHash('sha256').update(out).digest('hex'),clips:j.animations.length,morphs:p.targets.length,originalBinaryPrefixPreserved:out.subarray(28+json.length,28+json.length+bin.length).equals(bin),approved:false},null,2));
