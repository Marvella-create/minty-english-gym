// Persistent learner progress, stored in localStorage.

const STORAGE_KEY = 'minty-progress';

function defaultProgress() {
  return {
    streak: 0,
    lastStudyDate: null,
    totalStudyTimeMinutes: 0,
    completedSessions: [],
    phrases: {}
  };
}

export function loadProgress() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : defaultProgress();
  } catch (err) {
    console.error('Could not read saved progress, starting fresh.', err);
    return defaultProgress();
  }
}

export function saveProgress(progress) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

// Bumps the daily streak at most once per calendar day.
export function recordStudyActivity(progress) {
  const today = new Date().toISOString().slice(0, 10);
  if (progress.lastStudyDate === today) return progress;

  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  progress.streak = progress.lastStudyDate === yesterday ? progress.streak + 1 : 1;
  progress.lastStudyDate = today;
  return progress;
}

export function addStudyTime(progress, minutes) {
  progress.totalStudyTimeMinutes += Math.max(0, minutes);
  return progress;
}

export function recordSessionCompletion(progress, sessionId, scorePercent) {
  progress.completedSessions.push({
    sessionId,
    date: new Date().toISOString(),
    scorePercent
  });
  return progress;
}

export function getPhraseStat(progress, phraseId) {
  return progress.phrases[phraseId] || null;
}

export function setPhraseStat(progress, phraseId, stat) {
  progress.phrases[phraseId] = stat;
}
