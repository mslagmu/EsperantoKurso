import { getLessonsData, getVocabularyData, getGuideData } from './data.js';
import {
  loadProgress,
  getNextLessonId,
  toggleLessonCompleted,
  updateSettings,
  listProfiles,
  switchProfile,
  createProfile,
  deleteProfile
} from './store.js';
import { setLang, getLang, detectBrowserLang, t } from './i18n.js';
import { escapeHtml } from './markdown.js';
import {
  createLessonViewState,
  cleanupLessonAudio,
  renderLessonView
} from './lesson-view.js';
import {
  createRevisionsViewState,
  renderRevisionsView
} from './revisions-view.js';

const mainEl = document.getElementById('app-main');
const sidebarEl = document.getElementById('lesson-sidebar');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const toggleSidebarBtn = document.getElementById('toggle-sidebar-btn');
const networkBadge = document.getElementById('network-status');
const langDropdown = document.getElementById('lang-dropdown');
const langSelectBtn = document.getElementById('lang-select-btn');
const langMenu = document.getElementById('lang-menu');
const profileSelect = document.getElementById('profile-select');
const profileModal = document.getElementById('profile-modal');
const profileModalTitle = document.getElementById('profile-modal-title');
const profileModalBody = document.getElementById('profile-modal-body');
const themeToggleBtn = document.getElementById('toggle-theme-btn');
const installBtn = document.getElementById('install-app-btn');
const installBanner = document.getElementById('install-banner');
const dismissInstallBannerBtn = document.getElementById('dismiss-install-banner');
const navButtons = document.querySelectorAll('.nav-item');

let deferredInstallPrompt = null;

const uiState = {
  activeTab: 'lessons',
  phaseFilter: 'all', // 'all' | '1' | '2' | '3' | 'revisions'
  selectedLessonId: null,
  sidebarCollapsed: false,
  mobileSidebarOpen: false,
  lessonViewState: createLessonViewState(),
  revisionsViewState: createRevisionsViewState(),
  lexiconQuery: ''
};

function updateNetworkStatus() {
  if (!networkBadge) return;
  if (navigator.onLine) {
    networkBadge.textContent = t('onlineCache');
    networkBadge.classList.remove('is-offline');
  } else {
    networkBadge.textContent = t('offlineMode');
    networkBadge.classList.add('is-offline');
  }
}

function isFirefoxBrowser() {
  return /firefox|fxios/i.test(navigator.userAgent);
}

function applyStaticTranslations() {
  const bannerText = installBanner?.querySelector('.install-banner-content span');
  if (bannerText) {
    bannerText.innerHTML = isFirefoxBrowser() ? t('installBannerFirefox') : t('installBanner');
  }
  if (installBtn) installBtn.textContent = t('installBtn');
  const labels = ['navLessons', 'navInvestigation', 'navLexicon', 'navRevisions'];
  navButtons.forEach((btn, idx) => {
    const span = btn.querySelector('span:last-child');
    if (span && labels[idx]) span.textContent = t(labels[idx]);
  });
  updateNetworkStatus();
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !refreshing) {
      refreshing = true;
      window.location.reload();
    }
  });
  try {
    const reg = await navigator.serviceWorker.register('./sw.js');
    reg.update().catch(() => {});
  } catch (err) {
    console.warn('Service Worker non enregistré:', err);
  }
}

