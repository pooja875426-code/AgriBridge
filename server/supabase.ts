import { createClient, SupabaseClient } from "@supabase/supabase-js";

export function getSupabaseConfigStatus() {
  const url = process.env.SUPABASE_URL?.trim() || "";
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim() || "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || "";

  const missingSupabaseVars: string[] = [];
  if (!url) missingSupabaseVars.push("SUPABASE_URL");
  if (!anonKey) missingSupabaseVars.push("SUPABASE_ANON_KEY");
  if (!serviceRoleKey) missingSupabaseVars.push("SUPABASE_SERVICE_ROLE_KEY");

  return {
    supabaseConfigured: Boolean(url && anonKey && serviceRoleKey),
    geminiConfigured: Boolean(geminiKey),
    missingSupabaseVars,
  };
}

let cachedAdminClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Supabase is not configured. Add SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in environment secrets."
    );
  }

  if (!cachedAdminClient) {
    cachedAdminClient = createClient(url, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  return cachedAdminClient;
}

export function getSupabaseAuthClient(): SupabaseClient {
  const url = process.env.SUPABASE_URL?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    throw new Error(
      "Supabase public auth configuration is missing (SUPABASE_URL / SUPABASE_ANON_KEY)."
    );
  }

  return createClient(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
