import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createArtifact, setArtifactState, disposeArtifact } from './models.mjs';

const $ = (id) => document.getElementById(id);
const gradeNames = ['', '普品', '佳品', '珍品', '名品', '传世品'];
const categoryNames = { CERAMIC: '青花瓷器', PAINTED_POTTERY: '彩陶', JADE: '玉器', BRONZE: '青铜器' };
const shapeNames = {
  PLATE: '盘', BOWL: '碗', MEIPING: '梅瓶', VASE: '瓶', SPHERE_VASE: '天球瓶',
  TIANQIUPING: '天球瓶', JAR: '罐', LIDDED_JAR: '盖罐', BASIN: '盆',
  CONG: '琮', DRAGON: '龙形器', MIRROR: '镜', JUE: '爵', ZUN: '尊',
};
const presets = {
  dirty: { spread: 1, dirt: 1, seam: 1, polish: 0 },
  clean: { spread: 1, dirt: 0, seam: 1, polish: 0.25 },
  repaired: { spread: 0, dirt: 0, seam: 0, polish: 1 },
};
const stateLabels = { dirty: '拾得碎片', clean: '洗净待合', repaired: '修复完成', custom: '细细收整' };
const fallbackRows = [
  ['C001', '花卉青花盘', 'CERAMIC', 'PLATE', [1, 2, 3], 6, '青花缠枝花卉纹盘', '明，永乐', '中国国家博物馆', '花枝绕过盘心与器壁，沿口的海水纹又围成一圈。拼接时，断开的花枝能指向下一片。'],
  ['C002', '莲纹青花碗', 'CERAMIC', 'BOWL', [1, 2, 3], 6, '道光款青花缠枝莲纹碗', '清，道光', '故宫博物院', '莲纹沿弧形碗壁展开。把口沿接成一圈，零散的碎片才真正成为一只碗。'],
  ['C003', '缠莲梅瓶', 'CERAMIC', 'MEIPING', [1, 2, 3], 7, '青花缠枝莲纹梅瓶', '清，康熙', '故宫博物院', '细小的瓶口与展开的肩腹，构成梅瓶的轮廓。先修好瓶腹，再接上上部，花纹便能绕器身延续。'],
  ['C004', '青花天球瓶', 'CERAMIC', 'TIANQIUPING', [2, 3, 4], 8, '宣德款青花缠枝莲纹天球瓶', '明，宣德款', '故宫博物院', '长颈连接球形腹，是这类瓶的鲜明轮廓。参考器的款识写在肩部，转动才能看清。'],
  ['C005', '莲纹盖罐', 'CERAMIC', 'LIDDED_JAR', [2, 3, 4], 8, '青花缠枝莲纹盖罐', '明，宣德', '故宫博物院', '盖和罐身各有自己的纹样。两部分分别修好，盖子回到口沿上，器物才算完整。'],
  ['T001', '舞蹈纹陶盆', 'PAINTED_POTTERY', 'BASIN', [2, 3, 4], 7, '舞蹈纹彩陶盆', '新石器时代，马家窑文化', '中国国家博物馆', '参考陶盆内壁画着三组牵手的人物，每组五人。它们为何起舞仍有不同解释，连起来的手臂却是清楚的拼接线索。'],
  ['T002', '旋涡纹陶罐', 'PAINTED_POTTERY', 'JAR', [2, 3, 4], 8, '涡纹四系彩陶罐', '新石器时代，马家窑文化', '中国国家博物馆', '旋涡纹绕着鼓腹展开，下方还有水波和弦纹。口沿的小系和腹部环耳，是不同的结构。'],
  ['J001', '分节玉琮', 'JADE', 'CONG', [2, 3, 4], 7, '玉琮', '新石器时代，良渚文化', '中国国家博物馆', '外方内圆、中央贯通、器身分节，是玉琮的结构线索。拼合时，外侧棱线和内孔都要接续。'],
  ['J002', 'C形玉龙', 'JADE', 'DRAGON', [3, 4, 5], 6, '碧玉C形龙', '新石器时代，红山文化', '中国国家博物馆', '卷曲的身体留下一个开口，头部的吻、眼和鬣鬃让它区别于普通玉环。修复时，让曲线连续比填满空白更重要。'],
  ['B001', '博局纹铜镜', 'BRONZE', 'MIRROR', [2, 3, 4], 6, '“中国大宁”瑞兽博局纹鎏金铜镜', '西汉', '中国国家博物馆', '镜背的圆钮、方框和博局纹，把装饰分成不同区域。镜面和镜背有不同用途，也需要分别查看。'],
  ['B002', '兽面纹爵', 'BRONZE', 'JUE', [2, 3, 4], 8, '兽面纹爵', '商', '旅顺博物馆', '前方的流、后方的尾、上方的柱和下方三足，构成爵的轮廓。修复后扶正，才能看清这些部件的关系。'],
  ['B003', '四羊方尊', 'BRONZE', 'ZUN', [4, 5], 10, '四羊青铜方尊', '商后期', '中国国家博物馆', '四只卷角羊与方形器体融为一体。修复主体以后，动物局部归位，器形与装饰才一起完整。'],
];
const fallback = {
  items: fallbackRows.map(([id, name, category, shape, grades, pieces, reference, period, museum, knowledge]) => ({ id, name, category, shape, grades, pieces, reference, period, museum, knowledge, url: '' })),
  categories: Object.entries(categoryNames).map(([id, name]) => ({ id, name })),
  rewards: ['盘碗瓶主题页', '青花图鉴封面', '青花纪念桌牌', '彩陶图鉴封面', '旋涡纹纪念桌牌', '玉器图鉴封面', '玉色纪念桌牌', '青铜图鉴封面', '青铜纪念桌牌', '传世品纪念陈列底座'].map((name, index) => ({ id: `R${String(index + 1).padStart(3, '0')}`, name, file: `assets/rewards/R${String(index + 1).padStart(3, '0')}.svg` })),
};

