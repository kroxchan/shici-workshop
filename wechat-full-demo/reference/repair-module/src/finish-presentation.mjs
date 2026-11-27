import {conditionAppearance} from './condition-appearance.mjs';
export const finishStages=Object.freeze(['clean','fill','scrape','polish']);
export const specialTools=Object.freeze({clean:'watergun',fill:'gluepen',scrape:'scraper',polish:'polishcloth'});
export const freshCoverage=()=>Object.fromEntries(finishStages.map(step=>[step,0]));
export function validCoverage(value){
  return !!value&&finishStages.every(step=>Number.isFinite(value[step])&&value[step]>=0&&value[step]<=1);
}
export function creditCoverage(coverage,step,amount){
  if(!validCoverage(coverage)||!finishStages.includes(step)||!Number.isFinite(amount)||amount<0||amount>1)
    throw new RangeError('无效的工具处理记录');
  coverage[step]=Math.min(1,coverage[step]+amount);
}
export function finishCondition(coverage){
  return validCoverage(coverage)?Math.round(78+finishStages.reduce((sum,step)=>sum+coverage[step]*4,0)):null;
}
const styles=[
  {name:'暖纸微光',color:'#d7bc84',accent:'#f8efd6',rings:0,beams:0,particles:4},
  {name:'玉润清辉',color:'#a2c5b2',accent:'#e1efcf',rings:1,beams:0,particles:8},
  {name:'青金流光',color:'#87abbf',accent:'#dfc58c',rings:1,beams:2,particles:12},
  {name:'名器金辉',color:'#d0ae70',accent:'#f1dbab',rings:2,beams:3,particles:16},
  {name:'传世云光',color:'#e2cb96',accent:'#fff4d9',rings:2,beams:5,particles:24}
];
const conditionEffects=[
  {effectName:'暖纸微晕',sweeps:0,arcs:0,sparkles:0,shine:.06},
  {effectName:'轻柔扫光',sweeps:1,arcs:0,sparkles:0,shine:.12},
  {effectName:'温润清辉',sweeps:1,arcs:1,sparkles:0,shine:.2},
  {effectName:'细润星光',sweeps:2,arcs:1,sparkles:3,shine:.3},
  {effectName:'莹润星辉',sweeps:3,arcs:2,sparkles:7,shine:.42}
];
export function revealProfile(grade,condition=null){
  if(!Number.isInteger(grade)||grade<1||grade>5)throw new RangeError('无效的文物等级');
  const appearance=conditionAppearance(condition),refinement=appearance.refinement??.5;
  const effect=appearance.rank===null?{effectName:'默认柔光',sweeps:0,arcs:0,sparkles:0,shine:.1}:conditionEffects[appearance.rank];
  return {...styles[grade-1],...effect,rank:grade,conditionRank:appearance.rank,condition:appearance.condition,conditionLabel:appearance.label,
    intensity:.5+refinement*.5,particles:styles[grade-1].particles+Math.round(refinement*4),duration:2600};
}
