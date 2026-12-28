const LEGACY_STORAGE_KEY = 'esperanto_pwa_progress_v1';
const PROFILES_STORAGE_KEY = 'esperanto_pwa_profiles_v1';

/**
 * État initial de progression pour un élève.
 * @returns {object}
 */
function createDefaultData() {
  return {
    schemaVersion: 1,
    completedLessons: [],
    secondWaveCompleted: [],
    exerciseScores: {},
    srsCards: {},
    settings: {
      showTranslationsByDefault: true,
      speechRate: 0.9,
      xSystemInput: true,
      theme: 'dark',
      lang: 'fr'
    }
  };
}

function normalizeData(raw) {
  const def = createDefaultData();
  return {
    ...def,
    ...(raw || {}),
    completedLessons: Array.isArray(raw?.completedLessons) ? raw.completedLessons : [],
    secondWaveCompleted: Array.isArray(raw?.secondWaveCompleted) ? raw.secondWaveCompleted : [],
    exerciseScores: raw?.exerciseScores || {},
    srsCards: raw?.srsCards || {},
    settings: {
      ...def.settings,
      ...(raw?.settings || {})
    }
  };
}

function loadStore() {
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.profiles && Object.keys(parsed.profiles).length > 0) {
        if (!parsed.profiles[parsed.activeProfileId]) {
          parsed.activeProfileId = Object.keys(parsed.profiles)[0];
        }
        return parsed;
      }
    }

    // Migration uniquement si des données v1 non vides existent déjà
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacyData = normalizeData(JSON.parse(legacyRaw));
      if (legacyData.completedLessons.length > 0 || Object.keys(legacyData.srsCards).length > 0) {
        const store = {
          schemaVersion: 2,
          activeProfileId: 'default',
          profiles: {
            default: {
              id: 'default',
              name: 'Élève 1',
              createdAt: new Date().toISOString(),
              data: legacyData
            }
          }
        };
        saveStore(store);
        return store;
      }
    }

    // Au départ : aucun profil
    const emptyStore = {
      schemaVersion: 2,
      activeProfileId: null,
      profiles: {}
    };
    saveStore(emptyStore);
    return emptyStore;
  } catch {
    return {
      schemaVersion: 2,
      activeProfileId: null,
      profiles: {}
    };
  }
}

function saveStore(store) {
  localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(store));
}

/**
 * Liste tous les profils enregistrés.
 */
export function listProfiles() {
  const store = loadStore();
  return Object.values(store.profiles).map((p) => ({
    id: p.id,
    name: p.name,
    completedCount: (p.data?.completedLessons || []).length,
    isActive: p.id === store.activeProfileId
  }));
}

/**
 * Retourne le profil actif.
 */
export function getActiveProfile() {
  const store = loadStore();
  const active = store.activeProfileId ? store.profiles[store.activeProfileId] : null;
  return active ? { id: active.id, name: active.name } : null;
}

/**
 * Bascule sur un autre profil.
 */
export function switchProfile(profileId) {
  const store = loadStore();
  if (!store.profiles[profileId]) return;
  store.activeProfileId = profileId;
  saveStore(store);
}

/**
 * Crée un nouveau profil vierge et l'active.
 */
export function createProfile(name) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Le nom du profil ne peut pas être vide.');
  const store = loadStore();
  const id = `p_${Date.now().toString(36)}`;
  store.profiles[id] = {
    id,
    name: cleanName,
    createdAt: new Date().toISOString(),
    data: createDefaultData()
  };
  store.activeProfileId = id;
  saveStore(store);
  return id;
}

/**
 * Renomme un profil existant.
 */
export function renameProfile(profileId, newName) {
  const cleanName = String(newName || '').trim();
  if (!cleanName) throw new Error('Le nom du profil ne peut pas être vide.');
  const store = loadStore();
  if (!store.profiles[profileId]) return;
  store.profiles[profileId].name = cleanName;
  saveStore(store);
}

/**
 * Supprime un profil (impossible s'il n'en reste qu'un).
 */
