import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import porcelainTexture from '../assets/porcelain-painted.jpg';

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

export function createViewer(host) {
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .88;
  renderer.domElement.setAttribute('aria-label','桌上的青花盘，点击进入修复台');
  renderer.domElement.tabIndex = 0;
  host.replaceChildren(renderer.domElement);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, .04);
  scene.environment = env.texture; room.dispose(); pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xfffaf0, 0x9fabb8, .9));
  const light = new THREE.DirectionalLight(0xffffff, 1.8); light.position.set(-3,6,4); scene.add(light);
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 40);
  // Home uses the reference table plane, not the independent inspection camera.
  const homeCamera=new THREE.OrthographicCamera(-2,2,2,-2,.1,20);
  homeCamera.position.set(0,8,0);
  homeCamera.up.set(0,0,-1);
  homeCamera.lookAt(0,.15,0);
  camera.position.set(0, 3.8, 4.5);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, .3, 0); controls.enablePan = false; controls.enableZoom = false;
  controls.enableDamping = true; controls.dampingFactor = .08;
  controls.minPolarAngle = .06; controls.maxPolarAngle = Math.PI - .06;
  controls.rotateSpeed = .65; controls.autoRotateSpeed = .45; controls.update();
  const dish = new THREE.Group(); scene.add(dish);
  let textureLoaded, textureFailed;
  const ready=new Promise((resolve,reject)=>{textureLoaded=resolve;textureFailed=reject;});
  const paintedMap = new THREE.TextureLoader().load(porcelainTexture,textureLoaded,undefined,textureFailed);
  paintedMap.colorSpace = THREE.SRGBColorSpace;
  paintedMap.anisotropy=4;
  const ceramics = [
    new THREE.MeshBasicMaterial({map:paintedMap,side:THREE.DoubleSide}),
    new THREE.MeshPhysicalMaterial({map:paintCeramic(true), roughness:.28, clearcoat:1, clearcoatRoughness:.2, envMapIntensity:.65, side:THREE.DoubleSide}),
    new THREE.MeshPhysicalMaterial({color:0xf6ecd5, roughness:.3, clearcoat:.9}),
    new THREE.MeshStandardMaterial({color:0xccb58e, roughness:.88, side:THREE.DoubleSide})
  ];
  // Cross-section includes a shallow well, raised lip, ceramic thickness and foot ring.
  const profile = [[0,.15],[.08,.15],[.25,.152],[.65,.158],[1.05,.176],[1.2,.205],
    [1.35,.29],[1.48,.34],[1.56,.34],[1.58,.305],[1.54,.255],[1.46,.225],
    [1.32,.165],[1.08,.095],[.82,.065],[.70,.06],[.68,0],[.60,-.018],
    [.54,.015],[.52,.055],[.18,.075],[0,.075]].reverse();
  const segments = 48, pieces = [];
  const angles = [0,.89,2.03,3.12,4.28,5.22,Math.PI*2];
  function cap(theta) {
    const shape = new THREE.Shape(profile.map(([r,y])=>new THREE.Vector2(r,y)));
    const geo = new THREE.ShapeGeometry(shape);
    const p = geo.attributes.position;
    for(let i=0;i<p.count;i++) { const r=p.getX(i), y=p.getY(i); p.setXYZ(i,Math.sin(theta)*r,y,Math.cos(theta)*r); }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, ceramics[3]);
  }
  for (let i=0;i<6;i++) {
    const start=angles[i], length=angles[i+1]-start, center=start+length/2;
    const geo = new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),segments,start,length);
    const pos=geo.attributes.position, normals=geo.attributes.normal, uv=geo.attributes.uv;
    for(let j=0;j<pos.count;j++) uv.setXY(j,.5+pos.getX(j)/3.3,.5+pos.getZ(j)/3.3);
    // Lathe assigns profile rows in each angular column. Classify every triangle by surface normal.
    geo.clearGroups();
    const ids=geo.index.array, buckets=[[],[],[]];
    for(let j=0;j<ids.length;j+=3) {
      const ny=(normals.getY(ids[j])+normals.getY(ids[j+1])+normals.getY(ids[j+2]))/3;
      buckets[ny>.3?0:ny<-.3?1:2].push(ids[j],ids[j+1],ids[j+2]);
    }
    geo.setIndex(buckets.flat());
    let offset=0;
    buckets.forEach((b,m)=>{geo.addGroup(offset,b.length,m);offset+=b.length;});
    const group = new THREE.Group();
    group.add(new THREE.Mesh(geo,ceramics));
    const caps=[cap(start),cap(start+length)]; caps.forEach(m=>group.add(m));
    dish.add(group);
    pieces.push({group, caps, center, i, from:new THREE.Vector3(), fromRotation:new THREE.Euler()});
  }
  // A real studio plinth. Hide it when viewing from below so the foot and seal remain visible.
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.7,1.8,.13,96),
    new THREE.MeshStandardMaterial({color:0xe0d2b8,roughness:.85}));
  pedestal.position.y=-.43; scene.add(pedestal);
  const shadowCanvas=document.createElement('canvas'); shadowCanvas.width=shadowCanvas.height=128;
  const sc=shadowCanvas.getContext('2d'), gradient=sc.createRadialGradient(64,64,0,64,64,62);
  gradient.addColorStop(0,'rgba(80,64,39,.22)'); gradient.addColorStop(1,'rgba(80,64,39,0)');
  sc.fillStyle=gradient; sc.fillRect(0,0,128,128);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(3.5,3.5),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=-.025; scene.add(shadow);
  let assembled=false, view='home', reduced=false, paused=false, flipTarget=0, startTime=performance.now(), entering=true, touched=0;
  let rotationStart=0, liftStart=0, rotationTime=0, previous=performance.now();
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const ease=t=>t*t*(3-2*t), clamp=t=>Math.min(1,Math.max(0,t));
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
  function resetCamera() { camera.position.set(0,3.8,4.5); controls.target.set(0,.3,0); controls.update(); touched=0; }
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
    renderer.render(scene,view==='home'?homeCamera:camera);
  }
  new ResizeObserver(resize).observe(host); resize();
  pieces.forEach(p=>p.group.position.set(Math.sin(p.center)*.08,0,Math.cos(p.center)*.08));
  controls.enabled=false; begin();
  function render(now) {
    const dt=Math.min((now-previous)/1000,.05); previous=now;
    if(!document.hidden&&!paused) {
      const still=reduced||media.matches;
      const elapsed=(now-startTime)/1000;
      if(still||elapsed>1.35+.225) host.dataset.moving='false';
      for(const p of pieces) {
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
      }
      const ft=still?1:ease(clamp((now-rotationTime)/1400));
      dish.rotation.x=THREE.MathUtils.lerp(rotationStart,flipTarget,ft);
      dish.position.y=THREE.MathUtils.lerp(liftStart,flipTarget?.22:0,ft)+(!still?Math.sin(ft*Math.PI)*.18:0);
      controls.autoRotate=false;
      controls.update(dt);
      pedestal.visible=false;
      shadow.visible=camera.position.y>controls.target.y && dish.rotation.x<.8;
      renderer.render(scene,view==='home'?homeCamera:camera);
    }
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
  return {
    ready,
    renderNow() { resize(); },
    setPaused(value) { paused=value; controls.enabled=!value&&view==='work'; },
    setState(nextView,nextAssembled,nextReduced) {
      reduced=nextReduced;
      if(view!==nextView||assembled!==nextAssembled) {
        const viewChanged=view!==nextView;
        view=nextView; assembled=nextAssembled;
        controls.enabled=!paused&&view==='work';
        renderer.domElement.setAttribute('aria-label',view==='home'?'桌上的青花盘，点击进入修复台':'三维青花折枝盘，拖动旋转，按钮可翻面看底款');
        if(viewChanged){dish.rotation.x=0;dish.position.y=0;}
        rotationStart=dish.rotation.x; liftStart=dish.position.y; flipTarget=0; rotationTime=performance.now(); begin();
        if(viewChanged)resetCamera();
      }
    },
    flip() {
      rotationStart=dish.rotation.x; flipTarget=flipTarget?0:Math.PI;
      liftStart=dish.position.y;
      rotationTime=performance.now(); resetCamera();
      return Boolean(flipTarget);
    },
    replay() { rotationStart=dish.rotation.x; liftStart=dish.position.y; flipTarget=0; rotationTime=performance.now(); begin(true); },
    getInfo() { return {pieces:pieces.length,assembled,view,flipped:Boolean(flipTarget),renderer:'WebGL'}; }
  };
}

window.Ceramic3D={createViewer};
