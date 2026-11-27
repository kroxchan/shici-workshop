import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAuctionProfile,auctionPlan,VALUES} from './auction-state.mjs';
import {TOOL_DEFINITIONS} from './tool-state.mjs';
import {repairIdentity} from '../repair-module/src/repair-identity.mjs';
test('approved values and tool costs',()=>{
  assert.deepEqual([...VALUES],[30,100,330,1100,3600]);
  assert.deepEqual(Object.values(TOOL_DEFINITIONS).map(t=>t.price),[10,12,16,22]);
});
test('condition increases actual suggested-price proceeds by sixty percent',()=>{
  for(const [id,g] of [['C001',1],['C003',3],['B003',5]]){
    const basic=createAuctionProfile(id,g,()=>.5,78);
    const best=createAuctionProfile(id,g,()=>.5,94);
    assert.equal(basic.version,2);
    assert.equal(auctionPlan(g,basic.suggestedReserve,basic).price,VALUES[g-1]);
    assert.equal(auctionPlan(g,best.suggestedReserve,best).price,Math.round(VALUES[g-1]*1.6));
    assert.equal(auctionPlan(g,999999,best).sold,false);
  }
});
test('market expectation stays within one percent over symmetric market samples',()=>{
  for(const [id,g] of [['C001',1],['C003',3],['B003',5]]){
    let sum=0;
    for(let i=0;i<1000;i++){
      const p=createAuctionProfile(id,g,()=>(i+.5)/1000,78);
      sum+=auctionPlan(g,p.suggestedReserve,p).price;
    }
    assert(Math.abs(sum/1000/VALUES[g-1]-1)<.01);
  }
});
test('invalid random input cannot create a tradable profile',()=>{
  for(const r of [NaN,Infinity,-.1,1])assert.throws(()=>createAuctionProfile('C001',1,()=>r,78));
});
test('grade revealed after washing, name after assembly',()=>{
  const washing=repairIdentity('clean',{name:'青花盘'},3);
  const assembling=repairIdentity('assemble',{name:'青花盘'},3);
  assert.equal(washing.gradeRevealed,false);
  assert.equal(assembling.gradeRevealed,true);
  assert.equal(assembling.revealed,false);
  assert.equal(assembling.quality,'珍品');
  assert.equal(repairIdentity('fill',{name:'青花盘'},3).title,'青花盘');
});
