import catalog from '../art-library/catalog.json';

const machineCategory=category=>category==='PAINTED_POTTERY'?'POTTERY':category;
const markets={
  C001:['M1','M2','M3','M4'],C002:['M1','M2','M3','M4'],C003:['M1','M2','M3','M4'],
  C004:['M2','M3','M4'],C005:['M2','M3','M4'],T001:['M1','M2','M3'],T002:['M1','M2','M3'],
  J001:['M3','M4'],J002:['M3','M4'],B001:['M3','M4'],B002:['M3','M4'],B003:['M4']
};
const previousByCategory=new Map();
window.MarketAssets={
  storageKey:'shici-original-layout-assets-market-v1',
  stockRevision:3,
  makeLot(market,stall,slot,grade,{previousItemId}={}){
    const category=market.categories[slot];
    const candidates=catalog.items.filter(item=>machineCategory(item.category)===category&&markets[item.id].includes(market.id));
    const weights=market.odds.map((weight,g)=>candidates.some(item=>item.grades.includes(g+1))?weight:0);
    let draw=Math.random()*weights.reduce((a,b)=>a+b,0);
    grade=weights.findIndex(weight=>(draw-=weight)<0)+1;
    const pool=candidates.filter(item=>item.grades.includes(grade));
    if(!pool.length)throw new RangeError(`${market.id}/G${grade} has no delivered artifact`);
    const key=market.id+':'+category,previous=previousItemId||previousByCategory.get(key);
    const varied=pool.filter(item=>item.id!==previous),selection=varied.length?varied:pool;
    const item=selection[Math.floor(Math.random()*selection.length)];
    previousByCategory.set(key,item.id);
    return {itemId:item.id,category,grade,fragmentCount:item.pieces,art:window.MarketData.categories[category].art[0]};
  },
  validLot(lot,market){
    const item=catalog.items.find(item=>item.id===lot.itemId);
    return !!item&&item.grades.includes(lot.grade)&&markets[item.id].includes(market.id)&&
      machineCategory(item.category)===lot.category&&item.pieces===lot.fragmentCount;
  },
  image(lot){return window.__MARKET_ASSET_IMAGES?.[lot.itemId];}
};