let catalog = fallback;
let catalogSource = 'fallback';
let artifact = null;
let selectedItem = null;
let selectedGrade = 2;
let category = 'ALL';
let state = { ...presets.repaired };
let renderer, scene, camera, controls, pedestal, mat, keyLight, mount, turntable;
let frame = 0, lastTime = 0, loadSequence = 0, toastTimer;
let rotate = false, flipTarget = 0, replay = null, disposed = false, contextLost = false;
let piecePoses = [];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const stage = $('stage');
const localURL = (path) => {
  const key = path.replace(/^\.\//, '');
  return window.__INLINE_ASSETS?.[key] || new URL(key, document.baseURI).href;
};

function notify(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3200);
}

function assetImage(paths, alt, container) {
  const image = document.createElement('img');
  image.alt = alt;
  image.loading = 'lazy';
  image.decoding = 'async';
  const candidates = [...new Set(paths)].filter(Boolean);
  let index = 0;
  image.onerror = () => {
    if (++index < candidates.length) image.src = localURL(candidates[index]);
    else {
      const note = document.createElement('span');
      note.className = 'asset-pending';
      note.textContent = '图像待入册';
      image.replaceWith(note);
    }
  };
  image.src = localURL(candidates[0]);
  container.append(image);
}

function categoryLabel(id) {
  const entry = catalog.categories?.find((item) => (typeof item === 'string' ? item : item.id ?? item.key ?? item.category) === id);
  return (typeof entry === 'object' && (entry.name || entry.label)) || categoryNames[id] || id;
}

function renderCategories() {
  $('categories').replaceChildren();
  for (const id of ['ALL', ...new Set(catalog.items.map((item) => item.category))]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = id === 'ALL' ? '全部' : categoryLabel(id);
    button.setAttribute('aria-pressed', String(category === id));
    button.addEventListener('click', () => {
      category = id;
      renderCategories();
      renderCatalog();
    });
    $('categories').append(button);
  }
}

