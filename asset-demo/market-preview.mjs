import * as THREE from 'three';
import {createArtifact,disposeArtifact,setArtifactState} from '../art-library/src/models.mjs';
import {applyAssetTextures} from '../repair-module/src/asset-textures.mjs';
window.renderMarketLot=async(id,grade)=>{
  const artifact=createArtifact(id,grade,{textureSize:256});
  await applyAssetTextures(artifact,id,grade);
  const scene=new THREE.Scene(),renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.setSize(360,264);renderer.setClearColor(0,0);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  scene.add(new THREE.HemisphereLight(0xfff3d2,0x89765b,2));
  const light=new THREE.DirectionalLight(0xfff9e4,2);light.position.set(-3,6,4);scene.add(light);
  // The existing market uses a transparent photograph-like shard image in
  // its painted counter plane. Render the delivered geometry into that image.
  // Keep enough real glaze, clay, jade and patina visible to identify the
  // material. A partial soil layer preserves the unopened, unwashed state.
  setArtifactState(artifact,{spread:0,dirt:.32,seam:0,polish:.45});
  artifact.root.updateMatrixWorld(true);
  const parts=[],materials=[];
  for(const [i,piece] of artifact.pieces.entries()){
    const group=new THREE.Group();scene.add(group);
    piece.group.traverse(mesh=>{
      if(!mesh.isMesh||mesh.name.includes('repair'))return;
      const geo=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      const list=(Array.isArray(mesh.material)?mesh.material:[mesh.material]).map(material=>{
        const copy=material.clone();copy.side=THREE.DoubleSide;materials.push(copy);return copy;
      });
      const copy=new THREE.Mesh(geo,Array.isArray(mesh.material)?list:list[0]);
      copy.renderOrder=mesh.renderOrder;group.add(copy);
    });
    const box=new THREE.Box3().setFromObject(group),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
    group.children.forEach(m=>m.geometry.translate(-center.x,-center.y,-center.z));
    // Lay long vessel walls on their broad face instead of standing them
    // upright in a top-down counter image.
    if(!['C001','T001','B001'].includes(id)){
      const normal=id==='J002'?new THREE.Vector3(0,0,1):new THREE.Vector3(center.x,0,center.z).normalize();
      if(normal.lengthSq()<.5)normal.set(0,0,1);
      const rotation=new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(normal,new THREE.Vector3(0,1,0)));
      group.children.forEach(m=>m.geometry.applyMatrix4(rotation));
    }
    const flatSize=new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
    group.scale.setScalar(.88/Math.max(flatSize.x,flatSize.y,flatSize.z));
    group.rotation.set(.12+(i%3)*.07,-.65+i*.55,.12*(i%2?1:-1));
    const cols=Math.ceil(Math.sqrt(artifact.pieces.length));
    group.position.set((i%cols-(cols-1)/2)*1.1,0,(Math.floor(i/cols)-(Math.ceil(artifact.pieces.length/cols)-1)/2)*.85);
    parts.push(group);
  }
  const bounds=new THREE.Box3();parts.forEach(p=>bounds.expandByObject(p));
  const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
  const half=Math.max(size.x*.5,size.z*.5*360/264)+.20;
  const camera=new THREE.OrthographicCamera(-half,half,half*264/360,-half*264/360,.1,30);
  camera.position.set(center.x,9,center.z+3.2);camera.up.set(0,0,-1);camera.lookAt(center);
  renderer.render(scene,camera);
  const url=renderer.domElement.toDataURL('image/png');
  parts.forEach(g=>g.traverse(m=>m.geometry?.dispose()));materials.forEach(m=>m.dispose());disposeArtifact(artifact);renderer.dispose();
  return url;
};
