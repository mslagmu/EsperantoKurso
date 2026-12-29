import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'config.json');

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const BATCH_SIZE = 30;

const LANG_NAMES = {
  en: 'English',
  de: 'German',
  ru: 'Russian',
  it: 'Italian',
  es: 'Spanish',
  pt: 'Portuguese',
  zh: 'Chinese (Simplified)'
};

function loadEnvKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  const envPath = path.join(ROOT_DIR, '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^\s*GEMINI_API_KEY\s*=\s*(.+)\s*$/);
      if (m) return m[1].replace(/^["']|["']$/g, '').trim();
    }
  }
  return '';
}

function sha256(text) {
  return crypto.createHash('sha256').update(String(text)).digest('hex');
}

async function translateBatchWithGemini(texts, targetLangName, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = [
    `You are translating an Esperanto course ("La Verda Smeraldo", Assimil-Noir method) from French into natural ${targetLangName}.`,
    'STRICT RULES:',
    `1. Translate ONLY the French explanations, French dialogue translations, French exercise prompts, and Markdown headings/text into ${targetLangName}.`,
    '2. NEVER translate Esperanto words, Esperanto sentences, or Esperanto examples (e.g. "Saluton", "estas", "smeraldo", "*La Verda Smeraldo*"). Keep all Esperanto text and Markdown formatting intact.',
    '3. Keep the exact same array length and order. Return ONLY a JSON array of translated strings.',
    '',
    'Input JSON array:',
    JSON.stringify(texts)
  ].join('\n');

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  const data = await res.json();
  const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawJson) {
    throw new Error('Réponse Gemini vide ou inattendue.');
  }

  const parsed = JSON.parse(rawJson);
  if (!Array.isArray(parsed) || parsed.length !== texts.length) {
    throw new Error(`Taille de réponse inattendue (${parsed?.length} vs ${texts.length}).`);
  }
  return parsed;
}

async function translateStringsIncremental(uniqueStrings, cache, cachePath, targetLangName, apiKey) {
  const missing = uniqueStrings.filter((s) => s && !cache[sha256(s)]);
  console.log(`🔍 [${targetLangName}] ${uniqueStrings.length} chaînes · ${uniqueStrings.length - missing.length} en cache · ${missing.length} à traduire.`);

  if (missing.length > 0 && !apiKey) {
    throw new Error(`GEMINI_API_KEY requise pour traduire ${missing.length} nouvelle(s) chaîne(s) vers ${targetLangName}.`);
  }

  for (let i = 0; i < missing.length; i += BATCH_SIZE) {
    const batch = missing.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(missing.length / BATCH_SIZE);
    process.stdout.write(`🌐 [${targetLangName}] Lot ${batchNum}/${totalBatches} (${batch.length} textes)... `);

    const translated = await translateBatchWithGemini(batch, targetLangName, apiKey);
    for (let j = 0; j < batch.length; j++) {
      cache[sha256(batch[j])] = translated[j];
    }
    fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf8');
    console.log('OK');
  }
}

function getTr(text, cache) {
  if (!text) return text;
  return cache[sha256(text)] || text;
}

