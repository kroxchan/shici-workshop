import test from 'node:test';
import assert from 'node:assert/strict';
import {workGesture,workPrompts} from './interaction-policy.mjs';

test('tool stages rotate on blank and middle drags without moving the artifact',()=>{
  for(const step of ['clean','fill','scrape','polish']){
    assert.equal(workGesture(step,{hit:false}),'orbit');
    assert.equal(workGesture(step,{hit:true,button:1}),'orbit');
    assert.equal(workGesture(step,{hit:true}),'brush');
    assert.equal(workGesture(step,{hit:true,multiple:true}),'orbit');
  }
});
test('assembly keeps piece dragging and blank-space movement',()=>{
  assert.equal(workGesture('assemble',{hit:false}),'pan');
  assert.equal(workGesture('assemble',{hit:true}),'piece');
  assert.equal(workGesture('assemble',{hit:true,button:2}),'orbit');
});
test('stage prompts contain one short action',()=>{
  for(const copy of Object.values(workPrompts))assert(copy.length<=4&&!copy.includes('·'));
});
