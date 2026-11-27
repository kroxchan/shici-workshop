import {openFriendProfile} from './friend-profile.mjs';

const DEMO_FRIENDS=Object.freeze([
  {id:'demo-1',name:'青竹',amount:1280,mark:'竹',tone:'bamboo'},
  {id:'demo-2',name:'听雨',amount:980,mark:'雨',tone:'blue'},
  {id:'demo-3',name:'小满',amount:620,mark:'满',tone:'ochre'},
  {id:'demo-4',name:'南枝',amount:260,mark:'枝',tone:'rose'},
  {id:'demo-5',name:'云舟',amount:80,mark:'舟',tone:'blue'}
]);

export function demoRanking(records=[]){
  const seen=new Set();let amount=0;
  for(const r of Array.isArray(records)?records:[]){
    if(!r||r.sold!==true||typeof r.batchId!=='string'||!r.batchId||
      !Number.isSafeInteger(r.price)||r.price<0||r.price>999999||seen.has(r.batchId))continue;
    seen.add(r.batchId);amount+=r.price;
  }
  const entries=[...DEMO_FRIENDS.map(r=>({...r})),{id:'self',name:'我',amount,mark:'我',tone:'bamboo'}]
    .sort((a,b)=>b.amount-a.amount);
  let previous=-1,rank=0;
  entries.forEach((r,i)=>{if(r.amount!==previous)rank=i+1;r.rank=rank;previous=r.amount;});
  return {rows:entries.slice(0,5),self:entries.find(r=>r.id==='self')};
}

if(typeof window!=='undefined'){
  (function initLeaderboard(){
    if(!window.WorkshopUI||!window.MarketExperience){
      window.addEventListener('workshop-ready',initLeaderboard,{once:true});return;
    }
    const ui=window.WorkshopUI,$=id=>document.getElementById(id);
    const entry=$('friend-scroll');if(!entry)return;
    const number=n=>n.toLocaleString('zh-CN');
    const row=(r,personal=false)=>`<${personal?'div':'li'}><button type="button" data-friend="${r.id}" class="friend-row ${r.id==='self'?'is-self':''} ${personal?'friend-personal':''}" ${personal?'id="friend-self"':''} aria-label="查看${r.name}的只读藏品册">
      <span class="friend-rank ${r.rank<=3?'rank-'+r.rank:''}" aria-label="第${r.rank}名">${r.rank}</span>
      <span class="friend-avatar ${r.tone}" aria-hidden="true">${r.mark}</span>
      <span class="friend-name">${r.name}${personal?'<small>我的名次</small>':''}</span>
      <span class="friend-amount">${number(r.amount)}<small>文</small></span>
    </button></${personal?'div':'li'}>`;
    function openBoard(){
      const store=window.MarketExperience.getStore(),ranking=demoRanking(store.data.repairs);
      entry.focus({preventScroll:true});
      ui.panel('好友排行榜',`<section class="friend-board" aria-label="好友排行榜演示">
        <p class="friend-subtitle"><span>演示榜单</span>累计拍卖成交额</p>
        <div class="friend-column-labels"><span>名次 · 好友</span><span>成交额</span></div>
        <ol class="friend-list" aria-label="前五名">${ranking.rows.map(r=>row(r)).join('')}</ol>
        ${row(ranking.self,true)}
        <p class="friend-footnote">点击好友查看只读藏品册。好友资料为演示，未连接微信。</p>
        <button id="friend-board-close" class="panel-action">合上好友册</button>
      </section>`,()=>{
        $('friend-board-close').onclick=ui.closeModal;
        document.querySelectorAll('[data-friend]').forEach(button=>button.onclick=()=>{
          const person=[...ranking.rows,ranking.self].find(r=>r.id===button.dataset.friend);
          if(!person||ui.state.busy)return;
          let storage;
          try{storage=window.localStorage;}catch{}
          openFriendProfile({ui,person,store,catalog:window.__ASSET_CATALOG,
            portraits:window.__AUCTION_PORTRAITS,storage,back:openBoard});
        });
      });
      // Use the original modal lifecycle and sound; no new scene transition.
      $('app').dataset.panel='friends';$('modal').dataset.kind='friends';
      window.dispatchEvent(new Event('workshop-album-open'));
    }
    entry.onclick=()=>{
      if(ui.state.busy||ui.state.view!=='home'||ui.state.modal)return;
      openBoard();
    };
  })();
}
