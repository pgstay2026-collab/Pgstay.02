import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  cta: string;
  tone?: "default" | "danger";
  onClose: () => void;
  onConfirm: () => void;
}

/** A calm confirmation used before sensitive administrative actions. */
export default function ConfirmDialog({
  open,
  title,
  body,
  cta,
  tone = "default",
  onClose,
  onConfirm,
}: ConfirmDialogProps) {
  const [armed, setArmed] = useState(false);

  const handleClose = useCallback(() => {
    setArmed(false);
    onClose();
  }, [onClose]);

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
      aria-labelledby="confirm-title"
    >
      <div className="w-full max-w-[480px] overflow-hidden rounded-[26px] bg-[var(--surface-raised)] shadow-[0_40px_90px_-40px_rgba(16,34,26,0.6)]">
        <div className="flex items-start justify-between gap-6 px-8 pt-8">
          <h2
            id="confirm-title"
            className="text-[20px] font-extrabold tracking-[-0.03em] text-[var(--ink)]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[var(--muted-2)] transition-colors hover:bg-[var(--badge)] hover:text-[var(--forest-deep)]"
          >
            <X size={19} strokeWidth={1.9} />
          </button>
        </div>

        <div className="px-8 pb-8 pt-4">
          <p className="text-[14.5px] leading-[1.6] text-[var(--muted)]">{body}</p>

          <div className="mt-7 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                if (tone === "danger" && !armed) {
                  setArmed(true);
                  return;
                }
                onConfirm();
                onClose();
              }}
              className={`inline-flex h-[46px] items-center rounded-full px-6 text-[14.5px] font-semibold transition duration-300 ${
                tone === "danger"
                  ? "bg-[var(--danger)] text-white hover:scale-[1.03]"
                  : "bg-[var(--btn-bg)] text-[var(--btn-fg)] hover:scale-[1.03]"
              }`}
            >
              {armed ? "Confirm" : cta}
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="text-[14.5px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
            >
              Cancel
            </button>
          </div>

          {tone === "danger" && !armed && (
            <p className="mt-5 text-[13px] leading-[1.5] text-[var(--muted-2)]">
              This affects student visibility. You will be asked to confirm once more.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
