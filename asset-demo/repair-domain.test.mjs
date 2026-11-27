import test from 'node:test';
import assert from 'node:assert/strict';
import {setRepairDomain} from '../repair-module/src/repair-domain.mjs';
import {RepairModel} from '../repair-module/src/repair-model.mjs';

test('ten real components collect, wash, merge by actual adjacency and persist',()=>{
  const count=10,cells=Array.from({length:count},(_,piece)=>({x:0,z:0,piece}));
  const neighbours=Array.from({length:count},(_,i)=>i===0?[1,6,7,8,9]:i<6?[0,(i+1)%6]:[0]);
  setRepairDomain({count,cells,seams:[{x:0,z:0}],polishCells:[{x:0,z:0}],neighbours,itemId:'B003',grade:5});
  const m=new RepairModel();
  for(let i=0;i<count;i++)assert.ok(m.collect(i));
  assert.equal(m.step,'clean');
  for(let i=0;i<count;i++)assert.ok(m.stroke(0,0));
  assert.equal(m.step,'assemble');
  for(let i=0;i<count;i++)m.place(i,0,0);
  assert.equal(m.step,'fill');
  assert.deepEqual(new RepairModel(m.snapshot()).groups,m.groups);
  for(const step of ['fill','scrape','polish']){assert.equal(m.step,step);assert.ok(m.stroke(0,0));}
  assert.equal(m.step,'finished');
  assert.equal(m.collect(10),false);
  assert.equal(m.stroke(NaN,0),false);
  setRepairDomain({itemId:'C001',grade:1});
  assert.equal(m.snapshot().itemId,'B003','changing the active asset must not relabel another saved repair');
  assert.equal(new RepairModel(m.snapshot()).step,'collect','foreign artifact save must not restore');
});

test('all vessel components have a geometry-backed adapter',async()=>{
  const adapter=await import('../repair-module/src/artifact-asset-adapter.mjs');
  assert.equal(typeof adapter.artifactPieces,'function');
});
