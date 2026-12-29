# Journal de Bord — EsperantoPWA

Suivi chronologique de la conception et du développement de la PWA.

---

## 2026-12-28 — Phase 0 : Initialisation & Organisation du Travail
- Analyse du dépôt source [`../Esperanto`](file:///c:/Users/mslag/DEV/Esperanto) (91 leçons dans `01_Lecons_Brouillons/`, `Vocabulaire_Introduit.md`, `Progression_Grammaticale.md`, `Introduction_au_cours/`).
- Création de l'architecture documentaire dans `EsperantoPWA` :
  - `README.md`, `AGENTS.md`, `GEMINI.md`
  - `PLAN_ACTION.md`, `ARCHITECTURE.md`, `SPEC_FONCTIONNELLE.md`
- Création des Skills Antigravity dans `.agents/skills/` :
  - `parse-esperanto-lessons`
  - `build-pwa-component`
  - `audio-tts-esperanto`
  - `verify-pwa-offline`
- **Choix technique validé :** 100 % **JavaScript pur (Vanilla JS / ES Modules)** + HTML5 + CSS3, sans framework ni bundler, Service Worker natif `sw.js`, et persistance de la progression dans **`localStorage`**.
- **Source des leçons configurable :** Création de `config.json` avec 3 modes (`drafts` par défaut sur `01_Lecons_Brouillons`, `validated` sur `02_Lecons_Validees`, et `hybrid` pour basculer progressivement).

## 2026-12-28 — Phase 1 : Pipeline d'Extraction MD -> JSON
- Création de `scripts/parse-lessons.mjs` (Node.js pur, zéro dépendance) piloté par `config.json`.
- Génération et validation des 3 fichiers de données dans `data/` :
  - `data/lessons.json` : **91 leçons** (dont 13 révisions), 0 anomalie détectée.
  - `data/vocabulary.json` : **1 341 entrées** de vocabulaire.
  - `data/guide.json` : guide de prononciation et d'utilisation.
- **Prochaine étape :** **Phase 2** (socle technique PWA en JavaScript pur : `index.html`, `manifest.webmanifest`, `sw.js`, design system *Film Noir & Émeraude*, `js/store.js` sur `localStorage`).

## 2026-12-28 — Phase 2 : Socle Technique PWA & Design System
- Création du manifest PWA (`manifest.webmanifest`) et des icônes PNG `192x192` et `512x512` (`icons/`).
- Création du Service Worker natif (`sw.js`) avec pré-cache complet du shell et des 3 fichiers JSON.
- Création du Design System *Film Noir & Émeraude* (`css/tokens.css`, `css/app.css`).
- Création du socle applicatif en JavaScript pur : `index.html`, `js/store.js` (`localStorage` + export/import JSON), `js/data.js`, `js/app.js` (navigation 4 onglets, liste des 91 leçons, carnet d'enquête anti-spoiler, recherche lexique).
- Mise en page responsive des dialogues (côte à côte `>= 640px`, empilés sur mobile) documentée dans `SPEC_FONCTIONNELLE.md` et `build-pwa-component/SKILL.md`.
- **Prochaine étape :** **Phase 3** (lecteur de leçon complet avec onglets Vocabulaire, Grammaire, Exercices interactifs avec clavier diacritiques/système-x, et synthèse vocale).

## 2026-12-28 — Phase 3 : Lecteur de Leçons & Exercices Interactifs
- Création de `js/markdown.js` (rendu sécurisé des tableaux, listes, citations, titres de grammaire et solutions).
- Création de `js/audio.js` : aide visuelle à l'accent tonique sur l'avant-dernière syllabe (TTS Web Speech retiré en l'absence de voix native Espéranto).
- Création de `js/lesson-view.js` : lecteur 5 onglets (*Dialogue/Synthèse*, *Vocabulaire*, *Grammaire*, *Exercices*, *Enquête*), masquage/révélation des traductions, clavier diacritiques (`ĉ ĝ ĥ ĵ ŝ ŭ`), conversion système-x (`cx -> ĉ`), auto-correction et sauvegarde du score dans `localStorage`.
- **Prochaine étape :** **Phase 4** (*Deuxième Vague* active et système de flashcards / révision espacée SRS).

## 2026-12-28 — Phase 4 : Deuxième Vague, Flashcards SRS & Guide
- Mise à jour de `js/store.js` : suivi `secondWaveCompleted` et algorithme SRS à 5 boîtes de Leitner (`srsCards` dans `localStorage`).
- Création de `js/revisions-view.js` :
  - **Flashcards SRS** (Français ↔ Espéranto) sur le vocabulaire débloqué avec boutons *À revoir* / *Je sais ✓*.
  - **La Deuxième Vague (Phase Active)** : traduction Français → Espéranto des dialogues avec système-x, vérification par ligne ou globale, et validation de la leçon active.
  - **Guide de Prononciation & Méthode** intégré depuis `data/guide.json`.
- Cache Service Worker mis à jour (`esperanto-pwa-v8`, 16 ressources).
- **Prochaine étape :** **Phase 5** (finitions UX, audit hors-ligne complet et validation finale).

## 2026-12-28 — Phase 5 : Finitions UX & Audit PWA
- Ajout du badge `2e ✓` sur les cartes de leçons validées en *Deuxième Vague* (`js/app.js`).
- Ajout du clavier diacritiques (`ĉ ĝ ĥ ĵ ŝ ŭ`) dans le mode *Deuxième Vague* (`js/revisions-view.js`).
- Cache Service Worker passé à `esperanto-pwa-v9` (`sw.js`).
- Audit complet validé : 10 fichiers JS/MJS sans erreur (`node --check`), `manifest.webmanifest` conforme, 91 leçons, 1 341 entrées de vocabulaire et guide complet prêts hors-ligne.
- Ajout du bouton *« Installer l'application »* et du bandeau explicatif en haut de page (masqués automatiquement en mode installé `standalone`), documentés dans `SPEC_FONCTIONNELLE.md` (`esperanto-pwa-v13`).
- Refonte ergonomique : liste des 91 leçons déplacée dans une **barre latérale gauche rétractable** (`☰`, tiroir sur mobile) et affichage de **toute la leçon en page unique sans onglet** dans la zone centrale (`esperanto-pwa-v14`).
- Section *2. Vocabulaire* rétractée par défaut pour alléger la lecture (`esperanto-pwa-v16`).
- Bouton hamburger SVG haute visibilité (`esperanto-pwa-v17`) et ajout de la bascule **Mode Sombre / Mode Clair** persistée dans `localStorage` (`esperanto-pwa-v18`).
- Ajout du système **Multi-Profils** (`esperanto_pwa_profiles_v1` avec migration automatique depuis `esperanto_pwa_progress_v1`) : sélecteur rapide dans l'en-tête et gestion complète dans *Révisions* (`esperanto-pwa-v21`).
- Popup de bienvenue / sélection de profil au démarrage (0 profil initial au premier lancement, choix du profil à chaque nouvelle connexion tout en gardant le menu du haut) (`esperanto-pwa-v22`).
- Préparation GitHub : `.gitignore`, `.nojekyll`, `.github/workflows/deploy-pages.yml`, mise à jour de `README.md` et initialisation du dépôt Git local (`main`).
- Support **Multilingue FR / EN** & automatisation Gemini API : `js/i18n.js`, sélecteur `FR / EN`, données rangées dans `data/fr/`, script incrémental par hash SHA-256 `scripts/translate-course.mjs` et orchestrateur `scripts/sync-course.mjs` (`esperanto-pwa-v25`).
- Génération complète de la version anglaise (`data/en/lessons.json`, `data/en/vocabulary.json`, `data/en/guide.json` + `.translation-cache.json` de 4 493 chaînes) et ajout au pré-cache hors-ligne (`esperanto-pwa-v26`).
- Génération complète de la version allemande (`data/de/lessons.json`, `data/de/vocabulary.json`, `data/de/guide.json` + `.translation-cache.json` de 4 493 chaînes) et ajout à `js/i18n.js` + `sw.js` (`esperanto-pwa-v28`).
- Génération complète de la version russe (`data/ru/lessons.json`, `data/ru/vocabulary.json`, `data/ru/guide.json` + `.translation-cache.json` de 4 493 chaînes) et ajout à `js/i18n.js` + `sw.js` (`esperanto-pwa-v31`).
- Génération complète de la version italienne (`data/it/lessons.json`, `data/it/vocabulary.json`, `data/it/guide.json` + `.translation-cache.json` de 4 493 chaînes) et ajout à `js/i18n.js` + `sw.js` (`esperanto-pwa-v34`).
- Génération complète de la version espagnole (`data/es/lessons.json`, `data/es/vocabulary.json`, `data/es/guide.json` + `.translation-cache.json` de 4 493 chaînes) et ajout à `js/i18n.js` + `sw.js` (`esperanto-pwa-v35`).
- Détection automatique de la langue du navigateur par défaut (repli sur `EN` si non supportée) (`esperanto-pwa-v37`).
- Génération complète de la version portugaise (`data/pt/lessons.json`, `data/pt/vocabulary.json`, `data/pt/guide.json` + `.translation-cache.json` de 4 495 chaînes) et ajout à `config.json`, `scripts/translate-course.mjs`, `index.html`, `js/i18n.js`, `js/app.js`, `js/data.js` et `sw.js` (`esperanto-pwa-v38`).
- Bandeau d'installation adapté à Firefox : masquage du bouton *Installer* et affichage d'un message invitant à utiliser Chrome ou Edge (dans les 7 langues) (`esperanto-pwa-v39`).
- Génération complète de la version chinoise simplifiée (`data/zh/lessons.json`, `data/zh/vocabulary.json`, `data/zh/guide.json` + `.translation-cache.json` de 4 495 chaînes) et ajout à `config.json`, `scripts/translate-course.mjs`, `index.html`, `js/i18n.js`, `js/app.js`, `js/data.js` et `sw.js` (`esperanto-pwa-v40`).
- Menu des langues enrichi avec drapeaux et autonymes natifs (`🇫🇷 Français`, `🇬🇧 English`, `🇩🇪 Deutsch`, `🇷🇺 Русский`, `🇮🇹 Italiano`, `🇪🇸 Español`, `🇵🇹 Português`, `🇨🇳 中文`) (`esperanto-pwa-v41`).
- Remplacement du `<select>` natif par un menu déroulant personnalisé avec vrais drapeaux SVG en couleur (visibles sur Windows comme sur mobile) (`esperanto-pwa-v42`).
- Traduction dynamique de la fenêtre de choix/création de profil (`showProfileStartupModal`) dans la langue active (`js/app.js`, `esperanto-pwa-v43`).
- Popup obligatoire de choix de la langue (avec drapeaux SVG et noms natifs) dès le tout premier lancement avant la création du premier profil (`js/app.js`, `css/app.css`, `esperanto-pwa-v44`).
- Suppression de profil avec confirmation (y compris du dernier profil) depuis la fenêtre d'accueil (`🗑️`) et depuis l'onglet *Révisions* (`js/store.js`, `js/app.js`, `js/revisions-view.js`, `esperanto-pwa-v45`).
