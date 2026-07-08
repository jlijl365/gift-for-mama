import { playAmbientChime } from '../utils/audio.js';

const LAYER_STYLES = [
  { bg: 'linear-gradient(135deg,#f4c95d,#e0a93f)', label: '一层期待' },
  { bg: 'linear-gradient(135deg,#ff9eb5,#e07793)', label: '一层想念' },
  { bg: 'linear-gradient(135deg,#c084fc,#8a5cd6)', label: '一层爱' },
];

function teddyAndFlowersSVG() {
  return `
  <svg viewBox="0 0 320 320" width="min(70vw,320px)" height="min(70vw,320px)">
    <!-- flowers -->
    <g transform="translate(60,240)">
      <line x1="0" y1="0" x2="0" y2="40" stroke="#7bc47f" stroke-width="4"/>
      ${[0,72,144,216,288].map(a=>`<ellipse cx="${8*Math.cos(a*Math.PI/180)}" cy="${-8+8*Math.sin(a*Math.PI/180)}" rx="9" ry="6" fill="#ff9eb5" transform="rotate(${a} 0 -8)"/>`).join('')}
      <circle cx="0" cy="-8" r="5" fill="#f4c95d"/>
    </g>
    <g transform="translate(255,250)">
      <line x1="0" y1="0" x2="0" y2="35" stroke="#7bc47f" stroke-width="4"/>
      ${[0,72,144,216,288].map(a=>`<ellipse cx="${7*Math.cos(a*Math.PI/180)}" cy="${-6+7*Math.sin(a*Math.PI/180)}" rx="8" ry="5" fill="#ffe9b3" transform="rotate(${a} 0 -6)"/>`).join('')}
      <circle cx="0" cy="-6" r="4" fill="#e07793"/>
    </g>
    <!-- teddy bear -->
    <g transform="translate(160,175)">
      <ellipse cx="-55" cy="-70" rx="16" ry="16" fill="#c99a6b"/>
      <ellipse cx="55" cy="-70" rx="16" ry="16" fill="#c99a6b"/>
      <ellipse cx="0" cy="10" rx="70" ry="60" fill="#dcae7e"/>
      <ellipse cx="0" cy="-55" rx="52" ry="48" fill="#dcae7e"/>
      <ellipse cx="0" cy="-45" rx="24" ry="18" fill="#f2dcbb"/>
      <circle cx="-18" cy="-58" r="5" fill="#3a2a1e"/>
      <circle cx="18" cy="-58" r="5" fill="#3a2a1e"/>
      <ellipse cx="0" cy="-40" rx="6" ry="4" fill="#3a2a1e"/>
      <path d="M -8 -34 Q 0 -28 8 -34" stroke="#3a2a1e" stroke-width="2" fill="none" stroke-linecap="round"/>
      <ellipse cx="-45" cy="15" rx="14" ry="22" fill="#dcae7e" transform="rotate(-20 -45 15)"/>
      <ellipse cx="45" cy="15" rx="14" ry="22" fill="#dcae7e" transform="rotate(20 45 15)"/>
      <ellipse cx="-24" cy="55" rx="16" ry="12" fill="#dcae7e"/>
      <ellipse cx="24" cy="55" rx="16" ry="12" fill="#dcae7e"/>
      <circle cx="0" cy="10" r="10" fill="#f2dcbb"/>
    </g>
  </svg>`;
}

export function renderUnwrap(root, onNext) {
  const stage = document.createElement('div');
  stage.className = 'wrap-stage';
  root.appendChild(stage);

  const hint = document.createElement('div');
  hint.className = 'wrap-hint';
  hint.textContent = '一层一层，轻轻拨开';
  root.appendChild(hint);

  const warm = document.createElement('div');
  warm.className = 'warm-scene';
  warm.innerHTML = teddyAndFlowersSVG();
  root.appendChild(warm);

  let musicStarted = false;
  let peeledCount = 0;

  LAYER_STYLES.forEach((style, i) => {
    const layer = document.createElement('div');
    layer.className = 'wrap-layer';
    layer.style.background = style.bg;
    layer.style.zIndex = String(LAYER_STYLES.length - i);
    layer.textContent = style.label;
    layer.addEventListener('click', () => {
      if (layer.classList.contains('peeled')) return;
      layer.classList.add('peeled');
      peeledCount += 1;
      if (!musicStarted) {
        musicStarted = true;
        playAmbientChime();
      }
      if (peeledCount === LAYER_STYLES.length) {
        hint.textContent = '';
        stage.style.opacity = '0';
        stage.style.transition = 'opacity 0.8s ease';
        warm.classList.add('show');
        const nextHint = document.createElement('div');
        nextHint.className = 'next-hint';
        nextHint.textContent = '轻触屏幕，继续';
        root.appendChild(nextHint);
        // 延迟绑定，避免这次揭开包装纸的点击事件冒泡后立刻触发跳转
        setTimeout(() => root.addEventListener('click', onNext, { once: true }), 1000);
      }
    });
    stage.appendChild(layer);
  });
}
