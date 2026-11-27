export const ECONOMY_VERSION=2;
export const VALUES=Object.freeze([30,100,330,1100,3600]);
export const LEGACY_VALUES=Object.freeze([40,140,480,1600,5200]);
export const CONDITION_MULTIPLIERS=Object.freeze([1,1.10,1.22,1.38,1.60]);
export const MARKETS=Object.freeze([
  {id:'M1',entry:5,price:55,odds:[60,35,5,0,0]},
  {id:'M2',entry:15,price:175,odds:[20,40,35,5,0]},
  {id:'M3',entry:40,price:570,odds:[5,20,35,35,5]},
  {id:'M4',entry:100,price:830,odds:[0,8,32,48,12]}
].map(m=>Object.freeze({...m,odds:Object.freeze(m.odds)})));
export const LEGACY_MARKETS=Object.freeze([
  {id:'M1',entry:5,price:55},{id:'M2',entry:15,price:150},
  {id:'M3',entry:40,price:500},{id:'M4',entry:100,price:1200}
]);
export const MINIMUM_BUDGET=Math.min(...MARKETS.map(m=>m.entry+m.price));
export function drawUnit(random=Math.random){
  const value=random();
  if(!Number.isFinite(value)||value<0||value>=1)throw new RangeError('无效随机值');
  return value;
}
export function drawGrade(odds,random=Math.random){
  if(!Array.isArray(odds)||odds.length!==5||odds.some(w=>!Number.isFinite(w)||w<0)||
    odds.reduce((a,b)=>a+b,0)!==100)throw new RangeError('无效品级概率');
  let r=drawUnit(random)*100;
  return odds.findIndex(w=>(r-=w)<0)+1;
}
