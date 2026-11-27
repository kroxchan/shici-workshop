import * as THREE from 'three';
import {unassociateSRGBA} from './pixel-alpha.mjs';
export function inputSurface(rect){
  const listeners=new Map(),style={},dataset={};
  const listen=(type,cb)=>{if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(cb);};
  const unlisten=(type,cb)=>listeners.get(type)?.delete(cb);
  const root={addEventListener:listen,removeEventListener:unlisten,getRootNode(){return this;}};
  const surface={style,dataset,ownerDocument:root,
    getRootNode:()=>root,getBoundingClientRect:()=>({...rect,right:rect.left+rect.width,bottom:rect.top+rect.height}),
    get clientWidth(){return rect.width;},get clientHeight(){return rect.height;},
    setAttribute(){},setPointerCapture(){},releasePointerCapture(){},hasPointerCapture:()=>true,
    addEventListener:listen,
    removeEventListener:unlisten,
    dispatch(type,p){const e={...p,pageX:p.pageX??p.clientX,pageY:p.pageY??p.clientY,type,target:surface,pointerId:p.pointerId??1,pointerType:p.pointerType||'touch',button:0,buttons:type==='pointerup'?0:1,preventDefault(){},stopPropagation(){}};for(const cb of [...listeners.get(type)||[]])cb(e);},
    setRect(value){Object.assign(rect,value);}};
  return surface;
}
export function installTextures(loadImage){
  THREE.TextureLoader.prototype.load=function(path,onLoad,onProgress,onError){
    const texture=new THREE.Texture();
    loadImage(path).then(image=>{texture.image=image;texture.needsUpdate=true;onLoad?.(texture);},error=>onError?.(error));
    return texture;
  };
}
export function createThreeHost(host){
  const canvas=host.canvas;
  canvas.style??={};canvas.addEventListener??=()=>{};canvas.removeEventListener??=()=>{};
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true});
  if(!gl)throw new Error('本工程需要 WebGL2，当前宿主未提供该接口。');
  const renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:false,antialias:true});
  renderer.setPixelRatio(Math.min(host.dpr,2));renderer.setSize(host.width,host.height,false);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  installTextures(host.loadImage);
  const passes=new Set(),scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,2);
  const ui=host.createCanvas();
  function sizeUI(){ui.width=Math.round(host.width*Math.min(host.dpr,2));ui.height=Math.round(host.height*Math.min(host.dpr,2));}
  sizeUI();
  const uiTexture=new THREE.CanvasTexture(ui);uiTexture.colorSpace=THREE.SRGBColorSpace;
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial({map:uiTexture,toneMapped:false,depthTest:false}));
  scene.add(quad);
  function pass(rect,exposure=.88){
    const surface=inputSurface({...rect}),target=new THREE.WebGLRenderTarget(Math.ceil(rect.width*Math.min(host.dpr,2)),Math.ceil(rect.height*Math.min(host.dpr,2)),{depthBuffer:true,samples:Math.min(4,renderer.capabilities.maxSamples||0)});
    target.texture.colorSpace=THREE.SRGBColorSpace;
    const readCanvas=host.createCanvas(),read=readCanvas.getContext('2d');
    let width=rect.width,height=rect.height,ratio=Math.min(host.dpr,2),clear=new THREE.Color(0),alpha=0,bytes,frame=0,readFrame=-1;
    const facade=new Proxy({shared:renderer,domElement:surface,toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:exposure,
      setPixelRatio(r){ratio=r;},setClearColor(color,a=1){clear.set(color);alpha=a;},
      setSize(w,h){width=w;height=h;target.setSize(Math.ceil(w*ratio),Math.ceil(h*ratio));},
      render(s,c){
        const old={target:renderer.getRenderTarget(),color:renderer.getClearColor(new THREE.Color()),alpha:renderer.getClearAlpha(),exposure:renderer.toneMappingExposure,mapping:renderer.toneMapping};
        try{renderer.setRenderTarget(target);renderer.setClearColor(clear,alpha);renderer.toneMapping=this.toneMapping;renderer.toneMappingExposure=this.toneMappingExposure;renderer.clear();renderer.render(s,c);frame++;}
        finally{renderer.setRenderTarget(old.target);renderer.setClearColor(old.color,old.alpha);renderer.toneMappingExposure=old.exposure;renderer.toneMapping=old.mapping;}
      },
      dispose(){}},{get:(o,k)=>k in o?o[k]:typeof renderer[k]==='function'?renderer[k].bind(renderer):renderer[k]});
    // Pixels are only read for the approved Canvas2D occlusion stack. The screen
    // itself remains one WebGL2 context; no canvas is switched between APIs.
    function image(){
      if(readFrame===frame)return readCanvas;
      const w=target.width,h=target.height;
      if(readCanvas.width!==w||readCanvas.height!==h){readCanvas.width=w;readCanvas.height=h;bytes=new Uint8Array(w*h*4);}
      bytes??=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,bytes);
      const data=read.createImageData(w,h);
      for(let y=0;y<h;y++)data.data.set(bytes.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
      unassociateSRGBA(data.data);
      read.putImageData(data,0,0);readFrame=frame;return readCanvas;
    }
    const p={renderer:facade,surface,image,target,setRect:r=>surface.setRect(r),release(){target.dispose();passes.delete(p);}};
    passes.add(p);return p;
  }
  function present(){
    uiTexture.needsUpdate=true;renderer.setRenderTarget(null);renderer.setClearColor('#fbf3d8',1);renderer.toneMapping=THREE.NoToneMapping;
    renderer.render(scene,camera);
  }
  return{renderer,ui,context:ui.getContext('2d'),pass,present,resize(width,height,dpr){host.width=width;host.height=height;host.dpr=dpr;renderer.setPixelRatio(Math.min(dpr,2));renderer.setSize(width,height,false);sizeUI();},
    inspect:()=>({contexts:1,api:'webgl2',passes:passes.size,samples:[...passes].map(p=>p.target.samples),renderSizes:[...passes].map(p=>({width:p.target.width,height:p.target.height}))}),dispose(){for(const p of [...passes])p.release();uiTexture.dispose();quad.geometry.dispose();quad.material.dispose();renderer.dispose();}};
}