function renderSidebar(lessonsData, progress) {
  if (!sidebarEl) return;
  const lessons = lessonsData.lessons;
  const completedCount = progress.completedLessons.length;
  const pct = Math.round((completedCount / lessons.length) * 100);

  sidebarEl.classList.toggle('is-collapsed', uiState.sidebarCollapsed);
  sidebarEl.classList.toggle('is-open', uiState.mobileSidebarOpen);
  if (sidebarBackdrop) {
    sidebarBackdrop.hidden = !uiState.mobileSidebarOpen;
  }

  const filtered = lessons.filter((l) => {
    if (uiState.phaseFilter === 'revisions') return l.isRevision;
    if (uiState.phaseFilter === '1') return l.phase === 1;
    if (uiState.phaseFilter === '2') return l.phase === 2;
    if (uiState.phaseFilter === '3') return l.phase === 3;
    return true;
  });

  sidebarEl.innerHTML = `
    <div style="margin-bottom:0.75rem;">
      <div style="display:flex;justify-content:space-between;align-items:baseline;font-size:0.85rem;">
        <strong>${t('progression')}</strong>
        <span style="color:var(--accent-emerald);font-weight:700;">${completedCount}/${lessons.length} (${pct}%)</span>
      </div>
      <div class="progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <div class="progress-fill" style="width:${pct}%"></div>
      </div>
    </div>

    <div class="pill-row" style="gap:0.35rem;margin-bottom:0.75rem;" role="tablist" aria-label="Filter lessons">
      <button class="pill ${uiState.phaseFilter === 'all' ? 'active' : ''}" data-filter="all" type="button" style="min-height:32px;padding:0.2rem 0.55rem;font-size:0.76rem;">${t('filterAll')}</button>
      <button class="pill ${uiState.phaseFilter === '1' ? 'active' : ''}" data-filter="1" type="button" style="min-height:32px;padding:0.2rem 0.55rem;font-size:0.76rem;">1–30</button>
      <button class="pill ${uiState.phaseFilter === '2' ? 'active' : ''}" data-filter="2" type="button" style="min-height:32px;padding:0.2rem 0.55rem;font-size:0.76rem;">31–60</button>
      <button class="pill ${uiState.phaseFilter === '3' ? 'active' : ''}" data-filter="3" type="button" style="min-height:32px;padding:0.2rem 0.55rem;font-size:0.76rem;">61–91</button>
      <button class="pill ${uiState.phaseFilter === 'revisions' ? 'active' : ''}" data-filter="revisions" type="button" style="min-height:32px;padding:0.2rem 0.55rem;font-size:0.76rem;">${t('filterRev')}</button>
    </div>

    <div class="sidebar-list">
      ${filtered.map((lesson) => {
        const isDone = progress.completedLessons.includes(lesson.id);
        const isActive = uiState.activeTab === 'lessons' && uiState.selectedLessonId === lesson.id;
        return `
          <button class="lesson-card ${isDone ? 'is-done' : ''} ${isActive ? 'is-active' : ''}" data-lesson-id="${lesson.id}" type="button" style="min-height:54px;padding:0.55rem 0.7rem;">
            <span class="lesson-num" data-toggle-done-id="${lesson.id}" role="checkbox" aria-checked="${isDone}" style="width:32px;height:32px;font-size:0.85rem;">${isDone ? '✓' : String(lesson.id).padStart(2, '0')}</span>
            <span class="lesson-info">
              <div class="lesson-title-eo" style="font-size:0.88rem;">${escapeHtml(lesson.titleEo)}</div>
              <div class="lesson-title-fr" style="font-size:0.76rem;">${escapeHtml(lesson.titleFr || t('lessonLabel'))}</div>
            </span>
            ${lesson.isRevision ? `<span class="badge badge-revision">${t('revShort')}</span>` : ''}
          </button>
        `;
      }).join('')}
    </div>
  `;

  sidebarEl.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prevScroll = sidebarEl.scrollTop;
      uiState.phaseFilter = btn.dataset.filter;
      renderSidebar(lessonsData, progress);
      sidebarEl.scrollTop = prevScroll;
    });
  });

  sidebarEl.querySelectorAll('[data-toggle-done-id]').forEach((badge) => {
    badge.addEventListener('click', (e) => {
      e.stopPropagation();
      const prevScroll = sidebarEl.scrollTop;
      const id = Number(badge.dataset.toggleDoneId);
      toggleLessonCompleted(id);
      render();
      sidebarEl.scrollTop = prevScroll;
    });
  });

  sidebarEl.querySelectorAll('[data-lesson-id]').forEach((card) => {
    card.addEventListener('click', () => {
      uiState.activeTab = 'lessons';
      uiState.selectedLessonId = Number(card.dataset.lessonId);
      uiState.lessonViewState = createLessonViewState();
      uiState.mobileSidebarOpen = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
    });
  });
}

