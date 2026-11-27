import {conditionAppearance} from '../../repair-module/src/condition-appearance.mjs';

const conditionKeys=['condition_worn','condition_ordinary','condition_good','condition_fine','condition_excellent'];
export const specialTools=Object.freeze({clean:'watergun',fill:'gluepen',scrape:'scraper',polish:'polishcloth'});
export function revealSoundProfile(record){
  if(typeof record?.batchId!=='string'||!record.batchId||record.batchId.length>120||
    !Number.isInteger(record.grade)||record.grade<1||record.grade>5)return null;
  const gradeKey=`finish_g${record.grade}`,rank=conditionAppearance(record.condition).rank;
  const conditionKey=rank===null?null:conditionKeys[rank];
  const cues=record.reduced?[{name:gradeKey,at:0}]:
    [{name:'cabinet_open',at:.12},{name:gradeKey,at:.18},
      ...(conditionKey?[{name:conditionKey,at:.84}]:[])];
  return {batchId:record.batchId,gradeKey,conditionKey,cues};
}
