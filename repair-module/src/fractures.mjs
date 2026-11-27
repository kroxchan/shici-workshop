export const angles=[0,.89,2.03,3.12,4.28,5.22,Math.PI*2];
const tau=Math.PI*2;
const noise=(edge,node)=>{
  let n=Math.imul(edge+41,374761393)^Math.imul(node+17,668265263);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295*2-1;
};
export function boundaryAngle(edge,r){
  const i=edge%6,t=Math.max(0,r)/.10,k=Math.floor(t),f=t-k;
  const offset=(noise(i,k)*(1-f)+noise(i,k+1)*f)*.16*Math.min(1,r/.25);
  return angles[edge]+offset;
}
export function fracturePoint(edge,r){
  const a=boundaryAngle(edge,r);
  return {x:Math.sin(a)*r,z:Math.cos(a)*r};
}
export function pieceAt(x,z){
  const r=Math.hypot(x,z),a=(Math.atan2(x,z)+tau)%tau;
  for(let i=0;i<6;i++){
    const start=boundaryAngle(i,r),end=boundaryAngle(i+1,r);
    if((a-start+tau)%tau<end-start)return i;
  }
  return 5;
}
