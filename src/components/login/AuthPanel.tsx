import { useState } from "react";
import { ArrowRight, Check, Loader2, Mail } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import AccountTypeSelector, { RememberMe } from "./AccountTypeSelector";
import type { AccountType } from "./AccountTypeSelector";
import { AuthField, PasswordField } from "../auth/AuthField";
import GoogleAuthButton from "../auth/GoogleAuthButton";
import { homeRouteForRole, useAuth, type UserRole } from "../auth/authContext";
import { signInWithGoogle } from "../../lib/authHelpers";
import { getAuthPersistence, setAuthPersistence, supabase } from "../../lib/supabase";

interface Copy {
  heading: string;
  subheading: string;
  emailPlaceholder: string;
  bottomLead: string;
  bottomAction: string;
}

const COPY: Record<AccountType, Copy> = {
  student: {
    heading: "Welcome back.",
    subheading: "Sign in to continue your PGStay experience.",
    emailPlaceholder: "you@college.edu",
    bottomLead: "New to PGStay?",
    bottomAction: "Create an account",
  },
  owner: {
    heading: "Welcome back, Partner.",
    subheading: "Manage your property and connect with students.",
    emailPlaceholder: "owner@pgstay.com",
    bottomLead: "New to PGStay?",
    bottomAction: "Register your property",
  },
};

interface Errors {
  email?: string;
  password?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function AuthPanel() {
  const navigate = useNavigate();
  const { refreshProfile, authError, clearAuthError } = useAuth();
  const [accountType, setAccountType] = useState<AccountType>("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => getAuthPersistence());
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const [oauthLoading, setOauthLoading] = useState(false);

  const copy = COPY[accountType];

  const validateEmail = (value: string): string | undefined => {
    if (!value.trim()) return "Enter your email address.";
    if (!EMAIL_PATTERN.test(value.trim())) return "Enter a valid email address.";
    return undefined;
  };

  const validatePassword = (value: string): string | undefined => {
    if (!value) return "Enter your password.";
    if (value.length < 6) return "Password must be at least 6 characters.";
    return undefined;
  };

  const handleTypeChange = (next: AccountType) => {
    if (next === accountType) return;
    setAccountType(next);
    setErrors({});
    setSubmitError(null);
    setUnverifiedEmail(null);
    clearAuthError();
    setStatus("idle");
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (status !== "idle") return;

    const nextErrors: Errors = {
      email: validateEmail(email),
      password: validatePassword(password),
    };
    const cleaned: Errors = {};
    if (nextErrors.email) cleaned.email = nextErrors.email;
    if (nextErrors.password) cleaned.password = nextErrors.password;
    setErrors(cleaned);
    setSubmitError(null);
    setUnverifiedEmail(null);
    clearAuthError();

    if (Object.keys(cleaned).length > 0) return;

    setStatus("loading");
    setAuthPersistence(rememberMe);
    const trimmedEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    });

    if (error || !data.session) {
      setStatus("idle");
      const msg = error?.message?.toLowerCase() ?? "";
      if (msg.includes("email not confirmed")) {
        setUnverifiedEmail(trimmedEmail);
        setSubmitError("Your email is not verified yet. Enter your 6-digit verification code to continue.");
      } else if (msg.includes("invalid login credentials")) {
        setSubmitError("Invalid email or password.");
      } else {
        setSubmitError(error?.message || "Unable to sign in. Please try again.");
      }
      return;
    }

    const loadedProfile = await refreshProfile();
    if (!loadedProfile) {
      setStatus("idle");
      return;
    }

    setStatus("success");
    const role = (loadedProfile.role as UserRole) || accountType;
    navigate(homeRouteForRole(role), { replace: true });
  };

  const handleGoogleSignIn = async () => {
    if (oauthLoading || status !== "idle") return;
    setSubmitError(null);
    setUnverifiedEmail(null);
    clearAuthError();
    setOauthLoading(true);

    const result = await signInWithGoogle({ role: accountType, rememberMe });
    if (!result.ok) {
      setOauthLoading(false);
      setSubmitError(result.error ?? "Unable to sign in with Google.");
    }
  };

