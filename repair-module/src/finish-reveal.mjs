import {THEMES,cabinetDoorsSVG} from '../../collection-demo/src/cabinet-skins.mjs';
import {revealProfile} from './finish-presentation.mjs';

export function createFinishReveal(stage,{reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches}={}){
  let layer=null,timer=null,lastBatch=null,profile=null,plays=0;
  const clear=()=>{
    clearTimeout(timer);timer=null;
    if(layer)window.dispatchEvent(new Event('workshop-finish-reveal-cancel'));
    layer?.getAnimations({subtree:true}).forEach(animation=>animation.cancel());
    layer?.remove();layer=null;
  };
  function play(record,{replay=false}={}){
    if(!record||typeof record.batchId!=='string'||!Number.isInteger(record.grade)||record.grade<1||record.grade>5)return false;
    if(!replay&&lastBatch===record.batchId)return false;
    clear();lastBatch=record.batchId;profile=revealProfile(record.grade,record.condition);plays++;
    let theme;
    try{theme=JSON.parse(localStorage.getItem('shici-original-layout-assets-collection-v2'))?.theme;}catch{}
    theme=THEMES.find(t=>t.key===theme)||THEMES[0];
    const staticMode=reduced();
    layer=document.createElement('div');layer.className=`finish-reveal${staticMode?' static':''}`;
    layer.dataset.grade=String(profile.rank);layer.dataset.condition=profile.condition===null?'unknown':String(profile.condition);
    layer.dataset.conditionTier=profile.conditionRank===null?'unknown':String(profile.conditionRank);
    layer.dataset.motion=staticMode?'reduced':'full';layer.setAttribute('aria-hidden','true');
    layer.style.setProperty('--reveal-color',profile.color);layer.style.setProperty('--reveal-accent',profile.accent);
    layer.style.setProperty('--reveal-strength',profile.intensity);layer.style.setProperty('--door-edge',theme.edge);
    layer.style.setProperty('--door-light',theme.light);
    layer.style.setProperty('--condition-shine',profile.shine);
    const halo=document.createElement('div');halo.className='finish-halo';
    const base=document.createElement('i');base.className='finish-base-glow';halo.append(base);
    for(let i=0;i<profile.rings;i++){
      const ring=document.createElement('div');ring.className='finish-ring';ring.dataset.ring=String(i+1);
      ring.style.setProperty('--ring-scale',String(1+i*.22));
      ring.innerHTML=`<svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="122" fill="none" stroke="currentColor" stroke-width="${i?1:1.5}"/><circle cx="150" cy="150" r="115" fill="none" stroke="currentColor" stroke-width=".8" stroke-dasharray="3 9"/><path d="M150 19l5 7-5 7-5-7ZM150 267l5 7-5 7-5-7ZM19 150l7-5 7 5-7 5ZM267 150l7-5 7 5-7 5Z" fill="currentColor"/>${profile.rank===5?'<path d="M76 77q6-15 16-7q10-9 15 2q15 2 7 12H74q-9-4 2-7ZM204 221q6-15 16-7q10-9 15 2q15 2 7 12h-40q-9-4 2-7Z" fill="none" stroke="currentColor" stroke-width="1.2"/>':''}</svg>`;
      halo.append(ring);
    }
    for(let i=0;i<profile.beams;i++){
      const beam=document.createElement('i');beam.className='finish-beam';
      beam.style.setProperty('--beam-angle',`${(i-(profile.beams-1)/2)*15}deg`);halo.append(beam);
    }
    for(let i=0;i<profile.particles;i++){
      const dot=document.createElement('i');dot.className='finish-gold-dust';
      const angle=i*2.3999632297,radius=86+(i%4)*15;
      dot.style.left=`${150+Math.cos(angle)*radius}px`;dot.style.top=`${150+Math.sin(angle)*radius*.8}px`;
      dot.style.setProperty('--dust-delay',`${.25+(i%6)*.065}s`);
      dot.style.setProperty('--dust-rise',`${-9-(i%4)*6}px`);halo.append(dot);
    }
    const finish=document.createElement('div');finish.className='finish-condition-light';
    const aura=document.createElement('i');aura.className='finish-condition-aura';finish.append(aura);
    for(let i=0;i<profile.arcs;i++){
      const arc=document.createElement('i');arc.className='finish-condition-arc';
      arc.style.setProperty('--arc-scale',String(1+i*.12));
      arc.style.setProperty('--arc-turn',`${i?155:-25}deg`);
      arc.innerHTML='<svg viewBox="0 0 300 300"><path d="M53 199A112 112 0 0 1 241 78" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      finish.append(arc);
    }
    for(let i=0;i<profile.sweeps;i++){
      const sweep=document.createElement('i');sweep.className='finish-condition-sweep';
      sweep.style.setProperty('--sweep-delay',`${.3+i*.36}s`);finish.append(sweep);
    }
    for(let i=0;i<profile.sparkles;i++){
      const star=document.createElement('i');star.className='finish-condition-star';
      const angle=i*2.3999632297,radius=75+(i%3)*21;
      star.style.left=`${150+Math.cos(angle)*radius}px`;star.style.top=`${150+Math.sin(angle)*radius*.78}px`;
      star.style.setProperty('--star-delay',`${.6+(i%4)*.2}s`);
      star.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 0l2.8 9.2L24 12l-9.2 2.8L12 24l-2.8-9.2L0 12l9.2-2.8Z" fill="currentColor"/></svg>';
      finish.append(star);
    }
    const frame=document.createElement('div');frame.className='finish-door-frame';
    for(const side of ['left','right']){
      const door=document.createElement('div');door.className=`finish-door ${side}`;
      door.innerHTML=cabinetDoorsSVG(theme.key,`finish-${plays}-${side}`);frame.append(door);
    }
    const caption=document.createElement('span');caption.className='finish-caption';
    caption.textContent=`${profile.name} · ${profile.conditionLabel}`;
    layer.append(halo,finish,frame,caption);stage.append(layer);
    window.dispatchEvent(new CustomEvent('workshop-finish-reveal',{detail:{...record,replay,reduced:staticMode}}));
    // All content remains visible without CSS animation; the overlay is
    // decorative, never a modal and never a gate to saving or auctioning.
    timer=setTimeout(clear,profile.duration);
    return true;
  }
  window.addEventListener('pagehide',clear);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
  return {play,clear,reset:()=>{clear();lastBatch=null;profile=null;},inspect:()=>({active:!!layer,lastBatch,plays,profile:profile?{...profile}:null})};
}
if(typeof window!=='undefined')window.createFinishReveal=createFinishReveal;
