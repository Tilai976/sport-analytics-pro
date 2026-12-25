# Rapport d'audit et de livraison

## Changements intégrés

### Moteur mathématique
- Reprise des formules du cahier des charges : moyennes 1,55 / 1,18, avantage domicile +0,35, pondération 40/60, Elo ±0,30 par 200 points et ajustements d'absences.
- Correction du gardien absent : le +0,50 est appliqué aux buts attendus de l'adversaire.
- Pondération des cinq matchs avec les coefficients 1,00 à 1,50.
- Distribution de Poisson et normalisation de la grille de scores jusqu'à 12 buts.
- Probabilités 1X2 arrondies de façon à totaliser exactement 100 % ; Over/Under et BTTS sont complémentaires.
- Seuils de Value Bets : >5 %, >8 % et >15 %.

### Buteurs et penalties
- Formule buteur conforme au cahier des charges : xG individuel, minutes, statut titulaire/remplaçant, xGA adverse, domicile/extérieur et blessure.
- Bonus tireur de penalty de 12 points de probabilité, plafonné à 99 %.
- Premier buteur = 35 % de la probabilité anytime ; brace = P(2 buts ou plus) via Poisson.
- Saisie des cotes Winamax anytime, premier buteur et 2+ buts ; détection des edges.
- Estimation indicative d'au moins un penalty lorsque les taux d'équipe sont disponibles, avec possibilité de comparer une cote Oui/Non.

### Import API-Football
- Catalogue courant de compétitions API-Football avec pays et saison ; catalogue statique de secours.
- Recherche des équipes liée à la compétition sélectionnée.
- Forme sur cinq matchs, statistiques saison, joueurs, xG/xGA par fixture lorsque disponibles, blessures et statistiques de penalties.
- Repli sur les matchs toutes compétitions lorsque l'échantillon d'une coupe est trop faible.
- Avertissements quand les données sont partielles ou proviennent d'une compétition de repli.
- Cache de réponses court pour limiter les appels répétés.

### Sécurité et nettoyage
- Clé API-Football déplacée derrière `api/football.ts`, protégée par une session Supabase.
- Suppression des références à la clé `VITE_API_FOOTBALL_KEY` côté navigateur.
- Inscription publique retirée de l'interface.
- Client Supabase de secours pour éviter un crash de l'application quand les variables ne sont pas présentes.
- Migration buteurs dupliquée supprimée et migration restante rendue ré-exécutable avec politiques RLS explicites.
- Ajout de `.env.example` et `.gitignore`.

## Vérifications réalisées

- 22 fichiers TypeScript/TSX passés par une transpilation de vérification syntaxique sans diagnostic.
- Tests directs du moteur exécutés avec Node après transpilation :
  - Exemple utilisateur : lambda domicile = 2,892.
  - Somme des probabilités 1X2 = 100,0 % après arrondi.
  - Over 2.5 + Under 2.5 = 100 %.
  - BTTS Oui + BTTS Non = 100 %.
  - Ajustement gardien absent et absences offensives vérifié.
  - Bonus penalty buteur et calcul de Value Bet vérifiés.

## Vérifications non réalisées

L'installation des dépendances (`npm ci`) a dépassé le délai disponible et le cache npm local ne contenait pas tous les paquets. Le build complet `npm run build` n'a donc pas pu être exécuté dans cet environnement. Il doit être lancé après extraction, avec accès au registre npm.

Aucun appel réel à API-Football ou Supabase n'a été exécuté : le ZIP ne contient volontairement aucun secret et l'environnement de production n'a pas été modifié.

## Points qui nécessitent une action dans les comptes

1. Créer une nouvelle clé API-Football si l'ancienne était stockée sous `VITE_API_FOOTBALL_KEY`, car une clé VITE peut avoir été exposée au navigateur.
2. Dans Vercel, ajouter `API_FOOTBALL_KEY` comme Secret côté serveur et supprimer `VITE_API_FOOTBALL_KEY`.
3. Conserver `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` pour le client.
4. Dans Supabase → Authentication → Settings, désactiver **Allow new users to sign up**.
5. Vérifier le schéma Supabase existant avant d'exécuter `002_scorers.sql`. L'archive reçue ne contient pas la migration initiale `001_init.sql`.
6. Lancer `npm ci` puis `npm run build`.

## Limites fonctionnelles restantes
- Les cotes Winamax ne sont pas importées automatiquement : elles sont saisies manuellement.
- Le catalogue API-Football ne garantit pas la disponibilité de chaque compétition ou marché sur Winamax.
- Les xG d'équipe sont une moyenne des 20 derniers matchs couverts au maximum, pas nécessairement un total de saison complet.
- Les titulaires sont estimés à partir des statistiques de saison jusqu'à disponibilité des compositions officielles.
- Les blessures et xG varient selon la couverture de l'API.
- Le dernier buteur n'est pas calculé : aucune formule temporelle n'a été fournie pour ce marché.
- Les données de penalties produisent une approximation Poisson, pas une analyse complète des fautes dans la surface.
