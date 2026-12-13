// Inspect welded components and cache-front topology without modifying the GLB.
import fs from 'node:fs';
const source='art/review/part1/celestial-recovery-study.glb',b=fs.readFileSync(source),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n),p=j.meshes[0].primitives[0];
function read(i){const a=j.accessors[i],v=j.bufferViews[a.bufferView],dim={SCALAR:1,VEC3:3}[a.type],size={5126:4,5125:4,5123:2}[a.componentType];return Array.from({length:a.count*dim},(_,k)=>{const q=(v.byteOffset||0)+(a.byteOffset||0)+k*size;return a.componentType===5126?bin.readFloatLE(q):size===4?bin.readUInt32LE(q):bin.readUInt16LE(q);});}
const pos=read(p.attributes.POSITION),indices=read(p.indices),parent=Array.from({length:pos.length/3},(_,i)=>i),find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;},join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a;},weld=new Map();
for(let i=0;i<parent.length;i++){const key=pos.slice(i*3,i*3+3).map(x=>Math.round(x/1e-5)).join(',');if(weld.has(key))join(i,weld.get(key));else weld.set(key,i);}
for(let i=0;i<indices.length;i+=3){join(indices[i],indices[i+1]);join(indices[i],indices[i+2]);}
const components=new Map();for(let i=0;i<parent.length;i++){const key=find(i);if(!components.has(key))components.set(key,[]);components.get(key).push(i);}
const rows=[...components.values()].map(ids=>{const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const i of ids)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],pos[i*3+k]);hi[k]=Math.max(hi[k],pos[i*3+k]);}return{vertices:ids.length,lo,hi,ids};}).sort((a,b)=>b.vertices-a.vertices);
const report={source,vertices:parent.length,components:rows.length,largest:rows.slice(0,24).map(({ids,...r})=>r)};
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2),{flag:'wx'});console.log(JSON.stringify(report));
