// App entry point: loads data, renders the phrase bank and session info,
// and wires up the quiz and progress dashboard.

import { renderQuiz } from './quiz.js';
import { renderDashboard } from './dashboard.js';
import { ensureProgressSeeded } from './storage.js';

function renderPhraseList(phraseBank) {
  const list = document.getElementById('phrase-list');
  if (!list) return;

  list.innerHTML = '';
  phraseBank.forEach((p) => {
    const li = document.createElement('li');
    li.innerHTML = `<strong>${p.phrase}</strong> — ${p.meaning}<br><em>${p.example}</em>`;
    list.appendChild(li);
  });
}

function renderSessionInfo(session) {
  const el = document.getElementById('session-info');
  if (!el) return;

  el.innerHTML = `
    <h2>${session.title}</h2>
    <p><strong>Topic:</strong> ${session.topic}</p>
    <ul>${session.objectives.map((o) => `<li>${o}</li>`).join('')}</ul>
  `;
}

async function init() {
  const phraseListEl = document.getElementById('phrase-list');
  const sessionEl = document.getElementById('session-info');
  const quizBody = document.getElementById('quiz-body');

  try {
    const [phraseRes, sessionRes] = await Promise.all([
      fetch('data/phrase-bank.json'),
      fetch('data/sessions/session001.json'),
      ensureProgressSeeded()
    ]);

    if (!phraseRes.ok) throw new Error(`Failed to load phrase-bank.json (${phraseRes.status})`);
    if (!sessionRes.ok) throw new Error(`Failed to load session001.json (${sessionRes.status})`);

    const phraseBank = await phraseRes.json();
    const session = await sessionRes.json();

    renderPhraseList(phraseBank);
    renderSessionInfo(session);

    renderQuiz({
      session,
      container: quizBody,
      progressFill: document.getElementById('quiz-progress-fill')
    });

    const dashboardOptions = {
      container: document.getElementById('dashboard-stats'),
      chartsContainer: document.getElementById('dashboard-charts'),
      streakBadge: document.getElementById('streak-badge'),
      phraseBank
    };
    renderDashboard(dashboardOptions);

    // Refresh the dashboard whenever the quiz finishes and updates progress.
    document.addEventListener('minty:progress-updated', () => {
      renderDashboard(dashboardOptions);
    });
  } catch (err) {
    console.error(err);
    if (phraseListEl) phraseListEl.innerHTML = '<li>Could not load phrases. Please try again later.</li>';
    if (sessionEl) sessionEl.innerHTML = '<p>Could not load session data.</p>';
    if (quizBody) quizBody.innerHTML = '<p>Could not load the quiz.</p>';
  }
}

document.addEventListener('DOMContentLoaded', init);
