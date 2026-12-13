interface FilterChipsProps<T extends string> {
  label: string;
  value: T | "";
  options: readonly T[];
  onChange: (value: T) => void;
}

/** A compact radio chip group used across the discovery filters. */
export default function FilterChips<T extends string>({
  label,
  value,
  options,
  onChange,
}: FilterChipsProps<T>) {
  return (
    <div>
      <span className="block text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-2)]">
        {label}
      </span>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {options.map((option) => {
          const active = value === option;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(active ? ("" as T) : option)}
              className={`rounded-full border px-4 py-2 text-[13.5px] font-semibold transition-all duration-200 ${
                active
                  ? "border-[var(--forest-deep)] bg-[var(--btn-bg)] text-[var(--btn-fg)]"
                  : "border-[var(--line-strong)] text-[var(--muted-2)] hover:border-[var(--forest-deep)] hover:text-[var(--ink)]"
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}