function renderCatalog() {
  $('artifact-list').replaceChildren();
  const items = catalog.items.filter((item) => category === 'ALL' || item.category === category);
  $('catalog-count').textContent = `${items.length} 件器物`;
  for (const item of items) {
    const grade = selectedItem?.id === item.id ? selectedGrade : item.grades.includes(2) ? 2 : item.grades[0];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'artifact-card';
    button.dataset.id = item.id;
    button.setAttribute('aria-pressed', String(selectedItem?.id === item.id));
    button.setAttribute('aria-label', `赏看${item.name}`);
    const thumbnail = document.createElement('span');
    thumbnail.className = 'thumb';
    assetImage([`assets/thumbnails/${item.id}_G${grade}.png`], `${item.name} ${gradeNames[grade]}`, thumbnail);
    const copy = document.createElement('span');
    copy.className = 'card-copy';
    const name = document.createElement('strong');
    name.textContent = item.name;
    const detail = document.createElement('small');
    detail.textContent = `${categoryLabel(item.category)} · ${item.grades.map((g) => `G${g}`).join(' / ')}`;
    copy.append(name, detail);
    const id = document.createElement('span');
    id.className = 'card-id';
    id.textContent = item.id;
    button.append(thumbnail, copy, id);
    button.addEventListener('click', () => {
      safelyLoad(item.id, grade);
      if (matchMedia('(max-width: 760px)').matches && !reducedMotion.matches) {
        $('artifact-name').scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    });
    $('artifact-list').append(button);
  }
}

function renderRewards() {
  $('reward-list').replaceChildren();
  for (const reward of catalog.rewards ?? []) {
    const card = document.createElement('figure');
    card.className = 'reward-card';
    assetImage([`assets/rewards/${reward.id}.png`, reward.file, `assets/rewards/${reward.id}.svg`], reward.name, card);
    const caption = document.createElement('figcaption');
    caption.textContent = reward.name;
    const id = document.createElement('small');
    id.textContent = reward.id;
    card.append(caption, id);
    $('reward-list').append(card);
  }
}

function renderDetail() {
  if (!selectedItem) return;
  $('artifact-name').textContent = selectedItem.name;
  $('artifact-category').textContent = `${categoryLabel(selectedItem.category)} · ${shapeNames[selectedItem.shape] || selectedItem.shape}`;
  $('grade-seal').replaceChildren(document.createTextNode(gradeNames[selectedGrade]));
  const grade = document.createElement('span');
  grade.textContent = `G${selectedGrade}`;
  $('grade-seal').append(grade);
  $('piece-count').textContent = `${artifact?.pieces.length ?? selectedItem.pieces} 片成器`;
  $('grades').replaceChildren();
  for (const g of selectedItem.grades) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `G${g} ${gradeNames[g]}`;
    button.setAttribute('aria-pressed', String(g === selectedGrade));
    button.addEventListener('click', () => safelyLoad(selectedItem.id, g));
    $('grades').append(button);
  }
  $('knowledge-name').textContent = selectedItem.name;
  $('knowledge-text').textContent = selectedItem.knowledge || '';
  $('reference-title').textContent = selectedItem.reference || selectedItem.name;
  $('reference-period').textContent = selectedItem.period || '';
  $('reference-museum').textContent = selectedItem.museum || '';
  $('concept-image').replaceChildren();
  if (selectedItem.portrait) assetImage([selectedItem.portrait], `${selectedItem.name}原创手绘概念图，非模型截图`, $('concept-image'));
  document.querySelector('.concept').hidden = !selectedItem.portrait;
  const source = $('reference-link');
  try {
    const url = new URL(selectedItem.url);
    if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Invalid museum URL');
    source.href = url.href;
    source.hidden = false;
  } catch { source.removeAttribute('href'); source.hidden = true; }
  renderCatalog();
  syncStateUI();
}

function syncStateUI() {
  let preset = 'custom';
  for (const [name, values] of Object.entries(presets)) {
    if (Object.keys(values).every((key) => Math.abs(state[key] - values[key]) < 0.01)) preset = name;
  }
  document.querySelectorAll('[data-state]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.state === preset));
  });
  $('pose-label').textContent = replay ? '碎片归位中' : stateLabels[preset];
  for (const key of Object.keys(state)) {
    $(key).value = String(state[key]);
    const labels = {
      spread: state.spread === 0 ? '完整' : `${Math.round(state.spread * 100)}% 展开`,
      dirt: state.dirt === 0 ? '洗净' : `${Math.round(state.dirt * 100)}% 浮尘`,
      seam: state.seam === 0 ? '平整' : `${Math.round(state.seam * 100)}% 接缝`,
      polish: state.polish === 1 ? '温润' : `${Math.round(state.polish * 100)}% 收整`,
    };
    $(`${key}-value`).textContent = labels[key];
  }
}

