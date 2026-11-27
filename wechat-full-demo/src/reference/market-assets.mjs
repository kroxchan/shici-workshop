import catalog from './catalog.mjs';
import {TOOL_DEFINITIONS} from './tool-state.mjs';

export function createMarketAssets(window, Math) {
const machineCategory=category=>category==='PAINTED_POTTERY'?'POTTERY':category;
const markets={
  C001:['M1','M2','M3','M4'],C002:['M1','M2','M3','M4'],C003:['M1','M2','M3','M4'],
  C004:['M2','M3','M4'],C005:['M1','M2','M3','M4'],T001:['M1','M2','M3'],T002:['M1','M2','M3'],
  C006:['M1','M2','M3','M4'],C007:['M1','M2','M3','M4'],
  J001:['M3','M4'],J002:['M3','M4'],B001:['M3','M4'],B002:['M3','M4'],B003:['M4']
};
const previousByCategory=new Map();
return {
  storageKey:'shici-original-layout-assets-market-v1',
  stockRevision:4,
  validToolLot(lot){
    return Object.hasOwn(TOOL_DEFINITIONS,lot.toolId)&&lot.price===TOOL_DEFINITIONS[lot.toolId].price&&
      typeof lot.deliveryId==='string'&&lot.deliveryId.length>0&&lot.deliveryId.length<120;
  },
  makeLot(market,stall,slot,grade,{previousItemId,stock=[]}={}){
    const category=market.categories[slot];
    const candidates=catalog.items.filter(item=>machineCategory(item.category)===category&&markets[item.id].includes(market.id));
    const weights=market.odds.map((weight,g)=>candidates.some(item=>item.grades.includes(g+1))?weight:0);
    let draw=Math.random()*weights.reduce((a,b)=>a+b,0);
    grade=weights.findIndex(weight=>(draw-=weight)<0)+1;
    const pool=candidates.filter(item=>item.grades.includes(grade));
    if(!pool.length)throw new RangeError(`${market.id}/G${grade} has no delivered artifact`);
    const key=market.id+':'+category,previous=previousItemId||previousByCategory.get(key);
    const local=stock[stall]||[], all=stock.flat();
    const absent=pool.filter(item=>item.id!==previous&&!local.some(lot=>lot.itemId===item.id));
    const varied=pool.filter(item=>item.id!==previous),choices=absent.length?absent:varied.length?varied:pool;
    const count=id=>all.filter(lot=>!lot.sold&&lot.itemId===id).length;
    const least=Math.min(...choices.map(item=>count(item.id)));
    const sparse=choices.filter(item=>count(item.id)===least);
    const availability=item=>item.grades.reduce((sum,g)=>sum+(market.odds[g-1]||0),0);
    const minimum=Math.min(...sparse.map(availability));
    const selection=sparse.filter(item=>availability(item)===minimum);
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
}
