import test from 'node:test';
import assert from 'node:assert/strict';
import {finishCondition,revealProfile,creditCoverage,validCoverage} from './finish-presentation.mjs';
import {setRepairDomain} from './repair-domain.mjs';
import {RepairModel} from './repair-model.mjs';

test('effective tool coverage improves condition without changing grade',()=>{
  const coverage={clean:0,fill:0,scrape:0,polish:0};
  assert.equal(finishCondition(coverage),78);
  for(const step of Object.keys(coverage))creditCoverage(coverage,step,1);
  assert.equal(finishCondition(coverage),94);
  creditCoverage(coverage,'clean',1);
  assert.equal(finishCondition(coverage),94);
});

test('actual tool contact persists; empty contact and historical saves grant no extra credit',()=>{
  setRepairDomain({count:1,itemId:'T002',grade:2,cells:[{x:0,z:0,piece:0}],
    seams:[{x:0,z:0}],polishCells:[{x:0,z:0,piece:0}]});
  const model=new RepairModel();model.collect(0);
  assert.equal(model.surfaceStroke([0],0,22,1.35,'watergun'),false);
  assert.equal(model.toolCoverage.clean,0);
  model.surfaceStroke([0],4,22,1.35,'watergun');
  assert.deepEqual(new RepairModel(model.snapshot()).toolCoverage,model.toolCoverage);
  while(model.step==='clean')model.surfaceStroke([0],10,22,1.35,'watergun');
  assert(model.toolCoverage.clean>.98&&model.toolCoverage.clean<=1);
  model.snap(0,0,0);
  model.stroke(0,0,.23,1,.105,'gluepen');
  model.stroke(0,0,.23,1,.105,'scraper');
  model.surfaceStroke([0],10,18,1,'polishcloth');
  assert.equal(model.condition,94);
  assert.equal(new RepairModel(model.snapshot()).condition,94);
  const old=model.snapshot();delete old.presentation;
  assert.equal(new RepairModel(old).condition,null);
});

test('malformed coverage cannot improve condition',()=>{
  assert.equal(finishCondition(null),null);
  for(const value of [NaN,Infinity,-1,1.1,'1']){
    assert.equal(validCoverage({clean:value,fill:0,scrape:0,polish:0}),false);
    assert.throws(()=>creditCoverage({clean:0,fill:0,scrape:0,polish:0},'clean',value));
  }
});

test('grade increases reveal detail and attainable condition visibly changes light strength',()=>{
  const profiles=[1,2,3,4,5].map(grade=>revealProfile(grade,78));
  for(let i=1;i<5;i++){
    assert(profiles[i].rank>profiles[i-1].rank);
    assert(profiles[i].particles>=profiles[i-1].particles);
  }
  assert(revealProfile(3,94).intensity-revealProfile(3,78).intensity>=.4);
  assert.equal(revealProfile(3,null).conditionLabel,'品相未记录');
  for(const grade of [NaN,Infinity,0,6,1.5])assert.throws(()=>revealProfile(grade,78));
});

test('condition adds distinct effects while preserving artifact grade effects',()=>{
  const profiles=[78,82,86,90,94].map(n=>revealProfile(3,n));
  assert.deepEqual(profiles.map(p=>p.conditionRank),[0,1,2,3,4]);
  assert.equal(new Set(profiles.map(p=>p.effectName)).size,5);
  assert.deepEqual(profiles.map(p=>p.sweeps),[0,1,1,2,3]);
  assert.deepEqual(profiles.map(p=>p.arcs),[0,0,1,1,2]);
  assert.deepEqual(profiles.map(p=>p.sparkles),[0,0,0,3,7]);
  for(const p of profiles){assert.equal(p.rank,3);assert.equal(p.rings,1);assert.equal(p.beams,2);}
  assert.equal(revealProfile(3,null).conditionRank,null);
  assert.equal(revealProfile(3,null).sparkles,0);
});
