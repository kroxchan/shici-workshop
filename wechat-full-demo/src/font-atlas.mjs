export async function createFont(host,manifest){
  const images={};
  const scratch=host.createCanvas(),c=scratch.getContext('2d');
  for(const [name,s] of Object.entries(manifest.styles))images[name]=await host.loadImage(s.file);
  function draw(ctx,text,x,y,{size=14,color='#543f2b',font='',maxWidth=Infinity,lineHeight=size*1.3,align='left',noWrap=false,letterSpacing=0}={}){
    text=String(text??'');const kai=font.search(/Kaiti|STKaiti|KaiTi/i),sans=font.indexOf('PingFang');
    const family=sans>=0&&(kai<0||sans<kai)?'sans':'kai';
    const name=/\b(?:[6-9]00|bold)\b/i.test(font)&&manifest.styles[family+'-bold']?family+'-bold':family,style=manifest.styles[name];
    let ratio=size/manifest.size;
    if(noWrap&&Number.isFinite(maxWidth)&&!text.includes('\n')){
      const measured=[...text].reduce((n,ch)=>n+(style.glyphs[ch]?.advance??24)*ratio+letterSpacing,0);
      if(measured>maxWidth)ratio*=maxWidth/measured;
    }
    const lines=[''];let width=0;
    for(const char of text){
      const g=style.glyphs[char],advance=(g?.advance??24)*ratio+letterSpacing;
      if(char==='\n'||(!noWrap&&width+advance>maxWidth+.01)){lines.push(char==='\n'?'':char);width=char==='\n'?0:advance;}
      else{lines[lines.length-1]+=char;width+=advance;}
    }
    const lineWidths=lines.map(line=>[...line].reduce((n,ch)=>n+(style.glyphs[ch]?.advance??24)*ratio+letterSpacing,0));
    const boxWidth=Number.isFinite(maxWidth)?maxWidth:Math.max(1,...lineWidths);
    const transform=ctx.getTransform?.();
    const fallbackDensity=2; // The composition UI is always 780 × 1688 for a 390 × 844 layout.
    const density=Math.max(1,Math.hypot(transform?.a??fallbackDensity,transform?.b??0),Math.hypot(transform?.c??0,transform?.d??fallbackDensity));
    const logicalWidth=Math.ceil(boxWidth+size*2),logicalHeight=Math.ceil(lines.length*lineHeight+size*2);
    scratch.width=Math.ceil(logicalWidth*density);scratch.height=Math.ceil(logicalHeight*density);
    c.setTransform(density,0,0,density,0,0);
    c.clearRect(0,0,scratch.width,scratch.height);c.globalCompositeOperation='source-over';
    for(const [i,line] of lines.entries()){
      const w=[...line].reduce((n,ch)=>n+(style.glyphs[ch]?.advance??24)*ratio+letterSpacing,0);
      let xx=size+(align==='center'?(boxWidth-w)/2:align==='right'?boxWidth-w:0);
      for(const char of line){const g=style.glyphs[char];if(g)c.drawImage(images[name],g.x,g.y,g.w,g.h,xx-4*ratio,size+i*lineHeight+((style.ascent??38)-49)*ratio,g.w*ratio,g.h*ratio);xx+=(g?.advance??24)*ratio+letterSpacing;}
    }
    c.globalCompositeOperation='source-in';c.fillStyle=color;c.fillRect(0,0,scratch.width,scratch.height);
    ctx.drawImage(scratch,x-size,y-size,logicalWidth,logicalHeight);
    return lines.length*lineHeight;
  }
  return{draw};
}
