# Plan d'Action — EsperantoPWA (« La Verda Smeraldo »)

Ce plan découpe la création de la PWA en **6 phases progressives**, depuis l'extraction des brouillons Markdown jusqu'au déploiement hors-ligne complet.

---

## Phase 0 : Initialisation & Organisation *(Phase actuelle)*
- [x] Création de la structure documentaire (`README.md`, `AGENTS.md`, `GEMINI.md`).
- [x] Rédaction du plan d'action, de l'architecture et des spécifications fonctionnelles.
- [x] Création des Skills Antigravity dans `.agents/skills/`.
- [ ] Validation des choix techniques (stack frontend + stratégie audio) avec l'utilisateur.

## Phase 1 : Pipeline d'Extraction & Structuration des Données (MD -> JSON)
**Objectif :** Transformer les 91 fichiers Markdown de `../Esperanto/` en un jeu de données JSON propre, typé et validé.
1. Analyser les variations de structure entre les 91 leçons (`Lecon_01.md` à `Lecon_91.md`, notamment les leçons standards vs les leçons de révision comme `07`, `14`, ..., `91`).
2. Écrire un script de parsing (`scripts/parse-lessons.mjs`) piloté par `config.json` (modes `drafts`, `validated`, `hybrid` + option CLI `--source=...`) qui génère :
   - `data/lessons.json` (91 leçons : dialogues, traductions, vocabulaire de la leçon, points de grammaire, exercices, solutions, notes d'enquête, liens Deuxième Vague, champ `source`).
   - `data/vocabulary.json` (issu de `Vocabulaire_Introduit.md`, croisé avec les leçons).
   - `data/guide.json` (issu de `Prononciation.md` et `Guide_Utilisation.md`).
3. Écrire un script de validation vérifiant qu'aucune des 91 leçons n'a de champ vide critique, que les diacritiques sont préservés et que les exercices ont tous leurs corrigés.

## Phase 2 : Socle Technique PWA & Design System « Film Noir & Émeraude »
**Objectif :** Initialiser l'application statique en JavaScript pur, installable et hors-ligne.
1. Créer l'arborescence web (`index.html`, `css/tokens.css`, `css/app.css`, `js/app.js`, `js/router.js`, `js/store.js`).
2. Configurer le `manifest.webmanifest` (nom, icônes émeraude, `display: standalone`, `theme_color`, `background_color`) et le Service Worker natif `sw.js`.
3. Mettre en place le Design System CSS (palette sombre polar, accents vert émeraude, typographie lisible, navigation par onglets mobile-first : *Leçons*, *Enquête*, *Lexique*, *Révisions*).
4. Mettre en place le module de persistance locale (`js/store.js` basé sur **`localStorage`**) pour enregistrer automatiquement toute la progression de l'élève (leçons, scores, SRS, réglages).

## Phase 3 : Lecteur de Leçons & Exercices Interactifs
**Objectif :** Permettre de suivre les 91 leçons de bout en bout.
1. **Vue Liste des Leçons** : Regroupement par les 3 phases (*Fondations 1–30*, *Approfondissement 31–60*, *Maîtrise 61–91*), indicateurs de progression, filtre "Révisions".
2. **Lecteur de Dialogue Assimil** :
   - Affichage ligne par ligne Espéranto / Français.
   - Mode « Masquer la traduction » (révélation au clic/tap).
   - Mode « Lecture audio / TTS » par réplique ou dialogue complet (avec accent tonique sur l'avant-dernière syllabe).
3. **Onglets de la leçon** : Vocabulaire ciblé, Grammaire illustrée, Exercices interactifs (saisie texte avec clavier rapide pour `ĉ ĝ ĥ ĵ ŝ ŭ` ou système-x, QCM/à trous, auto-correction et affichage des solutions), Note de l'Enquête.

## Phase 4 : Deuxième Vague, Lexique & Révision Espacée (SRS)
**Objectif :** Implémenter le cœur pédagogique de la méthode Assimil et la mémorisation long terme.
1. **Déclencheur Deuxième Vague** : À partir de la leçon 50 (ou selon les repères du cours), proposer automatiquement la révision active d'une leçon antérieure (ex. Leçon N - 49) en mode traduction Français -> Espéranto.
2. **Lexique consultable** : Recherche instantanée Espéranto ↔ Français, filtrage par leçon d'introduction ou catégorie grammaticale.
3. **Flashcards SRS** : Cartes générées depuis le vocabulaire déjà débloqué par l'utilisateur (algorithme simple type SM-2 / boîtes de Leitner).

## Phase 5 : Carnet d'Enquête, Audio & Finitions Hors-Ligne
**Objectif :** Polir l'expérience immersive et garantir la qualité PWA.
1. **Carnet d'Enquête** : Chronologie narrative des indices et chapitres débloqués (protégée contre les spoilers des leçons non encore atteintes).
2. **Clavier virtuel Espéranto** intégré aux champs d'exercices (`ĉ, ĝ, ĥ, ĵ, ŝ, ŭ` + conversion automatique `cx -> ĉ`).
3. **Export / Import de sauvegarde** (fichier JSON) pour ne jamais perdre sa progression entre appareils.
4. **Audit PWA & Tests** : Test complet en mode hors-ligne (avion), vérification Lighthouse PWA, tests sur mobile et desktop.
