(async() => {
  const $=id=>document.getElementById(id);
  const app=$('app');
  // One fixed reference coordinate space for artwork, occlusion masks and 3D.
  new ResizeObserver(()=>{
    const scale=Math.min(app.clientWidth/390,app.clientHeight/844);
    app.style.setProperty('--scene-scale',scale);
  }).observe(app);
  const state={view:'home',assembled:false,reduced:false,modal:null,flipped:false,busy:true};
  const finishReveal=window.createFinishReveal?.($('stage'),{reduced:()=>state.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches});
  let viewer,toastTimer,lastFocus,closeTimer;
  const ACTIVE='shici-original-layout-active-v2';
  let selection={itemId:'C001',grade:1,batchId:'starter'};
  try{const candidate=JSON.parse(localStorage.getItem(ACTIVE));if(typeof candidate?.batchId==='string'&&candidate.batchId.length<=120&&window.__ASSET_CATALOG?.items.some(i=>i.id===candidate.itemId&&i.grades.includes(candidate.grade)))selection=candidate;}catch{}
  try{viewer=await window.Ceramic3D.createViewer($('viewer3d'),selection);}
  catch(error){console.error(error);$('stage').textContent='三维器物暂时未能加载，请使用支持 WebGL 的浏览器。';$('primary').disabled=true;}
  let SAVE='shici-original-layout-repair-v2-'+selection.batchId;
  let RECORD='shici-original-layout-record-v2-'+selection.batchId;
  let feedbackPrefs={sound:true,haptic:true};
  try{feedbackPrefs={...feedbackPrefs,...JSON.parse(localStorage.getItem('shici-feedback-v1'))};}catch{}
  let audio,noiseGain,noiseFilter,feedbackTimer,lastPulse=0,lastWet=0;
  function stopFeedback(){
    clearTimeout(feedbackTimer);
    window.WorkshopAudio?.stopFriction();
    if(noiseGain)noiseGain.gain.setTargetAtTime(0,audio.currentTime,.012);
    const tool=$('repair-tool');tool.style.setProperty('--bend','0deg');tool.style.setProperty('--press','1');
    delete tool.dataset.waterActive;
    tool.style.setProperty('--lean',tool.dataset.kind==='polish'?'-12deg':'22deg');tool.dataset.speed='0';tool.classList.remove('working');
    if(feedbackPrefs.haptic&&navigator.vibrate)navigator.vibrate(0);
  }
  function friction(event){
    $('repair-tool').dataset.equipped=event.equipped||'';
    if(!event.rubbing){stopFeedback();return;}
    const speed=Math.min(900,event.speed),power=speed/900,tool=$('repair-tool'),kind=event.kind||'clean';
    const water=event.equipped==='watergun';
    if(water){tool.dataset.waterActive='true';tool.style.setProperty('--jet-length',`${22+power*10}px`);}
    const feel=window.ToolFeel.toolFeel(kind,speed,event.soil===1,event.dx,event.equipped);
    tool.dataset.speed=String(Math.round(speed));
    tool.dataset.kind=kind;
    tool.style.setProperty('--bend',`${-Math.sign(event.dx||event.dy)*(5+power*20)}deg`);
    tool.style.setProperty('--press',String(feel.press));
    tool.style.setProperty('--lean',`${feel.lean}deg`);
    tool.style.setProperty('--drop',`${2+power*4}px`);
    const now=performance.now();
    if(feedbackPrefs.sound&&window.WorkshopAudio){
      void window.WorkshopAudio.friction(event);
    }else if(feedbackPrefs.sound){
      try{
        if(!audio){
          const AC=window.AudioContext||window.webkitAudioContext;
          if(AC){
            audio=new AC();const buffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
            const data=buffer.getChannelData(0);
            for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.6;
            const source=audio.createBufferSource();source.buffer=buffer;source.loop=true;
            noiseFilter=audio.createBiquadFilter();noiseFilter.type='bandpass';noiseFilter.Q.value=.65;
            noiseGain=audio.createGain();noiseGain.gain.value=0;
            source.connect(noiseFilter).connect(noiseGain).connect(audio.destination);source.start();
          }
        }
        if(audio){
          if(audio.state==='suspended')audio.resume().catch(()=>{});
          noiseFilter.type=water?'lowpass':'bandpass';
          noiseFilter.frequency.setTargetAtTime(water?1700:feel.frequency,audio.currentTime,.025);
          noiseGain.gain.setTargetAtTime(water?.022:feel.gain,audio.currentTime,.02);
        }
      }catch{}
    }
    if(feedbackPrefs.haptic&&navigator.vibrate&&feel.pulse&&now-lastPulse>feel.interval){
      navigator.vibrate(feel.pulse);lastPulse=now;
    }
    if(kind!=='scrape'&&!state.reduced&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&now-lastWet>(kind==='polish'?95:65)){
      lastWet=now;const mark=document.createElement('i'),r=$('scene-frame').getBoundingClientRect(),scale=r.width/390;
      mark.className=kind==='polish'?'polish-sheen':kind==='fill'&&event.equipped==='gluepen'?'tool-glue-line':'wet-stroke';mark.style.left=`${(event.x-r.left)/scale-14}px`;mark.style.top=`${(event.y-r.top)/scale-6}px`;
      if(event.equipped==='polishcloth')mark.classList.add('tool-soft-sheen');
      if(mark.classList.contains('tool-glue-line'))mark.style.rotate=`${Math.atan2(event.dy,event.dx)*180/Math.PI}deg`;
      $('repair-effects').append(mark);setTimeout(()=>mark.remove(),600);
    }
    clearTimeout(feedbackTimer);feedbackTimer=setTimeout(stopFeedback,110);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopFeedback();});
  window.addEventListener('blur',stopFeedback);
  let saved;try{saved=JSON.parse(localStorage.getItem(SAVE));}catch{}
  let model=new window.RepairModel(saved),saveTimer;
  const jointLegend=document.createElement('p');jointLegend.className='joint-legend';
  jointLegend.innerHTML='<span class="unfilled">未涂胶</span><span class="filled">待刮胶</span><span class="scraped">已刮平</span>';
  $('scene-frame').append(jointLegend);
  let assetRecord=null;
  if(saved?.step==='finished')try{assetRecord=JSON.parse(localStorage.getItem(RECORD));}catch{}
  const labels={collect:'拾取碎片',clean:'清洗',assemble:'拼接',fill:'填缝',scrape:'刮平',polish:'抛光',finished:'修复完成'};
  const guides=window.RepairInteraction.workPrompts;
  const messages={clean:'开始清洗',assemble:'试着拼合',fill:'器形完整了',scrape:'开始刮平',polish:'最后抛光',finished:''};
  const qualityBadge=document.createElement('strong');qualityBadge.className='work-quality-badge';
  $('work-heading').querySelector('div').prepend(qualityBadge);
  function needsAssemblyGuide(){
    try{
      if(localStorage.getItem('shici-assembly-learned-v1'))return false;
      for(let i=0;i<localStorage.length;i++)if(localStorage.key(i).startsWith('shici-original-layout-record-v2-'))return false;
      return !(window.MarketExperience?.getStore()?.data.repairs||[]).some(r=>r.completedAt);
    }catch{return false;}
  }
  function finishAssemblyGuide(){
    viewer?.setAssemblyGuide(false);
    try{localStorage.setItem('shici-assembly-learned-v1','1');}catch{}
  }
  function persist(){try{localStorage.setItem(SAVE,JSON.stringify(model.snapshot()));}catch{}}
  function recordExists(){try{return Boolean(localStorage.getItem(RECORD));}catch{return false;}}
  function updateRepair(){
    const count=model.count,info=window.__ASSET_CATALOG?.items.find(i=>i.id===selection.itemId)||
      (selection.itemId==='C001'?{name:'青花折枝盘'}:undefined);
    const identity=window.repairIdentity(model.step,info,selection.grade);
    $('work-heading').querySelector('h2').textContent=identity.title;
    qualityBadge.hidden=!identity.gradeRevealed;qualityBadge.textContent=identity.quality;qualityBadge.dataset.grade=String(selection.grade);
    $('work-heading').querySelector('small').textContent=model.step==='finished'?window.Ceramic3D.conditionLabel(model.condition):'';
    $('viewer3d').querySelector('canvas')?.setAttribute('aria-label',identity.revealed?`${identity.title}，${identity.quality}${model.step==='finished'?`，${window.Ceramic3D.conditionLabel(model.condition)}`:''}，三维器物修复台`:'未知器物碎片，拼合后揭晓名称与品质');
    app.dataset.step=model.step;
    $('repair-name').textContent=labels[model.step];
    $('repair-detail').textContent=model.step==='clean'?`第 ${model.active+1} 片 · ${Math.floor(model.progress*100)}%`:model.step==='collect'?`${model.collected.filter(Boolean).length} / ${count} 片`:model.step==='assemble'?`已拼 ${Math.round(model.progress*count)} / ${count} 片`:model.step==='finished'?'完璧':`${Math.round(model.progress*100)}%`;
    const cleaned=model.step==='clean'?model.active:model.step==='collect'?0:count;
    $('tray-caption').textContent=model.step==='collect'?`${model.collected.filter(Boolean).length} / ${count}`:model.step==='clean'?`${cleaned}片已洗净`:'';
    $('repair-progress').style.setProperty('--progress',`${model.progress*100}%`);
    $('repair-progress').setAttribute('aria-valuenow',Math.round(model.progress*100));
    $('repair-guide').textContent=guides[model.step];
    $('repair-steps').querySelectorAll('span').forEach((n,i)=>{n.classList.toggle('current',i===['collect','clean','assemble','fill','scrape','polish','finished'].indexOf(model.step));n.classList.toggle('done',i<['collect','clean','assemble','fill','scrape','polish','finished'].indexOf(model.step));});
    $('work-controls').hidden=state.view!=='work'||model.step!=='finished';
    $('primary').hidden=state.view==='work'&&model.step!=='finished';
    const sold=window.MarketExperience?.getStore().getRepair?.(selection.batchId)?.sold;
    $('primary').querySelector('strong').textContent=state.view==='home'?(window.MarketAssets?'开始修复':saved?'继续修复':'开始修复'):window.MarketAuction?(sold?'查看拍卖记录':'带去拍卖'):'收入修复图鉴';
    if(window.MarketAuction)$('replay').textContent='图鉴领奖';
    $('subline').textContent=state.view==='home'?'拾取 · 清洗 · 拼接 · 抛光':'每一件旧物，都值得重新被珍惜';
    $('speech').textContent='这些碎片，曾经是什么模样？';
  }
  window.addEventListener('workshop-tool-changed',()=>{stopFeedback();updateRepair();});
  let lastParticle=0;
  viewer?.setRepair(model,event=>{
    const tool=$('repair-tool');
    if(event.toolRejected){stopFeedback();toast(event.message);return;}
    if(event.toolStageComplete){
      persist();
      const result=window.WorkshopTools?.finishUse(selection.batchId,event.completedStep);
      if(result&&!result.ok)toast(result.message);
      return;
    }
    if(event.snap){
      finishAssemblyGuide();
      void window.WorkshopAudio?.play('snap');
      if(feedbackPrefs.haptic&&navigator.vibrate)navigator.vibrate(8);
      $('repair-hud').classList.remove('stage-arrive');void $('repair-hud').offsetWidth;$('repair-hud').classList.add('stage-arrive');
      return;
    }
    if(event.feedback){
      // Filling gains sound only; preserve its existing tool motion and haptics.
      if(event.kind==='fill'&&event.equipped!=='gluepen'){
        if(feedbackPrefs.sound)void window.WorkshopAudio?.friction(event);else stopFeedback();
        return;
      }
      friction(event);return;
    }
    if(event.cleanComplete){
      window.WorkshopTools?.finishTrial(selection.batchId,event.completedPiece);
      stopFeedback();
      void window.WorkshopAudio?.play('cleanDone');
      persist();
      tool.classList.remove('working');
      $('repair-guide').textContent='松手归盘';
      $('repair-detail').textContent=`第 ${event.completedPiece+1} 片 · 洗净`;
      return;
    }
    if(event.handoff){
      stopFeedback();
      void window.WorkshopAudio?.play('handoff');
      tool.classList.remove('active');
      $('repair-guide').textContent=model.step==='assemble'?'开始拼接':'下一片';
      return;
    }
    if(event.tool===false){stopFeedback();tool.classList.remove('active');return;}
    if(event.rubbing===false)stopFeedback();
    if(event.miss){toast('再靠近一点，纹样就能接上。');return;}
    if(event.x!==undefined&&['clean','fill','scrape','polish'].includes(model.step)){
      const r=$('scene-frame').getBoundingClientRect(),scale=r.width/390;
      tool.style.left=`${(event.x-r.left)/scale}px`;tool.style.top=`${(event.y-r.top)/scale}px`;
      tool.dataset.kind=model.step;tool.classList.add('active');tool.classList.toggle('working',!!event.valid);
      if(event.valid&&model.step!=='polish'&&performance.now()-lastParticle>(model.step==='scrape'?100:65)){
        lastParticle=performance.now();
        const speed=Number(tool.dataset.speed||0);
        for(let i=0;i<(model.step==='clean'&&speed<120?1:model.step==='scrape'?2:3);i++){
          const p=document.createElement('i');p.className='repair-particle '+model.step+(tool.dataset.equipped==='scraper'?' horn-shaving':'');
          p.style.left=tool.style.left;p.style.top=tool.style.top;p.style.setProperty('--drop',`${2+Math.min(speed,900)/225}px`);p.style.setProperty('--dx',`${(Math.random()-.5)*(18+speed*.04)}px`);p.style.setProperty('--dy',`${8+Math.random()*23}px`);
          $('repair-effects').append(p);setTimeout(()=>p.remove(),650);
        }
      }
    }
    if(event.valid){
      if(event.step==='collect'||event.changed&&event.step==='clean'&&model.active===0)
        void window.WorkshopAudio?.play('pickup');
      updateRepair();clearTimeout(saveTimer);saveTimer=setTimeout(persist,120);
      if(event.changed){
        stopFeedback();
        persist();tool.classList.remove('active');
        const reveal=window.repairIdentity(model.step,window.__ASSET_CATALOG?.items.find(i=>i.id===selection.itemId)||
          {name:'青花折枝盘'},selection.grade);
        if(model.step!=='finished')toast(model.step==='fill'?`${reveal.quality} · ${reveal.title}`:
          model.step==='clean'?'下一片':messages[model.step]);
        if(model.step==='fill')finishAssemblyGuide();
        $('repair-hud').classList.remove('stage-arrive');void $('repair-hud').offsetWidth;$('repair-hud').classList.add('stage-arrive');
        if(model.step==='finished'){
          app.classList.add('just-finished');
          if(recordFinished({audioReveal:Boolean(finishReveal)})){
            const started=finishReveal?.play({...selection,condition:model.condition});
            if(!started)void window.WorkshopAudio?.play('complete');
          }
        }else if(model.step==='fill'){
          void window.WorkshopAudio?.discovery({...selection,step:model.step});
        }else{
          void window.WorkshopAudio?.play('stage');
        }
      }
    }
  });
  viewer?.setAssemblyGuide(needsAssemblyGuide());
  window.__gameState=()=>({...viewer?.getInfo(),view:state.view,phase:app.dataset.phase,step:model.step,active:model.active,progress:model.progress,records:assetRecord?1:0,placements:model.placements,joined:model.joined,groups:model.groups,batchId:selection.batchId,condition:model.condition,toolCoverage:model.toolCoverage});
  window.__finishReveal=()=>finishReveal?.inspect();
  const finishReplay=document.createElement('button');finishReplay.id='finish-replay';finishReplay.textContent='再看亮相';
  finishReplay.onclick=()=>{if(state.view==='work'&&model.step==='finished')finishReveal?.play({...selection,condition:model.condition},{replay:true});};
  $('work-controls').querySelector('div').append(finishReplay);
  window.__surfaceImages=()=>viewer?.getSurfaceCanvases().map(s=>Object.fromEntries(Object.entries(s).map(([key,c])=>[key,c.toDataURL()])));
  window.__repairPoints=()=>viewer?.getRepairPoints();
  window.__cleanSurface=()=>viewer?.getSoilStats();
  window.__cleanFeedback=()=>({kind:$('repair-tool').dataset.kind,speed:Number($('repair-tool').dataset.speed||0),sound:feedbackPrefs.sound,haptic:feedbackPrefs.haptic,audio:window.WorkshopAudio?.inspect().state||audio?.state||'inactive',gain:window.WorkshopAudio?.inspect().frictionLevel||noiseGain?.gain.value||0,frequency:window.WorkshopAudio?.inspect().frictionFrequency||noiseFilter?.frequency.value||0,waterActive:$('repair-tool').dataset.waterActive==='true'});
  window.__glaze=()=>viewer?.getGlaze();
  window.__repairSpatial=()=>viewer?.getSpatialState();
  window.__workBounds=()=>viewer?.getWorkBounds();
  const art=kind=>{
    if(kind==='vase') return '<svg viewBox="0 0 120 130" aria-hidden="true"><path d="M45 6H75L71 23L72 48Q100 78 89 110Q83 125 60 125Q36 125 31 110Q20 78 48 48L49 23Z" fill="#f9f1d9" stroke="#456b85" stroke-width="2"/><path d="M43 12H77M35 99Q59 114 86 99M47 41H73" fill="none" stroke="#396683" stroke-width="3"/><path d="M44 84Q57 54 79 76M50 100Q66 74 76 99" fill="none" stroke="#496f8b" stroke-width="3"/><path d="M58 75Q32 62 40 83Q52 89 58 75M68 81Q90 62 85 88Q77 93 68 81Z" fill="#517794"/></svg>';
    return '<svg viewBox="0 0 120 130" aria-hidden="true"><ellipse cx="60" cy="71" rx="51" ry="40" fill="#f9f1d9" stroke="#466b86" stroke-width="2"/><ellipse cx="60" cy="69" rx="44" ry="33" fill="none" stroke="#517694" stroke-width="2"/><ellipse cx="60" cy="69" rx="33" ry="25" fill="none" stroke="#517694"/><path d="M42 90Q73 64 75 48M57 78Q45 54 38 60M65 64Q81 77 87 68" fill="none" stroke="#4c7492" stroke-width="3"/><path d="M42 57Q26 43 26 62Q30 73 42 57M74 52Q62 28 57 49Q61 62 74 52M81 69Q95 51 98 73Q89 80 81 69" fill="#4c7492"/></svg>';
  };
  function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2400);}
  let homeViewer,homeKey='',homeLoading='';
  const homeHost=document.createElement('div');
  homeHost.id='recent-viewer3d';homeHost.style.cssText='position:absolute;inset:0';
  homeHost.onclick=()=>{if(state.view==='home')$('viewer3d').onclick?.();};
  $('viewer3d').parentElement.append(homeHost);homeHost.hidden=true;
  function latestCompleted(){
    const records=[...(window.MarketExperience?.getStore()?.data.repairs||[])];
    try{for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key.startsWith('shici-original-layout-record-v2-'))records.push(JSON.parse(localStorage.getItem(key)));
    }}catch{}
    return window.latestCompletedArtifact(records,window.__ASSET_CATALOG);
  }
  async function syncHome(){
    const record=latestCompleted(),key=record?`${record.itemId}-${record.grade}-${record.batchId}`:'';
    if(!key&&homeViewer){homeViewer.dispose();homeViewer=null;homeKey='';}
    if(state.view==='home'&&key&&key!==homeKey&&key!==homeLoading){
      homeLoading=key;
      try{
        const next=await window.Ceramic3D.createViewer(homeHost,{...record,displayOnly:true});
        await next.ready;
        if(latestCompleted()?.batchId!==record.batchId){next.dispose();return;}
        homeViewer?.dispose();homeViewer=next;homeKey=key;
        homeViewer.setState('home',true,state.reduced);
      }catch(e){console.error(e);}finally{homeLoading='';}
    }
    const show=state.view==='home'&&!!homeViewer;
    homeHost.hidden=!show;$('viewer3d').style.visibility=show?'hidden':'';
    homeViewer?.setPaused(!show||!!state.modal);homeViewer?.renderNow();
    viewer?.setPaused(show||state.view==='market'||!!state.modal);
    if(show)$('speech').textContent='最近修复 · '+(record?.name||'旧物焕新');
  }
  window.__homeArtifact=()=>homeViewer?.getInfo()||viewer?.getInfo();
  function sync(){
    app.dataset.view=state.view;
    $('restorer-talk').hidden=state.view!=='home';
    if(state.view!=='home')closeRestorerSpeech();
    $('work-heading').hidden=state.view!=='work';
    $('work-controls').hidden=state.view!=='work';
    updateRepair();
    $('flip').textContent=state.flipped?'看正面 ↻':'看底款 ↻';
    const market=$('market-experience');
    if(market)market.hidden=state.view!=='market';
    viewer?.setState(state.view==='market'?'home':state.view,model.step==='finished',state.reduced);
    viewer?.setPaused(state.view==='market'||Boolean(state.modal));
    void syncHome();
  }
  const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const still=()=>state.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches;
  function phase(value){
    app.dataset.phase=value;
    app.setAttribute('aria-busy',String(value!=='ready'));
    $('scene-frame').inert=value!=='ready';
  }
  async function enterScene(){
    viewer?.renderNow();
    await nextFrame();
    phase('entering');
    if(!still()){
      const animation=$('scene-frame').getAnimations().find(a=>['scene-arrive','scroll-open'].includes(a.animationName));
      if(animation)await animation.finished.catch(()=>{});
    }
    phase('ready');state.busy=false;
  }
  async function changeView(view,onCovered){
    if(state.busy)return;
    closeRestorerSpeech();
    finishReveal?.clear();
    stopFeedback();
    state.busy=true;phase('closing');
    const cover=app.querySelector('.transition');
    if(!still())await cover.animate([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out',fill:'forwards'}).finished;
    phase('covered');
    cover.getAnimations().forEach(a=>a.cancel());
    // Camera, stage dimensions and occlusion all change under a fully opaque cover.
    state.view=view;state.flipped=false;onCovered?.();sync();app.scrollLeft=0;app.scrollTop=0;
    void $('stage').offsetWidth;
    await nextFrame();
    await enterScene();
    if(view==='work')$('back').focus({preventScroll:true});else if(view==='market')$('market-return')?.focus({preventScroll:true});else $('primary').focus({preventScroll:true});
  }
  function closeModal(){
    if($('modal').classList.contains('closing'))return;
    $('modal').classList.add('closing');
    closeTimer=setTimeout(()=>{
      $('modal').hidden=true;$('modal').classList.remove('closing');app.classList.remove('dialog-open');
      delete app.dataset.panel;state.modal=null;viewer?.setPaused(state.view==='market');lastFocus?.focus({preventScroll:true});
      void syncHome();
      app.scrollLeft=0;app.scrollTop=0;
    },state.reduced?0:220);
  }
  function openModal(kind,custom){
    if(state.busy)return;
    closeRestorerSpeech();
    stopFeedback();
    clearTimeout(closeTimer);$('modal').classList.remove('closing');
    $('modal').dataset.kind=kind;app.dataset.panel=kind;
    lastFocus=document.activeElement;state.modal=kind;$('modal').hidden=false;app.classList.add('dialog-open');viewer?.setPaused(true);
    const title=$('panel-title'),content=$('panel-content');
    if(custom){
      title.textContent=custom.title;content.innerHTML=custom.html;custom.bind?.();
    }else if(kind==='collection'){
      title.textContent='修复图鉴';
      content.innerHTML='<p>每一件旧物，都有重新被珍惜的模样。</p><div class="items"><button class="item" data-artifact="plate">'+art('plate')+'<b>青花折枝盘</b><small>今日桌上 · 等待修复</small></button><button class="item" data-artifact="vase">'+art('vase')+'<b>青花小梅瓶</b><small>藏品预览</small></button></div><button class="panel-action" id="go-work">回到修复台</button>';
      $('go-work').onclick=()=>{closeModal();changeView('work');};
      content.querySelector('.item small').textContent=recordExists()?'已修复 · 清洗、拼接、填缝、刮平、抛光':model.step==='finished'?'已完成 · 待收入图鉴':'今日桌上 · '+labels[model.step];
      content.querySelector('[data-artifact=vase]').remove();
      content.querySelector('.item b').textContent=window.repairIdentity(model.step,window.__ASSET_CATALOG?.items.find(i=>i.id===selection.itemId),selection.grade).title;
      content.querySelectorAll('[data-artifact]').forEach(button=>button.onclick=()=>{if(button.dataset.artifact==='plate'){closeModal();changeView('work');}else toast('小梅瓶已入册，先修好桌上的青花盘。');});
    }else if(kind==='market'){
      title.textContent='旧物市场';
      content.innerHTML='<div class="market-canopy" aria-hidden="true"><svg viewBox="0 0 300 36"><path d="M14 2H286L300 22H0Z" fill="#e9dfbd" stroke="#8d7954" stroke-width="1.5"/><path d="M30 2H60L55 22H20ZM90 2H120L117 22H82ZM150 2H180L180 22H150ZM210 2H240L248 22H215ZM270 2H286L300 22H283Z" fill="#6b8d99"/><path d="M0 22Q10 39 20 22Q38 39 55 22Q68 39 82 22Q100 39 117 22Q134 39 150 22Q165 39 180 22Q198 39 215 22Q232 39 248 22Q265 39 283 22Q292 36 300 22" fill="#e9dfbd" stroke="#8d7954" stroke-width="1.5"/></svg></div><p>集市刚开张。竹篮里的旧瓷，等一个识货的人。</p><div class="items"><div class="item">'+art('plate')+'<b>一篮青花碎片</b><small>细看纹样，再找有缘的一件</small></div><div class="item">'+art('vase')+'<b>缺口小梅瓶</b><small>下一件旧物</small></div></div><button class="panel-action" id="market-work">先修好这一件</button><p style="font-size:11px;text-align:center">这次先逛逛，交易玩法还没接入。</p>';
      $('market-work').onclick=()=>{closeModal();changeView('work');};
    }else{
      title.textContent='工坊设置';
      content.innerHTML='<label class="setting-row"><span>减少动态效果</span><input id="reduce" type="checkbox" '+(state.reduced?'checked':'')+'></label><p>关闭场景摆动与自动转动，仍可手动拖动器物。</p><button class="panel-action" id="restart">重新看工坊开场</button>';
      $('reduce').onchange=e=>{state.reduced=e.target.checked;app.classList.toggle('reduced',state.reduced);sync();};
      content.insertAdjacentHTML('afterbegin','<label class="setting-row"><span>操作声音</span><input id="clean-sound" type="checkbox" '+(feedbackPrefs.sound?'checked':'')+'></label><label class="setting-row"><span>轻触振动（设备支持时）</span><input id="clean-haptic" type="checkbox" '+(feedbackPrefs.haptic?'checked':'')+'></label>');
      for(const [id,key] of [['clean-sound','sound'],['clean-haptic','haptic']])$(id).onchange=e=>{
        stopFeedback();feedbackPrefs[key]=e.target.checked;
        try{localStorage.setItem('shici-feedback-v1',JSON.stringify(feedbackPrefs));}catch{}
      };
      $('restart').onclick=()=>{closeModal();state.assembled=false;changeView('home');viewer?.replay();const sign=$('sign');sign.style.animation='none';void sign.offsetWidth;sign.style.animation='';};
      const reset=document.createElement('button');reset.className='panel-action';reset.textContent='重新修复这一件';
      reset.hidden=Boolean(window.MarketAuction);
      reset.onclick=()=>{closeModal();resetRepair();changeView('work');};
      content.append(reset);
    }
    content.querySelectorAll('.item').forEach((item,index)=>item.style.setProperty('--i',index));
    $('close').focus({preventScroll:true});app.scrollLeft=0;app.scrollTop=0;
  }
  function resetRepair(){
    finishReveal?.reset();
    model=new window.RepairModel();saved=null;assetRecord=null;app.classList.remove('just-finished');
    viewer?.setRepair(model,repairCallback);viewer?.setAssemblyGuide(needsAssemblyGuide());persist();state.flipped=false;sync();
  }
  // Keep the same callback when replacing a completed model for another run.
  const repairCallback=viewer?.getRepairCallback?.();
  async function loadPurchase(purchase){
    if(!purchase?.itemId||!window.__ASSET_CATALOG.items.some(i=>i.id===purchase.itemId&&i.grades.includes(purchase.grade)))return;
    if(selection.batchId===purchase.batchId)return;
    finishReveal?.clear();persist();stopFeedback();state.busy=true;
    try{
      const next={itemId:purchase.itemId,grade:purchase.grade,batchId:purchase.batchId};
      const nextViewer=await window.Ceramic3D.createViewer($('viewer3d'),next);
      viewer.dispose();viewer=nextViewer;selection=next;SAVE='shici-original-layout-repair-v2-'+selection.batchId;
      RECORD='shici-original-layout-record-v2-'+selection.batchId;
      try{saved=JSON.parse(localStorage.getItem(SAVE));localStorage.setItem(ACTIVE,JSON.stringify(selection));}catch{saved=null;}
      model=new window.RepairModel(saved);assetRecord=null;
      if(model.step==='finished')try{const record=JSON.parse(localStorage.getItem(RECORD));if(record?.batchId===selection.batchId)assetRecord=record;}catch{}
      state.flipped=false;app.classList.remove('just-finished');
      viewer.setRepair(model,repairCallback);viewer.setAssemblyGuide(needsAssemblyGuide());persist();sync();await viewer.ready;
    }finally{state.busy=false;}
  }
  window.__selectArtifact=(itemId,grade)=>loadPurchase({itemId,grade,batchId:`preview-${itemId}-G${grade}`});
  function recordFinished({audioReveal=false}={}){
    if(model.step!=='finished')return null;
    assetRecord ||= {name:window.__ASSET_CATALOG?.items.find(i=>i.id===selection.itemId)?.name||'青花折枝盘',...selection,completedAt:new Date().toISOString(),operations:['清洗','拼接','填缝','刮平','抛光'],
      ...(model.condition!==null?{condition:model.condition}:{})};
    try{
      localStorage.setItem(SAVE,JSON.stringify(model.snapshot()));
      localStorage.setItem(RECORD,JSON.stringify(assetRecord));
    }catch{toast('修复已完成，但存档未能保存，请保留页面并重试。');return null;}
    window.dispatchEvent(new CustomEvent('artifact-recorded',{detail:{...assetRecord,audioReveal}}));
    const store=window.MarketExperience?.getStore();
    if(store?.getRepair&&!store.getRepair(selection.batchId))return null;
    return assetRecord;
  }
  $('primary').onclick=()=>{
    if(state.busy)return;
    if(state.view==='home'){if(window.MarketExperience?.materials)window.MarketExperience.materials();else changeView('work');return;}
    if(model.step==='finished'){
      if(!recordFinished())return;
      if(window.WorkshopAuction){window.WorkshopAuction.open(selection.batchId);return;}
      toast(assetRecord.name+'已收入修复图鉴。');
      if(window.WorkshopCollection)window.WorkshopCollection.enter();else openModal('collection');
    }
  };
  $('viewer3d').onclick=()=>{if(state.view==='home'){if(window.MarketExperience?.materials)window.MarketExperience.materials();else changeView('work');}};
  function closeRestorerSpeech(){
    $('restorer-bubble').hidden=true;
    $('restorer-talk').setAttribute('aria-expanded','false');
  }
  $('restorer-talk').onclick=()=>{
    if(state.view!=='home'||state.busy||state.modal)return;
    const bubble=$('restorer-bubble');
    bubble.hidden=!bubble.hidden;
    $('restorer-talk').setAttribute('aria-expanded',String(!bubble.hidden));
  };
  $('back').onclick=()=>changeView('home');
  $('cabinet').onclick=()=>openModal('collection');
  $('market').onclick=()=>openModal('market');
  $('settings').onclick=()=>openModal('settings');
  $('wallet').onclick=()=>toast('手头有 120 枚铜钱，够去集市淘一件旧物。');
  $('close').onclick=closeModal;$('shade').onclick=closeModal;
  $('flip').onclick=()=>{state.flipped=viewer?.flip()||false;$('flip').textContent=state.flipped?'看正面 ↻':'看底款 ↻';};
  $('replay').onclick=()=>{
    if(window.MarketAuction){if(recordFinished())window.WorkshopCollection?.enter();return;}
    resetRepair();toast(`又拾到 ${model.count} 片旧物，慢慢来。`);
  };
  window.addEventListener('pagehide',persist);
  window.addEventListener('auction-ledger-changed',()=>{updateRepair();void syncHome();});
  window.addEventListener('artifact-recorded',()=>queueMicrotask(()=>{void syncHome();}));
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!$('restorer-bubble').hidden){closeRestorerSpeech();return;}
    if(!state.modal)return;
    if(e.key==='Escape'){closeModal();return;}
    if(e.key==='Tab'){
      const nodes=[...$('modal').querySelectorAll('button,input,a')].filter(n=>!n.disabled);
      const first=nodes[0],last=nodes[nodes.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus({preventScroll:true});}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus({preventScroll:true});}
    }
  });
  document.addEventListener('visibilitychange',()=>document.body.classList.toggle('page-hidden',document.hidden));
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#restorer-talk'))closeRestorerSpeech();
    const button=e.target.closest('button');
    if(button&&!button.disabled)button.classList.add('pressed');
  });
  function releaseButtons(){
    document.querySelectorAll('button.pressed').forEach(button=>{
      button.classList.remove('pressed');
      if(state.reduced||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      button.animate([{transform:'translateY(2px) scale(.95)'},{transform:'translateY(-1px) scale(1.035)',offset:.5},
        {transform:'scale(.99)',offset:.8},{transform:'none'}],{duration:420,easing:'cubic-bezier(.2,.8,.2,1)'});
    });
  }
  document.addEventListener('pointerup',releaseButtons);
  document.addEventListener('pointercancel',releaseButtons);
  window.WorkshopUI={changeView,closeModal,toast,state,still,loadPurchase,recordFinished,getSelection:()=>({...selection}),
    panel:(title,html,bind)=>openModal('market',{title,html,bind}),settings:()=>openModal('settings')};
  window.__WORKSHOP_VIEWER_PAUSE=value=>{stopFeedback();viewer?.setPaused(value);homeViewer?.setPaused(value||state.view!=='home');if(!value){viewer?.renderNow();homeViewer?.renderNow();}};
  window.dispatchEvent(new Event('workshop-ready'));
  sync();
  phase('boot');
  Promise.all([
    ...[...app.querySelectorAll('img')].map(image=>image.decode().catch(()=>{})),
    viewer?.ready
  ]).then(enterScene).catch(error=>{console.error(error);phase('ready');state.busy=false;});
})();
