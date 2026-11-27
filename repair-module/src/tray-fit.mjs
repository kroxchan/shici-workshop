export function trayFit(bounds,columns){
  const width=4.77/columns-.16,depth=.86;
  const scale=Math.min(.48,width/Math.max(.01,bounds.max.x-bounds.min.x),depth/Math.max(.01,bounds.max.z-bounds.min.z));
  return {scale,x:(bounds.min.x+bounds.max.x)/2,y:bounds.min.y,z:(bounds.min.z+bounds.max.z)/2};
}
