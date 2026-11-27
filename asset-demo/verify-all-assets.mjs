import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('playwright-core');
const browser=await chromium.launch({channel:'chrome',headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
const page=await context.newPage(),errors=[],out='/tmp/shici-all-assets';
await mkdir(out,{recursive:true});
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
const results=[];
try{
  await page.goto('http://127.0.0.1:9879/asset-demo/拾瓷工坊-原布局素材接入Demo.html');
  await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
  await page.screenshot({path:`${out}/home.png`});
  const catalog=JSON.parse(await readFile(new URL('../art-library/catalog.json',import.meta.url)));
  const variants=process.env.REPAIR_STARTER?[{itemId:'C001',grade:1}]:process.env.ALL_VARIANTS?catalog.items.flatMap(item=>item.grades.map(grade=>({itemId:item.id,grade}))):
    (process.env.REPRESENTATIVES||'C005,J002,B003').split(',').map(id=>({itemId:id,grade:catalog.items.find(i=>i.id===id).grades.at(-1)}));
  for(const variant of variants){
    const result=await page.evaluate(async({itemId,grade,starter})=>{
      if(!starter)await window.__selectArtifact(itemId,grade);
      return window.__gameState();
    },{...variant,starter:Boolean(process.env.REPAIR_STARTER)});
    assert.equal(result.itemId,variant.itemId);assert.equal(result.grade,variant.grade);
    assert.equal(result.pieces,catalog.items.find(i=>i.id===variant.itemId).pieces);
    if(process.env.ALL_VARIANTS){results.push(result);console.log('loaded',variant.itemId,variant.grade);continue;}
    // Synthetic preview batches are not purchased inventory. The inventory
    // entry is verified separately by verify-market-bridge.mjs.
    if(process.env.REPAIR_STARTER){
      await page.locator('#primary').tap();await page.locator('[data-material="0"]').tap();
    }else await page.evaluate(()=>window.WorkshopUI.changeView('work'));
    await page.waitForFunction(()=>window.__gameState().phase==='ready');
    await page.waitForTimeout(850);
    assert.equal(await page.locator('#work-heading h2').textContent(),'未知器物');
    await page.screenshot({path:`${out}/${variant.itemId}-collect.png`});
    const cdp=await context.newCDPSession(page);
    const touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:p.x,y:p.y,id:1,force:1}]});
    const state=()=>page.evaluate(()=>window.__gameState());
    for(let i=0;i<result.pieces;i++){
      const p=await page.evaluate(i=>window.__repairPoints().pieces[i],i);
      await page.touchscreen.tap(p.x,p.y);await page.waitForTimeout(90);
    }
    await page.waitForTimeout(950);assert.equal((await state()).step,'clean');
    assert.equal(await page.locator('#work-heading h2').textContent(),'未知器物');
    for(let shard=0;shard<result.pieces;shard++){
      await page.waitForTimeout(1450);
      let done=false;
      for(let pass=0;pass<10&&!done;pass++){
        const pts=await page.evaluate(()=>window.__repairPoints().cells);
        assert.ok(pts.length);
        await touch('touchStart',pts[0]);
        for(let i=1;i<pts.length;i++){
          await touch('touchMove',pts[i]);
          if(i%8===0){const s=await state();if(s.active!==shard||s.step==='assemble'){done=true;break;}}
        }
        const s=await state();done||=s.active!==shard||s.step==='assemble';
        await touch('touchEnd',pts[0]);
      }
      assert.ok(done,`${variant.itemId} shard ${shard} should wash`);
      const soil=await page.evaluate(()=>window.__cleanSurface());
      assert.equal(soil[shard].alphaPixels,0);
      if(shard===0)await page.screenshot({path:`${out}/${variant.itemId}-clean.png`});
      console.log('washed',variant.itemId,shard);
    }
    await page.waitForTimeout(1550);
    assert.equal(await page.locator('#work-heading h2').textContent(),'未知器物');
    for(let i=0;i<result.pieces;i++){
      const pts=await page.evaluate(()=>window.__repairPoints()),p=pts.pieces[i],t=pts.targets[i];
      await touch('touchStart',p);
      for(let j=1;j<=8;j++)await touch('touchMove',{x:p.x+(t.x-p.x)*j/8,y:p.y+(t.y-p.y)*j/8});
      await touch('touchEnd',t);await page.waitForTimeout(180);
    }
    assert.equal((await state()).step,'fill');
    assert.equal(await page.locator('#work-heading h2').textContent(),catalog.items.find(i=>i.id===variant.itemId).name);
    assert((await page.locator('#work-heading small').textContent()).includes(['普品','佳品','珍品','名品','传世品'][variant.grade-1]));
    for(const step of ['fill','scrape','polish']){
      await page.waitForTimeout(550);let done=false;
      for(let pass=0;pass<8&&!done;pass++){
        const pts=await page.evaluate(step=>window.__repairPoints()[step==='polish'?'cells':'seams'],step);
        await touch('touchStart',pts[0]);
        for(let i=1;i<pts.length;i++){await touch('touchMove',pts[i]);if(i%8===0&&(await state()).step!==step){done=true;break;}}
        done||=(await state()).step!==step;await touch('touchEnd',pts[0]);
        console.log('tool',variant.itemId,step,pass,(await state()).step,(await state()).progress);
      }
      assert.ok(done,`${variant.itemId} ${step} should finish`);
    }
    await page.waitForTimeout(450);await page.screenshot({path:`${out}/${variant.itemId}-finished.png`});
    results.push(await state());
    if(process.env.CHECK_AUCTION){
      const batchId=(await state()).batchId;
      assert.equal(await page.evaluate(id=>window.MarketExperience.getStore().getRepair(id)?.sold,batchId),false);
      assert.equal(await page.locator('#primary strong').textContent(),'带去拍卖');
      const wallet=await page.evaluate(()=>window.MarketExperience.getStore().data.wallet);
      await page.locator('#primary').tap();await page.locator('#auction-submit').tap();await page.waitForSelector('#auction-market');
      const sold=await page.evaluate(id=>window.MarketExperience.getStore().getRepair(id),batchId);
      assert.equal(sold.price,await page.evaluate(r=>window.MarketAuction.auctionPlan(r.grade,r.auction.reserve,r.auctionProfile).price,sold));assert.equal(sold.sold,true);
      assert.equal(await page.evaluate(()=>window.MarketExperience.getStore().data.wallet),wallet+sold.price);
      await page.screenshot({path:`${out}/${variant.itemId}-auction.png`});
      await page.locator('#auction-close-result').tap();await page.waitForFunction(()=>window.__gameState().phase==='ready');
    }
    else {await page.locator('#back').tap();await page.waitForFunction(()=>window.__gameState().phase==='ready');}
    console.log('completed',variant.itemId);
    await cdp.detach();
  }
  assert.deepEqual(errors,[]);
}finally{
  await writeFile(`${out}/result${process.env.ALL_VARIANTS?'-35':''}.json`,JSON.stringify({results,errors},null,2));
  await browser.close();
}
