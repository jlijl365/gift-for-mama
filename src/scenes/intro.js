export function renderIntro(root, onNext, opts = {}) {
  const titleText = opts.title || '有一份礼物，为你准备了很久';
  const buttonText = opts.buttonText || '开启礼物';
  const bg = document.createElement('div');
  bg.className = 'mystery-bg';
  for (let i = 0; i < 30; i++) {
    const s = document.createElement('div');
    s.className = 'spark';
    const size = 2 + Math.random() * 3;
    s.style.width = `${size}px`;
    s.style.height = `${size}px`;
    s.style.left = `${Math.random() * 100}%`;
    s.style.top = `${Math.random() * 100}%`;
    s.style.animationDelay = `${Math.random() * 3}s`;
    bg.appendChild(s);
  }
  root.appendChild(bg);

  const title = document.createElement('div');
  title.className = 'gift-title';
  title.textContent = titleText;
  root.appendChild(title);

  const btn = document.createElement('button');
  btn.className = 'gold-button';
  btn.textContent = buttonText;
  btn.addEventListener('click', onNext, { once: true });
  root.appendChild(btn);
}
