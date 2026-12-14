import { useState } from "react";
import { ArrowRight, Check, Loader2, Mail, User } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { AuthField, PasswordField } from "../auth/AuthField";
import GoogleAuthButton from "../auth/GoogleAuthButton";
import PasswordStrength from "../auth/PasswordStrength";
import TermsAcceptance from "../auth/TermsAcceptance";
import { signInWithGoogle, signUpAccount } from "../../lib/authHelpers";
import { writeOwnerProfilePatch } from "../../lib/storage";

interface Errors {
  name?: string;
  email?: string;
  password?: string;
  confirm?: string;
  terms?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function OwnerRegisterForm() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const [oauthLoading, setOauthLoading] = useState(false);

  const validateName = (value: string) =>
    value.trim().length < 2 ? "Enter the owner's full name." : undefined;
  const validateEmail = (value: string) => {
    if (!value.trim()) return "Enter your email address.";
    if (!EMAIL_PATTERN.test(value.trim())) return "Enter a valid email address.";
    return undefined;
  };
  const validatePassword = (value: string) =>
    value.length < 8 ? "Use at least 8 characters." : undefined;
  const validateConfirm = (value: string) =>
    !value ? "Confirm your password." : value !== password ? "Passwords do not match." : undefined;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (status !== "idle") return;

    const next: Errors = {
      name: validateName(fullName),
      email: validateEmail(email),
      password: validatePassword(password),
      confirm: validateConfirm(confirm),
      terms: accepted ? undefined : "Please accept the terms to continue.",
    };

    const cleaned: Errors = {};
    (Object.keys(next) as (keyof Errors)[]).forEach((key) => {
      if (next[key]) cleaned[key] = next[key];
    });
    setErrors(cleaned);
    setSubmitError(null);

    if (Object.keys(cleaned).length > 0) return;

    setStatus("loading");
    const trimmedEmail = email.trim().toLowerCase();
    const result = await signUpAccount({
      email: trimmedEmail,
      password,
      fullName: fullName.trim(),
      role: "owner",
    });

    if (!result.ok) {
      setStatus("idle");
      setSubmitError(result.error ?? "Unable to create owner account.");
      return;
    }

    writeOwnerProfilePatch({ name: fullName.trim(), email: trimmedEmail });
    setStatus("success");
    navigate(result.needsOtpVerification ? "/verify-email" : "/owner/onboarding", {
      state: { email: trimmedEmail, role: "owner" },
    });
  };

  const handleGoogleOwnerSignUp = async () => {
    if (oauthLoading || status !== "idle") return;
    setSubmitError(null);
    setOauthLoading(true);
    const result = await signInWithGoogle({ role: "owner" });
    if (!result.ok) {
      setOauthLoading(false);
      setSubmitError(result.error ?? "Unable to sign up with Google.");
    }
  };

  const buttonLabel =
    status === "loading"
      ? "Creating account"
      : status === "success"
        ? "Account created"
        : "Create Owner Account";

  return (
    <div>
      <h1 className="text-[clamp(30px,2.5vw,40px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
        Join PGStay as an owner.
      </h1>
      <p className="mt-3 text-[15px] leading-[1.5] text-[var(--muted)]">
        Create your account to bring your property onto PGStay.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-8">
        <div className="space-y-5">
          <AuthField
            label="Owner's full name"
            icon={User}
            value={fullName}
            onChange={(value) => {
              setFullName(value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: validateName(value) }));
            }}
            onBlur={() => setErrors((prev) => ({ ...prev, name: validateName(fullName) }))}
            placeholder="Ravi Kulkarni"
            error={errors.name}
            autoComplete="name"
          />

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
            placeholder="ravi@fernwoodresidency.in"
            error={errors.email}
            autoComplete="email"
          />

          <div>
            <PasswordField
              label="Password"
              value={password}
              onChange={(value) => {
                setPassword(value);
                if (errors.password)
                  setErrors((prev) => ({ ...prev, password: validatePassword(value) }));
                if (errors.confirm)
                  setErrors((prev) => ({ ...prev, confirm: validateConfirm(value) }));
              }}
              onBlur={() => setErrors((prev) => ({ ...prev, password: validatePassword(password) }))}
              placeholder="Create a password"
              error={errors.password}
              autoComplete="new-password"
              visible={passwordVisible}
              onToggleVisible={() => setPasswordVisible((value) => !value)}
            />

            <PasswordStrength value={password} />
          </div>

          <PasswordField
            label="Confirm password"
            value={confirm}
            onChange={(value) => {
              setConfirm(value);
              if (errors.confirm)
                setErrors((prev) => ({ ...prev, confirm: validateConfirm(value) }));
            }}
            onBlur={() => setErrors((prev) => ({ ...prev, confirm: validateConfirm(confirm) }))}
            placeholder="Repeat your password"
            error={errors.confirm}
            autoComplete="new-password"
            visible={confirmVisible}
            onToggleVisible={() => setConfirmVisible((value) => !value)}
          />
        </div>

        <TermsAcceptance
          checked={accepted}
          onChange={(value) => {
            setAccepted(value);
            if (value) setErrors((prev) => ({ ...prev, terms: undefined }));
          }}
          error={errors.terms}
        />

        {submitError && (
          <p role="alert" className="mt-4 text-[13.5px] font-medium text-[var(--danger)]">
            {submitError}
          </p>
        )}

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
          label="Continue with Google as Owner"
          loading={oauthLoading}
          disabled={status !== "idle"}
          onClick={() => void handleGoogleOwnerSignUp()}
        />
      </form>

      <p className="mt-7 text-center text-[14px] text-[var(--muted-2)]">
        Already registered?{" "}
        <Link
          to="/login"
          className="font-semibold text-[var(--forest-deep)] transition-colors duration-200 hover:text-[var(--forest)] hover:underline underline-offset-[4px]"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
