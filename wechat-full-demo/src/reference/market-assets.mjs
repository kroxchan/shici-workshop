import catalog from './catalog.mjs';
import {TOOL_DEFINITIONS} from './tool-state.mjs';
import {inspectionFragments} from './inspection-fragments.mjs';
import {ECONOMY_VERSION,MARKETS,LEGACY_MARKETS,drawGrade,drawUnit} from './economy-config.mjs';

export function createMarketAssets(window, Math) {
const machineCategory=category=>category==='PAINTED_POTTERY'?'POTTERY':category;
const markets={
  C001:['M1','M2','M3','M4'],C002:['M1','M2','M3','M4'],C003:['M1','M2','M3','M4'],
  C004:['M2','M3','M4'],C005:['M1','M2','M3','M4'],T001:['M1','M2','M3'],T002:['M1','M2','M3'],
  C006:['M1','M2','M3','M4'],C007:['M1','M2','M3','M4'],
  J001:['M3','M4'],J002:['M3','M4'],B001:['M3','M4'],B002:['M3','M4'],B003:['M4']
};
const previousByCategory=new Map();
const result={
  storageKey:'shici-original-layout-assets-market-v1',
  stockRevision:5,
  economyVersion:ECONOMY_VERSION,
  validPrice(lot,market,receipt=false){
    const config=(lot.economyVersion===2?MARKETS:LEGACY_MARKETS).find(m=>m.id===market.id);
    return (lot.economyVersion===undefined||lot.economyVersion===1||lot.economyVersion===2)&&
      (receipt?lot.purchaseCost===config.price&&lot.entryCost===config.entry:lot.price===config.price);
  },
  validToolLot(lot){
    const old={watergun:90,gluepen:120,scraper:150,polishcloth:180};
    return Object.hasOwn(TOOL_DEFINITIONS,lot.toolId)&&lot.price===(lot.economyVersion===2?TOOL_DEFINITIONS[lot.toolId].price:old[lot.toolId])&&
      typeof lot.deliveryId==='string'&&lot.deliveryId.length>0&&lot.deliveryId.length<120;
  },
  makeLot(market,stall,slot,grade,{previousItemId,stock=[]}={}){
    const candidates=catalog.items.filter(item=>markets[item.id].includes(market.id));
    if(market.odds.some((w,g)=>w>0&&!candidates.some(item=>item.grades.includes(g+1))))
      throw new RangeError(`${market.id} 品级缺少合法器物`);
    grade=drawGrade(market.odds,Math.random);
    const pool=candidates.filter(item=>item.grades.includes(grade));
    if(!pool.length)throw new RangeError(`${market.id}/G${grade} has no delivered artifact`);
    const key=market.id,previous=previousItemId||previousByCategory.get(key);
    const local=stock[stall]||[], all=stock.flat();
    const absent=pool.filter(item=>item.id!==previous&&!local.some(lot=>lot.itemId===item.id));
    const varied=pool.filter(item=>item.id!==previous),choices=absent.length?absent:varied.length?varied:pool;
    const count=id=>all.filter(lot=>!lot.sold&&lot.itemId===id).length;
    const least=Math.min(...choices.map(item=>count(item.id)));
    const sparse=choices.filter(item=>count(item.id)===least);
    const availability=item=>item.grades.reduce((sum,g)=>sum+(market.odds[g-1]||0),0);
    const minimum=Math.min(...sparse.map(availability));
    const selection=sparse.filter(item=>availability(item)===minimum);
    const item=selection[Math.floor(drawUnit(Math.random)*selection.length)],category=machineCategory(item.category);
    previousByCategory.set(key,item.id);
    return {economyVersion:2,itemId:item.id,category,grade,fragmentCount:item.pieces,art:window.MarketData.categories[category].art[0],price:market.price};
  },
  progressLot(lot,repairs){
    const pool=catalog.items.filter(item=>markets[item.id].includes(lot.marketId)&&item.grades.includes(lot.grade)&&
      !repairs.some(r=>r.itemId===item.id&&r.grade>=lot.grade));
    if(!pool.length)return lot;
    const item=pool[Math.floor(drawUnit(Math.random)*pool.length)],category=machineCategory(item.category);
    return {...lot,itemId:item.id,category,fragmentCount:item.pieces,art:window.MarketData.categories[category].art[0]};
  },
  validLot(lot,market){
    const item=catalog.items.find(item=>item.id===lot.itemId);
    return !!item&&item.grades.includes(lot.grade)&&markets[item.id].includes(market.id)&&
      machineCategory(item.category)===lot.category&&item.pieces===lot.fragmentCount;
  },
  image(lot){return window.__MARKET_ASSET_IMAGES?.[lot.itemId];}
};
// MarketData is loaded before this bundle; receipts use the same legal catalog as purchases.
Object.assign(result,inspectionFragments(catalog,window.MarketData,result.validLot));
return result;
}
