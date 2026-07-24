// Lightweight spaced-repetition scheduling for phrase mastery.

import { loadProgress, saveProgress, getPhraseStat, setPhraseStat } from './storage.js';

const INTERVAL_DAYS_BY_STREAK = [1, 2, 4, 7, 14, 30, 60];

export function getDueReviews(phraseBank) {
  const progress = loadProgress();
  const today = new Date();

  return phraseBank.filter((phrase) => {
    const stat = getPhraseStat(progress, phrase.id);
    if (!stat) return true; // never reviewed yet
    return new Date(stat.nextReview) <= today;
  });
}

export function recordAnswer(phraseId, wasCorrect) {
  const progress = loadProgress();
  const stat = getPhraseStat(progress, phraseId) || {
    correct: 0,
    wrong: 0,
    streak: 0,
    nextReview: new Date().toISOString()
  };

  if (wasCorrect) {
    stat.correct += 1;
    stat.streak = (stat.streak || 0) + 1;
  } else {
    stat.wrong += 1;
    stat.streak = 0;
  }

  const level = Math.min(stat.streak, INTERVAL_DAYS_BY_STREAK.length - 1);
  const days = wasCorrect ? INTERVAL_DAYS_BY_STREAK[level] : 1;
  const next = new Date();
  next.setDate(next.getDate() + days);

  stat.nextReview = next.toISOString();
  stat.lastReviewed = new Date().toISOString();

  setPhraseStat(progress, phraseId, stat);
  saveProgress(progress);
  return stat;
}

export function getMasteryLevel(stat) {
  if (!stat) return 'new';
  if (stat.streak >= 5) return 'mastered';
  if (stat.streak >= 2) return 'learning';
  return 'new';
}
