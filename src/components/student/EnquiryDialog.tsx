import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, Send, X } from "lucide-react";
import type { Stay } from "../../lib/studentData";
import type { SendEnquiryInput } from "./studentContext";

interface EnquiryDialogProps {
  stay: Stay;
  open: boolean;
  hasPhone?: boolean;
  onClose: () => void;
  onSend: (input: SendEnquiryInput) => Promise<{ ok: boolean; error?: string }>;
}

function getDefaultMoveInDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Minimal enquiry modal — room preference, move-in date, optional message
 * and phone consent.
 */
export default function EnquiryDialog({
  stay,
  open,
  hasPhone = false,
  onClose,
  onSend,
}: EnquiryDialogProps) {
  const [roomInterest, setRoomInterest] = useState("");
  const [preferredMoveInDate, setPreferredMoveInDate] = useState(getDefaultMoveInDate);
  const [phoneConsent, setPhoneConsent] = useState(hasPhone);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleClose = useCallback(() => {
    if (submitting) return;
    setSent(false);
    setSubmitError(null);
    setRoomInterest("");
    setMessage("");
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

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setSubmitError(null);

    const result = await onSend({
      roomInterest: roomInterest || "Any room type",
      preferredMoveInDate,
      phoneConsent: hasPhone ? phoneConsent : false,
      message,
    });

    setSubmitting(false);

    if (!result.ok) {
      setSubmitError(result.error || "Unable to send enquiry. Please try again.");
      return;
    }

    setSent(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#16241d]/45 px-4 py-6 backdrop-blur-[3px] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="enquiry-title"
    >
      <div className="w-full max-w-[520px] overflow-hidden rounded-[28px] bg-[var(--surface-raised)] shadow-[0_40px_90px_-40px_rgba(16,34,26,0.6)]">
        {sent ? (
          <div className="px-8 py-12 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
              <Check size={26} strokeWidth={2.4} />
            </span>
            <h2
              id="enquiry-title"
              className="mt-6 text-[22px] font-extrabold tracking-[-0.03em] text-[var(--ink)]"
            >
              Enquiry sent.
            </h2>
            <p className="mx-auto mt-3 max-w-[340px] text-[15px] leading-[1.6] text-[var(--muted)]">
              {stay.name} has been notified. You will see the owner&rsquo;s reply under My
              Enquiries.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-8 inline-flex h-[52px] items-center rounded-full bg-[var(--btn-bg)] px-8 text-[16px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03] active:scale-[0.98]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="flex items-start justify-between gap-6 px-8 pt-8">
              <div>
                <span className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--forest-deep)]">
                  Send enquiry
                </span>
                <h2
                  id="enquiry-title"
                  className="mt-2 text-[21px] font-extrabold tracking-[-0.03em] text-[var(--ink)]"
                >
                  {stay.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close enquiry"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[var(--muted-2)] transition-colors hover:bg-[var(--badge)] hover:text-[var(--forest-deep)]"
              >
                <X size={19} strokeWidth={1.9} />
              </button>
            </div>

            <div className="space-y-5 px-8 pb-8 pt-7">
              <div>
                <label
                  htmlFor="enquiry-room"
                  className="block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]"
                >
                  Interested room type{" "}
                  <span className="font-normal text-[var(--placeholder)]">(optional)</span>
                </label>
                <div className="relative mt-2.5">
                  <select
                    id="enquiry-room"
                    value={roomInterest}
                    onChange={(event) => setRoomInterest(event.target.value)}
                    className="h-[56px] w-full appearance-none rounded-[16px] border border-[var(--line)] bg-[var(--surface-raised)] pl-4 pr-11 text-[15px] font-medium text-[var(--ink)] outline-none transition-all duration-200 focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
                  >
                    <option value="">No preference</option>
                    {stay.rooms.map((room) => (
                      <option key={room.id} value={`${room.type} · ${room.capacity}`}>
                        {room.type} · {room.capacity}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={17}
                    strokeWidth={2}
                    className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[var(--forest-deep)]"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="enquiry-move-in"
                  className="block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]"
                >
                  Preferred move-in date
                </label>
                <input
                  id="enquiry-move-in"
                  type="date"
                  required
                  value={preferredMoveInDate}
                  onChange={(event) => setPreferredMoveInDate(event.target.value)}
                  className="mt-2.5 h-[56px] w-full rounded-[16px] border border-[var(--line)] bg-[var(--surface-raised)] px-4 text-[15px] font-medium text-[var(--ink)] outline-none transition-all duration-200 focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
                />
              </div>

              <div>
                <label
                  htmlFor="enquiry-message"
                  className="block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]"
                >
                  Message{" "}
                  <span className="font-normal text-[var(--placeholder)]">(optional)</span>
                </label>
                <textarea
                  id="enquiry-message"
                  rows={3}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Ask about move-in dates, room details or a viewing."
                  className="mt-2.5 w-full resize-none rounded-[16px] border border-[var(--line)] bg-[var(--surface-raised)] px-4 py-3.5 text-[15px] font-medium leading-[1.5] text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
                />
              </div>

              {hasPhone && (
                <label className="flex cursor-pointer items-center gap-3 text-[13.5px] font-medium text-[var(--muted)]">
                  <input
                    type="checkbox"
                    checked={phoneConsent}
                    onChange={(event) => setPhoneConsent(event.target.checked)}
                    className="h-4 w-4 rounded border-[var(--line-strong)] accent-[var(--forest-deep)]"
                  />
                  Share my phone number with the owner
                </label>
              )}

              {submitError && (
                <p
                  role="alert"
                  className="rounded-[14px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-4 py-3 text-[13.5px] font-medium text-[var(--danger)]"
                >
                  {submitError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-[56px] w-full items-center justify-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[16px] font-semibold text-[var(--btn-fg)] shadow-[0_18px_34px_-18px_rgba(18,38,28,0.85)] transition duration-300 hover:scale-[1.02] hover:shadow-[0_24px_40px_-18px_rgba(18,38,28,0.8)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? "Sending..." : "Send Enquiry"}
                <Send size={17} strokeWidth={2.1} />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
