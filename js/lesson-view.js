import { escapeHtml, renderMarkdown } from './markdown.js';
import { highlightPenultimateStressHtml } from './audio.js';
import {
  toggleLessonCompleted,
  saveExerciseScore,
  updateSettings
} from './store.js';

const X_MAP = {
  cx: 'ĉ', gx: 'ĝ', hx: 'ĥ', jx: 'ĵ', sx: 'ŝ', ux: 'ŭ',
  Cx: 'Ĉ', Gx: 'Ĝ', Hx: 'Ĥ', Jx: 'Ĵ', Sx: 'Ŝ', Ux: 'Ŭ',
  CX: 'Ĉ', GX: 'Ĝ', HX: 'Ĥ', JX: 'Ĵ', SX: 'Ŝ', UX: 'Ŭ'
};

const DIACRITICS = ['ĉ', 'ĝ', 'ĥ', 'ĵ', 'ŝ', 'ŭ', 'Ĉ', 'Ĝ', 'Ĥ', 'Ĵ', 'Ŝ', 'Ŭ'];

function convertXSystem(value) {
  return value.replace(/([cghjsuCGHJSU])[xX]/g, (match) => X_MAP[match] || match);
}

function normalizeAnswer(str) {
  return String(str ?? '')
    .toLowerCase()
    .replace(/[.,!?;:«»"'()\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripMarkdownBold(str) {
  return String(str ?? '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .trim();
}

/**
 * État local du lecteur de leçon (réinitialisé au changement de leçon).
 */
export function createLessonViewState() {
  return {
    hideTranslations: false,
    revealedLines: new Set(),
    showStress: false,
    vocabOpen: false,
    answers: {},
    checkedResults: {},
    showSolutions: false,
    activeInputEl: null
  };
}

export function cleanupLessonAudio() {
  // Conservé pour compatibilité d'import
}

export function renderLessonView({
  container,
  lesson,
  totalLessons,
  progress,
  viewState,
  onSelectLesson,
  onRerender
}) {
  const isDone = progress.completedLessons.includes(lesson.id);
  const savedScore = progress.exerciseScores?.[lesson.id];
  const xSystem = progress.settings?.xSystemInput !== false;

  const renderEoText = (text) =>
    viewState.showStress ? highlightPenultimateStressHtml(text) : escapeHtml(text);

  // 1. Dialogue ou Synthèse
  let dialogueSectionHtml = '';
  if (lesson.dialogue.length > 0) {
    dialogueSectionHtml = `
      <section class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.6rem;">
          <h2 class="card-title" style="margin:0;">1. Dialogue</h2>
          <div class="toolbar" style="margin-bottom:0;">
            <button class="btn btn-sm" id="toggle-translations-btn" type="button">
              ${viewState.hideTranslations ? '👁 Afficher traductions' : '🙈 Masquer traductions'}
            </button>
            <button class="btn btn-sm ${viewState.showStress ? 'btn-primary' : ''}" id="toggle-stress-btn" type="button">
              Accent tonique
            </button>
          </div>
        </div>
        ${lesson.contextEo ? `<p class="muted"><em>${renderEoText(lesson.contextEo)}</em></p>` : ''}
        <div class="dialogue-list">
          ${lesson.dialogue.map((line, idx) => {
            const isHidden = viewState.hideTranslations && !viewState.revealedLines.has(idx);
            return `
              <div class="dialogue-row">
                <div class="dialogue-eo">
                  ${line.speaker ? `<span class="speaker-name">${escapeHtml(line.speaker)} :</span> ` : ''}${renderEoText(line.eo)}
                </div>
                <div class="dialogue-fr ${isHidden ? 'is-blurred' : ''}" data-reveal-idx="${idx}" title="${isHidden ? 'Cliquer pour révéler' : ''}">
                  ${isHidden ? 'Cliquer pour révéler la traduction' : escapeHtml(line.fr)}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    `;
  } else if (lesson.summaryMarkdown) {
    dialogueSectionHtml = `
      <section class="card">
        <h2 class="card-title">1. Synthèse de l'Enquête</h2>
        <div class="md-content">${renderMarkdown(lesson.summaryMarkdown)}</div>
      </section>
    `;
  }

  // 2. Vocabulaire (rétracté par défaut)
  let vocabSectionHtml = '';
  if (lesson.vocabulary.length > 0) {
    vocabSectionHtml = `
      <section class="card">
        <button class="collapse-toggle" id="toggle-vocab-btn" type="button" aria-expanded="${viewState.vocabOpen}">
          <h2 class="card-title" style="margin:0;">2. Vocabulaire (${lesson.vocabulary.length} mots)</h2>
          <span class="muted">${viewState.vocabOpen ? '▲ Masquer' : '▼ Afficher'}</span>
        </button>
        ${viewState.vocabOpen ? `
          <div class="vocab-list" style="margin-top:0.85rem;">
            ${lesson.vocabulary.map((v) => `
              <div class="vocab-row">
                <div class="vocab-eo-group">
                  <strong style="color:var(--accent-emerald);">${renderEoText(v.eo)}</strong>
                </div>
                <div>${escapeHtml(v.fr)}</div>
                ${v.note ? `<div class="muted">${escapeHtml(v.note)}</div>` : ''}
              </div>
            `).join('')}
          </div>
        ` : ''}
      </section>
    `;
  } else if (lesson.vocabNotesMarkdown) {
    vocabSectionHtml = `
      <section class="card">
        <button class="collapse-toggle" id="toggle-vocab-btn" type="button" aria-expanded="${viewState.vocabOpen}">
          <h2 class="card-title" style="margin:0;">2. Point sur le Vocabulaire</h2>
          <span class="muted">${viewState.vocabOpen ? '▲ Masquer' : '▼ Afficher'}</span>
        </button>
        ${viewState.vocabOpen ? `
          <div class="md-content" style="margin-top:0.85rem;">${renderMarkdown(lesson.vocabNotesMarkdown)}</div>
        ` : ''}
      </section>
    `;
  }

  // 3. Grammaire, Expressions & Prononciation
  const grammarSectionHtml = `
    ${lesson.grammarMarkdown ? `
      <section class="card">
        <h2 class="card-title">3. Points de Grammaire</h2>
        <div class="md-content">${renderMarkdown(lesson.grammarMarkdown)}</div>
      </section>
    ` : ''}
    ${lesson.expressionsMarkdown ? `
      <section class="card">
        <h2 class="card-title">Coin des Expressions</h2>
        <div class="md-content">${renderMarkdown(lesson.expressionsMarkdown)}</div>
      </section>
    ` : ''}
    ${lesson.pronunciationMarkdown ? `
      <section class="card">
        <h2 class="card-title">Focus Prononciation</h2>
        <div class="md-content">${renderMarkdown(lesson.pronunciationMarkdown)}</div>
      </section>
    ` : ''}
  `;

  // 4. Exercices & Solutions
  const prompts = lesson.exerciseItems || [];
  const solutions = lesson.solutionItems || [];
  const canAutoCheck = prompts.length > 0 && prompts.length === solutions.length;

  const exercisesSectionHtml = `
    <section class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.75rem;">
        <h2 class="card-title" style="margin:0;">4. Exercices</h2>
        ${savedScore !== undefined ? `<span class="badge badge-revision">Dernier score : ${savedScore}%</span>` : ''}
      </div>
      <div class="md-content">${renderMarkdown(lesson.exercisesMarkdown)}</div>

      <hr class="md-hr" style="margin:1rem 0;" />

      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.6rem;">
        <strong>Espace de réponse</strong>
        <label style="display:flex;align-items:center;gap:0.4rem;font-size:0.85rem;color:var(--text-secondary);cursor:pointer;">
          <input type="checkbox" id="toggle-xsystem" ${xSystem ? 'checked' : ''} />
          Conversion système-x (cx → ĉ)
        </label>
      </div>

      <div class="diacritics-bar" aria-label="Clavier diacritiques Espéranto">
        ${DIACRITICS.map((ch) => `<button class="btn btn-sm diacritic-btn" data-char="${ch}" type="button">${ch}</button>`).join('')}
      </div>

      ${prompts.length > 0 ? `
        <div class="exercise-inputs">
          ${prompts.map((prompt, idx) => {
            const res = viewState.checkedResults?.[idx];
            return `
              <div class="exercise-item ${res ? (res.ok ? 'is-ok' : 'is-ko') : ''}">
                <label class="exercise-label" for="ex-input-${idx}">${idx + 1}. ${escapeHtml(stripMarkdownBold(prompt))}</label>
                <div class="exercise-input-row">
                  <input
                    id="ex-input-${idx}"
                    class="input ex-input"
                    data-ex-idx="${idx}"
                    type="text"
                    placeholder="Votre réponse en Espéranto..."
                    value="${escapeHtml(viewState.answers[idx] || '')}"
                  />
                  ${canAutoCheck ? `
                    <button class="btn btn-sm check-line-btn" data-ex-idx="${idx}" type="button">Vérifier</button>
                  ` : ''}
                </div>
                ${res ? `
                  <div class="exercise-feedback ${res.ok ? 'ok' : 'ko'}">
                    ${res.ok ? '✓ Correct !' : `✗ Attendu : <strong>${escapeHtml(res.expected)}</strong>`}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      ` : `
        <textarea
          id="ex-free-input"
          class="input"
          rows="4"
          placeholder="Rédigez vos réponses ici (système-x actif)..."
        >${escapeHtml(viewState.answers.free || '')}</textarea>
      `}

      <div style="display:flex;flex-wrap:wrap;gap:0.6rem;margin-top:1rem;">
        ${canAutoCheck ? `<button class="btn btn-primary" id="check-exercises-btn" type="button">Vérifier tout</button>` : ''}
        <button class="btn" id="toggle-solutions-btn" type="button">
          ${viewState.showSolutions ? 'Masquer les solutions' : 'Voir les solutions officielles'}
        </button>
      </div>

      ${viewState.showSolutions ? `
        <div style="margin-top:1rem;padding-top:1rem;border-top:1px solid rgba(16,185,129,0.35);">
          <h3 class="card-title" style="color:var(--accent-emerald);">Solutions Officielles (Korektoj)</h3>
          <div class="md-content">${renderMarkdown(lesson.solutionsMarkdown)}</div>
        </div>
      ` : ''}
    </section>
  `;

  // 5. Note de l'Enquête & Deuxième Vague
  const investigationSectionHtml = `
    ${lesson.investigationNote ? `
      <section class="card">
        <h2 class="card-title" style="color:var(--accent-amber);">5. Note de l'Enquête</h2>
        <div class="md-content">${renderMarkdown(lesson.investigationNote)}</div>
      </section>
    ` : ''}
    ${lesson.secondWaveMarkdown ? `
      <section class="card card-hero">
        <h2 class="card-title" style="color:var(--accent-emerald);">La Dua Ondo (Deuxième Vague)</h2>
        <div class="md-content">${renderMarkdown(lesson.secondWaveMarkdown)}</div>
        ${lesson.secondWaveTarget ? `
          <button class="btn btn-primary" id="jump-second-wave" type="button" style="margin-top:0.75rem;">
            Réviser la Leçon ${lesson.secondWaveTarget} (Phase Active)
          </button>
        ` : ''}
      </section>
    ` : ''}
  `;

  container.innerHTML = `
    <section class="card card-hero">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
        <span class="badge ${lesson.isRevision ? 'badge-revision' : 'badge-draft'}">
          ${lesson.isRevision ? 'Révision' : `Phase ${lesson.phase}`} · ${lesson.source === 'draft' ? 'Brouillon' : 'Validée'}
        </span>
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
          <button class="btn btn-sm" id="prev-lesson-btn" type="button" ${lesson.id <= 1 ? 'disabled' : ''}>◀ Préc.</button>
          <button class="btn btn-sm" id="next-lesson-btn" type="button" ${lesson.id >= totalLessons ? 'disabled' : ''}>Suiv. ▶</button>
          <button class="btn btn-sm ${isDone ? '' : 'btn-primary'}" id="toggle-done-btn" type="button" title="${isDone ? 'Cliquer pour décocher cette leçon' : 'Marquer cette leçon comme terminée'}">
            ${isDone ? '✓ Terminée (Décocher)' : 'Marquer terminée'}
          </button>
        </div>
      </div>
      <h1 style="margin:0.65rem 0 0.2rem;font-size:1.3rem;">Leçon ${lesson.id} : ${escapeHtml(lesson.titleEo)}</h1>
      ${lesson.titleFr ? `<p class="muted" style="margin:0;">${escapeHtml(lesson.titleFr)}</p>` : ''}
    </section>

    ${dialogueSectionHtml}
    ${vocabSectionHtml}
    ${grammarSectionHtml}
    ${exercisesSectionHtml}
    ${investigationSectionHtml}
  `;

  // Navigation & actions principales
  document.getElementById('prev-lesson-btn')?.addEventListener('click', () => {
    if (lesson.id > 1) onSelectLesson(lesson.id - 1);
  });

  document.getElementById('next-lesson-btn')?.addEventListener('click', () => {
    if (lesson.id < totalLessons) onSelectLesson(lesson.id + 1);
  });

  document.getElementById('toggle-done-btn').addEventListener('click', () => {
    toggleLessonCompleted(lesson.id);
    onRerender();
  });

  // Événements Dialogue
  document.getElementById('toggle-translations-btn')?.addEventListener('click', () => {
    viewState.hideTranslations = !viewState.hideTranslations;
    viewState.revealedLines.clear();
    onRerender();
  });

  document.getElementById('toggle-stress-btn')?.addEventListener('click', () => {
    viewState.showStress = !viewState.showStress;
    onRerender();
  });

  document.getElementById('toggle-vocab-btn')?.addEventListener('click', () => {
    viewState.vocabOpen = !viewState.vocabOpen;
    onRerender();
  });

  container.querySelectorAll('[data-reveal-idx]').forEach((el) => {
    el.addEventListener('click', () => {
      if (!viewState.hideTranslations) return;
      const idx = Number(el.dataset.revealIdx);
      viewState.revealedLines.add(idx);
      onRerender();
    });
  });

  // Événements Exercices
  document.getElementById('toggle-xsystem')?.addEventListener('change', (e) => {
    updateSettings({ xSystemInput: e.target.checked });
    onRerender();
  });

  const handleInputUpdate = (el, key) => {
    if (xSystem) {
      const pos = el.selectionStart;
      const converted = convertXSystem(el.value);
      if (converted !== el.value) {
        const diff = el.value.length - converted.length;
        el.value = converted;
        if (typeof pos === 'number') {
          el.setSelectionRange(Math.max(0, pos - diff), Math.max(0, pos - diff));
        }
      }
    }
    viewState.answers[key] = el.value;
  };

  container.querySelectorAll('.ex-input').forEach((input) => {
    input.addEventListener('focus', () => {
      viewState.activeInputEl = input;
    });
    input.addEventListener('input', () => {
      handleInputUpdate(input, input.dataset.exIdx);
    });
  });

  const freeInput = document.getElementById('ex-free-input');
  if (freeInput) {
    freeInput.addEventListener('focus', () => {
      viewState.activeInputEl = freeInput;
    });
    freeInput.addEventListener('input', () => {
      handleInputUpdate(freeInput, 'free');
    });
  }

  container.querySelectorAll('.diacritic-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = viewState.activeInputEl || container.querySelector('.ex-input, #ex-free-input');
      if (!target) return;
      const ch = btn.dataset.char;
      const start = target.selectionStart ?? target.value.length;
      const end = target.selectionEnd ?? target.value.length;
      target.value = target.value.slice(0, start) + ch + target.value.slice(end);
      target.focus();
      target.setSelectionRange(start + ch.length, start + ch.length);
      const key = target.dataset.exIdx ?? 'free';
      viewState.answers[key] = target.value;
    });
  });

  const updateScoreFromChecked = () => {
    const sols = lesson.solutionItems || [];
    if (!sols.length) return;
    let correctCount = 0;
    for (let i = 0; i < sols.length; i++) {
      if (viewState.checkedResults[i]?.ok) correctCount += 1;
    }
    const pct = Math.round((correctCount / sols.length) * 100);
    saveExerciseScore(lesson.id, pct);
  };

  container.querySelectorAll('.check-line-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.exIdx);
      const sol = (lesson.solutionItems || [])[idx];
      if (sol === undefined) return;
      const expected = stripMarkdownBold(sol);
      const userVal = viewState.answers[idx] || '';
      const ok = normalizeAnswer(userVal) === normalizeAnswer(expected);
      viewState.checkedResults[idx] = { ok, expected };
      updateScoreFromChecked();
      onRerender();
    });
  });

  document.getElementById('check-exercises-btn')?.addEventListener('click', () => {
    const sols = lesson.solutionItems || [];
    sols.forEach((sol, idx) => {
      const expected = stripMarkdownBold(sol);
      const userVal = viewState.answers[idx] || '';
      const ok = normalizeAnswer(userVal) === normalizeAnswer(expected);
      viewState.checkedResults[idx] = { ok, expected };
    });
    updateScoreFromChecked();
    onRerender();
  });

  document.getElementById('toggle-solutions-btn')?.addEventListener('click', () => {
    viewState.showSolutions = !viewState.showSolutions;
    onRerender();
  });

  document.getElementById('jump-second-wave')?.addEventListener('click', () => {
    if (lesson.secondWaveTarget) {
      onSelectLesson(lesson.secondWaveTarget);
    }
  });
}
