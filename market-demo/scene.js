(() => {
  const $=id=>document.getElementById(id);
  const app=$('app');
  // One fixed reference coordinate space for artwork, occlusion masks and 3D.
  new ResizeObserver(()=>{
    const scale=Math.min(app.clientWidth/390,app.clientHeight/844);
    app.style.setProperty('--scene-scale',scale);
  }).observe(app);
  const state={view:'home',assembled:false,reduced:false,modal:null,flipped:false,busy:true};
  let viewer,toastTimer,lastFocus,closeTimer;
  try{viewer=window.Ceramic3D.createViewer($('viewer3d'));}
  catch(error){console.error(error);$('stage').textContent='三维器物暂时未能加载，请使用支持 WebGL 的浏览器。';$('primary').disabled=true;}
  const art=kind=>{
    if(kind==='vase') return '<svg viewBox="0 0 120 130" aria-hidden="true"><path d="M45 6H75L71 23L72 48Q100 78 89 110Q83 125 60 125Q36 125 31 110Q20 78 48 48L49 23Z" fill="#f9f1d9" stroke="#456b85" stroke-width="2"/><path d="M43 12H77M35 99Q59 114 86 99M47 41H73" fill="none" stroke="#396683" stroke-width="3"/><path d="M44 84Q57 54 79 76M50 100Q66 74 76 99" fill="none" stroke="#496f8b" stroke-width="3"/><path d="M58 75Q32 62 40 83Q52 89 58 75M68 81Q90 62 85 88Q77 93 68 81Z" fill="#517794"/></svg>';
    return '<svg viewBox="0 0 120 130" aria-hidden="true"><ellipse cx="60" cy="71" rx="51" ry="40" fill="#f9f1d9" stroke="#466b86" stroke-width="2"/><ellipse cx="60" cy="69" rx="44" ry="33" fill="none" stroke="#517694" stroke-width="2"/><ellipse cx="60" cy="69" rx="33" ry="25" fill="none" stroke="#517694"/><path d="M42 90Q73 64 75 48M57 78Q45 54 38 60M65 64Q81 77 87 68" fill="none" stroke="#4c7492" stroke-width="3"/><path d="M42 57Q26 43 26 62Q30 73 42 57M74 52Q62 28 57 49Q61 62 74 52M81 69Q95 51 98 73Q89 80 81 69" fill="#4c7492"/></svg>';
  };
  function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2400);}
  function sync(){
    app.dataset.view=state.view;
    $('work-heading').hidden=state.view!=='work';
    $('work-controls').hidden=state.view!=='work';
    $('market-experience').hidden=state.view!=='market';
    $('primary').querySelector('strong').textContent=state.view==='home'?'开始修复':state.assembled?'再看碎片':'看看拼合效果';
    $('subline').textContent=state.view==='home'?'清洗 · 拼接 · 抛光':state.assembled?'纹样又连起来了。翻过来，还有一枚底款。':'六片青花，等你拼回一朵花。';
    $('flip').textContent=state.flipped?'看正面 ↻':'看底款 ↻';
    viewer?.setState(state.view==='market'?'home':state.view,state.assembled,state.reduced);
    viewer?.setPaused(state.view==='market'||Boolean(state.modal));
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
    state.busy=true;phase('closing');
    const cover=app.querySelector('.transition');
    if(!still())await cover.animate([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out',fill:'forwards'}).finished;
    phase('covered');
    cover.getAnimations().forEach(a=>a.cancel());
    // Camera, stage dimensions and occlusion all change under a fully opaque cover.
    state.view=view;state.flipped=false;onCovered?.();sync();
    void $('stage').offsetWidth;
    await nextFrame();
    await enterScene();
    if(view==='work')$('back').focus();else if(view==='market')$('market-return')?.focus();else $('primary').focus();
  }
  function closeModal(){
    if($('modal').classList.contains('closing'))return;
    $('modal').classList.add('closing');
    closeTimer=setTimeout(()=>{
      $('modal').hidden=true;$('modal').classList.remove('closing');app.classList.remove('dialog-open');
      delete app.dataset.panel;state.modal=null;viewer?.setPaused(state.view==='market');if(lastFocus?.isConnected)lastFocus.focus();
    },state.reduced?0:220);
  }
  function openModal(kind,custom){
    if(state.busy)return;
    clearTimeout(closeTimer);$('modal').classList.remove('closing');
    $('modal').dataset.kind=kind;app.dataset.panel=kind;
    lastFocus=document.activeElement;state.modal=kind;$('modal').hidden=false;app.classList.add('dialog-open');viewer?.setPaused(true);
    const title=$('panel-title'),content=$('panel-content');
    if(custom){
      title.textContent=custom.title;content.innerHTML=custom.html;custom.bind?.();
    }else if(kind==='collection'){
      title.textContent='藏品册';
      content.innerHTML='<p>每一件旧物，都有重新被珍惜的模样。</p><div class="items"><button class="item" data-artifact="plate">'+art('plate')+'<b>青花折枝盘</b><small>今日桌上 · 等待修复</small></button><button class="item" data-artifact="vase">'+art('vase')+'<b>青花小梅瓶</b><small>藏品预览</small></button></div><button class="panel-action" id="go-work">回到修复台</button>';
      $('go-work').onclick=()=>{closeModal();changeView('work');};
      content.querySelectorAll('[data-artifact]').forEach(button=>button.onclick=()=>{if(button.dataset.artifact==='plate'){closeModal();changeView('work');}else toast('小梅瓶已入册，先修好桌上的青花盘。');});
    }else if(kind==='market'){
      title.textContent='旧物市场';
      content.innerHTML='<div class="market-canopy" aria-hidden="true"><svg viewBox="0 0 300 36"><path d="M14 2H286L300 22H0Z" fill="#e9dfbd" stroke="#8d7954" stroke-width="1.5"/><path d="M30 2H60L55 22H20ZM90 2H120L117 22H82ZM150 2H180L180 22H150ZM210 2H240L248 22H215ZM270 2H286L300 22H283Z" fill="#6b8d99"/><path d="M0 22Q10 39 20 22Q38 39 55 22Q68 39 82 22Q100 39 117 22Q134 39 150 22Q165 39 180 22Q198 39 215 22Q232 39 248 22Q265 39 283 22Q292 36 300 22" fill="#e9dfbd" stroke="#8d7954" stroke-width="1.5"/></svg></div><p>集市刚开张。竹篮里的旧瓷，等一个识货的人。</p><div class="items"><div class="item">'+art('plate')+'<b>一篮青花碎片</b><small>细看纹样，再找有缘的一件</small></div><div class="item">'+art('vase')+'<b>缺口小梅瓶</b><small>下一件旧物</small></div></div><button class="panel-action" id="market-work">先修好这一件</button><p style="font-size:11px;text-align:center">这次先逛逛，交易玩法还没接入。</p>';
      $('market-work').onclick=()=>{closeModal();changeView('work');};
    }else{
      title.textContent='工坊设置';
      content.innerHTML='<label class="setting-row"><span>减少动态效果</span><input id="reduce" type="checkbox" '+(state.reduced?'checked':'')+'></label><p>关闭场景摆动与自动转动，仍可手动拖动器物。</p><button class="panel-action" id="restart">重新看工坊开场</button><button class="market-small-button" id="market-presets">市场试玩设置</button>';
      $('reduce').onchange=e=>{state.reduced=e.target.checked;app.classList.toggle('reduced',state.reduced);sync();};
      $('restart').onclick=()=>{closeModal();state.assembled=false;changeView('home');viewer?.replay();const sign=$('sign');sign.style.animation='none';void sign.offsetWidth;sign.style.animation='';};
      $('market-presets').onclick=()=>window.MarketExperience?.settings();
    }
    content.querySelectorAll('.item').forEach((item,index)=>item.style.setProperty('--i',index));
    $('close').focus();
  }
  $('primary').onclick=()=>{if(state.busy)return;if(state.view==='home'){changeView('work');return;}state.assembled=!state.assembled;state.flipped=false;sync();};
  $('viewer3d').onclick=()=>{if(state.view==='home')changeView('work');};
  $('back').onclick=()=>changeView('home');
  $('cabinet').onclick=()=>openModal('collection');
  $('market').onclick=()=>window.MarketExperience?.open();
  $('settings').onclick=()=>openModal('settings');
  $('wallet').onclick=()=>window.MarketExperience?.wallet();
  $('close').onclick=closeModal;$('shade').onclick=closeModal;
  $('flip').onclick=()=>{state.flipped=viewer?.flip()||false;$('flip').textContent=state.flipped?'看正面 ↻':'看底款 ↻';};
  $('replay').onclick=()=>{state.flipped=false;viewer?.replay();$('flip').textContent='看底款 ↻';};
  document.addEventListener('keydown',e=>{
    if(!state.modal)return;
    if(e.key==='Escape'){closeModal();return;}
    if(e.key==='Tab'){
      const nodes=[...$('modal').querySelectorAll('button,input,a')].filter(n=>!n.disabled);
      const first=nodes[0],last=nodes[nodes.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    }
  });
  document.addEventListener('visibilitychange',()=>document.body.classList.toggle('page-hidden',document.hidden));
  document.addEventListener('pointerdown',e=>{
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
  window.WorkshopUI={changeView,closeModal,toast,state,
    panel:(title,html,bind)=>openModal('market',{title,html,bind}),
    settings:()=>openModal('settings'),still};
  sync();
  phase('boot');
  Promise.all([
    ...[...app.querySelectorAll('img')].map(image=>image.decode().catch(()=>{})),
    viewer?.ready
  ]).then(enterScene).catch(error=>{console.error(error);phase('ready');state.busy=false;});
})();
