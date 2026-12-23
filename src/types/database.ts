export interface Database {
  public: {
    Tables: {
      teams: {
        Row: {
          id: string;
          name: string;
          league: string;
          country: string;
          elo_rating: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          league: string;
          country: string;
          elo_rating?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          league?: string;
          country?: string;
          elo_rating?: number;
          created_at?: string;
        };
      };
      players: {
        Row: {
          id: string;
          name: string;
          team_id: string;
          position: string;
          xg: number;
          shots: number;
          shots_on_target: number;
          minutes_played: number;
          goals_scored: number;
          is_penalty_taker: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          team_id: string;
          position: string;
          xg?: number;
          shots?: number;
          shots_on_target?: number;
          minutes_played?: number;
          goals_scored?: number;
          is_penalty_taker?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          team_id?: string;
          position?: string;
          xg?: number;
          shots?: number;
          shots_on_target?: number;
          minutes_played?: number;
          goals_scored?: number;
          is_penalty_taker?: boolean;
          created_at?: string;
        };
      };
      matches: {
        Row: {
          id: string;
          home_team_id: string;
          away_team_id: string;
          home_goals: number | null;
          away_goals: number | null;
          match_date: string;
          league: string;
          season: string;
          status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          home_team_id: string;
          away_team_id: string;
          home_goals?: number | null;
          away_goals?: number | null;
          match_date: string;
          league: string;
          season: string;
          status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          home_team_id?: string;
          away_team_id?: string;
          home_goals?: number | null;
          away_goals?: number | null;
          match_date?: string;
          league?: string;
          season?: string;
          status?: string;
          created_at?: string;
        };
      };
      predictions: {
        Row: {
          id: string;
          match_id: string;
          user_id: string;
          home_win_prob: number;
          draw_prob: number;
          away_win_prob: number;
          over1_5_prob: number;
          over2_5_prob: number;
          over3_5_prob: number;
          under2_5_prob: number;
          btts_yes_prob: number;
          btts_no_prob: number;
          expected_home_goals: number;
          expected_away_goals: number;
          confidence_score: number;
          model_used: string;
          best_bet: string;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          match_id: string;
          user_id: string;
          home_win_prob: number;
          draw_prob: number;
          away_win_prob: number;
          over1_5_prob?: number;
          over2_5_prob?: number;
          over3_5_prob?: number;
          under2_5_prob?: number;
          btts_yes_prob?: number;
          btts_no_prob?: number;
          expected_home_goals?: number;
          expected_away_goals?: number;
          confidence_score: number;
          model_used: string;
          best_bet?: string;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          match_id?: string;
          user_id?: string;
          home_win_prob?: number;
          draw_prob?: number;
          away_win_prob?: number;
          over1_5_prob?: number;
          over2_5_prob?: number;
          over3_5_prob?: number;
          under2_5_prob?: number;
          btts_yes_prob?: number;
          btts_no_prob?: number;
          expected_home_goals?: number;
          expected_away_goals?: number;
          confidence_score?: number;
          model_used?: string;
          best_bet?: string;
          notes?: string | null;
          created_at?: string;
        };
      };
      scorer_predictions: {
        Row: {
          id: string;
          prediction_id: string;
          player_name: string;
          team: string;
          prob_anytime: number;
          prob_first: number;
          prob_brace: number;
          xg: number;
          confidence: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          prediction_id: string;
          player_name: string;
          team: string;
          prob_anytime: number;
          prob_first: number;
          prob_brace: number;
          xg: number;
          confidence: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          prediction_id?: string;
          player_name?: string;
          team?: string;
          prob_anytime?: number;
          prob_first?: number;
          prob_brace?: number;
          xg?: number;
          confidence?: number;
          created_at?: string;
        };
      };
      prediction_results: {
        Row: {
          id: string;
          prediction_id: string;
          match_id: string;
          outcome_correct: boolean;
          btts_correct: boolean | null;
          over_under_correct: boolean | null;
          points_earned: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          prediction_id: string;
          match_id: string;
          outcome_correct: boolean;
          btts_correct?: boolean | null;
          over_under_correct?: boolean | null;
          points_earned?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          prediction_id?: string;
          match_id?: string;
          outcome_correct?: boolean;
          btts_correct?: boolean | null;
          over_under_correct?: boolean | null;
          points_earned?: number;
          created_at?: string;
        };
      };
    };
  };
}
