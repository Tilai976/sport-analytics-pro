/**
 * Service API-Football v3
 * Récupère automatiquement les stats des équipes et joueurs
 * Doc: https://www.api-football.com/documentation-v3
 */

const API_KEY = import.meta.env.VITE_API_FOOTBALL_KEY;
const BASE_URL = "https://v3.football.api-sports.io";

const headers = {
  "x-rapidapi-key": API_KEY || "",
  "x-rapidapi-host": "v3.football.api-sports.io",
};

// IDs des championnats populaires
export const LEAGUE_IDS: Record<string, number> = {
  "Ligue 1": 61,
  "Premier League": 39,
  "La Liga": 140,
  "Serie A": 135,
  "Bundesliga": 78,
  "UAE Pro League": 303,
  "Ligue 2": 62,
  "Champions League": 2,
  "Europa League": 3,
  "Liga Portugal": 94,
  "Eredivisie": 88,
  "Jupiler Pro League": 144,
  "Scottish Premiership": 179,
  "Super League Greece": 197,
  "Süper Lig": 203,
  "Premiership": 307,
};

export const LEAGUE_NAMES = Object.keys(LEAGUE_IDS);

export interface TeamForm {
  goalsScored: number[];
  goalsConceded: number[];
  isHome: boolean[];
}

export interface TeamStats {
  form: TeamForm;
  elo: number;
  xGSeason?: number;
  xGASeason?: number;
}

