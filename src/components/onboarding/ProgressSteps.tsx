import { Check } from "lucide-react";

interface ProgressStepsProps {
  current: number;
  labels: string[];
}

/**
 * A minimal progress indicator: numbered markers joined by a hairline,
 * echoing the step language used across the site.
 */
export default function ProgressSteps({ current, labels }: ProgressStepsProps) {
  return (
    <ol className="flex items-center" aria-label="Onboarding progress">
      {labels.map((label, index) => {
        const done = index < current;
        const active = index === current;

        return (
          <li key={label} className="flex items-center">
            <span className="flex items-center gap-2.5">
              <span
                aria-current={active ? "step" : undefined}
                className={`grid h-8 w-8 place-items-center rounded-full text-[13px] font-bold transition-colors duration-300 ${
                  done || active
                    ? "bg-[var(--forest-deep)] text-[var(--btn-fg)]"
                    : "bg-[var(--badge)] text-[var(--muted-2)]"
                }`}
              >
                {done ? <Check size={14} strokeWidth={3} /> : index + 1}
              </span>
              <span
                className={`hidden text-[13px] font-semibold tracking-[0.01em] transition-colors duration-300 sm:block ${
                  active ? "text-[var(--ink)]" : "text-[var(--muted-2)]"
                }`}
              >
                {label}
              </span>
            </span>

            {index < labels.length - 1 && (
              <span
                className={`mx-4 h-px w-10 transition-colors duration-300 sm:w-16 ${
                  done ? "bg-[var(--forest-deep)]" : "bg-[var(--line)]"
                }`}
                aria-hidden="true"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
