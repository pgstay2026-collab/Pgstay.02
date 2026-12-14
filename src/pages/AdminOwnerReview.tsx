import { useState } from "react";
import { ArrowLeft, Building2, FileText, Mail, Phone } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useAdmin } from "../components/admin/adminContext";
import ReviewDialog from "../components/admin/ReviewDialog";
import StatusBadge from "../components/admin/StatusBadge";
import type { ReviewDecision } from "../components/admin/adminContext";

export default function AdminOwnerReview() {
  const { id } = useParams();
  const {
    owners,
    properties,
    decideOwner,
    actionError,
    clearActionError,
    getVerificationDocumentUrl,
  } = useAdmin();
  const [decision, setDecision] = useState<ReviewDecision | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);

  const owner = owners.find((item) => item.id === id);

  if (!owner) {
    return (
      <div className="mx-auto max-w-[720px] py-20 text-center">
        <h1 className="text-[clamp(22px,2.4vw,32px)] font-extrabold tracking-[-0.035em] text-[var(--ink)]">
          Owner record not found.
        </h1>
        <Link
          to="/admin/owner-verification"
          className="mt-6 inline-flex h-[48px] items-center rounded-full bg-[var(--btn-bg)] px-7 text-[15px] font-semibold text-[var(--btn-fg)]"
        >
          Back to verification queue
        </Link>
      </div>
    );
  }

  const owned = properties.filter((property) => property.ownerId === owner.id);
  const pending =
    Boolean(owner.latestSubmissionId) &&
    (owner.submissionStatus === "Pending Review" ||
      owner.submissionStatus === "Additional Information Required");

  const confirm = async (reason: string) => {
    if (!decision || submitting) return;
    setDialogError(null);
    clearActionError();
    setSubmitting(true);
    const ok = await decideOwner(owner.id, decision, reason);
    setSubmitting(false);
    if (ok) {
      setDecision(null);
    } else {
      setDialogError(actionError || "Unable to save owner verification decision.");
    }
  };

  const handlePreviewDocument = async (docId: string, storagePath?: string) => {
    if (!storagePath) {
      setDocError("No uploaded file is attached to this record.");
      return;
    }
    setDocError(null);
    setOpeningDocId(docId);
    const res = await getVerificationDocumentUrl(storagePath);
    setOpeningDocId(null);
    if (!res.ok || !res.url) {
      setDocError(res.error || "Unable to open verification document.");
      return;
    }
    window.open(res.url, "_blank", "noopener,noreferrer");
  };

  const details = [
    { label: "Owner name", value: owner.name },
    { label: "Email address", value: owner.email },
    { label: "Contact number", value: owner.phone },
    { label: "Owner type", value: owner.businessType },
    { label: "Registered on", value: owner.registeredOn },
    { label: "Properties", value: String(owner.propertyCount) },
  ];

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <Link
        to="/admin/owner-verification"
        className="group inline-flex items-center gap-2 text-[14px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
      >
        <ArrowLeft
          size={16}
          strokeWidth={2}
          className="transition-transform duration-300 group-hover:-translate-x-1"
        />
        Owner verification
      </Link>

      <header className="mt-6 flex flex-col gap-6 border-b border-[var(--line)] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[clamp(24px,2.4vw,34px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
              {owner.businessName}
            </h1>
            <StatusBadge kind="verification" value={owner.verification} />
            <StatusBadge kind="account" value={owner.account} />
          </div>
          <p className="mt-3 text-[15px] text-[var(--muted)]">
            {owner.name} &middot; registered {owner.registeredOn}
          </p>
          {owner.verification === "Rejected" && owner.rejectionReason && (
            <p className="mt-2 text-[13.5px] font-medium text-[var(--danger)]">
              Rejection reason: {owner.rejectionReason}
            </p>
          )}
        </div>

        {pending && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setDecision("Approved")}
              className="inline-flex h-[46px] items-center rounded-full bg-[var(--btn-bg)] px-6 text-[14.5px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
            >
              Approve
            </button>
            <button
              type="button"
              onClick={() => setDecision("Needs information")}
              className="inline-flex h-[46px] items-center rounded-full border border-[var(--line-strong)] px-6 text-[14.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
            >
              Request information
            </button>
            <button
              type="button"
              onClick={() => setDecision("Rejected")}
              className="inline-flex h-[46px] items-center rounded-full border border-[var(--line-strong)] px-6 text-[14.5px] font-semibold text-[var(--muted)] transition-colors hover:border-[var(--danger)] hover:text-[var(--danger)]"
            >
              Reject
            </button>
          </div>
        )}
      </header>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
        <div className="space-y-12">
          {/* Owner information */}
          <section>
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
              Owner information
            </h2>
            <dl className="mt-5 grid gap-x-10 gap-y-5 sm:grid-cols-2">
              {details.map((detail) => (
                <div key={detail.label}>
                  <dt className="text-[12.5px] text-[var(--muted-2)]">{detail.label}</dt>
                  <dd className="mt-1 text-[15px] font-semibold text-[var(--ink)]">
                    {detail.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={`mailto:${owner.email}`}
                className="inline-flex h-[42px] items-center gap-2 rounded-full border border-[var(--line-strong)] px-5 text-[13.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
              >
                <Mail size={15} strokeWidth={1.9} />
                Email owner
              </a>
              <a
                href={`tel:${owner.phone.replace(/\s/g, "")}`}
                className="inline-flex h-[42px] items-center gap-2 rounded-full border border-[var(--line-strong)] px-5 text-[13.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
              >
                <Phone size={15} strokeWidth={1.9} />
                Call owner
              </a>
            </div>
            {docError && (
              <p role="alert" className="mt-3 text-[13.5px] font-medium text-[var(--danger)]">
                {docError}
              </p>
            )}
          </section>

          {/* Documents */}
          <section>
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
              Submitted documents
            </h2>
            {owner.documents.length > 0 ? (
              <ul className="mt-5">
                {owner.documents.map((document) => (
                  <li
                    key={document.id}
                    className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] py-4 last:border-b-0"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[var(--badge)] text-[var(--forest-deep)]">
                        <FileText size={17} strokeWidth={1.8} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[14.5px] font-semibold text-[var(--ink)]">
                          {document.name}
                        </p>
                        <p className="mt-0.5 text-[13px] text-[var(--muted-2)]">
                          {document.kind} &middot; {document.size} &middot; {document.uploadedOn}
                        </p>
                      </div>
                    </div>
                    {document.storagePath ? (
                      <button
                        type="button"
                        disabled={openingDocId === document.id}
                        onClick={() => void handlePreviewDocument(document.id, document.storagePath)}
                        className="text-[13.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)] disabled:opacity-60"
                      >
                        {openingDocId === document.id ? "Opening…" : "Preview"}
                      </button>
                    ) : (
                      <span className="text-[13px] text-[var(--muted-2)]">No file</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-[14.5px] text-[var(--muted)]">
                No documents were submitted with this registration.
              </p>
            )}
            {docError && (
              <p role="alert" className="mt-3 text-[13.5px] font-medium text-[var(--danger)]">
                {docError}
              </p>
            )}
          </section>

          {/* Associated properties */}
          <section>
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
              Associated properties
            </h2>
            {owned.length > 0 ? (
              <ul className="mt-5 space-y-3">
                {owned.map((property) => (
                  <li key={property.id}>
                    <Link
                      to={`/admin/property-verification/${property.id}`}
                      className="group flex items-center gap-4 rounded-[16px] border border-[var(--line)] p-3 transition-colors duration-200 hover:bg-[var(--badge)]/25"
                    >
                      <span className="h-14 w-16 shrink-0 overflow-hidden rounded-[10px] bg-[var(--badge)]">
                        <img
                          src={property.image}
                          alt={property.name}
                          className="h-full w-full object-cover"
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-bold text-[var(--ink)]">
                          {property.name}
                        </span>
                        <span className="mt-0.5 block text-[13px] text-[var(--muted-2)]">
                          {property.locality} &middot; {property.category}
                        </span>
                      </span>
                      <StatusBadge kind="verification" value={property.verification} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 flex items-center gap-2 text-[14.5px] text-[var(--muted)]">
                <Building2 size={16} strokeWidth={1.8} className="text-[var(--muted-2)]" />
                No properties submitted by this owner yet.
              </p>
            )}
            {docError && (
              <p role="alert" className="mt-3 text-[13.5px] font-medium text-[var(--danger)]">
                {docError}
              </p>
            )}
          </section>
        </div>

        {/* History */}
        <section>
          <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
            Verification history
          </h2>
          <ol className="mt-5">
            {owner.history.map((entry) => (
              <li key={entry.id} className="relative border-l border-[var(--line)] pb-6 pl-6 last:pb-0">
                <span
                  className="absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full bg-[var(--forest-deep)]"
                  aria-hidden="true"
                />
                <p className="text-[12px] text-[var(--muted-2)]">{entry.date}</p>
                <p className="mt-1 text-[14.5px] font-bold text-[var(--ink)]">{entry.event}</p>
                <p className="mt-1 text-[13.5px] leading-[1.55] text-[var(--muted)]">{entry.note}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <ReviewDialog
        open={decision !== null}
        subject={`${owner.businessName} · ${owner.name}`}
        decision={decision ?? "Approved"}
        submitting={submitting}
        error={dialogError ?? (decision !== null ? actionError : null)}
        onClearError={() => {
          setDialogError(null);
          clearActionError();
        }}
        onClose={() => {
          setDialogError(null);
          clearActionError();
          setDecision(null);
        }}
        onConfirm={confirm}
      />
    </div>
  );
}
