/* Auto-generated WeChat WASubContext sandbox bridge — edit root game.js instead */
var __wxRoot = (typeof GameGlobal !== "undefined") ? GameGlobal : ((typeof globalThis !== "undefined") ? globalThis : this);
var window = __wxRoot.window || __wxRoot;
var self = __wxRoot.self || window;
var document = __wxRoot.document;
var navigator = __wxRoot.navigator;
var performance = __wxRoot.performance;
var localStorage = __wxRoot.__wxStorage;
try { if (!localStorage) localStorage = __wxRoot.localStorage; } catch (_e) {}
var Image = __wxRoot.Image;
var AudioContext = __wxRoot.AudioContext || window.AudioContext;
var webkitAudioContext = __wxRoot.webkitAudioContext || window.webkitAudioContext || AudioContext;
var HTMLCanvasElement = __wxRoot.HTMLCanvasElement;
var FinalizationRegistry = __wxRoot.FinalizationRegistry;
var CustomEvent = __wxRoot.CustomEvent;
var requestAnimationFrame = function (cb) { return (__wxRoot.requestAnimationFrame || window.requestAnimationFrame).call(window, cb); };
var cancelAnimationFrame = function (id) { return (__wxRoot.cancelAnimationFrame || window.cancelAnimationFrame).call(window, id); };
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


(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RestorationMotion = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 4);
  function create(reduced) {
    const tracks = new Map();
    return {
      to(key, from, to, duration = .4) {
        const old = tracks.get(key);
        const origin = old && old.elapsed < old.duration ? this.value(key) : from;
        tracks.set(key, { from: { ...origin }, to: { ...to }, elapsed: 0,
          duration: reduced ? 0 : duration });
      },
      value(key) {
        const t = tracks.get(key);
        if (!t) return null;
        const p = t.duration ? ease(t.elapsed / t.duration) : 1;
        return Object.fromEntries(Object.entries(t.to).map(([k, v]) =>
          [k, (t.from[k] ?? v) + (v - (t.from[k] ?? v)) * p]));
      },
      active(key) {
        const t = tracks.get(key);
        return !!t && t.elapsed < t.duration;
      },
      step(dt) {
        for (const t of tracks.values()) t.elapsed = Math.min(t.duration, t.elapsed + dt);
      },
      setReduced(value) {
        reduced = !!value;
        if (reduced) for (const t of tracks.values()) t.duration = 0;
      },
      clear(key) { tracks.delete(key); }
    };
  }
  return { create, ease };
});


