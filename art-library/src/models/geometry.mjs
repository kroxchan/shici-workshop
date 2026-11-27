import * as THREE from 'three';

const TAU = Math.PI * 2;

export function roundedSquareRadius(r, angle) {
  return r / (Math.abs(Math.sin(angle)) ** 12 + Math.abs(Math.cos(angle)) ** 12) ** (1 / 12);
}

function radial(row, angle) {
  return row.square ? roundedSquareRadius(row.r, angle) : row.r;
}

export function profileRows(points, samples = 4) {
  const rows = [];
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'centripetal');
  for (let i = 0; i < points.length - 1; i++) {
    for (let j = 0; j < samples; j++) {
      const t = (i + j / samples) / (points.length - 1), p = curve.getPoint(t);
      rows.push({r: Math.max(0, p.x), y: p.y, mat: points[i][2] ?? 0, square: points[i][3] ?? false});
    }
  }
  const p = points.at(-1);
  rows.push({r: p[0], y: p[1], mat: p[2] ?? 0, square: p[3] ?? false});
  return rows;
}

/** A closed cross-section swept through an angular interval, with solid cut faces. */
export function sectorGeometry(rows, start, end, {radialUV = false, radius = 1.5, minY, maxY} = {}) {
  const positions = [], uv = [], normals = [], indices = [], materials = [[], [], []];
  minY ??= Math.min(...rows.map(p => p.y));
  maxY ??= Math.max(...rows.map(p => p.y));
  const angularSteps = Math.max(12, Math.ceil((end - start) / TAU * 144));
  const n = rows.length;
  for (let i = 0; i <= angularSteps; i++) {
    const a = start + (end - start) * i / angularSteps;
    for (let row = 0; row < rows.length; row++) {
      const p = rows[row];
      const r = radial(p, a), x = Math.sin(a) * r, z = Math.cos(a) * r;
      positions.push(x, p.y, z);
      // Derivatives are evaluated across the global sweep, not inside each
      // shard. Completed sectors therefore have identical boundary normals.
      const before = rows[Math.max(0, row - 1)], after = rows[Math.min(rows.length - 1, row + 1)];
      const eps = .0001, rp = radial(p, a + eps), rm = radial(p, a - eps);
      const angular = new THREE.Vector3(
        Math.sin(a + eps) * rp - Math.sin(a - eps) * rm, 0,
        Math.cos(a + eps) * rp - Math.cos(a - eps) * rm);
      const dr = radial(after, a) - radial(before, a);
      const profile = new THREE.Vector3(Math.sin(a) * dr, after.y - before.y, Math.cos(a) * dr);
      const normal = angular.cross(profile).normalize();
      if (normal.lengthSq() < .1) normal.set(0, row < n / 2 ? -1 : 1, 0);
      normals.push(normal.x, normal.y, normal.z);
      if (radialUV || p.mat === 1 || p.mat === 3) uv.push(.5 + x / (2 * radius), .5 + z / (2 * radius));
      else uv.push(a / TAU, (p.y - minY) / (maxY - minY || 1));
    }
  }
  for (let i = 0; i < angularSteps; i++) {
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j, b = (i + 1) * n + j, c = b + 1, d = a + 1;
      const mat = rows[j].mat === 3 ? 0 : Math.min(2, rows[j].mat);
      materials[mat].push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  let offset = 0;
  for (let i = 0; i < materials.length; i++) {
    indices.push(...materials[i]); geo.addGroup(offset, materials[i].length, i); offset += materials[i].length;
  }
  geo.setIndex(indices);
  const cap = angle => {
    // Triangulate the actual thick wall polygon, including an open vessel's cavity.
    const polygon = rows.map(p => new THREE.Vector2(radial(p, angle), p.y));
    if (polygon[0].distanceTo(polygon.at(-1)) < 1e-6) polygon.pop();
    const faces = THREE.ShapeUtils.triangulateShape(polygon, []);
    const g = new THREE.BufferGeometry(), pos = [], tex = [], ind = [];
    for (const p of polygon) {
      pos.push(Math.sin(angle) * p.x, p.y, Math.cos(angle) * p.x);
      tex.push(p.x / (2 * radius), (p.y - minY) / (maxY - minY || 1));
    }
    for (const f of faces) ind.push(...f);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
    g.setIndex(ind); g.computeVertexNormals();
    const desired = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle)).multiplyScalar(angle === start ? -1 : 1);
    const normal = new THREE.Vector3().fromBufferAttribute(g.getAttribute('normal'), 0);
    if (normal.dot(desired) < 0) {
      for (let k = 0; k < ind.length; k += 3) [ind[k + 1], ind[k + 2]] = [ind[k + 2], ind[k + 1]];
      g.setIndex(ind); g.computeVertexNormals();
    }
    return g;
  };
  return {surface: geo, caps: [cap(start), cap(end)]};
}

export function boundaryCurve(rows, angle) {
  return rows.filter(p => p.r > .06).map(p => {
    const r = radial(p, angle);
    return new THREE.Vector3(Math.sin(angle) * r, p.y, Math.cos(angle) * r);
  });
}

