let cachedLessons = null;
let cachedVocabulary = null;
let cachedGuide = null;

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Impossible de charger ${url} (${response.status})`);
  }
  return response.json();
}

export async function getLessonsData() {
  if (!cachedLessons) {
    cachedLessons = await fetchJson('./data/lessons.json');
  }
  return cachedLessons;
}

export async function getVocabularyData() {
  if (!cachedVocabulary) {
    cachedVocabulary = await fetchJson('./data/vocabulary.json');
  }
  return cachedVocabulary;
}

export async function getGuideData() {
  if (!cachedGuide) {
    cachedGuide = await fetchJson('./data/guide.json');
  }
  return cachedGuide;
}
