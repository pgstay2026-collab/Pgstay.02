import { useState } from "react";
import { Check, KeyRound, Laptop, ShieldCheck } from "lucide-react";
import { useAuth } from "../components/auth/authContext";
import { supabase } from "../lib/supabase";

export default function AdminSettings() {
  const { profile } = useAuth();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [secondarySessionActive, setSecondarySessionActive] = useState(true);

  const handlePasswordSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (updatingPassword) return;
    if (newPassword.trim().length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      return;
    }

    setPasswordError(null);
    setPasswordSaved(false);
    setUpdatingPassword(true);

    const { error } = await supabase.auth.updateUser({ password: newPassword });

    setUpdatingPassword(false);

    if (error) {
      setPasswordError(error.message || "Unable to update password right now.");
      return;
    }

    setPasswordSaved(true);
    setPasswordOpen(false);
    setNewPassword("");
  };

  return (
    <div className="mx-auto w-full max-w-[900px]">
      <header>
        <h1 className="text-[clamp(24px,2.4vw,34px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
          Settings
        </h1>
        <p className="mt-3 max-w-[560px] text-[15.5px] text-[var(--muted)]">
          Your administrator account and a small number of platform-level preferences.
        </p>
      </header>

      <div className="mt-10 space-y-12">
        {/* Administrator profile */}
        <section>
          <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
            Administrator profile
          </h2>
          <dl className="mt-5 grid gap-x-10 gap-y-5 sm:grid-cols-2">
            {[
              { label: "Name", value: profile?.full_name?.trim() || "Platform Admin" },
              { label: "Email", value: profile?.email?.trim() || "—" },
              { label: "Role", value: "Platform administrator" },
              { label: "Status", value: profile?.account_status || "Active" },
            ].map((detail) => (
              <div key={detail.label}>
                <dt className="text-[12.5px] text-[var(--muted-2)]">{detail.label}</dt>
                <dd className="mt-1 text-[15px] font-semibold text-[var(--ink)]">
                  {detail.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Security */}
        <section className="border-t border-[var(--line)] pt-10">
          <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
            Account security
          </h2>

          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-5 border-b border-[var(--line)] py-5">
              <div className="flex items-start gap-3.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[var(--badge)] text-[var(--forest-deep)]">
                  <KeyRound size={17} strokeWidth={1.8} />
                </span>
                <div>
                  <p className="text-[15px] font-semibold text-[var(--ink)]">Password</p>
                  <p className="mt-1 text-[13.5px] text-[var(--muted-2)]">
                    Last changed 41 days ago
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPasswordOpen((open) => !open);
                  setPasswordSaved(false);
                  setPasswordError(null);
                }}
                className="text-[14px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
              >
                {passwordOpen ? "Cancel" : "Change password"}
              </button>
            </div>

            {passwordOpen && (
              <form
                onSubmit={(e) => void handlePasswordSubmit(e)}
                className="flex flex-wrap items-center gap-3 border-b border-[var(--line)] py-4"
              >
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                  }}
                  placeholder="New password (min 8 characters)"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  className="h-[42px] min-w-[240px] flex-1 rounded-full border border-[var(--line-strong)] bg-[var(--surface-raised)] px-4 text-[14px] text-[var(--ink)] outline-none focus:border-[var(--forest-deep)]"
                />
                <button
                  type="submit"
                  disabled={updatingPassword}
                  className="h-[42px] rounded-full bg-[var(--btn-bg)] px-5 text-[13.5px] font-semibold text-[var(--btn-fg)] transition hover:opacity-90 disabled:opacity-60"
                >
                  {updatingPassword ? "Updating…" : "Update password"}
                </button>
                {passwordError && (
                  <p role="alert" className="w-full text-[13px] font-medium text-[var(--danger)]">
                    {passwordError}
                  </p>
                )}
              </form>
            )}

            {passwordSaved && (
              <p className="flex items-center gap-1.5 border-b border-[var(--line)] py-3 text-[13.5px] font-medium text-[var(--forest-deep)]">
                <Check size={15} strokeWidth={2.2} />
                Password updated for this session.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-5 border-b border-[var(--line)] py-5">
              <div className="flex items-start gap-3.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[var(--badge)] text-[var(--forest-deep)]">
                  <ShieldCheck size={17} strokeWidth={1.8} />
                </span>
                <div>
                  <p className="text-[15px] font-semibold text-[var(--ink)]">
                    Two-factor authentication
                  </p>
                  <p className="mt-1 text-[13.5px] text-[var(--muted-2)]">
                    {twoFactorEnabled
                      ? "Active on this administrator account"
                      : "Recommended for verification desks"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTwoFactorEnabled((enabled) => !enabled)}
                className="text-[14px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
              >
                {twoFactorEnabled ? "Disable" : "Enable"}
              </button>
            </div>
          </div>
        </section>

        {/* Platform configuration */}
        <section className="border-t border-[var(--line)] pt-10">
          <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
            Platform configuration
          </h2>

          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            {[
              {
                title: "Enquiry response window",
                body: "How long owners have to respond before an enquiry is flagged.",
                value: "48 hours",
              },
              {
                title: "Verification queue",
                body: "Auto-assign incoming verification requests to the verification desk.",
                value: "Manual review",
              },
              {
                title: "Listing moderation",
                body: "Hold new listings for review before they appear to students.",
                value: "Enabled",
              },
              {
                title: "Student messaging",
                body: "Allow students to follow up on an enquiry after the first reply.",
                value: "Disabled",
              },
            ].map((setting) => (
              <div key={setting.title} className="border-t border-[var(--line)] pt-5">
                <p className="text-[15px] font-bold text-[var(--ink)]">{setting.title}</p>
                <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[var(--muted)]">
                  {setting.body}
                </p>
                <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--badge)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--badge-text)]">
                  {setting.value}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Sessions */}
        <section className="border-t border-[var(--line)] pt-10">
          <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
            Sessions
          </h2>

          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-5 border-b border-[var(--line)] py-5">
              <div className="flex items-start gap-3.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[var(--badge)] text-[var(--forest-deep)]">
                  <Laptop size={17} strokeWidth={1.8} />
                </span>
                <div>
                  <p className="text-[15px] font-semibold text-[var(--ink)]">
                    Chrome on macOS &middot; Hyderabad
                  </p>
                  <p className="mt-1 text-[13.5px] text-[var(--muted-2)]">
                    Current session &middot; active now
                  </p>
                </div>
              </div>
              <span className="text-[13.5px] font-semibold text-[var(--forest-deep)]">
                This device
              </span>
            </div>

            {secondarySessionActive ? (
              <div className="flex flex-wrap items-center justify-between gap-5 border-b border-[var(--line)] py-5">
                <div className="flex items-start gap-3.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[var(--surface-raised)] text-[var(--muted-2)] ring-1 ring-[var(--line)]">
                    <Laptop size={17} strokeWidth={1.8} />
                  </span>
                  <div>
                    <p className="text-[15px] font-semibold text-[var(--ink)]">
                      Safari on iPhone &middot; Hyderabad
                    </p>
                    <p className="mt-1 text-[13.5px] text-[var(--muted-2)]">
                      Last active 3 days ago
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSecondarySessionActive(false)}
                  className="text-[14px] font-semibold text-[var(--muted-2)] transition-colors hover:text-[var(--danger)]"
                >
                  Revoke
                </button>
              </div>
            ) : (
              <p className="border-b border-[var(--line)] py-4 text-[13.5px] text-[var(--muted-2)]">
                Safari on iPhone session revoked.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
