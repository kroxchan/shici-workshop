import {createLedger, gradeNames, TOOL_DEFINITIONS} from './ledger.mjs';
import {createStorage} from './storage.mjs';
import {toolFeel} from '../reference/repair-module/src/tool-feel.mjs';
import {MarketData} from './reference/market-data.mjs';
import catalog from './reference/catalog.mjs';
import {latestCompleted} from '../reference/repair-module/src/recent-artifact.mjs';
import {conditionLabel} from '../reference/repair-module/src/condition-appearance.mjs';
import {selectRecord, summarizeRecords} from '../reference/collection-demo/src/collection-records.mjs';
import {AUCTION_PACING} from './reference/auction-pacing.mjs';
import {friendView} from './reference/friend-view.mjs';
import {createFinishReveal} from './finish-reveal.mjs';
import {demoRanking, FRIEND_BOOK} from './leaderboard.mjs';
import {createBackdrop} from './backdrop.mjs';
import {readPreferences, savePreferences, createSummary, ownedChoices, DEMO_ALBUMS,
  validateSummary} from './reference/friend-profile.mjs';

export {FRIEND_BOOK};

export function drawHomeArtifact(context, image) {
  context.drawImage(image, 117.91, 371.7, 176.45, 176.45);
}

export function containedRect(width, height, slot) {
  const scale = Math.min(slot.w / width, slot.h / height);
  const w = width * scale, h = height * scale;
  return {x: slot.x + (slot.w - w) / 2, y: slot.y + (slot.h - h) / 2, w, h};
}

const STARTER = Object.freeze({itemId: 'C001', grade: 1, batchId: 'starter', category: 'CERAMIC', fragmentCount: 6});
const ACTIVE = 'shici-original-layout-active-v2';
const SAVE = 'shici-original-layout-repair-v2-';
const PREFS = 'shici-full-preferences-v1';
const STEPS = ['collect', 'clean', 'assemble', 'fill', 'scrape', 'polish', 'finished'];
const LABELS = ['拾取碎片', '清洗', '拼接', '填缝', '刮平', '抛光', '修复完成'];
const GUIDES = ['轻点桌上的碎片，收进下方木托盘', '轻轻来回刷，把污渍擦掉',
  '自由摆放，试着把断口和纹样接起来', '沿接缝，慢慢填入修补料', '沿填好的接缝刮平',
  '用软布擦出表面光泽', '转一圈，看看旧物的新模样'];
const THEMES = {original: '原木陈列', ceramic: '青花相映', pottery: '远古彩绘', jade: '玉色温润',
  bronze: '铜纹有声', shapes: '盘碗瓶主题', legacy: '传世纪念陈列'};
const AWARD_THEMES = {ACH009: 'legacy', ACH010: 'shapes', SET001: 'ceramic', SET002: 'pottery', SET003: 'jade', SET004: 'bronze'};
const BUYERS = ['器形藏家', '纹样藏家', '旧物藏家'];
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const shardPath = p => p ? `packages/art/${p.inspectionGift?p.itemId:'C001'}-shards.png` : '';
const portraitPath = p => p ? `packages/art/${p.itemId || p.id}-portrait.png` : '';
const marketFor = id => MarketData.markets.find(m => m.id === id);
const isMarketStall = key => /^market-(?:M[1-4]-)?stall-/.test(key);
const categoryFor = p => MarketData.categories[p?.category === 'PAINTED_POTTERY' ? 'POTTERY' : p?.category];
const dataValue = (selector, name) => selector.match(new RegExp(`\\[data-${name}="([^"]*)"\\]`))?.[1];
const rowIndex = selector => Number(selector.match(/>div:nth-child\((\d+)\)>b:nth-child\(2\)$/)?.[1]);
const friendFailure = result => ({
  unsupported:'当前微信版本暂不支持好友榜，请升级后重试。',
  'privacy-unavailable':'好友接口尚未获得隐私接口权限，请在微信后台配置。',
  'settings-required':'好友权限已关闭，请点“好友权限”在设置中开启。',
  'permission-denied':'好友权限未开启。',
  'timeout-unknown':'同步超时，结果尚未确认，请稍后重试。',
  'revocation-pending':'撤下请求尚未确认，确认前暂停重新公开。',
  'storage-failed':'设置未能保存，请重试。',
  private:'尚未选择公开。',
}[result?.reason] || result?.message || '好友接口暂时未能完成，请重试。');
const load = (storage, key, fallback = null) => {
  try {return JSON.parse(storage.getItem(key)) ?? fallback;} catch {return fallback;}
};

// The final GL quad fills the host window. Input must use the identical mapping.
export function referencePoint(x, y, width, height) {
  return {x: x * 390 / width, y: y * 844 / height};
}

export function availableMaterials(ledger) {
  return [STARTER, ...(ledger.data.purchases || [ledger.data.purchase])].filter(p => p && !ledger.getRepair(p.batchId));
}

export function cabinetPages(items, records, grade) {
  if (!Number.isInteger(grade) || grade < 1 || grade > 5) throw new RangeError('无效品级');
  const best = new Map();
  for (const r of records.filter(r => r.sold === false)) best.set(r.itemId, Math.max(best.get(r.itemId) || 0, r.grade));
  const exhibits = items.filter(item => best.get(item.id) === grade), pages = [];
  for (let i = 0; i < exhibits.length; i += 6) pages.push(exhibits.slice(i, i + 6));
  return pages.length ? pages : [[]];
}

export function materialPanelLayout(template, count, requestedScroll = 0) {
  const sourceCards = template.actions.filter(a => a.data?.material !== undefined || a.selector.startsWith('[data-material='));
  const sourceCard = sourceCards[0];
  const sourceTop = template.panelBounds?.y ?? template.actions.find(a => a.selector === '#close').y - 18;
  const sourceBottom = template.panelBounds ? template.panelBounds.y + template.panelBounds.h : Math.max(...template.actions.map(a => a.y + a.h)) + 25;
  const gridTop = sourceCard.y, sourceGridBottom = Math.max(...sourceCards.map(a => a.y + a.h));
  const rowHeight = sourceCard.h + 12, rows = Math.max(1, Math.ceil(count / 2));
  const gridHeight = rows * rowHeight - 12, growth = gridHeight - (sourceGridBottom - gridTop);
  const contentHeight = sourceBottom - sourceTop + growth;
  const height = Math.min(contentHeight, (844 - 52) * .8), top = (844 - height) / 2;
  const scrollMax = Math.max(0, contentHeight - height), scroll = clamp(requestedScroll, 0, scrollMax);
  const map = slot => ({...slot, y: slot.y + top - sourceTop - scroll + (slot.y >= sourceGridBottom ? growth : 0)});
  const cards = Array.from({length: count}, (_, index) => ({
    ...sourceCard, selector: 'material:' + index, x: sourceCard.x + (index % 2) * (sourceCard.w + 12),
    y: gridTop + Math.floor(index / 2) * rowHeight + top - sourceTop - scroll,
  }));
  return {cards, sourceCard, sourceTop, sourceBottom, gridTop, sourceGridBottom, gridHeight,
    growth, contentHeight, height, top, scroll, scrollMax,
    slots: template.slots.filter(s => !s.selector.startsWith('[data-material=')).map(map),
    actions: template.actions.filter(s => !sourceCards.includes(s)).map(map)};
}

export async function preparePanelCapture(host, key, template) {
  const drawer = key === 'directory' || key === 'achievements' || key === 'reward-preview';
  const image = await host.loadImage(template.file);
  const close = template.actions.find(a => a.selector === '#close');
  if (!drawer && !close) return {image, template};
  const canvas = host.createCanvas();canvas.width = Math.round((host.width || 390) * Math.min(host.dpr || 2, 2));canvas.height = Math.round((host.height || 844) * Math.min(host.dpr || 2, 2));
  const c = canvas.getContext('2d');
  const bounds = template.panelBounds;
  const x = bounds?.x ?? (drawer ? 25 : 26), top = bounds?.y ?? (drawer ? 125 : close.y - 18), width = bounds?.w ?? (drawer ? 340 : 338);
  const height = bounds?.h ?? (drawer ? 639 : Math.max(...template.actions.map(a => a.y + a.h)) + 25 - top);
  c.setTransform(canvas.width / 390, 0, 0, canvas.height / 844, 0, 0);c.fillStyle = '#39473575';c.fillRect(0, 0, 390, 844);
  c.save();c.shadowColor = '#283e4660';c.shadowBlur = 24;c.shadowOffsetY = 12;
  c.fillStyle = '#755331';c.beginPath();c.roundRect(x, top + 9, width, height, 13);c.fill();c.restore();
  c.save();c.beginPath();c.roundRect(x, top, width, height, 13);c.clip();
  if (drawer) c.drawImage(image, x * 2, top * 2, width * 2, height * 2, x, top, width, height);
  else c.drawImage(image, 0, 0, 390, 844);
  c.restore();
  return {image: canvas, template};
}

export function auctionPanelLayout(template, key, bids = [], bidIndex = -1, requestedScroll = 0, noteHeight = 0) {
  const result = key === 'auction-result', lineHeight = 21.6;
  const sourceBids = template.slots.filter(s => s.selector.includes('>ol:'));
  const captured = sourceBids[0];
  const live = template.slots.find(s => s.selector === '#auction-live');
  const visible = result ? bids : bids.slice(Math.max(0, bidIndex - 3), bidIndex + 1);
  const rowY = result ? captured.y : live.y + live.lineHeight + 7;
  // Source CSS adds a second caption line and a rolling four-row <ol>.
  const inserts = result ? [{y: rowY, height: visible.length * lineHeight, remove: sourceBids.length * lineHeight}] :
    [{y: live.y, height: template.slots.filter(s => s.selector === '#auction-form>p:nth-child(3)').length > 1 ? 0 : 19.8},
      {y: rowY, height: visible.length ? visible.length * lineHeight + 7 : 0}];
  const note = result && template.slots.find(s => s.selector === '#panel-content>div:nth-child(3)');
  if (note && noteHeight > note.lineHeight) inserts.unshift({y: note.y + note.lineHeight, height: noteHeight - note.lineHeight});
  const growth = inserts.reduce((n, i) => n + i.height - (i.remove || 0), 0);
  const sourceTop = template.panelBounds?.y ?? template.actions.find(a => a.selector === '#close').y - 18;
  const sourceBottom = template.panelBounds ? template.panelBounds.y + template.panelBounds.h : Math.max(...template.actions.map(a => a.y + a.h)) + 25;
  const sourceHeight = sourceBottom - sourceTop, contentHeight = sourceHeight + growth;
  // .modal padding:26px; .panel max-height:80%; global border-box sizing.
  const height = Math.min(contentHeight, (844 - 52) * .8);
  const top = (844 - height) / 2, shift = top - sourceTop;
  const scrollMax = Math.max(0, contentHeight - height), scroll = clamp(requestedScroll, 0, scrollMax);
  const map = slot => ({...slot, y: slot.y + shift - scroll +
    inserts.filter(i => slot.y >= i.y).reduce((n, i) => n + i.height - (i.remove || 0), 0)});
  const rowShift = inserts.filter(i => i.y < rowY).reduce((n, i) => n + i.height - (i.remove || 0), 0);
  const rows = visible.map((bid, i) => ({
    selector: 'bid:' + i, text: `${BUYERS[bid.buyer]} · ${result ? '出价 ' : ''}${bid.price} 文`,
    number: i + 1, x: result ? captured.x : live.x + 22,
    y: rowY + rowShift + i * lineHeight + shift - scroll,
    fontSize: 12, lineHeight, color: '#75664c', font: '12px/1.8 "PingFang SC", sans-serif',
  }));
  return {slots: template.slots.filter(s => !s.selector.includes('>ol:')).map(map),
    actions: template.actions.map(map), images: template.images.map(map), rows, inserts,
    sourceTop, sourceBottom, sourceHeight, contentHeight, growth, height, top, shift, scroll, scrollMax};
}

export function repairCopy(model, item, grade) {
  const rank = STEPS.indexOf(model.step), revealed = rank >= 3, gradeRevealed=rank>=2, count = model.count;
  const collected = model.collected.filter(Boolean).length;
  return {
    title: revealed ? item.name : '未知器物', quality: gradeRevealed ? gradeNames[grade - 1] : '',
    revealed, gradeRevealed, subtitle: gradeRevealed ? `今日修复 · ${gradeNames[grade - 1]}` : '洗净后揭晓品级',
    label: LABELS[rank], guide: GUIDES[rank],
    detail: model.step === 'collect' ? `${collected} / ${count} 片` :
      model.step === 'clean' ? `第 ${model.active + 1} 片 · ${Math.floor(model.progress * 100)}%` :
      model.step === 'assemble' ? `已拼 ${Math.round(model.progress * count)} / ${count} 片` :
      model.step === 'finished' ? '完璧' : `${Math.round(model.progress * 100)}%`,
    tray: model.step === 'collect' ? `拾瓷托盘 · ${collected} / ${count}` :
      model.step === 'clean' ? `木托盘 · ${model.active} 片已洗净` :
      model.step === 'assemble' ? '循纹归位 · 把纹样接起来' : '',
  };
}

export function collectionAwards(ledger) {
  const records = ledger.data.repairs, owned = ledger.items.filter(i => records.some(r => r.itemId === i.id));
  const targets = [1, 3, 3, 6, 9, 12, 3, 4, 5, 3, 5, 2, 2, 3];
  const coins = [100, 80, 120, 400, 1000, 1800, 150, 600, 2000];
  const cats = {SET001: 'CERAMIC', SET002: 'PAINTED_POTTERY', SET003: 'JADE', SET004: 'BRONZE'};
  return ledger.achievements.map((a, i) => {
    const target = targets[i];
    const value = i < 2 ? records.length : i < 6 ? owned.length :
      i < 9 ? Math.max(0, ...records.map(r => r.grade)) :
      a.id === 'ACH010' ? [owned.some(i => i.shape === '盘'), owned.some(i => i.shape === '碗'),
        owned.some(i => i.shape.includes('瓶'))].filter(Boolean).length :
      owned.filter(i => i.category === cats[a.id] &&
        (a.id !== 'SET001' || ['C001', 'C002', 'C003', 'C004', 'C005'].includes(i.id))).length;
    return {...a, target, coins: coins[i] || 0, progress: Math.min(target, value),
      theme: AWARD_THEMES[a.id] || null, group: i >= 9 ? 'sets' : i >= 6 ? 'quality' : 'discovery',
      status: ledger.data.auctionClaimed.includes(a.id) ? 'claimed' : value >= target ? 'ready' : 'locked'};
  });
}

export function clipDetailControl(a) {
  const x=Math.max(0,a.x),y=Math.max(330,a.y),right=Math.min(390,a.x+a.w),bottom=Math.min(844,a.y+a.h);
  return right>x&&bottom>y?{...a,x,y,w:right-x,h:bottom-y}:null;
}

