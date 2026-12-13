import { Check } from "lucide-react";

export type AccountType = "student" | "owner";

interface AccountTypeSelectorProps {
  value: AccountType;
  onChange: (value: AccountType) => void;
}

const OPTIONS: { id: AccountType; label: string }[] = [
  { id: "student", label: "Student" },
  { id: "owner", label: "Property Owner" },
];

export default function AccountTypeSelector({
  value,
  onChange,
}: AccountTypeSelectorProps) {
  return (
    <div
      role="tablist"
      aria-label="Account type"
      className="inline-flex items-center gap-1 rounded-full bg-[var(--badge)] p-1"
    >
      {OPTIONS.map((option) => {
        const active = value === option.id;
        return (
          <button
            key={option.id}
            id={`tab-${option.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls="auth-panel"
            onClick={() => onChange(option.id)}
            className={`relative z-10 rounded-full px-6 py-[11px] text-[15px] font-semibold transition-colors duration-300 ${
              active
                ? "text-[var(--btn-fg)]"
                : "text-[var(--muted-2)] hover:text-[var(--ink)]"
            }`}
          >
            <span
              className={`absolute inset-0 -z-10 rounded-full bg-[var(--btn-bg)] transition-all duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                active
                  ? "scale-100 opacity-100"
                  : "scale-[0.92] opacity-0"
              }`}
              aria-hidden="true"
            />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function RememberMe({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      aria-pressed={checked}
      className="group inline-flex items-center gap-2.5 text-[14px] text-[var(--muted)] transition-colors duration-200 hover:text-[var(--ink)]"
    >
      <span
        className={`grid h-[18px] w-[18px] place-items-center rounded-[6px] border transition-all duration-200 ${
          checked
            ? "border-[var(--forest-deep)] bg-[var(--forest-deep)] text-[var(--btn-fg)]"
            : "border-[var(--line-strong)] bg-[var(--surface-raised)] group-hover:border-[var(--forest-deep)]"
        }`}
        aria-hidden="true"
      >
        {checked && <Check size={12} strokeWidth={3} />}
      </span>
      Remember me
    </button>
  );
}
