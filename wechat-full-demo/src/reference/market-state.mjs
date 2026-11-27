/* 纯本地状态与交易边界，后续接入游戏时可替换此存储层。 */
export function createMarketStore(window, localStorage, Math, Date) {
  const KEY=window.MarketAssets?.storageKey||'shici-market-home-v2', CAP=999999, DATA=window.MarketData;
  const STOCK_REVISION=window.MarketAssets?.stockRevision||2;
  let batchSequence=0;
  const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=CAP;
  const find=id=>DATA.markets.find(m=>m.id===id);
  function generateStock(previous={},onlyMarket){
    const stock={};
    const deliveryId=Date.now().toString(36)+'-'+(++batchSequence)+'-'+Math.random().toString(36).slice(2);
    DATA.markets.filter(m=>!onlyMarket||m.id===onlyMarket).forEach(m=>{
      stock[m.id]=[];
      DATA.stalls.forEach((_,s)=>{
        stock[m.id][s]=[];
        m.categories.forEach((cat,i)=>{
        const r=Math.random()*100;
        let sum=0, grade=1;
        for(let g=0;g<m.odds.length;g++){sum+=m.odds[g];if(r<sum){grade=g+1;break;}}
        const arts=DATA.categories[cat].art;
        stock[m.id][s].push({id:`${m.id}-${s}-${i}`, marketId:m.id, stallId:s, category:cat,
          fragmentCount:6, grade, art:arts[(s+i)%arts.length],
          price:m.price, sold:false,deliveryId,...(window.MarketAssets?.makeLot(m,s,i,grade,{previousItemId:previous[m.id]?.[s]?.[i]?.itemId,stock:stock[m.id]})||{})});
        });
      });
    });
    return stock;
  }
  function initial(balance=120){return {version:1,inventoryVersion:2,inventoryReceipts:1,wallet:balance,maxWallet:balance,session:null,stock:generateStock(),purchases:[],purchase:null,ledger:[]};}
  function valid(s){
    if(!s||s.version!==1||!money(s.wallet)||!money(s.maxWallet)||s.maxWallet<s.wallet||!s.stock||!Array.isArray(s.ledger))return false;
    if(s.discoveryMisses!==undefined&&(!Number.isInteger(s.discoveryMisses)||s.discoveryMisses<0||s.discoveryMisses>3))return false;
    if(s.toolOfferCycles!==undefined&&(!s.toolOfferCycles||Object.entries(s.toolOfferCycles).some(([id,n])=>!find(id)||!Number.isSafeInteger(n)||n<0)))return false;
    for(const m of DATA.markets){
      const stalls=s.stock[m.id];
      if(!Array.isArray(stalls)||stalls.length!==4)return false;
      for(let j=0;j<4;j++){
        if(!Array.isArray(stalls[j])||stalls[j].length!==3)return false;
        for(let k=0;k<3;k++){
          const b=stalls[j][k];
          if(b?.kind==='tool'){
            if(b.id!==`${m.id}-${j}-${k}`||b.marketId!==m.id||b.stallId!==j||typeof b.sold!=='boolean'||
              !window.MarketAssets?.validToolLot(b))return false;
            continue;
          }
          if(!b||b.id!==`${m.id}-${j}-${k}`||b.marketId!==m.id||b.stallId!==j||
            !DATA.categories[b.category]||(window.MarketAssets?!window.MarketAssets.validLot(b,m):b.category!==m.categories[k])||
            !Number.isInteger(b.grade)||b.grade<1||b.grade>5||m.odds[b.grade-1]===0||
            !Number.isInteger(b.fragmentCount)||b.fragmentCount<4||b.fragmentCount>(window.MarketAssets?10:7)||
            !DATA.categories[b.category].art.includes(b.art)||(window.MarketAssets?!window.MarketAssets.validPrice(b,m):b.price!==m.price)||typeof b.sold!=='boolean')return false;
        }
      }
    }
    if(s.session&&(!find(s.session.marketId)||!Number.isInteger(s.session.stallIndex)||s.session.stallIndex<0||s.session.stallIndex>3||
      s.session.entryCost!==find(s.session.marketId).entry||s.maxWallet<find(s.session.marketId).threshold))return false;
    const sold=Object.values(s.stock).flat(2).filter(b=>b.sold);
    if(s.inventoryVersion!==2||!Array.isArray(s.purchases)||new Set(s.purchases.map(p=>p?.batchId)).size!==s.purchases.length)return false;
    for(const p of s.purchases){
      if(!p)return false;
      if(p.inspectionGift===true){
        if(!window.MarketAssets?.validInspectionGift(p))return false;
        continue;
      }
      const m=find(p.marketId), b=s.inventoryReceipts===1?p:sold.find(x=>x.id===(p.stockId||p.batchId));
      if(!m||!b||p.category!==b.category||p.grade!==b.grade||
        typeof p.batchId!=='string'||!p.batchId.length||p.batchId.length>120||
        p.fragmentCount!==b.fragmentCount||p.stallId!==b.stallId||p.art!==b.art||
        (window.MarketAssets?!window.MarketAssets.validPrice(p,m,true):p.purchaseCost!==m.price||p.entryCost!==m.entry)||p.discovered!==false||
        (window.MarketAssets&&(p.itemId!==b.itemId||!window.MarketAssets.validLot(p,m)))||
        !Number.isInteger(p.stallId)||p.stallId<0||p.stallId>3||
        !DATA.categories[p.category]?.art.includes(p.art))return false;
    }
    if(!window.MarketAssets&&sold.length!==s.purchases.length)return false;
    return s.ledger.length<=500&&s.ledger.every(e=>e&&['entry','purchase'].includes(e.type)&&find(e.marketId)&&money(e.cost)&&typeof e.at==='string');
  }
  class Store{
    constructor(){
      this.data=initial();this.recovered=false;this.storageAvailable=true;
      try{const text=localStorage.getItem(KEY);if(text){
        const parsed=JSON.parse(text);
        if(parsed&&parsed.inventoryVersion!==2){
          parsed.purchases=parsed.purchase?[parsed.purchase]:[];parsed.inventoryVersion=2;
        }
        if(Array.isArray(parsed?.purchases))parsed.purchase=parsed.purchases.at(-1)||null;
        if(window.MarketAssets&&parsed?.stock&&parsed.stockRevision!==STOCK_REVISION){
          const next=generateStock();
          if(parsed.session?.marketId&&parsed.stock[parsed.session.marketId])
            next[parsed.session.marketId]=parsed.stock[parsed.session.marketId];
          for(const m of DATA.markets)next[m.id].forEach((stall,i)=>stall.forEach((lot,j)=>{
            const old=parsed.stock[m.id]?.[i]?.[j];
            if(old?.sold&&parsed.purchases?.some(p=>(p.stockId||p.batchId)===old.id))stall[j]=old;
          }));
          parsed.stock=next;parsed.stockRevision=STOCK_REVISION;
        }
        if(valid(parsed)){parsed.inventoryReceipts=1;this.data=parsed;}else this.recovered=true;
      }}
      catch(error){this.recovered=true;}
      if(window.MarketAssets)this.data.stockRevision=STOCK_REVISION;
      this.data.inventoryReceipts=1;
      this.persist();
    }
    persist(){try{localStorage.setItem(KEY,JSON.stringify(this.data));return true;}catch(error){this.storageAvailable=false;return false;}}
    unlocked(m){return this.data.maxWallet>=m.threshold;}
    record(type,m,cost){this.data.ledger.push({type,marketId:m.id,cost,at:new Date().toISOString()});if(this.data.ledger.length>500)this.data.ledger.shift();}
    enter(id){
      const m=find(id), s=this.data;
      if(!m)return {ok:false,message:'找不到这个市场。'};
      if(s.session)return {ok:false,message:'请先离开当前市场，再选择下一处。'};
      if(!this.unlocked(m))return {ok:false,message:`余额曾达到 ${m.threshold} 文即可开放。`};
      if(s.wallet<m.entry)return {ok:false,message:`入场还差 ${m.entry-s.wallet} 文。`};
      const before=this.data;this.data=JSON.parse(JSON.stringify(before));
      this.data.wallet-=m.entry;this.data.session={marketId:id,stallIndex:0,entryCost:m.entry};
      this.data.stock[id]=generateStock(before.stock,id)[id];
      this.populateToolOffers?.(this.data,m);
      this.record('entry',m,m.entry);
      if(!this.persist()){this.data=before;return {ok:false,message:'入场保存未成功，铜钱已保留，请重试。'};}
      return {ok:true};
    }
    move(index){if(this.data.session){this.data.session.stallIndex=Math.max(0,Math.min(3,index));this.persist();}}
    leave(){this.data.session=null;this.persist();}
    buy(id){
      const s=this.data;
      if(!s.session)return {ok:false,message:'请先进入市场。'};
      const m=find(s.session.marketId), b=s.stock[m.id][s.session.stallIndex].find(x=>x.id===id);
      if(!b||b.sold)return {ok:false,message:'这组碎片已经售出。'};
      if(b.kind==='tool')return {ok:false,message:'请查看摊上的工具报价后购买。'};
      if(s.wallet<b.price)return {ok:false,message:`购买还差 ${b.price-s.wallet} 文。`};
      const before=this.data;this.data=JSON.parse(JSON.stringify(before));
      const next=this.data;let lot=next.stock[m.id][s.session.stallIndex].find(x=>x.id===id);
      if(next.discoveryMisses>=3&&window.MarketAssets?.progressLot){
        lot=window.MarketAssets.progressLot(lot,next.repairs||[]);
        next.stock[m.id][s.session.stallIndex][next.stock[m.id][s.session.stallIndex].findIndex(x=>x.id===id)]=lot;
        next.discoveryMisses=0;
      }
      next.wallet-=lot.price;lot.sold=true;
      const purchase={economyVersion:lot.economyVersion??1,stockId:b.id,...(b.deliveryId?{deliveryId:b.deliveryId}:{}),marketId:m.id,stallId:b.stallId,category:lot.category,fragmentCount:lot.fragmentCount,
        grade:lot.grade,art:lot.art,purchaseCost:b.price,entryCost:s.session.entryCost,discovered:false,
        ...(lot.itemId?{itemId:lot.itemId}:{}),
        batchId:b.id+'-'+Date.now()+'-'+(++batchSequence)+'-'+Math.random().toString(36).slice(2)};
      next.purchases.push(purchase);next.purchase=purchase;
      this.record('purchase',m,b.price);
      if(!this.persist()){this.data=before;return {ok:false,message:'包裹保存未成功，铜钱与原有包裹已保留，请重试。'};}
      return {ok:true,purchase};
    }
    reset(balance){if(!money(balance))throw new Error('无效金额');this.data=initial(balance);this.recovered=false;this.persist();}
    complete(batchId){
      const purchase=this.data.purchases.find(p=>p.batchId===batchId);
      if(!window.MarketAssets||!purchase)return false;
      this.data.purchases=this.data.purchases.filter(p=>p.batchId!==batchId);
      this.data.purchase=this.data.purchases.at(-1)||null;
      // A new delivery replaces sold lots while keeping price and odds intact.
      const next=generateStock();
      for(const m of DATA.markets)this.data.stock[m.id].forEach((stall,i)=>stall.forEach((lot,j)=>{if(lot.id===purchase.stockId)stall[j]=next[m.id][i][j];}));
      this.persist();return true;
    }
  }
  return Store;
}