function renderLessonsTab(lessonsData, progress) {
  const lessons = lessonsData.lessons;
  if (uiState.selectedLessonId === null) {
    uiState.selectedLessonId = getNextLessonId(progress, lessons.length);
  }
  const lesson = lessons.find((l) => l.id === uiState.selectedLessonId) || lessons[0];

  renderLessonView({
    container: mainEl,
    lesson,
    totalLessons: lessons.length,
    progress,
    viewState: uiState.lessonViewState,
    onSelectLesson: (id) => {
      uiState.selectedLessonId = id;
      uiState.lessonViewState = createLessonViewState();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
    },
    onRerender: () => render()
  });
}

function renderInvestigationTab(lessonsData, progress) {
  const unlocked = lessonsData.lessons.filter(
    (l) => progress.completedLessons.includes(l.id) && l.investigationNote
  );

  mainEl.innerHTML = `
    <section class="card">
      <h1 class="card-title" style="color:var(--accent-amber);">${t('notebookTitle')}</h1>
      <p class="muted" style="margin:0;">
        ${t('notebookDesc')}
      </p>
    </section>
    ${unlocked.length === 0 ? `
      <div class="card">
        <p class="muted" style="margin:0;">${t('notebookEmpty')}</p>
      </div>
    ` : unlocked.map((l) => `
      <article class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;">
          <strong style="color:var(--accent-amber);">${t('lessonLabel')} ${l.id} — ${escapeHtml(l.titleEo)}</strong>
        </div>
        <p style="margin:0;">${escapeHtml(l.investigationNote)}</p>
      </article>
    `).join('')}
  `;
}

function renderLexiconTab(vocabData) {
  const q = uiState.lexiconQuery.trim().toLowerCase();
  const matches = q
    ? vocabData.entries.filter(
        (e) => e.eo.toLowerCase().includes(q) || e.fr.toLowerCase().includes(q)
      )
    : vocabData.entries.slice(0, 60);

  mainEl.innerHTML = `
    <section class="card">
      <h1 class="card-title">${t('lexiconTitle')} (${vocabData.count} ${t('wordsUnit')})</h1>
      <input
        id="lexicon-search"
        class="input"
        type="search"
        placeholder="${t('lexiconPlaceholder')}"
        value="${escapeHtml(uiState.lexiconQuery)}"
      />
      <p class="muted" style="margin:0.5rem 0 0;">
        ${q ? t('lexiconCount', { n: matches.length }) : t('lexiconInitial')}
      </p>
    </section>

    <div style="display:flex;flex-direction:column;gap:0.5rem;">
      ${matches.slice(0, 100).map((entry) => `
        <div class="card" style="margin-bottom:0;display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">
          <div>
            <strong style="color:var(--accent-emerald);">${escapeHtml(entry.eo)}</strong>
            <div class="muted">${escapeHtml(entry.fr)}</div>
          </div>
          <span class="badge badge-draft">L${entry.lessonId || '?'} · ${escapeHtml(entry.category)}</span>
        </div>
      `).join('')}
    </div>
  `;

  const searchInput = document.getElementById('lexicon-search');
  searchInput.addEventListener('input', (e) => {
    uiState.lexiconQuery = e.target.value;
    render();
    const restored = document.getElementById('lexicon-search');
    if (restored) {
      restored.focus();
      restored.setSelectionRange(restored.value.length, restored.value.length);
    }
  });
}

