import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  generateMatchPrediction,
  predictScorer,
  getTopScores,
  detectScorerMarketValueBets,
  type MatchContext,
  type PlayerStats,
  type ScorerPrediction,
} from "../lib/predictionEngine";
import {
  autoImportMatch,
  LEAGUE_NAMES,
  loadAvailableLeagues,
  type LeagueOption,
} from "../services/apiFootball";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Progress } from "../components/ui/Progress";
import {
  Calculator, TrendingUp, Target, Shield, Users, ArrowLeft,
  Zap, Trophy, Download, Loader2, AlertCircle
} from "lucide-react";
import { Link } from "react-router-dom";

interface OddsInput {
  homeWin: string; draw: string; awayWin: string;
  over1_5: string; over2_5: string; over3_5: string;
  under2_5: string; bttsYes: string; bttsNo: string; penaltyYes: string; penaltyNo: string;
}

const defaultOdds: OddsInput = {
  homeWin: "", draw: "", awayWin: "",
  over1_5: "", over2_5: "", over3_5: "",
  under2_5: "", bttsYes: "", bttsNo: "", penaltyYes: "", penaltyNo: "",
};

export default function Predict() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "scorers" ? "scorers" : "match";
  const [activeTab, setActiveTab] = useState<"match" | "scorers">(initialTab as any);

  // --- MATCH FORM ---
  const [homeTeam, setHomeTeam] = useState("");
  const [awayTeam, setAwayTeam] = useState("");
  const [selectedLeague, setSelectedLeague] = useState(LEAGUE_NAMES[0]);
  const [leagueOptions, setLeagueOptions] = useState<LeagueOption[]>([]);
  const [leagueLoading, setLeagueLoading] = useState(false);
  const [homePenaltiesPerMatch, setHomePenaltiesPerMatch] = useState<number | undefined>();
  const [awayPenaltiesPerMatch, setAwayPenaltiesPerMatch] = useState<number | undefined>();
  const [injuriesAvailable, setInjuriesAvailable] = useState(false);
  const [homeElo, setHomeElo] = useState("1500");
  const [awayElo, setAwayElo] = useState("1500");
  const [homeGoals, setHomeGoals] = useState("");
  const [awayGoals, setAwayGoals] = useState("");
  const [homeConceded, setHomeConceded] = useState("");
  const [awayConceded, setAwayConceded] = useState("");
  const [homexG, setHomexG] = useState("");
  const [awayxG, setAwayxG] = useState("");
  const [homexGA, setHomexGA] = useState("");
  const [awayxGA, setAwayxGA] = useState("");
  const [homeInjuries, setHomeInjuries] = useState({ keyOut: "0", topScorerOut: false, gkOut: false });
  const [awayInjuries, setAwayInjuries] = useState({ keyOut: "0", topScorerOut: false, gkOut: false });
  const [odds, setOdds] = useState<OddsInput>({ ...defaultOdds });
  const [prediction, setPrediction] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // --- AUTO IMPORT ---
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importSuccess, setImportSuccess] = useState("");

  // --- SCORER FORM ---
  const [homePlayers, setHomePlayers] = useState<PlayerStats[]>([]);
  const [awayPlayers, setAwayPlayers] = useState<PlayerStats[]>([]);
  const [scorerPredictions, setScorerPredictions] = useState<ScorerPrediction[]>([]);
  const [scorerValueBets, setScorerValueBets] = useState<ReturnType<typeof detectScorerMarketValueBets>>([]);
  const [showScorerResults, setShowScorerResults] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLeagueLoading(true);
    loadAvailableLeagues()
      .then((options) => {
        if (!mounted || !options.length) return;
        setLeagueOptions(options);
        const defaultLeague = options.find((option) => option.id === 61) || options[0];
        setSelectedLeague((current) =>
          options.some((option) => option.key === current) ? current : defaultLeague.key
        );
      })
      .catch(() => { if (mounted) setLeagueOptions([]); })
      .finally(() => { if (mounted) setLeagueLoading(false); });
    return () => { mounted = false; };
  }, []);

  const parseList = (s: string) => s.split(",")
    .map((value) => value.trim())
    .filter((value) => value.length > 0)
    .map(Number)
    .filter((value) => Number.isFinite(value) && value >= 0);

  const handleAutoImport = async () => {
    if (!homeTeam || !awayTeam) {
      setImportError("Renseigne les deux équipes avant d'importer");
      return;
    }
    setImporting(true);
    setImportError("");
    setImportSuccess("");
    try {
      const result = await autoImportMatch(selectedLeague, homeTeam, awayTeam);
      setPrediction(null);

      // Remplir la forme
      setHomeGoals(result.homeStats.form.goalsScored.join(","));
      setHomeConceded(result.homeStats.form.goalsConceded.join(","));
      setAwayGoals(result.awayStats.form.goalsScored.join(","));
      setAwayConceded(result.awayStats.form.goalsConceded.join(","));
      setHomeElo(String(result.homeStats.elo));
      setAwayElo(String(result.awayStats.elo));
      setHomexG(result.homeStats.xGSeason !== undefined ? String(result.homeStats.xGSeason) : "");
      setHomexGA(result.homeStats.xGASeason !== undefined ? String(result.homeStats.xGASeason) : "");
      setAwayxG(result.awayStats.xGSeason !== undefined ? String(result.awayStats.xGSeason) : "");
      setAwayxGA(result.awayStats.xGASeason !== undefined ? String(result.awayStats.xGASeason) : "");
      setHomeInjuries({
        keyOut: String(result.homeInjuries.keyPlayersOut),
        topScorerOut: result.homeInjuries.topScorerOut,
        gkOut: result.homeInjuries.goalkeeperOut,
      });
      setAwayInjuries({
        keyOut: String(result.awayInjuries.keyPlayersOut),
        topScorerOut: result.awayInjuries.topScorerOut,
        gkOut: result.awayInjuries.goalkeeperOut,
      });
      setHomePenaltiesPerMatch(result.homeStats.penaltiesPerMatch);
      setAwayPenaltiesPerMatch(result.awayStats.penaltiesPerMatch);
      setInjuriesAvailable(result.injuriesAvailable);
      // Les xG proviennent des statistiques de match lorsque l'API les expose.
      // Les buts/match restent séparés et ne remplacent jamais un xG manquant.

      // Remplir les joueurs
      setHomePlayers(result.homePlayers.map((player) => ({ ...player })));
      setAwayPlayers(result.awayPlayers.map((player) => ({ ...player })));
      setScorerPredictions([]);
      setScorerValueBets([]);
      setShowScorerResults(false);
      setImportSuccess(`Import réussi : ${result.homePlayers.length} joueurs ${result.homeTeam} et ${result.awayPlayers.length} joueurs ${result.awayTeam}. ${result.warnings.join(" ")}`);
    } catch (err: any) {
      setImportError(err.message || "Erreur lors de l'import");
    } finally {
      setImporting(false);
    }
  };

  const handlePredict = () => {
    setLoading(true);
    setTimeout(() => {
      const context: MatchContext = {
        homeTeamForm: {
          goalsScored: parseList(homeGoals),
          goalsConceded: parseList(homeConceded),
          isHome: Array(parseList(homeGoals).length).fill(true),
        },
        awayTeamForm: {
          goalsScored: parseList(awayGoals),
          goalsConceded: parseList(awayConceded),
          isHome: Array(parseList(awayGoals).length).fill(false),
        },
        homeElo: parseFloat(homeElo) || 1500,
        awayElo: parseFloat(awayElo) || 1500,
        homeInjuries: {
          keyPlayersOut: parseInt(homeInjuries.keyOut) || 0,
          topScorerOut: homeInjuries.topScorerOut,
          goalkeeperOut: homeInjuries.gkOut,
        },
        awayInjuries: {
          keyPlayersOut: parseInt(awayInjuries.keyOut) || 0,
          topScorerOut: awayInjuries.topScorerOut,
          goalkeeperOut: awayInjuries.gkOut,
        },
        homePenaltiesPerMatch,
        awayPenaltiesPerMatch,
        injuryDataAvailable: injuriesAvailable,
        homexGSeason: homexG ? parseFloat(homexG) : undefined,
        awayxGSeason: awayxG ? parseFloat(awayxG) : undefined,
        homexGASeason: homexGA ? parseFloat(homexGA) : undefined,
        awayxGASeason: awayxGA ? parseFloat(awayxGA) : undefined,
      };

      const oddsObj = {
        homeWin: odds.homeWin ? parseFloat(odds.homeWin) : undefined,
        draw: odds.draw ? parseFloat(odds.draw) : undefined,
        awayWin: odds.awayWin ? parseFloat(odds.awayWin) : undefined,
        over1_5: odds.over1_5 ? parseFloat(odds.over1_5) : undefined,
        over2_5: odds.over2_5 ? parseFloat(odds.over2_5) : undefined,
        over3_5: odds.over3_5 ? parseFloat(odds.over3_5) : undefined,
        under2_5: odds.under2_5 ? parseFloat(odds.under2_5) : undefined,
        bttsYes: odds.bttsYes ? parseFloat(odds.bttsYes) : undefined,
        bttsNo: odds.bttsNo ? parseFloat(odds.bttsNo) : undefined,
        penaltyYes: odds.penaltyYes ? parseFloat(odds.penaltyYes) : undefined,
        penaltyNo: odds.penaltyNo ? parseFloat(odds.penaltyNo) : undefined,
      };

      const result = generateMatchPrediction(context, oddsObj);
      setPrediction(result);
      setLoading(false);
    }, 600);
  };

  const addPlayer = (isHome: boolean) => {
    const newPlayer: PlayerStats = {
      name: "", xG: 0, shots: 0, shotsOnTarget: 0,
      minutesPlayed: 0, goalsScored: 0, gamesPlayed: 0, isStarter: false,
      isPenaltyTaker: false, isInjured: false,
    };
    if (isHome) setHomePlayers([...homePlayers, newPlayer]);
    else setAwayPlayers([...awayPlayers, newPlayer]);
  };

  const updatePlayer = (isHome: boolean, idx: number, field: keyof PlayerStats, value: any) => {
    const list = isHome ? [...homePlayers] : [...awayPlayers];
    (list[idx] as any)[field] = value;
    if (isHome) setHomePlayers(list); else setAwayPlayers(list);
  };

  const removePlayer = (isHome: boolean, idx: number) => {
    if (isHome) setHomePlayers(homePlayers.filter((_, i) => i !== idx));
    else setAwayPlayers(awayPlayers.filter((_, i) => i !== idx));
  };

  const predictScorers = () => {
    if (!prediction) return;
    const allPreds: ScorerPrediction[] = [];
    for (const p of homePlayers) {
      if (!p.name.trim()) continue;
      allPreds.push(predictScorer(p, prediction.expectedHomeGoals, parseFloat(awayxGA) || 0, true));
    }
    for (const p of awayPlayers) {
      if (!p.name.trim()) continue;
      allPreds.push(predictScorer(p, prediction.expectedAwayGoals, parseFloat(homexGA) || 0, false));
    }
    allPreds.sort((a, b) => b.probAnytime - a.probAnytime);
    setScorerPredictions(allPreds);
    const scorerOdds = new Map<string, { anytime?: number; first?: number; brace?: number }>();
    [...homePlayers, ...awayPlayers].forEach((player) => {
      scorerOdds.set(player.name, {
        anytime: player.anytimeOdds,
        first: player.firstScorerOdds,
        brace: player.braceOdds,
      });
    });
    setScorerValueBets(detectScorerMarketValueBets(allPreds, scorerOdds));
    setShowScorerResults(true);
  };

  const getConfidenceColor = (score: number) => {
    if (score >= 75) return "bg-green-500";
    if (score >= 60) return "bg-yellow-500";
    return "bg-red-500";
  };

  const getEdgeColor = (edge: number) => {
    if (edge >= 15) return "text-green-600 bg-green-50 border-green-200";
    if (edge >= 8) return "text-blue-600 bg-blue-50 border-blue-200";
    return "text-yellow-600 bg-yellow-50 border-yellow-200";
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-4">
          <Link to="/" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm">Retour</span>
          </Link>
          <div className="w-px h-6 bg-border" />
          <h1 className="font-bold text-lg flex items-center gap-2">
            <Calculator className="w-5 h-5 text-primary" />
            Nouvelle prédiction
          </h1>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Onglets */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab("match")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "match"
                ? "bg-primary text-primary-foreground shadow-md"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            <Target className="w-4 h-4 inline mr-2" />
            Analyse du match
          </button>
          <button
            onClick={() => setActiveTab("scorers")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "scorers"
                ? "bg-purple-600 text-white shadow-md"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            <Users className="w-4 h-4 inline mr-2" />
            Prédictions buteurs
            {(homePlayers.length > 0 || awayPlayers.length > 0) && (
              <Badge variant="success" className="ml-2 text-xs">{homePlayers.length + awayPlayers.length}</Badge>
            )}
          </button>
        </div>

        {activeTab === "match" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Formulaire */}
            <div className="space-y-6">
              {/* Import automatique */}
              <Card className="border-l-4 border-l-yellow-500">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Download className="w-4 h-4 text-yellow-600" />
                    Import automatique via API-Football
                  </CardTitle>
                  <CardDescription>
Importe les statistiques disponibles, les joueurs, les absences et les données de penalties
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-start gap-2 p-3 bg-blue-50 rounded-lg text-sm text-blue-800">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <p>La clé API-Football est appelée côté serveur. Configure API_FOOTBALL_KEY dans Vercel (Secret, sans préfixe VITE_).</p>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={selectedLeague}
                      onChange={(e) => setSelectedLeague(e.target.value)}
                      disabled={leagueLoading}
                    >
                      {(leagueOptions.length ? leagueOptions : LEAGUE_NAMES.map((name) => ({
                        key: name, id: 0, season: 0, name, country: "Catalogue", type: "Compétition",
                      }))).map((league) => (
                        <option key={league.key} value={league.key}>
                          {league.name} — {league.country} ({league.season || "saison courante"})
                        </option>
                      ))}
                    </select>
                    <Input placeholder="Équipe domicile" value={homeTeam} onChange={(e) => setHomeTeam(e.target.value)} />
                    <Input placeholder="Équipe extérieur" value={awayTeam} onChange={(e) => setAwayTeam(e.target.value)} />
                  </div>
                  <Button
                    onClick={handleAutoImport}
                    disabled={importing}
                    variant="outline"
                    className="w-full"
                  >
                    {importing ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Import en cours...</>
                    ) : (
                      <><Download className="w-4 h-4 mr-2" /> Charger les stats automatiquement</>
                    )}
                  </Button>
                  {importError && (
                    <div className="p-3 bg-red-50 rounded-lg text-sm text-red-700">{importError}</div>
                  )}
                  {importSuccess && (
                    <div className="p-3 bg-green-50 rounded-lg text-sm text-green-800 whitespace-pre-line">{importSuccess}</div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Le catalogue provient d'API-Football ; il ne garantit pas que chaque compétition ou marché soit proposé par Winamax. Les cotes Winamax doivent être vérifiées et saisies manuellement.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Shield className="w-4 h-4" />
                    Équipes
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium mb-1 block">Équipe domicile</label>
                      <Input placeholder="ex: PSG" value={homeTeam} onChange={(e) => setHomeTeam(e.target.value)} />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1 block">Équipe extérieur</label>
                      <Input placeholder="ex: OM" value={awayTeam} onChange={(e) => setAwayTeam(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium mb-1 block">Elo interne estimé domicile</label>
                      <Input type="number" value={homeElo} onChange={(e) => setHomeElo(e.target.value)} />
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-1 block">Elo interne estimé extérieur</label>
                      <Input type="number" value={awayElo} onChange={(e) => setAwayElo(e.target.value)} />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" />
                    Forme (5 derniers matchs, séparés par des virgules)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Buts marqués domicile</label>
                      <Input value={homeGoals} onChange={(e) => setHomeGoals(e.target.value)} placeholder="2,1,3,1,0" />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Buts marqués extérieur</label>
                      <Input value={awayGoals} onChange={(e) => setAwayGoals(e.target.value)} placeholder="1,0,2,1,1" />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Buts encaissés domicile</label>
                      <Input value={homeConceded} onChange={(e) => setHomeConceded(e.target.value)} placeholder="1,0,1,2,1" />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Buts encaissés extérieur</label>
                      <Input value={awayConceded} onChange={(e) => setAwayConceded(e.target.value)} placeholder="2,1,0,1,2" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" />
                    xG d’équipe (couverture API variable)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">xG domicile /match (API si disponible)</label>
                      <Input type="number" step="0.01" value={homexG} onChange={(e) => setHomexG(e.target.value)} placeholder="1.45" />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">xG extérieur /match (API si disponible)</label>
                      <Input type="number" step="0.01" value={awayxG} onChange={(e) => setAwayxG(e.target.value)} placeholder="1.20" />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">xGA domicile /match (API si disponible)</label>
                      <Input type="number" step="0.01" value={homexGA} onChange={(e) => setHomexGA(e.target.value)} placeholder="1.10" />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">xGA extérieur /match (API si disponible)</label>
                      <Input type="number" step="0.01" value={awayxGA} onChange={(e) => setAwayxGA(e.target.value)} placeholder="1.35" />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Les xG/xGA d'équipe sont calculés depuis les statistiques de match lorsque disponibles, sur un échantillon de 20 rencontres maximum. Ils ne représentent pas toujours toute la saison.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    Absences (blessures / suspensions)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p className="text-sm font-medium">{homeTeam || "Domicile"}</p>
                      <Input type="number" placeholder="Joueurs clés absents" value={homeInjuries.keyOut} onChange={(e) => setHomeInjuries({ ...homeInjuries, keyOut: e.target.value })} />
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={homeInjuries.topScorerOut} onChange={(e) => setHomeInjuries({ ...homeInjuries, topScorerOut: e.target.checked })} />
                        Meilleur buteur absent
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={homeInjuries.gkOut} onChange={(e) => setHomeInjuries({ ...homeInjuries, gkOut: e.target.checked })} />
                        Gardien absent
                      </label>
                    </div>
                    <div className="space-y-2">
                      <p className="text-sm font-medium">{awayTeam || "Extérieur"}</p>
                      <Input type="number" placeholder="Joueurs clés absents" value={awayInjuries.keyOut} onChange={(e) => setAwayInjuries({ ...awayInjuries, keyOut: e.target.value })} />
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={awayInjuries.topScorerOut} onChange={(e) => setAwayInjuries({ ...awayInjuries, topScorerOut: e.target.checked })} />
                        Meilleur buteur absent
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={awayInjuries.gkOut} onChange={(e) => setAwayInjuries({ ...awayInjuries, gkOut: e.target.checked })} />
                        Gardien absent
                      </label>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Zap className="w-4 h-4" />
                    Cotes Winamax (saisie manuelle pour détecter les value bets)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-3">
                    <Input placeholder="1 (cote)" value={odds.homeWin} onChange={(e) => setOdds({ ...odds, homeWin: e.target.value })} />
                    <Input placeholder="N (cote)" value={odds.draw} onChange={(e) => setOdds({ ...odds, draw: e.target.value })} />
                    <Input placeholder="2 (cote)" value={odds.awayWin} onChange={(e) => setOdds({ ...odds, awayWin: e.target.value })} />
                    <Input placeholder="O 1.5" value={odds.over1_5} onChange={(e) => setOdds({ ...odds, over1_5: e.target.value })} />
                    <Input placeholder="O 2.5" value={odds.over2_5} onChange={(e) => setOdds({ ...odds, over2_5: e.target.value })} />
                    <Input placeholder="O 3.5" value={odds.over3_5} onChange={(e) => setOdds({ ...odds, over3_5: e.target.value })} />
                    <Input placeholder="U 2.5" value={odds.under2_5} onChange={(e) => setOdds({ ...odds, under2_5: e.target.value })} />
                    <Input placeholder="BTTS Oui" value={odds.bttsYes} onChange={(e) => setOdds({ ...odds, bttsYes: e.target.value })} />
                    <Input placeholder="BTTS Non" value={odds.bttsNo} onChange={(e) => setOdds({ ...odds, bttsNo: e.target.value })} />
                    <Input placeholder="Penalty Oui" value={odds.penaltyYes} onChange={(e) => setOdds({ ...odds, penaltyYes: e.target.value })} />
                    <Input placeholder="Penalty Non" value={odds.penaltyNo} onChange={(e) => setOdds({ ...odds, penaltyNo: e.target.value })} />
                  </div>
                </CardContent>
              </Card>

              <Button onClick={handlePredict} size="lg" className="w-full" disabled={loading}>
                <Calculator className="w-4 h-4 mr-2" />
                {loading ? "Calcul en cours..." : "Générer la prédiction"}
              </Button>
            </div>

            {/* Résultats */}
            <div>
              {prediction ? (
                <div className="space-y-4 sticky top-24">
                  <Card className="border-l-4 border-l-primary">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg">Résultat</CardTitle>
                        <Badge variant="outline">{prediction.modelUsed}</Badge>
                      </div>
                      <CardDescription>
                        {homeTeam || "Domicile"} vs {awayTeam || "Extérieur"}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {prediction.warnings?.length > 0 && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
                          <p className="font-semibold">Qualité et limites des données</p>
                          {prediction.warnings.map((warning: string, index: number) => <p key={index}>• {warning}</p>)}
                        </div>
                      )}
                      <div className="text-center py-4 bg-muted/50 rounded-lg">
                        <p className="text-sm text-muted-foreground mb-1">Score attendu</p>
                        <p className="text-4xl font-bold">
                          {prediction.expectedHomeGoals} - {prediction.expectedAwayGoals}
                        </p>
                      </div>

                      <div>
                        <p className="text-sm font-medium mb-2">1X2</p>
                        <div className="space-y-2">
                          <ProbBar label={`1 - ${homeTeam || "Domicile"}`} value={prediction.homeWinProb} color="bg-blue-500" />
                          <ProbBar label="Nul" value={prediction.drawProb} color="bg-yellow-500" />
                          <ProbBar label={`2 - ${awayTeam || "Extérieur"}`} value={prediction.awayWinProb} color="bg-red-500" />
                        </div>
                      </div>

                      <div>
                        <p className="text-sm font-medium mb-2">Over/Under</p>
                        <div className="space-y-2">
                          <ProbBar label="Over 1.5" value={prediction.over1_5Prob} color="bg-green-500" />
                          <ProbBar label="Over 2.5" value={prediction.over2_5Prob} color="bg-green-600" />
                          <ProbBar label="Over 3.5" value={prediction.over3_5Prob} color="bg-green-700" />
                          <ProbBar label="Under 2.5" value={prediction.under2_5Prob} color="bg-orange-500" />
                        </div>
                      </div>

                      <div>
                        <p className="text-sm font-medium mb-2">BTTS</p>
                        <div className="space-y-2">
                          <ProbBar label="Oui" value={prediction.bttsYesProb} color="bg-purple-500" />
                          <ProbBar label="Non" value={prediction.bttsNoProb} color="bg-gray-500" />
                        </div>
                      </div>

                      <div className="pt-2 border-t">
                        <p className="text-sm font-medium mb-2">Penalties (estimation statistique)</p>
                        {prediction.penaltyYesProb !== undefined ? (
                          <div className="space-y-2">
                            <ProbBar label="Au moins un penalty" value={prediction.penaltyYesProb} color="bg-amber-500" />
                            <ProbBar label="Aucun penalty" value={prediction.penaltyNoProb} color="bg-slate-500" />
                            <p className="text-xs text-muted-foreground">Estimation fondée sur les penalties par match recensés pour les deux équipes ; ce n'est pas une cote de bookmaker.</p>
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">Données de penalties insuffisantes pour calculer une probabilité fiable.</p>
                        )}
                      </div>

                      <div className="pt-2 border-t">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium">Score de confiance</span>
                          <span className={`text-sm font-bold ${prediction.confidenceScore >= 75 ? "text-green-600" : prediction.confidenceScore >= 60 ? "text-yellow-600" : "text-red-600"}`}>
                            {prediction.confidenceScore}/100
                          </span>
                        </div>
                        <Progress value={prediction.confidenceScore} max={100} color={getConfidenceColor(prediction.confidenceScore)} />
                      </div>

                      {prediction.valueBets && prediction.valueBets.length > 0 && (
                        <div className="pt-2 border-t">
                          <p className="text-sm font-medium mb-2 flex items-center gap-1">
                            <Zap className="w-4 h-4 text-yellow-500" />
                            Value bets détectées
                          </p>
                          <div className="space-y-2">
                            {prediction.valueBets.map((vb: any, i: number) => (
                              <div key={i} className={`flex items-center justify-between p-2 rounded-lg border ${getEdgeColor(vb.edge)}`}>
                                <div>
                                  <p className="text-sm font-medium">{vb.selection}</p>
                                  <p className="text-xs opacity-70">{vb.market}</p>
                                </div>
                                <div className="text-right">
                                  <p className="text-sm font-bold">@{vb.odds}</p>
                                  <p className="text-xs">+{vb.edge}% edge</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="pt-2 border-t">
                        <p className="text-sm font-medium mb-2 flex items-center gap-1">
                          <Trophy className="w-4 h-4" />
                          Scores les plus probables
                        </p>
                        <div className="grid grid-cols-5 gap-2">
                          {getTopScores(prediction, 5).map((s, i) => (
                            <div key={i} className="text-center p-2 bg-muted rounded-lg">
                              <p className="text-lg font-bold">{s.score}</p>
                              <p className="text-xs text-muted-foreground">{s.prob}%</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => setActiveTab("scorers")}
                  >
                    <Users className="w-4 h-4 mr-2" />
                    Passer aux prédictions buteurs
                  </Button>
                </div>
              ) : (
                <Card className="border-dashed border-2">
                  <CardContent className="py-12 text-center text-muted-foreground">
                    <Calculator className="w-12 h-12 mx-auto mb-4 opacity-30" />
                    <p>Remplis le formulaire et clique sur "Générer la prédiction"</p>
                    <p className="text-sm mt-2">Les résultats apparaîtront ici</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}

        {activeTab === "scorers" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-6">
              {/* Joueurs importés automatiquement */}
              {(homePlayers.length > 0 || awayPlayers.length > 0) && (
                <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-800 flex items-center gap-2">
                  <Zap className="w-4 h-4" />
                  {homePlayers.length + awayPlayers.length} joueurs importés automatiquement. Vérifie les infos et ajuste si besoin.
                </div>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="w-4 h-4 text-purple-600" />
                    Joueurs {homeTeam || "Domicile"}
                    {homePlayers.length > 0 && <Badge variant="secondary" className="text-xs">{homePlayers.length}</Badge>}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {homePlayers.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      Aucun joueur. Utilise l'import automatique ou ajoute manuellement.
                    </p>
                  )}
                  {homePlayers.map((p, i) => (
                    <div key={i} className="p-3 bg-muted/50 rounded-lg space-y-2">
                      <div className="flex gap-2">
                        <Input placeholder="Nom du joueur" className="flex-1" value={p.name} onChange={(e) => updatePlayer(true, i, "name", e.target.value)} />
                        <Button variant="destructive" size="sm" onClick={() => removePlayer(true, i)}>×</Button>
                      </div>
                      <Input type="number" step="0.01" min="1.01" placeholder="Cote Winamax buteur (facultatif)" value={p.anytimeOdds ?? ""} onChange={(e) => updatePlayer(true, i, "anytimeOdds", e.target.value ? Number(e.target.value) : undefined)} />
                      <div className="grid grid-cols-2 gap-2">
                        <Input type="number" step="0.01" min="1.01" placeholder="Cote 1er buteur" value={p.firstScorerOdds ?? ""} onChange={(e) => updatePlayer(true, i, "firstScorerOdds", e.target.value ? Number(e.target.value) : undefined)} />
                        <Input type="number" step="0.01" min="1.01" placeholder="Cote 2+ buts" value={p.braceOdds ?? ""} onChange={(e) => updatePlayer(true, i, "braceOdds", e.target.value ? Number(e.target.value) : undefined)} />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <Input type="number" step="0.01" placeholder="xG/match" value={p.xG || ""} onChange={(e) => updatePlayer(true, i, "xG", parseFloat(e.target.value) || 0)} />
                        <Input type="number" placeholder="Tirs/match" value={p.shots || ""} onChange={(e) => updatePlayer(true, i, "shots", parseFloat(e.target.value) || 0)} />
                        <Input type="number" placeholder="Min/match" value={p.minutesPlayed || ""} onChange={(e) => updatePlayer(true, i, "minutesPlayed", parseFloat(e.target.value) || 0)} />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <Input type="number" placeholder="Buts" value={p.goalsScored} onChange={(e) => updatePlayer(true, i, "goalsScored", parseFloat(e.target.value) || 0)} />
                        <Input type="number" step="0.1" placeholder="Tirs cadrés/m" value={p.shotsOnTarget} onChange={(e) => updatePlayer(true, i, "shotsOnTarget", parseFloat(e.target.value) || 0)} />
                        <Input type="number" placeholder="Apparitions" value={p.gamesPlayed || ""} onChange={(e) => updatePlayer(true, i, "gamesPlayed", parseFloat(e.target.value) || 0)} />
                      </div>
                      <div className="flex gap-4 text-sm">
                        <label className="flex items-center gap-1"><input type="checkbox" checked={p.isStarter} onChange={(e) => updatePlayer(true, i, "isStarter", e.target.checked)} /> Titulaire probable</label>
                        <label className="flex items-center gap-1"><input type="checkbox" checked={p.isPenaltyTaker} onChange={(e) => updatePlayer(true, i, "isPenaltyTaker", e.target.checked)} /> Penalty</label>
                        <label className="flex items-center gap-1"><input type="checkbox" checked={p.isInjured} onChange={(e) => updatePlayer(true, i, "isInjured", e.target.checked)} /> Blessé</label>
                      </div>
                    </div>
                  ))}
                  <Button variant="outline" size="sm" onClick={() => addPlayer(true)} className="w-full">
                    <Users className="w-3 h-3 mr-1" /> Ajouter un joueur
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="w-4 h-4 text-red-500" />
                    Joueurs {awayTeam || "Extérieur"}
                    {awayPlayers.length > 0 && <Badge variant="secondary" className="text-xs">{awayPlayers.length}</Badge>}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {awayPlayers.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      Aucun joueur. Utilise l'import automatique ou ajoute manuellement.
                    </p>
                  )}
                  {awayPlayers.map((p, i) => (
                    <div key={i} className="p-3 bg-muted/50 rounded-lg space-y-2">
                      <div className="flex gap-2">
                        <Input placeholder="Nom du joueur" className="flex-1" value={p.name} onChange={(e) => updatePlayer(false, i, "name", e.target.value)} />
                        <Button variant="destructive" size="sm" onClick={() => removePlayer(false, i)}>×</Button>
                      </div>
                      <Input type="number" step="0.01" min="1.01" placeholder="Cote Winamax buteur (facultatif)" value={p.anytimeOdds ?? ""} onChange={(e) => updatePlayer(false, i, "anytimeOdds", e.target.value ? Number(e.target.value) : undefined)} />
                      <div className="grid grid-cols-2 gap-2">
                        <Input type="number" step="0.01" min="1.01" placeholder="Cote 1er buteur" value={p.firstScorerOdds ?? ""} onChange={(e) => updatePlayer(false, i, "firstScorerOdds", e.target.value ? Number(e.target.value) : undefined)} />
                        <Input type="number" step="0.01" min="1.01" placeholder="Cote 2+ buts" value={p.braceOdds ?? ""} onChange={(e) => updatePlayer(false, i, "braceOdds", e.target.value ? Number(e.target.value) : undefined)} />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <Input type="number" step="0.01" placeholder="xG/match" value={p.xG || ""} onChange={(e) => updatePlayer(false, i, "xG", parseFloat(e.target.value) || 0)} />
                        <Input type="number" placeholder="Tirs/match" value={p.shots || ""} onChange={(e) => updatePlayer(false, i, "shots", parseFloat(e.target.value) || 0)} />
                        <Input type="number" placeholder="Min/match" value={p.minutesPlayed || ""} onChange={(e) => updatePlayer(false, i, "minutesPlayed", parseFloat(e.target.value) || 0)} />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <Input type="number" placeholder="Buts" value={p.goalsScored} onChange={(e) => updatePlayer(false, i, "goalsScored", parseFloat(e.target.value) || 0)} />
                        <Input type="number" step="0.1" placeholder="Tirs cadrés/m" value={p.shotsOnTarget} onChange={(e) => updatePlayer(false, i, "shotsOnTarget", parseFloat(e.target.value) || 0)} />
                        <Input type="number" placeholder="Apparitions" value={p.gamesPlayed || ""} onChange={(e) => updatePlayer(false, i, "gamesPlayed", parseFloat(e.target.value) || 0)} />
                      </div>
                      <div className="flex gap-4 text-sm">
                        <label className="flex items-center gap-1"><input type="checkbox" checked={p.isStarter} onChange={(e) => updatePlayer(false, i, "isStarter", e.target.checked)} /> Titulaire probable</label>
                        <label className="flex items-center gap-1"><input type="checkbox" checked={p.isPenaltyTaker} onChange={(e) => updatePlayer(false, i, "isPenaltyTaker", e.target.checked)} /> Penalty</label>
                        <label className="flex items-center gap-1"><input type="checkbox" checked={p.isInjured} onChange={(e) => updatePlayer(false, i, "isInjured", e.target.checked)} /> Blessé</label>
                      </div>
                    </div>
                  ))}
                  <Button variant="outline" size="sm" onClick={() => addPlayer(false)} className="w-full">
                    <Users className="w-3 h-3 mr-1" /> Ajouter un joueur
                  </Button>
                </CardContent>
              </Card>

              <Button
                onClick={predictScorers}
                size="lg"
                className="w-full bg-purple-600 hover:bg-purple-700"
                disabled={!prediction || (homePlayers.length === 0 && awayPlayers.length === 0)}
              >
                <Target className="w-4 h-4 mr-2" />
                {!prediction ? "Fais d'abord la prédiction du match" :
                 homePlayers.length === 0 && awayPlayers.length === 0 ? "Ajoute au moins un joueur" :
                 "Calculer les probabilités buteurs"}
              </Button>
            </div>

            <div>
              {showScorerResults && scorerPredictions.length > 0 ? (
                <div className="space-y-4 sticky top-24">
                  <Card className="border-l-4 border-l-purple-500">
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Target className="w-5 h-5 text-purple-600" />
                        Probabilités buteurs
                      </CardTitle>
                      <CardDescription>
                        Basé sur le xG individuel, les minutes jouées et la qualité de la défense adverse
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {scorerValueBets.length > 0 && (
                        <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                          <p className="font-semibold text-sm text-green-800 mb-2">Value bets buteurs détectées</p>
                          {scorerValueBets.map((bet) => (
                            <div key={bet.player} className="flex items-center justify-between text-sm text-green-900">
                              <span>{bet.player} · {bet.market} — {bet.prob}%</span>
                              <span>@{bet.odds} · +{bet.edge}%</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {scorerPredictions.map((sp, i) => (
                        <div key={i} className={`p-3 rounded-lg border ${sp.probAnytime >= 40 ? "bg-purple-50 border-purple-200" : sp.probAnytime >= 25 ? "bg-blue-50 border-blue-200" : "bg-muted/30 border-muted"}`}>
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <span className={`w-2 h-2 rounded-full ${sp.team === "domicile" ? "bg-blue-500" : "bg-red-500"}`} />
                              <span className="font-semibold">{sp.playerName}</span>
                              {sp.team === "domicile" ? (
                                <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-700">{homeTeam || "Dom"}</Badge>
                              ) : (
                                <Badge variant="secondary" className="text-xs bg-red-100 text-red-700">{awayTeam || "Ext"}</Badge>
                              )}
                            </div>
                            <Badge variant={sp.confidence >= 70 ? "success" : "secondary"} className="text-xs">
                              Confiance {sp.confidence}%
                            </Badge>
                          </div>
                          <div className="grid grid-cols-4 gap-2 text-center">
                            <div className="bg-white rounded p-2">
                              <p className="text-lg font-bold text-purple-600">{sp.probAnytime}%</p>
                              <p className="text-xs text-muted-foreground">Anytime</p>
                            </div>
                            <div className="bg-white rounded p-2">
                              <p className="text-lg font-bold text-blue-600">{sp.probFirst}%</p>
                              <p className="text-xs text-muted-foreground">1er but</p>
                            </div>
                            <div className="bg-white rounded p-2">
                              <p className="text-lg font-bold text-orange-600">{sp.probBrace}%</p>
                              <p className="text-xs text-muted-foreground">Brace</p>
                            </div>
                            <div className="bg-white rounded p-2">
                              <p className="text-lg font-bold text-green-600">{sp.xG}</p>
                              <p className="text-xs text-muted-foreground">xG ajusté</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <Card className="border-dashed border-2">
                  <CardContent className="py-12 text-center text-muted-foreground">
                    <Users className="w-12 h-12 mx-auto mb-4 opacity-30" />
                    <p>Importe automatiquement les joueurs ou ajoute-les manuellement</p>
                    <p className="text-sm mt-2">Les probabilités buteurs apparaîtront ici</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function ProbBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs w-24 truncate">{label}</span>
      <div className="flex-1">
        <Progress value={value} max={100} color={color} className="h-2" />
      </div>
      <span className="text-xs font-bold w-10 text-right">{value}%</span>
    </div>
  );
}
