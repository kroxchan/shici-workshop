import {createRequire} from 'node:module';
const require=createRequire('/Users/bytedance/.local/share/dsh-game-studio/package.json');
const {chromium}=require('playwright-core');
const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage({viewport:{width:390,height:844},isMobile:true});
await p.goto('http://127.0.0.1:8770/asset-demo/拾瓷工坊-原布局素材接入Demo.html');
await p.waitForFunction(()=>window.__gameState?.().phase==='ready');
await p.addStyleTag({content:`
html,body,.layout,.app{background:transparent!important}
.scene-frame *{visibility:hidden!important}
.bird-one,.bird-one *{visibility:visible!important}
.bird-one{offset-path:none!important;animation:none!important;left:8px!important;top:8px!important;scale:1!important;opacity:1!important;}
`});
await p.evaluate(()=>{
  for(const a of document.getAnimations()){a.pause();a.currentTime=0;}
});
console.log(await p.evaluate(()=>['.scene-frame','.scene-body','.world','.bird-layer','.bird-one','.bird-one svg','.bird-one path'].map(s=>{
 const e=document.querySelector(s),r=e.getBoundingClientRect(),c=getComputedStyle(e);return{s,x:r.x,y:r.y,w:r.width,h:r.height,visibility:c.visibility,opacity:c.opacity,display:c.display,clip:c.clipPath,transform:c.transform,offset:c.offsetPath};
})));
await p.screenshot({path:'/tmp/shici-home-validation/bird-probe.png',omitBackground:true});
await b.close();
