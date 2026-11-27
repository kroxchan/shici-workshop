import {createAudioEngine} from './engine.mjs';

const audio=createAudioEngine({assets:window.__WORKSHOP_AUDIO_ASSETS||{}});
window.WorkshopAudio=audio;
window.__workshopAudio=audio.inspect;
window.addEventListener('workshop-finish-reveal',e=>{void audio.reveal(e.detail);});
window.addEventListener('workshop-finish-reveal-cancel',()=>audio.cancelReveal());
window.addEventListener('workshop-album-open',()=>{void audio.play('album_open');});
void audio.setActive(!document.hidden);
audio.prepare();
// Keep the existing repair sound preference and the new mixer in agreement.
try{
  const old=JSON.parse(localStorage.getItem('shici-feedback-v1'))||{};
  localStorage.setItem('shici-feedback-v1',JSON.stringify({...old,sound:audio.inspect().preferences.sound}));
}catch{}

const unlock=()=>{void audio.unlock();};
document.addEventListener('pointerdown',unlock,{passive:true,capture:true});
document.addEventListener('keydown',e=>{if(['Enter',' ','ArrowLeft','ArrowRight'].includes(e.key))unlock();},{capture:true});
document.addEventListener('click',e=>{
  const button=e.target.closest?.('button,[role="button"],summary');
  if(!button||button.disabled||button.closest('[inert]')||button.getAttribute('aria-disabled')==='true')return;
  if(button.getClientRects().length)void audio.play('click');
},{capture:true});
document.addEventListener('change',e=>{
  if(e.target.id==='clean-sound')audio.setPreferences({sound:e.target.checked});
  if(e.target.id==='workshop-music')audio.setPreferences({music:e.target.checked});
});
document.addEventListener('input',e=>{
  if(e.target.id==='music-volume')audio.setPreferences({musicVolume:Number(e.target.value)/100});
  if(e.target.id==='effects-volume')audio.setPreferences({effectsVolume:Number(e.target.value)/100});
});
document.addEventListener('visibilitychange',()=>{void audio.setActive(!document.hidden&&document.hasFocus());});
window.addEventListener('blur',()=>queueMicrotask(()=>{
  // Focusing the collection iframe blurs this Window, while the page itself
  // still has focus. Only leaving the whole page should suspend the mixer.
  if(!document.hasFocus())void audio.setActive(false);
}));
window.addEventListener('focus',()=>{void audio.setActive(!document.hidden);});
window.addEventListener('pagehide',()=>{void audio.setActive(false);});
window.addEventListener('pageshow',()=>{void audio.setActive(!document.hidden);});

function settings(){
  const panel=document.getElementById('panel-content'),existing=document.getElementById('clean-sound');
  if(!panel||!existing||document.getElementById('workshop-music'))return;
  const p=audio.inspect().preferences;
  existing.checked=p.sound;
  const row=document.createElement('label');row.className='setting-row';
  const title=document.createElement('span');title.textContent='背景音乐';
  const toggle=document.createElement('input');toggle.type='checkbox';toggle.id='workshop-music';toggle.checked=p.music;
  row.append(title,toggle);panel.insertBefore(row,existing.closest('label'));
  let after=row;
  for(const [id,text,value] of [['music-volume','音乐音量',p.musicVolume],['effects-volume','音效音量',p.effectsVolume]]){
    const label=document.createElement('label');label.className='setting-row';
    const span=document.createElement('span');span.textContent=text;
    const input=document.createElement('input');input.id=id;input.type='range';input.min='0';input.max='100';
    input.step='1';input.value=String(Math.round(value*100));input.style.cssText='width:112px;accent-color:#597572';
    label.append(span,input);after.after(label);after=label;
  }
}
let lastView,lastModal,lastCollection;
function observe(){
  const app=document.getElementById('app'),panel=document.getElementById('panel-content');
  if(!app||!panel)return;
  const modal=document.getElementById('modal'),collectionRoute=document.getElementById('collection-route');
  const market=document.getElementById('market-experience');
  const scene=()=>{
    const view=app.dataset.view,modal=app.dataset.panel||'',collection=app.classList.contains('collection-open');
    if((lastView!==undefined&&view!==lastView)||(lastModal!==undefined&&modal&&modal!==lastModal)||
      (lastCollection!==undefined&&collection!==lastCollection)){
      audio.stopFriction();audio.cancelReveal();
      if(modal!=='friends')void audio.play('page');
    }
    lastView=view;lastModal=modal;lastCollection=collection;settings();
    const auction=document.getElementById('modal');
    const marketId=market?.dataset.audioMarket;
    const marketScene=['M1','M2','M3','M4'].includes(marketId)?`market_${marketId}`:'market';
    const musicScene=auction&&!auction.hidden&&!auction.classList.contains('closing')&&
      document.getElementById('panel-title')?.textContent==='旧物拍卖'?'auction':
      collectionRoute&&!collectionRoute.hidden?'collection':view==='market'?marketScene:'workshop';
    void audio.setScene(musicScene);
  };
  new MutationObserver(scene).observe(panel,{childList:true,subtree:true});
  new MutationObserver(scene).observe(app,{attributes:true,attributeFilter:['data-view','data-panel','class']});
  if(modal)new MutationObserver(scene).observe(modal,{attributes:true,attributeFilter:['hidden','class']});
  if(collectionRoute)new MutationObserver(scene).observe(collectionRoute,{attributes:true,attributeFilter:['hidden']});
  if(market)new MutationObserver(scene).observe(market,{attributes:true,attributeFilter:['data-audio-market']});
  scene();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',observe,{once:true});else observe();

// Source validation also prevents a hidden collection frame from making sound.
window.addEventListener('message',e=>{
  const frame=document.getElementById('collection-viewport'),route=document.getElementById('collection-route');
  if(e.source!==frame?.contentWindow||route?.hidden||e.data?.type!=='workshop-audio')return;
  if(['click','page','reward','theme_apply'].includes(e.data.name))void audio.play(e.data.name);
});
