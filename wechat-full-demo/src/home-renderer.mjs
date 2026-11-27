import {layout,hitTest,frameIndex,Clock,pressTransform} from './home-timeline.mjs';
import {createMotion} from './home-original-motion.mjs';
export async function createHome(host,manifest){
  const images={};
  const files=new Set(['background.png','front.png','title.png','background-source.jpg','front-source.png','title-source.png','home-subjects.png','home-hands.png',...Object.keys(manifest.controls).flatMap(id=>[id+'.png',id+'-hd.png'])]);
  if(manifest.preset)for(const name of ['background','front','title',...Object.keys(manifest.controls)])files.add('375-'+name+'.png');
  for(const track of Object.values(manifest.tracks))for(const f of track.frames)files.add(f.image);
  await Promise.all([...files].map(async file=>{images[file]=await host.loadImage('packages/home/'+file);}));
  const motion=await createMotion(host,images);
  const canvas=host.canvas,c=canvas.getContext('2d'),clock=new Clock();
  let viewport,pressed=null,pressAt=0,releaseAt=null,releaseValue=null,lastTime=0;
  const dark={};
  for(const id of Object.keys(manifest.controls)){
    const image=images[id+'-hd.png'],target=host.createCanvas();
    target.width=image.width;target.height=image.height;
    const ctx=target.getContext('2d');ctx.drawImage(image,0,0);
    ctx.globalCompositeOperation='source-atop';ctx.fillStyle='#000';ctx.fillRect(0,0,target.width,target.height);
    dark[id]=target;
  }
  function resize(width,height,dpr=1){
    viewport=layout(width,height);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    viewport.dpr=dpr;viewport.width=width;viewport.height=height;
  }
  resize(host.width,host.height,host.dpr);
  function sprite(frame,x,y,w=frame.w,h=frame.h){
    c.drawImage(images[frame.image],frame.sx,frame.sy,frame.w,frame.h,x,y,w,h);
  }
  function track(name,time){
    const t=manifest.tracks[name],i=frameIndex(time,t.period,t.delay,t.frames.length);
    if(i>=0)sprite(t.frames[i],t.x,t.y);
  }
  function bird(name,time){
    const t=manifest.tracks[name];if(time<t.delay)return;
    const local=(time-t.delay)%t.period,pos=local/t.period*(t.flight.length-1),i=Math.floor(pos),f=pos-i;
    const a=t.flight[i],b=t.flight[Math.min(i+1,t.flight.length-1)];
    const lerp=key=>a[key]+(b[key]-a[key])*f;
    const scale=lerp('scale');if(lerp('opacity')<.001)return;
    // Captured pixels already include wing paint; flight opacity is applied here.
    c.save();c.globalAlpha=lerp('opacity');
    sprite(t.frames[frameIndex(time,t.wingPeriod,0,t.frames.length)],lerp('x')-8*scale,lerp('y')-8*scale,64*scale,48*scale);
    c.restore();
  }
  function feedback(time){
    if(!pressed)return null;
    if(releaseAt===null)return pressTransform(time-pressAt);
    const p=pressTransform(time-releaseAt),f=(1-p.scale)/.05;
    if(time-releaseAt>=140){pressed=null;return null;}
    return{scale:releaseValue.scale+(1-releaseValue.scale)*f,dy:releaseValue.dy*(1-f),brightness:releaseValue.brightness+(1-releaseValue.brightness)*f};
  }
  function preset(){return manifest.preset&&viewport.width===manifest.preset.width&&viewport.height===manifest.preset.height&&viewport.dpr===1;}
  function fullLayer(name,time){
    if(preset()){
      c.drawImage(images['375-'+name+'.png'],-viewport.x/viewport.scale,-viewport.y/viewport.scale,viewport.width/viewport.scale,viewport.height/viewport.scale);
    }else if(viewport.scale===1&&viewport.dpr===1)c.drawImage(images[name+'.png'],0,0);
    else c.drawImage(images[name+'-source.'+(name==='background'?'jpg':'png')],0,0,390,name==='title'?105:844);
  }
  function motionLayer(layer){
    c.drawImage(layer,0,0,390,844);
  }
  function control(id,time){
    const r=manifest.controls[id],p=id===pressed?feedback(time):null;
    const pixel=manifest.preset?.controls[id],usePreset=preset();
    const image=usePreset?{x:(pixel.x-viewport.x)/viewport.scale,y:(pixel.y-viewport.y)/viewport.scale,w:pixel.w/viewport.scale,h:pixel.h/viewport.scale}:r.imageRect;
    c.save();
    if(p){c.translate(r.x+r.w/2,r.y+r.h/2+p.dy);c.scale(p.scale,p.scale);c.translate(-r.x-r.w/2,-r.y-r.h/2);}
    c.drawImage(images[usePreset?'375-'+id+'.png':id+(viewport.scale===1&&viewport.dpr===1?'.png':'-hd.png')],image.x,image.y,image.w,image.h);
    if(id==='primary')track('sheen',time);
    if(p){c.globalAlpha=1-p.brightness;c.drawImage(dark[id],image.x,image.y,image.w,image.h);c.globalAlpha=1;}
    c.restore();
  }
  function render(time){
    lastTime=time;motion.paint(time);
    c.setTransform(viewport.dpr,0,0,viewport.dpr,0,0);
    c.fillStyle='#fbf3d8';c.fillRect(0,0,viewport.width,viewport.height);
    c.translate(viewport.x,viewport.y);c.scale(viewport.scale,viewport.scale);
    c.save();c.beginPath();c.rect(0,0,390,844);c.clip();
    fullLayer('background',time);
    bird('bird-one',time);bird('bird-two',time);
    motionLayer(motion.layers[0]);
    control('cabinet',time);control('market',time);
    host.drawArtifact?.(c,time,viewport);
    motionLayer(motion.layers[1]);
    fullLayer('front',time);
    control('wallet',time);control('settings',time);control('primary',time);
    fullLayer('title',time);
    c.restore();
  }
  function down(x,y){
    pressed=hitTest(x,y,viewport,manifest.controls);pressAt=lastTime;releaseAt=null;
    return pressed;
  }
  function up(x,y,cancel=false){
    const id=pressed;
    if(id){releaseAt=lastTime;releaseValue=pressTransform(lastTime-pressAt);}
    if(!cancel&&id&&hitTest(x,y,viewport,manifest.controls)===id)host.onRoute?.(id);
    return id;
  }
  return{render,resize,down,up,pause:now=>clock.pause(now),resume:now=>clock.resume(now),tick:now=>render(clock.read(now)),manifest};
}
