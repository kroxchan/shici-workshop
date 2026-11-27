import {launchBrowser} from '/Users/bytedance/.local/share/dsh-game-studio/src/playtest.ts';
import {RepairModel} from './src/repair-model.mjs';
import assert from 'node:assert/strict';
const m=new RepairModel();for(let i=0;i<6;i++)m.collect(i);
const {browser}=await launchBrowser();
try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await ctx.addInitScript(s=>{if(!localStorage.getItem('shici-repair-module-v1'))localStorage.setItem('shici-repair-module-v1',JSON.stringify(s));},m.snapshot());
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('./拾瓷工坊-修复全流程Demo.html',import.meta.url).href);
  await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
  await page.locator('#primary').tap();
  await page.waitForFunction(()=>window.__gameState().view==='work'&&window.__gameState().phase==='ready');
  const cdp=await ctx.newCDPSession(page);
  const touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:p.x,y:p.y,id:1,force:1}]});
  const state=()=>page.evaluate(()=>window.__gameState());
  let pts=await page.evaluate(()=>window.__repairPoints().cells);
  const p=pts[Math.floor(pts.length/2)];
  await touch('touchStart',p);await touch('touchEnd',p);
  assert.equal((await state()).progress,0,'tap must not wash');
  await touch('touchStart',p);
  for(let j=1;j<=12;j++){
    await page.waitForTimeout(35);
    await touch('touchMove',{x:p.x+j*2,y:p.y});
  }
  const slow=await page.evaluate(()=>window.__cleanFeedback());
  assert.ok(slow.speed>20&&slow.speed<120,JSON.stringify(slow));
  for(let j=1;j<=8;j++){
    await page.waitForTimeout(10);
    await touch('touchMove',{x:p.x+(j%2?4:44),y:p.y});
  }
  const fast=await page.evaluate(()=>window.__cleanFeedback());
  assert.ok(fast.speed>slow.speed*2,JSON.stringify({slow,fast}));
  assert.equal(fast.audio,'running');
  await page.screenshot({path:'/tmp/repair-clean-fast.png'});
  await page.waitForTimeout(250);
  const stopped=await page.evaluate(()=>window.__cleanFeedback());
  assert.equal(stopped.speed,0);assert.ok(stopped.gain<.001);
  await touch('touchEnd',p);
  const partial=await state();assert.ok(partial.progress>0&&partial.progress<1);
  await page.waitForTimeout(180);await page.reload();
  await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
  assert.equal((await state()).progress,partial.progress,'partial depths persist');
  await page.locator('#primary').tap();
  await page.waitForFunction(()=>window.__gameState().view==='work'&&window.__gameState().phase==='ready');
  pts=await page.evaluate(()=>window.__repairPoints().cells);
  let complete=false;
  for(let pass=0;pass<12&&!complete;pass++){
    await touch('touchStart',pts[0]);
    for(let i=1;i<pts.length;i+=2){
      await touch('touchMove',pts[i]);
      if((await state()).active===1){complete=true;break;}
    }
    if(!complete)await touch('touchEnd',p);
    console.log('wash pass',pass,(await state()).progress,complete);
  }
  assert.ok(complete,'first fragment must finish with real strokes');
  await page.waitForTimeout(80);
  const soil=await page.evaluate(()=>window.__cleanSurface());
  assert.equal(soil[0].alphaPixels,0,'actual shard texture must have no dirt pixels');
  assert.ok(soil.slice(1).every(s=>s.alphaPixels>0),'other shards remain dirty');
  assert.match(await page.locator('#repair-guide').textContent(),/松手/);
  await page.screenshot({path:'/tmp/repair-clean-complete-edge.png'});
  await touch('touchMove',p);
  assert.equal((await state()).progress,0,'holding cannot clean next shard');
  await touch('touchEnd',p);
  await page.waitForFunction(()=>document.getElementById('repair-guide').textContent.includes('沿污渍'));
  await page.screenshot({path:'/tmp/repair-clean-tray.png'});
  await page.locator('#back').tap();
  await page.waitForFunction(()=>window.__gameState().phase==='ready');
  await page.locator('#settings').tap();await page.locator('#clean-sound').uncheck();await page.locator('#clean-haptic').uncheck();
  assert.equal((await page.evaluate(()=>window.__cleanFeedback())).sound,false);
  assert.deepEqual(errors,[]);
  console.log('PASS: slow/fast/stop, tap, partial save, all actual soil pixels clear, release handoff, feedback switches',{slow,fast,soil,errors});
}finally{await browser.close();}
