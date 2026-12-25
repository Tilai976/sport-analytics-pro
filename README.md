# Sport Analytics Pro

Application privée d'analyse footballistique construite avec React, TypeScript, Vite, Supabase et API-Football.

## Fonctionnalités présentes

- Import des compétitions courantes disponibles dans le catalogue API-Football.
- Import des équipes, cinq derniers matchs, statistiques de saison et joueurs.
- Récupération des xG/xGA par match lorsque la couverture API-Football les expose (échantillon des 20 derniers matchs au maximum).
- Récupération des absences et statistiques de penalties lorsque les endpoints et le plan API le permettent.
- Moteur Poisson avec pondération forme/xG, ajustement Elo et absences.
- Probabilités 1X2, Over/Under, BTTS et scores exacts les plus probables.
- Module buteurs : anytime, premier buteur, brace (2+ buts), et comparaison des cotes saisies.
- Estimation indicative d'au moins un penalty lorsque les données de penalties sont disponibles.
- Détection de Value Bets selon les seuils du cahier des charges.
- Connexion Supabase ; le formulaire d'inscription publique est retiré.

## Stack

- React 18, TypeScript, Vite, React Router
- Tailwind CSS
- Supabase Auth et Database
- API-Football v3 via une fonction serveur Vercel
- Recharts et Lucide React

## Variables d'environnement

### Vercel

Configure les variables suivantes dans Project → Settings → Environment Variables :

| Nom | Type | Usage |
|---|---|---|
| `VITE_SUPABASE_URL` | Config | URL publique Supabase |
| `VITE_SUPABASE_ANON_KEY` | Config/Secret selon l'interface | Clé publique anon/publishable Supabase |
| `API_FOOTBALL_KEY` | Secret | Clé privée API-Football côté serveur |

**Important :** supprime l'ancienne variable `VITE_API_FOOTBALL_KEY`. Une variable préfixée `VITE_` peut être exposée dans le bundle navigateur. La nouvelle clé doit être nommée exactement `API_FOOTBALL_KEY`, sans préfixe `VITE_`.

La fonction `api/football.ts` vérifie la session Supabase avant de transmettre une requête à API-Football. Elle limite également les endpoints accessibles.

### Développement local

Copie `.env.example` vers `.env` et renseigne les valeurs. Pour tester la fonction serveur API-Football localement, utilise Vercel CLI (`vercel dev`) : `npm run dev` lance Vite uniquement et ne lance pas `/api/football`.

## Base Supabase

L'archive reçue ne contient pas la migration initiale qui crée les tables `teams`, `matches` et `predictions`. Le projet suppose que le schéma de base existe déjà dans le projet Supabase associé.

La migration `supabase/migrations/002_scorers.sql` est la migration consolidée du module buteurs. Avant de l'exécuter sur un projet existant, vérifie l'historique des migrations et l'existence des tables `teams` et `predictions`. Ne l'exécute pas à l'aveugle en production.

Pour rendre l'accès réellement privé, désactive aussi dans Supabase → Authentication → Settings l'option **Allow new users to sign up**. Le retrait du bouton dans le front-end ne remplace pas ce réglage serveur.

## Moteur de calcul

Les formules et limites sont détaillées dans `MODEL_SPEC.md`.

- Forme récente : moyenne pondérée des cinq derniers matchs, du poids 1,00 au poids 1,50.
- Attaque et défense pondérées : 40 % forme récente + 60 % xG/xGA disponibles.
- Buts attendus : moyennes globales domicile 1,55 et extérieur 1,18 ; avantage domicile +0,35.
- Elo : 0,30 but par tranche de 200 points d'écart.
- Absences : meilleur buteur -0,30 ; joueur clé -0,08 ; gardien absent +0,50 but attendu pour l'adversaire.
- Simulation de Poisson et agrégation des marchés.
- Buteurs : formule xG ajusté, bonus penalty de 12 points de probabilité, premier buteur = 35 % de la probabilité anytime, brace via Poisson.
- Value Bet : edge = probabilité prédite - probabilité implicite (1/cote), seuil de détection supérieur à 5 %.

## Limites à connaître

- API-Football ne fournit pas tous les indicateurs pour toutes les compétitions. Une donnée absente reste absente et produit un avertissement.
- Les xG d'équipe sont agrégés sur les 20 derniers matchs couverts au maximum ; ce n'est pas nécessairement l'intégralité de la saison.
- Les titulaires déduits des statistiques de saison sont des titulaires probables, pas les compositions officielles. Vérifie les lineups officiels avant le match.
- Les blessures peuvent être indisponibles selon le plan et la compétition.
- Les penalties sont estimés à partir des fréquences de penalties des équipes ; cette approximation ne remplace pas un modèle détaillé des fautes dans la surface.
- Les cotes Winamax sont saisies manuellement dans cette version. Le catalogue API-Football ne constitue pas une liste garantie des marchés Winamax.
- Le calcul du dernier buteur n'est pas activé : le cahier des charges transmis fournit une formule pour le premier buteur, mais pas de modèle temporel validé pour le dernier buteur.

## Installation

```bash
npm ci
npm run build
```

Pour un déploiement Vercel, connecte le dépôt GitHub, configure les trois variables ci-dessus et déploie la branche `main`.

Usage personnel. Les probabilités sont des estimations statistiques et ne garantissent aucun résultat sportif.
