import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ArrowLeft, Calendar, Trophy, TrendingUp, Target, Brain } from "lucide-react";
import { Link } from "react-router-dom";

interface PredictionRow {
  id: string;
  notes: string | null;
  home_win_prob: number;
  draw_prob: number;
  away_win_prob: number;
  over2_5_prob: number;
  under2_5_prob: number;
  btts_yes_prob: number;
  expected_home_goals: number;
  expected_away_goals: number;
  confidence_score: number;
  model_used: string;
  best_bet: string;
  created_at: string;
}

export default function History() {
  const { user } = useAuth();
  const [predictions, setPredictions] = useState<PredictionRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetchPredictions = async () => {
      const { data, error } = await supabase
        .from("predictions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (!error && data) setPredictions(data);
      setLoading(false);
    };
    fetchPredictions();
  }, [user]);

  const getTopPrediction = (p: PredictionRow): { label: string; value: number } => {
    const probs = [
      { label: "1", value: p.home_win_prob },
      { label: "X", value: p.draw_prob },
      { label: "2", value: p.away_win_prob },
    ];
    return probs.sort((a, b) => b.value - a.value)[0];
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center gap-3">
          <Link to="/dashboard" className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="font-bold">Historique des prédictions</h1>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
          </div>
        ) : predictions.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Target className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Aucune prédiction encore</h3>
              <p className="text-sm text-muted-foreground mb-4">Commence par analyser ton premier match.</p>
              <Link to="/predict">
                <Button>Nouvelle prédiction</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{predictions.length} prédiction(s)</p>
              <Badge variant="outline">
                <Brain className="w-3 h-3 mr-1" />
                Modèle: Poisson-xG-Elo v2
              </Badge>
            </div>

            {predictions.map((p) => {
              const top = getTopPrediction(p);
              return (
                <Card key={p.id} className="hover:border-primary/50 transition-colors">
                  <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Calendar className="w-4 h-4 text-muted-foreground" />
                          <span className="text-sm text-muted-foreground">
                            {new Date(p.created_at).toLocaleDateString("fr-FR", {
                              day: "numeric", month: "short", year: "numeric",
                              hour: "2-digit", minute: "2-digit",
                            })}
                          </span>
                          <Badge variant="outline" className="text-xs">
                            Confiance: {p.confidence_score}%
                          </Badge>
                        </div>
                        <h3 className="font-semibold text-lg">{p.notes || "Match analysé"}</h3>
                        <div className="flex flex-wrap gap-4 mt-2 text-sm">
                          <span className="flex items-center gap-1">
                            <Trophy className="w-3 h-3 text-blue-500" />
                            1: {p.home_win_prob}% / X: {p.draw_prob}% / 2: {p.away_win_prob}%
                          </span>
                          <span className="flex items-center gap-1">
                            <TrendingUp className="w-3 h-3 text-green-500" />
                            O2.5: {p.over2_5_prob}% / U2.5: {p.under2_5_prob}%
                          </span>
                          <span className="flex items-center gap-1">
                            <Target className="w-3 h-3 text-purple-500" />
                            BTTS: {p.btts_yes_prob}%
                          </span>
                        </div>
                        <div className="mt-2 text-sm text-muted-foreground">
                          Buts attendus: {p.expected_home_goals} - {p.expected_away_goals}
                        </div>
                        {p.best_bet && (
                          <div className="mt-2">
                            <Badge variant="success" className="text-xs">
                              Best bet: {p.best_bet}
                            </Badge>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-center px-4 py-2 bg-primary/5 rounded-lg">
                          <div className="text-xs text-muted-foreground">Favori</div>
                          <div className="text-xl font-bold text-primary">{top.label}</div>
                          <div className="text-xs">{top.value}%</div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
