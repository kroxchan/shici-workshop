import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[],results=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('./拾瓷工坊-原布局素材接入Demo.html',import.meta.url).href);
 await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
 const tools=()=>page.evaluate(()=>structuredClone(window.MarketExperience.getStore().data.tools));
 assert.deepEqual((await tools()).quantities,{watergun:1,gluepen:1,scraper:1,polishcloth:1});
 await page.reload();await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
 assert.deepEqual((await tools()).quantities,{watergun:1,gluepen:1,scraper:1,polishcloth:1});
 const state=()=>page.evaluate(()=>window.__gameState());
 async function turn(dx,dy){
   await page.mouse.move(190,395);await page.mouse.down({button:'right'});
   await page.mouse.move(190+dx,395+dy,{steps:12});await page.mouse.up({button:'right'});await page.waitForTimeout(100);
 }
 async function wash(active,id){
  for(let pass=0;pass<8&&(await state()).step==='clean'&&(await state()).active===active;pass++){
   const pts=await page.evaluate(()=>window.__repairPoints().cells),xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
   const x0=Math.max(5,Math.min(...xs)-20),x1=Math.min(385,Math.max(...xs)+20),y0=Math.max(240,Math.min(...ys)-15),y1=Math.min(580,Math.max(...ys)+15);
   for(let y=y0;y<=y1&&(await state()).step==='clean'&&(await state()).active===active;y+=12){
    await page.mouse.move(x0,y);await page.mouse.down();
    await page.mouse.move(x1,y,{steps:Math.ceil((x1-x0)/8)});await page.mouse.up();
   }
   console.log('wash',id,active,pass,(await state()).progress);
  }
  const s=await state();
  if(s.step==='clean'&&s.active===active){await page.screenshot({path:'/tmp/shici-mouse-wash-stuck.png'});throw Error(`${id} shard ${active} stuck ${s.progress}`);}
  assert.equal(await page.evaluate(i=>window.__cleanSurface()[i].alphaPixels,active),0);
 }
 const ids=['C004'];
 for(const id of ids){
  await page.evaluate(async id=>{await window.__selectArtifact(id,2);await window.WorkshopUI.changeView('work');},id);
  await page.waitForFunction(()=>window.__gameState().phase==='ready');
  const count=(await state()).pieces;
  for(let i=0;i<count;i++){const p=await page.evaluate(i=>window.__repairPoints().pieces[i],i);await page.mouse.click(p.x,p.y);await page.waitForTimeout(100);}
  await page.waitForTimeout(700);assert.equal((await state()).step,'clean');
  await page.mouse.move(5,230);await page.mouse.down();await page.mouse.move(15,230,{steps:5});await page.mouse.up();
  assert.equal((await tools()).quantities.watergun,1);
  const tapped=await page.evaluate(()=>window.__repairPoints().cells[0]);await page.mouse.click(tapped.x,tapped.y);
  assert.equal((await tools()).quantities.watergun,1);
  await page.evaluate(()=>{const s=window.MarketExperience.getStore();window.__oldPersist=s.persist;s.persist=()=>false;});
  const unchanged=(await state()).progress;
  for(let y=300;y<520;y+=30){await page.mouse.move(30,y);await page.mouse.down();await page.mouse.move(360,y,{steps:20});await page.mouse.up();}
  assert.equal((await tools()).quantities.watergun,1);assert.equal((await state()).progress,unchanged);
  await page.evaluate(()=>{window.MarketExperience.getStore().persist=window.__oldPersist;});
  const spatial=await page.evaluate(()=>window.__repairSpatial());assert.equal(spatial.pedestalVisible,false);
  await turn(24,16);
  const rotated=await page.evaluate(()=>window.__repairSpatial());
  assert.notDeepEqual(rotated.orientation,spatial.orientation);
  assert.deepEqual(rotated.camera,spatial.camera);assert.deepEqual(rotated.trayMatrix,spatial.trayMatrix);
  await turn(-24,-16);
  for(let i=0;i<count;i++){
   if(i)await page.waitForTimeout(1450);await wash(i,id);
   assert.equal((await tools()).quantities.watergun,0);
   if(i===0){
    assert.equal((await tools()).uses.filter(u=>u.id==='watergun').length,1);
    await page.reload();await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
    await page.evaluate(()=>window.WorkshopUI.changeView('work'));await page.waitForFunction(()=>window.__gameState().phase==='ready');
    assert.equal((await state()).active,1);
    assert.equal(await page.evaluate(()=>window.WorkshopTools.effect('clean',window.__gameState().batchId,1).id),'watergun');
   }
  }
  await page.waitForTimeout(1500);assert.equal((await state()).step,'assemble');
  assert.equal((await tools()).uses.find(u=>u.id==='watergun').finished,true);
  for(let i=0;i<count&&(await state()).step==='assemble';i++){
    const p=await page.evaluate(()=>window.__repairPoints()),a=p.pieces[i],b=p.targets[i];
    await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:12});await page.mouse.up();await page.waitForTimeout(120);
  }
  if((await state()).step!=='fill'){await page.screenshot({path:'/tmp/shici-mouse-assembly-stuck.png'});throw Error(id+' assembly '+JSON.stringify(await state()));}
  const seam=await page.evaluate(()=>window.__repairPoints().seams[0]);
  const beforeTap=(await state()).progress;await page.mouse.click(seam.x,seam.y);
  assert.equal((await state()).progress,beforeTap);
  assert.equal((await tools()).quantities.gluepen,1);
  await page.screenshot({path:`/tmp/shici-${id}-assembled.png`});
  for(const step of ['fill','scrape','polish']){
   const toolId={fill:'gluepen',scrape:'scraper',polish:'polishcloth'}[step];
   assert.equal((await tools()).quantities[toolId],1);
   for(let pass=0;pass<10&&(await state()).step===step;pass++){
    if(pass&&step==='polish')await turn(pass%2?26:-26,pass%2?12:-12);
    const pts=await page.evaluate(step=>window.__repairPoints()[step==='polish'?'cells':'seams'],step);
    await page.mouse.move(pts[0].x,pts[0].y);await page.mouse.down();
    for(const p of pts.slice(1))await page.mouse.move(p.x,p.y);
    await page.mouse.up();console.log(step,id,pass,(await state()).progress);
   }
   if((await state()).step===step){await page.screenshot({path:'/tmp/shici-mouse-polish-stuck.png'});throw Error(id+' '+step+' stuck '+(await state()).progress);}
   assert.equal((await tools()).quantities[toolId],0);
   assert.equal((await tools()).uses.filter(u=>u.id===toolId).length,1);
   assert.equal((await tools()).uses.find(u=>u.id===toolId).finished,true);
  }
  assert.equal((await state()).step,'finished');results.push({id,mouse:true,finished:true,artifactOnlyRotation:true});
  await page.screenshot({path:`/tmp/shici-${id}-mouse-finished.png`});
 }
 assert.deepEqual((await tools()).quantities,{watergun:0,gluepen:0,scraper:0,polishcloth:0});
 await page.reload();await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
 assert.deepEqual((await tools()).quantities,{watergun:0,gluepen:0,scraper:0,polishcloth:0});
 assert.equal(await page.evaluate(()=>window.WorkshopTools.effect('clean','next-artifact',0).id),'brush');
 await page.evaluate(()=>window.WorkshopUI.changeView('work'));await page.waitForFunction(()=>window.__gameState().phase==='ready');
 await page.locator('#repair-tools-open').click();
 await page.screenshot({path:'/tmp/shici-consumable-tools-used.png'});
 assert.deepEqual(errors,[]);await writeFile('/tmp/shici-consumable-restoration-result.json',JSON.stringify({results,errors,allFourConsumedOnce:true,reloadNoGift:true,firstUseSaveRollback:true},null,2));console.log('PASS',results);
}finally{await browser.close();}
