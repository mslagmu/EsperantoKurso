import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'config.json');

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const BATCH_SIZE = 30;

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

async function translateBatchWithGemini(texts, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const prompt = [
    'You are translating an Esperanto course ("La Verda Smeraldo", Assimil-Noir method) from French into natural English.',
    'STRICT RULES:',
    '1. Translate ONLY the French explanations, French dialogue translations, French exercise prompts, and Markdown headings/text into English.',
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

/**
 * Collecte toutes les chaînes uniques à traduire, traduit celles absentes du cache par lots.
 */
async function translateStringsIncremental(uniqueStrings, cache, cachePath, apiKey) {
  const missing = uniqueStrings.filter((s) => s && !cache[sha256(s)]);
  console.log(`🔍 ${uniqueStrings.length} chaînes uniques · ${uniqueStrings.length - missing.length} en cache · ${missing.length} à traduire.`);

  for (let i = 0; i < missing.length; i += BATCH_SIZE) {
    const batch = missing.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(missing.length / BATCH_SIZE);
    process.stdout.write(`🌐 Lot ${batchNum}/${totalBatches} (${batch.length} textes)... `);

    const translated = await translateBatchWithGemini(batch, apiKey);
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

async function main() {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const frDir = path.resolve(ROOT_DIR, config.outputDir);
  const enDir = path.resolve(ROOT_DIR, config.enOutputDir || './data/en');
  fs.mkdirSync(enDir, { recursive: true });

  const apiKey = loadEnvKey();
  if (!apiKey) {
    console.error('❌ GEMINI_API_KEY introuvable. Définissez $env:GEMINI_API_KEY ou créez un fichier .env à la racine.');
    process.exit(1);
  }

  const cachePath = path.join(enDir, '.translation-cache.json');
  const cache = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, 'utf8')) : {};

  const frLessons = JSON.parse(fs.readFileSync(path.join(frDir, 'lessons.json'), 'utf8'));
  const frVocab = JSON.parse(fs.readFileSync(path.join(frDir, 'vocabulary.json'), 'utf8'));
  const frGuide = JSON.parse(fs.readFileSync(path.join(frDir, 'guide.json'), 'utf8'));

  // 1. Collecter toutes les chaînes françaises à traduire
  const pool = new Set();
  for (const l of frLessons.lessons) {
    if (l.titleFr) pool.add(l.titleFr);
    if (l.contextFr) pool.add(l.contextFr);
    for (const d of l.dialogue) {
      if (d.fr) pool.add(d.fr);
    }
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

  if (frGuide.pronunciationMarkdown) pool.add(frGuide.pronunciationMarkdown);
  if (frGuide.usageMarkdown) pool.add(frGuide.usageMarkdown);

  await translateStringsIncremental([...pool], cache, cachePath, apiKey);

  // 2. Reconstruire lessons.json, vocabulary.json et guide.json en anglais
  const enLessons = {
    ...frLessons,
    lang: 'en',
    generatedAt: new Date().toISOString(),
    lessons: frLessons.lessons.map((l) => ({
      ...l,
      titleFr: getTr(l.titleFr, cache),
      contextFr: getTr(l.contextFr, cache),
      dialogue: l.dialogue.map((d) => ({
        ...d,
        fr: getTr(d.fr, cache)
      })),
      vocabulary: l.vocabulary.map((v) => ({
        ...v,
        fr: getTr(v.fr, cache),
        note: getTr(v.note, cache)
      })),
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

  const enVocab = {
    ...frVocab,
    lang: 'en',
    generatedAt: new Date().toISOString(),
    entries: frVocab.entries.map((v) => ({
      ...v,
      fr: getTr(v.fr, cache),
      category: getTr(v.category, cache)
    }))
  };

  const enGuide = {
    lang: 'en',
    generatedAt: new Date().toISOString(),
    pronunciationMarkdown: getTr(frGuide.pronunciationMarkdown, cache),
    usageMarkdown: getTr(frGuide.usageMarkdown, cache)
  };

  fs.writeFileSync(path.join(enDir, 'lessons.json'), JSON.stringify(enLessons, null, 2), 'utf8');
  fs.writeFileSync(path.join(enDir, 'vocabulary.json'), JSON.stringify(enVocab, null, 2), 'utf8');
  fs.writeFileSync(path.join(enDir, 'guide.json'), JSON.stringify(enGuide, null, 2), 'utf8');

  console.log(`✅ Version anglaise générée dans ${enDir}`);
}

main().catch((err) => {
  console.error('❌ Erreur:', err.message);
  process.exit(1);
});
