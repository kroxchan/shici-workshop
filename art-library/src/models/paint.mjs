import * as THREE from 'three';

export function randomSeed(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ h >>> 15, 1 | h);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function canvas(size) {
  const image = typeof document !== 'undefined'
    ? document.createElement('canvas') : new OffscreenCanvas(size, size);
  image.width = image.height = size;
  const ctx = image.getContext('2d');
  if (!ctx) throw new Error('Artifact painting requires a Canvas2D context');
  ctx.scale(size / 1024, size / 1024);
  return {image, ctx};
}

function texture(image, name, color = true) {
  const t = new THREE.CanvasTexture(image);
  t.name = name;
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

function line(c, points, width = 3) {
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(...points[0]);
  for (const p of points.slice(1)) c.lineTo(...p);
  c.stroke();
}

function leaf(c, x, y, size, angle, detail) {
  c.save(); c.translate(x, y); c.rotate(angle); c.scale(size, size);
  c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(-14, -21, -19, -52, 0, -74);
  c.bezierCurveTo(27, -48, 22, -21, 0, 0);
  c.globalAlpha = .8; c.fill(); c.globalAlpha = 1;
  c.lineWidth = 2.2; c.stroke();
  c.save(); c.strokeStyle = '#eee7ce';
  line(c, [[0, -5], [3, -59]], 1.5);
  if (detail > 1) {
    for (let j = 0; j < 4; j++) {
      const y0 = -18 - j * 10;
      line(c, [[2, y0], [13, y0 - 8]], .9);
      line(c, [[2, y0], [-9, y0 - 9]], .9);
    }
  }
  c.restore(); c.restore();
}

function flower(c, x, y, scale, detail, lotus = false) {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  const count = lotus ? 7 : 8 + detail * 2;
  for (let j = 0; j < count; j++) {
    c.save(); c.rotate(j * Math.PI * 2 / count);
    c.beginPath(); c.moveTo(0, -7);
    c.bezierCurveTo(-26, -25, -31, -57, 0, lotus ? -77 : -64);
    c.bezierCurveTo(29, -55, 28, -27, 0, -7);
    c.globalAlpha = .48 + (j % 3) * .13; c.fill();
    c.globalAlpha = .95; c.lineWidth = 3.6; c.stroke();
    if (detail > 0) {
      line(c, [[-7, -25], [-9, -40], [0, -57]], 1.3);
      line(c, [[8, -24], [11, -39], [2, -57]], 1.1);
    }
    c.restore();
  }
  c.beginPath(); c.arc(0, 0, 13, 0, Math.PI * 2); c.fill();
  c.save(); c.fillStyle = '#e7d2a2';
  for (let j = 0; j < 7; j++) {
    const a = j * Math.PI * 2 / 7;
    c.beginPath(); c.arc(Math.cos(a) * 7, Math.sin(a) * 7, 1.8, 0, Math.PI * 2); c.fill();
  }
  c.restore(); c.restore();
}

function pomegranate(c, x, y, scale, detail) {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  c.beginPath(); c.moveTo(-9, -31);
  c.bezierCurveTo(-65, -15, -54, 52, 0, 59);
  c.bezierCurveTo(51, 49, 61, -13, 8, -31); c.closePath();
    c.globalAlpha = .5; c.fill(); c.globalAlpha = 1; c.lineWidth = 3; c.stroke();
  line(c, [[-9, -31], [-17, -44], [-3, -38], [1, -49], [7, -37], [17, -44], [8, -31]], 3);
  if (detail > 0) {
    c.beginPath(); c.ellipse(4, 17, 22, 30, .2, 0, Math.PI * 2); c.stroke();
    for (let k = 0; k < 20; k++) {
      c.beginPath(); c.ellipse(-8 + k % 4 * 8, -4 + Math.floor(k / 4) * 9, 2, 3, .3, 0, Math.PI * 2); c.fill();
    }
  }
  c.restore(); leaf(c, x - 26 * scale, y, .55 * scale, -.85, detail);
}

function band(c, y, n, detail, kind = 'wave') {
  line(c, [[0, y - 21], [1024, y - 21]], 4);
  line(c, [[0, y + 22], [1024, y + 22]], 2);
  for (let k = -1; k <= n; k++) {
    const x = k * 1024 / n;
    c.beginPath();
    if (kind === 'petal') {
      c.moveTo(x - 18, y + 17);
      c.quadraticCurveTo(x - 24, y - 7, x, y - 20);
      c.quadraticCurveTo(x + 24, y - 7, x + 18, y + 17);
      c.closePath();
      c.globalAlpha = .12; c.fill(); c.globalAlpha = 1; c.lineWidth = 2; c.stroke();
      if (detail > 1) line(c, [[x, y + 11], [x, y - 13]], 1.5);
    } else {
      c.moveTo(x - 24, y + 15);
      c.bezierCurveTo(x - 2, y + 17, x + 28, y - 26, x + 9, y - 14);
      c.bezierCurveTo(x - 8, y - 3, x + 6, y + 10, x + 26, y - 5);
      c.lineWidth = 2.5; c.stroke();
      if (detail > 1) {
        for (let j = 0; j < 3; j++) line(c, [[x - 18, y + 6 - j * 5], [x - 6, y - j * 5]], 1);
      }
    }
  }
}

function botanicals(c, detail, id, lid) {
  c.strokeStyle = '#234a70'; c.fillStyle = '#234a70'; c.lineCap = 'round'; c.lineJoin = 'round';
  const rows = detail > 1 ? [350, 651] : [510];
  const n = 5 + detail * 2 + (id === 'C003' ? 1 : 0);
  for (const y of rows) {
    for (let k = -1; k <= n; k++) {
      const x = (k + .5) * 1024 / n, w = 1024 / n;
      c.lineWidth = 4.5;
      c.beginPath(); c.moveTo(x - w / 2, y + 35);
      c.bezierCurveTo(x - w / 4, y - 105, x + w / 4, y + 113, x + w / 2, y + 35); c.stroke();
      if (lid) pomegranate(c, x, y - 25, .6, detail);
      else flower(c, x, y - 25, Math.min(.77, w / 160), detail, id !== 'C001');
      leaf(c, x + w * .22, y + 30, .6, .6, detail);
      leaf(c, x - w * .23, y + 26, .5, -1.2, detail);
      if (detail > 0) {
        c.beginPath(); c.moveTo(x + 15, y + 46);
        c.bezierCurveTo(x + 70, y + 100, x + 38, y - 10, x + 62, y - 9); c.stroke();
      }
    }
  }
  band(c, 100, 24 + detail * 4, detail, id === 'C001' ? 'wave' : 'petal');
  band(c, 890, 24, detail, 'petal');
  if (detail > 0) { band(c, 205, 32, detail); band(c, 795, 32, detail); }
  if (id === 'C004') {
    // Shoulder decoration is original, not a fabricated imperial inscription.
    band(c, 262, 18, detail, 'petal');
  }
}

function dishPainting(c, detail, id, lid) {
  c.save(); c.translate(512, 512);
  c.strokeStyle = '#234a70'; c.fillStyle = '#234a70'; c.lineCap = 'round'; c.lineJoin = 'round';
  const circle = (r, w) => { c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.lineWidth = w; c.stroke(); };
  circle(480, 5); circle(461, 2); circle(362, 3); circle(348, 2);
  for (let j = 0; j < 36 + detail * 8; j++) {
    c.save(); c.rotate(j * Math.PI * 2 / (36 + detail * 8)); c.translate(0, -415);
    c.beginPath(); c.moveTo(-16, 18);
    c.bezierCurveTo(13, 11, 26, -25, 6, -20);
    c.bezierCurveTo(-14, -11, -5, 7, 16, -3); c.lineWidth = 2.5; c.stroke();
    if (detail > 0) line(c, [[-17, 8], [-10, -1], [-7, -10]], 1.2);
    c.restore();
  }
  if (id === 'T001') { c.restore(); return; }
  const n = 3 + detail;
  for (let k = 0; k < n; k++) {
    const a = k * Math.PI * 2 / n + .35, x = Math.cos(a) * 190, y = Math.sin(a) * 190;
    c.beginPath(); c.moveTo(-45, 30);
    c.bezierCurveTo(x - 120, y + 95, x + 55, y + 85, x, y); c.lineWidth = 4; c.stroke();
    if (lid) pomegranate(c, x, y, .82, detail);
    else flower(c, x, y, .8, detail, id !== 'C001');
    leaf(c, x * .65, y * .65, .8, a - .5, detail);
    if (detail > 1) leaf(c, x * .8 - 40, y * .8 + 50, .55, a + 1, detail);
  }
  flower(c, -10, 15, .85, detail, id !== 'C001');
  c.restore();
}

function dancing(c, detail) {
  c.save(); c.translate(512, 512);
  c.strokeStyle = '#493226'; c.fillStyle = '#493226';
  for (const r of [468, 451, 335, 320, 181 + detail * 12]) {
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.lineWidth = r === 451 ? 9 : 4; c.stroke();
  }
  // Exactly three groups of five; hand connections bridge sector boundaries.
  for (let g = 0; g < 3; g++) {
    for (let j = 0; j < 5; j++) {
      c.save(); c.rotate(g * Math.PI * 2 / 3 + (j - 2) * .25);
      c.translate(0, -382);
      c.beginPath(); c.arc(0, -19, 7, 0, Math.PI * 2); c.fill();
      line(c, [[0, -9], [0, 29]], 7);
      line(c, [[-42, 6], [-21, 13], [0, 1], [21, 13], [42, 6]], 5);
      line(c, [[0, 27], [-13, 53]], 5); line(c, [[0, 27], [14, 53]], 5);
      line(c, [[5, -21], [16, -32]], 3);
      if (detail > 0) line(c, [[-5, 29], [-17, 34], [-24, 45]], 2.5);
      c.restore();
    }
    if (detail > 1) {
      c.save(); c.rotate(g * Math.PI * 2 / 3 + .9);
      line(c, [[0, -360], [0, -407]], 4); c.restore();
    }
  }
  if (detail > 0) {
    for (let j = 0; j < 30; j++) {
      c.save(); c.rotate(j * Math.PI / 15);
      line(c, [[-7, -215], [0, -243], [7, -215]], 2.5); c.restore();
    }
  }
  c.restore();
}

function pottery(c, detail) {
  c.fillStyle = '#493226'; c.strokeStyle = '#493226'; c.lineCap = 'round';
  const n = 4 + detail;
  for (let j = -1; j <= n; j++) {
    const x = (j + .5) * 1024 / n, y = 452 + (j % 2) * 30;
    for (let k = 0; k < 2 + detail; k++) {
      c.beginPath();
      for (let s = 0; s <= 130; s++) {
        const a = s / 130 * Math.PI * (3.2 + detail * .4), r = 9 + a * (9 + k * 1.9);
        const px = x + Math.cos(a + k * .12) * r, py = y + Math.sin(a + k * .12) * r;
        if (s === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.lineWidth = k === 0 ? 12 : 3; c.stroke();
    }
  }
  for (const y of [125, 160, 731, 850, 885]) line(c, [[0, y], [1024, y]], y === 731 ? 8 : 4);
  for (let j = 0; j < 3 + detail; j++) {
    c.beginPath();
    for (let x = 0; x <= 1024; x += 4) {
      const y = 778 + j * 13 + Math.sin(x / 34) * 11;
      if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.lineWidth = 3; c.stroke();
  }
  if (detail > 0) band(c, 220, 28, detail, 'petal');
}

function beast(c, x, y, scale, detail) {
  c.save(); c.translate(x, y); c.scale(scale, scale);
  c.lineJoin = 'round';
  for (const sign of [-1, 1]) {
    c.save(); c.scale(sign, 1);
    line(c, [[4, 20], [10, -36], [33, -61], [72, -51], [84, -12], [63, 18], [25, 16]], 6);
    line(c, [[12, -23], [33, -42], [63, -29], [69, -11], [49, -3], [30, -12], [33, -29], [52, -28]], 4);
    c.beginPath(); c.ellipse(44, -19, 11, 8, 0, 0, Math.PI * 2); c.lineWidth = 3; c.stroke();
    c.beginPath(); c.arc(43, -19, 3, 0, Math.PI * 2); c.fill();
    line(c, [[20, 29], [66, 28], [76, 46], [42, 54], [41, 43], [58, 42]], 4);
    if (detail > 0) {
      line(c, [[66, -55], [89, -83], [51, -84], [54, -69]], 4);
      line(c, [[19, 65], [77, 62], [90, 37], [103, 43]], 3);
    }
    c.restore();
  }
  line(c, [[0, -42], [0, 37], [-10, 45], [10, 45]], 5); c.restore();
}

function leiwen(c, step, alpha) {
  c.save(); c.globalAlpha = alpha; c.lineWidth = 1.6;
  for (let y = 0; y < 1024; y += step) {
    for (let x = 0; x < 1024; x += step) {
      const s = step / 7;
      line(c, [[x, y + s], [x + 5*s, y + s], [x + 5*s, y + 5*s],
        [x + s, y + 5*s], [x + s, y + 2*s], [x + 4*s, y + 2*s],
        [x + 4*s, y + 4*s], [x + 2*s, y + 4*s]], 1.6);
    }
  }
  c.restore();
}

function bronze(c, detail, mirror) {
  c.strokeStyle = '#b9a777'; c.fillStyle = '#b9a777';
  leiwen(c, detail > 1 ? 40 : 64, .15 + detail * .08);
  if (mirror) {
    c.save(); c.translate(512, 512);
    for (const r of [474, 445, 414, 135]) {
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.lineWidth = r === 445 ? 12 : 4; c.stroke();
    }
    c.lineWidth = 8; c.strokeRect(-166, -166, 332, 332);
    for (let j = 0; j < 4; j++) {
      c.save(); c.rotate(j * Math.PI / 2);
      line(c, [[-48, -218], [48, -218]], 10);
      line(c, [[0, -218], [0, -306], [55, -306]], 8);
      line(c, [[-109, -303], [-109, -345], [-67, -345]], 7);
      if (detail > 0) beast(c, 180, -235, .65, detail);
      c.restore();
    }
    c.restore();
  } else {
    const n = 4;
    for (let j = 0; j < n; j++) beast(c, (j + .5) * 1024 / n, 530, 1.2, detail);
    for (const y of [192, 241, 733, 781]) line(c, [[0, y], [1024, y]], 5);
    for (let j = 0; j < 16; j++) {
      const x = (j + .5) * 64;
      line(c, [[x - 25, 180], [x, 43], [x + 25, 180]], 3);
      if (detail > 0) line(c, [[x, 65], [x, 162]], 2);
    }
  }
}

function jade(c, rng, detail) {
  // Layered translucent mineral ribbons, not a neon/glass material.
  for (let j = 0; j < 90 + detail * 40; j++) {
    const x = rng() * 1300 - 140, y = rng() * 1100;
    c.beginPath(); c.moveTo(x, y);
    c.bezierCurveTo(x - 180, y + 130, x + 180, y + 320, x - 70, y + 660);
    c.strokeStyle = j % 3 ? 'rgba(207,215,162,.035)' : 'rgba(20,61,48,.06)';
    c.lineWidth = 3 + rng() * (detail > 1 ? 90 : 35); c.stroke();
  }
  if (detail > 0) {
    c.strokeStyle = 'rgba(225,220,168,.22)';
    for (let j = 0; j < 20; j++) {
      const x = rng() * 1024, y = rng() * 1024;
      line(c, [[x, y], [x + 22, y + 18], [x + 9, y + 38], [x + 36, y + 71]], 1);
    }
  }
}

/** Motif images are ready CanvasImageSources, never URLs or billboard planes. */
export function paintMaps(id, grade, detail, options, materialKind) {
  const size = Math.max(128, Math.min(2048, options.textureSize ?? 1024));
  const rng = randomSeed(`${id}:${options.seed ?? 'workshop'}`);
  const base = id==='C006'?'#30291f':id==='C007'?'#799e86':materialKind === 'ceramic' ? '#f5eddb'
    : materialKind === 'pottery' ? '#bb7950'
      : materialKind === 'jade' ? (id === 'J002' ? '#45644e' : '#97a57b') : '#53695b';
  const images = [];
  for (const side of ['outer', 'inner', 'lid']) {
    const {image, ctx: c} = canvas(size);
    c.fillStyle = base; c.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 11000; j++) {
      const x = rng() * 1024, y = rng() * 1024, r = .4 + rng() * 2;
      c.fillStyle = j % 2 ? 'rgba(87,64,35,.035)' : 'rgba(255,249,224,.075)';
      c.beginPath(); c.ellipse(x, y, r * 2, r, rng() * Math.PI, 0, Math.PI * 2); c.fill();
    }
    if(id==='C006'){
      // Iron-rich dark glaze with fine, irregular rabbit-fur crystallisation.
      for(let j=0;j<620+detail*210;j++){
        const x=rng()*1024,y=rng()*1024;
        c.strokeStyle=`rgba(187,140,70,${.12+rng()*.35})`;c.lineWidth=.6+rng()*1.7;
        c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+2,y+8,x-3,y+23,x+rng()*8-4,y+20+rng()*50);c.stroke();
      }
      const rim=c.createLinearGradient(0,0,0,160);rim.addColorStop(0,'#765334');rim.addColorStop(1,'#76533400');c.fillStyle=rim;c.fillRect(0,0,1024,160);
    }else if(id==='C007'){
      for(let j=0;j<110;j++){
        const x=rng()*1024,y=rng()*1024;
        c.strokeStyle='rgba(45,83,66,.09)';c.lineWidth=.7;c.beginPath();c.moveTo(x,y);
        c.lineTo(x+14,y+7);c.lineTo(x+24,y-8);c.stroke();
      }
      c.strokeStyle='rgba(201,218,185,.22)';
      for(const y of [85,125,810,860]){c.lineWidth=3;c.beginPath();c.moveTo(0,y);c.lineTo(1024,y);c.stroke();}
    }else if (materialKind === 'ceramic') {
      if (side === 'inner' && ['C001', 'C002'].includes(id)) dishPainting(c, detail, id, false);
      else if (side === 'lid') dishPainting(c, detail, id, true);
      else if (side === 'outer') botanicals(c, detail, id, false);
    } else if (materialKind === 'pottery') {
      if (id === 'T001' && side === 'inner') dancing(c, detail);
      if (id === 'T001' && side === 'outer') {
        c.strokeStyle = '#493226'; c.fillStyle = '#493226';
        for (const y of [80, 114, 890]) line(c, [[0, y], [1024, y]], 4);
        if (detail > 0) band(c, 790, 26 + detail * 6, detail, 'petal');
        if (detail > 1) band(c, 202, 32, detail);
      }
      if (id === 'T002' && side === 'outer') pottery(c, detail);
    } else if (materialKind === 'jade') jade(c, rng, detail);
    else if (side === 'outer') bronze(c, detail, id === 'B001');
    if (options.motifImage && side === 'outer') {
      c.save(); c.globalAlpha = options.motifOpacity ?? 1;
      c.drawImage(options.motifImage, 0, 0, 1024, 1024); c.restore();
    }
    images.push(texture(image, `${id}_G${grade}_${side}`));
  }
  const {image: dirtImage, ctx: d} = canvas(size);
  for (let j = 0; j < 105; j++) {
    const x = rng() * 1024, y = rng() * 1024, r = 18 + rng() * 135;
    const g = d.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(93,67,40,.84)');
    g.addColorStop(.52, 'rgba(120,91,54,.62)');
    g.addColorStop(1, 'rgba(147,115,71,0)');
    d.fillStyle = g; d.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // Stable reveal islands on every variant.
  d.globalCompositeOperation = 'destination-out';
  for (const [x, y, r] of [[512, 490, 100], [245, 655, 70], [795, 310, 56]]) {
    const g = d.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g; d.fillRect(x - r, y - r, 2*r, 2*r);
  }
  d.globalCompositeOperation = 'source-over';
  if (options.dirtMask) { d.clearRect(0, 0, 1024, 1024); d.drawImage(options.dirtMask, 0, 0, 1024, 1024); }
  const {image: grainImage, ctx: g} = canvas(size);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 20000; j++) {
    const value = 110 + Math.floor(rng() * 35);
    g.fillStyle = `rgb(${value},${value},${value})`;
    g.fillRect(rng() * 1024, rng() * 1024, 1 + rng() * 3, 1 + rng() * 3);
  }
  return {outer: images[0], inner: images[1], lid: images[2],
    dirt: texture(dirtImage, `${id}_soil`), grain: texture(grainImage, `${id}_grain`, false)};
}
