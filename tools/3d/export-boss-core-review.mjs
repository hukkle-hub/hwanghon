// Legacy crystal-only diagnostic. This proxy omits the current socket housing;
// use core-material-review.html for the complete current original-shader review.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as T from '../../vendor/three/three.module.js';
import {createDeathRehearsal} from './boss-death-rehearsal.mjs';
import {CELESTIAL_CORE_SURFACE} from './celestial-core-surface.mjs';
const base=path.resolve('../../output/bosses-kit-2026-10-13'),body=path.join(base,'settle-v97-runtime-surface'),out=path.resolve(process.argv[2]||path.join(base,'core-v99-final-review'));
if(fs.existsSync(out))throw Error('Refusing to overwrite core review');fs.mkdirSync(out);
const driver='art/review/part1/celestial-recovery-study.glb',old=JSON.parse(fs.readFileSync(path.join(body,'manifest.json'))),r=await createDeathRehearsal({source:driver,skill:'fold',skillAt:1600,coreSurface:CELESTIAL_CORE_SURFACE}),core=r.o.kfx.surfaceCore,frames=[],overlay=[];
function capture(bodyFrame,time){r.scene.updateMatrixWorld(true);const m=core.crystal,positions=[];for(let i=0;i<m.geometry.attributes.position.count;i++){const p=m.getVertexPosition(i,new T.Vector3()).applyMatrix4(m.matrixWorld);positions.push(p.toArray());}const mat=m.material;overlay.push({positions,position:core.group.position.toArray(),color:mat.color.toArray(),emissive:mat.emissive.toArray(),emissiveIntensity:mat.emissiveIntensity,lightIntensity:(core.light?.intensity??0),ownedGlow:r.o.kfx.glow.intensity,rim:r.o.stage.rimK.value});frames.push({...bodyFrame,file:path.relative(out,path.join(body,bodyFrame.file)),time,bodyTime:bodyFrame.time});}
for(let n=0;n<15;n++){core.update(1600+n*1000/30,1);capture(old.frames[0],n/30);}
r.begin();let elapsed=0,maxBodyDifference=0;const m=r.o.model.getObjectByName('Boss_Mesh'),point=new T.Vector3();
for(const f of old.frames){while(f.time-elapsed>1e-9)elapsed=r.step(Math.min(1/120,f.time-elapsed)).time;const binary=fs.readFileSync(path.join(body,f.file));r.scene.updateMatrixWorld(true);for(let i=0;i<m.geometry.attributes.position.count;i+=127){m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld);const expected=new T.Vector3(binary.readFloatLE(i*12),binary.readFloatLE(i*12+8),-binary.readFloatLE(i*12+4));maxBodyDifference=Math.max(maxBodyDifference,point.distanceTo(expected));}capture(f,.5+f.time);}
if(maxBodyDifference>1e-5)throw Error('Completed body surfaces no longer match actual runtime: '+maxBodyDifference);
const manifest={...old,indexFile:path.relative(out,path.join(body,old.indexFile)),frames,method:'Actual production kit/stage and actual nape core geometry/state; completed body surfaces reused and verified. Diagnostic clay/state-color proxy, not original shader/field/mobile acceptance',approved:false,coreReview:{driver:path.resolve(driver),driverSha256:crypto.createHash('sha256').update(fs.readFileSync(driver)).digest('hex'),liveOptIn:false,holdBeforeDeathSeconds:.5,unchangedBodyMaxSampledDifference:maxBodyDifference}};
fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2));fs.writeFileSync(path.join(out,'core.json'),JSON.stringify({indices:Array.from({length:core.crystal.geometry.attributes.position.count},(_,i)=>i),frames:overlay},null,2));console.log(JSON.stringify({out,frames:frames.length,maxBodyDifference,approved:false}));
