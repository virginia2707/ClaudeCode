# Fonctionnalités : terminées, partielles, restantes

Légende : ✅ terminé et vérifié · 🟡 partiel / simplifié · ❌ non fait.
« Vérifié » = tests automatisés (73, vitest) et/ou parcours de l'interface dans Chromium (export web). **Aucun test sur appareil Android réel ni sur émulateur n'a été fait.**

## Phase 1 — MVP (critères du cahier des charges)

| Exigence | État | Détail |
|---|---|---|
| Environnement professionnel interactif | 🟡 | Carte de 7 salles, bureau du manager, navigation, actions par salle. Décors = blocs isométriques vectoriels **placeholders**, pas de déplacement d'avatar ni d'animations |
| Avatar | ✅ | Prénom, teint, 4 coiffures + couleurs, tenue, lunettes, expérience, objectifs ; 6 expressions (SVG original) |
| Six collaborateurs virtuels | ✅ | Compétences, objectifs, besoins, motivations, confiance, charge, satisfaction, mémoire, relations entre eux |
| Dix missions complètes | 🟡 | 10 missions jouables avec 4 fins chacune, mais **de profondeur inégale** : m01, m06, m07, m10 sont riches ; m03, m05, m08 ont peu ou pas de dialogue (m08 : aucun) |
| Dialogues à embranchements | ✅ | Variantes de texte et choix conditionnés par l'état (confiance, infos, etc.) |
| Moteur de conséquences | ✅ | Effets immédiats, différés (jours de jeu), promesses, couplages, mémoire ; testé |
| Système XP | ✅ | XP différentielle au rejeu, anti-farm sur compétences |
| Trois niveaux de carrière | ✅ | Manager trainee → Team Leader → Junior Manager (conditions XP + compétences). Les 7 grades suivants sont définis mais verrouillés « contenu à venir » |
| Cinq outils interactifs | ✅ | Eisenhower, SMART, RACI, SBI, GROW (explication, exemple, saisie, évaluation, export texte/presse-papiers) ; utilisables en mission |
| Sauvegarde locale | ✅ | AsyncStorage (pas SQLite), 3 emplacements + auto, somme de contrôle, reprise en cours de mission, export/import, suppression totale ; testé, rechargement navigateur vérifié |
| Débriefing pédagogique | ✅ | Décisions, informations ignorées, conséquences, compétences, alternatives (pour/contre/risques), risques à long terme, recommandations, notes personnalisées |
| Sans API payante ni serveur | ✅ | Aucun appel réseau dans l'application |

## Écrans (20 demandés)
✅ Lancement · ✅ Présentation interactive (4 étapes + consentement) · ✅ Avatar · ✅ Secteur · ✅ Carte de l'entreprise · ✅ Bureau du manager ·
✅ Dialogue · ✅ Prise de décision · ✅ Messagerie · ✅ Tableau de bord d'équipe · 🟡 Planning (frise de la journée + liste de priorités avec contrôle du temps ; pas d'exécution automatique d'un plan) ·
✅ Carte des missions · ✅ Bilan de journée · ✅ Débriefing · ✅ Profil de compétences (radar, barres, historique, badges) · ✅ Boîte à outils ·
🟡 Coach (hors ligne uniquement) · 🟡 Boutique (aucun paiement) · ✅ Paramètres · ✅ Sauvegardes

## Mécaniques de gameplay
✅ dialogues à embranchements · ✅ déplacement entre espaces · 🟡 glisser-déposer : remplacé par une **sélection tâche → personne** (pas de geste de glisser) ·
🟡 planning · 🟡 réunions et négociation (modélisées en décisions/dialogues, pas de mini-jeu dédié) · ✅ résolution de conflits (m07) ·
✅ sélection de collaborateurs / répartition (m07, m08, m09) · ✅ urgences (m08) · ❌ gestion de budget interactive · ❌ réponses libres (phase 3)

## Progression et méta
✅ XP, grades, badges (9), historique · ❌ arbre de compétences · ❌ récompenses cosmétiques · ❌ challenges quotidiens/hebdomadaires · ❌ missions spéciales

## Modes de jeu
✅ Carrière · ✅ Mission (carte des missions, rejeu) · ✅ Formation (boîte à outils + fiches) · ❌ Challenge quotidien · ❌ Bac à sable · ❌ Crise · ❌ Entretien

## Contenu
- Missions : **10 sur les 100 visées** (mondes 1 à 5 et mission finale du monde 8 ; mondes 6, 7, 9, 10 : aucune mission).
- Secteurs : 8 choisissables ; 🟡 seul le **vocabulaire** change (jetons {{client}}, {{lieu}}…), pas les situations ni les personnages.
- Langues : français complet. en/es/it = squelette d'interface (clés partielles, repli sur le français) ; **contenu des missions uniquement en français**.
- Outils : 5 sur 16 implémentés ; les 11 autres sont listés « À venir » (non cliquables).
- Droit du travail : aucun contenu inclus.

## IA
✅ mode sans IA complet · ✅ validateur de réponses (l'IA ne peut pas toucher aux scores) · ✅ `RemoteCoach` avec repli (testé avec un faux `fetch`) ·
❌ **aucun serveur d'IA fourni**, jamais testé contre un vrai modèle · ❌ conversations libres · ❌ scénarios adaptatifs · ❌ quota affiché/appliqué

## Monétisation
🟡 modèle freemium décrit et logique de droits testée (`entitlements.ts`), **désactivée** (`ENFORCE_PAYWALL=false`) ; ❌ aucune facturation réelle (Play Billing/RevenueCat) ; ❌ offre Business.

## Accessibilité, conformité
✅ libellés d'accessibilité sur les contrôles, taille de texte (3 niveaux), thème clair/sombre, `reduceMotion` pris en compte pour la fenêtre modale ·
🟡 contrastes non audités formellement · ❌ **effets sonores et sous-titres : aucun son fourni** (réglage présent mais sans effet) · ❌ non testé avec TalkBack ·
✅ collecte nulle, consentement d'information, suppression des données · ❌ politique de confidentialité hébergée, documents juridiques.

## Technique restant
❌ SQLite · ❌ Supabase / authentification / synchronisation · ❌ AAB signé et configuration Google Play (voir docs/ANDROID_BUILD.md) ·
❌ tests sur appareil réel et d'interface automatisés (seuls des parcours Playwright ad hoc ont été exécutés, non inclus) · ❌ icône / splash natifs.
