(() => {
  function initQuiz(container) {
    const questions = Array.from(container.querySelectorAll('.quiz-question'));
    const scoreEl = container.querySelector('.quiz-score');
    const resetBtn = container.querySelector('.quiz-reset');

    const updateScore = () => {
      const answered = questions.filter((q) => q.dataset.answered === 'true');
      const correct = answered.filter((q) => q.dataset.correct === 'true');
      if (scoreEl) {
        scoreEl.textContent = `คะแนน: ${correct.length} / ${questions.length}`;
      }
    };

    questions.forEach((q) => {
      const answerIdx = Number(q.dataset.answer);
      const explanation = q.dataset.explanation || '';
      const options = Array.from(q.querySelectorAll('.quiz-option'));
      const feedback = q.querySelector('.quiz-feedback');

      options.forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          if (q.dataset.answered === 'true') return;
          q.dataset.answered = 'true';
          const isCorrect = idx === answerIdx;
          q.dataset.correct = String(isCorrect);

          options.forEach((b, i) => {
            b.disabled = true;
            if (i === answerIdx) b.classList.add('is-correct');
          });
          if (!isCorrect) btn.classList.add('is-wrong');

          if (feedback) {
            feedback.textContent = `${isCorrect ? 'ถูกต้อง! ' : 'ยังไม่ตรง: '}${explanation}`;
            feedback.classList.add('is-visible');
          }
          updateScore();
        });
      });
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        questions.forEach((q) => {
          delete q.dataset.answered;
          delete q.dataset.correct;
          q.querySelectorAll('.quiz-option').forEach((b) => {
            b.disabled = false;
            b.classList.remove('is-correct', 'is-wrong');
          });
          const feedback = q.querySelector('.quiz-feedback');
          if (feedback) {
            feedback.textContent = '';
            feedback.classList.remove('is-visible');
          }
        });
        updateScore();
      });
    }

    updateScore();
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-quiz]').forEach(initQuiz);
  });
})();
