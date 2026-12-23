-- Migration V2: Tables pour le module buteurs
-- À exécuter dans l'éditeur SQL de Supabase

-- Table des joueurs
CREATE TABLE IF NOT EXISTS public.players (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE,
  position TEXT NOT NULL DEFAULT 'FW',
  xg NUMERIC(4,2) DEFAULT 0,
  shots NUMERIC(4,2) DEFAULT 0,
  shots_on_target NUMERIC(4,2) DEFAULT 0,
  minutes_played NUMERIC(5,1) DEFAULT 0,
  goals_scored INTEGER DEFAULT 0,
  is_penalty_taker BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table des prédictions buteurs
CREATE TABLE IF NOT EXISTS public.scorer_predictions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  prediction_id UUID REFERENCES public.predictions(id) ON DELETE CASCADE,
  player_name TEXT NOT NULL,
  team TEXT NOT NULL,
  prob_anytime NUMERIC(5,2) DEFAULT 0,
  prob_first NUMERIC(5,2) DEFAULT 0,
  prob_brace NUMERIC(5,2) DEFAULT 0,
  xg NUMERIC(4,2) DEFAULT 0,
  confidence NUMERIC(5,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Politiques RLS pour players
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Players are viewable by everyone" ON public.players
  FOR SELECT USING (true);

CREATE POLICY "Players can be inserted by authenticated users" ON public.players
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Politiques RLS pour scorer_predictions
ALTER TABLE public.scorer_predictions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Scorer predictions viewable by prediction owner" ON public.scorer_predictions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.predictions p
      WHERE p.id = scorer_predictions.prediction_id
      AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Scorer predictions insertable by prediction owner" ON public.scorer_predictions
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.predictions p
      WHERE p.id = scorer_predictions.prediction_id
      AND p.user_id = auth.uid()
    )
  );
