import * as THREE from 'three';
import {createArtifact,disposeArtifact} from '../../art-library/src/models.mjs';
import {items,summary,gradeNames,state,friendMode} from './state.mjs';
import {cabinetPages} from './shelf-pages.mjs';
import {applyAssetTextures} from '../../repair-module/src/asset-textures.mjs';
import {THEMES,cabinetSVG} from './cabinet-skins.mjs';
import {recordCondition} from './collection-records.mjs';
import {applyArtifactCondition,conditionLabel} from '../../repair-module/src/condition-appearance.mjs';

const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const WIDTH=390,HEIGHT=844;
const assets=window.__COLLECTION_ART||{};
const image=path=>{const img=new Image();img.src=assets[path]||`./assets/${path}`;return img;};
const cabinetThemes=Object.fromEntries(THEMES.map(t=>[t.key,[t.back,t.frame,t.edge,t.light,t.drawer,t.plaque,t.ink]]));

function fitArtifact(artifact,parent,id,size=88){
  if(['C001','T001'].includes(id))artifact.root.rotation.x=1.06;
  artifact.root.rotation.y=-.12;
  const b=new THREE.Box3().setFromObject(artifact.root);
  const s=b.getSize(new THREE.Vector3());
  artifact.root.scale.setScalar(size/Math.max(s.x,s.y,s.z));
  const bb=new THREE.Box3().setFromObject(artifact.root),center=bb.getCenter(new THREE.Vector3());
  artifact.root.position.set(-center.x,-bb.min.y,0);
  parent.add(artifact.root);
}
function rounded(ctx,x,y,w,h,r,fill,stroke='#865531',line=1.6){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
}
function polygon(ctx,points,fill,stroke='#865531'){
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
  ctx.fillStyle=fill;ctx.fill();ctx.lineWidth=1.6;ctx.strokeStyle=stroke;ctx.stroke();
}
function stroke(ctx,points,color='#885733',width=1.2){
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.stroke();
}