function requestRender() {
  if (!frame && renderer && !document.hidden && !disposed && !contextLost) frame = requestAnimationFrame(render);
}

function initRenderer() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.domElement.setAttribute('aria-label', '当前器物的三维预览');
  stage.prepend(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(35, 1, 0.01, 200);
  camera.position.set(4, 3, 5);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI * 0.83;
  controls.addEventListener('change', requestRender);
  controls.addEventListener('start', () => {
    rotate = false;
    $('rotate').setAttribute('aria-pressed', 'false');
  });
  scene.add(new THREE.HemisphereLight(0xfff9e4, 0x879476, 1));
  keyLight = new THREE.DirectionalLight(0xffe9c5, 2);
  keyLight.position.set(-4, 7, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.bias = -0.0003;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 4;
  scene.add(keyLight, keyLight.target);
  const fill = new THREE.DirectionalLight(0xe5eedc, 0.5);
  fill.position.set(5, 3, -3);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xfff1cd, 0.5);
  rim.position.set(-2, 3, -4);
  scene.add(rim);
  turntable = new THREE.Group();
  turntable.name = 'workshop_turntable';
  mount = new THREE.Group();
  turntable.add(mount);
  scene.add(turntable);
  pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 0.14, 96), new THREE.MeshStandardMaterial({ color: 0xcbb483, roughness: 0.94 }));
  pedestal.receiveShadow = true;
  scene.add(pedestal);
  mat = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.016, 96), new THREE.MeshStandardMaterial({ color: 0xadb797, roughness: 1 }));
  mat.receiveShadow = true;
  scene.add(mat);
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    observer.disconnect();
    disposed = true;
    cancelAnimationFrame(frame);
    controls.dispose();
    if (artifact) disposeArtifact(artifact);
    for (const mesh of [pedestal, mat]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    renderer.dispose();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
    } else requestRender();
  });
  renderer.domElement.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    contextLost = true;
    cancelAnimationFrame(frame);
    frame = 0;
    $('stage-message').textContent = '工作台暂歇，请稍候再赏。';
    $('stage-message').hidden = false;
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    $('stage-message').hidden = true;
    requestRender();
  });
  stage.addEventListener('keydown', (event) => {
    if (!artifact) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(event.key)) event.preventDefault();
    if (event.key === 'ArrowLeft') turntable.rotation.y -= Math.PI / 12;
    if (event.key === 'ArrowRight') turntable.rotation.y += Math.PI / 12;
    if (event.key === 'ArrowUp') flipTarget -= Math.PI / 12;
    if (event.key === 'ArrowDown') flipTarget += Math.PI / 12;
    if (event.key === 'Home') resetView();
    requestRender();
  });
  resize();
}

function resize() {
  if (!renderer) return;
  const width = Math.max(1, stage.clientWidth), height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  if (artifact) fitCamera();
  requestRender();
}

function fitCamera(box = new THREE.Box3().setFromObject(turntable), direction = null) {
  if (box.isEmpty()) return;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const view = direction || camera.position.clone().sub(controls.target).normalize();
  if (view.lengthSq() < 0.5) view.set(0.7, 0.6, 1).normalize();
  camera.position.copy(center).add(view);
  camera.lookAt(center);
  const inverse = camera.quaternion.clone().invert();
  const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanX = tanY * camera.aspect;
  let distance = 0;
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const point = new THREE.Vector3(x, y, z).sub(center).applyQuaternion(inverse);
    distance = Math.max(distance, point.z + Math.abs(point.x) / tanX, point.z + Math.abs(point.y) / tanY);
  }
  distance = Math.max(distance * 1.22, size.length() * 0.7, 0.1);
  camera.position.copy(center).addScaledVector(view, distance);
  camera.near = Math.max(distance / 1000, 0.001);
  camera.far = Math.max(100, distance * 100);
  camera.updateProjectionMatrix();
  controls.target.copy(center);
  controls.minDistance = size.length() * 0.4;
  controls.maxDistance = distance * 3;
  controls.update();
}

