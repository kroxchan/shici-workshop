import * as THREE from 'three';

// Preserve the canonical assembly plane where it is well conditioned. Near
// edge-on views, intersect a camera-facing plane to avoid unbounded positions.
export function assemblyDragPoint(worldRay, frame, through) {
  const inverse=frame.clone().invert();
  const localRay=worldRay.clone().applyMatrix4(inverse);
  const normal=new THREE.Vector3(0,1,0);
  if(Math.abs(localRay.direction.dot(normal))>=.25)
    return localRay.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal,through),new THREE.Vector3())||through.clone();
  const worldThrough=through.clone().applyMatrix4(frame);
  const point=worldRay.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(worldRay.direction,worldThrough),new THREE.Vector3());
  return point?point.applyMatrix4(inverse):through.clone();
}
