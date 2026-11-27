import * as THREE from 'three';

const soilMaterial=()=>new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,side:THREE.DoubleSide,
  polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
  uniforms:{soilColor:{value:new THREE.Color('#877457')}},
  vertexShader:`attribute float soil; varying float vSoil; varying vec3 vLocal;
    void main(){vSoil=soil;vLocal=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 soilColor; varying float vSoil; varying vec3 vLocal;
    float grain(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453);}
    void main(){if(vSoil<=0.00001)discard;
      float n=grain(floor(vLocal*210.));float shade=.82+.25*n;
      gl_FragColor=vec4(soilColor*shade,clamp(vSoil,0.,1.));
      #include <colorspace_fragment>
    }`
});

/** Owns only added overlays and cloned surface materials, not artifact resources. */
export class RepairSurfaces{
  constructor(geometry){
    this.geometry=geometry;this.entries=[];this.clones=[];
    const originalSoil=geometry.artifact.materials[7],seam=geometry.artifact.materials[6];
    geometry.artifact.root.traverse(mesh=>{if(mesh.isMesh&&mesh.material===originalSoil)mesh.visible=false;});
    for(const piece of geometry.pieces)for(const surface of piece.surfaces){
      const mesh=surface.mesh,g=mesh.geometry.clone(),soil=new Float32Array(surface.indices.length).fill(1);
      g.setAttribute('soil',new THREE.BufferAttribute(soil,1).setUsage(THREE.DynamicDrawUsage));
      const overlay=new THREE.Mesh(g,soilMaterial());overlay.name='local_surface_soil';
      overlay.renderOrder=5;mesh.add(overlay);overlay.userData.noHit=true;
      const originals=Array.isArray(mesh.material)?mesh.material:[mesh.material];
      const cloned=originals.map(material=>{
        const m=material.clone();this.clones.push(m);
        m.onBeforeCompile=shader=>{
          shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float finishDepth; varying float vFinishDepth;')
            .replace('#include <begin_vertex>','#include <begin_vertex>\nvFinishDepth=finishDepth;');
          shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vFinishDepth;')
            .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(0.96,roughnessFactor,clamp(vFinishDepth,0.,1.));');
        };
        m.customProgramCacheKey=()=> 'shici-local-finish-v1';
        m.clearcoat=Math.min(m.clearcoat??0,.44);m.envMapIntensity=.25;
        return m;
      });
      mesh.material=Array.isArray(mesh.material)?cloned:cloned[0];
      mesh.geometry.setAttribute('finishDepth',new THREE.BufferAttribute(new Float32Array(surface.indices.length),1).setUsage(THREE.DynamicDrawUsage));
      this.entries.push({piece:piece.index,surface,overlay});
    }
    this.seams=[];
    geometry.artifact.root.traverse(mesh=>{
      if(!mesh.isMesh||mesh.material!==seam)return;
      const g=mesh.geometry,positions=g.attributes.position,home=mesh.matrixWorld.clone();
      const fieldIndices=[];
      for(let i=0;i<positions.count;i++){
        const p=new THREE.Vector3().fromBufferAttribute(positions,i).applyMatrix4(home);
        let best=0,distance=Infinity;
        geometry.fields.forEach((f,j)=>{const d=f.position.distanceToSquared(p);if(d<distance){distance=d;best=j;}});
        fieldIndices.push(best);
      }
      const material=mesh.material.clone();material.opacity=1;this.clones.push(material);
      material.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float seamDepth; varying float vSeamDepth;')
          .replace('#include <begin_vertex>','#include <begin_vertex>\nvSeamDepth=seamDepth;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vSeamDepth;')
          .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=clamp(vSeamDepth,0.,1.);');
      };
      material.customProgramCacheKey=()=> 'shici-local-seam-v1';mesh.material=material;
      g.setAttribute('seamDepth',new THREE.BufferAttribute(new Float32Array(positions.count),1).setUsage(THREE.DynamicDrawUsage));
      this.seams.push({mesh,fieldIndices});
    });
  }
  update(session){
    for(const {piece,surface,overlay} of this.entries){
      const soil=overlay.geometry.attributes.soil,finish=surface.mesh.geometry.attributes.finishDepth;
      for(let i=0;i<surface.indices.length;i++){
        const sample=surface.indices[i];soil.array[i]=1-session.depths[piece][sample];
        finish.array[i]=session.polished[piece][sample];
      }
      soil.needsUpdate=true;finish.needsUpdate=true;
      overlay.visible=session.depths[piece].some(v=>v<1);
      const caps=this.geometry.pieces[piece].caps;
      if(caps.includes(surface.mesh)){
        let hidden=['fill','scrape','polish','finished'].includes(session.step);
        if(session.step==='assemble'){
          // Caps are hidden only when their own matching neighboring cap joined.
          const home=surface.homeMatrix,center=new THREE.Vector3();
          new THREE.Box3().setFromBufferAttribute(surface.mesh.geometry.attributes.position).getCenter(center).applyMatrix4(home);
          hidden=this.geometry.joints.some(j=>(j.a===piece||j.b===piece)&&
            session.groups[j.a]===session.groups[j.b]&&j.points.some(p=>p.distanceTo(center)<.2));
        }
        surface.mesh.visible=!hidden;
      }
    }
    for(const {mesh,fieldIndices} of this.seams){
      mesh.visible=['fill','scrape','polish'].includes(session.step);
      const attr=mesh.geometry.attributes.seamDepth;
      for(let i=0;i<attr.count;i++){
        const f=fieldIndices[i];attr.array[i]=session.step==='fill'?.16+.84*session.filled[f]:
          session.step==='scrape'?1-.35*session.scraped[f]:.5;
      }
      attr.needsUpdate=true;
    }
  }
  dispose(){
    for(const {overlay} of this.entries){overlay.removeFromParent();overlay.geometry.dispose();overlay.material.dispose();}
    this.clones.forEach(m=>m.dispose());
  }
}
