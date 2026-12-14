import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, ShieldCheck, X } from "lucide-react";
import type { ReviewDecision } from "./adminContext";

interface ReviewDialogProps {
  open: boolean;
  subject: string;
  decision: ReviewDecision;
  submitting?: boolean;
  error?: string | null;
  onClearError?: () => void;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

const COPY: Record<ReviewDecision, { title: string; body: string; cta: string }> = {
  Approved: {
    title: "Approve verification?",
    body: "This record will be marked as verified and, where applicable, published for students.",
    cta: "Approve",
  },
  Rejected: {
    title: "Reject this record?",
    body: "The owner will be notified with the reason below. A reason is required.",
    cta: "Reject",
  },
  "Needs information": {
    title: "Request more information",
    body: "The owner will be asked for the details listed below. A reason is required.",
    cta: "Send request",
  },
};

export default function ReviewDialog({
  open,
  subject,
  decision,
  submitting = false,
  error = null,
  onClearError,
  onClose,
  onConfirm,
}: ReviewDialogProps) {
  const [reason, setReason] = useState("");
  const requiresReason = decision !== "Approved";

  const handleClose = useCallback(() => {
    if (submitting) return;
    setReason("");
    onClearError?.();
    onClose();
  }, [onClearError, onClose, submitting]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") handleClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, handleClose]);

  if (!open) return null;

  const copy = COPY[decision];
  const canConfirm = !requiresReason || reason.trim().length >= 8;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#16241d]/45 px-4 py-6 backdrop-blur-[3px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-dialog-title"
    >
      <div className="w-full max-w-[520px] overflow-hidden rounded-[26px] bg-[var(--surface-raised)] shadow-[0_40px_90px_-40px_rgba(16,34,26,0.6)]">
        <div className="flex items-start justify-between gap-6 px-8 pt-8">
          <div>
            <span className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[var(--forest-deep)]">
              Verification decision
            </span>
            <h2
              id="review-dialog-title"
              className="mt-2 text-[20px] font-extrabold tracking-[-0.03em] text-[var(--ink)]"
            >
              {copy.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[var(--muted-2)] transition-colors hover:bg-[var(--badge)] hover:text-[var(--forest-deep)]"
          >
            <X size={19} strokeWidth={1.9} />
          </button>
        </div>

        <div className="px-8 pb-8 pt-5">
          <p className="text-[14.5px] text-[var(--muted-2)]">{subject}</p>
          <p className="mt-3 text-[14.5px] leading-[1.6] text-[var(--muted)]">{copy.body}</p>

          {requiresReason && (
            <div className="mt-6">
              <label
                htmlFor="review-reason"
                className="block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]"
              >
                Reason <span className="text-[var(--danger)]">*</span>
              </label>
              <textarea
                id="review-reason"
                rows={4}
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                  if (error) onClearError?.();
                }}
                placeholder={
                  decision === "Rejected"
                    ? "Explain why the verification could not be completed."
                    : "List the documents or details the owner should provide."
                }
                className="mt-2.5 w-full resize-none rounded-[14px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 text-[14.5px] font-medium leading-[1.6] text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
              />
              {reason.length > 0 && reason.trim().length < 8 && (
                <p className="mt-2 text-[12.5px] text-[var(--muted-2)]">
                  Please add a little more detail (at least 8 characters).
                </p>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-5 text-[13.5px] font-medium text-[var(--danger)]">
              {error}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={!canConfirm || submitting}
              onClick={() => {
                if (error) onClearError?.();
                onConfirm(reason.trim());
              }}
              className={`inline-flex h-[48px] items-center gap-2.5 rounded-full px-7 text-[15px] font-semibold transition duration-300 ${
                decision === "Approved"
                  ? "bg-[var(--btn-bg)] text-[var(--btn-fg)] hover:scale-[1.03]"
                  : "bg-[var(--danger)] text-white hover:scale-[1.03]"
              } disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100`}
            >
              {submitting && <Loader2 size={17} strokeWidth={2.2} className="animate-spin" />}
              {!submitting && decision === "Approved" && <Check size={17} strokeWidth={2.4} />}
              {!submitting && decision !== "Approved" && <ShieldCheck size={17} strokeWidth={2} />}
              {submitting ? "Saving…" : copy.cta}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleClose}
              className="text-[14.5px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)] disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
