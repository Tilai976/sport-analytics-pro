/**
 * Vercel serverless proxy for API-Football.
 * The API key remains server-only and every request requires a valid Supabase session.
 */
import { createClient } from "@supabase/supabase-js";

type RequestLike = {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
};
type ResponseLike = {
  status: (code: number) => ResponseLike;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
};

const ALLOWED_ENDPOINTS = new Set([
  "leagues",
  "teams",
  "teams/statistics",
  "fixtures",
  "fixtures/statistics",
  "fixtures/events",
  "players",
  "injuries",
]);

export default async function handler(req: RequestLike, res: ResponseLike) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Méthode non autorisée." });
  }

  const runtime = (globalThis as unknown as {
    process?: { env?: Record<string, string | undefined> };
  }).process;
  const env = runtime?.env || {};
  const apiKey = env.VITE_API_FOOTBALL_KEY;
  if (!apiKey) {
    return res.status(503).json({
error: "Clé API-Football serveur absente. Ajoute VITE_API_FOOTBALL_KEY dans Vercel Environment Variables."    });
  }

  const supabaseUrl = env.VITE_SUPABASE_URL || env.SUPABASE_URL;
  const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(503).json({ error: "Configuration Supabase serveur incomplète." });
  }

  const rawAuthorization = req.headers?.authorization || req.headers?.Authorization;
  const authorization = Array.isArray(rawAuthorization) ? rawAuthorization[0] : rawAuthorization;
  const accessToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!accessToken) return res.status(401).json({ error: "Connexion requise pour accéder aux données football." });

  const authClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await authClient.auth.getUser(accessToken);
  if (authError || !userData.user) {
    return res.status(401).json({ error: "Session invalide ou expirée. Reconnecte-toi." });
  }

  const query = req.query || {};
  const endpointValue = query.endpoint;
  const endpoint = Array.isArray(endpointValue) ? endpointValue[0] : endpointValue;
  if (!endpoint || !ALLOWED_ENDPOINTS.has(endpoint)) {
    return res.status(400).json({ error: "Endpoint API-Football non autorisé." });
  }

  const url = new URL(`https://v3.football.api-sports.io/${endpoint}`);
  Object.entries(query).forEach(([name, value]) => {
    if (name === "endpoint" || value === undefined) return;
    if (Array.isArray(value)) value.forEach((entry) => url.searchParams.append(name, entry));
    else url.searchParams.set(name, value);
  });

  try {
    const upstream = await fetch(url.toString(), {
      method: "GET",
      headers: { "x-apisports-key": apiKey },
    });
    const body = await upstream.json();
    res.setHeader("Cache-Control", "private, no-store");
    return res.status(upstream.status).json(body);
  } catch {
    return res.status(502).json({ error: "Impossible de joindre API-Football depuis le serveur." });
  }
}
