# Ajouter une mission

Une mission est un fichier JSON typé par `Mission` (`src/engine/types.ts`). **Aucune modification du moteur.**

1. Copier `src/content/missions/m03.json` en `m11.json` et adapter. Champs obligatoires : `id`, `world` (1-10), `order`,
   `title`, `difficulty` (1-3), `minGrade`, `intro`, `context`, `npcs`, `objectives`, `dayGoals`, `time`, `maxPoints`,
   `infos`, `actions`, `dialogues`, `events`, `endings`, `alternatives`, `debriefNotes`, `tools`, `resources`.
2. Déclarer la mission dans `src/content/index.ts` (import + tableau `MISSION_FILES`).
3. Écrire deux **parcours de référence** dans `walkthroughs` (`best` et `poor`) : ils servent de tests automatiques.
4. `npm run validate:content` (références, impasses de dialogue, infos jamais révélées, fins, etc.).
5. Calibrer : mettre dans les fins des seuils symboliques `{"points":">=","value":"@0.8"}` (fraction du maximum), puis
   `npx tsx scripts/calibrate.ts` fixe `maxPoints` sur le meilleur parcours et résout les seuils.
6. `npm test` : le test générique impose best ≥ 85 %, poor < 40 %, fins différentes, scores bornés, déterminisme.

## Vocabulaire du format

- **Action** : `kind` = `investigate` (révèle des infos), `talk` (ouvre un dialogue), `decision` (fiche avantages / limites / risques),
  `assign` (répartition de tâches), `tool` (outil interactif, qualité exigée `minQuality`). `cost` en unités de temps.
  `group` rend des actions exclusives. `email` en fait un message de la messagerie. `outcomes` : première issue dont la condition
  est vraie (résultat dépendant du contexte).
- **Condition** : `flag`, `info`, `done`, `not`, `all`, `any`, `ind`, `npc`, `rel`, `time`, `points`, `promise`, `completed`.
- **Effet** : `ind`, `npc`, `rel`, `flags` (préfixe `g:` = persistant sur la carrière), `points`, `memory`,
  `promise` (`inDays`), `fulfil`, `delayed` (`inDays`).
- **Texte** : jetons `{{client}}`, `{{produit}}`, `{{lieu}}`, `{{projet}}`, `{{equipe}}`, `{{joueur}}` adaptés au secteur choisi.
- **Éviter** les réponses caricaturales : chaque choix doit avoir une logique plausible, et les stratégies alternatives du débriefing
  doivent présenter avantages, limites et risques.
