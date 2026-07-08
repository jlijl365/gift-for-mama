import { getMomQuizOptions, MOM_NAME } from '../utils/names.js';

const WRONG_HINTS = [
  '不对哦，再想想~',
  '她很美，但答案不是她',
  '再猜一次，答案其实很简单',
  '差一点点，再试试',
];

export function renderVerify(root, onNext) {
  const card = document.createElement('div');
  card.className = 'quiz-card';
  root.appendChild(card);

  showQuestionOne(card, onNext);
}

function showQuestionOne(card, onNext) {
  card.innerHTML = `
    <div class="quiz-question">你准备好收礼物了吗？</div>
    <div class="quiz-options">
      <button class="quiz-btn" data-v="ready">准备好了</button>
      <button class="quiz-btn" data-v="cant-wait">迫不及待</button>
    </div>
  `;
  card.querySelectorAll('.quiz-btn').forEach((btn) => {
    btn.addEventListener('click', () => showQuestionTwo(card, onNext), { once: true });
  });
}

function showQuestionTwo(card, onNext) {
  const options = getMomQuizOptions(4);
  card.innerHTML = `
    <div class="quiz-question">谁是世界上最好的妈妈？</div>
    <div class="quiz-options">
      ${options.map((name) => `<button class="quiz-btn" data-name="${name}">${name}</button>`).join('')}
    </div>
    <div class="quiz-hint"></div>
  `;
  const hint = card.querySelector('.quiz-hint');
  card.querySelectorAll('.quiz-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.name === MOM_NAME) {
        hint.textContent = '答对了 ❤';
        setTimeout(onNext, 700);
      } else {
        hint.textContent = WRONG_HINTS[Math.floor(Math.random() * WRONG_HINTS.length)];
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
        setTimeout(() => showQuestionTwo(card, onNext), 900);
      }
    }, { once: true });
  });
}
