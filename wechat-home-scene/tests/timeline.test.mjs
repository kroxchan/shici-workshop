import {test} from 'node:test';
import assert from 'node:assert/strict';
import {layout,hitTest,frameIndex,Clock,pressTransform} from '../src/timeline.mjs';
test('reference layout scales uniformly and keeps scene centred',()=>{
  assert.deepEqual(layout(390,844),{scale:1,x:0,y:0});
  assert.deepEqual(layout(375,812),{scale:375/390,x:0,y:(812-844*375/390)/2});
  assert.throws(()=>layout(NaN,844));
});
test('touch is transformed back to original coordinates with precise bounds',()=>{
  const boxes={primary:{x:70,y:637,w:260,h:93}},l=layout(375,812);
  assert.equal(hitTest(l.x+200*l.scale,l.y+680*l.scale,l,boxes),'primary');
  assert.equal(hitTest(l.x+69*l.scale,l.y+680*l.scale,l,boxes),null);
});
test('frame clock respects delay, loop boundary and irregular update rate',()=>{
  assert.equal(frameIndex(1799,6000,1800,144),-1);
  assert.equal(frameIndex(1800,6000,1800,144),0);
  assert.equal(frameIndex(7799,6000,1800,144),143);
  assert.equal(frameIndex(7800,6000,1800,144),0);
});
test('background pauses animation time and resumes without a jump',()=>{
  const c=new Clock();assert.equal(c.read(1000),1000);c.pause(1500);
  assert.equal(c.read(9000),1500);c.resume(10000);
  assert.equal(c.read(10500),2000);
});
test('press feedback follows original 140ms ease transition',()=>{
  assert.equal(pressTransform(0).scale,1);
  assert.equal(pressTransform(140).scale,.95);
  assert.equal(pressTransform(140).dy,2);
  assert.equal(pressTransform(140).brightness,.92);
});
