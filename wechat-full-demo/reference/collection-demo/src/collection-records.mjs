export const recordCondition=record=>Number.isInteger(record?.condition)&&record.condition>=0&&record.condition<=100?record.condition:null;
export function selectRecord(records,{heldOnly=false,grade}={}){
  return records.filter(r=>(!heldOnly||r.sold===false)&&(grade===undefined||r.grade===grade))
    .reduce((best,r)=>!best||r.grade>best.grade||
      r.grade===best.grade&&(recordCondition(r)??-1)>(recordCondition(best)??-1)?r:best,null);
}
export function summarizeRecords(records){
  const exhibit=selectRecord(records,{heldOnly:true});
  return {records,best:Math.max(0,...records.map(r=>r.grade)),exhibit,heldBest:exhibit?.grade||0,
    total:records.length,sold:records.filter(r=>r.sold===true).length,held:records.filter(r=>r.sold===false).length};
}
export function detailRecord(records,grade,recordId){
  return records.find(r=>r.id===recordId)||selectRecord(records,{heldOnly:true,grade})||
    selectRecord(records,{heldOnly:true})||selectRecord(records);
}
