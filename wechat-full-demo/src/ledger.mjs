import catalog from './reference/catalog.mjs';
import {MarketData} from './reference/market-data.mjs';
import {createMarketStore} from './reference/market-state.mjs';
import {createMarketAssets} from './reference/market-assets.mjs';
import {attachAuction, auctionPlan, createAuctionProfile, VALUES} from './reference/auction-state.mjs';
import {createStorage} from './storage.mjs';
import {attachTools, TOOL_DEFINITIONS} from './reference/tool-state.mjs';

export {auctionPlan, createAuctionProfile, VALUES, TOOL_DEFINITIONS};
export const items = catalog.items;
export const gradeNames = catalog.gradeNames;
export const categories = catalog.categories;
export const achievements = catalog.achievements;
export const artifactMetadata = Object.freeze({items, gradeNames, categories, achievements});

const clone = value => JSON.parse(JSON.stringify(value));
const saveFailure = () => new Error('Storage save failed; ledger unchanged');
const CAP = 999999;
const money = n => Number.isSafeInteger(n) && n >= 0 && n <= CAP;

function preserveLegacyMergeConditions(store, storage) {
  const byDate = new Map(), standalone = new Set(), selected = new Map();
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith('shici-original-layout-record-v2-')) continue;
    try {
      const record = JSON.parse(storage.getItem(key));
      if (items.find(item => item.id === record?.itemId)?.grades.includes(record.grade) &&
        typeof record.batchId === 'string') {
        byDate.set(record.completedAt, record.batchId);
        standalone.add(record.batchId);
      }
    } catch {}
  }
  let collection;
  try { collection = JSON.parse(storage.getItem('shici-original-layout-assets-collection-v2')); } catch {}
  for (const record of collection?.records || []) {
    if (!items.find(item => item.id === record?.itemId)?.grades.includes(record.grade) ||
      typeof record.id !== 'string' || typeof record.sold !== 'boolean' || !money(record.price)) continue;
    const batchId = byDate.get(record.id.replace(/^REPAIR-/, '')) || record.batchId || 'legacy-' + record.id;
    // Match the reference merge's last eligible record, even if its condition is absent.
    selected.set(batchId, record.condition);
  }
  for (const repair of store.data.repairs) {
    const condition = selected.get(repair.batchId);
    if (standalone.has(repair.batchId) && repair.condition === undefined &&
      Number.isInteger(condition) && condition >= 0 && condition <= 100) repair.condition = condition;
  }
}

// Share the H5 settlement implementation; retain only the native legacy merge.
function attachCurrentAuction(store, options) {
  const migrating = store.data.auctionVersion !== 1;
  attachAuction(store, options);
  if (migrating) preserveLegacyMergeConditions(store, options.storage);
  return store;
}

export function createLedger({storage, random = Math.random, now = Date.now} = {}) {
  const nativeStorage = createStorage(storage);
  const math = Object.create(Math);
  math.random = () => {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError('Invalid random value');
    }
    return value;
  };
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now()])); }
    static now() { return new Date(now()).getTime(); }
  }
  const environment = {MarketData};
  const assets = createMarketAssets(environment, math);
  environment.MarketAssets = assets;

  // Stage constructor migrations too: invalid auction extensions must not
  // overwrite an otherwise recoverable saved ledger.
  const pending = new Map();
  const stagedStorage = {
    get length() { return nativeStorage.length; },
    key: index => nativeStorage.key(index),
    getItem: key => pending.has(key) ? pending.get(key) : nativeStorage.getItem(key),
    setItem: (key, value) => pending.set(key, value),
  };
  const Store = createMarketStore(environment, stagedStorage, math, Clock);
  const store = new Store();
  // Earlier saves used batchId as the stock identifier.
  for (const purchase of store.data.purchases) if (!purchase.stockId) {
    const lot = store.data.stock[purchase.marketId]?.[purchase.stallId]
      ?.find(lot => lot.sold && lot.id === purchase.batchId);
    if (lot) purchase.stockId = lot.id;
  }
  attachCurrentAuction(store, {
    storage: stagedStorage, data: MarketData, assets, random: math.random, Date: Clock,
  });
  attachTools(store, {random: math.random});
  let active = false, dirty = false;
  store.persist = () => {
    if (active) { dirty = true; return true; }
    try {
      nativeStorage.setItem(assets.storageKey, JSON.stringify(store.data));
      store.storageAvailable = true;
      return true;
    } catch {
      store.storageAvailable = false;
      return false;
    }
  };
  store.persist();

  // Original market methods ignore persist's result; the auction extension
  // already stages transactions. One outer boundary handles both atomically,
  // including reset's two saves, without reimplementing any business rule.
  for (const name of ['enter', 'move', 'leave', 'buy', 'reset', 'complete', 'record',
    'ensureMarketFunds', 'recordRepair', 'prepareAuction', 'auction', 'auctionAssistance', 'claimAwards']) {
    const original = store[name].bind(store);
    store[name] = (...args) => {
      if (name === 'auction' && args[3]!==true &&
        (!Number.isSafeInteger(args[1]) || args[1] < 1 || args[1] > 999999)) {
        return {ok: false, message: '\u5e95\u4ef7\u987b\u4e3a 1\uFF5E999999 \u7684\u6574\u6570'};
      }
      if (active) return original(...args);
      const before = store.data, recovered = store.recovered;
      store.data = clone(before);
      active = true;
      dirty = false;
      let result;
      try {
        result = original(...args);
        active = false;
        if (result === false || result?.ok === false) {
          store.data = before;
          return result;
        }
        if (dirty && !store.persist()) {
          store.data = before;
          store.recovered = recovered;
          if (result && typeof result === 'object') {
            return {ok: false, message: saveFailure().message};
          }
          if (typeof result === 'boolean') return false;
          throw saveFailure();
        }
        return result;
      } catch (error) {
        active = false;
        store.data = before;
        store.recovered = recovered;
        throw error;
      }
    };
  }
  store.recordFinished = record => store.recordRepair(record);
  Object.assign(store, {items, gradeNames, categories, achievements, artifactMetadata});
  return store;
}
