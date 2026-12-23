import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Badge } from "../components/ui/Badge";
import { ArrowLeft, Plus, Users, Star, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";

interface TeamData {
  id: string;
  name: string;
  league: string;
  elo: number;
  xgFor: number;
  xgAgainst: number;
  players: { name: string; xg: number; goals: number; isPenaltyTaker: boolean }[];
}

export default function Teams() {
  const [teams, setTeams] = useState<TeamData[]>([
    {
      id: "1", name: "PSG", league: "Ligue 1", elo: 1850, xgFor: 2.1, xgAgainst: 0.9,
      players: [
        { name: "Kylian Mbappé", xg: 0.85, goals: 8, isPenaltyTaker: false },
        { name: "Ousmane Dembélé", xg: 0.42, goals: 4, isPenaltyTaker: false },
      ],
    },
    {
      id: "2", name: "Marseille", league: "Ligue 1", elo: 1720, xgFor: 1.6, xgAgainst: 1.3,
      players: [
        { name: "Pierre-Emerick Aubameyang", xg: 0.55, goals: 6, isPenaltyTaker: true },
      ],
    },
  ]);

  const [showAdd, setShowAdd] = useState(false);
  const [newTeam, setNewTeam] = useState({ name: "", league: "", elo: "1500", xgFor: "1.5", xgAgainst: "1.2" });

  const handleAddTeam = () => {
    const team: TeamData = {
      id: Date.now().toString(),
      name: newTeam.name,
      league: newTeam.league,
      elo: parseInt(newTeam.elo) || 1500,
      xgFor: parseFloat(newTeam.xgFor) || 1.5,
      xgAgainst: parseFloat(newTeam.xgAgainst) || 1.2,
      players: [],
    };
    setTeams([...teams, team]);
    setNewTeam({ name: "", league: "", elo: "1500", xgFor: "1.5", xgAgainst: "1.2" });
    setShowAdd(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center gap-3">
          <Link to="/dashboard" className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="font-bold">Gestion des équipes</h1>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-lg font-semibold">Mes équipes</h2>
            <p className="text-sm text-muted-foreground">Gère les équipes et leurs joueurs pour les analyses.</p>
          </div>
          <Button onClick={() => setShowAdd(!showAdd)} size="sm">
            <Plus className="w-4 h-4 mr-1" />
            {showAdd ? "Annuler" : "Ajouter"}
          </Button>
        </div>

        {showAdd && (
          <Card>
            <CardHeader><CardTitle className="text-base">Nouvelle équipe</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Nom</label>
                  <Input value={newTeam.name} onChange={(e) => setNewTeam({ ...newTeam, name: e.target.value })} placeholder="Ex: Real Madrid" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Championnat</label>
                  <Input value={newTeam.league} onChange={(e) => setNewTeam({ ...newTeam, league: e.target.value })} placeholder="Ex: La Liga" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Elo</label>
                  <Input type="number" value={newTeam.elo} onChange={(e) => setNewTeam({ ...newTeam, elo: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">xG marqués/match (saison)</label>
                  <Input type="number" step="0.1" value={newTeam.xgFor} onChange={(e) => setNewTeam({ ...newTeam, xgFor: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">xG encaissés/match (saison)</label>
                  <Input type="number" step="0.1" value={newTeam.xgAgainst} onChange={(e) => setNewTeam({ ...newTeam, xgAgainst: e.target.value })} />
                </div>
              </div>
              <Button onClick={handleAddTeam} disabled={!newTeam.name}>
                <Plus className="w-4 h-4 mr-1" />
                Ajouter l'équipe
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teams.map((team) => (
            <Card key={team.id} className="hover:border-primary/50 transition-colors">
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-bold text-lg">{team.name}</h3>
                    <Badge variant="outline" className="text-xs mt-1">{team.league}</Badge>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-1 text-sm">
                      <Star className="w-3 h-3 text-yellow-500" />
                      <span className="font-semibold">{team.elo}</span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 mb-3 text-sm">
                  <div className="bg-green-50 rounded-lg p-2">
                    <div className="text-xs text-muted-foreground">xG marqués</div>
                    <div className="font-semibold text-green-700">{team.xgFor}/match</div>
                  </div>
                  <div className="bg-red-50 rounded-lg p-2">
                    <div className="text-xs text-muted-foreground">xG encaissés</div>
                    <div className="font-semibold text-red-700">{team.xgAgainst}/match</div>
                  </div>
                </div>
                {team.players.length > 0 && (
                  <div className="border-t pt-3">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
                      <Users className="w-3 h-3" />
                      Joueurs clés
                    </div>
                    <div className="space-y-1">
                      {team.players.map((p, i) => (
                        <div key={i} className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-1">
                            {p.name}
                            {p.isPenaltyTaker && <Badge variant="secondary" className="text-[10px] px-1">Pen</Badge>}
                          </span>
                          <span className="text-muted-foreground text-xs">{p.goals} buts · xG {p.xg}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {teams.length === 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Aucune équipe</h3>
              <p className="text-sm text-muted-foreground">Ajoute tes premières équipes pour commencer.</p>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
