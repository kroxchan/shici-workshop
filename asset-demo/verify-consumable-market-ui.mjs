import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[];
try{
 for(const width of [390,360]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:780},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await page.addInitScript(()=>{Math.random=()=>0;});
  await page.goto(new URL('./拾瓷工坊-原布局素材接入Demo.html',import.meta.url).href);
  await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
  const baseline=await page.evaluate(()=>Object.fromEntries(['scene-frame','primary','market','cabinet','settings','wallet'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [id,[r.x,r.y,r.width,r.height]];})));
  await page.evaluate(()=>{const s=window.MarketExperience.getStore();s.data.wallet=8000;s.data.maxWallet=8000;s.persist();window.MarketExperience.updateWallet();});
  assert.deepEqual(await page.evaluate(()=>window.MarketExperience.getStore().data.tools.quantities),{watergun:1,gluepen:1,scraper:1,polishcloth:1});
  for(const id of ['watergun','watergun']){
   await page.locator('#market').tap();await page.waitForFunction(()=>window.__gameState().view==='market'&&window.__gameState().phase==='ready');await page.waitForSelector('#market-map-go');
   assert.equal(await page.locator('#market-tools-open').count(),0);
   await page.locator('#market-map-go').tap();await page.locator('#market-pay').tap();
   await page.waitForSelector('.market-tool-art');
   assert.equal(await page.locator('.market-lot').count(),3);
   assert.equal(await page.locator('.market-tool-art').count(),1);
   assert.equal(await page.locator('.tool-card').count(),0);
   await page.locator('.market-lot').filter({has:page.locator('.market-tool-art')}).tap();
   const money=await page.evaluate(()=>window.MarketExperience.getStore().data.wallet);
   const quantity=await page.evaluate(()=>window.MarketExperience.getStore().data.tools.quantities.watergun);
   assert((await page.locator('#tool-buy').locator('..').innerText()).includes('一次性'));
   await page.locator('#tool-buy').tap();await page.waitForFunction(()=>!window.WorkshopUI.state.modal);
   assert.equal(await page.evaluate(id=>window.MarketExperience.getStore().data.tools.owned.includes(id),id),true);
   assert((await page.evaluate(()=>window.MarketExperience.getStore().data.wallet))<money);
   assert.equal(await page.evaluate(()=>window.MarketExperience.getStore().data.tools.quantities.watergun),quantity+1);
   assert.equal(await page.locator('.market-lot.is-sold').count(),1);
   if(width===390&&id==='watergun')await page.screenshot({path:'/tmp/shici-market-random-tool.png'});
   const stock=await page.evaluate(()=>JSON.stringify(window.MarketExperience.getStore().data.stock.M1));
   await page.locator('#market-next').tap();await page.locator('#market-prev').tap();
   assert.equal(await page.evaluate(()=>JSON.stringify(window.MarketExperience.getStore().data.stock.M1)),stock);
   await page.locator('#market-return').tap();await page.locator('#market-leave-confirm').tap();
   await page.waitForFunction(()=>window.__gameState().phase==='ready'&&window.__gameState().view==='home');
  }
  await page.reload();await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
  assert.equal(await page.evaluate(()=>window.MarketExperience.getStore().data.tools.owned.length),4);
  const after=await page.evaluate(()=>Object.fromEntries(['scene-frame','primary','market','cabinet','settings','wallet'].map(id=>{const r=document.getElementById(id).getBoundingClientRect();return [id,[r.x,r.y,r.width,r.height]];})));
  assert.deepEqual(after,baseline);
  await page.evaluate(()=>window.WorkshopUI.changeView('work'));await page.waitForFunction(()=>window.__gameState().phase==='ready');
  await page.locator('#repair-tools-open').tap();assert.equal(await page.locator('.tool-stock').count(),0);await page.locator('#tools-close').tap();
  await page.waitForFunction(()=>!window.WorkshopUI.state.modal);
  for(let i=0;i<6;i++){const p=await page.evaluate(i=>window.__repairPoints().pieces[i],i);await page.touchscreen.tap(p.x,p.y);await page.waitForTimeout(100);}
  await page.waitForFunction(()=>window.__gameState().step==='clean');
  await page.waitForTimeout(650);
  const cells=await page.evaluate(()=>window.__repairPoints().cells),p=cells[Math.floor(cells.length/2)];
  const cdp=await page.context().newCDPSession(page),touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:p.x,y:p.y,id:1}]});
  await touch('touchStart',p);await touch('touchMove',{x:p.x+8,y:p.y});assert.equal(await page.evaluate(()=>window.__cleanFeedback().waterActive),true);
  await touch('touchMove',{x:3,y:220});assert.equal(await page.evaluate(()=>window.__cleanFeedback().waterActive),false);
  await touch('touchEnd');assert.equal(await page.evaluate(()=>window.__cleanFeedback().waterActive),false);
  await page.locator('#repair-tools-open').tap();await page.locator('[data-equip-id="brush"]').tap();await page.locator('#tools-close').tap();
  assert.equal(await page.evaluate(()=>window.MarketExperience.getStore().data.tools.equipped.clean),'brush');
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  results.push({width,offline:true,randomMarketTools:true,repeatConsumablePurchases:true,waterContactRelease:true,layout:true});await page.close();
 }
  await writeFile('/tmp/shici-consumable-market-ui-result.json',JSON.stringify(results,null,2));console.log(results);
}finally{await browser.close();}
