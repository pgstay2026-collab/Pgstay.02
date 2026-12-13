import { Check } from "lucide-react";

interface TermsAcceptanceProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
}

/**
 * Terms acknowledgement with a real checkbox control and separate links to
 * the legal pages.
 */
export default function TermsAcceptance({
  checked,
  onChange,
  error,
}: TermsAcceptanceProps) {
  return (
    <div className="mt-6">
      <div className="flex items-start gap-3">
        <input
          id="pgstay-terms"
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="peer sr-only"
        />
        <label
          htmlFor="pgstay-terms"
          className="mt-[2px] grid h-[18px] w-[18px] shrink-0 cursor-pointer place-items-center rounded-[6px] border border-[var(--line-strong)] bg-[var(--surface-raised)] text-transparent transition-all duration-200 hover:border-[var(--forest-deep)] peer-checked:border-[var(--forest-deep)] peer-checked:bg-[var(--forest-deep)] peer-checked:text-[var(--btn-fg)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--forest-deep)] peer-focus-visible:ring-offset-2"
        >
          <Check size={12} strokeWidth={3} />
        </label>

        <p className="text-[14px] leading-[1.55] text-[var(--muted)]">
          I agree to the{" "}
          <a
            href="/terms"
            className="font-semibold text-[var(--forest-deep)] underline decoration-[var(--line-strong)] underline-offset-[3px] transition-colors duration-200 hover:text-[var(--forest)]"
          >
            Terms of Service
          </a>{" "}
          and{" "}
          <a
            href="/privacy"
            className="font-semibold text-[var(--forest-deep)] underline decoration-[var(--line-strong)] underline-offset-[3px] transition-colors duration-200 hover:text-[var(--forest)]"
          >
            Privacy Policy
          </a>
          .
        </p>
      </div>

      {error && <p className="mt-2 text-[13px] font-medium text-[var(--danger)]">{error}</p>}
    </div>
  );
}