export class CollectionRoom {
  constructor(canvas,labelContainer,onItem){
    this.canvas=canvas;this.labels=labelContainer;this.onItem=onItem;
    this.paint=document.getElementById('painted-room');
    this.paint.width=WIDTH*2;this.paint.height=HEIGHT*2;this.ctx=this.paint.getContext('2d');
    this.active=3;this.page=0;this.x=0;this.targetX=0;this.artifacts=[];this.entries=[];this.theme=state.theme;this.paused=false;
    // Inline SVG shares the paint layer, below real THREE artifacts and labels.
    this.skinLayer=document.createElement('div');
    this.skinLayer.setAttribute('aria-hidden','true');
    this.skinLayer.style.cssText=`position:absolute;inset:0;width:${WIDTH}px;height:${HEIGHT}px;z-index:-2;pointer-events:none;overflow:hidden`;
    this.skinLayer.hidden=true;this.paint.after(this.skinLayer);
    this.original=image('workshop-coherent.jpg');
    this.original.decode().then(()=>this.drawRoom()).catch(()=>this.drawRoom());
    this.renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.setSize(WIDTH,HEIGHT,false);
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=.95;
    this.scene=new THREE.Scene();
    this.camera=new THREE.OrthographicCamera(-WIDTH/2,WIDTH/2,HEIGHT/2,-HEIGHT/2,.1,2000);
    this.camera.position.set(0,0,900);this.camera.lookAt(0,0,0);
    this.scene.add(new THREE.HemisphereLight('#fff9e9','#a49d83',1.5));
    const sunlight=new THREE.DirectionalLight('#fff4dd',2);
    sunlight.position.set(-300,600,700);this.scene.add(sunlight);
    this.refresh();
    let start=null,swiping=false,suppressClick=false;
    for(const surface of [canvas,this.labels]){
      surface.addEventListener('pointerdown',e=>{
        start=e.clientX;swiping=false;
        if(surface===canvas)surface.setPointerCapture(e.pointerId);
      });
      surface.addEventListener('pointermove',e=>{
        if(start!==null&&Math.abs(e.clientX-start)>32){
          swiping=true;surface.setPointerCapture(e.pointerId);
        }
      });
      surface.addEventListener('pointerup',e=>{
        if(start!==null&&Math.abs(e.clientX-start)>32){
          suppressClick=true;this.onSwipe?.(e.clientX<start?1:-1);
          setTimeout(()=>suppressClick=false,0);
        }
        start=null;swiping=false;
      });
      surface.addEventListener('pointercancel',()=>{start=null;swiping=false;});
    }
    this.labels.addEventListener('click',e=>{
      if(suppressClick||swiping){e.preventDefault();e.stopImmediatePropagation();}
    },true);
    window.addEventListener('message',e=>{if(e.source===parent&&e.data?.type==='collection-visibility')this.paused=!e.data.visible;});
    this.animate=this.animate.bind(this);requestAnimationFrame(this.animate);
  }
  drawCabinet(ctx,offset,grade){
    if(cabinetThemes[this.theme])return;
    ctx.save();ctx.translate(offset,0);
    const hasArt=this.original.complete&&this.original.naturalWidth>0;
    const theme=cabinetThemes[this.theme];
    const [back,frame,edge,light,drawer,plaque,ink]=theme||[];
    const plank=(x,y,w,h)=>{
      rounded(ctx,x,y,w,h,2,frame||'#d9a66a',edge||undefined);
      if(hasArt){
        ctx.save();ctx.beginPath();ctx.roundRect(x+1,y+1,w-2,h-2,2);ctx.clip();
        // These are the exact painted wood strokes of the approved homepage.
        if(theme){ctx.globalCompositeOperation='soft-light';ctx.globalAlpha=.58;}
        ctx.drawImage(this.original,120,50,650,55,x,y,w,h);ctx.restore();
      }
      stroke(ctx,[[x+3,y+h-3],[x+w-3,y+h-3]],edge||'#a8794b');
      stroke(ctx,[[x+3,y+3],[x+w-3,y+3]],light||'#f6d5a0');
    };
    // Side depth, interior panel, jointed uprights and footed cupboard doors.
    polygon(ctx,[[22,232],[39,215],[366,215],[370,686],[350,705],[22,705]],edge||'#a77147',edge||undefined);
    rounded(ctx,30,232,323,450,3,back||'#9f704e',edge||undefined);
    for(const x of [44,201])for(const y of [246,374,502]){
      rounded(ctx,x,y,145,103,1,back||'#b88a5f',edge||'#855d3b',1.2);
      if(hasArt){
        ctx.save();ctx.globalAlpha=.56;
        if(theme)ctx.globalCompositeOperation='soft-light';
        ctx.drawImage(this.original,242,326,105,84,x+1,y+1,143,101);ctx.restore();
      }
      polygon(ctx,[[x,y+103],[x+145,y+103],[x+152,y+112],[x-7,y+112]],drawer||'#e5ba7e',edge||undefined);
      stroke(ctx,[[x+5,y+5],[x+140,y+5]],theme?`${light}88`:'#efc89788',1);
    }
    plank(22,226,335,21);plank(24,680,333,17);
    plank(24,244,15,438);plank(344,244,13,438);plank(188,245,13,381);
    for(const y of [352,480,608])plank(37,y,308,11);
    for(const x of [41,198]){
      rounded(ctx,x,630,146,47,2,frame||'#d6a16b',edge||undefined);
      rounded(ctx,x+8,637,130,31,1,drawer||'#dbaf7a',edge||'#a47748',1);
      stroke(ctx,[[x+15,650],[x+51,650]],light||'#ebc18c',1);
      rounded(ctx,x+64,645,8,16,3,'#ad804b','#775437',1);
      ctx.fillStyle='#ead1a3';ctx.beginPath();ctx.arc(x+68,651,2,0,Math.PI*2);ctx.fill();
    }
    plank(20,698,22,10);plank(334,698,22,10);
    // Painted grade plaque occupies the same wooden sign language as home.
    rounded(ctx,136,212,118,35,5,frame||'#e6be83',edge||'#8b5e36',2);
    rounded(ctx,142,217,106,24,2,plaque||'#f2d5a1',edge||'#bd8c53',1);
    ctx.font='20px "Kaiti SC","STKaiti","KaiTi",serif';ctx.textAlign='center';ctx.fillStyle=ink||'#6b452d';
    ctx.fillText(`${gradeNames[grade-1]}架`,195,236);
    ctx.restore();
  }
  drawSkins(){
    const themed=Boolean(cabinetThemes[this.theme]);
    this.skinLayer.hidden=!themed;
    if(!themed)return;
    const pages=[];
    for(let p=Math.max(0,this.page-1);p<=Math.min(this.pages.length-1,this.page+1);p++)pages.push(p);
    const key=`${this.theme}:${this.active}:${pages.join(',')}`;
    if(key!==this.skinKey){
      this.skinLayer.innerHTML=pages.map(p=>cabinetSVG(this.theme,{
        label:`${gradeNames[this.active-1]}架`,prefix:`room-${this.theme}-${this.active}-${p}`,artifacts:false
      })).join('');
      this.skinKey=key;
      for(const svg of this.skinLayer.children){
        svg.style.cssText=`position:absolute;inset:0;width:${WIDTH}px;height:${HEIGHT}px`;
      }
    }
    [...this.skinLayer.children].forEach((svg,i)=>{
      svg.style.transform=`translateX(${pages[i]*WIDTH-this.x}px)`;
    });
  }
  drawRoom(){
    const c=this.ctx;c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,WIDTH,HEIGHT);
    c.fillStyle='#f8f0d4';c.fillRect(0,0,WIDTH,HEIGHT);
    if(this.original.complete&&this.original.naturalWidth){
      // Unblurred bamboo and stone floor from the approved illustration.
      c.drawImage(this.original,421,216,154,490,-9,164,72,398);
      c.drawImage(this.original,450,745,385,168,0,580,390,170);
    }
    c.fillStyle='#faf2db';c.fillRect(0,735,390,109);
    polygon(c,[[16,175],[370,175],[378,190],[9,190]],'#d4a36c');
    stroke(c,[[18,180],[372,180]],'#edc891',2);
    for(let p=Math.max(0,this.page-1);p<=Math.min(this.pages.length-1,this.page+1);p++)
      this.drawCabinet(c,p*WIDTH-this.x,this.active);
    this.drawSkins();
    c.setTransform(1,0,0,1,0,0);
  }
  refresh(){
    this.artifacts.forEach(a=>disposeArtifact(a));this.artifacts=[];
    this.entries.forEach(e=>{
      e.mount.traverse(object=>{if(object.userData.cabinetShadow){object.geometry.dispose();object.material.dispose();}});
      e.mount.removeFromParent();
    });this.entries=[];
    this.labels.replaceChildren();
    this.pages=cabinetPages(items,state.records,this.active);
    this.page=Math.min(this.page,this.pages.length-1);this.targetX=this.page*WIDTH;
    this.loadedPages=[];
    const g=this.active;
    for(let p=Math.max(0,this.page-1);p<=Math.min(this.pages.length-1,this.page+1);p++){
      this.loadedPages.push(p);
      const owned=this.pages[p];
      for(let slot=0;slot<6;slot++){
        const row=Math.floor(slot/2),col=slot%2,px=col?273:116,baseline=340+row*128;
        const mount=new THREE.Group();this.scene.add(mount);
        const item=owned[slot],s=item?summary(item.id):null;
        if(item){
          const a=createArtifact(item.id,g,{textureSize:512});fitArtifact(a,mount,item.id,88);this.artifacts.push(a);
          applyAssetTextures(a,item.id,g);
          applyArtifactCondition(a.root,recordCondition(s.exhibit));
          const shadow=new THREE.Mesh(new THREE.CircleGeometry(34,32),new THREE.MeshBasicMaterial({color:'#735733',transparent:true,opacity:.12,depthWrite:false}));
          shadow.userData.cabinetShadow=true;
          shadow.scale.y=.11;shadow.position.set(0,-1,-10);mount.add(shadow);
        }
        const button=document.createElement('button');button.className=`object-label${item?'':' empty'}`;
        button.hidden=true;button.dataset.cabinet=String(p);if(item)button.dataset.itemId=item.id;
        if(item){button.dataset.condition=String(recordCondition(s.exhibit)??'unknown');button.dataset.recordId=s.exhibit.id;}
        button.innerHTML=item?`<span class="touch-area"></span><strong>${item.name}</strong><small>在藏 ${s.held} · ${conditionLabel(recordCondition(s.exhibit))}</small>`:`<span class="touch-area"></span><strong>等下一件旧物</strong><small>修好便留下一个位置</small>`;
        if(friendMode)button.innerHTML=item?`<span class="touch-area"></span><strong>${item.name}</strong><small>公开留影 · ${gradeNames[g-1]}</small>`:`<span class="touch-area"></span><strong>待点亮的器物</strong><small>暂无公开留影</small>`;
        button.setAttribute('aria-label',item?`${item.name}，${gradeNames[g-1]}，${conditionLabel(recordCondition(s.exhibit))}，累计修复${s.total}件，在藏${s.held}件，售出${s.sold}件`:`${gradeNames[g-1]}空陈列位，查看图鉴`);
        if(friendMode)button.setAttribute('aria-label',item?`${item.name}，${gradeNames[g-1]}，公开留影`:`${gradeNames[g-1]}空陈列位，查看图鉴`);
        button.onclick=()=>this.onItem(item?.id||null,g);
        this.labels.append(button);this.entries.push({mount,button,grade:g,page:p,px,baseline});
      }
    }
    this.drawRoom();
  }
  select(g,page=0){
    const pages=cabinetPages(items,state.records,g),p=Math.max(0,Math.min(pages.length-1,page));
    const gradeChanged=g!==this.active,changed=gradeChanged||p!==this.page;
    this.active=g;this.page=p;this.targetX=p*WIDTH;
    if(gradeChanged||reduced)this.x=this.targetX;
    if(changed&&(gradeChanged||!this.loadedPages.includes(p)))this.refresh();
    else if(changed)this.drawRoom();
  }
  setTheme(theme){this.theme=theme;this.drawRoom();}
  animate(t){
    requestAnimationFrame(this.animate);
    if(this.paused||document.hidden){this.last=t;return;}
    const dt=Math.min(.06,(t-(this.last??t))/1000);this.last=t;
    const lastX=this.x;this.x=THREE.MathUtils.damp(this.x,this.targetX,9,dt);
    if(Math.abs(lastX-this.x)>.005)this.drawRoom();
    for(const e of this.entries){
      const x=e.page*WIDTH+e.px-this.x;
      e.mount.position.set(x-WIDTH/2,HEIGHT/2-e.baseline,0);
      const visible=e.grade===this.active&&e.page===this.page&&Math.abs(this.x-this.targetX)<40;
      e.button.hidden=!visible;e.button.style.left=`${e.px}px`;e.button.style.top=`${e.baseline-87}px`;
    }
    this.renderer.render(this.scene,this.camera);
  }
}

