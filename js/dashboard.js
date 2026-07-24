// Renders the learner's progress dashboard from stored data.

import { loadProgress } from './storage.js';
import { getDueReviews, getMasteryLevel } from './review.js';

function average(numbers) {
  if (numbers.length === 0) return 0;
  return Math.round(numbers.reduce((sum, n) => sum + n, 0) / numbers.length);
}

export function renderDashboard({ container, streakBadge, phraseBank }) {
  const progress = loadProgress();

  const sessionsCompleted = progress.completedSessions.length;
  const quizAccuracy = average(progress.completedSessions.map((s) => s.scorePercent));
  const masteredCount = phraseBank.filter(
    (p) => getMasteryLevel(progress.phrases[p.id]) === 'mastered'
  ).length;
  const dueCount = getDueReviews(phraseBank).length;
  const studyMinutes = Math.round(progress.totalStudyTimeMinutes);

  const stats = [
    { label: 'Sessions completed', value: sessionsCompleted },
    { label: 'Quiz accuracy', value: `${quizAccuracy}%` },
    { label: 'Phrases mastered', value: `${masteredCount} / ${phraseBank.length}` },
    { label: 'Due for review', value: dueCount },
    { label: 'Current streak', value: `${progress.streak} 🔥` },
    { label: 'Total study time', value: `${studyMinutes} min` }
  ];

  container.innerHTML = stats
    .map((s) => `<div class="stat-card"><div class="stat-value">${s.value}</div><div class="stat-label">${s.label}</div></div>`)
    .join('');

  if (streakBadge) {
    streakBadge.textContent = `🔥 ${progress.streak} day streak`;
  }
}
