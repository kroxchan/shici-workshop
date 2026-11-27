/* Pure restoration rules. Shared by the offline game and Node tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RestorationModel = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const TAU = Math.PI * 2;
  const defaults = {
    completion: 0.92, brushRadius: 21, seamRadius: 17,
    snapDistance: 24, snapAngle: 12, rotateStep: 30,
    maxMoney: 999999, bidStep: 10, unlockSales: 2, unlockBalance: 160
  };
  const overrides = typeof window !== 'undefined' && window.GAME && window.GAME.rules || {};
  const CONFIG = Object.freeze(Object.fromEntries(Object.entries(defaults).map(([key, value]) => {
    const n = overrides[key];
    const valid = typeof n === 'number' && Number.isFinite(n) && n > 0 &&
      (key === 'completion' ? n <= 1 : key === 'snapAngle' ? n <= 180 : n <= 999999);
    return [key, valid ? n : value];
  })));
  const KINDS = [
    { name: '青花折枝盘', tag: '折枝花卉', mark: '青窑印记', cost: 55,
      reserve: 80, estimate: [90, 125], budgets: [100, 120, 90], color: '#315d75' },
    { name: '莲纹浅盘', tag: '缠枝莲纹', mark: '莲池印记', cost: 80,
      reserve: 120, estimate: [135, 185], budgets: [145, 185, 135], color: '#416c67' },
    { name: '游鱼花口盘', tag: '双鱼纹样', mark: '水波印记', cost: 120,
      reserve: 160, estimate: [180, 240], budgets: [190, 240, 180], color: '#355a7c' }
  ];
  const STAGES = ['collect', 'clean', 'assemble', 'fill', 'scrape', 'polish', 'finished', 'auction', 'sold'];
  const cache = [];
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const money = n => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= CONFIG.maxMoney;
  function inside(p, polygon) {
    let hit = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i], b = polygon[j];
      if (((a.y > p.y) !== (b.y > p.y)) &&
          p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) hit = !hit;
    }
    return hit;
  }
  function geometry(kind) {
    if (cache[kind]) return cache[kind];
    if (!KINDS[kind]) throw new Error('未知器物');
    const ry = kind === 1 ? 117 : 132;
    const angles = [-102, -42, 20, 86, 151, 221, 258].map(v => v / 180 * Math.PI);
    const center = { x: 9, y: -11 };
    function edge(theta, t) {
      const end = { x: Math.cos(theta) * 132, y: Math.sin(theta) * ry };
      const wave = Math.sin(t * Math.PI * 4) * 4;
      return { x: center.x + (end.x - center.x) * t - Math.sin(theta) * wave,
               y: center.y + (end.y - center.y) * t + Math.cos(theta) * wave };
    }
    const boundaries = angles.slice(0, 6).map(a => Array.from({ length: 17 }, (_, i) => edge(a, i / 16)));
    const seams = boundaries.flatMap(line => line.filter((_, i) => i > 1));
    const pieces = Array.from({ length: 6 }, (_, id) => {
      const start = angles[id], end = id === 5 ? angles[0] + TAU : angles[id + 1];
      const points = [...boundaries[id]];
      for (let i = 1; i <= 16; i++) {
        const a = start + (end - start) * i / 16;
        const scallop = kind === 2 ? 1 + 0.018 * Math.cos(a * 12) : 1;
        points.push({ x: Math.cos(a) * 132 * scallop, y: Math.sin(a) * ry * scallop });
      }
      points.push(...boundaries[(id + 1) % 6].slice().reverse());
      const cells = [];
      for (let y = -126; y <= 126; y += 12)
        for (let x = -126; x <= 126; x += 12)
          if (inside({ x, y }, points)) cells.push({ x, y });
      const centroid = { x: cells.reduce((sum, p) => sum + p.x, 0) / cells.length,
                         y: cells.reduce((sum, p) => sum + p.y, 0) / cells.length };
      return { points, cells, centroid };
    });
    const surface = [];
    for (let y = -120; y <= 120; y += 12)
      for (let x = -120; x <= 120; x += 12)
        if (x * x / (125 * 125) + y * y / ((ry - 7) ** 2) <= 1) surface.push({ x, y });
    return cache[kind] = { pieces, seams, boundaries, surface, ry };
  }
  function artifact(kind, id, cost, picked) {
    const g = geometry(kind);
    return { id, kind, cost, found: false,
      pieces: g.pieces.map((p, i) => ({
        id: i, x: 88 + (i % 3) * 106, y: 332 + Math.floor(i / 3) * 124,
        angle: [30, -60, 90, -30, 60, -90][i], joined: false, picked,
        clean: p.cells.map(() => false)
      })),
      fill: g.seams.map(() => false), scrape: g.seams.map(() => false),
      polish: g.surface.map(() => false)
    };
  }
  function createState() {
    return { version: 1, stage: 'collect', balance: 0, sales: 0, unlocked: false,
      serial: 1, selected: 0, group: { x: 195, y: 404 },
      artifact: artifact(0, 1, 0, false), auction: null, records: [], muted: false };
  }
  function collect(s, id) {
    if (s.stage !== 'collect' || !s.artifact.pieces[id]) return false;
    const p = s.artifact.pieces[id];
    if (p.picked) return false;
    p.picked = true;
    if (s.artifact.pieces.every(p => p.picked)) { s.stage = 'clean'; s.selected = 0; }
    return true;
  }
  function fraction(values) { return values.filter(Boolean).length / Math.max(1, values.length); }
  function progress(s) {
    if (s.stage === 'clean') return fraction(s.artifact.pieces[s.selected].clean);
    if (s.stage === 'assemble') return s.artifact.pieces.filter(p => p.joined).length / 6;
    if (['fill', 'scrape', 'polish'].includes(s.stage)) return fraction(s.artifact[s.stage]);
    if (s.stage === 'collect') return s.artifact.pieces.filter(p => p.picked).length / 6;
    return 1;
  }
  function finishRecord(s) {
    if (!s.records.some(r => r.id === s.artifact.id))
      s.records.push({ id: s.artifact.id, kind: s.artifact.kind, cost: s.artifact.cost,
                       sold: false, price: 0 });
  }
  function brush(s, x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const g = geometry(s.artifact.kind);
    let values, points, radius;
    if (s.stage === 'clean') {
      const p = s.artifact.pieces[s.selected];
      if (!inside({ x, y }, g.pieces[s.selected].points)) return false;
      values = p.clean; points = g.pieces[s.selected].cells; radius = CONFIG.brushRadius;
    } else if (['fill', 'scrape', 'polish'].includes(s.stage)) {
      values = s.artifact[s.stage];
      points = s.stage === 'polish' ? g.surface : g.seams;
      radius = s.stage === 'polish' ? 25 : CONFIG.seamRadius;
    } else return false;
    let changed = false;
    points.forEach((point, i) => {
      if (!values[i] && distance(point, { x, y }) <= radius) { values[i] = true; changed = true; }
    });
    if (!changed) return false;
    if (fraction(values) >= CONFIG.completion) values.fill(true);
    if (s.stage === 'clean') {
      if (s.selected === 0 && fraction(values) >= 0.65) s.artifact.found = true;
      if (s.artifact.pieces.every(p => p.clean.every(Boolean))) {
        s.stage = 'assemble'; s.selected = 0;
        s.artifact.pieces.forEach((p, i) => {
          p.x = 59 + (i % 3) * 132; p.y = 624 + Math.floor(i / 3) * 87;
          p.angle = [30, -60, 90, -30, 60, -90][i];
        });
      }
    } else if (values.every(Boolean)) {
      const next = { fill: 'scrape', scrape: 'polish', polish: 'finished' };
      s.stage = next[s.stage];
      if (s.stage === 'finished') finishRecord(s);
    }
    return true;
  }
  function rotate(s, id, direction = 1) {
    if (s.stage !== 'assemble' || !s.artifact.pieces[id] || s.artifact.pieces[id].joined) return false;
    s.artifact.pieces[id].angle += CONFIG.rotateStep * direction;
    return true;
  }
  function drop(s, id) {
    if (s.stage !== 'assemble' || !s.artifact.pieces[id]) return false;
    const p = s.artifact.pieces[id], c = geometry(s.artifact.kind).pieces[id].centroid;
    const target = { x: s.group.x + c.x, y: s.group.y + c.y };
    const angle = Math.abs(((p.angle % 360) + 540) % 360 - 180);
    if (distance(p, target) > CONFIG.snapDistance || angle > CONFIG.snapAngle) return false;
    p.x = target.x; p.y = target.y; p.angle = 0; p.joined = true;
    if (s.artifact.pieces.every(p => p.joined)) {
      s.group = { x: 195, y: 404 };
      s.artifact.pieces.forEach((p, i) => {
        const c = geometry(s.artifact.kind).pieces[i].centroid;
        p.x = s.group.x + c.x; p.y = s.group.y + c.y;
      });
      s.stage = 'fill';
    }
    return true;
  }
  function moveGroup(s, dx, dy) {
    if (s.stage !== 'assemble' || !Number.isFinite(dx) || !Number.isFinite(dy)) return false;
    const nx = Math.max(148, Math.min(242, s.group.x + dx));
    const ny = Math.max(359, Math.min(449, s.group.y + dy));
    const mx = nx - s.group.x, my = ny - s.group.y;
    s.group.x = nx; s.group.y = ny;
    s.artifact.pieces.filter(p => p.joined).forEach(p => { p.x += mx; p.y += my; });
    return true;
  }
  function runAuction(reserve, budgets, step = CONFIG.bidStep) {
    if (!money(reserve) || reserve === 0) throw new Error('价格必须为范围内的正整数');
    if (!Array.isArray(budgets) || budgets.length === 0 ||
        !budgets.every(money) || !money(step) || step < 1) throw new Error('价格配置无效');
    const bids = [];
    let price = 0, winner = -1, advanced = true;
    while (advanced) {
      advanced = false;
      budgets.forEach((limit, buyer) => {
        const next = price === 0 ? reserve : price + step;
        if (buyer !== winner && limit >= next) {
          price = next; winner = buyer; bids.push({ buyer, price }); advanced = true;
        }
      });
    }
    return { bids, price, winner };
  }
  function startAuction(s, reserve) {
    if (s.stage !== 'finished') throw new Error('只能送拍当前成品');
    const result = runAuction(reserve, KINDS[s.artifact.kind].budgets);
    if (!money(s.balance + result.price)) throw new Error('余额将超过试玩上限，可在藏品册重新体验');
    s.auction = { id: s.artifact.id, reserve, ...result, settled: false };
    s.stage = 'auction';
    return s.auction;
  }
  function unlock(s) {
    if (s.sales >= CONFIG.unlockSales && s.balance >= CONFIG.unlockBalance) s.unlocked = true;
  }
  function settleAuction(s) {
    if (s.stage !== 'auction' || !s.auction || s.auction.settled) return false;
    const a = s.auction;
    if (a.price && !money(s.balance + a.price)) throw new Error('余额已达上限');
    a.settled = true;
    if (!a.price) { s.stage = 'finished'; return true; }
    s.balance += a.price; s.sales++; s.stage = 'sold';
    finishRecord(s);
    const r = s.records.find(r => r.id === s.artifact.id);
    r.price = a.price; r.sold = true;
    unlock(s);
    return true;
  }
  function purchase(s, kind) {
    if (s.stage !== 'sold') throw new Error('请先完成当前器物的修复与出售');
    if (!KINDS[kind]) throw new Error('未知器物');
    unlock(s);
    if (kind === 2 && !s.unlocked) throw new Error('雅集市场尚未开放');
    const price = KINDS[kind].cost;
    if (s.balance < price) throw new Error('余额不足，请选择免费拾取');
    s.balance -= price; s.serial++;
    s.artifact = artifact(kind, s.serial, price, true);
    s.stage = 'clean'; s.selected = 0; s.auction = null; s.group = { x: 195, y: 404 };
    return true;
  }
  function freeBatch(s) {
    if (s.stage !== 'sold') throw new Error('请先完成当前器物');
    s.serial++; s.artifact = artifact(0, s.serial, 0, false);
    s.stage = 'collect'; s.selected = 0; s.auction = null; s.group = { x: 195, y: 404 };
  }
  function restore(raw) {
    try {
      const s = JSON.parse(raw);
      if (!s || s.version !== 1 || !STAGES.includes(s.stage) || !money(s.balance) ||
          !money(s.sales) || !Number.isSafeInteger(s.serial) || s.serial < 1 ||
          typeof s.unlocked !== 'boolean' || typeof s.muted !== 'boolean' ||
          !Number.isInteger(s.selected) || s.selected < 0 || s.selected > 5) return null;
      const a = s.artifact, g = geometry(a.kind);
      if (!money(a.cost) || a.id !== s.serial || typeof a.found !== 'boolean' ||
          !Array.isArray(a.pieces) || a.pieces.length !== 6 ||
          !s.group || ![s.group.x, s.group.y].every(Number.isFinite)) return null;
      const validMask = (mask, n) => Array.isArray(mask) && mask.length === n &&
        mask.every(v => typeof v === 'boolean');
      if (!a.pieces.every((p, i) => p.id === i && [p.x, p.y, p.angle].every(v => Number.isFinite(v) && Math.abs(v) < 10000) &&
          typeof p.picked === 'boolean' && typeof p.joined === 'boolean' &&
          validMask(p.clean, g.pieces[i].cells.length))) return null;
      if (!validMask(a.fill, g.seams.length) || !validMask(a.scrape, g.seams.length) ||
          !validMask(a.polish, g.surface.length)) return null;
      if (!Array.isArray(s.records) || !s.records.every(r => Number.isInteger(r.id) &&
          r.id > 0 && r.id <= s.serial && KINDS[r.kind] && money(r.price) &&
          money(r.cost) && typeof r.sold === 'boolean' && (r.sold ? r.price > 0 : r.price === 0))) return null;
      if (new Set(s.records.map(r => r.id)).size !== s.records.length) return null;
      const collected = a.pieces.every(p => p.picked);
      const cleaned = a.pieces.every(p => p.clean.every(Boolean));
      const joined = a.pieces.every(p => p.joined);
      const filled = a.fill.every(Boolean), scraped = a.scrape.every(Boolean);
      const polished = a.polish.every(Boolean);
      if (s.stage === 'collect' && collected) return null;
      if (s.stage !== 'collect' && !collected) return null;
      if (s.stage === 'clean' && cleaned) return null;
      if (!['collect', 'clean'].includes(s.stage) && !cleaned) return null;
      if (s.stage === 'assemble' && joined) return null;
      if (['fill', 'scrape', 'polish', 'finished', 'auction', 'sold'].includes(s.stage) && !joined) return null;
      if (s.stage === 'fill' && filled) return null;
      if (['scrape', 'polish', 'finished', 'auction', 'sold'].includes(s.stage) && !filled) return null;
      if (s.stage === 'scrape' && scraped) return null;
      if (['polish', 'finished', 'auction', 'sold'].includes(s.stage) && !scraped) return null;
      if (s.stage === 'polish' && polished) return null;
      const record = s.records.find(r => r.id === a.id);
      if (['finished', 'auction', 'sold'].includes(s.stage) &&
          (!polished || !record || record.kind !== a.kind || record.cost !== a.cost ||
           record.sold !== (s.stage === 'sold'))) return null;
      if (s.stage === 'auction') {
        if (!s.auction || s.auction.id !== a.id || s.auction.settled !== false) return null;
        const check = runAuction(s.auction.reserve, KINDS[a.kind].budgets);
        if (check.price !== s.auction.price || check.winner !== s.auction.winner ||
            !money(s.balance + check.price) ||
            JSON.stringify(check.bids) !== JSON.stringify(s.auction.bids)) return null;
        if (s.auction.shown !== undefined && (!Number.isInteger(s.auction.shown) ||
            s.auction.shown < 0 || s.auction.shown > check.bids.length)) return null;
      }
      return s;
    } catch (_) { return null; }
  }
  return { CONFIG, KINDS, geometry, inside, newArtifact: artifact, createState, collect, brush, progress,
           rotate, drop, moveGroup, runAuction, startAuction, settleAuction, purchase, freeBatch, unlock, restore };
});
