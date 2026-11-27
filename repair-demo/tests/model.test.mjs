import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
const require = createRequire(import.meta.url);
const M = require('../src/model.js');

function repaired(kind = 0) {
  const s = M.createState();
  if (kind) s.artifact = M.newArtifact(kind, 1, 0, false);
  for (let i = 0; i < 6; i++) M.collect(s, i);
  while (s.stage === 'clean') {
    const piece = s.artifact.pieces.find(p => !p.clean.every(Boolean));
    s.selected = piece.id;
    for (const point of M.geometry(s.artifact.kind).pieces[piece.id].cells)
      M.brush(s, point.x, point.y);
  }
  for (let i = 0; i < 6; i++) {
    const c = M.geometry(kind).pieces[i].centroid;
    const p = s.artifact.pieces[i];
    p.x = s.group.x + c.x; p.y = s.group.y + c.y; p.angle = 0;
    M.drop(s, i);
  }
  for (const stage of ['fill', 'scrape', 'polish']) {
    assert.equal(s.stage, stage);
    const points = stage === 'polish' ? M.geometry(kind).surface : M.geometry(kind).seams;
    for (const p of points) M.brush(s, p.x, p.y);
  }
  assert.equal(s.stage, 'finished');
  return s;
}

test('清洗前必须捡齐六片；未清洗完成不能拼接或送拍', () => {
  const s = M.createState();
  M.collect(s, 0); M.collect(s, 0);
  assert.equal(s.artifact.pieces.filter(p => p.picked).length, 1);
  assert.equal(s.stage, 'collect');
  assert.equal(M.drop(s, 0), false);
  assert.throws(() => M.startAuction(s, 80), /成品/);
  for (let i = 1; i < 6; i++) M.collect(s, i);
  assert.equal(s.stage, 'clean');
});

test('擦洗必须命中碎片，局部覆盖保存，重复擦同处不重复增进度', () => {
  const s = M.createState();
  for (let i = 0; i < 6; i++) M.collect(s, i);
  assert.equal(M.brush(s, 500, 500), false);
  const point = M.geometry(0).pieces[0].cells[0];
  M.brush(s, point.x, point.y);
  const first = M.progress(s);
  assert.ok(first > 0 && first < 1);
  M.brush(s, point.x, point.y);
  assert.equal(M.progress(s), first);
  const restored = M.restore(JSON.stringify(s));
  assert.deepEqual(restored.artifact.pieces[0].clean, s.artifact.pieces[0].clean);
});

test('方向错误不吸合；正确拼接后形成可移动整体', () => {
  const s = repaired();
  s.stage = 'assemble';
  s.artifact.pieces.forEach(p => p.joined = false);
  const p = s.artifact.pieces[0];
  p.angle = 30;
  assert.equal(M.drop(s, 0), false);
  p.angle = 0;
  assert.equal(M.drop(s, 0), true);
  const before = { x: p.x, y: p.y };
  M.moveGroup(s, 8, 12);
  assert.equal(p.x, before.x + 8);
  assert.equal(p.y, before.y + 12);
});

test('真实工序依次完成；抛光没有重新生成泥土', () => {
  const s = repaired();
  assert.ok(s.artifact.pieces.every(p => p.clean.every(Boolean)));
  assert.ok(s.artifact.polish.every(Boolean));
  assert.equal(s.artifact.found, true);
});

test('三种器形都能完成局部清洗、拼合、修缮和抛光', () => {
  for (let kind = 0; kind < 3; kind++) {
    const s = repaired(kind);
    assert.equal(s.artifact.kind, kind);
    assert.equal(s.records.length, 1);
    assert.equal(s.records[0].kind, kind);
  }
});

test('底价80产生80、90、100、110的可解释竞价；130流拍', () => {
  const a = M.runAuction(80, [100, 120, 90], 10);
  assert.deepEqual(a.bids.map(b => b.price), [80, 90, 100, 110]);
  assert.equal(a.price, 110);
  assert.equal(a.winner, 1);
  assert.equal(M.runAuction(130, [100, 120, 90], 10).price, 0);
});

