export const TOOL_DEFINITIONS=Object.freeze({
  watergun:{name:'竹筒水枪',step:'clean',price:90,radius:1.20,strength:1.35,description:'按住移动喷出水流，泥水溅落；移开或松手立即停水'},
  gluepen:{name:'软头胶笔',step:'fill',price:120,radius:1,tolerance:1.15,strength:1,description:'沿缝拖动挤出细胶线，软头随方向轻轻弯曲'},
  scraper:{name:'牛角刮片',step:'scrape',price:150,radius:1.15,strength:1,description:'刮片随拖动方向倾斜，贴缝刮出细屑，短促反馈更清晰'},
  polishcloth:{name:'细绒抛光布',step:'polish',price:180,radius:1.12,strength:1,description:'绒布随手势压缩，擦过处浮出柔和反光，摩擦声更轻'}
});
const DEFAULTS={clean:'brush',fill:'glue',scrape:'blade',polish:'cloth'};
const fresh=()=>({version:1,owned:[],equipped:{...DEFAULTS},trial:null,trialUsed:false});
const valid=s=>s?.version===1&&Array.isArray(s.owned)&&new Set(s.owned).size===s.owned.length&&
  s.owned.every(id=>typeof id==='string'&&Object.hasOwn(TOOL_DEFINITIONS,id))&&typeof s.trialUsed==='boolean'&&
  Object.entries(DEFAULTS).every(([step,id])=>s.equipped?.[step]===id||
    s.owned.includes(s.equipped?.[step])&&TOOL_DEFINITIONS[s.equipped[step]]?.step===step)&&
  (s.trial===null||typeof s.trial?.batchId==='string'&&s.trial.batchId.length>0&&s.trial.batchId.length<=120&&Number.isInteger(s.trial.piece)&&s.trial.piece>=0&&s.trial.piece<10);
export function attachTools(store,{random=Math.random}={}){
  if(!valid(store.data.tools)){store.data.tools=fresh();store.persist();}
  const transaction=fn=>{
    const before=store.data;store.data=JSON.parse(JSON.stringify(before));
    try{
      const result=fn(store.data);
      if(!result.ok){store.data=before;return result;}
      if(!store.persist()){store.data=before;return {ok:false,message:'保存未成功，铜钱与装备已保留。'};}
      return result;
    }catch{store.data=before;return {ok:false,message:'暂时无法保存装备，请重试。'};}
  };
  store.populateToolOffers=(data,market)=>{
    const ids=Object.keys(TOOL_DEFINITIONS).filter(id=>!data.tools.owned.includes(id));
    if(!ids.length||random()>=.65)return;
    const toolId=ids[Math.floor(random()*ids.length)],slot=Math.floor(random()*12);
    const stallId=Math.floor(slot/3),index=slot%3,old=data.stock[market.id][stallId][index];
    data.stock[market.id][stallId][index]={id:old.id,marketId:market.id,stallId,deliveryId:old.deliveryId,
      kind:'tool',toolId,price:TOOL_DEFINITIONS[toolId].price,sold:false};
  };
  store.tools={
    buy:(stockId,deliveryId)=>transaction(d=>{
      const session=d.session,lot=session&&d.stock[session.marketId]?.[session.stallIndex]?.find(l=>l.id===stockId);
      if(!lot||lot.kind!=='tool'||lot.sold||lot.deliveryId!==deliveryId)
        return {ok:false,message:'这件工具已不在当前摊位。'};
      const id=lot.toolId;
      const def=typeof id==='string'&&Object.hasOwn(TOOL_DEFINITIONS,id)?TOOL_DEFINITIONS[id]:null;
      if(!def)return {ok:false,message:'找不到这件工具。'};
      if(d.tools.owned.includes(id))return {ok:false,message:'已经拥有这件工具，无需再买。'};
      if(!Number.isSafeInteger(d.wallet)||d.wallet-def.price<60)return {ok:false,message:'买后须留足 60 文，够下一趟淘旧物。'};
      d.wallet-=def.price;lot.sold=true;d.tools.owned.push(id);d.tools.equipped[def.step]=id;
      return {ok:true,price:def.price};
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
    effect:(step,batchId,piece)=>{
      const s=store.data.tools,trial=step==='clean'&&s.trial?.batchId===batchId&&s.trial.piece===piece;
      const id=trial?'watergun':s.equipped[step]||DEFAULTS[step],def=TOOL_DEFINITIONS[id];
      return {id,radius:def?.radius||1,tolerance:def?.tolerance||1,strength:def?.strength||1,trial};
    }
  };
  return store;
}
