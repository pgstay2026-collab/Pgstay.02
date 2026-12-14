import {
  BadgeCheck,
  Clock3,
  Eye,
  EyeOff,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import type {
  AccountStatus,
  EnquiryStatus,
  PublicationStatus,
  VerificationStatus,
} from "../../lib/adminData";

const VERIFICATION_TONE: Record<VerificationStatus, string> = {
  Verified: "bg-[var(--forest-deep)] text-[var(--btn-fg)]",
  "Pending Review": "bg-[var(--badge)] text-[var(--badge-text)]",
  "Additional Information Required": "bg-[var(--badge)] text-[var(--forest-deep)]",
  Unverified: "bg-[var(--line)] text-[var(--muted-2)]",
  Rejected: "bg-[var(--line)] text-[var(--muted-2)]",
};

const PUBLICATION_TONE: Record<PublicationStatus, string> = {
  Published: "bg-[var(--btn-bg)] text-[var(--btn-fg)]",
  Unpublished: "bg-[var(--line)] text-[var(--muted-2)]",
};

const ACCOUNT_TONE: Record<AccountStatus, string> = {
  Active: "bg-[var(--badge)] text-[var(--badge-text)]",
  Suspended: "bg-[var(--line)] text-[var(--muted-2)]",
};

const ENQUIRY_TONE: Record<EnquiryStatus, string> = {
  New: "bg-[var(--forest-deep)] text-[var(--btn-fg)]",
  Responded: "bg-[var(--badge)] text-[var(--badge-text)]",
  Closed: "bg-[var(--line)] text-[var(--muted-2)]",
};

interface StatusBadgeProps {
  kind: "verification" | "publication" | "account" | "enquiry";
  value: VerificationStatus | PublicationStatus | AccountStatus | EnquiryStatus;
  className?: string;
}

export default function StatusBadge({ kind, value, className = "" }: StatusBadgeProps) {
  const Icon =
    kind === "verification"
      ? value === "Verified"
        ? ShieldCheck
        : value === "Rejected"
          ? ShieldX
          : Clock3
      : kind === "publication"
        ? value === "Published"
          ? Eye
          : EyeOff
        : kind === "account"
          ? value === "Active"
            ? BadgeCheck
            : ShieldX
          : Clock3;

  const tone =
    kind === "verification"
      ? VERIFICATION_TONE[value as VerificationStatus]
      : kind === "publication"
        ? PUBLICATION_TONE[value as PublicationStatus]
        : kind === "account"
          ? ACCOUNT_TONE[value as AccountStatus]
          : ENQUIRY_TONE[value as EnquiryStatus];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold ${tone} ${className}`}
    >
      <Icon size={12.5} strokeWidth={2.1} />
      {value}
    </span>
  );
}