export function tubeGeometry(points, radius = .018, segments = 48, sides = 8, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => p.isVector3 ? p : new THREE.Vector3(...p)), closed, 'centripetal');
  return new THREE.TubeGeometry(curve, segments, radius, sides, closed);
}

/** Tube-like carved jade body with a tapered elliptic section and real end caps. */
export function dragonSegment(start, end, section = 0) {
  const pos = [], uv = [], normals = [], idx = [], along = 28, around = 24;
  const at = t => {
    const a = THREE.MathUtils.lerp(start, end, t);
    return new THREE.Vector3(Math.cos(a) * 1.04, Math.sin(a) * 1.04, 0);
  };
  for (let i = 0; i <= along; i++) {
    const t = i / along, a = THREE.MathUtils.lerp(start, end, t), center = at(t);
    const full = (a - .67) / (5.76 - .67);
    const thick = .185 * (1 - .71 * Math.max(0, full) ** 3);
    for (let j = 0; j <= around; j++) {
      const b = j / around * TAU;
      pos.push(center.x + Math.cos(a) * Math.cos(b) * thick,
        center.y + Math.sin(a) * Math.cos(b) * thick,
        Math.sin(b) * thick * .78);
      uv.push((section + t) / 6, j / around);
      const normal = new THREE.Vector3(Math.cos(a)*Math.cos(b), Math.sin(a)*Math.cos(b), Math.sin(b)/.78).normalize();
      normals.push(...normal.toArray());
    }
  }
  for (let i = 0; i < along; i++) for (let j = 0; j < around; j++) {
    const a = i * (around + 1) + j, b = a + around + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const surfaceCount=idx.length,capRanges=[];
  for (const i of [0, along]) {
    const begin=idx.length;
    const center = at(i / along), ci = pos.length / 3, a = i ? end : start;
    const normal = new THREE.Vector3(-Math.sin(a),Math.cos(a),0).multiplyScalar(i ? 1 : -1);
    pos.push(...center.toArray()); uv.push(.5, .5); normals.push(...normal.toArray());
    const rim = pos.length / 3;
    for(let j=0;j<=around;j++){
      const index=(i*(around+1)+j)*3;
      pos.push(pos[index],pos[index+1],pos[index+2]);uv.push(j/around,.5);normals.push(...normal.toArray());
    }
    for (let j = 0; j < around; j++) {
      const vertex = rim+j;
      idx.push(ci, i ? vertex : vertex + 1, i ? vertex + 1 : vertex);
    }
    capRanges.push([begin,idx.length]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(idx.slice(0,surfaceCount));
  const caps=capRanges.map(([begin,end])=>{
    const g=geo.clone();g.setIndex(idx.slice(begin,end));return g;
  });
  return {surface:geo,caps};
}

export function extrudedShape(points, depth, bevel = .035, smooth = false) {
  const shape = new THREE.Shape();
  if(smooth){
    const first=points[0],last=points.at(-1);
    shape.moveTo((first[0]+last[0])/2,(first[1]+last[1])/2);
    for(let i=0;i<points.length;i++){
      const p=points[i],next=points[(i+1)%points.length];
      shape.quadraticCurveTo(p[0],p[1],(p[0]+next[0])/2,(p[1]+next[1])/2);
    }
  }else{
    shape.moveTo(...points[0]);
    for (const p of points.slice(1)) shape.lineTo(...p);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled: true, bevelSize: bevel,
    bevelThickness: bevel, bevelSegments: smooth ? 6 : 3, steps: 1, curveSegments: smooth ? 8 : 24});
  g.translate(0, 0, -depth / 2);
  return g;
}

export function sculptedHead(rings) {
  const pos=[],uv=[],idx=[],n=32;
  const curve=new THREE.CatmullRomCurve3(rings.map(r=>new THREE.Vector3(r[0],r[1],r[2])),false,'centripetal');
  const height=new THREE.SplineCurve(rings.map((r,i)=>new THREE.Vector2(i/(rings.length-1),r[3])));
  for(let i=0;i<=32;i++){
    const t=i/32,p=curve.getPoint(t),ry=Math.max(.005,height.getPoint(t).y);
    for(let j=0;j<=n;j++){
      const a=j/n*TAU;
      pos.push(Math.cos(a)*Math.max(.005,p.z),p.y+Math.sin(a)*ry,p.x);
      uv.push(j/n,t);
    }
  }
  for(let i=0;i<32;i++)for(let j=0;j<n;j++){
    const a=i*(n+1)+j,b=a+n+1;
    idx.push(a,b,a+1,a+1,b,b+1);
  }
  for(const row of [0,32]){
    const ci=pos.length/3,p=curve.getPoint(row/32);
    pos.push(0,p.y,p.x);uv.push(.5,.5);
    for(let j=0;j<n;j++)idx.push(ci,row?row*(n+1)+j:row*(n+1)+j+1,row?row*(n+1)+j+1:row*(n+1)+j);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();return g;
}
