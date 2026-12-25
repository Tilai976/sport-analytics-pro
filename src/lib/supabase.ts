import { createClient } from "@supabase/supabase-js";
import { Database } from "../types/database";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl?.trim() && supabaseKey?.trim());

// Un client de secours permet à l'interface d'afficher un message de configuration
// plutôt que de planter au chargement quand les variables ne sont pas définies.
export const supabase = createClient<Database>(
  supabaseUrl?.trim() || "https://missing-project.supabase.co",
  supabaseKey?.trim() || "missing-supabase-anon-key"
);
