# Architecture technique

## Choix de pile et pourquoi

| Besoin | Choix MVP | Écart avec le cahier des charges |
|---|---|---|
| App mobile | React Native + Expo (SDK 58) + TypeScript strict | conforme |
| Graphismes | `react-native-svg` + `View` (décors 2,5D vectoriels placeholders) | Skia **non** utilisé : inutile pour des décors vectoriels simples, moins de risque de compatibilité |
| État UI | zustand | conforme |
| Persistance | AsyncStorage (JSON versionné avec somme de contrôle) | **SQLite non utilisé** : le jeu stocke un document JSON unique, SQLite n'apporte rien tant qu'il n'y a pas de requêtes ; migration possible derrière l'interface `KeyValueStorage` |
| Serveur | aucun | Supabase et API IA reportés aux phases 3-4 |
| Moteur de jeu | aucun (UI de scènes) | pas de 3D libre → ni Godot ni Unity |

## Séparation des responsabilités

| Responsabilité | Où |
|---|---|
| Moteur de simulation (indicateurs, couplages) | `src/engine/effects.ts`, `indicators.ts` |
| Moteur narratif (dialogues, événements) | `src/engine/game.ts` (dialogues), `conditions.ts` |
| Personnages (PNJ) | `src/engine/npc.ts`, `src/content/npcs.fr.json` |
| Décisions & calcul des conséquences | `game.ts` (`performAction`), `assign.ts`, `effects.ts` (délais, promesses) |
| Progression | `career.ts` (grades, XP, badges) |
| Contenus pédagogiques | `src/content/missions/*.json`, `resources.fr.json`, `src/engine/tools` |
| Services IA | `src/ai/coach.ts` (aucune clé dans l'app) |
| Interface | `src/ui/**` |
| Sauvegarde | `src/save/**` |
| Paiements | `src/monetization/entitlements.ts` (facturation réelle **non** branchée) |
| Ressources graphiques | `assets/manifest.json`, `src/ui/avatar.tsx`, `src/ui/screens/world.tsx` |

Le moteur (`src/engine`) n'importe ni React ni React Native : il est testé sous Node et réutilisable côté serveur
(par exemple pour rejouer et valider des parties).

## Modèle de simulation

- **Indicateurs d'équipe** (10, entiers 0-100) : motivation, confiance, productivité, qualité, cohésion, charge (haute = mauvaise), satisfaction client, performance financière, réputation, respect des règles.
- **État des PNJ** : confiance, motivation, satisfaction, charge, relations entre eux (−100..100), mémoire des décisions.
- **Effet** (`Effect`) : delta d'indicateurs, de PNJ, de relations, drapeaux, points pédagogiques, souvenirs, **promesses**, **conséquences différées** (`delayed`, en jours de jeu).
- **Journée** : une mission = un jour. Temps limité (unités), actions exclusives (`group`), conditions de disponibilité.
- **Fin de journée** : gains de compétence, XP, couplages (surcharge → motivation/qualité ; démotivation → productivité ; confiance basse → cohésion ; convergence des indicateurs d'équipe vers l'état réel des PNJ), jour +1.
- **Début de journée suivante** : application des conséquences différées échues, contrôle des promesses (non tenue → −15 de confiance et souvenir négatif).
- **Rejeu** : exécuté sur une copie ; seuls meilleur score, étoiles, XP différentielle, compétences (×0,5) et badges sont reportés. La carrière n'est pas altérée.
- **Promotion** : XP **et** nombre de compétences au niveau requis (jamais le seul nombre de missions).

## Sécurité du coach IA

`RemoteCoach` n'appelle que votre propre endpoint ; la réponse passe par `validateCoachReply` qui ne conserve que
`message`, `suggestions` (ids existants) et `difficulty` : tout champ `xp`, `score`, `premium`, `effect`… est ignoré.
En cas d'échec, repli automatique sur `RuleBasedCoach` (hors ligne). Aucun serveur n'est fourni dans ce dépôt.

## Internationalisation

UI : `src/i18n` (`t(clé)`), français complet, en/es/it en squelette avec repli. Contenu narratif : chaque mission
est un fichier ; ajouter une langue = ajouter un jeu de fichiers localisés et étendre le loader (non fait).
