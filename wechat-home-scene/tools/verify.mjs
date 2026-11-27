import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const require=createRequire('/Users/bytedance/.local/share/dsh-game-studio/package.json');
const {chromium}=require('playwright-core'),{PNG}=require('pngjs');
const root='/Users/bytedance/game/wechat-home-scene',out='/tmp/shici-home-validation';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const results={samples:[],errors:[]};
for(const viewport of [{width:390,height:844},{width:375,height:812}]){
  const context=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const original=await context.newPage(),native=await context.newPage();
  for(const p of [original,native])p.on('pageerror',e=>results.errors.push(e.message));
  await original.addInitScript(()=>{
    let now=0,queue=[];performance.now=()=>now;
    requestAnimationFrame=cb=>{queue.push(cb);return queue.length;};
    window.__tick=async t=>{now=t;const q=queue;queue=[];q.forEach(cb=>cb(t));for(const a of document.getAnimations()){a.pause();a.currentTime=t;}await new Promise(r=>setTimeout(r,0));};
  });
  await original.goto('file:///Users/bytedance/game/design/baselines/shici-home-reference.html');
  await original.waitForFunction(()=>window.__gameState&&document.querySelector('.scenery-motion'),{},{timeout:60000});
  await original.evaluate(async()=>{
    for(let i=0;i<20&&window.__gameState().phase!=='ready';i++){
      await window.__tick(6000);
      for(const a of document.getAnimations())if(Number.isFinite(a.effect.getTiming().iterations))a.finish();
      await new Promise(r=>setTimeout(r,0));
    }
    if(window.__gameState().phase!=='ready')throw new Error('Original homepage did not finish its entrance');
    for(let t=0;t<=6000;t+=50)await window.__tick(t);
  });
  await native.goto('http://127.0.0.1:8770/wechat-home-scene/?manual');
  await native.waitForFunction(()=>window.__homeScene,{},{timeout:60000});
  results['source-layers-'+viewport.width]=await original.evaluate(()=>['.scenery-motion','.hand-motion','.scene-body','.world','.scene-frame'].map(s=>{
    const e=document.querySelector(s),c=getComputedStyle(e);
    return{s,rect:e.getBoundingClientRect().toJSON(),opacity:c.opacity,filter:c.filter,transform:c.transform,imageRendering:c.imageRendering};
  }));
  results['environment-'+viewport.width]=await native.evaluate(()=>({innerWidth,innerHeight,dpr:devicePixelRatio,canvas:document.getElementById('home').getBoundingClientRect().toJSON(),backing:[document.getElementById('home').width,document.getElementById('home').height]}));
  if(process.env.SHICI_SAMPLING)await native.evaluate(q=>document.getElementById('home').getContext('2d').imageSmoothingQuality=q,process.env.SHICI_SAMPLING);
  await native.evaluate(()=>{for(let t=0;t<=6000;t+=50)window.__homeScene.render(t);});
  for(const time of [6000,6600,7250,8500,10800]){
    await original.evaluate(t=>window.__tick(t),time);
    await native.evaluate(t=>window.__homeScene.render(t),time);
    {
      const sourceLayer=await original.evaluate(()=>document.querySelector('.scenery-motion').toDataURL());
      const nativeLayer=await native.evaluate(()=>window.__debugCanvases[0].toDataURL());
      await writeFile(out+'/layer-'+viewport.width+'-original-'+time+'.png',Buffer.from(sourceLayer.split(',')[1],'base64'));
      await writeFile(out+'/layer-'+viewport.width+'-native-'+time+'.png',Buffer.from(nativeLayer.split(',')[1],'base64'));
      if(sourceLayer!==nativeLayer)results.errors.push('Character bitmap mismatch at '+viewport.width+'/'+time);
    }
    const a=PNG.sync.read(await original.screenshot()),b=PNG.sync.read(await native.screenshot());
    const diff=new PNG({width:a.width,height:a.height});let sum=0,changed=0,maximum=0;
    const regions={sky:[0,105,390,280],person:[80,245,215,465],plate:[109,400,305,520],primary:[65,632,337,738]};
    const regional={};
    for(let i=0;i<a.data.length;i+=4){
      let delta=0;for(let k=0;k<3;k++){const d=Math.abs(a.data[i+k]-b.data[i+k]);sum+=d;delta=Math.max(delta,d);diff.data[i+k]=Math.min(255,d*4);}
      maximum=Math.max(maximum,delta);if(delta>8)changed++;
      diff.data[i+3]=255;
      const x=(i/4)%a.width,y=Math.floor(i/4/a.width);
      for(const [name,r]of Object.entries(regions))if(x>=r[0]&&x<r[2]&&y>=r[1]&&y<r[3]){const v=regional[name]??={sum:0,pixels:0};v.sum+=delta;v.pixels++;}
    }
    const prefix=`${viewport.width}-${time}`;
    for(const [name,png]of [['original',a],['native',b],['diff',diff]])await writeFile(out+'/'+prefix+'-'+name+'.png',PNG.sync.write(png));
    results.samples.push({width:viewport.width,height:viewport.height,time,originalState:await original.evaluate(()=>({phase:document.querySelector('.scenery-motion').dataset.phase,hidden:document.hidden,frame:document.querySelector('.scene-frame').getBoundingClientRect().toJSON(),canvas:[document.querySelector('.scenery-motion').width,document.querySelector('.scenery-motion').height]})),mae:sum/(a.width*a.height*3),changedOver8Percent:changed/(a.width*a.height)*100,maximum,regional:Object.fromEntries(Object.entries(regional).map(([k,v])=>[k,v.sum/v.pixels]))});
  }
  await original.evaluate(async()=>{document.getElementById('primary').classList.add('pressed');await window.__tick(11300);});
  await native.evaluate(()=>{
    const r=window.__homeScene.manifest.controls.primary,s=Math.min(innerWidth/390,innerHeight/844);
    window.__homeScene.down((innerWidth-390*s)/2+(r.x+r.w/2)*s,(innerHeight-844*s)/2+(r.y+r.h/2)*s);window.__homeScene.render(11300);
  });
  await original.screenshot({path:out+'/'+viewport.width+'-pressed-original.png'});
  await native.screenshot({path:out+'/'+viewport.width+'-pressed-native.png'});
  const route=await native.evaluate(()=>{
    const r=window.__homeScene.manifest.controls.primary;
    const s=Math.min(innerWidth/390,innerHeight/844),x=(innerWidth-390*s)/2+(r.x+r.w/2)*s,y=(innerHeight-844*s)/2+(r.y+r.h/2)*s;
    window.__homeScene.down(x,y);window.__homeScene.render(11000);window.__homeScene.up(x,y);return window.__lastRoute;
  });
  results['touch-'+viewport.width]=route;
  await context.close();
}
await browser.close();
await writeFile(root+'/validation.json',JSON.stringify(results,null,2));
console.log(JSON.stringify(results,null,2));
if(results.errors.length||Object.keys(results).some(k=>k.startsWith('touch-')&&results[k]!=='primary'))process.exitCode=1;
