export function layout(width,height){
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw new RangeError('Invalid viewport');
  const scale=Math.min(width/390,height/844);
  return{scale,x:(width-390*scale)/2,y:(height-844*scale)/2};
}
export function hitTest(x,y,l,boxes){
  x=(x-l.x)/l.scale;y=(y-l.y)/l.scale;
  for(const [id,r]of Object.entries(boxes))if(x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)return id;
  return null;
}
export function frameIndex(time,period,delay,count){
  if(time<delay)return -1;
  return Math.min(count-1,Math.floor(((time-delay)%period)/period*count));
}
export class Clock{
  offset=0;pausedAt=null;
  read(now){return(this.pausedAt??now)-this.offset;}
  pause(now){if(this.pausedAt===null)this.pausedAt=now;}
  resume(now){if(this.pausedAt!==null){this.offset+=now-this.pausedAt;this.pausedAt=null;}}
}
// CSS ease: cubic-bezier(.25,.1,.25,1).
function ease(x){
  let lo=0,hi=1,t=.5;
  const bezier=(t,a,b)=>3*(1-t)**2*t*a+3*(1-t)*t*t*b+t*t*t;
  for(let i=0;i<24;i++){t=(lo+hi)/2;if(bezier(t,.25,.25)<x)lo=t;else hi=t;}
  return bezier(t,.1,1);
}
export function pressTransform(elapsed){
  const t=elapsed<=0?0:elapsed>=140?1:ease(elapsed/140);
  return{scale:1-.05*t,dy:2*t,brightness:1-.08*t};
}
