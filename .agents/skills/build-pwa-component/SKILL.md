---
name: build-pwa-component
description: >-
  Guides the creation of UI components for EsperantoPWA following the Film Noir & Émeraude
  design system, mobile-first layout, and accessibility rules. Use when building or refactoring
  screens, widgets, or styles in EsperantoPWA.
---

# Build PWA Component (Film Noir & Émeraude)

Ce skill garantit la cohérence visuelle, ergonomique et technique des composants de l'interface.

## Charte Graphique (« Film Noir & Émeraude »)
- **Fond principal :** `#0B0F14` (anthracite nuit)
- **Surfaces / Cartes :** `#141A22` avec bordure subtile `#1E293B`
- **Texte principal :** `#F1F5F9` | **Texte secondaire :** `#94A3B8`
- **Accent principal (Espéranto / Actions) :** Vert Émeraude `#10B981` (survol `#059669`)
- **Accent Enquête / Indices :** Ambre `#F59E0B`
- **Erreur / À revoir :** Rouge doux `#EF4444`

## Règles de Conception

1. **Mobile-First & Zone du pouce** :
   - Concevoir d'abord pour une largeur `360px–430px`, puis adapter aux tablettes/desktop (`>= 768px`).
   - Placer les actions principales (Valider, Suivant, Écouter, Révéler) dans des zones facilement atteignables.
   - Taille minimale des cibles tactiles : `44x44px`.
2. **Clarté bilingue** :
   - Toujours distinguer visuellement l'Espéranto (ex. poids de police ou couleur émeraude douce) du Français.
   - Dans les dialogues, afficher l'Espéranto et sa traduction française **côte à côte sur la même ligne** (`>= 640px`) et **empilés** sur mobile (`< 640px`).
   - Ne jamais dépendre uniquement de la couleur pour transmettre un état (ajouter icône ou libellé).
3. **Support du Clavier Espéranto** :
   - Tout champ de saisie d'exercice en Espéranto doit proposer les boutons d'insertion rapide (`ĉ, ĝ, ĥ, ĵ, ŝ, ŭ`) et/ou la conversion automatique du système-x (`cx` -> `ĉ`).
4. **Validation** :
   - Vérifier le rendu en viewport mobile (375px) et desktop (1280px).
   - Vérifier qu'aucun débordement horizontal (`overflow-x`) n'apparaît.
