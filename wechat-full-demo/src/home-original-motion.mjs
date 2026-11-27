
export async function createMotion(host,images){
  const layers=[],queue=[];let resolveReady;
  const ready=new Promise(resolve=>resolveReady=resolve);
  const app={dataset:{phase:'ready',view:'home'},classList:{contains:()=>Boolean(host.reduced?.())}};
  const backdrop=images['home-subjects.png'],hands=images['home-hands.png'];
  for(const image of [backdrop,hands]){if(!image.style)image.style={};image.decode=()=>Promise.resolve();image.after=c=>layers.push(c);}
  const document={hidden:false,getElementById:()=>app,querySelector:s=>s==='.home-subjects'?backdrop:hands,createElement:()=>{const c=host.createCanvas();if(!c.dataset)c.dataset={};c.setAttribute=()=>{};return c;}};
  const matchMedia=()=>({matches:Boolean(host.reduced?.())}),devicePixelRatio=host.dpr;
  const requestAnimationFrame=cb=>{queue.push(cb);resolveReady();};
  (() => {
  const app=document.getElementById('app');
  const backdrop=document.querySelector('.home-subjects');
  const hands=document.querySelector('.home-contact');
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const regions=[
    {x:215,y:620,w:260,h:320,cols:14,rows:17,kind:'head'},
    {x:296,y:964,w:198,h:150,cols:16,rows:12,kind:'hand'}
  ];
  function createLayer(image,className) {
    const canvas=document.createElement('canvas');
    canvas.className=className;canvas.setAttribute('aria-hidden','true');
    const pixelRatio=Math.min(devicePixelRatio||1,1.5);
    canvas.width=Math.round(390*pixelRatio);canvas.height=Math.round(844*pixelRatio);
    image.after(canvas);
    return {image,canvas,c:canvas.getContext('2d'),sx:canvas.width/946,sy:canvas.height/2046};
  }
  function point(x,y,region,time) {
    const head=region.kind==='head';
    const cx=head?345:398,cy=head?780:1040;
    const rx=head?130:98,ry=head?160:75;
    const distance=((x-cx)/rx)**2+((y-cy)/ry)**2;
    const weight=Math.max(0,1-distance)**2;
    const phase=time%6;
    const stroke=phase>1.2&&phase<3.4?Math.sin((phase-1.2)/2.2*Math.PI)*Math.sin((phase-1.2)*Math.PI*2):0;
    const angle=(head?.065*Math.sin(time*Math.PI/3):.19*stroke)*weight;
    const px=head?330:354,py=head?868:1010;
    const dx=x-px,dy=y-py;
    return {x:px+dx*Math.cos(angle)-dy*Math.sin(angle),y:py+dx*Math.sin(angle)+dy*Math.cos(angle)};
  }
  function triangle(layer,a,b,d,pa,pb,pd) {
    const c=layer.c;
    const den=(b.x-a.x)*(d.y-a.y)-(d.x-a.x)*(b.y-a.y);
    const aa=((pb.x-pa.x)*(d.y-a.y)-(pd.x-pa.x)*(b.y-a.y))/den;
    const ac=((pd.x-pa.x)*(b.x-a.x)-(pb.x-pa.x)*(d.x-a.x))/den;
    const ab=((pb.y-pa.y)*(d.y-a.y)-(pd.y-pa.y)*(b.y-a.y))/den;
    const ad=((pd.y-pa.y)*(b.x-a.x)-(pb.y-pa.y)*(d.x-a.x))/den;
    c.save();
    c.beginPath();c.moveTo(pa.x,pa.y);c.lineTo(pb.x,pb.y);c.lineTo(pd.x,pd.y);c.closePath();c.clip();
    c.transform(aa,ab,ac,ad,pa.x-aa*a.x-ac*a.y,pa.y-ab*a.x-ad*a.y);
    c.drawImage(layer.image,0,0,946,2046);
    c.restore();
  }
  function patch(layer,region,time) {
    const c=layer.c;
    if(layer.canvas.className==='hand-motion')c.clearRect(region.x,region.y,region.w,region.h);
    const grid=[];
    for(let row=0;row<=region.rows;row++){
      const line=[];
      for(let col=0;col<=region.cols;col++){
        const p={x:region.x+col*region.w/region.cols,y:region.y+row*region.h/region.rows};
        line.push({p,q:point(p.x,p.y,region,time)});
      }
      grid.push(line);
    }
    for(let row=0;row<region.rows;row++)for(let col=0;col<region.cols;col++){
      const a=grid[row][col],b=grid[row][col+1],d=grid[row+1][col],e=grid[row+1][col+1];
      triangle(layer,a.p,b.p,e.p,a.q,b.q,e.q);
      triangle(layer,a.p,e.p,d.p,a.q,e.q,d.q);
    }
  }
  function paint(layer,time,front=false) {
    const c=layer.c;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,layer.canvas.width,layer.canvas.height);
    c.setTransform(layer.sx,0,0,layer.sy,0,0);
    c.drawImage(layer.image,0,0,946,2046);
    for(const region of regions)if(!front||region.kind==='hand')patch(layer,region,time);
  }
  Promise.all([backdrop.decode(),hands.decode()]).then(()=>{
    const background=createLayer(backdrop,'scenery-motion');
    const foreground=createLayer(hands,'hand-motion');
    paint(background,0);paint(foreground,0,true);
    backdrop.style.opacity='0';hands.style.opacity='0';
    let last=0,neutral=false;
    function frame(now) {
      requestAnimationFrame(frame);
      if(document.hidden||app.dataset.phase!=='ready'||app.dataset.view!=='home'||app.classList.contains('dialog-open')||now-last<1000/24)return;
      const reduced=media.matches||app.classList.contains('reduced');
      if(reduced&&neutral)return;
      last=now;neutral=reduced;
      paint(background,reduced?0:now/1000);paint(foreground,reduced?0:now/1000,true);
      background.canvas.dataset.phase=((now/1000)%6).toFixed(3);
    }
    requestAnimationFrame(frame);
  }).catch(error=>console.error('Scene animation could not start:',error));
})();

  await ready;
  return{layers,paint:time=>{const q=queue.splice(0);q.forEach(cb=>cb(time));}};
}
