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

test('automatic rinse and finishing credit a complete advanced-tool stage',()=>{
  setRepairDomain({count:1,itemId:'T002',grade:2,
    cells:Array.from({length:100},()=>({x:0,z:0,piece:0})),
    seams:Array.from({length:100},(_,i)=>({x:i<92?0:1.4,z:0})),
    polishCells:Array.from({length:100},()=>({x:0,z:0,piece:0}))});
  let m=new RepairModel();m.collect(0);
  m.surfaceStroke(Array.from({length:99},(_,i)=>i),40,22,1.35,'watergun');
  assert.equal(m.step,'assemble');assert.equal(m.toolCoverage.clean,1);
  m=new RepairModel(m.snapshot());m.snap(0,0,0);
  m.stroke(0,0,.23,1,.105,'gluepen');
  assert.equal(m.step,'scrape');assert.equal(m.toolCoverage.fill,1);
  m.stroke(0,0,.23,1,.105,'scraper');
  m.surfaceStroke(Array.from({length:92},(_,i)=>i),40,22,1,'polishcloth');
  assert.equal(m.step,'finished');assert.equal(m.condition,94);
});

test('mixed finishing tools normalize by actual processed coverage',()=>{
  setRepairDomain({count:1,itemId:'T002',grade:2,cells:[{x:0,z:0,piece:0}],
    seams:Array.from({length:100},(_,i)=>({x:i<46?0:i<92?.4:1.4,z:0})),
    polishCells:[{x:0,z:0,piece:0}]});
  const m=new RepairModel();m.collect(0);m.surfaceStroke([0],40,22,1);
  m.snap(0,0,0);
  m.stroke(0,0,.15,1,.105,'gluepen');
  m.stroke(.4,0,.15,1,.105,'glue');
  assert.equal(m.step,'scrape');assert.equal(m.toolCoverage.fill,.5);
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

test('grade increases reveal detail independently of condition light strength',()=>{
  const profiles=[1,2,3,4,5].map(grade=>revealProfile(grade,78));
  for(let i=1;i<5;i++){
    assert(profiles[i].rank>profiles[i-1].rank);
    assert(profiles[i].particles>=profiles[i-1].particles);
  }
  assert.equal(revealProfile(3,94).intensity,revealProfile(3,78).intensity);
  assert(revealProfile(3,94).shine>revealProfile(3,78).shine);
  assert.equal(revealProfile(3,null).conditionLabel,'品相未记录');
  for(const grade of [NaN,Infinity,0,6,1.5])assert.throws(()=>revealProfile(grade,78));
});

test('five grades have product names, distinct seals, materials and door choreography',()=>{
  const profiles=[1,2,3,4,5].map(grade=>revealProfile(grade,78));
  assert.deepEqual(profiles.map(p=>p.name),['普品','佳品','珍品','名品','传世品']);
  for(const key of ['motif','material','color','doorStyle','doorDuration','duration']){
    assert.equal(new Set(profiles.map(p=>p[key])).size,5,key);
  }
  assert.deepEqual(profiles.map(p=>p.duration),[3000,3300,3650,4050,4500]);
  for(const p of profiles){
    assert(p.sealInk&&p.sealBase&&p.sealLight);
    assert(p.captionAt>=p.doorDuration+Math.max(p.doorLeftAt,p.doorRightAt));
    assert(p.duration-p.captionAt>=2000);
    for(const condition of [null,78,82,86,90,94]){
      const varied=revealProfile(p.rank,condition);
      for(const key of ['name','motif','material','color','sealInk','sealBase','sealLight',
        'intensity','particles','doorStyle','doorDuration','doorLeftAt','doorRightAt','captionAt','duration']){
        assert.equal(varied[key],p[key],`${p.rank}:${condition}:${key}`);
      }
    }
  }
});

test('condition adds distinct effects while preserving artifact grade effects',()=>{
  const profiles=[78,82,86,90,94].map(n=>revealProfile(3,n));
  assert.deepEqual(profiles.map(p=>p.conditionRank),[0,1,2,3,4]);
  assert.equal(new Set(profiles.map(p=>p.effectName)).size,5);
  assert.deepEqual(profiles.map(p=>p.sweeps),[0,1,1,2,3]);
  assert.deepEqual(profiles.map(p=>p.arcs),[0,0,1,1,2]);
  assert.deepEqual(profiles.map(p=>p.sparkles),[0,0,0,3,7]);
  for(const p of profiles){assert.equal(p.rank,3);assert.equal(p.rings,0);assert.equal(p.lightRays,4);}
  assert.equal(revealProfile(3,null).conditionRank,null);
  assert.equal(revealProfile(3,null).sparkles,0);
});

test('door backlighting has five distinct grades independent of condition',()=>{
  const profiles=[1,2,3,4,5].map(g=>revealProfile(g,78));
  assert.equal(new Set(profiles.map(p=>p.lightStyle)).size,5);
  for(let i=0;i<profiles.length;i++){
    const p=profiles[i];
    assert.equal(p.rings,0,'no disc-shaped grade rings');
    if(i)assert(p.lightPower>profiles[i-1].lightPower);
    for(const condition of [null,82,86,90,94]){
      const q=revealProfile(p.rank,condition);
      for(const k of ['lightStyle','lightColor','lightAccent','lightPower','lightSheets','lightRays','lightSpread'])
        assert.equal(q[k],p[k]);
    }
  }
});
