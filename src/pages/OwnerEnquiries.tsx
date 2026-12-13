import { useState } from "react";
import { ArrowLeft, ArrowRight, Mail, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import EnquiryDetailDialog from "../components/owner/EnquiryDetailDialog";
import { useOwner } from "../components/owner/ownerContext";
import StatusPill from "../components/owner/StatusPill";

export default function OwnerEnquiries() {
  const {
    enquiries,
    enquiriesLoading,
    enquiriesError,
    refreshEnquiries,
    updateEnquiryStatus,
  } = useOwner();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId
    ? enquiries.find((item) => item.id === selectedId) ?? null
    : null;

  const initials = (name: string) =>
    name
      .split(" ")
      .map((part) => part[0])
      .slice(0, 2)
      .join("");

  const openCount = enquiries.filter((enquiry) => enquiry.status === "New").length;

  return (
    <div className="mx-auto w-full max-w-[1280px] px-[clamp(20px,5.46vw,72px)] pb-28 pt-12 lg:pt-16">
      {/* Page header */}
      <header className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
        <div className="max-w-[640px]">
          <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
            Enquiries
          </span>
          <h1 className="mt-5 text-[clamp(28px,3vw,44px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
            Students who got in touch.
          </h1>
          <p className="mt-5 max-w-[540px] text-[16.5px] leading-[1.6] text-[var(--muted)]">
            Reply directly, then keep the conversation moving. Contact details are shared
            only when the student has provided them.
          </p>
        </div>

        {openCount > 0 && (
          <p className="flex items-center gap-2.5 self-start text-[13.5px] font-semibold text-[var(--muted-2)] lg:self-auto">
            <span className="h-[7px] w-[7px] rounded-full bg-[var(--forest-deep)]" aria-hidden="true" />
            {openCount} awaiting a first response
          </p>
        )}
      </header>

      {enquiriesLoading ? (
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 xl:gap-7">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-60 animate-pulse rounded-[24px] border border-[var(--line)] bg-[var(--surface-raised)]"
            />
          ))}
        </div>
      ) : enquiriesError ? (
        <div className="mt-12 rounded-[24px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-8 py-12 text-center">
          <p className="text-[18px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
            Unable to load enquiries
          </p>
          <p className="mx-auto mt-2 max-w-[440px] text-[14.5px] leading-[1.6] text-[var(--muted)]">
            {enquiriesError}
          </p>
          <button
            type="button"
            onClick={() => void refreshEnquiries()}
            className="mt-6 inline-flex h-[48px] items-center rounded-full bg-[var(--btn-bg)] px-7 text-[15px] font-semibold text-[var(--btn-fg)] transition duration-200 hover:scale-[1.02]"
          >
            Try again
          </button>
        </div>
      ) : enquiries.length > 0 ? (
        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 xl:gap-7">
          {enquiries.map((enquiry) => (
            <article
              key={enquiry.id}
              className={`group flex flex-col rounded-[24px] border bg-[var(--surface-raised)] p-6 transition-all duration-300 hover:-translate-y-[3px] hover:shadow-[0_26px_50px_-32px_rgba(20,42,32,0.5)] lg:p-7 ${
                enquiry.status === "New"
                  ? "border-[var(--badge)]"
                  : "border-[var(--line)]"
              }`}
            >
              {/* Student */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--badge)] text-[14px] font-extrabold text-[var(--badge-text)]">
                    {initials(enquiry.studentName)}
                  </span>
                  <h2 className="min-w-0 truncate text-[17px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                    {enquiry.studentName}
                  </h2>
                </div>

                <StatusPill kind="enquiry" value={enquiry.status} className="shrink-0" />
              </div>

              {/* Property */}
              <div className="mt-6 border-t border-[var(--line)] pt-5">
                <p className="text-[15.5px] font-bold text-[var(--ink)]">
                  {enquiry.propertyName}
                </p>
                <p className="mt-1.5 text-[13.5px] leading-[1.5] text-[var(--muted-2)]">
                  {enquiry.propertyLocality}
                  {enquiry.roomInterest ? ` · ${enquiry.roomInterest}` : ""}
                </p>
                <p className="mt-1.5 text-[13px] text-[var(--muted-2)]">
                  Enquiry sent {enquiry.date}
                </p>
              </div>

              {/* Actions */}
              <div className="mt-6 flex items-center gap-2.5 border-t border-[var(--line)] pt-5">
                {enquiry.studentPhone && (
                  <a
                    href={`tel:${enquiry.studentPhone.replace(/\s/g, "")}`}
                    aria-label={`Call ${enquiry.studentName}`}
                    className="grid h-11 w-11 place-items-center rounded-full border border-[var(--line-strong)] text-[var(--forest-deep)] transition-colors duration-200 hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                  >
                    <Phone size={17} strokeWidth={1.9} />
                  </a>
                )}
                {enquiry.studentEmail && (
                  <a
                    href={`mailto:${enquiry.studentEmail}`}
                    aria-label={`Email ${enquiry.studentName}`}
                    className="grid h-11 w-11 place-items-center rounded-full border border-[var(--line-strong)] text-[var(--forest-deep)] transition-colors duration-200 hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                  >
                    <Mail size={17} strokeWidth={1.9} />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedId(enquiry.id)}
                  className="group/link ml-auto inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-[var(--forest-deep)] transition-colors duration-200 hover:text-[var(--forest)]"
                >
                  View details
                  <ArrowRight
                    size={16}
                    strokeWidth={2.1}
                    className="transition-transform duration-300 group-hover/link:translate-x-1"
                  />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-12 rounded-[24px] border border-dashed border-[var(--line-strong)] px-8 py-16 text-center">
          <p className="text-[18px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
            No enquiries yet.
          </p>
          <p className="mx-auto mt-3 max-w-[420px] text-[15px] leading-[1.6] text-[var(--muted)]">
            Once your properties are published, student enquiries will appear here.
          </p>
          <Link
            to="/owner/properties"
            className="mt-7 inline-flex h-[50px] items-center rounded-full border border-[var(--line-strong)] px-7 text-[15.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
          >
            <ArrowLeft size={17} strokeWidth={2.1} className="mr-2" />
            Back to my properties
          </Link>
        </div>
      )}

      <EnquiryDetailDialog
        key={selected?.id ?? "none"}
        enquiry={selected}
        onClose={() => setSelectedId(null)}
        onStatusChange={updateEnquiryStatus}
      />
    </div>
  );
}
