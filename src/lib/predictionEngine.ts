/**
 * Moteur de prédiction sportive V2.1 - Football
 * Corrections apportées :
 * - Séparation buts réels / xG (plus de fallback automatique)
 * - Clamp des probabilités buteurs (max 99%)
 * - Forme domicile/extérieur séparée
 * - Score de confiance recalibré (plus réaliste)
 * - Bonus penalty corrigé (ne dépasse pas 100%)
 */

// ============ PARAMÈTRES GLOBAUX ============
const HOME_ADVANTAGE = 0.35;
const GLOBAL_AVG_GOALS_HOME = 1.55;
const GLOBAL_AVG_GOALS_AWAY = 1.18;

// ============ TYPES ============

export interface TeamForm {
  goalsScored: number[];
  goalsConceded: number[];
  xGScored?: number[];
  xGConceded?: number[];
  isHome: boolean[];
}

export interface PlayerStats {
  name: string;
  xG: number;
  shots: number;
  shotsOnTarget: number;
  minutesPlayed: number;
  goalsScored: number;
  isStarter: boolean;
  isPenaltyTaker: boolean;
  isInjured: boolean;
}

export interface InjuryInfo {
  keyPlayersOut: number;
  topScorerOut: boolean;
  goalkeeperOut: boolean;
}

export interface MatchContext {
  homeTeamForm: TeamForm;
  awayTeamForm: TeamForm;
  homeElo: number;
  awayElo: number;
  homeInjuries?: InjuryInfo;
  awayInjuries?: InjuryInfo;
  homexGSeason?: number;
  awayxGSeason?: number;
  homexGASeason?: number;
  awayxGASeason?: number;
  // Nouveau : forme séparée domicile/extérieur
  homeFormHomeOnly?: { scored: number; conceded: number };
  awayFormAwayOnly?: { scored: number; conceded: number };
}

export interface MatchPrediction {
  homeWinProb: number;
  drawProb: number;
  awayWinProb: number;
  over1_5Prob: number;
  over2_5Prob: number;
  over3_5Prob: number;
  under2_5Prob: number;
  bttsYesProb: number;
  bttsNoProb: number;
  expectedHomeGoals: number;
  expectedAwayGoals: number;
  confidenceScore: number;
  modelUsed: string;
  bestBet: string;
  valueBets: ValueBet[];
  warnings: string[]; // NOUVEAU : alertes sur la qualité des données
}

export interface ScorerPrediction {
  playerName: string;
  team: string;
  probAnytime: number;
  probFirst: number;
  probBrace: number;
  xG: number;
  confidence: number;
  warnings: string[]; // NOUVEAU
}

export interface ValueBet {
  market: string;
  selection: string;
  odds: number;
  predictedProb: number;
  edge: number;
}

// ============ UTILITAIRES MATHÉMATIQUES ============

