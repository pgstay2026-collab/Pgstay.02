import { ArrowRight, MessageCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { useStudent } from "../components/student/studentContext";
import type { EnquiryStatus } from "../lib/studentData";

const STATUS_TONE: Record<EnquiryStatus, string> = {
  New: "bg-[var(--badge)] text-[var(--badge-text)]",
  "Awaiting Response": "bg-[var(--badge)] text-[var(--badge-text)]",
  Contacted: "bg-[var(--btn-bg)] text-[var(--btn-fg)]",
  "Visit Scheduled": "bg-[var(--btn-bg)] text-[var(--btn-fg)]",
  Converted: "bg-[var(--forest-deep)] text-[var(--btn-fg)]",
  Closed: "bg-[var(--line)]/70 text-[var(--muted-2)]",
};

export default function StudentEnquiries() {
  const { enquiries, enquiriesLoading, enquiriesError, refreshEnquiries } = useStudent();

  return (
    <div className="mx-auto w-full max-w-[1080px] px-[clamp(20px,5.46vw,72px)] pb-24 pt-12 lg:pt-16">
      <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
        My Enquiries
      </span>
      <h1 className="mt-5 text-[clamp(28px,2.9vw,42px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
        Conversations with owners.
      </h1>
      <p className="mt-4 max-w-[560px] text-[17px] leading-[1.6] text-[var(--muted)]">
        Every stay you enquire about, with status updates in one place.
      </p>

      {enquiriesLoading ? (
        <div className="mt-12 space-y-6">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse rounded-[24px] border border-[var(--line)] bg-[var(--surface-raised)]"
            />
          ))}
        </div>
      ) : enquiriesError ? (
        <div className="mt-12 rounded-[24px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-8 py-12 text-center">
          <p className="text-[17px] font-bold text-[var(--ink)]">
            Unable to load your enquiries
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
        <div className="mt-12">
          {enquiries.map((enquiry) => (
            <article
              key={enquiry.id}
              className="group flex flex-col gap-5 border-t border-[var(--line)] py-7 sm:flex-row sm:items-center sm:gap-7"
            >
              <div className="w-full shrink-0 overflow-hidden rounded-[18px] bg-[var(--badge)] sm:w-[132px]">
                <img
                  src={enquiry.image}
                  alt={enquiry.stayName}
                  loading="lazy"
                  className="aspect-[4/5] w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.05]"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <h2 className="text-[19px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                    {enquiry.stayName}
                  </h2>
                  <span
                    className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold ${
                      STATUS_TONE[enquiry.status]
                    }`}
                  >
                    {enquiry.status}
                  </span>
                </div>

                <p className="mt-2 text-[14.5px] text-[var(--muted-2)]">
                  {enquiry.locality} &middot; Enquiry sent {enquiry.sentOn}
                  {enquiry.roomInterest ? ` · ${enquiry.roomInterest}` : ""}
                  {enquiry.enquiryCode ? ` · ${enquiry.enquiryCode}` : ""}
                </p>

                <p className="mt-3 max-w-[520px] text-[15px] leading-[1.6] text-[var(--muted)]">
                  {enquiry.note}
                </p>
              </div>

              <Link
                to={`/student/stay/${enquiry.stayId}`}
                className="inline-flex shrink-0 items-center gap-2 self-start text-[15px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)] sm:self-center"
              >
                <MessageCircle size={17} strokeWidth={1.9} />
                View stay
                <ArrowRight
                  size={17}
                  strokeWidth={2.1}
                  className="transition-transform duration-300 group-hover:translate-x-1.5"
                />
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-12 rounded-[24px] border border-dashed border-[var(--line-strong)] px-8 py-16 text-center">
          <p className="text-[17px] font-bold text-[var(--ink)]">No enquiries yet.</p>
          <p className="mx-auto mt-3 max-w-[420px] text-[15px] leading-[1.6] text-[var(--muted)]">
            When you find a stay you like, send an enquiry and the owner will reply here.
          </p>
          <Link
            to="/student/explore"
            className="mt-7 inline-flex h-[48px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[15px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
          >
            Explore stays
            <ArrowRight size={17} strokeWidth={2.2} />
          </Link>
        </div>
      )}
    </div>
  );
}
