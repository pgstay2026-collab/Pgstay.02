import { useState } from "react";
import { LogOut, Pencil } from "lucide-react";
import { useOwner } from "../components/owner/ownerContext";
import StatusPill from "../components/owner/StatusPill";
import DeleteAccountSection from "../components/auth/DeleteAccountSection";
import type { OwnerProfile } from "../lib/ownerData";

const OWNER_TYPES: OwnerProfile["ownerType"][] = [
  "Individual Owner",
  "Property Management Company",
];

const inputClass =
  "h-[48px] w-full max-w-[380px] rounded-[14px] border border-[var(--forest-deep)] bg-[var(--surface-raised)] px-4 text-[15px] font-medium text-[var(--ink)] outline-none transition-all duration-200 focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]";

export default function OwnerProfilePage() {
  const { profile, updateProfile, logout } = useOwner();

  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const startEditing = (field: keyof OwnerProfile) => {
    setSaveError(null);
    setSaveSuccess(null);
    setEditing(field);
    setDraft(profile[field]);
  };

  const save = async () => {
    if (!editing || saving) return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);
    const result = await updateProfile({ [editing]: draft } as Partial<OwnerProfile>);
    setSaving(false);
    if (!result.ok) {
      setSaveError(result.error ?? "Unable to save changes.");
      return;
    }
    setEditing(null);
    setSaveSuccess("Profile updated.");
  };

  const rows: { field: keyof OwnerProfile; label: string; value: string; readOnly?: boolean }[] = [
    { field: "name", label: "Owner name", value: profile.name },
    { field: "email", label: "Email address", value: profile.email, readOnly: true },
    {
      field: "contactNumber",
      label: "Contact number",
      value: profile.contactNumber || "Not set",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[880px] px-[clamp(20px,5.46vw,72px)] pb-24 pt-12 lg:pt-16">
      <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
        My profile
      </span>
      <h1 className="mt-5 text-[clamp(28px,2.9vw,42px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
        Your account.
      </h1>
      <p className="mt-4 max-w-[540px] text-[17px] leading-[1.6] text-[var(--muted)]">
        Keep your contact details current so students and our verification team can reach
        you.
      </p>

      <div className="mt-12 flex flex-wrap items-center gap-4">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-[var(--badge)] text-[17px] font-extrabold text-[var(--badge-text)]">
          {profile.name
            .split(" ")
            .map((part) => part[0])
            .slice(0, 2)
            .join("")}
        </span>
        <div>
          <p className="text-[19px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
            {profile.name}
          </p>
          <p className="mt-1 text-[14.5px] text-[var(--muted-2)]">{profile.ownerType}</p>
        </div>
        <StatusPill kind="verification" value={profile.verification} className="ml-auto" />
      </div>

      {saveError && (
        <p role="alert" className="mt-6 text-[13.5px] font-medium text-[var(--danger)]">
          {saveError}
        </p>
      )}
      {saveSuccess && (
        <p className="mt-6 text-[13.5px] font-medium text-[var(--forest-deep)]">
          {saveSuccess}
        </p>
      )}

      <dl className="mt-12">
        {rows.map((row) => (
          <div
            key={row.field}
            className="flex flex-col gap-3 border-t border-[var(--line)] py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8"
          >
            <div className="min-w-0">
              <dt className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-2)]">
                {row.label}
              </dt>
              <dd className="mt-1.5 text-[16px] font-semibold text-[var(--ink)]">
                {editing === row.field ? (
                  <input
                    type={row.field === "email" ? "email" : "text"}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    autoFocus
                    className={inputClass}
                  />
                ) : (
                  row.value
                )}
              </dd>
            </div>

            <div className="flex shrink-0 items-center gap-4">
              {row.readOnly ? (
                <span className="text-[12.5px] text-[var(--muted-2)]">Read-only</span>
              ) : editing === row.field ? (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={save}
                    className="text-[14.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)] disabled:opacity-60"
                  >
                    {saving ? "Saving…" : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="text-[14.5px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => startEditing(row.field)}
                  className="inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
                >
                  <Pencil size={14} strokeWidth={2} />
                  Edit
                </button>
              )}
            </div>
          </div>
        ))}

        {/* Owner type */}
        <div className="flex flex-col gap-4 border-t border-[var(--line)] py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
          <div>
            <dt className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-2)]">
              Owner type
            </dt>
            <dd className="mt-1.5 text-[16px] font-semibold text-[var(--ink)]">
              {editing === "ownerType" ? (
                <div className="flex flex-wrap gap-2">
                  {OWNER_TYPES.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        updateProfile({ ownerType: option });
                        setEditing(null);
                      }}
                      className={`rounded-full border px-4 py-2 text-[13.5px] font-semibold transition-all duration-200 ${
                        profile.ownerType === option
                          ? "border-[var(--forest-deep)] bg-[var(--btn-bg)] text-[var(--btn-fg)]"
                          : "border-[var(--line-strong)] text-[var(--muted-2)] hover:border-[var(--forest-deep)]"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              ) : (
                profile.ownerType
              )}
            </dd>
          </div>

          {editing !== "ownerType" && (
            <button
              type="button"
              onClick={() => startEditing("ownerType")}
              className="inline-flex shrink-0 items-center gap-1.5 self-start text-[14.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)] sm:self-center"
            >
              <Pencil size={14} strokeWidth={2} />
              Edit
            </button>
          )}
        </div>
      </dl>

      <div className="mt-12 border-t border-[var(--line)] pt-8">
        <button
          type="button"
          onClick={logout}
          className="inline-flex h-[48px] items-center gap-2.5 rounded-full border border-[var(--line-strong)] px-6 text-[15px] font-semibold text-[var(--muted)] transition-colors duration-200 hover:border-[var(--danger)] hover:text-[var(--danger)]"
        >
          <LogOut size={17} strokeWidth={1.9} />
          Log out
        </button>
      </div>

      <DeleteAccountSection role="owner" email={profile.email} />
    </div>
  );
}
