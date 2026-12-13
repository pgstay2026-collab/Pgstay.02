import { useState } from "react";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./authContext";
import { supabase } from "../../lib/supabase";

interface DeleteAccountSectionProps {
  role: "student" | "owner";
  email: string;
}

export default function DeleteAccountSection({ role, email }: DeleteAccountSectionProps) {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const consequences =
    role === "owner"
      ? [
          "You cannot delete your account while any property is published or has active residents/admissions.",
          "Historical admissions, completed stays, and fee records are retained for operational and legal compliance.",
          "Your personal profile is anonymized and your login access is permanently removed.",
        ]
      : [
          "You cannot delete your account while you have an active stay or pending admission proposal.",
          "Completed stay history, admissions, and fee records are retained for operational and legal compliance.",
          "Your PGStay QR identity token is immediately revoked and your login access is permanently removed.",
        ];

  const handleDelete = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    if (!acknowledged) {
      setError("Please acknowledge the consequences before continuing.");
      return;
    }
    if (confirmText.trim() !== "DELETE") {
      setError('Type "DELETE" in uppercase to confirm.');
      return;
    }
    if (!password) {
      setError("Enter your current password to re-authenticate.");
      return;
    }

    setError(null);
    setSubmitting(true);

    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (reauthError) {
      setSubmitting(false);
      setError("Incorrect password. Re-authentication is required to delete your account.");
      return;
    }

    const { data, error: fnError } = await supabase.functions.invoke<{
      deleted?: boolean;
      error?: string;
    }>("delete-account", {
      body: { role },
    });

    if (fnError || !data?.deleted) {
      setSubmitting(false);
      setError(
        data?.error ||
          "Account deletion requires the secure backend delete-account Edge Function to be deployed. No data was modified."
      );
      return;
    }

    await signOut();
    navigate("/", { replace: true });
  };

  return (
    <div className="mt-10 border-t border-[var(--line)] pt-8">
      {!open ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[14.5px] font-bold text-[var(--ink)]">Delete account</p>
            <p className="mt-1 text-[13.5px] text-[var(--muted-2)]">
              Permanently remove your login and anonymize personal profile details.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-[42px] items-center gap-2 rounded-full border border-[var(--line-strong)] px-5 text-[14px] font-semibold text-[var(--danger)] transition-colors hover:border-[var(--danger)]"
          >
            <Trash2 size={15} strokeWidth={1.9} />
            Delete account
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleDelete}
          className="rounded-[20px] border border-[var(--line-strong)] bg-[var(--surface-raised)] p-6"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--badge)] text-[var(--danger)]">
              <AlertTriangle size={17} strokeWidth={2} />
            </span>
            <div>
              <h3 className="text-[16px] font-extrabold text-[var(--ink)]">
                Delete your PGStay account?
              </h3>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-[13.5px] leading-[1.55] text-[var(--muted)]">
                {consequences.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-[13.5px] text-[var(--ink)]">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[var(--forest-deep)]"
            />
            <span>I understand that this action is permanent and cannot be undone.</span>
          </label>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`del-confirm-${role}`}
                className="block text-[12.5px] font-semibold text-[var(--muted-2)]"
              >
                Type DELETE to confirm
              </label>
              <input
                id={`del-confirm-${role}`}
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                className="mt-1.5 h-[44px] w-full rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-3.5 text-[14px] font-medium text-[var(--ink)] outline-none focus:border-[var(--danger)]"
              />
            </div>

            <div>
              <label
                htmlFor={`del-pass-${role}`}
                className="block text-[12.5px] font-semibold text-[var(--muted-2)]"
              >
                Current password (re-authentication)
              </label>
              <input
                id={`del-pass-${role}`}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                className="mt-1.5 h-[44px] w-full rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-3.5 text-[14px] font-medium text-[var(--ink)] outline-none focus:border-[var(--danger)]"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-4 text-[13.5px] font-medium text-[var(--danger)]">
              {error}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-[44px] items-center gap-2 rounded-full bg-[var(--danger)] px-6 text-[14px] font-semibold text-white transition hover:opacity-90 disabled:opacity-70"
            >
              {submitting && <Loader2 size={15} className="animate-spin" />}
              {submitting ? "Verifying…" : "Confirm account deletion"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setError(null);
                setPassword("");
                setConfirmText("");
                setAcknowledged(false);
              }}
              className="inline-flex h-[44px] items-center rounded-full border border-[var(--line-strong)] px-5 text-[14px] font-semibold text-[var(--muted)] transition hover:text-[var(--ink)]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
