// Browser-side contract checks; also useful in a headless WebGL smoke test.
import * as THREE from 'three';
import {createArtifact, setArtifactState, disposeArtifact} from '../models.mjs';

export const variants = {
  C001: [1, 2, 3], C002: [1, 2, 3], C003: [1, 2, 3],
  C004: [2, 3, 4], C005: [2, 3, 4], T001: [2, 3, 4],
  T002: [2, 3, 4], J001: [2, 3, 4], J002: [3, 4, 5],
  B001: [2, 3, 4], B002: [2, 3, 4], B003: [4, 5],
};

function assert(value, message) {
  if (!value) throw new Error(message);
}

export function verifyModels() {
  const results = [];
  for (const [id, grades] of Object.entries(variants)) {
    const signatures = new Set();
    for (const grade of grades) {
      const a = createArtifact(id, `G${grade}`, {textureSize: 256});
      assert(a.root.isGroup && a.root.userData.catalogId === id, `${id}: identity`);
      assert(a.root.userData.grade === `G${grade}`, `${id}: grade identity`);
      assert(a.pieces.length >= 6, `${id}: actionable pieces`);
      assert(a.materials.length > 0 && a.textures.length > 0, `${id}: resources`);
      a.root.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(a.root);
      const size = bounds.getSize(new THREE.Vector3());
      assert(Math.abs(Math.max(size.x, size.y, size.z) - 3) < .08, `${id}: size ${size.toArray()}`);
      assert(bounds.getCenter(new THREE.Vector3()).length() < .03, `${id}: centered`);
      let triangles = 0;
      a.root.traverse(o => {
        if (!o.isMesh) return;
        assert(!o.geometry.type.includes('Plane'), `${id}: no impostor planes`);
        const p = o.geometry.getAttribute('position');
        assert(p && [...p.array].every(Number.isFinite), `${id}: finite geometry`);
        triangles += (o.geometry.index?.count ?? p.count) / 3;
      });
      const home = a.pieces.map(p => p.group.position.clone());
      let visibleMeshes = 0;
      a.root.traverseVisible(o => { if(o.isMesh)visibleMeshes++; });
      assert(visibleMeshes <= 60, `${id}: batched draw budget (${visibleMeshes})`);
      assert(a.pieces.every(p => p.caps.every(m => !m.visible)), `${id}: no completed break faces`);
      a.root.traverse(o => {
        assert(!(o.isMesh && o.material.name?.endsWith('_repair') && o.visible), `${id}: no completed seams`);
      });
      setArtifactState(a, {spread: 1, dirt: 1, seam: 1, polish: 0});
      assert(a.pieces.some((p, i) => p.group.position.distanceTo(home[i]) > .1), `${id}: spread`);
      setArtifactState(a, {spread: 0, dirt: 0, seam: 0, polish: 1});
      assert(a.pieces.every((p, i) => p.group.position.distanceTo(home[i]) < 1e-7), `${id}: return home`);
      setArtifactState(a, {dirt: .5});
      assert(a.state.polish === 1 && a.state.dirt === .5, `${id}: partial state`);
      signatures.add(a.textures[0].image.toDataURL());
      let disposed = 0;
      a.materials.forEach(m => m.addEventListener('dispose', () => disposed++));
      disposeArtifact(a);
      disposeArtifact(a);
      assert(disposed === a.materials.length, `${id}: idempotent disposal`);
      results.push({id, grade, pieces: a.pieces.length, triangles, visibleMeshes});
    }
    assert(signatures.size === grades.length, `${id}: grade-specific paint`);
  }
  assert(results.length === 35, 'all 35 variants');
  for (const args of [['missing', 'G1'], ['B003', 'G1']]) {
    let rejected = false;
    try { createArtifact(...args); } catch { rejected = true; }
    assert(rejected, 'reject invalid catalog / unsupported grade');
  }
  return results;
}
