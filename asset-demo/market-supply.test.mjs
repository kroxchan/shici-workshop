import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import {attachAuction} from './auction-state.mjs';
import {attachTools} from './tool-state.mjs';
const require=createRequire(import.meta.url),{build}=require('esbuild');
const bundle=await build({entryPoints:['asset-demo/market-assets.mjs'],bundle:true,write:false,format:'iife'});
const sources=await Promise.all(['market-data.js','market-state.js'].map(f=>readFile('market-demo/'+f,'utf8')));
class Storage{
  map=new Map();get length(){return this.map.size;}key(i){return [...this.map.keys()][i];}
  getItem(k){return this.map.get(k)||null;}setItem(k,v){this.map.set(k,String(v));}
}
function setup(storage=new Storage(),draw=.8){
  const math=Object.create(Math);math.random=()=>draw;
  const ctx=vm.createContext({window:{},localStorage:storage,Math:math});
  vm.runInContext(sources[0],ctx);vm.runInContext(bundle.outputFiles[0].text,ctx);vm.runInContext(sources[1],ctx);
  const store=new ctx.window.MarketStore();
  attachAuction(store,{storage,data:ctx.window.MarketData,assets:ctx.window.MarketAssets,random:()=>.35});
  return {store,ctx,storage};
}
test('legal grade-two slots cover all eight kinds without changing three-slot stalls',()=>{
  const {store}=setup();const lots=store.data.stock.M1.flat();
  assert.equal(lots.length,12);assert.equal(new Set(lots.map(l=>l.itemId)).size,8);
  assert(lots.every(l=>l.grade===2&&l.price===55));
  assert(!lots.some(l=>['C004','J001','J002','B001','B002','B003'].includes(l.itemId)));
});
test('grade-one draws keep grade weights and defer rare shapes to later deliveries',()=>{
  const {store}=setup(undefined,.1);
  const lots=store.data.stock.M1.flat().filter(l=>l.category==='CERAMIC');
  assert(lots.every(l=>l.grade===1));
  assert.deepEqual([...new Set(lots.map(l=>l.itemId))].sort(),['C001','C002','C003','C006']);
});
test('inventory revision keeps purchased package, paid session, repair and extension data',()=>{
  const {store,storage}=setup();store.enter('M1');const p=store.buy('M1-0-0').purchase;
  store.recordRepair(p);store.data.stockRevision=3;
  store.data.tools={marker:'kept'};store.persist();
  const old=JSON.parse(JSON.stringify(store.data));
  const next=setup(storage).store;
  assert.equal(next.recovered,false);assert.equal(next.data.wallet,old.wallet);
  assert.equal(next.data.purchases[0].batchId,p.batchId);assert.equal(next.data.repairs[0].batchId,p.batchId);
  assert.deepEqual(JSON.parse(JSON.stringify(next.data.session)),old.session);
  assert.equal(next.data.tools.marker,'kept');
  assert.equal(next.data.stock.M1[0][0].itemId,p.itemId);
  assert.deepEqual(JSON.parse(JSON.stringify(next.data.stock.M1)),old.stock.M1);
});
test('sale keeps shelf unchanged until next normal visit and pays once',()=>{
  const {store}=setup();store.enter('M1');const p=store.buy('M1-0-0').purchase;
  store.recordRepair(p);const before=JSON.parse(JSON.stringify(store.data.stock));
  const sale=store.auction(p.batchId,1,0);assert(sale.ok&&sale.sold);
  const wallet=store.data.wallet;assert.equal(store.data.stock.M1[0][0].itemId,p.itemId);
  for(const market of Object.keys(before))for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    assert.deepEqual(JSON.parse(JSON.stringify(store.data.stock[market][i][j])),before[market][i][j]);
  }
  assert.equal(store.auction(p.batchId,1,0).alreadySold,true);assert.equal(store.data.wallet,wallet);
});
test('new ceramics do not replace the five blue-and-white set members',()=>{
  const {store}=setup();
  for(const id of ['C001','C002','C003','C006','C007'])store.recordRepair({itemId:id,grade:2,batchId:'set-'+id});
  assert.equal(store.claimAwards(['SET001']).count,0);
  for(const id of ['C004','C005'])store.recordRepair({itemId:id,grade:2,batchId:'set-'+id});
  assert.equal(store.claimAwards(['SET001']).count,1);
  assert.equal(store.claimAwards(['SET001']).count,0);
});
test('market funds reset retains consumable quantities, active use and gift marker',()=>{
  const {store}=setup();attachTools(store);store.tools.grantTestKit();
  store.tools.beginUse('watergun','continue','clean');
  const before=structuredClone(store.data.tools);
  store.reset(120);assert.deepEqual(store.data.tools,before);
});
test('entry save failure rolls back wallet, ticket and ledger',()=>{
  const {store}=setup();store.persist=()=>false;
  const before=JSON.parse(JSON.stringify(store.data));
  assert.equal(store.enter('M1').ok,false);
  assert.deepEqual(JSON.parse(JSON.stringify(store.data)),before);
});
test('new visits refresh stock, preserve bags, and selling old bags leaves new delivery untouched',()=>{
  const {store,storage}=setup();store.enter('M1');
  const p=store.buy('M1-0-0').purchase;store.recordRepair(p);
  const first=JSON.stringify(store.data.stock.M1);
  store.leave();store.enter('M1');
  assert.notEqual(JSON.stringify(store.data.stock.M1),first);
  const delivery=JSON.stringify(store.data.stock.M1);
  const reloaded=setup(storage).store;
  assert.equal(reloaded.recovered,false);
  assert.equal(reloaded.data.purchases[0].batchId,p.batchId);
  assert.equal(JSON.stringify(reloaded.data.stock.M1),delivery);
  assert.equal(reloaded.enter('M1').ok,false);
  assert.equal(JSON.stringify(reloaded.data.stock.M1),delivery);
  assert.equal(reloaded.auction(p.batchId,1,0).sold,true);
  assert.equal(JSON.stringify(reloaded.data.stock.M1),delivery);
});
test('encountered tool receipt persists, saves atomically and does not become a fragment bag',()=>{
  const {store,storage}=setup();attachTools(store,{random:()=>0});
  store.data.wallet=300;store.data.maxWallet=300;store.enter('M1');
  const lot=store.data.stock.M1[0][0];assert.equal(lot.kind,'tool');
  const before=JSON.stringify(store.data),persist=store.persist;
  store.persist=()=>false;assert.equal(store.tools.buy(lot.id,lot.deliveryId).ok,false);
  assert.equal(JSON.stringify(store.data),before);store.persist=persist;
  assert.equal(store.tools.buy(lot.id,lot.deliveryId).ok,true);
  assert.equal(store.data.purchases.length,0);
  const next=setup(storage).store;assert.equal(next.recovered,false);attachTools(next,{random:()=>0});
  assert.equal(next.data.tools.equipped.clean,'watergun');
  assert.equal(next.tools.buy(lot.id,lot.deliveryId).ok,false);
  next.leave();next.enter('M1');assert.equal(next.data.stock.M1[0][0].toolId,'scraper');
  assert(next.data.stock.M1.flat().some(l=>!l.sold&&l.toolId==='polishcloth'));
  assert.equal(next.data.tools.quantities.watergun,1);
});
test('inspection gifts cover every legal version for free and preserve existing state',()=>{
  const {store,ctx,storage}=setup();attachTools(store);store.tools.grantTestKit();
  store.enter('M1');const id=store.data.stock.M1[0].find(l=>l.kind!=='tool').id;
  const p=store.buy(id).purchase;store.recordRepair(p);
  const before=JSON.parse(JSON.stringify(store.data));
  const result=ctx.window.MarketAssets.grantInspection(store);
  assert.equal(result.count,40);assert.equal(result.ok,true);
  const gifts=store.data.purchases.filter(p=>p.inspectionGift);
  assert.equal(new Set(gifts.map(p=>p.itemId)).size,14);
  assert.deepEqual([1,2,3,4,5].map(g=>gifts.filter(p=>p.grade===g).length),[4,12,13,9,2]);
  assert(gifts.every(p=>p.purchaseCost===0&&p.entryCost===0&&ctx.window.MarketAssets.validInspectionGift(p)));
  for(const k of ['wallet','maxWallet','stock','session','ledger','repairs','tools'])
    assert.deepEqual(JSON.parse(JSON.stringify(store.data[k])),before[k]);
  assert.deepEqual(JSON.parse(JSON.stringify(store.data.purchases[0])),before.purchases[0]);
  const next=setup(storage);assert.equal(next.store.recovered,false);
  assert.equal(next.ctx.window.MarketAssets.grantInspection(next.store).count,0);
  assert.equal(next.store.data.purchases.length,41);
});
test('used inspection bags are not refilled and do not modify market stock',()=>{
  const {store,ctx,storage}=setup();ctx.window.MarketAssets.grantInspection(store);
  const stock=JSON.stringify(store.data.stock),batch=store.data.purchases[0].batchId;
  assert.equal(store.recordRepair(store.data.purchases[0]).ok,true);
  assert.equal(store.auction(batch,1,0).sold,true);assert.equal(JSON.stringify(store.data.stock),stock);
  const next=setup(storage);assert.equal(next.store.recovered,false);
  assert.equal(next.ctx.window.MarketAssets.grantInspection(next.store).count,0);
  assert.equal(next.store.data.purchases.length,39);
});
test('inspection grant rolls back on save failure',()=>{
  const {store,ctx}=setup(),before=JSON.stringify(store.data);
  store.persist=()=>false;
  assert.equal(ctx.window.MarketAssets.grantInspection(store).ok,false);
  assert.equal(JSON.stringify(store.data),before);
});
test('forged free receipts and malformed inspection fields fail validation',()=>{
  for(const change of [{grade:NaN},{fragmentCount:Infinity},{purchaseCost:1},{itemId:'C001',grade:5},{inspectionGift:false},{inspectionName:'伪造'}]){
    const {store,ctx,storage}=setup();ctx.window.MarketAssets.grantInspection(store);
    Object.assign(store.data.purchases[0],change);store.persist();
    assert.equal(setup(storage).store.recovered,true);
  }
  const {store,storage}=setup();store.enter('M1');store.buy('M1-0-0');store.data.purchases[0].purchaseCost=0;store.persist();
  assert.equal(setup(storage).store.recovered,true);
});
test('repair history continues beyond 200 unsold pieces and survives reload',()=>{
  const {store,storage}=setup();
  for(let i=1;i<=201;i++){
    const result=store.recordRepair({itemId:'C001',grade:1,batchId:'capacity-unsold-'+i});
    assert.equal(result.ok,true,`repair ${i}: ${result.message}`);
  }
  const before=JSON.parse(JSON.stringify(store.data));
  assert.equal(before.repairs.length,201);
  const next=setup(storage).store;
  assert.equal(next.recovered,false);
  assert.deepEqual(JSON.parse(JSON.stringify(next.data.repairs)),before.repairs);
  assert.equal(next.collectionSnapshot().records.length,201);
  assert.equal(next.recordRepair({itemId:'C001',grade:1,batchId:'capacity-unsold-201'}).ok,true);
  assert.equal(next.data.repairs.length,201);
});
test('selling and registering over 200 pieces retains history and claimed achievements',()=>{
  const {store,storage}=setup();
  for(let i=1;i<=200;i++)assert.equal(store.recordRepair({itemId:'C001',grade:1,batchId:'capacity-sold-'+i}).ok,true);
  assert.equal(store.claimAwards(['ACH001','ACH002']).count,2);
  assert.equal(store.auction('capacity-sold-1',1,0).sold,true);
  assert.equal(store.recordRepair({itemId:'B003',grade:5,batchId:'capacity-sold-201'}).ok,true);
  for(let i=202;i<=250;i++){
    const batchId='capacity-sold-'+i;
    assert.equal(store.recordRepair({itemId:'C001',grade:1,batchId}).ok,true);
    assert.equal(store.auction(batchId,1,0).sold,true);
  }
  const before=JSON.parse(JSON.stringify(store.data));
  const next=setup(storage).store;
  assert.equal(next.data.repairs.length,250);
  assert.deepEqual(JSON.parse(JSON.stringify(next.data.repairs)),before.repairs);
  assert.deepEqual(JSON.parse(JSON.stringify(next.data.auctionClaimed)),before.auctionClaimed);
  assert.equal(next.claimAwards(['ACH001','ACH002']).count,0);
  assert.equal(next.claimAwards(['ACH009']).count,1);
  const wallet=next.data.wallet;
  assert.equal(next.auction('capacity-sold-1',1,0).alreadySold,true);
  assert.equal(next.data.wallet,wallet);
  const beforeFailure=JSON.stringify(next.data);next.persist=()=>false;
  assert.equal(next.recordRepair({itemId:'C001',grade:1,batchId:'capacity-failed'}).ok,false);
  assert.equal(JSON.stringify(next.data),beforeFailure);
});
test('collection accepts more than 200 records without resetting saved theme or achievements',async()=>{
  const compiled=await build({entryPoints:['collection-demo/src/state.mjs'],bundle:true,write:false,format:'iife',globalName:'CollectionState'});
  const storage=new Storage(),saved={version:1,coins:345,claimed:['ACH001','ACH002'],theme:'legacy',
    records:Array.from({length:250},(_,i)=>({id:'history-'+i,itemId:'C001',grade:1,sold:i<200,price:i<200?35:0,date:'今日'}))};
  storage.setItem('shici-collection-room-demo-v1',JSON.stringify(saved));
  const ctx=vm.createContext({window:{},localStorage:storage,structuredClone});
  vm.runInContext(compiled.outputFiles[0].text,ctx);
  assert.equal(ctx.CollectionState.validState(saved),true);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.CollectionState.state)),saved);
  assert.equal(ctx.CollectionState.totalRepairs(),250);
  const invalid=structuredClone(saved);invalid.records[1].id=invalid.records[0].id;
  assert.equal(ctx.CollectionState.validState(invalid),false);
});
