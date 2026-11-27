import * as THREE from 'three';
import {createArtifact,disposeArtifact} from '../../art-library/src/models.mjs';

export const FACE_NORMALS=[
  new THREE.Vector3(0,1,0),new THREE.Vector3(0,-1,0),
  new THREE.Vector3(1,0,0),new THREE.Vector3(-1,0,0),
  new THREE.Vector3(0,0,1),new THREE.Vector3(0,0,-1)
];
export const FACE_NAMES=['正面','背面','右侧','左侧','外沿','内沿'];
export function faceOf(n){
  let best=0,dot=-Infinity;
  FACE_NORMALS.forEach((v,i)=>{const d=v.dot(n);if(d>dot){dot=d;best=i;}});
  return best;
}
const key=(p,cell=.018)=>`${Math.round(p.x/cell)},${Math.round(p.y/cell)},${Math.round(p.z/cell)}`;

/**
 * All samples and joins come from the delivered sculptural meshes at home.
 * A sample is shared by nearby vertices on the same oriented surface only.
 * Opposite walls never share soil, even when their positions are very close.
 */
export function createRepairGeometry(id,grade,seed,options={}){
  const artifact=createArtifact(id,grade,{seed,textureSize:384,...options});
  artifact.root.updateMatrixWorld(true);
  const soil=artifact.materials[7],seam=artifact.materials[6];
  const pieces=artifact.pieces.map((p,index)=>{
    const samples=[],surfaces=[],bins=new Map(),positionBins=new Map();
    p.group.traverse(mesh=>{
      if(!mesh.isMesh||mesh.material===soil||mesh.material===seam)return;
      const homeMatrix=mesh.matrixWorld.clone(),normalMatrix=new THREE.Matrix3().getNormalMatrix(homeMatrix);
      const position=mesh.geometry.getAttribute('position'),normal=mesh.geometry.getAttribute('normal');
      if(!position||!normal)return;
      const indices=new Uint32Array(position.count);
      for(let v=0;v<position.count;v++){
        const pos=new THREE.Vector3().fromBufferAttribute(position,v).applyMatrix4(homeMatrix);
        const n=new THREE.Vector3().fromBufferAttribute(normal,v).applyMatrix3(normalMatrix).normalize();
        const face=faceOf(n),bin=`${key(pos)}:${face}`;
        let sample=bins.get(bin);
        if(sample===undefined){
          sample=samples.length;bins.set(bin,sample);
          samples.push({position:pos,normal:n,face});
        }
        indices[v]=sample;
        const exact=key(pos,.0003);
        if(!positionBins.has(exact))positionBins.set(exact,pos);
      }
      surfaces.push({mesh,indices,homeMatrix});
    });
    return {index,group:p.group,home:p.home.clone(),caps:p.caps,samples,surfaces,positionBins};
  });
  const joints=[];
  for(let a=0;a<pieces.length;a++)for(let b=a+1;b<pieces.length;b++){
    const shared=[];
    for(const [k,p] of pieces[a].positionBins)if(pieces[b].positionBins.has(k))shared.push(p.clone());
    if(shared.length>=3)joints.push({a,b,points:thin(shared,.07),source:'matching-boundary'});
  }
  // Detached feet and ram sculptures overlap their sockets rather than use
  // angular cut caps. Derive these sockets by closest points on actual triangles.
  const reached=()=>{const set=new Set([0]);for(let pass=0;pass<pieces.length;pass++)joints.forEach(j=>{
    if(set.has(j.a))set.add(j.b);if(set.has(j.b))set.add(j.a);
  });return set;};
  for(let pass=0;pass<pieces.length&&reached().size<pieces.length;pass++){
    const connected=reached();let candidate=null;
    for(const a of connected)for(let b=0;b<pieces.length;b++){
      if(connected.has(b))continue;
      const contact=closestContact(pieces[a],pieces[b]);
      if(contact&&(!candidate||contact.distance<candidate.distance))candidate={a,b,...contact};
    }
    if(!candidate||candidate.distance>.18)throw new Error(`${id}: 无法从真实几何推导部件接触 (${candidate?.distance})`);
    joints.push({...candidate,source:'geometry-socket'});
  }
  for(const p of pieces)delete p.positionBins;
  const fields=joints.flatMap((j,join)=>j.points.map(position=>({position,join})));
  return {id,grade,seed,artifact,pieces,joints,fields,
    dispose(){disposeArtifact(artifact);}};
}
function thin(points,radius){
  const kept=[];for(const p of points)if(!kept.some(q=>q.distanceTo(p)<radius))kept.push(p);
  return kept;
}
function closestContact(a,b){
  // Restrict candidates to vertices of the detached component, then query the
  // receiving mesh. This accounts for surfaces whose tessellation is different.
  let best=Infinity,points=[];
  const triangle=new THREE.Triangle(),target=new THREE.Vector3();
  const vertices=thin(b.samples.map(s=>s.position),.12);
  for(const surface of a.surfaces){
    const g=surface.mesh.geometry,attr=g.attributes.position,index=g.index;
    const count=index?index.count:attr.count;
    const bounds=new THREE.Box3().setFromBufferAttribute(attr).applyMatrix4(surface.homeMatrix).expandByScalar(.18);
    const candidates=vertices.filter(v=>bounds.containsPoint(v));
    if(!candidates.length)continue;
    for(let t=0;t<count;t+=3){
      triangle.a.fromBufferAttribute(attr,index?index.getX(t):t).applyMatrix4(surface.homeMatrix);
      triangle.b.fromBufferAttribute(attr,index?index.getX(t+1):t+1).applyMatrix4(surface.homeMatrix);
      triangle.c.fromBufferAttribute(attr,index?index.getX(t+2):t+2).applyMatrix4(surface.homeMatrix);
      for(const v of candidates){
        triangle.closestPointToPoint(v,target);
        const d=target.distanceTo(v);
        if(d<best){best=d;}
        if(d<.06)points.push(target.clone().lerp(v,.5));
      }
    }
  }
  if(!Number.isFinite(best))return null;
  points=thin(points,.06);
  if(!points.length)return null;
  return {distance:best,points:points.slice(0,100)};
}
