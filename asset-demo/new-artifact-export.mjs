import * as THREE from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {createArtifact,setArtifactState,disposeArtifact} from '../art-library/src/models.mjs';
import {artifactPieces} from '../repair-module/src/artifact-asset-adapter.mjs';
import {setRepairDomain} from '../repair-module/src/repair-domain.mjs';
import {RepairModel} from '../repair-module/src/repair-model.mjs';
import './market-preview.mjs';
window.exportNewArtifact=async(id,grade)=>{
  const a=createArtifact(id,grade,{textureSize:512});
  const textures=Object.fromEntries(['outer','inner','lid'].map((face,i)=>[face,a.textures[i].image.toDataURL()]));
  const scene=new THREE.Scene(),renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.setSize(512,512);scene.add(new THREE.HemisphereLight(0xfff1db,0x536456,2.2));
  const light=new THREE.DirectionalLight(0xfff4de,3);light.position.set(-3,6,5);scene.add(light);
  scene.add(a.root);const bounds=new THREE.Box3().setFromObject(a.root),center=bounds.getCenter(new THREE.Vector3());
  const camera=new THREE.PerspectiveCamera(33,1,.1,30);camera.position.copy(center).add(new THREE.Vector3(2.8,2.6,4.5));camera.lookAt(center);
  scene.background=new THREE.Color('#ede5d3');
  setArtifactState(a,{spread:0,dirt:0,seam:0,polish:1});renderer.render(scene,camera);
  const portrait=renderer.domElement.toDataURL('image/jpeg',.93);
  const thumbnail=renderer.domElement.toDataURL('image/png');
  const dataURL=buffer=>new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(new Blob([buffer]));});
  const exporter=new GLTFExporter();
  const model=await dataURL(await exporter.parseAsync(a.root,{binary:true,onlyVisible:false}));
  setArtifactState(a,{spread:1,dirt:0,seam:1,polish:0});
  const fragments=await dataURL(await exporter.parseAsync(a.root,{binary:true,onlyVisible:false}));
  setArtifactState(a,{spread:0,dirt:0,seam:0,polish:0});
  const d=artifactPieces(a);
  setRepairDomain({count:d.pieces.length,cells:d.cells,seams:d.seams,polishCells:d.polishCells,neighbours:d.neighbours,itemId:id,grade});
  let m=new RepairModel();
  for(let i=0;i<m.count;i++)m.collect(i);
  const masks=d.pieces.map(p=>{
    const c=document.createElement('canvas');c.width=c.height=40;const ctx=c.getContext('2d');ctx.fillStyle='white';
    p.cleanCells.forEach(cell=>ctx.fillRect(cell.col,cell.row,1,1));return c.toDataURL();
  });
  for(let shard=0;shard<m.count;shard++){
    for(let pass=0;pass<20&&m.step==='clean'&&m.active===shard;pass++)for(let row=0;row<40&&m.active===shard;row++){
      const z=(row+.5)/40*3.16-1.58;m.washStroke({x:-1.58,z},{x:1.58,z},.20);
    }
    if(m.active===shard&&m.step==='clean')throw Error(`${id} shard ${shard} failed washing`);
    m=new RepairModel(m.snapshot());
  }
  for(let i=0;i<m.count;i++)m.place(i,0,0);
  for(const step of ['fill','scrape','polish']){
    for(const p of step==='polish'?d.polishCells:d.seams){m.stroke(p.x,p.z,.23);if(m.step!==step)break;}
    if(m.step===step)throw Error(`${id} G${grade} ${step} incomplete`);
    m=new RepairModel(m.snapshot());
  }
  if(m.step!=='finished')throw Error('incomplete new artifact');
  const domain={count:d.pieces.length,cells:d.cells,seams:d.seams,polishCells:d.polishCells,neighbours:d.neighbours,
    validation:{finished:true,restoredBetweenStages:true}};
  d.dispose();disposeArtifact(a);renderer.dispose();
  return {textures,portrait,thumbnail,model,fragments,masks,domain};
};
