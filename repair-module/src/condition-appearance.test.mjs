import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {conditionAppearance,conditionLabel,applyConditionMaterial} from './condition-appearance.mjs';
import {revealProfile} from './finish-presentation.mjs';

test('legacy values map to five stable tiers and captions omit scores',()=>{
  const samples=[[0,0,'留痕'],[81,0,'留痕'],[82,1,'一般'],[85,1,'一般'],
    [86,2,'良好'],[89,2,'良好'],[90,3,'精良'],[93,3,'精良'],[94,4,'上佳'],[100,4,'上佳']];
  for(const [value,rank,name] of samples){
    const appearance=conditionAppearance(value);
    assert.equal(appearance.rank,rank);
    assert.equal(conditionLabel(value),`品相 ${name}`);
    assert.equal(revealProfile(3,value).conditionLabel,appearance.label);
  }
  for(const value of [null,undefined,NaN,Infinity,'94',-1,101,94.5]){
    assert.equal(conditionLabel(value),'品相未记录');
    assert.equal(conditionAppearance(value).rank,null);
  }
});

test('tier changes visibly reduce wear and increase gloss while same tier stays stable',()=>{
  const profiles=[78,82,86,90,94].map(conditionAppearance);
  assert(profiles[0].scuffs>=.5);
  for(let i=1;i<profiles.length;i++){
    assert(profiles[i].scuffs<profiles[i-1].scuffs);
    assert(profiles[i].roughnessOffset<profiles[i-1].roughnessOffset);
    assert(profiles[i].gloss>profiles[i-1].gloss);
  }
  assert.equal(conditionAppearance(78).scuffs,conditionAppearance(81).scuffs);
});

test('switching tiers is idempotent, restores unknown baseline and preserves pottery',()=>{
  const ceramic=new THREE.MeshPhysicalMaterial({roughness:.5,clearcoat:.62});
  const map=new THREE.Texture();ceramic.map=map;
  applyConditionMaterial(ceramic,78);const low=ceramic.roughness;
  applyConditionMaterial(ceramic,94);const high=ceramic.roughness;
  assert(low-high>.5);
  applyConditionMaterial(ceramic,94);assert.equal(ceramic.roughness,high);
  assert.equal(ceramic.map,map);
  applyConditionMaterial(ceramic,null);assert.equal(ceramic.roughness,.5);assert.equal(ceramic.clearcoat,.62);
  const pottery=new THREE.MeshPhysicalMaterial({roughness:.94,clearcoat:0});
  applyConditionMaterial(pottery,94);assert(pottery.roughness>=.8);assert.equal(pottery.clearcoat,0);
});
