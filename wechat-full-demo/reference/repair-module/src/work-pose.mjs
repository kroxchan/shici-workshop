import * as THREE from 'three';

// Tilt the whole physical object, never flatten individual vertices. The
// existing overhead camera and pointer plane remain in their reference space.
export function workPose(id){
  const angle=['C002','C006','T001','B001'].includes(id)?Math.PI/7:
    ['C003','C004','C005','C007','T002','B002','B003'].includes(id)?Math.PI*.36:0;
  return new THREE.Matrix4().makeTranslation(0,.3,0)
    .multiply(new THREE.Matrix4().makeRotationX(angle))
    .multiply(new THREE.Matrix4().makeTranslation(0,-.3,0));
}
export function interpolatePose(from,to,t){
  if(t>=1)return to.clone();
  const a=new THREE.Vector3(),b=new THREE.Vector3(),qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),sa=new THREE.Vector3(),sb=new THREE.Vector3();
  from.decompose(a,qa,sa);to.decompose(b,qb,sb);
  return new THREE.Matrix4().compose(a.lerp(b,t),qa.slerp(qb,t),sa.lerp(sb,t));
}
