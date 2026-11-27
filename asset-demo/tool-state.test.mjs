import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attachTools,TOOL_DEFINITIONS} from './tool-state.mjs';
const make=(wallet=300,sold=true)=> {
  const store={data:{wallet,repairs:sold?[{sold:true}]:[],session:{marketId:'M1',stallIndex:0},stock:{M1:Array.from({length:4},(_,s)=>Array.from({length:3},(_,i)=>({id:`M1-${s}-${i}`,deliveryId:'visit',marketId:'M1',stallId:s}))) }},persist(){return true;}};
  attachTools(store,{random:()=>0});
  store.populateToolOffers(store.data,{id:'M1'});
  return store;
};
test('only encountered offers can be bought, reserve and one-time payment',()=>{
  const locked=make(300,false);
  assert.equal(locked.tools.buy('watergun').ok,false);
  const poor=make(149);assert.equal(poor.tools.buy('M1-0-0','visit').ok,false);
  assert.equal(poor.data.wallet,149);
  const s=make(150);assert.equal(s.tools.buy('M1-0-0','visit').ok,true);
  assert.equal(s.data.wallet,60);
  assert.equal(s.tools.buy('M1-0-0','visit').ok,false);assert.equal(s.data.wallet,60);
  assert.equal(s.tools.equip('clean','watergun').ok,true);
  assert.equal(s.tools.effect('clean','batch',0).strength,1.35);
  assert.equal(s.tools.effect('polish','batch',0).radius,1);
});
test('failed save preserves both coins and ownership',()=>{
  const s=make();s.persist=()=>false;
  assert.equal(s.tools.buy('M1-0-0','visit').ok,false);
  assert.equal(s.data.wallet,300);assert.deepEqual(s.data.tools.owned,[]);
});
test('trial binds to one piece across reload, does not cost coins',()=>{
  const s=make(120,false);
  assert.equal(s.tools.trial('b',2).ok,true);
  assert.equal(s.tools.effect('clean','b',2).id,'watergun');
  attachTools(s);
  assert.equal(s.tools.effect('clean','b',3).id,'brush');
  s.tools.finishTrial('b',2);
  assert.equal(s.tools.effect('clean','b',2).id,'brush');
  assert.equal(s.tools.trial('c',0).ok,false);
  assert.equal(s.data.wallet,120);
});
test('random offers can restock consumables without revealing a separate catalog',()=>{
  const s=make(1000);
  assert.equal(s.data.stock.M1.flat().filter(l=>l.kind==='tool').length,1);
  assert.equal(s.tools.stock,undefined);
  s.tools.buy('M1-0-0','visit');
  s.populateToolOffers(s.data,{id:'M1'});
  assert.equal(s.data.stock.M1[0][0].toolId,'watergun');
  assert.equal(s.tools.buy('M1-0-0','stale').ok,false);
  s.data.session.stallIndex=1;
  assert.equal(s.tools.buy('M1-0-0','visit').ok,false);
  assert.equal(TOOL_DEFINITIONS.polishcloth.price,180);
  assert.equal(s.tools.equip('polish','watergun').ok,false);
});

test('consumables stack and first use binds one copy to one artifact stage',()=>{
  const s=make(1000);
  s.tools.buy('M1-0-0','visit');
  s.populateToolOffers(s.data,{id:'M1'});
  s.tools.buy('M1-0-0','visit');
  assert.equal(s.data.tools.quantities.watergun,2);
  assert.equal(s.tools.beginUse('watergun','a','clean').ok,true);
  assert.equal(s.data.tools.quantities.watergun,1);
  assert.equal(s.tools.beginUse('watergun','a','clean').ok,true);
  assert.equal(s.data.tools.quantities.watergun,1);
  attachTools(s);
  assert.equal(s.tools.effect('clean','a',0).id,'watergun');
  assert.equal(s.tools.effect('clean','a',7).id,'watergun');
  assert.equal(s.tools.finishUse('a','clean').ok,true);
  assert.equal(s.tools.finishUse('a','clean').ok,true);
  assert.equal(s.data.tools.quantities.watergun,1);
  assert.equal(s.tools.beginUse('watergun','b','clean').ok,true);
  assert.equal(s.data.tools.quantities.watergun,0);
  assert.equal(s.tools.effect('clean','b',2).id,'watergun');
  assert.equal(s.tools.effect('clean','c',0).id,'brush');
  assert.equal(s.tools.finishUse('b','clean').ok,true);
  assert.equal(s.tools.effect('clean','c',0).id,'brush');
  assert.equal(s.tools.beginUse('watergun','c','clean').ok,false);
});

test('one-time test kit grants all four and reload does not duplicate it',()=>{
  const s=make(1000);s.tools.buy('M1-0-0','visit');
  assert.equal(s.tools.grantTestKit().ok,true);
  assert.deepEqual(s.data.tools.quantities,{watergun:2,gluepen:1,scraper:1,polishcloth:1});
  const wallet=s.data.wallet;
  attachTools(s);s.tools.grantTestKit();
  assert.deepEqual(s.data.tools.quantities,{watergun:2,gluepen:1,scraper:1,polishcloth:1});
  assert.equal(s.data.wallet,wallet);
});

