import {attachTools,TOOL_DEFINITIONS as defs} from './tool-state.mjs';
function init(){
  if(!window.MarketExperience||!window.WorkshopUI){window.addEventListener('workshop-ready',init,{once:true});return;}
  const ui=window.WorkshopUI,$=id=>document.getElementById(id),store=window.MarketExperience.getStore();
  attachTools(store);
  const gift=store.tools.grantTestKit();
  if(!gift.ok)ui.toast(gift.message);
  // A later saved stage closes a reservation left open by an interrupted save.
  const order=['collect','clean','assemble','fill','scrape','polish','finished'];
  for(const use of [...store.data.tools.uses]){
    let saved;try{saved=JSON.parse(localStorage.getItem('shici-original-layout-repair-v2-'+use.batchId));}catch{}
    if(!use.finished&&order.indexOf(saved?.step)>order.indexOf(use.step))store.tools.finishUse(use.batchId,use.step);
  }
  const defaults={clean:['brush','软刷'],fill:['glue','原胶笔'],scrape:['blade','原刮片'],polish:['cloth','原软布']};
  const steps={clean:'清洗',fill:'填缝',scrape:'刮平',polish:'抛光'};
  function changed(){window.dispatchEvent(new Event('workshop-tool-changed'));window.MarketExperience.updateWallet();}
  function open(){
    if(ui.state.busy)return;
    const s=store.data.tools;
    const batch=window.__gameState?.()?.batchId||'starter';
    ui.panel('随身工具',`<p class="tool-note">升级道具为一次性：一件用于一件瓷器的对应工序，用完需重新购买。惯用工具可随时使用。</p>
      <div class="tool-equipped">${Object.entries(defaults).map(([step,[id,name]])=>`<div><span>${steps[step]}</span><button data-equip-step="${step}" data-equip-id="${id}" aria-pressed="${s.equipped[step]===id}">${name}</button>${Object.keys(defs).filter(key=>defs[key].step===step).map(key=>{
        const active=s.uses.some(u=>u.id===key&&u.batchId===batch&&u.step===step&&!u.finished);
        return `<button data-equip-step="${step}" data-equip-id="${key}" aria-pressed="${s.equipped[step]===key}" ${s.quantities[key]||active?'':'disabled'}>${defs[key].name} ×${s.quantities[key]}${active?' · 本次使用中':''}</button>`;
      }).join('')}</div>`).join('')}</div>
      <button id="tools-close" class="panel-action">收好工具</button>`,()=>{
      $('tools-close').onclick=ui.closeModal;
      document.querySelectorAll('[data-equip-step]').forEach(b=>b.onclick=()=>{
        const previous=store.data.tools.equipped[b.dataset.equipStep];
        const r=store.tools.equip(b.dataset.equipStep,b.dataset.equipId);
        if(r.ok){
          if(previous!==b.dataset.equipId)void window.WorkshopAudio?.play(defs[b.dataset.equipId]?'equip_'+b.dataset.equipId:'pickup');
          changed();open();
        }else ui.toast(r.message);
      });
    });
  }
  function inspect(lot){
    if(ui.state.busy||!lot||lot.sold)return;
    const d=defs[lot.toolId];if(!d)return;
    const price=lot.price,enough=store.data.wallet-price>=60;
    ui.panel(d.name,`<div class="tool-preview"><span class="tool-silhouette ${lot.toolId}"></span></div><p>${d.description}</p>
      <p class="tool-note">一次性 · 用于一件瓷器的${steps[d.step]}工序 · 首次有效使用扣除一件</p>
      <div class="market-cost-list"><div class="market-cost-row"><span>摊主报价</span><b>${price} 文</b></div><div class="market-cost-row"><span>钱袋余额</span><b>${store.data.wallet} 文</b></div></div>
      <p class="tool-note">${enough?'买后留有 '+(store.data.wallet-price)+' 文。':'买后需留足 60 文，够下一趟淘旧物。'}</p>
      <button id="tool-buy" class="panel-action" ${enough?'':'disabled'}>买下 · ${price} 文</button>
      ${lot.toolId==='watergun'&&!store.data.tools.trialUsed?'<button id="tool-trial" class="panel-action secondary">借回试洗一片 · 免费</button>':''}
      <button id="tool-return" class="panel-action secondary">放回，继续逛</button>`,()=>{
      $('tool-return').onclick=ui.closeModal;
      $('tool-buy').onclick=()=>{
        const r=store.tools.buy(lot.id,lot.deliveryId);
        if(!r.ok){ui.toast(r.message);return;}
        changed();ui.closeModal();window.MarketExperience.refreshStall();
        void window.WorkshopAudio?.play('coin');
        void window.WorkshopAudio?.play('equip_'+lot.toolId,{delay:.28});
        ui.toast('工具收好了，修复时自动使用。');
      };
      if($('tool-trial'))$('tool-trial').onclick=()=>{
        const state=window.__gameState?.();
        const candidates=[state?.batchId,...store.data.purchases.filter(p=>!store.getRepair?.(p.batchId)).map(p=>p.batchId),'starter'].filter(Boolean);
        const eligible=[...new Set(candidates)].map(batch=>{
          let saved;try{saved=JSON.parse(localStorage.getItem('shici-original-layout-repair-v2-'+batch));}catch{}
          return {batch,saved};
        }).find(({batch,saved})=>!store.getRepair?.(batch)&&(!saved||['collect','clean'].includes(saved.step)));
        if(!eligible){ui.toast('先带回一组待洗碎片，再来借用。');return;}
        const r=store.tools.trial(eligible.batch,eligible.saved?.active||0);
        if(r.ok){changed();ui.closeModal();void window.WorkshopAudio?.play('equip_watergun');ui.toast('已借到水枪，回工坊试洗一片。');}else ui.toast(r.message);
      };
    });
  }
  window.WorkshopTools={open,inspect,definition:id=>defs[id],effect:(...a)=>store.tools.effect(...a),finishTrial:(...a)=>store.tools.finishTrial(...a),
    beginUse:(...a)=>store.tools.beginUse(...a),finishUse:(...a)=>store.tools.finishUse(...a)};
  const button=document.createElement('button');button.id='repair-tools-open';button.className='repair-tools-open';button.textContent='换工具';button.onclick=open;
  $('scene-frame').append(button);
}
if(typeof window!=='undefined')init();
