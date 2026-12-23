-- Migration v2 : Ajout des tables pour le module buteurs
-- À exécuter dans l'éditeur SQL de Supabase

-- Table des joueurs
CREATE TABLE IF NOT EXISTS players (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  team_id UUID REFERENCES teams(id) ON DELETE CASCADE,
  position TEXT NOT NULL DEFAULT 'FW',
  xg NUMERIC DEFAULT 0,
  shots NUMERIC DEFAULT 0,
  shots_on_target NUMERIC DEFAULT 0,
  minutes_played NUMERIC DEFAULT 0,
  goals_scored INTEGER DEFAULT 0,
  is_penalty_taker BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table des prédictions buteurs
CREATE TABLE IF NOT EXISTS scorer_predictions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  prediction_id UUID REFERENCES predictions(id) ON DELETE CASCADE,
  player_name TEXT NOT NULL,
  team TEXT NOT NULL,
  prob_anytime NUMERIC NOT NULL,
  prob_first NUMERIC NOT NULL,
  prob_brace NUMERIC NOT NULL,
  xg NUMERIC NOT NULL,
  confidence NUMERIC NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Politiques RLS pour players
ALTER TABLE players ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Players are viewable by everyone" ON players
  FOR SELECT USING (true);

CREATE POLICY "Players are insertable by authenticated users" ON players
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Politiques RLS pour scorer_predictions
ALTER TABLE scorer_predictions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Scorer predictions are viewable by owner" ON scorer_predictions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM predictions p
      WHERE p.id = scorer_predictions.prediction_id
      AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Scorer predictions are insertable by owner" ON scorer_predictions
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM predictions p
      WHERE p.id = scorer_predictions.prediction_id
      AND p.user_id = auth.uid()
    )
  );

-- Index pour les performances
CREATE INDEX IF NOT EXISTS idx_players_team ON players(team_id);
CREATE INDEX IF NOT EXISTS idx_scorer_pred_prediction ON scorer_predictions(prediction_id);
