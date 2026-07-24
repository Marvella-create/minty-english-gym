// Interactive multiple-choice quiz: one question at a time, score tracking,
// progress bar, next-question navigation, and spaced-repetition updates.

import { loadProgress, saveProgress, recordStudyActivity, addStudyTime, recordSessionCompletion } from './storage.js';
import { recordAnswer } from './review.js';

export function renderQuiz({ session, container, progressFill }) {
  const questions = session.quiz || [];
  let current = 0;
  let score = 0;
  const startTime = Date.now();

  if (questions.length === 0) {
    container.innerHTML = '<p>No quiz available for this session.</p>';
    return;
  }

  function updateProgressBar() {
    const percent = Math.round((current / questions.length) * 100);
    if (progressFill) progressFill.style.width = `${percent}%`;
  }

  function showQuestion() {
    updateProgressBar();
    const q = questions[current];

    const optionsHtml = q.choices
      .map((choice, i) => `<button class="quiz-option" data-index="${i}">${choice}</button>`)
      .join('');

    container.innerHTML = `
      <p class="quiz-meta">Question ${current + 1} of ${questions.length} &middot; Score: ${score}</p>
      <p class="quiz-question">${q.question}</p>
      <div class="quiz-options">${optionsHtml}</div>
      <p class="quiz-feedback" id="quiz-feedback"></p>
    `;

    const buttons = container.querySelectorAll('.quiz-option');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => handleAnswer(Number(btn.dataset.index), buttons));
    });
  }

  function handleAnswer(chosenIndex, buttons) {
    const q = questions[current];
    const isCorrect = chosenIndex === q.answer;
    const feedback = container.querySelector('#quiz-feedback');

    buttons.forEach((btn) => (btn.disabled = true));
    buttons[chosenIndex].classList.add(isCorrect ? 'correct' : 'incorrect');
    if (!isCorrect) buttons[q.answer].classList.add('correct');

    if (isCorrect) score += 1;
    feedback.textContent = isCorrect ? '✅ Correct!' : `❌ Correct answer: ${q.choices[q.answer]}`;

    if (q.phraseId != null) {
      recordAnswer(q.phraseId, isCorrect);
    }

    const nextBtn = document.createElement('button');
    nextBtn.textContent = current + 1 < questions.length ? 'Next Question' : 'Finish';
    nextBtn.className = 'quiz-next';
    nextBtn.addEventListener('click', () => {
      current += 1;
      if (current < questions.length) {
        showQuestion();
      } else {
        finishQuiz();
      }
    });
    container.appendChild(nextBtn);
  }

  function finishQuiz() {
    updateProgressBar();
    const percent = Math.round((score / questions.length) * 100);
    const minutesSpent = (Date.now() - startTime) / 60000;

    let progress = loadProgress();
    progress = recordStudyActivity(progress);
    progress = addStudyTime(progress, minutesSpent);
    progress = recordSessionCompletion(progress, session.id, percent);
    saveProgress(progress);

    container.innerHTML = `
      <p class="quiz-summary">🏁 Quiz complete! You scored ${score} / ${questions.length} (${percent}%).</p>
      <button class="quiz-restart">Restart Quiz</button>
    `;
    container.querySelector('.quiz-restart').addEventListener('click', () => {
      current = 0;
      score = 0;
      showQuestion();
    });

    document.dispatchEvent(new CustomEvent('minty:progress-updated'));
  }

  showQuestion();
}
