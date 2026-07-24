# Minty's English Gym

A small, static, dependency-free web app for practicing everyday English phrases:
a JSON-driven phrase bank, session-based multiple-choice quizzes, spaced-repetition
review scheduling, a progress dashboard with charts, and an optional AI-powered
Conversation Mode.

No build step, no backend, no frameworks — just HTML, CSS, and ES modules that
run directly in the browser.

## Features

- **Phrase Bank** — everyday phrases with meanings and example sentences, loaded from `data/phrase-bank.json`.
- **Sessions** — topic-based lessons with objectives and a multiple-choice quiz, loaded from `data/sessions/`.
- **Interactive quiz** — one question at a time, live scoring, a progress bar, and Next/Finish navigation.
- **Spaced repetition** — every answer updates a per-phrase mastery streak and schedules the next review date, so the app can tell you what's due for review.
- **Progress dashboard** — sessions completed, quiz accuracy, phrases mastered, due reviews, study streak, and total study time, plus a weekly activity chart and an accuracy trend chart (both drawn as inline SVG, no charting library).
- **Conversation Mode** — role-play chat with an AI tutor, phrase extraction from the transcript, and one-click generation of a new session JSON file.

All progress is stored in the browser's `localStorage` — nothing is sent anywhere except the AI requests you explicitly make in Conversation Mode.

## Project structure

```
minty-english-gym/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── app.js           # entry point: fetches data, wires everything up
│   ├── storage.js        # localStorage-backed progress persistence
│   ├── review.js          # spaced-repetition scheduling
│   ├── quiz.js             # interactive quiz engine
│   ├── dashboard.js         # stats + charts
│   └── conversation.js       # AI chat, phrase extraction, session generation
└── data/
    ├── phrase-bank.json
    ├── progress.json         # seed used on a learner's first visit
    └── sessions/
        └── session001.json
```

## Running locally

This is a static site — serve the folder with any static file server and open it
in a browser. (Opening `index.html` directly via `file://` will not work, since
the JS modules and data files are loaded with `fetch`, which requires HTTP.)

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Data format

**`data/phrase-bank.json`** — array of phrases:

```json
{ "id": 1, "phrase": "I'm dragging", "meaning": "...", "example": "..." }
```

**`data/sessions/sessionNNN.json`** — a lesson with a multiple-choice quiz:

```json
{
  "id": 1,
  "title": "Session 001",
  "topic": "...",
  "objectives": ["..."],
  "quiz": [
    {
      "phraseId": 1,
      "question": "Which phrase means 'feeling tired'?",
      "choices": ["I'm dragging", "Recharge my batteries", "What's ahead?", "Comfortable in my own skin"],
      "answer": 0
    }
  ]
}
```

`phraseId` links a quiz question back to a phrase bank entry so answering it
updates that phrase's spaced-repetition schedule.

## Conversation Mode and AI keys

Conversation Mode calls [OpenRouter](https://openrouter.ai)'s OpenAI-compatible
`chat/completions` API (`https://openrouter.ai/api/v1/chat/completions`)
directly from the browser, defaulting to the `anthropic/claude-sonnet-4.6`
model. Because this is a static site with no backend:

- **Bring your own API key.** Enter your OpenRouter API key in the AI settings
  panel — it is saved only to your own browser's `localStorage` and sent only
  to the endpoint you configure. It is never committed to this repository.
- **Session files are downloads, not automatic commits.** "Generate Session
  File" produces a `session-*.json` you can review and add to
  `data/sessions/` yourself. The app never pushes to GitHub on its own —
  doing that from client-side code would require embedding a repo-write
  token that any visitor could read.

## Roadmap

- [x] JSON-driven phrase bank and sessions
- [x] Interactive multiple-choice quiz with scoring
- [x] Spaced repetition and phrase mastery tracking
- [x] Progress dashboard with charts and streaks
- [x] Conversation Mode with phrase extraction and session generation
- [ ] Flashcards with flip animation
- [ ] Multiple sessions and a session picker
- [ ] Audio pronunciation practice