export function deleteProfile(profileId) {
  const store = loadStore();
  const ids = Object.keys(store.profiles);
  if (ids.length <= 1) {
    throw new Error('Impossible de supprimer le dernier profil.');
  }
  if (!store.profiles[profileId]) return;
  delete store.profiles[profileId];
  if (store.activeProfileId === profileId) {
    store.activeProfileId = Object.keys(store.profiles)[0];
  }
  saveStore(store);
}

/**
 * Charge la progression du profil actif depuis localStorage.
 */
export function loadProgress() {
  const store = loadStore();
  return normalizeData(store.profiles[store.activeProfileId]?.data);
}

/**
 * Sauvegarde la progression du profil actif dans localStorage.
 */
export function saveProgress(data) {
  const store = loadStore();
  const active = store.profiles[store.activeProfileId];
  if (!active) return;
  active.data = normalizeData(data);
  saveStore(store);
}

/**
 * Bascule l'état terminé (phase passive) d'une leçon.
 */
export function toggleLessonCompleted(lessonId) {
  const state = loadProgress();
  const exists = state.completedLessons.includes(lessonId);
  if (exists) {
    state.completedLessons = state.completedLessons.filter((id) => id !== lessonId);
  } else {
    state.completedLessons = [...state.completedLessons, lessonId].sort((a, b) => a - b);
  }
  saveProgress(state);
  return state;
}

/**
 * Bascule l'état terminé (phase active / Deuxième Vague) d'une leçon.
 */
export function toggleSecondWaveCompleted(lessonId) {
  const state = loadProgress();
  const list = state.secondWaveCompleted || [];
  const exists = list.includes(lessonId);
  state.secondWaveCompleted = exists
    ? list.filter((id) => id !== lessonId)
    : [...list, lessonId].sort((a, b) => a - b);
  saveProgress(state);
  return state;
}

const LEITNER_DAYS = [0, 1, 3, 7, 14];

/**
 * Met à jour une carte SRS (boîtes de Leitner 1..5) dans localStorage.
 */
export function updateSrsCard(cardKey, known) {
  const state = loadProgress();
  const prev = state.srsCards[cardKey] || { box: 1 };
  const nextBox = known ? Math.min(5, (prev.box || 1) + 1) : 1;
  const days = known ? LEITNER_DAYS[nextBox - 1] : 0;
  const nextDate = new Date();
  nextDate.setDate(nextDate.getDate() + days);

  state.srsCards[cardKey] = {
    box: nextBox,
    nextReview: nextDate.toISOString().slice(0, 10),
    lastScore: known ? 1 : 0
  };
  saveProgress(state);
  return state;
}

/**
 * Enregistre le score d'un exercice pour une leçon (0..100).
 */
export function saveExerciseScore(lessonId, scorePercent) {
  const state = loadProgress();
  state.exerciseScores[lessonId] = scorePercent;
  saveProgress(state);
  return state;
}

/**
 * Met à jour un réglage utilisateur dans localStorage.
 */
export function updateSettings(partialSettings) {
  const state = loadProgress();
  state.settings = { ...state.settings, ...partialSettings };
  saveProgress(state);
  return state;
}

/**
 * Retourne la prochaine leçon à étudier (1..91).
 */
export function getNextLessonId(state, totalLessons = 91) {
  for (let i = 1; i <= totalLessons; i++) {
    if (!state.completedLessons.includes(i)) return i;
  }
  return totalLessons;
}

/**
 * Exporte la progression du profil actif au format JSON.
 */
export function exportProgressJson() {
  const state = loadProgress();
  return JSON.stringify(state, null, 2);
}

/**
 * Importe une sauvegarde JSON dans le profil actif.
 */
export function importProgressJson(jsonString) {
  const parsed = JSON.parse(jsonString);
  if (!parsed || !Array.isArray(parsed.completedLessons)) {
    throw new Error('Format de sauvegarde invalide.');
  }
  const merged = normalizeData(parsed);
  saveProgress(merged);
  return merged;
}

/**
 * Réinitialise la progression du profil actif.
 */
export function resetProgress() {
  const fresh = createDefaultData();
  saveProgress(fresh);
  return fresh;
}
