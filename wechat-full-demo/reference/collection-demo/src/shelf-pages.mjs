export function cabinetPages(items,records,grade){
  if(!Number.isInteger(grade)||grade<1||grade>5)throw new RangeError('无效品级');
  const best=new Map();
  for(const r of records)if(r.sold===false)best.set(r.itemId,Math.max(best.get(r.itemId)||0,r.grade));
  const exhibits=items.filter(item=>best.get(item.id)===grade),pages=[];
  for(let i=0;i<exhibits.length;i+=6)pages.push(exhibits.slice(i,i+6));
  return pages.length?pages:[[]];
}
