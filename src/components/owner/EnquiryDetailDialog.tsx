import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Mail, Phone, X } from "lucide-react";
import StatusPill from "./StatusPill";
import type { EnquiryStatus, OwnerEnquiry } from "../../lib/ownerData";

const NEXT_STATUSES: Record<EnquiryStatus, EnquiryStatus[]> = {
  New: ["Awaiting Response", "Contacted", "Converted", "Closed"],
  "Awaiting Response": ["Contacted", "Converted", "Closed"],
  Contacted: ["Converted", "Closed"],
  "Visit Scheduled": ["Contacted", "Converted", "Closed"],
  Converted: [],
  Closed: [],
};

interface EnquiryDetailDialogProps {
  enquiry: OwnerEnquiry | null;
  onClose: () => void;
  onStatusChange: (
    id: string,
    status: EnquiryStatus
  ) => Promise<{ ok: boolean; error?: string }>;
}

/**
 * The full enquiry record. Contact details are only shown when the student
 * chose to share them with the owner.
 */
export default function EnquiryDetailDialog({
  enquiry,
  onClose,
  onStatusChange,
}: EnquiryDetailDialogProps) {
  const [updatingStatus, setUpdatingStatus] = useState<EnquiryStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    if (!enquiry) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [enquiry, onClose]);

  if (!enquiry) return null;

  const allowedNext = NEXT_STATUSES[enquiry.status] ?? [];
  const statusOptions: EnquiryStatus[] = [enquiry.status, ...allowedNext];

  const handleStatusClick = async (status: EnquiryStatus) => {
    if (status === enquiry.status || updatingStatus) return;
    setUpdatingStatus(status);
    setStatusError(null);
    const result = await onStatusChange(enquiry.id, status);
    setUpdatingStatus(null);
    if (!result.ok) {
      setStatusError(result.error || "Unable to update enquiry status.");
    }
  };

  const initials = enquiry.studentName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#16241d]/45 px-4 py-6 backdrop-blur-[3px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="enquiry-detail-title"
    >
      <div className="max-h-[88vh] w-full max-w-[560px] overflow-y-auto rounded-[26px] bg-[var(--surface-raised)] shadow-[0_40px_90px_-40px_rgba(16,34,26,0.6)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-6 border-b border-[var(--line)] px-8 py-7">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--badge)] text-[14px] font-extrabold text-[var(--badge-text)]">
              {initials}
            </span>
            <div className="min-w-0">
              <h2
                id="enquiry-detail-title"
                className="truncate text-[19px] font-extrabold tracking-[-0.025em] text-[var(--ink)]"
              >
                {enquiry.studentName}
              </h2>
              <p className="mt-1 text-[12.5px] text-[var(--muted-2)]">{enquiry.date}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <StatusPill kind="enquiry" value={enquiry.status} />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="grid h-9 w-9 place-items-center rounded-full text-[var(--muted-2)] transition-colors hover:bg-[var(--badge)] hover:text-[var(--forest-deep)]"
            >
              <X size={19} strokeWidth={1.9} />
            </button>
          </div>
        </div>

        <div className="px-8 py-7">
          {/* Property */}
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <p className="text-[16.5px] font-bold text-[var(--ink)]">
              {enquiry.propertyName}
            </p>
            <p className="text-[14px] text-[var(--muted-2)]">{enquiry.propertyLocality}</p>
          </div>
          {enquiry.roomInterest && (
            <p className="mt-2 text-[13.5px] text-[var(--muted)]">
              Interested in {enquiry.roomInterest}
            </p>
          )}

          {/* Message */}
          <div className="mt-6 border-l-2 border-[var(--forest-deep)] pl-4">
            <p className="text-[15px] leading-[1.65] text-[var(--ink)]">{enquiry.message}</p>
          </div>

          {/* Contact */}
          {enquiry.studentPhone || enquiry.studentEmail ? (
            <div className="mt-7">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
                Contact
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                {enquiry.studentPhone && (
                  <a
                    href={`tel:${enquiry.studentPhone.replace(/\s/g, "")}`}
                    className="inline-flex h-[44px] items-center gap-2 rounded-full border border-[var(--line-strong)] px-5 text-[14px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                  >
                    <Phone size={16} strokeWidth={1.9} />
                    {enquiry.studentPhone}
                  </a>
                )}
                {enquiry.studentEmail && (
                  <a
                    href={`mailto:${enquiry.studentEmail}`}
                    className="inline-flex h-[44px] items-center gap-2 rounded-full border border-[var(--line-strong)] px-5 text-[14px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                  >
                    <Mail size={16} strokeWidth={1.9} />
                    {enquiry.studentEmail}
                  </a>
                )}
              </div>
              <p className="mt-3 text-[12.5px] text-[var(--muted-2)]">
                Shared by the student with you directly.
              </p>
            </div>
          ) : (
            <p className="mt-7 text-[13.5px] leading-[1.6] text-[var(--muted-2)]">
              This student has not shared contact details yet. You can reply through PGStay
              instead.
            </p>
          )}

          {/* Status */}
          <div className="mt-8 border-t border-[var(--line)] pt-6">
            <span className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
              Update status
            </span>
            <div className="mt-3 flex flex-wrap gap-2">
              {statusOptions.map((status) => {
                const isCurrent = enquiry.status === status;
                const isSaving = updatingStatus === status;
                return (
                  <button
                    key={status}
                    type="button"
                    disabled={isCurrent || updatingStatus !== null}
                    onClick={() => void handleStatusClick(status)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[13.5px] font-semibold transition-all duration-200 disabled:cursor-not-allowed ${
                      isCurrent
                        ? "border-[var(--forest-deep)] bg-[var(--btn-bg)] text-[var(--btn-fg)]"
                        : "border-[var(--line-strong)] text-[var(--muted-2)] hover:border-[var(--forest-deep)] hover:text-[var(--ink)] disabled:opacity-50"
                    }`}
                  >
                    {isCurrent && <Check size={13} strokeWidth={2.6} />}
                    {isSaving ? "Saving..." : status}
                  </button>
                );
              })}
            </div>
            {allowedNext.length === 0 && (
              <p className="mt-3 text-[12.5px] text-[var(--muted-2)]">
                This enquiry is in a final state ({enquiry.status}) and can no longer be changed.
              </p>
            )}
            {statusError && (
              <p
                role="alert"
                className="mt-3 rounded-[14px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-4 py-2.5 text-[13px] font-medium text-[var(--danger)]"
              >
                {statusError}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
