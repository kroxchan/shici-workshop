import * as THREE from 'three';
import {mergeGeometries, mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {paintMaps} from './models/paint.mjs';
import {profileRows, sectorGeometry, boundaryCurve, tubeGeometry,
  dragonSegment, extrudedShape, sculptedHead} from './models/geometry.mjs';

const TAU = Math.PI * 2;
const DEFINITIONS = {
  C001: {name: '花卉青花盘', kind: 'ceramic', grades: [1, 2, 3], count: 6},
  C002: {name: '莲纹青花碗', kind: 'ceramic', grades: [1, 2, 3], count: 6},
  C003: {name: '缠莲梅瓶', kind: 'ceramic', grades: [1, 2, 3], count: 7},
  C004: {name: '青花天球瓶', kind: 'ceramic', grades: [2, 3, 4], count: 8},
  C005: {name: '莲纹盖罐', kind: 'ceramic', grades: [2, 3, 4], count: 8},
  C006: {name: '建窑茶碗', kind: 'ceramic', grades: [1, 2, 3], count: 6},
  C007: {name: '龙泉青釉三足炉', kind: 'ceramic', grades: [2, 3], count: 9},
  T001: {name: '舞蹈纹陶盆', kind: 'pottery', grades: [2, 3, 4], count: 7},
  T002: {name: '旋涡纹陶罐', kind: 'pottery', grades: [2, 3, 4], count: 8},
  J001: {name: '分节玉琮', kind: 'jade', grades: [2, 3, 4], count: 7},
  J002: {name: 'C形玉龙', kind: 'jade', grades: [3, 4, 5], count: 6},
  B001: {name: '博局纹铜镜', kind: 'bronze', grades: [2, 3, 4], count: 6},
  B002: {name: '兽面纹爵', kind: 'bronze', grades: [2, 3, 4], count: 8},
  B003: {name: '四羊方尊', kind: 'bronze', grades: [4, 5], count: 10},
};

// Cross sections start at the underside, travel up the outside and return down
// the cavity. Material 0 is exterior, 1 is interior, 2 is unglazed/cut material.
const PROFILES = {
  C006: [[0,-.54,2],[.38,-.54,2],[.41,-.6,2],[.52,-.6,2],[.56,-.5,2],
    [.68,-.35],[.89,-.05],[1.12,.34],[1.28,.66],[1.3,.72,1],[1.24,.75,1],
    [1.17,.62,1],[1.03,.31,1],[.8,-.02,1],[.59,-.31,1],[.3,-.38,1],[0,-.38,1],[0,-.54,2]],
  C007: [[0,-.48,2],[.64,-.48,2],[.8,-.42],[1.06,-.22],[1.29,.12],
    [1.32,.48],[1.15,.7],[1.13,.79],[1.25,.83],[1.27,.91,1],
    [1.06,.94,1],[1.04,.8,1],[1.07,.66,1],[1.2,.44,1],[1.17,.17,1],
    [.93,-.1,1],[.65,-.27,1],[.3,-.29,1],[0,-.29,1],[0,-.48,2]],
  C001: [[0,-.11,2],[.45,-.11,2],[.51,-.15,2],[.61,-.15,2],[.65,-.08,2],
    [.84,-.06],[1.12,.015],[1.34,.12],[1.49,.23],[1.53,.25],[1.53,.31,1],
    [1.44,.31,1],[1.29,.23,1],[1.12,.14,1],[.82,.09,1],[.4,.08,1],[0,.08,1],[0,-.11,2]],
  C002: [[0,-.62,2],[.43,-.62,2],[.47,-.68,2],[.59,-.68,2],[.63,-.57],
    [.72,-.48],[.89,-.29],[1.1,.01],[1.28,.35],[1.4,.65],[1.42,.7,1],
    [1.35,.73,1],[1.3,.63,1],[1.18,.34,1],[1.01,.02,1],[.82,-.26,1],
    [.58,-.46,1],[.3,-.48,1],[0,-.48,1],[0,-.62,2]],
  C003: [[0,-1.43,2],[.55,-1.43,2],[.59,-1.47,2],[.71,-1.47,2],
    [.74,-1.36],[.66,-1.02],[.68,-.66],[.77,-.16],[.93,.39],[1.01,.73],
    [.97,.95],[.85,1.12],[.59,1.24],[.3,1.31],[.27,1.48],[.32,1.51],
    [.32,1.57,1],[.24,1.57,1],[.21,1.36,1],[.56,1.16,1],[.82,.93,1],
    [.89,.7,1],[.82,.38,1],[.66,-.12,1],[.56,-.63,1],[.53,-1.23,1],
    [.3,-1.29,1],[0,-1.29,1],[0,-1.43,2]],
  C004: [[0,-1.42,2],[.47,-1.42,2],[.6,-1.41,2],[.89,-1.21],
    [1.13,-.86],[1.24,-.45],[1.21,-.05],[1.03,.31],[.73,.6],[.38,.76],
    [.29,.93],[.285,1.38],[.3,1.62],[.35,1.65],[.35,1.72,1],
    [.27,1.73,1],[.22,1.63,1],[.22,.96,1],[.33,.83,1],[.68,.66,1],
    [.95,.36,1],[1.1,-.07,1],[1.11,-.49,1],[1.01,-.82,1],
    [.77,-1.12,1],[.47,-1.28,1],[0,-1.28,1],[0,-1.42,2]],
  C005: [[0,-1.22,2],[.58,-1.22,2],[.83,-1.2],[.93,-1.01],
    [1.13,-.61],[1.24,-.09],[1.21,.35],[1.06,.65],[.84,.86],
    [.76,.98],[.76,1.14],[.69,1.14,1],[.68,1.02,1],[.78,.87,1],
    [.98,.64,1],[1.09,.34,1],[1.12,-.08,1],[1.02,-.56,1],[.83,-.94,1],
    [.55,-1.08,1],[0,-1.08,1],[0,-1.22,2]],
  T001: [[0,-.55,2],[.46,-.55,2],[.65,-.48],[.85,-.27],[1.13,.05],
    [1.38,.37],[1.49,.52],[1.51,.58,1],[1.41,.61,1],[1.27,.42,1],
    [1.03,.13,1],[.78,-.14,1],[.56,-.33,1],[.26,-.38,1],[0,-.38,1],[0,-.55,2]],
  T002: [[0,-1.32,2],[.53,-1.32,2],[.67,-1.28],[.89,-1.02],[1.16,-.55],
    [1.27,-.04],[1.21,.43],[1.01,.79],[.77,.99],[.68,1.17],
    [.69,1.29,1],[.6,1.3,1],[.57,1.18,1],[.66,1.04,1],[.9,.8,1],
    [1.08,.42,1],[1.14,-.03,1],[1.04,-.52,1],[.78,-1.0,1],
    [.5,-1.16,1],[0,-1.16,1],[0,-1.32,2]],
};

function makeMaterials(maps, kind, detail) {
  const ceramic = kind === 'ceramic', pottery = kind === 'pottery', jade = kind === 'jade';
  const settings = {
    roughness: ceramic ? .5 : pottery ? .94 : jade ? .62 : .76,
    metalness: kind === 'bronze' ? .56 : 0,
    clearcoat: ceramic ? .62 : jade ? .18 : 0,
    clearcoatRoughness: ceramic ? .38 : .5,
    envMapIntensity: ceramic ? .55 : .48,
    bumpMap: maps.grain, bumpScale: pottery ? .025 : ceramic ? .006 : .012,
  };
  const outer = new THREE.MeshPhysicalMaterial({...settings, map: maps.outer});
  const inner = new THREE.MeshPhysicalMaterial({...settings, map: maps.inner});
  const lid = new THREE.MeshPhysicalMaterial({...settings, map: maps.lid});
  const fracture = new THREE.MeshStandardMaterial({
    color: ceramic ? '#c4af8d' : pottery ? '#9c6645' : jade ? '#7a8c67' : '#526153',
    roughness: .98, bumpMap: maps.grain, bumpScale: .027,
  });
  const relief = new THREE.MeshPhysicalMaterial({
    ...settings, color: jade ? '#849771' : '#918c64',
    roughness: .68, metalness: jade ? 0 : .48,
  });
  const dark = new THREE.MeshStandardMaterial({color: jade ? '#304b3c' : '#354a40', roughness: .88, metalness: jade ? 0 : .4});
  const seam = new THREE.MeshStandardMaterial({
    color: pottery ? '#c08b64' : ceramic ? '#bba478' : jade ? '#adb592' : '#a09b75',
    transparent: true, opacity: 0, depthWrite: false, roughness: .94,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const soil = new THREE.MeshStandardMaterial({
    map: maps.dirt, transparent: true, opacity: 0, depthWrite: false, roughness: 1,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  const array = [outer, inner, fracture, lid, relief, dark, seam, soil];
  array.forEach((m, i) => {
    m.name = `${kind}_${['painted', 'interior', 'fracture', 'lid', 'relief', 'recess', 'repair', 'soil'][i]}`;
    m.userData.finish = {roughness: m.roughness, clearcoat: m.clearcoat ?? 0, metalness: m.metalness};
  });
  return {outer, inner, lid, fracture, relief, dark, seam, soil, array, detail};
}

function context(id, grade, def, options) {
  const detail = def.grades.indexOf(grade), maps = paintMaps(id, grade, detail, options, def.kind);
  const materials = makeMaterials(maps, def.kind, detail), root = new THREE.Group();
  root.name = `${id}_G${grade}_${def.name}`;
  root.userData = {catalogId: id, grade: `G${grade}`, material: def.kind,
    artwork: 'Original workshop interpretation; not a museum scan', version: '1.0'};
  const a = {root, pieces: [], materials: materials.array, textures: Object.values(maps), name: def.name,
    state: {spread: 0, dirt: 0, seam: 0, polish: 0}};
  const c = {id, grade, detail, def, a, m: materials, soilMeshes: [], seamMeshes: [], caps: []};
  c.piece = name => {
    const group = new THREE.Group(); group.name = name;
    root.add(group);
    const p = {group, home: new THREE.Vector3(), direction: new THREE.Vector3(), caps: []};
    group.userData.pieceIndex = a.pieces.length;
    a.pieces.push(p); return group;
  };
  c.mesh = (group, geometry, material = materials.outer, name = 'sculpture', dirty = true) => {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    if (dirty) {
      const soil = new THREE.Mesh(geometry, materials.soil);
      soil.name = `${name}_surface_soil`; soil.renderOrder = 2; soil.visible = false;
      mesh.add(soil); c.soilMeshes.push(soil);
    }
    return mesh;
  };
  c.stroke = (group, points, radius = .018, material = materials.relief, name = 'carved_line') =>
    c.mesh(group, tubeGeometry(points, radius, Math.max(16, points.length * 6)), material, name);
  c.ellipsoid = (group, center, scale, material = materials.outer, name = 'carving') => {
    const mesh = c.mesh(group, new THREE.SphereGeometry(1, 28, 20), material, name);
    mesh.position.set(...center); mesh.scale.set(...scale); return mesh;
  };
  c.sector = (rows, start, end, name, settings = {}, surfaceMats) => {
    const group = c.piece(name), g = sectorGeometry(rows, start, end, settings);
    c.mesh(group, g.surface, surfaceMats ?? [materials.outer, materials.inner, materials.fracture], 'thick_wall');
    for (const geometry of g.caps) {
      const cap = c.mesh(group, geometry, materials.fracture, 'solid_break_face', false);
      c.caps.push(cap); a.pieces.at(-1).caps.push(cap);
    }
    const curve = boundaryCurve(rows, start);
    if (curve.length > 2) {
      const seam = c.mesh(group, tubeGeometry(curve, def.kind === 'ceramic' ? .006 : .009,
        Math.min(160, curve.length * 2), 6), materials.seam, 'filled_repair_line', false);
      seam.visible = false; c.seamMeshes.push(seam);
    }
    return group;
  };
  return c;
}

function vessel(c) {
  const rows = profileRows(PROFILES[c.id]);
  const n = c.id === 'C005' ? 5 : c.id==='C007'?6:c.def.count;
  const groups = [];
  // Unequal but deterministic sectors are less mechanical than identical wedges.
  const weights = Array.from({length: n}, (_, i) => 1 + .15 * Math.sin(i * 2.37 + .3));
  const total = weights.reduce((a, b) => a + b, 0);
  let start = -.17;
  for (let i = 0; i < n; i++) {
    const end = start + weights[i] / total * TAU;
    const group = c.sector(rows, start, end, `wall_shard_${i + 1}`,
      {radius: 1.57});
    groups.push(group); start = end;
  }
  if (c.id === 'C005') {
    const lid = profileRows([[0,1.49,0],[.15,1.49,0],[.3,1.46,0],[.49,1.4,0],
      [.68,1.3,0],[.8,1.23,0],[.84,1.2,0],[.84,1.14,0],[.75,1.12,1],
      [.68,1.2,1],[.46,1.32,1],[.22,1.38,1],[0,1.38,1],[0,1.49,0]].reverse());
    const lidGroups = [];
    for (let i = 0; i < 3; i++) lidGroups.push(c.sector(lid, i * TAU / 3, (i + 1) * TAU / 3,
      `lid_shard_${i + 1}`, {radialUV: true, radius: .87}, [c.m.lid, c.m.inner, c.m.fracture]));
    c.ellipsoid(lidGroups[0], [0,1.57,0], [.135,.17,.135], c.m.outer, 'pearl_finial');
    const collar = c.mesh(lidGroups[0], new THREE.TorusGeometry(.105,.023,10,36), c.m.outer, 'finial_collar');
    collar.rotation.x = Math.PI/2; collar.position.y = 1.47;
  }
  if(c.id==='C007'){
    for(let i=0;i<3;i++){
      const angle=i*TAU/3+.32,x=Math.sin(angle)*.70,z=Math.cos(angle)*.70;
      const group=c.piece(`foot_shard_${i+1}`);
      const foot=c.mesh(group,new THREE.CylinderGeometry(.20,.14,.50,28),c.m.outer,'tapered_celadon_foot');
      foot.position.set(x,-.71,z);
      const cap=c.mesh(group,new THREE.CircleGeometry(.20,28),c.m.fracture,'solid_break_face',false);
      cap.rotation.x=-Math.PI/2;cap.position.set(x,-.459,z);c.caps.push(cap);c.a.pieces.at(-1).caps.push(cap);
      const line=c.mesh(group,new THREE.TorusGeometry(.2,.006,6,32),c.m.seam,'filled_repair_line',false);
      line.rotation.x=Math.PI/2;line.position.set(x,-.457,z);line.visible=false;c.seamMeshes.push(line);
    }
  }
  if (c.id === 'T002') {
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + .3, local = new THREE.Group();
      local.position.set(Math.sin(a) * .71, 1.17, Math.cos(a) * .71); local.rotation.y = a;
      groups[Math.floor(i * groups.length / 4)].add(local);
      c.stroke(local, [[0,-.055,0],[0,.085,.08],[0,.1,.16],[0,.025,.17]], .06, c.m.outer, 'small_hook_lug');
    }
    for (let i = 0; i < 2; i++) {
      const a = i * Math.PI + Math.PI / 2, ear = new THREE.Group();
      ear.position.set(Math.sin(a) * 1.08, .13, Math.cos(a) * 1.08); ear.rotation.y = a;
      groups[i ? 5 : 1].add(ear);
      c.stroke(ear, [[0,.28,0],[0,.26,.22],[0,0,.32],[0,-.25,.2],[0,-.28,0]],
        .078, c.m.outer, 'large_ring_ear');
      c.ellipsoid(ear, [0,.25,.01], [.11,.13,.12], c.m.outer, 'ear_attachment');
      c.ellipsoid(ear, [0,-.24,.01], [.11,.13,.12], c.m.outer, 'ear_attachment');
    }
  }
}

function attachAtAngle(groups, angle) {
  const a = (angle % TAU + TAU) % TAU;
  return groups[Math.min(groups.length - 1, Math.floor(a / TAU * groups.length))];
}

function cong(c) {
  const points = [[.44,-1.36,1,false],[.47,-1.4,1,false],[.69,-1.4,0,false],
    [.7,-1.25,0,false],[.87,-1.21,0,true]];
  for (let i = 0; i < 4; i++) {
    const y = -1.19 + i * .59;
    points.push([.89,y,0,true],[.89,y+.075,0,true],[.86,y+.105,0,true],
      [.88,y+.16,0,true],[.88,y+.46,0,true],[.845,y+.49,0,true],[.845,y+.56,0,true]);
  }
  points.push([.7,1.22,0,false],[.7,1.4,0,false],[.46,1.4,1,false],
    [.44,1.34,1,false],[.44,-1.36,1,false]);
  // Linear rows preserve intentional cut bands and avoid rounded-away segmentation.
  const rows = points.map(p => ({r:p[0],y:p[1],mat:p[2],square:p[3]}));
  const groups = [];
  for (let i = 0; i < 7; i++) groups.push(c.sector(rows, i * TAU / 7, (i + 1) * TAU / 7,
    `cong_quadrant_shard_${i + 1}`, {radius: 1.4}));
  for (let face = 0; face < 4; face++) {
    const angle = face * Math.PI / 2, panel = new THREE.Group();
    panel.rotation.y = angle; attachAtAngle(groups, angle).add(panel);
    for (let level = 0; level < 4; level++) {
      const y = -.99 + level * .59;
      for (const side of [-1,1]) {
        const x = side * .58;
        c.stroke(panel, [[x-.14,y+.17,.891],[x-.07,y+.2,.901],[x+.08,y+.2,.901],[x+.14,y+.16,.891]],
          .009, c.m.dark, 'mask_brow_incised');
        const eye = c.mesh(panel, new THREE.TorusGeometry(.055,.01,6,20), c.m.relief, 'mask_eye_ring');
        eye.position.set(x,y+.09,.899);
        c.ellipsoid(panel,[x,y+.09,.901],[.016,.014,.008],c.m.dark,'mask_pupil');
        c.stroke(panel, [[x-.11,y-.02,.896],[x+.1,y-.02,.896]], .009,c.m.dark,'mask_mouth');
        if (c.detail > 0) for (let k = 0; k < 4 + c.detail; k++) {
          c.stroke(panel, [[x-.15,y-.07-k*.02,.893],[x+.14,y-.07-k*.02,.893]],
            .0045,c.m.relief,'fine_carved_register');
        }
      }
      if (c.detail > 1) {
        c.stroke(panel, [[-.29,y+.21,.895],[-.2,y+.15,.895],[-.22,y+.02,.895],
          [.22,y+.02,.895],[.2,y+.15,.895],[.29,y+.21,.895]], .007,c.m.dark,'central_mask_detail');
      }
    }
  }
}

function dragon(c) {
  const begin = .67, finish = 5.76;
  const groups = [];
  for (let i = 0; i < 6; i++) {
    const group = c.piece(i === 0 ? 'dragon_head_and_mane' : `curved_jade_shard_${i}`);
    const segment=dragonSegment(begin + (finish-begin)*i/6, begin+(finish-begin)*(i+1)/6,i);
    c.mesh(group,segment.surface,c.m.outer,'solid_carved_body');
    for(const geometry of segment.caps){
      const cap=c.mesh(group,geometry,c.m.fracture,'solid_jade_break_face',false);
      c.caps.push(cap);c.a.pieces.at(-1).caps.push(cap);
    }
    groups.push(group);
    if (i > 0) {
      const a = begin+(finish-begin)*i/6, points = [];
      const thick = .185 * (1-.71*(i/6)**3);
      for (let j = 0; j <= 32; j++) {
        const b = j/32 * TAU;
        points.push([(1.04+Math.cos(b)*thick)*Math.cos(a),
          (1.04+Math.cos(b)*thick)*Math.sin(a), Math.sin(b)*thick*.78]);
      }
      const seam = c.stroke(group,points,.005,c.m.seam,'jade_repair_join');
      seam.visible = false; c.seamMeshes.push(seam);
    }
  }
  const head = new THREE.Group(); head.position.set(.81,.67,0); head.rotation.z = -.72;
  groups[0].add(head);
  // Long blunt snout, narrow eye ridge and swept mane distinguish Hongshan form.
  const skull = c.mesh(head, extrudedShape([[-.14,-.13],[-.2,.035],[-.16,.23],
    [-.02,.35],[.27,.36],[.4,.27],[.43,.1],[.3,.035],[.16,-.075]], .24, .07, true), c.m.outer,'sculpted_blunt_snout');
  skull.rotation.z = -.12;
  for (const side of [-1,1]) {
    const z = side * .19;
    c.stroke(head, [[-.09,.21,z],[.025,.25,z],[.16,.205,z]],.017,c.m.outer,'raised_eyebrow');
    const eye = c.mesh(head,new THREE.TorusGeometry(.045,.009,8,28),c.m.dark,'almond_eye');
    eye.scale.set(1.5,.62,1); eye.position.set(.055,.19,z);
    c.ellipsoid(head,[.06,.19,z],[.018,.014,.008],c.m.dark,'eye_pupil');
    c.ellipsoid(head,[.34,.17,side*.145],[.025,.017,.011],c.m.dark,'nostril');
    c.stroke(head, [[.18,.08,side*.155],[.31,.09,side*.158],[.41,.13,side*.13]],
      .009,c.m.dark,'snout_mouth_cut');
    if (c.detail > 0) {
      c.stroke(head, [[-.12,.1,z],[.02,.055,z],[.13,.09,z]],.006,c.m.dark,'cheek_cut');
      c.stroke(head, [[-.13,.29,z],[.015,.315,z],[.14,.295,z]],.005,c.m.relief,'brow_carving');
    }
  }
  const mane = c.mesh(head, extrudedShape([[-.18,.02],[-.34,.1],[-.53,.3],[-.65,.55],
    [-.54,.7],[-.33,.55],[-.16,.32],[-.06,.21]],.11,.035,true),c.m.outer,'swept_mane_no_horns');
  mane.position.z = -.01;
  for (let i = 0; i < 4 + c.detail * 3; i++) {
    const t = i / (5 + c.detail*3);
    c.stroke(head, [[-.2-t*.06,.13+t*.15,.085],[-.4-t*.07,.35+t*.13,.085],
      [-.54+t*.04,.56+t*.07,.065]],.006,c.m.dark,'mane_groove');
  }
  // Suspension perforation through the body, represented by a small recessed ring.
  const hole = c.mesh(groups[1],new THREE.TorusGeometry(.028,.009,8,24),c.m.dark,'suspension_recess');
  hole.position.set(.01,1.042,.149);
}

function mirror(c) {
  const rows = profileRows([[0,-.065,1],[.6,-.065,1],[1.39,-.065,1],[1.5,-.04,0],
    [1.51,.045,0],[1.43,.09,0],[1.39,.065,0],[.9,.055,0],[.39,.055,0],[0,.055,0],[0,-.065,1]],2);
  const groups = [];
  for(let i=0;i<6;i++) groups.push(c.sector(rows,i*TAU/6,(i+1)*TAU/6,
    `mirror_shard_${i+1}`,{radialUV:true,radius:1.55}));
  const center = groups[0];
  c.ellipsoid(center,[0,.12,0],[.25,.11,.25],c.m.relief,'central_knob_seat');
  const knob = c.mesh(center,new THREE.TorusGeometry(.125,.07,12,36),c.m.outer,'pierced_mirror_knob');
  knob.position.y = .21;
  for(let k=0;k<4;k++) {
    const a=k*Math.PI/2, panel=new THREE.Group(); panel.rotation.y=a;
    attachAtAngle(groups,a+.1).add(panel);
    c.stroke(panel,[[-.48,.079,.48],[.48,.079,.48]],.018,c.m.relief,'square_knob_frame');
    c.stroke(panel,[[0,.087,.64],[0,.087,.94],[.2,.087,.94]],.026,c.m.relief,'TLV_T_relief');
    c.stroke(panel,[[-.3,.087,1.03],[-.3,.087,1.2],[-.13,.087,1.2]],.019,c.m.relief,'TLV_L_relief');
    c.stroke(panel,[[.37,.087,.9],[.46,.087,1.01],[.55,.087,.9]],.018,c.m.relief,'TLV_V_relief');
    if(c.detail>0) {
      const beast=new THREE.Group(); beast.position.set(.69,.085,.65); panel.add(beast);
      c.ellipsoid(beast,[0,.02,0],[.13,.028,.07],c.m.relief,'auspicious_beast_body');
      c.ellipsoid(beast,[.13,.04,.03],[.06,.035,.045],c.m.relief,'auspicious_beast_head');
      c.stroke(beast,[[-.1,.025,0],[-.18,.04,-.06],[-.12,.04,-.13],[-.07,.04,-.06]],.013,c.m.relief,'beast_scroll_tail');
      for(const x of [-.07,.07]) c.stroke(beast,[[x,.015,.02],[x-.06,.015,.09],[x+.01,.015,.1]],.012,c.m.relief,'beast_leg');
      if(c.detail>1) for(let j=0;j<4;j++) c.stroke(beast,[[j*.04-.08,.045,-.035],[j*.04-.09,.045,.04]],.006,c.m.dark,'beast_incisions');
    }
  }
  for(const r of [1.37,1.45]) {
    for(let i=0;i<6;i++) {
      const points=[];
      for(let j=0;j<=20;j++) {const a=(i+j/20)*TAU/6;points.push([Math.sin(a)*r,.088,Math.cos(a)*r]);}
      c.stroke(groups[i],points,.017,c.m.relief,'raised_mirror_border');
    }
  }
}

function beastRelief(c, group, y, z, scale = 1) {
  const panel = new THREE.Group(); panel.position.set(0,y,z); panel.scale.setScalar(scale); group.add(panel);
  for(const sign of [-1,1]) {
    const pts = [[.035,.12,0],[.13,.21,0],[.27,.16,0],[.32,.025,0],[.19,-.06,0],[.07,-.03,0]]
      .map(p=>[p[0]*sign,p[1],p[2]]);
    c.stroke(panel,pts,.023,c.m.relief,'taotie_mask_ridge');
    c.ellipsoid(panel,[sign*.19,.075,.009],[.066,.046,.029],c.m.relief,'taotie_eye');
    c.ellipsoid(panel,[sign*.19,.075,.033],[.019,.024,.013],c.m.dark,'taotie_eye_recess');
    c.stroke(panel,[[sign*.08,-.085,0],[sign*.28,-.1,0],[sign*.3,-.19,0],[sign*.18,-.19,0]],
      .016,c.m.relief,'mask_lower_scroll');
    if(c.detail>0) c.stroke(panel,[[sign*.12,.22,0],[sign*.22,.34,0],[sign*.32,.28,0],
      [sign*.25,.235,0]],.014,c.m.relief,'mask_upper_scroll');
  }
  c.stroke(panel,[[0,.22,.01],[0,-.13,.01]],.027,c.m.relief,'mask_central_ridge');
}

function jue(c) {
  const rows = profileRows([[0,-.5,2],[.31,-.5,2],[.49,-.4,0],[.61,-.17,0],
    [.67,.22,0],[.72,.56,0],[.75,.66,0],[.69,.69,1],[.62,.55,1],[.58,.23,1],
    [.52,-.15,1],[.38,-.32,1],[0,-.34,1],[0,-.5,2]],3);
  const groups=[];
  for(let i=0;i<5;i++) {
    const g=c.sector(rows,i*TAU/5,(i+1)*TAU/5,`jue_body_shard_${i+1}`,{radius:.8});
    g.scale.z=.72; groups.push(g);
  }
  // Three solid blade-shaped feet, each a large sculptural repair component.
  for(let i=0;i<3;i++) {
    const foot=c.piece(`tripod_foot_${i+1}`),a=i*TAU/3+.3;
    const blade=c.mesh(foot,extrudedShape([[-.12,-.24],[.12,-.24],[.16,-.61],
      [.25,-1.24],[.12,-1.29],[-.08,-.82]],.15,.023),c.m.outer,'tapered_blade_foot');
    blade.position.set(Math.sin(a)*.42,0,Math.cos(a)*.42*.72); blade.rotation.y=a;
    c.stroke(foot,[[Math.sin(a)*.44,-.33,Math.cos(a)*.44*.72],
      [Math.sin(a)*.51,-.83,Math.cos(a)*.51*.72],[Math.sin(a)*.61,-1.2,Math.cos(a)*.61*.72]],
      .015,c.m.relief,'foot_ridge');
  }
  // U-shaped open pouring channel: both wall thickness and empty upper surface.
  const cross=[];
  for(let j=0;j<=18;j++){const b=j/18*Math.PI;cross.push([Math.cos(b)*.2,-Math.sin(b)*.14]);}
  for(let j=18;j>=0;j--){const b=j/18*Math.PI;cross.push([Math.cos(b)*.25,-Math.sin(b)*.19-.012]);}
  const spout=c.mesh(groups[0],extrudedShape(cross,1.15,.012),c.m.outer,'open_trough_spout');
  spout.rotation.y=Math.PI/2;spout.position.set(.93,.73,0);spout.rotation.z=.11;
  for(const side of [-1,1]) c.stroke(groups[0],[[.4,.72,side*.2],[.94,.79,side*.22],[1.5,.86,side*.2]],.025,c.m.relief,'spout_rolled_edge');
  const tail=c.mesh(groups[3],extrudedShape([[-.49,.59],[-1.01,.8],[-1.12,.78],[-.7,.45]],.19,.025),
    c.m.outer,'short_counter_tail');
  tail.position.z=0;
  for(const z of [-.22,.22]) {
    const pillar=c.mesh(groups[0],new THREE.CylinderGeometry(.039,.052,.43,16),c.m.outer,'upright_rim_pillar');
    pillar.position.set(.35,.91,z);
    const cap=c.mesh(groups[0],new THREE.CylinderGeometry(.11,.077,.065,24),c.m.relief,'pillar_cap');
    cap.position.set(.35,1.14,z);
    const rim=c.mesh(groups[0],new THREE.TorusGeometry(.08,.01,6,24),c.m.relief,'pillar_cap_ring');
    rim.rotation.x=Math.PI/2;rim.position.set(.35,1.18,z);
  }
  c.stroke(groups[1],[[.08,.48,.45],[.08,.5,.72],[.08,.18,.84],[.08,-.22,.69],[.08,-.27,.43]],
    .085,c.m.outer,'pierced_loop_handle');
  for(const side of [-1,1]){
    const panel=new THREE.Group();panel.rotation.y=side<0?Math.PI:0;groups[side>0?1:4].add(panel);
    beastRelief(c,panel,.08,.472,.87);
    for(let j=0;j<5+c.detail*2;j++){
      const x=(j-(4+c.detail*2)/2)*.11;
      c.stroke(panel,[[x-.04,.33,.458],[x,.57,.48],[x+.04,.33,.458]],.008,c.m.relief,'banana_leaf_register');
    }
  }
}

function ram(c, group, angle) {
  const head=new THREE.Group(); head.rotation.y=angle; head.position.set(Math.sin(angle)*.85,.18,Math.cos(angle)*.85);
  group.add(head);
  const chest=c.mesh(head,extrudedShape([[-.22,-.51],[-.23,-.05],[-.13,.2],[.13,.2],
    [.23,-.05],[.22,-.51],[.1,-.6],[-.1,-.6]],.25,.055,true),c.m.outer,'ram_forequarters');
  chest.position.z=.08;
  c.mesh(head,sculptedHead([[-.02,.34,.015,.015],[.03,.34,.17,.21],
    [.15,.34,.21,.23],[.31,.29,.18,.18],[.46,.2,.14,.12],
    [.57,.15,.105,.08],[.63,.14,.02,.02]]),c.m.outer,'ram_sculpted_skull');
  c.ellipsoid(head,[0,.16,.52],[.13,.11,.17],c.m.outer,'ram_long_muzzle');
  c.ellipsoid(head,[0,.14,.65],[.12,.06,.075],c.m.dark,'ram_nose');
  for(const sign of [-1,1]) {
    c.ellipsoid(head,[sign*.157,.36,.44],[.056,.039,.036],c.m.relief,'ram_eye_socket');
    c.ellipsoid(head,[sign*.17,.362,.463],[.02,.021,.014],c.m.dark,'ram_eye');
    const ear=c.mesh(head,extrudedShape([[0,0],[sign*.2,.075],[sign*.29,.04],[sign*.22,-.04],[0,-.04]],.07,.018,true),c.m.outer,'ram_leaf_ear');
    ear.position.set(sign*.15,.4,.22);
    c.stroke(head,[[sign*.07,.2,.64],[sign*.12,.16,.58],[sign*.105,.09,.46]],.009,c.m.dark,'ram_muzzle_cut');
    c.stroke(head,[[sign*.13,-.1,.22],[sign*.14,-.3,.24],[sign*.13,-.58,.24]],.025,c.m.relief,'ram_foreleg');
    c.ellipsoid(head,[sign*.13,-.56,.25],[.06,.06,.055],c.m.dark,'ram_hoof');
    const points=[];
    for(let j=0;j<=56;j++){
      const t=j/56,a=.1+t*Math.PI*1.8,r=.26*(1-.6*t);
      points.push([sign*(.17+Math.sin(a)*r),.47+Math.cos(a)*r,.17+Math.sin(a)*r*.24]);
    }
    c.stroke(head,points,.057,c.m.outer,'ram_curled_horn');
    // Ribbing is actual geometry, visibly richer on G5.
    for(let j=2;j<23+c.detail*12;j++){
      const t=j/(25+c.detail*12),a=.1+t*Math.PI*1.8,r=.26*(1-.6*t);
      const x=sign*(.17+Math.sin(a)*r),y=.47+Math.cos(a)*r,z=.17+Math.sin(a)*r*.24;
      c.stroke(head,[[x-.025,y-.012,z+.043],[x,y+.012,z+.056],[x+.025,y+.014,z+.042]],
        .007,c.m.relief,'horn_rib');
    }
  }
  c.stroke(head,[[-.05,.31,.48],[0,.25,.55],[.04,.19,.61]],.013,c.m.relief,'ram_nose_bridge');
  if(c.detail>0) {
    for(let j=0;j<5;j++)c.stroke(head,[[-.12,-.12-j*.06,.25],[0,-.15-j*.06,.28],[.12,-.12-j*.06,.25]],
      .009,c.m.relief,'ram_chest_scale_relief');
  }
}

function fangzun(c) {
  const points=[[0,-1.27,2,false],[.49,-1.27,2,true],[.62,-1.23,0,true],
    [.64,-1.12,0,true],[.54,-.86,0,true],[.56,-.73,0,true],[.77,-.55,0,true],
    [.82,-.17,0,true],[.84,.23,0,true],[.79,.44,0,true],[.58,.58,0,true],
    [.56,.85,0,true],[.75,1.14,0,true],[1.02,1.38,0,true],[1.1,1.43,0,true],
    [1.1,1.49,1,true],[1.02,1.49,1,true],[.71,1.2,1,true],[.5,.87,1,true],
    [.51,.59,1,true],[.7,.35,1,true],[.72,-.16,1,true],[.65,-.45,1,true],
    [.41,-.64,1,true],[0,-.64,1,false],[0,-1.27,2,false]];
  // Exact square-sided loft, with eased edge corners, and an open square mouth.
  const rows=points.map(p=>({r:p[0],y:p[1],mat:p[2],square:p[3]})),groups=[];
  for(let i=0;i<6;i++)groups.push(c.sector(rows,i*TAU/6,(i+1)*TAU/6,`square_vessel_shard_${i+1}`,{radius:1.55}));
  for(let i=0;i<4;i++){
    const group=c.piece(`ram_corner_component_${i+1}`);ram(c,group,Math.PI/4+i*Math.PI/2);
  }
  for(let face=0;face<4;face++){
    const a=face*Math.PI/2,panel=new THREE.Group();panel.rotation.y=a;attachAtAngle(groups,a+.1).add(panel);
    beastRelief(c,panel,-.22,.825,1.45);
    // Flanges and stepped raised cloud-thunder registers.
    c.stroke(panel,[[0,-1.12,.635],[0,-.81,.565],[0,-.57,.79],[0,.25,.856],[0,.47,.8],
      [0,.6,.59],[0,.88,.58],[0,1.18,.8],[0,1.44,1.1]],.026,c.m.relief,'vertical_cast_flange');
    for(const sign of [-1,1]){
      for(let j=0;j<4+c.detail*2;j++){
        const x=sign*(.13+j*.095);
        c.stroke(panel,[[x,.99,.64],[x-sign*.035,1.29,.94],[x+sign*.05,1.37,1.04]],
          .013,c.m.relief,'neck_blade_relief');
      }
      for(let j=0;j<3+c.detail;j++){
        const x=sign*(.14+j*.15),y=-.62;
        c.stroke(panel,[[x,y,.72],[x+sign*.095,y,.72],[x+sign*.095,y+.12,.75],
          [x+sign*.025,y+.12,.75],[x+sign*.025,y+.045,.725]],.011,c.m.relief,'raised_leiwen');
      }
      if(c.detail>0){
        c.stroke(panel,[[sign*.18,.53,.7],[sign*.29,.62,.64],[sign*.43,.54,.73],
          [sign*.52,.43,.83],[sign*.41,.39,.85],[sign*.32,.44,.84]],.026,c.m.relief,'coiled_shoulder_dragon');
        c.ellipsoid(panel,[sign*.22,.56,.7],[.045,.03,.03],c.m.relief,'shoulder_dragon_head');
      }
    }
    c.stroke(panel,[[-.97,1.49,1.1],[0,1.49,1.1],[.97,1.49,1.1]],.018,c.m.relief,'square_lip_rim');
  }
}

function batchSculpture(c) {
  // Bake ornament transforms per repair piece, retaining the real solid mesh.
  // This keeps hundreds of engraved strokes from becoming hundreds of draws.
  c.a.root.updateMatrixWorld(true);
  const capSet=new Set(c.caps),removedGeometry=new Set();
  for(const piece of c.a.pieces){
    const inverse=piece.group.matrixWorld.clone().invert(),buckets=new Map();
    piece.group.traverse(mesh=>{
      if(!mesh.isMesh || Array.isArray(mesh.material) || capSet.has(mesh)
        || mesh.material===c.m.soil || mesh.material===c.m.seam)return;
      if(!buckets.has(mesh.material))buckets.set(mesh.material,[]);
      buckets.get(mesh.material).push(mesh);
    });
    for(const [material,meshes] of buckets){
      if(meshes.length<2)continue;
      const temporary=meshes.map(mesh=>{
        const geometry=mesh.geometry.clone().applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
        if(geometry.index){const flat=geometry.toNonIndexed();geometry.dispose();return flat;}
        return geometry;
      });
      const merged=mergeGeometries(temporary,false);
      temporary.forEach(g=>g.dispose());
      if(!merged)continue;
      const indexed=mergeVertices(merged,1e-5);merged.dispose();
      const names=meshes.map(m=>m.name);
      for(const mesh of meshes){removedGeometry.add(mesh.geometry);mesh.removeFromParent();}
      const batch=c.mesh(piece.group,indexed,material,'sculpture_batch');
      batch.userData.components=names;
    }
  }
  removedGeometry.forEach(g=>g.dispose());
  c.soilMeshes=[];
  c.a.root.traverse(o=>{if(o.isMesh && o.material===c.m.soil)c.soilMeshes.push(o);});
}

function finish(c) {
  const {a}=c;
  batchSculpture(c);
  a.root.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(a.root),center=bounds.getCenter(new THREE.Vector3());
  const size=bounds.getSize(new THREE.Vector3()),scale=3/Math.max(size.x,size.y,size.z);
  for(const p of a.pieces){
    const pivot=new THREE.Box3().setFromObject(p.group).getCenter(new THREE.Vector3());
    const localPivot=p.group.worldToLocal(pivot.clone());
    // Nested sculpture keeps its own local transform; only direct children move.
    for(const child of p.group.children) child.position.sub(localPivot);
    p.group.position.copy(pivot).sub(center).multiplyScalar(scale);
    p.group.scale.multiplyScalar(scale);
    p.home.copy(p.group.position);
    p.direction.copy(p.home);
    if(p.direction.length()<.1)p.direction.set(.4,.2,.6);
    p.direction.normalize();
    p.group.userData.home=p.home.toArray();
  }
  a.root.userData.pieceCount=a.pieces.length;
  a.root.userData.fragmentation=c.id==='C005'?'5 body sectors + 3 lid sectors'
    :c.id==='B003'?'6 capped body sectors + 4 ram corner sculptures'
      :c.id==='B002'?'5 capped body sectors + 3 solid blade feet'
        :c.id==='J002'?'6 capped curved sections; head and mane attached to first'
          :'Capped angular sectors; details retained on their associated wall shard';
  a.root.userData.revealRegions=[{uv:[.5,.48],radius:.1},{uv:[.24,.64],radius:.07}];
  Object.defineProperty(a,'_model',{value:c});
  setArtifactState(a,{spread:0,dirt:0,seam:0,polish:1});
  a.root.updateMatrixWorld(true);
  return a;
}

/**
 * Builds a browser/worker-friendly, exportable sculptural asset.
 * grade accepts "G1"..."G5" or numeric 1...5; unsupported combinations throw.
 * options: textureSize (128..2048), seed, motifImage (ready CanvasImageSource),
 * motifOpacity, dirtMask (ready RGBA CanvasImageSource).
 * Caller owns lighting/camera and drives continuous state values per frame.
 */
export function createArtifact(id, grade, options = {}) {
  const def=DEFINITIONS[id],g=typeof grade==='string'?Number(grade.replace(/^G/i,'')):Number(grade);
  if(!def)throw new RangeError(`Unknown artifact catalog ID: ${id}`);
  if(!def.grades.includes(g))throw new RangeError(`${id} does not support G${g}; use ${def.grades.map(n=>`G${n}`).join(', ')}`);
  const c=context(id,g,def,options);
  if(PROFILES[id])vessel(c);
  else if(id==='J001')cong(c);
  else if(id==='J002')dragon(c);
  else if(id==='B001')mirror(c);
  else if(id==='B002')jue(c);
  else fangzun(c);
  return finish(c);
}

/**
 * Partial updates preserve unspecified fields. Values clamp to [0,1].
 * Pure interpolation: identical values yield identical transforms with no
 * random jumps or cumulative drift. seam=1 exposes filled repair lines.
 * dirt=0 removes soil; polish=1 restores each material's own finished response.
 */
export function setArtifactState(artifact, next = {}) {
  const c=artifact?._model;
  if(!c || c.disposed)return;
  const state=artifact.state;
  for(const key of ['spread','dirt','seam','polish']){
    if(next[key]!==undefined){
      const n=Number(next[key]);
      if(Number.isFinite(n))state[key]=THREE.MathUtils.clamp(n,0,1);
    }
  }
  const spread=state.spread;
  for(const p of artifact.pieces){
    p.group.position.copy(p.home).addScaledVector(p.direction,spread*.86);
    // Rotations never alter the home orientation and do not accumulate.
    p.group.rotation.set(p.direction.z*spread*.095,p.direction.y*spread*.08,-p.direction.x*spread*.095);
    for(const cap of p.caps)cap.visible=spread>0;
  }
  c.m.soil.opacity=state.dirt;
  c.soilMeshes.forEach(mesh=>{mesh.visible=state.dirt>0;});
  c.m.seam.opacity=state.seam*.86;
  c.seamMeshes.forEach(mesh=>{mesh.visible=state.seam>0;});
  for(const material of [c.m.outer,c.m.inner,c.m.lid,c.m.relief]){
    const finish=material.userData.finish;
    material.roughness=THREE.MathUtils.lerp(Math.min(1,finish.roughness+.21),finish.roughness-.1,state.polish);
    if(c.def.kind==='pottery')material.roughness=Math.max(.86,material.roughness);
    material.clearcoat=finish.clearcoat*(.3+.7*state.polish);
    material.envMapIntensity=.32+.3*state.polish;
  }
  artifact.root.updateMatrixWorld(true);
}

/** Releases only this artifact's owned resources; safe to call more than once. */
export function disposeArtifact(artifact) {
  const c=artifact?._model;
  if(!c || c.disposed)return;
  c.disposed=true;
  const geometries=new Set();
  artifact.root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);});
  geometries.forEach(g=>g.dispose());
  new Set(artifact.materials).forEach(m=>m.dispose());
  new Set(artifact.textures).forEach(t=>t.dispose());
  artifact.root.removeFromParent();
}
