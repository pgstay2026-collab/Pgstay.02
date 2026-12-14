import { useState } from "react";
import { ArrowLeft, BedDouble, FileText, Mail, Phone } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useAdmin } from "../components/admin/adminContext";
import ReviewDialog from "../components/admin/ReviewDialog";
import StatusBadge from "../components/admin/StatusBadge";
import type { ReviewDecision } from "../components/admin/adminContext";

export default function AdminPropertyReview() {
  const { id } = useParams();
  const {
    properties,
    owners,
    decideProperty,
    actionError,
    clearActionError,
    getVerificationDocumentUrl,
  } = useAdmin();
  const [decision, setDecision] = useState<ReviewDecision | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);

  const property = properties.find((item) => item.id === id);
  const owner = owners.find((item) => item.id === property?.ownerId);

  if (!property) {
    return (
      <div className="mx-auto max-w-[720px] py-20 text-center">
        <h1 className="text-[clamp(22px,2.4vw,32px)] font-extrabold tracking-[-0.035em] text-[var(--ink)]">
          Property record not found.
        </h1>
        <Link
          to="/admin/property-verification"
          className="mt-6 inline-flex h-[48px] items-center rounded-full bg-[var(--btn-bg)] px-7 text-[15px] font-semibold text-[var(--btn-fg)]"
        >
          Back to verification queue
        </Link>
      </div>
    );
  }

  const pending =
    Boolean(property.latestSubmissionId) &&
    (property.submissionStatus === "Pending Review" ||
      property.submissionStatus === "Additional Information Required");

  const confirm = async (reason: string) => {
    if (!decision || submitting) return;
    setDialogError(null);
    clearActionError();
    setSubmitting(true);
    const ok = await decideProperty(property.id, decision, reason);
    setSubmitting(false);
    if (ok) {
      setDecision(null);
    } else {
      setDialogError(actionError || "Unable to save property verification decision.");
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

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <Link
        to="/admin/property-verification"
        className="group inline-flex items-center gap-2 text-[14px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
      >
        <ArrowLeft
          size={16}
          strokeWidth={2}
          className="transition-transform duration-300 group-hover:-translate-x-1"
        />
        Property verification
      </Link>

      <header className="mt-6 flex flex-col gap-6 border-b border-[var(--line)] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[clamp(24px,2.4vw,34px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
              {property.name}
            </h1>
            <StatusBadge kind="verification" value={property.verification} />
            <StatusBadge kind="publication" value={property.publication} />
          </div>
          <p className="mt-3 text-[15px] text-[var(--muted)]">
            {property.ownerName} &middot; {property.locality}, {property.city} &middot;{" "}
            {property.category}
          </p>
          {property.verification === "Rejected" && property.rejectionReason && (
            <p className="mt-2 text-[13.5px] font-medium text-[var(--danger)]">
              Rejection reason: {property.rejectionReason}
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
              Approve property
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

      <div className="mt-10 grid gap-12 lg:grid-cols-[1.45fr_1fr] lg:gap-14">
        <div className="space-y-12">
          {/* Photograph + summary */}
          <section className="grid gap-6 sm:grid-cols-[1.2fr_1fr]">
            <div className="overflow-hidden rounded-[20px] bg-[var(--badge)]">
              <img
                src={property.image}
                alt={property.name}
                className="aspect-[4/3] h-full w-full object-cover"
              />
            </div>

            <dl className="space-y-4">
              {[
                { label: "Property name", value: property.name },
                { label: "Address", value: `${property.address}, ${property.city}` },
                { label: "Locality", value: property.locality },
                { label: "Category", value: property.category },
                { label: "Submitted on", value: property.submittedOn },
              ].map((detail) => (
                <div key={detail.label} className="border-b border-[var(--line)] pb-3 last:border-b-0">
                  <dt className="text-[12px] text-[var(--muted-2)]">{detail.label}</dt>
                  <dd className="mt-1 text-[14.5px] font-semibold text-[var(--ink)]">
                    {detail.value}
                  </dd>
                </div>
              ))}
            </dl>
            {docError && (
              <p role="alert" className="mt-3 text-[13.5px] font-medium text-[var(--danger)]">
                {docError}
              </p>
            )}
          </section>

          {/* Amenities */}
          <section>
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
              Amenities
            </h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {property.amenities.map((amenity) => (
                <li
                  key={amenity}
                  className="rounded-full border border-[var(--line-strong)] px-4 py-2 text-[13.5px] font-medium text-[var(--muted)]"
                >
                  {amenity}
                </li>
              ))}
            </ul>
            {docError && (
              <p role="alert" className="mt-3 text-[13.5px] font-medium text-[var(--danger)]">
                {docError}
              </p>
            )}
          </section>

          {/* Room inventory */}
          <section>
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
              Room inventory
            </h2>
            <div className="mt-5 flex flex-wrap items-center gap-x-10 gap-y-5">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-[12px] bg-[var(--badge)] text-[var(--forest-deep)]">
                  <BedDouble size={18} strokeWidth={1.8} />
                </span>
                <div>
                  <p className="text-[18px] font-extrabold leading-none text-[var(--ink)]">
                    {property.totalBeds}
                  </p>
                  <p className="mt-1.5 text-[13px] text-[var(--muted-2)]">Total beds</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-[12px] bg-[var(--surface-raised)] text-[var(--forest-deep)] ring-1 ring-[var(--line)]">
                  <BedDouble size={18} strokeWidth={1.8} />
                </span>
                <div>
                  <p className="text-[18px] font-extrabold leading-none text-[var(--ink)]">
                    {property.availableBeds}
                  </p>
                  <p className="mt-1.5 text-[13px] text-[var(--muted-2)]">Available</p>
                </div>
              </div>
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
              Submitted documentation
            </h2>
            {property.documents.length > 0 ? (
              <ul className="mt-5">
                {property.documents.map((document) => (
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
                No documentation was submitted with this property.
              </p>
            )}
            {docError && (
              <p role="alert" className="mt-3 text-[13.5px] font-medium text-[var(--danger)]">
                {docError}
              </p>
            )}
          </section>
        </div>

        <div className="space-y-12">
          {/* Owner details */}
          {owner && (
            <section>
              <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
                Owner details
              </h2>
              <div className="mt-5 border-b border-[var(--line)] pb-5">
                <p className="text-[16px] font-bold text-[var(--ink)]">{owner.businessName}</p>
                <p className="mt-1 text-[14px] text-[var(--muted)]">{owner.name}</p>
                <p className="mt-3 text-[13.5px] text-[var(--muted-2)]">
                  {owner.email} &middot; {owner.phone}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <StatusBadge kind="verification" value={owner.verification} />
                  <StatusBadge kind="account" value={owner.account} />
                </div>
                <div className="mt-5 flex flex-wrap gap-3">
                  <a
                    href={`mailto:${owner.email}`}
                    className="inline-flex h-[42px] items-center gap-2 rounded-full border border-[var(--line-strong)] px-5 text-[13.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                  >
                    <Mail size={15} strokeWidth={1.9} />
                    Email
                  </a>
                  <a
                    href={`tel:${owner.phone.replace(/\s/g, "")}`}
                    className="inline-flex h-[42px] items-center gap-2 rounded-full border border-[var(--line-strong)] px-5 text-[13.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                  >
                    <Phone size={15} strokeWidth={1.9} />
                    Call
                  </a>
                </div>
              </div>
              {docError && (
              <p role="alert" className="mt-3 text-[13.5px] font-medium text-[var(--danger)]">
                {docError}
              </p>
            )}
          </section>
          )}

          {/* History */}
          <section>
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
              Verification history
            </h2>
            <ol className="mt-5">
              {property.history.map((entry) => (
                <li
                  key={entry.id}
                  className="relative border-l border-[var(--line)] pb-6 pl-6 last:pb-0"
                >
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
            {docError && (
              <p role="alert" className="mt-3 text-[13.5px] font-medium text-[var(--danger)]">
                {docError}
              </p>
            )}
          </section>
        </div>
      </div>

      <ReviewDialog
        open={decision !== null}
        subject={`${property.name} · ${property.ownerName}`}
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
