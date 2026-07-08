import './style.css';
import { renderIntro } from './scenes/intro.js';
import { renderVerify } from './scenes/verify.js';
import { renderUnwrap } from './scenes/unwrap.js';
import { renderText3D } from './scenes/text3d.js';
import { renderWish } from './scenes/wish.js';
import { renderParticles } from './scenes/particles.js';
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
  const maybeCleanup = renderFn(scene, ...args);
  if (typeof maybeCleanup === 'function') currentCleanup = maybeCleanup;
}

function startFirstTime() {
  goTo(renderIntro, () => {
    goTo(renderVerify, () => {
      goTo(renderUnwrap, () => {
        goTo(renderText3D, () => {
          goTo(renderWish, () => {
            markOpened();
            goTo(renderParticles, { skipBurst: false });
          });
        });
      });
    });
  });
}

function startReturning() {
  goTo(
    renderIntro,
    () => goTo(renderParticles, { skipBurst: true }),
    { title: '欢迎回来，来看看你们的回忆', buttonText: '打开回忆盒子' }
  );
}

if (hasOpenedBefore()) {
  startReturning();
} else {
  startFirstTime();
}
