import { playAmbientChime } from '../utils/audio.js';

const LAYER_STYLES = [
  { bg: 'linear-gradient(150deg,#bfe6f5,#7fbcdb)', label: '期待' },
  { bg: 'linear-gradient(150deg,#eef0f4,#b7bcc6)', label: '想念' },
  { bg: 'linear-gradient(150deg,#ddc6f2,#ab8bd6)', label: '爱' },
];

const PEEL_DIRECTIONS = ['ltr', 'rtl', 'ltr'];
const STRIP_COUNT = 20;
const STRIP_STAGGER = 26; // ms between each strip's animation start
const STRIP_DURATION = 640; // ms, matches .wrap-strip transition duration

// 邮票齿孔轮廓：四条边各打若干圆形缺口，用真实像素尺寸生成，套在 stage 外层
// clip-path 一次性裁掉整叠纸的轮廓，里面的每一层/每一条自然都会被裁成邮票状
function stampClipPath(width, height) {
  const r = 8;
  const nx = Math.max(4, Math.round(width / 24));
  const ny = Math.max(4, Math.round(height / 24));
  const stepX = width / nx;
  const stepY = height / ny;
  const parts = [];
  const pushCircle = (cx, cy) => {
    parts.push(`M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`);
  };
  for (let i = 0; i < nx; i++) {
    const pos = (i + 0.5) * stepX;
    pushCircle(pos, 0);
    pushCircle(pos, height);
  }
  for (let i = 0; i < ny; i++) {
    const pos = (i + 0.5) * stepY;
    pushCircle(0, pos);
    pushCircle(width, pos);
  }
  const d = `M0,0 H${width} V${height} H0 Z ${parts.join(' ')}`;
  return `path(evenodd, "${d}")`;
}

export function renderUnwrap(root, onNext) {
  const stage = document.createElement('div');
  stage.className = 'wrap-stage';
  root.appendChild(stage);

  function applyStampShape() {
    const rect = stage.getBoundingClientRect();
    stage.style.clipPath = stampClipPath(rect.width, rect.height);
  }
  applyStampShape();
  window.addEventListener('resize', applyStampShape);

  const hint = document.createElement('div');
  hint.className = 'wrap-hint';
  hint.textContent = '一层一层，轻轻拨开';
  root.appendChild(hint);

  let musicStarted = false;
  let peeledCount = 0;

  LAYER_STYLES.forEach((style, i) => {
    const layer = document.createElement('div');
    layer.className = 'wrap-layer';
    layer.style.background = style.bg;
    layer.style.zIndex = String(LAYER_STYLES.length - i);
    layer.textContent = style.label;
    const direction = PEEL_DIRECTIONS[i % PEEL_DIRECTIONS.length];
    layer.addEventListener('click', () => {
      if (layer.classList.contains('peeling')) return;
      layer.classList.add('peeling');

      const strips = [];
      const sparks = [];
      for (let s = 0; s < STRIP_COUNT; s++) {
        const strip = document.createElement('div');
        strip.className = 'wrap-layer wrap-strip';
        strip.style.background = style.bg;
        strip.style.zIndex = layer.style.zIndex;
        const leftPct = (s / STRIP_COUNT) * 100;
        const rightPct = 100 - ((s + 1) / STRIP_COUNT) * 100;
        strip.style.clipPath = `inset(0 ${rightPct}% 0 ${leftPct}%)`;
        // 锚点在每条的"起始边"，从左到右揭开时锚在左边，反之锚在右边
        const pivotPct = direction === 'ltr' ? leftPct : 100 - rightPct;
        strip.style.transformOrigin = `${pivotPct}% 50%`;
        const order = direction === 'ltr' ? s : STRIP_COUNT - 1 - s;
        strip.style.transitionDelay = `${order * STRIP_STAGGER}ms`;
        stage.appendChild(strip);
        strips.push(strip);

        // 卷边处跟随波浪飘出的金色碎光，呼应"用粒子"的手感
        const spark = document.createElement('div');
        spark.className = 'peel-spark';
        const size = 3 + Math.random() * 3;
        spark.style.width = `${size}px`;
        spark.style.height = `${size}px`;
        spark.style.left = `${pivotPct}%`;
        spark.style.top = `${15 + Math.random() * 65}%`;
        const dx = (direction === 'ltr' ? 1 : -1) * (20 + Math.random() * 45);
        const dy = -35 - Math.random() * 55;
        spark.style.setProperty('--spark-end', `translate(${dx}px, ${dy}px)`);
        spark.style.animationDuration = '750ms';
        spark.style.animationDelay = `${order * STRIP_STAGGER}ms`;
        stage.appendChild(spark);
        sparks.push(spark);
      }
      layer.style.visibility = 'hidden';

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          strips.forEach((s) => s.classList.add(direction === 'ltr' ? 'strip-curl-ltr' : 'strip-curl-rtl'));
        });
      });

      if (!musicStarted) {
        musicStarted = true;
        playAmbientChime();
      }

      const totalTime = STRIP_DURATION + STRIP_COUNT * STRIP_STAGGER;
      setTimeout(() => {
        strips.forEach((s) => s.remove());
        sparks.forEach((s) => s.remove());
        layer.classList.add('peeled');
        peeledCount += 1;
        if (peeledCount === LAYER_STYLES.length) {
          hint.textContent = '';
          stage.style.opacity = '0';
          stage.style.transition = 'opacity 0.6s ease';
          // 撕完直接进入下一幕，不再需要额外点一下
          setTimeout(onNext, 700);
        }
      }, totalTime);
    });
    stage.appendChild(layer);
  });

  return function cleanup() {
    window.removeEventListener('resize', applyStampShape);
  };
}
