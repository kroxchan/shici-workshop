import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('playwright-core');
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
  await page.goto('http://127.0.0.1:9879/asset-demo/拾瓷工坊-原布局素材接入Demo.html');
  await page.waitForFunction(()=>window.__gameState?.().phase==='ready');
  await page.evaluate(()=>window.__selectArtifact('C003',3));
  await page.screenshot({path:'/tmp/shici-all-assets/C003-final-home.png'});
  const result=await page.evaluate(async()=>{
    // Match the approved finished-stage CSS, rather than the taller work stage.
    const host=document.createElement('div');host.id='joint-proof-host';host.style.cssText='position:absolute;left:0;top:160px;width:390px;height:475px';document.body.append(host);
    const loadStart=performance.now(),v=await window.Ceramic3D.createViewer(host,{itemId:'B003',grade:5});
    const loadMs=Math.round(performance.now()-loadStart);
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const m=new window.RepairModel();
    for(let i=0;i<m.count;i++)m.collect(i);
    for(let i=0;i<m.count;i++)for(const c of m.cells.filter(c=>c.piece===i))m.stroke(c.x,c.z,.23);
    if(m.step!=='assemble')throw new Error('surface samples failed to wash all components');
    for(let i=0;i<m.count;i++)m.place(i,0,0);
    v.setRepair(m,()=>{});v.setState('work',false,true);
    const hash=()=>v.getSurfaceCanvases().map(s=>{
      const pixels=s.front.getContext('2d').getImageData(0,0,512,512).data;
      let value=0;for(let i=0;i<pixels.length;i++)value=(Math.imul(value,31)+pixels[i])>>>0;return value;
    });
    const before=hash(),seam=m.seams[0];
    m.stroke(seam.x,seam.z,.09);v.refreshRepair();const filled=hash();
    for(const s of m.seams){if(m.step==='fill')m.stroke(s.x,s.z);}
    v.refreshRepair();const scrapeBefore=hash();
    m.stroke(seam.x,seam.z,.09);v.refreshRepair();const scraped=hash();
    for(const s of m.seams){if(m.step==='scrape')m.stroke(s.x,s.z);}
    for(const c of m.polishCells){if(m.step==='polish')m.stroke(c.x,c.z);}
    v.refreshRepair();
    const finished=v.getSurfaceCanvases().every(s=>{
      const a=s.front.getContext('2d').getImageData(0,0,512,512).data,b=s.back.getContext('2d').getImageData(0,0,512,512).data;
      return a.every((v,i)=>v===b[i]);
    });
    const result={before,filled,scrapeBefore,scraped,finished,step:m.step,pieces:m.count,loadMs};
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    v.renderNow();window.__jointProofViewer=v;
    return result;
  });
  await page.locator('#joint-proof-host').screenshot({path:'/tmp/shici-all-assets/B003-final-framing.png'});
  await page.evaluate(()=>{window.__jointProofViewer.dispose();document.getElementById('joint-proof-host').remove();});
  assert.notDeepEqual(result.before,result.filled,'filling must paint a real local trace');
  assert.notDeepEqual(result.scrapeBefore,result.scraped,'scraping must visibly remove excess fill');
  assert.equal(result.finished,true,'finished texture must exactly restore shipped artwork');
  assert.equal(result.step,'finished');assert.equal(result.pieces,10);assert.deepEqual(errors,[]);
  console.log('PASS ten-component local fill and scrape change actual UV textures; finished artwork has no repair residue');
  console.log('B003 asset preparation:',result.loadMs,'ms');
}finally{await browser.close();}
