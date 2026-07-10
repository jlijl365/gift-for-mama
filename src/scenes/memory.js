import * as THREE from 'three';
import JSZip from 'jszip';
import {
  getAllPhotos,
  addPhoto,
  fileToDataUrl,
  deletePhotoById,
  hideBundledPhoto,
  getHiddenBundledPhotos,
} from '../utils/storage.js';
import { playHappyBirthday } from '../utils/audio.js';

async function downloadUrl(url, filename) {
  const res = await fetch(url);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

// 打包进代码的照片，一打开就有，不用手动上传
const BUNDLED_PHOTOS = Object.values(
  import.meta.glob('../assets/photos/*.jpg', { eager: true, import: 'default' })
);

const PARTICLE_COUNT = 3400;
const WORLD_W = 3.6;
const WORLD_H = 1.8;
const ASSEMBLE_DURATION = 2600; // ms，拉长以容纳"升空-炸开-落下聚拢"三段式烟花入场
const MAX_PHOTO_CARRIERS = 120; // 最多让这么多颗粒子"变成"照片
const DECO_COUNT = 900; // 淡蓝/紫色装饰烟花的粒子数（不参与拼字，纯烘托气氛）

function sampleTextPoints(text, count) {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 150px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 8);

  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const candidates = [];
  const step = 2;
  for (let y = 0; y < canvas.height; y += step) {
    for (let x = 0; x < canvas.width; x += step) {
      const alpha = data[(y * canvas.width + x) * 4 + 3];
      if (alpha > 128) {
        candidates.push([
          ((x - canvas.width / 2) / canvas.width) * WORLD_W,
          -((y - canvas.height / 2) / canvas.height) * WORLD_H,
          (Math.random() - 0.5) * 0.05,
        ]);
      }
    }
  }
  return pickN(candidates, count);
}

function sampleCakePoints(n) {
  const candleCount = Math.floor(n * 0.04);
  const bodyCount = n - candleCount;
  const pts = [];
  for (let i = 0; i < bodyCount; i++) {
    const tier = Math.random();
    let r, y;
    if (tier < 0.4) { r = 1.25 * Math.sqrt(Math.random()); y = -0.75 + Math.random() * 0.5; }
    else if (tier < 0.75) { r = 0.95 * Math.sqrt(Math.random()); y = -0.2 + Math.random() * 0.5; }
    else { r = 0.65 * Math.sqrt(Math.random()); y = 0.35 + Math.random() * 0.45; }
    const a = Math.random() * Math.PI * 2;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  for (let i = 0; i < candleCount; i++) {
    if (Math.random() < 0.6) {
      pts.push([(Math.random() - 0.5) * 0.05, 0.82 + Math.random() * 0.28, (Math.random() - 0.5) * 0.05]);
    } else {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.05;
      pts.push([Math.cos(a) * r, 1.12 + Math.random() * 0.12, Math.sin(a) * r]);
    }
  }
  return pts;
}

function pickN(arr, n) {
  if (arr.length === 0) return Array.from({ length: n }, () => [0, 0, 0]);
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const out = [];
  for (let i = 0; i < n; i++) out.push(shuffled[i % shuffled.length]);
  return out;
}

function makeDotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(244,201,93,0.5)');
  g.addColorStop(1, 'rgba(244,201,93,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function randomUnitVector() {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  return new THREE.Vector3(
    Math.sin(phi) * Math.cos(theta),
    Math.sin(phi) * Math.sin(theta),
    Math.cos(phi)
  );
}

// 漂移方向：抑制朝相机方向（+z）的分量，避免照片飘到镜头跟前变得巨大/穿帮，
// 但保留充分的左右/上下/纵深扩散，营造"飞进星群"的空间感
function randomDriftDirection() {
  const v = randomUnitVector();
  if (v.z > 0) v.z *= -0.25;
  return v.normalize();
}

