import { supabase } from "../lib/supabase";
/**
 * Service API-Football unique utilisé par l'écran de prédiction.
 * Les données xG absentes ne sont jamais remplacées par des buts/match.
 */
const API_PROXY_URL = "/api/football";

export interface LeagueOption {
  key: string;
  id: number;
  season: number;
  name: string;
  country: string;
  type: string;
}

export const LEAGUE_IDS: Record<string, number> = {
  "Ligue 1": 61, "Ligue 2": 62, "Coupe de France": 66,
  "Premier League": 39, "Championship": 40, "League One": 41, "League Two": 42,
  "FA Cup": 45, "EFL Cup": 48,
  "La Liga": 140, "Segunda División": 141, "Copa del Rey": 143,
  "Serie A": 135, "Serie B": 136, "Coppa Italia": 137,
  "Bundesliga": 78, "2. Bundesliga": 79, "DFB-Pokal": 81,
  "Liga Portugal": 94, "Liga Portugal 2": 95, "Taça de Portugal": 96,
  "Eredivisie": 88, "Eerste Divisie": 89, "KNVB Beker": 90,
  "Jupiler Pro League": 144, "Challenger Pro League": 145, "Belgian Cup": 147,
  "Scottish Premiership": 179, "Scottish Championship": 180,
  "Super League Greece": 197, "Süper Lig": 203, "1. Lig": 204,
  "Swiss Super League": 207, "Austrian Bundesliga": 218,
  "Danish Superliga": 119, "Eliteserien": 103, "Allsvenskan": 113,
  "Ekstraklasa": 106, "Czech First League": 345, "Romanian Liga I": 283,
  "Croatian HNL": 210, "Serbian SuperLiga": 286, "Russian Premier League": 235,
  "UEFA Champions League": 2, "UEFA Europa League": 3, "UEFA Conference League": 848,
  "UEFA Super Cup": 531, "UEFA Nations League": 5, "Euro": 4,
  "World Cup": 1, "World Cup Qualifiers": 32, "Euro U21": 23,
  "Copa América": 9, "Copa Libertadores": 13, "Copa Sudamericana": 11,
  "Gold Cup": 22, "CONCACAF Champions Cup": 16, "MLS": 253,
  "Brazil Serie A": 71, "Brazil Serie B": 72, "Argentina Primera División": 128,
  "Liga MX": 262, "Colombia Primera A": 239, "Chile Primera División": 265,
  "Africa Cup of Nations": 6, "CAF Champions League": 12,
  "CAF Confederation Cup": 20, "Morocco Botola Pro": 200,
  "Algeria Ligue 1": 186, "Egyptian Premier League": 233,
  "South Africa Premier Soccer League": 288, "Saudi Pro League": 307,
  "AFC Champions League": 17, "J1 League": 98, "K League 1": 292,
  "Chinese Super League": 169, "UAE Pro League": 301, "A-League": 188,
};

export const LEAGUE_NAMES = Object.keys(LEAGUE_IDS);

export interface TeamForm {
  goalsScored: number[];
  goalsConceded: number[];
  isHome: boolean[];
}

export interface InjuryInfo {
  keyPlayersOut: number;
  topScorerOut: boolean;
  goalkeeperOut: boolean;
}

export interface PlayerStat {
  id: number;
  name: string;
  position: string;
  statisticsLeagueId: number;
  xG: number;
  shots: number;
  shotsOnTarget: number;
  minutesPlayed: number;
  goalsScored: number;
  gamesPlayed: number;
  isStarter: boolean;
  isPenaltyTaker: boolean;
  isInjured: boolean;
}

export interface TeamStats {
  form: TeamForm;
  elo: number;
  goalsForPerMatch: number;
  goalsAgainstPerMatch: number;
  xGSeason?: number;
  xGASeason?: number;
  xGFixturesUsed?: number;
  penaltiesPerMatch?: number;
}

export interface AutoImportResult {
  homeTeam: string;
  awayTeam: string;
  homeStats: TeamStats;
  awayStats: TeamStats;
  homePlayers: PlayerStat[];
  awayPlayers: PlayerStat[];
  homeInjuries: InjuryInfo;
  awayInjuries: InjuryInfo;
  injuriesAvailable: boolean;
  warnings: string[];
}

interface ApiEnvelope<T> {
  response: T;
  errors?: Record<string, unknown> | unknown[];
  paging?: { total?: number };
}

