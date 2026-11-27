import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const output=new URL('./validation/经营经济-v2/',import.meta.url);
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
const page=await context.newPage(),errors=[],checks=[];
page.on('pageerror',e=>errors.push(e.message));
const wallet=()=>page.evaluate(()=>window.MarketExperience.getStore().data.wallet);
const ready=()=>page.waitForFunction(()=>window.__gameState?.().phase==='ready'&&!window.WorkshopUI.state.busy);
try{
  await page.goto('http://127.0.0.1:9879/asset-demo/拾瓷工坊-原布局素材接入Demo.html');
  await ready();
  // Normal-player test fixture; free inspection delivery remains unchanged in production.
  await page.evaluate(()=>{
    const s=window.MarketExperience.getStore();
    s.data.wallet=20;s.data.purchases=[];s.data.purchase=null;s.persist();
    window.MarketExperience.updateWallet();window.MarketExperience.open();
  });
  await page.waitForSelector('#market-map-go');
  assert.equal(await wallet(),20);
  assert.equal(await page.locator('#market-map-go strong').textContent(),'领取补助');
  const box=await page.locator('#market-map-go').boundingBox();
  assert(box.y+box.height<=844);
  await page.screenshot({path:fileURLToPath(new URL('现金补助.png',output))});
  await page.locator('#market-map-go').tap();assert.equal(await wallet(),60);
  await page.locator('#market-map-go').tap();await page.locator('#market-pay').tap();
  await page.waitForSelector('[data-market-batch]');
  const receipt=await page.evaluate(()=>window.MarketExperience.getStore().data.stock.M1[0].find(l=>l.kind!=='tool'));
  const names=await page.locator('.market-lot-tag').allTextContents();
  assert(names.some(n=>n.startsWith('旧物盲包')));
  await page.locator(`[data-market-batch="${receipt.id}"]`).tap();
  assert.equal(await page.locator('#panel-title').textContent(),'旧物盲包');
  await page.locator('#market-buy').tap();
  assert.equal(await wallet(),0);
  await page.waitForSelector('#market-take-home');
  await page.locator('#market-take-home').tap();await ready();
  checks.push('20→领取40→入场5→盲包55，实付采购成功');
  await page.evaluate(()=>window.MarketExperience.open());await page.waitForSelector('#market-map-go');
  assert.equal(await page.locator('#market-map-go strong').textContent(),'继续修复');
  checks.push('有待修包时提供继续修复入口');
  await page.evaluate(()=>{
    const s=window.MarketExperience.getStore();
    s.recordRepair({itemId:'B003',grade:5,batchId:'economic-aid-ui',condition:94});
    s.auction('economic-aid-ui',999999,0);
    window.WorkshopAuction.open('economic-aid-ui');
  });
  await page.waitForSelector('#auction-submit');
  assert.equal(await page.locator('#auction-submit').textContent(),'领取补助');
  assert.equal(await page.locator('#auction-reserve').isDisabled(),true);
  await page.screenshot({path:fileURLToPath(new URL('重拍援助.png',output))});
  await page.locator('#auction-submit').tap();await page.waitForSelector('#auction-market');
  const result=await page.evaluate(()=>window.MarketExperience.getStore().getRepair('economic-aid-ui'));
  assert(result.sold&&result.auction.assistance&&result.auction.fee===0);
  const balance=await wallet();
  await page.evaluate(()=>window.MarketExperience.getStore().auctionAssistance('economic-aid-ui',1));
  assert.equal(await wallet(),balance);
  await page.reload();await ready();assert.equal(await wallet(),balance);
  checks.push('钱少重拍领取补助，固定建议底价、免手续费、成交与重载不重复入账');
  if(process.env.ALL_PATHS){
    const catalog=JSON.parse(await readFile(new URL('../art-library/catalog.json',import.meta.url)));
    for(const item of catalog.items)for(const grade of item.grades){
      await page.evaluate(async({id,grade})=>{
        await window.__selectArtifact(id,grade);
        await window.WorkshopUI.changeView('work');
      },{id:item.id,grade});
      await ready();
      let state=await page.evaluate(()=>window.__gameState());
      assert.equal(state.itemId,item.id);assert.equal(state.grade,grade);
      await page.evaluate(()=>window.WorkshopUI.changeView('home'));await ready();
      state=await page.evaluate(()=>window.__gameState());assert.equal(state.itemId,item.id);
      checks.push(`切换修复台→返回主页 ${item.id}/G${grade}`);
    }
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({checks,errors},null,2));
}finally{
  await writeFile(new URL('CLI验证.json',output),JSON.stringify({checks,errors},null,2));
  await browser.close();
}
