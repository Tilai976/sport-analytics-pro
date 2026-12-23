# Guide API-Football - Sport Analytics Pro

## Qu'est-ce que API-Football ?

API-Football est une API qui fournit des données football en temps réel :
- Stats d'équipes (buts, xG, forme, classement)
- Stats de joueurs (buts, xG, tirs, minutes)
- Matchs du jour et à venir
- Cotes bookmaker (avec certains plans)

## Comment obtenir une clé API

1. Va sur https://www.api-football.com
2. Clique sur **Pricing** ou **Get API Key**
3. Choisis un plan :
   - **Free** : 100 requêtes/jour (limité mais suffisant pour tester)
   - **Pro** : ~19€/mois pour 7500 requêtes/jour (recommandé pour usage régulier)
4. Crée un compte et récupère ta clé API

## Configurer l'API dans le projet

1. Dans le fichier `.env` à la racine du projet, ajoute :

```
VITE_API_FOOTBALL_KEY=ta-cle-api-ici
```

2. Redémarre le serveur de développement (`npm run dev`)

3. Sur Vercel, ajoute aussi la variable :
   - Va dans **Settings > Environment Variables**
   - Ajoute `VITE_API_FOOTBALL_KEY` avec ta clé
   - Redéploie

## Comment ça marche dans le site

### Import automatique des stats

1. Va sur **Nouvelle prédiction**
2. En haut de page, tu vois la section **"Import automatique via API-Football"**
3. Sélectionne le championnat (Ligue 1, Premier League, etc.)
4. Tape le nom de l'équipe domicile et clique sur la loupe
5. Sélectionne l'équipe dans la liste
6. Fais de même pour l'équipe extérieur
7. Clique sur **"Charger les stats automatiquement"**

### Ce qui se charge automatiquement

- Forme des 5 derniers matchs (buts marqués/encaissés)
- Stats de la saison (buts moyens, xG si disponible)
- Liste des joueurs avec leurs stats (pour le module buteurs)

### Limites de l'API gratuite

- 100 requêtes/jour maximum
- Pas de xG avancé (xG n'est pas disponible sur le plan gratuit)
- Stats basiques uniquement

### Avec le plan Pro

- 7500 requêtes/jour
- Stats avancées
- Cotes bookmaker en temps réel
- Données plus complètes

## Sans clé API

Le site fonctionne parfaitement sans clé API. Tu dois juste saisir les stats manuellement dans le formulaire. L'API est un bonus pour automatiser la récupération des données.
