import {ALBUM_KEY, parseCloudSummary} from './summary.mjs';
import {catalog} from './catalog.mjs';
import {SCORE_KEY,parseScore,compareTotals} from './score.mjs';
export {SCORE_KEY,parseScore,validateScore,compareTotals} from './score.mjs';
const name = value => typeof value === 'string' ?
  value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').slice(0,48) : '';
export function safeAvatar(value) {
  if (typeof value !== 'string') return '';
  // Open-domain images permit local assets and WeChat CDN, not arbitrary HTTPS.
  return /^https:\/\/(?:[a-z0-9-]+\.)*(?:qlogo\.cn|qpic\.cn)(?:\/)[^\s]*$/i.test(value) ? value : '';
}
function kv(list,key) {
  if (!Array.isArray(list)) return null;
  const matches=list.filter(p=>p && p.key===key);
  return matches.length===1 && typeof matches[0].value==='string' ? matches[0].value : null;
}
export function parseFriend(raw) {
  if (!raw || typeof raw.openid !== 'string' || !raw.openid || raw.openid.length>256 ||
      typeof raw.nickname !== 'string' || typeof raw.avatarUrl !== 'string' ||
      !Array.isArray(raw.KVDataList)) return null;
  return {openid:raw.openid,name:name(raw.nickname),avatar:safeAvatar(raw.avatarUrl),
    score:parseScore(kv(raw.KVDataList,SCORE_KEY)),
    summary:parseCloudSummary(kv(raw.KVDataList,ALBUM_KEY),catalog)};
}
export function rankFriends(rawFriends=[],selfRaw=null) {
  const records=new Map(), conflicts=new Set();
  for (const raw of Array.isArray(rawFriends) ? rawFriends : []) {
    const r=parseFriend(raw);
    if (!r || conflicts.has(r.openid)) continue;
    if (records.has(r.openid) && JSON.stringify(records.get(r.openid))!==JSON.stringify(r)) {
      records.delete(r.openid);conflicts.add(r.openid);
    } else records.set(r.openid,r);
  }
  const self=parseFriend(selfRaw);
  if (self) records.set(self.openid,self);
  const all=[...records.values()].filter(r=>r.score).sort((a,b)=>
    compareTotals(b.score.total,a.score.total) || (a.openid<b.openid?-1:a.openid>b.openid?1:0));
  let previous=null,rank=0;
  all.forEach((r,i)=>{if (r.score.total!==previous) rank=i+1;r.rank=rank;previous=r.score.total;});
  return {rows:all.slice(0,5),self:self ? all.find(r=>r.openid===self.openid)||null : null,
    albums:[...records.values()].sort((a,b)=>a.openid<b.openid?-1:a.openid>b.openid?1:0)};
}
