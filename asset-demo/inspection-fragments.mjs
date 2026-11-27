const REVISION='inspection-20261127-v1';

export function inspectionFragments(catalog,data,validLot){
  const receipts=catalog.items.flatMap(item=>item.grades.map(grade=>{
    const category=item.category==='PAINTED_POTTERY'?'POTTERY':item.category;
    const lot={itemId:item.id,category,grade,fragmentCount:item.pieces};
    const market=data.markets.find(m=>m.categories.includes(category)&&m.odds[grade-1]>0&&validLot(lot,m));
    if(!market)throw new RangeError(`No inspection source for ${item.id}/G${grade}`);
    const batchId=`${REVISION}-${item.id}-G${grade}`;
    return {...lot,batchId,stockId:batchId,deliveryId:REVISION,marketId:market.id,stallId:0,
      art:data.categories[category].art[0],purchaseCost:0,entryCost:0,discovered:false,
      inspectionGift:true,inspectionName:item.name};
  })).sort((a,b)=>a.grade-b.grade||a.itemId.localeCompare(b.itemId));
  const canonical=new Map(receipts.map(p=>[p.batchId,p]));
  return {
    validInspectionGift(p){
      const expected=canonical.get(p?.batchId);
      return !!expected&&Object.keys(p).length===Object.keys(expected).length&&
        Object.entries(expected).every(([key,value])=>p[key]===value);
    },
    grantInspection(store){
      if(store.data.inspectionGrantRevision===REVISION)return {ok:true,count:0};
      const before=store.data,next=JSON.parse(JSON.stringify(before));
      const existing=new Set([...next.purchases,...(next.repairs||[])].map(p=>p.batchId));
      const gifts=receipts.filter(p=>!existing.has(p.batchId)).map(p=>({...p}));
      next.purchases.push(...gifts);next.purchase=next.purchases.at(-1)||null;
      next.inspectionGrantRevision=REVISION;store.data=next;
      if(!store.persist()){store.data=before;return {ok:false,count:0,message:'巡检碎片保存失败，请重试。'};}
      return {ok:true,count:gifts.length};
    }
  };
}