interface TeamRecord { team: { id: number; name: string; logo?: string }; }
interface FixtureRecord {
  fixture: { id: number; date: string };
  league: { id: number };
  teams: { home: { id: number }; away: { id: number } };
  goals: { home: number | null; away: number | null };
}
interface PlayerRecord {
  player: { id: number; name: string };
  statistics?: Array<{
    league?: { id: number };
    games?: { appearences?: number; minutes?: number; lineups?: number; position?: string };
    goals?: { total?: number | null; expected?: string | number | null };
    shots?: { total?: number | null; on?: number | null };
    penalty?: { total?: number | null; scored?: number | null; missed?: number | null };
  }>;
}
interface LeagueRecord {
  league: { id: number; name: string; type?: string };
  country?: { name?: string };
  seasons?: Array<{ year: number; current?: boolean }>;
}
interface TeamSeasonResponse {
  fixtures?: { played?: { total?: number }; wins?: { total?: number } };
  goals?: { for?: { total?: { total?: number } }; against?: { total?: { total?: number } } };
  penalty?: { scored?: { total?: number }; missed?: { total?: number }; total?: { total?: number } };
}
interface InjuryRecord {
  player?: { id?: number; name?: string; type?: string };
}
interface FixtureStatisticRecord {
  team?: { id: number };
  statistics?: Array<{ type: string; value: string | number | null }>;
}

const responseCache = new Map<string, { expiresAt: number; value: unknown }>();
const CACHE_TTL_MS = 2 * 60 * 1000;

function currentSeason(): number {
  const now = new Date();
  return now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
}

async function apiFetch<T>(endpoint: string, params: Record<string, string | number | boolean>): Promise<ApiEnvelope<T>> {
  const url = new URL(API_PROXY_URL, window.location.origin);
  url.searchParams.set("endpoint", endpoint);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, String(value)));
  const cacheKey = url.toString();
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) throw new Error("Connecte-toi pour importer les données API-Football.");

  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value as ApiEnvelope<T>;

  const response = await fetch(cacheKey, {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await response.json() as ApiEnvelope<T> & { error?: string };
  if (!response.ok) {
    if (data.error) throw new Error(data.error);
    if (response.status === 401 || response.status === 403) {
      throw new Error("Session refusée ou accès API-Football non autorisé. Reconnecte-toi et vérifie ta clé serveur.");
    }
    if (response.status === 429) throw new Error("Limite de requêtes API-Football atteinte. Réessaie plus tard.");
    throw new Error(`API-Football : erreur HTTP ${response.status}.`);
  }
  if (data.error) throw new Error(data.error);
  if (data.errors && (Array.isArray(data.errors) ? data.errors.length : Object.keys(data.errors).length)) {
    throw new Error(`API-Football : ${JSON.stringify(data.errors)}`);
  }
  responseCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, value: data });
  return data;
}

export async function loadAvailableLeagues(): Promise<LeagueOption[]> {
  const fallback = Object.entries(LEAGUE_IDS).map(([name, id]) => ({
    key: `${id}|${currentSeason()}`,
    id,
    season: currentSeason(),
    name,
    country: "Compétition",
    type: "League/Cup",
  }));
  try {
    const firstPage = await apiFetch<LeagueRecord[]>("leagues", { current: "true", page: 1 });
    const leagueRecords = [...(firstPage.response || [])];
    const pageCount = Math.min(firstPage.paging?.total || 1, 20);
    for (let page = 2; page <= pageCount; page += 1) {
      const nextPage = await apiFetch<LeagueRecord[]>("leagues", { current: "true", page });
      leagueRecords.push(...(nextPage.response || []));
    }
    const dynamic = leagueRecords
      .filter((item) => item.league?.id && item.league?.name)
      .map((item) => {
        const season = item.seasons?.find((entry) => entry.current)?.year
          ?? item.seasons?.[item.seasons.length - 1]?.year
          ?? currentSeason();
        const country = item.country?.name || "International";
        return {
          key: `${item.league.id}|${season}`,
          id: item.league.id,
          season,
          name: item.league.name,
          country,
          type: item.league.type || "Competition",
        };
      });
    const dynamicIds = new Set(dynamic.map((league) => league.id));
    const fallbackOnly = fallback.filter((league) => !dynamicIds.has(league.id));
    const unique = new Map<string, LeagueOption>();
    [...fallbackOnly, ...dynamic].forEach((league) => unique.set(league.key, league));
    return [...unique.values()].sort((a, b) =>
      a.country.localeCompare(b.country) || a.name.localeCompare(b.name)
    );
  } catch {
    // Le catalogue de secours reste disponible si l'endpoint de ligues est limité.
    return fallback;
  }
}

