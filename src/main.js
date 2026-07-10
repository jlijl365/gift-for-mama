import './style.css';
import { renderIntro } from './scenes/intro.js';
import { renderVerify } from './scenes/verify.js';
import { renderUnwrap } from './scenes/unwrap.js';
import { renderMemory } from './scenes/memory.js';
import { hasOpenedBefore, markOpened } from './utils/storage.js';

const app = document.querySelector('#app');
let currentCleanup = null;

function goTo(renderFn, ...args) {
  if (currentCleanup) {
    currentCleanup();
    currentCleanup = null;
  }
  app.innerHTML = '';
  const scene = document.createElement('div');
  scene.className = 'scene active';
  app.appendChild(scene);
  // 双重 rAF：让浏览器先画出这一帧的淡入过渡，再执行可能很重的场景搭建逻辑，
  // 避免"切场景那一下"卡顿（重计算和 CSS 过渡挤在同一帧里）
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const maybeCleanup = renderFn(scene, ...args);
      if (typeof maybeCleanup === 'function') currentCleanup = maybeCleanup;
    });
  });
}

function startFirstTime() {
  goTo(renderIntro, () => {
    goTo(renderVerify, () => {
      goTo(renderUnwrap, () => {
        markOpened();
        goTo(renderMemory);
      });
    });
  });
}

function startReturning() {
  goTo(
    renderIntro,
    () => goTo(renderMemory),
    { title: '欢迎回来，来看看你们的回忆', buttonText: '打开回忆盒子' }
  );
}

if (hasOpenedBefore()) {
  startReturning();
} else {
  startFirstTime();
}
