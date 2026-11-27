import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const output=new URL('./validation/经营经济-v2/',import.meta.url);
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true}),errors=[],checks=[];
const cdp=await page.context().newCDPSession(page);
page.on('pageerror',e=>errors.push(e.message));
const ready=()=>page.waitForFunction(()=>window.__gameState?.().phase==='ready'&&!window.__gameState().busy&&
  (window.__fullDemo.transition?.kind!=='drawer'||window.__fullDemo.time>=window.__fullDemo.transition.start+window.__fullDemo.transition.duration));
async function tap(selector){
  await ready();
  await page.evaluate(()=>new Promise(requestAnimationFrame));
  let a=await page.evaluate(selector=>window.__gameState().controls.find(a=>a.selector===selector&&!a.disabled),selector);
  for(let pass=0;!a&&pass<4;pass++){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:285,y:700,id:1}]});
    for(let y=670;y>=400;y-=30)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:285,y,id:1}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    a=await page.evaluate(selector=>window.__gameState().controls.find(a=>a.selector===selector&&!a.disabled),selector);
  }
  assert(a,`找不到按钮 ${selector}`);
  await page.touchscreen.tap(a.x+a.w/2,a.y+a.h/2);await ready();
}
try{
  await page.goto('http://127.0.0.1:9879/wechat-full-demo/');await ready();
  await page.evaluate(()=>{const l=window.__fullDemo.ledger;l.data.wallet=20;l.persist();});
  await tap('#market');
  assert.equal(await page.evaluate(()=>window.__fullDemo.ledger.data.wallet),20);
  assert.equal(await page.evaluate(()=>window.__fullDemo.textFor('market-select',{selector:'#market-map-go>strong',text:''})),'领取补助');
  await page.screenshot({path:fileURLToPath(new URL('现金补助.png',output))});
  await tap('#market-map-go');
  assert.equal(await page.evaluate(()=>window.__fullDemo.ledger.data.wallet),60);
  await tap('#market-map-go');await tap('#market-pay');
  const lot=await page.evaluate(()=>window.__fullDemo.ledger.data.stock.M1[0].find(l=>l.kind!=='tool'));
  await tap('lot:'+lot.id);
  assert.equal(await page.evaluate(()=>window.__fullDemo.textFor('market-inspect',{selector:'#panel-title',text:''})),'旧物盲包');
  await tap('#market-buy');
  assert.equal(await page.evaluate(()=>window.__fullDemo.ledger.data.wallet),0);
  await tap('#market-take-home');
  await page.evaluate(()=>{
    const app=window.__fullDemo,l=app.ledger;
    l.recordRepair({batchId:'native-economic-aid-ui',itemId:'B003',grade:5,condition:94});
    l.auction('native-economic-aid-ui',999999,0);
    app.openAuction('native-economic-aid-ui');
  });
  await ready();
  assert.equal(await page.evaluate(()=>window.__fullDemo.textFor('auction',{selector:'#auction-submit',text:''})),'领取补助');
  await page.screenshot({path:fileURLToPath(new URL('重拍援助.png',output))});
  await tap('#auction-submit');
  const record=await page.evaluate(()=>window.__fullDemo.ledger.getRepair('native-economic-aid-ui'));
  assert(record.sold&&record.auction.assistance&&record.auction.fee===0);
  const wallet=await page.evaluate(()=>window.__fullDemo.ledger.data.wallet);
  await page.reload();await ready();
  assert.equal(await page.evaluate(()=>window.__fullDemo.ledger.data.wallet),wallet);
  checks.push('真实Canvas触控：补助→采购→重拍援助→成交→重载，金额与按钮正确');
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({checks,errors},null,2));
}finally{
  await writeFile(new URL('CLI验证.json',output),JSON.stringify({checks,errors},null,2));
  await browser.close();
}