function parseLeagueSelection(selection: string): { leagueId: number; season: number; leagueName: string } {
  const [idPart, seasonPart] = selection.split("|");
  if (seasonPart && Number.isFinite(Number(idPart)) && Number.isFinite(Number(seasonPart))) {
    return { leagueId: Number(idPart), season: Number(seasonPart), leagueName: selection };
  }
  const leagueId = LEAGUE_IDS[selection];
  if (!leagueId) throw new Error(`Compétition non prise en charge : ${selection}`);
  return { leagueId, season: currentSeason(), leagueName: selection };
}

async function searchTeam(name: string, leagueId: number, season: number): Promise<{ id: number; name: string }> {
  const data = await apiFetch<TeamRecord[]>("teams", { search: name, league: leagueId, season });
  const candidates = (data.response || [])
    .map((item) => item.team)
    .filter((team) => team?.id && team.name && !(/\b(B|II|U21|U23|reserve|reserves)\b/i.test(team.name)));
  const normalized = name.trim().toLocaleLowerCase();
  const team = candidates.find((candidate) => candidate.name.trim().toLocaleLowerCase() === normalized)
    || candidates[0];
  if (!team) throw new Error(`Équipe « ${name} » introuvable dans cette compétition. Vérifie le championnat et l'orthographe.`);
  return team;
}

async function getTeamForm(
  teamId: number,
  leagueId: number,
  season: number
): Promise<{ form: TeamForm; usedAllCompetitions: boolean; fixtures: FixtureRecord[] }> {
  const competitionData = await apiFetch<FixtureRecord[]>("fixtures", {
    team: teamId, league: leagueId, season, last: 20,
  });
  let fixtures = (competitionData.response || [])
    .filter((fixture) => fixture.goals?.home !== null && fixture.goals?.away !== null)
    .sort((a, b) => new Date(a.fixture.date).getTime() - new Date(b.fixture.date).getTime());
  let usedAllCompetitions = false;

  // Pour une coupe ou une sélection nationale, on complète avec les matchs récents
  // du club si la compétition seule ne fournit pas assez d'historique.
  if (fixtures.length < 5) {
    const allData = await apiFetch<FixtureRecord[]>("fixtures", { team: teamId, season, last: 20 });
    const allFixtures = (allData.response || [])
      .filter((fixture) => fixture.goals?.home !== null && fixture.goals?.away !== null)
      .sort((a, b) => new Date(a.fixture.date).getTime() - new Date(b.fixture.date).getTime());
    if (allFixtures.length > fixtures.length) {
      fixtures = allFixtures;
      usedAllCompetitions = true;
    }
  }

  if (!fixtures.length) {
    throw new Error("Aucun match terminé récent trouvé pour cette équipe. Vérifie la saison et la compétition.");
  }

  const sample = fixtures.slice(-20);
  const recent = sample.slice(-5);
  const goalsScored: number[] = [];
  const goalsConceded: number[] = [];
  const isHome: boolean[] = [];
  for (const fixture of recent) {
    const home = fixture.teams.home.id === teamId;
    goalsScored.push(Number(home ? fixture.goals.home : fixture.goals.away));
    goalsConceded.push(Number(home ? fixture.goals.away : fixture.goals.home));
    isHome.push(home);
  }
  return {
    form: { goalsScored, goalsConceded, isHome },
    usedAllCompetitions,
    fixtures: sample,
  };
}

