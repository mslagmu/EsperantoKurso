# Spécifications Fonctionnelles — EsperantoPWA

## 1. Expérience Utilisateur (UX) & Identité
- **Ambiance « Film Noir & Émeraude »** : Fond anthracite profond (`#0B0F14`), cartes gris ardoise (`#141A22`), texte blanc cassé (`#F1F5F9`), accents **Vert Émeraude** (`#10B981`) pour les actions clés et l'Espéranto, ambre/or (`#F59E0B`) pour les indices d'enquête, avec **bascule Mode Sombre / Mode Clair** persistée dans `localStorage`.
- **Zéro friction** : Ouverture instantanée sur la « Prochaine leçon » ou la « Révision du jour ».
- **Installation PWA guidée** : Bandeau en haut de page expliquant l'intérêt de l'installation avec le bouton *« Installer l'application »* pleine largeur sur mobile (déclenchant `beforeinstallprompt` ou affichant les instructions navigateur) ; sous Firefox, le bouton d'installation est masqué et le message invite à utiliser Chrome ou Edge. L'ensemble disparaît automatiquement dès que l'application est lancée en mode installé (`standalone`).
- **Multi-profils (Multi-élèves)** : Aucun profil par défaut au tout premier lancement ; une fenêtre modale impose d'abord le choix de la langue (drapeaux SVG + noms natifs), puis demande le nom du premier élève dans la langue choisie. Aux connexions suivantes, elle demande quel profil utiliser (ou permet d'en créer un nouveau). Un sélecteur rapide reste accessible en permanence dans l'en-tête (`👤 Nom`), avec gestion complète dans *Révisions*. Chaque profil dispose de sa propre progression, ses réglages (thème, langue, système-x) et ses cartes SRS dans `localStorage`.
- **Multi-langue (FR / EN / DE / RU / IT / ES / PT / ZH)** : Détection automatique de la langue du navigateur au démarrage (avec repli sur l'anglais `EN` si non supportée) et sélecteur de langue `FR / EN / DE / RU / IT / ES / PT / ZH` dans l'en-tête (`js/i18n.js`, choix manuel persisté dans `localStorage`). Les données des 8 langues sont mises en cache hors-ligne à la demande.

---

## 2. Modules Principaux

### A. Barre Latérale Rétractable & Parcours (91 Leçons)
- **Barre latérale gauche rétractable** (`☰`) sur desktop (et tiroir coulissant sur mobile) contenant la barre de progression globale, les filtres par chapitre (*Fondations 1–30*, *Approfondissement 31–60*, *Maîtrise 61–91*, *Révisions*) et la liste des 91 leçons.
- Badges visuels : *Terminée (✓)*, *Révision*.

### B. Lecteur de Leçon Immersif (Page Unique Sans Onglet)
La zone centrale affiche **l'intégralité de la leçon sélectionnée** en défilement continu, sans onglets :
1. **Dialogue** (ou Synthèse) :
   - Présentation bilingue responsive : **Espéranto et traduction française côte à côte sur la même ligne** (grille 2 colonnes) sur tablette/desktop (`>= 640px`), et **empilés** sur mobile (`< 640px`).
   - Bouton global et individuel pour afficher/masquer la traduction française (idéal pour tester sa compréhension).
   - Bouton **Accent tonique** (indication visuelle de la syllabe pénultième). *(Note : pas de synthèse vocale TTS artificielle en l'absence de voix native Espéranto.)*
2. **Vocabulaire** :
   - **Rétracté par défaut** (dépliable au clic) pour ne pas gêner la lecture continue de la leçon.
   - Tableau des mots nouveaux de la leçon avec notes grammaticales.
3. **Grammaire** :
   - Explications concises et exemples tirés de la leçon.
4. **Exercices Interactifs** :
   - Saisie directe des réponses (tolérance sur la ponctuation et conversion optionnelle `cx -> ĉ`, `gx -> ĝ`, `hx -> ĥ`, `jx -> ĵ`, `sx -> ŝ`, `ux -> ŭ` + barre de boutons diacritiques).
   - Bouton **« Vérifier » par ligne** pour un retour immédiat question par question, et bouton global **« Vérifier tout »** avec enregistrement du score dans `localStorage` et affichage du corrigé officiel.
5. **Note de l'Enquête** :
   - Clôture narrative de la leçon et déblocage de l'entrée correspondante dans le *Carnet d'Enquête*.

### C. Deuxième Vague (Méthode Assimil)
- Mode dédié accessible dès que des leçons ont été complétées en phase passive.
- Affiche le texte **en français** et demande à l'utilisateur de produire la phrase **en Espéranto** (oralement ou par écrit) avant de révéler et vérifier la réponse.

### D. Lexique & Flashcards (SRS)
- **Dictionnaire hors-ligne** issu de `Vocabulaire_Introduit.md` (~1 300+ mots).
- Recherche en temps réel (en Espéranto ou en Français).
- **Session Flashcards** : Révision rapide (10 à 20 cartes) avec système de boîtes Leitner (Je sais / À revoir).

### E. Carnet d'Enquête & Guide de Prononciation
- **Carnet d'Enquête** : Résumé chronologique de l'histoire *La Verda Smeraldo* (n'affiche que les leçons déjà terminées pour éviter les spoilers).
- **Guide de Prononciation** : Fiche mémo interactive sur l'alphabet (28 lettres, 1 lettre = 1 son) et l'accent tonique.
