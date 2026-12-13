import { BadgeCheck, Clock3, Eye, EyeOff } from "lucide-react";
import type { EnquiryStatus, PublicationStatus, VerificationStatus } from "../../lib/ownerData";

const VERIFICATION_TONE: Record<VerificationStatus, string> = {
  Verified: "bg-[var(--forest-deep)] text-[var(--btn-fg)]",
  "Pending Review": "bg-[var(--badge)] text-[var(--badge-text)]",
  Unverified: "bg-[var(--line)]/70 text-[var(--muted-2)]",
  "Additional Information Required": "bg-[var(--badge)] text-[var(--danger)]",
  Rejected: "bg-[var(--danger)] text-white",
};

const PUBLICATION_TONE: Record<PublicationStatus, string> = {
  Published: "bg-[var(--btn-bg)] text-[var(--btn-fg)]",
  Unpublished: "bg-[var(--line)]/70 text-[var(--muted-2)]",
};

const ENQUIRY_TONE: Record<EnquiryStatus, string> = {
  New: "bg-[var(--forest-deep)] text-[var(--btn-fg)]",
  "Awaiting Response": "bg-[var(--badge)] text-[var(--badge-text)]",
  Contacted: "bg-[var(--btn-bg)] text-[var(--btn-fg)]",
  "Visit Scheduled": "bg-[var(--btn-bg)] text-[var(--btn-fg)]",
  Converted: "bg-[var(--forest-deep)] text-[var(--btn-fg)]",
  Closed: "bg-[var(--line)]/70 text-[var(--muted-2)]",
};

interface StatusPillProps {
  kind: "verification" | "publication" | "enquiry";
  value: VerificationStatus | PublicationStatus | EnquiryStatus;
  className?: string;
}

export default function StatusPill({ kind, value, className = "" }: StatusPillProps) {
  const Icon =
    kind === "verification"
      ? value === "Verified"
        ? BadgeCheck
        : Clock3
      : kind === "publication"
        ? value === "Published"
          ? Eye
          : EyeOff
        : Clock3;

  const tone =
    kind === "verification"
      ? VERIFICATION_TONE[value as VerificationStatus]
      : kind === "publication"
        ? PUBLICATION_TONE[value as PublicationStatus]
        : ENQUIRY_TONE[value as EnquiryStatus];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold ${tone} ${className}`}
    >
      <Icon size={13} strokeWidth={2.1} />
      {value}
    </span>
  );
}