test('legacy permanent tools migrate to one copy without changing account data',()=>{
  const s={data:{wallet:456,purchases:[{batchId:'keep'}],tools:{version:1,owned:['watergun','scraper'],
    equipped:{clean:'watergun',fill:'glue',scrape:'scraper',polish:'cloth'},trial:null,trialUsed:true}},persist:()=>true};
  attachTools(s);
  assert.deepEqual(s.data.tools.quantities,{watergun:1,gluepen:0,scraper:1,polishcloth:0});
  assert.equal(s.data.wallet,456);assert.equal(s.data.purchases[0].batchId,'keep');
  assert.equal(s.data.tools.trialUsed,true);
});

test('failed saves and malformed use cannot spend copies or grant a free effect',()=>{
  const s=make(1000);s.tools.buy('M1-0-0','visit');
  for(const args of [['watergun','a','polish'],['bogus','a','clean'],['watergun','','clean']])
    assert.equal(s.tools.beginUse(...args).ok,false);
  assert.equal(s.data.tools.quantities.watergun,1);
  s.persist=()=>false;
  assert.equal(s.tools.beginUse('watergun','a','clean').ok,false);
  assert.equal(s.data.tools.quantities.watergun,1);
  assert.equal(s.tools.grantTestKit().ok,false);
  assert.equal(s.data.tools.quantities.gluepen,0);
});
test('a visit can contain no tool and each available tool can be encountered',()=>{
  for(let i=0;i<4;i++){
    const s=make(1000);let calls=0;
    attachTools(s,{random:()=>[0,(i+.1)/4,.9][calls++]});
    s.populateToolOffers(s.data,{id:'M1'});
    assert.equal(s.data.stock.M1[3][1].toolId,Object.keys(TOOL_DEFINITIONS)[i]);
  }
  const s=make();s.data.stock.M1[0][0]={id:'M1-0-0'};
  attachTools(s,{random:()=>.9});s.populateToolOffers(s.data,{id:'M1'});
  assert(!s.data.stock.M1.flat().some(l=>l.kind==='tool'));
});
test('malformed tool state cannot grant ownership',()=>{
  const s={data:{wallet:300,repairs:[],tools:{version:1,owned:['bogus'],equipped:{},trial:null}},persist:()=>true};
  attachTools(s);assert.deepEqual(s.data.tools.owned,[]);
  assert.equal(s.tools.buy('toString').ok,false);
  assert.equal(s.data.wallet,300);
});
test('consumed reservation survives failed completion save and switching to base tools',()=>{
  const s=make();s.tools.grantTestKit();
  assert.equal(s.tools.beginUse('watergun','active','clean').ok,true);
  s.tools.equip('clean','brush');
  assert.equal(s.tools.effect('clean','active',0).id,'brush');
  s.tools.equip('clean','watergun');
  assert.equal(s.tools.effect('clean','active',1).reserved,true);
  assert.equal(s.tools.effect('clean','another',0).id,'brush');
  s.persist=()=>false;
  assert.equal(s.tools.finishUse('active','clean').ok,false);
  assert.equal(s.tools.effect('clean','active',1).id,'watergun');
  s.persist=()=>true;s.tools.finishUse('active','clean');
  assert.equal(s.tools.effect('clean','active',1).id,'brush');
  assert.equal(s.tools.beginUse('watergun','active','clean').ok,false);
  assert.equal(s.data.tools.quantities.watergun,0);
});
test('quantity boundaries reject invalid state and prevent overflow',()=>{
  for(const quantity of [-1,.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]){
    const s=make();s.data.tools.quantities.watergun=quantity;attachTools(s);
    assert.equal(s.data.tools.quantities.watergun,0);
    assert.equal(s.tools.effect('clean','a',0).id,'brush');
  }
  const s=make(1000);s.data.tools.quantities.watergun=Number.MAX_SAFE_INTEGER;
  assert.equal(s.tools.buy('M1-0-0','visit').ok,false);
  assert.equal(s.tools.grantTestKit().ok,false);
  assert.equal(s.data.wallet,1000);
});
test('stages without a tool do not require a reservation',()=>{
  const s=make();s.tools.grantTestKit();
  for(const step of ['collect','assemble','finished']){
    assert.equal(s.tools.effect(step,'artifact',0).reserved,false);
    assert.equal(s.tools.effect(step,'artifact',0).usage,'basic');
  }
});
test('broken reservations recover safely and ownership is derived from inventory',()=>{
  const s=make();s.tools.grantTestKit();delete s.data.tools.owned;attachTools(s);
  assert.equal(s.tools.equip('clean','watergun').ok,true);
  s.data.tools.uses=[null];attachTools(s);
  assert.deepEqual(s.data.tools.owned,[]);
  assert.equal(s.data.wallet,300);
});
