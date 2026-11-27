import {faceOf} from './geometry.mjs';
export const STEPS=['collect','clean','assemble','fill','scrape','polish','finished'];
const clone=v=>JSON.parse(JSON.stringify(v));
const finitePoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z);
const full=a=>a.every(v=>v===1);
export class RepairSession{
  constructor(geometry,saved){
    this.geometry=geometry;this.step='collect';this.active=0;this.face=0;this.awaitRelease=false;
    this.collected=geometry.pieces.map(()=>false);
    this.groups=geometry.pieces.map((_,i)=>i);this.placements=geometry.pieces.map(()=>null);
    this.depths=geometry.pieces.map(p=>p.samples.map(()=>0));
    this.filled=geometry.fields.map(()=>0);this.scraped=geometry.fields.map(()=>0);
    this.polished=geometry.pieces.map(p=>p.samples.map(()=>0));
    this.revision=0;
    if(saved)this.restore(saved);
  }
  restore(s){
    const n=this.geometry.pieces.length;
    if(s.version!==1||s.itemId!==this.geometry.id||s.grade!==this.geometry.grade||s.seed!==this.geometry.seed||
      !STEPS.includes(s.step)||!Number.isInteger(s.active)||s.active<0||s.active>=n||
      !Number.isInteger(s.face)||s.face<0||s.face>5||typeof s.awaitRelease!=='boolean')return;
    const arrays=(a,length,predicate)=>Array.isArray(a)&&a.length===length&&a.every(predicate);
    const depth=(a,ref)=>arrays(a,ref.length,(v,i)=>arrays(v,ref[i].length,x=>Number.isFinite(x)&&x>=0&&x<=1));
    if(!arrays(s.collected,n,v=>typeof v==='boolean')||!arrays(s.groups,n,v=>Number.isInteger(v)&&v>=0&&v<n)||
      !arrays(s.placements,n,v=>v===null||(Number.isFinite(v.x)&&Number.isFinite(v.z)&&Math.abs(v.x)<10&&Math.abs(v.z)<10))||
      !depth(s.depths,this.depths)||!depth(s.polished,this.polished)||
      !arrays(s.filled,this.filled.length,v=>Number.isFinite(v)&&v>=0&&v<=1)||
      !arrays(s.scraped,this.scraped.length,v=>Number.isFinite(v)&&v>=0&&v<=1))return;
    const rank=STEPS.indexOf(s.step);
    if(rank>=1&&!s.collected.every(Boolean)||rank>=2&&!s.depths.every(full)||
      rank>=3&&new Set(s.groups).size!==1||rank>=4&&!full(s.filled)||rank>=5&&!full(s.scraped)||
      rank>=6&&!s.polished.every(full))return;
    for(const k of ['step','active','face','awaitRelease','collected','groups','placements','depths','filled','scraped','polished'])this[k]=clone(s[k]);
  }
  collect(i){
    if(this.step!=='collect'||!Number.isInteger(i)||!this.collected.hasOwnProperty(i)||this.collected[i])return false;
    this.collected[i]=true;this.revision++;
    if(this.collected.every(Boolean)){this.step='clean';this.chooseFace();}
    return true;
  }
  chooseFace(){
    const p=this.geometry.pieces[this.active],d=this.depths[this.active];
    for(let turn=0;turn<6;turn++){
      const face=(this.face+turn)%6;
      if(p.samples.some((s,i)=>s.face===face&&d[i]<1)){this.face=face;return;}
    }
  }
  turn(){if(this.step==='clean'&&!this.awaitRelease){this.face=(this.face+1)%6;this.chooseFace();this.revision++;}}
  stroke(position,normal,radius=.3,strength=.52){
    if(!finitePoint(position)||!finitePoint(normal)||!Number.isFinite(radius)||radius<=0||radius>.8||
      !Number.isFinite(strength)||strength<=0||strength>1||this.awaitRelease)return false;
    let changed=false;
    if(this.step==='clean'||this.step==='polish'){
      const polishing=this.step==='polish';
      const pieces=polishing?this.geometry.pieces:[this.geometry.pieces[this.active]];
      const depths=polishing?this.polished:this.depths;
      const finishingSweep=!polishing&&depths[this.active].reduce((n,v)=>n+1-v,0)/depths[this.active].length<=.015;
      for(const p of pieces)p.samples.forEach((sample,i)=>{
        const distance=sample.position.distanceTo(position);
        // Do not erase opposite walls through a thin piece.
        if(depths[p.index][i]<1&&sample.normal.dot(normal)>.25&&distance<=radius){
          depths[p.index][i]=Math.min(1,depths[p.index][i]+strength*(.7+.3*(1-distance/radius)));
          changed=true;
        }
      });
      if(changed&&!polishing){
        const current=this.depths[this.active];
        if(finishingSweep)current.fill(1);
        if(full(current))this.awaitRelease=true;
      }
      if(changed&&polishing&&this.progress>=.92){this.polished.forEach(d=>d.fill(1));this.step='finished';}
    }else if(this.step==='fill'||this.step==='scrape'){
      const field=this.step==='fill'?this.filled:this.scraped;
      if(!this.geometry.fields.some(s=>s.position.distanceTo(position)<.105))return false;
      this.geometry.fields.forEach((s,i)=>{
        if(s.position.distanceTo(position)<=radius&&field[i]<1){field[i]=Math.min(1,field[i]+strength);changed=true;}
      });
      if(changed&&this.progress>=.92){field.fill(1);this.step=this.step==='fill'?'scrape':'polish';}
    }
    if(changed)this.revision++;
    return changed;
  }
  release(){
    if(this.step!=='clean')return false;
    if(this.awaitRelease){
      this.awaitRelease=false;
      if(this.active<this.collected.length-1){this.active++;this.face=0;this.chooseFace();}
      else{this.step='assemble';this.active=0;}
      this.revision++;return true;
    }
    const p=this.geometry.pieces[this.active];
    if(p.samples.every((s,i)=>s.face!==this.face||this.depths[this.active][i]===1)){
      this.face=(this.face+1)%6;this.chooseFace();this.revision++;return true;
    }
    return false;
  }
  members(i){return this.groups.flatMap((g,j)=>g===this.groups[i]?[j]:[]);}
  moveCluster(i,x,z){
    if(this.step!=='assemble'||!Number.isInteger(i)||i<0||i>=this.groups.length||
      !Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>=10||Math.abs(z)>=10)return false;
    for(const member of this.members(i))this.placements[member]={x,z};
    this.revision++;return true;
  }
  place(i,x,z,tolerance=.33){
    if(!this.moveCluster(i,x,z)||!Number.isFinite(tolerance)||tolerance<=0||tolerance>.6)return false;
    let attached=false;
    for(let pass=0;pass<this.groups.length;pass++){
      let match=null;
      for(const joint of this.geometry.joints){
        const inA=this.groups[joint.a]===this.groups[i],inB=this.groups[joint.b]===this.groups[i];
        if(inA===inB)continue;
        const other=inA?joint.b:joint.a,target=this.placements[other];
        if(target&&Math.hypot(target.x-this.placements[i].x,target.z-this.placements[i].z)<=tolerance){match=other;break;}
      }
      if(match===null)break;
      const group=this.groups[match],target=this.placements[match];
      for(const member of this.members(i)){this.groups[member]=group;this.placements[member]={...target};}
      attached=true;
    }
    if(new Set(this.groups).size===1){this.step='fill';this.placements=this.placements.map(()=>({x:0,z:0}));}
    this.revision++;return attached;
  }
  get progress(){
    if(this.step==='finished')return 1;
    if(this.step==='collect')return this.collected.filter(Boolean).length/this.collected.length;
    if(this.step==='assemble')return Math.max(...this.groups.map((_,i)=>this.placements[i]?this.members(i).length:0))/this.groups.length;
    const a=this.step==='clean'?this.depths[this.active]:this.step==='fill'?this.filled:
      this.step==='scrape'?this.scraped:this.polished.flat();
    return a.length?a.reduce((s,v)=>s+v,0)/a.length:1;
  }
  get dirtyFaces(){
    return [0,1,2,3,4,5].filter(face=>this.geometry.pieces[this.active].samples.some((s,i)=>s.face===face&&this.depths[this.active][i]<1));
  }
  snapshot(){
    const out={version:1,itemId:this.geometry.id,grade:this.geometry.grade,seed:this.geometry.seed};
    for(const k of ['step','active','face','awaitRelease','collected','groups','placements','depths','filled','scraped','polished'])out[k]=clone(this[k]);
    return out;
  }
}
