// App entry point: loads data, renders the phrase bank and session info,
// and wires up the quiz and progress dashboard.

import { renderQuiz } from './quiz.js';
import { renderDashboard } from './dashboard.js';
import { ensureProgressSeeded } from './storage.js';
import { initConversationMode } from './conversation.js';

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

function initConversation(phraseBank) {
  initConversationMode({
    settingsForm: document.getElementById('ai-settings-form'),
    endpointInput: document.getElementById('ai-endpoint'),
    apiKeyInput: document.getElementById('ai-api-key'),
    modelInput: document.getElementById('ai-model'),
    settingsStatus: document.getElementById('ai-settings-status'),
    scenarioInput: document.getElementById('chat-scenario'),
    startButton: document.getElementById('start-conversation-button'),
    chatLog: document.getElementById('chat-log'),
    chatForm: document.getElementById('chat-form'),
    chatInput: document.getElementById('chat-input'),
    extractButton: document.getElementById('extract-button'),
    extractedList: document.getElementById('extracted-list'),
    generateButton: document.getElementById('generate-button'),
    downloadArea: document.getElementById('download-area'),
    phraseBank
  });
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
    initConversation(phraseBank);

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
    // Conversation Mode doesn't depend on the phrase bank fetch, so it can
    // still work (just without target-phrase suggestions) if that failed.
    initConversation([]);
  }
}

document.addEventListener('DOMContentLoaded', init);
