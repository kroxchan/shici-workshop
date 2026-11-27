import {validateSummary} from '../wechat-friend-album/summary.mjs';
export function friendView(person,summary,catalog){
  const safe=validateSummary(summary,catalog);if(!safe)return null;
  return {name:String(person.name||'好友').slice(0,40),theme:safe.theme,version:1,coins:0,claimed:[],
    records:safe.items.map(([itemId,grade])=>({id:`PUBLIC-${itemId}`,itemId,grade,sold:false,price:0,date:'公开留影'}))};
}
