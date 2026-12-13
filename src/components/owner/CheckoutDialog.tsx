import { useCallback, useEffect, useState } from "react";
import { LogOut, X } from "lucide-react";
import type { ResidentActionResult } from "../residents/residentContext";

interface CheckoutDialogProps {
  open: boolean;
  residentName: string;
  propertyName: string;
  onClose: () => void;
  onConfirm: (details: { date: string; note?: string }) => Promise<ResidentActionResult>;
}

/**
 * Checkout confirmation. The resident record is kept — only its status and
 * checkout details change — so the stay and payment history stay intact.
 */
export default function CheckoutDialog({
  open,
  residentName,
  propertyName,
  onClose,
  onConfirm,
}: CheckoutDialogProps) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClose = useCallback(() => {
    if (submitting) return;
    setDate(new Date().toISOString().slice(0, 10));
    setNote("");
    setError(null);
    onClose();
  }, [onClose, submitting]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") handleClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, handleClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#16241d]/45 px-4 py-6 backdrop-blur-[3px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-title"
    >
      <div className="w-full max-w-[500px] overflow-hidden rounded-[26px] bg-[var(--surface-raised)] shadow-[0_40px_90px_-40px_rgba(16,34,26,0.6)]">
        <div className="flex items-start justify-between gap-6 px-8 pt-8">
          <div>
            <span className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[var(--forest-deep)]">
              Resident checkout
            </span>
            <h2
              id="checkout-title"
              className="mt-2 text-[20px] font-extrabold tracking-[-0.03em] text-[var(--ink)]"
            >
              Check out {residentName}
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
          <p className="text-[14.5px] leading-[1.6] text-[var(--muted)]">
            {residentName} will be marked as checked out at {propertyName}. The bed is
            released and their stay and payment history are kept on record.
          </p>

          <div className="mt-6">
            <label
              htmlFor="checkout-date"
              className="block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]"
            >
              Checkout date
            </label>
            <input
              id="checkout-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="mt-2.5 h-[52px] w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface)] px-4 text-[15px] font-medium text-[var(--ink)] outline-none transition-all duration-200 focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
            />
          </div>

          <div className="mt-5">
            <label
              htmlFor="checkout-note"
              className="block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]"
            >
              Note <span className="font-normal text-[var(--placeholder)]">(optional)</span>
            </label>
            <textarea
              id="checkout-note"
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Deposit returned, final bills settled, keys returned…"
              className="mt-2.5 w-full resize-none rounded-[14px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5 text-[14.5px] font-medium leading-[1.6] text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="mt-5 rounded-[12px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-3.5 py-2.5 text-[13px] font-medium text-[var(--danger)]"
            >
              {error}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={submitting || !date}
              onClick={async () => {
                if (submitting) return;
                setSubmitting(true);
                setError(null);
                const result = await onConfirm({ date, note });
                setSubmitting(false);
                if (!result.ok) {
                  setError(result.error || "Unable to complete resident checkout.");
                  return;
                }
                setNote("");
                onClose();
              }}
              className="inline-flex h-[48px] items-center gap-2.5 rounded-full bg-[var(--danger)] px-7 text-[15px] font-semibold text-white transition duration-300 hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogOut size={17} strokeWidth={1.9} />
              {submitting ? "Processing checkout..." : "Confirm checkout"}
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