export class ArtifactViewer {
  constructor(canvas){
    this.canvas=canvas;this.renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.25;
    this.scene=new THREE.Scene();this.scene.add(new THREE.HemisphereLight('#fff7e6','#a49174',3.6));
    const light=new THREE.DirectionalLight('#ffe9c7',4);light.position.set(-3,5,6);this.scene.add(light);
    this.camera=new THREE.PerspectiveCamera(38,1,.1,30);this.camera.position.set(0,.9,6.5);this.camera.lookAt(0,.2,0);
    this.mount=new THREE.Group();this.scene.add(this.mount);
    let drag=null;
    canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
    canvas.addEventListener('pointermove',e=>{
      if(!drag)return;this.mount.rotation.y+=(e.clientX-drag.x)*.012;this.mount.rotation.x+=(e.clientY-drag.y)*.01;
      drag={x:e.clientX,y:e.clientY};
    });
    canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);
    this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas);this.running=false;
  }
  resize(){const r=this.canvas.getBoundingClientRect();if(!r.width||!r.height)return;this.renderer.setSize(r.width,r.height,false);this.camera.aspect=r.width/r.height;this.camera.updateProjectionMatrix();}
  show(id,grade,condition=null,recordId=''){
    if(this.artifact)disposeArtifact(this.artifact);this.artifact=createArtifact(id,grade,{textureSize:768});
    applyAssetTextures(this.artifact,id,grade);
    const appearance=applyArtifactCondition(this.artifact.root,condition);
    this.canvas.dataset.condition=String(appearance.condition??'unknown');this.canvas.dataset.recordId=recordId;
    this.canvas.setAttribute('aria-label',`${id}三维文物，${appearance.label}`);
    this.mount.add(this.artifact.root);this.mount.rotation.set(['C001','T001'].includes(id)?.65:0,0,0);
    this.mount.scale.setScalar(reduced?1:.8);this.mount.position.y=reduced?0:-.3;
    this.start=performance.now();this.flipTo=null;this.resize();
    if(!this.running){this.running=true;requestAnimationFrame(t=>this.frame(t));}
  }
  flip(){this.flipTo=this.mount.rotation.x+Math.PI;}
  frame(t){
    if(!this.running)return;const dt=Math.min(.05,(t-(this.last??t))/1000);this.last=t;
    const p=reduced?1:Math.min(1,(t-this.start)/600);this.mount.position.y=-.3*(1-p);this.mount.scale.setScalar(.8+.2*p);
    if(this.flipTo!==null){this.mount.rotation.x=reduced?this.flipTo:THREE.MathUtils.damp(this.mount.rotation.x,this.flipTo,7,dt);if(Math.abs(this.mount.rotation.x-this.flipTo)<.005)this.flipTo=null;}
    this.renderer.render(this.scene,this.camera);requestAnimationFrame(t2=>this.frame(t2));
  }
  close(){this.running=false;this.last=null;}
}
