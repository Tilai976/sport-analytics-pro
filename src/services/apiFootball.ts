/**
 * Service API-Football v3 - VERSION DEBUG
 * Logs complets pour diagnostiquer les problèmes
 */

const API_KEY = import.meta.env.VITE_API_FOOTBALL_KEY;
const BASE_URL = "https://v3.football.api-sports.io";

const headers = {
  "x-rapidapi-key": API_KEY || "",
  "x-rapidapi-host": "v3.football.api-sports.io",
};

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
  return now.getFullYear() - (month < 7 ? 1 : 0);
}

async function apiFetch(endpoint: string) {
  console.log(`[API] Appel: ${BASE_URL}${endpoint}`);
  const res = await fetch(`${BASE_URL}${endpoint}`, { headers });
  if (!res.ok) {
    const text = await res.text();
    console.error(`[API] Erreur ${res.status}:`, text);
    throw new Error(`Erreur API ${res.status}: ${text}`);
  }
  const data = await res.json();
  console.log(`[API] Réponse reçue pour ${endpoint.split("?")[0]}`, data);
  if (data.errors && Object.keys(data.errors).length > 0) {
    console.error(`[API] Erreurs:`, data.errors);
    throw new Error(`Erreur API: ${JSON.stringify(data.errors)}`);
  }
  return data;
}

export async function searchTeam(teamName: string): Promise<{ id: number; name: string; country: string } | null> {
  if (!isApiKeyConfigured()) {
    throw new Error("Clé API-Football non configurée.");
  }

  const data = await apiFetch(`/teams?search=${encodeURIComponent(teamName)}`);

  if (!data.response || data.response.length === 0) {
    console.warn(`[API] Aucune équipe trouvée pour "${teamName}"`);
    return null;
  }

  const filtered = data.response.filter((r: any) => {
    const name = r.team.name.toLowerCase();
    return !name.includes(" b ") && !name.endsWith(" b") && !name.includes(" ii") && !name.includes(" u21") && !name.includes(" u23");
  });

  const team = filtered.length > 0 ? filtered[0] : data.response[0];
  console.log(`[API] Équipe trouvée:`, team.team.name, `(ID: ${team.team.id})`);
  return { id: team.team.id, name: team.team.name, country: team.team.country };
}

export async function getTeamForm(teamId: number): Promise<TeamForm> {
  const season = getCurrentSeason();
  const data = await apiFetch(`/fixtures?team=${teamId}&season=${season}&last=5`);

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

  console.log(`[API] Forme équipe ${teamId}:`, { goalsScored, goalsConceded });
  return { goalsScored, goalsConceded, isHome };
}

export async function getTeamSeasonStats(teamId: number, leagueId: number): Promise<{
  xG: number;
  xGA: number;
  form: string;
}> {
  const season = getCurrentSeason();
  const data = await apiFetch(`/teams/statistics?team=${teamId}&league=${leagueId}&season=${season}`);
  const stats = data.response;

  if (!stats) {
    console.warn(`[API] Pas de stats saison pour équipe ${teamId}`);
    return { xG: 0, xGA: 0, form: "" };
  }

  const played = stats.fixtures?.played?.total || 1;
  const goalsFor = stats.goals?.for?.total || 0;
  const goalsAgainst = stats.goals?.against?.total || 0;

  const xG = typeof goalsFor === "number" ? goalsFor / played : 0;
  const xGA = typeof goalsAgainst === "number" ? goalsAgainst / played : 0;

  console.log(`[API] Stats saison équipe ${teamId}:`, { xG, xGA, form: stats.form });
  return { xG, xGA, form: stats.form || "" };
}