function resetView() {
  if (!artifact) return;
  rotate = false;
  flipTarget = 0;
  turntable.rotation.set(0, 0, 0);
  $('rotate').setAttribute('aria-pressed', 'false');
  $('flip').setAttribute('aria-pressed', 'false');
  fitCamera(undefined, new THREE.Vector3(0.65, 0.67, 1).normalize());
  requestRender();
}

function configureStage() {
  const box = new THREE.Box3().setFromObject(artifact.root);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  mount.position.set(-center.x, -center.y, -center.z);
  const radius = Math.max(size.x, size.z, size.y * 0.5) * 0.72;
  const floor = -size.y / 2 - radius * 0.02;
  pedestal.scale.set(radius, radius, radius);
  pedestal.position.y = floor - radius * 0.08;
  mat.scale.set(radius * 0.91, radius, radius * 0.91);
  mat.position.y = floor - radius * 0.004;
  const extent = Math.max(size.length(), 1) * 2;
  keyLight.position.set(-extent, extent * 1.6, extent);
  keyLight.shadow.camera.left = -extent;
  keyLight.shadow.camera.right = extent;
  keyLight.shadow.camera.top = extent;
  keyLight.shadow.camera.bottom = -extent;
  keyLight.shadow.camera.near = 0.01;
  keyLight.shadow.camera.far = extent * 8;
  keyLight.shadow.camera.updateProjectionMatrix();
}

function measurePiecePoses() {
  setArtifactState(artifact, { ...presets.repaired });
  const assembled = artifact.pieces.map(({ group, home }, index) => ({
    group, home: home?.clone() || group.position.clone(),
    quaternion: group.quaternion.clone(),
    isLid: /lid|cover|盖/i.test(group.name) || group.userData?.isLid === true || (selectedItem.id === 'C005' && index >= 5),
    index,
  }));
  setArtifactState(artifact, { ...presets.clean });
  for (const pose of assembled) {
    pose.away = pose.group.position.clone();
    pose.awayQuaternion = pose.group.quaternion.clone();
  }
  setArtifactState(artifact, state);
  return assembled.sort((a, b) => Number(a.isLid) - Number(b.isLid) || a.index - b.index);
}

async function loadArtifact(id, grade) {
  const item = catalog.items.find((entry) => entry.id === id);
  if (!item) throw new RangeError(`Unknown artifact: ${id}`);
  const nextGrade = grade == null ? (item.grades.includes(2) ? 2 : item.grades[0]) : Number(String(grade).replace(/^G/i, ''));
  if (!Number.isInteger(nextGrade) || !item.grades.includes(nextGrade)) throw new RangeError(`${id} does not support G${grade}`);
  const sequence = ++loadSequence;
  $('stage-message').textContent = '正在把器物请上工作台…';
  $('stage-message').hidden = false;
  const next = await createArtifact(id, `G${nextGrade}`);
  if (sequence !== loadSequence) { disposeArtifact(next); return current(); }
  if (!next?.root?.isGroup || !Array.isArray(next.pieces) || !next.pieces.length) throw new TypeError('Model contract requires root: THREE.Group and nonempty pieces.');
  stopReplay();
  if (artifact) { mount.remove(artifact.root); disposeArtifact(artifact); }
  artifact = next;
  selectedItem = item;
  selectedGrade = nextGrade;
  artifact.root.traverse((node) => {
    if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
  });
  mount.position.set(0, 0, 0);
  turntable.rotation.set(0, 0, 0);
  mount.add(artifact.root);
  setArtifactState(artifact, presets.repaired);
  configureStage();
  piecePoses = measurePiecePoses();
  resetView();
  $('stage-message').hidden = true;
  renderDetail();
  requestRender();
  return current();
}

function safelyLoad(id, grade) {
  loadArtifact(id, grade).catch((error) => {
    console.error(error);
    $('stage-message').textContent = '这件器物尚未入台，请换一件赏看。';
    $('stage-message').hidden = false;
    notify('器物未能入台，请稍后再试。');
  });
}

function stopReplay() {
  replay = null;
  $('replay').textContent = '▷ 重温拼合';
  $('replay').setAttribute('aria-pressed', 'false');
  if (artifact) $('piece-count').textContent = `${artifact.pieces.length} 片成器`;
}

