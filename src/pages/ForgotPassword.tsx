import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import AuthSplitLayout from "../components/auth/AuthSplitLayout";
import { AuthField } from "../components/auth/AuthField";
import { supabase } from "../lib/supabase";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RESEND_COOLDOWN_SEC = 60;

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [status, setStatus] = useState<"idle" | "loading" | "sent">("idle");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (status === "loading" || cooldown > 0) return;

    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setError("Enter your registered email address.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError("Enter a valid email address.");
      return;
    }

    setError(undefined);
    setStatus("loading");

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmed, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (resetError) {
      setStatus("idle");
      const msg = resetError.message?.toLowerCase() ?? "";
      if (
        resetError.status === 429 ||
        msg.includes("rate limit") ||
        msg.includes("too many") ||
        msg.includes("429")
      ) {
        setCooldown(RESEND_COOLDOWN_SEC);
        setError("Too many recovery requests. Please wait 60 seconds before trying again.");
      } else {
        setError(resetError.message || "Unable to send recovery email right now.");
      }
      return;
    }

    setCooldown(RESEND_COOLDOWN_SEC);
    setStatus("sent");
  };

  return (
    <AuthSplitLayout
      image="/images/login-visual.jpg"
      imageAlt="Sunlit student accommodation room"
      heading="Recover access to your account."
      supportingText="We will email you a secure link to choose a new password."
    >
      <div>
        <h1 className="text-[clamp(28px,2.4vw,38px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
          Forgot password?
        </h1>
        <p className="mt-3 text-[15px] leading-[1.5] text-[var(--muted)]">
          Enter the email address you use for PGStay and we&rsquo;ll send a recovery link.
        </p>

        {status === "sent" ? (
          <div className="mt-8 rounded-[18px] border border-[var(--line)] bg-[var(--surface-raised)] p-6">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
              <Check size={18} strokeWidth={2.3} />
            </div>
            <h2 className="mt-4 text-[18px] font-bold text-[var(--ink)]">Check your email.</h2>
            <p className="mt-2 text-[14.5px] leading-[1.6] text-[var(--muted)]">
              If an account exists for <span className="font-semibold text-[var(--ink)]">{email.trim()}</span>, a
              password recovery link has been sent. Open the link to set a new password.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                disabled={cooldown > 0}
                onClick={() => setStatus("idle")}
                className="text-[14px] font-semibold text-[var(--forest-deep)] hover:underline underline-offset-4 disabled:cursor-not-allowed disabled:text-[var(--muted-2)] disabled:no-underline"
              >
                {cooldown > 0 ? `Resend available in ${cooldown}s` : "Use another email"}
              </button>
              <Link
                to="/login"
                className="text-[14px] font-medium text-[var(--muted-2)] hover:text-[var(--ink)]"
              >
                Back to sign in
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-6">
            <AuthField
              label="Email address"
              type="email"
              icon={Mail}
              value={email}
              onChange={(value) => {
                setEmail(value);
                if (error) setError(undefined);
              }}
              placeholder="you@college.edu"
              error={error}
              autoComplete="email"
            />

            <button
              type="submit"
              disabled={status === "loading" || cooldown > 0}
              className="inline-flex h-[56px] w-full items-center justify-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[17px] font-semibold text-[var(--btn-fg)] shadow-[0_18px_34px_-18px_rgba(18,38,28,0.85)] transition duration-300 hover:scale-[1.02] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-75 disabled:hover:scale-100"
            >
              {status === "loading" && <Loader2 size={18} strokeWidth={2.2} className="animate-spin" />}
              {status === "loading"
                ? "Sending recovery link"
                : cooldown > 0
                  ? `Wait ${cooldown}s to resend`
                  : "Send recovery link"}
              {status !== "loading" && cooldown === 0 && <ArrowRight size={18} strokeWidth={2.2} />}
            </button>
          </form>
        )}

        <p className="mt-7 text-center text-[14px] text-[var(--muted-2)]">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--forest-deep)] hover:underline underline-offset-4"
          >
            <ArrowLeft size={14} strokeWidth={2} />
            Back to sign in
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
