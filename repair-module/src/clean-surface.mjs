import {cells} from './repair-model.mjs';
import {pieceAt} from './fractures.mjs';

function tree(indices,axis=0){
  if(!indices.length)return null;
  const key=axis?'z':'x';
  indices.sort((a,b)=>cells[a][key]-cells[b][key]);
  const mid=Math.floor(indices.length/2);
  return {index:indices[mid],axis,left:tree(indices.slice(0,mid),1-axis),right:tree(indices.slice(mid+1),1-axis)};
}
const trees=Array.from({length:6},(_,piece)=>tree(cells.flatMap((c,i)=>c.piece===piece?[i]:[])));
function nearestCell(root,x,z){
  let index=-1,distance=Infinity;
  function visit(node){
    if(!node)return;
    const c=cells[node.index],d=(c.x-x)**2+(c.z-z)**2;
    if(d<distance){distance=d;index=node.index;}
    const delta=node.axis?z-c.z:x-c.x,near=delta<0?node.left:node.right,far=delta<0?node.right:node.left;
    visit(near);if(delta*delta<distance)visit(far);
  }
  visit(root);return index;
}
// The UV projection reaches beyond the model grid. Every visible pixel,
// including the raised rim, belongs to an actual cleaning cell.
export function createCleanAtlas(size=512,shard){
  const owners=new Int32Array(size*size).fill(-1);
  const samples=new Int32Array(size*size*4).fill(-1),weights=new Float32Array(size*size*4);
  const grid=new Map(cells.map((c,i)=>[c.row*48+c.col,i]));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const wx=(x+.5-size/2)/size*3.3,wz=(size/2-y-.5)/size*3.3;
    if(Math.hypot(wx,wz)>1.64)continue;
    const piece=shard??pieceAt(wx,wz);
    const row=Math.floor((wz+1.58)/3.16*48),col=Math.floor((wx+1.58)/3.16*48);
    let nearest=-1,distance=Infinity;
    for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
      const rr=row+dy,cc=col+dx;
      if(rr<0||rr>=48||cc<0||cc>=48)continue;
      const i=grid.get(rr*48+cc),c=cells[i];
      if(!c||c.piece!==piece)continue;
      const d=(c.x-wx)**2+(c.z-wz)**2;
      if(d<distance){distance=d;nearest=i;}
    }
    if(nearest<0)nearest=nearestCell(trees[piece],wx,wz);
    owners[y*size+x]=nearest;
    const gx=(wx+1.58)/3.16*48-.5,gz=(wz+1.58)/3.16*48-.5;
    const cc=Math.floor(gx),rr=Math.floor(gz),tx=gx-cc,tz=gz-rr;
    for(let k=0;k<4;k++){
      const dx=k%2,dy=Math.floor(k/2),r=rr+dy,c=cc+dx;
      const i=r>=0&&r<48&&c>=0&&c<48?grid.get(r*48+c):undefined;
      const index=(y*size+x)*4+k;
      samples[index]=i!==undefined&&cells[i].piece===piece?i:nearest;
      weights[index]=(dx?tx:1-tx)*(dy?tz:1-tz);
    }
  }
  return {size,owners,samples,weights};
}

export function surfaceDepth(atlas,depth,pixel){
  let value=0;
  for(let k=0;k<4;k++){
    const index=atlas.samples[pixel*4+k];
    if(index>=0)value+=depth[index]*atlas.weights[pixel*4+k];
  }
  return value;
}
export function paintSoil(data,atlas,depth,piece){
  for(let p=0;p<atlas.owners.length;p++){
    const i=atlas.owners[p],offset=p*4;
    let amount=0;
    if(i>=0&&cells[i].piece===piece){
      amount=Math.max(0,1-surfaceDepth(atlas,depth,p));
    }
    const grain=((p*17)%23)/23;
    data[offset]=108+grain*24;
    data[offset+1]=94+grain*18;
    data[offset+2]=65+grain*15;
    data[offset+3]=Math.round(255*amount);
  }
  return data;
}
