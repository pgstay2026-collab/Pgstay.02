import { useState } from "react";
import { Check, LogOut, Pencil } from "lucide-react";
import StudentIdCard from "../components/student/StudentIdCard";
import { useResidents } from "../components/residents/residentContext";
import { useStudent } from "../components/student/studentContext";
import DeleteAccountSection from "../components/auth/DeleteAccountSection";
import type { StayType, StudentProfile } from "../lib/studentData";

const ACCOMMODATION_OPTIONS: StayType[] = ["Boys", "Girls", "Co-living"];

type EditableField = keyof StudentProfile;

export default function StudentProfile() {
  const { profile, updateProfile, logout } = useStudent();
  const { registrations } = useResidents();
  const [editing, setEditing] = useState<EditableField | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const startEditing = (field: EditableField) => {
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
    const result = await updateProfile({ [editing]: draft } as Partial<StudentProfile>);
    setSaving(false);
    if (!result.ok) {
      setSaveError(result.error ?? "Unable to save changes.");
      return;
    }
    setEditing(null);
    setSaveSuccess("Profile updated.");
  };

  const initials = profile.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");

  const hasActiveStay = registrations.some(
    (registration) =>
      registration.studentId === profile.studentId && registration.status === "Active"
  );

  const rows: { field: EditableField; label: string; value: string; readOnly?: boolean }[] = [
    { field: "name", label: "Full name", value: profile.name },
    { field: "email", label: "Email address", value: profile.email, readOnly: true },
    { field: "phone", label: "Phone number", value: profile.phone || "Not set" },
    { field: "college", label: "University / College", value: profile.college },
    {
      field: "emergencyContactName",
      label: "Emergency contact name",
      value: profile.emergencyContactName || "Not set",
    },
    {
      field: "emergencyContactPhone",
      label: "Emergency contact phone",
      value: profile.emergencyContactPhone || "Not set",
    },
    { field: "locality", label: "Preferred locality", value: profile.locality },
  ];

  const fieldValue = (field: EditableField, value: string) =>
    editing === field ? (
      <input
        type={field === "email" ? "email" : "text"}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        autoFocus
        aria-label={`Edit ${field}`}
        className="h-[48px] w-full max-w-[320px] rounded-[14px] border border-[var(--forest-deep)] bg-[var(--surface-raised)] px-4 text-[15px] font-medium text-[var(--ink)] outline-none transition-all duration-200 focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
      />
    ) : (
      <span className="block truncate">{value}</span>
    );

  return (
    <div className="mx-auto w-full max-w-[1180px] px-[clamp(20px,5.46vw,72px)] pb-28 pt-12 lg:pt-16">
      {/* Introduction */}
      <header className="flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-5">
          <span className="grid h-[68px] w-[68px] shrink-0 place-items-center rounded-full bg-[var(--badge)] text-[22px] font-extrabold tracking-[-0.02em] text-[var(--badge-text)]">
            {initials}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-[clamp(25px,2.9vw,38px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
              {profile.name}
            </h1>
            <p className="mt-2.5 text-[14.5px] leading-[1.5] text-[var(--muted-2)] sm:truncate">
              {profile.email}
              <span className="mx-2 text-[var(--line-strong)]">·</span>
              {profile.college}
            </p>
          </div>
        </div>

        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-[var(--badge)] px-4 py-2 text-[13px] font-semibold text-[var(--badge-text)]">
          <Check size={14} strokeWidth={2.4} />
          {hasActiveStay ? "Resident on PGStay" : "Account active"}
        </span>
      </header>

      <div className="mt-14 grid gap-12 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14 xl:grid-cols-[minmax(0,1fr)_430px] xl:gap-16">
        {/* Personal information */}
        <section className="order-2 lg:order-1">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
                Personal information
              </h2>
              <p className="mt-3 max-w-[420px] text-[15px] leading-[1.6] text-[var(--muted)]">
                Keep these current so we can surface stays that suit you.
              </p>
            </div>
          </div>

          {saveError && (
            <p role="alert" className="mt-5 text-[13.5px] font-medium text-[var(--danger)]">
              {saveError}
            </p>
          )}
          {saveSuccess && (
            <p className="mt-5 text-[13.5px] font-medium text-[var(--forest-deep)]">
              {saveSuccess}
            </p>
          )}

          <dl className="mt-9 grid gap-x-12 gap-y-9 sm:grid-cols-2">
            {rows.map((row) => (
              <div key={row.field} className="group relative min-w-0">
                <dt className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-2)]">
                  {row.label}
                </dt>
                <dd className="mt-2.5 text-[16.5px] font-semibold text-[var(--ink)]">
                  {fieldValue(row.field, row.value)}
                </dd>

                <div className="mt-3 flex items-center gap-4">
                  {row.readOnly ? (
                    <span className="text-[12.5px] text-[var(--muted-2)]">Read-only</span>
                  ) : editing === row.field ? (
                    <>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={save}
                        className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)] disabled:opacity-60"
                      >
                        <Check size={15} strokeWidth={2.4} />
                        {saving ? "Saving…" : "Save"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        className="text-[14px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEditing(row.field)}
                      className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--muted-2)] transition-colors duration-200 hover:text-[var(--forest-deep)] sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                    >
                      <Pencil size={13} strokeWidth={2} />
                      Edit
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* Accommodation preference */}
            <div className="group relative min-w-0 sm:col-span-2">
              <dt className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-2)]">
                Accommodation preference
              </dt>
              <dd className="mt-2.5 text-[16.5px] font-semibold text-[var(--ink)]">
                {editing === "accommodation" ? (
                  <div className="flex flex-wrap gap-2">
                    {ACCOMMODATION_OPTIONS.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          updateProfile({ accommodation: option });
                          setEditing(null);
                        }}
                        className={`rounded-full border px-4 py-2 text-[13.5px] font-semibold transition-all duration-200 ${
                          profile.accommodation === option
                            ? "border-[var(--forest-deep)] bg-[var(--btn-bg)] text-[var(--btn-fg)]"
                            : "border-[var(--line-strong)] text-[var(--muted-2)] hover:border-[var(--forest-deep)]"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="block">{profile.accommodation}</span>
                )}
              </dd>

              {editing !== "accommodation" && (
                <button
                  type="button"
                  onClick={() => startEditing("accommodation")}
                  className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--muted-2)] transition-colors duration-200 hover:text-[var(--forest-deep)] sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                >
                  <Pencil size={13} strokeWidth={2} />
                  Edit
                </button>
              )}
            </div>
          </dl>

          <div className="mt-14 border-t border-[var(--line)] pt-8">
            <button
              type="button"
              onClick={logout}
              className="inline-flex h-[48px] items-center gap-2.5 rounded-full border border-[var(--line-strong)] px-6 text-[15px] font-semibold text-[var(--muted)] transition-colors duration-200 hover:border-[var(--danger)] hover:text-[var(--danger)]"
            >
              <LogOut size={17} strokeWidth={1.9} />
              Log out
            </button>
          </div>

          <DeleteAccountSection role="student" email={profile.email} />
        </section>

        {/* PGStay identity */}
        <aside className="order-1 lg:order-2 lg:sticky lg:top-24 lg:self-start">
          <StudentIdCard
            studentId={profile.studentId}
            name={profile.name}
            college={profile.college}
          />

          <div className="mt-6 flex items-start gap-3 px-1">
            <p className="text-[12.5px] leading-[1.6] text-[var(--muted-2)]">
              Property owners scan this code to confirm your identity and begin your
              resident registration. The code carries an opaque token only — never your
              contact details.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
