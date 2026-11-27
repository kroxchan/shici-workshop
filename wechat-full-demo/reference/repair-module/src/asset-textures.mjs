import * as THREE from 'three';
export async function applyAssetTextures(artifact,id,grade){
  const images=window.__ARTIFACT_TEXTURES?.[`${id}_G${grade}`];
  if(!images)return;
  await Promise.all(['outer','inner','lid'].map(async(face,index)=>{
    const texture=await new THREE.TextureLoader().loadAsync(images[face]);
    texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
    artifact.materials[index===2?3:index].map=texture;
    artifact.textures.push(texture);
  }));
}
