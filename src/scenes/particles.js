import * as THREE from 'three';
import { getAllPhotos, addPhoto, fileToDataUrl } from '../utils/storage.js';
import { getWish } from '../utils/storage.js';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const SPHERE_R = 3.4;

function sphereSlot(i, total) {
  const t = total <= 1 ? 0 : i / (total - 1);
  const y = 1 - t * 2;
  const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = GOLDEN_ANGLE * i;
  return new THREE.Vector3(
    Math.cos(theta) * radiusAtY * SPHERE_R,
    y * SPHERE_R * 0.85,
    Math.sin(theta) * radiusAtY * SPHERE_R
  );
}

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(244,201,93,0.55)');
  g.addColorStop(1, 'rgba(244,201,93,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function makeCakeBurstPositions(count) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const tier = Math.random();
    let r, y;
    if (tier < 0.4) { r = 1.3 * Math.sqrt(Math.random()); y = -0.6 + Math.random() * 0.5; }
    else if (tier < 0.75) { r = 1.0 * Math.sqrt(Math.random()); y = -0.05 + Math.random() * 0.45; }
    else { r = 0.7 * Math.sqrt(Math.random()); y = 0.45 + Math.random() * 0.4; }
    const a = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(a) * r;
  }
  return positions;
}

export function renderParticles(root, { skipBurst = false } = {}) {
  const wrap = document.createElement('div');
  wrap.style.position = 'absolute';
  wrap.style.inset = '0';
  root.appendChild(wrap);

  const wishEl = document.createElement('div');
  wishEl.style.position = 'absolute';
  wishEl.style.bottom = '6.5rem';
  wishEl.style.left = '50%';
  wishEl.style.transform = 'translateX(-50%)';
  wishEl.style.zIndex = '3';
  wishEl.style.maxWidth = '80vw';
  wishEl.style.textAlign = 'center';
  wishEl.style.color = '#ffe9b3';
  wishEl.style.fontSize = '1rem';
  wishEl.style.opacity = '0';
  wishEl.style.transition = 'opacity 1.5s ease';
  wishEl.style.textShadow = '0 0 12px rgba(244,201,93,0.6)';
  const wish = getWish();
  wishEl.textContent = wish ? `“${wish}”` : '';
  wrap.appendChild(wishEl);

  const emptyHint = document.createElement('div');
  emptyHint.className = 'next-hint';
  emptyHint.style.position = 'absolute';
  emptyHint.style.top = '2rem';
  emptyHint.style.left = '50%';
  emptyHint.style.transform = 'translateX(-50%)';
  emptyHint.style.zIndex = '3';
  emptyHint.textContent = '点击右下角，放进你们的第一张照片';
  emptyHint.classList.add('hidden');
  wrap.appendChild(emptyHint);

  const uploadBtn = document.createElement('button');
  uploadBtn.className = 'upload-btn';
  uploadBtn.textContent = '+ 添加照片';
  wrap.appendChild(uploadBtn);
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.multiple = true;
  fileInput.className = 'hidden';
  wrap.appendChild(fileInput);
  uploadBtn.addEventListener('click', () => fileInput.click());

  const width = window.innerWidth, height = window.innerHeight;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
  camera.position.set(0, 0, 7.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  wrap.insertBefore(renderer.domElement, wishEl);

  scene.add(new THREE.AmbientLight(0xffffff, 0.9));

  const group = new THREE.Group();
  scene.add(group);

  const glowTex = makeGlowTexture();
  const loader = new THREE.TextureLoader();

  const photoSlots = []; // { sprite, glow, baseY, phase }
  let slotIndex = 0;

  function addPhotoSprite(dataUrl) {
    loader.load(dataUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0 });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(1.05, 1.05, 1);

      const glowMat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false });
      const glow = new THREE.Sprite(glowMat);
      glow.scale.set(1.9, 1.9, 1);

      const slot = sphereSlot(slotIndex, Math.max(slotIndex + 1, 12));
      slotIndex += 1;
      sprite.position.copy(slot);
      glow.position.copy(slot);

      group.add(glow);
      group.add(sprite);
      photoSlots.push({ sprite, glow, baseY: slot.y, phase: Math.random() * Math.PI * 2 });

      emptyHint.classList.add('hidden');
      fadeInSprite(sprite, glow);
    });
  }

  function fadeInSprite(sprite, glow) {
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / 900);
      sprite.material.opacity = t;
      glow.material.opacity = 0.5 * t;
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // 初始种子照片
  getAllPhotos().then((photos) => {
    if (photos.length === 0) {
      emptyHint.classList.remove('hidden');
    } else {
      emptyHint.classList.add('hidden');
    }
    photos.forEach((p) => addPhotoSprite(p.dataUrl));
  });

  fileInput.addEventListener('change', async () => {
    const files = Array.from(fileInput.files || []);
    for (const file of files) {
      const dataUrl = await fileToDataUrl(file);
      await addPhoto(dataUrl);
      addPhotoSprite(dataUrl);
    }
    fileInput.value = '';
  });

  // 蛋糕粒子爆炸效果
  let burstPoints = null;
  let burstStart = null;
  const BURST_DURATION = 1600;
  if (!skipBurst) {
    const COUNT = 900;
    const startPositions = makeCakeBurstPositions(COUNT);
    const endPositions = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      const r = 3 + Math.random() * 3;
      endPositions[i * 3] = dir.x * r;
      endPositions[i * 3 + 1] = dir.y * r;
      endPositions[i * 3 + 2] = dir.z * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(startPositions.slice(), 3));
    const mat = new THREE.PointsMaterial({ color: 0xf4c95d, size: 0.06, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    burstPoints = new THREE.Points(geo, mat);
    group.add(burstPoints);
    burstPoints.userData = { startPositions, endPositions };
    burstStart = performance.now();
  }

  // 拖动缓慢旋转
  let dragging = false, lastX = 0, rotY = 0, autoRotate = true;
  function onDown(e) { dragging = true; autoRotate = false; lastX = e.touches ? e.touches[0].clientX : e.clientX; }
  function onMove(e) {
    if (!dragging) return;
    const x = e.touches ? e.touches[0].clientX : e.clientX;
    rotY += (x - lastX) * 0.008;
    lastX = x;
  }
  function onUp() { dragging = false; }
  renderer.domElement.addEventListener('mousedown', onDown);
  renderer.domElement.addEventListener('touchstart', onDown, { passive: true });
  window.addEventListener('mousemove', onMove);
  window.addEventListener('touchmove', onMove, { passive: true });
  window.addEventListener('mouseup', onUp);
  window.addEventListener('touchend', onUp);

  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  let frameId;
  function animate(now) {
    frameId = requestAnimationFrame(animate);
    if (autoRotate) rotY += 0.0015;
    group.rotation.y = rotY;

    if (burstPoints) {
      const elapsed = now - burstStart;
      const t = Math.min(1, elapsed / BURST_DURATION);
      const ease = 1 - Math.pow(1 - t, 3);
      const pos = burstPoints.geometry.attributes.position;
      const { startPositions, endPositions } = burstPoints.userData;
      for (let i = 0; i < pos.count; i++) {
        const ix = i * 3;
        pos.array[ix] = startPositions[ix] + (endPositions[ix] - startPositions[ix]) * ease;
        pos.array[ix + 1] = startPositions[ix + 1] + (endPositions[ix + 1] - startPositions[ix + 1]) * ease;
        pos.array[ix + 2] = startPositions[ix + 2] + (endPositions[ix + 2] - startPositions[ix + 2]) * ease;
      }
      pos.needsUpdate = true;
      burstPoints.material.opacity = 1 - ease;
      if (t >= 1) {
        group.remove(burstPoints);
        burstPoints.geometry.dispose();
        burstPoints.material.dispose();
        burstPoints = null;
        wishEl.style.opacity = '1';
      }
    } else if (wishEl.style.opacity !== '1') {
      wishEl.style.opacity = '1';
    }

    const t2 = now * 0.001;
    photoSlots.forEach(({ sprite, glow, baseY, phase }) => {
      const bob = Math.sin(t2 + phase) * 0.08;
      sprite.position.y = baseY + bob;
      glow.position.y = baseY + bob;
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
  };
}
