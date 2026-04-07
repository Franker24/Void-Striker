const STORAGE_KEY = 'voidstriker_hs';

export function getHighScores() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

export function saveHighScore(name, score) {
  const scores = [...getHighScores(), { name, score, date: new Date().toLocaleDateString() }]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
  return scores;
}
