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

const SETTINGS_KEY = 'minty-ai-settings';
// Bumped when the AI provider/endpoint shape changes (e.g. the Anthropic ->
// OpenRouter switch), so settings saved under the old shape (old endpoint,
// old-style key) are discarded instead of silently overriding the new
// defaults and causing confusing "Failed to fetch" errors.
const SETTINGS_VERSION = 2;

const TUTOR_SYSTEM_PROMPT =
  'You are Minty, a friendly English conversation coach. Have a natural ' +
  'role-play conversation with the learner. Gently correct grammar mistakes ' +
  'by showing the correction in [brackets], and naturally use idiomatic ' +
  'phrases the learner could add to their phrase bank. Keep replies to 2-4 sentences.';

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

async function callAI(settings, systemPrompt, messages) {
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
      max_tokens: 1024,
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
  chatLog,
  chatForm,
  chatInput,
  extractButton,
  extractedList,
  generateButton,
  downloadArea
}) {
  const history = [];
  let extractedPhrases = [];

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

  settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    saveSettings(currentSettings());
    settingsStatus.textContent = 'Settings saved to this browser only.';
  });

  chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;

    const settings = currentSettings();
    if (!settings.endpoint || !settings.apiKey || !settings.model) {
      settingsStatus.textContent = 'Please fill in and save your AI settings first.';
      return;
    }

    appendMessage('user', text);
    history.push({ role: 'user', content: text });
    chatInput.value = '';
    chatInput.disabled = true;

    try {
      const reply = await callAI(settings, TUTOR_SYSTEM_PROMPT, history);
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
