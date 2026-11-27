import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),{chromium}=require('playwright-core');
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
  await page.goto('http://127.0.0.1:9879/asset-demo/拾瓷工坊-原布局素材接入Demo.html');
  await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
  await page.locator('#market').tap();
  await page.waitForFunction(()=>window.__gameState().view==='market'&&window.__gameState().phase==='ready');
  await page.locator('#market-map-go').tap();await page.locator('#market-pay').tap();
  await page.waitForFunction(()=>document.querySelector('[data-market-batch]')&&window.__gameState().phase==='ready');
  await page.locator('[data-market-batch]').first().tap();await page.locator('#market-buy').tap();
  const purchase=await page.evaluate(()=>window.MarketExperience.getStore().data.purchase);
  await page.locator('#market-take-home').tap();
  await page.waitForFunction(()=>window.__gameState().view==='home'&&window.__gameState().phase==='ready');
  let state=await page.evaluate(()=>window.__gameState());
  assert.equal(state.batchId,'starter');
  await page.locator('#primary').tap();await page.waitForSelector('[data-material="1"]');
  assert.equal(await page.locator('#panel-title').textContent(),'材料夹');
  await page.locator('[data-material="1"]').tap();
  await page.waitForFunction(()=>window.__gameState().view==='work'&&window.__gameState().phase==='ready'&&!window.WorkshopUI.state.busy);
  state=await page.evaluate(()=>window.__gameState());
  assert.equal(state.itemId,purchase.itemId);assert.equal(state.grade,purchase.grade);assert.equal(state.batchId,purchase.batchId);
  await page.reload();await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
  state=await page.evaluate(()=>window.__gameState());
  assert.equal(state.batchId,purchase.batchId);
  assert.equal(await page.evaluate(()=>window.MarketExperience.getStore().recovered),false);
  await page.locator('#cabinet').tap();await page.waitForFunction(()=>window.WorkshopCollection.getInfo().opened);
  const frame=page.frames().find(f=>f!==page.mainFrame());await frame.waitForSelector('#grades');
  assert.equal(await frame.evaluate(()=>JSON.parse(localStorage.getItem('shici-original-layout-assets-collection-v2')).records.length),0);
  // Test the existing record bridge and claim controls independently of the
  // touch playtest. This does not claim a synthetic event is a gesture repair.
  await page.evaluate(purchase=>{
    window.dispatchEvent(new CustomEvent('artifact-recorded',{detail:{...purchase,completedAt:'VERIFY-ONE'}}));
    window.dispatchEvent(new CustomEvent('artifact-recorded',{detail:{...purchase,completedAt:'VERIFY-ONE'}}));
  },purchase);
  await frame.waitForFunction(()=>JSON.parse(localStorage.getItem('shici-original-layout-assets-collection-v2')).records.length===1);
  assert.equal(await page.evaluate(()=>window.MarketExperience.getStore().data.purchase.batchId),purchase.batchId);
  await frame.locator('#achievement-button').tap();await frame.locator('[data-claim="ACH001"]').tap();
  await page.waitForFunction(expected=>window.MarketExperience.getStore().data.wallet===expected,120-purchase.entryCost-purchase.purchaseCost+100);
  const coins=await page.evaluate(()=>window.MarketExperience.getStore().data.wallet);
  assert.equal(coins,120-purchase.entryCost-purchase.purchaseCost+100);
  assert.equal(await frame.locator('[data-claim="ACH001"]').isDisabled(),true);
  const assets=await frame.evaluate(()=>Object.keys(window.__COLLECTION_ASSETS));
  assert.equal(assets.filter(p=>/^assets\/rewards\/R\d+\.png$/.test(p)).length,10);
  assert.deepEqual(errors,[]);
  await writeFile('/tmp/shici-market-bridge.json',JSON.stringify({purchase,state,coins,assets,errors},null,2));
  console.log('PASS purchased artifact restored; record deduplicated; purchase held until sale; all reward art present; claim paid once');
}finally{await browser.close();}
