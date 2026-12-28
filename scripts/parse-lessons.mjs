import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'config.json');

/**
 * Lit la configuration et applique un éventuel override CLI (--source=drafts|validated|hybrid).
 */
function loadConfig() {
  const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
  const config = JSON.parse(raw);

  const sourceArg = process.argv.find((arg) => arg.startsWith('--source='));
  if (sourceArg) {
    const mode = sourceArg.split('=')[1];
    if (!['drafts', 'validated', 'hybrid'].includes(mode)) {
      throw new Error(`Mode source invalide: "${mode}". Attendu: drafts | validated | hybrid`);
    }
    config.lessonSourceMode = mode;
  }
  return config;
}

/**
 * Résout le chemin d'une leçon selon le mode configuré.
 */
function resolveLessonPath(lessonNum, config) {
  const pad = String(lessonNum).padStart(2, '0');
  const filename = `Lecon_${pad}.md`;
  const draftsPath = path.resolve(ROOT_DIR, config.sources.drafts, filename);
  const validatedPath = path.resolve(ROOT_DIR, config.sources.validated, filename);

  if (config.lessonSourceMode === 'validated') {
    if (!fs.existsSync(validatedPath)) {
      throw new Error(`Leçon validée introuvable: ${validatedPath}`);
    }
    return { filePath: validatedPath, source: 'validated' };
  }

  if (config.lessonSourceMode === 'hybrid') {
    if (fs.existsSync(validatedPath)) {
      return { filePath: validatedPath, source: 'validated' };
    }
    return { filePath: draftsPath, source: 'draft' };
  }

  return { filePath: draftsPath, source: 'draft' };
}

/**
 * Nettoie les marqueurs Markdown simples (**gras**, *italique*) pour les champs texte brut.
 */
function stripInlineMd(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .trim();
}

/**
 * Parse le titre principal (# ...) d'une leçon.
 */
