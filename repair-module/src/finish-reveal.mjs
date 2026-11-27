import {THEMES,cabinetDoorsSVG} from '../../collection-demo/src/cabinet-skins.mjs';
import {revealProfile} from './finish-presentation.mjs';

function gradeSealSVG(profile,prefix){
  const shapes={
    'paper-corners':{outline:'M8 7L160 5 163 65 7 67Z',marks:'M17 23V15H36M134 15H153V23M17 49V59H36M134 59H153V49'},
    'jade-cloud':{outline:'M22 5H148Q162 5 164 18V54Q162 67 148 67H22Q8 67 6 54V18Q8 5 22 5Z',
      marks:'M17 26q-9-3-3-9q-1-7 7-7q7-5 12 2h12M153 46q9 3 3 9q1 7-7 7q-7 5-12-2h-12'},
    'enamel-petals':{outline:'M22 4H148L166 20V52L148 68H22L4 52V20Z',
      marks:'M17 23q-9-6-3-11q7-3 9 5q5-9 11-4q5 6-4 10M153 49q9 6 3 11q-7 3-9-5q-5 9-11 4q-5-6 4-10'},
    'bronze-meander':{outline:'M18 4H152V11H165V61H152V68H18V61H5V11H18Z',
      marks:'M13 25V14H42V22H22V18H35M157 47V58H128V50H148V54H135M13 47V58H42M157 25V14H128'},
    'legacy-clouds':{outline:'M19 17Q11 4 28 8Q33-2 47 6H123Q137-2 142 8Q159 4 151 17L165 24V51L151 59Q156 69 140 65H30Q14 69 19 59L5 51V24Z',
      marks:'M17 26q-7-8 4-9q2-9 12-5q6-6 12 0h9M153 46q7 8-4 9q-2 9-12 5q-6 6-12 0h-9M64 11h42M64 61h42'}
  };
  const shape=shapes[profile.motif];
  const textures={
    'warm-paper':'M25 29h16m55-9h23M32 43h13m69 11h20M49 58h13',
    'carved-jade':'M24 8q17 24 53 15t60 23M26 12q19 26 52 16t56 20',
    'blue-enamel':'M31 14Q85 6 138 17M27 18Q85 10 143 21',
    'gilt-bronze':'M20 31h12v10H22v-6h5M150 31h-12v10h10v-6h-5',
    'gold-inlaid-wood':'M37 9q-5 18 0 30t-2 24M57 8q4 19 0 34t3 21M112 8q-4 16 0 32t-3 24M134 10q5 14 0 30t3 22'
  };
  const polished=profile.rank>1;
  const highlight=['#fff3d6','#e0edd4','#456d96','#70603a','#6e4630'][profile.rank-1];
  const stops=polished?
    [[0,profile.sealBase],[.26,profile.sealBase],[.34,highlight],[.45,profile.sealBase],[1,profile.sealBase]]:
    [[0,profile.sealLight],[1,profile.sealBase]];
  return `<svg viewBox="0 0 170 72" aria-hidden="true"><defs><linearGradient id="${prefix}" x2="1" y2="${profile.rank===2?1:.25}">${stops.map(([at,color])=>`<stop offset="${at}" stop-color="${color}"/>`).join('')}</linearGradient></defs><path class="finish-seal-surface" d="${shape.outline}" fill="url(#${prefix})"/><path class="finish-seal-texture" d="${textures[profile.material]}" fill="none" stroke="currentColor" stroke-width="${profile.rank===2?1.4:.8}" opacity="${profile.rank===3?.5:.2}"/><path class="finish-seal-motif" d="${shape.marks}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export function createFinishReveal(stage,{reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches}={}){
  let layer=null,timer=null,lastBatch=null,profile=null,plays=0,disposed=false;
  const revealed=new Set();
  const clear=()=>{
    clearTimeout(timer);timer=null;
    const previous=layer;layer=null;
    previous?.getAnimations?.({subtree:true}).forEach(animation=>animation.cancel());
    previous?.remove();
    if(previous)window.dispatchEvent(new Event('workshop-finish-reveal-cancel'));
  };
  function play(record,{replay=false}={}){
    if(disposed||!record||typeof record.batchId!=='string'||!record.batchId.length||record.batchId.length>120||
      !Number.isInteger(record.grade)||record.grade<1||record.grade>5)return false;
    if(!replay&&revealed.has(record.batchId))return false;
    clear();lastBatch=record.batchId;revealed.add(record.batchId);profile=revealProfile(record.grade,record.condition);plays++;
    let theme;
    try{theme=JSON.parse(localStorage.getItem('shici-original-layout-assets-collection-v2'))?.theme;}catch{}
    theme=THEMES.find(t=>t.key===theme)||THEMES[0];
    const staticMode=reduced();
    layer=document.createElement('div');layer.className=`finish-reveal${staticMode?' static':''}`;
    layer.dataset.grade=String(profile.rank);layer.dataset.condition=profile.condition===null?'unknown':String(profile.condition);
    layer.dataset.conditionTier=profile.conditionRank===null?'unknown':String(profile.conditionRank);
    layer.dataset.motion=staticMode?'reduced':'full';
    layer.dataset.motif=profile.motif;layer.dataset.material=profile.material;layer.dataset.doorStyle=profile.doorStyle;
    layer.dataset.lightStyle=profile.lightStyle;
    layer.setAttribute('role','status');layer.setAttribute('aria-live','polite');layer.setAttribute('aria-atomic','true');
    layer.style.setProperty('--reveal-color',profile.color);layer.style.setProperty('--reveal-accent',profile.accent);
    layer.style.setProperty('--reveal-strength',profile.intensity);layer.style.setProperty('--door-edge',theme.edge);
    layer.style.setProperty('--door-light',theme.light);
    layer.style.setProperty('--condition-shine',profile.shine);
    layer.style.setProperty('--seal-ink',profile.sealInk);layer.style.setProperty('--seal-base',profile.sealBase);
    layer.style.setProperty('--seal-light',profile.sealLight);
    layer.style.setProperty('--reveal-duration',`${profile.duration}ms`);
    layer.style.setProperty('--door-duration',`${profile.doorDuration}ms`);
    layer.style.setProperty('--door-left-at',`${profile.doorLeftAt}ms`);
    layer.style.setProperty('--door-right-at',`${profile.doorRightAt}ms`);
    layer.style.setProperty('--caption-at',`${profile.captionAt}ms`);
    layer.style.setProperty('--light-color',profile.lightColor);layer.style.setProperty('--light-accent',profile.lightAccent);
    layer.style.setProperty('--light-power',String(profile.lightPower));layer.style.setProperty('--light-spread',String(profile.lightSpread));
    layer.style.setProperty('--light-open-at',`${Math.min(profile.doorLeftAt,profile.doorRightAt)}ms`);
    const halo=document.createElement('div');halo.className='finish-backlight';
    halo.setAttribute('aria-hidden','true');
    for(const kind of ['ambient','source','threshold']){
      const glow=document.createElement('i');glow.className=`finish-light-${kind}`;halo.append(glow);
    }
    for(let i=0;i<profile.lightSheets;i++){
      const sheet=document.createElement('i');sheet.className='finish-light-sheet';
      sheet.style.setProperty('--sheet-x',`${(i-(profile.lightSheets-1)/2)*17}%`);
      sheet.style.setProperty('--sheet-delay',`${i*65}ms`);halo.append(sheet);
    }
    for(let i=0;i<profile.lightRays;i++){
      const beam=document.createElement('i');beam.className='finish-light-ray';
      beam.style.setProperty('--beam-angle',`${(i-(profile.lightRays-1)/2)*(profile.rank===3?7:12)}deg`);
      beam.style.setProperty('--beam-delay',`${i*40}ms`);halo.append(beam);
    }
    for(let i=0;i<profile.particles;i++){
      const dot=document.createElement('i');dot.className='finish-gold-dust';
      dot.style.left=`${12+(i*37)%76}%`;dot.style.top=`${15+(i*29)%68}%`;
      dot.style.setProperty('--dust-delay',`${.25+(i%6)*.065}s`);
      dot.style.setProperty('--dust-rise',`${-9-(i%4)*6}px`);halo.append(dot);
    }
    const finish=document.createElement('div');finish.className='finish-condition-light';
    finish.setAttribute('aria-hidden','true');
    for(let i=0;i<profile.arcs;i++){
      const ribbon=document.createElement('i');ribbon.className='finish-condition-ribbon';
      ribbon.style.setProperty('--ribbon-x',`${i?70:24}%`);finish.append(ribbon);
    }
    for(let i=0;i<profile.sweeps;i++){
      const sweep=document.createElement('i');sweep.className='finish-condition-sweep';
      sweep.style.setProperty('--sweep-delay',`${.3+i*.36}s`);finish.append(sweep);
    }
    for(let i=0;i<profile.sparkles;i++){
      const star=document.createElement('i');star.className='finish-condition-star';
      const angle=i*2.3999632297,radius=75+(i%3)*21;
      star.style.left=`${50+Math.cos(angle)*radius/3}%`;star.style.top=`${50+Math.sin(angle)*radius*.78/3}%`;
      star.style.setProperty('--star-delay',`${.6+(i%4)*.2}s`);
      star.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 0l2.8 9.2L24 12l-9.2 2.8L12 24l-2.8-9.2L0 12l9.2-2.8Z" fill="currentColor"/></svg>';
      finish.append(star);
    }
    const frame=document.createElement('div');frame.className='finish-door-frame';
    frame.setAttribute('aria-hidden','true');
    for(const side of ['left','right']){
      const door=document.createElement('div');door.className=`finish-door ${side}`;
      door.innerHTML=cabinetDoorsSVG(theme.key,`finish-${plays}-${side}`);frame.append(door);
    }
    const caption=document.createElement('div');caption.className='finish-caption';
    const seal=document.createElement('div');seal.className='finish-grade-seal';seal.innerHTML=gradeSealSVG(profile,`finish-seal-${plays}`);
    const grade=document.createElement('strong');grade.className='finish-grade-name';grade.textContent=profile.name;
    seal.append(grade);
    const details=document.createElement('div');details.className='finish-caption-details';
    const condition=document.createElement('span');condition.className='finish-condition-badge';condition.textContent=profile.conditionLabel;
    const item=document.createElement('span');item.className='finish-item-name';
    item.textContent=window.__ASSET_CATALOG?.items?.find(i=>i.id===record.itemId)?.name||record.name||'修复完成';
    details.append(condition,item);caption.append(seal,details);
    layer.append(halo,finish,frame,caption);stage.append(layer);
    // Presentation and audio only; replay never dispatches a settlement event.
    timer=setTimeout(clear,profile.duration);
    window.dispatchEvent(new CustomEvent('workshop-finish-reveal',{detail:{...record,replay,reduced:staticMode}}));
    return true;
  }
  const onVisibility=()=>{if(document.hidden)clear();};
  window.addEventListener('pagehide',clear);
  document.addEventListener('visibilitychange',onVisibility);
  return {play,clear,reset:()=>{clear();revealed.clear();lastBatch=null;profile=null;},
    dispose:()=>{clear();disposed=true;window.removeEventListener('pagehide',clear);document.removeEventListener('visibilitychange',onVisibility);},
    inspect:()=>({active:!!layer,lastBatch,plays,profile:profile?{...profile}:null})};
}
if(typeof window!=='undefined')window.createFinishReveal=createFinishReveal;