async function translateForLanguage(langCode, frLessons, frVocab, frGuide, pool, apiKey) {
  const langName = LANG_NAMES[langCode] || langCode;
  const outDir = path.resolve(ROOT_DIR, `./data/${langCode}`);
  fs.mkdirSync(outDir, { recursive: true });

  const cachePath = path.join(outDir, '.translation-cache.json');
  const cache = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, 'utf8')) : {};

  await translateStringsIncremental(pool, cache, cachePath, langName, apiKey);

  const outLessons = {
    ...frLessons,
    lang: langCode,
    generatedAt: new Date().toISOString(),
    lessons: frLessons.lessons.map((l) => ({
      ...l,
      titleFr: getTr(l.titleFr, cache),
      contextFr: getTr(l.contextFr, cache),
      dialogue: l.dialogue.map((d) => ({ ...d, fr: getTr(d.fr, cache) })),
      vocabulary: l.vocabulary.map((v) => ({ ...v, fr: getTr(v.fr, cache), note: getTr(v.note, cache) })),
      summaryMarkdown: getTr(l.summaryMarkdown, cache),
      vocabNotesMarkdown: getTr(l.vocabNotesMarkdown, cache),
      grammarMarkdown: getTr(l.grammarMarkdown, cache),
      expressionsMarkdown: getTr(l.expressionsMarkdown, cache),
      pronunciationMarkdown: getTr(l.pronunciationMarkdown, cache),
      exercisesMarkdown: getTr(l.exercisesMarkdown, cache),
      exerciseItems: (l.exerciseItems || []).map((item) => getTr(item, cache)),
      solutionsMarkdown: getTr(l.solutionsMarkdown, cache),
      investigationNote: getTr(l.investigationNote, cache),
      secondWaveMarkdown: getTr(l.secondWaveMarkdown, cache)
    }))
  };

  const outVocab = {
    ...frVocab,
    lang: langCode,
    generatedAt: new Date().toISOString(),
    entries: frVocab.entries.map((v) => ({
      ...v,
      fr: getTr(v.fr, cache),
      category: getTr(v.category, cache)
    }))
  };

  fs.writeFileSync(path.join(outDir, 'lessons.json'), JSON.stringify(outLessons, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'vocabulary.json'), JSON.stringify(outVocab, null, 2), 'utf8');

  // Préserver guide.json existant s'il est déjà traduit, sinon traduire via cache/Gemini
  const guidePath = path.join(outDir, 'guide.json');
  if (!fs.existsSync(guidePath)) {
    const guidePool = [frGuide.pronunciationMarkdown, frGuide.usageMarkdown].filter(Boolean);
    await translateStringsIncremental(guidePool, cache, cachePath, langName, apiKey);
    const outGuide = {
      lang: langCode,
      generatedAt: new Date().toISOString(),
      pronunciationMarkdown: getTr(frGuide.pronunciationMarkdown, cache),
      usageMarkdown: getTr(frGuide.usageMarkdown, cache)
    };
    fs.writeFileSync(guidePath, JSON.stringify(outGuide, null, 2), 'utf8');
  }

  console.log(`✅ [${langCode}] Fichiers mis à jour dans ${outDir}`);
}

async function main() {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const frDir = path.resolve(ROOT_DIR, config.outputDir);
  const apiKey = loadEnvKey();

  const langArg = process.argv.find((a) => a.startsWith('--lang='));
  const targets = langArg
    ? [langArg.split('=')[1]]
    : (config.targetLanguages || ['en', 'de', 'ru', 'it', 'es']);

  const frLessons = JSON.parse(fs.readFileSync(path.join(frDir, 'lessons.json'), 'utf8'));
  const frVocab = JSON.parse(fs.readFileSync(path.join(frDir, 'vocabulary.json'), 'utf8'));
  const frGuide = JSON.parse(fs.readFileSync(path.join(frDir, 'guide.json'), 'utf8'));

  const pool = new Set();
  for (const l of frLessons.lessons) {
    if (l.titleFr) pool.add(l.titleFr);
    if (l.contextFr) pool.add(l.contextFr);
    for (const d of l.dialogue) if (d.fr) pool.add(d.fr);
    for (const v of l.vocabulary) {
      if (v.fr) pool.add(v.fr);
      if (v.note) pool.add(v.note);
    }
    if (l.summaryMarkdown) pool.add(l.summaryMarkdown);
    if (l.vocabNotesMarkdown) pool.add(l.vocabNotesMarkdown);
    if (l.grammarMarkdown) pool.add(l.grammarMarkdown);
    if (l.expressionsMarkdown) pool.add(l.expressionsMarkdown);
    if (l.pronunciationMarkdown) pool.add(l.pronunciationMarkdown);
    if (l.exercisesMarkdown) pool.add(l.exercisesMarkdown);
    for (const item of l.exerciseItems || []) pool.add(item);
    if (l.solutionsMarkdown) pool.add(l.solutionsMarkdown);
    if (l.investigationNote) pool.add(l.investigationNote);
    if (l.secondWaveMarkdown) pool.add(l.secondWaveMarkdown);
  }
  for (const v of frVocab.entries) {
    if (v.fr) pool.add(v.fr);
    if (v.category) pool.add(v.category);
  }

  const uniquePool = [...pool];
  for (const langCode of targets) {
    await translateForLanguage(langCode, frLessons, frVocab, frGuide, uniquePool, apiKey);
  }
}

main().catch((err) => {
  console.error('❌ Erreur:', err.message);
  process.exit(1);
});
