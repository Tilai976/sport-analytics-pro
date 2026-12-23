# Sport Analytics Pro v2.0

Dashboard d'analyse sportive personnel avec moteur de prédiction Poisson-xG-Elo et module buteurs.

## Fonctionnalités

- **Moteur Poisson-xG-Elo v2** : prédiction des résultats avec xG, Elo, forme pondérée, blessures
- **Module buteurs** : probabilité de marquer par joueur (anytime, premier but, brace)
- **Détection value bets** : comparaison automatique avec les cotes bookmaker
- **Scores probables** : top 5 des scores les plus probables
- **Sauvegarde** : historique des prédictions dans Supabase
- **Authentification** : connexion/inscription via Supabase Auth

## Stack technique

- React 18 + TypeScript + Vite
- Tailwind CSS
- Supabase (Auth + Database)
- Recharts (graphiques)
- Lucide React (icônes)

## Installation

### 1. Prérequis

- Node.js 18+
- Un compte [Supabase](https://supabase.com)
- (Optionnel) Un compte [API-Football](https://www.api-football.com) pour les données automatiques

### 2. Cloner et installer

```bash
git clone <repo>
cd sport-analytics-dashboard-v2
npm install
```

### 3. Configurer Supabase

1. Crée un projet sur [supabase.com](https://supabase.com)
2. Va dans **SQL Editor > New query**
3. Copie-colle le contenu de `supabase/migrations/001_init.sql` (du v1) puis exécute
4. Copie-colle le contenu de `supabase/migrations/002_scorers.sql` puis exécute
5. Va dans **Project Settings > API** et récupère :
   - `URL` → `VITE_SUPABASE_URL`
   - `anon public` → `VITE_SUPABASE_ANON_KEY`

### 4. Configurer les variables d'environnement

```bash
cp .env.example .env
```

Remplis le fichier `.env` :

```
VITE_SUPABASE_URL=https://votre-projet.supabase.co
VITE_SUPABASE_ANON_KEY=votre-cle-anon
VITE_API_FOOTBALL_KEY=votre-cle-api-football  # optionnel
```

### 5. Lancer en local

```bash
npm run dev
```

Ouvre http://localhost:5173 dans ton navigateur.

### 6. Déployer sur Vercel

1. Pousse le code sur GitHub
2. Connecte ton repo sur [vercel.com](https://vercel.com)
3. Ajoute les variables d'environnement dans Vercel (mêmes que dans `.env`)
4. Déploie

## Utilisation

### Analyse d'un match

1. Va sur **Nouvelle prédiction**
2. Remplis les noms des équipes et leurs Elo
3. Entre les buts des 5 derniers matchs (séparés par des virgules)
4. (Recommandé) Active **Options avancées** et entre les xG saison + cotes bookmaker
5. Clique sur **Lancer l'analyse**

### Analyse des buteurs

1. Va sur l'onglet **Buteurs**
2. Ajoute les attaquants de chaque équipe avec leurs stats (xG, minutes, buts sur 10 matchs)
3. Coche **Pen** si le joueur est tireur de penalty
4. Lance l'analyse pour voir les probabilités anytime / premier but / brace

### Sources de données xG

- [Understat](https://understat.com) : xG gratuit par joueur et équipe
- [FBref](https://fbref.com) : stats détaillées
- [API-Football](https://www.api-football.com) : API payante (~19€/mois)

## Structure du moteur

```
src/lib/predictionEngine.ts
  ├── generateMatchPrediction()   # Prédiction match (1X2, O/U, BTTS)
  ├── predictScorer()             # Probabilité buteur individuel
  ├── detectValueBets()           # Détection des value bets
  ├── detectScorerValueBets()     # Value bets buteurs
  └── getTopScores()              # Scores les plus probables
```

## Licence

Usage personnel uniquement. Les paris sportifs comportent des risques financiers.
