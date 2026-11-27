import {revealProfile} from '../reference/repair-module/src/finish-presentation.mjs';

const palette={
  pottery:{edge:'#684b32',light:'#ead2a3'},ceramic:{edge:'#796749',light:'#f7edd7'},
  jade:{edge:'#415a48',light:'#dce6cc'},bronze:{edge:'#344c42',light:'#b6a26c'},
  shapes:{edge:'#67543c',light:'#eddfc3'},legacy:{edge:'#33291f',light:'#bea16a'}
};
const clamp=n=>Math.max(0,Math.min(1,n));
const out=[0,0,.58,1],ringEase=[.22,1,.36,1],inOut=[.42,0,.58,1];
function ease(p,[x1,y1,x2,y2]=out){
  if(p<=0||p>=1)return clamp(p);
  const bezier=(t,a,b)=>3*(1-t)**2*t*a+3*(1-t)*t*t*b+t**3;
  let lo=0,hi=1;
  for(let i=0;i<40;i++){
    const t=(lo+hi)/2;
    if(bezier(t,x1,x2)<p)lo=t;else hi=t;
  }
  return bezier((lo+hi)/2,y1,y2);
}
// CSS easing applies between keyframes separately for each animated property.
function track(elapsed,points,duration=2600,delay=0,curve=out){
  const p=clamp((elapsed-delay)/duration);
  for(let i=1;i<points.length;i++)if(p<=points[i][0]){
    const [a,v]=points[i-1],[b,w]=points[i];
    return v+(w-v)*ease((p-a)/(b-a),curve);
  }
  return points.at(-1)[1];
}
const tracks={
  base:{alpha:[[0,0],[.08,0],[.3,.18],[.7,.18],[1,0]],scale:[[0,.88],[.08,.88],[.3,1],[.7,1],[1,1.07]]},
  ring:{alpha:[[0,0],[.12,0],[.35,.65],[.72,.65],[1,0]],scale:[[0,.84],[.12,.84],[.35,1],[.72,1],[1,1.07]],
    rotation:[[0,-8],[.12,-8],[.35,0],[.72,0],[1,7]]},
  beam:{alpha:[[0,0],[.12,0],[.4,.18],[.65,.18],[1,0]]},
  dust:{alpha:[[0,0],[.3,.8],[1,0]]},
  frame:{alpha:[[0,1],[.65,1],[1,0]]},
  caption:{alpha:[[0,0],[.25,0],[.4,1],[.8,1],[1,0]],y:[[0,3],[.25,3],[.4,0],[.8,0],[1,0]]},
  aura:{alpha:[[0,0],[.15,0],[.35,1],[.75,1],[1,0]],scale:[[0,.9],[.15,.9],[.35,1],[.75,1],[1,1.06]]},
  arc:{alpha:[[0,0],[.18,0],[.38,1.6],[.75,1.6],[1,0]]},
  sweep:{alpha:[[0,0],[.25,1],[.65,1],[1,0]],left:[[0,-.75],[1,1.3]]},
  star:{alpha:[[0,0],[.35,1],[1,0]],scale:[[0,.25],[.35,1],[1,.5]],rotation:[[0,-15],[.35,0],[1,15]]}
};
function animations(elapsed,p,staticMode){
  const sample=(name,duration=2600,delay=0,curve=out)=>Object.fromEntries(
    Object.entries(tracks[name]).map(([key,points])=>[key,track(elapsed,points,duration,delay,curve)]));
  const a={base:sample('base'),beam:sample('beam'),aura:sample('aura'),arc:sample('arc'),
    frame:sample('frame'),caption:sample('caption')};
  a.aura.alpha*=p.shine;a.arc.alpha*=p.shine;
  a.rings=Array.from({length:p.rings},(_,i)=>{
    const r=sample('ring',2600,i===1?90:0,ringEase);r.scale*=1+i*.22;return r;
  });
  a.dust=Array.from({length:staticMode?0:p.particles},(_,i)=>({
    ...sample('dust',1800,250+(i%6)*65),y:track(elapsed,[[0,8],[1,-9-(i%4)*6]],1800,250+(i%6)*65)}));
  a.sweeps=Array.from({length:staticMode?0:p.sweeps},(_,i)=>{
    const s=sample('sweep',1000,300+i*360,inOut);s.alpha*=p.shine;return s;
  });
  a.stars=Array.from({length:staticMode?0:p.sparkles},(_,i)=>sample('star',1050,600+(i%4)*200));
  if(staticMode){
    a.base={alpha:.1,scale:1};a.beam={alpha:0};a.aura={alpha:p.shine*.5,scale:1};
    a.arc={alpha:p.shine};a.frame={alpha:0};a.caption={alpha:1,y:0};
    a.rings=a.rings.map((_,i)=>({alpha:.35,scale:1+i*.22,rotation:0}));
  }
  return a;
}
function copyAnimations(a){
  return Object.fromEntries(Object.entries(a).map(([key,v])=>[key,Array.isArray(v)?v.map(x=>({...x})):{...v}]));
}
// Frozen scene is border-box: frame (27,65,336,332), 5px border,
// padding box (32,70,326,322), leaf width 163; perspective origin (195,231).
export function projectDoorPoint(side,u,y,angle){
  const radians=angle*Math.PI/180,k=650/(650-u*Math.sin(radians));
  const hinge=side<0?32:358;
  return {x:195+(hinge-side*u*Math.cos(radians)-195)*k,y:231+(70+y-231)*k};
}
function diamonds(ctx){
  ctx.beginPath();
  for(const vertices of [
    [[150,19],[155,26],[150,33],[145,26]],[[150,267],[155,274],[150,281],[145,274]],
    [[19,150],[26,145],[33,150],[26,155]],[[267,150],[274,145],[281,150],[274,155]]
  ]){
    ctx.moveTo(...vertices[0]);for(const v of vertices.slice(1))ctx.lineTo(...v);ctx.closePath();
  }
  ctx.fill();
}
function clouds(ctx){
  ctx.beginPath();
  for(const [x,y,lastX] of [[76,77,74],[204,221,202]]){
    ctx.moveTo(x,y);ctx.quadraticCurveTo(x+6,y-15,x+16,y-7);
    ctx.quadraticCurveTo(x+26,y-16,x+31,y-5);ctx.quadraticCurveTo(x+46,y-3,x+38,y+7);
    ctx.lineTo(lastX,y+7);ctx.quadraticCurveTo(lastX-9,y+3,x,y);ctx.closePath();
  }
  ctx.lineWidth=1.2;ctx.stroke();
}
// SVG A112 112 0 0 1 endpoint-to-center conversion (minor clockwise arc).
function conditionArc(ctx){
  const dx=(53-241)/2,dy=(199-78)/2;
  const factor=Math.sqrt((112**2-dx**2-dy**2)/(dx**2+dy**2));
  const cx=147+factor*dy,cy=138.5-factor*dx;
  const start=Math.atan2(199-cy,53-cx);
  let end=Math.atan2(78-cy,241-cx);if(end<start)end+=Math.PI*2;
  ctx.beginPath();ctx.moveTo(53,199);ctx.arc(cx,cy,112,start,end,false);ctx.stroke();
}

