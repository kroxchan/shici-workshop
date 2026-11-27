import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {computeBoundsTree,acceleratedRaycast} from 'three-mesh-bvh';
import porcelainTexture from '../../art-library/assets/textures/C001_G1_C001_G1_inner.png';
import undersideTexture from '../../art-library/assets/textures/C001_G1_C001_G1_outer.png';
import {createArtifact,disposeArtifact} from '../../art-library/src/models.mjs';
import {platePieces,bakePlateMaps} from './plate-asset-adapter.mjs';
import {artifactPieces} from './artifact-asset-adapter.mjs';
import {applyAssetTextures} from './asset-textures.mjs';
import {applyArtifactCondition,conditionLabel} from './condition-appearance.mjs';
import {setRepairDomain} from './repair-domain.mjs';
import {RepairModel,cells as plateCells,seams as plateSeams} from './repair-model.mjs';
import {createCleanAtlas,paintSoil,surfaceDepth} from './clean-surface.mjs';
import {boundaryAngle,fracturePoint} from './fractures.mjs';
import {toolFeel,glaze} from './tool-feel.mjs';
import {repairIdentity} from './repair-identity.mjs';
import {interpolatePose} from './work-pose.mjs';
import {trayFit} from './tray-fit.mjs';
import {assemblyDragPoint} from './drag-plane.mjs';
import {fitBench} from './bench-layout.mjs';
import {jointAppearance} from './joint-appearance.mjs';
import {latestCompleted} from './recent-artifact.mjs';
import {workGesture,workPrompts} from './interaction-policy.mjs';
import './finish-reveal.mjs';
window.ToolFeel={toolFeel,glaze};
window.repairIdentity=repairIdentity;
window.latestCompletedArtifact=latestCompleted;
window.RepairInteraction={workPrompts};

