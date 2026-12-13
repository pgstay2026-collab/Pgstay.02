import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

function requireEnv(name: "VITE_SUPABASE_URL" | "VITE_SUPABASE_PUBLISHABLE_KEY"): string {
  const value = import.meta.env[name];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(
      `Missing Supabase configuration: ${name} is not set. Check .env.local and restart the Vite server.`
    );
  }
  return value.trim();
}

export function createSupabaseClient(
  url: string,
  publishableKey: string
): SupabaseClient<Database> {
  if (!url.trim()) {
    throw new Error("Missing Supabase configuration: project URL is empty.");
  }
  if (!publishableKey.trim()) {
    throw new Error("Missing Supabase configuration: publishable key is empty.");
  }

  return createClient<Database>(url.trim(), publishableKey.trim(), {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "pgstay.auth.token",
      storage: typeof window !== "undefined" ? window.localStorage : undefined,
    },
  });
}

const supabaseUrl = requireEnv("VITE_SUPABASE_URL");
const supabasePublishableKey = requireEnv("VITE_SUPABASE_PUBLISHABLE_KEY");

/**
 * Single shared Supabase client for the PGStay frontend.
 * Uses only the public project URL and publishable key from .env.local.
 */
export const supabase = createSupabaseClient(supabaseUrl, supabasePublishableKey);
