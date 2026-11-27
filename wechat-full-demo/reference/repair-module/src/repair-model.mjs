import {angles,pieceAt,fracturePoint} from './fractures.mjs';
import {domain} from './repair-domain.mjs';
import {freshCoverage,validCoverage,creditCoverage,finishCondition,specialTools} from './finish-presentation.mjs';
export {angles};
export const steps=['collect','clean','assemble','fill','scrape','polish','finished'];
export const cells=[];
for(let row=0;row<48;row++)for(let col=0;col<48;col++){
  const x=(col+.5)/48*3.16-1.58,z=(row+.5)/48*3.16-1.58;
  if(Math.hypot(x,z)>1.55)continue;
  const piece=pieceAt(x,z);
  cells.push({x,z,piece,row,col});
}
export const seams=angles.slice(0,6).flatMap((a,piece)=>Array.from({length:32},(_,j)=>{
  const r=.08+j/31*1.45;return {...fracturePoint(piece,r),piece,r};
}));
const bits=n=>Array(n).fill(false);
const validBits=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(v=>typeof v==='boolean');
const plateCells=cells,plateSeams=seams;
export class RepairModel{
  constructor(saved){
    this.itemId=domain.itemId;this.grade=domain.grade;this.customDomain=!!domain.cells;
    this.count=domain.count;this.cells=domain.cells||plateCells;this.seams=domain.seams||plateSeams;
    this.polishCells=domain.polishCells||this.cells;
    this.washIndices=Array.from({length:this.count},()=>[]);
    this.cells.forEach((c,i)=>this.washIndices[c.piece].push(i));
    this.neighbours=domain.neighbours||Array.from({length:this.count},(_,i)=>[(i+this.count-1)%this.count,(i+1)%this.count]);
    const cells=this.cells,seams=this.seams,count=this.count;
    this.step='collect';this.active=0;this.collected=bits(count);this.joined=bits(count);
    this.clean=bits(cells.length);this.filled=bits(seams.length);this.scraped=bits(seams.length);this.polished=bits(cells.length);
    this.polished=bits(this.polishCells.length);
    this.cleanDepth=Array(cells.length).fill(0);
    this.placements=Array(count).fill(null);
    this.groups=Array.from({length:count},(_,i)=>i);
    this.revision=0;
    this.toolCoverage=freshCoverage();
    this.cleanSpecial=Array(count).fill(0);
    if([1,2,3,4].includes(saved?.version)&&(!saved.itemId||saved.itemId===domain.itemId)&&(!saved.grade||saved.grade===domain.grade)&&steps.includes(saved.step)&&Number.isInteger(saved.active)&&saved.active>=0&&saved.active<count&&
      (saved.version!==4||(Array.isArray(saved.groups)&&saved.groups.length===count&&saved.groups.every(v=>Number.isInteger(v)&&v>=0&&v<count)))&&
      (saved.version<3||(Array.isArray(saved.placements)&&saved.placements.length===count&&saved.placements.every(p=>p===null||
        (Number.isFinite(p?.x)&&Number.isFinite(p?.z)&&Math.abs(p.x)<10&&Math.abs(p.z)<10&&
          (p.y===undefined||Number.isFinite(p.y)&&Math.abs(p.y)<10)))))&&
      (saved.version===1||(Array.isArray(saved.cleanDepth)&&saved.cleanDepth.length===cells.length&&
        saved.cleanDepth.every((d,i)=>Number.isFinite(d)&&d>=0&&d<=1&&saved.clean?.[i]===(d===1))))&&
      ['collected','joined','clean','filled','scraped','polished'].every(k=>validBits(saved[k],this[k].length))){
      const rank=steps.indexOf(saved.step);
      const all=a=>a.every(Boolean);
      if((rank<1||all(saved.collected))&&(rank<2||all(saved.clean))&&(rank<3||all(saved.joined))&&
        (rank<4||all(saved.filled))&&(rank<5||all(saved.scraped))&&(rank<6||all(saved.polished))){
        for(const k of ['step','active','collected','joined','clean','filled','scraped','polished'])this[k]=structuredClone(saved[k]);
        this.toolCoverage=saved.presentation?.version===1&&validCoverage(saved.presentation.coverage)?
          structuredClone(saved.presentation.coverage):saved.step==='finished'?null:freshCoverage();
        if(Array.isArray(saved.presentation?.cleanSpecial)&&saved.presentation.cleanSpecial.length===count&&
          saved.presentation.cleanSpecial.every(n=>Number.isFinite(n)&&n>=0&&n<=cells.length))
          this.cleanSpecial=[...saved.presentation.cleanSpecial];
        this.cleanDepth=saved.version>=2?[...saved.cleanDepth]:this.clean.map(v=>v?1:0);
        if(saved.version>=3)this.placements=structuredClone(saved.placements);
        else this.placements=this.joined.map(v=>v?{x:0,z:-.65}:null);
        if(saved.version===4)this.groups=[...saved.groups];
        else{
          const anchor=this.joined.findIndex(Boolean);
          if(anchor>=0)this.joined.forEach((v,i)=>{if(v)this.groups[i]=anchor;});
        }
        if(saved.version<3&&this.step==='clean'){
          // Existing grid coordinates remain stable. Completed shards stay clean
          // when their jagged boundary differs from the old straight cut.
          cells.forEach((c,i)=>{if(c.piece<this.active){this.clean[i]=true;this.cleanDepth[i]=1;}});
        }
      }
    }
  }
  collect(i){
    if(this.step!=='collect'||!Number.isInteger(i)||i<0||i>=this.count||this.collected[i])return false;
    this.collected[i]=true;this.revision++;
    if(this.collected.every(Boolean))this.step='clean';
    return true;
  }
  snap(i,distance,angle){
    if(this.step!=='assemble'||!Number.isInteger(i)||i<0||i>=this.count||this.joined[i]||
      !Number.isFinite(distance)||!Number.isFinite(angle)||distance<0||distance>24||Math.abs(angle)>12)return false;
    this.joined[i]=true;this.revision++;
    if(this.joined.every(Boolean))this.step='fill';
    return true;
  }
  place(i,x,z,tolerance=.33,y=.08){
    if(this.step!=='assemble'||!Number.isInteger(i)||i<0||i>=this.count||
      !Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>=10||Math.abs(z)>=10||
      !Number.isFinite(y)||Math.abs(y)>=10||!Number.isFinite(tolerance)||tolerance<=0||tolerance>.6)return false;
    this.moveCluster(x,z,i,y);
    let attached=false;
    // Match any exposed neighbouring edge against any other placed group.
    // Continue merging if this movement aligns with more than one group.
    for(let pass=0;pass<this.count;pass++){
      let match=-1;
      for(const member of this.members(i)){
        for(const neighbour of this.neighbours[member]){
          const target=this.placements[neighbour],current=this.placements[i];
          if(this.groups[neighbour]!==this.groups[i]&&target&&
            Math.hypot(current.x-target.x,current.z-target.z,(current.y??.08)-(target.y??.08))<=tolerance){match=neighbour;break;}
        }
        if(match>=0)break;
      }
      if(match<0)break;
      const members=this.members(i),target=this.placements[match],group=this.groups[match];
      members.forEach(member=>{this.groups[member]=group;this.placements[member]={...target};});
      attached=true;
    }
    this.joined=this.groups.map((_,member)=>this.members(member).length>1);
    if(this.members(i).length===this.count)this.step='fill';
    return attached;
  }
  members(i){return this.groups.flatMap((group,member)=>group===this.groups[i]?[member]:[]);}
  moveCluster(x,z,i=0,y=.08){
    if(this.step!=='assemble'||!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>=10||Math.abs(z)>=10||
      !Number.isFinite(y)||Math.abs(y)>=10)return false;
    if(!Number.isInteger(i)||i<0||i>=this.count)return false;
    this.members(i).forEach(member=>{this.placements[member]=y===.08?{x,z}:{x,z,y};});this.revision++;return true;
  }
  stroke(x,z,radius=.23,strength=1,jointTolerance=.105,toolId=null){
    const cells=this.cells,seams=this.seams;
    if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(radius)||radius<=0||radius>.6)return false;
    if(!Number.isFinite(strength)||strength<=0||strength>1||!Number.isFinite(jointTolerance)||jointTolerance<.105||jointTolerance>.121)return false;
    if(!['clean','fill','scrape','polish'].includes(this.step))return false;
    if(Math.hypot(x,z)>1.6)return false;
    const seam=this.step==='fill'||this.step==='scrape';
    // The brush centre must be over a real joint, not merely near the plate.
    if(seam&&!seams.some(c=>Math.hypot(c.x-x,c.z-z)<jointTolerance))return false;
    if(this.step==='clean'){
      if(!this.customDomain&&pieceAt(x,z)!==this.active)return false;
    }
    const field={clean:'clean',fill:'filled',scrape:'scraped',polish:'polished'}[this.step];
    const source=seam?seams:this.step==='polish'?this.polishCells:cells,mask=this[field];let changed=false,processed=0;
    source.forEach((c,i)=>{
      if(this.step==='clean'&&c.piece!==this.active)return;
      if(!mask[i]&&Math.hypot(c.x-x,c.z-z)<=radius){
        if(this.step==='clean'){
          const before=this.cleanDepth[i];
          const distance=Math.hypot(c.x-x,c.z-z)/radius;
          this.cleanDepth[i]=Math.min(1,this.cleanDepth[i]+strength*(strength===1?1:.7+.3*(1-distance*distance)));
          mask[i]=this.cleanDepth[i]===1;
          processed+=this.cleanDepth[i]-before;
        }else{mask[i]=true;processed++;}
        changed=true;
      }
    });
    if(!changed)return false;
    this.creditTool(this.step,toolId,processed/source.length);
    if(this.step==='clean')return this.finishWash();
    this.revision++;
    if(this.progress>=.92){
      this.normalizeCoverage(this.step,this.progress);
      mask.fill(true);this.step=steps[steps.indexOf(this.step)+1];
    }
    return true;
  }
  washStroke(from,to,radius,strength=1){
    if(this.step!=='clean'||![from?.x,from?.z,to?.x,to?.z,radius,strength].every(Number.isFinite)||radius<=0||radius>.6||strength<1||strength>1.35)return false;
    const dx=to.x-from.x,dz=to.z-from.z,length=Math.hypot(dx,dz);
    const length2=length*length;
    if(length<.001||length>20)return false;
    let changed=false;
    for(const i of this.washIndices[this.active]){
      if(this.clean[i])continue;
      const c=this.cells[i],x=c.x-from.x,z=c.z-from.z;
      const t=(x*dx+z*dz)/length2;
      const distance2=(x-dx*t)**2+(z-dz*t)**2;
      if(distance2>=radius*radius)continue;
      // Measure the length of brush travel that actually overlaps this soil cell.
      const reach=Math.sqrt(radius*radius-distance2)/length;
      const contact=(Math.min(1,t+reach)-Math.max(0,t-reach))*length;
      if(contact<=0)continue;
      this.cleanDepth[i]=Math.min(1,this.cleanDepth[i]+strength*contact/(radius*.87)*(.7+.3*(1-distance2/(radius*radius))));
      this.clean[i]=this.cleanDepth[i]===1;
      changed=true;
    }
    return changed&&this.finishWash();
  }
  // The renderer supplies owners of real raycast contacts. This path does
  // not project curved walls onto a fictitious horizontal plate.
  surfaceStroke(indices,travel,radius,strength=1,toolId=null){
    if(!['clean','polish'].includes(this.step)||!Array.isArray(indices)||!indices.length||
      ![travel,radius,strength].every(Number.isFinite)||travel<=.01||travel>2000||
      radius<=0||radius>80||strength<1||strength>1.35)return false;
    const clean=this.step==='clean',source=clean?this.cells:this.polishCells,mask=clean?this.clean:this.polished;
    if(!indices.every(i=>Number.isInteger(i)&&i>=0&&i<source.length))return false;
    let changed=false,processed=0;
    for(const i of new Set(indices)){
      if(mask[i]||clean&&source[i].piece!==this.active)continue;
      if(clean){const before=this.cleanDepth[i];this.cleanDepth[i]=Math.min(1,this.cleanDepth[i]+strength*Math.min(1,travel/(radius*.87)));
        processed+=this.cleanDepth[i]-before;
        mask[i]=this.cleanDepth[i]===1;}
      else{mask[i]=true;processed++;}
      changed=true;
    }
    if(!changed)return false;
    this.creditTool(this.step,toolId,processed/source.length);
    if(clean)return this.finishWash();
    this.revision++;
    if(this.progress>=.92){this.normalizeCoverage('polish',this.progress);mask.fill(true);this.step='finished';}
    return true;
  }
  finishWash(){
    this.revision++;
    if(this.progress>=.985){
      const indices=this.washIndices[this.active],processed=indices.reduce((sum,i)=>sum+this.cleanDepth[i],0);
      if(this.toolCoverage&&processed>0){
        const ratio=Math.min(1,this.cleanSpecial[this.active]/processed);
        creditCoverage(this.toolCoverage,'clean',(indices.length-processed)/this.cells.length*ratio);
      }
      // Only a stroke that removed soil can trigger the final rinse.
      for(const i of this.washIndices[this.active]){this.cleanDepth[i]=1;this.clean[i]=true;}
      if(this.active<this.count-1)this.active++;else this.step='assemble';
    }
    return true;
  }
  get progress(){
    if(this.step==='finished')return 1;
    if(this.step==='collect')return this.collected.filter(Boolean).length/this.count;
    if(this.step==='assemble')return Math.max(0,...this.groups.map((_,i)=>this.placements[i]?this.members(i).length:0))/this.count;
    const mask=this[{clean:'clean',fill:'filled',scrape:'scraped',polish:'polished'}[this.step]];
    const indices=this.step==='clean'?this.washIndices[this.active]:mask.map((_,i)=>i);
    return this.step==='clean'?indices.reduce((sum,i)=>sum+this.cleanDepth[i],0)/indices.length:indices.filter(i=>mask[i]).length/indices.length;
  }
  snapshot(){
    const s={version:4,itemId:this.itemId,grade:this.grade};
    for(const k of ['step','active','collected','joined','clean','cleanDepth','filled','scraped','polished','placements','groups'])s[k]=structuredClone(this[k]);
    if(this.toolCoverage)s.presentation={version:1,coverage:structuredClone(this.toolCoverage),cleanSpecial:[...this.cleanSpecial]};
    return s;
  }
  creditTool(step,toolId,amount){
    if(specialTools[step]===toolId&&this.toolCoverage){
      creditCoverage(this.toolCoverage,step,amount);
      if(step==='clean')this.cleanSpecial[this.active]+=amount*this.cells.length;
    }
  }
  normalizeCoverage(step,processed){
    if(this.toolCoverage&&processed>0)this.toolCoverage[step]=Math.min(1,this.toolCoverage[step]/processed);
  }
  get condition(){return this.step==='finished'?finishCondition(this.toolCoverage):null;}
}
