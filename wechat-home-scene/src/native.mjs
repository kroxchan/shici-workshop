import {createHome} from './renderer.mjs';
const canvas=wx.createCanvas(),info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync();
function loadImage(path){
  return new Promise((resolve,reject)=>{const image=wx.createImage();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('Image failed: '+path));image.src=path;});
}
wx.loadSubpackage({name:'home',success:async()=>{
  try{
    const fs=wx.getFileSystemManager(),manifest=JSON.parse(fs.readFileSync('packages/home/manifest.json','utf8'));
    const scene=await createHome({canvas,width:info.windowWidth,height:info.windowHeight,dpr:info.pixelRatio||1,createCanvas:()=>wx.createCanvas(),loadImage,onRoute:id=>console.info('[home:route]',id)},manifest);
    GameGlobal.__homeScene=scene;
    const touch=e=>e.changedTouches?.[0]||e.touches?.[0];
    wx.onTouchStart(e=>{const p=touch(e);if(p)scene.down(p.clientX,p.clientY);});
    wx.onTouchEnd(e=>{const p=touch(e);if(p)scene.up(p.clientX,p.clientY);});
    wx.onTouchCancel(e=>{const p=touch(e);scene.up(p?.clientX||0,p?.clientY||0,true);});
    wx.onHide(()=>scene.pause(performance.now()));
    wx.onShow(()=>scene.resume(performance.now()));
    wx.onWindowResize?.(e=>scene.resize(e.windowWidth,e.windowHeight,info.pixelRatio||1));
    function frame(t){scene.tick(t);requestAnimationFrame(frame);}requestAnimationFrame(frame);
    console.info('[home:ready]',manifest.sourceSha256);
  }catch(error){console.error('[home:failed]',error);}
},fail:error=>console.error('[home:subpackage-failed]',error)});