export interface PlayerStat {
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

export interface AutoImportResult {
  homeTeam: string;
  awayTeam: string;
  homeStats: TeamStats;
  awayStats: TeamStats;
  homePlayers: PlayerStat[];
  awayPlayers: PlayerStat[];
}

export function isApiKeyConfigured(): boolean {
  return !!API_KEY && API_KEY.length > 10;
}

function getCurrentSeason(): number {
  const now = new Date();
  const month = now.getMonth() + 1;
  // Si on est entre juillet et décembre, c'est la saison en cours (ex: 2024 pour 2024-2025)
  // Si on est entre janvier et juin, c'est aussi la saison en cours
  return now.getFullYear() - (month < 7 ? 1 : 0);
}

/**
 * Recherche une équipe par nom
 */
export async function searchTeam(teamName: string): Promise<{ id: number; name: string; country: string } | null> {
  if (!isApiKeyConfigured()) {
    throw new Error("Clé API-Football non configurée. Ajoute VITE_API_FOOTBALL_KEY dans ton fichier .env et redéploie.");
  }

  const res = await fetch(`${BASE_URL}/teams?search=${encodeURIComponent(teamName)}`, { headers });
  const data = await res.json();

  if (!data.response || data.response.length === 0) return null;
  const team = data.response[0];
  return { id: team.team.id, name: team.team.name, country: team.team.country };
}

/**
 * Récupère les 5 derniers matchs d'une équipe
 */
export async function getTeamForm(teamId: number): Promise<TeamForm> {
  const season = getCurrentSeason();
  const res = await fetch(
    `${BASE_URL}/fixtures?team=${teamId}&season=${season}&last=5`,
    { headers }
  );
  const data = await res.json();

  const goalsScored: number[] = [];
  const goalsConceded: number[] = [];
  const isHome: boolean[] = [];

  for (const match of (data.response || []).slice(0, 5)) {
    const home = match.teams.home.id === teamId;
    isHome.push(home);
    if (home) {
      goalsScored.push(match.goals.home ?? 0);
      goalsConceded.push(match.goals.away ?? 0);
    } else {
      goalsScored.push(match.goals.away ?? 0);
      goalsConceded.push(match.goals.home ?? 0);
    }
  }

  return { goalsScored, goalsConceded, isHome };
}

/**
 * Récupère les stats de la saison pour une équipe dans un championnat
 */
export async function getTeamSeasonStats(teamId: number, leagueId: number): Promise<{
  xG: number;
  xGA: number;
  form: string;
}> {
  const season = getCurrentSeason();
  const res = await fetch(
    `${BASE_URL}/teams/statistics?team=${teamId}&league=${leagueId}&season=${season}`,
    { headers }
  );
  const data = await res.json();
  const stats = data.response;

  if (!stats) return { xG: 0, xGA: 0, form: "" };

  const played = stats.fixtures?.played?.total || 1;
  const goalsFor = stats.goals?.for?.total || 0;
  const goalsAgainst = stats.goals?.against?.total || 0;

  // Si l'API ne fournit pas de xG, on utilise les buts réels comme fallback
  const xG = typeof goalsFor === "number" ? goalsFor / played : 0;
  const xGA = typeof goalsAgainst === "number" ? goalsAgainst / played : 0;

  return { xG, xGA, form: stats.form || "" };
}

/**
 * Récupère les joueurs d'une équipe avec leurs stats
 * Utilise /players/squads pour l'effectif puis /players pour les stats
 */
export async function getTeamPlayers(teamId: number): Promise<PlayerStat[]> {
  const season = getCurrentSeason();

  // 1. Récupérer l'effectif actuel
  const squadRes = await fetch(`${BASE_URL}/players/squads?team=${teamId}`, { headers });
  const squadData = await squadRes.json();

  if (!squadData.response || !squadData.response[0]?.players) {
    return [];
  }

  const squad = squadData.response[0].players as any[];

  // 2. Récupérer les stats détaillées des joueurs
  const players: PlayerStat[] = [];

  for (const p of squad.slice(0, 15)) { // Limiter à 15 joueurs pour éviter trop d'appels
    try {
      const statsRes = await fetch(
        `${BASE_URL}/players?id=${p.id}&team=${teamId}&season=${season}`,
        { headers }
      );
      const statsData = await statsRes.json();
      const playerData = statsData.response?.[0];

      if (!playerData) continue;

      const stats = playerData.statistics?.[0];
      if (!stats) continue;

      const games = stats.games?.appearences || 0;
      if (games === 0) continue; // Joueur sans match cette saison

      const minutes = stats.games?.minutes || 0;
      const goals = stats.goals?.total || 0;
      const shots = stats.shots?.total || 0;
      const shotsOn = stats.shots?.on || 0;
      const xG = stats.goals?.expected || 0;
      const lineups = stats.games?.lineups || 0;
      const position = stats.games?.position || "N/A";

      // Ne garder que les attaquants et milieux offensifs
      if (position && !["Attacker", "Forward", "Midfielder", "MF"].some(pos => position.includes(pos))) {
        continue;
      }

      players.push({
        name: playerData.player.name,
        xG: games > 0 ? Math.round((xG / games) * 100) / 100 : 0,
        shots: games > 0 ? Math.round((shots / games) * 10) / 10 : 0,
        shotsOnTarget: games > 0 ? Math.round((shotsOn / games) * 10) / 10 : 0,
        minutesPlayed: games > 0 ? Math.round(minutes / games) : 0,
        goalsScored: goals,
        isStarter: games > 0 ? (lineups / games) > 0.5 : false,
        isPenaltyTaker: false, // L'API ne fournit pas cette info directement
        isInjured: playerData.player.injured || false,
      });
    } catch (e) {
      console.warn(`Erreur récupération stats joueur ${p.name}:`, e);
    }
  }

  // Trier par xG décroissant et prendre les 6 meilleurs
  return players.sort((a, b) => b.xG - a.xG).slice(0, 6);
}

/**
 * Import complet automatique pour un match
 */
export async function autoImportMatch(
  leagueName: string,
  homeTeamName: string,
  awayTeamName: string
): Promise<AutoImportResult> {
  const leagueId = LEAGUE_IDS[leagueName];
  if (!leagueId) {
    throw new Error(`Championnat "${leagueName}" non reconnu.`);
  }

  // Recherche des équipes
  const [homeTeam, awayTeam] = await Promise.all([
    searchTeam(homeTeamName),
    searchTeam(awayTeamName),
  ]);

  if (!homeTeam) throw new Error(`Équipe "${homeTeamName}" non trouvée`);
  if (!awayTeam) throw new Error(`Équipe "${awayTeamName}" non trouvée`);

  // Récupération parallèle des stats (forme + saison)
  const [homeForm, awayForm, homeSeasonStats, awaySeasonStats] = await Promise.all([
    getTeamForm(homeTeam.id),
    getTeamForm(awayTeam.id),
    getTeamSeasonStats(homeTeam.id, leagueId),
    getTeamSeasonStats(awayTeam.id, leagueId),
  ]);

  // Récupération des joueurs (séquentiel pour éviter de surcharger l'API)
  const homePlayers = await getTeamPlayers(homeTeam.id);
  const awayPlayers = await getTeamPlayers(awayTeam.id);

  // Estimation Elo basique basée sur la forme
  const homeWins = (homeSeasonStats.form.match(/W/g) || []).length;
  const awayWins = (awaySeasonStats.form.match(/W/g) || []).length;
  const homeElo = 1500 + homeWins * 25 + (homeSeasonStats.xG || 0) * 10;
  const awayElo = 1500 + awayWins * 25 + (awaySeasonStats.xG || 0) * 10;

  return {
    homeTeam: homeTeam.name,
    awayTeam: awayTeam.name,
    homeStats: {
      form: homeForm,
      elo: Math.round(homeElo),
      xGSeason: Math.round(homeSeasonStats.xG * 100) / 100,
      xGASeason: Math.round(homeSeasonStats.xGA * 100) / 100,
    },
    awayStats: {
      form: awayForm,
      elo: Math.round(awayElo),
      xGSeason: Math.round(awaySeasonStats.xG * 100) / 100,
      xGASeason: Math.round(awaySeasonStats.xGA * 100) / 100,
    },
    homePlayers,
    awayPlayers,
  };
}
