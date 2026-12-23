/**
 * Service API-Football
 * Récupère automatiquement les stats équipes et joueurs
 * Doc: https://www.api-football.com/documentation-v3
 */

const API_KEY = import.meta.env.VITE_API_FOOTBALL_KEY;
const BASE_URL = "https://v3.football.api-sports.io";

const headers = {
  "x-rapidapi-host": "v3.football.api-sports.io",
  "x-rapidapi-key": API_KEY,
};

async function fetchAPI(endpoint: string) {
  const res = await fetch(`${BASE_URL}${endpoint}`, { headers });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

// ============ ÉQUIPES ============

export async function searchTeams(query: string) {
  const data = await fetchAPI(`/teams?search=${encodeURIComponent(query)}`);
  const teams = data.response || [];
  // Filtrer les équipes réserves (II, B, U19, U23, Youth, etc.)
  const excludedTerms = ["II", "B", "U19", "U23", "U18", "Youth", "Academy", "Reserve"];
  return teams.filter((r: any) => {
    const name = r.team?.name || "";
    return !excludedTerms.some(term => name.includes(term));
  });
}

export async function getTeamStats(teamId: number, season: number, leagueId: number) {
  const data = await fetchAPI(
    `/teams/statistics?season=${season}&team=${teamId}&league=${leagueId}`
  );
  return data.response;
}

// ============ JOUEURS ============

export async function getTeamPlayers(teamId: number, season: number) {
  const data = await fetchAPI(`/players?team=${teamId}&season=${season}`);
  return data.response || [];
}

export async function getPlayerStats(playerId: number, season: number) {
  const data = await fetchAPI(`/players?id=${playerId}&season=${season}`);
  return data.response?.[0];
}

// ============ MATCHS ============

export async function getFixture(fixtureId: number) {
  const data = await fetchAPI(`/fixtures?id=${fixtureId}`);
  return data.response?.[0];
}

export async function getFixturesByDate(date: string, leagueId?: number) {
  let url = `/fixtures?date=${date}`;
  if (leagueId) url += `&league=${leagueId}`;
  const data = await fetchAPI(url);
  return data.response || [];
}

export async function getFixturesByLeague(leagueId: number, season: number, next?: number) {
  let url = `/fixtures?league=${leagueId}&season=${season}`;
  if (next) url += `&next=${next}`;
  const data = await fetchAPI(url);
  return data.response || [];
}

// ============ FORMES ET xG (via fixtures) ============

export async function getTeamForm(teamId: number, last: number = 5) {
  const data = await fetchAPI(`/fixtures?team=${teamId}&last=${last}`);
  const fixtures = data.response || [];

  const goalsScored: number[] = [];
  const goalsConceded: number[] = [];

  for (const f of fixtures) {
    const isHome = f.teams.home.id === teamId;
    const scored = isHome ? f.goals.home : f.goals.away;
    const conceded = isHome ? f.goals.away : f.goals.home;
    goalsScored.push(scored ?? 0);
    goalsConceded.push(conceded ?? 0);
  }

  return { goalsScored, goalsConceded };
}

// ============ LIGUES POPULAIRES ============

export const POPULAR_LEAGUES = [
  { id: 39, name: "Premier League", country: "England" },
  { id: 140, name: "La Liga", country: "Spain" },
  { id: 135, name: "Serie A", country: "Italy" },
  { id: 78, name: "Bundesliga", country: "Germany" },
  { id: 61, name: "Ligue 1", country: "France" },
  { id: 94, name: "Primeira Liga", country: "Portugal" },
  { id: 88, name: "Eredivisie", country: "Netherlands" },
];

export function getCurrentSeason(): number {
  const now = new Date();
  return now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
}
