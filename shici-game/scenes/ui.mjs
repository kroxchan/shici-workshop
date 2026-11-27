const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>1-(1-clamp(x))**3;
const font='"Kaiti SC","STKaiti","KaiTi",serif';
function box(c,x,y,w,h,r,fill='#fbf2da',stroke='#b88d59'){
  c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);
  c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);
  c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke();}
}
function text(c,value,x,y,size=16,color='#684d35',align='center'){
  c.font=`${size}px ${font}`;c.textAlign=align;c.fillStyle=color;c.fillText(String(value??''),x,y);
}
function wrap(c,value,x,y,width,size=15,color='#786044'){
  let line='',row=0;
  c.font=`${size}px ${font}`;
  for(const ch of String(value??'')){if(c.measureText(line+ch).width>width){text(c,line,x,y+row*23,size,color,'left');line='';row++;}line+=ch;}
  if(line)text(c,line,x,y+row*23,size,color,'left');
  return (row+1)*23;
}
export class GameUI{
  constructor(renderer,images,callbacks){
    this.renderer=renderer;this.images=images;this.callbacks=callbacks;this.targets=[];
    this.rewardPage=0;
  }
  image(c,name,x,y,w,h,alpha=1){
    const image=this.images[name];if(!image)return;
    c.save();c.globalAlpha*=alpha;c.drawImage(image,x,y,w,h);c.restore();
  }
  target(x,y,w,h,action){this.targets.push({x,y,w,h,action});}
  hit(x,y){
    for(let i=this.targets.length-1;i>=0;i--){const b=this.targets[i];if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)return b.action;}
    return null;
  }
  button(c,label,x,y,w=150,action,enabled=true,h=48){
    c.save();if(!enabled)c.globalAlpha=.45;
    box(c,x,y+3,w,h,9,'#9a7550','#825e3c');box(c,x,y,w,h,9,'#fbf3dc','#748e9b');
    box(c,x+4,y+4,w-8,h-8,6,null,'#afc2c6');
    text(c,label,x+w/2,y+h/2+6,18,'#355e78');c.restore();
    if(enabled)this.target(x,y,w,h,action);
  }
  header(c,title,s){
    box(c,14,92,362,75,10,'#faf0d6e8','#bc925d');
    text(c,title,195,126,27);text(c,`${s.data.wallet||0} 文 · 图鉴 ${s.data.points||0} 分`,195,151,14);
    this.button(c,'‹ 工坊',18,this.renderer.runtime.wechat?96:24,98,{type:'home'},true,44);
  }
  paper(c,x=14,y=181,w=362,h=625){
    box(c,x+2,y+5,w,h,12,'#9b7954');box(c,x,y,w,h,12,'#fbf3dc');
    box(c,x+5,y+5,w-10,h-10,9,null,'#e4cd9f');
  }
  home(b,f,s,t){
    this.image(b,'workshop-backdrop.jpg',0,0,390,844);
    const land=ease((s.opening-.38)/.35),drop=18*(1-land);
    b.save();b.translate(0,drop);b.globalAlpha=land;
    this.image(b,'home-subjects.png',0,0,390,844);this.warp(b,'home-subjects.png',t/1000,'head');b.restore();
    f.save();f.translate(0,drop);f.globalAlpha=land;
    this.image(f,'home-hands.png',0,0,390,844);this.warp(f,'home-hands.png',t/1000,'hand');
    this.image(f,'home-table-front.png',0,0,390,844);f.restore();
    this.image(f,'scroll-head.png',0,0,390,105);
    const controls=[
      ['cabinet-control.png',13.6,292,90,40,{type:'collection'}],
      ['market-control.png',281,290,98,40,{type:'markets'}],
      ['wallet-control.png',9.7,51,101,43,{type:'rewards'}],
      ['settings-control.png',335,this.renderer.runtime.wechat?100:52,47,47,{type:'sound'}],
      ['primary-control.png',73,641,253,89,{type:'repair'}]
    ];
    for(let i=0;i<controls.length;i++){
      const [name,x,y,w,h,a]=controls[i],p=ease((s.opening-(i<2?.48:.76))/.2);
      this.image(f,name,x,y+9*(1-p),w,h,p);if(p>.95)this.target(x,y,w,h,a);
      if(name==='wallet-control.png'&&p>.95){
        box(f,x+43,y+7,53,29,0,'#fbf4df',null);text(f,s.data.wallet||0,x+68,y+29,18,'#493c2b');
      }
    }
    box(f,126,756,138,35,7,'#fbf2dacc');text(f,`${s.data.wallet||0} 文`,195,779,19);
    const pending=(s.data.pending||[]).reduce((n,p)=>n+p.amount,0);
    if(pending)text(f,`待结算 ${pending} 文 · 消费后自动补入钱袋`,195,813,13);
    else if(s.data.active)text(f,s.data.active.completed?'旧物已修好，去拍卖':'桌上还有一件旧物',195,813,14);
    this.birds(f,t/1000);
  }
  warp(c,name,time,kind){
    const img=this.images[name];if(!img)return;
    const region=kind==='head'?{x:215,y:620,w:260,h:320,cx:345,cy:780,rx:130,ry:160,px:330,py:868}:
      {x:296,y:964,w:198,h:150,cx:398,cy:1040,rx:98,ry:75,px:354,py:1010};
    const point=(x,y)=>{
      const r=region,weight=Math.max(0,1-((x-r.cx)/r.rx)**2-((y-r.cy)/r.ry)**2)**2;
      const phase=time%6,stroke=phase>1.2&&phase<3.4?Math.sin((phase-1.2)/2.2*Math.PI)*Math.sin((phase-1.2)*Math.PI*2):0;
      const a=(kind==='head'?.065*Math.sin(time*Math.PI/3):.19*stroke)*weight,dx=x-r.px,dy=y-r.py;
      return {x:r.px+dx*Math.cos(a)-dy*Math.sin(a),y:r.py+dx*Math.sin(a)+dy*Math.cos(a)};
    };
    c.save();c.scale(390/946,844/2046);
    const tri=(a,b,d)=>{
      const pa=point(a.x,a.y),pb=point(b.x,b.y),pd=point(d.x,d.y);
      const den=(b.x-a.x)*(d.y-a.y)-(d.x-a.x)*(b.y-a.y);
      const aa=((pb.x-pa.x)*(d.y-a.y)-(pd.x-pa.x)*(b.y-a.y))/den,
        ac=((pd.x-pa.x)*(b.x-a.x)-(pb.x-pa.x)*(d.x-a.x))/den,
        ab=((pb.y-pa.y)*(d.y-a.y)-(pd.y-pa.y)*(b.y-a.y))/den,
        ad=((pd.y-pa.y)*(b.x-a.x)-(pb.y-pa.y)*(d.x-a.x))/den;
      c.save();c.beginPath();c.moveTo(pa.x,pa.y);c.lineTo(pb.x,pb.y);c.lineTo(pd.x,pd.y);c.closePath();c.clip();
      c.transform(aa,ab,ac,ad,pa.x-aa*a.x-ac*a.y,pa.y-ab*a.x-ad*a.y);
      c.drawImage(img,0,0,946,2046);c.restore();
    };
    const cols=8,rows=10;
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const x=region.x+col*region.w/cols,y=region.y+row*region.h/rows,w=region.w/cols,h=region.h/rows;
      const a={x,y},b={x:x+w,y},d={x,y:y+h},e={x:x+w,y:y+h};tri(a,b,e);tri(a,e,d);
    }c.restore();
  }
  birds(c,t){
    for(let i=0;i<2;i++){
      const p=(t*.032+i*.38)%1,x=-30+450*p,y=140+i*25+Math.sin(p*6.28)*28,wing=Math.sin(t*11+i)*7;
      c.save();c.translate(x,y);c.strokeStyle='#4d625c';c.lineWidth=2.5;c.lineCap='round';
      c.beginPath();c.moveTo(-11,-wing);c.quadraticCurveTo(-4,-2,0,1);c.quadraticCurveTo(4,-2,11,-wing);c.stroke();
      c.beginPath();c.moveTo(0,0);c.lineTo(0,7);c.lineTo(3,9);c.stroke();c.restore();
    }
  }
  markets(b,f,s){
    this.image(b,'market-courtyard.jpg',0,0,390,844);this.header(f,'去哪里淘旧物',s);
    for(let i=0;i<s.markets.length;i++){
      const m=s.markets[i],x=20+(i%2)*178,y=194+Math.floor(i/2)*274,open=s.data.unlocked.includes(m.id);
      box(f,x,y,172,258,12,'#fbf2d9e8');
      this.image(f,`venue-${i}.png`,x+7,y+9,158,146);
      text(f,m.name,x+86,y+169,19);text(f,`入场 ${m.entryCost} · 每包 ${m.price} 文`,x+86,y+194,12);
      this.button(f,open?'交钱入场':`${m.threshold} 文解锁`,x+12,y+210,148,{type:'enterMarket',id:m.id},open&&s.data.wallet>=m.totalCost,40);
    }
    text(f,'一张门票逛四摊，清洗后才揭晓品级',195,775,15);
  }
  market(b,f,s,t){
    const v=s.data.visit;if(!v){this.markets(b,f,s);return;}
    const m=s.markets.find(m=>m.id===v.marketId),index=v.stallIndex;
    this.image(b,'market-courtyard.jpg',0,0,390,844);this.header(f,m?.name||'旧物市场',s);
    this.image(b,`npc-${index}.png`,65,173+Math.sin(t/1800)*1.5,260,390);
    this.image(b,'market-table.png',0,377,390,345);
    const lots=s.data.stock[v.marketId]?.[index]||[];
    const category={CERAMIC:'ceramic',PAINTED_POTTERY:'pottery',JADE:'jade',BRONZE:'bronze'};
    for(let i=0;i<lots.length;i++){
      const lot=lots[i],item=s.items.find(x=>x.id===lot.itemId),x=28+i*114,y=442;
      this.image(f,`market-shards-${category[item?.category]||'ceramic'}.png`,x,y,105,87,lot.sold?.25:1);
      box(f,x+8,537,87,32,5);text(f,lot.sold?'已装入包':`${lot.price} 文`,x+51,559,16);
      if(!lot.sold)this.target(x,430,105,140,{type:'lot',id:lot.lotId});
    }
    text(f,`第 ${index+1} 摊 / 四摊 · 门票已付`,195,624,18);
    this.button(f,'下一摊 ›',207,679,161,{type:'nextStall'});
    this.button(f,'携包回工坊',22,679,167,{type:'leaveMarket'});
    if(s.selectedLot){
      const lot=lots.find(l=>l.lotId===s.selectedLot);if(!lot)return;
      f.fillStyle='#374b426d';f.fillRect(0,0,390,844);this.targets=[];
      this.paper(f,29,230,332,405);
      text(f,'这包旧碎片',195,276,25);
      this.image(f,'market-shards-ceramic.png',118,296,155,132);
      wrap(f,'表面覆着尘土，只能看出是一包完整的碎片。纹样、品级与身价，擦净之后才知道。',54,456,283,16);
      this.button(f,'放回摊上',46,565,137,{type:'closeLot'});
      this.button(f,`买下 ${lot.price} 文`,199,565,145,{type:'buy',id:lot.lotId},!s.data.active&&s.data.wallet>=lot.price);
    }
  }
  cabinet(c,s){
    box(c,24,214,338,491,3,'#a77147','#865531');box(c,34,244,312,380,2,'#9e704e');
    for(const y of [244,372,500])for(const x of [42,202]){
      box(c,x,y,142,107,1,'#b68a60');
      c.strokeStyle='#9b704c';c.lineWidth=.7;
      for(let line=0;line<4;line++){
        c.beginPath();c.moveTo(x+7,y+19+line*22);
        c.bezierCurveTo(x+46,y+17+line*22,x+91,y+22+line*22,x+135,y+18+line*22);c.stroke();
      }
    }
    for(const y of [226,351,479,607,681])box(c,24,y,338,14,2,'#ddb079');
    for(const x of [25,190,346])box(c,x,242,14,439,2,'#d5a16a');
    for(const x of [45,203]){box(c,x,630,139,45,2,'#dcad76');box(c,x+62,646,8,16,2,'#a67c48');}
    box(c,132,206,127,40,6,'#ecc893');text(c,`${s.gradeNames[s.selectedGrade-1]}架`,195,233,23);
    const entries=s.data.records.filter(r=>r.bestGrade===s.selectedGrade);
    const page=s.collectionPage||0;
    for(let i=0;i<6;i++){
      const r=entries[page*6+i],x=i%2?206:46,y=250+Math.floor(i/2)*128;
      if(r){
        const item=s.items.find(it=>it.id===r.itemId);
        this.image(c,`thumb-${r.itemId}_G${r.bestGrade}.jpg`,x+19,y+3,98,79);
        text(c,item?.name,x+66,y+91,15,'#fff3d5');
        text(c,`在藏${r.held} 售出${r.sold} 历史${r.total}`,x+66,y+109,10,'#fff3d5');
        this.target(x,y,137,116,{type:'detail',id:r.itemId});
      }else{ text(c,'等一件有缘旧物',x+66,y+58,14,'#edcda0');}
    }
    if(entries.length>6){
      this.button(c,page?'‹ 上一页':'下一页 ›',240,724,123,{type:'collectionPage',page:page?0:1},true,44);
    }
  }
  collection(b,f,s){
    this.image(b,'workshop-backdrop.jpg',0,0,390,844,.25);b.fillStyle='#faf0d9a8';b.fillRect(0,0,390,844);
    this.header(f,'修复藏品室',s);this.cabinet(f,s);
    for(let g=1;g<=5;g++)this.button(f,s.gradeNames[g-1],12+(g-1)*76,740,69,{type:'grade',n:g},true,44);
    this.button(f,'图鉴成就 · 领奖',95,792,200,{type:'rewards'},true,42);
  }
  rewards(b,f,s){
    this.image(b,'workshop-backdrop.jpg',0,0,390,844,.18);this.header(f,'修复图鉴 · 成就',s);this.paper(f);
    const rows=s.rewards||[],page=s.rewardPage||0;
    for(let i=0;i<6;i++){
      const r=rows[page*6+i];if(!r)break;const y=198+i*86;
      box(f,27,y,336,78,7,'#fff8e6','#d7c394');
      const art=r.assets?.[0];if(art)this.image(f,`reward-${art}.png`,35,y+8,53,58);
      const left=art?96:39;
      text(f,r.name||r.title,left,y+25,17,'#684d35','left');
      text(f,r.threshold?`${r.threshold} 分 · ${r.coins} 文`:`${r.coins?`${r.coins} 文`:'陈列主题'} · ${r.claimed?'已领取':r.ready?'已达成':'待修复'}`,left,y+53,13,'#917454','left');
      this.button(f,r.claimed?'已领':r.ready?'领取':'未达成',265,y+15,85,{type:'claim',id:r.id},r.ready&&!r.claimed,46);
    }
    this.button(f,'‹ 上页',29,736,101,{type:'rewardPage',page:Math.max(0,page-1)},page>0,44);
    this.button(f,'一键领奖',144,736,101,{type:'claimAll'},rows.some(r=>r.ready&&!r.claimed),44);
    this.button(f,'下页 ›',259,736,101,{type:'rewardPage',page:page+1},(page+1)*6<rows.length,44);
  }
  repair(b,f,s,t){
    this.image(b,'worktable.jpg',0,0,390,844);
    const step=s.session?.step||'collect';
    const names={collect:'拾取归盘',clean:'清洗揭晓',assemble:'自由拼接',fill:'沿缝填补',scrape:'刮平收整',polish:'表面收整',finished:'旧物新生'};
    const notes={collect:'点取桌上的碎片，收进木托盘',clean:'来回擦洗，松手后翻到尚未洗净的一面',assemble:'第一片随处放，依纹样与断口试合',fill:'沿着实际接缝涂上修补材料',scrape:'沿填补过的缝，轻轻刮平',polish:'来回收整表面，翻转检查每一面',finished:'拖动转一圈，翻面看看底款'};
    this.header(f,names[step],s);
    text(f,notes[step],195,199,15);
    if(step==='clean'){
      text(f,`第 ${s.session.active+1} / ${s.session.geometry.pieces.length} 片 · ${Math.round(s.session.progress*100)}%`,195,688,19);
      this.button(f,'翻看另一面',98,721,195,{type:'turn'});
    }else if(['polish','fill','scrape'].includes(step)){
      text(f,`收整 ${Math.round(s.session.progress*100)}%`,195,685,18);
      this.button(f,'转向另一侧',30,725,156,{type:'turn'});
      this.button(f,'翻看底面',204,725,156,{type:'flip'});
    }else if(step==='finished'){
      const a=s.data.active,item=s.items.find(i=>i.id===s.session.geometry.id);
      text(f,`${item?.name} · ${s.gradeNames[s.session.geometry.grade-1]}`,195,683,23);
      this.button(f,'收入图鉴 · 看奖励',24,726,187,{type:'rewards'});
      this.button(f,'带去拍卖',226,726,140,{type:'auction'});
      this.button(f,'翻面',150,784,90,{type:'flip'},true,40);
    }else text(f,step==='assemble'?'没有底图，拼好的部分也可以整组移动':'碎片归盘后，工具会自动换好',195,711,15);
    if(s.pointer?.working)this.tool(f,s.pointer,step,t);
  }
  tool(c,p,step,t){
    const power=clamp((p.speed||0)/900);c.save();c.translate(p.x,p.y);c.rotate(-.45);
    if(step==='polish'){box(c,-31,-23,62,43,9,'#f3e7ce','#bda67f');}
    else{
      box(c,-6,-99,12,78,4,'#bc8c52','#745333');
      box(c,-12,-26,24,14,2,'#869c90','#556d67');
      c.save();c.transform(1,0,power*.36,1,0,0);box(c,-15,-13,30,26,4,step==='scrape'?'#aeb8af':'#d7c18c','#8d7955');c.restore();
      for(let i=0;i<5;i++){c.strokeStyle='#a18a5e';c.beginPath();c.moveTo(-10+i*5,-9);c.lineTo(-10+i*5+power*8,11);c.stroke();}
    }
    for(let i=0;i<7;i++){const phase=(t/230+i*.41)%1;c.fillStyle=step==='clean'?'#c2baa0aa':'#e1d4b4';c.fillRect(Math.sin(i*2.1)*phase*(13+power*25),phase*(15+power*22),2,2);}
    c.restore();
  }
  detail(b,f,s){
    this.image(b,'worktable.jpg',0,0,390,844);this.header(f,'修复档案',s);
    const r=s.selectedRecord,item=s.items.find(i=>i.id===r?.itemId);if(!item)return;
    text(f,`${item.name} · ${s.gradeNames[r.bestGrade-1]}`,195,195,22);
    text(f,`在藏 ${r.held} · 售出 ${r.sold} · 历史修复 ${r.total}`,195,653,17);
    wrap(f,item.knowledge,26,695,338,15);
    this.button(f,'翻面看细节',30,784,158,{type:'flip'},true,44);
    this.button(f,'回藏品室',205,784,155,{type:'collection'},true,44);
  }
  auction(b,f,s){
    this.image(b,'worktable.jpg',0,0,390,844);this.header(f,'旧物拍卖',s);
    const item=s.items.find(i=>i.id===s.session?.geometry.id);
    text(f,item?.name||'修好的旧物',195,197,23);
    box(f,16,572,358,65,8,'#fbf2daef');
    const bid=s.bids.at(-1);
    text(f,bid?`买家 ${Number(bid.buyer)+1} 出价 ${bid.amount||bid.price} 文`:`近期同类成交 ${s.valuation?.join(' ～ ')||'40 ～ 44'} 文`,195,596,19);
    text(f,s.buyerReasons?.[0]||'修复发现的器形与纹样，是买家出价的依据',195,621,12);
    if(s.auctionResult){
      text(f,s.auctionResult.sold?`落槌成交 ${s.auctionResult.price} 文`:'这一轮流拍了',195,677,26);
      this.button(f,s.auctionResult.sold?'再去淘一件':'免费调整底价',91,716,208,{type:s.auctionResult.sold?'markets':'retryAuction'});
      this.button(f,'回工坊',116,780,158,{type:'home'},true,42);return;
    }
    text(f,`底价 ${s.reserve} 文`,195,664,24);
    for(let i=0;i<10;i++)this.button(f,String(i),15+(i%5)*73,686+Math.floor(i/5)*47,65,{type:'digit',n:i},!s.auctionRunning,40);
    this.button(f,'退一位',20,788,110,{type:'backspace'},!s.auctionRunning,42);
    this.button(f,s.auctionRunning?'竞价中…':'开始拍卖',145,788,225,{type:'submitAuction'},!s.auctionRunning,42);
  }
  draw(s,t,dt){
    const b=this.renderer.background.ctx,f=this.renderer.foreground.ctx;
    b.clearRect(0,0,390,844);f.clearRect(0,0,390,844);this.targets=[];
    b.fillStyle='#f6edd5';b.fillRect(0,0,390,844);
    switch(s.scene){
      case 'home':this.home(b,f,s,t);break;
      case 'markets':this.markets(b,f,s);break;
      case 'market':this.market(b,f,s,t);break;
      case 'collection':this.collection(b,f,s);break;
      case 'rewards':this.rewards(b,f,s);break;
      case 'repair':this.repair(b,f,s,t);break;
      case 'detail':this.detail(b,f,s);break;
      case 'auction':this.auction(b,f,s);break;
    }
    if(s.scene==='home'&&s.opening<1){
      const p=ease((s.opening-.12)/.51),top=357*(1-p),bottom=457+(870-457)*p;
      f.fillStyle='#f6edd5';f.fillRect(0,0,390,top);f.fillRect(0,bottom,390,844-bottom);
      this.image(f,'scroll-head.png',0,top,390,105);
      this.image(f,'scroll-roller.png',0,bottom,390,25,1-p);
      this.targets=[];
    }
    if(s.transition){
      f.fillStyle='#f6edd5';f.fillRect(0,0,390,844);this.image(f,'scroll-roller.png',0,390,390,25);this.targets=[];
    }
    if(s.loading){box(f,77,376,236,74,10,'#fbf1d9ee');text(f,'正在打开碎片盒…',195,420,23);this.targets=[];}
    if(s.toast){box(f,19,100,352,62,9,'#fbf5e8f2');wrap(f,s.toast,33,127,324,15);}
  }
}
