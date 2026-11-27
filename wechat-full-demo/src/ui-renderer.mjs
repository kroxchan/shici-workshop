import {TOOL_DEFINITIONS} from './reference/tool-state.mjs';
import {THEMES} from './reference/friend-summary.mjs';
import catalog from './reference/catalog.mjs';
import {THEMES as CABINET_THEMES} from '../reference/collection-demo/src/cabinet-skins.mjs';

export async function createUI(host,manifest,font){
  const images=new Map(),actions=[];
  function fitted(c,image,x,y,w,h,contain=false){
    if(contain){
      const scale=Math.min(w/image.width,h/image.height),width=image.width*scale,height=image.height*scale;
      c.drawImage(image,x+(w-width)/2,y+(h-height)/2,width,height);
    }else c.drawImage(image,x,y,w,h);
  }
  async function image(path){if(!images.has(path))images.set(path,await host.loadImage(path));return images.get(path);}
  await Promise.all(Object.values(manifest.templates).map(t=>image(t.file)));
  await Promise.all(Object.values(manifest.templates).flatMap(t=>t.images.filter(i=>i.underlay).map(i=>image(i.src))));
  const glyphPath=id=>typeof manifest.toolGlyphs?.[id]==='string'?manifest.toolGlyphs[id]:manifest.toolGlyphs?.[id]?.file;
  await Promise.all(Object.keys(manifest.toolGlyphs||{}).map(id=>image(glyphPath(id))));
  await Promise.all(Object.values(manifest.marketToolGlyphs||{}).flat().filter(Boolean).map(s=>image(s.file)));
  await Promise.all([...(manifest.marketSoldGlyphs||[]),...Object.values(manifest.repairToolGlyphs||{})].map(s=>image(s.file)));
  const drawText=(c,text,x,y,size=14,color='#543f2b',maxWidth=360,align='left',weight=400)=>font.draw(c,text,x,y,{size,color,maxWidth,align,font:String(weight)});
  function repairTool(c,app){
    const tool=app.tool,glyph=tool&&manifest.repairToolGlyphs?.[tool.equipped];
    const loaded=tool&&images.get(glyph?.file||glyphPath(tool.equipped));
    if(!loaded||app.time-tool.at>=180)return false;
    const feel=tool.feel||{lean:22,press:1};
    c.save();c.translate(tool.x,tool.y);c.rotate(feel.lean*Math.PI/180);
    c.scale(tool.kind==='polish'?2-feel.press:1,feel.press);
    const w=glyph?.w||loaded.width/2,h=glyph?.h||loaded.height/2;
    const origin=tool.kind==='polish'?[.5,.5]:tool.kind==='scrape'?[.5,.88]:[.45,.9];
    c.drawImage(loaded,-w*origin[0],-h*origin[1],w,h);
    c.restore();
    if(!app.settings.reduced&&tool.speed>8){
      c.save();c.translate(tool.x,tool.y);
      const direction=Math.atan2(tool.dy,tool.dx);c.rotate(direction);
      if(tool.equipped==='gluepen'){
        c.strokeStyle='#e9d9a9';c.lineWidth=3;c.lineCap='round';c.beginPath();
        c.moveTo(-20,0);c.lineTo(0,0);c.stroke();
      }else if(tool.equipped==='scraper'){
        c.fillStyle='#cbb28a';for(let i=0;i<3;i++)c.fillRect(-8-i*4,6+i*3,4,1.5);
      }else if(tool.equipped==='polishcloth'){
        c.globalAlpha=.22;c.fillStyle='#fff8dc';c.beginPath();c.ellipse(-8,0,25,9,0,0,Math.PI*2);c.fill();
      }else if(tool.waterActive){
        c.strokeStyle='#b3e1e3';c.lineWidth=2;c.beginPath();c.moveTo(0,0);
        c.lineTo(22+(feel.power||0)*10,0);c.stroke();
      }
      c.restore();
    }
    return true;
  }
  function panel(c,key,app){
    const t=manifest.templates[key];if(!t)return;
    if(t.images.some(i=>i.underlay)){
      if(key==='market-select'){
        const gradient=c.createLinearGradient(0,0,0,844);
        gradient.addColorStop(0,'#f8efd7');gradient.addColorStop(.48,'#f9f2dc');gradient.addColorStop(1,'#eee7cb');c.fillStyle=gradient;
      }else c.fillStyle=!t.background||t.background==='rgba(0, 0, 0, 0)'?'#faf1d9':t.background;
      c.fillRect(0,0,390,844);
      for(const slot of t.images.filter(i=>i.underlay)){
        const loaded=images.get(slot.src);if(loaded)c.drawImage(loaded,slot.x,slot.y,slot.w,slot.h);
        else image(slot.src).catch(()=>{});
      }
    }
    c.drawImage(images.get(t.file),0,0,390,844);
    if(/^market-(?:M[1-4]-)?stall-/.test(key)){
      app.lots?.().forEach((lot,index)=>{
        if(lot.kind!=='tool')return;
        const captured=manifest.marketToolGlyphs?.[lot.toolId]?.[index];
        if(captured){
          c.drawImage(images.get(captured.file),captured.x,captured.y,captured.w,captured.h);
          const stamp=lot.sold&&manifest.marketSoldGlyphs?.[index];
          if(stamp)c.drawImage(images.get(stamp.file),stamp.x,stamp.y,stamp.w,stamp.h);
          return;
        }
        const slot=t.images.find(s=>s.selector.includes(`[data-market-batch="${lot.id}"]`))||
          t.actions.filter(a=>a.data?.marketBatch||a.selector.startsWith('[data-market-batch='))[index];
        const loaded=images.get(glyphPath(lot.toolId));
        if(slot&&loaded)fitted(c,loaded,slot.x,slot.y,slot.w,slot.h,true);
      });
    }
    const buySource=key==='tool-inspect'?t.actions.find(a=>a.selector==='#tool-buy'):null;
    const buyLive=buySource?{...buySource,...app.actionFor?.(key,buySource,t.actions.indexOf(buySource))}:null;
    if(key==='tool-inspect'){
      const source=buySource;
      // The immutable template already contains the source's grouped disabled opacity.
      if(source){
        c.save();
        c.fillStyle='#faf2d8';c.beginPath();c.roundRect(source.x,source.y,source.w,source.h+3,7);c.fill();
        if(buyLive.disabled)c.globalAlpha=.5;
        c.fillStyle='#536d63';c.beginPath();c.roundRect(source.x,source.y+source.h-3,source.w,6,3);c.fill();
        c.fillStyle='#779794';c.strokeStyle='#506f70';c.lineWidth=2;
        c.beginPath();c.roundRect(source.x+1,source.y+1,source.w-2,source.h-2,6);c.fill();c.stroke();c.restore();
      }
    }
    for(const slot of t.slots){
      if(app.skipSlot?.(key,slot))continue;
      const value=app.textFor?.(key,slot)??slot.text;
      c.save();
      if(slot.selector==='#tool-buy'&&buyLive?.disabled)c.globalAlpha=.5;
      font.draw(c,value,slot.x,slot.y,{size:slot.fontSize,color:slot.color,font:slot.font,letterSpacing:slot.letterSpacing,maxWidth:Math.max(slot.w,value===slot.text?0:app.fieldWidth?.(key,slot)||0),lineHeight:slot.lineHeight,noWrap:slot.h<=slot.lineHeight*1.4});
      c.restore();
    }
    for(const slot of t.images){
      if(slot.underlay)continue;
      const path=app.imageFor?.(key,slot)??slot.src;
      if(!path)continue;
      const loaded=images.get(path);
      if(loaded)fitted(c,loaded,slot.x,slot.y,slot.w,slot.h,slot.objectFit==='contain'||!slot.objectFit);else image(path).then(()=>{}).catch(()=>{});
    }
    for(const [index,a] of t.actions.entries()){
      if(a.y<0||a.y>844)continue;
      actions.push({...a,...app.actionFor?.(key,a,index)});
    }
  }
  function button(c,id,label,x,y,w,h=40,disabled=false,secondary=false){
    c.fillStyle=secondary?'#f6ecd3':'#779794';c.strokeStyle=secondary?'#ad936b':'#506f70';c.lineWidth=1.5;
    c.beginPath();c.roundRect(x,y,w,h,6);c.fill();c.stroke();
    c.save();if(disabled)c.globalAlpha=.5;drawText(c,label,x,y+(h-18)/2,18,secondary?'#543f2b':'#fff9de',w,'center');c.restore();
    actions.push({selector:id,x,y,w,h,disabled});
  }
  let gameplayCanvas, measureCanvas;
  function gameplay(c,app){
    const shop=app.modal==='toolshop',inspect=app.modal==='tool-inspect';
    const profile=app.friendProfile?.(),self=profile?.self;
    const key=shop?'tools':inspect?'tool-inspect':self?'friend-self':'friend-album';
    const t=manifest.templates[key];
    if(!t)return false;
    if(inspect&&!app.ledger){
      panel(c,key,app);
      const description=t.slots.find(s=>s.selector==='#panel-content>p:nth-child(2)');
      const preview=t.images.find(s=>s.selector.includes('tool-silhouette'))||
        {x:50,y:description?description.y-126:(t.actions.find(a=>a.selector==='#close')?.y||180)+65,w:290,h:110};
      c.fillStyle='#faf2d8';c.fillRect(preview.x,preview.y-10,preview.w,130);
      const glyph=images.get(glyphPath(app.toolId));
      if(glyph){
        const w=glyph.width/2,h=glyph.height/2;
        c.drawImage(glyph,preview.x+(preview.w-w)/2,preview.y+(110-h)/2,w,h);
      }
      return true;
    }
    const close=t.actions.find(a=>a.selector==='#close')||{x:308,y:152,w:32,h:32};
    const sourceTop=t.panelBounds?.y ?? close.y-18,left=50,width=290;
    const first=t.slots.find(s=>s.selector.startsWith('#panel-content')&&s.y>close.y);
    const bodyTop=inspect?sourceTop+70:first?.y||sourceTop+70,headerHeight=bodyTop-sourceTop-5;
    const commands=[],hits=[];
    measureCanvas ||= host.createCanvas();
    const measure=measureCanvas.getContext('2d');
    const text=(value,x,y,size=13,color='#543f2b',w=width,align='left',lineHeight=size*1.8,source)=>{
      const options={size,color,maxWidth:w,align,lineHeight,font:source?.font,letterSpacing:source?.letterSpacing};
      const h=font.draw(measure,value,0,0,options);
      commands.push(ctx=>font.draw(ctx,value,x,y,options));
      return h;
    };
    const box=(x,y,w,h,fill,stroke,radius=4)=>{
      commands.push(ctx=>{
        ctx.fillStyle=fill;ctx.strokeStyle=stroke;ctx.lineWidth=1;
        ctx.beginPath();ctx.roundRect(x,y,w,h,radius);ctx.fill();ctx.stroke();
      });
    };
    const control=(selector,label,x,y,w,h=50,secondary=false,disabled=false,size=16)=>{
      const start=commands.length;
      box(x,y,w,h,secondary?'#f6ecd3':'#779794',secondary?'#ad936b':'#506f70',secondary?4:6);
      text(label,x,y+(h-size*1.4)/2,size,secondary?'#543f2b':'#fff9de',w,'center',size*1.4);
      if(disabled){
        const group=commands.splice(start);
        commands.push(ctx=>{ctx.save();ctx.globalAlpha*=.5;group.forEach(fn=>fn(ctx));ctx.restore();});
      }
      hits.push({selector,x,y,w,h,disabled});
    };
    const glyph=(id,x,y)=>{
      commands.push(ctx=>{
        const loaded=images.get(glyphPath(id));if(!loaded)return;
        // Parent captures the rotated preview at DPR 2 and CSS scale 1.4.
        const w=loaded.width/2/1.4,h=loaded.height/2/1.4;
        ctx.drawImage(loaded,x+(65-w)/2,y+(66-h)/2,w,h);
      });
    };
    let y=bodyTop;
    if(inspect){
      const def=TOOL_DEFINITIONS[app.toolId];
      if(!def)return false;
      const previewY=y;
      commands.push(ctx=>{
        const loaded=images.get(glyphPath(app.toolId));if(!loaded)return;
        fitted(ctx,loaded,left,previewY,width,100,true);
      });
      // Keep quotation content in the existing paper panel, allowing the optional trial row.
      y+=110;
      y+=text(def.description,left,y,14,'#543f2b',width,'left',25.2)+14;
      y+=text(`一次性 · 用于一件瓷器的${{clean:'清洗',fill:'填缝',scrape:'刮平',polish:'抛光'}[def.step]}完整工序 · 首次有效使用扣除一件`,
        left,y,14,'#89795e',width,'center',25.2)+14;
      for(const [label,value] of [['摊主报价',def.price],['钱袋余额',app.ledger.data.wallet]]){
        text(label,left,y,14);text(value+' 文',left+170,y,14,'#543f2b',120,'right');y+=38;
      }
      const enough=app.ledger.data.wallet-def.price>=60;
      y+=text(enough?`买后留有 ${app.ledger.data.wallet-def.price} 文。`:'买后需留足 60 文，够下一趟淘旧物。',
        left,y,14,'#89795e',width,'center',25.2)+14;
      control('#tool-buy',`买下 · ${def.price} 文`,left,y,width,50,false,
        app.actionFor('tool-inspect',{selector:'#tool-buy'}).disabled);y+=68;
      if(app.toolId==='watergun'&&!app.ledger.data.tools.trialUsed){
        control('#tool-trial','借回试洗一片 · 免费',left,y,width,50,true);y+=68;
      }
      control('#tool-return','放回，继续逛',left,y,width,50,true);y+=50;
    }else if(shop){
      const s=app.ledger.data.tools;
      y+=text(s.owned.length?'每件工具用于一件瓷器的对应完整工序，用完可再买。':
        '先用惯用工具修旧物，逛摊时也许会遇到趁手的新工具。',
        left,y,14,'#89795e',width,'center',25.2)+18;
      const defaults={clean:['brush','软刷','清洗'],fill:['glue','原胶笔','填缝'],
        scrape:['blade','原刮片','刮平'],polish:['cloth','原软布','抛光']};
      for(const [step,[id,label,title]] of Object.entries(defaults)){
        text(title,left,y+5.5,13,'#543f2b',32,'left',15.6);
        let x=left+37,rowY=y;
        for(const [toolId,name] of [[id,label],...Object.keys(TOOL_DEFINITIONS).filter(id=>TOOL_DEFINITIONS[id].step===step).map(id=>{
          const using=s.uses?.some(u=>u.id===id&&u.batchId===app.selection.batchId&&!u.finished);
          return [id,`${TOOL_DEFINITIONS[id].name} ×${s.quantities?.[id] || 0}${using?' · 本次使用中':''}`];
        })]){
          const source=t.actions.find(a=>a.data?.equipStep===step&&a.data?.equipId===toolId);
          const w=Math.min(width-37,Math.max(source?.w||0,name.length*12.2578125+12)),h=source?.h||29;
          if(x+w>left+width){x=left+37;rowY+=h+5;}
          const active=s.equipped[step]===toolId;
          box(x,rowY,w,h,active?'#d5dfcd':'#eee2c5',active?'#779071':'#baa477',3);
          text(name,x+6,rowY+8,12,'#705d41',w-12,'center',14.4);
          const disabled=!!TOOL_DEFINITIONS[toolId]&&!s.owned.includes(toolId);
          hits.push({selector:`tool-equip:${step}:${toolId}`,x,y:rowY,w,h,disabled});
          if(disabled)box(x,rowY,w,h,'#f6ecd388','#baa477',3);
          x+=w+5;
        }
        y=rowY+47;
      }
      const footer=t.actions.find(a=>a.selector==='#tools-close');
      control('#tools-close','收好工具',left,y,width,footer?.h||50);y+=footer?.h||50;
    }else if(profile){
      // CSS layout units are truncated to 1/64px; Range slots locate ink inside line boxes.
      const css=value=>Math.floor(value*64)/64;
      const album=manifest.templates['friend-album']||t;
      const sourceSlot=(template,suffix)=>template.slots.find(s=>s.selector.endsWith(suffix));
      const firstHeading=sourceSlot(album,'>h4:nth-child(1)');
      const summarySlot=sourceSlot(album,'>p:nth-child(3)');
      const privateSlot=sourceSlot(manifest.templates['friend-self']||t,'>p:nth-child(3)');
      const legendSlot=t.slots.find(s=>s.selector.includes('>legend:'));
      y+=text(app.ranking?.().native?'公开设置同步到微信 · 默认关闭':
        `演示藏品册 · ${self?'设置仅保存在本机，未连接微信':'好友资料为示例，非真实好友数据'}`,
        left,y,11,'#8a7b60',width,'left',19.8)+14;
      const avatar={blue:['#dce6e1','#91aaa7'],ochre:['#ede0be','#c2a878'],
        rose:['#eddacf','#c3a394'],bamboo:['#e2e7cf','#8e9d7b']}[profile.tone]||['#e2e7cf','#8e9d7b'];
      box(left,y-1,32,32,...avatar,16);
      text(profile.mark,left,y+3,17,'#a3906e',32,'center',20.4);
      text(profile.name+'的藏品册',left+42,y+2,19,'#543f2b',width-42,'left',22.8);y+=44;
      const summary=profile.summary;
      if(!summary){
        const yy=privateSlot?.text==='尚未开放藏品册'?privateSlot.y:y+33;
        box(left,yy-27,width,52+css(25.2),'#faf2d8','#cdb98e');
        text('尚未开放藏品册',left+10,yy,14,'#89795e',width-20,'center',25.2,privateSlot);
        y=legendSlot?legendSlot.y-17:yy+css(25.2)+25;
      }else{
        const summaryY=summarySlot?.text.startsWith('已点亮')?summarySlot.y:y;
        const summaryHeight=text(`已点亮 ${summary.items.length} 种 · 当前主题：${THEMES[summary.theme]}`,
          left,summaryY,12,'#6b7057',width,'left',21.6,summarySlot);
        // Border 5 + padding 10 + h4 margin 10 + captured ink inset 1.
        y=firstHeading?firstHeading.y-(5+10+10+1)+css(summaryHeight)-css(21.6):summaryY+css(summaryHeight)+12;
        const tones={original:['#865531','#d9a66a','#fff2d0','#5c533e'],
          ceramic:['#44657b','#9db5bd','#ebf0e4','#2a4b60'],pottery:['#784937','#a9684c','#edc293','#573624'],
          jade:['#4a685a','#829683','#e4e8c8','#395541'],bronze:['#404e44','#777a59','#e4d5a7','#3e4a39'],
          shapes:['#625775','#9c829c','#efdfda','#534360'],legacy:['#544334','#996c3a','#f3d998','#533c24']};
        const [back,frame,paper,ink]=tones[summary.theme],cabinetY=y,insert=commands.length;
        const x=left+15,w=width-30; y+=25;
        const cards=ids=>{
          if(!ids.length){y+=css(text('尚未选择代表藏品',x,y+20,14,paper,w,'center',25.2))+36;return;}
          const cw=(w-14)/3;
          for(let row=0;row<Math.ceil(ids.length/3);row++){
            if(row)y+=7;
            let rowHeight=0;
            ids.slice(row*3,row*3+3).forEach((id,i)=>{
              const item=app.ledger.items.find(item=>item.id===id),grade=summary.items.find(p=>p[0]===id)[1],cx=x+i*(cw+7);
              const cardY=y,nameHeight=css(text(item.name,cx+4,y+75,10,ink,cw-8,'center',16));
              const ch=70+8+nameHeight+css(14.4);rowHeight=Math.max(rowHeight,ch);
              // Add the plaque behind its already queued text.
              const at=commands.length-1;
              commands.splice(at,0,ctx=>{ctx.fillStyle=paper;ctx.beginPath();ctx.roundRect(cx,cardY,cw,ch,3);ctx.fill();});
              commands.push(ctx=>{
                const path='packages/art/'+id+'-portrait.png',loaded=images.get(path);
                if(loaded)fitted(ctx,loaded,cx+4,cardY+4,cw-8,70,true);
                else image(path).catch(()=>{});
              });
              text(app.ledger.gradeNames[grade-1],cx+4,y+74+nameHeight,9,ink,cw-8,'center',14.4);
            });
            y+=rowHeight;
          }
        };
        text('代表藏品 · 最多三件',x,y+1,12,paper,w,'left',20.4,firstHeading);
        y+=css(20.4)+10;cards(summary.featured);
        y+=10;text('公开藏品 · 每种最高品级',x,y+1,12,paper,w,'left',20.4);
        y+=css(20.4);
        if(!summary.items.length){
          y+=18;y+=css(text('还没有公开藏品',x,y+2,14,paper,w,'center',25.2))+18;
        }
        for(const grade of [5,4,3,2,1]){
          const ids=summary.items.filter(p=>p[1]===grade).map(p=>p[0]);
          if(!ids.length)continue;
          const heading=album.slots.find(s=>s.selector.includes('>h5:'));
          y+=12+1+10;
          text(app.ledger.gradeNames[grade-1],x,y,12,paper,w,'left',heading?.h||17,heading);
          y+=(heading?.h||17)+8;cards(ids);
        }
        y+=15;const cabinetHeight=y-cabinetY;
        commands.splice(insert,0,ctx=>{
          ctx.fillStyle=back;ctx.strokeStyle=frame;ctx.lineWidth=5;
          ctx.beginPath();ctx.roundRect(left+2.5,cabinetY+2.5,width-5,cabinetHeight-5,4);ctx.fill();ctx.stroke();
        });
      }
      if(self){
        const participation=app.friendSettings;
        const pendingNote=participation.revocationPending ?
          '藏品册已设为私密。撤下请求未确认，请重试撤下；完成后仍需主动重新公开。' : null;
        if(legendSlot){
          const settingsSource=manifest.templates['friend-self'];
          const legend=sourceSlot(settingsSource,'>legend:nth-child(1)');
          const note=sourceSlot(settingsSource,'>fieldset:nth-child(4)>p:nth-child(3)');
          const heading=sourceSlot(settingsSource,'>h4:nth-child(4)');
          const empty=sourceSlot(settingsSource,'>div:nth-child(5)>p:nth-child(1)');
          const publicLabel=sourceSlot(settingsSource,'>label:nth-child(2)');
          const offset=y+16+1-legend.y,settingsTop=legend.y+offset+legend.h/2,insert=commands.length;
          text(legend.text,legend.x,legend.y+offset,legend.fontSize,legend.color,width-26,'left',legend.lineHeight,legend);
          const checkbox=(id,label,x,yy,w,checked,size=12,disabled=false)=>{
            box(x,yy+2.5,13,13,checked?'#65816c':'#fff8e3','#65816c',2);
            if(checked)text('✓',x,yy,11,'#fff8e3',13,'center',15);
            text(label,x+22,yy,size,'#543f2b',w-22,'left',size*1.2);
            hits.push({selector:id,x,y:yy-9,w,h:36,disabled});
          };
          checkbox('#friend-public',publicLabel.text,left+15,publicLabel.y+offset,width-30,participation.public,13,!!pendingNote);
          const noteHeight=css(text(pendingNote||note.text,note.x,note.y+offset,note.fontSize,note.color,width-22,'left',note.lineHeight,note));
          const noteGrowth=noteHeight-css(note.lineHeight)*Math.round(note.h/note.lineHeight);
          text(heading.text,heading.x,heading.y+offset+noteGrowth,heading.fontSize,heading.color,width-22,'left',heading.lineHeight,heading);
          const choices=app.friendChoices(),cw=(width-26)/2,gridY=empty.y-(18+2)+offset+noteGrowth;
          if(!choices.length)text(empty.text,left+11,empty.y+offset+noteGrowth,empty.fontSize,empty.color,cw,'center',empty.lineHeight,empty);
          choices.forEach((item,i)=>checkbox('friend-featured:'+item.id,item.name,left+11+i%2*(cw+4),
            gridY+Math.floor(i/2)*40+9,cw,app.friendSettings.featured.includes(item.id)));
          const gridHeight=choices.length?Math.ceil(choices.length/2)*36+(Math.ceil(choices.length/2)-1)*4:36+css(empty.lineHeight);
          const footer=settingsSource.actions.find(a=>a.selector==='#friend-album-back');
          y=footer.y+offset+noteGrowth+gridHeight-(36+css(empty.lineHeight))-10;
          const height=y-8-settingsTop;
          commands.splice(insert,0,ctx=>{
            ctx.strokeStyle='#cdb98e';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(left,settingsTop,width,height,4);ctx.stroke();
          });
        }else{
        const settingsTop=y+24,insert=commands.length;y=settingsTop+21;
        text('我的展示设置',left+13,settingsTop-8,13,'#65816c',width-26,'left',15.6);
        const checkbox=(id,label,x,yy,w,checked,size=12,disabled=false)=>{
          box(x,yy+10,13,13,checked?'#65816c':'#fff8e3','#65816c',2);
          if(checked)text('✓',x,yy+8,11,'#fff8e3',13,'center',15);
          text(label,x+19,yy+8,size,'#543f2b',w-19,'left',size*1.8);
          hits.push({selector:id,x,y:yy,w,h:36,disabled});
        };
        checkbox('#friend-public','公开藏品册（默认关闭）',left+15,y,width-30,participation.public,13,!!pendingNote);y+=47;
        y+=text(pendingNote||'仅展示已点亮器物、最高品级和柜体主题；不展示钱袋或交易记录。关闭后不再展示。',
          left+10,y,11,'#8a7b60',width-20,'left',19.8)+10;
        y+=text('从仍持有的修复品选择代表藏品（最多三种）',left+10,y,12,'#543f2b',width-20,'left',20.4)+10;
        const choices=app.friendChoices(),cw=(width-24)/2;
        if(!choices.length)y+=text('暂无仍持有的修复品',left+10,y+18,12,'#543f2b',width-20,'center',21.6)+36;
        choices.forEach((item,i)=>checkbox('friend-featured:'+item.id,item.name,left+10+i%2*(cw+4),
          y+Math.floor(i/2)*40,cw,app.friendSettings.featured.includes(item.id)));
        y+=Math.ceil(choices.length/2)*40+10;
        const height=y-settingsTop;
        commands.splice(insert,0,ctx=>{
          ctx.strokeStyle='#cdb98e';ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(left,settingsTop,width,height,4);ctx.stroke();
        });
        }
        if(pendingNote){
          y+=10;control('#friend-retry-album','重试撤下藏品册',left,y,width);y+=50;
        }
      }
      y+=10;control('#friend-album-back','返回好友榜',left,y,width);y+=60;
      control('#friend-album-close','合上好友册',left,y,width);y+=50;
    }
    const contentHeight=y+25-sourceTop,height=Math.min(contentHeight,(844-52)*.8);
    const top=(844-height)/2,scrollMax=Math.max(0,contentHeight-height),scroll=Math.max(0,Math.min(app.scroll||0,scrollMax));
    app.scroll=scroll;app.scrollMax=scrollMax;app.drawerTop=top;
    gameplayCanvas ||= host.createCanvas();
    const density=Math.min(host.dpr || 2,2)*(host.width || 390)/390;
    gameplayCanvas.width=Math.round(390*density);gameplayCanvas.height=Math.ceil((contentHeight+9)*density);
    const ctx=gameplayCanvas.getContext('2d'),source=images.get(t.file);
    ctx.setTransform(density,0,0,density,0,0);
    ctx.drawImage(source,0,(bodyTop-3)*2,780,2,0,0,390,contentHeight+9);
    ctx.drawImage(source,0,sourceTop*2,780,headerHeight*2,0,0,390,headerHeight);
    ctx.save();ctx.translate(0,-sourceTop);
    for(const slot of t.slots.filter(s=>s.y<bodyTop&&!s.input)){
      const value=slot.selector==='#panel-title'?(shop?'随身工具':inspect?TOOL_DEFINITIONS[app.toolId].name:self?'我的公开藏品册':'好友藏品册'):slot.text;
      font.draw(ctx,value,slot.x,slot.y,{size:slot.fontSize,color:slot.color,font:slot.font,
        letterSpacing:slot.letterSpacing,maxWidth:slot.w,lineHeight:slot.lineHeight});
    }
    if(!t.slots.some(s=>s.selector==='#panel-title'))font.draw(ctx,shop?'随身工具':inspect?TOOL_DEFINITIONS[app.toolId].name:'好友藏品册',left,sourceTop+25,{size:22,maxWidth:width});
    commands.forEach(fn=>fn(ctx));ctx.restore();
    c.fillStyle='#39473575';c.fillRect(0,0,390,844);
    c.save();c.shadowColor='#283e4660';c.shadowBlur=24;c.shadowOffsetY=12;
    const radius=shop?13:7;
    c.fillStyle='#755331';c.beginPath();c.roundRect(26,top+9,338,height,radius);c.fill();c.restore();
    c.save();c.beginPath();c.roundRect(26,top,338,height,radius);c.clip();
    c.drawImage(gameplayCanvas,0,0,gameplayCanvas.width,contentHeight*density,0,top-scroll,390,contentHeight);c.restore();
    actions.push({selector:'#panel-surface',x:26,y:top,w:338,h:height});
    for(const action of [close,...hits]){
      const yy=action.y-sourceTop+top-scroll,y=Math.max(top+7,yy),bottom=Math.min(top+height-7,yy+action.h);
      if(bottom>y)actions.push({...action,y,h:bottom-y});
    }
    return true;
  }
  function drawers(c,app){
    const isDirectory=app.modal==='directory',scroll=app.scroll||0,clip={x:28,y:238,w:334,h:523};
    const template=manifest.templates[isDirectory?'directory':'achievements']||{slots:[],actions:[],images:[]};
    const slots=template.slots,sourceActions=template.actions,sourceImages=template.images;
    const ink='#543f2b',muted='#89795e',blue='#305b83',left=45,width=300;
    drawers.missingImages ||= new Set();
    const paintImage=(path,x,y,w,h)=>{
      if(!path)return;
      if(images.has(path))fitted(c,images.get(path),x,y,w,h,true);
      else if(!drawers.missingImages.has(path))image(path).catch(()=>drawers.missingImages.add(path));
    };
    const text=(value,x,y,size,color=ink,w=width,align='left',source)=>{
      font.draw(c,value,x,y,{size,color,maxWidth:w,align,font:source?.font,letterSpacing:source?.letterSpacing,
        lineHeight:source?.lineHeight||size*1.2,noWrap:!source||source.h<=source.lineHeight*1.4});
    };
    const rule=(x,y,w,color='#decdaa',h=1)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    c.fillStyle='#faf2d8';c.fillRect(clip.x,clip.y,clip.w,clip.h);
    c.save();c.beginPath();c.rect(clip.x,clip.y,clip.w,clip.h);c.clip();
    let y=252-scroll;
    const addAction=(a)=>{
      const x=Math.max(a.x,clip.x),yy=Math.max(a.y,clip.y),
        right=Math.min(a.x+a.w,clip.x+clip.w),bottom=Math.min(a.y+a.h,clip.y+clip.h);
      if(right>x&&bottom>yy)actions.push({...a,x,y:yy,w:right-x,h:bottom-yy});
    };
    const add=(id,label,x,yy,w,h,disabled=false,kind='claim',active=false)=>{
      c.save();c.globalAlpha=disabled?(kind==='claim'?.8:.5):1;
      c.fillStyle=kind==='claim'?(disabled?'#faf2d8':'#779794'):active?'#e7eede':kind==='summary'?'#eaf0db':'#fff8e3';
      c.strokeStyle=kind==='claim'?(disabled?'#d2bfa0':'#506f70'):active?'#819995':kind==='summary'?'#688786':'#c2ad8c';
      c.lineWidth=kind==='claim'?1.5:1;
      if(kind==='claim'&&!disabled)rule(x,yy+h-2,w,'#536d63',4);
      c.beginPath();c.roundRect(x,yy,w,h,kind==='claim'?5:4);c.fill();c.stroke();
      const size=kind==='summary'?12:13;
      text(label,x,yy+(h-size*1.4)/2,size,kind==='claim'?(disabled?muted:'#fff9de'):active?blue:kind==='summary'?'#496d70':ink,w,'center');
      c.restore();addAction({selector:id,x,y:yy,w,h,disabled});
    };
    if(app.modal==='reward-preview'){
      const preview=app.rewardPreview?.(),source=manifest.templates['reward-preview'];
      if(preview&&source){
        const rows=[],theme=CABINET_THEMES.find(t=>t.key===preview.theme);
        const cssLine=value=>Math.floor(value*64)/64;
        measureCanvas ||= host.createCanvas();
        const measure=measureCanvas.getContext('2d');
        let offset=0;
        for(const slot of source.slots.filter(s=>s.selector.startsWith('#drawer-body'))){
          const lineHeight=slot.lineHeight,sourceLines=Math.round(slot.h/lineHeight);
          let value=slot.text;
          if(slot.selector==='#drawer-body>p:nth-child(2)>b:nth-child(1)')value=preview.claimed?'已领取':'领取条件';
          else if(slot.selector==='#drawer-body>p:nth-child(2)')value=preview.condition;
          else if(slot.selector==='#drawer-body>div:nth-child(3)>p:nth-child(2)')
            value=theme?`领取后，在修复成就底部选择「${preview.themeLabel||THEMES[preview.theme]}」，为藏品柜换装。`:
              '这是已修复套系的图鉴封面纪念，图片展示实际奖励外观。封面不占六个文物格子，也不增加铜钱收益或器物品质。';
          else if(slot.selector==='#drawer-body>div:nth-child(3)>p:nth-child(3)')value=theme?.note;
          else if(slot.selector==='#drawer-body>div:nth-child(3)>p:nth-child(4)'&&!theme)value=null;
          // Retain captured ink positions and CSS paragraph margins as text wraps or disappears.
          if(value==null){offset-=sourceLines*cssLine(lineHeight)+12;continue;}
          const options={size:slot.fontSize,color:slot.color,font:slot.font,letterSpacing:slot.letterSpacing,maxWidth:300,lineHeight};
          const height=font.draw(measure,value,0,0,options);
          rows.push({value,x:slot.x,y:slot.y+offset,options});
          offset+=(Math.round(height/lineHeight)-sourceLines)*cssLine(lineHeight);
        }
        const back=source.actions.find(a=>Object.hasOwn(a.data||{},'rewardBack'));
        const backY=back.y+offset;
        app.scrollMax=Math.max(0,backY+back.h+20-clip.y-clip.h);
        const rewardScroll=app.scroll=Math.max(0,Math.min(scroll,app.scrollMax));
        c.fillStyle='#f3e7c9';c.strokeStyle='#d6c197';c.lineWidth=1;
        c.beginPath();c.roundRect(45,252-rewardScroll,300,283,6);c.fill();c.stroke();
        // v5 captures an inline SVG, so its viewport is not an IMG slot.
        const imageSlot=source.images[0]||source.previewBounds;
        if(imageSlot)paintImage(preview.file,imageSlot.x,imageSlot.y-rewardScroll,imageSlot.w,imageSlot.h);
        for(const row of rows)font.draw(c,row.value,row.x,row.y-rewardScroll,row.options);
        c.fillStyle='#f6ecd3';c.strokeStyle='#ad936b';c.lineWidth=1;
        c.beginPath();c.roundRect(back.x,backY-rewardScroll,back.w,back.h,6);c.fill();c.stroke();
        text('返回修复成就',back.x,backY-rewardScroll+12,16,ink,back.w,'center');
        addAction({selector:'#reward-back',x:back.x,y:backY-rewardScroll,w:back.w,h:back.h,disabled:false});
      }
      c.restore();return;
    }
    if(isDirectory){
      const filters=[['all','全部'],...app.ledger.categories.map(i=>[i.id,i.name])];
      let x=left,filterY=y;
      for(const [id,label] of filters){
        const source=sourceActions.find(a=>a.data?.category===id);
        const icon=sourceImages.find(i=>i.selector.startsWith(`[data-category="${id}"]`));
        const w=source?.w||label.length*13+16+(icon?14:0),h=34;
        if(x>left&&x+w>left+width){x=left;filterY+=h+6;}
        add('category:'+id,icon?'':label,x,filterY,w,h,false,'category',app.category===id);
        if(icon){paintImage(icon.src,x+8,filterY+11.64,14,14);text(label,x+22,filterY+8,13,app.category===id?blue:ink,w-30);}
        x+=w+6;
      }
      y=filterY+34+16;
      const sourceRow=sourceActions.find(a=>a.data?.item);
      const rowHeight=sourceRow?.h||84;
      for(const item of app.ledger.items.filter(i=>app.category==='all'||i.category===app.category)){
        const s=app.summary(item.id),known=s.total>0;
        const icon=sourceImages.find(i=>i.selector.startsWith(`[data-category="${item.category}"]`));
        c.save();if(!known)c.globalAlpha=.55;
        paintImage(known?'packages/art/'+item.id+'-portrait.png':icon?.src,left,y+16,32,38);
        text(known?item.name:'未发现的器物',left+40,y+16,20,ink,202);
        text(known?`累计修复 ${s.total} · 在藏 ${s.held} · 售出 ${s.sold}`:`${app.ledger.categories.find(g=>g.id===item.category)?.name} · 尚未修复`,left+40,y+51,11,muted,202);
        text(known?app.ledger.gradeNames[s.best-1]+' ›':'未点亮 ›',left+230,y+32.5,13,'#5c7d8a',70,'right');
        rule(left,y+rowHeight-1,width);c.restore();
        addAction({selector:'item:'+item.id,x:left,y,w:width,h:rowHeight});y+=rowHeight;
      }
      text('同一种器物升品级时，会移动到更高品质的架子。历史数量与成交记录全部保留。',left,y+12,12,muted,width);
      y+=12+45.6+20;
    }else{
      const awards=app.awards(),ready=awards.filter(a=>a.status==='ready');
      const tabs=[['all','全部任务'],['ready','可领取 '+ready.length],['sets','图鉴套系']];
      let x=left;
      rule(left,y+37,width,'#d2bd8e');
      for(const [id,label] of tabs){
        const source=sourceActions.find(a=>a.data?.filter===id);
        const slot=slots.find(s=>s.selector===source?.selector);
        const w=(source?.w||67.1)+(id==='ready'?Math.max(0,String(ready.length).length-1)*7:0);
        text(label,x+5,y+(app.filter===id?8:9),14,app.filter===id?blue:muted,w-10,'center',slot);
        if(app.filter===id)rule(x,y+36,w,'#5a7d95',2);
        addAction({selector:'filter:'+id,x,y,w,h:38,disabled:false});x+=w+5;
      }
      const summary=slots.find(s=>s.selector==='#drawer-body>div:nth-child(2)>span:nth-child(1)');
      text(`已领取 ${app.snapshot().claimed.length} / ${awards.length} 项`,left,(summary?.y||312.5)-scroll,11,muted,190);
      const claimAll=sourceActions.find(a=>Object.hasOwn(a.data||{},'claimAll'));
      add('claim-all','领取全部奖励',claimAll?.x||251,(claimAll?.y||304)-scroll,claimAll?.w||93,claimAll?.h||33,!ready.length,'summary');
      const claims=sourceActions.filter(a=>a.data?.claim);
      // Captured article slots form relative row patterns, not fixed filtered positions.
      const patterns=claims.map((claim,index)=>{
        const prefix=`#drawer-body>article:nth-child(${index+3})>`;
        const rowSlots=slots.filter(s=>s.selector.startsWith(prefix));
        const title=rowSlots.find(s=>s.selector.includes('>h3:'));
        return{claim,prefix,slots:rowSlots,top:(title?.y||369)-16,
          images:sourceImages.filter(i=>i.selector.startsWith(prefix))};
      });
      const list=awards.filter(a=>app.filter==='all'||(app.filter==='ready'?a.status==='ready':a.group==='sets'));
      y=353-scroll;
      for(const a of list){
        const index=patterns.findIndex(p=>p.claim.data.claim===a.id);
        const pattern=patterns[index]||patterns[0],top=pattern?.top||353;
        const rewardButtons=sourceActions.filter(b=>catalog?.rewards.find(r=>r.id===b.data?.reward)?.achievement===a.id);
        const rowHeight=index>=0&&patterns[index+1]?patterns[index+1].top-top:
          rewardButtons.length?135.4537+rewardButtons.length*53:135.4537;
        const rowSlots=pattern?.slots||[];
        const title=rowSlots.find(s=>s.selector.includes('>h3:'));
        const condition=rowSlots.find(s=>s.selector.includes('>p:'));
        const reward=rowSlots.find(s=>s.selector.includes('>div:nth-child(3)'));
        const number=rowSlots.find(s=>s.selector.includes('>span:nth-child(5)'));
        const tx=title?.x||83,tw=(pattern?.claim.x||294)-9-tx;
        const at=(slot,fallback)=>(slot?.y??top+fallback)-top+y;
        if(a!==list[0])rule(left,y,width);
        const sealY=y+(rowHeight-34)/2;
        const icon=catalog?.achievements.find(i=>i.id===a.id)?.icon||a.icon;
        const iconPath=icon?'packages/art/'+icon.split('/').at(-1):'packages/art/'+a.id+'.png';
        paintImage(iconPath,left,sealY,28,34);
        if(!images.has(iconPath)&&pattern&&top+(rowHeight+34)/2<=844&&images.has(template.file)){
          c.drawImage(images.get(template.file),44.8363,top+(rowHeight-34)/2,28,34,left,sealY,28,34);
        }else{
          c.strokeStyle=a.status==='ready'?'#ac6548':'#b59a72';c.lineWidth=1;
          c.beginPath();c.roundRect(left,sealY,28,34,3);c.stroke();
          if(!images.has(iconPath))text(a.status==='claimed'?'成':a.status==='ready'?'赏':'修',left,sealY+5,18,a.status==='ready'?'#ac6548':'#9c7c54',28,'center');
        }
        text(a.name,tx,at(title,16),19,ink,tw,'left',title);
        text(a.condition,tx,at(condition,47),11,muted,tw,'left',condition);
        text(a.reward,tx,at(reward,70.5),12,'#9a713d',tw,'left',reward);
        const rewards=catalog?.rewards.filter(r=>r.achievement===a.id)||[];
        pattern?.images.forEach((i,n)=>paintImage(rewards[n]?'packages/art/'+rewards[n].id+'.png':i.src,i.x,i.y-top+y,i.w,i.h));
        for(const source of rewardButtons){
          const reward=catalog.rewards.find(r=>r.id===source.data.reward);
          const ry=source.y-top+y;
          c.fillStyle='#fff8e3';c.strokeStyle='#d6c197';c.lineWidth=1;
          c.beginPath();c.roundRect(source.x,ry,source.w,source.h,4);c.fill();c.stroke();
          paintImage('packages/art/'+reward.id+'.png',source.x+6,ry+5,45,36);
          text(reward.name+' ›',source.x+57,ry+15,11,'#7d6848',source.w-62);
          addAction({selector:'reward:'+reward.id,x:source.x,y:ry,w:source.w,h:source.h,disabled:false});
        }
        const progressY=at(number,104.5)-8;
        rule(tx,progressY,tw,'#e2d3b4',5);
        rule(tx,progressY,tw*Math.max(0,Math.min(1,a.progress/a.target||0)),a.status==='ready'?'#648e92':'#8ea69a',5);
        const progressLabel=a.group==='quality'?`最高修复 ${app.ledger.gradeNames[Math.max(0,a.progress-1)]} / ${app.ledger.gradeNames[a.target-1]}`:`${a.progress} / ${a.target}`;
        text(progressLabel,tx,at(number,104.5),10,muted,tw,'right',number);
        const claim=pattern?.claim;
        add('claim:'+a.id,a.status==='claimed'?'已领取':a.status==='ready'?'领取':'未达成',claim?.x||294,(claim?.y??top+48.3)-top+y,claim?.w||51,claim?.h||38,a.status!=='ready');
        y+=rowHeight;
      }
      if(!list.length){text('这一页的奖励已经收好。继续修复新器物，会有新的成就等你。',left,y+12,12,muted,width);y+=77.6;}
      const themes=app.availableThemes();
      if(themes.length){
        text('已解锁的陈列主题',left,y+16,19);y+=52;
        text('点选后回到藏品柜查看。柜背、框架、抽屉和铭牌会一起换色。',left,y,12,muted,width);y+=55;
        let x=left,rowY=y;
        for(const [id,label] of themes){
          const value=label+(app.theme===id?' · 使用中':''),w=Math.min(width,value.length*13+18);
          if(x>left&&x+w>left+width){x=left;rowY+=44;}
          add('theme:'+id,value,x,rowY,w,36,false,'theme',app.theme===id);x+=w+8;
        }
        y=rowY+52;
      }
      text('图鉴按历史修复记录计分。出售不会扣除进度，每项奖励只领一次。',left,y+12,12,muted,width);y+=12+45.6+20;
    }
    c.restore();app.scrollMax=Math.max(0,y+scroll+25-clip.y-clip.h);
  }
  return{manifest,actions,image,drawText,button,panel,drawers,gameplay,repairTool,begin(){actions.length=0;},
    hit(x,y){return [...actions].reverse().find(a=>!a.disabled&&x>=a.x&&x<=a.x+a.w&&y>=a.y&&y<=a.y+a.h);}};
}