function factorial(n: number): number {
  if (n <= 1) return 1;
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

function poisson(lambda: number, k: number): number {
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / factorial(k);
}

/** Clamp une valeur entre min et max */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// ============ CALCUL DE LA FORME ============

function calculateWeightedAverage(values: number[], recencyWeight: number = 0.5): number {
  const n = values.length;
  if (n === 0) return 0;
  const weights = values.map((_, i) => 1 + (i / Math.max(n - 1, 1)) * recencyWeight);
  const totalWeight = weights.reduce((s, w) => s + w, 0);
  return values.reduce((s, v, i) => s + v * weights[i], 0) / totalWeight;
}

/**
 * NOUVEAU V2.1 : Calcule la forme en séparant domicile et extérieur
 * Retourne aussi la forme globale pour compatibilité
 */
function calculateTeamForm(form: TeamForm): {
  scored: number;
  conceded: number;
  xGScored: number | null;
  xGConceded: number | null;
  homeScored: number | null;
  homeConceded: number | null;
  awayScored: number | null;
  awayConceded: number | null;
} {
  const scored = calculateWeightedAverage(form.goalsScored);
  const conceded = calculateWeightedAverage(form.goalsConceded);

  // xG séparés - si disponibles
  const xGScored = form.xGScored ? calculateWeightedAverage(form.xGScored) : null;
  const xGConceded = form.xGConceded ? calculateWeightedAverage(form.xGConceded) : null;

  // Forme domicile uniquement
  const homeIndices = form.isHome.map((h, i) => h ? i : -1).filter(i => i !== -1);
  const homeScored = homeIndices.length > 0
    ? calculateWeightedAverage(homeIndices.map(i => form.goalsScored[i]))
    : null;
  const homeConceded = homeIndices.length > 0
    ? calculateWeightedAverage(homeIndices.map(i => form.goalsConceded[i]))
    : null;

  // Forme extérieur uniquement
  const awayIndices = form.isHome.map((h, i) => !h ? i : -1).filter(i => i !== -1);
  const awayScored = awayIndices.length > 0
    ? calculateWeightedAverage(awayIndices.map(i => form.goalsScored[i]))
    : null;
  const awayConceded = awayIndices.length > 0
    ? calculateWeightedAverage(awayIndices.map(i => form.goalsConceded[i]))
    : null;

  return { scored, conceded, xGScored, xGConceded, homeScored, homeConceded, awayScored, awayConceded };
}

// ============ AJUSTEMENTS ============

function applyInjuryAdjustment(
  expectedGoals: number,
  expectedConceded: number,
  injuries?: InjuryInfo,
  isHome: boolean = true
): { goals: number; conceded: number } {
  if (!injuries) return { goals: expectedGoals, conceded: expectedConceded };

  let goalAdjustment = 0;
  let concededAdjustment = 0;

  if (injuries.topScorerOut) goalAdjustment -= 0.3;
  goalAdjustment -= injuries.keyPlayersOut * 0.08;
  if (injuries.goalkeeperOut) concededAdjustment += 0.5;

  return {
    goals: Math.max(0.3, expectedGoals + goalAdjustment),
    conceded: Math.max(0.3, expectedConceded + concededAdjustment),
  };
}

function applyEloAdjustment(
  homeLambda: number,
  awayLambda: number,
  homeElo: number,
  awayElo: number
): { home: number; away: number } {
  const eloDiff = homeElo - awayElo;
  const adjustment = (eloDiff / 200) * 0.3;
  return {
    home: Math.max(0.3, homeLambda + adjustment),
    away: Math.max(0.3, awayLambda - adjustment),
  };
}

// ============ SIMULATION DU MATCH ============

function simulateMatch(
  homeLambda: number,
  awayLambda: number,
  maxGoals: number = 10
): {
  homeWin: number;
  draw: number;
  awayWin: number;
  over1_5: number;
  over2_5: number;
  over3_5: number;
  btts: number;
} {
  let homeWin = 0, draw = 0, awayWin = 0;
  let over1_5 = 0, over2_5 = 0, over3_5 = 0, btts = 0;

  for (let h = 0; h <= maxGoals; h++) {
    const pHome = poisson(homeLambda, h);
    for (let a = 0; a <= maxGoals; a++) {
      const pAway = poisson(awayLambda, a);
      const jointProb = pHome * pAway;

      if (h > a) homeWin += jointProb;
      else if (h === a) draw += jointProb;
      else awayWin += jointProb;

      if (h + a > 1.5) over1_5 += jointProb;
      if (h + a > 2.5) over2_5 += jointProb;
      if (h + a > 3.5) over3_5 += jointProb;
      if (h > 0 && a > 0) btts += jointProb;
    }
  }

  return { homeWin, draw, awayWin, over1_5, over2_5, over3_5, btts };
}

// ============ SCORE DE CONFIANCE V2.1 (recalibré) ============

/**
 * V2.1 : Score de confiance recalibré pour être plus réaliste.
 * Avant : 50 base + bonus pouvait atteindre 98 facilement
 * Maintenant : 30 base, max 85, avec pénalités si données manquantes
 */
function calculateConfidence(
  context: MatchContext,
  hasxGData: boolean,
  homeFormLength: number,
  awayFormLength: number
): { score: number; warnings: string[] } {
  let score = 30; // Base plus basse
  const warnings: string[] = [];

  // Qualité des données de forme
  const minMatches = Math.min(homeFormLength, awayFormLength);
  if (minMatches >= 5) {
    score += 15;
  } else if (minMatches >= 3) {
    score += 8;
    warnings.push("Données de forme limitées (< 5 matchs)");
  } else {
    score += 3;
    warnings.push("Données de forme insuffisantes (< 3 matchs)");
  }

  // Présence de xG
  if (hasxGData) {
    score += 20;
  } else {
    warnings.push("xG non fourni - prédictions basées sur les buts réels (moins fiable)");
  }

  // Écart Elo
  const eloDiff = Math.abs(context.homeElo - context.awayElo);
  if (eloDiff > 100) {
    score += Math.min(10, eloDiff / 50);
  }

  // Informations sur les blessures
  if (context.homeInjuries || context.awayInjuries) {
    score += 5;
  }

  // Données xG saison
  if (context.homexGSeason && context.awayxGSeason) {
    score += 10;
  } else {
    warnings.push("xG saison non fourni");
  }

  // Pénalité si forme H/A non séparée
  if (!context.homeFormHomeOnly || !context.awayFormAwayOnly) {
    warnings.push("Forme domicile/extérieur non différenciée");
  }

  const finalScore = Math.min(85, Math.round(score));

  if (finalScore < 50) {
    warnings.push("Confiance faible - les prédictions peuvent être imprécises");
  }

  return { score: finalScore, warnings };
}

// ============ DÉTECTION DES VALUE BETS ============

export function detectValueBets(
  prediction: MatchPrediction,
  odds: {
    homeWin?: number;
    draw?: number;
    awayWin?: number;
    over1_5?: number;
    over2_5?: number;
    over3_5?: number;
    under2_5?: number;
    bttsYes?: number;
    bttsNo?: number;
  }
): ValueBet[] {
  const values: ValueBet[] = [];
  const threshold = 0.05;

  const markets = [
    { market: "1X2", selection: "1", prob: prediction.homeWinProb / 100, odds: odds.homeWin },
    { market: "1X2", selection: "X", prob: prediction.drawProb / 100, odds: odds.draw },
    { market: "1X2", selection: "2", prob: prediction.awayWinProb / 100, odds: odds.awayWin },
    { market: "Over/Under 1.5", selection: "Over 1.5", prob: prediction.over1_5Prob / 100, odds: odds.over1_5 },
    { market: "Over/Under 2.5", selection: "Over 2.5", prob: prediction.over2_5Prob / 100, odds: odds.over2_5 },
    { market: "Over/Under 3.5", selection: "Over 3.5", prob: prediction.over3_5Prob / 100, odds: odds.over3_5 },
    { market: "Over/Under 2.5", selection: "Under 2.5", prob: prediction.under2_5Prob / 100, odds: odds.under2_5 },
    { market: "BTTS", selection: "Oui", prob: prediction.bttsYesProb / 100, odds: odds.bttsYes },
    { market: "BTTS", selection: "Non", prob: prediction.bttsNoProb / 100, odds: odds.bttsNo },
  ];

  for (const m of markets) {
    if (!m.odds) continue;
    const impliedProb = 1 / m.odds;
    const edge = m.prob - impliedProb;
    if (edge > threshold) {
      values.push({
        market: m.market,
        selection: m.selection,
        odds: m.odds,
        predictedProb: Math.round(m.prob * 1000) / 10,
        edge: Math.round(edge * 1000) / 10,
      });
    }
  }

  return values.sort((a, b) => b.edge - a.edge);
}

// ============ FONCTION PRINCIPALE : PRÉDICTION DE MATCH V2.1 ============

export function generateMatchPrediction(
  context: MatchContext,
  odds?: {
    homeWin?: number;
    draw?: number;
    awayWin?: number;
    over1_5?: number;
    over2_5?: number;
    over3_5?: number;
    under2_5?: number;
    bttsYes?: number;
    bttsNo?: number;
  }
): MatchPrediction {
  const warnings: string[] = [];

  // 1. Calculer la forme pondérée (avec séparation H/A)
  const homeForm = calculateTeamForm(context.homeTeamForm);
  const awayForm = calculateTeamForm(context.awayTeamForm);

  // 2. V2.1 : Utiliser UNIQUEMENT les xG si disponibles, sinon buts réels avec avertissement
  const hasxGData = !!(context.homexGSeason && context.awayxGSeason);

  let homeAttackStrength: number;
  let homeDefenseStrength: number;
  let awayAttackStrength: number;
  let awayDefenseStrength: number;

  if (hasxGData) {
    // xG saison prioritaires, forme xG en complément
    homeAttackStrength = (context.homexGSeason || 0) * 0.6 + (homeForm.xGScored || context.homexGSeason || 1) * 0.4;
    homeDefenseStrength = (context.homexGASeason || 0) * 0.6 + (homeForm.xGConceded || context.homexGASeason || 1) * 0.4;
    awayAttackStrength = (context.awayxGSeason || 0) * 0.6 + (awayForm.xGScored || context.awayxGSeason || 1) * 0.4;
    awayDefenseStrength = (context.awayxGASeason || 0) * 0.6 + (awayForm.xGConceded || context.awayxGASeason || 1) * 0.4;
  } else {
    // Pas de xG : on utilise les buts réels mais avec un avertissement
    homeAttackStrength = homeForm.scored;
    homeDefenseStrength = homeForm.conceded;
    awayAttackStrength = awayForm.scored;
    awayDefenseStrength = awayForm.conceded;
    warnings.push("Prédictions basées sur les buts réels (xG recommandé pour plus de précision)");
  }

  // 3. Calculer les buts attendus de base
  let expectedHomeGoals =
    (homeAttackStrength / GLOBAL_AVG_GOALS_HOME) *
    (awayDefenseStrength / GLOBAL_AVG_GOALS_AWAY) *
    GLOBAL_AVG_GOALS_HOME +
    HOME_ADVANTAGE;

  let expectedAwayGoals =
    (awayAttackStrength / GLOBAL_AVG_GOALS_AWAY) *
    (homeDefenseStrength / GLOBAL_AVG_GOALS_HOME) *
    GLOBAL_AVG_GOALS_AWAY;

  // 4. Ajustement blessures
  const homeAdjusted = applyInjuryAdjustment(
    expectedHomeGoals, expectedAwayGoals, context.homeInjuries, true
  );
  const awayAdjusted = applyInjuryAdjustment(
    expectedAwayGoals, expectedHomeGoals, context.awayInjuries, false
  );

  expectedHomeGoals = homeAdjusted.goals;
  expectedAwayGoals = awayAdjusted.goals;

  // 5. Ajustement Elo
  const eloAdjusted = applyEloAdjustment(
    expectedHomeGoals, expectedAwayGoals, context.homeElo, context.awayElo
  );

  // 6. Simuler le match
  const simulation = simulateMatch(eloAdjusted.home, eloAdjusted.away);

  // 7. Score de confiance V2.1
  const { score: confidenceScore, warnings: confWarnings } = calculateConfidence(
    context, hasxGData, context.homeTeamForm.goalsScored.length, context.awayTeamForm.goalsScored.length
  );
  warnings.push(...confWarnings);

  // 8. Construire la prédiction
  const prediction: MatchPrediction = {
    homeWinProb: Math.round(simulation.homeWin * 1000) / 10,
    drawProb: Math.round(simulation.draw * 1000) / 10,
    awayWinProb: Math.round(simulation.awayWin * 1000) / 10,
    over1_5Prob: Math.round(simulation.over1_5 * 1000) / 10,
    over2_5Prob: Math.round(simulation.over2_5 * 1000) / 10,
    over3_5Prob: Math.round(simulation.over3_5 * 1000) / 10,
    under2_5Prob: Math.round((1 - simulation.over2_5) * 1000) / 10,
    bttsYesProb: Math.round(simulation.btts * 1000) / 10,
    bttsNoProb: Math.round((1 - simulation.btts) * 1000) / 10,
    expectedHomeGoals: Math.round(eloAdjusted.home * 100) / 100,
    expectedAwayGoals: Math.round(eloAdjusted.away * 100) / 100,
    confidenceScore,
    modelUsed: "Poisson-xG-Elo-v2.1",
    bestBet: "",
    valueBets: [],
    warnings: [...new Set(warnings)], // dédupliquer
  };

  // 9. Détecter les value bets
  if (odds) {
    prediction.valueBets = detectValueBets(prediction, odds);
    if (prediction.valueBets.length > 0) {
      prediction.bestBet = `${prediction.valueBets[0].selection} @ ${prediction.valueBets[0].odds} (+${prediction.valueBets[0].edge}% edge)`;
    }
  }

  return prediction;
}

// ============ MODULE BUTEURS V2.1 (CORRIGÉ) ============

/**
 * V2.1 : Calcule la probabilité qu'un joueur marque
 * CORRECTIONS :
 * - Clamp des probabilités (max 99%)
 * - Bonus penalty intégré dans le xG ajusté, pas ajouté après
 * - Avertissements si données insuffisantes
 */
export function predictScorer(
  player: PlayerStats,
  teamExpectedGoals: number,
  opponentxGA: number,
  isHome: boolean
): ScorerPrediction {
  const warnings: string[] = [];

  // 1. Facteurs d'ajustement
  const opponentFactor = opponentxGA / GLOBAL_AVG_GOALS_HOME;
  const minutesFactor = clamp(player.minutesPlayed / 90, 0.1, 1);
  const starterFactor = player.isStarter ? 1.0 : 0.3;
  const injuryFactor = player.isInjured ? 0 : 1;

  if (!player.isStarter) warnings.push("Joueur non titulaire - probabilité réduite");
  if (player.isInjured) warnings.push("Joueur blessé");
  if (player.minutesPlayed < 45) warnings.push("Temps de jeu limité");
  if (player.xG < 0.15) warnings.push("xG très faible - données peu fiables");

  // 2. xG ajusté du joueur
  let adjustedxG =
    player.xG *
    minutesFactor *
    starterFactor *
    opponentFactor *
    injuryFactor *
    (isHome ? 1.08 : 0.92);

  // 3. V2.1 : Bonus penalty intégré dans le xG (pas ajouté après)
  // Un penalty = ~0.76 xG en moyenne, sur ~10 matchs = +0.076 xG/match
  if (player.isPenaltyTaker) {
    adjustedxG += 0.08; // ~0.08 xG/match de bonus penalty
  }

  // 4. Probabilités (clampées entre 0 et 99%)
  const probAnytimeRaw = 1 - poisson(adjustedxG, 0);
  const probAnytime = clamp(probAnytimeRaw * 100, 0, 99);

  const probFirstRaw = probAnytimeRaw * 0.35;
  const probFirst = clamp(probFirstRaw * 100, 0, 99);

  const probBraceRaw = 1 - poisson(adjustedxG, 0) - poisson(adjustedxG, 1);
  const probBrace = clamp(probBraceRaw * 100, 0, 99);

  // 5. Confiance recalibrée V2.1
  const confidence = Math.min(85, Math.round(
    25 +
    (player.goalsScored > 3 ? 12 : player.goalsScored * 3) +
    (player.xG > 0.4 ? 12 : player.xG * 25) +
    (player.isStarter ? 8 : 0) +
    (player.minutesPlayed > 70 ? 8 : player.minutesPlayed / 9) +
    (player.isPenaltyTaker ? 5 : 0)
  ));

  if (confidence < 40) {
    warnings.push("Confiance faible - stats insuffisantes");
  }

  return {
    playerName: player.name,
    team: isHome ? "domicile" : "extérieur",
    probAnytime: Math.round(probAnytime * 10) / 10,
    probFirst: Math.round(probFirst * 10) / 10,
    probBrace: Math.round(probBrace * 10) / 10,
    xG: Math.round(adjustedxG * 100) / 100,
    confidence,
    warnings: [...new Set(warnings)],
  };
}

export function detectScorerValueBets(
  predictions: ScorerPrediction[],
  oddsMap: Map<string, number>
): { player: string; prob: number; odds: number; edge: number }[] {
  const values = [];
  for (const pred of predictions) {
    const odds = oddsMap.get(pred.playerName);
    if (!odds) continue;
    const impliedProb = 1 / odds;
    const edge = pred.probAnytime / 100 - impliedProb;
    if (edge > 0.05) {
      values.push({
        player: pred.playerName,
        prob: pred.probAnytime,
        odds,
        edge: Math.round(edge * 1000) / 10,
      });
    }
  }
  return values.sort((a, b) => b.edge - a.edge);
}

export function getTopScores(
  prediction: MatchPrediction,
  limit: number = 5
): { score: string; prob: number }[] {
  const scores = [];
  for (let h = 0; h <= 6; h++) {
    for (let a = 0; a <= 6; a++) {
      const prob = poisson(prediction.expectedHomeGoals, h) * poisson(prediction.expectedAwayGoals, a);
      scores.push({ score: `${h}-${a}`, prob: Math.round(prob * 1000) / 10 });
    }
  }
  return scores.sort((a, b) => b.prob - a.prob).slice(0, limit);
}
