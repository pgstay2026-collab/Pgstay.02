import { Check } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface OptionTileProps {
  name: string;
  value: string;
  checked: boolean;
  onSelect: () => void;
  Icon: LucideIcon;
  title: string;
  description: string;
}

/**
 * A large, elegant radio tile used for the two onboarding intents.
 * Flat, border-led and free of heavy shadows.
 */
export default function OptionTile({
  name,
  value,
  checked,
  onSelect,
  Icon,
  title,
  description,
}: OptionTileProps) {
  return (
    <label
      className={`group relative flex cursor-pointer flex-col rounded-[20px] border p-7 transition-all duration-300 has-[:focus-visible]:border-[var(--forest-deep)] has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-[color-mix(in_srgb,var(--forest-deep)_14%,transparent)] ${
        checked
          ? "border-[var(--forest-deep)] bg-[var(--surface-raised)]"
          : "border-[var(--line)] bg-transparent hover:border-[var(--line-strong)]"
      }`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onSelect}
        className="sr-only"
      />

      <span
        className={`grid h-11 w-11 place-items-center rounded-full transition-colors duration-300 ${
          checked
            ? "bg-[var(--badge)] text-[var(--forest-deep)]"
            : "bg-[var(--surface-raised)] text-[var(--muted-2)] group-hover:text-[var(--forest-deep)]"
        }`}
        aria-hidden="true"
      >
        <Icon size={19} strokeWidth={1.7} />
      </span>

      <span className="mt-5 text-[17px] font-extrabold tracking-[-0.015em] text-[var(--ink)]">
        {title}
      </span>
      <span className="mt-2 text-[14.5px] leading-[1.6] text-[var(--muted)]">{description}</span>

      <span
        className={`absolute right-5 top-5 grid h-6 w-6 place-items-center rounded-full transition-all duration-300 ${
          checked
            ? "bg-[var(--forest-deep)] text-[var(--btn-fg)] opacity-100"
            : "opacity-0"
        }`}
        aria-hidden="true"
      >
        <Check size={13} strokeWidth={3} />
      </span>
    </label>
  );
}
