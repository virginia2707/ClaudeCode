# Compilation Android

**Rien de ce qui suit n'a été exécuté dans l'environnement de développement** (pas d'accès à expo.dev, pas de SDK Android,
pas de clé de signature). Seuls ont été vérifiés : le bundle JavaScript Android (`npx expo export --platform android`, Hermes) et l'export web.

## Option A — EAS Build (recommandé, sans SDK local)
1. Créer un compte Expo, puis `npm i -g eas-cli && eas login`.
2. `cd management-studio && eas build:configure` (le fichier `eas.json` est déjà fourni).
3. Vérifier `app.json` : `android.package` (`com.vibizlab.managementstudio`), `version`, `android.versionCode` (à incrémenter à chaque publication).
4. Ajouter icône et écran de démarrage (voir docs/REPLACE_ASSETS.md).
5. Test interne : `eas build -p android --profile preview` (APK).
6. Publication : `eas build -p android --profile production` → **AAB**. EAS gère la clé de signature (ou importez la vôtre). Activez Play App Signing.
7. `eas submit -p android` (compte Google Play Console, application créée, compte de service).

## Option B — Local
`npx expo prebuild -p android` puis `cd android && ./gradlew bundleRelease` (JDK 17, Android SDK). Signer l'AAB avec votre keystore
(`keytool`, `signingConfigs` dans `android/app/build.gradle`). **Ne commitez jamais** keystore ni mots de passe.

## À prévoir pour Google Play (intervention humaine)
Compte développeur, fiche (textes, captures, icône 512 px, bannière), politique de confidentialité hébergée, formulaire « sécurité des données »
(déclarer : aucune donnée collectée dans cette version), classification du contenu, facturation (Play Billing / RevenueCat) si abonnements,
tests utilisateurs (liste de testeurs exigée pour les nouveaux comptes personnels).
