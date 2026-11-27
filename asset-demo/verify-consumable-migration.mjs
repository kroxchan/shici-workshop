import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('./拾瓷工坊-原布局素材接入Demo.html',import.meta.url).href);
 await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
 const before=await page.evaluate(()=>{
  const store=window.MarketExperience.getStore();store.data.wallet=456;store.data.maxWallet=456;
  store.data.tools={version:1,owned:['watergun','scraper'],equipped:{clean:'watergun',fill:'glue',scrape:'scraper',polish:'cloth'},trial:null,trialUsed:true};
  store.persist();
  const repair=JSON.stringify(new window.RepairModel().snapshot());
  localStorage.setItem('shici-original-layout-repair-v2-starter',repair);
  return {stock:JSON.stringify(store.data.stock),purchases:JSON.stringify(store.data.purchases),repair};
 });
 await page.reload();await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
 const actual=await page.evaluate(()=>{
  const s=window.MarketExperience.getStore();
  return {wallet:s.data.wallet,recovered:s.recovered,tools:s.data.tools,stock:JSON.stringify(s.data.stock),purchases:JSON.stringify(s.data.purchases),repair:localStorage.getItem('shici-original-layout-repair-v2-starter')};
 });
 assert.equal(actual.wallet,456);assert.equal(actual.recovered,false);
 assert.equal(actual.stock,before.stock);assert.equal(actual.purchases,before.purchases);assert.equal(actual.repair,before.repair);
 assert.deepEqual(actual.tools.quantities,{watergun:2,gluepen:1,scraper:2,polishcloth:1});
 assert.equal(actual.tools.trialUsed,true);
 await page.reload();await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
 assert.deepEqual(await page.evaluate(()=>window.MarketExperience.getStore().data.tools.quantities),actual.tools.quantities);
 assert.deepEqual(errors,[]);
 await page.evaluate(()=>window.WorkshopUI.changeView('work'));await page.waitForFunction(()=>window.__gameState().phase==='ready');
 await page.locator('#repair-tools-open').click();
 await page.screenshot({path:'/tmp/shici-consumable-test-kit.png'});
 await writeFile('/tmp/shici-consumable-migration-result.json',JSON.stringify({legacyMigration:true,giftAddsOne:true,reloadNoDuplication:true,accountAndRepairPreserved:true,errors},null,2));
 console.log('PASS legacy account and one-time gift');
}finally{await browser.close();}
