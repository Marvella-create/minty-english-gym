// Conversation Mode: role-play chat with an AI tutor, phrase extraction,
// and automatic session-file generation.
//
// AI calls go through OpenRouter's OpenAI-compatible chat/completions API
// (https://openrouter.ai/api/v1/chat/completions), which supports direct
// browser requests. Default model: anthropic/claude-sonnet-4.6.
//
// Security note: this app is static (no server), so there is nowhere safe
// to hold a shared API key or a GitHub write token. Instead:
//   - each learner enters their OWN OpenRouter API key, which is saved only
//     in their own browser's localStorage and sent only to the endpoint
//     they chose;
//   - "Generate Session File" never writes to GitHub automatically — it
//     offers a JSON file download that the learner reviews and commits
//     themselves, the same way the other data/ files were added.

import { getDueReviews } from './review.js';

const SETTINGS_KEY = 'minty-ai-settings';
// Bumped when the AI provider/endpoint shape changes (e.g. the Anthropic ->
// OpenRouter switch), so settings saved under the old shape (old endpoint,
// old-style key) are discarded instead of silently overriding the new
// defaults and causing confusing "Failed to fetch" errors.
const SETTINGS_VERSION = 2;

const TUTOR_PROMPT_TEMPLATE =
  'You are a conversation partner for an English learner.\n' +
  'Scenario: {{scenario}}. Target phrases: {{phrases}}.\n' +
  'Reply with ONE short turn: a single brief sentence (max 15 words) that uses one ' +
  'target phrase and ends with a question.\n' +
  "Never write the learner's line. Never break character.";

const DEFAULT_SCENARIO = 'A casual, everyday conversation';
const FALLBACK_PHRASES_TEXT = 'everyday English expressions';
// Small on purpose: physically caps the reply at roughly one short turn so
// the model can't wander into a multi-turn, both-sides dialogue, or pad out
// a single turn into several long sentences.
const TUTOR_MAX_TOKENS = 50;

function buildTutorPrompt(scenario, phrasesText) {
  return TUTOR_PROMPT_TEMPLATE.replace('{{scenario}}', scenario).replace('{{phrases}}', phrasesText);
}

// Prefers phrases due for spaced-repetition review so Conversation Mode
// reinforces what the learner actually needs practice with; falls back to a
// random sample of the whole phrase bank otherwise.
function pickTargetPhrases(phraseBank, count = 3) {
  if (!phraseBank || phraseBank.length === 0) return [];
  const due = getDueReviews(phraseBank);
  const pool = due.length > 0 ? due : phraseBank;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((p) => p.phrase);
}

const EXTRACTION_PROMPT =
  'Review the conversation transcript below and pick out useful English ' +
  'phrases or idioms that were used. Respond with ONLY a JSON array, no ' +
  'other text, in this exact shape: ' +
  '[{"phrase":"...","meaning":"...","example":"..."}]';

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
    if (!saved || saved.version !== SETTINGS_VERSION) return {};
    return saved;
  } catch {
    return {};
  }
}

function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings, version: SETTINGS_VERSION }));
}

