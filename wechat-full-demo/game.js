GameGlobal.__shiciHost=(()=>{
const shim={};
shim.window=shim;
shim.performance=GameGlobal.performance||(wx.getPerformance?wx.getPerformance():{now:Date.now});
shim.structuredClone=GameGlobal.structuredClone?GameGlobal.structuredClone.bind(GameGlobal):((value)=>JSON.parse(JSON.stringify(value)));
shim.createCanvas=()=>{
  const canvas=wx.createCanvas(),getContext=canvas.getContext.bind(canvas);
  canvas.getContext=(kind,...args)=>{
    const context=getContext(kind,...args);
    if(kind==='2d'&&context?.roundRect&&!context.__shiciRoundRect){
      const roundRect=context.roundRect.bind(context);
      context.roundRect=(x,y,w,h,r=0)=>roundRect(x,y,w,h,typeof r==='number'?[r]:r);
      context.__shiciRoundRect=true;
    }
    return context;
  };
  return canvas;
};
GameGlobal.__mainCanvas=shim.createCanvas();
const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync();
shim.devicePixelRatio=info.pixelRatio||1;
shim.innerWidth=info.windowWidth;
shim.innerHeight=info.windowHeight;
shim.addEventListener=()=>{};
shim.removeEventListener=()=>{};
shim.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
shim.navigator={vibrate:()=>{}};
shim.parent=shim;
shim.localStorage={get length(){return wx.getStorageInfoSync().keys.length;},key:n=>wx.getStorageInfoSync().keys[n],getItem:k=>wx.getStorageSync(k)||null,setItem:(k,v)=>wx.setStorageSync(k,v),removeItem:k=>wx.removeStorageSync(k)};
shim.document={hidden:false,createElement:()=>shim.createCanvas(),createElementNS:()=>shim.createCanvas(),addEventListener(){},removeEventListener(){}};
shim.Image=function(){
  const image=wx.createImage();let loaded=false,resolve,reject,onload,onerror;
  const ready=new Promise((a,b)=>{resolve=a;reject=b;});ready.catch(()=>{});
  const success=e=>{loaded=true;resolve(image);onload?.(e);},failure=e=>{reject(e);onerror?.(e);};
  image.onload=success;image.onerror=failure;
  Object.defineProperties(image,{
    onload:{configurable:true,get:()=>success,set:v=>{onload=v;}},
    onerror:{configurable:true,get:()=>failure,set:v=>{onerror=v;}},
    complete:{configurable:true,get:()=>loaded},
    naturalWidth:{configurable:true,get:()=>image.width},
    naturalHeight:{configurable:true,get:()=>image.height}
  });
  image.decode=()=>ready;return image;
};
// Adapters also use globalThis.Image/window; keep their writes off the host.
const actualGlobal=globalThis;
shim.wx=wx;
shim.globalThis=new Proxy(shim,{
  get:(target,key)=>key in target?target[key]:Reflect.get(actualGlobal,key,actualGlobal)
});
return shim;
})();

require('./runtime.js');