async function getTeamExpectedGoals(
  teamId: number,
  fixtures: FixtureRecord[]
): Promise<{ xGSeason?: number; xGASeason?: number; fixturesUsed: number }> {
  const sample = fixtures.slice(-20);
  const values: Array<{ xG: number; xGA: number }> = [];

  // Limite à quatre requêtes simultanées pour éviter les rafales sur l'API.
  for (let index = 0; index < sample.length; index += 4) {
    const batch = sample.slice(index, index + 4);
    const results = await Promise.all(batch.map(async (fixture) => {
      try {
        const data = await apiFetch<FixtureStatisticRecord[]>("fixtures/statistics", {
          fixture: fixture.fixture.id,
        });
        const own = (data.response || []).find((item) => item.team?.id === teamId);
        const opponent = (data.response || []).find((item) => item.team?.id !== teamId);
        const readExpectedGoals = (record?: FixtureStatisticRecord) => {
          const stat = record?.statistics?.find((item) =>
            item.type.toLowerCase().replace(/[^a-z]/g, "") === "expectedgoals"
          );
          if (stat?.value === null || stat?.value === undefined) return undefined;
          const parsed = Number(String(stat.value).replace(",", "."));
          return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
        };
        const xG = readExpectedGoals(own);
        const xGA = readExpectedGoals(opponent);
        return xG !== undefined && xGA !== undefined ? { xG, xGA } : null;
      } catch {
        return null;
      }
    }));
    results.forEach((result) => { if (result) values.push(result); });
  }

  if (!values.length) return { fixturesUsed: 0 };
  return {
    xGSeason: values.reduce((sum, item) => sum + item.xG, 0) / values.length,
    xGASeason: values.reduce((sum, item) => sum + item.xGA, 0) / values.length,
    fixturesUsed: values.length,
  };
}

async function getTeamSeasonStats(
  teamId: number,
  leagueId: number,
  season: number,
  fixtureSample: FixtureRecord[]
) {
  const xg = await getTeamExpectedGoals(teamId, fixtureSample);
  try {
    const data = await apiFetch<TeamSeasonResponse>("teams/statistics", { team: teamId, league: leagueId, season });
    const response = data.response;
    const played = Number(response.fixtures?.played?.total || 0);
    if (played > 0) {
      const goalsFor = Number(response.goals?.for?.total?.total || 0);
      const goalsAgainst = Number(response.goals?.against?.total?.total || 0);
      const wins = Number(response.fixtures?.wins?.total || 0);
      const goalsForPerMatch = goalsFor / played;
      const goalsAgainstPerMatch = goalsAgainst / played;
      const elo = Math.round(1450 + (wins / played) * 110 + (goalsForPerMatch - goalsAgainstPerMatch) * 35);
      const penalties = Number(response.penalty?.total?.total
        ?? ((response.penalty?.scored?.total || 0) + (response.penalty?.missed?.total || 0)));
      return {
        elo, goalsForPerMatch, goalsAgainstPerMatch,
        penaltiesPerMatch: Number.isFinite(penalties) ? penalties / played : undefined,
        xGSeason: xg.xGSeason,
        xGASeason: xg.xGASeason,
        xGFixturesUsed: xg.fixturesUsed,
        usedFallback: false,
      };
    }
  } catch {
    // Une coupe peut ne pas avoir de statistiques de saison agrégées.
  }

  // Repli explicite : indicateurs de saison issus de l'échantillon de matchs disponibles.
  const fixtures = fixtureSample.filter((fixture) =>
    fixture.goals?.home !== null && fixture.goals?.away !== null
  );
  if (!fixtures.length) throw new Error("Statistiques de saison indisponibles et aucun match récent utilisable.");
  let scored = 0;
  let conceded = 0;
  let wins = 0;
  for (const fixture of fixtures) {
    const isHome = fixture.teams.home.id === teamId;
    const gf = Number(isHome ? fixture.goals.home : fixture.goals.away);
    const ga = Number(isHome ? fixture.goals.away : fixture.goals.home);
    scored += gf;
    conceded += ga;
    if (gf > ga) wins += 1;
  }
  const goalsForPerMatch = scored / fixtures.length;
  const goalsAgainstPerMatch = conceded / fixtures.length;
  return {
    elo: Math.round(1450 + (wins / fixtures.length) * 110 + (goalsForPerMatch - goalsAgainstPerMatch) * 35),
    goalsForPerMatch,
    goalsAgainstPerMatch,
    penaltiesPerMatch: undefined,
    xGSeason: xg.xGSeason,
    xGASeason: xg.xGASeason,
    xGFixturesUsed: xg.fixturesUsed,
    usedFallback: true,
  };
}

async function getTeamInjuries(teamId: number, leagueId: number, season: number): Promise<Set<number>> {
  try {
    const data = await apiFetch<InjuryRecord[]>("injuries", { team: teamId, league: leagueId, season });
    if (data.response?.length) {
      return new Set(data.response.map((item) => Number(item.player?.id))
        .filter((id) => Number.isFinite(id) && id > 0));
    }
    const fallback = await apiFetch<InjuryRecord[]>("injuries", { team: teamId, season });
    return new Set((fallback.response || []).map((item) => Number(item.player?.id))
      .filter((id) => Number.isFinite(id) && id > 0));
  } catch {
    const fallback = await apiFetch<InjuryRecord[]>("injuries", { team: teamId, season });
    return new Set((fallback.response || []).map((item) => Number(item.player?.id))
      .filter((id) => Number.isFinite(id) && id > 0));
  }
}

