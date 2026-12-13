import { Pencil } from "lucide-react";
import type { Preferences, StayIntent } from "./types";

interface SummaryStepProps {
  intent: StayIntent | null;
  values: Preferences;
  onEdit: (step: number) => void;
}

interface Row {
  label: string;
  value: string;
  step: number;
}

export default function SummaryStep({ intent, values, onEdit }: SummaryStepProps) {
  const rows: Row[] = [
    {
      label: "Stay",
      value: intent === "existing" ? "Already staying somewhere" : "Looking for a new hostel",
      step: 0,
    },
    { label: "University / College", value: values.university, step: 1 },
    { label: "Preferred locality", value: values.locality, step: 1 },
    { label: "Accommodation", value: values.accommodation, step: 1 },
  ];

  if (intent === "existing") {
    rows.push({ label: "Current hostel / PG", value: values.currentHostel, step: 1 });
    rows.push({ label: "Current locality", value: values.currentLocality, step: 1 });
  }

  return (
    <div>
      <h2 className="text-[clamp(26px,2.3vw,36px)] font-extrabold leading-[1.15] tracking-[-0.03em] text-[var(--ink)]">
        You&rsquo;re ready to explore.
      </h2>
      <p className="mt-3 max-w-[520px] text-[16px] leading-[1.6] text-[var(--muted)]">
        Your PGStay student profile is ready. Start discovering accommodation around you.
      </p>

      <dl className="mt-9">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-start justify-between gap-6 border-t border-[var(--line)] py-5"
          >
            <div className="min-w-0">
              <dt className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[var(--muted-2)]">
                {row.label}
              </dt>
              <dd className="mt-1.5 text-[16px] font-semibold text-[var(--ink)]">{row.value}</dd>
            </div>

            <button
              type="button"
              onClick={() => onEdit(row.step)}
              className="group inline-flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-[var(--forest-deep)] transition-colors duration-200 hover:text-[var(--forest)]"
            >
              Edit
              <Pencil
                size={14}
                strokeWidth={2}
                className="transition-transform duration-300 group-hover:-translate-y-[1px]"
              />
            </button>
          </div>
        ))}
      </dl>
    </div>
  );
}
