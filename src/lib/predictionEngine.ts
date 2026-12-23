/**
 * Moteur de prédiction sportive V2 - Football
 * Basé sur : Poisson, Elo, xG, forme pondérée, blessures, gardiens
 * + Module buteurs avec xG individuel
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
  xG: number;           // xG moyen sur les 10 derniers matchs
  shots: number;        // Tirs par match
  shotsOnTarget: number; // Tirs cadrés par match
  minutesPlayed: number; // Minutes moyennes
  goalsScored: number;  // Buts sur les 10 derniers
  isStarter: boolean;   // Titulaire ou non
  isPenaltyTaker: boolean; // Tireur de penalty
  isInjured: boolean;
}

export interface InjuryInfo {
  keyPlayersOut: number;  // Nombre de joueurs clés absents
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
  homexGASeason?: number;  // xG encaissés
  awayxGASeason?: number;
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
}

export interface ScorerPrediction {
  playerName: string;
  team: string;
  probAnytime: number;   // Probabilité de marquer (anytime)
  probFirst: number;     // Probabilité de marquer en premier
  probBrace: number;     // Probabilité de marquer 2+
  xG: number;
  confidence: number;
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

// ============ CALCUL DE LA FORME ============

function calculateWeightedAverage(values: number[], recencyWeight: number = 0.5): number {
  const n = values.length;
  if (n === 0) return 0;
  // Pondération : matchs plus récents comptent plus
  const weights = values.map((_, i) => 1 + (i / Math.max(n - 1, 1)) * recencyWeight);
  const totalWeight = weights.reduce((s, w) => s + w, 0);
  return values.reduce((s, v, i) => s + v * weights[i], 0) / totalWeight;
}

function calculateTeamForm(form: TeamForm): {
  scored: number;
  conceded: number;
  xGScored: number;
  xGConceded: number;
} {
  const scored = calculateWeightedAverage(form.goalsScored);
  const conceded = calculateWeightedAverage(form.goalsConceded);
  const xGScored = form.xGScored ? calculateWeightedAverage(form.xGScored) : scored;
  const xGConceded = form.xGConceded ? calculateWeightedAverage(form.xGConceded) : conceded;
  return { scored, conceded, xGScored, xGConceded };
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

  // Absence du meilleur buteur
  if (injuries.topScorerOut) {
    goalAdjustment -= 0.3;
  }

  // Absence de joueurs clés
  goalAdjustment -= injuries.keyPlayersOut * 0.08;

  // Absence du gardien
  if (injuries.goalkeeperOut) {
    concededAdjustment += 0.5;
  }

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
  // Différence de 200 points Elo = ~0.3 buts d'avantage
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
  scoreDistribution: Map<string, number>;
} {
  let homeWin = 0, draw = 0, awayWin = 0;
  let over1_5 = 0, over2_5 = 0, over3_5 = 0, btts = 0;
  const scoreDistribution = new Map<string, number>();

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

      scoreDistribution.set(`${h}-${a}`, jointProb);
    }
  }

  return { homeWin, draw, awayWin, over1_5, over2_5, over3_5, btts, scoreDistribution };
}

// ============ SCORE DE CONFIANCE ============

function calculateConfidence(
  context: MatchContext,
  hasxGData: boolean
): number {
  let score = 50; // Base

  // Qualité des données de forme
  const homeMatches = context.homeTeamForm.goalsScored.length;
  const awayMatches = context.awayTeamForm.goalsScored.length;
  const minMatches = Math.min(homeMatches, awayMatches);
  score += Math.min(15, minMatches * 3);

  // Présence de xG
  if (hasxGData) score += 15;

  // Écart Elo
  const eloDiff = Math.abs(context.homeElo - context.awayElo);
  score += Math.min(10, eloDiff / 40);

  // Informations sur les blessures
  if (context.homeInjuries || context.awayInjuries) score += 5;

  // Données xG saison
  if (context.homexGSeason && context.awayxGSeason) score += 10;

  return Math.min(98, Math.round(score));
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
  const threshold = 0.05; // 5% edge minimum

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

// ============ FONCTION PRINCIPALE : PRÉDICTION DE MATCH ============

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
  // 1. Calculer la forme pondérée
  const homeForm = calculateTeamForm(context.homeTeamForm);
  const awayForm = calculateTeamForm(context.awayTeamForm);

  // 2. Combiner forme récente (40%) et xG saison (60%) si disponible
  const hasxGData = !!(context.homexGSeason && context.awayxGSeason);

  const homeAttackStrength = hasxGData
    ? homeForm.xGScored * 0.4 + (context.homexGSeason || homeForm.xGScored) * 0.6
    : homeForm.scored;

  const homeDefenseStrength = hasxGData
    ? homeForm.xGConceded * 0.4 + (context.homexGASeason || homeForm.xGConceded) * 0.6
    : homeForm.conceded;

  const awayAttackStrength = hasxGData
    ? awayForm.xGScored * 0.4 + (context.awayxGSeason || awayForm.xGScored) * 0.6
    : awayForm.scored;

  const awayDefenseStrength = hasxGData
    ? awayForm.xGConceded * 0.4 + (context.awayxGASeason || awayForm.xGConceded) * 0.6
    : awayForm.conceded;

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
    expectedHomeGoals,
    expectedAwayGoals,
    context.homeInjuries,
    true
  );
  const awayAdjusted = applyInjuryAdjustment(
    expectedAwayGoals,
    expectedHomeGoals,
    context.awayInjuries,
    false
  );

  expectedHomeGoals = homeAdjusted.goals;
  expectedAwayGoals = awayAdjusted.goals;

  // 5. Ajustement Elo
  const eloAdjusted = applyEloAdjustment(
    expectedHomeGoals,
    expectedAwayGoals,
    context.homeElo,
    context.awayElo
  );

  // 6. Simuler le match
  const simulation = simulateMatch(eloAdjusted.home, eloAdjusted.away);

  // 7. Score de confiance
  const confidenceScore = calculateConfidence(context, hasxGData);

  // 8. Détecter les value bets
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
    modelUsed: "Poisson-xG-Elo-v2",
    bestBet: "",
    valueBets: [],
  };

  // Déterminer le meilleur pari
  if (odds) {
    prediction.valueBets = detectValueBets(prediction, odds);
    if (prediction.valueBets.length > 0) {
      prediction.bestBet = `${prediction.valueBets[0].selection} @ ${prediction.valueBets[0].odds} (+${prediction.valueBets[0].edge}% edge)`;
    }
  }

  return prediction;
}

// ============ MODULE BUTEURS ============

/**
 * Calcule la probabilité qu'un joueur marque dans un match
 * Basé sur son xG individuel, les buts attendus de son équipe,
 * et la qualité de la défense adverse
 */
