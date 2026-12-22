# Management Studio — The Leadership Simulator (Vibizlab)

> *Devenez le manager que vous aimeriez avoir.* — Play. Lead. Grow.

Simulateur de management professionnel pour mobile (Android en priorité), jouable **hors connexion**,
sans API payante ni serveur. Vous incarnez un manager junior : vous observez, enquêtez, parlez à vos
collaborateurs, décidez dans un temps limité, puis observez des conséquences immédiates **et différées**.

**État : MVP (phase 1) jouable.** Lisez impérativement [docs/FEATURES.md](docs/FEATURES.md) : il liste
honnêtement ce qui est terminé, ce qui est partiel et ce qui manque.

## Ce que contient le MVP

- 20 écrans reliés entre eux (lancement → avatar → secteur → carte de l'entreprise → salles → dialogues → décisions → bilan → débriefing → profil, outils, coach, boutique, paramètres, sauvegardes).
- 6 collaborateurs persistants (état, mémoire, relations entre eux) + une directrice.
- 10 missions complètes (mondes 1 à 5 et mission finale), 4 fins par mission, événements conditionnels, conséquences différées, promesses.
- Moteur de simulation 100 % TypeScript, testé (73 tests) : indicateurs 0-100, couplages entre variables, XP, promotions conditionnées par les compétences, rejeu.
- 5 outils interactifs avec export : Eisenhower, SMART, RACI, SBI, GROW.
- Sauvegarde locale fiable (3 emplacements + auto, somme de contrôle, export/import, suppression totale).
- Coach hors ligne (règles) + validateur de réponses pour un futur coach IA distant.

## Installation

Prérequis : Node.js ≥ 20, npm. (Testé avec Node 22, Expo SDK 58, React Native 0.88.)

```bash
cd management-studio
npm install
npm test                 # 73 tests moteur / contenu / sauvegarde
npm run typecheck        # TypeScript strict
npm run validate:content # cohérence des missions
npm run web              # lancer dans un navigateur (http://localhost:8081)
npm start                # Expo : scanner le QR code avec Expo Go, ou presser « a » pour un émulateur Android
```

Version web statique : `npm run export:web` puis servir le dossier `dist/`.

## Compilation Android

Voir [docs/ANDROID_BUILD.md](docs/ANDROID_BUILD.md). **Aucun AAB n'a été produit ni signé dans cet environnement** :
cela exige un compte Expo (EAS) ou le SDK Android, une clé de signature et un compte Google Play — des éléments humains.

## Arborescence

```
management-studio/
├─ App.tsx, index.ts, app.json, eas.json
├─ src/
│  ├─ engine/        moteur pur TS (aucune dépendance React) : état, conditions, effets, mission, répartition,
│  │                 carrière, débriefing, validation, outils (src/engine/tools)
│  ├─ content/       DONNÉES : npcs.fr.json, resources.fr.json, missions/m01…m10.json, loader (index.ts)
│  ├─ save/          SaveManager (checksum, 2 temps, migrations), adaptateur AsyncStorage
│  ├─ ai/            coach : RuleBasedCoach (hors ligne), RemoteCoach + validateCoachReply
│  ├─ monetization/  droits freemium (paywall désactivé dans le MVP)
│  ├─ store/         état d'application (zustand) : navigation, partie, bac de rejeu
│  ├─ i18n/          t(), dictionnaires fr (complet) / en / es / it (squelettes)
│  └─ ui/            thème, composants, avatar SVG, radar, 20 écrans (screens/)
├─ tests/            73 tests (vitest)
├─ scripts/          validate-content.ts, calibrate.ts, make-save.ts
├─ assets/manifest.json   manifeste des ressources graphiques
└─ docs/             ARCHITECTURE, ADD_MISSION, REPLACE_ASSETS, ANDROID_BUILD, FEATURES
```

## Principes de conception

- **Contenu ≠ moteur** : une mission est un fichier JSON. Ajouter une mission ne demande aucune modification du moteur ([docs/ADD_MISSION.md](docs/ADD_MISSION.md)).
- **Le moteur de règles est la seule autorité** sur les scores. L'IA (futur) ne peut que proposer du texte et des suggestions validées ; elle ne peut pas modifier scores, récompenses ou droits.
- **Comportements contextuels** : l'humeur et les réactions d'un collaborateur ne dépendent que de variables de simulation (confiance, charge, mémoire des décisions), jamais de l'apparence, du genre, de l'origine ou de l'âge.
- **Indicateurs fictifs** : tous les scores sont explicitement présentés comme des indicateurs de jeu, sans valeur de certification ou d'évaluation psychométrique.
- **Vie privée** : tout est local ; aucune clé API dans l'application ; suppression de toutes les données en un geste.

## Avertissements

Management Studio est un outil pédagogique. Il ne remplace ni un conseil juridique, ni médical, ni RH spécialisé.
Aucun contenu de droit du travail n'est inclus dans ce MVP ; tout contenu de ce type devra être contextualisé par pays
et vérifié sur des sources officielles avant publication.
