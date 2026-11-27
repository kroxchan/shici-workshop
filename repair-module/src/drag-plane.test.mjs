import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {assemblyDragPoint} from './drag-plane.mjs';

test('assembly drag stays finite through edge-on rotations',()=>{
  for(const degrees of [0,60,75,89.999,90,90.001,120,180]){
    const frame=new THREE.Matrix4().makeRotationX(degrees*Math.PI/180);
    const ray=new THREE.Ray(new THREE.Vector3(.2,8,.3),new THREE.Vector3(0,-1,0));
    const point=assemblyDragPoint(ray,frame,new THREE.Vector3(0,.08,0));
    assert(point.toArray().every(Number.isFinite));
    assert(point.length()<2,`${degrees}: ${point.toArray()}`);
  }
});

test('ordinary drag retains the assembly plane',()=>{
  const ray=new THREE.Ray(new THREE.Vector3(.2,8,.3),new THREE.Vector3(0,-1,0));
  const point=assemblyDragPoint(ray,new THREE.Matrix4(),new THREE.Vector3(0,.08,0));
  assert(Math.abs(point.y-.08)<1e-10);
  assert.equal(point.x,.2);assert.equal(point.z,.3);
});
