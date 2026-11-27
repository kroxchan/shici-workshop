import test from 'node:test';
import assert from 'node:assert/strict';
import {RepairModel,cells} from './repair-model.mjs';
import {createCleanAtlas,paintSoil} from './clean-surface.mjs';
const atlas=createCleanAtlas(128);
test('clean shard has no remaining soil pixels while other shards stay dirty',()=>{
  const depth=cells.map(c=>c.piece===0?1:0),data=new Uint8ClampedArray(128*128*4);
  paintSoil(data,atlas,depth,0);
  assert.equal(data.some((v,i)=>i%4===3&&v>0),false);
  paintSoil(data,atlas,depth,1);
  assert.ok(data.some((v,i)=>i%4===3&&v>0));
  const rim=Array.from(atlas.owners).filter((i,p)=>{
    const x=(p%128+.5-64)/128*3.3,z=(64-Math.floor(p/128)-.5)/128*3.3;
    return Math.hypot(x,z)>1.55&&Math.hypot(x,z)<1.58;
  });
  assert.ok(rim.length>0&&rim.every(i=>i>=0),'all visible rim pixels must have owners');
});
test('dirty edge blocks completion and remains visible; partial cleaning survives reload',()=>{
  const m=new RepairModel();for(let i=0;i<6;i++)m.collect(i);
  const edges=cells.flatMap((c,i)=>c.piece===0&&Math.hypot(c.x,c.z)>1.35?[i]:[]).slice(0,12);
  const edge=edges[0];
  m.cleanDepth=cells.map((c,i)=>c.piece===0&&!edges.includes(i)?1:0);
  m.clean=m.cleanDepth.map(d=>d===1);
  m.stroke(cells[edge].x,cells[edge].z,.025,.2);
  assert.equal(m.active,0);assert.ok(m.progress<1);
  const data=paintSoil(new Uint8ClampedArray(128*128*4),atlas,m.cleanDepth,0);
  assert.ok(data.some((v,i)=>i%4===3&&v>0));
  assert.deepEqual(new RepairModel(m.snapshot()).cleanDepth,m.cleanDepth);
  for(const i of edges)m.stroke(cells[i].x,cells[i].z,.025,1);
  assert.equal(m.active,1);
});
test('old saves migrate and invalid depths are rejected',()=>{
  const m=new RepairModel();for(let i=0;i<6;i++)m.collect(i);
  const old=m.snapshot();old.version=1;delete old.cleanDepth;
  old.clean[0]=true;
  assert.equal(new RepairModel(old).cleanDepth[0],1);
  for(const invalid of [NaN,Infinity,-.1,1.1]){
    const saved=m.snapshot();saved.cleanDepth[0]=invalid;
    assert.equal(new RepairModel(saved).step,'collect');
  }
});
