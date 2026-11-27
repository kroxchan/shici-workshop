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
  {name:'普品',motif:'paper-corners',material:'warm-paper',color:'#b58b57',accent:'#f8efd6',
    sealInk:'#61432b',sealBase:'#ead4ac',sealLight:'#fff3d6',rings:0,beams:0,particles:4,
    doorStyle:'hinge',doorDuration:560,doorLeftAt:120,doorRightAt:120,captionAt:700,duration:3000},
  {name:'佳品',motif:'jade-cloud',material:'carved-jade',color:'#568f73',accent:'#e1efcf',
    sealInk:'#234f3a',sealBase:'#c4ddc7',sealLight:'#f0f7dc',rings:1,beams:0,particles:8,
    doorStyle:'stagger',doorDuration:820,doorLeftAt:120,doorRightAt:300,captionAt:1120,duration:3300},
  {name:'珍品',motif:'enamel-petals',material:'blue-enamel',color:'#426f9d',accent:'#dfc58c',
    sealInk:'#f8f1d9',sealBase:'#294e79',sealLight:'#779fbf',rings:1,beams:2,particles:12,
    doorStyle:'slide',doorDuration:760,doorLeftAt:160,doorRightAt:160,captionAt:1000,duration:3650},
  {name:'名品',motif:'bronze-meander',material:'gilt-bronze',color:'#9f7a36',accent:'#f1dbab',
    sealInk:'#fff1c5',sealBase:'#514c31',sealLight:'#d3b56d',rings:2,beams:3,particles:16,
    doorStyle:'fold',doorDuration:1080,doorLeftAt:120,doorRightAt:260,captionAt:1380,duration:4050},
  {name:'传世品',motif:'legacy-clouds',material:'gold-inlaid-wood',color:'#ad744b',accent:'#fff4d9',
    sealInk:'#ffedb8',sealBase:'#462c24',sealLight:'#c79e57',rings:2,beams:5,particles:24,
    doorStyle:'ceremonial',doorDuration:1480,doorLeftAt:120,doorRightAt:120,captionAt:1650,duration:4500}
];
const conditionEffects=[
  {effectName:'暖纸微晕',sweeps:0,arcs:0,sparkles:0,shine:.06},
  {effectName:'轻柔扫光',sweeps:1,arcs:0,sparkles:0,shine:.12},
  {effectName:'温润清辉',sweeps:1,arcs:1,sparkles:0,shine:.2},
  {effectName:'细润星光',sweeps:2,arcs:1,sparkles:3,shine:.3},
  {effectName:'莹润星辉',sweeps:3,arcs:2,sparkles:7,shine:.42}
];
const backlights=[
  {lightStyle:'warm-lamp',lightColor:'#efca86',lightAccent:'#fff6df',lightPower:.24,lightSheets:1,lightRays:0,lightSpread:.58},
  {lightStyle:'jade-curtains',lightColor:'#79bba3',lightAccent:'#f3ffdf',lightPower:.38,lightSheets:2,lightRays:2,lightSpread:.72},
  {lightStyle:'silver-canopy',lightColor:'#74a6cc',lightAccent:'#f4fcff',lightPower:.54,lightSheets:3,lightRays:4,lightSpread:.84},
  {lightStyle:'gilded-fan',lightColor:'#d4a345',lightAccent:'#fff0bf',lightPower:.7,lightSheets:4,lightRays:6,lightSpread:.94},
  {lightStyle:'imperial-radiance',lightColor:'#e5ba59',lightAccent:'#ffffef',lightPower:.9,lightSheets:5,lightRays:9,lightSpread:1.06}
];
export function revealProfile(grade,condition=null){
  if(!Number.isInteger(grade)||grade<1||grade>5)throw new RangeError('无效的文物等级');
  const appearance=conditionAppearance(condition);
  const effect=appearance.rank===null?{effectName:'默认柔光',sweeps:0,arcs:0,sparkles:0,shine:.1}:conditionEffects[appearance.rank];
  return {...styles[grade-1],...effect,...backlights[grade-1],rings:0,rank:grade,conditionRank:appearance.rank,condition:appearance.condition,conditionLabel:appearance.label,
    intensity:1};
}
