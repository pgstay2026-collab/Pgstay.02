import { useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthSplitLayout from "../components/auth/AuthSplitLayout";
import { homeRouteForRole, useAuth, type UserRole } from "../components/auth/authContext";
import { supabase } from "../lib/supabase";

type CallbackResult =
  | { ok: true; role: UserRole }
  | { ok: false; error: string };

function extractUrlAuthError(search: string, hash: string): string | null {
  const searchParams = new URLSearchParams(search);
  const hashParams = new URLSearchParams(hash.replace(/^#/, ""));
  const rawError =
    searchParams.get("error_description") ||
    hashParams.get("error_description") ||
    searchParams.get("error") ||
    hashParams.get("error");

  if (!rawError) return null;
  const lower = rawError.toLowerCase();
  if (lower.includes("access_denied")) {
    return "Google sign-in was cancelled. You can try again or sign in with email.";
  }
  return rawError;
}

export default function AuthCallback() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshProfile, authError } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const completionPromiseRef = useRef<Promise<CallbackResult> | null>(null);

  useEffect(() => {
    let active = true;

    if (!completionPromiseRef.current) {
      completionPromiseRef.current = (async (): Promise<CallbackResult> => {
        const urlError = extractUrlAuthError(location.search, location.hash);
        if (urlError) {
          return { ok: false, error: urlError };
        }

        const searchParams = new URLSearchParams(location.search);
        const code = searchParams.get("code");
        const intentToken = searchParams.get("intent");

        // supabase-js with detectSessionInUrl: true automatically exchanges PKCE codes
        // during initialization; getSession() awaits that initialization.
        let {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (!session && !sessionError && code) {
          const exchanged = await supabase.auth.exchangeCodeForSession(code);
          session = exchanged.data.session;
          sessionError = exchanged.error;
        }

        if (sessionError || !session?.user) {
          return {
            ok: false,
            error:
              sessionError?.message ||
              "We couldn't verify your Google sign-in session. Please try again.",
          };
        }

        if (intentToken) {
          const { error: roleError } = await supabase.rpc("assign_oauth_initial_role", {
            p_intent_token: intentToken,
          });

          if (roleError) {
            return {
              ok: false,
              error:
                roleError.message ||
                "Unable to finalize your account role. Please try signing in again.",
            };
          }
        }

        const loadedProfile = await refreshProfile();
        if (!loadedProfile) {
          return {
            ok: false,
            error: "Unable to load your PGStay profile. Please try signing in again.",
          };
        }

        return { ok: true, role: loadedProfile.role as UserRole };
      })();
    }

    void completionPromiseRef.current.then((result) => {
      if (!active) return;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      navigate(homeRouteForRole(result.role), { replace: true });
    });

    return () => {
      active = false;
    };
  }, [location.hash, location.search, navigate, refreshProfile]);

  const displayError = error || authError;

  return (
    <AuthSplitLayout
      image="/images/login-visual.jpg"
      imageAlt="Sunlit student accommodation room with oak joinery, sage chair and morning light"
      heading="Signing you into PGStay."
      supportingText="Verifying your Google account and preparing your workspace."
    >
      {displayError ? (
        <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface-raised)] p-6">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--badge)] text-[var(--danger)]">
            <AlertCircle size={19} strokeWidth={2.1} />
          </div>
          <h1 className="mt-4 text-[22px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
            Sign-in could not be completed
          </h1>
          <p role="alert" className="mt-2 text-[14.5px] leading-[1.6] text-[var(--muted)]">
            {displayError}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link
              to="/login"
              className="inline-flex h-[46px] items-center gap-2 rounded-full bg-[var(--btn-bg)] px-6 text-[14.5px] font-semibold text-[var(--btn-fg)] transition hover:opacity-90"
            >
              <ArrowLeft size={16} strokeWidth={2.1} />
              Back to sign in
            </Link>
          </div>
        </div>
      ) : (
        <div className="py-6">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
            <Loader2 size={20} strokeWidth={2.2} className="animate-spin" />
          </div>
          <h1 className="mt-5 text-[clamp(26px,2.2vw,34px)] font-extrabold leading-[1.15] tracking-[-0.03em] text-[var(--ink)]">
            Completing sign-in…
          </h1>
          <p className="mt-3 text-[15px] leading-[1.5] text-[var(--muted)]">
            Please wait a moment while we verify your account and redirect you.
          </p>
        </div>
      )}
    </AuthSplitLayout>
  );
}
