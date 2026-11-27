import {createRuntime,ToolFeedback} from './platform/runtime.mjs';
import {GameRenderer} from './render/renderer.mjs';
import {GameUI} from './scenes/ui.mjs';
import {GameStore} from './core/store.mjs';
import * as config from './core/config.mjs';
import manifest from './assets/manifest.json';
import catalog from '../art-library/catalog.json';
import {RepairSession} from './repair/session.mjs';
import {RepairInput} from './repair/input.mjs';

const runtime=createRuntime();
const store=new GameStore({storage:runtime.storage,random:Math.random,now:Date.now});
const renderer=new GameRenderer(runtime),feedback=new ToolFeedback(runtime);
const images={};
const state={scene:'home',data:store.data,session:null,items:catalog.items,
  markets:config.MARKETS,gradeNames:config.GRADE_NAMES||['寻常','精良','珍品','稀世','传世'],
  selectedGrade:1,selectedRecord:null,selectedLot:null,reserve:'100',bids:[],auctionResult:null,
  toast:'',loading:true,transition:0,opening:0,pointer:null,collectionPage:0};
let session=null,loadedKey=null,lastSave=0,toastUntil=0,paused=false,sceneChange=0,loadSequence=0;
const ui=new GameUI(renderer,images,action);
const input=new RepairInput(renderer,()=>state.scene==='repair'?session:null,{feedback,changed:save});