function renderProfileSelect() {
  if (!profileSelect) return;
  const profiles = listProfiles();
  if (profiles.length === 0) {
    profileSelect.innerHTML = `<option value="__new__">👤 Créer un profil...</option>`;
    return;
  }
  profileSelect.innerHTML = `
    ${profiles.map((p) => `
      <option value="${escapeHtml(p.id)}" ${p.isActive ? 'selected' : ''}>
        👤 ${escapeHtml(p.name)} (${p.completedCount}/91)
      </option>
    `).join('')}
    <option value="__new__">+ Nouveau profil...</option>
  `;
}

let firstLaunchLangPicked = false;

function showProfileStartupModal() {
  if (!profileModal || !profileModalTitle || !profileModalBody) return;
  const profiles = listProfiles();

  if (profiles.length === 0 && !firstLaunchLangPicked) {
    profileModalTitle.textContent = '🌍 Langue / Language / Sprache';
    profileModalBody.innerHTML = `
      <div class="modal-lang-grid">
        ${LANG_OPTIONS.map((o) => `
          <button class="btn modal-lang-btn ${o.code === getLang() ? 'btn-primary' : ''}" data-modal-pick-lang="${o.code}" type="button">
            ${o.flag}<span>${o.label}</span>
          </button>
        `).join('')}
      </div>
    `;
    profileModal.hidden = false;
    profileModalBody.querySelectorAll('[data-modal-pick-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.modalPickLang;
        firstLaunchLangPicked = true;
        setLang(chosen);
        renderLangDropdown(chosen);
        applyStaticTranslations();
        render();
        showProfileStartupModal();
      });
    });
    return;
  }

  if (profiles.length === 0) {
    profileModalTitle.textContent = t('welcomeTitle');
    profileModalBody.innerHTML = `
      <p class="muted" style="margin:0 0 0.85rem;">
        ${escapeHtml(t('welcomeSub'))}
      </p>
      <form id="modal-create-profile-form" style="display:flex;flex-direction:column;gap:0.75rem;">
        <input id="modal-profile-input" class="input" type="text" placeholder="${escapeHtml(t('namePlaceholder'))}" required autofocus />
        <button class="btn btn-primary" type="submit">${escapeHtml(t('startBtn'))}</button>
      </form>
    `;
  } else {
    profileModalTitle.textContent = t('whoStudies');
    profileModalBody.innerHTML = `
      <p class="muted" style="margin:0;">${escapeHtml(t('pickProfileSub'))}</p>
      <div class="modal-profile-list">
        ${profiles.map((p) => `
          <div style="display:flex;gap:0.4rem;align-items:center;">
            <button class="btn ${p.isActive ? 'btn-primary' : ''}" data-modal-pick-profile="${escapeHtml(p.id)}" type="button" style="flex:1;justify-content:space-between;">
              <span>👤 ${escapeHtml(p.name)}</span>
              <span>${p.completedCount}/91</span>
            </button>
            <button class="btn-icon" data-modal-delete-profile="${escapeHtml(p.id)}" data-profile-name="${escapeHtml(p.name)}" type="button" title="${escapeHtml(t('deleteProfileTitle'))}" aria-label="${escapeHtml(t('deleteProfileTitle'))}" style="width:38px;height:38px;color:var(--accent-danger);">🗑️</button>
          </div>
        `).join('')}
      </div>
      <hr class="md-hr" style="margin:0.75rem 0;" />
      <form id="modal-create-profile-form" style="display:flex;gap:0.5rem;">
        <input id="modal-profile-input" class="input" type="text" placeholder="${escapeHtml(t('newProfilePlaceholder'))}" style="flex:1;" />
        <button class="btn" type="submit">${escapeHtml(t('createBtn'))}</button>
      </form>
    `;
  }

  profileModal.hidden = false;

  profileModalBody.querySelectorAll('[data-modal-pick-profile]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchProfile(btn.dataset.modalPickProfile);
      profileModal.hidden = true;
      uiState.selectedLessonId = null;
      uiState.lessonViewState = createLessonViewState();
      uiState.revisionsViewState = createRevisionsViewState();
      const prof = loadProgress();
      const nextLang = resolveProfileLang(prof);
      setLang(nextLang);
      renderLangDropdown(nextLang);
      applyStaticTranslations();
      applyTheme(prof.settings?.theme);
      render();
    });
  });

  profileModalBody.querySelectorAll('[data-modal-delete-profile]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.modalDeleteProfile;
      const name = btn.dataset.profileName || '';
      if (confirm(t('confirmDeleteProfile', { name }))) {
        deleteProfile(id);
        if (listProfiles().length === 0) {
          firstLaunchLangPicked = false;
        }
        render();
        showProfileStartupModal();
      }
    });
  });

  document.getElementById('modal-create-profile-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('modal-profile-input');
    const name = input?.value?.trim();
    if (!name) return;
    const chosenLang = getLang();
    createProfile(name);
    updateSettings({ lang: chosenLang });
    profileModal.hidden = true;
    uiState.selectedLessonId = null;
    uiState.lessonViewState = createLessonViewState();
    uiState.revisionsViewState = createRevisionsViewState();
    applyTheme(loadProgress().settings?.theme);
    render();
  });
}