(function () {
  'use strict';
  const M = window.RestorationModel;
  const P = { ink: '#293d35', muted: '#7d8477', green: '#42624e', cream: '#f5f1e6',
              gold: '#af8c48', line: '#d9d9cb', paper: '#ecece0' };
  const plates = [], dirt = new Map();
  let bench;
  function round(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function path(g, points) {
    g.beginPath(); g.moveTo(points[0].x, points[0].y);
    for (const p of points.slice(1)) g.lineTo(p.x, p.y);
    g.closePath();
  }
  function text(g, value, x, y, size = 14, color = P.ink, align = 'left', serif = false) {
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    g.font = `${serif ? '500' : '400'} ${size}px ${serif ? '"Songti SC","Noto Serif SC",serif' : '"PingFang SC","Microsoft YaHei",sans-serif'}`;
    g.fillText(String(value), x, y);
  }
  function noise(x, y, seed = 1) {
    const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 5.12) * 43758.5453;
    return n - Math.floor(n);
  }
  function blossom(g, x, y, r, color) {
    g.save(); g.translate(x, y); g.fillStyle = color;
    for (let i = 0; i < 5; i++) {
      g.save(); g.rotate(i * Math.PI * 2 / 5);
      g.beginPath(); g.ellipse(0, -r * 0.57, r * 0.43, r * 0.62, 0, 0, Math.PI * 2);
      g.fill(); g.restore();
    }
    g.fillStyle = '#ded0a4'; g.beginPath(); g.arc(0, 0, r * 0.22, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function leaf(g, x, y, angle, r, color) {
    g.save(); g.translate(x, y); g.rotate(angle);
    g.fillStyle = color; g.beginPath(); g.moveTo(0, 0);
    g.quadraticCurveTo(r * 0.3, -r * 0.5, r, 0);
    g.quadraticCurveTo(r * 0.3, r * 0.5, 0, 0); g.fill();
    g.strokeStyle = '#f0e8cb'; g.lineWidth = 0.55;
    g.beginPath(); g.moveTo(1, 0); g.lineTo(r * 0.8, 0); g.stroke(); g.restore();
  }
  function plate(kind) {
    if (plates[kind]) return plates[kind];
    const c = document.createElement('canvas'); c.width = 640; c.height = 640;
    const g = c.getContext('2d'); g.scale(2, 2); g.translate(160, 160);
    const ry = M.geometry(kind).ry;
    g.save();
    if (kind === 2) {
      g.beginPath();
      for (let i = 0; i <= 180; i++) {
        const a = i / 180 * Math.PI * 2, r = 132 * (1 + 0.018 * Math.cos(a * 12));
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (!i) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
    } else { g.beginPath(); g.ellipse(0, 0, 132, ry, 0, 0, Math.PI * 2); }
    const glaze = g.createRadialGradient(-32, -47, 10, 0, 0, 142);
    glaze.addColorStop(0, '#fffdf4'); glaze.addColorStop(0.76, '#f0e8cf'); glaze.addColorStop(1, '#c5bda6');
    g.fillStyle = glaze; g.fill(); g.clip();
    for (let i = 0; i < 5500; i++) {
      const x = noise(i, 0, kind) * 280 - 140, y = noise(i, 1, kind) * 280 - 140;
      g.fillStyle = `rgba(118,107,83,${noise(i, 2) * 0.06})`;
      g.fillRect(x, y, 0.7, 0.7);
    }
    const blue = M.KINDS[kind].color;
    g.strokeStyle = blue;
    for (const [r, width] of [[125, 1.6], [121, 0.8], [103, 1.4], [99, 0.6]]) {
      g.lineWidth = width; g.beginPath(); g.ellipse(0, 0, r, r * ry / 132, 0, 0, Math.PI * 2); g.stroke();
    }
    for (let i = 0; i < 32; i++) {
      const a = i / 32 * Math.PI * 2;
      g.save(); g.translate(Math.cos(a) * 112, Math.sin(a) * 112 * ry / 132); g.rotate(a + Math.PI / 2);
      g.strokeStyle = blue; g.lineWidth = 0.9; g.beginPath();
      g.moveTo(-5, 0); g.quadraticCurveTo(0, -7, 5, 0); g.quadraticCurveTo(0, 6, -5, 0); g.stroke();
      g.restore();
    }
    if (kind === 0) {
      g.strokeStyle = blue; g.lineWidth = 2.3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-69, 57); g.bezierCurveTo(-34, 42, 7, 12, 42, -52); g.stroke();
      const branches = [[-45,40,-63,10],[-18,22,-25,-13],[11,-4,45,11],[23,-25,10,-52],[33,-42,61,-58]];
      for (const [x,y,ex,ey] of branches) {
        g.lineWidth = 1.2; g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo((x+ex)/2,ey,ex,ey); g.stroke();
      }
      [[-60,9,13],[-25,-14,16],[45,11,15],[10,-52,11],[61,-58,10]].forEach(p => blossom(g,...p,blue));
      [[-37,33,-2,21],[-18,16,0.3,20],[4,6,2.2,18],[23,-25,-1,20],[-51,46,1.4,17]].forEach(p => leaf(g,...p,blue));
      for (let i=0;i<7;i++) blossom(g,-5+i*9,58+Math.sin(i)*4,3.6,blue);
    } else if (kind === 1) {
      g.strokeStyle = blue; g.lineWidth = 1.5;
      for (let side of [-1,1]) {
        g.beginPath(); g.moveTo(0,54); g.bezierCurveTo(side*75,43,side*70,-38,side*28,-48); g.stroke();
        for (let i=0;i<6;i++) leaf(g,side*(22+Math.sin(i/5*Math.PI)*38),39-i*15,side*-0.7,18,blue);
      }
      for(let i=-3;i<=3;i++) {
        g.save(); g.rotate(i*0.19); g.fillStyle = blue; g.globalAlpha=0.74+Math.abs(i)*0.04;
        g.beginPath(); g.moveTo(0,17); g.quadraticCurveTo(-27,-13,0,-65+Math.abs(i)*7);
        g.quadraticCurveTo(27,-13,0,17); g.fill(); g.restore();
      }
      g.fillStyle = '#e1d3ae'; g.beginPath(); g.ellipse(0,8,17,6,0,0,Math.PI*2); g.fill();
      blossom(g,0,48,10,blue);
    } else {
      for (let flip of [-1, 1]) {
        g.save(); g.rotate(flip > 0 ? -0.5 : Math.PI - 0.5); g.translate(0,-25);
        g.fillStyle=blue; g.beginPath(); g.ellipse(0,0,39,19,0,0,Math.PI*2); g.fill();
        g.beginPath(); g.moveTo(-34,0); g.lineTo(-58,-22); g.quadraticCurveTo(-43,0,-58,22); g.closePath(); g.fill();
        g.strokeStyle='#e3dcbd'; g.lineWidth=1;
        for(let x=-18;x<20;x+=8) for(let y=-10;y<=10;y+=10) {
          g.beginPath(); g.arc(x,y,6,-0.9,0.9); g.stroke();
        }
        g.fillStyle='#ede3c5'; g.beginPath(); g.arc(26,-5,3,0,Math.PI*2); g.fill();
        g.fillStyle=blue; g.beginPath(); g.arc(27,-5,1.3,0,Math.PI*2); g.fill(); g.restore();
      }
      g.strokeStyle=blue; g.lineWidth=0.9;
      for(let i=0;i<5;i++) { g.beginPath(); g.arc(0,0,69+i*4,0.15,1.2); g.stroke(); }
    }
    g.save(); g.translate(29,-81); g.strokeStyle=blue; g.lineWidth=0.8; g.strokeRect(-9,-7,18,15);
    text(g,kind===0?'青':kind===1?'莲':'水',0,0,10,blue,'center',true); g.restore();
    g.restore(); return plates[kind]=c;
  }
  function soil(kind, id, clean) {
    const count = clean.filter(Boolean).length;
    const key = `${kind}-${id}`;
    const old = dirt.get(key);
    if (old && old.mask === clean && old.count === count) return old.canvas;
    const c = document.createElement('canvas'); c.width=640; c.height=640;
    const g=c.getContext('2d'); g.scale(2,2); g.translate(160,160);
    const grad = g.createLinearGradient(-100,-100,100,110);
    grad.addColorStop(0,'#ada185'); grad.addColorStop(0.5,'#998a70'); grad.addColorStop(1,'#776d58');
    g.fillStyle=grad; g.fillRect(-150,-150,300,300);
    for(let i=0;i<1400;i++) {
      const x=noise(i,0,id)*300-150, y=noise(i,1,id)*300-150;
      g.fillStyle=i%2?'rgba(222,213,181,.12)':'rgba(72,60,40,.1)';
      g.beginPath(); g.arc(x,y,0.5+noise(i,3)*2.5,0,Math.PI*2); g.fill();
    }
    g.globalCompositeOperation='destination-out';
    M.geometry(kind).pieces[id].cells.forEach((p,i)=>{
      if (!clean[i]) return;
      const fade=g.createRadialGradient(p.x,p.y,9,p.x,p.y,17);
      fade.addColorStop(0,'rgba(0,0,0,1)'); fade.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=fade; g.beginPath(); g.arc(p.x,p.y,17,0,Math.PI*2); g.fill();
    });
    if(count===clean.length) g.clearRect(-160,-160,320,320);
    dirt.set(key,{canvas:c,count,mask:clean}); return c;
  }
  function shard(g, kind, id, position, scale=1, mask=null, selected=false) {
    const geo=M.geometry(kind).pieces[id];
    g.save(); g.translate(position.x,position.y); g.rotate(position.angle*Math.PI/180); g.scale(scale,scale);
    g.translate(-geo.centroid.x,-geo.centroid.y);
    path(g,geo.points);
    g.shadowColor='rgba(62,49,26,.2)'; g.shadowBlur=selected?14:7; g.shadowOffsetY=selected?6:3;
    g.fillStyle='#e9dec4'; g.fill(); g.shadowColor='transparent';
    g.strokeStyle=selected?'#b99756':'#bfb298'; g.lineWidth=selected?2.4:2; g.stroke();
    g.save(); g.clip(); g.drawImage(plate(kind),-160,-160,320,320);
    if(mask) g.drawImage(soil(kind,id,mask),-160,-160,320,320);
    g.restore(); g.restore();
  }
  function repaired(g,s,time,cursor) {
    const geo=M.geometry(s.artifact.kind);
    g.save(); g.translate(195,404);
    g.shadowColor='rgba(76,61,33,.21)'; g.shadowBlur=18; g.shadowOffsetY=10;
    g.drawImage(plate(s.artifact.kind),-160,-160,320,320); g.shadowColor='transparent';
    let index=0;
    for(const line of geo.boundaries) {
      for(let i=2;i<line.length;i++,index++) {
        g.lineCap='round';
        g.strokeStyle=s.artifact.fill[index]?'#e9dec3':'#75644c';
        g.lineWidth=s.artifact.fill[index]&&!s.artifact.scrape[index]?7.5:1.5;
        g.beginPath(); g.moveTo(line[i-1].x,line[i-1].y); g.lineTo(line[i].x,line[i].y); g.stroke();
      }
    }
    if(['fill','scrape','polish'].includes(s.stage)) {
      g.save();
      g.beginPath(); g.ellipse(0,0,125,geo.ry-7,0,0,Math.PI*2); g.clip();
      g.fillStyle='rgba(117,119,103,.05)'; g.fillRect(-140,-140,280,280);
      if(s.stage==='polish') {
        geo.surface.forEach((p,i)=>{
          if(!s.artifact.polish[i]) {
            g.fillStyle='rgba(111,114,99,.12)'; g.beginPath(); g.arc(p.x,p.y,9,0,Math.PI*2); g.fill();
          }
        });
      } else { g.fillStyle='rgba(121,115,95,.13)'; g.fillRect(-140,-140,280,280); }
      g.restore();
    }
    if(['finished','auction','sold','polish'].includes(s.stage)) {
      const offset=s.stage==='polish'&&cursor?cursor.x-195:Math.sin(time*0.45)*27;
      g.save(); g.beginPath(); g.ellipse(0,0,125,geo.ry-7,0,0,Math.PI*2); g.clip();
      const shine=g.createLinearGradient(offset-98,-110,offset+95,110);
      shine.addColorStop(0,'rgba(255,255,255,0)'); shine.addColorStop(0.45,'rgba(255,255,255,0)');
      shine.addColorStop(0.52,'rgba(255,255,255,.32)'); shine.addColorStop(0.59,'rgba(255,255,255,0)');
      shine.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=shine; g.fillRect(-150,-150,300,300); g.restore();
    }
    g.restore();
  }
  function tool(g,x,y,type,pressed) {
    g.save(); g.translate(x,y); g.rotate(type==='polish'?-0.35:-0.55);
    g.shadowColor='rgba(15,29,20,.25)';g.shadowBlur=pressed?9:4;g.shadowOffsetY=4;
    if(type==='polish') {
      g.fillStyle='rgba(53,68,54,.14)'; g.beginPath(); g.ellipse(0,4,27,15,0,0,Math.PI*2); g.fill();
      g.fillStyle='#e9dfc8'; round(g,-25,-15,50,31,10); g.fill();
      g.strokeStyle='#c8baa0'; g.lineWidth=1; g.stroke();
      g.strokeStyle='#f8f2e4'; for(let i=-16;i<18;i+=6) {g.beginPath();g.moveTo(i,-8);g.lineTo(i+7,10);g.stroke();}
    } else if(type==='fill') {
      g.fillStyle='#b99159'; round(g,-5,-46,10,37,4);g.fill();
      g.fillStyle='#c7bfac';g.beginPath();g.moveTo(-5,-9);g.lineTo(5,-9);g.lineTo(0,8);g.closePath();g.fill();
    } else if(type==='scrape') {
      g.fillStyle='#9c7548';round(g,-6,-40,12,29,4);g.fill();
      g.fillStyle='#bfc8c2';g.beginPath();g.moveTo(-6,-14);g.lineTo(6,-14);g.lineTo(20,7);g.lineTo(-20,7);g.closePath();g.fill();
    } else {
      g.fillStyle='#a8824f';round(g,-5,-45,10,36,4);g.fill();
      g.fillStyle='#e3cf9d';round(g,-19,-15,38,22,4);g.fill();
      g.strokeStyle='#b6a170';g.lineWidth=1;
      for(let i=-14;i<=14;i+=4) {g.beginPath();g.moveTo(i,-10);g.lineTo(i+(pressed?3:0),10);g.stroke();}
      g.fillStyle='#8eaa97';round(g,-19,-17,38,7,2);g.fill();
    }
    g.restore();
  }
  function background(g) {
    if(bench){g.drawImage(bench,0,0,390,844);return;}
    bench=document.createElement('canvas');bench.width=780;bench.height=1688;
    const b=bench.getContext('2d');b.scale(2,2);
    const paper=b.createLinearGradient(0,0,390,844);
    paper.addColorStop(0,'#faf4e8');paper.addColorStop(1,'#ece1cc');
    b.fillStyle=paper;b.fillRect(0,0,390,844);
    for(let i=0;i<2600;i++){
      b.fillStyle='rgba(121,100,66,.04)';b.fillRect(noise(i,0)*390,noise(i,1)*844,1,1);
    }
    b.shadowColor='rgba(62,45,26,.18)';b.shadowBlur=18;b.shadowOffsetY=8;
    b.fillStyle='#a08760';round(b,14,249,362,360,29);b.fill();b.shadowColor='transparent';
    const wood=b.createLinearGradient(14,249,376,609);
    wood.addColorStop(0,'#d7bd87');wood.addColorStop(.5,'#9b7a4e');wood.addColorStop(1,'#d1b478');
    b.strokeStyle=wood;b.lineWidth=7;round(b,18,253,354,352,25);b.stroke();
    const felt=b.createRadialGradient(149,348,10,195,426,245);
    felt.addColorStop(0,'#586e5a');felt.addColorStop(1,'#304a3c');
    b.fillStyle=felt;round(b,23,258,344,342,20);b.fill();
    b.save();round(b,23,258,344,342,20);b.clip();
    for(let i=0;i<16000;i++){
      b.fillStyle=i%2?'rgba(255,255,229,.025)':'rgba(8,29,19,.035)';
      b.fillRect(23+noise(i,2)*344,258+noise(i,3)*342,1,1.5);
    }
    b.strokeStyle='rgba(230,230,190,.17)';b.lineWidth=.7;b.setLineDash([2,4]);
    round(b,31,266,328,326,15);b.stroke();b.setLineDash([]);
    const light=b.createLinearGradient(10,260,280,430);
    light.addColorStop(0,'rgba(249,241,192,.12)');light.addColorStop(1,'rgba(249,241,192,0)');
    b.fillStyle=light;b.beginPath();b.moveTo(0,258);b.lineTo(173,258);b.lineTo(344,600);b.lineTo(145,600);b.closePath();b.fill();
    b.restore();
    g.drawImage(bench,0,0,390,844);
  }
  window.RestorationArt={P,round,path,text,plate,soil,shard,repaired,tool,background};
})();


(function () {
  'use strict';
  const M=window.RestorationModel, A=window.RestorationArt, P=A.P;
  const canvas=document.getElementById('game') || document.createElement('canvas');
  if(!canvas.parentNode) document.body.appendChild(canvas);
  canvas.id='game';canvas.tabIndex=0;canvas.style.touchAction='none';
  canvas.setAttribute('aria-label','拾瓷工坊：拖动擦洗碎片、拼接、修补、抛光，然后拍卖。');
  const g=canvas.getContext('2d');
  const KEY='repair-demo-v1';
  let raw=null, storageError=false;
  try{raw=localStorage.getItem(KEY);}catch(_){storageError=true;}
  let s=M.restore(raw)||M.createState(), started=!!M.restore(raw);
  let time=0,last=0,fps=60,fpsTime=0,fpsFrames=0,view='work',preview=null;
  let selectedKind=0,priceText='',buttons=[],focus=-1,history=[],hint=null;
  let toast='',toastUntil=0,drag=null,pointer=null,strokeStage=null,lastPoint=null;
  let activePointerId=null;
  let auctionClock=0,auctionSpeed=0.7,afterCompare=false,autoDone=false,autoCursor=0;
  let fit=1,offsetX=0,offsetY=0,dpr=1;
  let audio=null, soundTime=0;
  const dust=[];
  const buyers=['纹样藏家','窑印收藏家','器物爱好者'];
  const reasons=['喜欢完整的花卉纹样','留意清洗后发现的印记','欣赏器形与完整修复'];
  const labels={collect:['拾起，第一片','把碎片拖入下方托盘，看看里面藏着什么。'],
    clean:['先把它，洗干净','按住软毛刷，慢慢刷掉碎片上的浮土。'],
    assemble:['让纹样，连起来','拖动碎片，旋转方向，沿着边缘慢慢试合。'],
    fill:['一条缝，也认真修','沿着裂缝填入修补材料，补全它的轮廓。'],
    scrape:['把修补处，收平整','沿着浅色接缝轻轻刮平多余的材料。'],
    polish:['最后，让它发光','来回抛光，让修补后的哑光表面变平顺。'],
    finished:['修好了，好好看看','从一堆碎片，变成一件值得留下的器物。'],
    auction:['你的手作，有人喜欢','听听买家的理由，看看它最终会值多少。'],
    sold:['落槌，新的机会','用这次的收益，去找下一件值得修的东西。']};
  const motionPreference=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced=!!(motionPreference&&motionPreference.matches);
  const motion=window.RestorationMotion.create(reduced);
  const scene=document.createElement('canvas'),sceneG=scene.getContext('2d');
  let sceneKey='',sceneInfo=null,transition=null,stageBorn=0,lastInput=0,finishBorn=-10,bidBorn=-10;
  let effects=[],flies=[],displayBalance=s.balance,motionEvents=0;
  const toolNames={clean:'软毛刷',fill:'修补笔',scrape:'刮平刀',polish:'抛光布'};
  function changeMotionPreference(e){
    reduced=!!e.matches;motion.setReduced(reduced);
    if(reduced){transition=null;flies=[];effects=[];dust.length=0;}
  }
  if(motionPreference){
    if(motionPreference.addEventListener)motionPreference.addEventListener('change',changeMotionPreference);
    else if(motionPreference.addListener)motionPreference.addListener(changeMotionPreference);
  }
  function updateProgress(){
    motion.to('progress',motion.value('progress')||{value:0},{value:M.progress(s)},.2);
  }
  function nextUnjoined(){
    const next=s.artifact.pieces.find(p=>!p.joined);
    if(next)s.selected=next.id;
  }
  function burst(x,y,color=P.gold,count=12){
    if(reduced)return;
    for(let i=0;i<count;i++){
      const a=i/count*Math.PI*2;
      effects.push({x,y,vx:Math.cos(a)*(35+Math.random()*40),vy:Math.sin(a)*50-20,life:1,color,size:2+Math.random()*2});
    }
  }
  function flyShard(id,from,to,mask,duration=.5){
    if(reduced)return;
    const key='fly-'+time+'-'+id;
    motion.to(key,from,to,duration);
    flies.push({key,id,kind:s.artifact.kind,mask,born:time,duration});
    motionEvents++;
  }
  function piecePose(p,scale){
    const key='piece-'+p.id;
    return motion.active(key)?motion.value(key):{...p,scale};
  }
  function drawPiece(p,scale,mask,selected){
    const pose=drag&&drag.id===p.id?{...p,scale}:piecePose(p,scale);
    if(drag&&drag.id===p.id&&motion.active('turn'))pose.angle=motion.value('turn').angle;
    A.shard(g,s.artifact.kind,p.id,pose,pose.scale,mask,selected);
  }
  function notice(message){toast=message;toastUntil=time+2.6;}
  if(raw&&!started) notice('上次存档无法读取，已开始新的一批碎片。');
  if(storageError) notice('本地存储不可用，本次进度仅保留在当前窗口。');
  function save(){
    try{localStorage.setItem(KEY,JSON.stringify(s));}
    catch(_){if(!storageError){storageError=true;notice('存储空间不可用，请保持当前窗口开启。');}}
  }
  function feedback(type='tap'){
    if(s.muted)return;
    try{
      if(!audio){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audio=new C();}
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      if(time-soundTime<0.08)return;soundTime=time;
      const rate=audio.sampleRate,n=Math.floor(rate*(type==='brush'?0.045:0.12));
      const buffer=audio.createBuffer(1,n,rate),data=buffer.getChannelData(0);
      const frequency=type==='snap'?690:type==='finish'?830:360;
      for(let i=0;i<n;i++){
        const envelope=Math.sin(i/n*Math.PI)*(1-i/n);
        data[i]=(type==='brush'?(Math.random()-0.5)*0.024:Math.sin(i/rate*frequency*Math.PI*2)*0.07)*envelope;
      }
      const source=audio.createBufferSource();source.buffer=buffer;source.connect(audio.destination);source.start();
    }catch(_){}
  }
  function resize(){
    const w=window.innerWidth||390,h=window.innerHeight||844;
    fit=Math.min(w/390,h/844);offsetX=(w-390*fit)/2;offsetY=(h-844*fit)/2;
    dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    canvas.style.width=w+'px';canvas.style.height=h+'px';
  }
  window.addEventListener('resize',resize);resize();
  function button(label,x,y,w,h,action,style='green',disabled=false){
    const index=buttons.length;buttons.push({label,x,y,w,h,action,disabled});
    g.save();A.round(g,x,y,w,h,style==='small'?8:13);
    g.fillStyle=disabled?'#d9dccf':style==='green'?P.green:style==='white'?'#faf8f0':'#e6e8dd';
    g.fill();g.strokeStyle=focus===index?P.gold:style==='white'?P.line:'rgba(255,255,255,.08)';
    g.lineWidth=focus===index?2:1;g.stroke();
    A.text(g,label,x+w/2,y+h/2,style==='small'?11:14,disabled?'#8e9487':style==='green'?'#fffdf1':P.ink,'center');
    g.restore();
  }
  function header(){
    A.text(g,'拾瓷工坊',25,106,25,P.ink,'left',true);
    g.fillStyle='#e8e6d8';A.round(g,261,88,105,34,17);g.fill();
    g.strokeStyle=P.gold;g.lineWidth=1.3;g.beginPath();g.arc(279,105,7,0,Math.PI*2);g.stroke();
    A.text(g,'文',279,105,8,P.gold,'center');A.text(g,Math.round(displayBalance),352,105,16,P.ink,'right');
    A.text(g,`${M.KINDS[s.artifact.kind].name} · 第${String(s.artifact.id).padStart(2,'0')}件`,25,135,12,P.muted);
    if(started)button('···',316,130,49,28,()=>{view='menu';},'small');
  }
  function steps(){
    const group={collect:0,clean:1,assemble:2,fill:3,scrape:3,polish:4,finished:4,auction:5,sold:5}[s.stage];
    for(let i=0;i<6;i++){
      g.fillStyle=i<=group?P.gold:'#d8d9cc';A.round(g,144+i*18,174,12,3,1.5);g.fill();
    }
  }
  function meter(value,label){
    const visual=motion.value('progress');
    const v=visual?visual.value:value;
    g.fillStyle='rgba(255,255,255,.16)';A.round(g,78,557,234,4,2);g.fill();
    if(v>0){g.fillStyle='#d8bb76';A.round(g,78,557,234*v,4,2);g.fill();}
    A.text(g,label,195,583,11,'#d3ddcc','center');
  }
  function cleanPosition(){return {x:195,y:406,angle:-8};}
  function cleanPose(){
    return motion.active('clean-in')?motion.value('clean-in'):{...cleanPosition(),scale:1.65};
  }
  function fromScreen(x,y,p,scale,kind,id){
    const c=M.geometry(kind).pieces[id].centroid,a=-p.angle*Math.PI/180;
    const dx=(x-p.x)/scale,dy=(y-p.y)/scale;
    return {x:dx*Math.cos(a)-dy*Math.sin(a)+c.x,y:dx*Math.sin(a)+dy*Math.cos(a)+c.y};
  }
  function toScreen(point,p,scale,kind,id){
    const c=M.geometry(kind).pieces[id].centroid,a=p.angle*Math.PI/180;
    const x=(point.x-c.x)*scale,y=(point.y-c.y)*scale;
    return {x:p.x+x*Math.cos(a)-y*Math.sin(a),y:p.y+x*Math.sin(a)+y*Math.cos(a)};
  }
  function shardScale(p){return s.stage==='collect'?(drag&&drag.id===p.id?.73:.62):(drag&&drag.id===p.id?1:p.y>600?0.58:1);}
  function drawTray(){
    const picking=s.stage==='collect';
    A.text(g,picking?'收进托盘':'洗净后，自动换下一片',195,626,11,P.muted,'center');
    g.fillStyle='#e2ddce';A.round(g,20,644,350,77,19);g.fill();
    g.strokeStyle='#cec4af';g.lineWidth=1;g.stroke();
    const pieces=s.artifact.pieces;
    pieces.forEach((p,i)=>{
      const x=27+i*56;
      if(s.selected===i&&!picking){g.fillStyle='rgba(66,98,78,.09)';A.round(g,x,649,51,64,12);g.fill();}
      if(p.picked)A.shard(g,s.artifact.kind,i,{x:x+25,y:674,angle:0},0.28,p.clean);
      else {g.strokeStyle='#bdb59e';g.beginPath();g.arc(x+25,675,13,0,Math.PI*2);g.stroke();}
      if(p.clean.every(Boolean))A.text(g,'✓',x+25,705,10,P.green,'center');
    });
  }
  function drawWork(){
    A.background(g);header();steps();
    const [title,instruction]=labels[s.stage];
    A.text(g,title.replace(/，/g,''),195,215,23,P.ink,'center',true);
    if(s.stage==='collect'){
      s.artifact.pieces.filter(p=>!p.picked).forEach(p=>drawPiece(p,shardScale(p),p.clean,drag&&drag.id===p.id));
      meter(M.progress(s),`已拾起 ${s.artifact.pieces.filter(p=>p.picked).length} / 6 片`);drawTray();
      A.text(g,'点一下拾起 · 也可以拖进托盘',195,785,13,P.ink,'center');
    }else if(s.stage==='clean'){
      const p=s.artifact.pieces[s.selected];
      const pose=cleanPose();
      A.shard(g,s.artifact.kind,p.id,pose,pose.scale,p.clean,true);
      A.text(g,`${p.id+1} / 6`,337,275,11,'#cbd7c6','right');
      meter(M.progress(s),p.clean.every(Boolean)?'这一片已洗净，选下一片继续。':`浮土正在褪去 · ${Math.round(M.progress(s)*100)}%`);
      drawTray();
      drawToolDock(instruction);
    }else if(s.stage==='assemble'){
      g.save();g.translate(s.group.x,s.group.y);g.globalAlpha=0.13;
      g.drawImage(A.plate(s.artifact.kind),-160,-160,320,320);g.restore();
      s.artifact.pieces.filter(p=>p.joined).forEach(p=>drawPiece(p,1,null,false));
      s.artifact.pieces.filter(p=>!p.joined&&(!drag||drag.id!==p.id)).forEach(p=>drawPiece(p,shardScale(p),null,false));
      if(drag&&!drag.group){
        const p=s.artifact.pieces[drag.id],c=M.geometry(s.artifact.kind).pieces[p.id].centroid;
        const tx=s.group.x+c.x,ty=s.group.y+c.y,near=Math.hypot(p.x-tx,p.y-ty)<70;
        if(near){g.strokeStyle='#e3c477';g.lineWidth=2;g.beginPath();g.arc(tx,ty,26+Math.sin(time*8)*2,0,Math.PI*2);g.stroke();}
        drawPiece(p,1,null,true);
      }
      meter(M.progress(s),`已拼合 ${s.artifact.pieces.filter(p=>p.joined).length} / 6 片`);
      A.text(g,'拖到吻合的边缘，靠近时自动转正',195,783,12,P.ink,'center');
      button('提示',311,744,54,25,findHint,'small');
    }else{
      if(afterCompare&&s.stage==='finished'){
        s.artifact.pieces.forEach((p,i)=>A.shard(g,s.artifact.kind,i,{x:88+i%3*107,y:339+Math.floor(i/3)*127,angle:[30,-60,90,-30,60,-90][i]},0.62,M.geometry(s.artifact.kind).pieces[i].cells.map(()=>false)));
      }else{
        const elapsed=time-finishBorn;
        const lift=!reduced&&['finished','sold'].includes(s.stage)&&elapsed<1.1?Math.sin(elapsed/1.1*Math.PI)*.07:0;
        g.save();g.translate(195,404);g.scale(1+lift,1+lift);g.translate(-195,-404);
        A.repaired(g,s,reduced?0:time,pointer);g.restore();
        if(!reduced&&s.stage==='finished'&&elapsed<1.1){
          g.globalAlpha=(1-elapsed/1.1)*.65;g.strokeStyle='#e8d5a3';g.lineWidth=2;
          g.beginPath();g.arc(195,404,140+elapsed*23,0,Math.PI*2);g.stroke();g.globalAlpha=1;
        }
      }
      if(['fill','scrape','polish'].includes(s.stage)){
        const name={fill:'修补笔',scrape:'刮平刀',polish:'抛光布'}[s.stage];
        meter(M.progress(s),`${name} · ${Math.round(M.progress(s)*100)}%`);
        drawToolDock(instruction);
      }else if(s.stage==='finished'){
        if(s.auction&&s.auction.settled&&!s.auction.price){
          A.text(g,'这次底价偏高，买家没有出价。',195,633,14,P.ink,'center');
          A.text(g,'器物还在，改个底价再试一次。',195,658,12,P.muted,'center');
        }else{
          A.text(g,M.KINDS[s.artifact.kind].tag,195,627,20,P.ink,'center',true);
          A.text(g,'纹样完整 · '+M.KINDS[s.artifact.kind].mark,195,656,12,P.muted,'center');
        }
        button(afterCompare?'看修好后':'看看修复前',123,689,144,30,()=>{afterCompare=!afterCompare;},'small');
        button('为它定价，送去拍卖',25,765,340,46,openAuction);
      }else if(s.stage==='auction'){
        const a=s.auction,index=Math.min(a.shown||0,a.bids.length);
        const bid=a.bids[index-1];
        A.text(g,bid?'当前最高报价':'正在等待第一位买家',195,626,12,P.muted,'center');
        g.save();g.translate(195,662);const bump=reduced?1:1+Math.sin(Math.min(1,(time-bidBorn)/.3)*Math.PI)*.13;g.scale(bump,bump);
        A.text(g,bid?`${bid.price} 文`:'—',0,0,32,P.ink,'center',true);g.restore();
        for(let i=0;i<3;i++){
          const x=88+i*107,active=bid&&bid.buyer===i;
          g.fillStyle=active?'#d9bb79':'#e0e1d5';g.beginPath();g.arc(x,716,17,0,Math.PI*2);g.fill();
          A.text(g,['花','印','器'][i],x,716,13,active?P.ink:P.muted,'center',true);
          A.text(g,buyers[i],x,744,9,P.muted,'center');
        }
        A.text(g,bid?reasons[bid.buyer]:'底价 '+a.reserve+' 文',195,608,11,P.muted,'center');
        button('加速看完',25,765,340,46,()=>{auctionSpeed=0.12;},'white');
      }else{
        const r=s.records.find(r=>r.id===s.artifact.id);
        A.text(g,'成交 '+r.price+' 文',195,628,28,P.ink,'center',true);
        A.text(g,`购入 ${r.cost} 文  ·  本件收益 ${r.price-r.cost>=0?'+':''}${r.price-r.cost} 文`,195,665,13,P.muted,'center');
        A.text(g,s.unlocked?'雅集已开放，那里有新的纹样。':'下一件，会是什么模样？',195,704,12,P.green,'center');
        button('去市场，挑下一批碎片',25,765,340,46,()=>{view='market';});
      }
    }
    if(hint&&hint.until>time&&view==='work'){
      g.strokeStyle=P.gold;g.lineWidth=2;g.setLineDash([4,4]);g.beginPath();g.arc(hint.x,hint.y,24,0,Math.PI*2);g.stroke();g.setLineDash([]);
    }
    if(pointer&&['clean','fill','scrape','polish'].includes(s.stage))A.tool(g,pointer.x,pointer.y,s.stage,true);
    dust.forEach(p=>{g.globalAlpha=p.life;g.fillStyle=p.color;g.beginPath();g.arc(p.x,p.y,p.size,0,Math.PI*2);g.fill();});g.globalAlpha=1;
  }
  function drawToolDock(instruction){
    const tool=toolNames[s.stage];
    const age=time-stageBorn;
    g.save();g.translate(reduced?0:Math.max(0,1-age/.45)*60,0);
    g.fillStyle='#e4dfd0';A.round(g,111,733,168,71,20);g.fill();
    A.tool(g,153,778,s.stage,false);A.text(g,tool,200,762,14,P.ink,'center');
    A.text(g,'已经准备好了',212,784,9,P.muted,'center');g.restore();
    A.text(g,instruction.replace('按住软毛刷，','').replace('慢慢','').replace('轻轻',''),195,820,11,P.muted,'center');
    button('提示',311,754,54,26,findHint,'small');
    if(!pointer&&time-lastInput>2){
      const geo=M.geometry(s.artifact.kind);
      const points=s.stage==='clean'?geo.pieces[s.selected].cells:s.stage==='polish'?geo.surface:geo.seams;
      const values=s.stage==='clean'?s.artifact.pieces[s.selected].clean:s.artifact[s.stage];
      const p=points.find((_,i)=>!values[i]);
      if(p){
        const pt=s.stage==='clean'?toScreen(p,cleanPosition(),1.65,s.artifact.kind,s.selected):{x:195+p.x,y:404+p.y};
        g.save();g.globalAlpha=.45;A.tool(g,pt.x+(reduced?0:Math.sin(time*3)*13),pt.y,s.stage,true);g.restore();
      }
    }
  }
  function drawTitle(){
    A.background(g);header();
    A.text(g,'把碎片修漂亮',195,205,28,P.ink,'center',true);
    A.text(g,'再卖出下一次机会',195,238,15,P.muted,'center');
    s.artifact.pieces.forEach((p,i)=>A.shard(g,0,i,{x:195+M.geometry(0).pieces[i].centroid.x*1.2,y:408+M.geometry(0).pieces[i].centroid.y*1.2+(reduced?0:Math.sin(time*1.2+i)*3),angle:reduced?0:Math.sin(time*.7+i)*2},1,null));
    A.text(g,'清洗 · 拼接 · 抛光 · 拍卖',195,631,14,P.ink,'center');
    A.text(g,'一批碎片，一点耐心，一件漂亮的旧物。',195,660,12,P.muted,'center');
    button('拾起第一批碎片',25,754,340,51,start);
  }
  function screenHeader(title,subtitle,back){
    g.fillStyle=P.cream;g.fillRect(0,0,390,844);
    button('返回',25,91,67,32,back,'white');A.text(g,s.balance+' 文',365,108,16,P.ink,'right');
    A.text(g,title,25,161,27,P.ink,'left',true);A.text(g,subtitle,25,198,12,P.muted);
  }
  function drawMarket(){
    screenHeader(s.unlocked?'旧市与雅集':'逛逛旧市','先看看碎片，再决定这次修什么。',()=>view='work');
    M.KINDS.forEach((kind,i)=>{
      const y=227+i*147,locked=i===2&&!s.unlocked;
      g.fillStyle='#fdfaf2';A.round(g,25,y,340,131,15);g.fill();g.strokeStyle=P.line;g.stroke();
      const geo=M.geometry(i);
      for(let j=0;j<3;j++)A.shard(g,i,j,{x:77+Math.cos(j*2.1)*27,y:y+57+Math.sin(j*2.1)*20,angle:j*35},0.37,geo.pieces[j].cells.map(()=>false));
      A.text(g,kind.name,149,y+27,18,P.ink,'left',true);
      A.text(g,kind.cost+' 文 · 完整六片',149,y+55,12,P.muted);
      A.text(g,locked?'售出2件，余额达160文开放':kind.tag+'，值得慢慢洗出来。',149,y+81,10,P.muted);
      button(locked?'先看看':'观察碎片',258,y+96,91,25,()=>openPreview(i),'white');
    });
    button('去免费拾取一批',25,756,340,46,()=>act(()=>{M.freeBatch(s);view='work';history=[];save();}));
    A.text(g,'纯游戏币交易 · 资金不足也能继续修复',195,817,10,P.muted,'center');
  }
  function openPreview(kind){
    selectedKind=kind;
    const state=M.createState();state.artifact=M.newArtifact(kind,1,0,true);state.stage='clean';
    try{
      const raw=localStorage.getItem(KEY+'-preview-'+kind);
      if(raw){const mask=JSON.parse(raw);if(Array.isArray(mask)&&mask.length===state.artifact.pieces[0].clean.length&&mask.every(v=>typeof v==='boolean'))state.artifact.pieces[0].clean=mask;}
    }catch(_){}
    preview=state;view='preview';hint=null;
  }
  function drawPreview(){
    A.background(g);
    button('返回市场',25,90,89,33,()=>view='market','white');
    A.text(g,'先看一眼碎片',25,158,25,P.ink,'left',true);
    A.text(g,'轻刷浮土，看看露出的纹样。',25,198,13,P.muted);
    A.shard(g,selectedKind,0,cleanPosition(),1.48,preview.artifact.pieces[0].clean,true);
    A.text(g,'购买前只揭露一部分，完整图案留给修复。',195,574,11,P.muted,'center');
    const kind=M.KINDS[selectedKind];
    A.text(g,kind.name,25,644,23,P.ink,'left',true);
    A.text(g,'这一批含完整六片 · '+kind.tag,25,681,12,P.muted);
    A.text(g,'购入价 '+kind.cost+' 文',25,715,17,P.green);
    const locked=selectedKind===2&&!s.unlocked, busy=s.stage!=='sold';
    button(busy?'先修好并出售当前器物':locked?'雅集尚未开放':'买下这批碎片',25,763,340,47,()=>act(()=>{
      M.purchase(s,selectedKind);
      s.artifact.pieces[0].clean=preview.artifact.pieces[0].clean.slice();
      if(preview.artifact.found)s.artifact.found=true;
      view='work';history=[];save();feedback('snap');
    }),'green',busy||locked);
    if(pointer)A.tool(g,pointer.x,pointer.y,'clean',true);
  }
  function openAuction(){priceText=String(s.auction?s.auction.reserve:M.KINDS[s.artifact.kind].reserve);view='price';afterCompare=false;}
  function drawPrice(){
    screenHeader('给它一个合适的底价','底价是你愿意接受的最低成交价。',()=>view='work');
    g.save();g.translate(195,321);g.scale(0.7,0.7);g.drawImage(A.plate(s.artifact.kind),-160,-160,320,320);g.restore();
    const kind=M.KINDS[s.artifact.kind];
    A.text(g,kind.name,195,440,20,P.ink,'center',true);
    A.text(g,`参考估价 ${kind.estimate[0]}—${kind.estimate[1]} 文`,195,474,15,P.green,'center');
    A.text(g,'本件成本 '+s.artifact.cost+' 文 · '+kind.mark,195,504,12,P.muted,'center');
    A.text(g,'买家关注：纹样、印记与完整器形',195,531,11,P.muted,'center');
    g.fillStyle='#e7e9de';A.round(g,25,558,340,78,14);g.fill();
    A.text(g,'拍卖底价',44,579,11,P.muted);
    A.text(g,(priceText||'输入金额')+' 文',195,605,27,P.ink,'center',true);
    buttons.push({label:'输入底价',x:25,y:558,w:340,h:78,action:()=>view='keypad',disabled:false});
    button('输入金额',123,650,144,36,()=>view='keypad','white');
    const high=Number(priceText)>kind.estimate[1];
    A.text(g,high?'底价高于参考估价，可能无人出价。':'估价只是参考，实际价格由买家竞价产生。',195,717,11,high?P.gold:P.muted,'center');
    button('确认底价，开始拍卖',25,765,340,46,()=>act(()=>{
      if(!/^[1-9]\d*$/.test(priceText))throw new Error('请输入正整数底价');
      M.startAuction(s,Number(priceText));s.auction.shown=0;
      auctionClock=0;auctionSpeed=0.7;view='work';save();
    }));
  }
  function drawKeypad(){
    screenHeader('设置拍卖底价','金额为正整数游戏币。',()=>view='price');
    g.fillStyle='#e7e9de';A.round(g,25,259,340,85,15);g.fill();
    A.text(g,priceText||'0',195,302,35,P.ink,'center',true);
    const keys=['1','2','3','4','5','6','7','8','9','清空','0','删除'];
    keys.forEach((key,i)=>button(key,25+i%3*117,380+Math.floor(i/3)*66,106,54,()=>typePrice(key),'white'));
    button('使用这个底价',25,716,340,50,()=>view='price');
  }
  function typePrice(key){
    if(key==='清空')priceText='';
    else if(key==='删除')priceText=priceText.slice(0,-1);
    else if(priceText.length<6)priceText=(priceText==='0'?'':priceText)+key;
  }
  function drawRecords(){
    screenHeader('修好的，都会留下','卖出的是器物，留下的是你的修复记录。',()=>view='work');
    if(!s.records.length){A.text(g,'第一件成品，就快出现在这里了。',195,385,15,P.muted,'center');}
    const rows=s.records.slice(-3).reverse();
    rows.forEach((r,i)=>{
      const y=240+i*137;g.fillStyle='#fcfaf2';A.round(g,25,y,340,120,15);g.fill();
      g.save();g.translate(90,y+59);g.scale(0.35,0.35);g.drawImage(A.plate(r.kind),-160,-160,320,320);g.restore();
      A.text(g,M.KINDS[r.kind].name,153,y+37,18,P.ink,'left',true);
      A.text(g,r.sold?'已成交 '+r.price+' 文':'修复完成 · 尚未出售',153,y+69,12,P.muted);
      A.text(g,'第 '+String(r.id).padStart(2,'0')+' 件',153,y+95,10,P.muted);
    });
    A.text(g,'累计修好 '+s.records.length+' 件 · 已售出 '+s.sales+' 件',195,705,12,P.muted,'center');
    button('返回修复台',25,756,220,46,()=>view='work');
    button('重新体验',258,756,107,46,()=>view='reset','white');
  }
  function drawReset(){
    drawRecords();
    g.fillStyle='rgba(30,44,34,.5)';g.fillRect(0,0,390,844);buttons=[];
    g.fillStyle=P.cream;A.round(g,25,316,340,207,20);g.fill();
    A.text(g,'重新拾起第一批？',195,352,22,P.ink,'center',true);
    A.text(g,'本机的修复进度、游戏币和成品记录将清空。',195,389,11,P.muted,'center');
    button('保留进度',44,443,140,49,()=>view='records','white');
    button('确认重开',205,443,140,49,()=>{
      s=M.createState();started=true;history=[];view='work';save();notice('新的碎片，新的开始。');
    });
  }
  function draw(){
    const key=[started,view,s.stage,s.artifact.id,s.selected,afterCompare].join('-');
    if(sceneKey&&key!==sceneKey){
      const selectionOnly=sceneInfo&&sceneInfo.view===view&&sceneInfo.stage===s.stage&&sceneInfo.id===s.artifact.id&&sceneInfo.started===started&&sceneInfo.compare===afterCompare;
      if(!reduced&&!selectionOnly){
        scene.width=canvas.width;scene.height=canvas.height;sceneG.drawImage(canvas,0,0);
        transition={born:time,duration:view==='work'?.45:.28,mode:sceneInfo&&sceneInfo.view===view?'work':'page'};motionEvents++;
      }
      stageBorn=time;
      if(!selectionOnly||s.stage==='clean'){
        motion.clear('progress');motion.to('progress',{value:0},{value:M.progress(s)},.35);
      }
    }
    sceneKey=key;
    sceneInfo={view,stage:s.stage,id:s.artifact.id,started,compare:afterCompare};
    g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#dce0d4';g.fillRect(0,0,canvas.width/dpr,canvas.height/dpr);
    g.translate(offsetX,offsetY);g.scale(fit,fit);buttons=[];
    if(!started)drawTitle();
    else if(view==='market')drawMarket();
    else if(view==='preview')drawPreview();
    else if(view==='price')drawPrice();
    else if(view==='keypad')drawKeypad();
    else if(view==='records')drawRecords();
    else if(view==='reset')drawReset();
    else if(view==='menu')drawMenu();
    else drawWork();
    if(!reduced){
      flies.forEach(f=>{
        const pose=motion.value(f.key),t=(time-f.born)/f.duration;
        if(pose){A.shard(g,f.kind,f.id,{...pose,y:pose.y-Math.sin(Math.PI*Math.min(1,t))*35},pose.scale,f.mask,true);}
      });
      effects.forEach(p=>{
        g.globalAlpha=Math.max(0,p.life);
        if(p.coin){
          g.fillStyle='#dcb967';g.beginPath();g.arc(p.x,p.y,6,0,Math.PI*2);g.fill();
          g.strokeStyle='#fff0b3';g.stroke();
        }else {g.fillStyle=p.color;g.beginPath();g.arc(p.x,p.y,p.size,0,Math.PI*2);g.fill();}
      });g.globalAlpha=1;
      if(s.stage==='sold'&&time-finishBorn<.8){
        g.save();g.translate(285,308);g.rotate(-.65+Math.sin(Math.min(1,(time-finishBorn)/.35)*Math.PI)*.9);
        g.fillStyle='#b59258';A.round(g,-4,-8,8,64,3);g.fill();g.fillStyle='#715037';A.round(g,-22,-17,44,20,5);g.fill();g.restore();
      }
    }
    if(toast&&toastUntil>time){
      g.fillStyle='rgba(49,69,54,.94)';A.round(g,25,727,340,28,10);g.fill();
      A.text(g,toast,195,741,11,'#fcf9ee','center');
    }
    if(transition){
      const t=(time-transition.born)/transition.duration;
      if(t>=1)transition=null;
      else{
        g.save();
        if(transition.mode==='work'){
          g.beginPath();g.rect(23,272,344,276);g.clip();
          g.setTransform(1,0,0,1,0,0);g.globalAlpha=1-window.RestorationMotion.ease(t);
          g.drawImage(scene,0,0,canvas.width,canvas.height);
        }else{
          g.setTransform(1,0,0,1,0,0);
          if(t<.35){
            g.fillStyle=P.cream;g.fillRect(0,0,canvas.width,canvas.height);
            g.globalAlpha=1-window.RestorationMotion.ease(t/.35);g.drawImage(scene,0,0,canvas.width,canvas.height);
          }else{
            g.globalAlpha=1-window.RestorationMotion.ease((t-.35)/.65);g.fillStyle=P.cream;g.fillRect(0,0,canvas.width,canvas.height);
          }
        }
        g.restore();
      }
    }
  }
  function drawMenu(){
    drawWork();buttons=[];
    g.fillStyle='rgba(23,37,30,.56)';g.fillRect(0,0,390,844);
    g.fillStyle=P.cream;A.round(g,25,286,340,287,24);g.fill();
    A.text(g,'工坊小憩',195,324,23,P.ink,'center',true);
    button('继续修复',45,359,300,43,()=>view='work');
    button('藏品册',45,412,145,43,()=>view='records','white');
    button(s.muted?'打开声音':'关闭声音',200,412,145,43,()=>{s.muted=!s.muted;save();},'white');
    button('逛市场',45,465,300,43,()=>view='market','white');
    A.text(g,'进度会自动保存',195,545,11,P.muted,'center');
  }
  function start(){started=true;save();feedback();}
  function act(action){try{action();}catch(e){notice(e.message);}}
  function remember(){history.push(JSON.stringify(s));if(history.length>12)history.shift();}
  function undo(){
    const previous=M.restore(history.pop());
    if(!previous||previous.stage!==s.stage){notice('当前工序没有可撤回的操作。');return;}
    s=previous;hint=null;save();feedback();
  }
  function rotate(direction){
    if(s.artifact.pieces[s.selected].joined){notice('这部分已拼好，可以整体拖动。');return;}
    remember();M.rotate(s,s.selected,direction);save();feedback();
  }
  function findHint(){
    const geo=M.geometry(s.artifact.kind);let point;
    if(s.stage==='clean'){
      point=geo.pieces[s.selected].cells.find((_,i)=>!s.artifact.pieces[s.selected].clean[i]);
      if(point)point=toScreen(point,cleanPosition(),1.65,s.artifact.kind,s.selected);
    }else if(s.stage==='assemble'){
      const p=s.artifact.pieces[s.selected].joined?s.artifact.pieces.find(p=>!p.joined):s.artifact.pieces[s.selected];
      s.selected=p.id;const c=geo.pieces[p.id].centroid;point={x:s.group.x+c.x,y:s.group.y+c.y};
      notice('把这一片拖到光圈，靠近时会自动转正。');
    }else if(['fill','scrape','polish'].includes(s.stage)){
      const points=s.stage==='polish'?geo.surface:geo.seams;
      point=points.find((_,i)=>!s.artifact[s.stage][i]);if(point)point={x:195+point.x,y:404+point.y};
    }
    if(point)hint={...point,until:time+4};else notice('这里已经处理好了。');
  }
  function eventPoint(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left-offsetX)/fit,y:(e.clientY-r.top-offsetY)/fit};}
  function press(x,y){
    lastInput=time;
    if(!started){start();return;}
    const b=buttons.slice().reverse().find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
    if(b){if(!b.disabled){b.action();feedback();draw();}return;}
    pointer={x,y};lastPoint=null;strokeStage=s.stage;
    if(view==='preview'){stroke(x,y);return;}
    if(view!=='work'){pointer=null;return;}
    if(['clean','fill','scrape','polish'].includes(s.stage)){remember();stroke(x,y);return;}
    if(['collect','assemble'].includes(s.stage)){
      const p=s.artifact.pieces.slice().reverse().find(p=>{
        if(s.stage==='collect'&&p.picked)return false;
        const pose=piecePose(p,shardScale(p));
        const local=fromScreen(x,y,pose,pose.scale,s.artifact.kind,p.id);
        return M.inside(local,M.geometry(s.artifact.kind).pieces[p.id].points);
      });
      if(p){
        remember();s.selected=p.id;
        if(motion.active('piece-'+p.id)){
          const pose=motion.value('piece-'+p.id);Object.assign(p,{x:pose.x,y:pose.y,angle:pose.angle});
        }
        motion.clear('piece-'+p.id);motion.clear('turn');
        drag={id:p.id,group:p.joined,x,y,startX:x,startY:y,ox:p.x-x,oy:p.y-y};
        hint=null;feedback();
      }
    }
  }
  function move(x,y){
    if(!pointer)return;
    lastInput=time;
    pointer={x,y};
    if(drag){
      if(drag.group){M.moveGroup(s,x-drag.x,y-drag.y);drag.x=x;drag.y=y;}
      else {
        const p=s.artifact.pieces[drag.id];p.x=Math.max(34,Math.min(356,x+drag.ox));p.y=Math.max(285,Math.min(713,y+drag.oy));
        if(s.stage==='assemble'){
          const c=M.geometry(s.artifact.kind).pieces[p.id].centroid;
          if(Math.hypot(p.x-s.group.x-c.x,p.y-s.group.y-c.y)<95&&p.angle!==0){
            motion.to('turn',{angle:p.angle},{angle:0},.2);p.angle=0;motionEvents++;
          }
        }
      }
    }else stroke(x,y);
  }
  function release(cancel=false){
    lastInput=time;
    if(drag&&!cancel){
      const p=s.artifact.pieces[drag.id];
      if(s.stage==='collect'){
        if(p.y>=623||Math.hypot(pointer.x-drag.startX,pointer.y-drag.startY)<12){
          flyShard(p.id,{...p,scale:.73},{x:52+p.id*56,y:674,angle:0,scale:.28},p.clean,.42);
          M.collect(s,p.id);updateProgress();feedback('snap');burst(52+p.id*56,674,'#d6c29a',6);
        }
      }else if(!drag.group){
        const from={...p,angle:motion.active('turn')?motion.value('turn').angle:p.angle,scale:1},before=s.stage;
        motion.clear('turn');
        if(M.drop(s,drag.id)){
          motion.to('piece-'+p.id,from,{...p,scale:1},.24);motionEvents++;feedback('snap');burst(p.x,p.y,'#f1deb0',10);
          nextUnjoined();updateProgress();
          if(before!==s.stage){stageBorn=time;finishBorn=time;history=[];}
        }else {
          const to={x:59+p.id%3*132,y:624+Math.floor(p.id/3)*87,angle:p.angle,scale:.58};
          motion.to('piece-'+p.id,from,to,.32);Object.assign(p,{x:to.x,y:to.y});motionEvents++;
        }
      }
    }
    drag=null;pointer=null;lastPoint=null;strokeStage=null;activePointerId=null;
    if(view==='work'&&s.stage==='clean'&&s.artifact.pieces[s.selected].clean.every(Boolean)){
      const next=s.artifact.pieces.find(p=>!p.clean.every(Boolean));
      if(next){
        const old=s.selected;
        flyShard(old,{...cleanPosition(),scale:1.65},{x:52+old*56,y:674,angle:0,scale:.28},null,.5);
        s.selected=next.id;motion.clear('clean-in');
        motion.to('clean-in',{x:52+next.id*56,y:674,angle:0,scale:.28},{...cleanPosition(),scale:1.65},.5);
        feedback('snap');
      }
    }
    save();draw();
  }
  function stroke(x,y){
    const target=view==='preview'?preview:s;
    if(!target||view!=='work'&&view!=='preview')return;
    if(view==='work'&&strokeStage!==s.stage)return;
    if(view==='preview'&&M.progress(preview)>=0.4)return;
    const pose=view==='preview'?{...cleanPosition(),scale:1.48}:cleanPose();
    const local=target.stage==='clean'?fromScreen(x,y,pose,pose.scale,target.artifact.kind,target.selected):{x:x-195,y:y-404};
    const start=lastPoint||local,steps=Math.max(1,Math.ceil(Math.hypot(local.x-start.x,local.y-start.y)/8));
    let changed=false;const before=target.stage;
    for(let i=1;i<=steps;i++){
      if(target.stage!==before)break;
      if(view==='preview'&&M.progress(preview)>=0.4)break;
      changed=M.brush(target,start.x+(local.x-start.x)*i/steps,start.y+(local.y-start.y)*i/steps)||changed;
    }
    lastPoint=local;
    if(changed){
      feedback('brush');
      motion.to('progress',motion.value('progress')||{value:0},{value:M.progress(target)},.16);
      if(!reduced)for(let i=0;i<5;i++)dust.push({x:x+(Math.random()-.5)*20,y:y+(Math.random()-.5)*16,size:before==='clean'?2+Math.random()*3:1+Math.random()*2,vx:(Math.random()-0.5)*65,vy:-15-Math.random()*25,life:1,color:before==='clean'?(i%2?'#e7ede4':'#b4a88a'):'#e3d1a1'});
      if(view==='preview'){
        try{localStorage.setItem(KEY+'-preview-'+selectedKind,JSON.stringify(preview.artifact.pieces[0].clean));}catch(_){}
      }else if(before!==s.stage){
        history=[];hint=null;stageBorn=time;feedback('finish');
        if(s.stage==='assemble'){
          s.artifact.pieces.forEach(p=>motion.to('piece-'+p.id,{x:52+p.id*56,y:674,angle:0,scale:.28},{...p,scale:.58},.6));
        }
        if(s.stage==='finished'){finishBorn=time;dust.length=0;burst(195,404,'#e7d4a0',24);}
        save();
      }
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==undefined&&e.button!==0)return;
    if(activePointerId!==null)return;activePointerId=e.pointerId;e.preventDefault();canvas.focus();
    if(canvas.setPointerCapture)try{canvas.setPointerCapture(e.pointerId);}catch(_){}
    const p=eventPoint(e);press(p.x,p.y);
  });
  canvas.addEventListener('pointermove',e=>{if(e.pointerId===activePointerId&&pointer){e.preventDefault();const p=eventPoint(e);move(p.x,p.y);}});
  canvas.addEventListener('pointerup',e=>{if(e.pointerId===activePointerId)release();});
  canvas.addEventListener('pointercancel',e=>{if(e.pointerId===activePointerId)release(true);});
  window.addEventListener('blur',()=>{release(true);if(audio&&audio.state==='running')audio.suspend().catch(()=>{});});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){save();release(true);}});
  window.addEventListener('keydown',e=>{
    if(e.key==='Tab'){e.preventDefault();focus=(focus+1)%Math.max(1,buttons.length);return;}
    if(!started&&e.key==='Enter'){start();return;}
    if((view==='price'||view==='keypad')&&/^\d$/.test(e.key)){typePrice(e.key);return;}
    if((view==='price'||view==='keypad')&&e.key==='Backspace'){e.preventDefault();typePrice('删除');return;}
    if(e.key==='Escape'){view='work';return;}
    if(e.key==='Enter'&&focus>=0&&buttons[focus]){buttons[focus].action();return;}
    if(view==='work'&&(e.key===' '||e.key==='Enter')){
      e.preventDefault();
      if(s.stage==='collect'){
        const p=s.artifact.pieces.find(p=>!p.picked);
        if(p){press(p.x,p.y);release();}
      }else if(toolNames[s.stage]){
        const geo=M.geometry(s.artifact.kind);
        const points=s.stage==='clean'?geo.pieces[s.selected].cells:s.stage==='polish'?geo.surface:geo.seams;
        const values=s.stage==='clean'?s.artifact.pieces[s.selected].clean:s.artifact[s.stage];
        const point=points.find((_,i)=>!values[i]);
        if(point){
          const pose=cleanPose();
          const p=s.stage==='clean'?toScreen(point,pose,pose.scale,s.artifact.kind,s.selected):{x:195+point.x,y:404+point.y};
          press(p.x,p.y);release();
        }
      }
      return;
    }
    if(s.stage==='assemble'&&view==='work'){
      if(e.key.toLowerCase()==='r'){rotate(e.shiftKey?-1:1);return;}
      const delta={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];
      if(delta){
        e.preventDefault();const p=s.artifact.pieces[s.selected];
        if(p.joined)M.moveGroup(s,...delta);
        else{
          motion.clear('piece-'+p.id);
          p.x=Math.max(34,Math.min(356,p.x+delta[0]));p.y=Math.max(285,Math.min(713,p.y+delta[1]));
          if(M.drop(s,p.id)){feedback('snap');burst(p.x,p.y);nextUnjoined();}
          updateProgress();
        }
        save();
      }
    }
  });
  function tick(now){
    const dt=last?Math.min(0.05,(now-last)/1000):0;last=now;time+=dt;
    motion.step(dt);
    displayBalance=reduced?s.balance:displayBalance+(s.balance-displayBalance)*Math.min(1,dt*8);
    for(let i=effects.length-1;i>=0;i--){
      const p=effects[i];
      if(p.coin){
        const t=Math.max(0,Math.min(1,(time-p.born)/p.duration)),e=window.RestorationMotion.ease(t);
        p.x=p.ox+(335-p.ox)*e;p.y=p.oy+(105-p.oy)*e-Math.sin(t*Math.PI)*80;p.life=1-t;
      }else {p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=80*dt;p.life-=dt*1.8;}
      if(p.life<=0)effects.splice(i,1);
    }
    flies=flies.filter(f=>{if(time-f.born<f.duration)return true;motion.clear(f.key);return false;});
    fpsTime+=dt;fpsFrames++;if(fpsTime>=0.5){fps=Math.round(fpsFrames/fpsTime);fpsTime=0;fpsFrames=0;}
    for(let i=dust.length-1;i>=0;i--){const p=dust[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt*2.5;if(p.life<=0)dust.splice(i,1);}
    if(started&&s.stage==='auction'){
      auctionClock+=dt;
      if(auctionClock>=auctionSpeed){
        auctionClock=0;
        if((s.auction.shown||0)<s.auction.bids.length){s.auction.shown=(s.auction.shown||0)+1;bidBorn=time;feedback('snap');}
        else{
          try{
            M.settleAuction(s);feedback('finish');finishBorn=time;
            if(s.stage==='finished')notice('无人达到底价，器物保留。');
            else if(!reduced)for(let i=0;i<12;i++)effects.push({coin:true,x:195,y:630,ox:155+Math.random()*80,oy:620+Math.random()*30,born:time+i*.045,duration:.8,life:1});
          }
          catch(e){s.stage='finished';s.auction=null;notice(e.message);}
        }
        save();
      }
    }
    draw();window.requestAnimationFrame(tick);
  }
  function tap(label){const b=buttons.find(b=>b.label===label);if(!b)return false;press(b.x+b.w/2,b.y+b.h/2);release();return true;}
  // The autopilot makes real moves through the same pointer handlers and rules.
  window.__autoplay=function(){
    if(transition||motion.active('clean-in')||flies.length)return;
    if(!started){start();draw();return;}
    if(s.artifact.id>1){autoDone=true;return;}
    if(view==='price'){tap('确认底价，开始拍卖');return;}
    if(view==='market'){openPreview(0);draw();return;}
    if(view==='preview'){tap('买下这批碎片');return;}
    if(view!=='work')return;
    if(s.stage==='collect'){
      const p=s.artifact.pieces.find(p=>!p.picked),c=M.geometry(s.artifact.kind).pieces[p.id].centroid;
      const point=toScreen(c,p,0.62,s.artifact.kind,p.id);
      press(point.x,point.y);move(point.x,680);release();return;
    }
    if(s.stage==='clean'){
      const piece=s.artifact.pieces[s.selected];
      const cell=M.geometry(s.artifact.kind).pieces[piece.id].cells.find((_,i)=>!piece.clean[i]);
      if(!cell){release();return;}
      const point=toScreen(cell,cleanPosition(),1.65,s.artifact.kind,piece.id);
      press(point.x,point.y);release();return;
    }
    if(s.stage==='assemble'){
      const p=s.artifact.pieces.find(p=>!p.joined);s.selected=p.id;
      const c=M.geometry(s.artifact.kind).pieces[p.id].centroid;
      press(p.x,p.y);move(s.group.x+c.x,s.group.y+c.y);release();return;
    }
    if(['fill','scrape','polish'].includes(s.stage)){
      const points=s.stage==='polish'?M.geometry(s.artifact.kind).surface:M.geometry(s.artifact.kind).seams;
      const p=points.find((_,i)=>!s.artifact[s.stage][i]);
      if(p){press(195+p.x,404+p.y);release();}return;
    }
    if(s.stage==='finished'){tap('为它定价，送去拍卖');return;}
    if(s.stage==='sold'){tap('去市场，挑下一批碎片');return;}
    autoCursor++;
  };
  window.__gameState=()=>({
    phase:!started?'title':autoDone?'won':'playing',stage:s.stage,view,score:s.sales,hearts:3,fps,
    hero:{x:195,y:404},heroOnScreen:false,pickups:[],enemies:[],world:{w:390,h:844},
    balance:s.balance,artifactId:s.artifact.id,selected:s.selected,progress:M.progress(s),
    bids:s.auction?s.auction.bids:[],records:s.records,storageError
  });
  window.__repairDebug={
    state:()=>JSON.parse(JSON.stringify(s)),
    buttons:()=>buttons.map(({label,x,y,w,h})=>({label,x,y,w,h})),
    pointer:{press,move,release},
    // Inspection only; testing still uses actual user controls.
    localPoint:(p)=>toScreen(p,cleanPosition(),1.65,s.artifact.kind,s.selected),
    motion:()=>({events:motionEvents,transition:!!transition,flies:flies.length,reduced}),
    poses:()=>({clean:cleanPose(),progress:motion.value('progress'),selected:piecePose(s.artifact.pieces[s.selected],shardScale(s.artifact.pieces[s.selected]))}),
    model:M
  };
  draw();window.requestAnimationFrame(tick);
})();