test('金额拒绝空值、小数、负数、NaN、Infinity及上限外数据', () => {
  for (const n of ['', null, 0, -1, 1.1, NaN, Infinity, 1_000_000])
    assert.throws(() => M.runAuction(n, [100, 120, 90], 10), /价格/);
  assert.equal(M.runAuction(1, [100], 10).price, 1);
});

test('成交只结算一次，重复送拍被拒绝，重进保留同一场', () => {
  const s = repaired();
  M.startAuction(s, 80);
  assert.throws(() => M.startAuction(s, 80), /成品/);
  const loaded = M.restore(JSON.stringify(s));
  assert.deepEqual(loaded.auction, s.auction);
  assert.equal(M.settleAuction(loaded), true);
  assert.equal(loaded.balance, 110);
  assert.equal(M.settleAuction(loaded), false);
  assert.equal(loaded.balance, 110);
  assert.equal(loaded.records.filter(r => r.sold).length, 1);
});

test('流拍不扣款、不丢器物，改价后使用原买家成交', () => {
  const s = repaired();
  const id = s.artifact.id;
  M.startAuction(s, 130); M.settleAuction(s);
  assert.equal(s.stage, 'finished');
  assert.equal(s.balance, 0);
  assert.equal(s.artifact.id, id);
  M.startAuction(s, 80); M.settleAuction(s);
  assert.equal(s.balance, 110);
});

test('余额不足与活动器物禁止购买，成交后购入只扣一次', () => {
  const s = repaired();
  assert.throws(() => M.purchase(s, 0), /当前/);
  M.startAuction(s, 80); M.settleAuction(s);
  assert.throws(() => M.purchase(s, 2), /余额|市场/);
  M.purchase(s, 0);
  assert.equal(s.balance, 55);
  assert.equal(s.artifact.cost, 55);
  assert.equal(s.stage, 'clean');
  assert.throws(() => M.purchase(s, 0), /当前/);
  assert.equal(s.balance, 55);
});

test('零余额售出状态仍可免费拾取；雅集开放后余额下降不锁回', () => {
  const s = M.createState();
  s.stage = 'sold'; s.balance = 0;
  M.freeBatch(s);
  assert.equal(s.artifact.cost, 0);
  assert.equal(s.stage, 'collect');
  s.stage = 'sold'; s.balance = 180; s.sales = 2;
  M.unlock(s);
  assert.equal(s.unlocked, true);
  M.purchase(s, 2);
  assert.equal(s.balance, 60);
  assert.equal(s.unlocked, true);
});

test('损坏存档安全拒绝，不把无效余额或工序读入游戏', () => {
  assert.equal(M.restore('{broken'), null);
  const s = M.createState();
  s.balance = -1;
  assert.equal(M.restore(JSON.stringify(s)), null);
  s.balance = 0; s.stage = 'unknown';
  assert.equal(M.restore(JSON.stringify(s)), null);
});

test('工序与成品记录不一致的存档被拒绝，不进入死循环', () => {
  const s = repaired();
  s.stage = 'sold';
  assert.equal(M.restore(JSON.stringify(s)), null, '没有成交记录不能恢复售出状态');
  s.stage = 'clean';
  assert.equal(M.restore(JSON.stringify(s)), null, '已全清洗的器物不能恢复为清洗中');
  s.stage = 'finished';
  s.records = [];
  assert.equal(M.restore(JSON.stringify(s)), null, '成品状态必须有对应成品记录');
});

test('成交会使余额超限时，送拍前拒绝，器物与资金保留', () => {
  const s = repaired();
  s.balance = 999950;
  assert.throws(() => M.startAuction(s, 80), /上限/);
  assert.equal(s.stage, 'finished');
  assert.equal(s.balance, 999950);
  assert.equal(s.auction, null);
});
