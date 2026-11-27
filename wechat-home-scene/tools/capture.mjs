import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const require=createRequire('/Users/bytedance/.local/share/dsh-game-studio/package.json');
const {chromium}=require('playwright-core'),{PNG}=require('pngjs');
const root='/Users/bytedance/game',out=root+'/wechat-home-scene/packages/home';
await mkdir(out,{recursive:true});await mkdir('/tmp/shici-home-validation',{recursive:true});
const source=root+'/asset-demo/拾瓷工坊-原布局素材接入Demo.html';
const frozen=await readFile(process.env.SHICI_USE_FROZEN?root+'/design/baselines/shici-home-reference.html':source);
await mkdir(root+'/design/baselines',{recursive:true});
await writeFile(root+'/design/baselines/shici-home-reference.html',frozen);
await writeFile('/tmp/shici-home-validation/reference-source.html',frozen);
await mkdir(root+'/wechat-home-scene/reference',{recursive:true});
const motion=[...frozen.toString().matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('Scene animation could not start:'))?.[1];
if(!motion)throw new Error('Original motion script not found');
await writeFile(root+'/wechat-home-scene/reference/scene-motion.js',motion);
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
await page.addInitScript(()=>{
  let now=0,queue=[];performance.now=()=>now;
  window.requestAnimationFrame=cb=>{queue.push(cb);return queue.length;};
  window.__tick=t=>{now=t;const q=queue;queue=[];q.forEach(cb=>cb(t));};
  window.__setTime=async t=>{
    window.__tick(t);
    for(const a of document.getAnimations()){a.pause();a.currentTime=t;}
    await new Promise(r=>setTimeout(r,0));
  };
});
await page.goto('file:///tmp/shici-home-validation/reference-source.html');
await page.waitForFunction(()=>window.__gameState&&document.querySelector('.scenery-motion'),{},{timeout:60000});
await page.evaluate(async()=>{
  for(let i=0;i<20&&window.__gameState().phase!=='ready';i++){
    await window.__setTime(6000);
    for(const a of document.getAnimations())if(Number.isFinite(a.effect.getTiming().iterations))a.finish();
    await new Promise(r=>setTimeout(r,0));
  }
  if(window.__gameState().phase!=='ready')throw new Error('Original homepage did not finish its entrance');
  for(let t=0;t<=6000;t+=50)await window.__setTime(t);
});
const manifest={sourceSha256:createHash('sha256').update(frozen).digest('hex'),width:390,height:844,fps:60,motionFps:24,controls:{},tracks:{}};
manifest.controls=await page.evaluate(()=>Object.fromEntries(['cabinet','market','wallet','settings','primary'].map(id=>{
  const r=document.getElementById(id).getBoundingClientRect();return[id,{x:r.x,y:r.y,w:r.width,h:r.height}];
})));
const style=await page.addStyleTag({content:`
html,body,.layout,.app{background:transparent!important;box-shadow:none!important}
.scene-frame *{visibility:hidden!important}
.capture,.capture *{visibility:visible!important}
.primary:after{visibility:hidden!important}
.primary.sheen:after{visibility:visible!important}
.primary.sheen .painted-control{visibility:hidden!important}
`});
async function select(selectors){
  await page.evaluate(s=>{
    document.querySelectorAll('.capture').forEach(e=>e.classList.remove('capture'));
    for(const selector of s)document.querySelectorAll(selector).forEach(e=>e.classList.add('capture'));
  },selectors);
}
async function shot(name,clip={x:0,y:0,width:390,height:844}){
  const bytes=await page.screenshot({omitBackground:true,clip});
  await writeFile(out+'/'+name+'.png',bytes);
}
await select(['.scenery']);await shot('background');
await select(['.home-front']);await shot('front');
await select(['.scroll-head']);await shot('title');
for(const id of Object.keys(manifest.controls)){
  await select(['#'+id]);
  const r=manifest.controls[id],clip={x:Math.floor(r.x)-4,y:Math.floor(r.y)-4,width:Math.ceil(r.w)+8,height:Math.ceil(r.h)+8};
  await shot(id,clip);manifest.controls[id].imageRect={x:clip.x,y:clip.y,w:clip.width,h:clip.height};
}
const cdp=await page.context().newCDPSession(page);
await cdp.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:3,mobile:true});
for(const id of Object.keys(manifest.controls)){
  await select(['#'+id]);
  const r=manifest.controls[id].imageRect;
  await shot(id+'-hd',{x:r.x,y:r.y,width:r.w,height:r.h});
}
await cdp.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
for(const [name,selector,ext]of [['background-source','.scenery','jpg'],['front-source','.home-front','png'],['title-source','.scroll-head','png'],['home-subjects','.home-subjects','png'],['home-hands','.home-contact','png']]){
  const data=await page.$eval(selector,e=>e.src);
  if(!data.startsWith('data:image/'))throw new Error('Expected an embedded original image: '+selector);
  await writeFile(out+'/'+name+'.'+ext,Buffer.from(data.split(',')[1],'base64'));
}
async function atlas(name,count,w,h,render){
  const frames=[],perPage=Math.floor(2048/w)*Math.floor(2048/h),cols=Math.floor(2048/w);
  let image;
  for(let i=0;i<count;i++){
    const local=i%perPage;if(local===0)image=new PNG({width:cols*w,height:Math.ceil(Math.min(perPage,count-i)/cols)*h});
    const png=PNG.sync.read(await render(i));
    PNG.bitblt(png,image,0,0,w,h,(local%cols)*w,Math.floor(local/cols)*h);
    frames.push({image:name+'-'+Math.floor(i/perPage)+'.png',sx:(local%cols)*w,sy:Math.floor(local/cols)*h,w,h});
    if(local===perPage-1||i===count-1)await writeFile(out+'/'+name+'-'+Math.floor(i/perPage)+'.png',PNG.sync.write(image));
  }
  return frames;
}
try{
  await select(['.stage']);
  manifest.tracks.plate={period:6000,delay:0,x:109,y:400,w:196,h:120,frames:await atlas('plate',360,196,120,async i=>{
    await page.evaluate(t=>window.__setTime(t),6000+i*1000/60);
    return page.screenshot({omitBackground:true,clip:{x:109,y:400,width:196,height:120}});
  })};
  console.log('Captured plate frames');
  await select([]);
  await page.evaluate(()=>document.querySelector('.primary').classList.add('sheen'));
  manifest.tracks.sheen={period:6000,delay:1800,x:70,y:637,w:261,h:94,frames:await atlas('sheen',360,261,94,async i=>{
    await page.evaluate(t=>window.__setTime(t),1800+i*1000/60);
    return page.screenshot({omitBackground:true,clip:{x:70,y:637,width:261,height:94}});
  })};
  await page.evaluate(()=>document.querySelector('.primary').classList.remove('sheen'));
  console.log('Captured sheen frames');
  for(const [name,period,delay,wingPeriod] of [['bird-one',14000,500,320],['bird-two',17000,6000,370]]){
    await select(['.'+name]);
    const flight=[];
    for(let i=0;i<=period/1000*60;i++){
      flight.push(await page.evaluate(async({t,name})=>{
        await window.__setTime(t);
        const e=document.querySelector('.'+name),r=e.getBoundingClientRect();
        return{x:r.x,y:r.y,scale:parseFloat(getComputedStyle(e).scale),opacity:parseFloat(getComputedStyle(e).opacity)};
      },{t:delay+i*1000/60,name}));
    }
    const birdStyle=await page.addStyleTag({content:`.${name}{offset-path:none!important;animation:none!important;left:8px!important;top:8px!important;scale:1!important;opacity:1!important;}`});
    const frames=await atlas(name,32,64,48,async i=>{
      await page.evaluate(t=>window.__setTime(t),i*wingPeriod/32);
      return page.screenshot({omitBackground:true,clip:{x:0,y:0,width:64,height:48}});
    });
    await birdStyle.evaluate(e=>e.remove());
    manifest.tracks[name]={period,delay,wingPeriod,flight,frames};
    console.log('Captured '+name);
  }
  await style.evaluate(e=>e.remove());
  for(const time of [6000,7250,8500,10800]){
    await page.evaluate(t=>window.__setTime(t),time);
    await page.screenshot({path:'/tmp/shici-home-validation/original-'+time+'.png'});
  }
  await page.setViewportSize({width:375,height:812});
  await page.evaluate(t=>window.__setTime(t),6000);
  const presetStyle=await page.addStyleTag({content:`
html,body,.layout,.app{background:transparent!important;box-shadow:none!important}
.scene-frame *{visibility:hidden!important}.capture,.capture *{visibility:visible!important}
.primary:after{visibility:hidden!important}
`});
  manifest.preset={width:375,height:812,controls:{}};
  for(const [name,selector]of [['background','.scenery'],['front','.home-front'],['title','.scroll-head']]){
    await select([selector]);await shot('375-'+name,{x:0,y:0,width:375,height:812});
  }
  for(const id of Object.keys(manifest.controls)){
    await select(['#'+id]);
    const r=await page.$eval('#'+id,e=>{const r=e.getBoundingClientRect();return{x:Math.floor(r.x)-4,y:Math.floor(r.y)-4,w:Math.ceil(r.width)+8,h:Math.ceil(r.height)+8};});
    await shot('375-'+id,{x:r.x,y:r.y,width:r.w,height:r.h});manifest.preset.controls[id]=r;
  }
  await presetStyle.evaluate(e=>e.remove());
  await writeFile(out+'/manifest.json',JSON.stringify(manifest));
  await writeFile('/tmp/shici-home-validation/manifest.json',JSON.stringify(manifest,null,2));
}finally{await browser.close();}