  const buttonLabel =
    status === "loading" ? "Signing in" : status === "success" ? "Signed in" : "Sign In";

  return (
    <div
      id="auth-panel"
      role="tabpanel"
      aria-labelledby={`tab-${accountType}`}
      tabIndex={-1}
    >
      {/* Heading */}
      <div key={accountType} className="pg-fade-up">
        <h1 className="text-[clamp(30px,2.5vw,40px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
          {copy.heading}
        </h1>
        <p className="mt-3 text-[15px] leading-[1.5] text-[var(--muted)]">{copy.subheading}</p>
      </div>

      {/* Account type */}
      <div className="mt-8">
        <AccountTypeSelector value={accountType} onChange={handleTypeChange} />
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} noValidate className="mt-8">
        <div className="space-y-5">
          <AuthField
            label="Email address"
            type="email"
            icon={Mail}
            value={email}
            onChange={(value) => {
              setEmail(value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: validateEmail(value) }));
            }}
            onBlur={() => setErrors((prev) => ({ ...prev, email: validateEmail(email) }))}
            placeholder={copy.emailPlaceholder}
            error={errors.email}
            autoComplete="email"
          />

          <PasswordField
            label="Password"
            value={password}
            onChange={(value) => {
              setPassword(value);
              if (errors.password)
                setErrors((prev) => ({ ...prev, password: validatePassword(value) }));
            }}
            onBlur={() =>
              setErrors((prev) => ({ ...prev, password: validatePassword(password) }))
            }
            placeholder="Enter your password"
            error={errors.password}
            autoComplete="current-password"
            visible={passwordVisible}
            onToggleVisible={() => setPasswordVisible((value) => !value)}
          />
        </div>

        {/* Remember me + forgot password */}
        <div className="mt-6 flex items-center justify-between gap-4">
          <RememberMe checked={rememberMe} onChange={() => setRememberMe((value) => !value)} />
          <Link
            to="/forgot-password"
            className="text-[14px] font-semibold text-[var(--forest-deep)] transition-colors duration-200 hover:text-[var(--forest)] hover:underline underline-offset-[4px]"
          >
            Forgot password?
          </Link>
        </div>

        {(submitError || authError) && (
          <div role="alert" className="mt-5 text-[13.5px] font-medium text-[var(--danger)]">
            <p>{submitError || authError}</p>
            {unverifiedEmail && (
              <Link
                to="/verify-email"
                state={{ email: unverifiedEmail, role: accountType }}
                className="mt-1.5 inline-block font-semibold text-[var(--forest-deep)] underline underline-offset-4"
              >
                Verify email with 6-digit code →
              </Link>
            )}
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={status !== "idle" || oauthLoading}
          className="mt-8 inline-flex h-[56px] w-full items-center justify-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[17px] font-semibold text-[var(--btn-fg)] shadow-[0_18px_34px_-18px_rgba(18,38,28,0.85)] transition duration-300 hover:scale-[1.02] hover:shadow-[0_24px_40px_-18px_rgba(18,38,28,0.8)] active:scale-[0.99] disabled:cursor-default disabled:opacity-90 disabled:hover:scale-100"
        >
          {status === "loading" && <Loader2 size={18} strokeWidth={2.2} className="animate-spin" />}
          {status === "success" && <Check size={18} strokeWidth={2.4} />}
          {buttonLabel}
          {status === "idle" && <ArrowRight size={18} strokeWidth={2.2} />}
        </button>

        <GoogleAuthButton
          label={
            accountType === "owner"
              ? "Continue with Google as Owner"
              : "Continue with Google"
          }
          loading={oauthLoading}
          disabled={status !== "idle"}
          onClick={() => void handleGoogleSignIn()}
        />
      </form>

      {/* Account creation */}
      <p className="mt-8 text-center text-[14px] text-[var(--muted-2)]">
        {copy.bottomLead}{" "}
        <Link
          to={accountType === "owner" ? "/owner/register" : "/register"}
          className="font-semibold text-[var(--forest-deep)] transition-colors duration-200 hover:text-[var(--forest)] hover:underline underline-offset-[4px]"
        >
          {copy.bottomAction}
        </Link>
      </p>
    </div>
  );
}