profileSelect?.addEventListener('change', (e) => {
  const val = e.target.value;
  if (val === '__new__') {
    const name = prompt('Nom du nouvel élève :');
    if (name && name.trim()) {
      createProfile(name.trim());
      uiState.selectedLessonId = null;
      uiState.lessonViewState = createLessonViewState();
      uiState.revisionsViewState = createRevisionsViewState();
      applyTheme(loadProgress().settings?.theme);
      render();
    } else {
      renderProfileSelect();
    }
    return;
  }
  switchProfile(val);
  uiState.selectedLessonId = null;
  uiState.lessonViewState = createLessonViewState();
  uiState.revisionsViewState = createRevisionsViewState();
  applyTheme(loadProgress().settings?.theme);
  render();
});

async function render() {
  try {
    renderProfileSelect();
    const lang = getLang();
    const [lessonsData, vocabData, guideData] = await Promise.all([
      getLessonsData(lang),
      getVocabularyData(lang),
      getGuideData(lang)
    ]);
    const progress = loadProgress();

    if (uiState.selectedLessonId === null) {
      uiState.selectedLessonId = getNextLessonId(progress, lessonsData.lessons.length);
    }

    navButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === uiState.activeTab);
    });

    renderSidebar(lessonsData, progress);

    if (uiState.activeTab === 'lessons') {
      renderLessonsTab(lessonsData, progress);
    } else if (uiState.activeTab === 'investigation') {
      renderInvestigationTab(lessonsData, progress);
    } else if (uiState.activeTab === 'lexicon') {
      renderLexiconTab(vocabData);
    } else if (uiState.activeTab === 'revisions') {
      renderRevisionsView({
        container: mainEl,
        lessonsData,
        vocabData,
        guideData,
        progress,
        viewState: uiState.revisionsViewState,
        onRerender: () => render()
      });
    }
  } catch (err) {
    mainEl.innerHTML = `
      <div class="card" style="border-color:var(--accent-danger);">
        <h2 class="card-title" style="color:var(--accent-danger);">Erreur de chargement</h2>
        <p>${escapeHtml(err.message)}</p>
      </div>
    `;
  }
}

navButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    cleanupLessonAudio(uiState.lessonViewState);
    uiState.activeTab = btn.dataset.tab;
    uiState.mobileSidebarOpen = false;
    render();
  });
});

toggleSidebarBtn?.addEventListener('click', () => {
  if (window.innerWidth < 768) {
    uiState.mobileSidebarOpen = !uiState.mobileSidebarOpen;
  } else {
    uiState.sidebarCollapsed = !uiState.sidebarCollapsed;
  }
  render();
});

