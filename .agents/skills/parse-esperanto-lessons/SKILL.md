---
name: parse-esperanto-lessons
description: >-
  Parses the 91 Esperanto Markdown draft lessons, vocabulary, and guide files from ../Esperanto
  into validated JSON data files for EsperantoPWA. Use when creating, updating, or debugging
  the data extraction pipeline (MD to JSON).
---

# Parse Esperanto Lessons

Ce skill décrit la procédure pour extraire les données pédagogiques depuis `../Esperanto/` vers `src/data/` sans modifier les fichiers sources.

## Sources à traiter (pilotées par `config.json`)
- Lire `config.json` à la racine de `EsperantoPWA` (ou accepter l'argument `--source=drafts|validated|hybrid`) :
  - `drafts` *(défaut actuel)* : `../Esperanto/01_Lecons_Brouillons/Lecon_01.md` à `Lecon_91.md`
  - `validated` : `../Esperanto/02_Lecons_Validees/Lecon_01.md` à `Lecon_91.md`
  - `hybrid` : utilise `02_Lecons_Validees` si le fichier existe, sinon repli sur `01_Lecons_Brouillons`
- `../Esperanto/03_Lexique_et_Grammaire/Vocabulaire_Introduit.md`
- `../Esperanto/Introduction_au_cours/Prononciation.md`
- `../Esperanto/Introduction_au_cours/Guide_Utilisation.md`

## Étapes

1. **Identifier le type de leçon** :
   - **Leçon standard** : contient généralement les sections `1. Dialogue (Dialogo)`, `2. Traduction (Traduko)` ou tableau bilingue, `3. Vocabulaire (Vortprovizo)`, `4. Points de Grammaire`, `5. Exercices`, `6. Solutions`, `7. Note de l'Enquête`.
   - **Leçon de révision** (ex. `07`, `14`, ..., `91`) : contient une synthèse de l'enquête, une révision grammaticale, un grand exercice, les solutions et souvent un encart `La Dua Ondo` (Deuxième Vague).
2. **Normaliser l'encodage et les diacritiques** :
   - Lire tous les fichiers en **UTF-8**.
   - Préserver strictement `ĉ, ĝ, ĥ, ĵ, ŝ, ŭ` et leurs majuscules.
   - Nettoyer les marqueurs Markdown superflus (`**`, `*`) tout en conservant les informations utiles (ex. nom du locuteur dans le dialogue).
3. **Générer les fichiers JSON** dans `src/data/` :
   - `lessons.json` : tableau trié de 91 objets `Lesson` (voir `ARCHITECTURE.md`).
   - `vocabulary.json` : entrées du lexique avec `eo`, `fr`, `lessonId`, `category`.
   - `guide.json` : sections de prononciation et guide de la méthode.
4. **Valider l'intégrité** :
   - Vérifier que `lessons.json` contient exactement **91 entrées** (`id` de 1 à 91 sans trou).
   - Vérifier que chaque leçon possède un titre, du contenu de dialogue/synthèse, des exercices et des solutions non vides.
   - Afficher un rapport d'anomalies si une leçon présente une structure atypique (ex. titre ou numérotation de section différente dans les leçons 30+ ou 60+).
