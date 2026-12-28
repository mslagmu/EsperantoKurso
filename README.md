# La Verda Smeraldo — EsperantoPWA

Application Web Progressive (PWA) d'apprentissage immersif de l'Espéranto, générée à partir des 91 leçons et ressources du projet source [`../Esperanto`](file:///c:/Users/mslag/DEV/Esperanto).

## 🎯 Objectif du Projet
Transformer le cours **« La Verda Smeraldo »** (méthode *Assimil-Noir* : enquête policière à Rotterdam) en une application mobile/desktop **100 % hors-ligne**, interactive et ludique :
- **91 leçons** progressives (3 phases : Fondations, Approfondissement, Maîtrise).
- **Méthode Assimil intégrée** : Phase passive (lecture/écoute) puis Phase active (*Deuxième Vague* avec traduction active).
- **Exercices interactifs** avec correction immédiate.
- **Lexique & Révision espacée (SRS)** sur les ~1 300+ entrées de vocabulaire.
- **Carnet d'enquête** débloqué au fil de la progression.

## 📁 Structure du Projet
```text
EsperantoPWA/
├── index.html                 # Point d'entrée PWA
├── manifest.webmanifest       # Manifest installable (icônes, couleurs, mode standalone)
├── sw.js                      # Service Worker hors-ligne (pré-cache complet)
├── config.json                # Bascule source des leçons (drafts / validated / hybrid)
├── css/                       # Design System (tokens.css, app.css — sombre & clair)
├── js/                        # Modules ES natifs (app, store, data, markdown, audio, views)
├── data/                      # Données JSON générées (91 leçons, 1 341 mots, guide)
├── icons/                     # Icônes PNG 192x192 et 512x512
├── scripts/                   # parse-lessons.mjs & serve.mjs
├── .github/workflows/         # Déploiement automatique GitHub Pages
└── .agents/skills/            # Skills Antigravity du workspace
```

## 🚀 Lancer en local
```bash
node scripts/serve.mjs
```
Puis ouvrir **http://localhost:8080** dans votre navigateur.

## 🔄 Mettre à jour les leçons & Traduire en anglais (Gemini API)
1. Modifiez `"lessonSourceMode"` dans `config.json` (`"drafts"`, `"validated"` ou `"hybrid"`).
2. Définissez votre clé Gemini (`$env:GEMINI_API_KEY="votre_cle"` ou dans un fichier `.env` ignoré par Git).
3. Lancez la synchronisation complète (extraction FR + traduction incrémentale EN + incrément du cache PWA) :
   ```bash
   node scripts/sync-course.mjs
   ```

## 🌐 Publier sur GitHub & Activer GitHub Pages (HTTPS)
1. Créer un dépôt vide sur GitHub (ex. `EsperantoPWA`), sans README ni `.gitignore`.
2. Pousser le dépôt local :
   ```bash
   git remote add origin https://github.com/<votre-compte>/EsperantoPWA.git
   git push -u origin main
   ```
3. Sur GitHub : **Settings → Pages → Source : GitHub Actions** (le workflow `.github/workflows/deploy-pages.yml` déploiera automatiquement la PWA en HTTPS).

## 🔗 Sources Utilisées (`../Esperanto`)
- `01_Lecons_Brouillons/Lecon_01.md` à `Lecon_91.md` : Contenu des leçons et révisions.
- `03_Lexique_et_Grammaire/Vocabulaire_Introduit.md` : Vocabulaire structuré avec leçon d'introduction et catégorie.
- `00_Configuration/Progression_Grammaticale.md` : Fil conducteur grammatical.
- `Introduction_au_cours/Prononciation.md` & `Guide_Utilisation.md` : Bases phonétiques et pédagogiques.