sidebarBackdrop?.addEventListener('click', () => {
  uiState.mobileSidebarOpen = false;
  render();
});

window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (installBtn) {
    installBtn.hidden = false;
  }
});

installBtn?.addEventListener('click', async () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (outcome === 'accepted') {
      if (installBtn) installBtn.hidden = true;
      if (installBanner) installBanner.hidden = true;
    }
    return;
  }

  alert(
    "Pour installer l'application :\n\n" +
    "• Sur Chrome / Edge (PC ou Android) : cliquez sur l'icône d'installation dans la barre d'adresse ou le menu ⋮ → « Installer La Verda Smeraldo ».\n" +
    "• Sur iPhone / iPad (Safari) : bouton Partager → « Sur l'écran d'accueil ».\n\n" +
    "(Astuce : sur PC en local, utilisez http://localhost:8080 plutôt que 127.0.0.1 pour le déclenchement automatique.)"
  );
});

function updateInstallBannerVisibility() {
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  const isFirefox = isFirefoxBrowser();
  if (installBanner) installBanner.hidden = isStandalone;
  if (installBtn) installBtn.hidden = isStandalone || isFirefox;
}

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  if (installBtn) {
    installBtn.hidden = true;
  }
  if (installBanner) {
    installBanner.hidden = true;
  }
});

dismissInstallBannerBtn?.addEventListener('click', () => {
  if (installBanner) installBanner.hidden = true;
});

function applyTheme(theme) {
  const mode = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = mode;
  if (themeToggleBtn) {
    themeToggleBtn.textContent = mode === 'light' ? '🌙' : '☀️';
    themeToggleBtn.title = mode === 'light' ? 'Passer en mode sombre' : 'Passer en mode clair';
  }
}

themeToggleBtn?.addEventListener('click', () => {
  const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  const next = current === 'light' ? 'dark' : 'light';
  updateSettings({ theme: next });
  applyTheme(next);
});

const LANG_OPTIONS = [
  {
    code: 'fr',
    label: 'Français',
    flag: '<svg class="lang-flag" viewBox="0 0 18 12" aria-hidden="true"><rect width="6" height="12" fill="#0055A4"/><rect x="6" width="6" height="12" fill="#FFFFFF"/><rect x="12" width="6" height="12" fill="#EF4135"/></svg>'
  },
  {
    code: 'en',
    label: 'English',
    flag: '<svg class="lang-flag" viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="12" fill="#012169"/><path d="M0,0 L18,12 M18,0 L0,12" stroke="#FFFFFF" stroke-width="2.2"/><path d="M0,0 L18,12 M18,0 L0,12" stroke="#C8102E" stroke-width="1.2"/><path d="M9,0 V12 M0,6 H18" stroke="#FFFFFF" stroke-width="3.6"/><path d="M9,0 V12 M0,6 H18" stroke="#C8102E" stroke-width="2"/></svg>'
  },
  {
    code: 'de',
    label: 'Deutsch',
    flag: '<svg class="lang-flag" viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="4" fill="#000000"/><rect y="4" width="18" height="4" fill="#DD0000"/><rect y="8" width="18" height="4" fill="#FFCE00"/></svg>'
  },
  {
    code: 'ru',
    label: 'Русский',
    flag: '<svg class="lang-flag" viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="4" fill="#FFFFFF"/><rect y="4" width="18" height="4" fill="#0039A6"/><rect y="8" width="18" height="4" fill="#D52B1E"/></svg>'
  },
  {
    code: 'it',
    label: 'Italiano',
    flag: '<svg class="lang-flag" viewBox="0 0 18 12" aria-hidden="true"><rect width="6" height="12" fill="#009246"/><rect x="6" width="6" height="12" fill="#FFFFFF"/><rect x="12" width="6" height="12" fill="#CE2B37"/></svg>'
  },
  {
    code: 'es',
    label: 'Español',
    flag: '<svg class="lang-flag" viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="3" fill="#AA151B"/><rect y="3" width="18" height="6" fill="#F1BF00"/><rect y="9" width="18" height="3" fill="#AA151B"/><rect x="4" y="4.5" width="2.2" height="3" rx="0.5" fill="#AA151B"/></svg>'
  },
  {
    code: 'pt',
    label: 'Português',
    flag: '<svg class="lang-flag" viewBox="0 0 18 12" aria-hidden="true"><rect width="7" height="12" fill="#006600"/><rect x="7" width="11" height="12" fill="#FF0000"/><circle cx="7" cy="6" r="2.3" fill="#FFCC00"/><circle cx="7" cy="6" r="1.2" fill="#003399"/></svg>'
  },
  {
    code: 'zh',
    label: '中文',
    flag: '<svg class="lang-flag" viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="12" fill="#DE2910"/><polygon points="3.5,1.8 4.1,3.5 5.8,3.5 4.4,4.5 4.9,6.2 3.5,5.2 2.1,6.2 2.6,4.5 1.2,3.5 2.9,3.5" fill="#FFDE00"/><circle cx="7" cy="2.2" r="0.6" fill="#FFDE00"/><circle cx="8" cy="3.6" r="0.6" fill="#FFDE00"/><circle cx="8" cy="5.4" r="0.6" fill="#FFDE00"/><circle cx="7" cy="6.8" r="0.6" fill="#FFDE00"/></svg>'
  }
];