export async function createSceneController({ledger, storage: source, host, makeRepair, audio,
  now = () => performance.now(), onView = () => {}, onSync = () => {}, onDetail = () => {},
  onReveal = () => {}, cancelReveal = () => {}}) {
  const storage = createStorage(source);
  const browserWindow = globalThis.window || globalThis;
  const toolsDelegate = browserWindow.WorkshopTools || {};
  toolsDelegate.effect = (...args) => ledger.tools.effect(...args);
  toolsDelegate.finishTrial = (...args) => ledger.tools.finishTrial(...args);
  toolsDelegate.beginUse = (...args) => ledger.tools.beginUse(...args);
  toolsDelegate.finishUse = (...args) => ledger.tools.finishUse(...args);
  browserWindow.WorkshopTools = toolsDelegate;
  const prefs = load(storage, PREFS, {});
  const feedback = load(storage, 'shici-feedback-v1', {});
  const settings = {sound: true, haptic: true, reduced: false, music: true, musicVolume: .3, effectsVolume: .7};
  for (const key of ['sound', 'haptic', 'reduced', 'music'])
    if (typeof (prefs[key] ?? feedback[key]) === 'boolean') settings[key] = prefs[key] ?? feedback[key];
  for (const key of ['musicVolume', 'effectsVolume'])
    if (Number.isFinite(prefs[key])) settings[key] = clamp(prefs[key], 0, 1);
  let repair, selection = {...STARTER}, time = now(), offset = 0, pausedAt = null;
  let tasks = [], transition = null, generation = 0, lastPulse = 0;
  let friendSettings = readPreferences(storage), initializing = true;
  let pendingAlbum = null, albumUpdating = false;
  const app = {
    ledger, settings, view: 'home', phase: 'ready', modal: null, busy: false, hidden: false,
    selectedMarket: ledger.data.session?.marketId || 'M1', marketScreen: 'select', selectedLot: null,
    grade: 3, cabinetByGrade: [0, 0, 0, 0, 0], category: 'all', filter: 'all', theme: prefs.theme || 'original',
    scroll: 0, scrollMax: 0, drawerTop: 238, detailId: null, detailRecordId: null, friendRoom: null, previousView: 'home',
    reserve: '', auctionBatch: null, auctionProfile: null, auctionOffer: null, auctionResult: null, bidIndex: -1, referenceOpen: false,
    rewardId: null, receiptBatch: null, toolId: null, friendId: null,
    get friendSettings() {
      if (!host.friends) return friendSettings;
      const status = host.friends.status();
      return {...friendSettings, public: status.albumPublic === true && !status.album.revocationPending,
        revocationPending: status.album.revocationPending, state: status.album.state};
    },
    toolEffect: () => ledger.tools.effect(repair.model.step, selection.batchId, repair.model.active),
    friendChoices: () => ownedChoices(ledger.data.repairs, catalog),
    friendProfile() {
      if (host.friends && app.friendId !== 'self') return null;
      const ranking = app.ranking();
      const person = [...ranking.rows, ranking.self].find(p => p.id === app.friendId) ||
        (!host.friends && app.friendId === 'demo-5' ? {id: 'demo-5', name: '云舟', mark: '舟', tone: 'blue'} : null);
      if (!person) return null;
      return {...person, self: person.id === 'self', summary: person.id === 'self' ?
        createSummary({repairs: ledger.data.repairs, theme: app.theme}, app.friendSettings, catalog) :
        validateSummary(DEMO_ALBUMS[person.id], catalog)};
    },
    toast: null, flipped: false, cleanMessage: null, tool: null, inspectRotation: {x: 0, y: 0},
    get repair() {return repair;}, get selection() {return {...selection};},
    get time() {return time;}, get transition() {return transition;},
    snapshot: () => ledger.collectionSnapshot(),
    ranking: () => host.friends ? {rows: [], self: {id:'self',name:'我',mark:'我',tone:'bamboo'}, native:true} : demoRanking(ledger.data.repairs),
    receiptPurchase: () => ledger.data.purchases.find(p => p.batchId === app.receiptBatch) || ledger.data.purchase,
    homeDisplay: () => latestCompleted(ledger.data.repairs, catalog) || null,
    cabinetPages: () => cabinetPages(ledger.items, app.friendRoom?.records || ledger.data.repairs, app.grade),
    get cabinetPage() {
      const index = app.grade - 1;
      return app.cabinetByGrade[index] = clamp(app.cabinetByGrade[index], 0, app.cabinetPages().length - 1);
    },
    cabinetItems: () => app.cabinetPages()[app.cabinetPage],
    rewardPreview() {
      const reward = catalog.rewards.find(r => r.id === app.rewardId);
      if (!reward) return null;
      const achievement = app.awards().find(a => a.id === reward.achievement);
      return {...reward, claimed: achievement?.status === 'claimed', theme: achievement?.theme,
        themeLabel: THEMES[achievement?.theme], file: achievement?.theme ? `packages/art/cabinet-preview-${achievement.theme}.png` : `packages/art/${reward.id}.png`};
    },
    summary(id) {
      return summarizeRecords((app.friendRoom?.records || ledger.data.repairs).filter(r => r.itemId === id));
    },
    awards: () => collectionAwards(ledger),
    availableThemes() {
      const themes = app.awards().filter(a => a.theme && a.status === 'claimed').map(a => [a.theme, THEMES[a.theme]]);
      return themes.length ? [['original', THEMES.original], ...themes] : [];
    },
    notify(text) {if (text) app.toast = {text, until: time + 2400};},
    persist() {
      try {
        const entries = [[ACTIVE, JSON.stringify(selection)], [PREFS, JSON.stringify({...settings, theme: app.theme})]];
        if (repair) entries.unshift([SAVE + selection.batchId, JSON.stringify(repair.model.snapshot())]);
        storage.setItems(entries);
        return true;
      } catch {app.notify('保存未成功，请保留当前页面并重试。');return false;}
    },
  };
  const sceneMusic = () => app.view === 'home' ? 'workshop' :
    app.view === 'market' && app.marketScreen === 'stall' && ledger.data.session ?
      'market-' + ledger.data.session.marketId : app.view;
  function schedule(delay, fn) {tasks.push({at: time + (settings.reduced ? 0 : delay), fn});}
  function canUpdateAlbum() {
    const status = host.friends?.status();
    return status?.albumPublic === true && !status.album.revocationPending;
  }
  function updatePublicAlbum() {
    if (initializing || !canUpdateAlbum()) return;
    // Capture committed state now; retain only the latest snapshot during a write.
    pendingAlbum = createSummary({repairs: ledger.data.repairs, theme: app.theme}, app.friendSettings, catalog);
    if (albumUpdating || !pendingAlbum) return;
    albumUpdating = true;
    void (async () => {
      try {
        while (pendingAlbum) {
          const summary = pendingAlbum;pendingAlbum = null;
          if (!canUpdateAlbum()) break;
          const result = await host.friends.syncAlbum(summary, {albumPublic: true});
          if (!result.ok) app.notify(friendFailure(result));
        }
      } catch (error) {app.notify(error.message || '公开藏品册同步未完成，请稍后重试。');}
      finally {pendingAlbum = null;albumUpdating = false;}
    })();
  }
  function sync() {
    repair?.viewer.setPaused(app.hidden || app.busy || !!app.modal || app.view !== 'work');
    repair?.viewer.setState(app.view === 'work' ? 'work' : 'home', repair?.model.step === 'finished', settings.reduced);
    onSync(app);
  }
  function openModal(key) {
    cancelReveal();audio.cancelReveal?.();
    host.friends?.hide();
    audio.play('page');
    generation++;
    const wasAuction = app.modal?.startsWith('auction');
    audio.stopRub();app.tool = null;app.modal = key;app.scroll = 0;app.scrollMax = 0;
    if (key.startsWith('auction')) audio.change('auction', time);
    else if (wasAuction) audio.change(sceneMusic(), time);
    transition = {kind: 'drawer', start: time, duration: 220, closing: false};sync();
  }
  function clearModal() {
    const wasAuction = app.modal?.startsWith('auction');
    app.modal = null;app.detailId = null;app.detailRecordId = null;app.cleanMessage = null;transition = null;
    host.friends?.hide();
    if (wasAuction) audio.change(sceneMusic(), time);
    sync();
  }
  app.closeModal = () => {
    if (app.busy) return;
    host.friends?.hide();
    const token = ++generation;
    transition = {kind: 'drawer', start: time, duration: 220, closing: true};
    schedule(220, () => {if (token === generation) clearModal();});
  };
  app.changeView = async (view, covered, entered) => {
    if (app.busy) return false;
    generation++;
    cancelReveal();audio.cancelReveal?.();host.friends?.hide();
    audio.stopRub();app.tool = null;app.busy = true;app.phase = 'closing';
    app.modal = null;app.detailId = null;
    const start = time;transition = {kind: 'scene', start, duration: 180};
    sync();
    schedule(180, () => {
      app.view = view;app.phase = 'entering';app.flipped = false;
      covered?.();
      repair?.setHome(view !== 'work');
      repair?.viewer.setState(view === 'work' ? 'work' : 'home', repair.model.step === 'finished', settings.reduced);
      onView(app);
      audio.change(sceneMusic(), time);
      audio.play('page');
      transition = {kind: 'entry', start: start + 180, duration: 1575};
      schedule(1575, () => {app.busy = false;app.phase = 'ready';transition = null;entered?.();sync();});
      sync();
    });
    // Actions do not await animation frames; the host drives every deadline.
    return true;
  };
  app.advance = raw => {
    if (app.hidden) return;
    time = Math.max(time, raw - offset);
    // Chained deadlines use their scheduled time, even after a slow frame.
    let next;
    while ((next = tasks.filter(t => t.at <= time).sort((a, b) => a.at - b.at)[0])) {
      tasks.splice(tasks.indexOf(next), 1);
      const end = time;time = next.at;next.fn();time = end;
    }
    if (app.toast?.until <= time) app.toast = null;
  };
  app.pause = (raw = now()) => {
    if (app.hidden) return;
    cancelReveal();audio.cancelReveal?.();host.friends?.hide();
    app.advance(raw);
    if (host.friends && app.modal === 'leaderboard') {generation++;clearModal();}
    pausedAt = raw;app.hidden = true;app.persist();audio.pause();sync();
  };
  app.resume = (raw = now()) => {
    if (!app.hidden) return;
    offset += Math.max(0, raw - pausedAt);pausedAt = null;app.hidden = false;audio.resume();sync();
  };
  function finished() {
    if (repair.model.step !== 'finished') return;
    const existed = ledger.getRepair(selection.batchId);
    if (!app.persist()) return;
    const condition=repair.model.condition;
    const result = ledger.recordFinished({...selection, ...(condition == null ? {} : {condition}), completedAt: new Date().toISOString(), date: '今日'});
    if (!result.ok) app.notify(result.message);
    else if (!existed) {
      updatePublicAlbum();
      if (app.view === 'work') onReveal(app, false);
    }
    onSync(app);
  }
  function repairEvent(event) {
    if (!repair) return;
    if (event.positionMode !== undefined) {app.positionMode = event.positionMode;return;}
    if (event.toolRejected) {app.notify(event.message || '工具消耗未能保存，请重试。');return;}
    if (event.toolStageComplete) {
      const result = ledger.tools.finishUse(selection.batchId, event.completedStep);
      if (!result.ok) app.notify(result.message);
      return;
    }
    if (event.feedback) {
      const feel=toolFeel(event.kind||repair.model.step,event.speed||0,event.soil===1,event.dx||0,event.equipped);
      event={...event,feel};
      if (event.equipped === 'watergun') {if(audio.rubWater)audio.rubWater(event);else audio.stopRub();}
      else audio.rub(event);
      if (settings.haptic && event.rubbing && feel.pulse && time - lastPulse > feel.interval) {
        host.vibrate?.(feel.pulse);lastPulse = time;
      }
    }
    if (event.snap) {audio.play('snap');if (settings.haptic) host.vibrate?.(8);}
    if (event.cleanComplete) {
      const trial = ledger.tools.finishTrial(selection.batchId, event.completedPiece);
      if (!trial.ok) app.notify(trial.message);
      audio.stopRub();audio.play('cleanDone');app.cleanMessage = {
        guide: '这一片洗净了，松手放回托盘', detail: `第 ${event.completedPiece + 1} 片 · 洗净`};
      app.persist();
    }
    if (event.handoff) {
      audio.stopRub();audio.play('handoff');app.tool = null;
      app.cleanMessage = {guide: repair.model.step === 'assemble' ? '碎片都洗净了，摆回托盘准备拼接' :
        '洗净的碎片归盘，下一片轻轻上桌'};
    }
    if (event.tool === false || event.rubbing === false) {audio.stopRub();app.tool = null;}
    if (event.miss) app.notify('再靠近一点，纹样就能接上。');
    if (event.x !== undefined && ['clean', 'fill', 'scrape', 'polish'].includes(repair.model.step))
      app.tool = {x: event.x, y: event.y, kind: repair.model.step, valid: event.valid, at: time,
        equipped: event.equipped || app.toolEffect().id, waterActive: event.equipped === 'watergun' && event.rubbing === true,
        speed: event.speed || 0, dx: event.dx || 0, dy: event.dy || 0,
        feel: toolFeel(repair.model.step, event.speed || 0, event.soil === 1, event.dx || 0, event.equipped)};
    if (event.valid) {
      if (event.step === 'collect') audio.play('pickup');
      if (!event.handoff && !event.cleanComplete) app.cleanMessage = null;
      app.persist();
      if (event.changed) {
        audio.stopRub();app.tool = null;
        const copy = app.copy();
        app.notify(repair.model.step === 'fill' ? `拼合揭晓 · ${copy.title} · ${copy.quality}` :
          repair.model.step === 'clean' ? `第 ${repair.model.active + 1} 片，接着刷一刷。` : copy.guide);
        if (repair.model.step === 'fill') audio.discovery?.({...selection,step:'fill'});
        else if (repair.model.step !== 'finished') audio.play('stage');
      }
      if (repair.model.step === 'finished') finished();
    }
  }
  app.copy = () => {
    const copy = repairCopy(repair.model, ledger.items.find(i => i.id === selection.itemId), selection.grade);
    if (repair.model.step === 'clean' && app.toolEffect().id === 'watergun')
      copy.guide = '按住移动水枪冲洗，移开或松手即停水 · 右键或双指转文物';
    else if (['clean','assemble','fill','scrape','polish'].includes(repair.model.step)) {
      copy.guide += ' · 右键拖动／双指转文物';
      if (repair.model.step === 'assemble') copy.guide += ' · 空白处也可转';
      copy.guide = {
        gluepen:'沿缝挤出细胶线，软头随手势弯曲 · 右键或双指转文物',
        scraper:'贴着缝边刮，细屑随手势落下 · 右键或双指转文物',
        polishcloth:'用绒布轻擦，擦过处浮出柔光 · 右键或双指转文物',
      }[app.toolEffect().id] || copy.guide;
    }
    return copy;
  };
  async function select(p, initial = false) {
    if (!initial && selection.batchId === p.batchId) return;
    if (!initial && !app.persist()) throw new Error('未能保存上一组碎片。');
    const next = {...p};
    cancelReveal();audio.cancelReveal?.();
    const old = repair;
    repair = await makeRepair(next, repairEvent, load(storage, SAVE + next.batchId));
    selection = next;old?.dispose();repair.setHome(app.view !== 'work');
    for (const step of ['clean','fill','scrape','polish'])
      if (STEPS.indexOf(step) < STEPS.indexOf(repair.model.step)) {
        const closed = ledger.tools.finishUse(selection.batchId, step);
        if (!closed.ok) app.notify(closed.message);
      }
    app.persist();if (repair.model.step === 'finished') finished();sync();
  }
  app.openAuction = async batchId => {
    if (app.busy) return;
    const record = ledger.getRepair(batchId);
    if (!record) {app.notify('请先修复完成，再带去拍卖。');return;}
    if (app.view === 'collection') {
      await app.changeView(app.previousView === 'work' ? 'work' : 'home', undefined,
        () => {void app.openAuction(batchId);});
      return;
    }
    app.auctionBatch = batchId;app.auctionResult = record.auction || null;app.bidIndex = -1;
    if (record.sold) {openModal('auction-result');return;}
    const result = ledger.prepareAuction(batchId);
    if (!result.ok) {app.notify(result.message);return;}
    app.auctionProfile = result.profile;
    const offer = ledger.auctionOffer(batchId);
    if (!offer.ok) {app.notify(offer.message);return;}
    app.auctionOffer = offer;
    const last = record.lastAuction;
    app.reserve = String(last?.batchId === batchId && !last.sold ? last.reserve : result.profile.suggestedReserve);
    if(ledger.data.wallet<offer.fee)app.reserve=String(result.profile.suggestedReserve);
    openModal('auction');
  };
  app.openItem = (id, grade, recordId) => {
    if (!id) {openModal('directory');app.notify('架子为将来的修复留好了位置');return;}
    if (!app.summary(id).total) {app.notify('尚未发现这件器物，亲手拼合后揭晓名称与品质，修好后入藏。');return;}
    const records = app.summary(id).records;
    const record = recordId ? records.find(r => r.id === recordId || r.batchId === recordId) :
      selectRecord(records, {heldOnly:true, grade}) || selectRecord(records, {grade});
    app.detailId = id;app.detailRecordId = record?.id || null;app.referenceOpen = false;openModal('detail');onDetail(app);
  };
  function openMarket() {
    app.marketScreen = 'select';
    return app.changeView('market');
  }
  function moveStall(step) {
    const index = ledger.data.session?.stallIndex, next = index + step;
    if (index === undefined || next < 0 || next > 3) return;
    app.busy = true;transition = {kind: 'stall-out', start: time, duration: 220, step};sync();
    schedule(220, () => {
      ledger.move(next);transition = {kind: 'stall-in', start: time, duration: 380, step};
      schedule(380, () => {app.busy = false;transition = null;sync();});
    });
  }
  function bag() {
    app.receiptBatch = null;
    openModal(ledger.data.purchases.length > 1 ? 'market-bag-list' : ledger.data.purchase ? 'market-receipt' : 'bag-empty');
  }
  app.openFriends = async () => {
    openModal('leaderboard');
    if (!host.friends) return;
    transition=null;
    const result=host.friends.show({x:50*host.width/390,y:190*host.height/844,width:290*host.width/390,height:370*host.height/844},host.dpr);
    if (!result.ok) {app.notify(friendFailure(result));return;}
    const permission=await host.friends.authorize({userAction:true});
    if (!permission.ok && app.modal==='leaderboard') app.notify(friendFailure(permission));
  };
  app.act = async selector => {
    if (app.busy || app.hidden) return;
    audio.unlock();
    audio.play('click');
    try {
      if (selector.startsWith('tool-inspect:')) {
        const id = selector.slice(13);
        app.selectedLot = app.lots().find(lot => lot.kind === 'tool' && lot.toolId === id && !lot.sold);
        if (app.selectedLot) {
          app.toolId = id;openModal('tool-inspect');
        }
        return;
      }
      if (selector.startsWith('tool-equip:')) {
        const [, step, id] = selector.split(':');
        const result = ledger.tools.equip(step, id);
        app.notify(result.ok ? '装备已换好，修复进度保留。' : result.message);
        if (result.ok) audio.play('equip_' + id);
        return;
      }
      if (selector.startsWith('friend:')) {
        if (host.friends && selector !== 'friend:self') return;
        app.friendId = selector.slice(7);
        const profile = app.friendProfile();
        if (profile && !profile.self && profile.summary && !host.friends) {
          const room = friendView(profile, profile.summary, catalog);
          if (room) {
            audio.play('album_open');app.previousView = app.view;
            await app.changeView('collection', () => {app.friendRoom=room;app.grade=3;app.cabinetByGrade.fill(0);});
          }
        } else if (profile) openModal('friend-profile');
        return;
      }
      if (selector === '#friend-retry-album') {
        if (!host.friends || app.modal !== 'friend-profile' || app.friendId !== 'self' ||
            !app.friendSettings.revocationPending) return;
        pendingAlbum = null;
        const saved = savePreferences(storage, {...app.friendSettings, public: false});
        if (!saved.ok) {app.notify(saved.message);return;}
        friendSettings = saved.value;
        const result = await host.friends.removeAlbum({userAction: true});
        app.notify(result.ok && !app.friendSettings.revocationPending ?
          '藏品册已撤下，仍保持私密。重新公开需再次主动选择。' : friendFailure({reason:'revocation-pending'}));
        return;
      }
      if (selector === '#friend-public' || selector.startsWith('friend-featured:')) {
        if (app.modal !== 'friend-profile' || app.friendId !== 'self') return;
        if (selector === '#friend-public' && app.friendSettings.revocationPending) {
          app.notify(friendFailure({reason:'revocation-pending'}));return;
        }
        const held = new Set(app.friendChoices().map(i=>i.id));
        const next = {...app.friendSettings, featured: app.friendSettings.featured.filter(id=>held.has(id))};
        if (selector === '#friend-public') next.public = !next.public;
        else {
          const id = selector.slice(16);
          if (!app.friendChoices().some(i => i.id === id)) return;
          if (next.featured.includes(id)) next.featured = next.featured.filter(i => i !== id);
          else if (next.featured.length < 3) next.featured.push(id);
          else {app.notify('最多选择三种代表藏品。');return;}
        }
        const result = savePreferences(storage, next);
        if (result.ok) friendSettings = result.value;
        else app.notify(result.message);
        if (result.ok && host.friends) {
          pendingAlbum = null;
          const summary = createSummary({repairs:ledger.data.repairs,theme:app.theme},result.value,catalog);
          if (selector !== '#friend-public' && !canUpdateAlbum()) return;
          const cloud = result.value.public ?
            await host.friends.syncAlbum(summary,{albumPublic:true,userAction:true}) :
            await host.friends.removeAlbum({userAction:true});
          app.notify(cloud.ok ? '公开设置已同步。' : friendFailure(cloud));
        }
        return;
      }
      if (selector.startsWith('material:')) {
        const p = availableMaterials(ledger).find(p => p.batchId === selector.slice(9));
        if (!p) return;
        app.busy = true;sync();
        try {await select(p);} finally {app.busy = false;}
        await app.changeView('work');return;
      }
      if (selector.startsWith('bag-package:')) {
        const batchId = selector.slice(12);
        if (ledger.data.purchases.some(p => p.batchId === batchId)) {
          app.receiptBatch = batchId;openModal('market-receipt');
        }
        return;
      }
      if (selector.startsWith('market-choice:')) {app.selectedMarket = selector.slice(14);return;}
      if (selector.startsWith('lot:')) {
        app.selectedLot = app.lots().find(p => p.id === selector.slice(4));
        if (app.selectedLot && !app.selectedLot.sold) {
          if (app.selectedLot.kind === 'tool') {app.toolId = app.selectedLot.toolId;openModal('tool-inspect');}
          else openModal('market-inspect');
        }
        return;
      }
      if (selector.startsWith('grade:')) {app.grade = clamp(Number(selector.slice(6)), 1, 5);onSync(app);return;}
      if (selector.startsWith('reward:')) {
        app.rewardId = selector.slice(7);
        if (app.rewardPreview()) openModal('reward-preview');
        return;
      }
      if (selector.startsWith('category:')) {app.category = selector.slice(9);app.scroll = 0;return;}
      if (selector.startsWith('filter:')) {app.filter = selector.slice(7);app.scroll = 0;return;}
      if (selector.startsWith('item:')) {app.openItem(selector.slice(5),app.grade);return;}
      if (selector.startsWith('record:')) {
        const record = app.summary(app.detailId).records.find(r => r.id === selector.slice(7));
        if (record) {app.detailRecordId=record.id;onDetail(app);}
        return;
      }
      if (selector.startsWith('auction-batch:')) {await app.openAuction(selector.slice(14));return;}
      if (selector === 'claim-all' || selector.startsWith('claim:')) {
        if (app.friendRoom) return;
        const result = ledger.claimAwards(selector === 'claim-all' ? app.awards().map(a => a.id) : [selector.slice(6)]);
        if (result.ok) {audio.play('reward');app.notify(`已领取 ${result.count} 项 · +${result.amount} 文`);onSync(app);}
        else app.notify(result.message);
        return;
      }
      if (selector.startsWith('theme:')) {
        const theme = selector.slice(6);
        if (theme === 'original' || app.availableThemes().some(([id]) => id === theme)) {
          const previous = app.theme;app.theme = theme;
          if (!app.persist()) {app.theme = previous;return;}
          if (previous !== theme) updatePublicAlbum();
          onSync(app);app.closeModal();app.notify(`已换上「${THEMES[theme]}」陈列`);
          audio.play('theme_apply');
        }
        return;
      }
      switch (selector) {
        case '#repair-tools-open':
          openModal('toolshop');break;
        case '#tools-close': case '#friend-album-close': app.closeModal();break;
        case '#tool-return': app.closeModal();break;
        case '#tool-buy': {
          const def = TOOL_DEFINITIONS[app.toolId];
          if (!def) break;
          const result = ledger.tools.buy(app.selectedLot?.id, app.selectedLot?.deliveryId);
          if (!result.ok) {app.notify(result.message);break;}
          audio.play('coin');app.notify('工具收好了，一件用于一件瓷器的对应完整工序。');app.closeModal();break;
        }
        case '#tool-trial': {
          if (app.modal !== 'tool-inspect' || app.selectedLot?.kind !== 'tool' ||
            app.selectedLot.toolId !== 'watergun' || app.selectedLot.sold ||
            !app.lots().some(l=>l.id===app.selectedLot.id&&l.deliveryId===app.selectedLot.deliveryId&&!l.sold)) break;
          const candidates = [selection, ...availableMaterials(ledger).filter(p => p.batchId !== 'starter'), STARTER];
          const target = candidates.find(p => {
            if (ledger.getRepair(p.batchId)) return false;
            const saved = p.batchId === selection.batchId ? repair.model : load(storage, SAVE + p.batchId);
            return !saved || ['collect','clean'].includes(saved.step);
          });
          if (!target) {app.notify('先带回一组待洗碎片，再来借用。');break;}
          const saved = target.batchId === selection.batchId ? repair.model : load(storage, SAVE + target.batchId);
          const result = ledger.tools.trial(target.batchId, saved?.active || 0);
          app.notify(result.ok ? '已借到水枪，回工坊试洗一片。' : result.message);
          if (result.ok) app.closeModal();
          break;
        }
        case '#friend-album-back': await app.openFriends();break;
        case '#friend-room-back':
          await app.changeView('home', () => {app.friendRoom=null;}, () => openModal('leaderboard'));break;
        case '#friend-sync-score': {
          const result = await host.friends?.syncScore({repairs:ledger.data.repairs,rankingPublic:true,userAction:true});
          app.notify(result?.ok ? '累计拍卖成绩已同步。' : friendFailure(result));break;
        }
        case '#friend-remove-score': {
          const result=await host.friends?.removeScore({userAction:true});
          app.notify(result?.ok?'我的成绩已撤下。':friendFailure(result));break;
        }
        case '#friend-authorize': {
          const status=host.friends?.status();
          const result=status?.permission==='denied' ?
            await host.friends.openSettings({userAction:true}) : await host.friends?.authorize({userAction:true});
          if (!result?.ok) app.notify(friendFailure(result));break;
        }
        case '#move-work':
          app.positionMode=!app.positionMode;repair.viewer.setPanMode(app.positionMode);break;
        case '#center-work':
          repair.viewer.resetWorkPosition();app.positionMode=false;repair.viewer.setPanMode(false);break;
        case '#finish-replay':
          if (repair.model.step === 'finished') onReveal(app,true);break;
        case '#primary':
          if (app.view === 'home') {
            const materials = availableMaterials(ledger);
            openModal(!materials.length ? 'materials-empty' : materials.length > 1 ? 'materials-two' :
              materials[0].batchId === 'starter' ? 'materials-one' : 'materials-purchased');
          }
          else if (repair.model.step === 'finished') {finished();await app.openAuction(selection.batchId);}
          break;
        case '#cabinet': case '#replay':
          audio.play('cabinet_open');
          app.previousView = app.view;await app.changeView('collection');break;
        case '#help': await app.changeView(app.previousView === 'work' ? 'work' : 'home');break;
        case '#back': await app.changeView('home');break;
        case '#market': case '#materials-market': case '#auction-market': await openMarket();break;
        case '#wallet':
          if (app.view === 'collection') openModal('achievements');
          else app.notify(`手头有 ${ledger.data.wallet} 枚铜钱。${ledger.data.purchase ? '包裹里的碎片已收好。' : '有缘的旧物，还在集市等你。'}`);
          break;
        case '#settings': openModal('settings');break;
        case '#friend-scroll':
          if (app.view === 'home' && !app.modal) {
            await app.openFriends();
          }
          break;
        case '#friend-board-close': app.closeModal();break;
        case '#reward-back': case '[data-reward-back]': openModal('achievements');break;
        case '#close': case '#shade': case '#drawer-close': case '#scrim': case '#detail-close':
        case '#market-put-back': case '#market-bag-close': case '#market-stay': case '#auction-back':
          app.closeModal();break;
        case '#directory': openModal('directory');break;
        case '#achievement-button': openModal('achievements');break;
        case '#prev': case '#next': app.moveCabinet(selector === '#prev' ? -1 : 1);break;
        case '#flip':
          if (app.modal === 'detail') onDetail(app, 'flip');
          else app.flipped = repair.viewer.flip();
          break;
        case '#reference-toggle': app.referenceOpen = !app.referenceOpen;break;
        case '#reference-link': {
          const url = ledger.items.find(i => i.id === app.detailId)?.url;
          if (url) await host.openReference?.(url);
          break;
        }
        case '#market-return':
          if (app.marketScreen === 'stall' && ledger.data.session) openModal('market-leave');
          else await app.changeView('home');
          break;
        case '#market-map-go':
          {
            const offer=ledger.marketFundsOffer();
            if(offer.amount){
              const result=ledger.ensureMarketFunds();
              if(!result.ok){app.notify(result.message);break;}
              app.selectedMarket=result.marketId;app.notify(`补助 ${result.amount} 文`);sync();break;
            }
            if(ledger.data.wallet<60&&offer.kind==='sale'){await app.openAuction(offer.batchId);break;}
            if(ledger.data.wallet<60&&offer.kind==='repair'){openModal('materials');break;}
          }
          if (ledger.data.session) {
            await app.changeView('market', () => {app.marketScreen = 'stall';});
          } else if (ledger.unlocked(marketFor(app.selectedMarket))) openModal('market-entry');
          break;
        case '#market-entry-back': clearModal();break;
        case '#market-pay': {
          const result = ledger.enter(app.selectedMarket);
          if (!result.ok) {app.notify(result.message);break;}
          audio.play('coin');await app.changeView('market', () => {app.marketScreen = 'stall';});break;
        }
        case '#market-prev': moveStall(-1);break;
        case '#market-next': moveStall(1);break;
        case '#market-bag': bag();break;
        case '#market-bag-list': bag();break;
        case '#market-buy': {
          const lot = app.selectedLot;if (!lot) break;
          const result = ledger.buy(lot.id);
          if (!result.ok) {app.notify(result.message);break;}
          audio.play('coin');clearModal();app.busy = true;
          transition = {kind: 'buy', start: time, duration: 850, lot};
          app.receiptBatch = result.purchase.batchId;
          sync();schedule(850, () => {app.busy = false;openModal('market-receipt');});break;
        }
        case '#market-take-home': case '#market-leave-confirm':
          await app.changeView('home', () => ledger.leave());break;
        case '#market-export':
          // Native has no download surface; the persisted purchase already is
          // the complete original interchange payload.
          app.notify('碎片包裹已保存，选择材料即可在本工坊继续修复。');break;
        case '#auction-reserve': {
          if(ledger.data.wallet<(app.auctionOffer?.fee||0))break;
          const batch = app.auctionBatch, value = await host.keyboard?.(app.reserve);
          if (value !== null && value !== undefined && app.modal === 'auction' && app.auctionBatch === batch)
            app.reserve = String(value);
          break;
        }
        case '#auction-submit': {
          const text = app.reserve.trim();
          if (!/^[0-9]+$/.test(text) || Number(text) < 1 || Number(text) > 999999) {
            app.notify('请输入 1～999999 的整数底价。');break;
          }
          const assisted=ledger.data.wallet<(app.auctionOffer?.fee||0);
          const result = assisted?ledger.auctionAssistance(app.auctionBatch,app.auctionOffer?.attempts):
            ledger.auction(app.auctionBatch, Number(text), app.auctionOffer?.attempts);
          if (!result.ok) {app.notify(result.message);break;}
          if (result.sold && !result.alreadySold) updatePublicAlbum();
          app.auctionResult = result;app.busy = true;app.bidIndex = -1;sync();
          result.bids.forEach((bid, i) => schedule(AUCTION_PACING.intro + i * AUCTION_PACING.bid, () => {app.bidIndex = i;audio.play('bid');}));
          schedule(AUCTION_PACING.intro + result.bids.length * AUCTION_PACING.bid + AUCTION_PACING.hammer, () => {
            app.busy = false;
            if (!result.alreadySold) {
              audio.play(result.sold ? 'gavel' : 'unsold');
              if (result.sold) schedule(160, () => audio.play('coin'));
            }
            openModal('auction-result');onSync(app);
          });
          break;
        }
        case '#auction-retry': await app.openAuction(app.auctionBatch);break;
        case '#auction-close-result': await app.changeView('home');break;
        case '#restart':
          await app.changeView('home', () => {repair.viewer.replay();});break;
        case '#clean-sound': settings.sound = !settings.sound;break;
        case '#clean-haptic': settings.haptic = !settings.haptic;break;
        case '#reduce': settings.reduced = !settings.reduced;break;
        case '#workshop-music': settings.music = !settings.music;break;
      }
      if (['#clean-sound', '#clean-haptic', '#reduce', '#workshop-music'].includes(selector)) {
        audio.stopRub();app.persist();audio.settingsChanged();sync();
      }
    } catch (error) {app.busy = false;app.notify(error.message || '操作未完成，请重试。');sync();}
  };
  app.moveCabinet = direction => {
    app.cabinetByGrade[app.grade - 1] = clamp(app.cabinetPage + direction, 0, app.cabinetPages().length - 1);
    onSync(app);
  };
  app.setVolume = (selector, value) => {
    settings[selector === '#music-volume' ? 'musicVolume' : 'effectsVolume'] = clamp(value, 0, 1);
    app.persist();audio.settingsChanged();
  };
  app.lots = () => {
    const visit = ledger.data.session;
    return visit ? ledger.data.stock[visit.marketId][visit.stallIndex] : [];
  };
  app.actionFor = (key, action, index = 0) => {
    const s = action.selector, data = action.data || {};
    if (data.friend || s === '#friend-self') {
      if (host.friends && data.friend && data.friend !== 'self') return {selector:'unavailable',disabled:true};
      return {selector: 'friend:' + (data.friend || 'self')};
    }
    if (data.toolInspect) {
      return {selector: 'unavailable', disabled: true};
    }
    if (data.equipStep) return {selector: `tool-equip:${data.equipStep}:${data.equipId}`};
    if (s === '#tool-buy') {
      const def = TOOL_DEFINITIONS[app.toolId], lot = app.selectedLot;
      return {disabled: !def || !lot || lot.kind !== 'tool' || lot.sold ||
        !app.lots().some(l=>l.id===lot.id&&l.deliveryId===lot.deliveryId&&!l.sold) ||
        ledger.data.wallet - lot.price < 60};
    }
    if (s === '#market-tools-open') return {disabled:true,selector:'unavailable'};
    if (s === '#tool-trial') return {disabled: app.selectedLot?.toolId !== 'watergun' || ledger.data.tools.trialUsed};
    if (key === 'detail' && data.auctionBatch) {
      const records = [...app.summary(app.detailId).records].reverse();
      const record = records[Math.max(0, index - 19)];
      return {selector: record ? 'auction-batch:' + record.batchId : 'unavailable', disabled: !record};
    }
    if (s.startsWith('[data-material=')) {
      const p = availableMaterials(ledger)[Number(data.material ?? dataValue(s, 'material'))];
      return {selector: p ? 'material:' + p.batchId : 'unavailable', disabled: !p};
    }
    if (data.marketChoice || s.startsWith('[data-market-choice='))
      return {selector: 'market-choice:' + (data.marketChoice || dataValue(s, 'market-choice'))};
    if (data.marketBatch || s.startsWith('[data-market-batch=')) {
      const index = Number((data.marketBatch || dataValue(s, 'market-batch')).split('-').at(-1)), lot = app.lots()[index];
      return {selector: lot ? 'lot:' + lot.id : 'unavailable', disabled: !lot || lot.sold};
    }
    if (data.grade) return {selector: 'grade:' + data.grade};
    if (s === '#market-map-go') {
      const offer=ledger.marketFundsOffer(),recovery=offer.amount||ledger.data.wallet<60&&['sale','repair'].includes(offer.kind);
      return {disabled: !recovery&&!ledger.data.session && !ledger.unlocked(marketFor(app.selectedMarket))};
    }
    if (s === '#market-pay') return {disabled: ledger.data.wallet < marketFor(app.selectedMarket).entry};
    if (s === '#market-buy') return {disabled: !app.selectedLot || app.selectedLot.sold || ledger.data.wallet < app.selectedLot.price};
    if (s === '#market-prev' || s === '#market-next')
      return {disabled: ledger.data.session?.stallIndex === (s === '#market-prev' ? 0 : 3)};
    if (s === '#prev' || s === '#next')
      return {disabled: app.cabinetPage === (s === '#prev' ? 0 : app.cabinetPages().length - 1)};
    if (data.reward) return {selector: 'reward:' + data.reward};
    if (s === '#auction-market' && !ledger.getRepair(app.auctionBatch)?.sold) return {selector: '#auction-retry'};
    if (s === '#demo-controls' || s.startsWith('#labels>') ||
      (app.view === 'work' && ['#cabinet', '#market'].includes(s))) return {disabled: true};
    return {};
  };
  app.fieldWidth = (key, slot) => Math.max(slot.w, Math.min(300, 366 - slot.x));
  app.textFor = (key, slot) => {
    const s = slot.selector, t = slot.text, d = ledger.data;
    if (key === 'tools' || key === 'toolshop') {
      if (s === '#panel-title') return '随身工具';
      if (t?.includes('首件拍卖') || t?.includes('买后留足'))
        return '先用惯用工具修旧物，逛摊时也许会遇到趁手的新工具。';
    }
    if (key === 'tool-inspect') {
      const def = TOOL_DEFINITIONS[app.toolId];
      const price=app.selectedLot?.price??def?.price;
      if (!def) return '';
      if (s === '#panel-title') return def.name;
      if (s === '#tool-buy') return `买下 · ${price} 文`;
      if (s === '#tool-return') return '放回，继续逛';
      if (s === '#tool-trial') return '借回试洗一片 · 免费';
      if (s === '#panel-content>p:nth-child(2)') return def.description;
      if (t?.includes('清洗范围') || t?.includes('可见缝边') || t?.includes('刮擦范围') || t?.includes('局部反光'))
        return def.description;
      if (t?.includes('永久拥有')) return `一次性 · 用于一件瓷器的${{clean: '清洗', fill: '填缝', scrape: '刮平', polish: '抛光'}[def.step]}完整工序`;
      if (s.includes('market-cost') || s.includes('>b:nth-child(2)')) {
        if (s.includes('nth-child(1)')) return `${d.wallet} 文`;
        if (s.includes('nth-child(2)')) return `${price} 文`;
      }
      if (t?.includes('首件拍卖') || t?.includes('买后剩余') || t?.includes('钱袋还不够') || t?.includes('已经拥有'))
        return d.wallet - price >= 60 ? `买后留有 ${d.wallet - price} 文。` : '买后需留足 60 文，够下一趟淘旧物。';
    }
    const m = marketFor(isMarketStall(key) ? d.session?.marketId : app.selectedMarket);
    if (key === 'leaderboard') {
      const ranking = app.ranking(), rowIndex = Number(s.match(/li:nth-child\((\d+)\)/)?.[1]);
      const row = s.startsWith('#friend-self') ? ranking.self : ranking.rows[rowIndex - 1];
      if (row && !s.includes('>small:')) {
        const column = Number(s.match(/>span:nth-child\((\d)\)$/)?.[1]);
        if (column === 1) return String(row.rank);
        if (column === 2) return row.mark;
        if (column === 3) return row.name;
        if (column === 4) return row.amount.toLocaleString('zh-CN');
      }
    }
    if (key === 'reward-preview' && s === '#drawer-title') return app.rewardPreview()?.name || t;
    if (key === 'detail' && app.detailId) {
      const item = ledger.items.find(i => i.id === app.detailId), summary = app.summary(item.id);
      if (s === '#detail-name') return item.name;
      const record=summary.records.find(r=>r.id===app.detailRecordId) || summary.exhibit || selectRecord(summary.records);
      if (s === '#detail-grade') return `${gradeNames[(record?.grade || summary.best) - 1]}${app.friendRoom?'':` · ${conditionLabel(record?.condition)}`}`;
      if (s === '#detail-category') return `${ledger.categories.find(c => c.id === item.category).name} · ${app.friendRoom?'好友公开留影 · 只读浏览':record?.sold?'已售出 · 修复留影':'在藏 · 这次修复'}`;
      if (s === '#detail-knowledge') return item.knowledge;
      if (s.startsWith('#detail-stats') && s.includes('>strong'))
        return String([summary.total, summary.held, summary.sold][Number(s.match(/div:nth-child\((\d)\)/)[1]) - 1]);
    }
    if (s === '#coins' || s.includes('header:nth-child(2)>div:nth-child(2)>b') || s.startsWith('#wallet>b')) return String(d.wallet);
    if (s === '#auction-wallet') return `${d.wallet} 文`;
    if (s === '#repair-name') return app.copy().label;
    if (s === '#move-work') return app.positionMode ? '返回工具' : '挪位置';
    if (s === '#repair-detail') return app.cleanMessage?.detail || app.copy().detail;
    if (s === '#repair-guide') return app.cleanMessage?.guide || app.copy().guide;
    if (s === '#tray-caption') return app.copy().tray;
    if (s.startsWith('#work-heading>')) return s.includes('h2') ? app.copy().title : app.copy().subtitle;
    if (s === '#flip') return app.flipped ? '看正面 ↻' : '看底款 ↻';
    if (s.startsWith('#primary>strong')) return ledger.getRepair(selection.batchId)?.sold ? '查看拍卖记录' : '带去拍卖';
    if (s === '#room-stats') return app.friendRoom ? `${app.friendRoom.name}的藏品册 · 好友公开留影 · 只读浏览` :
      `${ledger.items.filter(i => app.summary(i.id).held).length} 种在藏 · 仅陈列未售文物`;
    if (s === '#hint' && key === 'collection')
      return `${gradeNames[app.grade - 1]} · 第 ${app.cabinetPage + 1} / ${app.cabinetPages().length} 柜 · ${app.theme === 'original' ? '左右翻柜' : THEMES[app.theme]}`;
    if (s === '#shelf-name') return `${gradeNames[app.grade - 1]}架`;
    if (s === '#ready-count') return String(app.awards().filter(a => a.status === 'ready').length || '');
    if (key.startsWith('materials')) {
      const index = Number(dataValue(s, 'material')), p = availableMaterials(ledger)[index];
      if (p) {
        if (s.includes('>b:')) return p.inspectionGift?`巡检 · ${gradeNames[p.grade-1]} · ${p.inspectionName}`:p.batchId === 'starter' ? '赠送青花碎片' : '未鉴定旧物包';
        if (s.includes('>small:')) {
          const step = load(storage, SAVE + p.batchId)?.step;
          return `${p.inspectionGift?p.fragmentCount+' 片 · ':''}${step && step !== 'collect' ? '续修' : '待修'}`;
        }
        if (s.includes('>span:')) return {CERAMIC: '瓷', POTTERY: '陶', JADE: '玉', BRONZE: '铜'}[p.category];
      }
    }
    if (key === 'market-select') {
      const offer=ledger.marketFundsOffer();
      if(s.includes('#market-map-go>strong')&&(offer.amount||d.wallet<60&&['sale','repair'].includes(offer.kind)))
        return offer.amount?'领取补助':offer.kind==='sale'?'拍卖变现':'继续修复';
      if(s.includes('div:nth-child(6)>p:nth-child(5)')&&offer.amount)return `补至 ${offer.target} 文 · 本次 ${offer.amount} 文`;
      if (t === '工具铺' || s === '#market-tools-open') return '';
      if (t?.includes('先选市场，再交入场费')) return '重新入场换一批货 · 换摊不再收费';
      const id = dataValue(s, 'market-choice');
      if(id&&t?.includes('入场')&&s.includes('span')){const venue=marketFor(id);return `入场 ${venue.entry} 文 · 碎片 ${venue.price} 文`;}
      if (id && s.includes('>small')) {
        const venue = marketFor(id);
        return ledger.unlocked(venue) ? '已开放 · 可以逛逛' : `曾有 ${venue.threshold.toLocaleString('zh-CN')} 文开放`;
      }
      if (s.includes('>i:')) return id === app.selectedMarket ? '此处' : '';
      if (s.includes('div:nth-child(6)>h3')) return m.name;
      if (s.includes('div:nth-child(6)>p:nth-child(2)')) return m.subtitle;
      if (s.includes('div:nth-child(6)>small')) return ledger.unlocked(m) ? m.range + ' · 一组碎片，可修成一件' : `距开放还差 ${m.threshold - d.maxWallet} 文`;
      if (s.includes('#market-map-go>strong')) return d.session ? `继续上一趟 · 第 ${d.session.stallIndex + 1} 摊` :
        ledger.unlocked(m) ? `去逛逛 · 入场 ${m.entry} 文` : '这处尚未开放';
    }
    if (key === 'market-entry') {
      if (s === '#panel-title') return m.name;
      if (rowIndex(s)) return [`${d.wallet} 文`, `− ${m.entry} 文`, `${Math.max(0, d.wallet - m.entry)} 文`, `${m.price} 文`][rowIndex(s) - 1];
      if (s === '#market-pay') return `交 ${m.entry} 文入场`;
      if (s === '#panel-content>div:nth-child(3)') return d.wallet < m.entry ? `入场还差 ${m.entry - d.wallet} 文。先回工坊攒些铜钱吧。` :
        d.wallet - m.entry < m.price ? `进门后可以逛，但还差 ${m.price - d.wallet + m.entry} 文才买得起一组。` : t;
      if (s === '#panel-content>p:nth-child(4)') return `混合盲包：${m.odds.map((n, i) => n ? gradeNames[i] + ' ' + n+'%' : '').filter(Boolean).join(' · ')}。一趟一包 ${m.entry+m.price} 文。`;
    }
    if (isMarketStall(key)) {
      if (s === '#market-experience>h2:nth-child(3)') return m.name;
      if (s.includes('h2:nth-child(3)>small')) return `${MarketData.stalls[d.session.stallIndex].name} · 第 ${d.session.stallIndex + 1} / 4 摊`;
      const batch = dataValue(s, 'market-batch'), lot = batch && app.lots()[Number(batch.split('-').at(-1))];
      if (lot) return s.includes('>b:') ? lot.sold ? lot.kind === 'tool' ? '已收好' : '已收进包裹' : `${lot.price} 文` :
        lot.kind === 'tool' ? TOOL_DEFINITIONS[lot.toolId].name : '旧物盲包';
      if (s === '#market-experience>div:nth-child(6)') return d.purchases.length ? `已收好 ${d.purchases.length} 组，余额足够可继续购买。` : '点摊上的东西拿起来看，不喜欢就换下一摊。';
      if (s.includes('#market-bag>strong')) return d.purchases.length ? `我的包裹 · ${d.purchases.length} 组` : '我的包裹';
      if (s.includes('footer:nth-child(7)>p')) return `入场费已付 ${d.session.entryCost} 文 · 换摊不再收费`;
    }
    if (key === 'market-inspect' && app.selectedLot) {
      const p = app.selectedLot;
      if (s === '#panel-title') return '旧物盲包';
      if (s === '#panel-content>div:nth-child(2)>span:nth-child(1)') return '完整一件';
      if (s === '#panel-content>p:nth-child(3)') return '洗净揭晓品级，拼合揭晓器名。';
      if (rowIndex(s)) return rowIndex(s) === 1 ? `${p.price} 文` : `${d.wallet} 文`;
      if (s === '#market-buy') return `买下 · ${p.price} 文`;
      if (s === '#panel-content>div:nth-child(5)') return d.wallet < p.price ? `还差 ${p.price - d.wallet} 文，暂时买不起这一组。` : t;
    }
    if (key === 'market-receipt' && app.receiptPurchase()) {
      const p = app.receiptPurchase();
      if (s === '#panel-content>div:nth-child(2)>span:nth-child(1)') return p.inspectionGift?categoryFor(p).name:'未鉴定旧物包';
      if (rowIndex(s)) return [marketFor(p.marketId).name, MarketData.stalls[p.stallId].name,
        `${p.purchaseCost} 文`, `${p.entryCost} 文`, `${d.wallet} 文`][rowIndex(s) - 1];
      if (s === '#panel-content>div:nth-child(4)') return `拼合完整后，才揭晓器物名称与品质。已收好 ${d.purchases.length} 组，可全部带回工坊，也可继续购买。`;
    }
    if (key === 'market-leave') {
      if (s === '#panel-content>p:nth-child(1)') return d.purchases.length ? `${d.purchases.length} 组碎片已经收好，带回工坊分别修复。` : '这几摊没有喜欢的？先回工坊，下次再来。';
      if (s === '#panel-content>div:nth-child(2)') return `本次入场费 ${d.session?.entryCost || 0} 文已付，不退费；下次进门需要重新交费。`;
    }
    if (key.startsWith('auction')) {
      const r = ledger.getRepair(app.auctionBatch), item = ledger.items.find(i => i.id === r?.itemId);
      if (!r) return t;
      if (s === '#auction-reserve') return app.reserve;
      if (s === '#auction-fee') {
        const offer = app.auctionOffer;
        const lines = [`第 ${offer.attempt} 次拍卖 · ${offer.fee ? `本次手续费 ${offer.fee} 文` : '首次免费'} · 钱袋 ${d.wallet} 文`,
          '确认开拍时扣费，流拍不退；每次重拍手续费递增。'];
        return t?.startsWith('确认开拍') ? lines[1] : t?.startsWith('第 ') ? lines[0] : lines.join('\n');
      }
      if (s === '#auction-submit' && !app.busy)
        return d.wallet<(app.auctionOffer?.fee||0)?'领取补助':app.auctionOffer?.fee ? `付 ${app.auctionOffer.fee} 文重拍` : '免费开始拍卖';
      if (s === '#panel-content>div:nth-child(1)>p:nth-child(2)') return item.name;
      if (s.includes('p:nth-child(2)>small')) return `${gradeNames[r.grade - 1]} · 已修复`;
      if (s === '#panel-content>p:nth-child(1)') return `${item.name} · ${gradeNames[r.grade - 1]}`;
      if (s.includes('[data-auction-buyer=') && s.includes('>small')) {
        const index = Number(dataValue(s, 'auction-buyer'));
        return [...item.buyers, '喜欢亲手修好的旧物，愿意留下这段故事。'][index];
      }
      if (s === '#auction-form>p:nth-child(3)') {
        const p = app.auctionProfile;
        const lines = [`本件估价 ${p.appraisal} 文 · 建议底价 ${p.suggestedReserve} 文`,
          p.version===2?`品相售价 +${Math.round((p.conditionMultiplier-1)*100)}%`:`每次加价 ${p.step} 文 · 买家按各自喜好与预算竞价`];
        return t?.startsWith('每次加价') ? lines[1] : t?.startsWith('本件估价') ? lines[0] : lines.join('\n');
      }
      if (s === '#auction-live' && app.busy) {
        const bid = app.auctionResult.bids[app.bidIndex];
        return bid ? `${BUYERS[bid.buyer]}出价 ${bid.price} 文` : '三位买家轮流出价';
      }
      if (s === '#auction-submit' && app.busy) return '买家竞价中…';
      if (s === '#auction-result') return r.sold ? `落槌成交 · ${r.price} 文` : '这一轮流拍了';
      if (s === '#panel-content>div:nth-child(3)') {
        const next = ledger.auctionOffer(r.batchId), result = app.auctionResult;
        return (r.sold ? '成交款已收入钱袋。器物已退出展示柜，图鉴点亮与修复记录保留。' :
          `器物仍在工坊。${next.ok ? `再次开拍需 ${next.fee} 文手续费，之后每次递增。` : next.message}买家与品级不变。`) +
          (result?.fee ? `\n本轮已收手续费 ${result.fee} 文，${r.sold ? '已从钱袋扣除。' : '流拍不退还。'}` : '');
      }
      if (s.includes('>ol:')) {
        const bid = app.auctionResult?.bids.at(-1);
        return bid ? `${BUYERS[bid.buyer]} · 出价 ${bid.price} 文` : '';
      }
      if ((s === '#auction-market' || s === '#auction-retry') && !r.sold) return '调整底价重拍';
    }
    return t;
  };
  app.imageFor = (key, slot) => {
    if (key.startsWith('materials')) {
      const p = availableMaterials(ledger)[Number(dataValue(slot.selector, 'material'))];return shardPath(p);
    }
    if (isMarketStall(key)) {
      const id = dataValue(slot.selector, 'market-batch');
      const lot = id && app.lots()[Number(id.split('-').at(-1))];
      return lot?.kind === 'tool' ? '' : id ? shardPath(lot) : slot.src;
    }
    if (key === 'market-inspect') return '';
    if (key === 'market-receipt') return shardPath(app.receiptPurchase());
    if (key === 'auction') return portraitPath(ledger.getRepair(app.auctionBatch));
    if (key === 'directory' || key === 'achievements') return '';
    if (key === 'reward-preview') return app.rewardPreview()?.file || '';
    return slot.src;
  };
  app.skipSlot = (key, slot) =>
    slot.y < 0 || slot.selector === '#demo-controls' ||
    (key === 'settings' && slot.input) ||
    (key.startsWith('work-') && slot.selector.startsWith('#work-heading>')) ||
    (key === 'detail' && !['#detail-grade', '#rotation-hint', '#flip'].includes(slot.selector)) ||
    (key === 'collection' && slot.selector.startsWith('#labels>')) ||
    (key.startsWith('materials') && slot.selector.startsWith('[data-material=') && !availableMaterials(ledger).length) ||
    (['directory', 'achievements', 'reward-preview'].includes(key) && !['#drawer-eyebrow', '#drawer-title'].includes(slot.selector));
  app.inspect = () => ({
    ...repair?.viewer.getInfo?.(), view: app.view, scene: app.view, phase: app.phase, modal: app.modal,
    busy: app.busy, hidden: app.hidden, step: repair.model.step, active: repair.model.active,
    progress: repair.model.progress, count: repair.model.count, placements: repair.model.placements,
    joined: repair.model.joined, groups: repair.model.groups, batchId: selection.batchId,
    selection: {...selection}, wallet: ledger.data.wallet, maxWallet: ledger.data.maxWallet,
    purchase: ledger.data.purchase, purchases: ledger.data.purchases, session: ledger.data.session,
    lots: app.lots(), selectedLot: app.selectedLot, tool: app.tool, records: ledger.data.repairs.length,
    repairs: ledger.collectionSnapshot().records, grade: selection.grade, collectionGrade: app.grade,
    cabinetPage: app.cabinetPage, cabinetCount: app.cabinetPages().length, theme: app.theme,
    homeDisplay: app.homeDisplay(), ranking: app.ranking(), rewardPreview: app.rewardPreview(),
    reserve: app.reserve, auction: app.auctionResult, bidIndex: app.bidIndex, settings: {...settings},
    audioState:audio.inspect?.(),
    tools: JSON.parse(JSON.stringify(ledger.data.tools)), toolEffect: app.toolEffect(),
    friendProfile: app.friendProfile(), friendRoom: app.friendRoom, condition:repair.model.condition, detailRecordId:app.detailRecordId,
    friendSettings: {...app.friendSettings, featured: [...app.friendSettings.featured]}, nativeFriends:host.friends?.status(),
    available: availableMaterials(ledger).map(p => ({batchId: p.batchId, category: p.category})),
    awards: app.awards(), toast: app.toast?.text || null,
  });
  const active = load(storage, ACTIVE);
  const kit = ledger.tools.grantTestKit();
  if (!kit.ok) app.notify(kit.message);
  // A bought batch or a completed unsold record may resume, never a sold item.
  const candidate = active && [STARTER, ...ledger.data.purchases, ...ledger.data.repairs].filter(Boolean)
    .find(p => p.batchId === active.batchId && p.itemId === active.itemId && p.grade === active.grade && !p.sold);
  await select(candidate || STARTER, true);
  if (!app.availableThemes().some(([id]) => id === app.theme)) app.theme = 'original';
  initializing = false;
  return app;
}

