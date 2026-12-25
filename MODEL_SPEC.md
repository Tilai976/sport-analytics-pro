# Spécification du moteur de prédiction — Sport Analytics Pro

Ce document formalise les coefficients transmis et les garde-fous du moteur.

## 1. Forme récente

Pour les cinq derniers matchs, les poids sont :
- plus ancien : 1,00
- i=1 : 1,125
- i=2 : 1,25
- i=3 : 1,375
- plus récent : 1,50

La moyenne pondérée est la somme des valeurs multipliées par leurs poids, divisée par la somme des poids.

## 2. Attaque et défense pondérées

Lorsque les xG/xGA sont disponibles :

- Attaque pondérée = forme récente (buts marqués) × 0,40 + xG × 0,60
- Défense pondérée = forme récente (buts encaissés) × 0,40 + xGA × 0,60

Si les xG/xGA ne sont pas disponibles, le moteur utilise la forme réelle seule et ajoute un avertissement. Il ne convertit pas les buts en xG.

## 3. Buts attendus

Moyennes de référence :
- moyenne domicile : 1,55
- moyenne extérieur : 1,18
- avantage domicile : +0,35

Lambda domicile :

`(attaque domicile / 1,55) × (défense extérieur / 1,18) × 1,55 + 0,35`

Lambda extérieur :

`(attaque extérieur / 1,18) × (défense domicile / 1,55) × 1,18`

Exemple confirmé :

`(2,0 / 1,55) × (1,5 / 1,18) × 1,55 + 0,35 = 2,892372...`

Résultat affiché : **2,892 buts attendus**.

## 4. Elo

`Ajustement = (Elo domicile - Elo extérieur) / 200 × 0,3`

L'ajustement est ajouté au lambda domicile et soustrait au lambda extérieur.

L'Elo importé automatiquement dans cette version est un indicateur interne estimé depuis les résultats de saison, pas un classement Elo officiel.

## 5. Blessures et absences

- Meilleur buteur absent : -0,30 au lambda offensif de son équipe.
- Joueur clé absent : -0,08 au lambda offensif de son équipe.
- Gardien absent : +0,50 au lambda offensif de l'adversaire.

Les absences ne sont considérées confirmées que si l'endpoint de blessures renvoie des données. Sinon, le moteur affiche un avertissement et les champs peuvent être vérifiés manuellement.

## 6. Distribution de Poisson

`P(k) = (lambda^k × e^(-lambda)) / k!`

La grille de scores va de 0 à 12 buts par équipe. Les probabilités sont normalisées sur la grille pour que 1X2 totalise 100 % malgré la très faible queue de distribution au-delà de 12.

Marchés :
- 1X2 : somme des scores domicile supérieur, égal ou inférieur.
- Over 1,5 : total de buts ≥ 2.
- Over 2,5 : total de buts ≥ 3.
- Over 3,5 : total de buts ≥ 4.
- Under 2,5 : 1 - Over 2,5.
- BTTS Oui : les deux équipes marquent au moins un but.
- BTTS Non : 1 - BTTS Oui.

## 7. Buteurs

`xG ajusté = xG joueur × (minutes / 90) × coefficient titulaire × (xGA adverse / 1,55) × facteur domicile × facteur blessure`

Coefficients :
- titulaire : 1,00
- remplaçant : 0,30
- domicile : 1,08
- extérieur : 0,92
- blessé : 0

Probabilités :
- Anytime = `1 - Poisson(0, xG ajusté)`.
- Tireur de penalty : +0,12 (12 points de probabilité), plafonné à 99 %.
- Premier buteur = probabilité anytime × 0,35.
- Brace (2 buts ou plus) = `1 - P(0) - P(1)`.

Si le xG individuel est absent, le moteur ne fabrique pas de xG à partir des buts : la probabilité est nulle et un avertissement est affiché.

## 8. Penalties

Lorsque les statistiques de penalties par match des deux équipes sont disponibles, le moteur estime la probabilité d'au moins un penalty par :

`P(au moins un penalty) = 1 - exp(-(taux domicile + taux extérieur))`

C'est une approximation Poisson basée sur les penalties comptabilisés pour les équipes, pas un modèle complet des fautes dans la surface. Si les données sont absentes, aucune probabilité n'est affichée.

## 9. Value Bets

`Probabilité implicite = 1 / cote`

`Edge = probabilité prédite - probabilité implicite`

Seuils :
- edge > 15 % : exceptionnelle
- edge > 8 % : confirmée
- edge > 5 % : légère
- edge ≤ 5 % : aucune value affichée

Les cotes Winamax sont saisies manuellement dans la version actuelle. Les cotes invalides ou ≤ 1 sont ignorées.

## 10. Données et limites

- Les xG d'équipe sont calculés à partir des statistiques `Expected Goals` par fixture lorsque l'API les expose, sur les 20 derniers matchs couverts au maximum.
- Le nombre de matchs xG effectivement couverts est communiqué dans les avertissements.
- Les compétitions affichées proviennent du catalogue API-Football en cours ; cela ne certifie pas qu'elles soient toutes ouvertes aux paris Winamax.
- Le dernier buteur n'est pas calculé dans cette version faute de formule temporelle définie dans le cahier des charges.
