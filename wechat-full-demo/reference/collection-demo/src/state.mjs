import catalog from '../../art-library/catalog.json';

export const items = catalog.items;
export const gradeNames = catalog.gradeNames;
export const categories = catalog.categories;
export const key = window.__COLLECTION_STORAGE_KEY||'shici-collection-room-demo-v1';
const baseRecords = [
  ['C001',1,true,118], ['C001',2,true,260], ['C001',3,false,0],
  ['C002',1,true,98], ['C003',2,false,0],
  ['C005',3,true,540], ['T001',2,true,320],
  ['J001',4,false,0], ['J001',3,true,890], ['B001',4,true,1220]
];
export function seed() {
  return {
    version:1, coins:window.__COLLECTION_INITIAL_COINS??1280, claimed:window.__COLLECTION_EMPTY_START?[]:['ACH001','ACH002'], theme:'original',
    records:(window.__COLLECTION_EMPTY_START?[]:baseRecords).map(([itemId,grade,sold,price],i)=>({
      id:`DEMO-${String(i+1).padStart(3,'0')}`,itemId,grade,sold,price,
      date:`11月${String(18+Math.floor(i/2)).padStart(2,'0')}日`
    }))
  };
}
export function validState(s) {
  return s?.version===1 && Number.isSafeInteger(s.coins) && s.coins>=0
    && Array.isArray(s.claimed) && s.claimed.every(id=>catalog.achievements.some(a=>a.id===id))
    && ['original','ceramic','pottery','jade','bronze','shapes','legacy'].includes(s.theme)
    && Array.isArray(s.records) && s.records.length<=200
    && new Set(s.records.map(r=>r.id)).size===s.records.length
    && s.records.every(r=>typeof r.id==='string' && typeof r.date==='string' &&
      items.find(i=>i.id===r.itemId)?.grades.includes(r.grade) &&
      typeof r.sold==='boolean' && Number.isSafeInteger(r.price) && r.price>=0);
}
let storageWorks = true;
function read() {
  try { const text=localStorage.getItem(key); if(text){const saved=JSON.parse(text); if(validState(saved))return saved;} }
  catch {storageWorks=false;}
  return seed();
}
export const state = read();
if(window.__COLLECTION_LEDGER_SNAPSHOT){
  const snapshot=window.__COLLECTION_LEDGER_SNAPSHOT;
  Object.assign(state,{coins:snapshot.coins,records:snapshot.records,claimed:snapshot.claimed});
}
export function persist() {
  try {localStorage.setItem(key,JSON.stringify(state)); return true;}
  catch {storageWorks=false;return false;}
}
export function canPersist(){return storageWorks;}
export const recordsFor = id=>state.records.filter(r=>r.itemId===id);
export function summary(id) {
  const records=recordsFor(id), best=Math.max(0,...records.map(r=>r.grade));
  return {records,best,total:records.length,sold:records.filter(r=>r.sold).length,
    held:records.filter(r=>!r.sold).length};
}
export const collected = ()=>items.filter(i=>summary(i.id).total>0);
export const totalRepairs = ()=>state.records.length;
export const maxGrade = ()=>Math.max(0,...state.records.map(r=>r.grade));

const coins=[100,80,120,400,1000,1800,150,600,2000];
const targets=[1,3,3,6,9,12,3,4,5,3,5,2,2,3];
const themes={ACH009:'legacy',ACH010:'shapes',SET001:'ceramic',SET002:'pottery',SET003:'jade',SET004:'bronze'};
export const achievements=catalog.achievements.map((a,index)=>({
  id:a.id,name:a.name,condition:a.condition,reward:a.reward,
  coins:coins[index]||0,target:targets[index],theme:themes[a.id]||null,
  group:a.id.startsWith('SET')||a.id==='ACH010'?'sets':index>=6?'quality':'discovery'
}));
export function progress(a) {
  if(['ACH001','ACH002'].includes(a.id))return Math.min(a.target,totalRepairs());
  if(['ACH003','ACH004','ACH005','ACH006'].includes(a.id))return Math.min(a.target,collected().length);
  if(['ACH007','ACH008','ACH009'].includes(a.id))return Math.min(a.target,maxGrade());
  const owned=collected();
  if(a.id==='ACH010')return [owned.some(i=>i.shape==='盘'),owned.some(i=>i.shape==='碗'),owned.some(i=>i.shape.includes('瓶'))].filter(Boolean).length;
  const cat={SET001:'CERAMIC',SET002:'PAINTED_POTTERY',SET003:'JADE',SET004:'BRONZE'}[a.id];
  return owned.filter(i=>i.category===cat).length;
}
export function status(a){return state.claimed.includes(a.id)?'claimed':progress(a)>=a.target?'ready':'locked';}
export function claim(ids) {
  const selected=achievements.filter(a=>ids.includes(a.id)&&status(a)==='ready');
  if(!selected.length)return {coins:0,themes:[],count:0};
  const amount=selected.reduce((n,a)=>n+a.coins,0);
  if(!Number.isSafeInteger(state.coins+amount))throw new RangeError('余额超出支持范围');
  state.coins+=amount;
  state.claimed.push(...selected.map(a=>a.id));
  persist();
  return {coins:amount,themes:selected.filter(a=>a.theme).map(a=>a.theme),count:selected.length};
}
export function addDemoRecord() {
  const missing=items.find(i=>!summary(i.id).total);
  // 首次补充固定传世玉龙，便于体验空架入藏和传世奖励。
  const item=!summary('J002').total?items.find(i=>i.id==='J002'):missing;
  if(!item)return null;
  const record={id:`DEMO-NEW-${item.id}`,itemId:item.id,grade:item.grades.at(-1),sold:false,price:0,date:'今日'};
  state.records.push(record);persist();return record;
}
export function reset(){Object.assign(state,seed());persist();}
