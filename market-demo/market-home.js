/* 旧物市场只通过既有工坊的入口、纸页弹层和场景转场进入。 */
(function initMarket() {
  if(!window.WorkshopUI){window.addEventListener('workshop-ready',initMarket,{once:true});return;}
  const $=id=>document.getElementById(id), ui=window.WorkshopUI;
  const store=new window.MarketStore(), D=window.MarketData, app=$('app');
  window.MarketAuction?.attach(store,{data:D,assets:window.MarketAssets});
  const drawings=window.MarketArtwork;
  let selectedMarket=store.data.session?.marketId||'M1',screen='select';
  const mkt=id=>D.markets.find(m=>m.id===id);
  const row=(title,value,emphasis=false)=>`<div class="market-cost-row ${emphasis?'emphasis':''}"><span>${title}</span><b>${value}</b></div>`;
  const action=(id,label,secondary=false,disabled=false)=>`<button class="panel-action ${secondary?'secondary':''}" id="${id}" ${disabled?'disabled':''}>${label}</button>`;
  const ART={CERAMIC:'assets/market-shards-ceramic.png',POTTERY:'assets/market-shards-pottery.png',JADE:'assets/market-shards-jade.png',BRONZE:'assets/market-shards-bronze.png'};
  const asset=b=>b.inspectionGift?(window.MarketAssets?.image(b)||ART[b.category]):(window.__MARKET_ASSET_IMAGES?.C001||ART.CERAMIC);
  const packages=()=>store.data.purchases;
  const inspectionTitle=p=>p.inspectionGift&&window.MarketAssets?.validInspectionGift(p)?
    '巡检 · '+['普品','佳品','珍品','名品','传世品'][p.grade-1]+' · '+p.inspectionName:null;
  const backgrounds={M1:'青石巷口与竹影旧墙',M2:'古玩街红木店铺与灯笼',M3:'河畔柳影、流水与石桥',M4:'名家庭院、木厅与山石'};
  const shard=(b,extra='')=>`<img class="market-shards ${extra}" src="${asset(b)}" alt="未鉴定旧物包">`;
  const wire=(id,fn)=>{if($(id))$(id).onclick=fn;};
  function updateWallet(){
    const live=$('wallet').querySelector('b');
    live.classList.add('live-balance');live.textContent=store.data.wallet;
    live.style.fontSize=store.data.wallet>9999?'15px':store.data.wallet>999?'18px':'20px';
    $('wallet').setAttribute('aria-label','铜钱余额 '+store.data.wallet+' 文');
  }
  function open(){
    if(ui.state.busy)return;
    ui.closeModal();
    if(ui.state.view==='market'&&screen==='select'){renderSelection();return;}
    ui.changeView('market',()=>{screen='select';renderSelection();});
  }
  function header(){
    const n=store.data.wallet;
    return `<header class="market-heading"><button class="back" id="market-return">‹ <span>回工坊</span></button>
      <div class="market-wallet" aria-label="铜钱余额 ${n} 文"><img src="assets/wallet-control.png" alt=""><b style="font-size:${n>9999?15:n>999?18:20}px">${n}</b></div></header>`;
  }
  function renderSelection(){
    const m=mkt(selectedMarket),s=store.data,locked=!store.unlocked(m),visit=s.session;
    const relief=store.marketFundsOffer?.();
    const recovery=relief?.amount?'cash':s.wallet<60&&['sale','repair'].includes(relief?.kind)?relief.kind:null;
    delete $('market-experience').dataset.audioMarket;
    $('market-experience').className='market-experience market-selection';
    $('market-experience').innerHTML=`<img class="market-courtyard" src="assets/market-courtyard.jpg" alt="工坊月洞门外的竹影集市">${header()}
      <h2 class="shop-sign market-title">旧物集市<small>沿街寻旧物 · 一摊一遇</small></h2>
      <p class="market-map-intro">钱袋在身边，今日往哪走？</p>
      <div class="market-map" aria-label="四级市场导览"><svg class="market-map-road" viewBox="0 0 350 410" aria-hidden="true"><path d="M72 60Q173 4 282 78Q344 166 212 188Q34 213 62 300Q133 397 288 320" fill="none" stroke="#d4bf8f" stroke-width="14" stroke-linecap="round"/><path d="M72 60Q173 4 282 78Q344 166 212 188Q34 213 62 300Q133 397 288 320" fill="none" stroke="#b09c72" stroke-width="1.4" stroke-dasharray="4 8"/></svg>
      ${D.markets.map((venue,i)=>{
        const closed=!store.unlocked(venue),active=venue.id===selectedMarket;
        return `<button class="market-map-card ${closed?'is-locked':''} ${active?'is-selected':''}" data-market-choice="${venue.id}" style="--i:${i}" aria-pressed="${active}" aria-label="${venue.name}，${closed?'尚未开放':'已开放'}，入场${venue.entry}文">
          <span class="market-map-rank">${['一','二','三','四'][i]}级</span><span class="market-map-art">${drawings.venue(i)}</span>
          <strong>${venue.name}</strong><span class="market-map-price">入场 ${venue.entry} 文 · 碎片 ${venue.price} 文</span>
          <small>${closed?'曾有 '+venue.threshold.toLocaleString('zh-CN')+' 文开放':'已开放 · 可以逛逛'}</small>${active?'<i class="market-chosen-seal">此处</i>':''}</button>`;
      }).join('')}</div>
      <div class="market-map-footer"><h3>${m.name}</h3><p>${m.subtitle}</p>
        <small>${locked?'距开放还差 '+(m.threshold-s.maxWallet).toLocaleString('zh-CN')+' 文':m.range+' · 一组碎片，可修成一件'}</small>
        <button class="primary market-map-go" id="market-map-go" ${locked&&!visit&&!recovery?'disabled':''}><span class="corner left">❧</span><strong>${recovery==='cash'?'领取补助':recovery==='sale'?'拍卖变现':recovery==='repair'?'继续修复':visit?'继续上一趟 · 第 '+(visit.stallIndex+1)+' 摊':locked?'这处尚未开放':'去逛逛 · 入场 '+m.entry+' 文'}</strong><span class="corner right">❧</span></button>
        <p class="market-map-footnote">${relief?.amount?`补至 ${relief.target} 文 · 本次 ${relief.amount} 文`:recovery==='sale'?'可售成品留在工坊':recovery==='repair'?'材料夹有待修包':'重新入场换一批货 · 换摊不再收费'}</p></div>`;
    wire('market-return',()=>ui.changeView('home'));
    document.querySelectorAll('[data-market-choice]').forEach(b=>b.onclick=()=>{selectedMarket=b.dataset.marketChoice;renderSelection();});
    wire('market-map-go',()=>{
      if(recovery==='cash'){
        const result=store.ensureMarketFunds();if(!result.ok){ui.toast(result.message);return;}
        selectedMarket=result.marketId||'M1';updateWallet();renderSelection();
        if(result.amount)ui.toast(`补助 ${result.amount} 文`);return;
      }
      if(recovery==='sale'){window.WorkshopAuction?.open(relief.batchId);return;}
      if(recovery==='repair'){materials();return;}
      if(visit){ui.changeView('market',()=>{screen='stall';render();});}else entry(m);
    });
  }
  function entry(m){
    if(store.data.session){ui.toast('上一趟市场尚未离场，请先继续逛或离场。');return;}
    const s=store.data, unlocked=store.unlocked(m), affordable=s.wallet>=m.entry;
    const can=unlocked&&affordable, after=Math.max(0,s.wallet-m.entry);
    let hint='进入后可以查看所有摊位，喜欢再买。';
    if(!unlocked)hint=`余额曾达到 ${m.threshold.toLocaleString('zh-CN')} 文后，这处市场永久开放。`;
    else if(!affordable)hint=`入场还差 ${m.entry-s.wallet} 文。先回工坊攒些铜钱吧。`;
    else if(s.purchase)hint='已有包裹独立保存，余额足够仍可继续购买。';
    else if(after<m.price)hint=`进门后可以逛，但还差 ${m.price-after} 文才买得起一组。`;
    ui.panel(m.name,`<p class="market-caption">进门前，先看看钱袋。</p>
      <div class="market-cost-list">${row('当前铜钱',s.wallet+' 文')}${row('本次入场费','− '+m.entry+' 文')}${row('交费后剩余',after+' 文',true)}${row('每组碎片',m.price+' 文')}</div>
      <div class="market-note ${!can||after<m.price?'warning':''}">${hint}</div>
      <p class="market-odds">混合盲包：${['普品','佳品','珍品','名品','传世品'].map((name,i)=>m.odds[i]?name+' '+m.odds[i]+'%':'').filter(Boolean).join(' · ')}。一趟一包 ${m.entry+m.price} 文，买后剩 ${Math.max(0,after-m.price)} 文；建议留两趟预算。</p>
      <div class="market-actions">${action('market-entry-back','换个市场',true)}${action('market-pay','交 '+m.entry+' 文入场',false,!can)}</div>
      <p class="market-caption">离场不退入场费，重新进门再收费。</p>`,()=>{
      wire('market-entry-back',open);
      wire('market-pay',()=>{
        const result=store.enter(m.id);if(!result.ok){ui.toast(result.message);return;}
        void window.WorkshopAudio?.play('coin');
        updateWallet();ui.closeModal();ui.changeView('market',()=>{screen='stall';render();});
      });
    });
  }
  function canopy(){
    return '<div class="market-awning" aria-hidden="true"><svg viewBox="0 0 300 36"><path d="M14 2H286L300 22H0Z" fill="#e9dfbd" stroke="#8d7954" stroke-width="1.5"/><path d="M30 2H60L55 22H20ZM90 2H120L117 22H82ZM150 2H180L180 22H150ZM210 2H240L248 22H215ZM270 2H286L300 22H283Z" fill="#6b8d99"/><path d="M0 22Q10 39 20 22Q38 39 55 22Q68 39 82 22Q100 39 117 22Q134 39 150 22Q165 39 180 22Q198 39 215 22Q232 39 248 22Q265 39 283 22Q292 36 300 22" fill="#e9dfbd" stroke="#8d7954" stroke-width="1.5"/></svg></div>';
  }
  function render(){
    const s=store.data, visit=s.session;if(!visit)return;
    const m=mkt(visit.marketId), index=visit.stallIndex, seller=D.stalls[index], lots=s.stock[m.id][index];
    $('market-experience').dataset.audioMarket=m.id;
    $('market-experience').className='market-experience market-stall-screen';
    $('market-experience').innerHTML=`<img class="market-courtyard" src="${window.__MARKET_BACKGROUNDS?.[m.id]||'assets/market-courtyard.jpg'}" alt="${backgrounds[m.id]}">${header()}
      <h2 class="shop-sign market-title">${m.name}<small>${seller.name} · 第 ${index+1} / 4 摊</small></h2>${canopy()}
      <div class="market-stall-set" id="market-stall-set"><div class="market-npc" aria-label="${seller.owner}微笑站在摊台后">${drawings.npc(index)}</div>
      <div class="market-vendor-note"><span>${seller.owner}</span><p>慢慢看，喜欢再带走。</p></div>
      <div class="market-counter"><div class="market-counter-art" aria-hidden="true">${drawings.table()}</div><div class="market-lots" id="market-lots">${lots.map((b,i)=>{
        const slot=drawings.lots[i],p=drawings.point(slot.u,slot.v),tag=drawings.point(slot.u,Math.min(.85,slot.v+.12)),matrix=drawings.matrix(slot.u,slot.v);
        if(b.kind==='tool'){
          const def=window.WorkshopTools.definition(b.toolId);
          return `<button class="market-lot ${b.sold?'is-sold':''}" data-market-batch="${b.id}" style="--i:${i};left:${p.x-45}px;top:${p.y-33}px" ${b.sold?'disabled':''} aria-label="${def.name}，${b.price}文">
          <span class="market-lot-ground" style="transform:${matrix}"><i class="market-contact-shadow"></i><span class="tool-silhouette market-tool-art ${b.toolId}"></span>${b.sold?'<span class="market-sold-stamp">已售</span>':''}</span>
          <span class="market-lot-tag" style="left:${tag.x-p.x+45}px;top:${tag.y-p.y+33}px;transform:${matrix}">${def.name}<b>${b.sold?'已收好':b.price+' 文'}</b></span></button>`;
        }
        return `<button class="market-lot ${b.sold?'is-sold':''}" data-market-batch="${b.id}" style="--i:${i};left:${p.x-45}px;top:${p.y-33}px" ${b.sold?'disabled':''}
        aria-label="未鉴定旧物包，${b.price}文，${b.sold?'已售':'点击查看'}">
        <span class="market-lot-ground" style="transform:${matrix}"><i class="market-contact-shadow"></i>${shard(b)}${b.sold?'<span class="market-sold-stamp">已售</span>':''}</span>
        <span class="market-lot-tag" style="left:${tag.x-p.x+45}px;top:${tag.y-p.y+33}px;transform:${matrix}">旧物盲包<b>${b.sold?'已收进包裹':b.price+' 文'}</b></span></button>`;
      }).join('')}</div></div></div>
      <div class="market-table-note">${packages().length?'已收好 '+packages().length+' 组，余额足够可继续购买。':'点摊上的东西拿起来看，不喜欢就换下一摊。'}</div>
      <footer class="market-footer"><div class="market-pager">
        <button id="market-prev" ${index===0?'disabled':''}>‹ 上一摊</button>
        <div class="market-page-no">${index+1} / 4<small>慢慢挑</small></div>
        <button id="market-next" ${index===3?'disabled':''}>下一摊 ›</button></div>
        <button class="primary market-bag-button" id="market-bag"><span class="corner left">❧</span><strong>${packages().length?'我的包裹 · '+packages().length+' 组':'我的包裹'}</strong><span class="corner right">❧</span></button>
        <p>入场费已付 ${visit.entryCost} 文 · 换摊不再收费</p></footer>`;
    wire('market-return',leave);wire('market-bag',()=>bag());wire('market-prev',()=>move(-1));wire('market-next',()=>move(1));
    let swipe=null,suppressClick=false;
    const area=$('market-lots');
    area.addEventListener('pointerdown',e=>{swipe={x:e.clientX,y:e.clientY};});
    area.addEventListener('pointercancel',()=>{swipe=null;});
    area.addEventListener('pointerup',e=>{
      if(!swipe)return;const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;
      if(Math.abs(dx)>65&&Math.abs(dy)<40){suppressClick=true;move(dx<0?1:-1);setTimeout(()=>{suppressClick=false;},450);}
    });
    area.addEventListener('click',e=>{
      if(suppressClick||ui.state.busy)return;
      const el=e.target.closest('[data-market-batch]');
      if(el&&!el.disabled)inspect(lots.find(b=>b.id===el.dataset.marketBatch));
    });
  }
  async function move(step){
    if(ui.state.busy||ui.state.modal||!store.data.session)return;
    const next=store.data.session.stallIndex+step;if(next<0||next>3)return;
    ui.state.busy=true;$('market-experience').inert=true;
    try{
      if(!ui.still())await $('market-stall-set').animate([{translate:'0 0',opacity:1},{translate:`${-step*65}px 0`,opacity:0}],
        {duration:220,easing:'ease-in',fill:'forwards'}).finished;
      store.move(next);render();
      if(!ui.still())await $('market-stall-set').animate([{translate:`${step*65}px 0`,opacity:0},{translate:'0 0',opacity:1}],
        {duration:380,easing:'cubic-bezier(.2,.8,.2,1)'}).finished;
    }finally{$('market-experience').inert=false;ui.state.busy=false;}
  }
  function inspect(b){
    if(!b||b.sold||ui.state.busy)return;
    if(b.kind==='tool'){window.WorkshopTools.inspect(b);return;}
    const s=store.data, cat=D.categories[b.category], enough=s.wallet>=b.price, allowed=enough;
    const hint=!enough?'还差 '+(b.price-s.wallet)+' 文，暂时买不起这一组。':'核心碎片齐全，买下后独立收进材料夹。';
    ui.panel('旧物盲包',`<div class="market-inspect" id="market-inspect">${shard(b)}<small>未鉴定</small></div>
      <div class="market-tags"><span>完整一件</span><span>洗净揭晓品级</span></div>
      <div class="market-cost-list">${row('摊主报价',b.price+' 文',true)}${row('钱袋余额',s.wallet+' 文')}</div>
      <div class="market-note ${!allowed?'warning':''}">${hint}</div>
      <div class="market-actions">${action('market-put-back','放回，继续逛',true)}${action('market-buy','买下 · '+b.price+' 文',false,!allowed)}</div>`,()=>{
      wire('market-put-back',ui.closeModal);wire('market-buy',()=>buy(b));
      const area=$('market-inspect'),image=area.querySelector('img');let origin=null;
      area.onpointerdown=e=>{if(ui.still())return;origin={x:e.clientX,y:e.clientY};area.setPointerCapture(e.pointerId);image.style.animation='none';};
      area.onpointermove=e=>{if(origin)image.style.transform=`rotateX(${Math.max(-15,Math.min(15,(origin.y-e.clientY)/5))}deg) rotateY(${Math.max(-25,Math.min(25,(e.clientX-origin.x)/5))}deg)`;};
      area.onpointerup=area.onpointercancel=()=>{origin=null;image.style.transform='';};
    });
  }
  async function buy(b){
    if(ui.state.busy)return;
    const source=$('market-inspect').querySelector('img').getBoundingClientRect(), frame=$('scene-frame').getBoundingClientRect();
    const result=store.buy(b.id);if(!result.ok){ui.toast(result.message);return;}
    void window.WorkshopAudio?.play('coin');
    $('market-buy').disabled=true;updateWallet();ui.closeModal();render();ui.state.busy=true;$('market-experience').inert=true;
    try{
      if(!ui.still()){
        const image=document.createElement('img');image.src=asset(b);image.alt='';image.className='market-floating-shards';$('scene-frame').appendChild(image);
        const scale=frame.width/390,target=$('market-bag').getBoundingClientRect();
        const x=(source.left+source.width/2-frame.left)/scale-85,y=(source.top-frame.top)/scale;
        const tx=(target.left+target.width/2-frame.left)/scale-85,ty=(target.top-frame.top)/scale-40;
        image.style.left='0';image.style.top='0';
        try{await image.animate([{transform:`translate(${x}px,${y}px) scale(1)`,opacity:1},
          {transform:`translate(${x+8}px,${y-20}px) rotate(-5deg) scale(1.04)`,opacity:1,offset:.3},
          {transform:`translate(${tx}px,${ty}px) rotate(9deg) scale(.25)`,opacity:0}],
          {duration:850,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'}).finished;
        }finally{image.remove();}
      }
    }finally{ui.state.busy=false;$('market-experience').inert=false;}
    bag(true);
  }
  function bag(receipt=false,selected=null){
    const all=packages();
    if(all.length>1&&!receipt&&selected===null){
      ui.panel('我的包裹 · '+all.length+' 组',`<p>每组独立保存，带回工坊后可分别选择修复。</p>
        <div class="items">${all.map((p,i)=>{
          const record=store.getRepair?.(p.batchId);
          return `<button class="item material-card" data-kind="${p.inspectionGift?p.category:'CERAMIC'}" data-bag-package="${i}">${shard(p)}<b>${inspectionTitle(p)||'旧物包裹 '+(i+1)}</b><small>${record?'已修复，待拍卖':'待修／续修'}</small></button>`;
        }).join('')}</div>
        <div class="market-actions">${action('market-bag-close','继续逛摊',true)}${action('market-take-home','全部带回工坊')}</div>`,()=>{
        wire('market-bag-close',ui.closeModal);wire('market-take-home',returnHome);
        document.querySelectorAll('[data-bag-package]').forEach(b=>b.onclick=()=>bag(false,Number(b.dataset.bagPackage)));
      });return;
    }
    const p=all[selected===null?all.length-1:selected];
    if(!p){ui.panel('我的包裹','<p style="text-align:center">包裹还是空的。多逛两摊，看看有没有喜欢的。</p>'+action('market-bag-close','回到摊位'),()=>wire('market-bag-close',ui.closeModal));return;}
    ui.panel(receipt?'碎片收好了':'我的包裹',`<div class="market-receipt-art">${shard(p)}</div>
      <div class="market-tags"><span>${inspectionTitle(p)||'未鉴定旧物包'}</span><span>尚未清洗</span></div>
      <div class="market-cost-list">${inspectionTitle(p)?row('来源','免费巡检赠送'):row('市场',mkt(p.marketId).name)+row('摊位',D.stalls[p.stallId].name)}${row('碎片实付',p.purchaseCost+' 文')}${row('本次入场费',p.entryCost+' 文')}${row('钱袋剩余',store.data.wallet+' 文',true)}</div>
      <div class="market-note">${inspectionTitle(p)?'巡检碎片已收好。':'洗净揭晓品级，拼合揭晓器名。'}已收好 ${all.length} 组。</div>
      <div class="market-actions">${action('market-bag-close',ui.state.view==='market'?'继续逛摊':'收好包裹',true)}
      ${ui.state.view==='market'?action('market-take-home','带回工坊'):''}</div>
      ${all.length>1?'<button class="market-small-button" id="market-bag-list">查看全部包裹</button>':''}
      <button class="market-small-button" id="market-export">导出这组碎片包裹（供修复模块接入）</button>`,()=>{
      wire('market-bag-close',ui.closeModal);wire('market-take-home',returnHome);
      wire('market-bag-list',()=>bag());wire('market-export',()=>exportBag(p));
    });
  }
  async function returnHome(){
    ui.closeModal();
    store.leave();ui.changeView('home');
  }
  function materials(){
    if(ui.state.busy)return;
    const batches=[{itemId:'C001',grade:1,batchId:'starter',category:'CERAMIC',fragmentCount:6},...packages()];
    const available=batches.filter(p=>{
      if(store.getRepair)return !store.getRepair(p.batchId);
      try{return !localStorage.getItem('shici-original-layout-record-v2-'+p.batchId);}catch{return true;}
    });
    const marks={CERAMIC:'瓷',POTTERY:'陶',JADE:'玉',BRONZE:'铜'};
    const cues={CERAMIC:'蓝白釉面',POTTERY:'赭色陶胎',JADE:'青绿玉质',BRONZE:'铜色古锈'};
    ui.panel('材料夹',`<p>选择一组碎片，放到修复台上。各包裹的修复进度独立保存。</p><div class="items">${available.map((p,i)=>{
      let step;try{step=JSON.parse(localStorage.getItem('shici-original-layout-repair-v2-'+p.batchId))?.step;}catch{}
      const cue=p.itemId==='C006'?'深色釉片':p.itemId==='C007'?'青釉与足部碎片':p.itemId==='C005'?'带盖口沿':cues[p.category];
      return `<button class="item material-card" data-kind="${p.inspectionGift?p.category:'CERAMIC'}" data-material="${i}"><span class="material-mark" aria-hidden="true">${p.inspectionGift?marks[p.category]:'包'}</span>${shard(p)}<b>${inspectionTitle(p)||(p.batchId==='starter'?'赠送青花碎片':'未鉴定旧物包')}</b><small>${p.inspectionGift?cue+' · '+p.fragmentCount+' 片 · ':''}${step&&step!=='collect'?'续修':'待修'}</small></button>`;
    }).join('')}</div>${available.length?'':'<p>暂时没有待修碎片，去旧物市场挑一组吧。</p>'}${action('materials-market','去旧物市场',true)}`,()=>{
      wire('materials-market',open);
      document.querySelectorAll('[data-material]').forEach(button=>button.onclick=async()=>{
        if(ui.state.busy)return;
        button.disabled=true;
        try{
          await ui.loadPurchase(available[Number(button.dataset.material)]);
          ui.closeModal();await ui.changeView('work');
        }catch(error){console.error(error);button.disabled=false;ui.toast('碎片暂未加载成功，请再试一次。');}
      });
    });
  }
  function leave(){
    if(ui.state.busy||!store.data.session)return;
    const s=store.data;
    ui.panel('回工坊',`<p>${packages().length?packages().length+' 组碎片已经收好，带回工坊分别修复。':'这几摊没有喜欢的？先回工坊，下次再来。'}</p>
      <div class="market-note">本次入场费 ${s.session.entryCost} 文已付，不退费；下次进门需要重新交费。</div>
      <div class="market-actions">${action('market-stay','再逛逛',true)}${action('market-leave-confirm','回工坊')}</div>`,()=>{
      wire('market-stay',ui.closeModal);wire('market-leave-confirm',returnHome);
    });
  }
  function wallet(){
    const s=store.data;
    ui.panel('钱袋与包裹',`<div class="market-cost-list">${row('手头铜钱',s.wallet+' 文',true)}${row('曾有最多',s.maxWallet+' 文')}</div>
      <p>${packages().length?'已收好 '+packages().length+' 组包裹，可以分别修复，也可以继续购买。':'有缘的旧物，还在集市等你。'}</p>
      ${action('market-wallet-action',packages().length?'查看包裹':'去逛旧物市场')}`,()=>wire('market-wallet-action',packages().length?()=>bag():open));
  }
  function settings(){
    ui.panel('市场试玩设置','<p>体验资金仅用于本模块。重置会清空市场的包裹和逛摊记录。</p>'+
      [120,800,8000].map(n=>`<button class="market-small-button" data-market-reset="${n}">从 ${n.toLocaleString('zh-CN')} 文开始${n===120?' · 原主页钱袋':n===8000?' · 四级市场全开':''}</button>`).join(''),()=>{
      document.querySelectorAll('[data-market-reset]').forEach(b=>b.onclick=()=>{
        const n=Number(b.dataset.marketReset);
        ui.panel('重置市场体验？',`<p>清空当前包裹和采购记录，从 ${n} 文重新开始。工坊原版文件不受影响。</p>
          <div class="market-actions">${action('market-reset-cancel','保留当前进度',true)}${action('market-reset-confirm','确认重置')}</div>`,()=>{
          wire('market-reset-cancel',settings);wire('market-reset-confirm',()=>{
            store.reset(n);updateWallet();ui.closeModal();
            if(ui.state.view!=='home')ui.changeView('home');else ui.toast('市场体验已重置。');
          });
        });
      });
    });
  }
  function exportBag(p){
    if(!p)return;
    const blob=new Blob([JSON.stringify({schemaVersion:1,batch:p},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='拾瓷工坊-碎片包裹-'+p.batchId+'.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);ui.toast('已导出包裹；文件内含供清洗模块读取的隐藏品级。');
  }
  window.MarketExperience={open,wallet,settings,bag,materials,getStore:()=>store,updateWallet,refreshStall:render};
  ['assets/market-courtyard.jpg','assets/market-mat-texture.jpg',...Object.values(ART)].forEach(src=>{const image=new Image();image.src=src;image.decode().catch(()=>{});});
  updateWallet();
  if(store.recovered)setTimeout(()=>ui.toast('市场存档无法读取，已恢复原主页的 120 文。'),3200);
  if(!store.storageAvailable)setTimeout(()=>ui.toast('当前浏览器无法保存市场进度。'),3500);
})();
