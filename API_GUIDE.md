# Guide API-Football — Sport Analytics Pro

## Sécurité de la clé API

Le navigateur ne doit jamais recevoir la clé API-Football. Le projet utilise désormais la fonction serveur `api/football.ts` comme proxy same-origin, protégé par une session Supabase valide.

Dans Vercel → Project → Settings → Environment Variables, ajoute :

- `API_FOOTBALL_KEY` : ta clé API-Football (type Secret, Production et Preview selon tes besoins).
- `VITE_SUPABASE_URL` : URL du projet Supabase.
- `VITE_SUPABASE_ANON_KEY` : clé publique anon/publishable Supabase.

La clé `API_FOOTBALL_KEY` ne doit pas commencer par `VITE_`. Supprime l'ancienne variable `VITE_API_FOOTBALL_KEY` de Vercel pour qu'elle ne soit pas exposée dans le bundle navigateur, puis redéploie le projet.

## Données récupérées

L'import automatique essaie de récupérer :
- Les cinq derniers matchs terminés dans la compétition sélectionnée.
- Les buts marqués/encaissés et un Elo interne estimé à partir des résultats de saison.
- Les statistiques de saison disponibles.
- Les xG/xGA par match lorsque la couverture les expose, agrégés sur les 20 derniers matchs au maximum.
- Les joueurs, minutes, apparitions, buts, tirs et xG individuels lorsque l'API les fournit.
- Les penalties de saison lorsque le endpoint les expose.
- Les blessures lorsque l'abonnement et la compétition permettent d'y accéder.

Les buts par match ne sont jamais présentés comme des xG. Les xG d'équipe sont lus dans les statistiques de fixture lorsque l'API les expose ; l'échantillon est limité aux 20 derniers matchs et ne représente pas nécessairement toute la saison. Si l'API ne fournit pas les xG, le moteur utilise la forme de buts réelle avec un avertissement.

## Compétitions

Le sélecteur charge le catalogue des compétitions courantes d'API-Football. Le catalogue API-Football n'est pas une liste garantie des compétitions ouvertes par Winamax : les marchés et cotes doivent être vérifiés sur Winamax.

## Développement local

Le proxy est une fonction Vercel. Pour la tester localement, utiliser Vercel CLI (`vercel dev`) avec `API_FOOTBALL_KEY` défini dans l'environnement serveur. Un simple `vite dev` ne lance pas automatiquement les fonctions serverless.

## Limites

La disponibilité des statistiques, blessures, xG, cotes et événements varie selon la compétition, la saison et le plan API-Football. Les champs indisponibles restent explicitement signalés.
