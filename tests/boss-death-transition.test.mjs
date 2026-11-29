import test from 'node:test';
import assert from 'node:assert/strict';
import {createDeathRehearsal} from '../tools/3d/boss-death-rehearsal.mjs';
function points(r){const out=[];r.scene.updateMatrixWorld(true);r.o.model.traverse(m=>{if(m.isMesh)for(let i=0;i<m.geometry.attributes.position.count;i+=127)out.push(m.getVertexPosition(i,new r.T.Vector3()).applyMatrix4(m.matrixWorld));});return out;}
test('actual authored surface survives skill-to-death handoff and reaches ground before dissolve',async t=>{
 const rows=[];
 for(const [skill,skillAt]of [['dive',500],['dive',1800],['gust',1000],['fold',1600]]){
  const r=await createDeathRehearsal({skill,skillAt}),before=points(r),first=r.begin(),after=points(r),snap=Math.max(...before.map((v,i)=>v.distanceTo(after[i])));
  assert.ok(snap<1e-6,`${skill}@${skillAt} reset the actual surface to bind/death pose at handoff: ${snap}m`);
  let low=first.low,atLanding=null;
  for(let i=1;i<=Math.floor(r.o.stage.dying.timing.motion*120);i++){const s=r.step(1/120);low=Math.min(low,s.low);assert.ok(s.low>=-.002,`${skill}@${skillAt} penetrated during death: ${s.low} at ${s.time}`);if(i===132)atLanding=s;}
  assert.ok(Math.abs(atLanding.low)<.002,'landed skeleton and actual surface disagree');assert.equal(r.sample().removed,false,'authored motion removed before completion');
  rows.push({skill,skillAt,snap,lowest:low,landedAt:atLanding.time});
 }
 t.diagnostic(JSON.stringify(rows));
});
