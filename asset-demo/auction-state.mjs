import catalog from '../art-library/catalog.json' with {type:'json'};

export const VALUES=Object.freeze([40,140,480,1600,5200]);
const CAP=999999,clone=value=>JSON.parse(JSON.stringify(value));
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=CAP;
const itemFor=id=>catalog.items.find(item=>item.id===id);
const ITEM_FACTORS=Object.freeze({C001:1,C002:1.04,C003:1.12,C004:1.16,C005:1.1,C006:1.06,C007:1.13,T001:1,T002:1.12,J001:1.1,J002:1.18,B001:1.05,B002:1.14,B003:1.22});
const validProfile=(p,grade,itemId=p?.itemId)=>p&&p.version===1&&p.grade===grade&&p.itemId===itemId&&
  itemFor(itemId)?.grades.includes(grade)&&money(p.appraisal)&&p.appraisal>=VALUES[grade-1]*.7&&p.appraisal<=VALUES[grade-1]*1.4&&
  p.step===Math.round(VALUES[grade-1]*.05)&&p.suggestedReserve===Math.round(p.appraisal*.8)&&
  Array.isArray(p.budgets)&&p.budgets.length===3&&p.budgets.every(b=>money(b)&&b>=p.appraisal*.7&&b<=p.appraisal*1.4);
export function createAuctionProfile(itemId,grade,random=Math.random){
  if(!itemFor(itemId)?.grades.includes(grade))throw new RangeError('无效器物或品级');
  const draw=()=>{const r=random();if(!Number.isFinite(r)||r<0||r>=1)throw new RangeError('无效行情随机值');return r;};
  const appraisal=Math.round(VALUES[grade-1]*ITEM_FACTORS[itemId]*(.94+draw()*.12));
  const preference=itemFor(itemId).category==='PAINTED_POTTERY'?[.02,.07,0]:[.06,.02,.04];
  return {version:1,itemId,grade,appraisal,step:Math.round(VALUES[grade-1]*.05),
    suggestedReserve:Math.round(appraisal*.8),budgets:preference.map(p=>Math.round(appraisal*(.82+draw()*.42+p)))};
}
export function auctionPlan(grade,reserve,profile){
  if(!Number.isInteger(grade)||grade<1||grade>5)throw new RangeError('无效品级');
  if(!money(reserve)||reserve===0)throw new RangeError('底价须为 1～999999 的整数');
  if(profile&&!validProfile(profile,grade))throw new RangeError('拍卖行情无法读取');
  const value=VALUES[grade-1],step=profile?.step||Math.round(value*.05),budgets=profile?.budgets||[Math.round(value*.9),Math.round(value*1.1),value];
  const bids=[];let price=0,leader=-1,round=0,changed=true;
  while(changed){
    changed=false;round++;
    for(let buyer=0;buyer<budgets.length;buyer++){
      if(buyer===leader)continue;
      const next=leader<0?reserve:price+step;
      if(next<=budgets[buyer]){
        price=next;leader=buyer;changed=true;bids.push({round,buyer,price});
      }
    }
  }
  return {sold:leader>=0,price,buyer:leader,bids,reserve,grade};
}
const validRepair=r=>r&&typeof r.batchId==='string'&&r.batchId.length>0&&r.batchId.length<=120&&
  itemFor(r.itemId)?.grades.includes(r.grade)&&typeof r.sold==='boolean'&&money(r.price)&&typeof r.id==='string'&&
  (r.condition===undefined||Number.isInteger(r.condition)&&r.condition>=0&&r.condition<=100)&&
  (r.auctionAttempts===undefined||money(r.auctionAttempts))&&
  (!r.auctionProfile||validProfile(r.auctionProfile,r.grade,r.itemId));
