import { Eye, EyeOff, Lock } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useId } from "react";

interface FieldProps {
  label: string;
  type?: "text" | "email";
  icon: LucideIcon;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder: string;
  error?: string;
  autoComplete?: string;
}

const fieldClass = (error?: string) =>
  `peer h-[56px] w-full rounded-[16px] border bg-[var(--surface-raised)] pl-11 pr-4 text-[15px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:ring-4 ${
    error
      ? "border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[color-mix(in_srgb,var(--danger)_14%,transparent)]"
      : "border-[var(--line)] focus:border-[var(--forest-deep)] focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
  }`;

export function AuthField({
  label,
  type = "text",
  icon: Icon,
  value,
  onChange,
  onBlur,
  placeholder,
  error,
  autoComplete,
}: FieldProps) {
  const id = useId();

  return (
    <div>
      <label
        htmlFor={id}
        className="text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]"
      >
        {label}
      </label>

      <div className="relative mt-2.5">
        <input
          id={id}
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={fieldClass(error)}
        />

        <Icon
          size={18}
          strokeWidth={1.8}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted-2)] transition-colors duration-200 peer-focus:text-[var(--forest-deep)]"
          aria-hidden="true"
        />
      </div>

      {error && (
        <p id={`${id}-error`} className="mt-2 text-[13px] font-medium text-[var(--danger)]">
          {error}
        </p>
      )}
    </div>
  );
}

interface PasswordFieldProps extends Omit<FieldProps, "icon"> {
  visible: boolean;
  onToggleVisible: () => void;
}

export function PasswordField({
  label,
  value,
  onChange,
  onBlur,
  placeholder,
  error,
  autoComplete,
  visible,
  onToggleVisible,
}: PasswordFieldProps) {
  const id = useId();

  return (
    <div>
      <label
        htmlFor={id}
        className="text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]"
      >
        {label}
      </label>

      <div className="relative mt-2.5">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${fieldClass(error)} pr-14`}
        />

        <Lock
          size={18}
          strokeWidth={1.8}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted-2)] transition-colors duration-200 peer-focus:text-[var(--forest-deep)]"
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={onToggleVisible}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-[var(--muted-2)] transition-colors duration-200 hover:bg-[var(--badge)] hover:text-[var(--forest-deep)]"
        >
          {visible ? <EyeOff size={18} strokeWidth={1.8} /> : <Eye size={18} strokeWidth={1.8} />}
        </button>
      </div>

      {error && (
        <p id={`${id}-error`} className="mt-2 text-[13px] font-medium text-[var(--danger)]">
          {error}
        </p>
      )}
    </div>
  );
}
