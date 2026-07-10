export function renderVerify(root, onNext) {
  const card = document.createElement('div');
  card.className = 'quiz-card';
  root.appendChild(card);

  card.innerHTML = `
    <div class="quiz-question">你准备好收礼物了吗？</div>
    <div class="quiz-options">
      <button class="quiz-btn" data-v="ready">准备好了</button>
      <button class="quiz-btn" data-v="cant-wait">迫不及待</button>
    </div>
  `;
  card.querySelectorAll('.quiz-btn').forEach((btn) => {
    btn.addEventListener('click', onNext, { once: true });
  });
}
