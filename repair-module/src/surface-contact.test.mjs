import test from 'node:test';
import assert from 'node:assert/strict';
import {setRepairDomain} from './repair-domain.mjs';
import {RepairModel} from './repair-model.mjs';

test('surface contacts clean only the active shard and preserve partial saves',()=>{
  setRepairDomain({count:2,itemId:'T002',grade:2,cells:[{x:2,z:2,piece:0},{x:0,z:0,piece:1}],
    seams:[{x:0,z:0}],polishCells:[{x:2,z:2,y:0,piece:0}]});
  const model=new RepairModel();model.collect(0);model.collect(1);
  assert.equal(model.surfaceStroke([0],0,22),false);
  assert.equal(model.surfaceStroke([1],10,22),false);
  assert.equal(model.surfaceStroke([NaN],10,22),false);
  model.surfaceStroke([0],5,22);
  assert.deepEqual(new RepairModel(model.snapshot()).cleanDepth,model.cleanDepth);
  for(let i=0;i<6&&model.active===0;i++)model.surfaceStroke([0],10,22);
  assert.equal(model.active,1);
  assert.equal(new RepairModel(model.snapshot()).clean[0],true);
});

test('actual polishing contacts reach vessel surfaces outside the old plate disk',()=>{
  setRepairDomain({count:1,itemId:'B003',grade:5,cells:[{x:0,z:0,piece:0}],
    seams:[{x:0,z:0}],polishCells:[{x:2,z:2,y:2,piece:0}]});
  const model=new RepairModel();model.collect(0);model.stroke(0,0);model.snap(0,0,0);
  model.stroke(0,0);model.stroke(0,0);
  assert.equal(model.step,'polish');assert.equal(model.surfaceStroke([0],5,16),true);
  assert.equal(model.step,'finished');
});
