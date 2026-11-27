import * as THREE from 'three';
import {workPose} from './work-pose.mjs';
import {jointAppearance} from './joint-appearance.mjs';

const gridSize=40,span=3.16,textureSize=256;
const canvas=size=>{const c=document.createElement('canvas');c.width=c.height=size;return c;};
const vertex=(p,i)=>new THREE.Vector3().fromBufferAttribute(p,i);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Keep the delivered meshes, sculpture, UVs and assembled coordinates. Only
// the temporary work orientation places each shard's broad face under the brush.
export function artifactPieces(artifact,{displayOnly=false}={}){
  artifact.root.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(artifact.root);
  // The approved inspection camera targets y=.3. Center tall vessels there,
  // rather than lifting them above the HUD by placing their whole height up.
  const yOffset=.3-bounds.getCenter(new THREE.Vector3()).y;
  const id=artifact.root.userData.catalogId;
  const pose=workPose(id),finishMatrix=pose.clone().invert();
  const base=pose.clone().multiply(new THREE.Matrix4().makeTranslation(0,yOffset,0));
  const homeMatrix=(['C002','C006','T001','B001'].includes(id)?new THREE.Matrix4():
    new THREE.Matrix4().makeTranslation(0,.08,0).multiply(new THREE.Matrix4().makeRotationX(Math.PI/2))
      .multiply(new THREE.Matrix4().makeTranslation(0,-.3,0))).multiply(finishMatrix);
  const cells=[],seams=[],polishCells=[],resources=[],surfaces=[];
  const pieces=artifact.pieces.map((source,i)=>{
    const group=new THREE.Group(),content=new THREE.Group();group.add(content);
    const caps=[],meshes=[],lines=[];
    source.group.traverse(mesh=>{
      if(!mesh.isMesh||mesh.name.includes('soil'))return;
      const geometry=mesh.geometry.clone().applyMatrix4(base.clone().multiply(mesh.matrixWorld));
      const materials=(Array.isArray(mesh.material)?mesh.material:[mesh.material]).map(m=>{
        const copy=m.clone();copy.side=THREE.DoubleSide;
        if(displayOnly&&copy.map){copy.map=copy.map.clone();copy.map.needsUpdate=true;resources.push(copy.map);}
        resources.push(copy);return copy;
      });
      const copy=new THREE.Mesh(geometry,Array.isArray(mesh.material)?materials:materials[0]);
      copy.userData.piece=i;copy.name=mesh.name;
      content.add(copy);resources.push(geometry);
      if(mesh.name.includes('repair')){copy.visible=false;lines.push(copy);}
      else if(source.caps.includes(mesh))caps.push(copy);
      else meshes.push(copy);
    });
    const box=new THREE.Box3();meshes.forEach(m=>box.expandByObject(m));
    const center=box.getCenter(new THREE.Vector3());
    const uprightCenter=center.clone().applyMatrix4(finishMatrix);
    let normal=new THREE.Vector3(uprightCenter.x,0,uprightCenter.z).normalize();
    const id=artifact.root.userData.catalogId;
    if(['C002','C006','T001','B001'].includes(id)||source.group.name.includes('lid')||source.group.name.includes('foot'))normal.set(0,1,0);
    if(id==='J002')normal.set(0,0,1);
    if(normal.lengthSq()<.5)normal.set(0,0,1);
    normal.transformDirection(pose);
    const rotation=new THREE.Matrix4().makeRotationFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(normal,new THREE.Vector3(0,1,0)));
    const wash=rotation.clone().multiply(new THREE.Matrix4().makeTranslation(-center.x,-center.y,-center.z));
    const flatBox=new THREE.Box3();meshes.forEach(m=>flatBox.union(m.geometry.boundingBox?.clone().applyMatrix4(wash)||new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position).applyMatrix4(wash)));
    const flatSize=flatBox.getSize(new THREE.Vector3()),scale=1.7/Math.max(flatSize.x,flatSize.z);
    wash.premultiply(new THREE.Matrix4().makeScale(scale,scale,scale));
    const flatCenter=flatBox.getCenter(new THREE.Vector3()).multiplyScalar(scale);
    wash.premultiply(new THREE.Matrix4().makeTranslation(-flatCenter.x,-flatBox.min.y*scale+.04,-flatCenter.z));
    const inverseWash=wash.clone().invert();
    const p={i,group,content,caps,meshes,lines,partKind:source.group.name.includes('foot')?'foot':'body',center:Math.atan2(center.x,center.z),centroid:center,wash,inverseWash,
      from:new THREE.Vector3(),fromRotation:new THREE.Euler(),cleanCells:[]};
    // Sample the actual visible washing surface, including holes and relief.
    content.matrixAutoUpdate=false;content.matrix.copy(wash);group.updateMatrixWorld(true);
    const ray=new THREE.Raycaster();
    for(let row=0;!displayOnly&&row<gridSize;row++)for(let col=0;col<gridSize;col++){
      const x=(col+.5)/gridSize*span-span/2,z=(row+.5)/gridSize*span-span/2;
      ray.set(new THREE.Vector3(x,8,z),new THREE.Vector3(0,-1,0));
      const hit=ray.intersectObjects(meshes,false)[0];
      if(hit){
        const index=cells.length,c={x,z,y:hit.point.y,piece:i,row,col,index};
        cells.push(c);p.cleanCells.push(c);
      }
    }
    if(!displayOnly&&!p.cleanCells.length)throw new Error(`${id} shard ${i+1} has no brush surface`);
    content.matrix.identity();group.updateMatrixWorld(true);
    return p;
  });
  if(displayOnly){
    const workBounds=new THREE.Box3();pieces.forEach(p=>workBounds.expandByObject(p.group));
    pieces.forEach(p=>{p.capNeighbours=p.caps.map(()=>[]);});
    return {pieces,cells,seams,polishCells,neighbours:pieces.map(()=>[]),surfaces,homeMatrix,finishMatrix,
      minY:bounds.min.y+yOffset,workMinY:workBounds.min.y,paint(){},
      dispose(){new Set(resources).forEach(r=>r.dispose());}};
  }
  // Infer physical neighbours from the delivered break faces. Additional
  // sculptures without two caps attach to the closest body component.
  const signatures=pieces.map(p=>p.caps.flatMap(m=>{
    const pos=m.geometry.attributes.position,points=[];
    for(let i=0;i<pos.count;i+=Math.max(1,Math.floor(pos.count/48)))points.push(vertex(pos,i));
    return points;
  }));
  const neighbours=pieces.map(()=>[]);
  pieces.forEach(p=>{p.capNeighbours=p.caps.map(mesh=>{
    const pos=mesh.geometry.attributes.position,points=[];
    for(let i=0;i<pos.count;i+=Math.max(1,Math.floor(pos.count/48)))points.push(vertex(pos,i));
    return pieces.filter(q=>q.i!==p.i&&points.filter(a=>signatures[q.i].some(b=>a.distanceTo(b)<.018)).length>=3).map(q=>q.i);
  });});
  const connect=(i,j)=>{if(!neighbours[i].includes(j))neighbours[i].push(j);if(!neighbours[j].includes(i))neighbours[j].push(i);};
  for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++){
    let matches=0;
    for(const a of signatures[i])if(signatures[j].some(b=>a.distanceTo(b)<.018))matches++;
    if(matches>=3)connect(i,j);
  }
  // Ensure disconnected lid/feet/ram components have their real nearest seat.
  const connected=new Set([0]);
  while(connected.size<pieces.length){
    let changed=false;
    for(const i of [...connected])for(const j of neighbours[i])if(!connected.has(j)){connected.add(j);changed=true;}
    if(changed)continue;
    let best=null;
    for(const i of connected)for(const p of pieces)if(!connected.has(p.i)){
      const d=pieces[i].centroid.distanceTo(p.centroid);
      if(!best||d<best.d)best={i,j:p.i,d};
    }
    connect(best.i,best.j);
  }
  const allMeshes=pieces.flatMap(p=>p.meshes),ray=new THREE.Raycaster();
  for(let row=0;row<gridSize;row++)for(let col=0;col<gridSize;col++){
    const x=(col+.5)/gridSize*span-span/2,z=(row+.5)/gridSize*span-span/2;
    ray.set(new THREE.Vector3(x,8,z),new THREE.Vector3(0,-1,0));
    const hit=ray.intersectObjects(allMeshes,false)[0];
    if(hit)polishCells.push({x,z,y:hit.point.y,piece:hit.object.userData.piece});
  }
  // Real projected joints; retain only their upper visible surface so the
  // fixed overhead tool can reach every required sample.
  const seen=new Set();
  for(const [i,points] of signatures.entries())for(const v of points){
    const key=`${Math.round(v.x/.055)},${Math.round(v.z/.055)}`;
    if(seen.has(key)||Math.hypot(v.x,v.z)>1.55)continue;
    ray.set(new THREE.Vector3(v.x,8,v.z),new THREE.Vector3(0,-1,0));
    const top=ray.intersectObjects(allMeshes,false)[0];
    if(top&&v.y>=top.point.y-.10){seen.add(key);seams.push({x:v.x,z:v.z,y:top.point.y,piece:i});}
  }
  if(!seams.length)for(const c of polishCells.filter((_,i)=>i%8===0))seams.push({...c});
  const jointGrid=new Map();
  seams.forEach((s,i)=>{
    const key=`${Math.floor(s.x/.06)},${Math.floor(s.z/.06)}`;
    if(!jointGrid.has(key))jointGrid.set(key,[]);
    jointGrid.get(key).push(i);
  });
  const jointCache=new Map();
  const polishGrid=new Map();
  const polishCache=new Map();
  polishCells.forEach((c,i)=>polishGrid.set(`${Math.floor((c.x+span/2)/span*gridSize)},${Math.floor((c.z+span/2)/span*gridSize)}`,i));
  function polishOwner(x,z){
    const col=Math.floor((x+span/2)/span*gridSize),row=Math.floor((z+span/2)/span*gridSize);
    const key=`${Math.round(x/.015)},${Math.round(z/.015)}`;
    if(polishCache.has(key))return polishCache.get(key);
    let best=-1,d=Infinity;
    for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
      const i=polishGrid.get(`${col+dx},${row+dz}`),c=polishCells[i];
      if(c){const q=distance(c,{x,z});if(q<d){d=q;best=i;}}
    }
    if(best<0)polishCells.forEach((c,i)=>{const q=distance(c,{x,z});if(q<d){d=q;best=i;}});
    polishCache.set(key,best);return best;
  }
  function nearestJoint(x,z){
    const qx=Math.floor(x/.01),qz=Math.floor(z/.01),key=`${qx},${qz}`;
    if(jointCache.has(key))return jointCache.get(key);
    const px=(qx+.5)*.01,pz=(qz+.5)*.01,gx=Math.floor(px/.06),gz=Math.floor(pz/.06);
    let near=-1,dist=.055;
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const i of jointGrid.get(`${gx+dx},${gz+dz}`)||[]){
      const d=Math.hypot(px-seams[i].x,pz-seams[i].z);if(d<dist){dist=d;near=i;}
    }
    jointCache.set(key,near);return near;
  }
  // Each mesh keeps its source UV. Soil uses UV-to-work-surface ownership,
  // so the back and cylindrical wall are never replaced with a plate image.
  for(const p of pieces)for(const mesh of [...p.meshes,...p.caps]){
    const geometry=mesh.geometry,uv=geometry.attributes.uv,pos=geometry.attributes.position;
    if(!uv)continue;
    const list=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    const index=geometry.index?.array||Array.from({length:pos.count},(_,i)=>i);
    for(let materialIndex=0;materialIndex<list.length;materialIndex++){
      const material=list[materialIndex],base=canvas(512),ctx=base.getContext('2d');
      ctx.fillStyle=`#${material.color.getHexString()}`;ctx.fillRect(0,0,512,512);
      if(material.map?.image){ctx.drawImage(material.map.image,0,0,512,512);material.color.set(0xffffff);}
      const output=canvas(512),texture=new THREE.CanvasTexture(output);texture.colorSpace=THREE.SRGBColorSpace;
      material.map=texture;resources.push(texture);
      const owners=new Int32Array(textureSize*textureSize).fill(-1);
      const polishOwners=new Int32Array(textureSize*textureSize).fill(-1);
      const joints=new Int32Array(textureSize*textureSize).fill(-1),jointDistance=new Float32Array(textureSize*textureSize);
      const lookup=new Map(p.cleanCells.map(c=>[c.row*gridSize+c.col,c.index]));
      const ownershipCache=new Map();
      const owner=(x,z)=>{
        const col=Math.floor((x+span/2)/span*gridSize),row=Math.floor((z+span/2)/span*gridSize);
        const key=`${row},${col}`;
        if(ownershipCache.has(key))return ownershipCache.get(key);
        let nearest=-1,d=Infinity;
        for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
          const k=lookup.get((row+dy)*gridSize+col+dx),c=cells[k];if(!c)continue;
          const dd=distance(c,{x,z});if(dd<d){d=dd;nearest=k;}
        }
        if(nearest<0)for(const c of p.cleanCells){const dd=distance(c,{x,z});if(dd<d){d=dd;nearest=c.index;}}
        ownershipCache.set(key,nearest);return nearest;
      };
      for(const g of geometry.groups.length?geometry.groups:[{start:0,count:index.length,materialIndex:0}]){
        if(g.materialIndex!==materialIndex)continue;
        for(let t=g.start;t<g.start+g.count;t+=3){
          const ids=[index[t],index[t+1],index[t+2]];
          const q=ids.map(i=>[uv.getX(i)*textureSize,(1-uv.getY(i))*textureSize]);
          const w=ids.map(i=>vertex(pos,i).applyMatrix4(p.wash));
          const assembled=ids.map(i=>vertex(pos,i));
          const [a,b,c]=q,det=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
          if(Math.abs(det)<1e-6)continue;
          const x0=Math.max(0,Math.floor(Math.min(...q.map(v=>v[0])))),x1=Math.min(textureSize-1,Math.ceil(Math.max(...q.map(v=>v[0]))));
          const y0=Math.max(0,Math.floor(Math.min(...q.map(v=>v[1])))),y1=Math.min(textureSize-1,Math.ceil(Math.max(...q.map(v=>v[1]))));
          for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
            const dx=x+.5-a[0],dy=y+.5-a[1],u=(dx*(c[1]-a[1])-dy*(c[0]-a[0]))/det,v=((b[0]-a[0])*dy-(b[1]-a[1])*dx)/det;
            if(u<0||v<0||u+v>1)continue;
            owners[y*textureSize+x]=owner(w[0].x+u*(w[1].x-w[0].x)+v*(w[2].x-w[0].x),w[0].z+u*(w[1].z-w[0].z)+v*(w[2].z-w[0].z));
            const ax=assembled[0].x+u*(assembled[1].x-assembled[0].x)+v*(assembled[2].x-assembled[0].x);
            const az=assembled[0].z+u*(assembled[1].z-assembled[0].z)+v*(assembled[2].z-assembled[0].z);
            polishOwners[y*textureSize+x]=polishOwner(ax,az);
            const near=nearestJoint(ax,az),pixel=y*textureSize+x;
            const dist=near<0?Infinity:Math.hypot(ax-seams[near].x,az-seams[near].z);
            joints[pixel]=dist<.055?near:-1;jointDistance[pixel]=dist;
          }
        }
      }
      const soil=canvas(textureSize),pixels=soil.getContext('2d').createImageData(textureSize,textureSize);
      const rough=canvas(textureSize),roughTexture=new THREE.CanvasTexture(rough);
      const glow=canvas(textureSize),glowTexture=new THREE.CanvasTexture(glow);glowTexture.colorSpace=THREE.SRGBColorSpace;
      const polishIndices=[...new Set(polishOwners)].filter(i=>i>=0);
      const polishPixels=new Map(polishIndices.map(i=>[i,[]]));
      for(let pixel=0;pixel<polishOwners.length;pixel++)polishPixels.get(polishOwners[pixel])?.push(pixel);
      const polishSnapshot=new Map();
      const roughPixels=rough.getContext('2d').createImageData(textureSize,textureSize);
      const glowPixels=glow.getContext('2d').createImageData(textureSize,textureSize);
      material.emissiveMap=glowTexture;material.emissive.set(0xfff2d5);material.emissiveIntensity=.09;
      material.roughnessMap=roughTexture;
      if('clearcoat'in material)material.clearcoatRoughnessMap=roughTexture;
      resources.push(roughTexture,glowTexture);
      surfaces.push({piece:p.i,mesh,materialIndex,base,canvas:output,texture,material,owners,polishOwners,polishIndices,polishPixels,polishSnapshot,roughPixels,glowPixels,rough,roughTexture,glow,glowTexture,joints,jointDistance,soil,pixels,lastDepth:-1,finish:{...material.userData.finish}});
    }
  }
  const workBounds=new THREE.Box3();pieces.forEach(p=>workBounds.expandByObject(p.group));
  return {pieces,cells,seams,polishCells,neighbours,surfaces,homeMatrix,finishMatrix,minY:bounds.min.y+yOffset,workMinY:workBounds.min.y,
    contactOwner(hit,step){
      const s=surfaces.find(s=>s.mesh===hit.object&&s.materialIndex===(hit.face?.materialIndex||0));
      const field=step==='polish'?'polishOwners':'owners';
      if(s&&hit.uv){
        const x=Math.max(0,Math.min(textureSize-1,Math.floor(hit.uv.x*textureSize)));
        const y=Math.max(0,Math.min(textureSize-1,Math.floor((1-hit.uv.y)*textureSize)));
        const owner=s[field][y*textureSize+x];if(owner>=0)return owner;
      }
      const p=pieces[hit.object.userData.piece],local=p.content.worldToLocal(hit.point.clone());
      const point=step==='clean'?local.applyMatrix4(p.wash):local;
      const source=step==='clean'?p.cleanCells:polishCells;
      let best=-1,distance=Infinity;
      for(let i=0;i<source.length;i++){
        const c=source[i],d=(c.x-point.x)**2+(c.z-point.z)**2+(c.y-point.y)**2;
        if(d<distance){best=step==='clean'?c.index:i;distance=d;}
      }
      return best;
    },
    paint(model){
      const jointStage=!!model&&['fill','scrape','polish'].includes(model.step);
      const jointRevision=jointStage?model.filled.filter(Boolean).length+model.scraped.filter(Boolean).length:0;
      for(const s of surfaces){
        const depth=pieces[s.piece].cleanCells.reduce((sum,c)=>sum+(model?.cleanDepth[c.index]||0),0);
        // Only repaint surfaces whose own UV samples changed. Global progress
        // previously uploaded every shard's textures for every brush movement.
        const shine=model?.step==='finished'?1:model?.step==='polish'?
          s.polishIndices.reduce((n,i)=>n+Number(!!model.polished[i]),0)/Math.max(1,s.polishIndices.length):0;
        if(s.lastDepth===depth&&s.lastShine===shine&&s.lastStep===model?.step&&s.lastJointRevision===jointRevision)continue;
        const incremental=model?.step==='polish'&&s.lastStep==='polish'&&s.lastDepth===depth&&s.lastJointRevision===jointRevision;
        s.lastDepth=depth;s.lastShine=shine;s.lastStep=model?.step;s.lastJointRevision=jointRevision;
        const ctx=s.canvas.getContext('2d');ctx.clearRect(0,0,512,512);ctx.drawImage(s.base,0,0);
        const {roughPixels,glowPixels}=s;
        const paintPixel=pixel=>{
          const polished=model?.step==='finished'||model?.step==='polish'&&model.polished[s.polishOwners[pixel]];
          const owner=s.owners[pixel],n=pixel*4;
          const dirty=model&&model.step!=='finished'?(owner<0?Math.max(0,1-depth/pieces[s.piece].cleanCells.length):1-model.cleanDepth[owner]):0;
          s.pixels.data[n]=119;s.pixels.data[n+1]=104;s.pixels.data[n+2]=76;s.pixels.data[n+3]=Math.round(dirty*235);
          const joint=s.joints[pixel];
          if(jointStage&&model.step!=='polish'&&joint>=0){
            const scraped=model.scraped[joint],filled=model.filled[joint];
            const appearance=jointAppearance({scraped,filled,distance:s.jointDistance[pixel],stage:model.step});
            const color=appearance.color;
            s.pixels.data[n]=color[0];s.pixels.data[n+1]=color[1];s.pixels.data[n+2]=color[2];
            s.pixels.data[n+3]=appearance.alpha;
          }
          if(model?.step==='polish'&&!polished){
            s.pixels.data[n]=160;s.pixels.data[n+1]=150;s.pixels.data[n+2]=130;s.pixels.data[n+3]=85;
          }
          const roughness=model?.step==='polish'?(polished?55:245):model?.step==='finished'?80:220;
          roughPixels.data[n]=roughPixels.data[n+1]=roughPixels.data[n+2]=roughness;roughPixels.data[n+3]=255;
          glowPixels.data[n]=glowPixels.data[n+1]=glowPixels.data[n+2]=polished?255:0;glowPixels.data[n+3]=255;
        };
        if(incremental){
          for(const i of s.polishIndices)if(s.polishSnapshot.get(i)!==!!model.polished[i]){
            for(const pixel of s.polishPixels.get(i))paintPixel(pixel);
          }
        }else for(let pixel=0;pixel<s.owners.length;pixel++)paintPixel(pixel);
        for(const i of s.polishIndices)s.polishSnapshot.set(i,!!model?.polished[i]);
        s.rough.getContext('2d').putImageData(roughPixels,0,0);s.roughTexture.needsUpdate=true;
        s.glow.getContext('2d').putImageData(glowPixels,0,0);s.glowTexture.needsUpdate=true;
        s.soil.getContext('2d').putImageData(s.pixels,0,0);ctx.drawImage(s.soil,0,0,512,512);s.texture.needsUpdate=true;
        s.material.roughness=model?.step==='polish'?.9:Math.max(.18,(s.finish.roughness||.35)+.15*(1-shine));
        if('clearcoat'in s.material){s.material.clearcoat=model?.step==='polish'?.85:s.finish.clearcoat||.45;s.material.clearcoatRoughness=model?.step==='polish'?.9:.12;}
      }
      for(const p of pieces)for(const line of p.lines){
        line.visible=!!model&&['fill','scrape','polish'].includes(model.step);
        // The baked UV layer carries the local filled/scraped trace. This
        // thin geometric line only marks the physical joint underneath it.
        line.material.opacity=.12;
      }
    },
    dispose(){new Set(resources).forEach(r=>r.dispose());}
  };
}
