// Renders the learner's progress dashboard from stored data.

import { loadProgress } from './storage.js';
import { getDueReviews, getMasteryLevel } from './review.js';

function average(numbers) {
  if (numbers.length === 0) return 0;
  return Math.round(numbers.reduce((sum, n) => sum + n, 0) / numbers.length);
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Dependency-free inline SVG bar chart: sessions completed on each of the last 7 days.
function renderWeeklyActivityChart(completedSessions) {
  const today = new Date();
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }

  const counts = days.map(
    (day) => completedSessions.filter((s) => s.date.slice(0, 10) === day).length
  );
  const max = Math.max(1, ...counts);

  const width = 280;
  const height = 100;
  const barWidth = width / days.length - 8;

  const bars = counts
    .map((count, i) => {
      const barHeight = (count / max) * (height - 20);
      const x = i * (width / days.length) + 4;
      const y = height - barHeight - 16;
      const label = DAY_LABELS[new Date(days[i]).getUTCDay()];
      return `
        <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="3" class="chart-bar"></rect>
        <text x="${x + barWidth / 2}" y="${height - 2}" class="chart-axis-label" text-anchor="middle">${label}</text>
      `;
    })
    .join('');

  return `
    <div class="chart-block">
      <h3>Weekly Activity</h3>
      <svg viewBox="0 0 ${width} ${height}" class="chart-svg" role="img" aria-label="Sessions completed per day over the last week">${bars}</svg>
    </div>
  `;
}

// Dependency-free inline SVG line chart: quiz accuracy trend across recent sessions.
function renderAccuracyTrendChart(completedSessions) {
  const recent = completedSessions.slice(-10);
  if (recent.length === 0) {
    return '<div class="chart-block"><h3>Accuracy Trend</h3><p class="chart-empty">Complete a quiz to see your trend.</p></div>';
  }

  const width = 280;
  const height = 100;
  const stepX = recent.length > 1 ? width / (recent.length - 1) : 0;

  const points = recent.map((s, i) => {
    const x = recent.length > 1 ? i * stepX : width / 2;
    const y = height - (s.scorePercent / 100) * (height - 20) - 10;
    return { x, y };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
  const dots = points
    .map((p) => `<circle cx="${p.x}" cy="${p.y}" r="3" class="chart-dot"></circle>`)
    .join('');

  return `
    <div class="chart-block">
      <h3>Accuracy Trend</h3>
      <svg viewBox="0 0 ${width} ${height}" class="chart-svg" role="img" aria-label="Quiz accuracy over recent sessions">
        <polyline points="${polyline}" class="chart-line"></polyline>
        ${dots}
      </svg>
    </div>
  `;
}

function renderCharts(container, completedSessions) {
  if (!container) return;
  container.innerHTML = renderWeeklyActivityChart(completedSessions) + renderAccuracyTrendChart(completedSessions);
}

export function renderDashboard({ container, streakBadge, phraseBank, chartsContainer }) {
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

  renderCharts(chartsContainer, progress.completedSessions);
}
