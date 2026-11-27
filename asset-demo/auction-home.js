(function initAuction(){
  if(!window.WorkshopUI||!window.MarketExperience){
    window.addEventListener('workshop-ready',initAuction,{once:true});return;
  }
  const ui=window.WorkshopUI,$=id=>document.getElementById(id),store=window.MarketExperience.getStore();
  const buyers=['器形藏家','纹样藏家','旧物藏家'];
  const pacing=window.__AUCTION_PACING||{intro:900,bid:1100,hammer:1600};
  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const button=(id,label,secondary=false)=>`<button id="${id}" class="panel-action ${secondary?'secondary':''}">${label}</button>`;
  let running=false;
  function resultView(record,result){
    const sold=record.sold;
    const next=store.auctionOffer(record.batchId);
    ui.panel('旧物拍卖',`<p class="auction-artifact-name">${escape(record.name)} · ${window.__ASSET_CATALOG.gradeNames[record.grade-1]}</p>
      <p class="auction-result" id="auction-result" role="status">${sold?`落槌成交 · ${record.price} 文`:'这一轮流拍了'}</p>
      <div class="market-note">${sold?'成交款已收入钱袋。器物已退出展示柜，图鉴点亮与修复记录保留。':`器物仍在工坊。${next.ok?`再次开拍需 ${next.fee} 文手续费，之后每次递增。` : escape(next.message)}买家与品级不变。`}${result?.fee?`<br>本轮已收手续费 ${result.fee} 文，${sold?'已从钱袋扣除。':'流拍不退还。'}`:''}</div>
      ${result?.bids?.length?`<ol class="auction-bid-lines">${result.bids.map(b=>`<li>${buyers[b.buyer]} · 出价 ${b.price} 文</li>`).join('')}</ol>`:''}
      <div class="market-cost-list"><div class="market-cost-row"><span>当前钱袋</span><b id="auction-wallet">${store.data.wallet} 文</b></div></div>
      <div class="market-actions">${button('auction-close-result','回工坊',true)}${button(sold?'auction-market':'auction-retry',sold?'再去淘一件':'调整底价重拍')}</div>`,()=>{
      $('auction-close-result').onclick=()=>{
        ui.closeModal();if(ui.state.view!=='home')ui.changeView('home');
      };
      if(sold)$('auction-market').onclick=()=>window.MarketExperience.open();
      else $('auction-retry').onclick=()=>open(record.batchId);
    });
  }
  function open(batchId){
    if(ui.state.busy||running)return;
    const record=store.getRepair(batchId);
    if(!record){ui.toast('请先修复完成，再带去拍卖。');return;}
    if(record.sold){resultView(record,record.auction);return;}
    const prepared=store.prepareAuction(batchId);
    if(!prepared.ok){ui.toast(prepared.message);return;}
    const profile=prepared.profile;
    const offer=store.auctionOffer(batchId);
    if(!offer.ok){ui.toast(offer.message);return;}
    const item=window.__ASSET_CATALOG.items.find(i=>i.id===record.itemId);
    const last=record.lastAuction;
    const reserve=last?.batchId===batchId&&!last.sold?last.reserve:profile.suggestedReserve;
    const assisted=store.data.wallet<offer.fee;
    const reasons=[...item.buyers,'喜欢亲手修好的旧物，愿意留下这段故事。'];
    ui.panel('旧物拍卖',`<div class="auction-artifact"><img src="${window.__AUCTION_PORTRAITS[item.id]}" alt="${escape(item.name)}修复留影"><p class="auction-artifact-name">${escape(item.name)}<small>${window.__ASSET_CATALOG.gradeNames[record.grade-1]} · 已修复</small></p></div>
      <div class="auction-buyers">${buyers.map((name,i)=>`<div data-auction-buyer="${i}"><b>${name}</b><small>${escape(reasons[i])}</small></div>`).join('')}</div>
      <form id="auction-form" novalidate><label class="auction-reserve-label" for="auction-reserve">我的底价（文）</label>
      <div class="auction-reserve-row"><input id="auction-reserve" name="reserve" type="text" inputmode="numeric" autocomplete="off" maxlength="6" value="${reserve}"><span>文</span></div>
      <p class="auction-caption">本件估价 ${profile.appraisal} 文 · 建议底价 ${profile.suggestedReserve} 文${profile.version===2?`<br>品相售价 +${Math.round((profile.conditionMultiplier-1)*100)}%`:''}</p>
      <p class="auction-caption" id="auction-fee">第 ${offer.attempt} 次拍卖 · ${offer.fee?`本次手续费 ${offer.fee} 文`:'首次免费'} · 钱袋 ${store.data.wallet} 文<br>确认开拍时扣费，流拍不退；每次重拍手续费递增。</p>
      <p class="auction-error" id="auction-error" role="alert"></p>
      <p class="auction-live" id="auction-live" role="status" aria-live="polite">三位买家轮流出价，底价过高可能流拍。</p>
      <ol id="auction-bids" class="auction-bid-lines"></ol>
      <div class="market-actions"><button type="button" id="auction-back" class="panel-action secondary">先留在工坊</button><button type="submit" id="auction-submit" class="panel-action">${assisted?'领取补助':offer.fee?`付 ${offer.fee} 文重拍`:'免费开始拍卖'}</button></div></form>`,()=>{
      $('auction-back').onclick=ui.closeModal;
      if(assisted){$('auction-reserve').value=profile.suggestedReserve;$('auction-reserve').disabled=true;$('auction-live').textContent='钱袋不足 · 免手续费，按建议价变现';}
      $('auction-form').onsubmit=async e=>{
        e.preventDefault();if(running)return;
        const text=$('auction-reserve').value.trim();
        if(!/^[0-9]+$/.test(text)||Number(text)<1||Number(text)>999999){$('auction-error').textContent='请输入 1～999999 的整数底价。';return;}
        const result=assisted?store.auctionAssistance(batchId,offer.attempts):store.auction(batchId,Number(text),offer.attempts);
        if(!result.ok){$('auction-error').textContent=result.message;return;}
        running=true;ui.state.busy=true;
        $('auction-submit').disabled=true;$('auction-back').disabled=true;$('auction-reserve').disabled=true;
        $('auction-error').textContent='';$('auction-submit').textContent='买家竞价中…';
        try{
          // Settlement is saved atomically before replaying the bids. Closing
          // or refreshing the page cannot lose a sale or pay it a second time.
          await new Promise(resolve=>setTimeout(resolve,pacing.intro));
          for(const [index,bid] of result.bids.entries()){
            if($('auction-bids')){
              $('auction-bids').innerHTML=result.bids.slice(Math.max(0,index-3),index+1).map(b=>`<li>${buyers[b.buyer]} · ${b.price} 文</li>`).join('');
              $('auction-live').textContent=`${buyers[bid.buyer]}出价 ${bid.price} 文`;
              void window.WorkshopAudio?.play('bid');
              document.querySelectorAll('[data-auction-buyer]').forEach(node=>node.classList.toggle('is-leading',Number(node.dataset.auctionBuyer)===bid.buyer));
            }
            await new Promise(resolve=>setTimeout(resolve,pacing.bid));
          }
          if($('auction-live'))$('auction-live').textContent=result.sold?'还有加价吗？准备落槌…':'买家暂未达到底价，准备结束本轮…';
          await new Promise(resolve=>setTimeout(resolve,pacing.hammer));
        }finally{
          running=false;ui.state.busy=false;
          window.MarketExperience.updateWallet();
          window.dispatchEvent(new Event('auction-ledger-changed'));
        }
        if(!result.alreadySold){
          void window.WorkshopAudio?.play(result.sold?'gavel':'unsold');
          if(result.sold)setTimeout(()=>{void window.WorkshopAudio?.play('coin',{onceKey:'sale:'+batchId});},160);
        }
        if(ui.state.modal&&!$('modal').classList.contains('closing'))resultView(store.getRepair(batchId),result);
        else ui.toast(result.sold?`落槌成交 ${result.price} 文，已收入钱袋。`:'流拍了，器物仍在工坊。');
      };
    });
  }
  window.WorkshopAuction={open};
})();