/** Decorative overlay only. The parent owns storage, audio, images and frame scheduling. */
export function createFinishReveal({now=()=>performance.now(),reduced=()=>false,doorImage=()=>null,caption=null}={}){
  const seen=new Set();
  let active=false,record=null,profile=null,start=0,plays=0,frame=null;
  function cancel(){active=false;frame=null;}
  function play(next,{replay=false,time=now(),theme=next?.theme}={}){
    if(typeof next?.batchId!=='string'||!next.batchId||next.batchId.length>120||
      !Number.isInteger(next.grade)||next.grade<1||next.grade>5||!Number.isFinite(time))return false;
    if(!replay&&seen.has(next.batchId))return false;
    cancel();seen.add(next.batchId);record={...next,theme:Object.hasOwn(palette,theme)?theme:'pottery',
      reduced:Boolean(next.reduced||reduced())};
    profile=revealProfile(next.grade,next.condition);start=time;plays++;active=true;tick(time);return true;
  }
  function tick(time=now(),state={}){
    if(active&&(state.hidden||(state.view!==undefined&&state.view!=='work')||
      (state.batchId!==undefined&&state.batchId!==record.batchId)))cancel();
    const elapsed=Math.max(0,time-start);
    if(active&&elapsed>=2600)cancel();
    if(!active)return {active:false};
    const p=clamp(elapsed/2600),staticMode=record.reduced,opening=clamp((elapsed-120)/700);
    const a=animations(elapsed,profile,staticMode);
    frame={active:true,batchId:record.batchId,theme:record.theme,reduced:staticMode,elapsed,progress:p,profile:{...profile},
      doorAngle:108*ease(opening,ringEase),doors:!staticMode,animations:a,
      rings:profile.rings,beams:staticMode?0:profile.beams,particles:staticMode?0:profile.particles,
      sweeps:staticMode?0:profile.sweeps,arcs:profile.arcs,sparkles:staticMode?0:profile.sparkles,
      light:a.rings[0]?.alpha??0,frameAlpha:a.frame.alpha,captionAlpha:a.caption.alpha};
    return {...frame,profile:{...profile},animations:copyAnimations(a)};
  }
  function circle(ctx,x,y,r,alpha,color,width=1){
    ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
  }
  function glow(ctx,r,alpha,scale,stops){
    ctx.save();ctx.translate(195,230);ctx.scale(scale,scale);
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.clip();
    const gradient=ctx.createRadialGradient(0,0,0,0,0,r*Math.SQRT2);
    for(const [position,color] of stops)gradient.addColorStop(position,color);
    ctx.globalAlpha=alpha;ctx.fillStyle=gradient;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();
  }
  function textureTriangle(ctx,image,points,uv){
    ctx.save();ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
    ctx.lineTo(points[1].x,points[1].y);ctx.lineTo(points[2].x,points[2].y);ctx.closePath();ctx.clip();
    const [a,b,c]=uv,[p,q,r]=points;
    const det=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
    const xx=((q.x-p.x)*(c[1]-a[1])-(r.x-p.x)*(b[1]-a[1]))/det;
    const xy=((r.x-p.x)*(b[0]-a[0])-(q.x-p.x)*(c[0]-a[0]))/det;
    const yx=((q.y-p.y)*(c[1]-a[1])-(r.y-p.y)*(b[1]-a[1]))/det;
    const yy=((r.y-p.y)*(b[0]-a[0])-(q.y-p.y)*(c[0]-a[0]))/det;
    ctx.transform(xx,yx,xy,yy,p.x-xx*a[0]-xy*a[1],p.y-yx*a[0]-yy*a[1]);
    ctx.drawImage(image,0,0,image.width,image.height,0,0,1,1);ctx.restore();
  }
  // Exact projected vertices, piecewise affine texture triangles. SVG viewBox
  // 170x340 meets a 163x322 leaf as 161x322 with 1px horizontal inset.
  function doors(ctx,f){
    const image=doorImage(f.theme);if(!image||!image.width||!image.height||f.doorAngle>=90)return;
    for(const side of [-1,1])for(let i=0;i<28;i++){
      const u=1+i*161/28,v=1+(i+1)*161/28;
      const points=[[u,0],[v,0],[v,322],[u,322]].map(([x,y])=>projectDoorPoint(side,x,y,f.doorAngle));
      const uv=[[i/28,0],[(i+1)/28,0],[(i+1)/28,1],[i/28,1]];
      for(const indices of [[0,1,2],[0,2,3]])textureTriangle(ctx,image,indices.map(j=>points[j]),indices.map(j=>uv[j]));
    }
  }
  function rounded(ctx,x,y,w,h,top,bottom){
    ctx.beginPath();ctx.moveTo(x+top,y);ctx.lineTo(x+w-top,y);
    ctx.arc(x+w-top,y+top,top,-Math.PI/2,0);
    ctx.lineTo(x+w,y+h-bottom);
    if(bottom)ctx.arc(x+w-bottom,y+h-bottom,bottom,0,Math.PI/2);
    ctx.lineTo(x+bottom,y+h);
    if(bottom)ctx.arc(x+bottom,y+h-bottom,bottom,Math.PI/2,Math.PI);
    ctx.lineTo(x,y+top);ctx.arc(x+top,y+top,top,Math.PI,Math.PI*1.5);ctx.closePath();
  }
  function draw(ctx,{x=0,y=0,w=390,h=668}={}){
    if(!active||!frame)return false;
    const f=frame,p=f.profile,a=f.animations;
    ctx.save();
    try{
      ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.translate(x,y);ctx.scale(w/390,h/668);
      glow(ctx,120,a.base.alpha*p.intensity,a.base.scale,[[0,'#fff9e80d'],[.18,'#fff9e80d'],[.65,p.color],[.74,'transparent'],[1,'transparent']]);
      for(let i=0;i<f.rings;i++){
        const r=a.rings[i],color=i?p.accent:p.color;
        ctx.save();ctx.translate(195,230);ctx.rotate(r.rotation*Math.PI/180);ctx.scale(r.scale,r.scale);
        ctx.translate(-150,-150);
        circle(ctx,150,150,122,r.alpha*p.intensity,color,i?1:1.5);
        ctx.save();ctx.setLineDash?.([3,9]);circle(ctx,150,150,115,r.alpha*p.intensity,color,.8);ctx.restore();
        ctx.fillStyle=color;ctx.strokeStyle=color;diamonds(ctx);if(p.rank===5)clouds(ctx);ctx.restore();
      }
      for(let i=0;i<f.beams;i++){
        ctx.save();ctx.translate(195,310);ctx.rotate((i-(f.beams-1)/2)*15*Math.PI/180);
        const gradient=ctx.createLinearGradient(0,-245,0,0);gradient.addColorStop(0,'transparent');
        gradient.addColorStop(.55,p.accent);gradient.addColorStop(1,'transparent');
        ctx.fillStyle=gradient;ctx.globalAlpha=a.beam.alpha*p.intensity;ctx.beginPath();ctx.moveTo(-.32,-245);
        ctx.lineTo(.32,-245);ctx.lineTo(8,0);ctx.lineTo(-8,0);ctx.closePath();ctx.fill();ctx.restore();
      }
      for(let i=0;i<f.particles;i++){
        const angle=i*2.3999632297,r=86+(i%4)*15;
        ctx.globalAlpha=a.dust[i].alpha*p.intensity;ctx.fillStyle=p.accent;
        ctx.beginPath();ctx.ellipse(196+Math.cos(angle)*r,231.5+Math.sin(angle)*r*.8+a.dust[i].y,1,1.5,0,0,Math.PI*2);ctx.fill();
      }
      glow(ctx,126,a.aura.alpha,a.aura.scale,[[0,'transparent'],[.28,'transparent'],[.64,p.accent],[.73,'transparent'],[1,'transparent']]);
      for(let i=0;i<f.arcs;i++){
        ctx.save();ctx.translate(195,230);ctx.rotate((i?155:-25)*Math.PI/180);ctx.scale(1+i*.12,1+i*.12);
        ctx.translate(-150,-150);ctx.globalAlpha=a.arc.alpha;ctx.strokeStyle=p.accent;ctx.lineWidth=2;ctx.lineCap='round';
        ctx.shadowColor=p.accent;ctx.shadowBlur=3;conditionArc(ctx);ctx.restore();
      }
      for(let i=0;i<f.sweeps;i++){
        ctx.save();ctx.beginPath();ctx.ellipse(195,230,138,114,0,0,Math.PI*2);ctx.clip();
        const width=276*.55,height=228*1.6;
        ctx.translate(57+a.sweeps[i].left*276+width/2,116-228*.3+height/2);
        ctx.rotate(22*Math.PI/180);
        const gradient=ctx.createLinearGradient(-width/2,0,width/2,0);gradient.addColorStop(0,'transparent');
        gradient.addColorStop(1/3,p.accent);gradient.addColorStop(2/3,'#fff9e7');gradient.addColorStop(1,'transparent');
        ctx.globalAlpha=a.sweeps[i].alpha;ctx.fillStyle=gradient;ctx.fillRect(-width/2,-height/2,width,height);ctx.restore();
      }
      for(let i=0;i<f.sparkles;i++){
        const angle=i*2.3999632297,r=75+(i%3)*21;
        ctx.save();ctx.translate(195+Math.cos(angle)*r,230+Math.sin(angle)*r*.78);
        ctx.rotate(a.stars[i].rotation*Math.PI/180);ctx.scale(a.stars[i].scale,a.stars[i].scale);
        ctx.scale(13/24,13/24);ctx.translate(-12,-12);
        ctx.globalAlpha=a.stars[i].alpha;ctx.fillStyle=p.accent;ctx.shadowColor='#fff7d6';ctx.shadowBlur=3;ctx.beginPath();
        ctx.moveTo(12,0);for(const v of [[14.8,9.2],[24,12],[14.8,14.8],[12,24],[9.2,14.8],[0,12],[9.2,9.2]])ctx.lineTo(...v);
        ctx.closePath();ctx.fill();ctx.restore();
      }
      ctx.globalAlpha=f.frameAlpha;
      if(!f.reduced){
        ctx.save();ctx.strokeStyle=palette[f.theme].edge;ctx.lineWidth=5;
        ctx.shadowColor='#3e322322';ctx.shadowOffsetY=4;ctx.shadowBlur=7;
        rounded(ctx,29.5,67.5,331,327,10.5,2.5);ctx.stroke();ctx.restore();
        ctx.strokeStyle=palette[f.theme].light;ctx.lineWidth=2;
        rounded(ctx,33,71,324,320,7,0);ctx.stroke();
        // The source :before is painted before the door children.
        ctx.lineWidth=1;rounded(ctx,36.5,74.5,317,313,4.5,4.5);ctx.stroke();
        if(f.doors)doors(ctx,f);
      }
      if(caption){ctx.globalAlpha=f.captionAlpha;caption(ctx,`${p.name} \u00b7 ${p.conditionLabel}`,{x:195,y:410+a.caption.y});}
      return true;
    }finally{ctx.restore();}
  }
  return {play,tick,draw,cancel,clear:cancel,
    inspect:()=>({active,lastBatch:record?.batchId??null,plays,profile:profile?{...profile}:null})};
}
