import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthSplitLayout from "../components/auth/AuthSplitLayout";
import { PasswordField } from "../components/auth/AuthField";
import PasswordStrength from "../components/auth/PasswordStrength";
import { useAuth } from "../components/auth/authContext";
import { supabase } from "../lib/supabase";

export default function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();
  const { session, loading, signOut } = useAuth();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const exchangePromiseRef = useRef<Promise<string | null> | null>(null);

  const code = useMemo(
    () => new URLSearchParams(location.search).get("code"),
    [location.search]
  );

  const linkError = useMemo(() => {
    const searchParams = new URLSearchParams(location.search);
    const hashParams = new URLSearchParams(location.hash.replace(/^#/, ""));
    const err =
      searchParams.get("error_description") ||
      hashParams.get("error_description") ||
      searchParams.get("error") ||
      hashParams.get("error");
    if (err) {
      const lower = err.toLowerCase();
      if (lower.includes("expired") || lower.includes("invalid")) {
        return "This password reset link is invalid, expired, or has already been used.";
      }
      return err;
    }
    if (!searchParams.get("code") && hashParams.get("access_token")) {
      return "This recovery link uses an unsupported format for PKCE. Please request a fresh password recovery link.";
    }
    return null;
  }, [location.hash, location.search]);

  const hasPendingCode = Boolean(code) && !session && !linkError && !recoveryError && status !== "saved";

  useEffect(() => {
    if (loading || session || linkError || status === "saved" || !code) return;

    let active = true;

    if (!exchangePromiseRef.current) {
      exchangePromiseRef.current = supabase.auth
        .exchangeCodeForSession(code)
        .then(({ error: exchangeError }) => {
          if (!exchangeError) return null;
          const msg = exchangeError.message.toLowerCase();
          if (msg.includes("code verifier") || msg.includes("pkce")) {
            return "This recovery link could not be verified in this browser. Open the link in the same browser where you requested it, or request a new link.";
          }
          if (msg.includes("expired") || msg.includes("invalid")) {
            return "This password reset link is invalid, expired, or has already been used.";
          }
          return exchangeError.message || "Unable to verify this recovery link.";
        });
    }

    void exchangePromiseRef.current.then((errMsg) => {
      if (!active || !errMsg) return;
      setRecoveryError(errMsg);
    });

    return () => {
      active = false;
    };
  }, [code, loading, linkError, session, status]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (status !== "idle" || !session) return;

    if (password.length < 8) {
      setError("Use at least 8 characters for your new password.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setError(null);
    setStatus("saving");

    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setStatus("idle");
      setError(updateError.message || "Unable to update your password. Request a new link.");
      return;
    }

    setStatus("saved");
    await signOut();
    window.setTimeout(() => navigate("/login", { replace: true }), 1200);
  };

  return (
    <AuthSplitLayout
      image="/images/login-visual.jpg"
      imageAlt="Sunlit student accommodation room"
      heading="Set a new password."
      supportingText="Choose a strong password to secure your PGStay account."
    >
      <div>
        <h1 className="text-[clamp(28px,2.4vw,38px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
          Reset password.
        </h1>

        {loading || hasPendingCode ? (
          <p className="mt-6 text-[15px] text-[var(--muted)]">Validating recovery link…</p>
        ) : linkError || recoveryError || (!session && status !== "saved") ? (
          <div className="mt-6 rounded-[18px] border border-[var(--line)] bg-[var(--surface-raised)] p-6">
            <p className="text-[15px] font-semibold text-[var(--danger)]">
              {linkError ??
                recoveryError ??
                "This recovery link is invalid, expired, or has already been used."}
            </p>
            <p className="mt-2 text-[14px] leading-[1.6] text-[var(--muted)]">
              Request a fresh password recovery email to continue.
            </p>
            <Link
              to="/forgot-password"
              className="mt-5 inline-flex h-[46px] items-center gap-2 rounded-full bg-[var(--btn-bg)] px-6 text-[14.5px] font-semibold text-[var(--btn-fg)] transition hover:opacity-90"
            >
              Request new recovery link
              <ArrowRight size={16} strokeWidth={2.2} />
            </Link>
          </div>
        ) : status === "saved" ? (
          <div className="mt-6 rounded-[18px] border border-[var(--line)] bg-[var(--surface-raised)] p-6">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
              <Check size={18} strokeWidth={2.3} />
            </div>
            <h2 className="mt-4 text-[18px] font-bold text-[var(--ink)]">Password updated.</h2>
            <p className="mt-2 text-[14.5px] text-[var(--muted)]">
              Redirecting you to sign in with your new password…
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
            <div>
              <PasswordField
                label="New password"
                value={password}
                onChange={(value) => {
                  setPassword(value);
                  if (error) setError(null);
                }}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                visible={passwordVisible}
                onToggleVisible={() => setPasswordVisible((v) => !v)}
              />
              <PasswordStrength value={password} />
            </div>

            <PasswordField
              label="Confirm new password"
              value={confirm}
              onChange={(value) => {
                setConfirm(value);
                if (error) setError(null);
              }}
              placeholder="Repeat new password"
              autoComplete="new-password"
              visible={confirmVisible}
              onToggleVisible={() => setConfirmVisible((v) => !v)}
            />

            {error && (
              <p role="alert" className="text-[13.5px] font-medium text-[var(--danger)]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={status !== "idle"}
              className="inline-flex h-[56px] w-full items-center justify-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[17px] font-semibold text-[var(--btn-fg)] shadow-[0_18px_34px_-18px_rgba(18,38,28,0.85)] transition duration-300 hover:scale-[1.02] active:scale-[0.99] disabled:opacity-90"
            >
              {status === "saving" && <Loader2 size={18} strokeWidth={2.2} className="animate-spin" />}
              {status === "saving" ? "Updating password" : "Update Password"}
              {status === "idle" && <ArrowRight size={18} strokeWidth={2.2} />}
            </button>
          </form>
        )}
      </div>
    </AuthSplitLayout>
  );
}
