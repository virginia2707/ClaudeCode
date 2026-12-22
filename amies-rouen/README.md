# Amies de Rouen (nom provisoire)

Application web + mobile (PWA) de sorties amicales entre femmes majeures, à Rouen.
Association : **adhésion 15 €/an** (à partir de la date de paiement), sorties gratuites, ateliers éventuellement payants.
Chaque sortie a son **groupe WhatsApp** ; l'application gère la liste des sorties, les inscriptions et la modération.

Le nom se change dans un seul fichier : `src/lib/constants.ts` (`APP_NAME`).

## Lancer en local

```bash
cd amies-rouen
npm install
cp .env.example .env     # puis éditer JWT_SECRET
npx prisma db push       # crée la base SQLite
npm run seed             # admin + membre de démo + 3 sorties
npm run dev
```

Comptes de démo : `admin@amies-rouen.test` (mot de passe `SEED_ADMIN_PASSWORD`, défaut `Admin1234!`)
et `camille@amies-rouen.test` / `Camille1234!`.

## Règles métier implémentées

- **Majeures uniquement** : l'inscription refuse moins de 18 ans (date de naissance) et exige l'acceptation de la charte.
- **Adhésion** 15 €/an : sans adhésion active, on peut voir les sorties mais pas s'inscrire ni proposer. Un renouvellement avant l'échéance s'ajoute à la date de fin.
- **Sorties** : proposées par une membre → statut *En attente* → l'admin valide ou refuse (avec motif). Les sorties de membres sont gratuites ; seul l'admin crée des ateliers payants.
- **Inscriptions** : places limitées, liste d'attente avec promotion automatique à chaque désinscription.
- **Lien WhatsApp** : visible uniquement par les inscrites confirmées, l'organisatrice et l'admin ; format `https://chat.whatsapp.com/…` exigé.
- **Modération** : bouton « Signaler » sur chaque sortie (sortie, organisatrice ou participante). L'admin peut bannir : le compte ne peut plus se connecter, sa session est invalidée, ses inscriptions à venir sont retirées et ses sorties annulées. Journal des décisions dans `/admin/signalements`.
- **Paiements** : `PAYMENT_PROVIDER=mock` simule le paiement (développement). En `manual` : la membre paie sur HelloAsso (`HELLOASSO_MEMBERSHIP_URL`), clique « J'ai payé », l'admin confirme dans `/admin/paiements` après vérification dans HelloAsso.

## À faire avant l'ouverture

- Créer le compte HelloAsso, renseigner `HELLOASSO_MEMBERSHIP_URL`, passer `PAYMENT_PROVIDER` à `manual`.
  (Une confirmation automatique par webhook HelloAsso reste à brancher : `settlePayment()` dans `src/lib/payments.ts` est le point d'entrée.)
- Faire valider la charte (`/charte`), les statuts, les mentions légales et la politique RGPD par l'association.
- Envoi d'e-mails (rappels, mot de passe oublié) : non implémenté.
- Production : passer Prisma sur MySQL, fixer un `JWT_SECRET` fort, héberger en HTTPS.
- Application mobile : installable via le navigateur (PWA, `manifest`). Une appli native (Expo) pourra réutiliser la même base et la même logique.
