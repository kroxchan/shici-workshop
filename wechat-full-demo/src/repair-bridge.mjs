import {createViewer} from '../reference/repair-module/src/viewer3d.mjs';
import {RepairModel} from '../reference/repair-module/src/repair-model.mjs';
import {domain} from '../reference/repair-module/src/repair-domain.mjs';
export async function createRepair(host,three,selection,onEvent,saved){
  const rect={left:0,top:116,width:390,height:668},pass=three.pass(rect);
  const app={dataset:{phase:'ready'},classList:{contains:()=>false}};
  const doc={hidden:false,getElementById:id=>id==='app'?app:{getBoundingClientRect:()=>({left:0,top:0,width:390,height:844})},
    createElement:()=>host.createCanvas()};
  const queue=[];let currentTime=performance.now();
  class Observer{constructor(cb){this.cb=cb;}observe(){this.cb();}disconnect(){}}
  const element={clientWidth:390,clientHeight:668,dataset:{},replaceChildren(){},document:doc,
    window:{...(globalThis.window||globalThis),get WorkshopTools(){return (globalThis.window||globalThis).WorkshopTools;},devicePixelRatio:host.dpr||1,matchMedia:()=>({matches:false})},
    ResizeObserver:Observer,requestFrame:cb=>queue.push(cb),
    renderer:pass.renderer,release:()=>pass.release(),performance:{now:()=>currentTime}};
  let viewer;
  try{
    viewer=await createViewer(element,selection);
    const model=new RepairModel(saved); // The actual artifact's domain is now ready.
    let home=false,lastStage='';
    function stage(){
      const key=home?'home':model.step==='finished'?'finished':'work';if(key===lastStage)return;
      lastStage=key;
      const r=home?{left:117.91,top:371.7,width:176.45,height:176.45}:key==='finished'?{left:0,top:160,width:390,height:475}:rect;
      element.clientWidth=r.width;element.clientHeight=r.height;pass.setRect(r);viewer.renderNow();
    }
    viewer.setRepair(model,event=>{stage();onEvent(event);});viewer.setState('work',model.step==='finished',false);stage();
    await viewer.ready;
    return{viewer,model,domain:{count:domain.count,cells:domain.cells,seams:domain.seams},pass,
      setPanMode(value){viewer.setPanMode(value);},
      resetWorkPosition(){viewer.resetWorkPosition();},
      getWorkBounds(){return viewer.getWorkBounds();},
      tick(t){currentTime=t;const q=queue.splice(0);for(const cb of q)cb(t);},
      setHome(value){home=value;stage();viewer.setState(value?'home':'work',model.step==='finished',false);viewer.renderNow();},
      dispatch:(type,p)=>pass.surface.dispatch(type,p),dispose(){queue.length=0;viewer.dispose();}};
  }catch(error){queue.length=0;if(viewer)viewer.dispose();else pass.release();throw error;}
}

export async function createHomeArtifact(host,three,selection){
  const rect={left:117.91,top:371.7,width:176.45,height:176.45},pass=three.pass(rect),queue=[];
  let currentTime=performance.now(),viewer,disposed=false;
  class Observer{constructor(cb){this.cb=cb;}observe(){this.cb();}disconnect(){}}
  const app={dataset:{phase:'ready'},classList:{contains:()=>false}};
  const document={hidden:false,createElement:()=>host.createCanvas(),
    getElementById:id=>id==='app'?app:{getBoundingClientRect:()=>({left:0,top:0,width:390,height:844})}};
  const element={clientWidth:rect.width,clientHeight:rect.height,dataset:{},replaceChildren(){},
    document,window:{...(globalThis.window||globalThis),devicePixelRatio:host.dpr||1,matchMedia:()=>({matches:false})},
    ResizeObserver:Observer,requestFrame:cb=>{if(!disposed)queue.push(cb);},
    renderer:pass.renderer,release:()=>pass.release(),performance:{now:()=>currentTime}};
  try{
    viewer=await createViewer(element,{...selection,displayOnly:true});
    viewer.setState('home',true,false);
    await viewer.ready;
    viewer.renderNow();
    return{viewer,pass,
      tick(t){if(disposed)return;currentTime=t;for(const cb of queue.splice(0))cb(t);},
      dispatch:(type,p)=>pass.surface.dispatch(type,p),
      dispose(){if(disposed)return;disposed=true;queue.length=0;viewer.dispose();}};
  }catch(error){disposed=true;queue.length=0;if(viewer)viewer.dispose();else pass.release();throw error;}
}
