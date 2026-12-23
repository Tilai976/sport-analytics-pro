import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Badge } from "../components/ui/Badge";
import { Progress } from "../components/ui/Progress";
import {
  generateMatchPrediction,
  predictScorer,
  getTopScores,
  type MatchContext,
  type PlayerStats,
  type MatchPrediction,
  type ScorerPrediction,
} from "../lib/predictionEngine";
import {
  searchTeams,
  getTeamForm,
  getTeamStats,
  getTeamPlayers,
  POPULAR_LEAGUES,
  getCurrentSeason,
} from "../lib/apiFootball";
import {
  ArrowLeft, Target, Users, Calculator, TrendingUp, AlertTriangle,
  ChevronDown, ChevronUp, Save, CheckCircle2, Search, Loader2, Zap
} from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";

type TabType = "match" | "scorers";

export default function Predict() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "scorers" ? "scorers" : "match";
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);

  const [homeTeam, setHomeTeam] = useState("");
  const [awayTeam, setAwayTeam] = useState("");
  const [homeElo, setHomeElo] = useState("1500");
  const [awayElo, setAwayElo] = useState("1500");

  const [homeGoalsScored, setHomeGoalsScored] = useState("2,1,3,0,2");
  const [homeGoalsConceded, setHomeGoalsConceded] = useState("1,0,1,2,1");
  const [awayGoalsScored, setAwayGoalsScored] = useState("1,2,0,1,1");
  const [awayGoalsConceded, setAwayGoalsConceded] = useState("2,1,1,0,2");

  const [homexG, setHomexG] = useState("1.6");
  const [awayxG, setAwayxG] = useState("1.3");
  const [homexGA, setHomexGA] = useState("1.2");
  const [awayxGA, setAwayxGA] = useState("1.4");

  const [oddsHome, setOddsHome] = useState("");
  const [oddsDraw, setOddsDraw] = useState("");
  const [oddsAway, setOddsAway] = useState("");
  const [oddsOver25, setOddsOver25] = useState("");
  const [oddsUnder25, setOddsUnder25] = useState("");
  const [oddsBttsYes, setOddsBttsYes] = useState("");

  const [homeKeyOut, setHomeKeyOut] = useState("0");
  const [homeTopScorerOut, setHomeTopScorerOut] = useState(false);
  const [homeGkOut, setHomeGkOut] = useState(false);
  const [awayKeyOut, setAwayKeyOut] = useState("0");
  const [awayTopScorerOut, setAwayTopScorerOut] = useState(false);
  const [awayGkOut, setAwayGkOut] = useState(false);

  const [homeScorers, setHomeScorers] = useState<PlayerStats[]>([
    { name: "", xG: 0, shots: 0, shotsOnTarget: 0, minutesPlayed: 0, goalsScored: 0, isStarter: true, isPenaltyTaker: false, isInjured: false },
  ]);
  const [awayScorers, setAwayScorers] = useState<PlayerStats[]>([
    { name: "", xG: 0, shots: 0, shotsOnTarget: 0, minutesPlayed: 0, goalsScored: 0, isStarter: true, isPenaltyTaker: false, isInjured: false },
  ]);

  const [prediction, setPrediction] = useState<MatchPrediction | null>(null);
  const [scorerPredictions, setScorerPredictions] = useState<ScorerPrediction[]>([]);
  const [topScores, setTopScores] = useState<{ score: string; prob: number }[]>([]);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [leagueId, setLeagueId] = useState<number>(61);
  const [homeQuery, setHomeQuery] = useState("");
  const [awayQuery, setAwayQuery] = useState("");
  const [homeResults, setHomeResults] = useState<any[]>([]);
  const [awayResults, setAwayResults] = useState<any[]>([]);
  const [selectedHome, setSelectedHome] = useState<any>(null);
  const [selectedAway, setSelectedAway] = useState<any>(null);

  const { user } = useAuth();
  const season = getCurrentSeason();

  const parseArray = (str: string): number[] =>
    str.split(",").map((s) => parseFloat(s.trim())).filter((n) => !isNaN(n));

  const searchHomeTeam = async () => {
    if (!homeQuery.trim()) return;
    setApiError("");
    try {
      const teams = await searchTeams(homeQuery);
      setHomeResults(teams.map((r: any) => r.team));
    } catch (e: any) {
      setApiError(e.message);
    }
  };

  const searchAwayTeam = async () => {
    if (!awayQuery.trim()) return;
    setApiError("");
    try {
      const teams = await searchTeams(awayQuery);
      setAwayResults(teams.map((r: any) => r.team));
    } catch (e: any) {
      setApiError(e.message);
    }
  };

  const loadMatchData = async () => {
    if (!selectedHome || !selectedAway) return;
    setApiLoading(true);
    setApiError("");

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

      setHomeTeam(selectedHome.name);
      setAwayTeam(selectedAway.name);
      setHomeGoalsScored(homeForm.goalsScored.join(","));
      setHomeGoalsConceded(homeForm.goalsConceded.join(","));
      setAwayGoalsScored(awayForm.goalsScored.join(","));
      setAwayGoalsConceded(awayForm.goalsConceded.join(","));

      if (homeStats?.goals?.for?.average?.home) {
        setHomexG(homeStats.goals.for.average.home);
        setHomexGA(homeStats.goals.against.average.home);
      }
      if (awayStats?.goals?.for?.average?.away) {
        setAwayxG(awayStats.goals.for.average.away);
        setAwayxGA(awayStats.goals.against.average.away);
      }

      const homeScorersList = homePlayers
        ?.filter((p: any) => ["F", "M"].includes(p.player?.position?.[0]))
        ?.slice(0, 5)
        ?.map((p: any) => ({
          name: p.player.name,
          xG: p.statistics?.[0]?.goals?.total
            ? p.statistics[0].goals.total / Math.max(p.statistics[0].games?.appearences || 1, 1)
            : 0.2,
          shots: p.statistics?.[0]?.shots?.total || 0,
          shotsOnTarget: p.statistics?.[0]?.shots?.on || 0,
          minutesPlayed: p.statistics?.[0]?.games?.minutes || 0,
          goalsScored: p.statistics?.[0]?.goals?.total || 0,
          isStarter: (p.statistics?.[0]?.games?.lineups || 0) > 5,
          isPenaltyTaker: false,
          isInjured: false,
        })) || [];

      const awayScorersList = awayPlayers
        ?.filter((p: any) => ["F", "M"].includes(p.player?.position?.[0]))
        ?.slice(0, 5)
        ?.map((p: any) => ({
          name: p.player.name,
          xG: p.statistics?.[0]?.goals?.total
            ? p.statistics[0].goals.total / Math.max(p.statistics[0].games?.appearences || 1, 1)
            : 0.2,
          shots: p.statistics?.[0]?.shots?.total || 0,
          shotsOnTarget: p.statistics?.[0]?.shots?.on || 0,
          minutesPlayed: p.statistics?.[0]?.games?.minutes || 0,
          goalsScored: p.statistics?.[0]?.goals?.total || 0,
          isStarter: (p.statistics?.[0]?.games?.lineups || 0) > 5,
          isPenaltyTaker: false,
          isInjured: false,
        })) || [];

      if (homeScorersList.length > 0) setHomeScorers(homeScorersList);
      if (awayScorersList.length > 0) setAwayScorers(awayScorersList);
    } catch (e: any) {
      setApiError("Erreur API: " + e.message);
    } finally {
      setApiLoading(false);
    }
  };

  const handlePredictMatch = () => {
    setLoading(true);
    setSaved(false);

    const context: MatchContext = {
      homeTeamForm: {
        goalsScored: parseArray(homeGoalsScored),
        goalsConceded: parseArray(homeGoalsConceded),
        isHome: parseArray(homeGoalsScored).map(() => true),
      },
      awayTeamForm: {
        goalsScored: parseArray(awayGoalsScored),
        goalsConceded: parseArray(awayGoalsConceded),
        isHome: parseArray(awayGoalsScored).map(() => false),
      },
      homeElo: parseFloat(homeElo) || 1500,
      awayElo: parseFloat(awayElo) || 1500,
      homeInjuries: {
        keyPlayersOut: parseInt(homeKeyOut) || 0,
        topScorerOut: homeTopScorerOut,
        goalkeeperOut: homeGkOut,
      },
      awayInjuries: {
        keyPlayersOut: parseInt(awayKeyOut) || 0,
        topScorerOut: awayTopScorerOut,
        goalkeeperOut: awayGkOut,
      },
      homexGSeason: parseFloat(homexG) || undefined,
      awayxGSeason: parseFloat(awayxG) || undefined,
      homexGASeason: parseFloat(homexGA) || undefined,
      awayxGASeason: parseFloat(awayxGA) || undefined,
    };

    const odds = {
      homeWin: oddsHome ? parseFloat(oddsHome) : undefined,
      draw: oddsDraw ? parseFloat(oddsDraw) : undefined,
      awayWin: oddsAway ? parseFloat(oddsAway) : undefined,
      over2_5: oddsOver25 ? parseFloat(oddsOver25) : undefined,
      under2_5: oddsUnder25 ? parseFloat(oddsUnder25) : undefined,
      bttsYes: oddsBttsYes ? parseFloat(oddsBttsYes) : undefined,
    };

    const pred = generateMatchPrediction(context, odds);
    setPrediction(pred);
    setTopScores(getTopScores(pred, 5));

    const homePreds = homeScorers
      .filter((p) => p.name.trim() !== "")
      .map((p) => predictScorer(p, pred.expectedHomeGoals, parseFloat(awayxGA) || 1.2, true));
    const awayPreds = awayScorers
      .filter((p) => p.name.trim() !== "")
      .map((p) => predictScorer(p, pred.expectedAwayGoals, parseFloat(homexGA) || 1.2, false));
    setScorerPredictions([...homePreds, ...awayPreds].sort((a, b) => b.probAnytime - a.probAnytime));

    setLoading(false);
  };

  const handleSave = async () => {
    if (!prediction || !user) return;
    setSaved(false);

    const { data: matchData, error: matchError } = await supabase
      .from("matches")
      .insert({
        home_team_id: "00000000-0000-0000-0000-000000000000",
        away_team_id: "00000000-0000-0000-0000-000000000000",
        match_date: new Date().toISOString(),
        league: "Custom",
        season: "2024-25",
        status: "scheduled",
      })
      .select()
      .single();

    if (matchError || !matchData) {
      alert("Erreur sauvegarde match: " + (matchError?.message || "inconnue"));
      return;
    }

    const { data: predData, error: predError } = await supabase
      .from("predictions")
      .insert({
        match_id: matchData.id,
        user_id: user.id,
        home_win_prob: prediction.homeWinProb,
        draw_prob: prediction.drawProb,
        away_win_prob: prediction.awayWinProb,
        over1_5_prob: prediction.over1_5Prob,
        over2_5_prob: prediction.over2_5Prob,
        over3_5_prob: prediction.over3_5Prob,
        under2_5_prob: prediction.under2_5Prob,
        btts_yes_prob: prediction.bttsYesProb,
        btts_no_prob: prediction.bttsNoProb,
        expected_home_goals: prediction.expectedHomeGoals,
        expected_away_goals: prediction.expectedAwayGoals,
        confidence_score: prediction.confidenceScore,
        model_used: prediction.modelUsed,
        best_bet: prediction.bestBet || "",
        notes: `${homeTeam} vs ${awayTeam}`,
      })
      .select()
      .single();

    if (predError || !predData) {
      alert("Erreur sauvegarde prédiction: " + (predError?.message || "inconnue"));
      return;
    }

    if (scorerPredictions.length > 0) {
      const scorerInserts = scorerPredictions.map((s) => ({
        prediction_id: predData.id,
        player_name: s.playerName,
        team: s.team,
        prob_anytime: s.probAnytime,
        prob_first: s.probFirst,
        prob_brace: s.probBrace,
        xg: s.xG,
        confidence: s.confidence,
      }));
      await supabase.from("scorer_predictions").insert(scorerInserts);
    }

    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const addScorer = (isHome: boolean) => {
    const newScorer: PlayerStats = {
      name: "", xG: 0, shots: 0, shotsOnTarget: 0,
      minutesPlayed: 0, goalsScored: 0, isStarter: true,
      isPenaltyTaker: false, isInjured: false,
    };
    if (isHome) setHomeScorers([...homeScorers, newScorer]);
    else setAwayScorers([...awayScorers, newScorer]);
  };

  const updateScorer = (isHome: boolean, index: number, field: keyof PlayerStats, value: any) => {
    const list = isHome ? [...homeScorers] : [...awayScorers];
    (list[index] as any)[field] = value;
    if (isHome) setHomeScorers(list);
    else setAwayScorers(list);
  };

  const removeScorer = (isHome: boolean, index: number) => {
    const list = isHome ? [...homeScorers] : [...awayScorers];
    list.splice(index, 1);
    if (list.length === 0) list.push({ name: "", xG: 0, shots: 0, shotsOnTarget: 0, minutesPlayed: 0, goalsScored: 0, isStarter: true, isPenaltyTaker: false, isInjured: false });
    if (isHome) setHomeScorers(list);
    else setAwayScorers(list);
  };

  const renderScorerForm = (isHome: boolean) => {
    const list = isHome ? homeScorers : awayScorers;
    const teamName = isHome ? homeTeam || "Domicile" : awayTeam || "Extérieur";
    return (
      <div className="space-y-3">
        <h4 className="font-semibold text-sm flex items-center gap-2">
          <Users className="w-4 h-4" />
          {teamName}
        </h4>
        {list.map((s, i) => (
          <div key={i} className="grid grid-cols-12 gap-2 items-end bg-muted/50 p-3 rounded-lg">
            <div className="col-span-3">
              <label className="text-xs text-muted-foreground">Nom</label>
              <Input size={1} value={s.name} onChange={(e) => updateScorer(isHome, i, "name", e.target.value)} placeholder="Joueur" />
            </div>
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground">xG/match</label>
              <Input type="number" step="0.01" value={s.xG || ""} onChange={(e) => updateScorer(isHome, i, "xG", parseFloat(e.target.value) || 0)} placeholder="0.5" />
            </div>
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground">Min/match</label>
              <Input type="number" value={s.minutesPlayed || ""} onChange={(e) => updateScorer(isHome, i, "minutesPlayed", parseInt(e.target.value) || 0)} placeholder="80" />
            </div>
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground">Buts (10m)</label>
              <Input type="number" value={s.goalsScored || ""} onChange={(e) => updateScorer(isHome, i, "goalsScored", parseInt(e.target.value) || 0)} placeholder="3" />
            </div>
            <div className="col-span-2 flex gap-1">
              <label className="flex items-center gap-1 text-xs cursor-pointer">
                <input type="checkbox" checked={s.isPenaltyTaker} onChange={(e) => updateScorer(isHome, i, "isPenaltyTaker", e.target.checked)} />
                Pen
              </label>
              <label className="flex items-center gap-1 text-xs cursor-pointer">
                <input type="checkbox" checked={s.isStarter} onChange={(e) => updateScorer(isHome, i, "isStarter", e.target.checked)} />
                Tit
              </label>
              {list.length > 1 && (
                <button onClick={() => removeScorer(isHome, i)} className="text-red-500 text-xs hover:underline ml-1">✕</button>
              )}
            </div>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => addScorer(isHome)} className="w-full">
          + Ajouter un joueur
        </Button>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/dashboard" className="text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="font-bold">Nouvelle prédiction</h1>
          </div>
          {prediction && (
            <Button onClick={handleSave} variant="outline" size="sm" disabled={saved}>
              {saved ? <CheckCircle2 className="w-4 h-4 mr-1 text-green-500" /> : <Save className="w-4 h-4 mr-1" />}
              {saved ? "Sauvegardé" : "Sauvegarder"}
            </Button>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="flex gap-2 border-b">
          <button onClick={() => setActiveTab("match")} className={`pb-2 px-4 text-sm font-medium border-b-2 transition-colors ${activeTab === "match" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            <Target className="w-4 h-4 inline mr-1" />
            Analyse du match
          </button>
          <button onClick={() => setActiveTab("scorers")} className={`pb-2 px-4 text-sm font-medium border-b-2 transition-colors ${activeTab === "scorers" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            <Users className="w-4 h-4 inline mr-1" />
            Buteurs
          </button>
        </div>

        {activeTab === "match" && (
          <>
            {/* API Import */}
            <Card className="border-blue-200 bg-blue-50/30">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Zap className="w-5 h-5 text-yellow-500" />
                  Import automatique via API-Football
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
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

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Équipe domicile</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={homeQuery}
                        onChange={(e) => setHomeQuery(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && searchHomeTeam()}
                        placeholder="PSG..."
                        className="flex-1 h-10 rounded-md border border-input bg-background px-3 text-sm"
                      />
                      <Button type="button" size="sm" onClick={searchHomeTeam}>
                        <Search className="w-4 h-4" />
                      </Button>
                    </div>
                    {homeResults.length > 0 && (
                      <div className="border rounded-md bg-background max-h-32 overflow-y-auto">
                        {homeResults.map((t: any) => (
                          <button
                            key={t.id}
                            onClick={() => { setSelectedHome(t); setHomeResults([]); }}
                            className={`w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center gap-2 ${selectedHome?.id === t.id ? "bg-blue-50" : ""}`}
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
                        onKeyDown={(e) => e.key === "Enter" && searchAwayTeam()}
                        placeholder="Marseille..."
                        className="flex-1 h-10 rounded-md border border-input bg-background px-3 text-sm"
                      />
                      <Button type="button" size="sm" onClick={searchAwayTeam}>
                        <Search className="w-4 h-4" />
                      </Button>
                    </div>
                    {awayResults.length > 0 && (
                      <div className="border rounded-md bg-background max-h-32 overflow-y-auto">
                        {awayResults.map((t: any) => (
                          <button
                            key={t.id}
                            onClick={() => { setSelectedAway(t); setAwayResults([]); }}
                            className={`w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center gap-2 ${selectedAway?.id === t.id ? "bg-blue-50" : ""}`}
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

                {apiError && (
                  <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{apiError}</div>
                )}

                <Button
                  onClick={loadMatchData}
                  disabled={!selectedHome || !selectedAway || apiLoading}
                  className="w-full"
                  size="lg"
                >
                  {apiLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Chargement...
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 mr-2" />
                      Charger les stats automatiquement
                    </>
                  )}
                </Button>

                <p className="text-xs text-muted-foreground">
                  Nécessite une clé API-Football configurée dans les variables d'environnement.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Target className="w-5 h-5 text-primary" />
                  Équipes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Équipe à domicile</label>
                    <Input value={homeTeam} onChange={(e) => setHomeTeam(e.target.value)} placeholder="Ex: PSG" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Équipe à l'extérieur</label>
                    <Input value={awayTeam} onChange={(e) => setAwayTeam(e.target.value)} placeholder="Ex: Marseille" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Elo domicile</label>
                    <Input type="number" value={homeElo} onChange={(e) => setHomeElo(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Elo extérieur</label>
                    <Input type="number" value={awayElo} onChange={(e) => setAwayElo(e.target.value)} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-primary" />
                  Forme des 5 derniers matchs (buts)
                </CardTitle>
                <CardDescription>Sépare les valeurs par des virgules. Ordre : du plus ancien au plus récent.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Buts marqués (domicile)</label>
                    <Input value={homeGoalsScored} onChange={(e) => setHomeGoalsScored(e.target.value)} placeholder="2,1,3,0,2" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Buts encaissés (domicile)</label>
                    <Input value={homeGoalsConceded} onChange={(e) => setHomeGoalsConceded(e.target.value)} placeholder="1,0,1,2,1" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Buts marqués (extérieur)</label>
                    <Input value={awayGoalsScored} onChange={(e) => setAwayGoalsScored(e.target.value)} placeholder="1,2,0,1,1" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Buts encaissés (extérieur)</label>
                    <Input value={awayGoalsConceded} onChange={(e) => setAwayGoalsConceded(e.target.value)} placeholder="2,1,1,0,2" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <button onClick={() => setShowAdvanced(!showAdvanced)} className="flex items-center gap-2 text-sm font-medium text-primary hover:underline">
              {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              Options avancées (xG, blessures, cotes)
            </button>

            {showAdvanced && (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">xG saison (optionnel mais recommandé)</CardTitle>
                    <CardDescription>Données sur toute la saison pour plus de précision.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">xG domicile</label>
                      <Input type="number" step="0.1" value={homexG} onChange={(e) => setHomexG(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">xG extérieur</label>
                      <Input type="number" step="0.1" value={awayxG} onChange={(e) => setAwayxG(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">xGA domicile</label>
                      <Input type="number" step="0.1" value={homexGA} onChange={(e) => setHomexGA(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">xGA extérieur</label>
                      <Input type="number" step="0.1" value={awayxGA} onChange={(e) => setAwayxGA(e.target.value)} />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Cotes bookmaker (pour détecter les value bets)</CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">1 (domicile)</label>
                      <Input type="number" step="0.01" value={oddsHome} onChange={(e) => setOddsHome(e.target.value)} placeholder="2.10" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">X (nul)</label>
                      <Input type="number" step="0.01" value={oddsDraw} onChange={(e) => setOddsDraw(e.target.value)} placeholder="3.40" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">2 (extérieur)</label>
                      <Input type="number" step="0.01" value={oddsAway} onChange={(e) => setOddsAway(e.target.value)} placeholder="3.20" />
                    </div>
                    <div />
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Over 2.5</label>
                      <Input type="number" step="0.01" value={oddsOver25} onChange={(e) => setOddsOver25(e.target.value)} placeholder="1.85" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Under 2.5</label>
                      <Input type="number" step="0.01" value={oddsUnder25} onChange={(e) => setOddsUnder25(e.target.value)} placeholder="1.95" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">BTTS Oui</label>
                      <Input type="number" step="0.01" value={oddsBttsYes} onChange={(e) => setOddsBttsYes(e.target.value)} placeholder="1.70" />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-orange-500" />
                      Absences
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <h4 className="font-medium">{homeTeam || "Domicile"}</h4>
                      <div className="space-y-2">
                        <label className="text-sm">Joueurs clés absents</label>
                        <Input type="number" min="0" value={homeKeyOut} onChange={(e) => setHomeKeyOut(e.target.value)} />
                      </div>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={homeTopScorerOut} onChange={(e) => setHomeTopScorerOut(e.target.checked)} />
                        Meilleur buteur absent
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={homeGkOut} onChange={(e) => setHomeGkOut(e.target.checked)} />
                        Gardien titulaire absent
                      </label>
                    </div>
                    <div className="space-y-3">
                      <h4 className="font-medium">{awayTeam || "Extérieur"}</h4>
                      <div className="space-y-2">
                        <label className="text-sm">Joueurs clés absents</label>
                        <Input type="number" min="0" value={awayKeyOut} onChange={(e) => setAwayKeyOut(e.target.value)} />
                      </div>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={awayTopScorerOut} onChange={(e) => setAwayTopScorerOut(e.target.checked)} />
                        Meilleur buteur absent
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={awayGkOut} onChange={(e) => setAwayGkOut(e.target.checked)} />
                        Gardien titulaire absent
                      </label>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}

            <Button onClick={handlePredictMatch} size="lg" className="w-full" disabled={loading}>
              <Calculator className="w-5 h-5 mr-2" />
              {loading ? "Calcul en cours..." : "Lancer l'analyse"}
            </Button>
          </>
        )}

        {activeTab === "scorers" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="w-5 h-5 text-purple-500" />
                Joueurs à analyser
              </CardTitle>
              <CardDescription>
                Remplis les stats des attaquants pour chaque équipe. Lance d'abord l'analyse du match pour avoir les résultats buteurs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {renderScorerForm(true)}
              {renderScorerForm(false)}
              <Button onClick={handlePredictMatch} size="lg" className="w-full">
                <Calculator className="w-5 h-5 mr-2" />
                Calculer les probabilités
              </Button>
            </CardContent>
          </Card>
        )}

        {prediction && (
          <div className="space-y-6 pt-4 border-t">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">Résultats de l'analyse</h2>
              <Badge variant="outline">Confiance: {prediction.confidenceScore}%</Badge>
            </div>
{prediction.warnings && prediction.warnings.length > 0 && (
  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-1">
    <div className="font-medium text-amber-800 text-sm flex items-center gap-2">
      <AlertTriangle className="w-4 h-4" />
      Avertissements
    </div>
    {prediction.warnings.map((w, i) => (
      <p key={i} className="text-sm text-amber-700">• {w}</p>
    ))}
  </div>
)}
            <Card>
              <CardHeader><CardTitle className="text-lg">1X2 - Résultat final</CardTitle></CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-4 bg-blue-50 rounded-lg">
                    <div className="text-sm text-muted-foreground mb-1">1 - {homeTeam || "Domicile"}</div>
                    <div className="text-3xl font-bold text-blue-600">{prediction.homeWinProb}%</div>
                    {oddsHome && <div className="text-xs text-muted-foreground mt-1">Cote: {oddsHome}</div>}
                  </div>
                  <div className="text-center p-4 bg-gray-50 rounded-lg">
                    <div className="text-sm text-muted-foreground mb-1">X - Nul</div>
                    <div className="text-3xl font-bold text-gray-600">{prediction.drawProb}%</div>
                    {oddsDraw && <div className="text-xs text-muted-foreground mt-1">Cote: {oddsDraw}</div>}
                  </div>
                  <div className="text-center p-4 bg-red-50 rounded-lg">
                    <div className="text-sm text-muted-foreground mb-1">2 - {awayTeam || "Extérieur"}</div>
                    <div className="text-3xl font-bold text-red-600">{prediction.awayWinProb}%</div>
                    {oddsAway && <div className="text-xs text-muted-foreground mt-1">Cote: {oddsAway}</div>}
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader><CardTitle className="text-lg">Over/Under</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {[
                    { label: "Over 1.5", prob: prediction.over1_5Prob },
                    { label: "Over 2.5", prob: prediction.over2_5Prob },
                    { label: "Over 3.5", prob: prediction.over3_5Prob },
                    { label: "Under 2.5", prob: prediction.under2_5Prob },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span>{item.label}</span>
                        <span className="font-semibold">{item.prob}%</span>
                      </div>
                      <Progress value={item.prob} max={100} color={item.prob > 60 ? "bg-green-500" : item.prob > 40 ? "bg-yellow-500" : "bg-red-500"} />
                    </div>
                  ))}
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-lg">BTTS - Les deux marquent</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span>Oui</span>
                      <span className="font-semibold">{prediction.bttsYesProb}%</span>
                    </div>
                    <Progress value={prediction.bttsYesProb} max={100} color="bg-blue-500" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span>Non</span>
                      <span className="font-semibold">{prediction.bttsNoProb}%</span>
                    </div>
                    <Progress value={prediction.bttsNoProb} max={100} color="bg-gray-500" />
                  </div>
                  <div className="mt-4 p-3 bg-muted rounded-lg">
                    <div className="text-sm text-muted-foreground">Buts attendus</div>
                    <div className="text-lg font-bold">
                      {prediction.expectedHomeGoals} - {prediction.expectedAwayGoals}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader><CardTitle className="text-lg">Scores les plus probables</CardTitle></CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  {topScores.map((s) => (
                    <div key={s.score} className="px-4 py-2 bg-muted rounded-lg text-center">
                      <div className="text-lg font-bold">{s.score}</div>
                      <div className="text-xs text-muted-foreground">{s.prob}%</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {prediction.valueBets && prediction.valueBets.length > 0 && (
              <Card className="border-green-300 bg-green-50/50">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2 text-green-700">
                    <TrendingUp className="w-5 h-5" />
                    Value bets détectés
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {prediction.valueBets.map((vb, i) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-white rounded-lg border border-green-200">
                        <div className="flex items-center gap-3">
                          <Badge variant="success">+{vb.edge}%</Badge>
                          <div>
                            <div className="font-medium">{vb.selection}</div>
                            <div className="text-xs text-muted-foreground">{vb.market}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold">@{vb.odds}</div>
                          <div className="text-xs text-muted-foreground">Prédit: {vb.predictedProb}%</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {scorerPredictions.length > 0 && (
              <Card className="border-purple-300">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2 text-purple-700">
                    <Users className="w-5 h-5" />
                    Probabilités buteurs
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-2">Joueur</th>
                          <th className="text-left py-2">Équipe</th>
                          <th className="text-center py-2">xG</th>
                          <th className="text-center py-2">Anytime</th>
                          <th className="text-center py-2">1er but</th>
                          <th className="text-center py-2">Brace</th>
                          <th className="text-center py-2">Confiance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scorerPredictions.map((s, i) => (
                          <tr key={i} className="border-b last:border-0 hover:bg-muted/50">
                            <td className="py-2 font-medium">{s.playerName}</td>
                            <td className="py-2">
                              <Badge variant={s.team === "domicile" ? "default" : "secondary"} className="text-xs">
                                {s.team === "domicile" ? homeTeam || "Dom" : awayTeam || "Ext"}
                              </Badge>
                            </td>
                            <td className="py-2 text-center">{s.xG}</td>
                            <td className="py-2 text-center font-semibold text-purple-600">{s.probAnytime}%</td>
                            <td className="py-2 text-center">{s.probFirst}%</td>
                            <td className="py-2 text-center">{s.probBrace}%</td>
                            <td className="py-2 text-center">
                              <div className="flex items-center gap-2">
                                <Progress value={s.confidence} max={100} className="w-16 h-2" color={s.confidence > 70 ? "bg-green-500" : s.confidence > 50 ? "bg-yellow-500" : "bg-red-500"} />
                                <span className="text-xs">{s.confidence}%</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </main>
    </div>
  );
}