function resolveProfileLang(progress) {
  const saved = progress?.settings?.lang;
  return ['fr', 'en', 'de', 'ru', 'it', 'es', 'pt', 'zh'].includes(saved) ? saved : detectBrowserLang();
}

function closeLangMenu() {
  if (langMenu) langMenu.hidden = true;
  if (langSelectBtn) langSelectBtn.setAttribute('aria-expanded', 'false');
}

function renderLangDropdown(activeCode) {
  const current = LANG_OPTIONS.find((o) => o.code === activeCode) || LANG_OPTIONS[1];
  if (langSelectBtn) {
    langSelectBtn.innerHTML = `${current.flag}<span>${current.label}</span><span class="lang-chevron" aria-hidden="true">▾</span>`;
  }
  if (langMenu) {
    langMenu.innerHTML = LANG_OPTIONS.map((o) => `
      <li role="option" aria-selected="${o.code === current.code}">
        <button type="button" class="lang-option ${o.code === current.code ? 'active' : ''}" data-lang="${o.code}">
          ${o.flag}<span>${o.label}</span>
        </button>
      </li>
    `).join('');
  }
}

langSelectBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  if (!langMenu) return;
  const willOpen = langMenu.hidden;
  langMenu.hidden = !willOpen;
  langSelectBtn.setAttribute('aria-expanded', String(willOpen));
});

langMenu?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-lang]');
  if (!btn) return;
  const nextLang = ['fr', 'en', 'de', 'ru', 'it', 'es', 'pt', 'zh'].includes(btn.dataset.lang) ? btn.dataset.lang : 'en';
  setLang(nextLang);
  updateSettings({ lang: nextLang });
  renderLangDropdown(nextLang);
  closeLangMenu();
  applyStaticTranslations();
  if (profileModal && !profileModal.hidden) {
    showProfileStartupModal();
  }
  render();
});

document.addEventListener('click', (e) => {
  if (langDropdown && !langDropdown.contains(e.target)) {
    closeLangMenu();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeLangMenu();
});

const initialProgress = loadProgress();
const initialLang = resolveProfileLang(initialProgress);
setLang(initialLang);
renderLangDropdown(initialLang);
applyTheme(initialProgress.settings?.theme);
applyStaticTranslations();
updateInstallBannerVisibility();
registerServiceWorker();
showProfileStartupModal();
render();
