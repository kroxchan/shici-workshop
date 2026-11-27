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

// Keep the existing appraisal/award adapter, adding the frozen Demo's
// per-batch attempts and settlement within the ledger's transaction boundary.
function attachCurrentAuction(store, options) {
  const existingLedger = store.data.auctionVersion === 1 ? store.data.auctionLedger : null;
  if (existingLedger) {
    if (!Array.isArray(existingLedger) || !existingLedger.every(t => t && typeof t.id === 'string' &&
      ['sale', 'reward', 'fee'].includes(t.type) && money(t.amount)) ||
      store.data.repairs?.some(r => r.auctionAttempts !== undefined && !money(r.auctionAttempts))) {
      throw new Error('拍卖存档无法读取');
    }
    // The older adapter validates sale/reward entries only. Preserve the full
    // validated journal before its methods are replaced; no disk write occurs.
    store.data.auctionLedger = existingLedger.filter(t => t.type !== 'fee');
  }
  attachAuction(store, options);
  if (existingLedger) store.data.auctionLedger = existingLedger;
  for (const r of store.data.repairs) {
    if (r.auctionAttempts !== undefined) continue;
    const last = store.data.lastAuction?.batchId === r.batchId ? store.data.lastAuction : r.auction;
    r.auctionAttempts = last || r.sold ? 1 : 0;
    if (last) r.lastAuction = clone(last);
  }
  const transaction = fn => {
    const before = store.data;
    store.data = clone(before);
    try {
      const result = fn(store.data);
      if (!result.ok) {store.data = before;return result;}
      if (!store.persist()) {
        store.data = before;
        return {ok: false, message: '保存未成功，铜钱与器物已保留，请重试。'};
      }
      return result;
    } catch (error) {
      store.data = before;
      return {ok: false, message: error.message || '未能完成交易，请重试。'};
    }
  };
  const originalRecord = store.recordRepair;
  store.recordRepair = record => {
    const existing = store.getRepair(record?.batchId);
    if (existing) return {ok: true, record: existing};
    const purchased = store.data.purchases.find(p => p.batchId === record?.batchId);
    if (purchased && (purchased.itemId !== record.itemId || purchased.grade !== record.grade)) {
      return {ok: false, message: '修复品与购买包裹不一致。'};
    }
    const result = originalRecord(record);
    if (result.ok) {
      result.record.auctionAttempts = 0;
      store.persist();
    }
    return result;
  };
  store.auctionOffer = batchId => {
    const r = store.getRepair(batchId);
    if (!r) return {ok: false, message: '请先修复完成，再带去拍卖。'};
    const attempts = r.auctionAttempts, fee = Math.round(VALUES[r.grade - 1] * .1) * attempts;
    if (attempts >= CAP || !money(fee)) return {ok: false, message: '本件重拍手续费已超出钱袋上限，暂不能再拍。'};
    return {ok: true, attempts, attempt: attempts + 1, fee};
  };
  store.auction = (batchId, reserve, expectedAttempts) => {
    const record = store.getRepair(batchId);
    if (!record) return {ok: false, message: '请先修复完成，再带去拍卖。'};
    if (record.sold) return {ok: true, ...record.auction, sold: true, price: record.price, batchId, alreadySold: true};
    if (!money(reserve) || !reserve) return {ok: false, message: '底价须为 1～999999 的整数'};
    const offer = store.auctionOffer(batchId);
    if (!offer.ok) return offer;
    if (expectedAttempts !== undefined && expectedAttempts !== offer.attempts)
      return {ok: false, message: '本轮已开拍，请重新打开拍卖页查看下次费用。'};
    if (store.data.wallet < offer.fee) return {ok: false, message: `本次重拍需 ${offer.fee} 文手续费，钱袋不足。`};
    return transaction(d => {
      const r = d.repairs.find(r => r.batchId === batchId);
      r.auctionProfile ||= createAuctionProfile(r.itemId, r.grade, options.random);
      const plan = auctionPlan(r.grade, reserve, r.auctionProfile);
      const result = {ok: true, ...plan, batchId, fee: offer.fee, attempt: offer.attempt, at: new options.Date().toISOString()};
      const balance = d.wallet - offer.fee + plan.price;
      if (!money(balance)) return {ok: false, message: '钱袋已满，成交暂未结算，器物仍在工坊。'};
      d.wallet -= offer.fee;
      r.auctionAttempts = offer.attempt;r.lastAuction = result;
      if (offer.fee) d.auctionLedger.push({id: `fee:${batchId}:${offer.attempt}`, type: 'fee', batchId, amount: offer.fee, at: result.at});
      if (plan.sold) {
        d.wallet += plan.price;d.maxWallet = Math.max(d.maxWallet, d.wallet);
        r.sold = true;r.price = plan.price;r.auction = result;
        d.auctionLedger.push({id: 'sale:' + batchId, type: 'sale', batchId, amount: plan.price, at: result.at});
        const purchase = d.purchases.find(p => p.batchId === batchId);
        if (purchase) {
          const m = options.data.markets.find(m => m.id === purchase.marketId);
          const stall = d.stock[m.id][purchase.stallId], slot = stall.findIndex(lot => lot.id === purchase.stockId);
          // Receipts outlive market deliveries. Never replace a newer tool or artifact.
          if (slot >= 0 && stall[slot].sold && stall[slot].kind !== 'tool' &&
            stall[slot].deliveryId === purchase.deliveryId) {
            stall[slot] = {...stall[slot], ...options.assets.makeLot(m, purchase.stallId, slot, 1,
              {previousItemId: purchase.itemId, stock: d.stock[m.id]}), sold: false};
          }
          d.purchases = d.purchases.filter(p => p.batchId !== batchId);
          d.purchase = d.purchases.at(-1) || null;
        }
      }
      d.lastAuction = result;
      return result;
    });
  };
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
    'ensureMarketFunds', 'recordRepair', 'prepareAuction', 'auction', 'claimAwards']) {
    const original = store[name].bind(store);
    store[name] = (...args) => {
      if (name === 'auction' &&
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
