---
description: Règles de développement, conventions et contexte du projet EsperantoPWA
---

# Règles du Projet EsperantoPWA

Tu travailles dans le dépôt `EsperantoPWA`, dont l'objectif est de générer une **Progressive Web App (PWA)** d'apprentissage de l'Espéranto à partir des brouillons situés dans `../Esperanto`.

## 1. Source de Vérité & Intégrité Pédagogique
- **Ne jamais modifier** les fichiers sources dans `../Esperanto/` sauf demande explicite de l'utilisateur.
- Toutes les données de l'application (leçons, dialogues, exercices, lexique, grammaire) doivent être **extraites automatiquement** par script depuis `../Esperanto/` vers un format JSON validé dans `EsperantoPWA`.
- **Source des leçons configurable** via `config.json` (`lessonSourceMode`: `"drafts"` par défaut vers `01_Lecons_Brouillons`, `"validated"` vers `02_Lecons_Validees`, ou `"hybrid"` pour prendre les leçons validées en priorité avec repli sur les brouillons). Ne jamais coder en dur un seul dossier source.
- Respecter scrupuleusement l'orthographe de l'Espéranto et ses caractères diacritiques (`ĉ, ĝ, ĥ, ĵ, ŝ, ŭ` et majuscules `Ĉ, Ĝ, Ĥ, Ĵ, Ŝ, Ŭ`). Toujours encoder les fichiers en **UTF-8**.

## 2. Contraintes PWA & Offline-First
- L'application doit fonctionner **100 % hors-ligne** une fois installée/chargée (Service Worker + cache des assets et des données JSON).
- La progression de l'utilisateur (leçons terminées, scores d'exercices, état SRS du vocabulaire, *Deuxième Vague*) doit être persistée exclusivement dans **`localStorage`** (clé versionnée, ex. `esperanto_pwa_progress_v1`) sans dépendance à un serveur backend, avec option d'export/import JSON.
- Design **Mobile-First** et responsive (utilisable sur smartphone d'une main dans les transports comme sur desktop).

## 3. Identité Visuelle : « Film Noir & Émeraude »
- Thème sombre par défaut (ambiance polar / Rotterdam la nuit) avec contraste élevé pour la lisibilité, et option mode clair si pertinent.
- Couleur d'accent principale : **Vert Émeraude** (`#10B981` / `#059669`), rappelant *La Verda Smeraldo*.
- Typographie claire distinguant nettement les textes en Espéranto, les traductions françaises et les notes d'enquête.

## 4. Stack Technique & Qualité de Code
- **JavaScript pur (ES Modules natifs)**, HTML5 sémantique et CSS3 (zéro framework frontend, zéro étape de build complexe). Utiliser JSDoc si besoin pour documenter les structures de données.
- Chaque modification du pipeline de parsing (`../Esperanto` -> JSON) doit vérifier l'intégrité des **91 leçons** (aucune leçon manquante, dialogues/exercices/solutions bien alignés).
- Mettre à jour `JOURNAL_DE_BORD.md` à la fin de chaque étape majeure.