async function getTeamPlayers(
  teamId: number,
  leagueId: number,
  season: number,
  injuredIds: Set<number>
): Promise<PlayerStat[]> {
  const first = await apiFetch<PlayerRecord[]>("players", { team: teamId, season, page: 1 });
  const pageCount = Math.min(first.paging?.total || 1, 5);
  const records = [...(first.response || [])];

  for (let page = 2; page <= pageCount; page += 1) {
    const next = await apiFetch<PlayerRecord[]>("players", { team: teamId, season, page });
    records.push(...(next.response || []));
  }

  const players: PlayerStat[] = [];
  for (const record of records) {
    const stats = record.statistics || [];
    const stat = stats.find((item) => Number(item.league?.id) === leagueId)
      || [...stats].sort((a, b) =>
        Number(b.games?.appearences || 0) - Number(a.games?.appearences || 0)
      )[0];
    if (!stat || !record.player?.id) continue;

    const games = Number(stat.games?.appearences || 0);
    if (games <= 0) continue;
    const expectedTotal = stat.goals?.expected;
    const parsedXG = expectedTotal === null || expectedTotal === undefined || expectedTotal === ""
      ? 0
      : Number(expectedTotal);
    const penaltyTotal = Number(stat.penalty?.total || 0);
    const penaltyScored = Number(stat.penalty?.scored || 0);

    players.push({
      id: record.player.id,
      name: record.player.name,
      position: stat.games?.position || "Unknown",
      statisticsLeagueId: Number(stat.league?.id || 0),
      // API-Football fournit ici le xG total de saison : conversion par apparition.
      xG: Number.isFinite(parsedXG) ? parsedXG / games : 0,
      shots: Number(stat.shots?.total || 0) / games,
      shotsOnTarget: Number(stat.shots?.on || 0) / games,
      minutesPlayed: Number(stat.games?.minutes || 0) / games,
      goalsScored: Number(stat.goals?.total || 0),
      gamesPlayed: games,
      isStarter: Number(stat.games?.lineups || 0) / games >= 0.55,
      isPenaltyTaker: penaltyTotal > 0 || penaltyScored > 0,
      isInjured: injuredIds.has(record.player.id),
    });
  }
  const ranked = players.sort((a, b) =>
    b.goalsScored - a.goalsScored || b.xG - a.xG || b.shotsOnTarget - a.shotsOnTarget
  );
  const goalkeepers = ranked.filter((player) => /goalkeeper|keeper|gardien/i.test(player.position));
  const outfieldPlayers = ranked.filter((player) => !goalkeepers.includes(player));
  return [...goalkeepers, ...outfieldPlayers].slice(0, 30);
}

function injurySummary(players: PlayerStat[]): InjuryInfo {
  const injured = players.filter((player) => player.isInjured);
  const topScorer = [...players].sort((a, b) => b.goalsScored - a.goalsScored)[0];
  return {
    keyPlayersOut: injured.filter((player) => player.id !== topScorer?.id
      && (player.goalsScored >= 2 || player.position.toLowerCase().includes("midfielder")
        || player.position.toLowerCase().includes("attacker"))).length,
    topScorerOut: Boolean(topScorer?.isInjured),
    goalkeeperOut: injured.some((player) => /goalkeeper|keeper|gardien/i.test(player.position)),
  };
}

