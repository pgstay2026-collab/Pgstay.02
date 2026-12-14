import { createClient, type SupabaseClient, type SupportedStorage } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const REMEMBER_ME_KEY = "pgstay.auth.remember_me";

export function getAuthPersistence(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(REMEMBER_ME_KEY) !== "false";
  } catch {
    return true;
  }
}

export function setAuthPersistence(rememberMe: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REMEMBER_ME_KEY, rememberMe ? "true" : "false");
  } catch {
    /* storage unavailable */
  }
}

function isPkceVerifierKey(key: string): boolean {
  return key.includes("-code-verifier");
}

function createAdaptiveAuthStorage(): SupportedStorage | undefined {
  if (typeof window === "undefined") return undefined;

  const resolveStorages = (key: string): { primary: Storage; secondary: Storage } => {
    const persist = isPkceVerifierKey(key) || getAuthPersistence();
    return persist
      ? { primary: window.localStorage, secondary: window.sessionStorage }
      : { primary: window.sessionStorage, secondary: window.localStorage };
  };

  return {
    getItem(key: string): string | null {
      try {
        const { primary } = resolveStorages(key);
        return primary.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key: string, value: string): void {
      try {
        const { primary, secondary } = resolveStorages(key);
        primary.setItem(key, value);
        secondary.removeItem(key);
      } catch {
        /* storage unavailable */
      }
    },
    removeItem(key: string): void {
      try {
        const { primary, secondary } = resolveStorages(key);
        primary.removeItem(key);
        secondary.removeItem(key);
      } catch {
        /* storage unavailable */
      }
    },
  };
}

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
      flowType: "pkce",
      storageKey: "pgstay.auth.token",
      storage: createAdaptiveAuthStorage(),
    },
  });
}

const supabaseUrl = requireEnv("VITE_SUPABASE_URL");
const supabasePublishableKey = requireEnv("VITE_SUPABASE_PUBLISHABLE_KEY");

const globalForSupabase = globalThis as typeof globalThis & {
  __pgstaySupabase?: SupabaseClient<Database>;
};

/**
 * Single shared Supabase client for the PGStay frontend.
 * Uses only the public project URL and publishable key from .env.local.
 * Cached on globalThis so Vite HMR reuses the existing GoTrueClient instance.
 */
export const supabase: SupabaseClient<Database> =
  globalForSupabase.__pgstaySupabase ??
  (globalForSupabase.__pgstaySupabase = createSupabaseClient(
    supabaseUrl,
    supabasePublishableKey
  ));