function parseTitle(headingLine, lessonId) {
  const raw = headingLine.replace(/^#\s*/, '').trim();
  const isRevision = /r[ée]vision|revizio|resumo|epilogo/i.test(raw) || lessonId % 7 === 0 || lessonId === 91;

  // Ex: "Modèle de Leçon - 01 : Unu - La Renkonto (La Rencontre)"
  // Ex: "Leçon 50 : La Ŝanĝo (Le Changement)"
  const afterColon = raw.includes(':') ? raw.split(':').slice(1).join(':').trim() : raw;
  const parenMatch = afterColon.match(/^(.*?)\(([^()]+)\)\s*$/);

  let titleEo = afterColon;
  let titleFr = '';
  if (parenMatch) {
    titleEo = parenMatch[1].trim();
    titleFr = parenMatch[2].trim();
  }

  return { rawTitle: raw, titleEo, titleFr, isRevision };
}

/**
 * Découpe un fichier Markdown en sections H2 (## ...).
 */
function splitSections(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let h1 = '';
  const sections = [];
  let current = null;

  for (const line of lines) {
    if (!h1 && /^#\s+/.test(line)) {
      h1 = line;
      continue;
    }
    const h2Match = line.match(/^##\s+(.+)$/);
    if (h2Match) {
      if (current) sections.push(current);
      current = { heading: h2Match[1].trim(), lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (current) sections.push(current);

  return { h1, sections };
}

/**
 * Extrait les lignes d'un tableau Markdown (| Col1 | Col2 | ...).
 */
function parseMarkdownTable(lines) {
  const rows = [];
  let headerSkipped = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|')) continue;
    // Ignorer la ligne de séparation |---|---|
    if (/^\|[\s:-]+\|/.test(trimmed) && !/[a-zA-ZĉĝĥĵŝŭĈĜĤĴŜŬ0-9]/.test(trimmed)) {
      headerSkipped = true;
      continue;
    }
    const cells = trimmed
      .slice(1, trimmed.endsWith('|') ? -1 : undefined)
      .split('|')
      .map((c) => c.trim());

    if (!headerSkipped) {
      // Première ligne = en-tête du tableau
      continue;
    }
    if (cells.length >= 2 && (cells[0] || cells[1])) {
      rows.push(cells);
    }
  }
  return rows;
}

/**
 * Parse une section Dialogue.
 */
function parseDialogueSection(lines) {
  const contextLines = [];
  const tableRows = parseMarkdownTable(lines);

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('|')) continue;
    if (trimmed.startsWith('*') && trimmed.endsWith('*')) {
      contextLines.push(trimmed.slice(1, -1).trim());
    }
  }

  const dialogue = tableRows.map(([eoRaw, frRaw]) => {
    let speaker = '';
    let eo = eoRaw;
    const speakerMatch = eoRaw.match(/^\*\*(.+?)\*\*\s*:\s*(.*)$/);
    if (speakerMatch) {
      speaker = speakerMatch[1].trim();
      eo = speakerMatch[2].trim();
    } else {
      const plainSpeaker = eoRaw.match(/^([A-ZĈĜĤĴŜŬ][a-zĉĝĥĵŝŭA-ZĈĜĤĴŜŬ\s.&'-]{1,25})\s*:\s*(.*)$/);
      if (plainSpeaker) {
        speaker = plainSpeaker[1].trim();
        eo = plainSpeaker[2].trim();
      }
    }
    return {
      speaker,
      eo: stripInlineMd(eo),
      eoMd: eo,
      fr: stripInlineMd(frRaw),
      frMd: frRaw
    };
  });

  return {
    contextEo: contextLines.join(' '),
    dialogue
  };
}

/**
 * Parse une section Vocabulaire.
 */
function parseVocabularySection(lines) {
  const tableRows = parseMarkdownTable(lines);
  return tableRows.map((cells) => ({
    eo: stripInlineMd(cells[0] || ''),
    fr: stripInlineMd(cells[1] || ''),
    note: stripInlineMd(cells[2] || '')
  }));
}

/**
 * Parse les exercices ou solutions en liste d'items structurés en plus du markdown brut.
 */
function parseNumberedItems(markdown) {
  const items = [];
  const lines = markdown.split('\n');
  for (const line of lines) {
    const m = line.match(/^\s*(?:[-*]\s*)?(\d+)\.\s+(.+)$/);
    if (m) {
      items.push(m[2].trim());
    }
  }
  return items;
}

/**
 * Parse un fichier de leçon complet.
 */
function parseLessonFile(lessonNum, config) {
  const { filePath, source } = resolveLessonPath(lessonNum, config);
  const rawMd = fs.readFileSync(filePath, 'utf8');
  const { h1, sections } = splitSections(rawMd);
  const { rawTitle, titleEo, titleFr, isRevision } = parseTitle(h1, lessonNum);

  const phase = lessonNum <= 30 ? 1 : lessonNum <= 60 ? 2 : 3;
  const lesson = {
    id: lessonNum,
    slug: `lecon-${String(lessonNum).padStart(2, '0')}`,
    source,
    phase,
    isRevision,
    rawTitle,
    titleEo,
    titleFr,
    contextEo: '',
    contextFr: '',
    dialogue: [],
    summaryMarkdown: '',
    vocabulary: [],
    vocabNotesMarkdown: '',
    grammarMarkdown: '',
    expressionsMarkdown: '',
    pronunciationMarkdown: '',
    exercisesMarkdown: '',
    exerciseItems: [],
    solutionsMarkdown: '',
    solutionItems: [],
    investigationNote: '',
    secondWaveMarkdown: '',
    secondWaveTarget: lessonNum >= 50 ? lessonNum - 49 : null
  };

  for (const sec of sections) {
    const h = sec.heading.toLowerCase();
    const body = sec.lines.join('\n').trim();

    if (h.includes('dialogue') || h.includes('dialogo')) {
      const parsed = parseDialogueSection(sec.lines);
      lesson.contextEo = parsed.contextEo;
      lesson.dialogue = parsed.dialogue;
    } else if (h.includes('traduction') || h.includes('traduko')) {
      lesson.contextFr = stripInlineMd(body);
    } else if (h.includes('exercice') || h.includes('ekzerco') || h.includes('defio')) {
      lesson.exercisesMarkdown = body;
      lesson.exerciseItems = parseNumberedItems(body);
    } else if (h.includes('synthèse') || h.includes('resumo')) {
      lesson.summaryMarkdown = body;
    } else if (h.includes('vortprovizo') && !h.includes('punkto')) {
      lesson.vocabulary = parseVocabularySection(sec.lines);
    } else if (h.includes('vocabulaire') && !h.includes('point')) {
      lesson.vocabulary = parseVocabularySection(sec.lines);
    } else if (h.includes('point sur le vocabulaire') || h.includes('vortproviza punkto')) {
      lesson.vocabNotesMarkdown = body;
    } else if (h.includes('gramma') || h.includes('gramatika')) {
      lesson.grammarMarkdown = body;
    } else if (h.includes('esprimaro') && h.includes('prononc')) {
      lesson.expressionsMarkdown = body;
    } else if (h.includes('expression') || h.includes('esprimaro')) {
      lesson.expressionsMarkdown = body;
    } else if (h.includes('prononciation') || h.includes('prononca')) {
      lesson.pronunciationMarkdown = body;
    } else if (h.includes('solution') || h.includes('korektoj') || h.includes('solvoj')) {
      lesson.solutionsMarkdown = body;
      lesson.solutionItems = parseNumberedItems(body);
    } else if (h.includes('dua ondo') || h.includes('deuxième vague')) {
      lesson.secondWaveMarkdown = body;
    } else if (h.includes('enquête') || h.includes('enketo') || h.includes('commentaire') || h.includes('epilogo')) {
      lesson.investigationNote = lesson.investigationNote
        ? `${lesson.investigationNote}\n\n${body}`
        : body;
    }
  }

  return lesson;
}

/**
 * Parse Vocabulaire_Introduit.md -> tableau d'entrées lexicales.
 */
function parseGlobalVocabulary(config) {
  const vocabPath = path.resolve(ROOT_DIR, config.vocabularyPath);
  const raw = fs.readFileSync(vocabPath, 'utf8').replace(/\r\n/g, '\n');
  const rows = parseMarkdownTable(raw.split('\n'));

  return rows.map((cells, idx) => ({
    id: idx + 1,
    eo: stripInlineMd(cells[0] || ''),
    fr: stripInlineMd(cells[1] || ''),
    lessonId: parseInt(cells[2], 10) || null,
    category: stripInlineMd(cells[3] || '')
  }));
}

/**
 * Parse les guides d'introduction (Prononciation + Guide d'utilisation).
 */
function parseGuides(config) {
  const pronPath = path.resolve(ROOT_DIR, config.guidePaths.pronunciation);
  const usagePath = path.resolve(ROOT_DIR, config.guidePaths.usage);

  return {
    pronunciationMarkdown: fs.readFileSync(pronPath, 'utf8').replace(/\r\n/g, '\n').trim(),
    usageMarkdown: fs.readFileSync(usagePath, 'utf8').replace(/\r\n/g, '\n').trim()
  };
}

function main() {
  const config = loadConfig();
  const outputDir = path.resolve(ROOT_DIR, config.outputDir);
  fs.mkdirSync(outputDir, { recursive: true });

  console.log(`📚 Mode source actif : ${config.lessonSourceMode}`);

  const lessons = [];
  const warnings = [];

  for (let i = 1; i <= 91; i++) {
    const lesson = parseLessonFile(i, config);
    lessons.push(lesson);

    if (!lesson.titleEo) warnings.push(`Leçon ${i}: titre EO manquant`);
    if (!lesson.isRevision && lesson.dialogue.length === 0) {
      warnings.push(`Leçon ${i}: dialogue vide`);
    }
    if (!lesson.exercisesMarkdown) {
      warnings.push(`Leçon ${i}: section exercices vide`);
    }
    if (!lesson.solutionsMarkdown) {
      warnings.push(`Leçon ${i}: section solutions vide`);
    }
  }

  const vocabulary = parseGlobalVocabulary(config);
  const guide = parseGuides(config);

  fs.writeFileSync(
    path.join(outputDir, 'lessons.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), sourceMode: config.lessonSourceMode, count: lessons.length, lessons }, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(outputDir, 'vocabulary.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), count: vocabulary.length, entries: vocabulary }, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(outputDir, 'guide.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), ...guide }, null, 2),
    'utf8'
  );

  const draftCount = lessons.filter((l) => l.source === 'draft').length;
  const validatedCount = lessons.filter((l) => l.source === 'validated').length;
  const revisionCount = lessons.filter((l) => l.isRevision).length;

  console.log(`✅ ${lessons.length} leçons générées (${draftCount} brouillons, ${validatedCount} validées, ${revisionCount} révisions).`);
  console.log(`✅ ${vocabulary.length} entrées de vocabulaire générées.`);
  console.log(`✅ Guide de prononciation et d'utilisation généré dans ${outputDir}.`);

  if (warnings.length > 0) {
    console.warn(`⚠️ ${warnings.length} avertissement(s) détecté(s) :`);
    for (const w of warnings) console.warn(`   - ${w}`);
  } else {
    console.log('🎉 Aucune anomalie détectée sur les 91 leçons !');
  }
}

main();