function setState(values = {}) {
  const next = { ...state };
  for (const key of Object.keys(presets.repaired)) {
    if (values[key] === undefined) continue;
    if (!Number.isFinite(Number(values[key]))) throw new TypeError(`${key} must be finite`);
    next[key] = THREE.MathUtils.clamp(Number(values[key]), 0, 1);
  }
  stopReplay();
  const spreadChanged = next.spread !== state.spread;
  state = next;
  if (artifact) {
    setArtifactState(artifact, state);
    if (spreadChanged) fitCamera();
  }
  syncStateUI();
  requestRender();
  return current();
}

const ease = (t) => t * t * (3 - 2 * t);
function startReplay() {
  if (!artifact) return;
  if (replay) { setState(presets.repaired); return; }
  rotate = false;
  $('rotate').setAttribute('aria-pressed', 'false');
  resetView();
  state = { ...presets.clean };
  setArtifactState(artifact, state);
  replay = { elapsed: 0, step: reducedMotion.matches ? 0.13 : 0.48, hold: reducedMotion.matches ? 0 : 0.5 };
  const bounds = new THREE.Box3().setFromObject(turntable);
  const size = bounds.getSize(new THREE.Vector3());
  bounds.expandByScalar(size.length() * 0.09);
  fitCamera(bounds);
  $('replay').textContent = '□ 完成拼合';
  $('replay').setAttribute('aria-pressed', 'true');
  syncStateUI();
  requestRender();
}

function animatePieces(delta) {
  replay.elapsed += delta;
  const count = piecePoses.length;
  const progress = Math.max(0, replay.elapsed - replay.hold);
  const duration = count * replay.step;
  for (let i = 0; i < count; i++) {
    const pose = piecePoses[i];
    const t = ease(THREE.MathUtils.clamp((progress - i * replay.step) / replay.step, 0, 1));
    pose.group.position.lerpVectors(pose.away, pose.home, t);
    pose.group.quaternion.slerpQuaternions(pose.awayQuaternion, pose.quaternion, t);
    if (t > 0 && t < 1 && !reducedMotion.matches) pose.group.position.y += Math.sin(Math.PI * t) * pose.away.distanceTo(pose.home) * (pose.isLid ? 0.5 : 0.18);
  }
  if (progress >= duration) {
    const t = ease(THREE.MathUtils.clamp((progress - duration) / 0.8, 0, 1));
    state = { spread: 0, dirt: 0, seam: 1 - t, polish: 0.25 + t * 0.75 };
    setArtifactState(artifact, state);
    if (t === 1) {
      stopReplay();
      syncStateUI();
      fitCamera();
      notify('片片归位，旧物又有了光。');
    }
  } else {
    $('piece-count').textContent = `${Math.min(count, Math.floor(progress / replay.step))} / ${count} 片归位`;
  }
}

function render(time) {
  frame = 0;
  if (disposed || document.hidden || contextLost) return;
  const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.06) : 1 / 60;
  lastTime = time;
  if (rotate) turntable.rotation.y += delta * 0.34;
  const flipping = Math.abs(turntable.rotation.x - flipTarget) > 0.001;
  if (flipping) {
    if (reducedMotion.matches) turntable.rotation.x = flipTarget;
    else turntable.rotation.x = THREE.MathUtils.damp(turntable.rotation.x, flipTarget, 5, delta);
  }
  if (replay) animatePieces(delta);
  const moving = controls.update();
  renderer.render(scene, camera);
  if (rotate || replay || flipping || moving) requestRender();
  else lastTime = 0;
}

function current() {
  return {
    id: selectedItem?.id ?? null, name: selectedItem?.name ?? null, grade: selectedGrade,
    state: { ...state }, pieces: artifact?.pieces.length ?? 0,
    replaying: Boolean(replay), rotating: rotate, catalogSource,
  };
}

function capture() {
  if (!artifact || !renderer) throw new Error('Load an artifact before capture');
  controls.update();
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
}

