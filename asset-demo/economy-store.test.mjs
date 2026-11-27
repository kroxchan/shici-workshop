import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import {attachAuction,auctionPlan} from './auction-state.mjs';
import {attachTools} from './tool-state.mjs';
import {MARKETS,VALUES,drawGrade} from './economy-config.mjs';
const {build}=createRequire(import.meta.url)('esbuild');
const bundle=await build({entryPoints:['asset-demo/market-assets.mjs'],bundle:true,write:false,format:'iife'});
const [dataSource,stateSource]=await Promise.all(['market-data.js','market-state.js'].map(f=>readFile('market-demo/'+f,'utf8')));
class Storage{
  map=new Map();get length(){return this.map.size;}key(i){return [...this.map.keys()][i];}
  getItem(k){return this.map.get(k)??null;}setItem(k,v){this.map.set(k,String(v));}
}
function setup(storage=new Storage(),random=()=>.8){
  const math=Object.create(Math);math.random=random;
  const ctx=vm.createContext({window:{},localStorage:storage,Math:math});
  vm.runInContext(dataSource,ctx);vm.runInContext(bundle.outputFiles[0].text,ctx);vm.runInContext(stateSource,ctx);
  const store=new ctx.window.MarketStore();
  attachAuction(store,{storage,data:ctx.window.MarketData,assets:ctx.window.MarketAssets,random:()=>.5});
  return {store,storage,ctx};
}
test('cash relief is explicit, remaining ticket aware and idempotent',()=>{
  const {store,storage}=setup();store.data.wallet=20;store.persist();
  assert.equal(store.marketFundsOffer().amount,40);assert.equal(store.data.wallet,20);
  assert.equal(store.ensureMarketFunds().amount,40);assert.equal(store.data.wallet,60);
  assert.equal(store.ensureMarketFunds().amount,0);
  assert.equal(store.enter('M1').ok,true);
  store.data.wallet=20;
  assert.equal(store.ensureMarketFunds().amount,35);assert.equal(store.data.wallet,55);
  assert.equal(setup(storage).store.data.wallet,55);
});
test('bags route to repair and unsold pieces route to auction even with bags',()=>{
  const {store}=setup();store.enter('M1');const p=store.buy('M1-0-0').purchase;store.data.wallet=0;
  assert.equal(store.marketFundsOffer().kind,'repair');assert.equal(store.ensureMarketFunds().amount,0);
  store.recordRepair(p);assert.equal(store.marketFundsOffer().kind,'sale');assert.equal(store.ensureMarketFunds().amount,0);
  store.auction(p.batchId,999999,0);
  const profile=store.prepareAuction(p.batchId).profile,before=store.data.wallet;
  const result=store.auctionAssistance(p.batchId,1);
  assert.equal(result.ok,true);assert.equal(result.fee,0);assert.equal(result.sold,true);
  assert.equal(result.reserve,profile.suggestedReserve);assert.equal(store.data.wallet,before+result.price);
  assert.equal(store.auctionAssistance(p.batchId,1).alreadySold,true);
});
test('failed assistance saves retain money, inventory and attempt count',()=>{
  const {store}=setup();store.recordRepair({batchId:'aid',itemId:'B003',grade:5,condition:94});
  store.auction('aid',999999,0);store.data.wallet=0;
  const before=JSON.stringify(store.data);store.persist=()=>false;
  assert.equal(store.auctionAssistance('aid',1).ok,false);assert.equal(JSON.stringify(store.data),before);
});
test('old receipts, session and locked auction values survive economic migration',()=>{
  const {store,storage}=setup();store.data.wallet=2000;store.data.maxWallet=2000;store.enter('M3');
  const p=store.buy('M3-0-0').purchase;
  delete p.economyVersion;p.purchaseCost=500;
  store.recordRepair(p);const record=store.getRepair(p.batchId),value=[40,140,480,1600,5200][p.grade-1];
  record.auctionProfile={version:1,itemId:p.itemId,grade:p.grade,appraisal:value,step:Math.round(value*.05),suggestedReserve:Math.round(value*.8),budgets:[value,value,value]};
  store.persist();
  const next=setup(storage).store;
  assert.equal(next.recovered,false);assert.equal(next.data.purchases[0].purchaseCost,500);
  assert.equal(next.prepareAuction(p.batchId).profile.version,1);
  assert.equal(next.auction(p.batchId,record.auctionProfile.suggestedReserve,0).sold,true);
});
test('two visits guarantee all tools and reload preserves visit supply',()=>{
  const {store,storage}=setup();attachTools(store,{random:()=>.8});
  store.enter('M1');
  const first=store.data.stock.M1.flat().filter(l=>l.kind==='tool');
  assert.equal(first.length,2);
  assert.equal(setup(storage).store.recovered,false);
  store.leave();store.enter('M1');
  const second=store.data.stock.M1.flat().filter(l=>l.kind==='tool');
  assert.equal(new Set([...first,...second].map(l=>l.toolId)).size,4);
});
test('mixed pools have exact grade probabilities without category renormalization',()=>{
  for(const m of MARKETS){
    const counts=Array(5).fill(0);
    for(let i=0;i<10000;i++)counts[drawGrade(m.odds,()=>(i+.5)/10000)-1]++;
    assert.deepEqual(counts,m.odds.map(p=>p*100));
    const ev=m.odds.reduce((sum,p,i)=>sum+p/100*VALUES[i],0),roi=ev/(m.entry+m.price)-1;
    assert(roi>.1&&roi<.2);
    for(const r of [NaN,Infinity,-1,1])assert.throws(()=>drawGrade(m.odds,()=>r));
  }
});
test('paid no-progress streak protects item selection within grade; gifts do not count',()=>{
  const {store}=setup();
  for(const id of ['C001','C002','C003','C006'])store.recordRepair({batchId:'known-'+id,itemId:id,grade:1});
  store.data.discoveryMisses=3;store.enter('M1');
  const p=store.buy('M1-0-0').purchase;
  assert.equal(p.grade,2);
  assert(!store.data.repairs.some(r=>r.itemId===p.itemId&&r.grade>=p.grade));
  store.data.discoveryMisses=2;
  store.recordRepair({batchId:'gift',itemId:'C001',grade:1});
  assert.equal(store.data.discoveryMisses,2);
});
test('saved completed profiles stay fixed across replay, reload and high reserves',()=>{
  const {store,storage}=setup();store.recordRepair({batchId:'fixed',itemId:'B003',grade:5,condition:94});
  const p=store.prepareAuction('fixed').profile;
  store.auction('fixed',999999,0);store.persist();
  const next=setup(storage).store;
  assert.deepEqual(next.prepareAuction('fixed').profile,p);
  assert.equal(auctionPlan(5,p.suggestedReserve,p).price,5760);
  assert.equal(next.auction('fixed',p.suggestedReserve,0).ok,false);
});
test('valid legacy market below suggested reserve uses fixed recovery purchase',()=>{
  const {store,storage}=setup();
  const profile={version:1,itemId:'B003',grade:5,appraisal:5200,step:260,suggestedReserve:4160,budgets:[3640,3640,3640]};
  store.recordRepair({batchId:'legacy-aid',itemId:'B003',grade:5,auctionProfile:profile});
  store.auction('legacy-aid',999999,0);store.data.wallet=0;
  const result=store.auctionAssistance('legacy-aid',1);
  assert.equal(result.sold,true);assert.equal(result.price,4160);assert.equal(result.fee,0);
  const next=setup(storage).store;
  assert.equal(next.auctionAssistance('legacy-aid',1).alreadySold,true);
  assert.equal(next.data.wallet,4160);
});
test('cash recovery save failure cannot change wallet or paid session',()=>{
  const {store}=setup();store.data.wallet=20;const before=JSON.stringify(store.data);
  store.persist=()=>false;assert.equal(store.ensureMarketFunds().ok,false);
  assert.equal(JSON.stringify(store.data),before);
});
