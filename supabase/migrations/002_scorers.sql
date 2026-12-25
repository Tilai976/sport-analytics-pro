-- Module buteurs — migration consolidée et idempotente.
-- Pré-requis : les tables public.teams et public.predictions doivent déjà exister.
-- À vérifier dans le projet Supabase avant toute exécution en production.

CREATE TABLE IF NOT EXISTS public.players (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE,
  position TEXT NOT NULL DEFAULT 'FW',
  xg NUMERIC(6,3) DEFAULT 0,
  shots NUMERIC(7,2) DEFAULT 0,
  shots_on_target NUMERIC(7,2) DEFAULT 0,
  minutes_played NUMERIC(7,1) DEFAULT 0,
  goals_scored INTEGER DEFAULT 0,
  is_penalty_taker BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.scorer_predictions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  prediction_id UUID REFERENCES public.predictions(id) ON DELETE CASCADE,
  player_name TEXT NOT NULL,
  team TEXT NOT NULL,
  prob_anytime NUMERIC(5,2) NOT NULL DEFAULT 0,
  prob_first NUMERIC(5,2) NOT NULL DEFAULT 0,
  prob_brace NUMERIC(5,2) NOT NULL DEFAULT 0,
  xg NUMERIC(6,3) NOT NULL DEFAULT 0,
  confidence NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_players_team ON public.players(team_id);
CREATE INDEX IF NOT EXISTS idx_scorer_pred_prediction ON public.scorer_predictions(prediction_id);

ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scorer_predictions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Players are viewable by everyone" ON public.players;
DROP POLICY IF EXISTS "Players are insertable by authenticated users" ON public.players;
DROP POLICY IF EXISTS "Players can be inserted by authenticated users" ON public.players;
CREATE POLICY "Players are viewable by authenticated users" ON public.players
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Players are insertable by authenticated users" ON public.players
  FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Scorer predictions are viewable by owner" ON public.scorer_predictions;
DROP POLICY IF EXISTS "Scorer predictions are insertable by owner" ON public.scorer_predictions;
DROP POLICY IF EXISTS "Scorer predictions viewable by prediction owner" ON public.scorer_predictions;
DROP POLICY IF EXISTS "Scorer predictions insertable by prediction owner" ON public.scorer_predictions;
CREATE POLICY "Scorer predictions viewable by prediction owner" ON public.scorer_predictions
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.predictions p
      WHERE p.id = scorer_predictions.prediction_id
      AND p.user_id = auth.uid()
    )
  );
CREATE POLICY "Scorer predictions insertable by prediction owner" ON public.scorer_predictions
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.predictions p
      WHERE p.id = scorer_predictions.prediction_id
      AND p.user_id = auth.uid()
    )
  );