export function renderMemory(root) {
  const wrap = document.createElement('div');
  wrap.style.position = 'absolute';
  wrap.style.inset = '0';
  root.appendChild(wrap);

  const hint = document.createElement('div');
  hint.className = 'next-hint';
  hint.style.position = 'absolute';
  hint.style.bottom = '2.2rem';
  hint.style.left = '50%';
  hint.style.transform = 'translateX(-50%)';
  hint.style.zIndex = '3';
  hint.style.opacity = '0';
  hint.style.transition = 'opacity 0.6s ease';
  hint.textContent = '左右拖动旋转 · 向上拖动放大 · 点击照片单独查看';
  root.appendChild(hint);

  const emptyHint = document.createElement('div');
  emptyHint.className = 'next-hint hidden';
  emptyHint.style.position = 'absolute';
  emptyHint.style.top = '2rem';
  emptyHint.style.left = '50%';
  emptyHint.style.transform = 'translateX(-50%)';
  emptyHint.style.zIndex = '3';
  emptyHint.textContent = '点击右下角，放进你们的第一张照片';
  root.appendChild(emptyHint);

  const uploadBtn = document.createElement('button');
  uploadBtn.className = 'upload-btn';
  uploadBtn.textContent = '+ 添加照片';
  root.appendChild(uploadBtn);
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.multiple = true;
  fileInput.className = 'hidden';
  root.appendChild(fileInput);
  uploadBtn.addEventListener('click', () => fileInput.click());

  const exportBtn = document.createElement('button');
  exportBtn.className = 'upload-btn export-btn';
  exportBtn.textContent = '导出全部照片';
  root.appendChild(exportBtn);

  const replayBtn = document.createElement('button');
  replayBtn.className = 'replay-btn';
  replayBtn.textContent = '🎁 重新拆一次礼物';
  root.appendChild(replayBtn);
  replayBtn.addEventListener('click', () => {
    localStorage.removeItem('momGift.hasOpened');
    window.location.reload();
  });

  // ---- 单张照片放大查看的灯箱 ----
  const lightbox = document.createElement('div');
  lightbox.className = 'photo-lightbox hidden';
  root.appendChild(lightbox);
  const lightboxImg = document.createElement('img');
  lightbox.appendChild(lightboxImg);
  const lightboxClose = document.createElement('button');
  lightboxClose.className = 'lightbox-close';
  lightboxClose.textContent = '×';
  lightbox.appendChild(lightboxClose);
  const lightboxDelete = document.createElement('button');
  lightboxDelete.className = 'lightbox-delete';
  lightboxDelete.textContent = '删除这张照片';
  lightbox.appendChild(lightboxDelete);
  const lightboxDownload = document.createElement('button');
  lightboxDownload.className = 'lightbox-download';
  lightboxDownload.textContent = '下载这张照片';
  lightbox.appendChild(lightboxDownload);

  let focusedCarrier = null;
  let deleteArmTimer = null;
  function resetDeleteButton() {
    clearTimeout(deleteArmTimer);
    lightboxDelete.textContent = '删除这张照片';
    lightboxDelete.classList.remove('armed');
  }
  function openLightbox(carrier) {
    focusedCarrier = carrier;
    lightboxImg.src = carrier.url;
    resetDeleteButton();
    lightbox.classList.remove('hidden');
  }
  function closeLightbox() {
    focusedCarrier = null;
    resetDeleteButton();
    lightbox.classList.add('hidden');
  }
  lightboxClose.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  // 两步确认删除，不用原生 confirm() 弹窗（在部分嵌入式环境里不可靠）
  lightboxDelete.addEventListener('click', () => {
    if (!focusedCarrier) return;
    if (!lightboxDelete.classList.contains('armed')) {
      lightboxDelete.classList.add('armed');
      lightboxDelete.textContent = '再点一次，确认删除';
      deleteArmTimer = setTimeout(resetDeleteButton, 4000);
      return;
    }
    removeCarrier(focusedCarrier);
    closeLightbox();
  });
  lightboxDownload.addEventListener('click', () => {
    if (!focusedCarrier) return;
    downloadUrl(focusedCarrier.url, `照片-${Date.now()}.jpg`);
  });

  const width = window.innerWidth;
  const height = window.innerHeight;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);

  let zoomT = 0; // 0 = 正常看文字/蛋糕，1 = 放大走进颗粒里看照片
  let nearDistance = 5.5;
  const closeDistance = 2.3;

  function fitCamera() {
    const aspect = window.innerWidth / window.innerHeight;
    camera.aspect = aspect;
    const fovRad = (camera.fov * Math.PI) / 180;
    nearDistance = Math.max(5.5, (WORLD_W * 0.62) / (Math.tan(fovRad / 2) * aspect));
    camera.position.z = THREE.MathUtils.lerp(nearDistance, closeDistance, zoomT);
    camera.updateProjectionMatrix();
  }
  fitCamera();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  wrap.appendChild(renderer.domElement);

  const pivot = new THREE.Group();
  scene.add(pivot);

  // ---- 金色粒子："生日快乐" <-> 蛋糕，入场用银色烟花升空炸开后落下聚拢 ----
  const textPoints = sampleTextPoints('生日快乐', PARTICLE_COUNT);
  const cakePoints = sampleCakePoints(PARTICLE_COUNT);

  const launchBase = new THREE.Vector3(0, -1.7, -0.3);
  const burstDirs = new Float32Array(PARTICLE_COUNT * 3); // 每颗粒子炸开时飞出的方向（偏上方）
  const burstRadii = new Float32Array(PARTICLE_COUNT); // 炸开的距离
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const theta = Math.random() * Math.PI * 2;
    const yComp = 0.3 + Math.random() * 0.7;
    const r = Math.sqrt(Math.max(0, 1 - yComp * yComp));
    burstDirs[i * 3] = Math.cos(theta) * r;
    burstDirs[i * 3 + 1] = yComp;
    burstDirs[i * 3 + 2] = Math.sin(theta) * r;
    burstRadii[i] = 1.3 + Math.random() * 2.2;
  }

  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const colors = new Float32Array(PARTICLE_COUNT * 3);
  const delays = new Float32Array(PARTICLE_COUNT);
  const phases = new Float32Array(PARTICLE_COUNT);
  const particlePos = new Float32Array(PARTICLE_COUNT * 3); // 当前帧每颗粒子的位置，供照片贴图跟随

  const colorA = new THREE.Color('#ffe9b3');
  const colorB = new THREE.Color('#f4c95d');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    positions[i * 3] = launchBase.x;
    positions[i * 3 + 1] = launchBase.y;
    positions[i * 3 + 2] = launchBase.z;
    tmpColor.copy(colorA).lerp(colorB, Math.random());
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
    delays[i] = Math.random() * 0.4;
    phases[i] = Math.random() * Math.PI * 2;
  }
  const goldColors = colors.slice(); // 每颗粒子最终定型的金色，落地聚拢时从银色过渡到这个颜色
  const silverColor = new THREE.Color('#e3e8f0');

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 0.022,
    map: makeDotTexture(),
    transparent: true,
    opacity: 0.95,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geometry, material);
  pivot.add(points);

  // ---- 装饰性烟花：淡蓝色 + 紫色，纯气氛，炸开后自然消失，不参与拼字 ----
  const decoOrigins = [
    new THREE.Vector3(-1.7, 0.4, -1.2),
    new THREE.Vector3(1.8, 0.7, -1.0),
    new THREE.Vector3(-1.1, 1.1, -1.6),
    new THREE.Vector3(1.3, 0.1, -1.3),
  ];
  const decoColorList = [
    new THREE.Color('#8fd1e8'),
    new THREE.Color('#c9a8f0'),
    new THREE.Color('#8fd1e8'),
    new THREE.Color('#c9a8f0'),
  ];
  const decoDelays4 = [0, 200, 420, 620];
  const decoLastDelay = Math.max(...decoDelays4);
  const DECO_GRAVITY = 1.8;
  const DECO_LIFE = 1900; // ms，单个烟花从炸开到淡出的总时长

  const decoPositions = new Float32Array(DECO_COUNT * 3);
  const decoColorsArr = new Float32Array(DECO_COUNT * 3);
  const decoDirs = new Float32Array(DECO_COUNT * 3);
  const decoSpeeds = new Float32Array(DECO_COUNT);
  const decoBurst = new Uint8Array(DECO_COUNT);
  for (let i = 0; i < DECO_COUNT; i++) {
    const b = i % 4;
    decoBurst[i] = b;
    const origin = decoOrigins[b];
    decoPositions[i * 3] = origin.x;
    decoPositions[i * 3 + 1] = origin.y;
    decoPositions[i * 3 + 2] = origin.z;
    const c = decoColorList[b];
    decoColorsArr[i * 3] = c.r;
    decoColorsArr[i * 3 + 1] = c.g;
    decoColorsArr[i * 3 + 2] = c.b;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    decoDirs[i * 3] = Math.sin(phi) * Math.cos(theta);
    decoDirs[i * 3 + 1] = Math.sin(phi) * Math.sin(theta);
    decoDirs[i * 3 + 2] = Math.cos(phi);
    decoSpeeds[i] = 1.6 + Math.random() * 2.2;
  }
  const decoGeometry = new THREE.BufferGeometry();
  decoGeometry.setAttribute('position', new THREE.BufferAttribute(decoPositions, 3));
  decoGeometry.setAttribute('color', new THREE.BufferAttribute(decoColorsArr, 3));
  const decoMaterial = new THREE.PointsMaterial({
    size: 0.028,
    map: makeDotTexture(),
    transparent: true,
    opacity: 0,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const decoPoints = new THREE.Points(decoGeometry, decoMaterial);
  scene.add(decoPoints);
  let decoActive = true;

  // ---- 照片：附着在部分粒子上，放大靠近时"这颗粒子原来是张照片" ----
  const glowTex = makeGlowTexture();
  const loader = new THREE.TextureLoader();
  const photoEntries = []; // { url, source: 'bundled'|'uploaded', dbId? }
  let photoCarriers = []; // { particleIndex, sprite, glow, aspect, driftDir, revealDepth, url, source, dbId }

  function rebuildCarriers() {
    photoCarriers.forEach((c) => {
      pivot.remove(c.sprite);
      pivot.remove(c.glow);
    });
    photoCarriers = [];
    const K = Math.min(photoEntries.length, MAX_PHOTO_CARRIERS);
    if (K === 0) {
      emptyHint.classList.remove('hidden');
      return;
    }
    emptyHint.classList.add('hidden');
    for (let i = 0; i < K; i++) {
      const particleIndex = Math.floor((i + 0.5) * (PARTICLE_COUNT / K));
      const entry = photoEntries[i];
      loader.load(entry.url, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false });
        const sprite = new THREE.Sprite(mat);
        const glowMat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false });
        const glow = new THREE.Sprite(glowMat);
        pivot.add(glow);
        pivot.add(sprite);
        const aspect = tex.image.width / tex.image.height;
        // 每张照片固定一个随机漂移方向，放大时沿这个方向飞散开，留出空隙，像走进星群
        const driftDir = randomDriftDirection();
        // 每张照片有自己的"出现深度"，不会 94 张同时挤进画面，而是越往里飞越陆续冒出来
        const revealDepth = Math.random();
        photoCarriers.push({
          particleIndex, sprite, glow, aspect, driftDir, revealDepth,
          url: entry.url, source: entry.source, dbId: entry.dbId,
        });
      });
    }
  }

  function removeCarrier(carrier) {
    pivot.remove(carrier.sprite);
    pivot.remove(carrier.glow);
    carrier.sprite.material.map?.dispose();
    carrier.sprite.material.dispose();
    carrier.glow.material.dispose();
    photoCarriers = photoCarriers.filter((c) => c !== carrier);
    const idx = photoEntries.findIndex((e) => e.url === carrier.url);
    if (idx !== -1) photoEntries.splice(idx, 1);
    if (carrier.source === 'uploaded') {
      deletePhotoById(carrier.dbId);
    } else {
      hideBundledPhoto(carrier.url);
    }
    if (photoEntries.length === 0) emptyHint.classList.remove('hidden');
  }

  exportBtn.addEventListener('click', async () => {
    if (photoEntries.length === 0 || exportBtn.disabled) return;
    exportBtn.disabled = true;
    const originalText = exportBtn.textContent;
    exportBtn.textContent = `打包中 0/${photoEntries.length}`;
    try {
      const zip = new JSZip();
      for (let i = 0; i < photoEntries.length; i++) {
        const res = await fetch(photoEntries[i].url);
        const blob = await res.blob();
        zip.file(`照片-${String(i + 1).padStart(3, '0')}.jpg`, blob);
        exportBtn.textContent = `打包中 ${i + 1}/${photoEntries.length}`;
      }
      const content = await zip.generateAsync({ type: 'blob' });
      const objectUrl = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = '我们的回忆照片.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } finally {
      exportBtn.textContent = originalText;
      exportBtn.disabled = false;
    }
  });

  const hiddenBundled = getHiddenBundledPhotos();
  BUNDLED_PHOTOS.forEach((url) => {
    if (!hiddenBundled.has(url)) photoEntries.push({ url, source: 'bundled' });
  });
  getAllPhotos().then((photos) => {
    photos.forEach((p) => photoEntries.push({ url: p.dataUrl, source: 'uploaded', dbId: p.id }));
    if (photoEntries.length === 0) {
      emptyHint.classList.remove('hidden');
    } else {
      rebuildCarriers();
    }
  });

  fileInput.addEventListener('change', async () => {
    const files = Array.from(fileInput.files || []);
    for (const file of files) {
      const dataUrl = await fileToDataUrl(file);
      const dbId = await addPhoto(dataUrl);
      photoEntries.push({ url: dataUrl, source: 'uploaded', dbId });
    }
    if (files.length) {
      emptyHint.classList.add('hidden');
      rebuildCarriers();
    }
    fileInput.value = '';
  });

  // ---- 交互：横向拖动旋转（放大后依然可转，看不同角度的照片），向上拖动/滚轮放大走进颗粒 ----
  let rotY = 0;
  let pitch = 0; // 抬头/低头，找飘到画面上方或下方的照片
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let downX = 0;
  let downY = 0;
  let assembled = false;
  const startTime = performance.now();
  let songPlayed = false;
  const ZOOM_LOCK = 0.05;
  const PITCH_LIMIT = 0.55;

  // 放大/缩小到头之后，多余的拖动量不浪费，转成抬头/低头看别处的照片
  function applyZoomDelta(delta) {
    const target = zoomT + delta;
    const clamped = THREE.MathUtils.clamp(target, 0, 1);
    const overflow = target - clamped;
    zoomT = clamped;
    if (overflow !== 0) {
      pitch = THREE.MathUtils.clamp(pitch + overflow * 0.6, -PITCH_LIMIT, PITCH_LIMIT);
    }
  }

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();

  function tryPickPhoto(clientX, clientY) {
    if (!lightbox.classList.contains('hidden')) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const sprites = photoCarriers.filter((c) => c.sprite.material.opacity > 0.4).map((c) => c.sprite);
    const hits = raycaster.intersectObjects(sprites);
    if (hits.length > 0) {
      const carrier = photoCarriers.find((c) => c.sprite === hits[0].object);
      if (carrier) openLightbox(carrier);
    }
  }

  function onDown(e) {
    if (!assembled) return;
    dragging = true;
    const x = e.touches ? e.touches[0].clientX : e.clientX;
    const y = e.touches ? e.touches[0].clientY : e.clientY;
    lastX = downX = x;
    lastY = downY = y;
  }
  function onMove(e) {
    if (!dragging) return;
    const x = e.touches ? e.touches[0].clientX : e.clientX;
    const y = e.touches ? e.touches[0].clientY : e.clientY;
    rotY += (x - lastX) * 0.01;
    applyZoomDelta(-(y - lastY) * 0.0035);
    lastX = x;
    lastY = y;
  }
  function onUp(e) {
    dragging = false;
    const x = e.changedTouches ? e.changedTouches[0].clientX : e.clientX;
    const y = e.changedTouches ? e.changedTouches[0].clientY : e.clientY;
    if (Math.hypot(x - downX, y - downY) < 6) tryPickPhoto(x, y);
  }
  function onWheel(e) {
    if (!assembled) return;
    e.preventDefault();
    applyZoomDelta(-e.deltaY * 0.0009);
  }

  renderer.domElement.addEventListener('mousedown', onDown);
  renderer.domElement.addEventListener('touchstart', onDown, { passive: true });
  renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('mousemove', onMove);
  window.addEventListener('touchmove', onMove, { passive: true });
  window.addEventListener('mouseup', onUp);
  window.addEventListener('touchend', onUp);

  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    fitCamera();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  let frameId;
  function animate(now) {
    frameId = requestAnimationFrame(animate);
    const elapsedMs = now - startTime;

    if (!assembled && elapsedMs >= ASSEMBLE_DURATION) {
      assembled = true;
      hint.style.opacity = '0.7';
      if (!songPlayed) {
        songPlayed = true;
        playHappyBirthday();
      }
    }

    if (decoActive) {
      const decoPosAttr = decoGeometry.attributes.position;
      for (let i = 0; i < DECO_COUNT; i++) {
        const b = decoBurst[i];
        const localMs = elapsedMs - decoDelays4[b];
        const ix = i * 3;
        const origin = decoOrigins[b];
        if (localMs < 0) {
          decoPosAttr.array[ix] = origin.x;
          decoPosAttr.array[ix + 1] = origin.y;
          decoPosAttr.array[ix + 2] = origin.z;
          continue;
        }
        const tSec = Math.min(localMs, DECO_LIFE) / 1000;
        decoPosAttr.array[ix] = origin.x + decoDirs[ix] * decoSpeeds[i] * tSec;
        decoPosAttr.array[ix + 1] = origin.y + decoDirs[ix + 1] * decoSpeeds[i] * tSec - 0.5 * DECO_GRAVITY * tSec * tSec;
        decoPosAttr.array[ix + 2] = origin.z + decoDirs[ix + 2] * decoSpeeds[i] * tSec;
      }
      decoPosAttr.needsUpdate = true;

      const fadeInEnd = 150;
      const fadeOutStart = decoLastDelay + 1100;
      const fadeOutEnd = decoLastDelay + DECO_LIFE;
      let op;
      if (elapsedMs < fadeInEnd) op = THREE.MathUtils.clamp(elapsedMs / fadeInEnd, 0, 1);
      else if (elapsedMs < fadeOutStart) op = 1;
      else op = THREE.MathUtils.clamp(1 - (elapsedMs - fadeOutStart) / (fadeOutEnd - fadeOutStart), 0, 1);
      decoMaterial.opacity = op * 0.9;

      if (elapsedMs > fadeOutEnd) {
        decoActive = false;
        scene.remove(decoPoints);
        decoGeometry.dispose();
        decoMaterial.dispose();
      }
    }

    // 放大探索照片时，形状锁定不再自转/被拖动改变
    if (assembled && !dragging && zoomT < ZOOM_LOCK) rotY += 0.0018;

    pivot.rotation.y = rotY;
    pivot.rotation.x = pitch;
    const sideness = assembled ? Math.abs(Math.sin(rotY)) : 0;
    const morphT = THREE.MathUtils.smoothstep(sideness, 0.35, 0.88);
    const t = now * 0.001;

    const posAttr = geometry.attributes.position;
    const colorAttr = geometry.attributes.color;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const ix = i * 3;
      let px, py, pz;
      if (!assembled) {
        const raw = THREE.MathUtils.clamp((elapsedMs / ASSEMBLE_DURATION - delays[i]) / (1 - delays[i]), 0, 1);
        const burstApexX = launchBase.x + burstDirs[ix] * burstRadii[i];
        const burstApexY = launchBase.y + burstDirs[ix + 1] * burstRadii[i];
        const burstApexZ = launchBase.z + burstDirs[ix + 2] * burstRadii[i];
        let colorT;
        if (raw < 0.35) {
          // 第一段：升空炸开
          const p = easeOutCubic(raw / 0.35);
          px = THREE.MathUtils.lerp(launchBase.x, burstApexX, p);
          py = THREE.MathUtils.lerp(launchBase.y, burstApexY, p);
          pz = THREE.MathUtils.lerp(launchBase.z, burstApexZ, p);
          colorT = 0;
        } else {
          // 第二段：向下坠落弧线，同时聚拢成文字，颜色由银转金
          const p = (raw - 0.35) / 0.65;
          const eased = easeOutCubic(p);
          px = THREE.MathUtils.lerp(burstApexX, textPoints[i][0], eased);
          py = THREE.MathUtils.lerp(burstApexY, textPoints[i][1], eased) - Math.sin(p * Math.PI) * 0.55;
          pz = THREE.MathUtils.lerp(burstApexZ, textPoints[i][2], eased);
          colorT = p;
        }
        colorAttr.array[ix] = THREE.MathUtils.lerp(silverColor.r, goldColors[ix], colorT);
        colorAttr.array[ix + 1] = THREE.MathUtils.lerp(silverColor.g, goldColors[ix + 1], colorT);
        colorAttr.array[ix + 2] = THREE.MathUtils.lerp(silverColor.b, goldColors[ix + 2], colorT);
      } else {
        px = THREE.MathUtils.lerp(textPoints[i][0], cakePoints[i][0], morphT);
        py = THREE.MathUtils.lerp(textPoints[i][1], cakePoints[i][1], morphT);
        pz = THREE.MathUtils.lerp(textPoints[i][2], cakePoints[i][2], morphT);
        const jitterAmp = 0.009;
        px += jitterAmp * Math.sin(t * 1.3 + phases[i]);
        py += jitterAmp * Math.sin(t * 1.7 + phases[i] * 1.3);
        pz += jitterAmp * Math.cos(t * 1.1 + phases[i]);
      }
      posAttr.array[ix] = px;
      posAttr.array[ix + 1] = py;
      posAttr.array[ix + 2] = pz;
      particlePos[ix] = px;
      particlePos[ix + 1] = py;
      particlePos[ix + 2] = pz;
    }
    posAttr.needsUpdate = true;
    if (!assembled) colorAttr.needsUpdate = true;

    // 相机随 zoomT 推近，靠近的粒子会显出是张照片
    camera.position.z = THREE.MathUtils.lerp(nearDistance, closeDistance, zoomT);
    const fovRad = (camera.fov * Math.PI) / 180;
    const visibleHalfH = camera.position.z * Math.tan(fovRad / 2);
    const visibleHalfW = visibleHalfH * camera.aspect;
    const driftReach = Math.min(visibleHalfW, visibleHalfH) * 1.5;

    // 每张照片按自己的 revealDepth 错开出现时机，不会所有照片同时挤满画面，
    // 越往深处飞，越多照片陆续浮现，中间留出空隙
    const REVEAL_WINDOW = 0.45;
    photoCarriers.forEach(({ sprite, glow, particleIndex, aspect, driftDir, revealDepth }) => {
      const start = revealDepth * (1 - REVEAL_WINDOW);
      const localT = THREE.MathUtils.clamp((zoomT - start) / REVEAL_WINDOW, 0, 1);
      const localEase = THREE.MathUtils.smoothstep(localT, 0, 1);
      const photoScale = THREE.MathUtils.lerp(0.05, 0.42, localEase);

      const ix = particleIndex * 3;
      const drift = driftReach * localEase;
      sprite.position.set(
        particlePos[ix] + driftDir.x * drift,
        particlePos[ix + 1] + driftDir.y * drift,
        particlePos[ix + 2] + driftDir.z * drift
      );
      glow.position.copy(sprite.position);
      // 按照片原始宽高比缩放，长边等于 photoScale，避免被拉伸/压扁
      const sx = aspect >= 1 ? photoScale * aspect : photoScale;
      const sy = aspect >= 1 ? photoScale : photoScale / aspect;
      sprite.scale.set(sx, sy, 1);
      glow.scale.set(sx * 1.6 + 0.12, sy * 1.6 + 0.12, 1);
      sprite.material.opacity = localEase;
      glow.material.opacity = localEase * 0.6;
    });

    renderer.render(scene, camera);
  }
  animate(performance.now());

  return function cleanup() {
    cancelAnimationFrame(frameId);
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('touchmove', onMove);
    window.removeEventListener('mouseup', onUp);
    window.removeEventListener('touchend', onUp);
    window.removeEventListener('resize', onResize);
    renderer.dispose();
    geometry.dispose();
    material.dispose();
    if (decoActive) {
      decoGeometry.dispose();
      decoMaterial.dispose();
    }
  };
}