export async function createApp(host) {
  const [{createThreeHost}, {createRepair, createHomeArtifact}, {createHome}, {createUI}, {createFont}, {createAudio},
    {createCollection, createFriendCollection, createDetail}] = await Promise.all([
    import('./three-host.mjs'), import('./repair-bridge.mjs'), import('./home-renderer.mjs'),
    import('./ui-renderer.mjs'), import('./font-atlas.mjs'), import('./audio.mjs'), import('./collection-bridge.mjs'),
  ]);
  const [homeManifest, uiManifest, fontManifest, artManifest, audioManifest] = await Promise.all([
    host.readJSON('packages/home/manifest.json'), host.readJSON('packages/ui/manifest.json'),
    host.readJSON('packages/ui/fonts.json'), host.readJSON('packages/art/manifest.json'), host.readJSON('packages/audio/manifest.json'),
  ]);
  const three = createThreeHost(host), storage = createStorage(host.storage);
  const ledger = createLedger({storage});
  const font = await createFont(host, fontManifest);
  // Modal captures include their old backdrop. Keep the source panel pixels,
  // but blend the shade over the live scene instead of baking its old balance.
  const panels = new Map();
  await Promise.all(Object.entries(uiManifest.templates).filter(([key, t]) =>
    t.kind === 'modal' || ['directory', 'achievements', 'reward-preview'].includes(key)).map(async ([key, t]) => {
    // Panel slicing uses the original 780×1688 source pixels on every display.
    const capture = await preparePanelCapture({...host,width:390,height:844,dpr:2}, key, t);
    panels.set(t.file, capture.image);uiManifest.templates[key] = capture.template;
  }));
  const ui = await createUI({...host, loadImage: path => panels.has(path) ? Promise.resolve(panels.get(path)) : host.loadImage(path)}, uiManifest, font);
  const collectionTemplate = await ui.image(uiManifest.templates.collection.file);
  const homeCanvas = host.createCanvas(), stageCanvas = host.createCanvas();
  const sizeCanvas = canvas => {canvas.width = Math.round(host.width * Math.min(host.dpr, 2));canvas.height = Math.round(host.height * Math.min(host.dpr, 2));};
  sizeCanvas(stageCanvas);
  const stage = stageCanvas.getContext('2d');
  const overlayCanvas = host.createCanvas();sizeCanvas(overlayCanvas);
  const overlay = overlayCanvas.getContext('2d');
  const backdrop = createBackdrop(host);
  const auctionCanvas = host.createCanvas();
  const materialCanvas = host.createCanvas();
  let home, collection, detail, app, audio, pointer = null, homeArtifact = null, homeArtifactId = null, homeGeneration = 0;
  const secondaryPointers=new Map();
  const realNow = performance.now.bind(performance);
  const audioProxy = {};
  for (const name of ['unlock', 'change', 'play', 'rub', 'rubWater', 'stopRub', 'tick', 'pause', 'resume', 'settingsChanged', 'inspect','discovery','reveal','cancelReveal','setBatch'])
    audioProxy[name] = (...args) => audio?.[name](...args);
  const loaded = new Map();
  const reveal=createFinishReveal({now:()=>app?.time || realNow(),reduced:()=>app?.settings.reduced,
    doorImage:theme=>loaded.get(`packages/art/cabinet-doors-${theme}.png`),
    caption:(ctx,text,{x,y})=>ui.drawText(ctx,text,x-170,y,14,'#756444',340,'center')});
  function ensureCollection() {
    const mode=app.friendRoom ? 'friend:'+app.friendRoom.name : 'self';
    if (collection && collection.mode !== mode) {collection.dispose();collection=null;}
    if (!collection) {
      const onItem=(id,grade,recordId)=>app.openItem(id,grade,recordId), onSwipe=dir=>app.moveCabinet(dir);
      collection = app.friendRoom ? createFriendCollection(host,three,app.friendRoom,onItem,onSwipe) :
        createCollection(host, three, ledger, onItem,onSwipe);
      collection.mode=mode;
    }
    syncCollection(true);
  }
  function syncCollection(refresh = false) {
    if (!collection) return;
    if (refresh && !app.friendRoom) collection.sync();
    collection.room.select(app.grade, app.cabinetPage);collection.room.setTheme(app.friendRoom?.theme || app.theme);
    if (app.settings.reduced) collection.room.x = collection.room.targetX;
    collection.room.paused = app.hidden || app.view !== 'collection' || !!app.modal;
  }
  function syncHomeArtifact() {
    const record = app.homeDisplay(), id = record ? `${record.batchId}:${record.itemId}:${record.grade}` : null;
    if (id !== homeArtifactId) {
      homeArtifactId = id;
      const token = ++homeGeneration;
      homeArtifact?.dispose();homeArtifact = null;
      if (record) {
        void createHomeArtifact(host, three, record).then(next => {
          if (token !== homeGeneration) {next.dispose();return;}
          homeArtifact = next;
          next.viewer.setPaused(app.hidden || app.busy || !!app.modal || app.view !== 'home');
          next.viewer.setState('home', true, app.settings.reduced);
        }).catch(error => {
          if (token === homeGeneration) {homeArtifactId = null;app.notify(error.message);}
        });
      }
    }
    homeArtifact?.viewer.setPaused(app.hidden || app.busy || !!app.modal || app.view !== 'home');
    homeArtifact?.viewer.setState('home', true, app.settings.reduced);
  }
  app = await createSceneController({
    ledger, storage, host, audio: audioProxy, now: realNow,
    cancelReveal:()=>reveal.cancel(),
    onReveal(a,replay) {
      const record={...a.selection,condition:a.repair.model.condition,reduced:a.settings.reduced};
      if (reveal.play(record,{replay,time:a.time,theme:a.theme})) audioProxy.reveal({...record,replay});
    },
    makeRepair: (selection, event, saved) => createRepair(host, three, selection, event, saved),
    onView() {if (app.view === 'collection') ensureCollection();else detail?.viewer.close();},
    onSync() {
      if (!app) return;
      syncHomeArtifact();
      if (app.view === 'collection' && collection?.mode !== (app.friendRoom ? 'friend:'+app.friendRoom.name : 'self')) ensureCollection();
      syncCollection();
      if (collection && collection.recordCount !== ledger.data.repairs.length + ':' + ledger.data.auctionClaimed.length + ':' + ledger.data.repairs.filter(r => r.sold).length) {
        collection.recordCount = ledger.data.repairs.length + ':' + ledger.data.auctionClaimed.length + ':' + ledger.data.repairs.filter(r => r.sold).length;
        syncCollection(true);
      }
      if (app.modal !== 'detail') detail?.viewer.close();
    },
    onDetail(a, action) {
      if (action === 'flip') {detail?.viewer.flip();return;}
      detail ||= createDetail(host, three);
      detail.pass.setRect({left: 0, top: 0, width: 390, height: 330});
      const summary=a.summary(a.detailId), record=summary.records.find(r=>r.id===a.detailRecordId) || summary.exhibit || selectRecord(summary.records);
      detail.viewer.show(a.detailId, record?.grade || summary.best, record?.condition, record?.id);
      detail.viewer.start = a.time;
    },
  });
  app.toolTemplateStock = uiManifest.templates.tools?.actions.filter(a=>a.data?.toolInspect).map(a=>a.data.toolInspect);
  audio = createAudio(host, app.settings, audioManifest);
  audio.change('workshop', app.time);
  void audio.prepare();
  home = await createHome({...host, canvas: homeCanvas, width: 390, height: 844, dpr: stageCanvas.width / 390,
    reduced: () => app.settings.reduced,
    onRoute: id => void app.act('#' + id).then(render),
    drawArtifact(c) {
      drawHomeArtifact(c, (homeArtifact || app.repair).pass.image());
    },
  }, homeManifest);
  app.repair.setHome(true);app.repair.viewer.setState('home', app.repair.model.step === 'finished', app.settings.reduced);
  syncHomeArtifact();
  function drawImage(c, path, x, y, w, h, contain = false) {
    const image = loaded.get(path);
    if (image) {
      const rect = contain ? containedRect(image.naturalWidth || image.width, image.naturalHeight || image.height, {x, y, w, h}) : {x, y, w, h};
      c.drawImage(image, rect.x, rect.y, rect.w, rect.h);
    }
  }
  await Promise.all(ledger.items.flatMap(item => [shardPath({itemId: item.id}), portraitPath(item)])
    .concat(artManifest.catalog.rewards.map(r => `packages/art/${r.id}.png`))
    .concat(['ceramic','pottery','jade','bronze','shapes','legacy'].map(theme=>`packages/art/cabinet-${theme}.png`))
    .concat(['ceramic','pottery','jade','bronze','shapes','legacy'].map(theme=>`packages/art/cabinet-doors-${theme}.png`))
    .concat(['ceramic','pottery','jade','bronze','shapes','legacy'].map(theme=>`packages/art/cabinet-preview-${theme}.png`))
    .map(async path => {const image = await ui.image(path);loaded.set(path, image);}));
  function liveBalance(c) {
    const r = homeManifest.controls.wallet;
    const x=r.x+r.w*.43,y=r.y+r.h*.17,w=r.w*.53,h=r.h*.62;
    c.fillStyle = '#fbf4dd';c.fillRect(x,y,w,h);
    font.draw(c,String(ledger.data.wallet),x,y+(h-24)/2-2,{
      size:20,color:'#30291c',maxWidth:w,align:'center',
      font:'600 20px "PingFang SC", sans-serif',lineHeight:24,noWrap:true});
  }
  function homeFrame(c) {
    home.tick(app.settings.reduced ? 0 : app.time);
    c.drawImage(homeCanvas, 0, 0, 390, 844);liveBalance(c);
    c.save();c.translate(FRIEND_BOOK.x + 7 + 27, FRIEND_BOOK.y + 14 + 11.5);
    c.rotate(FRIEND_BOOK.rotation * Math.PI / 180);c.transform(1, 0, -.8 * Math.tan(8 * Math.PI / 180), .8, 0, 0);
    ui.drawText(c, '好友册', -27, -6, 12, '#726654', 54, 'center');c.restore();
    ui.actions.push({selector: '#friend-scroll', ...FRIEND_BOOK});
  }
  function paintWork(c) {
    ui.panel(c, 'work-' + app.repair.model.step, app);
    const finished = app.repair.model.step === 'finished';
    c.drawImage(app.repair.pass.image(), 0, finished ? 160 : 116, 390, finished ? 475 : 668);
    ui.drawText(c, app.copy().subtitle, 80, 40, 11, '#89795e', 290, 'right');
    ui.drawText(c, app.copy().title, 80, 61, 23, '#543f2b', 290, 'right');
    reveal.draw(c,{x:0,y:116,w:390,h:668});
    if (['clean','fill','scrape','polish'].includes(app.repair.model.step)) {
      c.fillStyle='#f7efd8';c.strokeStyle='#b8a885';c.lineWidth=1;
      for (const [selector,label,x,w] of [['#move-work',app.positionMode?'返回工具':'挪位置',121,82],['#center-work','居中',211,58]]) {
        c.beginPath();c.roundRect(x,242,w,27,16);c.fill();c.stroke();
        ui.drawText(c,label,x,249,12,'#4f6b5b',w,'center');
        ui.actions.push({selector,x,y:242,w,h:27});
      }
    }
    if (['fill','scrape'].includes(app.repair.model.step)) {
      for (const [label,color,x,width] of [['未涂胶','#4d3328',73,5],['待刮胶','#de7526',163,8],['已刮平','#537068',253,3]]) {
        c.fillStyle=color;c.beginPath();c.roundRect(x,223-width/2,19,width,3);c.fill();
        ui.drawText(c,label,x+23,215,12,'#4f6152',65);
      }
    }
    if (app.tool && app.time - app.tool.at < 180) {
      if(ui.repairTool(c,app))return;
      const tool = app.tool;c.save();c.translate(tool.x, tool.y);c.rotate(tool.kind === 'polish' ? -.2 : .38);
      if (tool.equipped === 'watergun') {
        // Match source translate(-45%,-90%) and the 18x62 bamboo CSS body.
        c.rotate(-.38);c.translate(-46*.45,-105*.90);
        c.translate(46*.40,105*.90);c.rotate(22*Math.PI/180);c.translate(-46*.40,-105*.90);
        const bamboo=c.createLinearGradient(14,0,36,0);
        bamboo.addColorStop(0,'#85824a');bamboo.addColorStop(.5,'#c6c080');bamboo.addColorStop(1,'#8c844f');
        c.fillStyle=bamboo;c.strokeStyle='#74753d';c.lineWidth=2;
        c.beginPath();c.roundRect(14,10,22,66,5);c.fill();c.stroke();
        if(tool.waterActive){
          const length=22+Math.min(900,tool.speed)/900*10;
          const water=c.createLinearGradient(0,74,0,74+length);
          water.addColorStop(0,'#a9dceca0');water.addColorStop(1,'#71bfddc0');
          c.fillStyle=water;
          if(!app.settings.reduced){c.shadowColor='#b7e5ef80';c.shadowBlur=6;c.shadowOffsetX=4;c.shadowOffsetY=2;}
          c.beginPath();c.ellipse(24.5,74+length/2,2.5,length/2,0,0,Math.PI*2);c.fill();
        }
        c.restore();return;
      }
      c.fillStyle = tool.kind === 'scrape' ? '#bcc3bb' : '#d9b782';
      c.beginPath();c.roundRect(-8, -25, 16, 48, 4);c.fill();
      c.fillStyle = tool.kind === 'polish' ? '#f0e4ca' : '#a98757';
      c.fillRect(-15, 15, 30, 16);c.restore();
    }
  }
  function paintCollection(c) {
    if (!collection) ensureCollection();
    ui.panel(c, 'collection', app);
    // The live cabinet replaces the frozen empty cabinet, not its painted UI.
    c.drawImage(collection.paint, 0, 210 * 2, 780, 505 * 2, 0, 210, 390, 505);
    c.drawImage(collection.pass.image(), 0, 0, 390, 844);
    for (const entry of collection.room.entries.filter(e => e.grade === app.grade && !e.button.hidden)) {
      const x = entry.px - 71.5, y = entry.baseline - 87;
      const item = app.cabinetItems()[entry.slot ?? Math.floor((entry.baseline - 340) / 128) * 2 + (entry.px === 273 ? 1 : 0)];
      const s = item && app.summary(item.id);
      if (!item) {
        c.save();c.globalAlpha=.62;
        ui.drawText(c,'待入藏',x,y+30,21,'#e7cda5',143,'center');c.restore();
      }
      const labelWidth=Math.min(143,(item?.name.length||7)*(item?15:13)+16),labelX=entry.px-labelWidth/2;
      c.fillStyle=item?'#edcfa0':'#e9cda244';c.strokeStyle=item?'#a37448':'#b19670';c.lineWidth=1;
      c.save();if(!item)c.setLineDash([3,2]);c.beginPath();c.roundRect(labelX,y+89,labelWidth,24,3);c.fill();c.stroke();c.restore();
      ui.drawText(c, item?.name || '等下一件旧物', x, y + 93, item?15:13, item?'#6e482f':'#b19670', 143, 'center');
      ui.drawText(c, s ? app.friendRoom ? '好友公开留影' : `在藏 ${s.held} · ${conditionLabel(s.exhibit?.condition)}` :
        '修好便留下一个位置', x, y + 118, 10, item?'#76583c':'#bc9e74', 143, 'center');
      ui.actions.push({selector: item ? 'item:' + item.id : '#directory', x, y, w: 143, h: 135});
    }
    for(const x of [1,366])c.drawImage(collectionTemplate,x*2,443*2,23*2,38*2,x,443,23,38);
    if (app.friendRoom) {
      c.fillStyle='#fbf3d8';c.fillRect(300,20,90,69);c.fillRect(270,770,120,74);
      ui.actions.splice(0,ui.actions.length,...ui.actions.filter(a=>!['#wallet','#achievement-button','#settings','#help'].includes(a.selector)));
      ui.button(c,'#friend-room-back','返回好友榜',264,785,102,35,false,false);
    }
  }
  function paintSettings(c) {
    for (const action of uiManifest.templates.settings.actions) {
      const s = action.selector;
      const key = {'#workshop-music': 'music', '#clean-sound': 'sound', '#clean-haptic': 'haptic', '#reduce': 'reduced'}[s];
      if (key) {
        c.fillStyle = '#fff6df';c.fillRect(action.x, action.y, action.w, action.h);
        c.strokeStyle = '#779794';c.strokeRect(action.x, action.y, action.w, action.h);
        if (app.settings[key]) {
          c.beginPath();c.moveTo(action.x + 4, action.y + 10);c.lineTo(action.x + 8, action.y + 15);
          c.lineTo(action.x + 17, action.y + 4);c.lineWidth = 2;c.stroke();
        }
      }
      if (s === '#music-volume' || s === '#effects-volume') {
        const value = app.settings[s === '#music-volume' ? 'musicVolume' : 'effectsVolume'];
        c.fillStyle = '#e3d5b8';c.fillRect(action.x, action.y + 7, action.w, 5);
        c.fillStyle = '#779794';c.fillRect(action.x, action.y + 7, action.w * value, 5);
        c.beginPath();c.arc(action.x + action.w * value, action.y + 9, 7, 0, Math.PI * 2);c.fill();
      }
    }
  }
  function paintDetail(c) {
    const item = ledger.items.find(i => i.id === app.detailId), s = app.summary(item.id);
    ui.panel(c, 'detail', app);
    ui.begin();
    ui.actions.push({selector: '#detail-close', x: 336, y: 36.5, w: 30, h: 30});
    ui.actions.push({selector: '#flip', x: 294.98, y: 282, w: 73.02, h: 31});
    c.drawImage(detail.pass.image(), 0, 0, 390, 330);
    c.fillStyle = '#faf2d8';c.fillRect(0, 330, 390, 514);
    c.save();c.beginPath();c.rect(0, 330, 390, 514);c.clip();
    let y = 351 - app.scroll;
    ui.drawText(c, app.textFor('detail', {selector: '#detail-category'}), 24, y, 11, '#89795e', 342);
    y += 25;ui.drawText(c, item.name, 24, y, 30, '#543f2b', 342);
    y += 57;y += font.draw(c, item.knowledge, 24, y, {size: 13, maxWidth: 342, lineHeight: 24.7}) + 16;
    if (!app.friendRoom) {
    c.fillStyle = '#f3e6c6';c.strokeStyle = '#c9b087';c.beginPath();c.roundRect(24, y, 342, 83, 5);c.fill();c.stroke();
    [['累计修复', s.total], ['仍在工坊', s.held], ['已售出', s.sold]].forEach(([label, n], i) => {
      ui.drawText(c, String(n), 24 + i * 114, y + 12, 25, '#543f2b', 114, 'center');
      ui.drawText(c, label, 24 + i * 114, y + 53, 11, '#89795e', 114, 'center');
    });y += 101;
    ui.drawText(c, '修复与成交记录', 24, y, 20);y += 48;
    for (const r of [...s.records].reverse()) {
      ui.drawText(c, `${r.date} · ${gradeNames[r.grade - 1]} · ${conditionLabel(r.condition)}`, 24, y, 12, '#89795e', 180);
      ui.drawText(c, r.sold ? `已售出 · ${r.price} 文` : '在藏 · 尚未出售', 204, y, 12, '#567a78', 162, 'right');
      y += 23.6;ui.drawText(c, r.id, 24, y, 10, '#89795e', 240);y += 28.6;
      if (y + 31 >= 330 && y <= 844)
        ui.button(c, 'auction-batch:' + r.batchId, r.sold ? '查看拍卖记录' : '带去拍卖', 24, y,
          r.sold ? 100 : 73, 31, false, true);
      if (y + 31 >= 330 && y <= 844)
        ui.button(c,'record:'+r.id,r.id===app.detailRecordId?'正在查看这次修复':'查看这次修复',142,y,154,31,r.id===app.detailRecordId,true);
      y += 43;
    }
    y += font.draw(c, '架上只展示仍持有的文物；同品级选择品相最好的一件。售出后退出展示柜，修复记录保留。',
      24, y, {size: 12, maxWidth: 342, lineHeight: 22.8}) + 18;
    } else y += font.draw(c,'好友公开留影 · 只读浏览',24,y,{size:12,maxWidth:342,lineHeight:22.8})+18;
    ui.drawText(c, '文物参考', 24, y, 12, '#89795e', 342);
    if (y + 24 >= 330 && y <= 844) ui.actions.push({selector: '#reference-toggle', x: 24, y, w: 342, h: 24});
    y += 35;
    if (app.referenceOpen) {
      y += font.draw(c, `${item.reference}\n${item.period} · ${item.museum}`,
        24, y, {size: 12, maxWidth: 342, lineHeight: 22.8});
      ui.drawText(c, '查看馆藏资料', 24, y, 12, '#305b83', 342);
      if (y + 24 >= 330 && y <= 844) ui.actions.push({selector: '#reference-link', x: 24, y, w: 342, h: 24});
      y += 35;
    }
    for(let i=ui.actions.length-1;i>=2;i--){
      const clipped=clipDetailControl(ui.actions[i]);
      if(clipped)ui.actions[i]=clipped;else ui.actions.splice(i,1);
    }
    app.scrollMax = Math.max(0, y + app.scroll + 32 - 844);c.restore();
  }
  function paintAuction(c, template) {
    const note = app.modal === 'auction-result' && template.slots.find(s => s.selector === '#panel-content>div:nth-child(3)');
    const noteHeight = note ? font.draw(materialCanvas.getContext('2d'), app.textFor(app.modal, note), 0, 0,
      {size: note.fontSize, color: note.color, font: note.font, maxWidth: note.w, lineHeight: note.lineHeight}) : 0;
    const layout = auctionPanelLayout(template, app.modal, app.auctionResult?.bids || [], app.bidIndex,
      app.modal === 'auction' && app.busy ? Infinity : app.scroll, noteHeight);
    app.scroll = layout.scroll;app.scrollMax = layout.scrollMax;
    const height = Math.ceil((layout.contentHeight + 9) * 2);
    if (auctionCanvas.width !== 780 || auctionCanvas.height !== height) {
      auctionCanvas.width = 780;auctionCanvas.height = height;
    }
    const content = auctionCanvas.getContext('2d'), image = panels.get(template.file);
    content.setTransform(2, 0, 0, 2, 0, 0);content.clearRect(0, 0, 390, height / 2);
    // Slice only blank source bands; all painted controls, borders and spacing remain intact.
    let sourceY = layout.sourceTop, targetY = 0;
    for (const insert of layout.inserts) {
      const band = insert.y - sourceY;
      if (band > 0) content.drawImage(image, 0, sourceY * 2, 780, band * 2, 0, targetY, 390, band);
      targetY += band;
      if (insert.height) content.drawImage(image, 0, (insert.y - 1) * 2, 780, 2, 0, targetY, 390, insert.height);
      targetY += insert.height;sourceY = insert.y + (insert.remove || 0);
    }
    const tail = layout.sourceBottom + 9 - sourceY;
    content.drawImage(image, 0, sourceY * 2, 780, tail * 2, 0, targetY, 390, tail);
    const localY = y => y - layout.top + layout.scroll;
    for (const slot of layout.slots) {
      const value = app.textFor(app.modal, slot) ?? slot.text;
      font.draw(content, value, slot.x, localY(slot.y), {size: slot.fontSize, color: slot.color, font: slot.font,
        maxWidth: Math.max(slot.w, value === slot.text ? 0 : app.fieldWidth(app.modal, slot)),
        lineHeight: slot.lineHeight, noWrap: !['#auction-form>p:nth-child(3)', '#auction-fee',
          '#panel-content>div:nth-child(3)'].includes(slot.selector) && slot.h <= slot.lineHeight * 1.4});
    }
    for (const slot of layout.images) drawImage(content, app.imageFor(app.modal, slot), slot.x, localY(slot.y), slot.w, slot.h, slot.objectFit === 'contain');
    if (app.modal === 'auction-result') {
      const captured = template.slots.find(s => s.selector.includes('>ol:'));
      content.fillStyle = '#faf2d8';
      content.fillRect(captured.x - 22, localY(layout.rows[0]?.y ?? captured.y + layout.shift) - 2, 22,
        Math.max(25, layout.rows.length * 21.6 + 4));
    }
    for (const row of layout.rows) {
      font.draw(content, row.number + '.', row.x - 22, localY(row.y), {size: 12, color: row.color,
        font: row.font, maxWidth: 20, align: 'right', lineHeight: row.lineHeight, noWrap: true});
      font.draw(content, row.text, row.x, localY(row.y), {size: 12, color: row.color, font: row.font,
        maxWidth: 340 - row.x, lineHeight: row.lineHeight, noWrap: true});
    }
    c.fillStyle = '#39473575';c.fillRect(0, 0, 390, 844);
    c.save();c.shadowColor = '#283e4660';c.shadowBlur = 24;c.shadowOffsetY = 12;
    c.fillStyle = '#755331';c.beginPath();c.roundRect(26, layout.top + 9, 338, layout.height, 13);c.fill();c.restore();
    c.save();c.beginPath();c.roundRect(26, layout.top, 338, layout.height, 13);c.clip();
    c.drawImage(auctionCanvas, 0, 0, 780, layout.contentHeight * 2,
      0, layout.top - layout.scroll, 390, layout.contentHeight);
    // The overflowing source panel scrolls inside its original rounded border.
    c.drawImage(auctionCanvas, 0, 0, 780, 14, 0, layout.top, 390, 7);
    c.drawImage(auctionCanvas, 0, (layout.contentHeight - 7) * 2, 780, 14,
      0, layout.top + layout.height - 7, 390, 7);c.restore();
    ui.actions.push({selector: '#panel-surface', x: 26, y: layout.top, w: 338, h: layout.height});
    for (const action of layout.actions) {
      const y = Math.max(action.y, layout.top + 7), bottom = Math.min(action.y + action.h, layout.top + layout.height - 7);
      if (bottom > y) ui.actions.push({...action, ...app.actionFor(app.modal, action), y, h: bottom - y});
    }
  }
  function paintMaterials(c, template, bagList = false) {
    const materials = bagList ? ledger.data.purchases : availableMaterials(ledger);
    const layout = materialPanelLayout(template, materials.length, app.scroll);
    app.scroll = layout.scroll;app.scrollMax = layout.scrollMax;
    const pixelHeight = Math.ceil((layout.contentHeight + 9) * 2);
    if (materialCanvas.width !== 780 || materialCanvas.height !== pixelHeight) {
      materialCanvas.width = 780;materialCanvas.height = pixelHeight;
    }
    const content = materialCanvas.getContext('2d'), image = panels.get(template.file);
    content.setTransform(2, 0, 0, 2, 0, 0);
    const localY = y => y - layout.top + layout.scroll;
    // Repeat a blank source band to preserve the original paper and side borders.
    content.drawImage(image, 0, (layout.gridTop - 1) * 2, 780, 2,
      0, 0, 390, layout.contentHeight + 9);
    const headerHeight = layout.gridTop - layout.sourceTop;
    content.drawImage(image, 0, layout.sourceTop * 2, 780, headerHeight * 2, 0, 0, 390, headerHeight);
    const tailHeight = layout.sourceBottom + 9 - layout.sourceGridBottom;
    content.drawImage(image, 0, layout.sourceGridBottom * 2, 780, tailHeight * 2,
      0, headerHeight + layout.gridHeight, 390, tailHeight);
    for (const slot of layout.slots) {
      let value = app.textFor(app.modal, slot) ?? slot.text;
      if (bagList) {
        if (slot.selector === '#panel-title') value = `我的包裹 · ${materials.length} 组`;
        if (slot.selector === '#panel-content>p:nth-child(1)') value = '每组独立保存，带回工坊后可分别选择修复。';
        if (slot.selector === '#materials-market') value = '全部带回工坊';
      }
      font.draw(content, value, slot.x, localY(slot.y), {size: slot.fontSize, color: slot.color, font: slot.font,
        maxWidth: Math.max(slot.w, app.fieldWidth(app.modal, slot)), lineHeight: slot.lineHeight});
    }
    const tones = {CERAMIC: ['#a5bbc2', '#456e86', '#e8f0ef', '瓷'],
      POTTERY: ['#c59d7d', '#975f3e', '#f4e2ca', '陶'], JADE: ['#9cac89', '#587a54', '#e6edd9', '玉'],
      BRONZE: ['#9ca78c', '#55756b', '#e1e8dc', '铜']};
    const sourceImage = template.images.find(s => s.selector.startsWith('[data-material='));
    for (const [index, card] of layout.cards.entries()) {
      const p = materials[index], y = localY(card.y), [border, ink, paper, mark] = tones[p.inspectionGift?p.category:'CERAMIC'];
      const gradient = content.createLinearGradient(card.x, y, card.x + card.w, y + card.h);
      gradient.addColorStop(0, '#fffbed');gradient.addColorStop(1, '#f4ead0');
      content.fillStyle = gradient;content.strokeStyle = border;content.lineWidth = 1;
      content.beginPath();content.roundRect(card.x, y, card.w, card.h, 7);content.fill();content.stroke();
      const r = sourceImage ? {x: card.x + sourceImage.x - layout.sourceCard.x,
        y: y + sourceImage.y - layout.sourceCard.y, w: sourceImage.w, h: sourceImage.h} :
        {x: card.x + 7, y: y + 16, w: card.w - 14, h: 109};
      drawImage(content, shardPath(p), r.x, r.y, r.w, r.h, true);
      if (!bagList) {
        content.fillStyle = paper;content.beginPath();content.roundRect(card.x + 7, y + 7, 23, 25, 3);content.fill();content.stroke();
        ui.drawText(content, p.inspectionGift?mark:'包', card.x + 7, y + 12, 15, ink, 23, 'center');
      }
      const title = bagList ? p.inspectionGift?`巡检 · ${gradeNames[p.grade-1]} · ${p.inspectionName}`:`旧物包裹 ${index + 1}` :
        app.textFor(app.modal, {selector: `[data-material="${index}"]>b:nth-child(3)`});
      const caption = bagList ? `${ledger.getRepair(p.batchId) ? '已修复，待拍卖' : '待修／续修'}` :
        app.textFor(app.modal, {selector: `[data-material="${index}"]>small:nth-child(4)`});
      ui.drawText(content, title, card.x + 6, y + 142, 15, ink, card.w - 12, 'center');
      ui.drawText(content, caption, card.x + 6, y + 169, 10, '#837457', card.w - 12, 'center');
    }
    c.fillStyle = '#39473575';c.fillRect(0, 0, 390, 844);
    c.save();c.shadowColor = '#283e4660';c.shadowBlur = 24;c.shadowOffsetY = 12;
    c.fillStyle = '#755331';c.beginPath();c.roundRect(26, layout.top + 9, 338, layout.height, 13);c.fill();c.restore();
    c.save();c.beginPath();c.roundRect(26, layout.top, 338, layout.height, 13);c.clip();
    c.drawImage(materialCanvas, 0, 0, 780, layout.contentHeight * 2, 0, layout.top - layout.scroll, 390, layout.contentHeight);
    c.restore();
    ui.actions.push({selector: '#panel-surface', x: 26, y: layout.top, w: 338, h: layout.height});
    const actions = [...layout.actions, ...layout.cards.map((card, index) => ({
      ...card, selector: (bagList ? 'bag-package:' : 'material:') + materials[index].batchId,
    }))];
    for (const action of actions) {
      const y = Math.max(action.y, layout.top + 7), bottom = Math.min(action.y + action.h, layout.top + layout.height - 7);
      if (bottom > y) ui.actions.push({...action, selector: bagList && action.selector === '#materials-market' ?
        '#market-take-home' : action.selector, y, h: bottom - y});
    }
  }
  function paintNativeFriends(c) {
    const status=host.friends.status();
    c.fillStyle='#39473575';c.fillRect(0,0,390,844);
    c.fillStyle='#f6ecd3';c.strokeStyle='#baa477';c.lineWidth=1;
    c.beginPath();c.roundRect(26,120,338,620,13);c.fill();c.stroke();
    ui.drawText(c,'好友册',50,146,22,'#543f2b',250);
    c.strokeStyle='#705d41';c.lineWidth=1.8;c.beginPath();c.moveTo(324,146);c.lineTo(336,158);c.moveTo(336,146);c.lineTo(324,158);c.stroke();
    ui.actions.push({selector:'#friend-board-close',x:314,y:137,w:32,h:32});
    ui.actions.push({selector:'#panel-surface',x:26,y:120,w:338,h:620});
    if (!status.capability.ok) ui.drawText(c,friendFailure(status.capability),50,240,14,'#89795e',290);
    ui.drawText(c,'累计拍卖成交额 · 好友公开留影',50,565,11,'#89795e',290,'center');
    ui.button(c,'#friend-sync-score','同步我的成绩',50,590,290,42,false,false);
    ui.button(c,'friend:self','我的公开设置',50,644,140,35,false,false);
    ui.button(c,'#friend-authorize','好友权限',200,644,140,35,false,false);
    if (status.rankingPublic || status.score.revocationPending)
      ui.button(c,'#friend-remove-score',status.score.revocationPending?'重试撤下成绩':'撤下我的成绩',50,691,290,32,false,false);
  }
  function render() {
    stage.setTransform(stageCanvas.width / 390, 0, 0, stageCanvas.height / 844, 0, 0);stage.clearRect(0, 0, 390, 844);ui.begin();
    if (app.view === 'home') homeFrame(stage);
    else if (app.view === 'work') paintWork(stage);
    else if (app.view === 'collection') paintCollection(stage);
    else {
      const visit = ledger.data.session, index = visit?.stallIndex || 0;
      const latest = `market-${visit?.marketId}-stall-${index}`;
      ui.panel(stage, app.marketScreen === 'select' ? 'market-select' :
        uiManifest.templates[latest] ? latest : 'market-stall-' + index, app);
    }
    if (app.modal) {
      if (!['directory', 'achievements', 'reward-preview'].includes(app.modal))
        backdrop.draw(stage, stageCanvas, app.view + ':' + app.modal);
      else backdrop.reset();
      overlay.setTransform(overlayCanvas.width / 390, 0, 0, overlayCanvas.height / 844, 0, 0);overlay.clearRect(0, 0, 390, 844);
      const c = overlay;
      ui.begin();
      ui.actions.push({selector: '#shade', x: 0, y: 0, w: 390, h: 844});
      const template = uiManifest.templates[app.modal];
      if (template && !['directory', 'achievements', 'reward-preview', 'detail', 'auction', 'auction-result'].includes(app.modal)) {
        const bounds = template.panelBounds;
        const top = bounds?.y ?? (template.actions.find(a => a.selector === '#close')?.y || 130) - 18;
        const bottom = bounds ? bounds.y + bounds.h : Math.max(...template.actions.map(a => a.y + a.h)) + 36;
        ui.actions.push({selector: '#panel-surface', x: bounds?.x ?? 26, y: top, w: bounds?.w ?? 338, h: bottom - top});
      }
      if (app.modal==='leaderboard' && host.friends) paintNativeFriends(c);
      else if (['toolshop','tool-inspect','friend-profile'].includes(app.modal)) ui.gameplay(c,app);
      else if (app.modal === 'detail') paintDetail(c);
      else if (app.modal === 'market-bag-list' || app.modal.startsWith('materials') && availableMaterials(ledger).length > 1)
        paintMaterials(c, app.modal === 'market-bag-list' ? uiManifest.templates['materials-two'] : template, app.modal === 'market-bag-list');
      else if (app.modal === 'auction' || app.modal === 'auction-result') paintAuction(c, template);
      else if (app.modal === 'bag-empty') {
        ui.panel(c, 'market-leave', app);
        c.fillStyle = '#f6ecd3';c.fillRect(50, 390, 290, 105);
        ui.drawText(c, '包裹还是空的。多逛两摊，看看有没有喜欢的。', 50, 399, 16, '#543f2b', 290);
        ui.begin();ui.button(c, '#market-bag-close', '回到摊位', 50, 506, 290, 47);
      } else {
        ui.panel(c, app.modal, app);
        if (app.modal === 'settings') paintSettings(c);
        if (app.modal === 'market-inspect') {
          const r = template.images[0], rotation = app.inspectRotation;
          c.save();c.translate(r.x + r.w / 2, r.y + r.h / 2);
          c.scale(Math.cos(rotation.y * Math.PI / 180), Math.cos(rotation.x * Math.PI / 180));
          c.rotate(rotation.y * Math.PI / 180 * .15);
          drawImage(c, shardPath(app.selectedLot), -r.w / 2, -r.h / 2, r.w, r.h, true);c.restore();
        }
        if (['directory', 'achievements', 'reward-preview'].includes(app.modal)) {
          ui.begin();ui.actions.push({selector: '#scrim', x: 0, y: 0, w: 390, h: 844});
          ui.actions.push({selector: '#panel-surface', x: 25, y: 125, w: 340, h: 639});
          ui.actions.push(...template.actions.filter(a=>a.selector==='#drawer-close').map(a=>({...a})));
          ui.drawers(c, app);
        }
      }
      const motion = app.transition, active = !app.settings.reduced && motion?.kind === 'drawer';
      const progress = active ? clamp((app.time - motion.start) / motion.duration, 0, 1) : 1;
      const amount = active ? motion.closing ? progress * progress : (1 - progress) ** 3 : 0;
      stage.save();stage.globalAlpha = 1 - amount;
      stage.translate(195, 422 + 50 * amount);stage.scale(1 - .08 * amount, 1 - .08 * amount);
      stage.rotate(-2 * Math.PI / 180 * amount);stage.translate(-195, -422);
      stage.drawImage(overlayCanvas, 0, 0, 390, 844);stage.restore();
      // Hit regions follow their painted panel while it enters or exits.
      if (amount) for (const action of ui.actions) {
        if (['#shade', '#scrim'].includes(action.selector)) continue;
        const scale = 1 - .08 * amount;
        action.x = 195 + (action.x - 195) * scale;
        action.y = 422 + (action.y - 422) * scale + 50 * amount;
        action.w *= scale;action.h *= scale;
      }
    }
    if (!app.modal) backdrop.reset();
    const c = three.context;c.setTransform(three.ui.width / 390, 0, 0, three.ui.height / 844, 0, 0);c.clearRect(0, 0, 390, 844);
    const stallMotion = app.transition;
    if (!app.settings.reduced && ['stall-out', 'stall-in'].includes(stallMotion?.kind)) {
      const p = clamp((app.time - stallMotion.start) / stallMotion.duration, 0, 1);
      const out = stallMotion.kind === 'stall-out', amount = out ? p * p : (1 - p) ** 3;
      c.fillStyle = '#fbf3d8';c.fillRect(0, 0, 390, 844);
      c.save();c.globalAlpha = 1 - amount;
      c.translate((out ? -1 : 1) * stallMotion.step * 65 * amount, 0);
      c.drawImage(stageCanvas, 0, 0, 390, 844);c.restore();
    } else c.drawImage(stageCanvas, 0, 0, 390, 844);
    if (app.transition?.kind === 'scene') {
      c.fillStyle = '#fbf3d8';c.globalAlpha = app.settings.reduced ? 1 : clamp((app.time - app.transition.start) / 180, 0, 1);
      c.fillRect(0, 0, 390, 844);c.globalAlpha = 1;
    }
    if (app.transition?.kind === 'entry') {
      c.fillStyle = '#fbf3d8';c.globalAlpha = 1 - clamp((app.time - app.transition.start) / 180, 0, 1);
      c.fillRect(0, 0, 390, 844);c.globalAlpha = 1;
    }
    if (app.transition?.kind === 'buy') {
      const p = clamp((app.time - app.transition.start) / 850, 0, 1), ease = p * p * (3 - 2 * p);
      c.save();c.translate(195 + Math.sin(p * Math.PI) * 8, 317 + (707 - 317) * ease - Math.sin(p * Math.PI) * 20);
      c.rotate(p * 9 * Math.PI / 180);c.scale(1 - .75 * ease, 1 - .75 * ease);c.globalAlpha = 1 - ease;
      drawImage(c, shardPath(app.transition.lot), -85, -65, 170, 130, true);c.restore();
    }
    if (app.toast) {
      c.fillStyle = '#543f2bee';c.beginPath();c.roundRect(24, 787, 342, 42, 6);c.fill();
      ui.drawText(c, app.toast.text, 34, 797, 13, '#fff8df', 322, 'center');
    }
    three.present();
  }
  const point = (x, y) => referencePoint(x, y, host.width, host.height);
  const event = (p, id) => ({clientX: p.x, clientY: p.y, pointerId: id});
  function surfaceDispatch(type, p, id, target) {
    if (target.surface) target.surface.dispatch(type, event(p, id));
    else target.dispatch(type, event(p, id));
  }
  function volume(action, p) {app.setVolume(action.selector, (p.x - action.x) / action.w);}
  const friendPointers=new Set();
  app.down = (x, y, id = 1) => {
    if (app.hidden || app.busy) return;
    if (app.modal==='leaderboard' && host.friends?.sendTouch({phase:'start',x,y,pointerId:id})) {friendPointers.add(id);return;}
    if(pointer){
      if(pointer.target===app.repair&&!app.modal&&app.view==='work'&&!secondaryPointers.has(id)&&pointer.id!==id){
        const p=point(x,y);
        if(p.y>=116&&p.y<=784&&!ui.hit(p.x,p.y)){
          const held={id,start:p,last:p,action:null,dragged:true,target:pointer.target};
          secondaryPointers.set(id,held);pointer.dragged=true;
          surfaceDispatch('pointerdown',p,id,held.target);
        }
      }
      return;
    }
    if (!app.settings.reduced && app.transition?.kind === 'drawer' &&
      app.time < app.transition.start + app.transition.duration) return;
    app.advance(realNow());audio.unlock();const p = point(x, y), action = ui.hit(p.x, p.y);
    pointer = {id, start: p, last: p, action, dragged: false, target: null};
    if (action && ['#music-volume', '#effects-volume'].includes(action.selector)) {volume(action, p);return;}
    if (app.modal === 'detail' && p.y < 330 && !['#flip', '#detail-close'].includes(action?.selector)) pointer.target = detail.pass;
    else if (!app.modal && app.view === 'work' && !action) {
      const finished = app.repair.model.step === 'finished', top = finished ? 160 : 116, height = finished ? 475 : 668;
      if (p.y >= top && p.y <= top + height) pointer.target = app.repair;
    }
    else if (!app.modal && app.view === 'collection' && p.y > 210 && p.y < 710) pointer.target = collection.pass;
    else if (!app.modal && app.view === 'home' && !action) {
      pointer.home = home.down(p.x, p.y);return;
    }
    if (pointer.target) surfaceDispatch('pointerdown', p, id, pointer.target);
  };
  app.move = (x, y, id = 1) => {
    if(friendPointers.has(id)){host.friends?.sendTouch({phase:'move',x,y,pointerId:id});return;}
    if(secondaryPointers.has(id)){
      if(app.hidden)return;
      const held=secondaryPointers.get(id),p=point(x,y);held.last=p;
      surfaceDispatch('pointermove',p,id,held.target);return;
    }
    if (!pointer || pointer.id !== id || app.hidden) return;
    app.advance(realNow());const p = point(x, y), old = pointer.last;
    pointer.dragged ||= Math.hypot(p.x - pointer.start.x, p.y - pointer.start.y) > 8;
    if (pointer.action && ['#music-volume', '#effects-volume'].includes(pointer.action.selector)) volume(pointer.action, p);
    else if (app.modal && (['directory', 'achievements', 'reward-preview', 'detail', 'auction', 'auction-result', 'market-bag-list',
      'toolshop','tool-inspect','friend-profile'].includes(app.modal) || app.modal.startsWith('materials')) &&
      pointer.start.y >= (app.modal === 'detail' ? 330 : app.modal.startsWith('auction') ? 0 : app.drawerTop)) {
      app.scroll = clamp(app.scroll + old.y - p.y, 0, app.scrollMax);
    } else if (app.modal === 'market-inspect' && pointer.start.y > 235 && pointer.start.y < 400) {
      app.inspectRotation = {x: clamp((pointer.start.y - p.y) / 5, -15, 15), y: clamp((p.x - pointer.start.x) / 5, -25, 25)};
    } else if (pointer.target) surfaceDispatch('pointermove', p, id, pointer.target);
    pointer.last = p;
  };
  app.up = (x, y, id = 1, cancel = false) => {
    if(friendPointers.has(id)){friendPointers.delete(id);host.friends?.sendTouch({phase:cancel?'cancel':'end',x,y,pointerId:id});return;}
    if(secondaryPointers.has(id)){
      const held=secondaryPointers.get(id);secondaryPointers.delete(id);
      surfaceDispatch(cancel?'pointercancel':'pointerup',point(x,y),id,held.target);return;
    }
    if (!pointer || pointer.id !== id) return;
    const held = pointer;pointer=secondaryPointers.values().next().value||null;
    if(pointer)secondaryPointers.delete(pointer.id);
    const p = point(x, y);
    if (held.target) surfaceDispatch(cancel ? 'pointercancel' : 'pointerup', p, id, held.target);
    if (held.home !== undefined) {
      home.up(p.x, p.y, cancel || held.dragged);
      if (!held.home && !cancel && !held.dragged && p.y >= 360 && p.y <= 510) void app.act('#primary');
      return;
    }
    app.inspectRotation = {x: 0, y: 0};
    if (cancel || app.hidden) return;
    if (!app.modal && app.view === 'market' && held.dragged) {
      const dx = p.x - held.start.x, dy = p.y - held.start.y;
      if (Math.abs(dx) > 65 && Math.abs(dy) < 40) void app.act(dx < 0 ? '#market-next' : '#market-prev');
      return;
    }
    if (held.dragged) return;
    const action = ui.hit(p.x, p.y);
    if (action && held.action?.selector === action.selector) void app.act(action.selector).then(render);
  };
  app.resize = (width, height, dpr = host.dpr) => {
    if (!(width > 0 && height > 0 && dpr > 0)) return;
    three.resize(width, height, dpr);sizeCanvas(stageCanvas);sizeCanvas(overlayCanvas);
    home.resize(390,844,stageCanvas.width / 390);
    if (app.modal==='leaderboard' && host.friends) {
      host.friends.show({x:50*width/390,y:190*height/844,width:290*width/390,height:370*height/844},dpr);
      void host.friends.readPermission();
    }
    render();
  };
  const pause = app.pause, resume = app.resume;
  app.pause = () => {
    friendPointers.clear();
    while(pointer)app.up(pointer.last.x * host.width / 390, pointer.last.y * host.height / 844, pointer.id, true);
    pause(realNow());home.pause(app.time);
    if (collection) collection.room.paused = true;
  };
  app.resume = () => {resume(realNow());home.resume(app.time);};
  app.tick = raw => {
    if (app.hidden) return;
    app.advance(Number.isFinite(raw) ? raw : realNow());
    app.repair.tick(app.time);
    audio.setBatch(app.selection.batchId);
    reveal.tick(app.time,{hidden:app.hidden,view:app.view,batchId:app.selection.batchId});
    if (app.view === 'home') homeArtifact?.tick(app.time);
    if (app.view === 'collection') collection?.tick(app.time);
    if (app.modal === 'detail') detail?.tick(app.time);
    audio.tick(app.time);render();
  };
  const inspect = app.inspect;
  app.inspect = () => {
    const disabled = app.busy || app.hidden || (!app.settings.reduced && app.transition?.kind === 'drawer' &&
      app.time < app.transition.start + app.transition.duration);
    const controls = !app.modal && app.view === 'home' ?
      Object.entries(homeManifest.controls).map(([id, r]) => ({selector: '#' + id, x: r.x, y: r.y, w: r.w, h: r.h,
        disabled})).concat([{selector: '#friend-scroll', ...FRIEND_BOOK, disabled}]) :
      ui.actions.map(a => ({selector: a.selector, x: a.x, y: a.y, w: a.w, h: a.h, disabled: !!a.disabled || disabled}));
    return {...inspect(), runtime: three.inspect(), reveal:reveal.inspect(), actions: ui.actions.map(a => ({...a})), controls,
      get repairPoints() {return app.repair.viewer.getRepairPoints();},
      artifactKinds: ledger.items.length, artifactVariants: ledger.items.reduce((n, i) => n + i.grades.length, 0),
      all14items40grades: ledger.items.length === 14 && ledger.items.reduce((n, i) => n + i.grades.length, 0) === 40};
  };
  app.tick(realNow());
  return app;
}
