import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, MailCheck, RefreshCw } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthSplitLayout from "../components/auth/AuthSplitLayout";
import { useAuth } from "../components/auth/authContext";
import { supabase } from "../lib/supabase";

interface VerifyState {
  email?: string;
  role?: "student" | "owner";
}

const RESEND_COOLDOWN_SEC = 60;

export default function VerifyEmail() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshProfile } = useAuth();
  const state = (location.state as VerifyState | null) ?? {};

  const [email, setEmail] = useState(state.email ?? "");
  const role = state.role === "owner" ? "owner" : "student";
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "verifying" | "verified">("idle");
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(state.email ? RESEND_COOLDOWN_SEC : 0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (status !== "idle") return;

    const trimmedEmail = email.trim();
    const cleanedOtp = otp.replace(/\D/g, "");

    if (!trimmedEmail) {
      setError("Enter the email address you registered with.");
      return;
    }
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setError("Enter the 6-digit verification code sent to your email.");
      return;
    }

    setError(null);
    setInfo(null);
    setStatus("verifying");

    const { data, error: verifyError } = await supabase.auth.verifyOtp({
      email: trimmedEmail,
      token: cleanedOtp,
      type: "signup",
    });

    if (verifyError || !data.session) {
      setStatus("idle");
      const msg = verifyError?.message?.toLowerCase() ?? "";
      if (msg.includes("expired")) {
        setError("This verification code has expired. Request a new 6-digit code below.");
      } else if (msg.includes("invalid") || msg.includes("token")) {
        setError("Incorrect verification code. Check the 6-digit code and try again.");
      } else {
        setError(verifyError?.message || "Could not verify your email. Please try again.");
      }
      return;
    }

    const loadedProfile = await refreshProfile();
    setStatus("verified");

    const nextRoute =
      loadedProfile?.role === "owner" || role === "owner" ? "/owner/onboarding" : "/onboarding";
    window.setTimeout(() => navigate(nextRoute, { replace: true }), 500);
  };

  const handleResend = async () => {
    if (resending || cooldown > 0) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Enter your registered email address first.");
      return;
    }

    setResending(true);
    setError(null);
    setInfo(null);

    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: trimmedEmail,
    });

    setResending(false);

    if (resendError) {
      setError(resendError.message || "Unable to resend verification code right now.");
      return;
    }

    setCooldown(RESEND_COOLDOWN_SEC);
    setInfo("A new 6-digit verification code has been sent to your email.");
  };

  return (
    <AuthSplitLayout
      image={role === "owner" ? "/images/owner-visual.jpg" : "/images/register-visual.jpg"}
      imageAlt="PGStay accommodation verification"
      heading="Check your inbox."
      supportingText="Enter the 6-digit code we sent to verify your email address before continuing."
    >
      <div>
        <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
          <MailCheck size={20} strokeWidth={1.9} />
        </div>

        <h1 className="mt-5 text-[clamp(28px,2.4vw,38px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
          Verify your email.
        </h1>
        <p className="mt-3 text-[15px] leading-[1.5] text-[var(--muted)]">
          {email
            ? `We sent a 6-digit verification code to ${email}.`
            : "Enter your registered email and the 6-digit verification code."}
        </p>

        <form onSubmit={handleVerify} noValidate className="mt-8 space-y-5">
          {!state.email && (
            <div>
              <label
                htmlFor="verify-email"
                className="block text-[13px] font-semibold text-[var(--ink)]"
              >
                Email address
              </label>
              <input
                id="verify-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
                autoComplete="email"
                className="mt-2 h-[54px] w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface-raised)] px-4 text-[15px] font-medium text-[var(--ink)] outline-none transition focus:border-[var(--forest-deep)]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="verify-otp"
              className="block text-[13px] font-semibold text-[var(--ink)]"
            >
              6-digit verification code
            </label>
            <input
              id="verify-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                if (error) setError(null);
              }}
              placeholder="000000"
              className="mt-2 h-[60px] w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface-raised)] px-4 text-center text-[24px] font-extrabold tracking-[0.42em] text-[var(--ink)] outline-none transition placeholder:font-normal placeholder:tracking-[0.25em] placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
            />
          </div>

          {error && (
            <p role="alert" className="text-[13.5px] font-medium text-[var(--danger)]">
              {error}
            </p>
          )}

          {info && (
            <p className="text-[13.5px] font-medium text-[var(--forest-deep)]">{info}</p>
          )}

          <button
            type="submit"
            disabled={status !== "idle"}
            className="inline-flex h-[56px] w-full items-center justify-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[17px] font-semibold text-[var(--btn-fg)] shadow-[0_18px_34px_-18px_rgba(18,38,28,0.85)] transition duration-300 hover:scale-[1.02] active:scale-[0.99] disabled:cursor-default disabled:opacity-90"
          >
            {status === "verifying" && <Loader2 size={18} strokeWidth={2.2} className="animate-spin" />}
            {status === "verified" && <Check size={18} strokeWidth={2.4} />}
            {status === "verifying"
              ? "Verifying code"
              : status === "verified"
                ? "Email verified"
                : "Verify & Continue"}
            {status === "idle" && <ArrowRight size={18} strokeWidth={2.2} />}
          </button>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-[14px]">
          <button
            type="button"
            onClick={handleResend}
            disabled={resending || cooldown > 0}
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)] disabled:cursor-not-allowed disabled:text-[var(--muted-2)]"
          >
            <RefreshCw size={14} strokeWidth={2} className={resending ? "animate-spin" : ""} />
            {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend 6-digit code"}
          </button>

          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
          >
            <ArrowLeft size={14} strokeWidth={2} />
            Back to sign in
          </Link>
        </div>
      </div>
    </AuthSplitLayout>
  );
}