function exportClips(root) {
  const tracks = [];
  const step = 0.48;
  root.traverse((node) => {
    // Unique stable names make animation bindings survive GLTF export.
    node.name = `${node.name || 'asset'}_${node.uuid.replaceAll('-', '_')}`;
  });
  for (let index = 0; index < piecePoses.length; index++) {
    const pose = piecePoses[index];
    const path = [];
    let node = pose.group;
    while (node !== artifact.root) {
      if (!node.parent) throw new Error('Piece is outside artifact root');
      path.unshift(node.parent.children.indexOf(node));
      node = node.parent;
    }
    const clone = path.reduce((parent, childIndex) => parent.children[childIndex], root);
    const start = 0.5 + index * step, end = start + step;
    const lift = pose.away.clone().lerp(pose.home, 0.5);
    lift.y += pose.away.distanceTo(pose.home) * (pose.isLid ? 0.5 : 0.18);
    tracks.push(new THREE.VectorKeyframeTrack(`${clone.name}.position`, [0, start, start + step / 2, end], [...pose.away.toArray(), ...pose.away.toArray(), ...lift.toArray(), ...pose.home.toArray()]));
    tracks.push(new THREE.QuaternionKeyframeTrack(`${clone.name}.quaternion`, [0, start, end], [...pose.awayQuaternion.toArray(), ...pose.awayQuaternion.toArray(), ...pose.quaternion.toArray()]));
  }
  const clip = new THREE.AnimationClip('逐片拼合', 0.5 + piecePoses.length * step, tracks);
  root.animations = [clip];
  return [clip];
}

function cloneForExport(source) {
  const root = source.clone(true);
  root.traverse((node) => {
    if (node.name.includes('solid_break_face')) node.visible = true;
  });
  return root;
}

async function exportGLB(options = {}) {
  if (!artifact) throw new Error('Load an artifact before export');
  const root = artifact.root.clone(true);
  root.userData = { ...root.userData, catalogId: selectedItem.id, grade: selectedGrade, repairState: { ...state } };
  if (options.animations !== false) root.traverse(node => {
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    if (materials.some(material => material?.name?.endsWith('_repair'))) node.visible = false;
  });
  const animations = options.animations === false ? [] : exportClips(root);
  const exporter = new GLTFExporter();
  // Binary GLTF embeds canvas/data textures; no remote model or image URL is used.
  const buffer = await exporter.parseAsync(root, { binary: true, onlyVisible: true, animations, maxTextureSize: 2048 });
  if (!(buffer instanceof ArrayBuffer)) throw new TypeError('GLB exporter did not produce an ArrayBuffer');
  return buffer;
}

async function exportEachPieces() {
  if (!artifact) throw new Error('Load an artifact before exporting pieces');
  const snapshot = artifact;
  const exporter = new GLTFExporter();
  const results = [];
  for (let index = 0; index < snapshot.pieces.length; index++) {
    const { group, home } = snapshot.pieces[index];
    const root = cloneForExport(group);
    root.position.set(0, 0, 0);
    root.quaternion.identity();
    const buffer = await exporter.parseAsync(root, { binary: true, onlyVisible: true, maxTextureSize: 2048 });
    results.push({ index, name: group.name || `piece_${index + 1}`, home: home?.toArray() ?? group.position.toArray(), glb: buffer });
  }
  return results;
}

