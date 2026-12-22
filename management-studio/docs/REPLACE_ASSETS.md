# Remplacer les ressources graphiques

Toutes les ressources actuelles sont des **placeholders vectoriels originaux** dessinés dans le code (voir `assets/manifest.json`).

- **Avatars / expressions** : `src/ui/avatar.tsx` (composant `Avatar`). Pour utiliser des illustrations, remplacer le corps du
  composant par un `<Image source={...}>` choisi selon `look` et `emotion`, en gardant la même signature `{ look, emotion, size }`.
- **Décors de salles** : `IsoBlock` dans `src/ui/screens/world.tsx` ; remplacer par une image isométrique par `RoomId`
  (`ROOM_META` dans `src/ui/helpers.ts` : couleur, libellé).
- **Logo** : `SplashScreen` dans `src/ui/screens/onboarding.tsx`.
- **Icône / écran de démarrage Android** : ajouter les PNG puis renseigner `expo.icon`, `expo.splash`, `expo.android.adaptiveIcon` dans `app.json`.
- **Sons** : le réglage « effets sonores » existe mais aucun son n'est fourni. Ajouter `expo-audio` et lire les sons uniquement si `settings.sound`.
- Mettre à jour `assets/manifest.json` (nom, dimensions, format, emplacement, usage, licence). Ne jamais ajouter d'image dont les droits ne sont pas établis.
