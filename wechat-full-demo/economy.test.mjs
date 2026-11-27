import test from 'node:test';
import assert from 'node:assert/strict';
import {createLedger,VALUES} from './src/ledger.mjs';
import {createSceneController} from './src/app.mjs';
import {createAuctionProfile as h5Profile,auctionPlan as h5Plan} from '../asset-demo/auction-state.mjs';
import catalog from './src/reference/catalog.mjs';
const create=(storage=new Map())=>createLedger({storage,random:()=>.5,now:()=>1700000000000});
async function fixture(){
  const storage=new Map(),ledger=create(storage);
  const app=await createSceneController({ledger,storage,host:{},now:()=>1000,
    audio:{unlock(){},stopRub(){},pause(){},resume(){},change(){},play(){},discovery(){}},
    makeRepair:async selection=>({model:{step:'collect',count:6,active:0,progress:0,collected:[],snapshot(){return {step:this.step};}},
      viewer:{setPaused(){},setState(){},getInfo(){return selection;}},setHome(){},dispose(){}})});
  return {ledger,storage,app};
}
test('native values and saved condition match H5 economic rules',()=>{
  assert.deepEqual([...VALUES],[30,100,330,1100,3600]);
  const storage=new Map(),l=create(storage);
  assert(l.recordRepair({batchId:'sale',itemId:'B003',grade:5,condition:94}).ok);
  assert.equal(l.prepareAuction('sale').profile.appraisal,5760);
  const r=l.auction('sale',l.prepareAuction('sale').profile.suggestedReserve,0);
  assert.equal(r.price,5760);
  assert.equal(create(storage).getRepair('sale').price,5760);
});
test('native market opening does not silently grant cash; button does',async()=>{
  const {ledger,app}=await fixture();ledger.data.wallet=20;
  await app.act('#market');app.advance(3000);assert.equal(ledger.data.wallet,20);
  assert.equal(app.textFor('market-select',{selector:'#market-map-go>strong',text:''}),'领取补助');
  await app.act('#market-map-go');assert.equal(ledger.data.wallet,60);
  assert.equal(ledger.data.reliefLedger.length,1);
});
test('native failed auction exposes aid action, settles once at saved reserve',async()=>{
  const {ledger,app}=await fixture();
  ledger.recordRepair({batchId:'aid',itemId:'B003',grade:5,condition:94});
  ledger.auction('aid',999999,0);ledger.data.wallet=0;
  await app.openAuction('aid');
  assert.equal(app.textFor('auction',{selector:'#auction-submit',text:''}),'领取补助');
  const saved=ledger.prepareAuction('aid').profile;
  app.advance(3000);app.reserve='999999';await app.act('#auction-submit');
  assert.equal(ledger.getRepair('aid').sold,true);
  assert.equal(ledger.getRepair('aid').auction.reserve,saved.suggestedReserve);
  const wallet=ledger.data.wallet;ledger.auctionAssistance('aid',1);
  assert.equal(ledger.data.wallet,wallet);
});
test('native supply survives reload and covers all tools in two visits',()=>{
  const storage=new Map(),l=create(storage);l.data.wallet=l.data.maxWallet=500;
  l.enter('M1');const first=l.data.stock.M1.flat().filter(l=>l.kind==='tool');
  assert.equal(first.length,2);
  l.leave();l.enter('M1');const second=l.data.stock.M1.flat().filter(l=>l.kind==='tool');
  assert.equal(new Set([...first,...second].map(l=>l.toolId)).size,4);
  const next=create(storage);assert.equal(next.recovered,false);
  assert.deepEqual(next.data.stock,l.data.stock);
});
test('all forty versions have identical condition proceeds in H5 and WeChat',()=>{
  const l=create();let count=0;
  for(const item of catalog.items)for(const grade of item.grades){
    for(const condition of [78,82,86,90,94]){
      const batchId=`sync-${item.id}-${grade}-${condition}`;
      assert(l.recordRepair({batchId,itemId:item.id,grade,condition}).ok);
      const native=l.prepareAuction(batchId).profile,h5=h5Profile(item.id,grade,()=>.5,condition);
      assert.deepEqual(native,h5);
      assert.equal(l.auction(batchId,native.suggestedReserve,0).price,h5Plan(grade,h5.suggestedReserve,h5).price);
    }
    count++;
  }
  assert.equal(count,40);
});
test('native assistance and tool saving roll back before-write, after-write and false failures',()=>{
  for(const operation of ['aid','tool'])for(const mode of ['before','after','false']){
    const map=new Map();let failure=null;
    const disk={get length(){return map.size;},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,
      setItem(k,v){if(failure==='before')throw Error('disk full');map.set(k,v);
        if(failure==='after'){failure=null;throw Error('write failure');}return failure==='false'?false:undefined;},
      removeItem:k=>map.delete(k)};
    const l=create(disk);
    if(operation==='aid'){l.recordRepair({batchId:'aid',itemId:'B003',grade:5});l.auction('aid',999999,0);l.data.wallet=0;l.persist();}
    else{l.data.wallet=l.data.maxWallet=500;l.enter('M1');}
    const before=JSON.stringify(l.data),saved=JSON.stringify([...map]);
    failure=mode;
    const result=operation==='aid'?l.auctionAssistance('aid',1):l.tools.buy('M1-0-0',l.data.stock.M1[0][0].deliveryId);
    assert.equal(result.ok,false);assert.equal(JSON.stringify(l.data),before);assert.equal(JSON.stringify([...map]),saved);
  }
});