async function callAI(settings, systemPrompt, messages, maxTokens = 1024) {
  const res = await fetch(settings.endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${settings.apiKey}`,
      // Optional OpenRouter attribution headers — harmless to include, safe to omit.
      'x-title': 'Minty English Gym'
    },
    body: JSON.stringify({
      model: settings.model,
      max_tokens: maxTokens,
      // Cuts the reply off if the model tries to keep going and simulate the
      // learner's side of the conversation, on top of the "ONE short turn"
      // instruction in the system prompt.
      stop: maxTokens <= 120 ? ['\nLearner:', '\nYou:', '\nStudent:'] : undefined,
      messages: [{ role: 'system', content: systemPrompt }, ...messages]
    })
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`AI request failed (${res.status}): ${body.slice(0, 200)}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

// Belt-and-suspenders on top of max_tokens/stop: if the model still slips
// past those and keeps going into a second turn (its own follow-up line, or
// a simulated learner reply), cut it back down to the first turn.
function sanitizeTutorReply(text) {
  const cutPatterns = [/\n\s*(you|learner|student)\s*:/i, /\n\n/];
  let result = text.trim();
  for (const pattern of cutPatterns) {
    const match = result.match(pattern);
    if (match) result = result.slice(0, match.index).trim();
  }
  return result;
}

// fetch() throws a bare "Failed to fetch" for any network-level failure
// (bad URL, no connection, CORS rejection) with no further detail, which
// isn't actionable on its own — point the learner at the likely causes.
function describeAIError(err) {
  if (err instanceof TypeError) {
    return 'Could not reach the AI endpoint. Double-check the Endpoint URL in AI settings and your internet connection.';
  }
  return err.message;
}

export function initConversationMode({
  settingsForm,
  endpointInput,
  apiKeyInput,
  modelInput,
  settingsStatus,
  scenarioInput,
  startButton,
  chatLog,
  chatForm,
  chatInput,
  extractButton,
  extractedList,
  generateButton,
  downloadArea,
  phraseBank = []
}) {
  const history = [];
  let extractedPhrases = [];
  // Picked once the conversation actually starts and reused for every turn,
  // so the scenario/target phrases stay consistent for the whole chat.
  let targetPhrases = null;

  const saved = loadSettings();
  if (saved.endpoint) endpointInput.value = saved.endpoint;
  if (saved.apiKey) apiKeyInput.value = saved.apiKey;
  if (saved.model) modelInput.value = saved.model;

  function currentSettings() {
    return {
      endpoint: endpointInput.value.trim(),
      apiKey: apiKeyInput.value.trim(),
      model: modelInput.value.trim()
    };
  }

  function appendMessage(role, text) {
    const div = document.createElement('div');
    div.className = `chat-message chat-${role}`;
    div.textContent = text;
    chatLog.appendChild(div);
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  // Locks in the scenario and target phrases on the first turn (whichever
  // comes first: "Start Conversation" or the learner just typing) and
  // builds the system prompt from them. Returns the same prompt on every
  // later call so the roleplay stays consistent for the rest of the chat.
  function ensureStarted() {
    if (targetPhrases === null) {
      targetPhrases = pickTargetPhrases(phraseBank);
      if (scenarioInput) scenarioInput.disabled = true;
      if (startButton) startButton.disabled = true;
    }
    const scenario = (scenarioInput?.value.trim()) || DEFAULT_SCENARIO;
    const phrasesText = targetPhrases.length ? targetPhrases.join(', ') : FALLBACK_PHRASES_TEXT;
    return buildTutorPrompt(scenario, phrasesText);
  }

  settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    saveSettings(currentSettings());
    settingsStatus.textContent = 'Settings saved to this browser only.';
  });

  if (startButton) {
    startButton.addEventListener('click', async () => {
      if (targetPhrases !== null) return; // conversation already under way

      const settings = currentSettings();
      if (!settings.endpoint || !settings.apiKey || !settings.model) {
        settingsStatus.textContent = 'Please fill in and save your AI settings first.';
        return;
      }

      const systemPrompt = ensureStarted();
      // Not shown in the chat log — it's a hidden cue telling the AI to open
      // the scene, not something the learner said.
      history.push({ role: 'user', content: 'Begin the roleplay.' });

      try {
        const reply = sanitizeTutorReply(await callAI(settings, systemPrompt, history, TUTOR_MAX_TOKENS));
        history.push({ role: 'assistant', content: reply });
        appendMessage('assistant', reply);
      } catch (err) {
        console.error(err);
        appendMessage('assistant', `⚠️ ${describeAIError(err)}`);
      }
    });
  }

  chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;

    const settings = currentSettings();
    if (!settings.endpoint || !settings.apiKey || !settings.model) {
      settingsStatus.textContent = 'Please fill in and save your AI settings first.';
      return;
    }

    const systemPrompt = ensureStarted();

    appendMessage('user', text);
    history.push({ role: 'user', content: text });
    chatInput.value = '';
    chatInput.disabled = true;

    try {
      const reply = sanitizeTutorReply(await callAI(settings, systemPrompt, history, TUTOR_MAX_TOKENS));
      history.push({ role: 'assistant', content: reply });
      appendMessage('assistant', reply);
    } catch (err) {
      console.error(err);
      appendMessage('assistant', `⚠️ ${describeAIError(err)}`);
    } finally {
      chatInput.disabled = false;
      chatInput.focus();
    }
  });

  extractButton.addEventListener('click', async () => {
    const settings = currentSettings();
    if (!settings.endpoint || !settings.apiKey || !settings.model) {
      settingsStatus.textContent = 'Please fill in and save your AI settings first.';
      return;
    }
    if (history.length === 0) {
      extractedList.innerHTML = '<li>Have a conversation first, then extract phrases from it.</li>';
      return;
    }

    extractedList.innerHTML = '<li>Extracting phrases...</li>';
    const transcript = history.map((m) => `${m.role}: ${m.content}`).join('\n');

    try {
      const raw = await callAI(settings, EXTRACTION_PROMPT, [{ role: 'user', content: transcript }]);
      const parsed = JSON.parse(raw);
      extractedPhrases = Array.isArray(parsed) ? parsed : [];

      extractedList.innerHTML = extractedPhrases.length
        ? extractedPhrases
            .map((p) => `<li><strong>${p.phrase}</strong> — ${p.meaning}</li>`)
            .join('')
        : '<li>No new phrases were found in this conversation.</li>';
    } catch (err) {
      console.error(err);
      extractedList.innerHTML = `<li>⚠️ Could not extract phrases: ${describeAIError(err)}</li>`;
    }
  });

  generateButton.addEventListener('click', () => {
    if (extractedPhrases.length === 0) {
      downloadArea.innerHTML = '<p>Extract phrases first, then generate a session file.</p>';
      return;
    }

    const now = new Date();
    const session = {
      id: now.getTime(),
      title: `Conversation Session — ${now.toISOString().slice(0, 10)}`,
      date: now.toISOString().slice(0, 10),
      topic: 'AI conversation practice',
      objectives: [
        'Practice free-form conversation with an AI tutor',
        'Review phrases discovered during the conversation'
      ],
      phrases: extractedPhrases.map((p) => p.phrase),
      notes: 'Auto-generated by Conversation Mode. Review before adding to data/sessions/.',
      quiz: extractedPhrases.slice(0, 4).map((p, i, arr) => ({
        phraseId: null,
        question: `Which phrase means: "${p.meaning}"?`,
        choices: arr.map((c) => c.phrase),
        answer: i
      }))
    };

    const blob = new Blob([JSON.stringify(session, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const filename = `session-${now.getTime()}.json`;

    downloadArea.innerHTML = `
      <p>Session file ready. Review it, then add it to <code>data/sessions/</code> and commit it —
      this app never writes to GitHub on its own.</p>
      <a href="${url}" download="${filename}" class="download-link">Download ${filename}</a>
    `;
  });
}