function download(data, filename, type) {
  const blob = typeof data === 'string' ? null : new Blob([data], { type });
  const url = blob ? URL.createObjectURL(blob) : data;
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  if (blob) setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function setTab(name, focus = false) {
  document.querySelectorAll('[data-tab]').forEach((button) => {
    const active = button.dataset.tab === name;
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
    $(`panel-${button.dataset.tab}`).hidden = !active;
    if (active && focus) button.focus();
  });
  if (name === 'rewards') renderRewards();
}

function wireUI() {
  document.querySelector('.tabs').setAttribute('role', 'tablist');
  document.querySelectorAll('[data-tab]').forEach((button, index, tabs) => {
    button.addEventListener('click', () => setTab(button.dataset.tab));
    button.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      setTab(tabs[next].dataset.tab, true);
    });
  });
  document.querySelectorAll('[data-state]').forEach((button) => button.addEventListener('click', () => setState(presets[button.dataset.state])));
  for (const key of Object.keys(state)) $(key).addEventListener('input', (event) => setState({ [key]: event.target.value }));
  $('rotate').addEventListener('click', () => {
    rotate = !rotate;
    $('rotate').setAttribute('aria-pressed', String(rotate));
    if (rotate && artifact) {
      const sphere = new THREE.Box3().setFromObject(turntable).getBoundingSphere(new THREE.Sphere());
      fitCamera(new THREE.Box3().setFromCenterAndSize(sphere.center, new THREE.Vector3().setScalar(sphere.radius * 2)));
    }
    requestRender();
  });
  $('flip').addEventListener('click', () => {
    flipTarget = flipTarget ? 0 : Math.PI;
    $('flip').setAttribute('aria-pressed', String(Boolean(flipTarget)));
    if (artifact) {
      // A rotation-safe bounding sphere keeps broad mirrors and tall vessels in frame.
      const sphere = new THREE.Box3().setFromObject(turntable).getBoundingSphere(new THREE.Sphere());
      fitCamera(new THREE.Box3().setFromCenterAndSize(sphere.center, new THREE.Vector3().setScalar(sphere.radius * 2)));
    }
    requestRender();
  });
  $('frame-reset').addEventListener('click', resetView);
  $('replay').addEventListener('click', startReplay);
  $('capture').addEventListener('click', () => {
    try { download(capture(), `${selectedItem.id}_G${selectedGrade}.png`); notify('器物照已留存。'); }
    catch (error) { console.error(error); notify('请先把器物请上工作台。'); }
  });
  $('export').addEventListener('click', async () => {
    const button = $('export');
    button.disabled = true;
    try {
      const name = `${selectedItem.id}_G${selectedGrade}.glb`;
      download(await exportGLB(), name, 'model/gltf-binary');
      notify('三维器物已留存，含逐片拼合动作。');
    } catch (error) { console.error(error); notify('器物暂未能留存，请稍后再试。'); }
    finally { button.disabled = false; }
  });
}

async function fetchCatalog() {
  try {
    let data = window.__INLINE_CATALOG;
    if (!data) {
      const response = await fetch(localURL('catalog.json'), { cache: 'no-store' });
      if (response.status === 404) return;
      if (!response.ok) throw new Error(`Catalog HTTP ${response.status}`);
      data = await response.json();
    }
    if (!Array.isArray(data.items) || !data.items.length) throw new TypeError('catalog.json requires nonempty items');
    const ids = new Set();
    for (const item of data.items) {
      if (!item.id || ids.has(item.id) || !Array.isArray(item.grades) || !item.grades.length || item.grades.some((g) => !Number.isInteger(g) || g < 1 || g > 5)) throw new TypeError(`Invalid catalog item: ${item.id}`);
      ids.add(item.id);
    }
    catalog = data;
    catalogSource = window.__INLINE_CATALOG ? 'inline' : 'catalog.json';
  } catch (error) {
    if (location.protocol === 'file:') throw new Error('请通过本地 HTTP 服务打开工坊。');
    // Missing catalogs may be supplied by the parallel art pipeline; malformed ones must not be silently replaced.
    throw error;
  }
}

async function initialize() {
  wireUI();
  await fetchCatalog();
  renderCategories();
  renderCatalog();
  renderRewards();
  initRenderer();
  const params = new URLSearchParams(location.search);
  const id = params.get('id') || catalog.items[0].id;
  const grade = params.has('grade') ? Number(params.get('grade')) : undefined;
  return loadArtifact(id, grade);
}

const ready = initialize();
window.__assetPreview = {
  ready,
  async load(id, grade) { await ready; return loadArtifact(id, grade); },
  setState,
  capture,
  current,
  exportGLB,
  exportEachPieces,
  getModel() { return artifact; },
  get renderer() { return renderer; },
  get camera() { return camera; },
  get scene() { return scene; },
  get catalog() { return catalog; },
  replay: startReplay,
  resetView,
};
ready.catch((error) => {
  console.error(error);
  $('stage-message').textContent = location.protocol === 'file:' ? '请通过本地 HTTP 服务打开工坊。' : '器物尚未入台，请稍候再赏。';
  $('stage-message').hidden = false;
});
