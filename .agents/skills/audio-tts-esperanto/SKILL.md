---
name: audio-tts-esperanto
description: >-
  Implements Esperanto text-to-speech playback, phonetic guides, and penultimate-syllable
  stress helpers in EsperantoPWA. Use when adding audio pronunciation, Web Speech API
  integration, or phonetic aids for Esperanto text.
---

# Audio & Phonétique Espéranto

L'Espéranto possède une orthographe 100 % phonétique : chaque lettre correspond à un son unique et l'accent tonique tombe **toujours sur l'avant-dernière syllabe** (pénultième).

## Règles à implémenter

1. **Synthèse Vocale (Web Speech API)** :
   - Utiliser `window.speechSynthesis` avec détection dynamique des voix disponibles (`speechSynthesis.getVoices()`).
   - Rechercher en priorité une voix `eo` (si disponible sur l'OS), sinon fournir un repli propre (ex. voix `it` ou `es` dont la phonétique voyelle/consonne est proche, ou avertissement discret + aide phonétique visuelle si aucune voix compatible).
   - Permettre à l'utilisateur de régler la vitesse (`0.75x` lent pour débutants à `1.0x` normal).
   - Toujours gérer l'absence de `speechSynthesis` (navigateurs anciens ou mode silencieux) sans erreur bloquante.
2. **Aide à l'Accent Tonique (Optionnelle dans l'UI)** :
   - Pouvoir découper visuellement un mot en syllabes et mettre en valeur la pénultième (ex. `sa-LU-ton`, `sme-RAL-do`), en tenant compte des voyelles `a, e, i, o, u` (et du fait que `ŭ` est une semi-voyelle formant diphtongue avec `a` ou `e` : `aŭ`, `eŭ`).
3. **Validation** :
   - Tester la lecture sur une phrase contenant les 6 lettres à diacritiques (`ĉ, ĝ, ĥ, ĵ, ŝ, ŭ`).
   - Vérifier que l'arrêt/pause (`speechSynthesis.cancel()`) se déclenche bien lors du changement de leçon ou de fermeture de l'onglet.
