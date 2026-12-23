import { useAuth } from "../contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import {
  LogOut, TrendingUp, Target, Brain, BarChart3, ChevronRight, Shield, Zap, Users
} from "lucide-react";
import { Link } from "react-router-dom";

export default function Dashboard() {
  const { user, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg">
              SA
            </div>
            <div>
              <h1 className="font-bold text-lg">Sport Analytics Pro</h1>
              <p className="text-xs text-muted-foreground">v2.0 - Poisson-xG-Elo</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Badge variant="outline" className="hidden sm:inline-flex">
              <Zap className="w-3 h-3 mr-1 text-yellow-500" />
              Mode avancé
            </Badge>
            <span className="text-sm text-muted-foreground hidden sm:inline">{user?.email}</span>
            <Button variant="outline" size="sm" onClick={signOut}>
              <LogOut className="w-4 h-4 mr-2" />
              Déconnexion
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats rapides */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="border-l-4 border-l-blue-500">
            <CardHeader className="pb-2">
              <CardDescription>Prédictions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">0</div>
              <p className="text-xs text-muted-foreground mt-1">Ce mois-ci</p>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-green-500">
            <CardHeader className="pb-2">
              <CardDescription>Taux de réussite</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">--</div>
              <p className="text-xs text-muted-foreground mt-1">Sur les value bets</p>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-purple-500">
            <CardHeader className="pb-2">
              <CardDescription>Confiance moyenne</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-purple-600">--</div>
              <p className="text-xs text-muted-foreground mt-1">Score sur 100</p>
            </CardContent>
          </Card>
          <Card className="border-l-4 border-l-orange-500">
            <CardHeader className="pb-2">
              <CardDescription>Value bets</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-orange-600">0</div>
              <p className="text-xs text-muted-foreground mt-1">Détectées ce mois</p>
            </CardContent>
          </Card>
        </div>

        {/* Navigation cards */}
        <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
          <Brain className="w-5 h-5 text-primary" />
          Outils d'analyse
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Link to="/predict">
            <Card className="hover:border-primary hover:shadow-lg transition-all cursor-pointer group h-full">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mb-3 group-hover:bg-blue-200 transition-colors">
                    <Target className="w-6 h-6 text-blue-600" />
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <h3 className="font-semibold">Nouvelle prédiction</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Analyse un match avec le moteur Poisson-xG-Elo v2
                </p>
                <div className="flex gap-2 mt-3">
                  <Badge variant="secondary" className="text-xs">1X2</Badge>
                  <Badge variant="secondary" className="text-xs">Over/Under</Badge>
                  <Badge variant="secondary" className="text-xs">BTTS</Badge>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link to="/predict?tab=scorers">
            <Card className="hover:border-purple-400 hover:shadow-lg transition-all cursor-pointer group h-full">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mb-3 group-hover:bg-purple-200 transition-colors">
                    <Users className="w-6 h-6 text-purple-600" />
                  </div>
                  <Badge variant="success" className="text-xs">NOUVEAU</Badge>
                </div>
                <h3 className="font-semibold">Prédictions buteurs</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Analyse les probabilités de but par joueur avec xG individuel
                </p>
                <div className="flex gap-2 mt-3">
                  <Badge variant="secondary" className="text-xs">Anytime</Badge>
                  <Badge variant="secondary" className="text-xs">1er but</Badge>
                  <Badge variant="secondary" className="text-xs">Brace</Badge>
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link to="/history">
            <Card className="hover:border-primary hover:shadow-lg transition-all cursor-pointer group h-full">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mb-3 group-hover:bg-green-200 transition-colors">
                    <BarChart3 className="w-6 h-6 text-green-600" />
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <h3 className="font-semibold">Historique</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Consulte tes prédictions passées et leurs résultats
                </p>
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* Features */}
        <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
          <Shield className="w-5 h-5 text-primary" />
          Fonctionnalités v2
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="bg-muted/50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-500/10 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">xG intégré</p>
                  <p className="text-xs text-muted-foreground">Expected goals au lieu des buts bruts</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-muted/50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-red-500/10 rounded-lg flex items-center justify-center">
                  <Users className="w-4 h-4 text-red-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">Blessures</p>
                  <p className="text-xs text-muted-foreground">Ajustement selon les absences</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-muted/50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-purple-500/10 rounded-lg flex items-center justify-center">
                  <Target className="w-4 h-4 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">Buteurs</p>
                  <p className="text-xs text-muted-foreground">Probabilité par joueur</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-muted/50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-green-500/10 rounded-lg flex items-center justify-center">
                  <Zap className="w-4 h-4 text-green-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">Value bets</p>
                  <p className="text-xs text-muted-foreground">Détection automatique</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Disclaimer */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <p className="text-sm text-amber-800">
            <strong>Avertissement :</strong> Ce dashboard est un outil d'analyse statistique. Les paris sportifs comportent des risques financiers. Les prédictions sont basées sur des modèles mathématiques et ne garantissent aucun résultat. Joue de manière responsable.
          </p>
        </div>
      </main>
    </div>
  );
}
