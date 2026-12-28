---
name: verify-pwa-offline
description: >-
  Verifies PWA installability, Web App Manifest configuration, Service Worker caching,
  and full offline functionality for EsperantoPWA. Use after building the app or modifying
  Service Worker, manifest, or caching rules.
---

# Verify PWA & Offline Mode

Ce skill définit la checklist de vérification pour garantir qu'EsperantoPWA est une véritable application installable et utilisable hors-ligne.

## Checklist de Vérification

1. **Vérification des Fichiers & Syntaxe** :
   - Vérifier que `index.html`, `manifest.webmanifest`, `sw.js` et tous les modules JS (`js/*.js`) se chargent sans erreur de syntaxe ni import cassé (404).
2. **Web App Manifest (`manifest.webmanifest`)** :
   - Vérifier la présence de `name`, `short_name`, `start_url`, `display: "standalone"`, `theme_color`, `background_color`.
   - Vérifier la présence d'icônes PNG en `192x192` et `512x512` (avec `purpose: "any maskable"` ou icône dédiée).
3. **Service Worker & Pré-cache (`sw.js`)** :
   - Vérifier que `sw.js` met en cache à l'installation (`install` event) l'ensemble du shell (`index.html`, CSS, modules JS) ainsi que les données (`data/lessons.json`, `data/vocabulary.json`, `data/guide.json`).
   - Vérifier l'incrémentation de `CACHE_NAME` lors des mises à jour.
4. **Test en Conditions Réelles (Serveur local)** :
   - Servir le dossier racine avec un serveur HTTP statique (ex. `python -m http.server 8080` ou `npx serve .`).
   - Ouvrir l'application dans le navigateur, vérifier l'enregistrement du Service Worker sans erreur console.
   - Simuler le mode **Offline** (DevTools -> Network -> Offline), recharger la page (`F5`) et vérifier :
     - Le shell de l'app s'affiche immédiatement.
     - Une leçon (ex. Leçon 1 et Leçon 50) et le lexique se chargent sans requête réseau.
     - La progression enregistrée reste intacte après rechargement.
