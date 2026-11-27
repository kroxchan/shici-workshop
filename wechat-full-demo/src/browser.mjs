import {createApp} from './app.mjs';
import {createImageLoader} from './image-loader.mjs';
async function start(){
const canvas=document.getElementById('game');
function fit(){
  const width=Math.min(390,innerWidth,innerHeight*390/844),height=width*844/390;
  canvas.style.width=width+'px';canvas.style.height=height+'px';
  return {width,height};
}
const size=fit();
const art=await (await fetch('./packages/art/manifest.json')).json();
const loadImage=createImageLoader({createCanvas:()=>document.createElement('canvas'),aliases:art.images,recipes:art.imageRecipes,
  readImage:path=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('Image failed: '+path));i.src=path;})});
window.__ARTIFACT_TEXTURES=art.textures;
window.__COLLECTION_EMPTY_START=true;window.__COLLECTION_INITIAL_COINS=120;window.__COLLECTION_STORAGE_KEY='shici-full-native-collection';
window.__COLLECTION_ART={'workshop-coherent.jpg':'packages/home/background-source.jpg'};
window.__COLLECTION_ASSETS=Object.fromEntries(art.catalog.rewards.map(r=>[r.file,'packages/art/'+r.id+'.png']));
const app=await createApp({
  canvas,...size,dpr:devicePixelRatio,createCanvas:()=>document.createElement('canvas'),loadImage,
  readJSON:async p=>(await fetch('./'+p)).json(),storage:localStorage,
  createAudio:path=>{const a=new Audio(path);return a;},
  vibrate:n=>navigator.vibrate?.(n),
  keyboard:async value=>window.prompt('我的底价（1～999999 文）',value),
  openReference:url=>{window.open(url,'_blank','noopener,noreferrer');return '已打开馆藏资料。';},
});
window.__gameState=()=>app.inspect();window.__repairPoints=()=>app.repair?.viewer.getRepairPoints();
window.__fullDemo=app;
const point=e=>{const r=canvas.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top,e.pointerId];};
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);app.down(...point(e));});
canvas.addEventListener('pointermove',e=>app.move(...point(e)));
canvas.addEventListener('pointerup',e=>app.up(...point(e)));
canvas.addEventListener('pointercancel',e=>app.up(...point(e),true));
addEventListener('resize',()=>{const s=fit();app.resize(s.width,s.height,devicePixelRatio);});
document.addEventListener('visibilitychange',()=>document.hidden?app.pause():app.resume());
function frame(t){app.tick(t);requestAnimationFrame(frame);}requestAnimationFrame(frame);
document.getElementById('loading')?.remove();
}
start().catch(error=>{console.error('[full-demo:failed]',error);document.getElementById('loading').textContent='工坊加载失败：'+error.message;});
