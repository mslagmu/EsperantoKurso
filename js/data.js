const cache = {
  fr: { lessons: null, vocabulary: null, guide: null },
  en: { lessons: null, vocabulary: null, guide: null },
  de: { lessons: null, vocabulary: null, guide: null },
  ru: { lessons: null, vocabulary: null, guide: null },
  it: { lessons: null, vocabulary: null, guide: null },
  es: { lessons: null, vocabulary: null, guide: null },
  pt: { lessons: null, vocabulary: null, guide: null },
  zh: { lessons: null, vocabulary: null, guide: null }
};

async function fetchJsonWithFallback(lang, file) {
  const targetLang = ['en', 'de', 'ru', 'it', 'es', 'pt', 'zh'].includes(lang) ? lang : 'fr';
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
  const l = ['en', 'de', 'ru', 'it', 'es', 'pt', 'zh'].includes(lang) ? lang : 'fr';
  if (!cache[l].lessons) {
    const { data, fallback } = await fetchJsonWithFallback(l, 'lessons.json');
    if (fallback) {
      return { ...data, _fallbackFromEn: true };
    }
    cache[l].lessons = { ...data, _fallbackFromEn: false };
  }
  return cache[l].lessons;
}

export async function getVocabularyData(lang = 'fr') {
  const l = ['en', 'de', 'ru', 'it', 'es', 'pt', 'zh'].includes(lang) ? lang : 'fr';
  if (!cache[l].vocabulary) {
    const { data, fallback } = await fetchJsonWithFallback(l, 'vocabulary.json');
    if (fallback) return data;
    cache[l].vocabulary = data;
  }
  return cache[l].vocabulary;
}

export async function getGuideData(lang = 'fr') {
  const l = ['en', 'de', 'ru', 'it', 'es', 'pt', 'zh'].includes(lang) ? lang : 'fr';
  if (!cache[l].guide) {
    const { data, fallback } = await fetchJsonWithFallback(l, 'guide.json');
    if (fallback) return data;
    cache[l].guide = data;
  }
  return cache[l].guide;
}
