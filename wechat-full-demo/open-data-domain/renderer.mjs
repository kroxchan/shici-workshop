import {THEMES} from './summary.mjs';
import {catalog,portraits} from './catalog.mjs';

const text={
  loading:'正在读取好友数据…',empty:'暂无同玩且已上报数据的好友',
  'permission-denied':'未获好友访问权限，请在设置中开启',
  'permission-unknown':'请由主界面授权访问微信朋友关系',
  'privacy-unavailable':'微信隐私指引尚未允许好友接口',
  'network-error':'好友数据暂不可用，请重试',
  timeout:'读取超时，请重试',unsupported:'当前微信暂不支持好友接口',
  'invalid-data':'好友数据格式无效，请重试'
};
export function createFriendsRenderer(wx,canvas,dispatch) {
  const ctx=canvas.getContext('2d'),images=new Map();
  let frame={status:'hidden'},offset=0,total=0,hits=[],start=null,imageEpoch=0;
  const width=390,height=()=>canvas.width>0?canvas.height*width/canvas.width:844;
  const viewport=()=>Math.max(1,height()-(frame.status==='ranking'?94:0));
  const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  const label=(v,x,y,size=14,color='#5c4935',max=width-x-14)=>{
    ctx.font=`${size}px sans-serif`;ctx.fillStyle=color;ctx.fillText(String(v),x,y,max);
  };
  function image(url,x,y,w,h,avatar=false) {
    if (!url) return false;
    let entry=images.get(url);
    if (!entry) {
      if (images.size>=64) {
        const oldest=images.keys().next().value;
        const old=images.get(oldest);old.img.onload=null;old.img.onerror=null;images.delete(oldest);
      }
      try {
        const img=wx.createImage(),epoch=imageEpoch;
        entry={img,ready:false};images.set(url,entry);
        img.onload=()=>{
          if (epoch!==imageEpoch || images.get(url)!==entry || frame.status==='hidden') return;
          entry.ready=true;draw();
        };
        img.onerror=()=>{entry.failed=true;};
        img.src=url;
      } catch { return false; }
    }
    if (!entry.ready || !entry.img.width || !entry.img.height) return false;
    if (avatar) {
      ctx.save();ctx.beginPath();ctx.arc(x+w/2,y+h/2,w/2,0,Math.PI*2);ctx.clip();
    }
    const scale=Math.min(w/entry.img.width,h/entry.img.height);
    ctx.drawImage(entry.img,x+(w-entry.img.width*scale)/2,y+(h-entry.img.height*scale)/2,
      entry.img.width*scale,entry.img.height*scale);
    if (avatar) ctx.restore();
    return true;
  }
  function identity(r,x,y) {
    box(x,y,32,32,'#e8dfc9');
    label('?',x+11,y+23,16);
    image(r.avatar,x,y,32,32,true);
    label(r.name||'昵称不可用',x+44,y+22,15,'#5c4935',200);
  }
  function button(title,x,y,w,action) {
    box(x,y,w,34,'#e6dcc2');label(title,x+10,y+23,13,'#5c4935',w-16);
    hits.push({x,y,w,h:34,action});
  }
  function draw() {
    ctx.setTransform(canvas.width/width,0,0,canvas.width/width,0,0);
    ctx.clearRect(0,0,width,height());hits=[];
    if (frame.status==='hidden') return;
    box(0,0,width,height(),'#fff5df');
    ctx.save();ctx.beginPath();ctx.rect(0,0,width,viewport());ctx.clip();ctx.translate(0,-offset);
    label(frame.status==='album'?'好友公开藏品册':'微信好友榜',18,32,20);
    label('累计拍卖成交额 · 文 · 公开留影只读',18,54,12);
    let y=72;
    if (frame.status==='ranking' || frame.status==='albums') {
      button('成交榜',14,y,100,{type:'view',view:'ranking'});
      button('公开藏品册',124,y,136,{type:'view',view:'albums'});
      button('刷新',270,y,106,{type:'refresh'});y+=48;
      const rows=frame.status==='ranking'?frame.rows:frame.albums;
      for (const r of rows) {
        box(14,y,362,64,'#f1e7cf');
        if (frame.status==='ranking') label(r.rank,22,y+36,18);
        identity(r,frame.status==='ranking'?52:24,y+10);
        if (frame.status==='ranking') label(r.score.total+' 文',96,y+54,12,'#805b33',240);
        label('藏品册',315,y+33,11,'#805b33',55);
        hits.push({x:14,y,w:362,h:64,action:{type:'open',openid:r.openid}});y+=72;
      }
      if (!rows.length) { label(text.empty,18,y+22,14);y+=50; }
      label('以好友最近一次主动同步为准',18,y+20,12);y+=42;
    } else if (frame.status==='album') {
      button('返回好友列表',14,y,180,{type:'view',view:frame.returnView});
      y+=48;identity(frame.friend,18,y);y+=48;
      const s=frame.friend.summary;
      if (!s) { label('尚未开放藏品册',18,y+26,16);y+=72; }
      else {
        label(THEMES[s.theme]+' · '+s.items.length+' 种已点亮',18,y+10,13);
        y+=30;
        const pages=[];
        if (s.featured.length) pages.push({title:'代表藏品',pairs:s.featured.map(id=>s.items.find(p=>p[0]===id))});
        for (const grade of [5,4,3,2,1]) {
          const pairs=s.items.filter(p=>p[1]===grade);
          for (let i=0;i<pairs.length;i+=6)
            pages.push({title:catalog.gradeNames[grade-1]+' · 公开藏品',pairs:pairs.slice(i,i+6)});
        }
        if (!pages.length) { label('还没有公开藏品',18,y+24,14);y+=60; }
        for (const page of pages) {
          label(page.title,18,y+16,15);y+=26;
          // Same v5 cabinet geometry: six fixed slots, no invented inventory/condition.
          image('open-data-domain/cabinets/'+s.theme+(s.theme==='original'?'.jpg':'.png'),0,y,390,500);
          page.pairs.forEach(([id,grade],i)=>{
            const x=i%2?201:44,sy=y+34+Math.floor(i/2)*128;
            const item=catalog.items.find(p=>p.id===id);
            image(portraits[id],x+14,sy+1,117,84);
            label(item.name,x+6,sy+118,11,'#5c4935',132);
            label(catalog.gradeNames[grade-1],x+99,sy+99,10,'#5c4935',44);
          });
          label(THEMES[s.theme],147,y+23,12,'#5c4935',100);
          y+=500;
        }
      }
      label('公开摘要不含数量、品相、交易或领奖',18,y+18,12);y+=40;
    } else {
      label(text[frame.status]||text['network-error'],18,y+30,14);y+=68;
      if (!['permission-denied','permission-unknown','unsupported'].includes(frame.status)) {
        button('重试读取',14,y,160,{type:'refresh'});y+=48;
      }
    }
    total=y+16;ctx.restore();
    if (frame.status==='ranking') {
      const footer=height()-94;
      box(14,footer,362,94,'#e5e8d0');
      if (frame.self) {
        label('我的排名 '+frame.self.rank,24,footer+23,14);
        identity(frame.self,24,footer+32);
        label(frame.self.score.total+' 文',238,footer+54,12,'#805b33',125);
      } else label('我的排名未上报或暂不可用',24,footer+40,14);
      label('以最近一次主动同步为准',24,footer+80,11);
    }
    offset=Math.min(offset,Math.max(0,total-viewport()));
  }
  function clearImages() {
    imageEpoch++;
    for (const e of images.values()) { e.img.onload=null;e.img.onerror=null; }
    images.clear();
  }
  return {
    render(next) {
      if (next.status==='hidden' || !['ranking','albums','album'].includes(next.status)) clearImages();
      frame=next;offset=0;start=null;draw();
    },
    resize(){offset=0;start=null;draw();},
    touch(m) {
      if (frame.status==='hidden' || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
      const p={x:m.x*width/canvas.width,y:m.y*width/canvas.width};
      if (m.phase!=='move' && (p.y<0 || p.y>=viewport() || p.x<0 || p.x>width)) {
        start=null;return;
      }
      if (m.phase==='start') start={...p,offset,moved:false};
      else if (m.phase==='move' && start) {
        if (Math.hypot(p.x-start.x,p.y-start.y)>8) start.moved=true;
        offset=Math.max(0,Math.min(Math.max(0,total-viewport()),start.offset+start.y-p.y));draw();
      } else if (m.phase==='end' && start) {
        const tapped=!start.moved && Math.hypot(p.x-start.x,p.y-start.y)<8;start=null;
        if (tapped) {
          const hit=hits.find(h=>p.x>=h.x && p.x<=h.x+h.w && p.y+offset>=h.y && p.y+offset<=h.y+h.h);
          if (hit) dispatch(hit.action);
        }
      } else if (m.phase==='cancel') start=null;
    }
  };
}
