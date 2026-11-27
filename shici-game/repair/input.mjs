/** Logical touch coordinates are shared by all platforms. No DOM hit targets. */
export class RepairInput{
  constructor(renderer,getSession,{feedback,changed}){
    this.renderer=renderer;this.getSession=getSession;this.feedback=feedback;this.changed=changed;
    this.pointer=null;this.drag=null;
  }
  down(p,time){
    const s=this.getSession();if(!s)return;
    this.pointer={...p,time,speed:0,working:false,moved:false};
    const hit=this.renderer.hit(p.x,p.y);
    if(s.step==='assemble'&&hit){
      const plane=this.renderer.planePoint(p.x,p.y,.1);
      if(!plane)return;
      const placement=s.placements[hit.piece];
      this.drag={piece:hit.piece,x:placement?.x??0,z:placement?.z??0,
        start:plane,unplaced:!placement,canonical:hit.canonical};
    }
    if(['clean','fill','scrape','polish'].includes(s.step))this.feedback.begin();
  }
  move(p,time){
    const previous=this.pointer,s=this.getSession();if(!previous||!s)return;
    const distance=Math.hypot(p.x-previous.x,p.y-previous.y);
    if(distance<.8)return;
    const speed=distance/Math.max(.008,(time-previous.time)/1000);
    let changed=false;
    if(s.step==='assemble'&&this.drag){
      const plane=this.renderer.planePoint(p.x,p.y,.1),d=this.drag;
      if(plane){
        const x=d.unplaced?plane.x-d.canonical.x:d.x+plane.x-d.start.x;
        const z=d.unplaced?plane.z-d.canonical.z:d.z+plane.z-d.start.z;
        changed=s.moveCluster(d.piece,Math.max(-4.5,Math.min(4.5,x)),Math.max(-4.5,Math.min(4.5,z)));
      }
    }else if(['clean','fill','scrape','polish'].includes(s.step)){
      // Recast every short screen segment so strokes follow curved geometry.
      const n=Math.min(80,Math.max(1,Math.ceil(distance/5)));
      for(let i=1;i<=n;i++){
        const x=previous.x+(p.x-previous.x)*i/n,y=previous.y+(p.y-previous.y)*i/n;
        const hit=this.renderer.hit(x,y);
        if(hit&&(s.step!=='clean'||hit.piece===s.active))
          changed=s.stroke(hit.canonical,hit.normal,s.step==='clean'?.32:.36,.52)||changed;
      }
      this.feedback.update(s.step,speed,changed);
    }else if(s.step==='finished'){
      this.renderer.mount.rotation.y+=(p.x-previous.x)*.012;
      this.renderer.mount.rotation.x+=(p.y-previous.y)*.01;
    }
    this.pointer={...p,time,speed,working:changed,moved:true};
    if(changed)this.changed(false);
  }
  up(p,time){
    const s=this.getSession(),pointer=this.pointer;if(!s||!pointer)return;
    if(s.step==='collect'&&!pointer.moved){
      const hit=this.renderer.hit(p.x,p.y);if(hit)s.collect(hit.piece);
    }else if(s.step==='assemble'&&this.drag){
      const d=this.drag,placement=s.placements[d.piece];
      if(placement)s.place(d.piece,placement.x,placement.z,.33);
    }else if(s.step==='clean')s.release();
    this.cancel();this.changed(true);
  }
  cancel(){this.pointer=null;this.drag=null;this.feedback.stop();}
}
