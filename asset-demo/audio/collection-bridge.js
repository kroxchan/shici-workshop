// The parent owns playback; this iframe forwards accepted user actions only.
(()=>{
  document.addEventListener('pointerdown',()=>{try{parent.WorkshopAudio?.unlock();}catch{}},{passive:true,capture:true});
  document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')try{parent.WorkshopAudio?.unlock();}catch{}},{capture:true});
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button,summary');
    if(b&&!b.disabled&&!b.closest('[inert]')&&b.getAttribute('aria-disabled')!=='true')
      parent.postMessage({type:'workshop-audio',name:'click'},'*');
  },{capture:true});
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-grade],#prev,#next,#directory');
    if(b&&!b.disabled)parent.postMessage({type:'workshop-audio',name:'page'},'*');
  });
})();
