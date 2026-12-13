interface SegmentedChoiceProps<T extends string> {
  name: string;
  value: T | "";
  options: readonly T[];
  onChange: (value: T) => void;
  label: string;
  error?: string;
  /** Stack the options vertically on narrow screens (for longer labels). */
  stackOnMobile?: boolean;
}

/**
 * A segmented radio group, matching the account-type selector language used
 * across the authentication screens.
 */
export default function SegmentedChoice<T extends string>({
  name,
  value,
  options,
  onChange,
  label,
  error,
  stackOnMobile = false,
}: SegmentedChoiceProps<T>) {
  return (
    <div>
      <span className="block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]">
        {label}
      </span>

      <div
        role="radiogroup"
        aria-label={label}
        className={`mt-2.5 items-center gap-1 rounded-full bg-[var(--badge)] p-1 ${
          stackOnMobile
            ? "flex flex-col sm:inline-flex sm:flex-row"
            : "inline-flex flex-row"
        }`}
      >        {options.map((option) => {
          const checked = value === option;
          return (
            <label
              key={option}
              className={`relative z-10 cursor-pointer rounded-full px-6 py-[11px] text-[15px] font-semibold transition-colors duration-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--forest-deep)] ${
                stackOnMobile ? "text-center sm:w-auto" : "whitespace-nowrap"
              } ${
                checked
                  ? "text-[var(--btn-fg)]"
                  : "text-[var(--muted-2)] hover:text-[var(--ink)]"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={option}
                checked={checked}
                onChange={() => onChange(option)}
                className="sr-only"
              />
              <span
                className={`absolute inset-0 -z-10 rounded-full bg-[var(--btn-bg)] transition-all duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  checked ? "scale-100 opacity-100" : "scale-[0.92] opacity-0"
                }`}
                aria-hidden="true"
              />
              {option}
            </label>
          );
        })}
      </div>

      {error && <p className="mt-2 text-[13px] font-medium text-[var(--danger)]">{error}</p>}
    </div>
  );
}
