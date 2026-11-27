import {disposeArtifact} from '../reference/art-library/src/models.mjs';
import {inputSurface} from './three-host.mjs';
// Reuse the frozen collection's cabinet paint routine and artifact placement.
import {CollectionRoom,ArtifactViewer} from '../reference/collection-demo/src/room.mjs';
import {detailRecord} from '../reference/collection-demo/src/collection-records.mjs';
import {friendView} from './reference/friend-view.mjs';
import catalog from './reference/catalog.mjs';
function nativeHost(host,pass,paint){
  const queue=[];let currentTime=performance.now(),disposed=false;
  const element=()=>{
    const value=inputSurface({left:0,top:0,width:390,height:844}),attributes={};
    value.hidden=false;value.children=[];
    value.setAttribute=(key,v)=>{attributes[key]=String(v);};
    value.getAttribute=key=>attributes[key]??null;
    value.replaceChildren=(...children)=>{value.children=children;};
    value.append=(...children)=>value.children.push(...children);
    return value;
  };
  const document={hidden:false,createElement:tag=>tag==='canvas'?host.createCanvas():element(),
    getElementById:id=>id==='painted-room'?paint:null};
  const events=element(),source=globalThis.window||globalThis;
  const window={devicePixelRatio:host.dpr||1,parent:source.parent||source,
    matchMedia:query=>source.matchMedia?.(query)||{matches:false},
    addEventListener:events.addEventListener,removeEventListener:events.removeEventListener};
  class Observer{constructor(cb){this.cb=cb;}observe(){this.cb();}disconnect(){}}
  return{renderer:pass.renderer,paint,document,window,ResizeObserver:Observer,
    performance:{now:()=>currentTime},element,
    image(path){
      const img=new globalThis.Image();
      img.src=source.__COLLECTION_ART?.[path]||'packages/home/background-source.jpg';
      return img;
    },
    loadSkin:theme=>host.loadImage(`packages/art/cabinet-${theme}.png`),
    requestFrame:cb=>{if(!disposed)queue.push(cb);},
    tick(t){if(disposed)return;currentTime=t;for(const cb of queue.splice(0))cb(t);},
    dispose(){disposed=true;queue.length=0;}};
}
export function createCollection(host,three,ledger,onItem,onSwipe,options={}){
  const pass=three.pass({left:0,top:0,width:390,height:844},.95),paint=host.createCanvas();
  const native=nativeHost(host,pass,paint),labels=native.element();
  const state=structuredClone(options.snapshot||ledger.collectionSnapshot());
  native.state=state;native.friendMode=Boolean(options.friendMode);
  let room;
  try{room=new CollectionRoom(pass.surface,labels,onItem,native);}
  catch(error){native.dispose();pass.release();throw error;}
  room.onSwipe=onSwipe;
  room.setTheme(state.theme||'original');
  return{room,labels,pass,paint,state,readOnly:native.friendMode,tick:native.tick,
    sync(snapshot){
      if(native.friendMode||room.disposed)return false;
      Object.assign(state,structuredClone(snapshot||ledger.collectionSnapshot()));
      room.refresh();room.setTheme(state.theme||'original');return true;
    },
    dispose(){
      if(room.disposed)return;
      room.disposed=true;room.paused=true;native.dispose();
      room.window.removeEventListener('message',room.onVisibility);
      for(const a of room.artifacts)disposeArtifact(a);
      for(const e of room.entries)e.mount.traverse(object=>{
        if(object.userData.cabinetShadow){object.geometry.dispose();object.material.dispose();}
      });
      room.artifacts=[];room.entries=[];room.skins.clear();labels.replaceChildren();pass.release();
    }};
}
export function createFriendCollection(host,three,view,onItem,onSwipe){
  if(!view||!Array.isArray(view.records)||!view.records.every(r=>r.id===`PUBLIC-${r.itemId}`))
    throw new TypeError('A validated public friend view is required');
  const safe=friendView({name:view.name},{
    v:1,theme:view.theme,items:view.records.map(r=>[r.itemId,r.grade]),featured:[]
  },catalog);
  if(!safe)throw new TypeError('Invalid public friend view');
  const room=createCollection(host,three,null,onItem,onSwipe,{snapshot:safe,friendMode:true});
  Object.freeze(room.state.records);
  for(const record of room.state.records)Object.freeze(record);
  Object.freeze(room.state.claimed);Object.freeze(room.state);
  return room;
}
export function createDetail(host,three){
  const pass=three.pass({left:0,top:165,width:390,height:270},1.25),native=nativeHost(host,pass);
  let viewer,disposed=false;
  try{viewer=new ArtifactViewer(pass.surface,native);}
  catch(error){native.dispose();pass.release();throw error;}
  return{viewer,pass,tick:native.tick,
    show:(id,grade,condition=null,recordId='')=>disposed?false:viewer.show(id,grade,condition,recordId),
    showRecord(records,itemId,grade,recordId){
      if(disposed)return false;
      const record=detailRecord(records.filter(r=>r.itemId===itemId),grade,recordId);
      if(!record)return null;
      viewer.show(itemId,record.grade,record.condition??null,record.id);return record;
    },
    dispose(){
    if(disposed)return;disposed=true;viewer.disposed=true;native.dispose();viewer.close();viewer.observer.disconnect();
    if(viewer.artifact)disposeArtifact(viewer.artifact);viewer.artifact=null;pass.release();
  }};
}
