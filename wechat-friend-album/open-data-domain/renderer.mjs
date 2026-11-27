import {THEMES} from '../summary.mjs';

const palettes={
  original:['#865531','#d9a66a','#fff2d0','#5c533e'],
  ceramic:['#44657b','#9db5bd','#ebf0e4','#2a4b60'],
  pottery:['#784937','#a9684c','#edc293','#573624'],
  jade:['#4a685a','#829683','#e4e8c8','#395541'],
  bronze:['#404e44','#777a59','#e4d5a7','#3e4a39'],
  shapes:['#625775','#9c829c','#efdfda','#534360'],
  legacy:['#544334','#996c3a','#f3d998','#533c24']
};
export function createAlbumRenderer(wx,canvas,catalog,portraits={},send=()=>{}){
  const ctx=canvas.getContext('2d'),width=390,images=new Map();
  let frame={status:'hidden'},offset=0,total=844,hits=[],start=null;
  const height=()=>canvas.height*width/canvas.width;
  function image(url,x,y,w,h){
    if(!url)return;
    let entry=images.get(url);
    if(!entry){
      try{
        const img=wx.createImage();
        entry={img,ready:false};images.set(url,entry);
        img.onload=()=>{entry.ready=true;draw();};img.onerror=()=>{};
        img.src=url;
      }catch{return;}
    }
    if(entry.ready){
      const ratio=Math.min(w/entry.img.width,h/entry.img.height);
      if(Number.isFinite(ratio))ctx.drawImage(entry.img,x+(w-entry.img.width*ratio)/2,y+(h-entry.img.height*ratio)/2,entry.img.width*ratio,entry.img.height*ratio);
    }
  }
  function label(value,x,y,size=14,color='#5c533e',maxWidth=width-x-16){
    ctx.font=`${size}px sans-serif`;ctx.fillStyle=color;
    ctx.fillText(String(value),x,y,maxWidth);
  }
  function box(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
  function avatar(url,name,x,y){
    box(x,y,32,32,'#e2e7cf');label(name.slice(0,1),x+8,y+23,17);
    image(url,x,y,32,32);
  }
  function draw(){
    ctx.setTransform(canvas.width/width,0,0,canvas.width/width,0,0);
    ctx.clearRect(0,0,width,height());hits=[];
    if(frame.status==='hidden')return;
    box(0,0,width,height(),'#fff2d6');
    ctx.save();ctx.translate(0,-offset);
    label('好友只读藏品册',18,34,20);
    label('仅公开摘要 · 不含钱袋或交易记录',18,57,12);
    let y=80;
    if(frame.status==='list'){
      for(const [index,friend] of frame.friends.entries()){
        box(14,y,362,54,'#efe4c9');avatar(friend.avatar,friend.name,24,y+10);
        label(friend.name,68,y+32,16);label('查看',322,y+32,12);
        hits.push({x:14,y,w:362,h:54,message:{type:'album-open',index}});y+=62;
      }
      if(!frame.friends.length)label('暂无同玩且已上报数据的好友',18,y+24,14);
    }else if(frame.status==='album'||frame.status==='private'){
      box(14,y,362,40,'#e7ebd0');label('返回好友列表',24,y+26,14);
      hits.push({x:14,y,w:362,h:40,message:{type:'album-list'}});y+=54;
      avatar(frame.avatar,frame.name,18,y);label(frame.name,64,y+25,18);y+=52;
      if(frame.status==='private'){label('尚未开放藏品册',18,y+28,16);y+=70;}
      else{
        const s=frame.summary,p=palettes[s.theme]||palettes.original;
        label(`已点亮 ${s.items.length} 种 · ${THEMES[s.theme]}`,18,y,13);y+=20;
        function group(title,ids){
          box(14,y,362,34,p[0]);label(title,24,y+23,14,p[2]);y+=34;
          if(!ids.length){label('尚未选择代表藏品',24,y+28,13);y+=44;return;}
          for(let n=0;n<ids.length;n+=3){
            const row=ids.slice(n,n+3);box(14,y,362,124,p[0]);
            row.forEach((id,i)=>{
              const item=catalog.items.find(i=>i.id===id),grade=s.items.find(pair=>pair[0]===id)[1],x=22+i*118;
              box(x,y+4,110,112,p[2]);image(portraits[id],x+6,y+8,98,68);
              label(item.name,x+5,y+91,11,p[3],100);
              label(catalog.gradeNames[grade-1],x+5,y+107,10,p[3],100);
            });y+=124;
          }
          box(14,y,362,5,p[1]);y+=13;
        }
        group('代表藏品 · 最多三件',s.featured);
        for(const grade of [5,4,3,2,1]){
          const ids=s.items.filter(p=>p[1]===grade).map(p=>p[0]);
          if(ids.length)group(`公开藏品 · ${catalog.gradeNames[grade-1]}`,ids);
        }
        if(!s.items.length){label('还没有公开藏品',18,y+25,14);y+=60;}
      }
    }else label(frame.status==='loading'?'正在读取公开藏品册…':'藏品册暂不可用，请返回原榜单',18,y+24,14);
    total=y+50;ctx.restore();
  }
  function point(touch){
    // Host must forward canvas-local coordinates via album-touch when the
    // sharedCanvas is blitted into an offset/scaled rectangle.
    return {x:touch.x*width/canvas.width,y:touch.y*width/canvas.width};
  }
  function touch(message){
    if(!message||!Number.isFinite(message.x)||!Number.isFinite(message.y))return;
    const p=point(message);
    if(message.phase==='start')start={...p,offset};
    else if(message.phase==='move'&&start){
      offset=Math.max(0,Math.min(Math.max(0,total-height()),start.offset+start.y-p.y));draw();
    }else if(message.phase==='end'&&start){
      if(Math.abs(p.y-start.y)<8&&Math.abs(p.x-start.x)<8){
        const hit=hits.find(h=>p.x>=h.x&&p.x<=h.x+h.w&&p.y+offset>=h.y&&p.y+offset<=h.y+h.h);
        if(hit)send(hit.message);
      }
      start=null;
    }else if(message.phase==='cancel')start=null;
  }
  // No global touch listener: the main domain forwards only touches inside its
  // album rectangle, preventing accidental interaction with the underlying game.
  return {
    render(next){frame=next;offset=0;start=null;draw();},
    touch
  };
}
