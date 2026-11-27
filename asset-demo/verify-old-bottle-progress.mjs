import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await page.goto(new URL('./拾瓷工坊-原布局素材接入Demo.html',import.meta.url).href,{timeout:120000});
 await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
 await page.locator('#wallet').click();
 await page.evaluate(()=>window.MarketExperience.getStore().tools.equip('clean','brush'));
 for(const id of ['C003','C004','C005']){
  await page.evaluate(async id=>{await window.__selectArtifact(id,2);await window.WorkshopUI.changeView('work');},id);
  const seed=await page.evaluate(async id=>{
   const m=new window.RepairModel();m.collected.fill(true);m.step='clean';
   const first=m.cells.flatMap((c,i)=>c.piece===0?[i]:[]);
   const edge=[...first].sort((a,b)=>m.cells[a].z-m.cells[b].z).slice(0,Math.ceil(first.length*.027));
   for(const i of first)if(!edge.includes(i)){m.clean[i]=true;m.cleanDepth[i]=1;}
   const batchId='bottle-probe-'+id;
   localStorage.setItem('shici-original-layout-repair-v2-'+batchId,JSON.stringify(m.snapshot()));
   await window.WorkshopUI.loadPurchase({batchId,itemId:id,grade:2});
   return {batchId,before:m.progress,remaining:edge.length};
  },id);
  const passes=[];
  for(let pass=0;pass<3&&await page.evaluate(()=>window.__gameState().active)===0;pass++){
   const points=await page.evaluate(()=>window.__repairPoints().cells);
   const x0=Math.max(8,Math.min(...points.map(p=>p.x))-20),x1=Math.min(382,Math.max(...points.map(p=>p.x))+20);
   const y0=Math.max(220,Math.min(...points.map(p=>p.y))-20),y1=Math.min(610,Math.max(...points.map(p=>p.y))+20);
   for(let y=y0;y<y1;y+=12){
    await page.mouse.move(x0,y);await page.mouse.down();await page.mouse.move(x1,y,{steps:12});await page.mouse.up();
    if(await page.evaluate(()=>window.__gameState().active)!==0)break;
   }
   passes.push(await page.evaluate(()=>({active:window.__gameState().active,step:window.__gameState().step,progress:window.__gameState().progress,soil:window.__cleanSurface()[0].alphaPixels})));
  }
  results.push({id,...seed,passes});
  assert.equal(passes.at(-1)?.active,1);
  assert.equal(passes.at(-1)?.soil,0);
  console.log(JSON.stringify(results.at(-1)));
 }
 await writeFile('/tmp/shici-current-bottle-clean-probe.json',JSON.stringify(results,null,2));
}finally{await browser.close();}
