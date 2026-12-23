
/**
 * SPORT ANALYTICS
 * API-FOOTBALL V3
 *
 * Recherche mondiale des équipes officielles.
 * Exclusion des équipes de jeunes, réserves et équipes féminines.
 *
 * Documentation :
 * https://www.api-football.com/documentation-v3
 */

const API_KEY = import.meta.env.VITE_API_FOOTBALL_KEY;

const BASE_URL = "https://v3.football.api-sports.io";

const HEADERS = {
  "x-apisports-key": API_KEY,
};

// ==========================================
// TYPES
// ==========================================

export interface FootballTeam {
  team: {
    id: number;
    name: string;
    code: string | null;
    country: string;
    founded: number | null;
    national: boolean;
    logo: string;
  };
  venue?: {
    id: number | null;
    name: string | null;
    city: string | null;
  };
}

export interface FootballLeague {
  league: {
    id: number;
    name: string;
    type: string;
    logo: string;
  };
  country: {
    name: string;
    code: string | null;
    flag: string | null;
  };
  seasons?: Array<{
    year: number;
    current: boolean;
  }>;
}

interface ApiResponse<T> {
  get: string;
  errors: unknown;
  results: number;
  paging: {
    current: number;
    total: number;
  };
  response: T[];
}

// ==========================================
// API REQUEST
// ==========================================

async function fetchAPI<T>(
  endpoint: string
): Promise<ApiResponse<T>> {
  if (!API_KEY) {
    throw new Error(
      "Clé API-Football manquante. Vérifiez VITE_API_FOOTBALL_KEY."
    );
  }

  const response = await fetch(
    `${BASE_URL}${endpoint}`,
    {
      method: "GET",
      headers: HEADERS,
    }
  );

  if (!response.ok) {
    throw new Error(
      `API-Football erreur HTTP ${response.status}`
    );
  }

  const data = await response.json();

  if (data.errors && Object.keys(data.errors).length > 0) {
    throw new Error(
      JSON.stringify(data.errors)
    );
  }

  return data;
}

// ==========================================
// SEASON
// ==========================================

export function getCurrentSeason(): number {
  const now = new Date();

  return now.getMonth() >= 6
    ? now.getFullYear()
    : now.getFullYear() - 1;
}

// ==========================================
// TEAM FILTER
// ==========================================

const EXCLUDED_TEAM_PATTERNS = [
  /\bU[\s-]?(?:1[0-9]|2[0-3])\b/i,
  /\bB\s*TEAM\b/i,
  /\bTEAM\s*B\b/i,
  /\bRESERVES?\b/i,
  /\bRESERVA\b/i,
  /\bRESERVE\b/i,
  /\bII\b/i,
  /\bIII\b/i,
  /\bACADEMY\b/i,
  /\bYOUTH\b/i,
  /\bJUNIORS?\b/i,
  /\bFEMININE\b/i,
  /\bWOMEN\b/i,
  /\bWFC\b/i,
  /\bLADIES\b/i,
];

function isOfficialTeam(team: FootballTeam["team"]): boolean {
  const name = team.name?.trim();

  if (!team.id || !name) {
    return false;
  }

  return !EXCLUDED_TEAM_PATTERNS.some(
    (pattern) => pattern.test(name)
  );
}

// ==========================================
// SEARCH TEAMS WORLDWIDE
// ==========================================

export async function searchTeams(
  query: string,
  season: number = getCurrentSeason()
): Promise<FootballTeam[]> {
  const cleanQuery = query.trim();

  if (cleanQuery.length < 3) {
    return [];
  }

  // 1. Recherche des équipes correspondant au nom
  const data = await fetchAPI<FootballTeam>(
    `/teams?search=${encodeURIComponent(cleanQuery)}`
  );

  const results = data.response || [];

  // 2. Exclusion des réserves et équipes de jeunes
  const filtered = results.filter((item) =>
    isOfficialTeam(item.team)
  );

  // 3. Déduplication par identifiant
  const uniqueTeams = new Map<number, FootballTeam>();

  for (const item of filtered) {
    uniqueTeams.set(item.team.id, item);
  }

  return Array.from(uniqueTeams.values());
}