function normalRecord(record){
  return {id:record.id||'REPAIR-'+record.batchId,batchId:record.batchId,itemId:record.itemId,grade:record.grade,
    name:itemFor(record.itemId).name,completedAt:String(record.completedAt||record.date||'今日'),
    date:record.date||'今日',sold:Boolean(record.sold),price:record.price||0,...(record.auction?{auction:record.auction}:{}),
    ...(record.auctionProfile?{auctionProfile:record.auctionProfile}:{}),
    ...(Number.isInteger(record.condition)&&record.condition>=0&&record.condition<=100?{condition:record.condition}:{}),
    auctionAttempts:record.auctionAttempts??(record.sold?1:0),
    ...(record.lastAuction?{lastAuction:record.lastAuction}:{})};
}
function readyAward(id,records){
  const unique=catalog.items.filter(item=>records.some(r=>r.itemId===item.id));
  const max=Math.max(0,...records.map(r=>r.grade));
  const count={ACH001:1,ACH002:3}[id];if(count)return records.length>=count;
  const targets={ACH003:3,ACH004:6,ACH005:9,ACH006:12};if(targets[id])return unique.length>=targets[id];
  const grades={ACH007:3,ACH008:4,ACH009:5};if(grades[id])return max>=grades[id];
  if(id==='ACH010')return unique.some(i=>i.shape==='盘')&&unique.some(i=>i.shape==='碗')&&unique.some(i=>i.shape.includes('瓶'));
  if(id==='SET001')return ['C001','C002','C003','C004','C005'].every(id=>unique.some(item=>item.id===id));
  const cat={SET001:'CERAMIC',SET002:'PAINTED_POTTERY',SET003:'JADE',SET004:'BRONZE'}[id];
  return Boolean(cat)&&catalog.items.filter(i=>i.category===cat).every(i=>unique.some(r=>r.id===i.id));
}
const awards=catalog.achievements.map((a,i)=>({...a,coins:[100,80,120,400,1000,1800,150,600,2000][i]||0}));
export function attachAuction(store,{storage=globalThis.localStorage,data,assets,random=Math.random}={}){
  if(store.auction)return store;
  if(store.data.auctionVersion!==1){
    const records=[],byDate=new Map();
    let oldCollection;
    try{oldCollection=JSON.parse(storage.getItem('shici-original-layout-assets-collection-v2'));}catch{}
    for(let i=0;i<storage.length;i++){
      const key=storage.key(i);
      if(!key?.startsWith('shici-original-layout-record-v2-'))continue;
      try{
        const record=JSON.parse(storage.getItem(key));
        if(itemFor(record?.itemId)?.grades.includes(record.grade)&&typeof record.batchId==='string'){
          records.push(normalRecord(record));byDate.set(record.completedAt,record.batchId);
        }
      }catch{}
    }
    for(const r of oldCollection?.records||[]){
      if(!itemFor(r?.itemId)?.grades.includes(r.grade)||typeof r.id!=='string'||typeof r.sold!=='boolean'||!money(r.price))continue;
      const batchId=byDate.get(r.id.replace(/^REPAIR-/,''))||r.batchId||'legacy-'+r.id;
      const existing=records.find(x=>x.batchId===batchId);
      if(existing)Object.assign(existing,{id:r.id,sold:r.sold,price:r.price,date:r.date});
      else records.push(normalRecord({...r,batchId}));
    }
    store.data.auctionVersion=1;store.data.repairs=records;
    store.data.auctionClaimed=[...new Set((oldCollection?.claimed||[]).filter(id=>awards.some(a=>a.id===id)))];
    store.data.auctionLedger=[];store.data.lastAuction=null;store.persist();
  }
  // Malformed extension data must not masquerade as completed/sold inventory.
  if(!Array.isArray(store.data.repairs)||!store.data.repairs.every(validRepair)||
    new Set(store.data.repairs.map(r=>r.batchId)).size!==store.data.repairs.length||
    !Array.isArray(store.data.auctionClaimed)||!store.data.auctionClaimed.every(id=>awards.some(a=>a.id===id))||
    !Array.isArray(store.data.auctionLedger)||!store.data.auctionLedger.every(t=>t&&typeof t.id==='string'&&
      ['sale','reward','fee'].includes(t.type)&&money(t.amount)))throw new Error('拍卖存档无法读取');
  if(!store.data.reliefLedger)store.data.reliefLedger=[];
  if(!Array.isArray(store.data.reliefLedger)||!store.data.reliefLedger.every(e=>
    e&&money(e.amount)&&e.amount>0&&typeof e.at==='string'))throw new Error('补助存档无法读取');
  function transaction(fn){
    const before=store.data;store.data=clone(before);
    try{
      const result=fn(store.data);
      if(!result.ok){store.data=before;return result;}
      if(!store.persist()){store.data=before;return {ok:false,message:'保存未成功，铜钱与器物已保留，请重试。'};}
      return result;
    }catch(error){store.data=before;return {ok:false,message:error.message||'未能完成交易，请重试。'};}
  }
  // Older saves retained only the most recent unsold auction. Count that free
  // chance when it can be identified, without inventing or charging past fees.
  if(store.data.repairs.some(r=>r.auctionAttempts===undefined)){
    const migrated=transaction(d=>{
      for(const r of d.repairs){
        if(r.auctionAttempts!==undefined)continue;
        const last=d.lastAuction?.batchId===r.batchId?d.lastAuction:r.auction;
        r.auctionAttempts=last||r.sold?1:0;
        if(last)r.lastAuction=clone(last);
      }
      return {ok:true};
    });
    if(!migrated.ok)throw new Error(migrated.message);
  }
  store.getRepair=batchId=>store.data.repairs.find(r=>r.batchId===batchId);
  store.auctionOffer=batchId=>{
    const r=store.getRepair(batchId);
    if(!r)return {ok:false,message:'请先修复完成，再带去拍卖。'};
    const attempts=r.auctionAttempts,fee=Math.round(VALUES[r.grade-1]*.1)*attempts;
    if(attempts>=CAP||!money(fee))return {ok:false,message:'本件重拍手续费已超出钱袋上限，暂不能再拍。'};
    return {ok:true,attempts,attempt:attempts+1,fee};
  };
  store.ensureMarketFunds=()=>transaction(d=>{
    if(d.purchases.length||d.repairs.some(r=>!r.sold))return {ok:true,amount:0};
    const cheapest=data.markets.reduce((a,b)=>a.entry+a.price<=b.entry+b.price?a:b);
    const visit=d.session,remaining=visit?.marketId===cheapest.id?cheapest.price:cheapest.entry+cheapest.price;
    if(d.wallet>=remaining)return {ok:true,amount:0};
    const amount=remaining-d.wallet;
    // Assistance always supports the cheapest market; an unaffordable higher
    // tier visit ends without refunding or subsidising its already paid ticket.
    if(visit&&visit.marketId!==cheapest.id)d.session=null;
    d.wallet+=amount;d.maxWallet=Math.max(d.maxWallet,d.wallet);
    d.reliefLedger.push({amount,at:new Date().toISOString()});
    if(d.reliefLedger.length>500)d.reliefLedger.shift();
    return {ok:true,amount,marketId:cheapest.id};
  });
  store.recordRepair=record=>{
    const existing=store.getRepair(record?.batchId);
    if(existing)return {ok:true,record:existing};
    if(!itemFor(record?.itemId)?.grades.includes(record?.grade)||typeof record?.batchId!=='string'||
      !record.batchId.length||record.batchId.length>120)return {ok:false,message:'找不到这件修复品。'};
    const purchased=store.data.purchases.find(p=>p.batchId===record.batchId);
    if(purchased?.batchId===record.batchId&&(purchased.itemId!==record.itemId||purchased.grade!==record.grade))
      return {ok:false,message:'修复品与购买包裹不一致。'};
    return transaction(d=>{
      if(d.repairs.length>=200)return {ok:false,message:'修复记录已满，请先备份存档。'};
      const next=normalRecord({...record,id:'REPAIR-'+record.batchId,sold:false,price:0});
      d.repairs.push(next);return {ok:true,record:next};
    });
  };
  // Each batch remains independent; a repair records discovery and its sale
  // releases only that batch's shelf position.
  store.complete=()=>false;
  store.prepareAuction=batchId=>{
    const record=store.getRepair(batchId);
    if(!record)return {ok:false,message:'请先修复完成，再带去拍卖。'};
    if(record.auctionProfile)return {ok:true,profile:clone(record.auctionProfile)};
    return transaction(d=>{
      const r=d.repairs.find(r=>r.batchId===batchId);
      r.auctionProfile=createAuctionProfile(r.itemId,r.grade,random);
      return {ok:true,profile:clone(r.auctionProfile)};
    });
  };
  store.auction=(batchId,reserve,expectedAttempts)=>{
    const record=store.getRepair(batchId);
    if(!record)return {ok:false,message:'请先修复完成，再带去拍卖。'};
    if(record.sold)return {ok:true,...record.auction,sold:true,price:record.price,batchId,alreadySold:true};
    if(!money(reserve)||!reserve)return {ok:false,message:'底价须为 1～999999 的整数'};
    const offer=store.auctionOffer(batchId);
    if(!offer.ok)return offer;
    if(expectedAttempts!==undefined&&expectedAttempts!==offer.attempts)
      return {ok:false,message:'本轮已开拍，请重新打开拍卖页查看下次费用。'};
    if(store.data.wallet<offer.fee)return {ok:false,message:`本次重拍需 ${offer.fee} 文手续费，钱袋不足。`};
    return transaction(d=>{
      const r=d.repairs.find(r=>r.batchId===batchId);
      r.auctionProfile||=createAuctionProfile(r.itemId,r.grade,random);
      const plan=auctionPlan(r.grade,reserve,r.auctionProfile);
      const result={ok:true,...plan,batchId,fee:offer.fee,attempt:offer.attempt,at:new Date().toISOString()};
      const balance=d.wallet-offer.fee+plan.price;
      if(!money(balance))return {ok:false,message:'钱袋已满，成交暂未结算，器物仍在工坊。'};
      d.wallet-=offer.fee;
      r.auctionAttempts=offer.attempt;r.lastAuction=result;
      if(offer.fee)d.auctionLedger.push({id:`fee:${batchId}:${offer.attempt}`,type:'fee',batchId,amount:offer.fee,at:result.at});
      if(plan.sold){
        d.wallet+=plan.price;d.maxWallet=Math.max(d.maxWallet,d.wallet);
        r.sold=true;r.price=plan.price;r.auction=result;
        d.auctionLedger.push({id:'sale:'+batchId,type:'sale',batchId,amount:plan.price,at:result.at});
        const purchase=d.purchases.find(p=>p.batchId===batchId);
        if(purchase){
          const m=data.markets.find(m=>m.id===purchase.marketId);
          const stall=d.stock[m.id][purchase.stallId],slot=stall.findIndex(lot=>lot.id===purchase.stockId);
          if(slot>=0&&stall[slot].sold&&stall[slot].kind!=='tool'&&stall[slot].deliveryId===purchase.deliveryId)
            stall[slot]={...stall[slot],...assets.makeLot(m,purchase.stallId,slot,1,{previousItemId:purchase.itemId,stock:d.stock[m.id]}),sold:false};
          d.purchases=d.purchases.filter(p=>p.batchId!==batchId);
          d.purchase=d.purchases.at(-1)||null;
        }
      }
      d.lastAuction=result;return result;
    });
  };
  store.claimAwards=ids=>transaction(d=>{
    if(!Array.isArray(ids)||!ids.every(id=>typeof id==='string'))return {ok:false,message:'无效奖励请求。'};
    const selected=awards.filter(a=>ids.includes(a.id)&&!d.auctionClaimed.includes(a.id)&&readyAward(a.id,d.repairs));
    const amount=selected.reduce((n,a)=>n+a.coins,0);
    if(!money(d.wallet+amount))return {ok:false,message:'钱袋已满，奖励仍可领取。'};
    d.wallet+=amount;d.maxWallet=Math.max(d.maxWallet,d.wallet);
    for(const a of selected){
      d.auctionClaimed.push(a.id);
      d.auctionLedger.push({id:'reward:'+a.id,type:'reward',amount:a.coins,at:new Date().toISOString()});
    }
    return {ok:true,amount,coins:amount,count:selected.length,ids:selected.map(a=>a.id),
      themes:selected.filter(a=>a.id==='ACH009'||a.id==='ACH010'||a.id.startsWith('SET')).map(a=>a.id)};
  });
  store.collectionSnapshot=()=>({records:clone(store.data.repairs),claimed:[...store.data.auctionClaimed],coins:store.data.wallet});
  const originalReset=store.reset.bind(store);
  store.reset=balance=>{
    const kept={auctionVersion:1,repairs:store.data.repairs,auctionClaimed:store.data.auctionClaimed,auctionLedger:store.data.auctionLedger,lastAuction:store.data.lastAuction,reliefLedger:store.data.reliefLedger,...(store.data.tools?{tools:store.data.tools}:{})};
    originalReset(balance);Object.assign(store.data,kept);store.persist();
  };
  return store;
}
if(typeof window!=='undefined')window.MarketAuction={attach:attachAuction,auctionPlan,VALUES};
