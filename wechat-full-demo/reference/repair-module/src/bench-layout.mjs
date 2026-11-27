// Fixed 390 × 844 worktable coordinates, below the instructions.
export function fitBench(bounds,pan={x:0,z:0}) {
  const unit=390/5.4,centerZ=(454-450)/unit;
  const width=Math.max(.001,bounds.max.x-bounds.min.x),depth=Math.max(.001,bounds.max.z-bounds.min.z);
  const scale=Math.min(1,286/unit/width,348/unit/depth);
  const marginX=(286/unit-width*scale)/2,marginZ=(348/unit-depth*scale)/2;
  const x=Math.max(-marginX,Math.min(marginX,Number.isFinite(pan.x)?pan.x:0));
  const z=Math.max(-marginZ,Math.min(marginZ,Number.isFinite(pan.z)?pan.z:0));
  return {scale,x:-(bounds.min.x+bounds.max.x)*scale/2+x,
    z:centerZ-(bounds.min.z+bounds.max.z)*scale/2+z,pan:{x,z}};
}