// ==========================================
// GET OFFICIAL TEAMS BY LEAGUE
// ==========================================

export async function getTeamsByLeague(
  leagueId: number,
  season: number = getCurrentSeason()
): Promise<FootballTeam[]> {
  const data = await fetchAPI<FootballTeam>(
    `/teams?league=${leagueId}&season=${season}`
  );

  return (data.response || []).filter((item) =>
    isOfficialTeam(item.team)
  );
}

// ==========================================
// SEARCH LEAGUES WORLDWIDE
// ==========================================

export async function searchLeagues(
  query: string,
  season: number = getCurrentSeason()
): Promise<FootballLeague[]> {
  const cleanQuery = query.trim();

  if (cleanQuery.length < 3) {
    return [];
  }

  const data = await fetchAPI<FootballLeague>(
    `/leagues?search=${encodeURIComponent(cleanQuery)}&season=${season}`
  );

  return data.response || [];
}

// ==========================================
// GET LEAGUES BY COUNTRY
// ==========================================

export async function getLeaguesByCountry(
  country: string,
  season: number = getCurrentSeason()
): Promise<FootballLeague[]> {
  const data = await fetchAPI<FootballLeague>(
    `/leagues?country=${encodeURIComponent(country)}&season=${season}&type=League`
  );

  return data.response || [];
}

// ==========================================
// TEAM STATISTICS
// ==========================================

export async function getTeamStats(
  teamId: number,
  season: number,
  leagueId: number
) {
  const data = await fetchAPI<any>(
    `/teams/statistics?season=${season}&team=${teamId}&league=${leagueId}`
  );

  return data.response;
}

// ==========================================
// PLAYERS
// ==========================================

export async function getTeamPlayers(
  teamId: number,
  season: number
) {
  const data = await fetchAPI<any>(
    `/players?team=${teamId}&season=${season}`
  );

  return data.response || [];
}

export async function getPlayerStats(
  playerId: number,
  season: number
) {
  const data = await fetchAPI<any>(
    `/players?id=${playerId}&season=${season}`
  );

  return data.response?.[0];
}

// ==========================================
// FIXTURES
// ==========================================

export async function getFixture(fixtureId: number) {
  const data = await fetchAPI<any>(
    `/fixtures?id=${fixtureId}`
  );

  return data.response?.[0];
}

export async function getFixturesByDate(
  date: string,
  leagueId?: number
) {
  let url = `/fixtures?date=${encodeURIComponent(date)}`;

  if (leagueId) {
    url += `&league=${leagueId}`;
  }

  const data = await fetchAPI<any>(url);

  return data.response || [];
}

export async function getFixturesByLeague(
  leagueId: number,
  season: number,
  next?: number
) {
  let url = `/fixtures?league=${leagueId}&season=${season}`;

  if (next) {
    url += `&next=${next}`;
  }

  const data = await fetchAPI<any>(url);

  return data.response || [];
}

// ==========================================
// TEAM FORM
// ==========================================

export async function getTeamForm(
  teamId: number,
  last: number = 5
) {
  const data = await fetchAPI<any>(
    `/fixtures?team=${teamId}&last=${last}`
  );

  const fixtures = data.response || [];

  const goalsScored: number[] = [];
  const goalsConceded: number[] = [];

  for (const fixture of fixtures) {
    const isHome = fixture.teams.home.id === teamId;

    const scored = isHome
      ? fixture.goals.home
      : fixture.goals.away;

    const conceded = isHome
      ? fixture.goals.away
      : fixture.goals.home;

    goalsScored.push(scored ?? 0);
    goalsConceded.push(conceded ?? 0);
  }

  return {
    goalsScored,
    goalsConceded,
  };
}

// ==========================================
// POPULAR LEAGUES
// ==========================================

export const POPULAR_LEAGUES = [
  { id: 39, name: "Premier League", country: "England" },
  { id: 140, name: "La Liga", country: "Spain" },
  { id: 135, name: "Serie A", country: "Italy" },
  { id: 78, name: "Bundesliga", country: "Germany" },
  { id: 61, name: "Ligue 1", country: "France" },
  { id: 94, name: "Primeira Liga", country: "Portugal" },
  { id: 88, name: "Eredivisie", country: "Netherlands" },
];