// Original ceramic model and painted texture; no game state or remote assets.
function paintCeramic(bottom = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  c.fillStyle = '#faf3df'; c.fillRect(0, 0, 1024, 1024);
  c.translate(512, 512);
  c.strokeStyle = '#173d68'; c.fillStyle = '#153c68';
  const circle = (r, w) => { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke(); };
  if (bottom) {
    circle(165, 3); circle(173, 2);
    c.lineWidth = 4; c.strokeRect(-58, -62, 116, 124);
    c.font = '42px "Kaiti SC", "STKaiti", serif'; c.textAlign = 'center';
    c.fillText('拾', -28, -10); c.fillText('瓷', 28, -10);
    c.fillText('工', -28, 40); c.fillText('坊', 28, 40);
  } else {
    circle(472, 6); circle(458, 2); circle(370, 4); circle(356, 2);
    for (let i = 0; i < 48; i++) {
      c.save(); c.rotate(i * Math.PI / 24); c.translate(0, -414);
      c.lineWidth = 2; c.beginPath(); c.moveTo(-12, 0);
      c.bezierCurveTo(-12, -17, 12, -17, 12, 0);
      c.bezierCurveTo(9, 14, -9, 14, -12, 0); c.stroke(); c.restore();
    }
    c.lineCap = 'round'; c.lineWidth = 9;
    c.beginPath(); c.moveTo(-220, 235); c.bezierCurveTo(-65, 180, 85, -80, 165, -280); c.stroke();
    c.lineWidth = 5;
    for (const [x,y,ex,ey] of [[-90,140,-190,-70],[30,-25,-110,-205],[75,-95,235,-155],[0,35,170,115]]) {
      c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo((x+ex)/2,ey,ex,ey); c.stroke();
    }
    function flower(x,y,s) {
      c.save(); c.translate(x,y); c.scale(s,s);
      for(let j=0;j<8;j++) {
        c.save(); c.rotate(j*Math.PI/4); c.globalAlpha=.94;
        c.beginPath(); c.moveTo(0,8); c.bezierCurveTo(-37,-24,-28,-65,0,-57);
        c.bezierCurveTo(30,-65,35,-24,0,8); c.fill();
        c.globalAlpha=.5; c.strokeStyle='#dae4df'; c.lineWidth=1.4;
        c.beginPath(); c.moveTo(0,-12); c.lineTo(0,-48); c.stroke(); c.restore();
      }
      c.fillStyle='#d8b778'; c.beginPath(); c.arc(0,0,11,0,Math.PI*2); c.fill(); c.restore();
    }
    flower(-190,-70,.85); flower(-110,-205,1.05); flower(235,-155,.65); flower(170,115,1.2);
    for (const [x,y,r,s] of [[-105,145,2.7,1],[25,20,-.4,1.2],[90,-130,2.7,.8],[125,-205,-.4,.9]]) {
      c.save(); c.translate(x,y); c.rotate(r); c.scale(s,s);
      c.beginPath(); c.moveTo(0,0); c.bezierCurveTo(15,-38,60,-60,88,-40);
      c.bezierCurveTo(65,-3,30,12,0,0); c.fill();
      c.strokeStyle='#e6e8d5'; c.lineWidth=2; c.beginPath(); c.moveTo(5,-2); c.lineTo(73,-34); c.stroke(); c.restore();
    }
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export async function createViewer(host,selection={itemId:'C001',grade:1}) {
  const {itemId,grade}=selection;
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .88;
  renderer.domElement.setAttribute('aria-label','桌上的未知器物碎片，点击进入修复台');
  renderer.domElement.tabIndex = 0;
  host.replaceChildren(renderer.domElement);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, .04);
  scene.environment = env.texture; room.dispose(); pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xfffaf0, 0x9fabb8, .9));
  const light = new THREE.DirectionalLight(0xffffff, 1.8); light.position.set(-3,6,4); scene.add(light);
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 40);
  // Keep the tabletop frame, with a three-dimensional view of its contents.
  const homeCamera=new THREE.OrthographicCamera(-2,2,2,-2,.1,20);
  homeCamera.position.set(0,5,6);
  homeCamera.up.set(0,1,0);
  homeCamera.lookAt(0,.15,0);
  camera.position.set(0, 3.8, 4.5);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, .3, 0); controls.enablePan = false; controls.enableZoom = false;
  controls.enableDamping = true; controls.dampingFactor = .08;
  controls.minPolarAngle = .06; controls.maxPolarAngle = Math.PI - .06;
  controls.rotateSpeed = .65; controls.autoRotateSpeed = .45; controls.update();
  const dish = new THREE.Group(); scene.add(dish);
  const fixedPieces=new THREE.Group();scene.add(fixedPieces);
  const workOrientation=new THREE.Quaternion(),workPivot=new THREE.Vector3(),workOffset=new THREE.Vector3();
  let benchStage='',benchFrame=null,assemblyGuide=false;
  const benchPan={x:0,z:0};
  let textureLoaded, textureFailed;
  const frontReady=new Promise((resolve,reject)=>{textureLoaded=resolve;textureFailed=reject;});
  const paintedMap = new THREE.TextureLoader().load(window.__ARTIFACT_TEXTURES?.[`${itemId}_G${grade}`]?.inner||porcelainTexture,textureLoaded,undefined,textureFailed);
  let backLoaded,backFailed;
  const backReady=new Promise((resolve,reject)=>{backLoaded=resolve;backFailed=reject;});
  const backMap=new THREE.TextureLoader().load(window.__ARTIFACT_TEXTURES?.[`${itemId}_G${grade}`]?.outer||undersideTexture,backLoaded,undefined,backFailed);
  backMap.colorSpace=THREE.SRGBColorSpace;
  const ready=Promise.all([frontReady,backReady]);
  paintedMap.colorSpace = THREE.SRGBColorSpace;
  paintedMap.anisotropy=4;
  const ceramics = [
    new THREE.MeshBasicMaterial({map:paintedMap,side:THREE.DoubleSide}),
    new THREE.MeshPhysicalMaterial({map:backMap, roughness:.28, clearcoat:1, clearcoatRoughness:.2, envMapIntensity:.65, side:THREE.DoubleSide}),
    new THREE.MeshPhysicalMaterial({color:0xf6ecd5, roughness:.3, clearcoat:.9}),
    new THREE.MeshStandardMaterial({color:0xf2e8d4, roughness:.78, side:THREE.DoubleSide})
  ];
  const artifact=createArtifact(itemId,grade,{textureSize:512});
  if(itemId!=='C001')await applyAssetTextures(artifact,itemId,grade);
  const generic=itemId==='C001'?null:artifactPieces(artifact,{displayOnly:!!selection.displayOnly});
  const pieces=generic?.pieces||platePieces(artifact,ceramics);
  if(!selection.displayOnly)for(const p of pieces)for(const mesh of generic?[...p.meshes,...p.caps]:p.group.children.filter(m=>m.isMesh)){
    computeBoundsTree.call(mesh.geometry,{indirect:true});mesh.raycast=acceleratedRaycast;
  }
  const cells=generic?.cells||plateCells,seams=generic?.seams||plateSeams;
  if(!selection.displayOnly)setRepairDomain({count:pieces.length,cells:generic?.cells||null,seams:generic?.seams||null,
    polishCells:generic?.polishCells||null,neighbours:generic?.neighbours||null,itemId,grade});
  pieces.forEach(piece=>dish.add(piece.group));
  disposeArtifact(artifact);
  // A real studio plinth. Hide it when viewing from below so the foot and seal remain visible.
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.7,1.8,.13,96),
    new THREE.MeshStandardMaterial({color:0xe0d2b8,roughness:.85}));
  pedestal.position.y=-.43; scene.add(pedestal);
  pedestal.visible=false;
  const shadowCanvas=document.createElement('canvas'); shadowCanvas.width=shadowCanvas.height=128;
  const sc=shadowCanvas.getContext('2d'), gradient=sc.createRadialGradient(64,64,0,64,64,62);
  gradient.addColorStop(0,'rgba(80,64,39,.22)'); gradient.addColorStop(1,'rgba(80,64,39,0)');
  sc.fillStyle=gradient; sc.fillRect(0,0,128,128);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(3.5,3.5),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=generic?generic.minY-.025:-.025; scene.add(shadow);
  let assembled=false, view='home', reduced=false, paused=false, flipTarget=0, startTime=performance.now(), entering=true, touched=0;
  let rotationStart=0, liftStart=0, rotationTime=0, previous=performance.now();
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const ease=t=>t*t*(3-2*t), clamp=t=>Math.min(1,Math.max(0,t));
  // Start over the worktable; blank-space and two-finger drags orbit this camera.
  const workCamera=new THREE.OrthographicCamera(-2.7,2.7,3.2,-3.2,.1,20);
  workCamera.position.set(0,8,0);workCamera.up.set(0,0,-1);workCamera.lookAt(0,0,0);
  let repair=null,notify=()=>{},lockedUntil=0,drag=null,lastPoint=null,visualDirty=false;
  let cleanHandoff=null,collectUntil=0,lastSample=null,brushSpeed=0;
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();ray.firstHitOnly=true;
  const maps=generic?[]:pieces.map((piece)=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const mat=new THREE.MeshPhysicalMaterial({map:tex,roughness:.8,clearcoat:.15,clearcoatRoughness:.5,envMapIntensity:.35,side:THREE.DoubleSide});
    mat.userData.finish={roughness:.5,clearcoat:.62};
    const edgeCanvas=document.createElement('canvas');edgeCanvas.width=edgeCanvas.height=512;
    const edgeTexture=new THREE.CanvasTexture(edgeCanvas);edgeTexture.colorSpace=THREE.SRGBColorSpace;
    const edgeMaterial=new THREE.MeshStandardMaterial({map:edgeTexture,roughness:.85,side:THREE.DoubleSide});
    const backCanvas=document.createElement('canvas');backCanvas.width=backCanvas.height=512;
    const backTexture=new THREE.CanvasTexture(backCanvas);backTexture.colorSpace=THREE.SRGBColorSpace;
    const backMaterial=new THREE.MeshStandardMaterial({map:backTexture,roughness:.7,side:THREE.DoubleSide});
    piece.group.children[0].material=[mat,backMaterial,edgeMaterial];
    piece.caps.forEach(cap=>cap.material=edgeMaterial);
    const dirt=document.createElement('canvas');dirt.width=dirt.height=512;
    const rough=document.createElement('canvas');rough.width=rough.height=512;
    const roughTexture=new THREE.CanvasTexture(rough);mat.roughnessMap=roughTexture;mat.clearcoatRoughnessMap=roughTexture;
    const glow=document.createElement('canvas');glow.width=glow.height=512;
    const glowTexture=new THREE.CanvasTexture(glow);glowTexture.colorSpace=THREE.SRGBColorSpace;
    mat.emissiveMap=glowTexture;mat.emissive.set(0xfff2d5);mat.emissiveIntensity=.09;
    const soilImage=dirt.getContext('2d').createImageData(512,512);
    const matteImage=dirt.getContext('2d').createImageData(512,512);
    const roughImage=rough.getContext('2d').createImageData(512,512);
    const glowImage=glow.getContext('2d').createImageData(512,512);
    return {canvas,ctx:canvas.getContext('2d'),tex,mat,dirt,rough,roughTexture,glow,glowTexture,soilImage,piece:piece.i,
      matteImage,roughImage,glowImage,atlas:createCleanAtlas(512,piece.i),edgeCanvas,edgeTexture,backCanvas,backTexture};
  });
  const diskTarget=new THREE.Vector3(0,0,-.65),size=.9;
  const assemblyBounds=new THREE.Box3();
  for(const p of pieces)for(const m of generic?p.meshes:[p.group.children[0]])
    assemblyBounds.union(new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position));
  assemblyBounds.min.multiplyScalar(size).add(new THREE.Vector3(0,.08,-.65));
  assemblyBounds.max.multiplyScalar(size).add(new THREE.Vector3(0,.08,-.65));
  const homeBounds=new THREE.Box3();
  for(const p of pieces)for(const m of generic?p.meshes:[p.group.children[0]]){
    const bounds=new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position);
    homeBounds.union(generic?bounds.applyMatrix4(generic.finishMatrix):bounds);
  }
  function resetHomeRoot(){
    dish.matrixAutoUpdate=true;dish.position.set(0,0,0);dish.quaternion.identity();dish.scale.setScalar(1);
    dish.updateMatrixWorld(true);
  }
  function layoutHomeCanonical(){
    resetHomeRoot();porcelainTray.visible=false;
    for(const p of pieces){
      if(p.group.parent!==dish)dish.add(p.group);
      if(generic){p.content.matrix.copy(generic.finishMatrix);p.content.matrixWorldNeedsUpdate=true;p.poseTarget=null;}
      const gap=assembled?0:.08;
      p.group.position.set(Math.sin(p.center)*gap,0,Math.cos(p.center)*gap);
      p.group.rotation.set(0,0,0);p.group.scale.setScalar(1);p.group.visible=true;
      p.caps.forEach(m=>m.visible=!assembled);
      p.from.copy(p.group.position);p.fromRotation.copy(p.group.rotation);
    }
    dish.updateMatrixWorld(true);updateAssemblyGuides();
  }
  function fitHomeCamera(width,height){
    homeCamera.updateMatrixWorld(true);
    const bounds=homeBounds.clone().applyMatrix4(homeCamera.matrixWorldInverse);
    const center=bounds.getCenter(new THREE.Vector3()),extent=bounds.getSize(new THREE.Vector3());
    const aspect=width>0&&height>0?width/height:1,padding=assembled?0:.25;
    const span=Math.max(4,(extent.y+padding)/.82,(extent.x+padding)/(.82*aspect));
    homeCamera.left=center.x-span*aspect/2;homeCamera.right=center.x+span*aspect/2;
    homeCamera.top=center.y+span/2;homeCamera.bottom=center.y-span/2;
    homeCamera.updateProjectionMatrix();
  }
  const guideLayer=document.createElement('div');guideLayer.className='assembly-guide-layer';host.append(guideLayer);
  const ghosts=pieces.map(p=>{
    const group=new THREE.Group();group.visible=false;dish.add(group);
    for(const m of selection.displayOnly?[]:generic?p.meshes:[p.group.children[0]]){
      const ghost=new THREE.Mesh(m.geometry,new THREE.MeshBasicMaterial({
        color:0x4eaa99,transparent:true,opacity:.08,side:THREE.DoubleSide,depthWrite:false,depthTest:false}));
      group.add(ghost);
      group.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry,35),
        new THREE.LineBasicMaterial({color:0x4eaa99,transparent:true,opacity:.5,depthTest:false,depthWrite:false})));
    }
    return {group};
  });
  function assemblyAnchor(){
    let anchor=-1,length=0;
    for(const p of pieces)if(repair.placements[p.i]&&!drag?.members?.includes(p.i)){
      const n=repair.members(p.i).length;if(n>length){length=n;anchor=p.i;}
    }
    const place=repair.placements[anchor];
    return place?new THREE.Vector3(place.x,place.y??.08,place.z):new THREE.Vector3(0,.08,-.65);
  }
  function updateAssemblyGuides(){
    const visible=assemblyGuide&&view==='work'&&repair?.step==='assemble',anchor=visible?assemblyAnchor():diskTarget;
    guideLayer.hidden=!visible;
    ghosts.forEach((g,i)=>{
      const missing=!!(visible&&drag?.members?.includes(i));
      g.group.visible=missing;g.group.position.copy(anchor);g.group.scale.setScalar(size);
      const active=drag?.members?.includes(i);
      g.group.children.forEach(m=>{m.material.opacity=m.isLineSegments?(active?.8:.45):(active?.2:.055);m.material.color.set(active?0xe3a348:0x4eaa99);});
    });
  }
  const columns=pieces.length>6?Math.ceil(pieces.length/2):3;
  const tray=pieces.map((p,i)=>new THREE.Vector3((i%columns-(columns-1)/2)*4.77/columns,.16,2.48+Math.floor(i/columns)*1.02));
  const trayFits=pieces.map(p=>{
    const bounds=new THREE.Box3();
    if(generic)p.meshes.forEach(m=>bounds.union(new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position).applyMatrix4(p.wash)));
    else bounds.setFromObject(p.group);
    return trayFit(bounds,columns);
  });
  const scattered=pieces.map((p,i)=>new THREE.Vector3((i%columns-(columns-1)/2)*(columns===3?1.48:4.1/(columns-1)),.04,-1.48+Math.floor(i/columns)*1.48));
  // A shallow wooden tray shares the camera and coordinate space with its contents.
  const porcelainTray=new THREE.Group();scene.add(porcelainTray);
  porcelainTray.position.set(0,0,2.99);
  const wood=new THREE.MeshBasicMaterial({color:0xc29156});
  const darkWood=new THREE.MeshBasicMaterial({color:0x89643d});
  const base=new THREE.Mesh(new THREE.BoxGeometry(4.94,.10,2.20),darkWood);
  base.position.y=.015;porcelainTray.add(base);
  const liner=document.createElement('canvas');liner.width=1024;liner.height=512;
  const lc=liner.getContext('2d');
  lc.fillStyle='#e7d4a6';lc.fillRect(0,0,1024,512);
  lc.strokeStyle='#bda779';lc.lineWidth=3;
  for(let i=0;i<pieces.length;i++){
    const cw=966/columns,x=29+(i%columns)*cw,y=23+Math.floor(i/columns)*250;
    lc.fillStyle='#f1e3be';lc.beginPath();lc.roundRect(x,y,cw-16,228,16);lc.fill();lc.stroke();
    lc.fillStyle='#a48c63';lc.font='20px serif';lc.fillText(String(i+1),x+18,y+29);
    lc.strokeStyle='#d2c096';lc.lineWidth=1;
    for(let j=0;j<4;j++){lc.beginPath();lc.moveTo(x+24+j*70,y+202);lc.lineTo(x+54+j*70,y+202);lc.stroke();}
    lc.strokeStyle='#bda779';lc.lineWidth=3;
  }
  const linerTexture=new THREE.CanvasTexture(liner);linerTexture.colorSpace=THREE.SRGBColorSpace;
  const linerMesh=new THREE.Mesh(new THREE.PlaneGeometry(4.77,2.05),new THREE.MeshBasicMaterial({
    map:linerTexture,side:THREE.DoubleSide
  }));
  linerMesh.rotation.x=-Math.PI/2;linerMesh.position.y=.075;porcelainTray.add(linerMesh);
  for(const [x,z,w,d] of [[0,-1.06,4.98,.10],[0,1.06,4.98,.12],[-2.44,0,.10,2.13],[2.44,0,.10,2.13]]){
    const rail=new THREE.Mesh(new THREE.BoxGeometry(w,.16,d),wood);
    rail.position.set(x,.10,z);porcelainTray.add(rail);
  }
  porcelainTray.visible=false;
  const centroid=p=>generic?p.centroid.clone().applyMatrix4(p.content.matrix):new THREE.Vector3(Math.sin(p.center)*.86,0,Math.cos(p.center)*.86);
  function activeCamera(){return view==='home'?homeCamera:repair&&repair.step!=='finished'?workCamera:camera;}
  let lastCondition=null;
  function paintRepair(){
    const condition=repair?.step==='finished'?repair.condition:selection.displayOnly?selection.condition:null;
    if(lastCondition!==null&&condition==null)applyArtifactCondition(dish,null);
    lastCondition=condition??null;
    if(generic){generic.paint(repair);if(condition!=null)applyArtifactCondition(dish,condition);return;}
    if(!paintedMap.image?.complete||!paintedMap.image?.width||!backMap.image?.complete||!backMap.image?.width)return;
    for(const m of maps){
      const shiny=repair?.step==='finished'?1:repair?.step==='polish'?repair.progress:0;
      m.mat.roughness=glaze.roughness;m.mat.clearcoat=.2+shiny*(glaze.clearcoat-.2);
      m.mat.clearcoatRoughness=repair?.step==='polish'?.9:.4;m.mat.envMapIntensity=glaze.envMapIntensity;
      const depth=repair?cells.reduce((sum,cell,i)=>sum+(cell.piece===m.piece?repair.cleanDepth[i]:0),0):0;
      if(repair&&['collect','clean','assemble'].includes(repair.step)&&m.lastStep===repair.step&&m.lastDepth===depth)continue;
      const polished=repair?cells.reduce((sum,cell,i)=>sum+(cell.piece===m.piece&&repair.polished[i]?1:0),0):0;
      if(repair?.step==='polish'&&m.lastStep==='polish'&&m.lastPolished===polished)continue;
      m.lastPolished=polished;
      m.lastStep=repair?.step;m.lastDepth=depth;
      const c=m.ctx;c.clearRect(0,0,512,512);c.drawImage(m.baseFront||paintedMap.image,0,0,512,512);
      const px=x=>256+x/3.3*512,pz=z=>256-z/3.3*512;
      if(repair&&repair.step!=='finished'){
        // Separate shard textures prevent neighbouring dirty shards leaking
        // through UV filtering at the rim or the fracture boundary.
        if(repair.step!=='polish'){
          paintSoil(m.soilImage.data,m.atlas,repair.cleanDepth,m.piece);
          m.dirt.getContext('2d').putImageData(m.soilImage,0,0);
          c.drawImage(m.dirt,0,0);
        }
        if(['fill','scrape'].includes(repair.step)){
          c.lineCap='round';
          seams.forEach((s,j)=>{
            const r1=Math.max(0,s.r-.035),r2=s.r+.035,a=fracturePoint(s.piece,r1),b=fracturePoint(s.piece,r2);
            if(repair.filled[j]&&!repair.scraped[j]){
              c.strokeStyle='rgba(104,87,59,.24)';c.lineWidth=7;
              c.beginPath();c.moveTo(px(a.x)+1.2,pz(a.z)+1.8);c.lineTo(px(b.x)+1.2,pz(b.z)+1.8);c.stroke();
            }
            const appearance=jointAppearance({filled:repair.filled[j],scraped:repair.scraped[j],stage:repair.step});
            c.strokeStyle=`rgb(${appearance.color.join(',')})`;
            c.lineWidth=appearance.width;
            c.beginPath();c.moveTo(px(a.x),pz(a.z));c.lineTo(px(b.x),pz(b.z));c.stroke();
            if(repair.filled[j]&&!repair.scraped[j]){
              c.strokeStyle='#ffdc8c';c.lineWidth=3;
              c.beginPath();c.moveTo(px(a.x),pz(a.z));c.lineTo(px(b.x),pz(b.z));c.stroke();
            }
          });
        }
        if(repair.step==='polish'){
          const depths=repair.polished;
          const matte=m.matteImage,rough=m.roughImage,glow=m.glowImage;
          for(let pixel=0;pixel<m.atlas.owners.length;pixel++){
            const n=pixel*4,depth=surfaceDepth(m.atlas,depths,pixel);
            matte.data[n]=160;matte.data[n+1]=156;matte.data[n+2]=140;
            matte.data[n+3]=m.atlas.owners[pixel]<0?0:Math.round(90*(1-depth));
            const r=Math.round(245-190*depth),g=Math.round(255*depth);
            rough.data[n]=rough.data[n+1]=rough.data[n+2]=r;rough.data[n+3]=255;
            glow.data[n]=glow.data[n+1]=glow.data[n+2]=g;glow.data[n+3]=255;
          }
          m.dirt.getContext('2d').putImageData(matte,0,0);c.drawImage(m.dirt,0,0);
        }
      }
      const ec=m.edgeCanvas.getContext('2d');
      ec.fillStyle='#f2e8d4';ec.fillRect(0,0,512,512);
      if(repair&&repair.step!=='finished')ec.drawImage(m.dirt,0,0);
      m.edgeTexture.needsUpdate=true;
      const bc=m.backCanvas.getContext('2d');
      bc.clearRect(0,0,512,512);bc.drawImage(m.baseBack||ceramics[1].map.image,0,0,512,512);
      if(repair&&repair.step!=='finished')bc.drawImage(m.dirt,0,0);
      m.backTexture.needsUpdate=true;
      m.tex.needsUpdate=true;
      const rc=m.rough.getContext('2d');rc.fillStyle=repair?.step==='finished'?'#505050':'#eeeeee';rc.fillRect(0,0,512,512);
      if(repair?.step==='polish'){
        rc.putImageData(m.roughImage,0,0);
      }
      m.roughTexture.needsUpdate=true;
      const gc=m.glow.getContext('2d');
      gc.fillStyle=repair?.step==='finished'?'#fff':'#000';gc.fillRect(0,0,512,512);
      if(repair?.step==='polish'){
        gc.putImageData(m.glowImage,0,0);
      }
      m.glowTexture.needsUpdate=true;
    }
    if(condition!=null)applyArtifactCondition(dish,condition);
  }
  // Install the condition shader while the viewer loads, with its effect off.
  // First completion then changes uniforms instead of compiling every material
  // while the doors are opening.
  applyArtifactCondition(dish,null);
  ready.then(()=>{
    if(generic){paintRepair();renderer.render(scene,activeCamera());return;}
    maps.forEach((m,i)=>{
      const baked=bakePlateMaps(pieces[i],paintedMap.image,backMap.image);
      m.baseFront=baked.front;m.baseBack=baked.back;m.lastStep=null;
    });
    paintRepair();renderer.render(scene,activeCamera());
  });
  function repairLayout(now){
    if(cleanHandoff?.start!==null&&cleanHandoff&&now-cleanHandoff.start>1100){
      cleanHandoff=null;
      notify({valid:true,changed:true,step:repair.step,active:repair.active,progress:repair.progress});
    }
    const step=now<collectUntil?'collect':cleanHandoff?'clean':repair.step;
    const onBench=['clean','fill','scrape','polish'].includes(step);
    const stageKey=`${step}:${step==='clean'?repair.active:''}`;
    if(benchStage!==stageKey){benchStage=stageKey;benchFrame=null;benchPan.x=benchPan.z=0;workOffset.set(0,0,0);}
    const active=cleanHandoff?cleanHandoff.piece:repair.active;
    const returning=cleanHandoff?.start!==null&&!!cleanHandoff;
    porcelainTray.visible=['collect','clean','assemble'].includes(step);
    pieces.forEach(p=>{
      const clean=step==='clean',small=step==='collect'||step==='assemble';
      const inTray=step==='collect'&&repair.collected[p.i]||clean&&(p.i!==active||returning)||step==='assemble'&&!repair.placements[p.i]&&!drag?.members?.includes(p.i);
      const parent=inTray||step==='collect'?fixedPieces:dish;
      if(p.group.parent!==parent)parent.add(p.group);
      if(generic){
        const pose=clean||inTray?p.wash:step==='finished'?generic.finishMatrix:new THREE.Matrix4();
        if(!p.poseTarget||!p.poseTarget.equals(pose)){
          p.poseFrom=p.content.matrix.clone();p.poseTarget=pose.clone();p.poseStart=now;
        }
        const t=reduced||media.matches?1:ease(clamp((now-p.poseStart)/650));
        p.content.matrix.copy(interpolatePose(p.poseFrom,p.poseTarget,t));p.content.matrixWorldNeedsUpdate=true;
      }
      const target=new THREE.Vector3();
      let scale=small?.62:clean?1.7:1;
      if(step==='collect'){
        scale=.72;
        target.copy(scattered[p.i]).sub(centroid(p).multiplyScalar(scale));
        if(repair.collected[p.i]){scale=.48;target.copy(tray[p.i]).sub(centroid(p).multiplyScalar(scale));}
      }else if(clean){
        if(p.i===active&&!returning){
          target.copy(centroid(p).multiplyScalar(-scale));target.z-=.68;target.y=.08;
        }else{scale=.48;target.copy(tray[p.i]).sub(centroid(p).multiplyScalar(scale));}
      }else if(step==='assemble'){
        scale=size;
        if(repair.placements[p.i]){const place=repair.placements[p.i];target.set(place.x,place.y??.08,place.z);}
        else if(repair.joined[p.i])target.copy(diskTarget);
        else{scale=.48;target.copy(tray[p.i]).sub(centroid(p).multiplyScalar(scale));}
      }else target.set(0,0,0);
      if(inTray){
        const fit=trayFits[p.i];scale=fit.scale;
        target.copy(tray[p.i]).sub(new THREE.Vector3(fit.x,fit.y,fit.z).multiplyScalar(scale));
      }
      p.group.visible=true;
      if(!drag?.members?.includes(p.i)){
        const rate=reduced||media.matches?1:returning?.085:.13;
        p.group.position.lerp(target,rate);
        p.group.scale.lerp(new THREE.Vector3(scale,scale,scale),rate);
        p.group.rotation.y=THREE.MathUtils.lerp(p.group.rotation.y,0,.2);
      }
      p.caps.forEach((m,edge)=>{
        const neighbour=(p.i+(edge?1:pieces.length-1))%pieces.length;
        const open=generic?!(p.capNeighbours[edge]?.length)||p.capNeighbours[edge].some(i=>repair.groups[p.i]!==repair.groups[i]):repair.groups[p.i]!==repair.groups[neighbour];
        m.visible=step==='collect'||clean||(step==='assemble'&&open);
      });
    });
    controls.enabled=!paused&&step==='finished';
    if(step!=='finished'){
      dish.matrixAutoUpdate=false;
      if(step==='assemble'){
        workPivot.copy(assemblyBounds.getCenter(new THREE.Vector3()));
        const rotation=new THREE.Matrix4().makeRotationFromQuaternion(workOrientation)
          .multiply(new THREE.Matrix4().makeTranslation(-workPivot.x,-workPivot.y,-workPivot.z));
        const fit=fitBench(assemblyBounds.clone().applyMatrix4(rotation),benchPan);
        Object.assign(benchPan,fit.pan);
        dish.matrix.copy(rotation).premultiply(new THREE.Matrix4().makeScale(fit.scale,fit.scale,fit.scale))
          .premultiply(new THREE.Matrix4().makeTranslation(fit.x,0,fit.z));
        dish.matrixWorldNeedsUpdate=true;dish.updateMatrixWorld(true);
      }else{
      dish.matrix.identity();dish.updateMatrixWorld(true);
      const box=new THREE.Box3();
      for(const p of pieces)if(p.group.parent===dish)for(const mesh of generic?p.meshes:[p.group.children[0]])box.expandByObject(mesh);
      if(onBench&&!box.isEmpty()){
        if(!benchFrame){
          const reference=new THREE.Box3();
          for(const p of pieces){
            if(step==='clean'&&p.i!==active)continue;
            const pose=step==='clean'&&generic?p.wash:new THREE.Matrix4(),scale=step==='clean'?1.7:1;
            const offset=step==='clean'?centroidForPose(p,pose).multiplyScalar(-scale):new THREE.Vector3();
            if(step==='clean'){offset.z-=.68;offset.y=.08;}
            const matrix=new THREE.Matrix4().makeTranslation(offset.x,offset.y,offset.z)
              .multiply(new THREE.Matrix4().makeScale(scale,scale,scale)).multiply(pose);
            for(const mesh of generic?p.meshes:[p.group.children[0]])
              reference.union(new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position).applyMatrix4(matrix));
          }
          const radius=reference.getSize(new THREE.Vector3()).length()/2;
          const fit=fitBench(new THREE.Box3(new THREE.Vector3(-radius,-radius,-radius),new THREE.Vector3(radius,radius,radius)));
          benchFrame={pivot:reference.getCenter(new THREE.Vector3()),scale:fit.scale,z:fit.z};
        }
        benchPan.x=benchPan.z=0;workPivot.copy(benchFrame.pivot);
        dish.matrix.makeRotationFromQuaternion(workOrientation)
          .multiply(new THREE.Matrix4().makeTranslation(-workPivot.x,-workPivot.y,-workPivot.z));
        dish.matrix.premultiply(new THREE.Matrix4().makeScale(benchFrame.scale,benchFrame.scale,benchFrame.scale))
          .premultiply(new THREE.Matrix4().makeTranslation(0,0,benchFrame.z));
      }else{
        if(!box.isEmpty()&&!drag&&!workRotated)workPivot.copy(box.getCenter(new THREE.Vector3()));
        dish.matrix.makeTranslation(workOffset.x+workPivot.x,workOffset.y+workPivot.y,workOffset.z+workPivot.z)
        .multiply(new THREE.Matrix4().makeRotationFromQuaternion(workOrientation))
        .multiply(new THREE.Matrix4().makeTranslation(-workPivot.x,-workPivot.y,-workPivot.z));
      }
      dish.matrixWorldNeedsUpdate=true;dish.updateMatrixWorld(true);
      }
    }
    else{
      dish.matrixAutoUpdate=true;dish.quaternion.copy(workOrientation);
      const ft=reduced||media.matches?1:ease(clamp((now-rotationTime)/1400));
      dish.rotation.x=THREE.MathUtils.lerp(rotationStart,flipTarget,ft);
      dish.position.y=THREE.MathUtils.lerp(liftStart,flipTarget?.22:0,ft);
      controls.update();
    }
    shadow.visible=step!=='clean'&&step!=='collect'&&step!=='assemble'&&dish.rotation.x<.8;
    if(generic)shadow.position.y=(step==='finished'?generic.minY:generic.workMinY)-.025;
    updateAssemblyGuides();
  }
  function centroidForPose(p,pose){return generic?p.centroid.clone().applyMatrix4(pose):centroid(p);}
  function hit(e){
    const r=renderer.domElement.getBoundingClientRect();
    ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
    ray.setFromCamera(ndc,activeCamera());
    const hits=ray.intersectObjects(pieces.filter(p=>p.group.visible).flatMap(p=>generic?
      [...p.meshes,...(repair?.step==='assemble'?p.caps.filter(m=>m.visible):[])]:[p.group.children[0]]));
    return generic||repair&&['clean','assemble','fill','scrape','polish','finished'].includes(repair.step)?hits[0]:hits.find(h=>h.face.materialIndex===0);
  }
  function planePoint(e){
    const r=renderer.domElement.getBoundingClientRect();
    ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
    ray.setFromCamera(ndc,activeCamera());
    if(drag?.worldPlane){
      const world=ray.ray.intersectPlane(drag.worldPlane,new THREE.Vector3());
      return world?dish.worldToLocal(world):drag.lastPoint.clone();
    }
    const through=drag?.planeOrigin||new THREE.Vector3(0,.08,-.65);
    return assemblyDragPoint(ray.ray,dish.matrixWorld,through);
  }
  function toolHit(e){
    let h=hit(e);
    if(!h&&['assemble','fill','scrape'].includes(repair?.step)){
      contact:for(const d of e.pointerType==='touch'?[3,6,10]:[3,6])for(const [dx,dy] of [[d,0],[-d,0],[0,d],[0,-d]]){
        h=hit({clientX:e.clientX+dx,clientY:e.clientY+dy});if(h)break contact;
      }
    }
    return h;
  }
  function announce(oldStep,oldActive,valid,e){
    if(valid){
      if(oldStep!==repair.step){
        drag=null;lastSample=null;
        notify({toolStageComplete:true,completedStep:oldStep});
      }
      visualDirty=true;
      if(oldStep!==repair.step||oldActive!==repair.active){
        fitWorkCamera();
        if(oldStep==='clean'){
          cleanHandoff={piece:oldActive,start:null};
          lastPoint=null;
          notify({cleanComplete:true,completedPiece:oldActive});
          return;
        }
        if(oldStep==='collect'){collectUntil=performance.now()+600;}
        lockedUntil=performance.now()+(reduced||media.matches?0:oldStep==='clean'?500:450);
        lastPoint=null;
        if(repair.step==='finished'){resetCamera();rotationTime=performance.now();}
      }
    }
    notify({step:repair.step,active:repair.active,progress:repair.progress,valid,changed:oldStep!==repair.step||oldActive!==repair.active,x:e?.clientX,y:e?.clientY});
  }
  function toolSnapshot(tool){
    return tool.usage==='consumable'&&!tool.reserved?repair.snapshot():null;
  }
  function commitTool(valid,tool,snapshot,step){
    if(!valid||!snapshot)return valid;
    const result=window.WorkshopTools?.beginUse(tool.id,selection.batchId||'starter',step);
    if(result?.ok)return true;
    Object.assign(repair,new RepairModel(snapshot));
    notify({toolRejected:true,message:result?.message||'工具保存未成功，请重试。'});
    return false;
  }
  function ownerAt(h,step){
    if(generic)return generic.contactOwner(h,step);
    const p=pieces[h.object.userData.piece],m=maps[p.i];
    if(h.uv){
      const x=Math.max(0,Math.min(511,Math.floor(h.uv.x*512))),y=Math.max(0,Math.min(511,Math.floor((1-h.uv.y)*512)));
      const owner=m.atlas.owners[y*512+x];if(owner>=0)return owner;
    }
    const local=p.group.worldToLocal(h.point.clone());
    let best=-1,d=Infinity;
    cells.forEach((c,i)=>{if(c.piece!==p.i)return;const q=(c.x-local.x)**2+(c.z-local.z)**2;if(q<d){d=q;best=i;}});
    return best;
  }
  function surfaceContacts(e,previous,radius,step){
    const centre=hit(e);
    if(step==='clean'&&centre&&centre.object.userData.piece!==repair.active)return [];
    const owners=new Set(),offsets=[[0,0]];
    for(let i=0;i<8;i++)offsets.push([Math.cos(i*Math.PI/4)*radius*.72,Math.sin(i*Math.PI/4)*radius*.72]);
    const start=previous||{x:e.clientX,y:e.clientY},distance=Math.hypot(e.clientX-start.x,e.clientY-start.y);
    // Preserve each saved sample's identity as well as UV ownership. A narrow
    // rim can project to several texture pixels that round to the same owner.
    const r=renderer.domElement.getBoundingClientRect(),dx=e.clientX-start.x,dy=e.clientY-start.y,d2=dx*dx+dy*dy;
    const source=step==='clean'?repair.cells:repair.polishCells,mask=step==='clean'?repair.clean:repair.polished;
    source.forEach((c,i)=>{
      if(mask[i]||step==='clean'&&c.piece!==repair.active)return;
      const p=pieces[c.piece],local=new THREE.Vector3(c.x,c.y??.25,c.z);
      const world=step==='polish'&&generic?dish.localToWorld(local):p.group.localToWorld(local);
      const q=world.project(activeCamera()),x=r.left+(q.x+1)/2*r.width,y=r.top+(1-q.y)/2*r.height;
      const t=d2?THREE.MathUtils.clamp(((x-start.x)*dx+(y-start.y)*dy)/d2,0,1):1;
      if(Math.hypot(x-start.x-dx*t,y-start.y-dy*t)>radius)return;
      const surface=hit({clientX:x,clientY:y});
      if(surface?.object.userData.piece===c.piece)owners.add(i);
    });
    const n=Math.min(48,Math.max(1,Math.ceil(distance/Math.max(3,radius*.45))));
    for(let j=1;j<=n;j++)for(const [dx,dy] of offsets){
      const h=hit({clientX:start.x+(e.clientX-start.x)*j/n+dx,clientY:start.y+(e.clientY-start.y)*j/n+dy});
      if(!h||step==='clean'&&h.object.userData.piece!==repair.active)continue;
      const owner=ownerAt(h,step);if(owner>=0)owners.add(owner);
    }
    return [...owners];
  }
  function scrubSurface(e,tool){
    const oldStep=repair.step,oldActive=repair.active,now=performance.now();
    const scale=document.getElementById('scene-frame').getBoundingClientRect().width/390;
    const dx=lastSample?(e.clientX-lastSample.x)/scale:0,dy=lastSample?(e.clientY-lastSample.y)/scale:0;
    const travel=Math.hypot(dx,dy),speed=lastSample?Math.min(900,travel/Math.max(.008,(now-lastSample.time)/1000)):0;
    brushSpeed=(brushSpeed+speed)*.5;
    const radius=(oldStep==='clean'?22:18)*tool.radius;
    const contacts=surfaceContacts(e,lastPoint&&lastSample,radius*scale,oldStep);
    const snapshot=toolSnapshot(tool);
    const valid=commitTool(repair.surfaceStroke(contacts,travel,radius,tool.strength,tool.id),tool,snapshot,oldStep);
    const endpoint=hit(e);
    const contact=contacts.length>0&&(oldStep!=='clean'||endpoint?.object.userData.piece===oldActive);
    lastPoint=contact&&repair.step===oldStep&&repair.active===oldActive?new THREE.Vector3():null;
    lastSample={x:e.clientX,y:e.clientY,time:now};
    notify({x:e.clientX,y:e.clientY,feedback:true,kind:oldStep,equipped:tool.id,rubbing:speed>8&&contact,speed:brushSpeed,dx,dy,soil:valid?1:.2});
    announce(oldStep,oldActive,valid,e);
  }
  function scrub(e){
    const tool=window.WorkshopTools?.effect(repair.step,selection.batchId||'starter',repair.active)||{radius:1,tolerance:1,strength:1,id:'brush'};
    if(['clean','polish'].includes(repair.step)){scrubSurface(e,tool);return;}
    const joint=repair.step==='fill'||repair.step==='scrape';
    const h=toolHit(e);
    if(!h){lastPoint=null;lastSample=null;notify({tool:true,x:e.clientX,y:e.clientY,valid:false,rubbing:false});return;}
    const p=h?pieces[h.object.userData.piece]:null;
    // Brush contact follows the real surface in the current camera view.
    const local=p.group.worldToLocal(h.point.clone()),point={x:local.x,z:local.z};
    const oldStep=repair.step,oldActive=repair.active;
    const r=renderer.domElement.getBoundingClientRect();
    const radius=Math.min(.54,Math.min(.45,(joint?17:16)*(workCamera.right-workCamera.left)/r.width/(joint?1:p.group.scale.x))*tool.radius);
    const now=performance.now(),scale=document.getElementById('scene-frame').getBoundingClientRect().width/390;
    const dx=lastSample?(e.clientX-lastSample.x)/scale:0,dy=lastSample?(e.clientY-lastSample.y)/scale:0;
    const speed=lastSample?Math.min(900,Math.hypot(dx,dy)/Math.max(.008,(now-lastSample.time)/1000)):0;
    brushSpeed=brushSpeed*.5+speed*.5;
    lastSample={x:e.clientX,y:e.clientY,time:now};
    let valid=false;
    const snapshot=toolSnapshot(tool);
    if(lastPoint){
      const d=Math.hypot(lastPoint.x-point.x,lastPoint.z-point.z),n=Math.ceil(d/(radius*.45));
      for(let j=1;j<=n&&repair.step===oldStep&&repair.active===oldActive;j++)
        valid=repair.stroke(lastPoint.x+(point.x-lastPoint.x)*j/n,lastPoint.z+(point.z-lastPoint.z)*j/n,radius,1,oldStep==='fill'?.105*tool.tolerance:.105,tool.id)||valid;
    }
    valid=commitTool(valid,tool,snapshot,oldStep);
    lastPoint=oldStep===repair.step&&oldActive===repair.active?point:null;
    if(['fill','scrape','polish'].includes(oldStep)){
      const contact=['fill','scrape'].includes(oldStep)?seams.some(s=>Math.hypot(s.x-point.x,s.z-point.z)<.105*(oldStep==='fill'?tool.tolerance:1)):!!h;
      notify({x:e.clientX,y:e.clientY,feedback:true,kind:oldStep,equipped:tool.id,rubbing:speed>8&&contact,speed:brushSpeed,dx,dy,soil:valid?1:.2});
    }
    announce(oldStep,oldActive,valid,e);
  }
  const inputAllowed=()=>repair&&view==='work'&&repair.step!=='finished'&&!paused&&
    !cleanHandoff&&performance.now()>=collectUntil&&document.getElementById('app').dataset.phase==='ready'&&performance.now()>=lockedUntil;
  const pointers=new Map();
  const canOrbit=()=>inputAllowed()&&['clean','assemble','fill','scrape','polish'].includes(repair.step);
  let workRotated=false;
  function fitWorkCamera(){
    // The work camera and tray remain in the original reference frame.
    workCamera.position.set(0,8,0);workCamera.up.set(0,0,-1);workCamera.lookAt(0,0,0);workCamera.updateMatrixWorld();
  }
  function orbit(dx,dy){
    // Assembly always turns around the complete canonical artifact.
    workRotated=true;
    const turn=new THREE.Quaternion().setFromEuler(new THREE.Euler(dy*.008,0,-dx*.008,'XYZ'));
    workOrientation.premultiply(turn).normalize();lastPoint=null;lastSample=null;notify({tool:false});
  }
  renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
  renderer.domElement.addEventListener('pointerdown',e=>{
    if(!inputAllowed())return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    e.preventDefault();renderer.domElement.setPointerCapture(e.pointerId);
    const h=toolHit(e),old=repair.step;
    const gesture=workGesture(old,{button:e.button,hit:!!h,multiple:pointers.size>1,modifier:e.shiftKey||e.altKey});
    if(canOrbit()&&gesture==='orbit'){drag={orbit:true};lastPoint=null;lastSample=null;notify({tool:false});return;}
    if(canOrbit()&&gesture==='pan'){drag={pan:true};lastPoint=null;lastSample=null;notify({tool:false});return;}
    if(old==='collect'){
      if(h){const valid=repair.collect(h.object.userData.piece);announce(old,repair.active,valid,e);}
    }else if(old==='assemble'){
      if(h){
        const i=h.object.userData.piece,p=pieces[i];
        // Freeze the canonical assembled frame before dragging. A wash-pose
        // animation must never keep rotating a shard after magnetic alignment.
        const grab=(p.content||p.group).worldToLocal(h.point.clone());
        for(const member of repair.members(i)){
          const q=pieces[member];dish.add(q.group);
          if(generic){q.content.matrix.identity();q.poseTarget=new THREE.Matrix4();q.poseFrom=new THREE.Matrix4();q.poseStart=0;}
        }
        const offset=grab.multiplyScalar(size);
        const normal=workCamera.getWorldDirection(new THREE.Vector3());
        drag={i,offset,members:repair.members(i),enteredBench:!!repair.placements[i],worldPlane:new THREE.Plane().setFromNormalAndCoplanarPoint(normal,h.point),
          lastPoint:dish.worldToLocal(h.point.clone()),grab:grab.clone().divideScalar(size)};
        const point=planePoint(e);
        p.group.position.copy(point.sub(offset));p.group.scale.setScalar(size);
        drag.members.forEach(member=>{const q=pieces[member];q.group.position.copy(p.group.position);q.group.scale.setScalar(size);});
      }
    }else{drag={brush:true,pointerId:e.pointerId};lastPoint=null;lastSample=null;brushSpeed=0;scrub(e);}
  });
  renderer.domElement.addEventListener('pointermove',e=>{
    const prior=pointers.get(e.pointerId);
    if(prior)pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(!inputAllowed()||!drag)return;
    if(drag.pan){
      if(prior){const unit=5.4/renderer.domElement.getBoundingClientRect().width;
        benchPan.x+=(e.clientX-prior.x)*unit;benchPan.z+=(e.clientY-prior.y)*unit;}
      return;
    }
    if((e.buttons&2)&&canOrbit()&&!drag.orbit){
      drag={orbit:true};lastPoint=null;lastSample=null;notify({tool:false});
    }
    if(drag.orbit){if(prior)orbit(e.clientX-prior.x,e.clientY-prior.y);return;}
    if(drag.brush){
      if(e.pointerId!==drag.pointerId||!pointers.has(e.pointerId)||e.buttons===0||(e.buttons&2))return;
      scrub(e);return;
    }
    const point=planePoint(e),p=pieces[drag.i];
    drag.lastPoint.copy(point);
    p.group.position.copy(point.clone().sub(drag.offset));
    const r=renderer.domElement.getBoundingClientRect();
    if(e.clientY<r.top+r.height*(628-116)/668)drag.enteredBench=true;
    if(drag.enteredBench)constrainDragged();
    const old=repair.step;
    const attached=placeDragged();
    drag.members=repair.members(drag.i);
    const place=repair.placements[drag.i];
    drag.members.forEach(member=>{pieces[member].group.position.set(place.x,place.y??.08,place.z);pieces[member].group.scale.setScalar(size);});
    if(attached){
      // Preserve the current grab point after magnetic alignment, so the newly
      // merged group immediately follows the hand without splitting again.
      drag.offset.copy(point).sub(p.group.position);
      notify({snap:true});
    }
    announce(old,repair.active,true,e);
    if(repair.step!==old){drag=null;notify({tool:false});}
  });
  function endDrag(e,cancelled=false){
    const forced=cancelled&&e.pointerId===undefined;
    if(!forced&&!pointers.has(e.pointerId))return;
    if(forced){
      for(const id of pointers.keys())try{renderer.domElement.releasePointerCapture(id);}catch{}
      pointers.clear();
    }else pointers.delete(e.pointerId);
    if(cleanHandoff&&cleanHandoff.start===null){
      cleanHandoff.start=performance.now();
      lockedUntil=performance.now()+1400;
      notify({handoff:true});
    }
    if(drag&&!drag.brush&&!drag.orbit&&!drag.pan&&repair?.step==='assemble'){
      const old=repair.step;
      if(!cancelled){
        placeDragged();
        announce(old,repair.active,true,e);
      }
    }
    drag=null;lastPoint=null;lastSample=null;brushSpeed=0;delete host.dataset.near;notify({tool:false});
  }
  renderer.domElement.addEventListener('pointerup',e=>endDrag(e));
  renderer.domElement.addEventListener('pointercancel',e=>endDrag(e,true));
  function placeDragged(){
    const p=pieces[drag.i],current=p.group.position;
    const project=v=>dish.localToWorld(v.clone()).project(workCamera);
    const a=project(current),r=renderer.domElement.getBoundingClientRect();
    let nearest=null,distance=24;
    for(const member of repair.members(drag.i))for(const neighbour of repair.neighbours[member]){
      const target=repair.placements[neighbour];
      if(!target||repair.groups[neighbour]===repair.groups[drag.i])continue;
      const b=project(new THREE.Vector3(target.x,target.y??.08,target.z));
      const d=Math.hypot((a.x-b.x)*r.width/2,(a.y-b.y)*r.height/2);
      if(d<distance){nearest=target;distance=d;}
    }
    if(nearest)current.set(nearest.x,nearest.y??.08,nearest.z);
    return repair.place(drag.i,current.x,current.z,.01,current.y);
  }
  function constrainDragged(){
    const p=pieces[drag.i],r=renderer.domElement.getBoundingClientRect();
    const bounds=new THREE.Box3();
    for(const member of drag.members){
      const q=pieces[member];q.group.position.copy(p.group.position);q.group.scale.setScalar(size);
      q.group.updateMatrixWorld(true);
      for(const m of generic?q.meshes:[q.group.children[0]])bounds.expandByObject(m);
    }
    const projected=[];
    for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
      const v=new THREE.Vector3(x,y,z).project(workCamera);projected.push({x:(v.x+1)*195,y:116+(1-v.y)*334});
    }
    const minX=Math.min(...projected.map(v=>v.x)),maxX=Math.max(...projected.map(v=>v.x));
    const minY=Math.min(...projected.map(v=>v.y)),maxY=Math.max(...projected.map(v=>v.y));
    const dx=minX<52?52-minX:maxX>338?338-maxX:0,dy=minY<280?280-minY:maxY>628?628-maxY:0;
    if(dx||dy){
      const origin=dish.localToWorld(p.group.position.clone()),next=origin.clone();
      next.x+=dx*5.4/390;next.z+=dy*5.4/390;
      p.group.position.add(dish.worldToLocal(next).sub(dish.worldToLocal(origin)));
    }
  }
  function begin(entrance=false) {
    host.dataset.moving='true';
    entering=entrance; startTime=performance.now();
    for(const p of pieces) {
      if(entrance) {
        // Replaying stays on the cloth; no offscreen flight or tumbling.
        const gap=assembled?.18:.08;
        p.group.position.set(Math.sin(p.center)*gap,0,Math.cos(p.center)*gap);
        p.group.rotation.set(0,0,0);
      }
      p.from.copy(p.group.position); p.fromRotation.copy(p.group.rotation);
    }
  }
  function resetCamera() { camera.position.set(0,4.7,6); controls.target.set(0,.3,0); controls.update(); touched=0; }
  controls.addEventListener('start',()=>{touched=performance.now(); entering=false;});
  controls.addEventListener('end',()=>{touched=performance.now();});
  renderer.domElement.addEventListener('keydown',e=>{
    if(view==='home'){
      if(e.key==='Enter'||e.key===' '){e.preventDefault();renderer.domElement.click();}
      return;
    }
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault(); const offset=camera.position.clone().sub(controls.target), s=new THREE.Spherical().setFromVector3(offset);
    if(e.key==='ArrowLeft')s.theta-=.16;
    if(e.key==='ArrowRight')s.theta+=.16;
    if(e.key==='ArrowUp')s.phi=Math.max(.06,s.phi-.16);
    if(e.key==='ArrowDown')s.phi=Math.min(Math.PI-.06,s.phi+.16);
    camera.position.copy(controls.target).add(offset.setFromSpherical(s)); controls.update(); touched=performance.now();
  });
  function resize() {
    // CSS scales the entire reference frame once. Canvas uses the unscaled box.
    const width=host.clientWidth,height=host.clientHeight;
    renderer.setSize(width,height);
    camera.aspect=width/height; camera.updateProjectionMatrix();
    // Resizing clears the drawing buffer. Repaint before the browser composites it.
    workCamera.left=-2.7;workCamera.right=2.7;
    workCamera.top=2.7*height/width;workCamera.bottom=-workCamera.top;workCamera.updateProjectionMatrix();
    fitWorkCamera();
    fitHomeCamera(width,height);
    if(view==='home')layoutHomeCanonical();
    renderer.render(scene,activeCamera());
  }
  const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host); resize();
  pieces.forEach(p=>p.group.position.set(Math.sin(p.center)*.08,0,Math.cos(p.center)*.08));
  controls.enabled=false; begin();
  let disposed=false;
  function render(now) {
    if(disposed)return;
    const dt=Math.min((now-previous)/1000,.05); previous=now;
    if(!document.hidden&&!paused) {
      if(visualDirty){paintRepair();visualDirty=false;}
      const still=reduced||media.matches;
      const elapsed=(now-startTime)/1000;
      if(still||elapsed>1.35+.225) host.dataset.moving='false';
      if(repair&&view==='work'){repairLayout(now);}
      else { if(view==='home')resetHomeRoot();dish.matrixAutoUpdate=true;porcelainTray.visible=false;for(const p of pieces) {
        if(p.group.parent!==dish)dish.add(p.group);
        if(generic){p.content.matrix.copy(generic.finishMatrix);p.poseTarget=null;p.content.matrixWorldNeedsUpdate=true;shadow.position.y=generic.minY-.025;}
        const phase=(now/1000)%6;
        const nudge=view==='home'&&!assembled&&!still&&phase>1.2&&phase<3.4?
          Math.sin((phase-1.2)/2.2*Math.PI):0;
        const gap=assembled?0:.08+(p.i===5?.10:p.i===4?.025:0)*nudge;
        const target=new THREE.Vector3(Math.sin(p.center)*gap,0,Math.cos(p.center)*gap);
        const t=still?1:clamp((elapsed-p.i*.045)/1.35);
        p.group.position.lerpVectors(p.from,target,ease(t));
        // Joining is a small slide across the table, rather than a bounce.
        p.group.rotation.set(p.fromRotation.x*(1-ease(t)),p.fromRotation.y*(1-ease(t)),p.fromRotation.z*(1-ease(t)));
        p.caps.forEach(m=>m.visible=!assembled||t<.99);
        p.group.visible=true;p.group.scale.setScalar(1);
      }
      const ft=still?1:ease(clamp((now-rotationTime)/1400));
      dish.rotation.x=THREE.MathUtils.lerp(rotationStart,flipTarget,ft);
      dish.position.y=THREE.MathUtils.lerp(liftStart,flipTarget?.22:0,ft)+(!still?Math.sin(ft*Math.PI)*.18:0);
      controls.autoRotate=false;
      controls.update(dt);
      pedestal.visible=false;
      shadow.visible=camera.position.y>controls.target.y && dish.rotation.x<.8;
      }
      if(view!=='work')updateAssemblyGuides();
      renderer.render(scene,activeCamera());
    }
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
  return {
    ready,
    dispose(){
      disposed=true;guideLayer.remove();resizeObserver.disconnect();controls.dispose();generic?.dispose();
      scene.traverse(mesh=>{mesh.geometry?.dispose();for(const mat of Array.isArray(mesh.material)?mesh.material:mesh.material?[mesh.material]:[])mat.dispose();});
      maps.forEach(m=>[m.tex,m.edgeTexture,m.backTexture,m.roughTexture,m.glowTexture].forEach(t=>t.dispose()));
      paintedMap.dispose();backMap.dispose();env.texture.dispose();renderer.dispose();
    },
    renderNow() { resize(); },
    resetWorkPosition(){benchPan.x=benchPan.z=0;workOffset.set(0,0,0);workOrientation.identity();workRotated=false;},
    getWorkBounds(){
      scene.updateMatrixWorld(true);const box=new THREE.Box3();
      for(const p of pieces)if(p.group.parent===dish)for(const mesh of generic?p.meshes:[p.group.children[0]])box.expandByObject(mesh);
      const points=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
        const q=new THREE.Vector3(x,y,z).project(workCamera);points.push({x:(q.x+1)*195,y:116+(1-q.y)*334});
      }
      return {minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),
        minY:Math.min(...points.map(p=>p.y)),maxY:Math.max(...points.map(p=>p.y)),pan:{...benchPan}};
    },
    setPaused(value) { paused=value; controls.enabled=!value&&view==='work'&&(!repair||repair.step==='finished');if(value)endDrag({},true); },
    setRepair(model,callback){repair=model;notify=callback;cleanHandoff=null;collectUntil=0;paintRepair();},
    setAssemblyGuide(enabled){assemblyGuide=!!enabled;updateAssemblyGuides();},
    getRepairCallback(){return notify;},
    getSoilStats(){return generic?pieces.map(p=>({piece:p.i,alphaPixels:generic.surfaces.filter(s=>s.piece===p.i).reduce((sum,s)=>sum+s.pixels.data.reduce((n,v,i)=>n+(i%4===3&&v>0?1:0),0),0)})):maps.map(m=>({piece:m.piece,alphaPixels:m.soilImage.data.reduce((n,v,i)=>n+(i%4===3&&v>0?1:0),0)}));},
    getSurfaceCanvases(){return generic?generic.surfaces.map(s=>({front:s.canvas,back:s.base,edge:s.soil})):maps.map(m=>({front:m.canvas,back:m.backCanvas,edge:m.edgeCanvas}));},
    getGlaze(){const m=generic?.surfaces[0]?.material||maps[0].mat;return {roughness:m.roughness,clearcoat:m.clearcoat,clearcoatRoughness:m.clearcoatRoughness,envMapIntensity:m.envMapIntensity,condition:m.userData.conditionAppearance?.condition??null};},
    getSpatialState(){
      scene.updateMatrixWorld(true);
      return {camera:workCamera.position.toArray(),orientation:workOrientation.toArray(),pivot:workPivot.toArray(),
        guides:ghosts.map(g=>g.group.visible),
        trayMatrix:porcelainTray.matrixWorld.toArray(),pedestalVisible:pedestal.visible,pieces:pieces.map(p=>({
        i:p.i,position:p.group.position.toArray(),scale:p.group.scale.x,pose:p.content?.matrix.toArray(),
        bounds:new THREE.Box3().setFromObject(p.group,true).getSize(new THREE.Vector3()).toArray()
      })),trayFits:trayFits.map(f=>({...f})),columns};
    },
    getDragAnchor(){
      if(!drag?.grab)return null;
      const p=pieces[drag.i],v=p.group.localToWorld(drag.grab.clone()).project(workCamera),r=renderer.domElement.getBoundingClientRect();
      return {i:drag.i,x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2};
    },
    getDragTarget(){
      if(!drag?.grab)return null;
      const v=drag.grab.clone().multiplyScalar(size).add(assemblyAnchor());
      dish.localToWorld(v).project(workCamera);
      const r=renderer.domElement.getBoundingClientRect();
      return {x:r.left+(v.x+1)*r.width/2,y:r.top+(1-v.y)*r.height/2};
    },
    refreshRepair(){paintRepair();},
    getRepairPoints(){
      scene.updateMatrixWorld(true);
      const r=renderer.domElement.getBoundingClientRect();
      const screen=(v)=>{v.project(activeCamera());return {x:r.left+(v.x+1)/2*r.width,y:r.top+(1-v.y)/2*r.height};};
      const anchor=repair?.joined.findIndex(Boolean),place=repair?.placements[anchor];
      const target=place?new THREE.Vector3(place.x,place.y??.08,place.z):new THREE.Vector3(0,.08,-.65);
      // A curved wall's bounding-box centre can be empty air. Automation must
      // grab a genuinely visible surface, just as a player does.
      const grabs=pieces.map(p=>{
        if(!generic)return centroid(p);
        const visible=pieces.filter(p=>p.group.visible).flatMap(p=>p.meshes);
        for(const mesh of p.meshes){
          const positions=mesh.geometry.attributes.position,index=mesh.geometry.index;
          const count=index?.count||positions.count,triangles=Math.floor(count/3);
          for(let triangle=0;triangle<triangles;triangle+=Math.max(1,Math.floor(triangles/180))){
            const v=new THREE.Vector3();
            for(let corner=0;corner<3;corner++)v.add(new THREE.Vector3().fromBufferAttribute(positions,index?index.getX(triangle*3+corner):triangle*3+corner));
            const world=mesh.localToWorld(v.multiplyScalar(1/3)),q=world.clone().project(activeCamera());
            ray.setFromCamera(new THREE.Vector2(q.x,q.y),activeCamera());
            const hit=ray.intersectObjects(visible,false)[0];
            if(hit?.object.userData.piece!==p.i)continue;
            const point=hit.point.clone();
            const interior=[[3,0],[-3,0],[0,3],[0,-3]].every(([dx,dy])=>{
              ray.setFromCamera(new THREE.Vector2(q.x+dx*2/r.width,q.y+dy*2/r.height),activeCamera());
              return ray.intersectObjects(visible,false)[0]?.object.userData.piece===p.i;
            });
            if(interior)return p.group.worldToLocal(point);
          }
        }
        return centroid(p);
      });
      return {pieces:pieces.map((p,i)=>({i:p.i,...screen(p.group.localToWorld(grabs[i].clone()))})),
        targets:pieces.map((p,i)=>({i:p.i,...screen(dish.localToWorld(grabs[i].clone().applyMatrix4(generic?p.content.matrix.clone().invert():new THREE.Matrix4()).multiplyScalar(size).add(target)))})),
        cells:(repair?.step==='polish'&&generic?generic.polishCells:cells).filter(c=>repair?.step!=='clean'||c.piece===repair.active).map(c=>{
          const p=pieces[c.piece];return screen(repair?.step==='polish'&&generic?dish.localToWorld(new THREE.Vector3(c.x,c.y,c.z)):p.group.localToWorld(new THREE.Vector3(c.x,c.y??.25,c.z)));
        }),
        seams:seams.map(s=>screen(dish.localToWorld(new THREE.Vector3(s.x,s.y??.25,s.z))))};
    },
    setState(nextView,nextAssembled,nextReduced) {
      reduced=nextReduced;
      if(view!==nextView||assembled!==nextAssembled) {
        const viewChanged=view!==nextView;
        view=nextView; assembled=nextAssembled;
        controls.enabled=!paused&&view==='work'&&(!repair||repair.step==='finished');
        renderer.domElement.setAttribute('aria-label',view==='home'?'桌上的器物碎片，点击进入修复台':'三维器物修复台');
        if(viewChanged){dish.rotation.x=0;dish.position.y=0;}
        rotationStart=dish.rotation.x; liftStart=dish.position.y; flipTarget=0; rotationTime=performance.now(); begin();
        if(viewChanged)resetCamera();
      }
      if(view==='home'){
        layoutHomeCanonical();fitHomeCamera(host.clientWidth,host.clientHeight);
        renderer.render(scene,homeCamera);
      }
    },
    flip() {
      rotationStart=dish.rotation.x; flipTarget=flipTarget?0:Math.PI;
      liftStart=dish.position.y;
      rotationTime=performance.now(); resetCamera();
      return Boolean(flipTarget);
    },
    replay() { rotationStart=dish.rotation.x; liftStart=dish.position.y; flipTarget=0; rotationTime=performance.now(); begin(true); },
    getHomeDisplay(){
      dish.updateMatrixWorld(true);
      const bounds=new THREE.Box3();
      for(const p of pieces)for(const m of generic?p.meshes:[p.group.children[0]])bounds.expandByObject(m);
      const projected=bounds.clone().applyMatrix4(homeCamera.matrixWorldInverse).applyMatrix4(homeCamera.projectionMatrix);
      return {itemId,grade,view,assembled,frame:dish.matrix.toArray(),bounds:{min:projected.min.toArray(),max:projected.max.toArray()},
        pieces:pieces.map(p=>({i:p.i,position:p.group.position.toArray(),scale:p.group.scale.toArray(),
          pose:p.content?.matrix.toArray(),canonicalPose:generic?.finishMatrix.toArray(),caps:p.caps.some(m=>m.visible)}))};
    },
    getInfo() { return {itemId,grade,assetSource:'art-library',pieces:pieces.length,assembled,view,flipped:Boolean(flipTarget),renderer:'WebGL'}; }
  };
}

window.Ceramic3D={createViewer,conditionLabel};
window.RepairModel=RepairModel;
