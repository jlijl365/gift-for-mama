import * as THREE from 'three';

function makeTextTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, '#4a2c6d');
  grad.addColorStop(1, '#2d1b4e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 190px "Microsoft YaHei", "PingFang SC", sans-serif';
  ctx.shadowColor = 'rgba(244,201,93,0.9)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#f4c95d';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffe9b3';
  ctx.lineWidth = 3;
  ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTextSlab() {
  const geo = new THREE.BoxGeometry(3.4, 1.7, 0.18);
  const frontTex = makeTextTexture('生日快乐');
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xf4c95d, metalness: 0.4, roughness: 0.3 });
  const frontMat = new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.4 });
  // Box face order: +x,-x,+y,-y,+z,-z
  const materials = [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat];
  return new THREE.Mesh(geo, materials);
}

function buildCake() {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xfff6e9, roughness: 0.6 });
  const midMat = new THREE.MeshStandardMaterial({ color: 0xffe9b3, roughness: 0.6 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0xff9eb5, roughness: 0.5 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.6, 32), baseMat);
  base.position.y = -0.5;
  group.add(base);

  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.5, 32), midMat);
  mid.position.y = 0.05;
  group.add(mid);

  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 0.45, 32), topMat);
  top.position.y = 0.5;
  group.add(top);

  // 装饰小圆点
  const dotMat = new THREE.MeshStandardMaterial({ color: 0xff9eb5, roughness: 0.4 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), dotMat);
    dot.position.set(Math.cos(a) * 1.15, -0.5, Math.sin(a) * 1.15);
    group.add(dot);
  }

  // 蜡烛
  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.45, 12),
    new THREE.MeshStandardMaterial({ color: 0xffffff })
  );
  candle.position.y = 0.95;
  group.add(candle);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.07, 0.16, 12),
    new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8c1a, emissiveIntensity: 1.2 })
  );
  flame.position.y = 1.25;
  group.add(flame);

  const light = new THREE.PointLight(0xffb347, 1.2, 3);
  light.position.y = 1.3;
  group.add(light);

  group.scale.setScalar(1.35);
  return group;
}

export function renderText3D(root, onNext) {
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
  hint.textContent = '拖动，转到侧面看看';
  root.appendChild(hint);

  const width = window.innerWidth;
  const height = window.innerHeight;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
  camera.position.set(0, 0, 5.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  wrap.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.7));
  const dir = new THREE.DirectionalLight(0xffffff, 0.8);
  dir.position.set(2, 3, 4);
  scene.add(dir);

  const pivot = new THREE.Group();
  scene.add(pivot);

  const textSlab = buildTextSlab();
  pivot.add(textSlab);

  const cake = buildCake();
  cake.visible = false;
  pivot.add(cake);

  let rotY = 0;
  let dragging = false;
  let lastX = 0;
  let revealed = false;
  let advanced = false;

  function onDown(e) {
    dragging = true;
    lastX = (e.touches ? e.touches[0].clientX : e.clientX);
  }
  function onMove(e) {
    if (!dragging) return;
    const x = (e.touches ? e.touches[0].clientX : e.clientX);
    const dx = x - lastX;
    lastX = x;
    rotY += dx * 0.01;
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
  function animate() {
    frameId = requestAnimationFrame(animate);
    if (!dragging) rotY += 0.0025; // 静止时缓慢自转，提示可交互
    pivot.rotation.y = rotY;

    const sideness = Math.abs(Math.sin(rotY));
    const textOpacity = THREE.MathUtils.clamp(1 - sideness * 1.6, 0, 1);
    const cakeOpacity = THREE.MathUtils.clamp((sideness - 0.4) / 0.5, 0, 1);

    textSlab.visible = textOpacity > 0.01;
    if (Array.isArray(textSlab.material)) {
      textSlab.material.forEach((m) => { m.transparent = true; m.opacity = textOpacity; });
    }
    cake.visible = cakeOpacity > 0.01;
    cake.traverse((obj) => {
      if (obj.isMesh) {
        obj.material.transparent = true;
        obj.material.opacity = cakeOpacity;
      }
    });
    cake.rotation.y = -rotY; // 让蛋糕始终以"正面"呈现给用户

    if (cakeOpacity > 0.92 && !revealed) {
      revealed = true;
      hint.textContent = '继续';
    }
    if (revealed && !advanced) {
      hint.style.cursor = 'pointer';
    }

    renderer.render(scene, camera);
  }
  animate();

  function cleanup() {
    cancelAnimationFrame(frameId);
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('touchmove', onMove);
    window.removeEventListener('mouseup', onUp);
    window.removeEventListener('touchend', onUp);
    window.removeEventListener('resize', onResize);
    renderer.dispose();
  }

  function tryAdvance() {
    if (!revealed || advanced) return;
    advanced = true;
    cleanup();
    onNext();
  }
  hint.addEventListener('click', tryAdvance);
  renderer.domElement.addEventListener('click', tryAdvance);
}