export async function autoImportMatch(
  leagueSelection: string,
  homeName: string,
  awayName: string
): Promise<AutoImportResult> {
  const { leagueId, season } = parseLeagueSelection(leagueSelection);
  if (!homeName.trim() || !awayName.trim()) throw new Error("Renseigne les deux équipes.");
  const [home, away] = await Promise.all([
    searchTeam(homeName, leagueId, season),
    searchTeam(awayName, leagueId, season),
  ]);
  if (home.id === away.id) throw new Error("Choisis deux équipes différentes.");

  const [homeFormResult, awayFormResult, homeInjuryResult, awayInjuryResult] = await Promise.all([
    getTeamForm(home.id, leagueId, season),
    getTeamForm(away.id, leagueId, season),
    getTeamInjuries(home.id, leagueId, season)
      .then((ids) => ({ ids, available: true }))
      .catch(() => ({ ids: new Set<number>(), available: false })),
    getTeamInjuries(away.id, leagueId, season)
      .then((ids) => ({ ids, available: true }))
      .catch(() => ({ ids: new Set<number>(), available: false })),
  ]);
  const [homeSeason, awaySeason] = await Promise.all([
    getTeamSeasonStats(home.id, leagueId, season, homeFormResult.fixtures),
    getTeamSeasonStats(away.id, leagueId, season, awayFormResult.fixtures),
  ]);

  const homeForm = homeFormResult.form;
  const awayForm = awayFormResult.form;
  const [homePlayers, awayPlayers] = await Promise.all([
    getTeamPlayers(home.id, leagueId, season, homeInjuryResult.ids),
    getTeamPlayers(away.id, leagueId, season, awayInjuryResult.ids),
  ]);
  const injuriesAvailable = homeInjuryResult.available && awayInjuryResult.available;

  const warnings: string[] = [
    "Les statistiques de buts/match ne sont pas des xG : les champs xG d'équipe restent à renseigner si une source xG fiable est disponible.",
    "Le classement des titulaires est une estimation basée sur les compositions de saison ; vérifier les onze officiels avant le coup d'envoi.",
  ];
  if (homeFormResult.usedAllCompetitions || awayFormResult.usedAllCompetitions) {
    warnings.push("Forme récente complétée avec des matchs toutes compétitions, car l'échantillon de la coupe sélectionnée était insuffisant.");
  }
  if (homeSeason.usedFallback || awaySeason.usedFallback) {
    warnings.push("Statistiques de saison estimées à partir des 20 derniers matchs toutes compétitions : vérifier la couverture de la coupe.");
  }
  if (!injuriesAvailable) {
    warnings.push("Données de blessures indisponibles pour au moins une équipe avec le plan ou l'accès API actuel.");
  } else if (!homeInjuryResult.ids.size && !awayInjuryResult.ids.size) {
    warnings.push("Aucune blessure signalée par l'API pour les deux équipes à la date de consultation.");
  }
  if (!homeSeason.xGSeason || !awaySeason.xGSeason) {
    warnings.push("xG/xGA d'équipe indisponibles pour au moins une équipe : les statistiques de buts réels restent distinctes.");
  } else {
    warnings.push("xG/xGA d'équipe calculés sur les 20 derniers matchs couverts au maximum ; cet échantillon sert de proxy de saison et n'est pas un agrégat officiel de toute la saison.");
    if ((homeSeason.xGFixturesUsed || 0) < 20 || (awaySeason.xGFixturesUsed || 0) < 20) {
      warnings.push("La couverture xG est partielle : moins de 20 matchs avec xG disponibles pour au moins une équipe.");
    }
  }
  if (!homePlayers.some((player) => player.xG > 0) && !awayPlayers.some((player) => player.xG > 0)) {
    warnings.push("xG individuels absents pour les joueurs de cette compétition.");
  }
  if ([...homePlayers, ...awayPlayers].some((player) => player.statisticsLeagueId !== leagueId)) {
    warnings.push("Pour certains joueurs, les statistiques individuelles proviennent de leur compétition la plus documentée plutôt que de la coupe sélectionnée.");
  }

  return {
    homeTeam: home.name,
    awayTeam: away.name,
    homeStats: {
      form: homeForm,
      elo: homeSeason.elo,
      goalsForPerMatch: homeSeason.goalsForPerMatch,
      goalsAgainstPerMatch: homeSeason.goalsAgainstPerMatch,
      xGSeason: homeSeason.xGSeason,
      xGASeason: homeSeason.xGASeason,
      xGFixturesUsed: homeSeason.xGFixturesUsed,
      penaltiesPerMatch: homeSeason.penaltiesPerMatch,
    },
    awayStats: {
      form: awayForm,
      elo: awaySeason.elo,
      goalsForPerMatch: awaySeason.goalsForPerMatch,
      goalsAgainstPerMatch: awaySeason.goalsAgainstPerMatch,
      xGSeason: awaySeason.xGSeason,
      xGASeason: awaySeason.xGASeason,
      xGFixturesUsed: awaySeason.xGFixturesUsed,
      penaltiesPerMatch: awaySeason.penaltiesPerMatch,
    },
    homePlayers,
    awayPlayers,
    homeInjuries: injurySummary(homePlayers),
    awayInjuries: injurySummary(awayPlayers),
    injuriesAvailable,
    warnings,
  };
}
