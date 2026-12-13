import { useId } from "react";
import type { LucideIcon } from "lucide-react";

interface TextAreaFieldProps {
  label: string;
  icon: LucideIcon;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  rows?: number;
  error?: string;
}

/** A multi-line address field that matches the single-line field styling. */
export default function TextAreaField({
  label,
  icon: Icon,
  value,
  onChange,
  placeholder,
  rows = 3,
  error,
}: TextAreaFieldProps) {
  const id = useId();

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]"
      >
        {label}
      </label>

      <div className="relative mt-2.5">
        <textarea
          id={id}
          rows={rows}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className={`peer w-full resize-none rounded-[16px] border bg-[var(--surface-raised)] py-4 pl-11 pr-4 text-[15px] font-medium leading-[1.5] text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:ring-4 ${
            error
              ? "border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[color-mix(in_srgb,var(--danger)_14%,transparent)]"
              : "border-[var(--line)] focus:border-[var(--forest-deep)] focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
          }`}
        />
        <Icon
          size={18}
          strokeWidth={1.8}
          className="pointer-events-none absolute left-4 top-[18px] text-[var(--muted-2)] transition-colors duration-200 peer-focus:text-[var(--forest-deep)]"
          aria-hidden="true"
        />
      </div>

      {error && <p className="mt-2 text-[13px] font-medium text-[var(--danger)]">{error}</p>}
    </div>
  );
}
