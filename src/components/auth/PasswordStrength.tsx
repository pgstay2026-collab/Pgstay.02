import { scorePassword, strengthLabel } from "../../lib/password";

interface PasswordStrengthProps {
  value: string;
}

/** A quiet four-segment strength meter shown beneath a password field. */
export default function PasswordStrength({ value }: PasswordStrengthProps) {
  if (!value) return null;

  const strength = scorePassword(value);

  return (
    <div className="mt-3">
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={`h-[3px] flex-1 rounded-full transition-colors duration-300 ${
              index < strength ? "bg-[var(--forest-deep)]" : "bg-[var(--line)]"
            }`}
          />
        ))}
      </div>
      <p className="mt-2 text-[12.5px] text-[var(--muted-2)]">
        Password strength:{" "}
        <span className="font-semibold text-[var(--forest-deep)]">
          {strengthLabel(strength)}
        </span>
      </p>
    </div>
  );
}
