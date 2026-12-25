/**
 * Sport Analytics Pro — moteur Poisson / xG / Elo
 *
 * Les coefficients du cahier des charges sont conservés :
 * - Forme récente : 40 %
 * - xG/xGA de saison : 60 %
 * - Avantage domicile : +0,35 but
 * - Elo : 0,30 but par tranche de 200 points
 * - Absences : buteur -0,30 ; joueur clé -0,08 ; gardien adverse +0,50
 * - Buteurs : xG ajusté selon minutes, titularisation, défense, domicile et blessure
 *
 * Les valeurs manquantes ne sont jamais présentées comme des données réelles.
 */

const HOME_ADVANTAGE = 0.35;
const GLOBAL_AVG_GOALS_HOME = 1.55;
const GLOBAL_AVG_GOALS_AWAY = 1.18;
const RECENCY_WEIGHT = 0.5;
const SCORE_GRID_MAX = 12;

export interface TeamForm {
  goalsScored: number[];
  goalsConceded: number[];
  xGScored?: number[];
  xGConceded?: number[];
  isHome?: boolean[];
}

export interface PlayerStats {
  name: string;
  xG: number;
  shots: number;
  shotsOnTarget: number;
  minutesPlayed: number;
  goalsScored: number;
  gamesPlayed?: number;
  isStarter: boolean;
  isPenaltyTaker: boolean;
  isInjured: boolean;
  position?: string;
  anytimeOdds?: number;
  firstScorerOdds?: number;
  braceOdds?: number;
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
  homeFormHomeOnly?: { scored: number; conceded: number };
  awayFormAwayOnly?: { scored: number; conceded: number };
  /** Penalties tirés/obtenus par match selon les statistiques disponibles. */
  homePenaltiesPerMatch?: number;
  awayPenaltiesPerMatch?: number;
  injuryDataAvailable?: boolean;
}

export interface ValueBet {
  market: string;
  selection: string;
  odds: number;
  predictedProb: number;
  edge: number;
  impliedProb?: number;
  tier?: "exceptional" | "confirmed" | "slight";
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
  warnings: string[];
  penaltyYesProb?: number;
  penaltyNoProb?: number;
}

