import { ArrowRight, Clock3 } from "lucide-react";

interface SubmissionSuccessStepProps {
  propertyName: string;
  ownerName: string;
  onContinue: () => void;
}

const STATUSES = [
  { label: "Owner verification", value: "Pending Review" },
  { label: "Property verification", value: "Pending Review" },
];

export default function SubmissionSuccessStep({
  propertyName,
  ownerName,
  onContinue,
}: SubmissionSuccessStepProps) {
  return (
    <div>
      <span className="inline-flex items-center gap-2 rounded-full bg-[var(--badge)] px-4 py-2 text-[13px] font-semibold text-[var(--badge-text)]">
        <Clock3 size={14} strokeWidth={2} />
        Submitted
      </span>

      <h2 className="mt-6 text-[clamp(26px,2.3vw,36px)] font-extrabold leading-[1.15] tracking-[-0.03em] text-[var(--ink)]">
        You&rsquo;re one step closer.
      </h2>
      <p className="mt-3 max-w-[520px] text-[16px] leading-[1.6] text-[var(--muted)]">
        Your owner profile and property details have been submitted successfully. Our team
        will review your information.
      </p>

      {/* Status list */}
      <dl className="mt-9">
        {STATUSES.map((status) => (
          <div
            key={status.label}
            className="flex items-center justify-between gap-6 border-t border-[var(--line)] py-5"
          >
            <div>
              <dt className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[var(--muted-2)]">
                {status.label}
              </dt>
              <dd className="mt-1.5 text-[15px] font-semibold text-[var(--ink)]">
                {status.label === "Owner verification" && ownerName
                  ? ownerName
                  : propertyName || "Your property"}
              </dd>
            </div>
            <span className="shrink-0 rounded-full bg-[var(--badge)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--badge-text)]">
              {status.value}
            </span>
          </div>
        ))}
      </dl>

      <p className="mt-8 max-w-[520px] text-[14px] leading-[1.65] text-[var(--muted-2)]">
        Your property will be published on PGStay and owner management tools will be
        unlocked once verification is approved. We&rsquo;ll notify you by email as soon as
        the review is complete.
      </p>

      <button
        type="button"
        onClick={onContinue}
        className="mt-9 inline-flex h-[56px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[17px] font-semibold text-[var(--btn-fg)] shadow-[0_18px_34px_-18px_rgba(18,38,28,0.85)] transition duration-300 hover:scale-[1.03] hover:shadow-[0_24px_40px_-18px_rgba(18,38,28,0.8)] active:scale-[0.98]"
      >
        Continue to Owner Workspace
        <ArrowRight size={18} strokeWidth={2.2} />
      </button>
    </div>
  );
}
