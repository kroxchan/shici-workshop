export const workPrompts=Object.freeze({collect:'拾起碎片',clean:'来回擦净',assemble:'拖近断口',
  fill:'沿缝涂胶',scrape:'刮平胶缝',polish:'擦出光泽',finished:''});
export function workGesture(step,{button=0,hit=false,multiple=false,modifier=false}={}){
  if(step==='collect')return hit?'pick':'none';
  if(step==='finished')return 'inspect';
  if(!['clean','assemble','fill','scrape','polish'].includes(step))return 'none';
  if(multiple||button===2||modifier)return 'orbit';
  if(step==='assemble')return button===1||!hit?'pan':'piece';
  return button===1||!hit?'orbit':'brush';
}
