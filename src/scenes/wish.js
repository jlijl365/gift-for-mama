import { playHappyBirthday } from '../utils/audio.js';
import { saveWish } from '../utils/storage.js';

export function renderWish(root, onNext) {
  const wrap = document.createElement('div');
  wrap.style.position = 'relative';
  wrap.style.zIndex = '2';
  wrap.style.display = 'flex';
  wrap.style.flexDirection = 'column';
  wrap.style.alignItems = 'center';
  wrap.style.gap = '1.2rem';
  wrap.style.padding = '0 1rem';
  root.appendChild(wrap);

  const title = document.createElement('div');
  title.className = 'gift-title';
  title.style.animationDelay = '0.1s';
  title.textContent = '许一个愿望吧';
  wrap.appendChild(title);

  const textarea = document.createElement('textarea');
  textarea.className = 'wish-input';
  textarea.placeholder = '把你的愿望写在这里……（只有你自己看得到）';
  wrap.appendChild(textarea);

  const btn = document.createElement('button');
  btn.className = 'gold-button';
  btn.style.animationDelay = '0.2s';
  btn.textContent = '许愿';
  wrap.appendChild(btn);

  const hint = document.createElement('div');
  hint.className = 'next-hint';
  hint.style.visibility = 'hidden';
  hint.textContent = '愿望已收下，再点一下继续';
  wrap.appendChild(hint);

  playHappyBirthday();

  let wished = false;
  btn.addEventListener('click', () => {
    if (wished) {
      onNext();
      return;
    }
    saveWish(textarea.value.trim());
    wished = true;
    btn.textContent = '继续';
    hint.style.visibility = 'visible';
    textarea.disabled = true;
  });
}
