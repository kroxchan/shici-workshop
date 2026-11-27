import {MINIMUM_BUDGET,drawUnit} from './economy-config.mjs';
export const TOOL_DEFINITIONS=Object.freeze({
  watergun:{name:'竹筒水枪',step:'clean',price:10,radius:1.20,strength:1.35,description:'按住移动喷出水流，泥水溅落；移开或松手立即停水'},
  gluepen:{name:'软头胶笔',step:'fill',price:12,radius:1,tolerance:1.15,strength:1,description:'沿缝拖动挤出细胶线，软头随方向轻轻弯曲'},
  scraper:{name:'牛角刮片',step:'scrape',price:16,radius:1.15,strength:1,description:'刮片随拖动方向倾斜，贴缝刮出细屑，短促反馈更清晰'},
  polishcloth:{name:'细绒抛光布',step:'polish',price:22,radius:1.12,strength:1,description:'绒布随手势压缩，擦过处浮出柔和反光，摩擦声更轻'}
});
const DEFAULTS={clean:'brush',fill:'glue',scrape:'blade',polish:'cloth'};
const ids=Object.keys(TOOL_DEFINITIONS);
const fresh=()=>({version:2,owned:[],quantities:Object.fromEntries(ids.map(id=>[id,0])),uses:[],gift:null,equipped:{...DEFAULTS},trial:null,trialUsed:false});
const legacyValid=s=>s?.version===1&&Array.isArray(s.owned)&&new Set(s.owned).size===s.owned.length&&
  s.owned.every(id=>typeof id==='string'&&Object.hasOwn(TOOL_DEFINITIONS,id))&&typeof s.trialUsed==='boolean'&&
  Object.entries(DEFAULTS).every(([step,id])=>s.equipped?.[step]===id||
    s.owned.includes(s.equipped?.[step])&&TOOL_DEFINITIONS[s.equipped[step]]?.step===step)&&
  (s.trial===null||typeof s.trial?.batchId==='string'&&s.trial.batchId.length>0&&s.trial.batchId.length<=120&&Number.isInteger(s.trial.piece)&&s.trial.piece>=0&&s.trial.piece<10);
const batchValid=b=>typeof b==='string'&&b.length>0&&b.length<=120;
const valid=s=>s?.version===2&&ids.every(id=>Number.isSafeInteger(s.quantities?.[id])&&s.quantities[id]>=0)&&
  Array.isArray(s.uses)&&s.uses.every(u=>u&&batchValid(u.batchId)&&ids.includes(u.id)&&TOOL_DEFINITIONS[u.id].step===u.step&&typeof u.finished==='boolean')&&
  new Set(s.uses.map(u=>JSON.stringify([u.batchId,u.step]))).size===s.uses.length&&
  Object.entries(DEFAULTS).every(([step,id])=>s.equipped?.[step]===id||ids.includes(s.equipped?.[step])&&TOOL_DEFINITIONS[s.equipped[step]].step===step)&&
  typeof s.trialUsed==='boolean'&&(s.gift===null||s.gift==='consumable-test-kit-20261127')&&
  (s.trial===null||batchValid(s.trial?.batchId)&&Number.isInteger(s.trial.piece)&&s.trial.piece>=0&&s.trial.piece<10);
