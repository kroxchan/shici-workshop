import {createApp} from './app.mjs';
import {createImageLoader} from './image-loader.mjs';
import packageConfig from '../game.json';
import {createNativeFriends} from './native-friends.mjs';
const canvas=GameGlobal.__mainCanvas,info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync();
const fs=wx.getFileSystemManager(),readJSON=p=>Promise.resolve(JSON.parse(fs.readFileSync(p,'utf8')));
const diagnosticPath=wx.env?.USER_DATA_PATH && wx.getSystemInfoSync().platform==='devtools'
  ? wx.env.USER_DATA_PATH+'/shici-runtime-diagnostic.json' : null;
function diagnostic(phase,details={}){
  if(!diagnosticPath)return;
  try{fs.writeFileSync(diagnosticPath,JSON.stringify({phase,time:new Date().toISOString(),...details}),'utf8');}
  catch(error){console.warn('[full-demo:diagnostic]',error);}
}
diagnostic('starting');
const loadedPackages=new Map();
function ensurePackage(name){
  if(!loadedPackages.has(name)){
    const pending=new Promise((resolve,reject)=>wx.loadSubpackage({name,success:resolve,fail:reject}));
    loadedPackages.set(name,pending);pending.catch(()=>{if(loadedPackages.get(name)===pending)loadedPackages.delete(name);});
  }
  return loadedPackages.get(name);
}
async function readImage(path){
  if(path.startsWith('packages/'))await ensurePackage(path.split('/')[1]);
  return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error('Image failed: '+path));i.src=path;});
}
const packageNames=['home','ui','art','audio'];
async function start(){
  for(const name of packageNames)await ensurePackage(name);
  for(const p of packageConfig.subpackages||[])if(p.name.startsWith('audio-'))await ensurePackage(p.name);
  const art=await readJSON('packages/art/manifest.json');
  const createCanvas=()=>GameGlobal.__shiciHost.createCanvas();
  const loadImage=createImageLoader({readImage,createCanvas,aliases:art.images,recipes:art.imageRecipes});
  window.__ARTIFACT_TEXTURES=art.textures;
  window.__COLLECTION_ART={'workshop-coherent.jpg':'packages/home/background-source.jpg'};
  window.__COLLECTION_ASSETS=Object.fromEntries(art.catalog.rewards.map(r=>[r.file,'packages/art/'+r.id+'.png']));
  window.__COLLECTION_EMPTY_START=true;window.__COLLECTION_INITIAL_COINS=120;window.__COLLECTION_STORAGE_KEY='shici-full-native-collection';
  const friends=createNativeFriends(wx);
  const devtools=wx.getSystemInfoSync?.().platform==='devtools';
  if(devtools)void friends.probeReadOnly().then(result=>{
    try{fs.writeFileSync(wx.env.USER_DATA_PATH+'/shici-friends-main-probe.json',
      JSON.stringify({time:new Date().toISOString(),capability:friends.capability(),result}),'utf8');}
    catch(error){console.info('[shici-friends-main-probe]',result);}
  });
  const app=await createApp({canvas,width:info.windowWidth,height:info.windowHeight,dpr:info.pixelRatio||1,friends,
    createCanvas,loadImage,readJSON,storage:wx,
    createAudio:path=>{const a=wx.createInnerAudioContext();a.src=path;return a;},
    vibrate:()=>wx.vibrateShort({type:'light'}),
    openReference:url=>new Promise(resolve=>wx.setClipboardData({data:url,success:()=>resolve('馆藏资料链接已复制，可在浏览器打开。'),fail:()=>resolve('链接未能复制，请重试。')})),
    keyboard:value=>new Promise(resolve=>{
      const finish=e=>{wx.offKeyboardConfirm(finish);wx.offKeyboardComplete(finish);wx.hideKeyboard();resolve(e.value);};
      wx.onKeyboardConfirm(finish);wx.onKeyboardComplete(finish);
      wx.showKeyboard({defaultValue:String(value),maxLength:6,multiple:false,confirmHold:false,confirmType:'done',fail:()=>resolve(null)});
    })});
  GameGlobal.__fullDemo=app;GameGlobal.__gameState=()=>app.inspect();GameGlobal.__repairPoints=()=>app.repair?.viewer.getRepairPoints();
  const touches=e=>e.changedTouches?.length?e.changedTouches:e.touches||[];
  wx.onTouchStart(e=>{for(const p of touches(e))app.down(p.clientX,p.clientY,p.identifier);});
  wx.onTouchMove(e=>{for(const p of touches(e))app.move(p.clientX,p.clientY,p.identifier);});
  wx.onTouchEnd(e=>{for(const p of touches(e))app.up(p.clientX,p.clientY,p.identifier);});
  wx.onTouchCancel(e=>{for(const p of touches(e))app.up(p.clientX,p.clientY,p.identifier,true);});
  wx.onHide(()=>app.pause());wx.onShow(()=>{app.resume();if(!devtools)void friends.reconcileRevocations();});wx.onWindowResize?.(e=>app.resize(e.windowWidth,e.windowHeight,info.pixelRatio||1));
  let renderedFrames=0;
  function frame(t){
    try{app.tick(t);if(++renderedFrames===3)diagnostic('ready',{renderedFrames,state:app.inspect()});}
    catch(error){diagnostic('failed',{error:error.stack||String(error),renderedFrames});throw error;}
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  console.info('[full-demo:ready]',app.inspect());
  diagnostic('ready',{state:app.inspect()});
}
start().catch(e=>{diagnostic('failed',{error:e.stack||String(e)});console.error('[full-demo:failed]',e);});
