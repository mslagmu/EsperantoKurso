import { escapeHtml, renderMarkdown } from './markdown.js';
import {
  toggleSecondWaveCompleted,
  updateSrsCard,
  exportProgressJson,
  importProgressJson,
  resetProgress,
  listProfiles,
  getActiveProfile,
  switchProfile,
  createProfile,
  renameProfile,
  deleteProfile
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

export function createRevisionsViewState() {
  return {
    mode: 'hub', // 'hub' | 'second-wave' | 'flashcards' | 'guide'
    swLessonId: null,
    swAnswers: {},
    swChecked: {},
    fcSessionCards: [],
    fcIndex: 0,
    fcRevealed: false,
    fcDoneCount: 0,
    fcDirection: 'fr-eo' // 'fr-eo' | 'eo-fr'
  };
}

function getDueCards(vocabEntries, progress) {
  const today = new Date().toISOString().slice(0, 10);
  const completedSet = new Set(progress.completedLessons);

  // Mots des leçons terminées, ou les 30 premiers mots si aucune leçon terminée
  const pool = completedSet.size > 0
    ? vocabEntries.filter((v) => v.lessonId && completedSet.has(v.lessonId))
    : vocabEntries.slice(0, 30);

  const due = pool.filter((v) => {
    const record = progress.srsCards[String(v.id)];
    if (!record) return true;
    return record.nextReview <= today;
  });

  return { poolCount: pool.length, due };
}

export function renderRevisionsView({
  container,
  lessonsData,
  vocabData,
  guideData,
  progress,
  viewState,
  onRerender
}) {
  const lessons = lessonsData.lessons;
  const xSystem = progress.settings?.xSystemInput !== false;

  // --- MODE : GUIDE DE PRONONCIATION ---
  if (viewState.mode === 'guide') {
    container.innerHTML = `
      <div class="pill-row">
        <button class="btn btn-sm" id="rev-back-btn" type="button">← Retour aux révisions</button>
      </div>
      <section class="card">
        <h1 class="card-title" style="color:var(--accent-emerald);">Guide de Prononciation</h1>
        <div class="md-content">${renderMarkdown(guideData.pronunciationMarkdown)}</div>
      </section>
      <section class="card">
        <h2 class="card-title" style="color:var(--accent-amber);">Méthode « La Verda Smeraldo »</h2>
        <div class="md-content">${renderMarkdown(guideData.usageMarkdown)}</div>
      </section>
    `;
    document.getElementById('rev-back-btn').addEventListener('click', () => {
      viewState.mode = 'hub';
      onRerender();
    });
    return;
  }

  // --- MODE : DEUXIÈME VAGUE (PHASE ACTIVE) ---
  if (viewState.mode === 'second-wave') {
    const lesson = lessons.find((l) => l.id === viewState.swLessonId) || lessons[0];
    const isSwDone = (progress.secondWaveCompleted || []).includes(lesson.id);

    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.85rem;">
        <button class="btn btn-sm" id="rev-back-btn" type="button">← Retour aux révisions</button>
        <button class="btn btn-sm ${isSwDone ? '' : 'btn-primary'}" id="toggle-sw-done-btn" type="button">
          ${isSwDone ? '✓ 2e Vague validée' : 'Valider la 2e Vague'}
        </button>
      </div>

      <section class="card card-hero">
        <span class="badge badge-revision">Deuxième Vague · Phase Active (FR → EO)</span>
        <h1 style="margin:0.6rem 0 0.2rem;font-size:1.25rem;">Leçon ${lesson.id} : ${escapeHtml(lesson.titleEo)}</h1>
        <p class="muted" style="margin:0;">Traduisez chaque réplique du français vers l'Espéranto.</p>
      </section>

      <section class="card">
        ${lesson.dialogue.length === 0 ? `
          <p class="muted">Cette leçon est une synthèse sans dialogue ligne par ligne.</p>
        ` : `
          <div class="diacritics-bar" aria-label="Clavier diacritiques Espéranto">
            ${DIACRITICS.map((ch) => `<button class="btn btn-sm sw-diacritic-btn" data-char="${ch}" type="button">${ch}</button>`).join('')}
          </div>
          <div class="exercise-inputs">
            ${lesson.dialogue.map((line, idx) => {
              const res = viewState.swChecked[idx];
              return `
                <div class="exercise-item ${res ? (res.ok ? 'is-ok' : 'is-ko') : ''}">
                  <div class="exercise-label">
                    ${line.speaker ? `<span class="speaker-name">${escapeHtml(line.speaker)} :</span> ` : ''}${escapeHtml(line.fr)}
                  </div>
                  <div class="exercise-input-row">
                    <input
                      class="input sw-input"
                      data-sw-idx="${idx}"
                      type="text"
                      placeholder="Traduire en Espéranto..."
                      value="${escapeHtml(viewState.swAnswers[idx] || '')}"
                    />
                    <button class="btn btn-sm sw-check-btn" data-sw-idx="${idx}" type="button">Vérifier</button>
                  </div>
                  ${res ? `
                    <div class="exercise-feedback ${res.ok ? 'ok' : 'ko'}">
                      ${res.ok ? '✓ Parfait !' : `Attendu : <strong>${escapeHtml(res.expected)}</strong>`}
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
          <div style="margin-top:1rem;">
            <button class="btn btn-primary" id="sw-check-all-btn" type="button">Vérifier tout le dialogue</button>
          </div>
        `}
      </section>
    `;

    document.getElementById('rev-back-btn').addEventListener('click', () => {
      viewState.mode = 'hub';
      onRerender();
    });

    document.getElementById('toggle-sw-done-btn').addEventListener('click', () => {
      toggleSecondWaveCompleted(lesson.id);
      onRerender();
    });

    let activeSwInput = null;
    container.querySelectorAll('.sw-input').forEach((input) => {
      input.addEventListener('focus', () => {
        activeSwInput = input;
      });
      input.addEventListener('input', () => {
        if (xSystem) {
          const pos = input.selectionStart;
          const converted = convertXSystem(input.value);
          if (converted !== input.value) {
            const diff = input.value.length - converted.length;
            input.value = converted;
            if (typeof pos === 'number') {
              input.setSelectionRange(Math.max(0, pos - diff), Math.max(0, pos - diff));
            }
          }
        }
        viewState.swAnswers[input.dataset.swIdx] = input.value;
      });
    });

    container.querySelectorAll('.sw-diacritic-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = activeSwInput || container.querySelector('.sw-input');
        if (!target) return;
        const ch = btn.dataset.char;
        const start = target.selectionStart ?? target.value.length;
        const end = target.selectionEnd ?? target.value.length;
        target.value = target.value.slice(0, start) + ch + target.value.slice(end);
        target.focus();
        target.setSelectionRange(start + ch.length, start + ch.length);
        viewState.swAnswers[target.dataset.swIdx] = target.value;
      });
    });

    container.querySelectorAll('.sw-check-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.swIdx);
        const expected = lesson.dialogue[idx].eo;
        const ok = normalizeAnswer(viewState.swAnswers[idx] || '') === normalizeAnswer(expected);
        viewState.swChecked[idx] = { ok, expected };
        onRerender();
      });
    });

    document.getElementById('sw-check-all-btn')?.addEventListener('click', () => {
      lesson.dialogue.forEach((line, idx) => {
        const ok = normalizeAnswer(viewState.swAnswers[idx] || '') === normalizeAnswer(line.eo);
        viewState.swChecked[idx] = { ok, expected: line.eo };
      });
      onRerender();
    });
    return;
  }

  // --- MODE : FLASHCARDS SRS ---
  if (viewState.mode === 'flashcards') {
    const cards = viewState.fcSessionCards;
    const current = cards[viewState.fcIndex];

    if (!current) {
      container.innerHTML = `
        <div class="pill-row">
          <button class="btn btn-sm" id="rev-back-btn" type="button">← Retour aux révisions</button>
        </div>
        <section class="card card-hero" style="text-align:center;padding:2rem 1rem;">
          <h1 class="card-title" style="color:var(--accent-emerald);">Session terminée !</h1>
          <p class="muted">Vous avez révisé ${viewState.fcDoneCount} carte(s). Votre progression SRS est sauvegardée.</p>
          <button class="btn btn-primary" id="rev-back-main" type="button">Revenir aux révisions</button>
        </section>
      `;
      document.getElementById('rev-back-btn').addEventListener('click', () => {
        viewState.mode = 'hub';
        onRerender();
      });
      document.getElementById('rev-back-main').addEventListener('click', () => {
        viewState.mode = 'hub';
        onRerender();
      });
      return;
    }

    const box = progress.srsCards[String(current.id)]?.box || 1;
    const front = viewState.fcDirection === 'fr-eo' ? current.fr : current.eo;
    const back = viewState.fcDirection === 'fr-eo' ? current.eo : current.fr;

    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.85rem;">
        <button class="btn btn-sm" id="rev-back-btn" type="button">← Quitter</button>
        <span class="muted">Carte ${viewState.fcIndex + 1} / ${cards.length} · Boîte ${box}/5</span>
      </div>

      <section class="card card-hero flashcard">
        <div class="badge badge-draft" style="margin-bottom:1rem;">Leçon ${current.lessonId || '?'} · ${escapeHtml(current.category)}</div>
        <div class="flashcard-front">${escapeHtml(front)}</div>

        ${viewState.fcRevealed ? `
          <hr class="md-hr" style="width:100%;margin:1.25rem 0;" />
          <div class="flashcard-back">${escapeHtml(back)}</div>
          <div style="display:flex;gap:0.75rem;justify-content:center;margin-top:1.5rem;flex-wrap:wrap;">
            <button class="btn" id="fc-again-btn" type="button" style="border-color:var(--accent-danger);color:var(--accent-danger);">À revoir</button>
            <button class="btn btn-primary" id="fc-good-btn" type="button">Je sais ✓</button>
          </div>
        ` : `
          <button class="btn btn-primary" id="fc-reveal-btn" type="button" style="margin-top:1.5rem;">Révéler la réponse</button>
        `}
      </section>
    `;

    document.getElementById('rev-back-btn').addEventListener('click', () => {
      viewState.mode = 'hub';
      onRerender();
    });

    document.getElementById('fc-reveal-btn')?.addEventListener('click', () => {
      viewState.fcRevealed = true;
      onRerender();
    });

    const answerCard = (known) => {
      updateSrsCard(String(current.id), known);
      viewState.fcDoneCount += 1;
      viewState.fcIndex += 1;
      viewState.fcRevealed = false;
      onRerender();
    };

    document.getElementById('fc-again-btn')?.addEventListener('click', () => answerCard(false));
    document.getElementById('fc-good-btn')?.addEventListener('click', () => answerCard(true));
    return;
  }

  // --- MODE : HUB RÉVISIONS ---
  const { poolCount, due } = getDueCards(vocabData.entries, progress);
  const completedCount = progress.completedLessons.length;
  const swCompleted = progress.secondWaveCompleted || [];
  const suggestedSwId = completedCount >= 50
    ? Math.max(1, completedCount - 49)
    : (progress.completedLessons.find((id) => !swCompleted.includes(id)) || 1);

  const swSelectableLessons = lessons.filter((l) => l.dialogue.length > 0);
  const profiles = listProfiles();
  const activeProfile = getActiveProfile() || { id: '', name: 'Aucun' };

  container.innerHTML = `
    <section class="card card-hero">
      <h1 class="card-title">Flashcards SRS (Vocabulaire)</h1>
      <p class="muted" style="margin:0 0 0.75rem;">
        ${due.length} carte(s) à réviser aujourd'hui sur ${poolCount} mots débloqués.
      </p>
      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
        <button class="btn btn-primary" id="start-fc-btn" type="button" ${due.length === 0 ? 'disabled' : ''}>
          ${due.length > 0 ? `Lancer la session (${Math.min(15, due.length)} cartes)` : 'Tout est à jour ✓'}
        </button>
        <select id="fc-dir-select" class="select-sm" aria-label="Sens des flashcards">
          <option value="fr-eo" ${viewState.fcDirection === 'fr-eo' ? 'selected' : ''}>Français → Espéranto</option>
          <option value="eo-fr" ${viewState.fcDirection === 'eo-fr' ? 'selected' : ''}>Espéranto → Français</option>
        </select>
      </div>
    </section>

    <section class="card">
      <h2 class="card-title" style="color:var(--accent-emerald);">La Deuxième Vague (Phase Active)</h2>
      <p class="muted" style="margin:0 0 0.75rem;">
        Traduisez les dialogues du français vers l'Espéranto (${swCompleted.length} / 91 validées).
        Recommandée : <strong>Leçon ${suggestedSwId}</strong>.
      </p>
      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
        <select id="sw-lesson-select" class="select-sm" style="flex:1;min-width:180px;">
          ${swSelectableLessons.map((l) => `
            <option value="${l.id}" ${l.id === suggestedSwId ? 'selected' : ''}>
              Leçon ${l.id} : ${escapeHtml(l.titleEo)} ${swCompleted.includes(l.id) ? '✓' : ''}
            </option>
          `).join('')}
        </select>
        <button class="btn btn-primary" id="start-sw-btn" type="button">Pratiquer</button>
      </div>
    </section>

    <section class="card">
      <h2 class="card-title">Guide & Méthode</h2>
      <p class="muted" style="margin:0 0 0.75rem;">Règles de prononciation (28 lettres, accent tonique) et conseils Assimil-Noir.</p>
      <button class="btn" id="open-guide-btn" type="button">Ouvrir le Guide de Prononciation</button>
    </section>

    <section class="card">
      <h2 class="card-title">Profils d'Élèves (${profiles.length})</h2>
      <p class="muted" style="margin:0 0 0.75rem;">
        Profil actif : <strong>${escapeHtml(activeProfile.name)}</strong>. Chaque élève conserve sa propre progression dans <code>localStorage</code>.
      </p>
      <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.85rem;">
        ${profiles.map((p) => `
          <button class="pill ${p.isActive ? 'active' : ''}" data-switch-profile="${escapeHtml(p.id)}" type="button">
            👤 ${escapeHtml(p.name)} (${p.completedCount}/91)
          </button>
        `).join('')}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;">
        <input id="new-profile-name" class="input" type="text" placeholder="Nom du nouvel élève..." style="flex:1;min-width:160px;" />
        <button class="btn btn-primary" id="create-profile-btn" type="button">Créer</button>
        <button class="btn" id="rename-profile-btn" type="button">Renommer actif</button>
        <button class="btn" id="delete-profile-btn" type="button" style="color:var(--accent-danger);">Supprimer actif</button>
      </div>
    </section>

    <section class="card">
      <h2 class="card-title">Sauvegarde de « ${escapeHtml(activeProfile.name)} » (localStorage)</h2>
      <p class="muted" style="margin:0 0 0.75rem;">
        Passive : <strong>${completedCount}/91</strong> · Active (2e vague) : <strong>${swCompleted.length}/91</strong> · Cartes SRS : <strong>${Object.keys(progress.srsCards).length}</strong>.
      </p>
      <div style="display:flex;flex-wrap:wrap;gap:0.6rem;">
        <button class="btn" id="export-progress-btn" type="button">Exporter JSON</button>
        <label class="btn" for="import-progress-input" style="cursor:pointer;">Importer JSON</label>
        <input id="import-progress-input" type="file" accept="application/json" hidden />
        <button class="btn" id="force-update-btn" type="button">🔄 Mettre à jour l'app (v45)</button>
        <button class="btn" id="reset-progress-btn" type="button" style="color:var(--accent-danger);">Réinitialiser</button>
      </div>
    </section>
  `;

  document.getElementById('fc-dir-select').addEventListener('change', (e) => {
    viewState.fcDirection = e.target.value;
  });

  document.getElementById('start-fc-btn').addEventListener('click', () => {
    viewState.fcSessionCards = due.slice(0, 15);
    viewState.fcIndex = 0;
    viewState.fcRevealed = false;
    viewState.fcDoneCount = 0;
    viewState.mode = 'flashcards';
    onRerender();
  });

  document.getElementById('start-sw-btn').addEventListener('click', () => {
    const sel = document.getElementById('sw-lesson-select');
    viewState.swLessonId = Number(sel.value);
    viewState.swAnswers = {};
    viewState.swChecked = {};
    viewState.mode = 'second-wave';
    onRerender();
  });

  document.getElementById('open-guide-btn').addEventListener('click', () => {
    viewState.mode = 'guide';
    onRerender();
  });

  container.querySelectorAll('[data-switch-profile]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchProfile(btn.dataset.switchProfile);
      onRerender();
    });
  });

  document.getElementById('create-profile-btn')?.addEventListener('click', () => {
    const input = document.getElementById('new-profile-name');
    const name = input?.value?.trim();
    if (!name) {
      alert('Veuillez saisir un nom de profil.');
      return;
    }
    createProfile(name);
    onRerender();
  });

  document.getElementById('rename-profile-btn')?.addEventListener('click', () => {
    const newName = prompt('Nouveau nom pour ce profil :', activeProfile.name);
    if (newName && newName.trim()) {
      renameProfile(activeProfile.id, newName.trim());
      onRerender();
    }
  });

  document.getElementById('delete-profile-btn')?.addEventListener('click', () => {
    if (confirm(`Supprimer définitivement le profil « ${activeProfile.name} » et toute sa progression ?`)) {
      deleteProfile(activeProfile.id);
      if (listProfiles().length === 0) {
        window.location.reload();
        return;
      }
      onRerender();
    }
  });

  document.getElementById('export-progress-btn').addEventListener('click', () => {
    const blob = new Blob([exportProgressJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'esperanto-pwa-progression.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('import-progress-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importProgressJson(text);
      onRerender();
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('force-update-btn')?.addEventListener('click', async () => {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    window.location.reload();
  });

  document.getElementById('reset-progress-btn').addEventListener('click', () => {
    if (confirm('Voulez-vous vraiment réinitialiser toute votre progression ?')) {
      resetProgress();
      onRerender();
    }
  });
}