function toast(text){state.toast=text||'';toastUntil=runtime.now()+3500;}
function result(value){state.data=store.data;if(value?.message)toast(value.message);return value?.ok;}
function save(force=false){
  if(!session||!store.data.active||store.data.active.completed)return;
  const time=runtime.now();
  if(force||time-lastSave>900){
    const out=store.saveRepair(session.snapshot());lastSave=time;
    if(!out.ok)toast(out.message);
  }
  if(session.step==='finished'&&!store.data.active.completed){
    const saved=store.saveRepair(session.snapshot());
    if(saved.ok){
      const out=store.completeRepair();result(out);
      if(out.ok){input.cancel();renderer.enter('finished');toast('修好了，已记入图鉴。去看看这件旧物的身价吧。');}
    }else toast(saved.message);
  }
  state.data=store.data;
}
function scene(next){
  input.cancel();save(true);state.selectedLot=null;
  const ticket=++sceneChange;state.transition=1;
  // Change the camera only under the paper cover; avoid the old plate flash.
  setTimeout(()=>{
    if(ticket!==sceneChange)return;
    state.scene=next;
    renderer.enter(next==='home'?'home':next==='repair'?(session?.step==='finished'?'finished':'work'):'detail');
    state.enteredAt=runtime.now();state.transition=2;
  },180);
  setTimeout(()=>{if(ticket===sceneChange)state.transition=0;},540);
}
async function loadArtifact(itemId,grade,seed=1,saved=null){
  const sequence=++loadSequence,key=`${itemId}_G${grade}_${seed}`;
  state.loading=true;input.cancel();
  try{
    const variant=manifest.variants[`${itemId}_G${grade}`];
    if(!variant)throw new Error('这件器物的素材尚未完整，请返回工坊');
    await runtime.loadPackage(variant.package);
    const textureImages={};
    await Promise.all(['outer','inner','lid'].map(async side=>{
      const path=variant[side];if(path)textureImages[side]=await runtime.image(path);
    }));
    if(sequence!==loadSequence)return false;
    const geometry=renderer.load(itemId,grade,seed,textureImages);
    session=new RepairSession(geometry,saved);state.session=session;loadedKey=key;
    renderer.enter(state.scene==='home'?'home':state.scene==='detail'?'detail':session.step==='finished'?'finished':'work');
    renderer.layout(session,0,false);return true;
  }catch(error){toast(error.message);console.error(error);return false;}
  finally{if(sequence===loadSequence)state.loading=false;}
}
async function activeArtifact(){
  const active=store.data.active;if(!active)return false;
  const key=`${active.itemId}_G${active.grade}_${active.seed}`;
  if(loadedKey!==key||!session)return loadArtifact(active.itemId,active.grade,active.seed,active.repair);
  return true;
}
async function action(raw){
  const a=typeof raw==='string'?{type:raw}:raw||{};
  const type=a.type||a.action;
  if(state.loading&&type!=='home')return;
  switch(type){
    case 'home':
      if(store.data.active)await activeArtifact();
      else if(loadedKey!=='C001_G1_1')await loadArtifact('C001',1,1);
      scene('home');break;
    case 'repair':
      if(!store.data.active&&!result(store.startFree()))break;
      if(await activeArtifact())scene('repair');break;
    case 'markets':scene(store.data.visit?'market':'markets');break;
    case 'enterMarket':
      if(result(store.enterMarket(a.id||a.marketId)))scene('market');break;
    case 'market':scene(store.data.visit?'market':'markets');break;
    case 'nextStall':
      if(store.data.visit)result(store.moveStall((store.data.visit.stallIndex+1)%4));break;
    case 'stall':result(store.moveStall(a.index));break;
    case 'lot':state.selectedLot=a.id||a.lotId;break;
    case 'closeLot':state.selectedLot=null;break;
    case 'buy':
      if(result(store.buy(a.id||a.lotId||state.selectedLot))){
        state.selectedLot=null;
        if(await activeArtifact())scene('repair');
      }break;
    case 'leaveMarket':if(result(store.leaveMarket()))scene('home');break;
    case 'collection':state.collectionPage=0;scene('collection');break;
    case 'grade':state.selectedGrade=Number(a.n??a.grade??a.id);state.collectionPage=0;break;
    case 'collectionPage':state.collectionPage=Math.max(0,Number(a.page)||0);break;
    case 'rewardPage':state.rewardPage=Math.max(0,Number(a.page)||0);break;
    case 'detail':{
      const id=a.id||a.itemId,record=store.data.records.find(r=>(r.itemId||r.id)===id);
      if(!record)break;
      state.selectedRecord=record;
      if(await loadArtifact(id,record.bestGrade||record.best,1))scene('detail');break;
    }
    case 'rewards':state.rewards=store.rewards();scene('rewards');break;
    case 'claim':
      result(store.claim([a.id]));state.rewards=store.rewards();break;
    case 'claimAll':
      result(store.claim(store.rewards().filter(r=>r.ready&&!r.claimed).map(r=>r.id)));
      state.rewards=store.rewards();break;
    case 'turn':
      if(session?.step==='clean'){session.turn();save(true);}
      else renderer.mount.rotation.y+=Math.PI/2;
      break;
    case 'flip':renderer.mount.rotation.x+=Math.PI;break;
    case 'auction':
      if(!store.data.active?.completed){toast('先把手里的旧物修好');break;}
      await activeArtifact();state.reserve=String(store.data.active.onboarding?config.ONBOARDING.reserve:store.data.active.suggestedReserve||32);
      {
        const active=store.data.active,value=config.VALUES[active.grade-1];
        state.valuation=[Math.round(value*.9),Math.round(value*1.1)];
        state.buyerReasons=catalog.items.find(i=>i.id===active.itemId)?.buyers||[];
      }
      state.bids=[];state.auctionResult=null;scene('auction');break;
    case 'digit':
      if(state.auctionResult)break;
      state.reserve=(state.reserve==='0'?'':state.reserve)+String(a.n??a.digit??a.id);
      state.reserve=state.reserve.slice(0,6);break;
    case 'backspace':state.reserve=state.reserve.slice(0,-1)||'0';break;
    case 'submitAuction':{
      if(state.auctionRunning)break;
      const out=store.auction(Number(state.reserve));state.data=store.data;
      if(!out.ok){toast(out.message);break;}
      state.auctionRunning=true;
      const bids=out.bids||out.rounds||[];
      state.bids=[];
      for(let i=0;i<bids.length;i++){
        await new Promise(resolve=>setTimeout(resolve,420));
        state.bids.push(bids[i]);
      }
      state.auctionResult=out;state.auctionRunning=false;
      toast(out.message);
      break;
    }
    case 'retryAuction':state.auctionResult=null;state.bids=[];break;
    case 'sound':feedback.enabled=!feedback.enabled;if(!feedback.enabled)feedback.stop();toast(feedback.enabled?'摩擦声已开启':'摩擦声已关闭');break;
    case 'replayOpening':state.opening=0;openingAt=runtime.now();break;
    case 'back':
      if(state.scene==='detail')scene('collection');
      else if(state.scene==='market')state.selectedLot?state.selectedLot=null:scene('markets');
      else scene('home');
      break;
  }
  state.data=store.data;
}