export function predictScorer(
  player: PlayerStats,
  teamExpectedGoals: number,
  opponentxGA: number,  // xG encaissés par l'adversaire
  isHome: boolean
): ScorerPrediction {
  // 1. Probabilité de base = 1 - Poisson(0, xG ajusté)
  // xG ajusté selon les minutes jouées et la qualité de l'adversaire
  const opponentFactor = opponentxGA / GLOBAL_AVG_GOALS_HOME; // >1 = défense faible
  const minutesFactor = player.minutesPlayed / 90;
  const starterFactor = player.isStarter ? 1.0 : 0.3;
  const injuryFactor = player.isInjured ? 0 : 1;

  const adjustedxG =
    player.xG *
    minutesFactor *
    starterFactor *
    opponentFactor *
    injuryFactor *
    (isHome ? 1.08 : 0.92); // Avantage domicile léger pour l'attaquant

  // 2. Probabilité anytime = 1 - P(0 buts)
  const probAnytime = 1 - poisson(adjustedxG, 0);

  // 3. Probabilité premier buteur
  // Approximation : anytime * 0.35 (environ 35% des buts anytime sont le premier)
  const probFirst = probAnytime * 0.35;

  // 4. Probabilité brace (2+ buts)
  const probBrace = 1 - poisson(adjustedxG, 0) - poisson(adjustedxG, 1);

  // 5. Bonus penalty
  const penaltyBonus = player.isPenaltyTaker ? 0.12 : 0; // ~12% de chances de tirer un penalty

  // 6. Confiance basée sur la qualité des données
  const confidence = Math.min(95, Math.round(
    40 + // base
    (player.goalsScored > 3 ? 15 : player.goalsScored * 3) + // forme buteuse
    (player.xG > 0.4 ? 15 : player.xG * 30) + // xG élevé
    (player.isStarter ? 10 : 0) + // titulaire
    (player.minutesPlayed > 70 ? 10 : player.minutesPlayed / 7) + // minutes
    (penaltyBonus * 50) // penalty
  ));

  return {
    playerName: player.name,
    team: isHome ? "domicile" : "extérieur",
    probAnytime: Math.round((probAnytime + penaltyBonus) * 1000) / 10,
    probFirst: Math.round(probFirst * 1000) / 10,
    probBrace: Math.round(probBrace * 1000) / 10,
    xG: Math.round(adjustedxG * 100) / 100,
    confidence,
  };
}

/**
 * Détecte les value bets buteurs
 */
export function detectScorerValueBets(
  predictions: ScorerPrediction[],
  oddsMap: Map<string, number> // playerName -> odds anytime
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

/**
 * Calcule les scores les plus probables
 */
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