export interface ScorerPrediction {
  playerName: string;
  team: string;
  probAnytime: number;
  probFirst: number;
  probBrace: number;
  xG: number;
  confidence: number;
  warnings: string[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function factorial(n: number): number {
  let result = 1;
  for (let i = 2; i <= n; i += 1) result *= i;
  return result;
}

function poisson(lambda: number, goals: number): number {
  if (!Number.isFinite(lambda) || lambda < 0 || goals < 0) return 0;
  if (lambda === 0) return goals === 0 ? 1 : 0;
  return (Math.pow(lambda, goals) * Math.exp(-lambda)) / factorial(goals);
}

/** Pondération chronologique : l'index 0 est le plus ancien, le dernier le plus récent. */
export function calculateWeightedAverage(values: number[], recencyWeight = RECENCY_WEIGHT): number {
  const clean = values.filter((value) => Number.isFinite(value) && value >= 0);
  if (!clean.length) return 0;
  const weights = clean.map((_, index) =>
    1 + (index / Math.max(clean.length - 1, 1)) * recencyWeight
  );
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  return clean.reduce((sum, value, index) => sum + value * weights[index], 0) / weightTotal;
}

function calculateTeamForm(form: TeamForm) {
  return {
    scored: calculateWeightedAverage(form.goalsScored),
    conceded: calculateWeightedAverage(form.goalsConceded),
    xGScored: form.xGScored?.length ? calculateWeightedAverage(form.xGScored) : null,
    xGConceded: form.xGConceded?.length ? calculateWeightedAverage(form.xGConceded) : null,
  };
}

function validPositive(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value) && value > 0;
}

function calculateConfidence(
  context: MatchContext,
  hasAllTeamXG: boolean,
  homeFormLength: number,
  awayFormLength: number
): { score: number; warnings: string[] } {
  let score = 30;
  const warnings: string[] = [];
  const minMatches = Math.min(homeFormLength, awayFormLength);

  if (minMatches >= 5) score += 15;
  else if (minMatches >= 3) {
    score += 8;
    warnings.push("Forme récente limitée : moins de 5 matchs exploitables.");
  } else {
    score += 3;
    warnings.push("Forme récente insuffisante : moins de 3 matchs exploitables.");
  }

  if (hasAllTeamXG) score += 20;
  else warnings.push("xG/xGA de saison indisponibles : la forme réelle est utilisée seule.");

  if (Number.isFinite(context.homeElo) && Number.isFinite(context.awayElo)) score += 5;
  else warnings.push("Elo manquant ou invalide.");

  if (context.injuryDataAvailable) score += 5;
  else warnings.push("Absences non vérifiées : aucune absence n'est supposée confirmée.");

  if (
    context.homePenaltiesPerMatch !== undefined && context.awayPenaltiesPerMatch !== undefined
    && Number.isFinite(context.homePenaltiesPerMatch) && Number.isFinite(context.awayPenaltiesPerMatch)
    && context.homePenaltiesPerMatch >= 0 && context.awayPenaltiesPerMatch >= 0
  ) {
    score += 3;
  } else {
    warnings.push("Historique des penalties incomplet : probabilité de penalty non calculée.");
  }

  return { score: Math.min(85, Math.round(score)), warnings };
}

function applyEloAdjustment(
  homeLambda: number,
  awayLambda: number,
  homeElo: number,
  awayElo: number
) {
  const safeHomeElo = Number.isFinite(homeElo) ? homeElo : 1500;
  const safeAwayElo = Number.isFinite(awayElo) ? awayElo : 1500;
  const adjustment = ((safeHomeElo - safeAwayElo) / 200) * 0.3;
  return {
    home: Math.max(0.05, homeLambda + adjustment),
    away: Math.max(0.05, awayLambda - adjustment),
  };
}

function applyInjuryAdjustments(
  homeLambda: number,
  awayLambda: number,
  homeInjuries?: InjuryInfo,
  awayInjuries?: InjuryInfo
) {
  let home = homeLambda;
  let away = awayLambda;

  // Les absences offensives réduisent les buts attendus de leur propre équipe.
  if (homeInjuries) {
    if (homeInjuries.topScorerOut) home -= 0.3;
    home -= Math.max(0, homeInjuries.keyPlayersOut || 0) * 0.08;
    // Un gardien domicile absent augmente les buts attendus de l'adversaire.
    if (homeInjuries.goalkeeperOut) away += 0.5;
  }
  if (awayInjuries) {
    if (awayInjuries.topScorerOut) away -= 0.3;
    away -= Math.max(0, awayInjuries.keyPlayersOut || 0) * 0.08;
    if (awayInjuries.goalkeeperOut) home += 0.5;
  }

  return { home: Math.max(0.05, home), away: Math.max(0.05, away) };
}

function simulateMatch(homeLambda: number, awayLambda: number, maxGoals = SCORE_GRID_MAX) {
  const homeProbabilities = Array.from({ length: maxGoals + 1 }, (_, goals) => poisson(homeLambda, goals));
  const awayProbabilities = Array.from({ length: maxGoals + 1 }, (_, goals) => poisson(awayLambda, goals));
  const rawMass = homeProbabilities.reduce((sum, value) => sum + value, 0)
    * awayProbabilities.reduce((sum, value) => sum + value, 0);

  let homeWin = 0;
  let draw = 0;
  let awayWin = 0;
  let over1_5 = 0;
  let over2_5 = 0;
  let over3_5 = 0;
  let btts = 0;

  for (let homeGoals = 0; homeGoals <= maxGoals; homeGoals += 1) {
    for (let awayGoals = 0; awayGoals <= maxGoals; awayGoals += 1) {
      const joint = homeProbabilities[homeGoals] * awayProbabilities[awayGoals];
      if (homeGoals > awayGoals) homeWin += joint;
      else if (homeGoals === awayGoals) draw += joint;
      else awayWin += joint;

      const total = homeGoals + awayGoals;
      if (total >= 2) over1_5 += joint;
      if (total >= 3) over2_5 += joint;
      if (total >= 4) over3_5 += joint;
      if (homeGoals > 0 && awayGoals > 0) btts += joint;
    }
  }

  // Normalisation de la grille pour que les marchés 1X2 totalisent 100 %,
  // même si une petite masse de probabilité se trouve au-delà du score maximum.
  const denominator = rawMass > 0 ? rawMass : 1;
  return {
    homeWin: homeWin / denominator,
    draw: draw / denominator,
    awayWin: awayWin / denominator,
    over1_5: over1_5 / denominator,
    over2_5: over2_5 / denominator,
    over3_5: over3_5 / denominator,
    btts: btts / denominator,
  };
}

export function detectValueBets(
  prediction: MatchPrediction,
  odds: {
    homeWin?: number; draw?: number; awayWin?: number;
    over1_5?: number; over2_5?: number; over3_5?: number; under2_5?: number;
    bttsYes?: number; bttsNo?: number; penaltyYes?: number; penaltyNo?: number;
  }
): ValueBet[] {
  const markets: Array<{ market: string; selection: string; prob: number | undefined; odds: number | undefined }> = [
    { market: "1X2", selection: "1", prob: prediction.homeWinProb, odds: odds.homeWin },
    { market: "1X2", selection: "N", prob: prediction.drawProb, odds: odds.draw },
    { market: "1X2", selection: "2", prob: prediction.awayWinProb, odds: odds.awayWin },
    { market: "Buts", selection: "Over 1.5", prob: prediction.over1_5Prob, odds: odds.over1_5 },
    { market: "Buts", selection: "Over 2.5", prob: prediction.over2_5Prob, odds: odds.over2_5 },
    { market: "Buts", selection: "Over 3.5", prob: prediction.over3_5Prob, odds: odds.over3_5 },
    { market: "Buts", selection: "Under 2.5", prob: prediction.under2_5Prob, odds: odds.under2_5 },
    { market: "BTTS", selection: "Oui", prob: prediction.bttsYesProb, odds: odds.bttsYes },
    { market: "BTTS", selection: "Non", prob: prediction.bttsNoProb, odds: odds.bttsNo },
    { market: "Penalty", selection: "Au moins un penalty", prob: prediction.penaltyYesProb, odds: odds.penaltyYes },
    { market: "Penalty", selection: "Aucun penalty", prob: prediction.penaltyNoProb, odds: odds.penaltyNo },
  ];

  const values: ValueBet[] = [];
  for (const market of markets) {
    if (!validPositive(market.odds) || market.odds <= 1 || !Number.isFinite(market.prob)) continue;
    const predicted = clamp((market.prob as number) / 100, 0, 1);
    const implied = 1 / market.odds;
    const edge = predicted - implied;
    if (edge > 0.05) {
      const tier = edge > 0.15 ? "exceptional" : edge > 0.08 ? "confirmed" : "slight";
      values.push({
        market: market.market,
        selection: market.selection,
        odds: market.odds,
        predictedProb: Math.round(predicted * 1000) / 10,
        impliedProb: Math.round(implied * 1000) / 10,
        edge: Math.round(edge * 1000) / 10,
        tier,
      });
    }
  }
  return values.sort((a, b) => b.edge - a.edge);
}

export function generateMatchPrediction(
  context: MatchContext,
  odds?: {
    homeWin?: number; draw?: number; awayWin?: number;
    over1_5?: number; over2_5?: number; over3_5?: number; under2_5?: number;
    bttsYes?: number; bttsNo?: number; penaltyYes?: number; penaltyNo?: number;
  }
): MatchPrediction {
  const warnings: string[] = [];
  const homeForm = calculateTeamForm(context.homeTeamForm);
  const awayForm = calculateTeamForm(context.awayTeamForm);

  if (!homeForm.scored && !homeForm.conceded) warnings.push("Aucune forme exploitable pour l'équipe domicile.");
  if (!awayForm.scored && !awayForm.conceded) warnings.push("Aucune forme exploitable pour l'équipe extérieure.");

  // Pondération 40/60 exactement comme le cahier des charges.
  const homeAttack = validPositive(context.homexGSeason)
    ? homeForm.scored * 0.4 + context.homexGSeason * 0.6
    : homeForm.scored;
  const homeDefense = validPositive(context.homexGASeason)
    ? homeForm.conceded * 0.4 + context.homexGASeason * 0.6
    : homeForm.conceded;
  const awayAttack = validPositive(context.awayxGSeason)
    ? awayForm.scored * 0.4 + context.awayxGSeason * 0.6
    : awayForm.scored;
  const awayDefense = validPositive(context.awayxGASeason)
    ? awayForm.conceded * 0.4 + context.awayxGASeason * 0.6
    : awayForm.conceded;

  const hasAllTeamXG = [
    context.homexGSeason, context.homexGASeason,
    context.awayxGSeason, context.awayxGASeason,
  ].every(validPositive);

  // Formules de buts attendus fournies par l'utilisateur.
  let expectedHomeGoals =
    (homeAttack / GLOBAL_AVG_GOALS_HOME)
    * (awayDefense / GLOBAL_AVG_GOALS_AWAY)
    * GLOBAL_AVG_GOALS_HOME
    + HOME_ADVANTAGE;

  let expectedAwayGoals =
    (awayAttack / GLOBAL_AVG_GOALS_AWAY)
    * (homeDefense / GLOBAL_AVG_GOALS_HOME)
    * GLOBAL_AVG_GOALS_AWAY;

  // Elo puis blessures, conformément au flux validé.
  const eloAdjusted = applyEloAdjustment(
    expectedHomeGoals, expectedAwayGoals, context.homeElo, context.awayElo
  );
  const injuryAdjusted = applyInjuryAdjustments(
    eloAdjusted.home, eloAdjusted.away, context.homeInjuries, context.awayInjuries
  );

  // Garde-fou numérique : les λ extrêmes sont plafonnés et signalés.
  if (injuryAdjusted.home > 6 || injuryAdjusted.away > 6) {
    warnings.push("Buts attendus très élevés : plafonnement numérique appliqué à 6.");
  }
  const homeLambda = clamp(injuryAdjusted.home, 0.05, 6);
  const awayLambda = clamp(injuryAdjusted.away, 0.05, 6);
  const simulation = simulateMatch(homeLambda, awayLambda);

  const { score: confidenceScore, warnings: confidenceWarnings } = calculateConfidence(
    context,
    hasAllTeamXG,
    context.homeTeamForm.goalsScored.length,
    context.awayTeamForm.goalsScored.length
  );
  warnings.push(...confidenceWarnings);

  // Estimation de l'occurrence d'au moins un penalty à partir des fréquences
  // de penalties des deux équipes. Elle reste indicative, pas une certitude.
  let penaltyYesProb: number | undefined;
  let penaltyNoProb: number | undefined;
  if (
    context.homePenaltiesPerMatch !== undefined
    && context.awayPenaltiesPerMatch !== undefined
    && Number.isFinite(context.homePenaltiesPerMatch)
    && Number.isFinite(context.awayPenaltiesPerMatch)
    && context.homePenaltiesPerMatch >= 0
    && context.awayPenaltiesPerMatch >= 0
  ) {
    penaltyYesProb = (1 - Math.exp(-(context.homePenaltiesPerMatch + context.awayPenaltiesPerMatch))) * 100;
    penaltyNoProb = 100 - penaltyYesProb;
  }

  const oneXTwo = [
    Math.round(simulation.homeWin * 1000) / 10,
    Math.round(simulation.draw * 1000) / 10,
    Math.round(simulation.awayWin * 1000) / 10,
  ];
  const roundingCorrection = Math.round((100 - oneXTwo.reduce((sum, value) => sum + value, 0)) * 10) / 10;
  const largestOutcomeIndex = [simulation.homeWin, simulation.draw, simulation.awayWin]
    .indexOf(Math.max(simulation.homeWin, simulation.draw, simulation.awayWin));
  oneXTwo[largestOutcomeIndex] = Math.round((oneXTwo[largestOutcomeIndex] + roundingCorrection) * 10) / 10;

  const prediction: MatchPrediction = {
    homeWinProb: oneXTwo[0],
    drawProb: oneXTwo[1],
    awayWinProb: oneXTwo[2],
    over1_5Prob: Math.round(simulation.over1_5 * 1000) / 10,
    over2_5Prob: Math.round(simulation.over2_5 * 1000) / 10,
    over3_5Prob: Math.round(simulation.over3_5 * 1000) / 10,
    under2_5Prob: Math.round((1 - simulation.over2_5) * 1000) / 10,
    bttsYesProb: Math.round(simulation.btts * 1000) / 10,
    bttsNoProb: Math.round((1 - simulation.btts) * 1000) / 10,
    expectedHomeGoals: Math.round(homeLambda * 1000) / 1000,
    expectedAwayGoals: Math.round(awayLambda * 1000) / 1000,
    confidenceScore,
    modelUsed: "Poisson-xG-Elo-v3",
    bestBet: "",
    valueBets: [],
    warnings: [...new Set(warnings)],
    penaltyYesProb: penaltyYesProb === undefined ? undefined : Math.round(penaltyYesProb * 10) / 10,
    penaltyNoProb: penaltyNoProb === undefined ? undefined : Math.round(penaltyNoProb * 10) / 10,
  };

  if (odds) {
    prediction.valueBets = detectValueBets(prediction, odds);
    if (prediction.valueBets.length) {
      const best = prediction.valueBets[0];
      prediction.bestBet = `${best.market} — ${best.selection} @ ${best.odds} (+${best.edge}% edge)`;
    }
  }
  return prediction;
}

/** Probabilité buteur selon la formule exacte du cahier des charges. */
export function predictScorer(
  player: PlayerStats,
  _teamExpectedGoals: number,
  opponentxGA: number,
  isHome: boolean
): ScorerPrediction {
  const warnings: string[] = [];
  const hasValidXG = Number.isFinite(player.xG) && player.xG > 0;
  if (!Number.isFinite(opponentxGA) || opponentxGA <= 0) {
    warnings.push("xGA de la défense adverse indisponible : facteur neutre de 1,00 utilisé.");
  }

  if (!hasValidXG) warnings.push("xG individuel indisponible : probabilité non calculable de façon fiable.");
  if (player.isInjured) warnings.push("Joueur déclaré blessé : probabilité nulle.");
  if (!player.isStarter) warnings.push("Joueur non titulaire : coefficient remplaçant de 0,30 appliqué.");
  if (player.minutesPlayed <= 0) warnings.push("Temps de jeu indisponible.");

  const minutesFactor = clamp((Number(player.minutesPlayed) || 0) / 90, 0, 1);
  const starterFactor = player.isStarter ? 1 : 0.3;
  const opponentDefenseFactor = clamp(
    (Number.isFinite(opponentxGA) && opponentxGA > 0 ? opponentxGA : 1.55) / 1.55,
    0,
    3
  );
  const venueFactor = isHome ? 1.08 : 0.92;
  const injuryFactor = player.isInjured ? 0 : 1;

  let adjustedXG = hasValidXG
    ? player.xG * minutesFactor * starterFactor * opponentDefenseFactor * venueFactor * injuryFactor
    : 0;
  adjustedXG = clamp(adjustedXG, 0, 5);

  const poissonAnytime = (1 - poisson(adjustedXG, 0)) * 100;
  // Le bonus penalty est ajouté à la probabilité, comme dans la formule fournie.
  const probAnytime = clamp(poissonAnytime + (player.isPenaltyTaker ? 12 : 0), 0, 99);
  const probFirst = clamp(probAnytime * 0.35, 0, 99);
  const probBrace = clamp(
    (1 - poisson(adjustedXG, 0) - poisson(adjustedXG, 1)) * 100,
    0,
    99
  );

  let confidence = 20;
  if (hasValidXG) confidence += 30;
  if (player.gamesPlayed && player.gamesPlayed >= 5) confidence += 15;
  if (player.minutesPlayed >= 70) confidence += 15;
  if (player.isStarter) confidence += 10;
  if (player.isPenaltyTaker) confidence += 5;
  if (player.isInjured) confidence = 0;

  if (confidence < 50) warnings.push("Fiabilité limitée : vérifier les minutes, le statut et les xG du joueur.");

  return {
    playerName: player.name,
    team: isHome ? "domicile" : "extérieur",
    probAnytime: Math.round(probAnytime * 10) / 10,
    probFirst: Math.round(probFirst * 10) / 10,
    probBrace: Math.round(probBrace * 10) / 10,
    xG: Math.round(adjustedXG * 1000) / 1000,
    confidence: Math.min(95, confidence),
    warnings,
  };
}

export function detectScorerValueBets(
  predictions: ScorerPrediction[],
  oddsMap: Map<string, number>
): { player: string; prob: number; odds: number; edge: number }[] {
  const values: { player: string; prob: number; odds: number; edge: number }[] = [];
  for (const prediction of predictions) {
    const odds = oddsMap.get(prediction.playerName);
    if (!validPositive(odds) || odds <= 1) continue;
    const impliedProb = 1 / odds;
    const edge = prediction.probAnytime / 100 - impliedProb;
    if (edge > 0.05) {
      values.push({
        player: prediction.playerName,
        prob: prediction.probAnytime,
        odds,
        edge: Math.round(edge * 1000) / 10,
      });
    }
  }
  return values.sort((a, b) => b.edge - a.edge);
}


export interface ScorerMarketValueBet {
  player: string;
  market: "Buteur à tout moment" | "Premier buteur" | "2 buts ou plus";
  prob: number;
  odds: number;
  edge: number;
}

export function detectScorerMarketValueBets(
  predictions: ScorerPrediction[],
  oddsMap: Map<string, { anytime?: number; first?: number; brace?: number }>
): ScorerMarketValueBet[] {
  const values: ScorerMarketValueBet[] = [];
  for (const prediction of predictions) {
    const odds = oddsMap.get(prediction.playerName);
    if (!odds) continue;
    const markets: Array<{ market: ScorerMarketValueBet["market"]; probability: number; odds?: number }> = [
      { market: "Buteur à tout moment", probability: prediction.probAnytime, odds: odds.anytime },
      { market: "Premier buteur", probability: prediction.probFirst, odds: odds.first },
      { market: "2 buts ou plus", probability: prediction.probBrace, odds: odds.brace },
    ];
    for (const market of markets) {
      if (!validPositive(market.odds) || market.odds <= 1) continue;
      const edge = market.probability / 100 - 1 / market.odds;
      if (edge > 0.05) {
        values.push({
          player: prediction.playerName,
          market: market.market,
          prob: market.probability,
          odds: market.odds,
          edge: Math.round(edge * 1000) / 10,
        });
      }
    }
  }
  return values.sort((a, b) => b.edge - a.edge);
}

export function getTopScores(
  prediction: MatchPrediction,
  limit = 5
): { score: string; prob: number }[] {
  const scores: { score: string; prob: number }[] = [];
  for (let homeGoals = 0; homeGoals <= SCORE_GRID_MAX; homeGoals += 1) {
    for (let awayGoals = 0; awayGoals <= SCORE_GRID_MAX; awayGoals += 1) {
      const probability = poisson(prediction.expectedHomeGoals, homeGoals)
        * poisson(prediction.expectedAwayGoals, awayGoals);
      scores.push({ score: `${homeGoals}-${awayGoals}`, prob: probability * 100 });
    }
  }
  return scores
    .sort((a, b) => b.prob - a.prob)
    .slice(0, Math.max(1, limit))
    .map((item) => ({ ...item, prob: Math.round(item.prob * 1000) / 1000 }));
}
