const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const tiers=[
  {key:'worn',name:'留痕',detail:'磨损与修复痕明显 · 局部纹样褪色',roughnessOffset:.36,scuffs:.58,gloss:.12},
  {key:'ordinary',name:'一般',detail:'修复痕可见 · 光泽较弱',roughnessOffset:.23,scuffs:.38,gloss:.32},
  {key:'good',name:'良好',detail:'修复痕变淡 · 温润整洁',roughnessOffset:.09,scuffs:.2,gloss:.6},
  {key:'fine',name:'精良',detail:'细微修复痕 · 细润柔光',roughnessOffset:-.12,scuffs:.08,gloss:.95},
  {key:'excellent',name:'上佳',detail:'纹样清晰 · 光泽莹润',roughnessOffset:-.3,scuffs:0,gloss:1.4}
];
export function conditionAppearance(value){
  const condition=Number.isInteger(value)&&value>=0&&value<=100?value:null;
  if(condition===null)return {condition,rank:null,refinement:null,key:'unknown',name:'未记录',detail:'',
    roughnessOffset:0,scuffs:0,gloss:1,label:'品相未记录'};
  const rank=condition<82?0:condition<86?1:condition<90?2:condition<94?3:4;
  return {...tiers[rank],condition,rank,refinement:rank/4,label:`品相 ${tiers[rank].name}`};
}
export const conditionLabel=value=>conditionAppearance(value).label;
const materials=new WeakMap();
const compileHooks=new WeakMap(),cacheHooks=new WeakMap();
export function applyConditionMaterial(material,value,baseline=material?.userData?.finish){
  if(!material||!('roughness'in material))return;
  let entry=materials.get(material);
  if(!entry){
    const base={roughness:baseline?.roughness??material.roughness,
      clearcoat:baseline?.clearcoat??material.clearcoat??0,
      clearcoatRoughness:material.clearcoatRoughness??.4};
    const compile=compileHooks.get(material.onBeforeCompile)??material.onBeforeCompile;
    const cache=cacheHooks.get(material.customProgramCacheKey)??material.customProgramCacheKey;
    entry={base,uniforms:{shiciConditionRoughness:{value:base.roughness},shiciConditionScuffs:{value:0},shiciConditionEnabled:{value:0}}};
    materials.set(material,entry);
    material.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);Object.assign(shader.uniforms,entry.uniforms);
      shader.vertexShader='varying vec3 vShiciSurface;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvShiciSurface = position;');
      shader.fragmentShader=`varying vec3 vShiciSurface;
        uniform float shiciConditionRoughness;
        uniform float shiciConditionScuffs;
        uniform float shiciConditionEnabled;
        float shiciNoise(vec3 p){
          vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
          vec4 h=fract(sin(vec4(dot(i,vec3(127.1,311.7,74.7)),
            dot(i+vec3(1,0,0),vec3(127.1,311.7,74.7)),
            dot(i+vec3(0,1,0),vec3(127.1,311.7,74.7)),
            dot(i+vec3(1,1,0),vec3(127.1,311.7,74.7))))*43758.5453);
          vec4 j=fract(sin(vec4(dot(i+vec3(0,0,1),vec3(127.1,311.7,74.7)),
            dot(i+vec3(1,0,1),vec3(127.1,311.7,74.7)),
            dot(i+vec3(0,1,1),vec3(127.1,311.7,74.7)),
            dot(i+vec3(1,1,1),vec3(127.1,311.7,74.7))))*43758.5453);
          return mix(mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y),
            mix(mix(j.x,j.y,f.x),mix(j.z,j.w,f.x),f.y),f.z);
        }\n`+shader.fragmentShader
        .replace('#include <map_fragment>',`#include <map_fragment>
          float shiciPatina = smoothstep(.36,.7,shiciNoise(vShiciSurface*8.0));
          float shiciGrain = shiciNoise(vShiciSurface*65.0);
          float shiciTrace = (1.0-smoothstep(.01,.055,abs(shiciNoise(vShiciSurface*15.0)-.5)))
            * smoothstep(.38,.65,shiciNoise(vShiciSurface*5.0+vec3(3.0)));
          vec3 shiciFaded = mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.299,.587,.114))),.65);
          diffuseColor.rgb = mix(diffuseColor.rgb,shiciFaded,shiciConditionScuffs*shiciPatina);
          diffuseColor.rgb *= 1.0-shiciConditionScuffs*shiciPatina*(.55+.25*shiciGrain);
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.64,.53,.38),shiciConditionScuffs*shiciTrace*.9);`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor,clamp(shiciConditionRoughness + .035*(roughnessFactor-.5),.08,1.0),shiciConditionEnabled);`);
    };
    // Three's default cache hook reads onBeforeCompile.toString().
    material.onBeforeCompile.toString=()=>compile.toString();
    compileHooks.set(material.onBeforeCompile,compile);
    material.customProgramCacheKey=function(){return cache.call(this)+'|shici-condition-v2';};
    cacheHooks.set(material.customProgramCacheKey,cache);
    material.needsUpdate=true;
  }
  const profile=conditionAppearance(value),base=entry.base;
  const pottery=base.roughness>=.9&&base.clearcoat===0;
  material.roughness=profile.condition===null?base.roughness:clamp(base.roughness+profile.roughnessOffset,pottery?.8:.08,1);
  if('clearcoat'in material){
    material.clearcoat=clamp(base.clearcoat*profile.gloss,0,1);
    material.clearcoatRoughness=profile.refinement===null?base.clearcoatRoughness:.5-.38*profile.refinement;
  }
  entry.uniforms.shiciConditionRoughness.value=material.roughness;
  entry.uniforms.shiciConditionScuffs.value=profile.scuffs;
  entry.uniforms.shiciConditionEnabled.value=profile.condition===null?0:1;
  material.userData.conditionAppearance=profile;
  return profile;
}
export function applyArtifactCondition(root,value){
  const seen=new Set();
  root.traverse(object=>{
    for(const material of Array.isArray(object.material)?object.material:object.material?[object.material]:[]){
      if(seen.has(material))continue;seen.add(material);
      applyConditionMaterial(material,value);
    }
  });
  return conditionAppearance(value);
}
