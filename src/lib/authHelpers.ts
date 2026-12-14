import { setAuthPersistence, supabase } from "./supabase";

export type OAuthRoleIntent = "student" | "owner";

export interface GoogleSignInOutcome {
  ok: boolean;
  error?: string;
}

export async function signInWithGoogle(params: {
  role: OAuthRoleIntent;
  rememberMe?: boolean;
}): Promise<GoogleSignInOutcome> {
  if (typeof window === "undefined") {
    return { ok: false, error: "Google sign-in is only available in the browser." };
  }

  if (typeof params.rememberMe === "boolean") {
    setAuthPersistence(params.rememberMe);
  }

  const { data: intentData, error: intentError } = await supabase.rpc(
    "create_oauth_registration_intent",
    { p_intended_role: params.role }
  );

  const intentToken = (intentData as { intent_token?: string } | null)?.intent_token;

  if (intentError || !intentToken) {
    return {
      ok: false,
      error: "Unable to initialize Google sign-in. Please try again.",
    };
  }

  const redirectTo = `${window.location.origin}/auth/callback?intent=${encodeURIComponent(intentToken)}`;

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("provider") && msg.includes("not enabled")) {
      return {
        ok: false,
        error: "Google sign-in is not enabled yet. Please contact support or use email.",
      };
    }
    return { ok: false, error: error.message || "Unable to start Google sign-in right now." };
  }

  return { ok: true };
}

export interface SignUpOutcome {
  ok: boolean;
  error?: string;
  needsOtpVerification?: boolean;
}

export async function signUpAccount(params: {
  email: string;
  password: string;
  fullName: string;
  role: "student" | "owner";
}): Promise<SignUpOutcome> {
  const email = params.email.trim().toLowerCase();
  const fullName = params.fullName.trim();

  const { data, error } = await supabase.auth.signUp({
    email,
    password: params.password,
    options: {
      data: {
        full_name: fullName,
        role: params.role,
      },
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("already registered") || msg.includes("already exists")) {
      return { ok: false, error: "An account with this email already exists. Sign in instead." };
    }
    if (msg.includes("rate limit") || msg.includes("too many")) {
      return { ok: false, error: "Too many attempts. Please wait a moment before trying again." };
    }
    return { ok: false, error: error.message || "Unable to create account right now." };
  }

  // Supabase returns an obfuscated user with empty identities when email already exists.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { ok: false, error: "An account with this email already exists. Sign in instead." };
  }

  // Never treat an unconfirmed email as verified.
  if (!data.session || !data.user?.email_confirmed_at) {
    return { ok: true, needsOtpVerification: true };
  }

  return { ok: true, needsOtpVerification: false };
}
