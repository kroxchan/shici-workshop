(() => {
  const app=document.getElementById('app');
  const frame=document.getElementById('scene-frame');
  const collection=document.getElementById('collection-route');
  const viewport=document.getElementById('collection-viewport');
  const curtain=document.getElementById('collection-curtain');
  const reduced=()=>app.classList.contains('reduced')||matchMedia('(prefers-reduced-motion:reduce)').matches;
  let busy=false,opened=false,balance=1280,toastTimer;
  let friendMode=false,friendReturn,roomToken=0,loadingRoom=false;
  async function loadRoom(view){
    const token=++roomToken;
    const ready=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{window.removeEventListener('message',receive);reject(new Error('藏品室加载超时'));},30000);
      function receive(e){
        if(e.source===viewport.contentWindow&&e.data?.type==='collection-ready'&&e.data.token===token){
          clearTimeout(timer);window.removeEventListener('message',receive);resolve();
        }
      }
      window.addEventListener('message',receive);
    });
    const boot=JSON.stringify({view,token}).replaceAll('<','\\u003c');
    viewport.srcdoc=window.__COLLECTION_ROOM_HTML.replace('<head>',`<head><script>const boot=${boot};window.__COLLECTION_FRIEND_VIEW=boot.view;window.__COLLECTION_ROOM_TOKEN=boot.token;<\/script>`);
    await ready;
  }
  async function enterFriend(view,returnTo){
    if(busy||opened||loadingRoom)return;
    friendMode=true;friendReturn=returnTo;
    loadingRoom=true;
    try{await loadRoom(view);loadingRoom=false;await enter();}
    catch(error){
      friendMode=false;friendReturn=null;
      try{await loadRoom(null);}catch{}
      window.WorkshopUI.toast(error.message);
    }finally{loadingRoom=false;}
  }
  // Keep one owned animation. Cancel it explicitly after committing its result;
  // enumerating getAnimations() can miss automatically replaced filling effects.
  async function fadeCollection(from,to){
    collection.style.opacity=String(from);
    if(reduced()){collection.style.opacity=String(to);return;}
    const animation=collection.animate([{opacity:from},{opacity:to}],{
      duration:220,fill:'forwards',easing:'ease-in-out'
    });
    try {await animation.finished;} catch {}
    finally {collection.style.opacity=String(to);animation.cancel();}
  }
  const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  curtain.hidden=true;
  async function enter(){
    if(busy||opened||loadingRoom||app.dataset.phase!=='ready')return;
    busy=true;app.classList.add('collection-opening','dialog-open');
    collection.style.pointerEvents='none';
    try {
      window.__WORKSHOP_VIEWER_PAUSE?.(true);
      collection.style.opacity='0';
      collection.hidden=false;opened=true;
      viewport.contentWindow.postMessage({type:'collection-visibility',visible:true},'*');
      await nextFrame();
      await fadeCollection(0,1);
    } finally {
      app.classList.add('collection-open');app.classList.remove('collection-opening');
      collection.style.opacity='1';collection.style.pointerEvents='';
      viewport.focus();busy=false;
    }
  }
  async function back(){
    if(busy||!opened)return;
    busy=true;collection.style.pointerEvents='none';
    // Reveal and redraw the actual homepage before the collection fades out.
    app.classList.remove('collection-open','dialog-open');
    try {
      window.__WORKSHOP_VIEWER_PAUSE?.(false);
      await nextFrame();
      await fadeCollection(1,0);
    } finally {
      collection.hidden=true;opened=false;
      collection.style.opacity='1';collection.style.pointerEvents='';
      viewport.contentWindow.postMessage({type:'collection-visibility',visible:false},'*');
      document.getElementById('cabinet').focus();busy=false;
    }
    if(friendMode){
      friendMode=false;const returnTo=friendReturn;friendReturn=null;
      loadingRoom=true;
      try{await loadRoom(null);returnTo?.();}catch(error){window.WorkshopUI.toast(error.message);}
      finally{loadingRoom=false;}
    }
  }
  document.getElementById('cabinet').onclick=enter;
  document.getElementById('wallet').onclick=()=>{
    const toast=document.getElementById('toast');
    toast.textContent=`手头有 ${balance.toLocaleString('zh-CN')} 文，修复成就还能领新奖励。`;
    toast.classList.add('show');clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>toast.classList.remove('show'),2400);
  };
  window.addEventListener('message',e=>{
    if(e.source!==viewport.contentWindow)return;
    if(e.data?.type==='collection-back')back();
    if(e.data?.type==='collection-coins'){
      if(friendMode)return;
      balance=e.data.coins;
      const b=document.querySelector('#wallet b');
      if(b)b.textContent=String(e.data.coins);
    }
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened)back();});
  window.WorkshopCollection={enter,enterFriend,back,getInfo:()=>({busy:busy||loadingRoom,opened,friendMode})};
})();
