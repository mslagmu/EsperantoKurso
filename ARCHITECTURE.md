# Architecture Technique — EsperantoPWA

## 1. Stack Technique : 100 % JavaScript Pur (Vanilla JS)
Une PWA purement statique (*Zero-Backend*, *Zero-Framework*, *Zero-Build*), légère et immédiatement exécutable :
- **Frontend :** HTML5 + CSS3 (variables CSS) + **JavaScript pur (ES Modules natifs `import`/`export`)**.
- **PWA :** `manifest.webmanifest` + Service Worker natif écrit à la main (`sw.js`) avec stratégie de pré-cache complète des fichiers statiques et des JSON.
- **Serveur de dev / preview :** N'importe quel serveur HTTP statique local (`python -m http.server`, `npx serve`, etc.) — aucune compilation requise.
- **Stockage local :** Exclusivement **`localStorage`** (clé versionnée `esperanto_pwa_progress_v1`) avec sauvegarde automatique à chaque action et export/import JSON pour portabilité.
- **Typage documentaire :** Commentaires **JSDoc** pour documenter les objets sans nécessiter TypeScript.

---

## 2. Pipeline de Données (`../Esperanto` -> `data/`)
Les fichiers Markdown sources ne sont pas lus directement par le navigateur. Un script de build (`scripts/parse-lessons.mjs`) lit `config.json` pour savoir quelle source utiliser (`drafts`, `validated` ou `hybrid`) et génère les fichiers JSON dans `data/` :

```text
../Esperanto/
  ├── 01_Lecons_Brouillons/Lecon_01..91.md  ──┐ (mode "drafts" actuel)
  ├── 02_Lecons_Validees/Lecon_01..91.md    ──┼──▶ config.json + scripts/parse-lessons.mjs ──▶ data/*.json
  ├── 03_Lexique_et_Grammaire/Vocabulaire_Introduit.md ──┤
  └── Introduction_au_cours/*.md            ──┘
```

Pour basculer vers les leçons validées, il suffit de changer `"lessonSourceMode"` dans `config.json` (ou passer `--source=validated` / `--source=hybrid` au script) puis de relancer le script.

### Schéma cible : `Lesson` (`lessons.json`)
```javascript
/**
 * @typedef {Object} Lesson
 * @property {number} id                  // 1..91
 * @property {"draft"|"validated"} source // Origine du fichier Markdown
 * @property {string} slug                // "lecon-01"
 * @property {1|2|3} phase                // 1: 1-30, 2: 31-60, 3: 61-91
 * @property {boolean} isRevision         // true pour 7, 14, 21... et 91
 * @property {string} titleEo
 * @property {string} titleFr
 * @property {Array<{speaker: string, eo: string, fr: string}>} dialogue
 * @property {Array<{eo: string, fr: string, note?: string}>} vocabulary
 * @property {string} grammarHtml
 * @property {Array<{id: string, title: string, type: string, prompts: string[], solutions: string[]}>} exercises
 * @property {string} investigationNote
 * @property {number} [secondWaveTarget]
 */
```

### Schéma cible : `UserProgress` (Persistance locale)
```typescript
export interface UserProgress {
  schemaVersion: number;
  completedLessons: number[];      // Leçons passives terminées
  secondWaveCompleted: number[];   // Leçons actives terminées
  exerciseScores: Record<number, number>; // lessonId -> % réussite
  srsCards: Record<string, {
    box: number;         // Boîte Leitner 1..5
    nextReview: string;  // ISO date
    lastScore: number;
  }>;
  settings: {
    showTranslationsByDefault: boolean;
    speechRate: number;  // 0.7 à 1.2
    xSystemInput: boolean;
  };
}
```

---

## 3. Stratégie Hors-Ligne (Service Worker)
- **Stratégie de pré-cache (`CacheFirst`)** pour l'ensemble du shell applicatif (HTML, JS, CSS, polices, icônes) et les fichiers `lessons.json`, `vocabulary.json`, `guide.json` (le corpus complet pèse moins de ~1 Mo en JSON).
- **Mise à jour fluide** : Notification discrète à l'utilisateur lorsqu'une nouvelle version des leçons ou de l'app est disponible (`registerType: 'prompt'`).
