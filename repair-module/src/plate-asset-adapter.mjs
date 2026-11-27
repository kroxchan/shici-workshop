import * as THREE from 'three';
import {angles,boundaryAngle} from './fractures.mjs';

const TAU=Math.PI*2;
const weights=Array.from({length:6},(_,i)=>1+.15*Math.sin(i*2.37+.3));
const total=weights.reduce((sum,v)=>sum+v,0);
const sourceAngles=[-.17];
for(const weight of weights)sourceAngles.push(sourceAngles.at(-1)+weight/total*TAU);

// Only the shard cut is adapted. The delivered vessel's profile remains the
// source; the Demo's geometry, input and seam masks share its existing cuts.
export function adaptPlateGeometry(source,piece,{scale=1,yOffset=0,boundary}={}){
  const geometry=source.clone(),p=geometry.attributes.position;
  const uv=geometry.attributes.uv,n=geometry.attributes.normal;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z)*scale;
    const raw=Math.atan2(x,z),mid=(sourceAngles[piece]+sourceAngles[piece+1])/2;
    const a=raw+Math.round((mid-raw)/TAU)*TAU;
    const t=Math.min(1,Math.max(0,(a-sourceAngles[piece])/(sourceAngles[piece+1]-sourceAngles[piece])));
    const angle=boundary===undefined
      ?THREE.MathUtils.lerp(boundaryAngle(piece,r),boundaryAngle(piece+1,r),t)
      :boundaryAngle(boundary,r);
    p.setXYZ(i,Math.sin(angle)*r,p.getY(i)*scale+yOffset,Math.cos(angle)*r);
    if(uv)uv.setXY(i,.5+p.getX(i)/3.3,.5+p.getZ(i)/3.3);
    if(n){
      const delta=angle-a,nx=n.getX(i),nz=n.getZ(i);
      n.setXYZ(i,nx*Math.cos(delta)+nz*Math.sin(delta),n.getY(i),nz*Math.cos(delta)-nx*Math.sin(delta));
    }
  }
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return geometry;
}

export function platePieces(artifact,materials){
  if(artifact.root.userData.catalogId!=='C001'||artifact.pieces.length!==6)
    throw new RangeError('This adapter preserves the confirmed six-shard C001 Demo.');
  let radius=0,minY=Infinity;
  for(const piece of artifact.pieces){
    const p=piece.group.children.find(c=>c.name==='thick_wall').geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      radius=Math.max(radius,Math.hypot(p.getX(i),p.getZ(i)));
      minY=Math.min(minY,p.getY(i));
    }
  }
  const scale=1.58/radius,yOffset=-.018-minY*scale;
  return artifact.pieces.map((piece,i)=>{
    const source=piece.group.children.find(c=>c.name==='thick_wall').geometry;
    const geometry=adaptPlateGeometry(source,i,{scale,yOffset});
    const indices=geometry.index.array,n=geometry.attributes.normal,buckets=[[],[],[]];
    for(let j=0;j<indices.length;j+=3){
      const ny=(n.getY(indices[j])+n.getY(indices[j+1])+n.getY(indices[j+2]))/3;
      buckets[ny>.3?0:ny<-.3?1:2].push(indices[j],indices[j+1],indices[j+2]);
    }
    geometry.clearGroups();geometry.setIndex(buckets.flat());
    let offset=0;buckets.forEach((bucket,m)=>{geometry.addGroup(offset,bucket.length,m);offset+=bucket.length;});
    const group=new THREE.Group(),surface=new THREE.Mesh(geometry,materials);
    surface.userData.piece=i;group.add(surface);
    const caps=piece.caps.map((cap,edge)=>new THREE.Mesh(
      adaptPlateGeometry(cap.geometry,i,{scale,yOffset,boundary:i+edge}),materials[3]));
    caps.forEach(cap=>group.add(cap));
    return {group,caps,assetGeometry:source.clone(),center:(angles[i]+angles[i+1])/2,i,
      from:new THREE.Vector3(),fromRotation:new THREE.Euler()};
  });
}

// Bake the shipped UVs into the Demo's existing planar washing atlas.
// In particular, the vessel's cylindrical exterior must not be pasted flat
// across its underside. Each triangle keeps its actual source material/UV.
export function bakePlateMaps(piece,frontImage,backImage,size=512){
  const back=document.createElement('canvas');back.width=back.height=size;
  const ctx=back.getContext('2d'),pixels=ctx.createImageData(size,size);
  for(let i=0;i<pixels.data.length;i+=4)pixels.data.set([242,232,212,255],i);
  const imageCanvas=document.createElement('canvas');imageCanvas.width=backImage.width;imageCanvas.height=backImage.height;
  const imageContext=imageCanvas.getContext('2d');imageContext.drawImage(backImage,0,0);
  const sourcePixels=imageContext.getImageData(0,0,backImage.width,backImage.height).data;
  const source=piece.assetGeometry,target=piece.group.children[0].geometry;
  const indices=source.index.array,uv=source.attributes.uv,projected=target.attributes.uv,n=target.attributes.normal;
  for(const group of source.groups){
    if(group.materialIndex!==0)continue;
    for(let j=group.start;j<group.start+group.count;j+=3){
      const ids=[indices[j],indices[j+1],indices[j+2]],ny=ids.reduce((sum,i)=>sum+n.getY(i),0)/3;
      if(ny>=-.3)continue;
      const s=ids.map(i=>[uv.getX(i),(1-uv.getY(i))]);
      const d=ids.map(i=>[projected.getX(i)*size,(1-projected.getY(i))*size]);
      const [a,b,c]=s,[p,q,r]=d;
      const det=(q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1]);
      if(Math.abs(det)<1e-7)continue;
      const x0=Math.max(0,Math.floor(Math.min(p[0],q[0],r[0]))),x1=Math.min(size-1,Math.ceil(Math.max(p[0],q[0],r[0])));
      const y0=Math.max(0,Math.floor(Math.min(p[1],q[1],r[1]))),y1=Math.min(size-1,Math.ceil(Math.max(p[1],q[1],r[1])));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const dx=x+.5-p[0],dy=y+.5-p[1];
        const u=(dx*(r[1]-p[1])-dy*(r[0]-p[0]))/det;
        const v=((q[0]-p[0])*dy-(q[1]-p[1])*dx)/det;
        if(u<-.000001||v<-.000001||u+v>1.000001)continue;
        const sx=Math.min(backImage.width-1,Math.max(0,Math.floor((a[0]+u*(b[0]-a[0])+v*(c[0]-a[0]))*backImage.width)));
        const sy=Math.min(backImage.height-1,Math.max(0,Math.floor((a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]))*backImage.height)));
        const src=(sy*backImage.width+sx)*4,dst=(y*size+x)*4;
        pixels.data.set(sourcePixels.subarray(src,src+4),dst);
      }
    }
  }
  ctx.putImageData(pixels,0,0);
  // The delivered interior already uses a complete radial plate map. Keeping
  // that one common image also avoids filtering seams between washed shards.
  return {front:frontImage,back};
}
