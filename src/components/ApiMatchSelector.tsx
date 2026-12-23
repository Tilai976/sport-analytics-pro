import { useState } from "react";
import {
  searchTeams,
  getTeamForm,
  getTeamStats,
  getTeamPlayers,
  POPULAR_LEAGUES,
  getCurrentSeason,
} from "../lib/apiFootball";
import { Button } from "./ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/Card";
import { Badge } from "./ui/Badge";
import { Search, Loader2, Zap } from "lucide-react";

interface TeamData {
  id: number;
  name: string;
  logo: string;
}

interface ApiMatchSelectorProps {
  onLoadMatch: (data: {
    homeTeam: string;
    awayTeam: string;
    homeForm: { goalsScored: number[]; goalsConceded: number[] };
    awayForm: { goalsScored: number[]; goalsConceded: number[] };
    homeStats: any;
    awayStats: any;
    homePlayers: any[];
    awayPlayers: any[];
  }) => void;
}

export default function ApiMatchSelector({ onLoadMatch }: ApiMatchSelectorProps) {
  const [leagueId, setLeagueId] = useState<number>(61); // Ligue 1 par défaut
  const [homeQuery, setHomeQuery] = useState("");
  const [awayQuery, setAwayQuery] = useState("");
  const [homeResults, setHomeResults] = useState<TeamData[]>([]);
  const [awayResults, setAwayResults] = useState<TeamData[]>([]);
  const [selectedHome, setSelectedHome] = useState<TeamData | null>(null);
  const [selectedAway, setSelectedAway] = useState<TeamData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const season = getCurrentSeason();

  const searchHome = async () => {
    if (!homeQuery.trim()) return;
    setError("");
    try {
      const teams = await searchTeams(homeQuery);
      setHomeResults(teams.map((r: any) => r.team));
    } catch (e: any) {
      setError(e.message);
    }
  };

  const searchAway = async () => {
    if (!awayQuery.trim()) return;
    setError("");
    try {
      const teams = await searchTeams(awayQuery);
      setAwayResults(teams.map((r: any) => r.team));
    } catch (e: any) {
      setError(e.message);
    }
  };

  const loadMatchData = async () => {
    if (!selectedHome || !selectedAway) return;
    setLoading(true);
    setError("");

    try {
      const [homeForm, awayForm, homeStats, awayStats, homePlayers, awayPlayers] =
        await Promise.all([
          getTeamForm(selectedHome.id, 5),
          getTeamForm(selectedAway.id, 5),
          getTeamStats(selectedHome.id, season, leagueId),
          getTeamStats(selectedAway.id, season, leagueId),
          getTeamPlayers(selectedHome.id, season),
          getTeamPlayers(selectedAway.id, season),
        ]);

      onLoadMatch({
        homeTeam: selectedHome.name,
        awayTeam: selectedAway.name,
        homeForm,
        awayForm,
        homeStats,
        awayStats,
        homePlayers,
        awayPlayers,
      });
    } catch (e: any) {
      setError("Erreur API: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-blue-200 bg-blue-50/30">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Zap className="w-5 h-5 text-yellow-500" />
          Import automatique via API-Football
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Sélection championnat */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Championnat</label>
          <select
            value={leagueId}
            onChange={(e) => setLeagueId(Number(e.target.value))}
            className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            {POPULAR_LEAGUES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.country})
              </option>
            ))}
          </select>
        </div>

        {/* Recherche équipes */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Équipe domicile</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={homeQuery}
                onChange={(e) => setHomeQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && searchHome()}
                placeholder="PSG..."
                className="flex-1 h-10 rounded-md border border-input bg-background px-3 text-sm"
              />
              <Button type="button" size="sm" onClick={searchHome}>
                <Search className="w-4 h-4" />
              </Button>
            </div>
            {homeResults.length > 0 && (
              <div className="border rounded-md bg-background max-h-32 overflow-y-auto">
                {homeResults.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => { setSelectedHome(t); setHomeResults([]); }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center gap-2 ${
                      selectedHome?.id === t.id ? "bg-blue-50" : ""
                    }`}
                  >
                    <img src={t.logo} alt="" className="w-5 h-5" />
                    {t.name}
                  </button>
                ))}
              </div>
            )}
            {selectedHome && (
              <Badge variant="default" className="mt-1">
                <img src={selectedHome.logo} alt="" className="w-3 h-3 mr-1" />
                {selectedHome.name}
              </Badge>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Équipe extérieur</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={awayQuery}
                onChange={(e) => setAwayQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && searchAway()}
                placeholder="Marseille..."
                className="flex-1 h-10 rounded-md border border-input bg-background px-3 text-sm"
              />
              <Button type="button" size="sm" onClick={searchAway}>
                <Search className="w-4 h-4" />
              </Button>
            </div>
            {awayResults.length > 0 && (
              <div className="border rounded-md bg-background max-h-32 overflow-y-auto">
                {awayResults.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => { setSelectedAway(t); setAwayResults([]); }}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center gap-2 ${
                      selectedAway?.id === t.id ? "bg-blue-50" : ""
                    }`}
                  >
                    <img src={t.logo} alt="" className="w-5 h-5" />
                    {t.name}
                  </button>
                ))}
              </div>
            )}
            {selectedAway && (
              <Badge variant="secondary" className="mt-1">
                <img src={selectedAway.logo} alt="" className="w-3 h-3 mr-1" />
                {selectedAway.name}
              </Badge>
            )}
          </div>
        </div>

        {error && (
          <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</div>
        )}

        <Button
          onClick={loadMatchData}
          disabled={!selectedHome || !selectedAway || loading}
          className="w-full"
          size="lg"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Chargement des stats...
            </>
          ) : (
            <>
              <Zap className="w-4 h-4 mr-2" />
              Charger les stats automatiquement
            </>
          )}
        </Button>

        <p className="text-xs text-muted-foreground">
          Nécessite une clé API-Football. Sans clé, cette section ne fonctionnera pas.
        </p>
      </CardContent>
    </Card>
  );
}