export async function getTeamPlayers(teamId: number): Promise<PlayerStat[]> {
  const season = getCurrentSeason();
  const players: PlayerStat[] = [];
  let page = 1;
  const maxPages = 3;

  while (page <= maxPages) {
    const data = await apiFetch(`/players?team=${teamId}&season=${season}&page=${page}`);
    const responses = data.response || [];

    console.log(`[API] Page ${page}: ${responses.length} joueurs reçus`);

    if (responses.length === 0) break;

    for (const playerData of responses) {
      const stats = playerData.statistics?.[0];
      if (!stats) {
        console.log(`[API] Pas de stats pour ${playerData.player.name}`);
        continue;
      }

      const games = stats.games?.appearences || 0;
      if (games === 0) {
        console.log(`[API] ${playerData.player.name}: 0 matchs, ignoré`);
        continue;
      }

      const position = stats.games?.position || "";
      console.log(`[API] ${playerData.player.name}: position=${position}, games=${games}`);

      // Accepter tous les joueurs qui ont joué (pas seulement attaquants)
      // pour le debug, on garde tout et on triera après
      const minutes = stats.games?.minutes || 0;
      const goals = stats.goals?.total || 0;
      const shots = stats.shots?.total || 0;
      const shotsOn = stats.shots?.on || 0;
      const xG = stats.goals?.expected || 0;
      const lineups = stats.games?.lineups || 0;

      console.log(`[API] ${playerData.player.name}: xG=${xG}, goals=${goals}, shots=${shots}, mins=${minutes}`);

      players.push({
        name: playerData.player.name,
        xG: games > 0 ? Math.round((xG / games) * 100) / 100 : 0,
        shots: games > 0 ? Math.round((shots / games) * 10) / 10 : 0,
        shotsOnTarget: games > 0 ? Math.round((shotsOn / games) * 10) / 10 : 0,
        minutesPlayed: games > 0 ? Math.round(minutes / games) : 0,
        goalsScored: goals,
        isStarter: games > 0 ? (lineups / games) > 0.5 : false,
        isPenaltyTaker: false,
        isInjured: playerData.player.injured || false,
      });
    }

    const totalPages = data.paging?.total || 1;
    if (page >= totalPages) break;
    page++;
  }

  console.log(`[API] Total joueurs collectés: ${players.length}`);
  console.log(`[API] Joueurs avant tri:`, players.map((p) => ({ name: p.name, xG: p.xG, position: p.goalsScored })));

  const sorted = players.sort((a, b) => b.xG - a.xG).slice(0, 6);
  console.log(`[API] Joueurs après tri (top 6):`, sorted.map((p) => p.name));
  return sorted;
}

export async function autoImportMatch(
  leagueName: string,
  homeTeamName: string,
  awayTeamName: string
): Promise<AutoImportResult> {
  console.log(`[API] === DÉBUT IMPORT === ${homeTeamName} vs ${awayTeamName} (${leagueName})`);

  const leagueId = LEAGUE_IDS[leagueName];
  if (!leagueId) {
    throw new Error(`Championnat "${leagueName}" non reconnu.`);
  }

  const [homeTeam, awayTeam] = await Promise.all([
    searchTeam(homeTeamName),
    searchTeam(awayTeamName),
  ]);

  if (!homeTeam) throw new Error(`Équipe "${homeTeamName}" non trouvée`);
  if (!awayTeam) throw new Error(`Équipe "${awayTeamName}" non trouvée`);

  const [homeForm, awayForm, homeSeasonStats, awaySeasonStats] = await Promise.all([
    getTeamForm(homeTeam.id),
    getTeamForm(awayTeam.id),
    getTeamSeasonStats(homeTeam.id, leagueId),
    getTeamSeasonStats(awayTeam.id, leagueId),
  ]);

  const [homePlayers, awayPlayers] = await Promise.all([
    getTeamPlayers(homeTeam.id),
    getTeamPlayers(awayTeam.id),
  ]);

  const homeWins = (homeSeasonStats.form.match(/W/g) || []).length;
  const awayWins = (awaySeasonStats.form.match(/W/g) || []).length;
  const homeElo = 1500 + homeWins * 25 + (homeSeasonStats.xG || 0) * 10;
  const awayElo = 1500 + awayWins * 25 + (awaySeasonStats.xG || 0) * 10;

  console.log(`[API] === FIN IMPORT ===`);
  console.log(`[API] ${homePlayers.length} joueurs ${homeTeam.name}, ${awayPlayers.length} joueurs ${awayTeam.name}`);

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