function sync(s){s.owned=ids.filter(id=>s.quantities[id]>0||s.uses.some(u=>u.id===id&&!u.finished));}
export function attachTools(store,{random=Math.random}={}){
  if(!valid(store.data.tools)){
    const old=store.data.tools,s=fresh();
    if(legacyValid(old)){
      old.owned.forEach(id=>s.quantities[id]=1);
      s.equipped={...old.equipped};s.trial=old.trial;s.trialUsed=old.trialUsed;
    }
    sync(s);store.data.tools=s;store.persist();
  }
  sync(store.data.tools);
  const transaction=fn=>{
    const before=store.data;store.data=structuredClone(before);
    try{
      const result=fn(store.data);
      if(!result.ok){store.data=before;return result;}
      sync(store.data.tools);
      if(!store.persist()){store.data=before;return {ok:false,message:'保存未成功，铜钱与装备已保留。'};}
      return result;
    }catch{store.data=before;return {ok:false,message:'暂时无法保存装备，请重试。'};}
  };
  store.populateToolOffers=(d,m)=>{
    d.toolOfferCycles||={};
    const cycle=d.toolOfferCycles[m.id]||0,offset=cycle%2*2,offered=ids.slice(offset,offset+2);
    const extra=drawUnit(random)<.5;
    if(extra){const others=ids.filter(id=>!offered.includes(id));offered.push(others[Math.floor(drawUnit(random)*others.length)]);}
    offered.forEach((id,index)=>{
      const slot=[0,4,8][index],s=Math.floor(slot/3),i=slot%3,previous=d.stock[m.id][s][i];
      d.stock[m.id][s][i]={id:previous.id,marketId:m.id,stallId:s,deliveryId:previous.deliveryId,
        economyVersion:2,kind:'tool',toolId:id,price:TOOL_DEFINITIONS[id].price,sold:false};
    });
    d.toolOfferCycles[m.id]=cycle+1;
  };
  store.tools={
    buy:(lotId,deliveryId)=>transaction(d=>{
      const visit=d.session,lot=visit&&d.stock[visit.marketId]?.[visit.stallIndex]?.find(l=>l.id===lotId);
      if(!lot||lot.kind!=='tool'||lot.sold||lot.deliveryId!==deliveryId)return {ok:false,message:'这件工具已不在当前摊位。'};
      const id=lot.toolId;
      const def=typeof id==='string'&&Object.hasOwn(TOOL_DEFINITIONS,id)?TOOL_DEFINITIONS[id]:null;
      if(!def)return {ok:false,message:'找不到这件工具。'};
      if(d.tools.quantities[id]===Number.MAX_SAFE_INTEGER)return {ok:false,message:'工具数量已满。'};
      if(!Number.isSafeInteger(lot.price)||lot.price<1||!Number.isSafeInteger(d.wallet)||d.wallet-lot.price<MINIMUM_BUDGET)return {ok:false,message:`买后须留足 ${MINIMUM_BUDGET} 文。`};
      d.wallet-=lot.price;lot.sold=true;d.tools.quantities[id]++;d.tools.equipped[def.step]=id;
      return {ok:true,price:lot.price};
    }),
    equip:(step,id)=>transaction(d=>{
      if(!Object.hasOwn(DEFAULTS,step)||id!==DEFAULTS[step]&&(!d.tools.owned.includes(id)||TOOL_DEFINITIONS[id]?.step!==step))
        return {ok:false,message:'这件工具不能用于此工序。'};
      d.tools.equipped[step]=id;
      // Switching back to the brush suspends a trial rather than discarding progress.
      if(step==='clean'&&id==='brush'&&d.tools.trial)d.tools.trial=null;
      return {ok:true};
    }),
    trial:(batchId,piece)=>transaction(d=>{
      if(d.tools.trialUsed)return {ok:false,message:'一片试洗已用过；原软刷仍可随时使用。'};
      if(typeof batchId!=='string'||!batchId.length||batchId.length>120||!Number.isInteger(piece)||piece<0||piece>=10)
        return {ok:false,message:'请先把待洗碎片放到修复台。'};
      d.tools.trialUsed=true;d.tools.trial={batchId,piece};return {ok:true};
    }),
    finishTrial:(batchId,piece)=>{
      if(store.data.tools.trial?.batchId!==batchId||store.data.tools.trial.piece!==piece)return {ok:true};
      return transaction(d=>{d.tools.trial=null;return {ok:true};});
    },
    grantTestKit:()=>{
      if(store.data.tools.gift==='consumable-test-kit-20261127')return {ok:true,already:true};
      return transaction(d=>{
        if(ids.some(id=>d.tools.quantities[id]===Number.MAX_SAFE_INTEGER))return {ok:false,message:'工具数量已满。'};
        ids.forEach(id=>{d.tools.quantities[id]++;d.tools.equipped[TOOL_DEFINITIONS[id].step]=id;});
        d.tools.gift='consumable-test-kit-20261127';return {ok:true};
      });
    },
    beginUse:(id,batchId,step)=>transaction(d=>{
      if(!ids.includes(id)||!batchValid(batchId)||TOOL_DEFINITIONS[id].step!==step)return {ok:false,message:'工具工序不匹配。'};
      const use=d.tools.uses.find(u=>u.batchId===batchId&&u.step===step);
      if(use)return use.id===id&&!use.finished?{ok:true,reserved:true}:{ok:false,message:'本工序已结束或已使用另一件工具。'};
      if(d.tools.quantities[id]<1)return {ok:false,message:'这件工具已用完，请到摊位购买新的。'};
      d.tools.quantities[id]--;d.tools.uses.push({id,batchId,step,finished:false});return {ok:true};
    }),
    finishUse:(batchId,step)=>{
      const use=store.data.tools.uses.find(u=>u.batchId===batchId&&u.step===step);
      if(!use||use.finished)return {ok:true};
      return transaction(d=>{d.tools.uses.find(u=>u.batchId===batchId&&u.step===step).finished=true;return {ok:true};});
    },
    effect:(step,batchId,piece)=>{
      const s=store.data.tools,trial=step==='clean'&&s.trial?.batchId===batchId&&s.trial.piece===piece;
      const use=s.uses.find(u=>u.batchId===batchId&&u.step===step);
      let id=trial?'watergun':s.equipped[step]||DEFAULTS[step];
      const reserved=!trial&&!!use&&use.id===id&&!use.finished;
      if(!trial&&ids.includes(id)&&(!reserved&&(use||!s.quantities[id])))id=DEFAULTS[step];
      const def=TOOL_DEFINITIONS[id];
      return {id,radius:def?.radius||1,tolerance:def?.tolerance||1,strength:def?.strength||1,trial,
        usage:def&&!trial?'consumable':'basic',reserved:!!reserved};
    }
  };
  return store;
}
