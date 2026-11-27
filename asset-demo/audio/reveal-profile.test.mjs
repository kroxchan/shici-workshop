import test from 'node:test';
import assert from 'node:assert/strict';
import {revealSoundProfile} from './reveal-profile.mjs';

test('grade and condition produce independent voices for all 25 combinations',()=>{
  for(let grade=1;grade<=5;grade++)for(const [i,condition] of [78,82,86,90,94].entries()){
    const p=revealSoundProfile({batchId:'a',grade,condition});
    assert.equal(p.gradeKey,`finish_g${grade}`);
    assert.equal(p.conditionKey,['condition_worn','condition_ordinary','condition_good','condition_fine','condition_excellent'][i]);
    assert.deepEqual(p.cues.map(c=>c.at),[.12,.18,.84]);
  }
});
test('invalid record never infers a grade; unknown condition plays grade alone with doors',()=>{
  for(const grade of [0,6,1.1,NaN,Infinity,'3'])assert.equal(revealSoundProfile({batchId:'a',grade}),null);
  for(const condition of [null,undefined,'94',NaN,Infinity,101,-1]){
    const p=revealSoundProfile({batchId:'a',grade:3,condition});
    assert.equal(p.conditionKey,null);
    assert.deepEqual(p.cues.map(c=>c.name),['cabinet_open','finish_g3']);
  }
});
test('reduced motion preserves completion but removes movement sound',()=>{
  const p=revealSoundProfile({batchId:'a',grade:5,condition:94,reduced:true});
  assert.deepEqual(p.cues.map(c=>c.name),['finish_g5']);
  assert.equal(p.cues[0].at,0);
});
