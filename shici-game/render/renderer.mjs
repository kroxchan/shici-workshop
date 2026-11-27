import * as THREE from 'three';
import {createRepairGeometry,FACE_NORMALS} from '../repair/geometry.mjs';
import {RepairSurfaces} from '../repair/surface.mjs';

const W=390,H=844;
const lerp=(a,b,t)=>a+(b-a)*t;
export class GameRenderer{
  constructor(runtime){
    this.runtime=runtime;this.renderer=new THREE.WebGLRenderer({canvas:runtime.screen,alpha:false,antialias:true});
    this.renderer.setPixelRatio(runtime.pixelRatio);this.renderer.setSize(runtime.width,runtime.height,false);
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=.95;this.renderer.autoClear=false;
    this.background=this.layer();this.foreground=this.layer();
    this.scene=new THREE.Scene();this.scene.add(new THREE.HemisphereLight('#fff9e9','#9f9880',2));
    const light=new THREE.DirectionalLight('#fff3db',2.4);light.position.set(-3,6,4);this.scene.add(light);
    const soft=new THREE.DirectionalLight('#d4e4e0',.7);soft.position.set(4,1,-2);this.scene.add(soft);
    this.mount=new THREE.Group();this.scene.add(this.mount);
    this.camera=new THREE.OrthographicCamera(-2.8,2.8,3.2,-3.2,.1,40);
    this.camera.position.set(0,6,5);this.camera.lookAt(0,0,0);
    this.ray=new THREE.Raycaster();this.pointer=new THREE.Vector2();
    this.tray=this.createTray();this.scene.add(this.tray);
    this.view='home';this.viewport={x:118,y:414,w:176,h:92};
    this.handled=new Map();this.geometry=null;this.surfaces=null;
    this.resize();
  }
  layer(){
    const canvas=this.runtime.canvas(780,1688),ctx=canvas.getContext('2d');ctx.scale(2,2);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    texture.minFilter=THREE.LinearFilter;
    const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(0,W,H,0,.1,10);
    camera.position.z=5;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));
    mesh.position.set(W/2,H/2,0);scene.add(mesh);return {canvas,ctx,texture,scene,camera};
  }
  resize(){
    const w=this.runtime.width,h=this.runtime.height;this.scale=Math.min(w/W,h/H);
    this.left=(w-W*this.scale)/2;this.top=(h-H*this.scale)/2;
    this.renderer.setSize(w,h,false);
  }
  logical(x,y){return {x:(x-this.left)/this.scale,y:(y-this.top)/this.scale};}
  createTray(count=6){
    const group=new THREE.Group(),wood=new THREE.MeshStandardMaterial({color:'#c89c63',roughness:.92});
    const base=new THREE.Mesh(new THREE.BoxGeometry(5.2,.12,1.15),wood);base.position.set(0,-.08,1.9);group.add(base);
    for(const z of [1.32,2.48]){const edge=new THREE.Mesh(new THREE.BoxGeometry(5.35,.22,.08),wood);edge.position.set(0,0,z);group.add(edge);}
    for(const x of [-2.65,2.65]){const edge=new THREE.Mesh(new THREE.BoxGeometry(.08,.22,1.23),wood);edge.position.set(x,0,1.9);group.add(edge);}
    const cols=Math.ceil(count/2);
    for(let i=1;i<cols;i++){const divider=new THREE.Mesh(new THREE.BoxGeometry(.055,.14,1.1),wood);divider.position.set(-2.6+i*5.2/cols,0,1.9);group.add(divider);}
    const mid=new THREE.Mesh(new THREE.BoxGeometry(5.25,.12,.035),wood);mid.position.set(0,0,1.9);group.add(mid);
    group.visible=false;return group;
  }
  load(id,grade,seed,images){
    this.unload();this.geometry=createRepairGeometry(id,grade,seed);
    if(images)for(const [side,index] of [['outer',0],['inner',1],['lid',3]]){
      if(!images[side])continue;
      const texture=new THREE.Texture(images[side]);texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;
      this.geometry.artifact.materials[index].map=texture;this.geometry.artifact.textures.push(texture);
    }
    for(const p of this.geometry.pieces){
      p.baseScale=p.group.scale.clone();
      for(const s of p.surfaces)this.handled.set(s.mesh,{piece:p.index,surface:s});
    }
    this.surfaces=new RepairSurfaces(this.geometry);
    const oldTray=this.tray,materials=new Set();
    oldTray.traverse(o=>{o.geometry?.dispose();if(o.material)materials.add(o.material);});
    materials.forEach(m=>m.dispose());oldTray.removeFromParent();
    this.tray=this.createTray(this.geometry.pieces.length);this.scene.add(this.tray);
    this.mount.add(this.geometry.artifact.root);return this.geometry;
  }
  unload(){
    this.handled.clear();this.surfaces?.dispose();this.geometry?.dispose();
    this.surfaces=null;this.geometry=null;
  }
  enter(view){
    this.view=view;this.mount.rotation.set(0,0,0);
    if(view==='home'){
      this.viewport={x:118,y:414,w:176,h:92};this.camera.position.set(0,8,0);this.camera.up.set(0,0,-1);
      this.camera.lookAt(0,0,0);this.camera.left=-2;this.camera.right=2;this.camera.top=2;this.camera.bottom=-2;
    }else{
      this.viewport={x:0,y:211,w:390,h:440};this.camera.up.set(0,1,0);
      this.camera.position.set(0,6,5);this.camera.lookAt(0,0,0);
      this.camera.left=-2.8;this.camera.right=2.8;this.camera.top=3.16;this.camera.bottom=-3.16;
      if(view==='detail'){
        this.viewport={x:20,y:225,w:350,h:390};this.camera.position.set(0,1.6,6);this.camera.lookAt(0,0,0);
      }
    }
    this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
  }
  layout(session,dt,animate=true){
    if(!this.geometry)return;
    const home=this.view==='home',detail=this.view==='detail';
    const step=home||detail?'finished':session?.step||'finished',active=session?.active||0;
    this.tray.visible=!home&&!detail&&['collect','clean','assemble'].includes(step);
    const targetFacing=this.camera.position.clone().normalize();
    const rate=animate?1-Math.exp(-dt*12):1;
    for(const p of this.geometry.pieces){
      let scale=1,pos=p.home.clone(),q=new THREE.Quaternion();
      const cols=Math.ceil(this.geometry.pieces.length/2);
      const slot=new THREE.Vector3(-2.6+(p.index%cols+.5)*5.2/cols,.12,1.61+Math.floor(p.index/cols)*.56);
      if(step==='collect'){
        scale=session.collected[p.index]?.3:.58;
        pos=session.collected[p.index]?slot:new THREE.Vector3(-1.8+(p.index%3)*1.8,.1,-1.7+Math.floor(p.index/3)*.88);
        q.setFromAxisAngle(new THREE.Vector3(0,1,0),Math.sin(p.index*2.1)*.45);
      }else if(step==='clean'){
        if(p.index===active){
          scale=1.45;pos=new THREE.Vector3(0,.2,-.5);
          q.setFromUnitVectors(FACE_NORMALS[session.face],targetFacing);
        }else{scale=.3;pos=slot;}
      }else if(step==='assemble'){
        if(session.placements[p.index]){pos.x+=session.placements[p.index].x;pos.z+=session.placements[p.index].z;}
        else{scale=.3;pos=slot;}
      }
      p.group.visible=true;p.group.position.lerp(pos,rate);
      p.group.scale.lerp(p.baseScale.clone().multiplyScalar(scale),rate);
      p.group.quaternion.slerp(q,rate);
      for(const cap of p.caps)cap.visible=!['finished','polish'].includes(step);
    }
    if(session&&!home&&!detail)this.surfaces.update(session);
    else{
      for(const e of this.surfaces.entries){e.overlay.visible=false;e.surface.mesh.geometry.attributes.finishDepth.array.fill(1);e.surface.mesh.geometry.attributes.finishDepth.needsUpdate=true;}
      this.surfaces.seams.forEach(s=>s.mesh.visible=false);
      this.geometry.pieces.forEach(p=>p.caps.forEach(c=>c.visible=false));
    }
    this.mount.updateMatrixWorld(true);
  }
  hit(x,y){
    const r=this.viewport;
    if(x<r.x||x>r.x+r.w||y<r.y||y>r.y+r.h)return null;
    this.pointer.set((x-r.x)/r.w*2-1,1-(y-r.y)/r.h*2);
    this.ray.setFromCamera(this.pointer,this.camera);
    const hits=this.ray.intersectObjects([...this.handled.keys()].filter(m=>m.visible&&m.parent.visible),false);
    if(!hits.length)return null;
    const hit=hits[0],record=this.handled.get(hit.object);
    const canonical=hit.point.clone().applyMatrix4(hit.object.matrixWorld.clone().invert()).applyMatrix4(record.surface.homeMatrix);
    const normal=hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(record.surface.homeMatrix)).normalize();
    return {...hit,piece:record.piece,canonical,normal};
  }
  planePoint(x,y,height=.1){
    const r=this.viewport;this.pointer.set((x-r.x)/r.w*2-1,1-(y-r.y)/r.h*2);
    this.ray.setFromCamera(this.pointer,this.camera);
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-height),new THREE.Vector3());
  }
  render(showArtifact=true){
    const renderer=this.renderer,ratio=this.runtime.pixelRatio;
    renderer.setScissorTest(false);renderer.setViewport(0,0,this.runtime.width,this.runtime.height);
    renderer.setClearColor('#ece4cc',1);renderer.clear();
    const full={x:this.left,y:this.runtime.height-this.top-H*this.scale,w:W*this.scale,h:H*this.scale};
    renderer.setViewport(full.x,full.y,full.w,full.h);
    renderer.render(this.background.scene,this.background.camera);
    if(showArtifact&&this.geometry){
      const r=this.viewport,x=this.left+r.x*this.scale,y=this.runtime.height-this.top-(r.y+r.h)*this.scale,w=r.w*this.scale,h=r.h*this.scale;
      renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);renderer.setScissorTest(true);renderer.clearDepth();
      renderer.render(this.scene,this.camera);renderer.setScissorTest(false);
    }
    renderer.setViewport(full.x,full.y,full.w,full.h);renderer.clearDepth();
    renderer.render(this.foreground.scene,this.foreground.camera);
  }
}
