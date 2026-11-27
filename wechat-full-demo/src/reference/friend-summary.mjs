export const ALBUM_KEY='shici_album_v1';
export const THEMES=Object.freeze({
  original:'原木陈列',ceramic:'青花相映',pottery:'远古彩绘',jade:'玉色温润',
  bronze:'铜纹有声',shapes:'盘碗瓶主题',legacy:'传世纪念陈列'
});
export function utf8Bytes(value){
  let bytes=0;
  for(const char of String(value)){
    const cp=char.codePointAt(0);
    bytes+=cp<=0x7f?1:cp<=0x7ff?2:cp<=0xffff?3:4;
  }
  return bytes;
}
export const cloudPairBytes=(key,value)=>utf8Bytes(key)+utf8Bytes(value);
export const validTheme=theme=>Object.hasOwn(THEMES,theme)?theme:'original';
const itemsOf=catalog=>Array.isArray(catalog?.items)?catalog.items:[];
const validItem=(catalog,id,grade)=>itemsOf(catalog).some(i=>i.id===id&&i.grades.includes(grade));

// Cloud input is strict: extra fields are rejected, not silently passed through.
export function validateSummary(value,catalog){
  if(!value||typeof value!=='object'||Array.isArray(value)||value.v!==1||
    Object.keys(value).sort().join(',')!=='featured,items,theme,v'||
    typeof value.theme!=='string'||!Object.hasOwn(THEMES,value.theme)||
    !Array.isArray(value.items)||value.items.length>itemsOf(catalog).length||
    !Array.isArray(value.featured)||value.featured.length>3)return null;
  const seen=new Set(),items=[];
  for(const pair of value.items){
    if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||
      !Number.isInteger(pair[1])||!validItem(catalog,pair[0],pair[1])||seen.has(pair[0]))return null;
    seen.add(pair[0]);items.push([pair[0],pair[1]]);
  }
  const featured=[];
  for(const id of value.featured){
    if(typeof id!=='string'||!seen.has(id)||featured.includes(id))return null;
    featured.push(id);
  }
  const summary={v:1,theme:value.theme,items,featured};
  if(cloudPairBytes(ALBUM_KEY,JSON.stringify(value))>1024)return null;
  return summary;
}
export function parseCloudSummary(text,catalog){
  if(typeof text!=='string'||cloudPairBytes(ALBUM_KEY,text)>1024)return null;
  try{return validateSummary(JSON.parse(text),catalog);}catch{return null;}
}
export function ownedChoices(repairs,catalog){
  return itemsOf(catalog).filter(item=>(Array.isArray(repairs)?repairs:[]).some(r=>
    r?.itemId===item.id&&r.sold===false&&item.grades.includes(r.grade)));
}
export function createSummary({repairs=[],theme='original'}={},preferences,catalog){
  if(preferences?.public!==true)return null;
  const records=Array.isArray(repairs)?repairs:[];
  const items=itemsOf(catalog).flatMap(item=>{
    const grades=records.filter(r=>r?.itemId===item.id&&typeof r.sold==='boolean'&&item.grades.includes(r.grade)).map(r=>r.grade);
    return grades.length?[[item.id,Math.max(...grades)]]:[];
  });
  const owned=new Set(ownedChoices(records,catalog).map(i=>i.id));
  const featured=[...new Set((Array.isArray(preferences.featured)?preferences.featured:[])
    .filter(id=>owned.has(id)))].slice(0,3);
  return validateSummary({v:1,theme:validTheme(theme),items,featured},catalog);
}