let buttonDown=null,detailPointer=null;
function logical(event){
  const touch=event.changedTouches?.[0]||event.touches?.[0]||event;
  return renderer.logical(touch.clientX??touch.x,touch.clientY??touch.y);
}
function down(event){
  if(paused||state.loading||state.transition||state.opening<1)return;
  event.preventDefault?.();
  const p=logical(event);buttonDown=ui.hit(p.x,p.y);
  if(buttonDown)return;
  if(state.scene==='repair')input.down(p,runtime.now());
  else if(['detail','auction'].includes(state.scene))detailPointer=p;
  else if(state.scene==='collection')detailPointer=p;
}
function move(event){
  const p=logical(event);
  if(buttonDown)return;
  if(state.scene==='repair'){input.move(p,runtime.now());state.pointer=input.pointer;}
  else if(detailPointer&&['detail','auction'].includes(state.scene)){
    renderer.mount.rotation.y+=(p.x-detailPointer.x)*.012;
    renderer.mount.rotation.x+=(p.y-detailPointer.y)*.01;detailPointer=p;
  }
}
function up(event){
  const p=logical(event);
  if(buttonDown){
    const hit=ui.hit(p.x,p.y);
    if(hit&&JSON.stringify(hit)===JSON.stringify(buttonDown))action(hit);
  }else if(state.scene==='repair')input.up(p,runtime.now());
  else if(state.scene==='collection'&&detailPointer&&Math.abs(p.x-detailPointer.x)>36){
    state.selectedGrade=Math.max(1,Math.min(5,state.selectedGrade+(p.x<detailPointer.x?1:-1)));state.collectionPage=0;
  }
  buttonDown=null;detailPointer=null;state.pointer=null;
}
function cancel(){buttonDown=null;detailPointer=null;input.cancel();state.pointer=null;}
// Adapter emits pointer events from native wx touch; binding both would duplicate transactions.
runtime.screen.addEventListener('pointerdown',down);
runtime.screen.addEventListener('pointermove',move);
runtime.screen.addEventListener('pointerup',up);
runtime.screen.addEventListener('pointercancel',cancel);
runtime.onHide(()=>{paused=true;cancel();save(true);});
runtime.onShow(()=>{paused=false;lastFrame=runtime.now();});
if(!runtime.wechat)addEventListener('resize',()=>{
  runtime.width=innerWidth;runtime.height=innerHeight;renderer.resize();
});
let openingAt=runtime.now(),lastFrame=openingAt;
function frame(t){
  runtime.frame(frame);
  if(paused)return;
  const dt=Math.min(.05,Math.max(0,(t-lastFrame)/1000));lastFrame=t;
  state.opening=Math.min(1,(t-openingAt)/2300);
  state.data=store.data;state.session=session;state.pointer=input.pointer;
  if(t>toastUntil)state.toast='';
  feedback.tick();
  renderer.layout(session,dt);
  ui.draw(state,t,dt);
  renderer.background.texture.needsUpdate=true;renderer.foreground.texture.needsUpdate=true;
  renderer.render(['home','repair','detail','auction'].includes(state.scene)&&!state.loading);
}
async function start(){
  // Small UI sprites first; grade textures stay in their category subpackages.
  await Promise.all([...manifest.art,...Object.values(manifest.thumbnails),...Object.values(manifest.rewards)].map(async path=>{
    const url=path.startsWith('assets/')?path:`assets/${path}`;
    try{
      const image=await runtime.image(url);
      images[url.split('/').pop()]=path.includes('thumb-')?thumbnail(image):image;
    }
    catch(error){console.error(error);throw error;}
  }));
  const active=store.data.active;
  if(active)await loadArtifact(active.itemId,active.grade,active.seed,active.repair);
  else await loadArtifact('C001',1,1);
  openingAt=runtime.now();
}
function thumbnail(image){
  // Remove only the connected white backdrop, preserving white ceramic bodies.
  const w=image.width,h=image.height,canvas=runtime.canvas(w,h),c=canvas.getContext('2d');
  c.drawImage(image,0,0);
  const pixels=c.getImageData(0,0,w,h),data=pixels.data,seen=new Uint8Array(w*h),queue=new Uint32Array(w*h);
  let head=0,tail=0;
  const add=i=>{
    if(i<0||i>=w*h||seen[i])return;
    seen[i]=1;
    if(data[i*4]>=246&&data[i*4+1]>=246&&data[i*4+2]>=246)queue[tail++]=i;
  };
  for(let x=0;x<w;x++){add(x);add((h-1)*w+x);}
  for(let y=0;y<h;y++){add(y*w);add(y*w+w-1);}
  while(head<tail){
    const i=queue[head++];data[i*4+3]=0;
    if(i%w)add(i-1);if(i%w<w-1)add(i+1);add(i-w);add(i+w);
  }
  c.putImageData(pixels,0,0);return canvas;
}
runtime.frame(frame);
start().catch(error=>{state.loading=false;toast('素材加载失败，请重新打开；已有存档会保留。');console.error(error);});
// Readable diagnostics are opt-in, omitted from native gameplay.
if(!runtime.wechat&&new URLSearchParams(location.search).has('qa')){
  globalThis.__shici={store,renderer,state,input,action,loadArtifact,
    snapshot:()=>({data:store.data,step:session?.step,progress:session?.progress,face:session?.face,active:session?.active})};
}
