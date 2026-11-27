(function () {
  'use strict';
  const M=window.RestorationModel, A=window.RestorationArt, P=A.P;
  const canvas=document.getElementById('game') || document.createElement('canvas');
  if(!canvas.parentNode) document.body.appendChild(canvas);
  canvas.id='game';canvas.tabIndex=0;canvas.style.touchAction='none';
  canvas.setAttribute('aria-label','拾瓷工坊：拖动擦洗碎片、拼接、修补、抛光，然后拍卖。');
  const g=canvas.getContext('2d');
  const KEY='repair-demo-v1';
  let raw=null, storageError=false;
  try{raw=localStorage.getItem(KEY);}catch(_){storageError=true;}
  let s=M.restore(raw)||M.createState(), started=!!M.restore(raw);
  let time=0,last=0,fps=60,fpsTime=0,fpsFrames=0,view='work',preview=null;
  let selectedKind=0,priceText='',buttons=[],focus=-1,history=[],hint=null;
  let toast='',toastUntil=0,drag=null,pointer=null,strokeStage=null,lastPoint=null;
  let activePointerId=null;
  let auctionClock=0,auctionSpeed=0.7,afterCompare=false,autoDone=false,autoCursor=0;
  let fit=1,offsetX=0,offsetY=0,dpr=1;
  let audio=null, soundTime=0;
  const dust=[];
  const buyers=['纹样藏家','窑印收藏家','器物爱好者'];
  const reasons=['喜欢完整的花卉纹样','留意清洗后发现的印记','欣赏器形与完整修复'];
  const labels={collect:['拾起，第一片','把碎片拖入下方托盘，看看里面藏着什么。'],
    clean:['先把它，洗干净','按住软毛刷，慢慢刷掉碎片上的浮土。'],
    assemble:['让纹样，连起来','拖动碎片，旋转方向，沿着边缘慢慢试合。'],
    fill:['一条缝，也认真修','沿着裂缝填入修补材料，补全它的轮廓。'],
    scrape:['把修补处，收平整','沿着浅色接缝轻轻刮平多余的材料。'],
    polish:['最后，让它发光','来回抛光，让修补后的哑光表面变平顺。'],
    finished:['修好了，好好看看','从一堆碎片，变成一件值得留下的器物。'],
    auction:['你的手作，有人喜欢','听听买家的理由，看看它最终会值多少。'],
    sold:['落槌，新的机会','用这次的收益，去找下一件值得修的东西。']};
  const motionPreference=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced=!!(motionPreference&&motionPreference.matches);
  const motion=window.RestorationMotion.create(reduced);
  const scene=document.createElement('canvas'),sceneG=scene.getContext('2d');
  let sceneKey='',sceneInfo=null,transition=null,stageBorn=0,lastInput=0,finishBorn=-10,bidBorn=-10;
  let effects=[],flies=[],displayBalance=s.balance,motionEvents=0;
  const toolNames={clean:'软毛刷',fill:'修补笔',scrape:'刮平刀',polish:'抛光布'};
  function changeMotionPreference(e){
    reduced=!!e.matches;motion.setReduced(reduced);
    if(reduced){transition=null;flies=[];effects=[];dust.length=0;}
  }
  if(motionPreference){
    if(motionPreference.addEventListener)motionPreference.addEventListener('change',changeMotionPreference);
    else if(motionPreference.addListener)motionPreference.addListener(changeMotionPreference);
  }
  function updateProgress(){
    motion.to('progress',motion.value('progress')||{value:0},{value:M.progress(s)},.2);
  }
  function nextUnjoined(){
    const next=s.artifact.pieces.find(p=>!p.joined);
    if(next)s.selected=next.id;
  }
  function burst(x,y,color=P.gold,count=12){
    if(reduced)return;
    for(let i=0;i<count;i++){
      const a=i/count*Math.PI*2;
      effects.push({x,y,vx:Math.cos(a)*(35+Math.random()*40),vy:Math.sin(a)*50-20,life:1,color,size:2+Math.random()*2});
    }
  }
  function flyShard(id,from,to,mask,duration=.5){
    if(reduced)return;
    const key='fly-'+time+'-'+id;
    motion.to(key,from,to,duration);
    flies.push({key,id,kind:s.artifact.kind,mask,born:time,duration});
    motionEvents++;
  }
  function piecePose(p,scale){
    const key='piece-'+p.id;
    return motion.active(key)?motion.value(key):{...p,scale};
  }
  function drawPiece(p,scale,mask,selected){
    const pose=drag&&drag.id===p.id?{...p,scale}:piecePose(p,scale);
    if(drag&&drag.id===p.id&&motion.active('turn'))pose.angle=motion.value('turn').angle;
    A.shard(g,s.artifact.kind,p.id,pose,pose.scale,mask,selected);
  }
  function notice(message){toast=message;toastUntil=time+2.6;}
  if(raw&&!started) notice('上次存档无法读取，已开始新的一批碎片。');
  if(storageError) notice('本地存储不可用，本次进度仅保留在当前窗口。');
  function save(){
    try{localStorage.setItem(KEY,JSON.stringify(s));}
    catch(_){if(!storageError){storageError=true;notice('存储空间不可用，请保持当前窗口开启。');}}
  }
  function feedback(type='tap'){
    if(s.muted)return;
    try{
      if(!audio){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;audio=new C();}
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      if(time-soundTime<0.08)return;soundTime=time;
      const rate=audio.sampleRate,n=Math.floor(rate*(type==='brush'?0.045:0.12));
      const buffer=audio.createBuffer(1,n,rate),data=buffer.getChannelData(0);
      const frequency=type==='snap'?690:type==='finish'?830:360;
      for(let i=0;i<n;i++){
        const envelope=Math.sin(i/n*Math.PI)*(1-i/n);
        data[i]=(type==='brush'?(Math.random()-0.5)*0.024:Math.sin(i/rate*frequency*Math.PI*2)*0.07)*envelope;
      }
      const source=audio.createBufferSource();source.buffer=buffer;source.connect(audio.destination);source.start();
    }catch(_){}
  }
  function resize(){
    const w=window.innerWidth||390,h=window.innerHeight||844;
    fit=Math.min(w/390,h/844);offsetX=(w-390*fit)/2;offsetY=(h-844*fit)/2;
    dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    canvas.style.width=w+'px';canvas.style.height=h+'px';
  }
  window.addEventListener('resize',resize);resize();
  function button(label,x,y,w,h,action,style='green',disabled=false){
    const index=buttons.length;buttons.push({label,x,y,w,h,action,disabled});
    g.save();A.round(g,x,y,w,h,style==='small'?8:13);
    g.fillStyle=disabled?'#d9dccf':style==='green'?P.green:style==='white'?'#faf8f0':'#e6e8dd';
    g.fill();g.strokeStyle=focus===index?P.gold:style==='white'?P.line:'rgba(255,255,255,.08)';
    g.lineWidth=focus===index?2:1;g.stroke();
    A.text(g,label,x+w/2,y+h/2,style==='small'?11:14,disabled?'#8e9487':style==='green'?'#fffdf1':P.ink,'center');
    g.restore();
  }
  function header(){
    A.text(g,'拾瓷工坊',25,106,25,P.ink,'left',true);
    g.fillStyle='#e8e6d8';A.round(g,261,88,105,34,17);g.fill();
    g.strokeStyle=P.gold;g.lineWidth=1.3;g.beginPath();g.arc(279,105,7,0,Math.PI*2);g.stroke();
    A.text(g,'文',279,105,8,P.gold,'center');A.text(g,Math.round(displayBalance),352,105,16,P.ink,'right');
    A.text(g,`${M.KINDS[s.artifact.kind].name} · 第${String(s.artifact.id).padStart(2,'0')}件`,25,135,12,P.muted);
    if(started)button('···',316,130,49,28,()=>{view='menu';},'small');
  }
  function steps(){
    const group={collect:0,clean:1,assemble:2,fill:3,scrape:3,polish:4,finished:4,auction:5,sold:5}[s.stage];
    for(let i=0;i<6;i++){
      g.fillStyle=i<=group?P.gold:'#d8d9cc';A.round(g,144+i*18,174,12,3,1.5);g.fill();
    }
  }
  function meter(value,label){
    const visual=motion.value('progress');
    const v=visual?visual.value:value;
    g.fillStyle='rgba(255,255,255,.16)';A.round(g,78,557,234,4,2);g.fill();
    if(v>0){g.fillStyle='#d8bb76';A.round(g,78,557,234*v,4,2);g.fill();}
    A.text(g,label,195,583,11,'#d3ddcc','center');
  }
  function cleanPosition(){return {x:195,y:406,angle:-8};}
  function cleanPose(){
    return motion.active('clean-in')?motion.value('clean-in'):{...cleanPosition(),scale:1.65};
  }
  function fromScreen(x,y,p,scale,kind,id){
    const c=M.geometry(kind).pieces[id].centroid,a=-p.angle*Math.PI/180;
    const dx=(x-p.x)/scale,dy=(y-p.y)/scale;
    return {x:dx*Math.cos(a)-dy*Math.sin(a)+c.x,y:dx*Math.sin(a)+dy*Math.cos(a)+c.y};
  }
  function toScreen(point,p,scale,kind,id){
    const c=M.geometry(kind).pieces[id].centroid,a=p.angle*Math.PI/180;
    const x=(point.x-c.x)*scale,y=(point.y-c.y)*scale;
    return {x:p.x+x*Math.cos(a)-y*Math.sin(a),y:p.y+x*Math.sin(a)+y*Math.cos(a)};
  }
  function shardScale(p){return s.stage==='collect'?(drag&&drag.id===p.id?.73:.62):(drag&&drag.id===p.id?1:p.y>600?0.58:1);}
  function drawTray(){
    const picking=s.stage==='collect';
    A.text(g,picking?'收进托盘':'洗净后，自动换下一片',195,626,11,P.muted,'center');
    g.fillStyle='#e2ddce';A.round(g,20,644,350,77,19);g.fill();
    g.strokeStyle='#cec4af';g.lineWidth=1;g.stroke();
    const pieces=s.artifact.pieces;
    pieces.forEach((p,i)=>{
      const x=27+i*56;
      if(s.selected===i&&!picking){g.fillStyle='rgba(66,98,78,.09)';A.round(g,x,649,51,64,12);g.fill();}
      if(p.picked)A.shard(g,s.artifact.kind,i,{x:x+25,y:674,angle:0},0.28,p.clean);
      else {g.strokeStyle='#bdb59e';g.beginPath();g.arc(x+25,675,13,0,Math.PI*2);g.stroke();}
      if(p.clean.every(Boolean))A.text(g,'✓',x+25,705,10,P.green,'center');
    });
  }
  function drawWork(){
    A.background(g);header();steps();
    const [title,instruction]=labels[s.stage];
    A.text(g,title.replace(/，/g,''),195,215,23,P.ink,'center',true);
    if(s.stage==='collect'){
      s.artifact.pieces.filter(p=>!p.picked).forEach(p=>drawPiece(p,shardScale(p),p.clean,drag&&drag.id===p.id));
      meter(M.progress(s),`已拾起 ${s.artifact.pieces.filter(p=>p.picked).length} / 6 片`);drawTray();
      A.text(g,'点一下拾起 · 也可以拖进托盘',195,785,13,P.ink,'center');
    }else if(s.stage==='clean'){
      const p=s.artifact.pieces[s.selected];
      const pose=cleanPose();
      A.shard(g,s.artifact.kind,p.id,pose,pose.scale,p.clean,true);
      A.text(g,`${p.id+1} / 6`,337,275,11,'#cbd7c6','right');
      meter(M.progress(s),p.clean.every(Boolean)?'这一片已洗净，选下一片继续。':`浮土正在褪去 · ${Math.round(M.progress(s)*100)}%`);
      drawTray();
      drawToolDock(instruction);
    }else if(s.stage==='assemble'){
      g.save();g.translate(s.group.x,s.group.y);g.globalAlpha=0.13;
      g.drawImage(A.plate(s.artifact.kind),-160,-160,320,320);g.restore();
      s.artifact.pieces.filter(p=>p.joined).forEach(p=>drawPiece(p,1,null,false));
      s.artifact.pieces.filter(p=>!p.joined&&(!drag||drag.id!==p.id)).forEach(p=>drawPiece(p,shardScale(p),null,false));
      if(drag&&!drag.group){
        const p=s.artifact.pieces[drag.id],c=M.geometry(s.artifact.kind).pieces[p.id].centroid;
        const tx=s.group.x+c.x,ty=s.group.y+c.y,near=Math.hypot(p.x-tx,p.y-ty)<70;
        if(near){g.strokeStyle='#e3c477';g.lineWidth=2;g.beginPath();g.arc(tx,ty,26+Math.sin(time*8)*2,0,Math.PI*2);g.stroke();}
        drawPiece(p,1,null,true);
      }
      meter(M.progress(s),`已拼合 ${s.artifact.pieces.filter(p=>p.joined).length} / 6 片`);
      A.text(g,'拖到吻合的边缘，靠近时自动转正',195,783,12,P.ink,'center');
      button('提示',311,744,54,25,findHint,'small');
    }else{
      if(afterCompare&&s.stage==='finished'){
        s.artifact.pieces.forEach((p,i)=>A.shard(g,s.artifact.kind,i,{x:88+i%3*107,y:339+Math.floor(i/3)*127,angle:[30,-60,90,-30,60,-90][i]},0.62,M.geometry(s.artifact.kind).pieces[i].cells.map(()=>false)));
      }else{
        const elapsed=time-finishBorn;
        const lift=!reduced&&['finished','sold'].includes(s.stage)&&elapsed<1.1?Math.sin(elapsed/1.1*Math.PI)*.07:0;
        g.save();g.translate(195,404);g.scale(1+lift,1+lift);g.translate(-195,-404);
        A.repaired(g,s,reduced?0:time,pointer);g.restore();
        if(!reduced&&s.stage==='finished'&&elapsed<1.1){
          g.globalAlpha=(1-elapsed/1.1)*.65;g.strokeStyle='#e8d5a3';g.lineWidth=2;
          g.beginPath();g.arc(195,404,140+elapsed*23,0,Math.PI*2);g.stroke();g.globalAlpha=1;
        }
      }
      if(['fill','scrape','polish'].includes(s.stage)){
        const name={fill:'修补笔',scrape:'刮平刀',polish:'抛光布'}[s.stage];
        meter(M.progress(s),`${name} · ${Math.round(M.progress(s)*100)}%`);
        drawToolDock(instruction);
      }else if(s.stage==='finished'){
        if(s.auction&&s.auction.settled&&!s.auction.price){
          A.text(g,'这次底价偏高，买家没有出价。',195,633,14,P.ink,'center');
          A.text(g,'器物还在，改个底价再试一次。',195,658,12,P.muted,'center');
        }else{
          A.text(g,M.KINDS[s.artifact.kind].tag,195,627,20,P.ink,'center',true);
          A.text(g,'纹样完整 · '+M.KINDS[s.artifact.kind].mark,195,656,12,P.muted,'center');
        }
        button(afterCompare?'看修好后':'看看修复前',123,689,144,30,()=>{afterCompare=!afterCompare;},'small');
        button('为它定价，送去拍卖',25,765,340,46,openAuction);
      }else if(s.stage==='auction'){
        const a=s.auction,index=Math.min(a.shown||0,a.bids.length);
        const bid=a.bids[index-1];
        A.text(g,bid?'当前最高报价':'正在等待第一位买家',195,626,12,P.muted,'center');
        g.save();g.translate(195,662);const bump=reduced?1:1+Math.sin(Math.min(1,(time-bidBorn)/.3)*Math.PI)*.13;g.scale(bump,bump);
        A.text(g,bid?`${bid.price} 文`:'—',0,0,32,P.ink,'center',true);g.restore();
        for(let i=0;i<3;i++){
          const x=88+i*107,active=bid&&bid.buyer===i;
          g.fillStyle=active?'#d9bb79':'#e0e1d5';g.beginPath();g.arc(x,716,17,0,Math.PI*2);g.fill();
          A.text(g,['花','印','器'][i],x,716,13,active?P.ink:P.muted,'center',true);
          A.text(g,buyers[i],x,744,9,P.muted,'center');
        }
        A.text(g,bid?reasons[bid.buyer]:'底价 '+a.reserve+' 文',195,608,11,P.muted,'center');
        button('加速看完',25,765,340,46,()=>{auctionSpeed=0.12;},'white');
      }else{
        const r=s.records.find(r=>r.id===s.artifact.id);
        A.text(g,'成交 '+r.price+' 文',195,628,28,P.ink,'center',true);
        A.text(g,`购入 ${r.cost} 文  ·  本件收益 ${r.price-r.cost>=0?'+':''}${r.price-r.cost} 文`,195,665,13,P.muted,'center');
        A.text(g,s.unlocked?'雅集已开放，那里有新的纹样。':'下一件，会是什么模样？',195,704,12,P.green,'center');
        button('去市场，挑下一批碎片',25,765,340,46,()=>{view='market';});
      }
    }
    if(hint&&hint.until>time&&view==='work'){
      g.strokeStyle=P.gold;g.lineWidth=2;g.setLineDash([4,4]);g.beginPath();g.arc(hint.x,hint.y,24,0,Math.PI*2);g.stroke();g.setLineDash([]);
    }
    if(pointer&&['clean','fill','scrape','polish'].includes(s.stage))A.tool(g,pointer.x,pointer.y,s.stage,true);
    dust.forEach(p=>{g.globalAlpha=p.life;g.fillStyle=p.color;g.beginPath();g.arc(p.x,p.y,p.size,0,Math.PI*2);g.fill();});g.globalAlpha=1;
  }
  function drawToolDock(instruction){
    const tool=toolNames[s.stage];
    const age=time-stageBorn;
    g.save();g.translate(reduced?0:Math.max(0,1-age/.45)*60,0);
    g.fillStyle='#e4dfd0';A.round(g,111,733,168,71,20);g.fill();
    A.tool(g,153,778,s.stage,false);A.text(g,tool,200,762,14,P.ink,'center');
    A.text(g,'已经准备好了',212,784,9,P.muted,'center');g.restore();
    A.text(g,instruction.replace('按住软毛刷，','').replace('慢慢','').replace('轻轻',''),195,820,11,P.muted,'center');
    button('提示',311,754,54,26,findHint,'small');
    if(!pointer&&time-lastInput>2){
      const geo=M.geometry(s.artifact.kind);
      const points=s.stage==='clean'?geo.pieces[s.selected].cells:s.stage==='polish'?geo.surface:geo.seams;
      const values=s.stage==='clean'?s.artifact.pieces[s.selected].clean:s.artifact[s.stage];
      const p=points.find((_,i)=>!values[i]);
      if(p){
        const pt=s.stage==='clean'?toScreen(p,cleanPosition(),1.65,s.artifact.kind,s.selected):{x:195+p.x,y:404+p.y};
        g.save();g.globalAlpha=.45;A.tool(g,pt.x+(reduced?0:Math.sin(time*3)*13),pt.y,s.stage,true);g.restore();
      }
    }
  }
  function drawTitle(){
    A.background(g);header();
    A.text(g,'把碎片修漂亮',195,205,28,P.ink,'center',true);
    A.text(g,'再卖出下一次机会',195,238,15,P.muted,'center');
    s.artifact.pieces.forEach((p,i)=>A.shard(g,0,i,{x:195+M.geometry(0).pieces[i].centroid.x*1.2,y:408+M.geometry(0).pieces[i].centroid.y*1.2+(reduced?0:Math.sin(time*1.2+i)*3),angle:reduced?0:Math.sin(time*.7+i)*2},1,null));
    A.text(g,'清洗 · 拼接 · 抛光 · 拍卖',195,631,14,P.ink,'center');
    A.text(g,'一批碎片，一点耐心，一件漂亮的旧物。',195,660,12,P.muted,'center');
    button('拾起第一批碎片',25,754,340,51,start);
  }
  function screenHeader(title,subtitle,back){
    g.fillStyle=P.cream;g.fillRect(0,0,390,844);
    button('返回',25,91,67,32,back,'white');A.text(g,s.balance+' 文',365,108,16,P.ink,'right');
    A.text(g,title,25,161,27,P.ink,'left',true);A.text(g,subtitle,25,198,12,P.muted);
  }
  function drawMarket(){
    screenHeader(s.unlocked?'旧市与雅集':'逛逛旧市','先看看碎片，再决定这次修什么。',()=>view='work');
    M.KINDS.forEach((kind,i)=>{
      const y=227+i*147,locked=i===2&&!s.unlocked;
      g.fillStyle='#fdfaf2';A.round(g,25,y,340,131,15);g.fill();g.strokeStyle=P.line;g.stroke();
      const geo=M.geometry(i);
      for(let j=0;j<3;j++)A.shard(g,i,j,{x:77+Math.cos(j*2.1)*27,y:y+57+Math.sin(j*2.1)*20,angle:j*35},0.37,geo.pieces[j].cells.map(()=>false));
      A.text(g,kind.name,149,y+27,18,P.ink,'left',true);
      A.text(g,kind.cost+' 文 · 完整六片',149,y+55,12,P.muted);
      A.text(g,locked?'售出2件，余额达160文开放':kind.tag+'，值得慢慢洗出来。',149,y+81,10,P.muted);
      button(locked?'先看看':'观察碎片',258,y+96,91,25,()=>openPreview(i),'white');
    });
    button('去免费拾取一批',25,756,340,46,()=>act(()=>{M.freeBatch(s);view='work';history=[];save();}));
    A.text(g,'纯游戏币交易 · 资金不足也能继续修复',195,817,10,P.muted,'center');
  }
  function openPreview(kind){
    selectedKind=kind;
    const state=M.createState();state.artifact=M.newArtifact(kind,1,0,true);state.stage='clean';
    try{
      const raw=localStorage.getItem(KEY+'-preview-'+kind);
      if(raw){const mask=JSON.parse(raw);if(Array.isArray(mask)&&mask.length===state.artifact.pieces[0].clean.length&&mask.every(v=>typeof v==='boolean'))state.artifact.pieces[0].clean=mask;}
    }catch(_){}
    preview=state;view='preview';hint=null;
  }
  function drawPreview(){
    A.background(g);
    button('返回市场',25,90,89,33,()=>view='market','white');
    A.text(g,'先看一眼碎片',25,158,25,P.ink,'left',true);
    A.text(g,'轻刷浮土，看看露出的纹样。',25,198,13,P.muted);
    A.shard(g,selectedKind,0,cleanPosition(),1.48,preview.artifact.pieces[0].clean,true);
    A.text(g,'购买前只揭露一部分，完整图案留给修复。',195,574,11,P.muted,'center');
    const kind=M.KINDS[selectedKind];
    A.text(g,kind.name,25,644,23,P.ink,'left',true);
    A.text(g,'这一批含完整六片 · '+kind.tag,25,681,12,P.muted);
    A.text(g,'购入价 '+kind.cost+' 文',25,715,17,P.green);
    const locked=selectedKind===2&&!s.unlocked, busy=s.stage!=='sold';
    button(busy?'先修好并出售当前器物':locked?'雅集尚未开放':'买下这批碎片',25,763,340,47,()=>act(()=>{
      M.purchase(s,selectedKind);
      s.artifact.pieces[0].clean=preview.artifact.pieces[0].clean.slice();
      if(preview.artifact.found)s.artifact.found=true;
      view='work';history=[];save();feedback('snap');
    }),'green',busy||locked);
    if(pointer)A.tool(g,pointer.x,pointer.y,'clean',true);
  }
  function openAuction(){priceText=String(s.auction?s.auction.reserve:M.KINDS[s.artifact.kind].reserve);view='price';afterCompare=false;}
  function drawPrice(){
    screenHeader('给它一个合适的底价','底价是你愿意接受的最低成交价。',()=>view='work');
    g.save();g.translate(195,321);g.scale(0.7,0.7);g.drawImage(A.plate(s.artifact.kind),-160,-160,320,320);g.restore();
    const kind=M.KINDS[s.artifact.kind];
    A.text(g,kind.name,195,440,20,P.ink,'center',true);
    A.text(g,`参考估价 ${kind.estimate[0]}—${kind.estimate[1]} 文`,195,474,15,P.green,'center');
    A.text(g,'本件成本 '+s.artifact.cost+' 文 · '+kind.mark,195,504,12,P.muted,'center');
    A.text(g,'买家关注：纹样、印记与完整器形',195,531,11,P.muted,'center');
    g.fillStyle='#e7e9de';A.round(g,25,558,340,78,14);g.fill();
    A.text(g,'拍卖底价',44,579,11,P.muted);
    A.text(g,(priceText||'输入金额')+' 文',195,605,27,P.ink,'center',true);
    buttons.push({label:'输入底价',x:25,y:558,w:340,h:78,action:()=>view='keypad',disabled:false});
    button('输入金额',123,650,144,36,()=>view='keypad','white');
    const high=Number(priceText)>kind.estimate[1];
    A.text(g,high?'底价高于参考估价，可能无人出价。':'估价只是参考，实际价格由买家竞价产生。',195,717,11,high?P.gold:P.muted,'center');
    button('确认底价，开始拍卖',25,765,340,46,()=>act(()=>{
      if(!/^[1-9]\d*$/.test(priceText))throw new Error('请输入正整数底价');
      M.startAuction(s,Number(priceText));s.auction.shown=0;
      auctionClock=0;auctionSpeed=0.7;view='work';save();
    }));
  }
  function drawKeypad(){
    screenHeader('设置拍卖底价','金额为正整数游戏币。',()=>view='price');
    g.fillStyle='#e7e9de';A.round(g,25,259,340,85,15);g.fill();
    A.text(g,priceText||'0',195,302,35,P.ink,'center',true);
    const keys=['1','2','3','4','5','6','7','8','9','清空','0','删除'];
    keys.forEach((key,i)=>button(key,25+i%3*117,380+Math.floor(i/3)*66,106,54,()=>typePrice(key),'white'));
    button('使用这个底价',25,716,340,50,()=>view='price');
  }
  function typePrice(key){
    if(key==='清空')priceText='';
    else if(key==='删除')priceText=priceText.slice(0,-1);
    else if(priceText.length<6)priceText=(priceText==='0'?'':priceText)+key;
  }
  function drawRecords(){
    screenHeader('修好的，都会留下','卖出的是器物，留下的是你的修复记录。',()=>view='work');
    if(!s.records.length){A.text(g,'第一件成品，就快出现在这里了。',195,385,15,P.muted,'center');}
    const rows=s.records.slice(-3).reverse();
    rows.forEach((r,i)=>{
      const y=240+i*137;g.fillStyle='#fcfaf2';A.round(g,25,y,340,120,15);g.fill();
      g.save();g.translate(90,y+59);g.scale(0.35,0.35);g.drawImage(A.plate(r.kind),-160,-160,320,320);g.restore();
      A.text(g,M.KINDS[r.kind].name,153,y+37,18,P.ink,'left',true);
      A.text(g,r.sold?'已成交 '+r.price+' 文':'修复完成 · 尚未出售',153,y+69,12,P.muted);
      A.text(g,'第 '+String(r.id).padStart(2,'0')+' 件',153,y+95,10,P.muted);
    });
    A.text(g,'累计修好 '+s.records.length+' 件 · 已售出 '+s.sales+' 件',195,705,12,P.muted,'center');
    button('返回修复台',25,756,220,46,()=>view='work');
    button('重新体验',258,756,107,46,()=>view='reset','white');
  }
  function drawReset(){
    drawRecords();
    g.fillStyle='rgba(30,44,34,.5)';g.fillRect(0,0,390,844);buttons=[];
    g.fillStyle=P.cream;A.round(g,25,316,340,207,20);g.fill();
    A.text(g,'重新拾起第一批？',195,352,22,P.ink,'center',true);
    A.text(g,'本机的修复进度、游戏币和成品记录将清空。',195,389,11,P.muted,'center');
    button('保留进度',44,443,140,49,()=>view='records','white');
    button('确认重开',205,443,140,49,()=>{
      s=M.createState();started=true;history=[];view='work';save();notice('新的碎片，新的开始。');
    });
  }
  function draw(){
    const key=[started,view,s.stage,s.artifact.id,s.selected,afterCompare].join('-');
    if(sceneKey&&key!==sceneKey){
      const selectionOnly=sceneInfo&&sceneInfo.view===view&&sceneInfo.stage===s.stage&&sceneInfo.id===s.artifact.id&&sceneInfo.started===started&&sceneInfo.compare===afterCompare;
      if(!reduced&&!selectionOnly){
        scene.width=canvas.width;scene.height=canvas.height;sceneG.drawImage(canvas,0,0);
        transition={born:time,duration:view==='work'?.45:.28,mode:sceneInfo&&sceneInfo.view===view?'work':'page'};motionEvents++;
      }
      stageBorn=time;
      if(!selectionOnly||s.stage==='clean'){
        motion.clear('progress');motion.to('progress',{value:0},{value:M.progress(s)},.35);
      }
    }
    sceneKey=key;
    sceneInfo={view,stage:s.stage,id:s.artifact.id,started,compare:afterCompare};
    g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#dce0d4';g.fillRect(0,0,canvas.width/dpr,canvas.height/dpr);
    g.translate(offsetX,offsetY);g.scale(fit,fit);buttons=[];
    if(!started)drawTitle();
    else if(view==='market')drawMarket();
    else if(view==='preview')drawPreview();
    else if(view==='price')drawPrice();
    else if(view==='keypad')drawKeypad();
    else if(view==='records')drawRecords();
    else if(view==='reset')drawReset();
    else if(view==='menu')drawMenu();
    else drawWork();
    if(!reduced){
      flies.forEach(f=>{
        const pose=motion.value(f.key),t=(time-f.born)/f.duration;
        if(pose){A.shard(g,f.kind,f.id,{...pose,y:pose.y-Math.sin(Math.PI*Math.min(1,t))*35},pose.scale,f.mask,true);}
      });
      effects.forEach(p=>{
        g.globalAlpha=Math.max(0,p.life);
        if(p.coin){
          g.fillStyle='#dcb967';g.beginPath();g.arc(p.x,p.y,6,0,Math.PI*2);g.fill();
          g.strokeStyle='#fff0b3';g.stroke();
        }else {g.fillStyle=p.color;g.beginPath();g.arc(p.x,p.y,p.size,0,Math.PI*2);g.fill();}
      });g.globalAlpha=1;
      if(s.stage==='sold'&&time-finishBorn<.8){
        g.save();g.translate(285,308);g.rotate(-.65+Math.sin(Math.min(1,(time-finishBorn)/.35)*Math.PI)*.9);
        g.fillStyle='#b59258';A.round(g,-4,-8,8,64,3);g.fill();g.fillStyle='#715037';A.round(g,-22,-17,44,20,5);g.fill();g.restore();
      }
    }
    if(toast&&toastUntil>time){
      g.fillStyle='rgba(49,69,54,.94)';A.round(g,25,727,340,28,10);g.fill();
      A.text(g,toast,195,741,11,'#fcf9ee','center');
    }
    if(transition){
      const t=(time-transition.born)/transition.duration;
      if(t>=1)transition=null;
      else{
        g.save();
        if(transition.mode==='work'){
          g.beginPath();g.rect(23,272,344,276);g.clip();
          g.setTransform(1,0,0,1,0,0);g.globalAlpha=1-window.RestorationMotion.ease(t);
          g.drawImage(scene,0,0,canvas.width,canvas.height);
        }else{
          g.setTransform(1,0,0,1,0,0);
          if(t<.35){
            g.fillStyle=P.cream;g.fillRect(0,0,canvas.width,canvas.height);
            g.globalAlpha=1-window.RestorationMotion.ease(t/.35);g.drawImage(scene,0,0,canvas.width,canvas.height);
          }else{
            g.globalAlpha=1-window.RestorationMotion.ease((t-.35)/.65);g.fillStyle=P.cream;g.fillRect(0,0,canvas.width,canvas.height);
          }
        }
        g.restore();
      }
    }
  }
  function drawMenu(){
    drawWork();buttons=[];
    g.fillStyle='rgba(23,37,30,.56)';g.fillRect(0,0,390,844);
    g.fillStyle=P.cream;A.round(g,25,286,340,287,24);g.fill();
    A.text(g,'工坊小憩',195,324,23,P.ink,'center',true);
    button('继续修复',45,359,300,43,()=>view='work');
    button('藏品册',45,412,145,43,()=>view='records','white');
    button(s.muted?'打开声音':'关闭声音',200,412,145,43,()=>{s.muted=!s.muted;save();},'white');
    button('逛市场',45,465,300,43,()=>view='market','white');
    A.text(g,'进度会自动保存',195,545,11,P.muted,'center');
  }
  function start(){started=true;save();feedback();}
  function act(action){try{action();}catch(e){notice(e.message);}}
  function remember(){history.push(JSON.stringify(s));if(history.length>12)history.shift();}
  function undo(){
    const previous=M.restore(history.pop());
    if(!previous||previous.stage!==s.stage){notice('当前工序没有可撤回的操作。');return;}
    s=previous;hint=null;save();feedback();
  }
  function rotate(direction){
    if(s.artifact.pieces[s.selected].joined){notice('这部分已拼好，可以整体拖动。');return;}
    remember();M.rotate(s,s.selected,direction);save();feedback();
  }
  function findHint(){
    const geo=M.geometry(s.artifact.kind);let point;
    if(s.stage==='clean'){
      point=geo.pieces[s.selected].cells.find((_,i)=>!s.artifact.pieces[s.selected].clean[i]);
      if(point)point=toScreen(point,cleanPosition(),1.65,s.artifact.kind,s.selected);
    }else if(s.stage==='assemble'){
      const p=s.artifact.pieces[s.selected].joined?s.artifact.pieces.find(p=>!p.joined):s.artifact.pieces[s.selected];
      s.selected=p.id;const c=geo.pieces[p.id].centroid;point={x:s.group.x+c.x,y:s.group.y+c.y};
      notice('把这一片拖到光圈，靠近时会自动转正。');
    }else if(['fill','scrape','polish'].includes(s.stage)){
      const points=s.stage==='polish'?geo.surface:geo.seams;
      point=points.find((_,i)=>!s.artifact[s.stage][i]);if(point)point={x:195+point.x,y:404+point.y};
    }
    if(point)hint={...point,until:time+4};else notice('这里已经处理好了。');
  }
  function eventPoint(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left-offsetX)/fit,y:(e.clientY-r.top-offsetY)/fit};}
  function press(x,y){
    lastInput=time;
    if(!started){start();return;}
    const b=buttons.slice().reverse().find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
    if(b){if(!b.disabled){b.action();feedback();draw();}return;}
    pointer={x,y};lastPoint=null;strokeStage=s.stage;
    if(view==='preview'){stroke(x,y);return;}
    if(view!=='work'){pointer=null;return;}
    if(['clean','fill','scrape','polish'].includes(s.stage)){remember();stroke(x,y);return;}
    if(['collect','assemble'].includes(s.stage)){
      const p=s.artifact.pieces.slice().reverse().find(p=>{
        if(s.stage==='collect'&&p.picked)return false;
        const pose=piecePose(p,shardScale(p));
        const local=fromScreen(x,y,pose,pose.scale,s.artifact.kind,p.id);
        return M.inside(local,M.geometry(s.artifact.kind).pieces[p.id].points);
      });
      if(p){
        remember();s.selected=p.id;
        if(motion.active('piece-'+p.id)){
          const pose=motion.value('piece-'+p.id);Object.assign(p,{x:pose.x,y:pose.y,angle:pose.angle});
        }
        motion.clear('piece-'+p.id);motion.clear('turn');
        drag={id:p.id,group:p.joined,x,y,startX:x,startY:y,ox:p.x-x,oy:p.y-y};
        hint=null;feedback();
      }
    }
  }
  function move(x,y){
    if(!pointer)return;
    lastInput=time;
    pointer={x,y};
    if(drag){
      if(drag.group){M.moveGroup(s,x-drag.x,y-drag.y);drag.x=x;drag.y=y;}
      else {
        const p=s.artifact.pieces[drag.id];p.x=Math.max(34,Math.min(356,x+drag.ox));p.y=Math.max(285,Math.min(713,y+drag.oy));
        if(s.stage==='assemble'){
          const c=M.geometry(s.artifact.kind).pieces[p.id].centroid;
          if(Math.hypot(p.x-s.group.x-c.x,p.y-s.group.y-c.y)<95&&p.angle!==0){
            motion.to('turn',{angle:p.angle},{angle:0},.2);p.angle=0;motionEvents++;
          }
        }
      }
    }else stroke(x,y);
  }
  function release(cancel=false){
    lastInput=time;
    if(drag&&!cancel){
      const p=s.artifact.pieces[drag.id];
      if(s.stage==='collect'){
        if(p.y>=623||Math.hypot(pointer.x-drag.startX,pointer.y-drag.startY)<12){
          flyShard(p.id,{...p,scale:.73},{x:52+p.id*56,y:674,angle:0,scale:.28},p.clean,.42);
          M.collect(s,p.id);updateProgress();feedback('snap');burst(52+p.id*56,674,'#d6c29a',6);
        }
      }else if(!drag.group){
        const from={...p,angle:motion.active('turn')?motion.value('turn').angle:p.angle,scale:1},before=s.stage;
        motion.clear('turn');
        if(M.drop(s,drag.id)){
          motion.to('piece-'+p.id,from,{...p,scale:1},.24);motionEvents++;feedback('snap');burst(p.x,p.y,'#f1deb0',10);
          nextUnjoined();updateProgress();
          if(before!==s.stage){stageBorn=time;finishBorn=time;history=[];}
        }else {
          const to={x:59+p.id%3*132,y:624+Math.floor(p.id/3)*87,angle:p.angle,scale:.58};
          motion.to('piece-'+p.id,from,to,.32);Object.assign(p,{x:to.x,y:to.y});motionEvents++;
        }
      }
    }
    drag=null;pointer=null;lastPoint=null;strokeStage=null;activePointerId=null;
    if(view==='work'&&s.stage==='clean'&&s.artifact.pieces[s.selected].clean.every(Boolean)){
      const next=s.artifact.pieces.find(p=>!p.clean.every(Boolean));
      if(next){
        const old=s.selected;
        flyShard(old,{...cleanPosition(),scale:1.65},{x:52+old*56,y:674,angle:0,scale:.28},null,.5);
        s.selected=next.id;motion.clear('clean-in');
        motion.to('clean-in',{x:52+next.id*56,y:674,angle:0,scale:.28},{...cleanPosition(),scale:1.65},.5);
        feedback('snap');
      }
    }
    save();draw();
  }
  function stroke(x,y){
    const target=view==='preview'?preview:s;
    if(!target||view!=='work'&&view!=='preview')return;
    if(view==='work'&&strokeStage!==s.stage)return;
    if(view==='preview'&&M.progress(preview)>=0.4)return;
    const pose=view==='preview'?{...cleanPosition(),scale:1.48}:cleanPose();
    const local=target.stage==='clean'?fromScreen(x,y,pose,pose.scale,target.artifact.kind,target.selected):{x:x-195,y:y-404};
    const start=lastPoint||local,steps=Math.max(1,Math.ceil(Math.hypot(local.x-start.x,local.y-start.y)/8));
    let changed=false;const before=target.stage;
    for(let i=1;i<=steps;i++){
      if(target.stage!==before)break;
      if(view==='preview'&&M.progress(preview)>=0.4)break;
      changed=M.brush(target,start.x+(local.x-start.x)*i/steps,start.y+(local.y-start.y)*i/steps)||changed;
    }
    lastPoint=local;
    if(changed){
      feedback('brush');
      motion.to('progress',motion.value('progress')||{value:0},{value:M.progress(target)},.16);
      if(!reduced)for(let i=0;i<5;i++)dust.push({x:x+(Math.random()-.5)*20,y:y+(Math.random()-.5)*16,size:before==='clean'?2+Math.random()*3:1+Math.random()*2,vx:(Math.random()-0.5)*65,vy:-15-Math.random()*25,life:1,color:before==='clean'?(i%2?'#e7ede4':'#b4a88a'):'#e3d1a1'});
      if(view==='preview'){
        try{localStorage.setItem(KEY+'-preview-'+selectedKind,JSON.stringify(preview.artifact.pieces[0].clean));}catch(_){}
      }else if(before!==s.stage){
        history=[];hint=null;stageBorn=time;feedback('finish');
        if(s.stage==='assemble'){
          s.artifact.pieces.forEach(p=>motion.to('piece-'+p.id,{x:52+p.id*56,y:674,angle:0,scale:.28},{...p,scale:.58},.6));
        }
        if(s.stage==='finished'){finishBorn=time;dust.length=0;burst(195,404,'#e7d4a0',24);}
        save();
      }
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==undefined&&e.button!==0)return;
    if(activePointerId!==null)return;activePointerId=e.pointerId;e.preventDefault();canvas.focus();
    if(canvas.setPointerCapture)try{canvas.setPointerCapture(e.pointerId);}catch(_){}
    const p=eventPoint(e);press(p.x,p.y);
  });
  canvas.addEventListener('pointermove',e=>{if(e.pointerId===activePointerId&&pointer){e.preventDefault();const p=eventPoint(e);move(p.x,p.y);}});
  canvas.addEventListener('pointerup',e=>{if(e.pointerId===activePointerId)release();});
  canvas.addEventListener('pointercancel',e=>{if(e.pointerId===activePointerId)release(true);});
  window.addEventListener('blur',()=>{release(true);if(audio&&audio.state==='running')audio.suspend().catch(()=>{});});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){save();release(true);}});
  window.addEventListener('keydown',e=>{
    if(e.key==='Tab'){e.preventDefault();focus=(focus+1)%Math.max(1,buttons.length);return;}
    if(!started&&e.key==='Enter'){start();return;}
    if((view==='price'||view==='keypad')&&/^\d$/.test(e.key)){typePrice(e.key);return;}
    if((view==='price'||view==='keypad')&&e.key==='Backspace'){e.preventDefault();typePrice('删除');return;}
    if(e.key==='Escape'){view='work';return;}
    if(e.key==='Enter'&&focus>=0&&buttons[focus]){buttons[focus].action();return;}
    if(view==='work'&&(e.key===' '||e.key==='Enter')){
      e.preventDefault();
      if(s.stage==='collect'){
        const p=s.artifact.pieces.find(p=>!p.picked);
        if(p){press(p.x,p.y);release();}
      }else if(toolNames[s.stage]){
        const geo=M.geometry(s.artifact.kind);
        const points=s.stage==='clean'?geo.pieces[s.selected].cells:s.stage==='polish'?geo.surface:geo.seams;
        const values=s.stage==='clean'?s.artifact.pieces[s.selected].clean:s.artifact[s.stage];
        const point=points.find((_,i)=>!values[i]);
        if(point){
          const pose=cleanPose();
          const p=s.stage==='clean'?toScreen(point,pose,pose.scale,s.artifact.kind,s.selected):{x:195+point.x,y:404+point.y};
          press(p.x,p.y);release();
        }
      }
      return;
    }
    if(s.stage==='assemble'&&view==='work'){
      if(e.key.toLowerCase()==='r'){rotate(e.shiftKey?-1:1);return;}
      const delta={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}[e.key];
      if(delta){
        e.preventDefault();const p=s.artifact.pieces[s.selected];
        if(p.joined)M.moveGroup(s,...delta);
        else{
          motion.clear('piece-'+p.id);
          p.x=Math.max(34,Math.min(356,p.x+delta[0]));p.y=Math.max(285,Math.min(713,p.y+delta[1]));
          if(M.drop(s,p.id)){feedback('snap');burst(p.x,p.y);nextUnjoined();}
          updateProgress();
        }
        save();
      }
    }
  });
  function tick(now){
    const dt=last?Math.min(0.05,(now-last)/1000):0;last=now;time+=dt;
    motion.step(dt);
    displayBalance=reduced?s.balance:displayBalance+(s.balance-displayBalance)*Math.min(1,dt*8);
    for(let i=effects.length-1;i>=0;i--){
      const p=effects[i];
      if(p.coin){
        const t=Math.max(0,Math.min(1,(time-p.born)/p.duration)),e=window.RestorationMotion.ease(t);
        p.x=p.ox+(335-p.ox)*e;p.y=p.oy+(105-p.oy)*e-Math.sin(t*Math.PI)*80;p.life=1-t;
      }else {p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=80*dt;p.life-=dt*1.8;}
      if(p.life<=0)effects.splice(i,1);
    }
    flies=flies.filter(f=>{if(time-f.born<f.duration)return true;motion.clear(f.key);return false;});
    fpsTime+=dt;fpsFrames++;if(fpsTime>=0.5){fps=Math.round(fpsFrames/fpsTime);fpsTime=0;fpsFrames=0;}
    for(let i=dust.length-1;i>=0;i--){const p=dust[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt*2.5;if(p.life<=0)dust.splice(i,1);}
    if(started&&s.stage==='auction'){
      auctionClock+=dt;
      if(auctionClock>=auctionSpeed){
        auctionClock=0;
        if((s.auction.shown||0)<s.auction.bids.length){s.auction.shown=(s.auction.shown||0)+1;bidBorn=time;feedback('snap');}
        else{
          try{
            M.settleAuction(s);feedback('finish');finishBorn=time;
            if(s.stage==='finished')notice('无人达到底价，器物保留。');
            else if(!reduced)for(let i=0;i<12;i++)effects.push({coin:true,x:195,y:630,ox:155+Math.random()*80,oy:620+Math.random()*30,born:time+i*.045,duration:.8,life:1});
          }
          catch(e){s.stage='finished';s.auction=null;notice(e.message);}
        }
        save();
      }
    }
    draw();window.requestAnimationFrame(tick);
  }
  function tap(label){const b=buttons.find(b=>b.label===label);if(!b)return false;press(b.x+b.w/2,b.y+b.h/2);release();return true;}
  // The autopilot makes real moves through the same pointer handlers and rules.
  window.__autoplay=function(){
    if(transition||motion.active('clean-in')||flies.length)return;
    if(!started){start();draw();return;}
    if(s.artifact.id>1){autoDone=true;return;}
    if(view==='price'){tap('确认底价，开始拍卖');return;}
    if(view==='market'){openPreview(0);draw();return;}
    if(view==='preview'){tap('买下这批碎片');return;}
    if(view!=='work')return;
    if(s.stage==='collect'){
      const p=s.artifact.pieces.find(p=>!p.picked),c=M.geometry(s.artifact.kind).pieces[p.id].centroid;
      const point=toScreen(c,p,0.62,s.artifact.kind,p.id);
      press(point.x,point.y);move(point.x,680);release();return;
    }
    if(s.stage==='clean'){
      const piece=s.artifact.pieces[s.selected];
      const cell=M.geometry(s.artifact.kind).pieces[piece.id].cells.find((_,i)=>!piece.clean[i]);
      if(!cell){release();return;}
      const point=toScreen(cell,cleanPosition(),1.65,s.artifact.kind,piece.id);
      press(point.x,point.y);release();return;
    }
    if(s.stage==='assemble'){
      const p=s.artifact.pieces.find(p=>!p.joined);s.selected=p.id;
      const c=M.geometry(s.artifact.kind).pieces[p.id].centroid;
      press(p.x,p.y);move(s.group.x+c.x,s.group.y+c.y);release();return;
    }
    if(['fill','scrape','polish'].includes(s.stage)){
      const points=s.stage==='polish'?M.geometry(s.artifact.kind).surface:M.geometry(s.artifact.kind).seams;
      const p=points.find((_,i)=>!s.artifact[s.stage][i]);
      if(p){press(195+p.x,404+p.y);release();}return;
    }
    if(s.stage==='finished'){tap('为它定价，送去拍卖');return;}
    if(s.stage==='sold'){tap('去市场，挑下一批碎片');return;}
    autoCursor++;
  };
  window.__gameState=()=>({
    phase:!started?'title':autoDone?'won':'playing',stage:s.stage,view,score:s.sales,hearts:3,fps,
    hero:{x:195,y:404},heroOnScreen:false,pickups:[],enemies:[],world:{w:390,h:844},
    balance:s.balance,artifactId:s.artifact.id,selected:s.selected,progress:M.progress(s),
    bids:s.auction?s.auction.bids:[],records:s.records,storageError
  });
  window.__repairDebug={
    state:()=>JSON.parse(JSON.stringify(s)),
    buttons:()=>buttons.map(({label,x,y,w,h})=>({label,x,y,w,h})),
    pointer:{press,move,release},
    // Inspection only; testing still uses actual user controls.
    localPoint:(p)=>toScreen(p,cleanPosition(),1.65,s.artifact.kind,s.selected),
    motion:()=>({events:motionEvents,transition:!!transition,flies:flies.length,reduced}),
    poses:()=>({clean:cleanPose(),progress:motion.value('progress'),selected:piecePose(s.artifact.pieces[s.selected],shardScale(s.artifact.pieces[s.selected]))}),
    model:M
  };
  draw();window.requestAnimationFrame(tick);
})();
