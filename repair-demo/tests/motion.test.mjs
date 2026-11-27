import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Motion = require('../src/motion.js');

test('motion follows elapsed time and settles at the exact destination', () => {
  const m = Motion.create(false);
  m.to('piece', { x: 0, y: 10, angle: 60, scale: .6 },
    { x: 100, y: 40, angle: 0, scale: 1 }, .4);
  m.step(.1);
  const p = m.value('piece');
  assert.ok(p.x > 0 && p.x < 100);
  assert.ok(p.angle > 0 && p.angle < 60);
  m.step(.3);
  assert.deepEqual(m.value('piece'), { x: 100, y: 40, angle: 0, scale: 1 });
  assert.equal(m.active('piece'), false);
});

test('retargeting starts from the currently visible position', () => {
  const m = Motion.create(false);
  m.to('piece', { x: 0 }, { x: 100 }, 1);
  m.step(.1);
  const x = m.value('piece').x;
  m.to('piece', { x: 0 }, { x: 200 }, 1);
  assert.equal(m.value('piece').x, x);
});

test('reduced motion immediately reaches the destination', () => {
  const m = Motion.create(true);
  m.to('piece', { x: 0 }, { x: 100 }, .4);
  assert.equal(m.value('piece').x, 100);
  assert.equal(m.active('piece'), false);
});

test('enabling reduced motion during a flight settles all active tracks', () => {
  const m = Motion.create(false);
  m.to('piece', { x: 0 }, { x: 100 }, .4);
  m.step(.1);
  m.setReduced(true);
  assert.equal(m.value('piece').x,100);
  assert.equal(m.active('piece'),false);
  m.setReduced(false);
  m.to('piece',{x:100},{x:0},.4);
  assert.equal(m.active('piece'),true);
});
