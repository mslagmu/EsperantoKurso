const cache = {
  fr: { lessons: null, vocabulary: null, guide: null },
  en: { lessons: null, vocabulary: null, guide: null },
  de: { lessons: null, vocabulary: null, guide: null },
  ru: { lessons: null, vocabulary: null, guide: null },
  it: { lessons: null, vocabulary: null, guide: null },
  es: { lessons: null, vocabulary: null, guide: null }
};

async function fetchJsonWithFallback(lang, file) {
  const targetLang = ['en', 'de', 'ru', 'it', 'es'].includes(lang) ? lang : 'fr';
  const url = `./data/${targetLang}/${file}`;
  const response = await fetch(url);
  if (response.ok) {
    return { data: await response.json(), fallback: false };
  }
  if (targetLang !== 'fr') {
    const frRes = await fetch(`./data/fr/${file}`);
    if (!frRes.ok) throw new Error(`Impossible de charger ${file} (${frRes.status})`);
    return { data: await frRes.json(), fallback: true };
  }
  throw new Error(`Impossible de charger ${url} (${response.status})`);
}

export async function getLessonsData(lang = 'fr') {
  const l = ['en', 'de', 'ru', 'it', 'es'].includes(lang) ? lang : 'fr';
  if (!cache[l].lessons) {
    const { data, fallback } = await fetchJsonWithFallback(l, 'lessons.json');
    cache[l].lessons = { ...data, _fallbackFromEn: fallback };
  }
  return cache[l].lessons;
}

export async function getVocabularyData(lang = 'fr') {
  const l = ['en', 'de', 'ru', 'it', 'es'].includes(lang) ? lang : 'fr';
  if (!cache[l].vocabulary) {
    const { data } = await fetchJsonWithFallback(l, 'vocabulary.json');
    cache[l].vocabulary = data;
  }
  return cache[l].vocabulary;
}

export async function getGuideData(lang = 'fr') {
  const l = ['en', 'de', 'ru', 'it', 'es'].includes(lang) ? lang : 'fr';
  if (!cache[l].guide) {
    const { data } = await fetchJsonWithFallback(l, 'guide.json');
    cache[l].guide = data;
  }
  return cache[l].guide;
}
