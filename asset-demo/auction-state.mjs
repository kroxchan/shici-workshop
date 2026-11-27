import catalog from '../art-library/catalog.json' with {type:'json'};
import {VALUES,LEGACY_VALUES,CONDITION_MULTIPLIERS,drawUnit} from './economy-config.mjs';
import {conditionAppearance} from '../repair-module/src/condition-appearance.mjs';

export {VALUES};
const CAP=999999,clone=value=>JSON.parse(JSON.stringify(value));
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=CAP;
const itemFor=id=>catalog.items.find(item=>item.id===id);
const validProfile=(p,grade,itemId=p?.itemId)=>{
  if(!p||p.grade!==grade||p.itemId!==itemId||!itemFor(itemId)?.grades.includes(grade)||
    !money(p.appraisal)||!Array.isArray(p.budgets)||p.budgets.length!==3)return false;
  if(p.version===1)return p.appraisal>=LEGACY_VALUES[grade-1]*.7&&p.appraisal<=LEGACY_VALUES[grade-1]*1.4&&
    p.step===Math.round(LEGACY_VALUES[grade-1]*.05)&&p.suggestedReserve===Math.round(p.appraisal*.8)&&
    p.budgets.every(b=>money(b)&&b>=p.appraisal*.7&&b<=p.appraisal*1.4);
  const multiplier=CONDITION_MULTIPLIERS[conditionAppearance(p.condition).rank??0];
  return p.version===2&&(p.condition===null||Number.isInteger(p.condition)&&p.condition>=0&&p.condition<=100)&&
    Number.isFinite(p.marketFactor)&&p.marketFactor>=.95&&p.marketFactor<1.05&&p.conditionMultiplier===multiplier&&
    p.appraisal===Math.round(VALUES[grade-1]*multiplier*p.marketFactor)&&
    p.step===Math.max(1,Math.round(p.appraisal*.1))&&p.suggestedReserve===p.appraisal-2*p.step&&
    p.budgets.every(b=>b===p.appraisal);
};
export function createAuctionProfile(itemId,grade,random=Math.random,condition=null){
  if(!itemFor(itemId)?.grades.includes(grade))throw new RangeError('无效器物或品级');
  if(condition!==null&&(!Number.isInteger(condition)||condition<0||condition>100))throw new RangeError('无效品相');
  const marketFactor=.95+drawUnit(random)*.1,conditionMultiplier=CONDITION_MULTIPLIERS[conditionAppearance(condition).rank??0];
  const appraisal=Math.round(VALUES[grade-1]*conditionMultiplier*marketFactor),step=Math.max(1,Math.round(appraisal*.1));
  return {version:2,itemId,grade,condition,conditionMultiplier,marketFactor,appraisal,step,
    suggestedReserve:appraisal-2*step,budgets:[appraisal,appraisal,appraisal]};
}
export function auctionPlan(grade,reserve,profile){
  if(!Number.isInteger(grade)||grade<1||grade>5)throw new RangeError('无效品级');
  if(!money(reserve)||reserve===0)throw new RangeError('底价须为 1～999999 的整数');
  if(profile&&!validProfile(profile,grade))throw new RangeError('拍卖行情无法读取');
  const value=VALUES[grade-1],step=profile?.step||Math.max(1,Math.round(value*.1)),budgets=profile?.budgets||[value,value,value];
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
export function attachAuction(store,{storage=globalThis.localStorage,data,assets,random=Math.random,Date=globalThis.Date}={}){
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
      ['sale','reward','fee','aid'].includes(t.type)&&money(t.amount)))throw new Error('拍卖存档无法读取');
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
    const attempts=r.auctionAttempts,fee=Math.round((r.auctionProfile?.version===1?LEGACY_VALUES:VALUES)[r.grade-1]*.1)*attempts;
    if(attempts>=CAP||!money(fee))return {ok:false,message:'本件重拍手续费已超出钱袋上限，暂不能再拍。'};
    return {ok:true,attempts,attempt:attempts+1,fee};
  };
  store.marketFundsOffer=()=>{
    const d=store.data;
    const unsold=d.repairs.find(r=>!r.sold);
    if(unsold)return {ok:true,amount:0,kind:'sale',batchId:unsold.batchId};
    if(d.purchases.length)return {ok:true,amount:0,kind:'repair'};
    const cheapest=data.markets.reduce((a,b)=>a.entry+a.price<=b.entry+b.price?a:b);
    const visit=d.session,remaining=visit?.marketId===cheapest.id?cheapest.price:cheapest.entry+cheapest.price;
    return {ok:true,kind:d.wallet<remaining?'cash':'none',amount:Math.max(0,remaining-d.wallet),marketId:cheapest.id,target:remaining};
  };
  store.ensureMarketFunds=()=>transaction(d=>{
    const offer=store.marketFundsOffer();
    if(!offer.amount)return offer;
    const {amount}=offer,visit=d.session;
    // Assistance always supports the cheapest market; an unaffordable higher
    // tier visit ends without refunding or subsidising its already paid ticket.
    if(visit&&visit.marketId!==offer.marketId)d.session=null;
    d.wallet+=amount;d.maxWallet=Math.max(d.maxWallet,d.wallet);
    d.reliefLedger.push({amount,at:new Date().toISOString()});
    if(d.reliefLedger.length>500)d.reliefLedger.shift();
    return offer;
  });
  store.recordRepair=record=>{
    const existing=store.getRepair(record?.batchId);
    if(existing)return {ok:true,record:existing};
    if(record?.condition!==undefined&&(!Number.isInteger(record.condition)||record.condition<0||record.condition>100))
      return {ok:false,message:'修复品相须为 0～100 的整数。'};
    if(!itemFor(record?.itemId)?.grades.includes(record?.grade)||typeof record?.batchId!=='string'||
      !record.batchId.length||record.batchId.length>120)return {ok:false,message:'找不到这件修复品。'};
    const purchased=store.data.purchases.find(p=>p.batchId===record.batchId);
    if(purchased?.batchId===record.batchId&&(purchased.itemId!==record.itemId||purchased.grade!==record.grade))
      return {ok:false,message:'修复品与购买包裹不一致。'};
    return transaction(d=>{
      // Keep cumulative discovery and sale history; sold records must not impose
      // a lifetime repair quota. Persistence failure still rolls back atomically.
      const next=normalRecord({...record,id:'REPAIR-'+record.batchId,sold:false,price:0});
      next.auctionProfile||=createAuctionProfile(next.itemId,next.grade,random,next.condition??null);
      if(purchased&&!purchased.inspectionGift&&purchased.purchaseCost>0){
        const progress=!d.repairs.some(r=>r.itemId===next.itemId&&r.grade>=next.grade);
        d.discoveryMisses=progress?0:Math.min(3,(d.discoveryMisses||0)+1);
      }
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
      r.auctionProfile=createAuctionProfile(r.itemId,r.grade,random,r.condition??null);
      return {ok:true,profile:clone(r.auctionProfile)};
    });
  };
  store.auction=(batchId,reserve,expectedAttempts,assistance=false)=>{
    const record=store.getRepair(batchId);
    if(!record)return {ok:false,message:'请先修复完成，再带去拍卖。'};
    if(record.sold)return {ok:true,...record.auction,sold:true,price:record.price,batchId,alreadySold:true};
    if(!assistance&&(!money(reserve)||!reserve))return {ok:false,message:'底价须为 1～999999 的整数'};
    const offer=store.auctionOffer(batchId);
    if(!offer.ok)return offer;
    if(expectedAttempts!==undefined&&expectedAttempts!==offer.attempts)
      return {ok:false,message:'本轮已开拍，请重新打开拍卖页查看下次费用。'};
    if(assistance&&store.data.wallet>=offer.fee)return {ok:false,message:'钱袋足够正常开拍。'};
    if(!assistance&&store.data.wallet<offer.fee)return {ok:false,message:`本次重拍需 ${offer.fee} 文手续费，钱袋不足。`,assistance:true};
    return transaction(d=>{
      const r=d.repairs.find(r=>r.batchId===batchId);
      r.auctionProfile||=createAuctionProfile(r.itemId,r.grade,random,r.condition??null);
      const fee=assistance?0:offer.fee;
      const plan=auctionPlan(r.grade,assistance?r.auctionProfile.suggestedReserve:reserve,r.auctionProfile);
      if(assistance&&!plan.sold)Object.assign(plan,{sold:true,price:r.auctionProfile.suggestedReserve,buyer:0,bids:[{round:1,buyer:0,price:r.auctionProfile.suggestedReserve}]});
      const result={ok:true,...plan,batchId,fee,assistance,attempt:offer.attempt,at:new Date().toISOString()};
      const balance=d.wallet-fee+plan.price;
      if(!money(balance))return {ok:false,message:'钱袋已满，成交暂未结算，器物仍在工坊。'};
      d.wallet-=fee;
      r.auctionAttempts=offer.attempt;r.lastAuction=result;
      if(fee)d.auctionLedger.push({id:`fee:${batchId}:${offer.attempt}`,type:'fee',batchId,amount:fee,at:result.at});
      if(assistance)d.auctionLedger.push({id:`aid:${batchId}:${offer.attempt}`,type:'aid',batchId,amount:offer.fee,at:result.at});
      if(plan.sold){
        d.wallet+=plan.price;d.maxWallet=Math.max(d.maxWallet,d.wallet);
        r.sold=true;r.price=plan.price;r.auction=result;
        d.auctionLedger.push({id:'sale:'+batchId,type:'sale',batchId,amount:plan.price,at:result.at});
        const purchase=d.purchases.find(p=>p.batchId===batchId);
        if(purchase){
          // Sold slots stay sold until the next paid visit, including fragments.
          d.purchases=d.purchases.filter(p=>p.batchId!==batchId);
          d.purchase=d.purchases.at(-1)||null;
        }
      }
      d.lastAuction=result;return result;
    });
  };
  store.auctionAssistance=(batchId,expectedAttempts)=>store.auction(batchId,null,expectedAttempts,true);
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
