import { useMemo, useState } from "react";
import { ArrowRight, Clock3, Search, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { useResidents } from "../components/residents/residentContext";
import { paymentStatus, type ResidentRegistration } from "../lib/residents";

type Filter = "All" | "Active" | "Confirmed" | "Pending" | "Checked Out";

function overallPaymentStatus(registration: ResidentRegistration): "Paid" | "Pending" | "Overdue" {
  const statuses = registration.payments.map(paymentStatus);
  if (statuses.includes("Overdue")) return "Overdue";
  if (statuses.includes("Pending")) return "Pending";
  if (statuses.length === 0) return "Pending";
  return "Paid";
}

const PAYMENT_TONE: Record<"Paid" | "Pending" | "Overdue", string> = {
  Paid: "bg-[var(--forest-deep)] text-[var(--btn-fg)]",
  Pending: "bg-[var(--badge)] text-[var(--badge-text)]",
  Overdue: "bg-[var(--danger)] text-white",
};

const STATUS_TONE: Record<string, string> = {
  Active: "bg-[var(--forest-deep)] text-[var(--btn-fg)]",
  Confirmed: "bg-[var(--forest-deep)] text-[var(--btn-fg)]",
  Pending: "bg-[var(--badge)] text-[var(--badge-text)]",
  Declined: "bg-[var(--danger)]/15 text-[var(--danger)]",
  "Checked Out": "bg-[var(--line)] text-[var(--muted-2)]",
};

export default function OwnerResidents() {
  const {
    registrations,
    registrationsLoading,
    registrationsError,
    refreshRegistrations,
  } = useResidents();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Filter>("All");

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return registrations.filter((registration) => {
      if (status !== "All" && registration.status !== status) return false;
      if (!term) return true;
      return [
        registration.studentName,
        registration.studentId,
        registration.propertyName,
        registration.roomName,
      ].some((value) => value.toLowerCase().includes(term));
    });
  }, [registrations, query, status]);

  return (
    <div className="mx-auto w-full max-w-[1448px] px-[clamp(20px,5.46vw,72px)] pb-28 pt-12 lg:pt-16">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[620px]">
          <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
            Residents
          </span>
          <h1 className="mt-5 text-[clamp(28px,3vw,44px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
            Who lives with you.
          </h1>
          <p className="mt-4 text-[16.5px] leading-[1.6] text-[var(--muted)]">
            Everyone registered at your properties, with bed assignments and payment
            standing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              size={17}
              strokeWidth={1.9}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted-2)]"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search residents"
              aria-label="Search residents"
              className="h-[46px] w-full rounded-full border border-[var(--line)] bg-[var(--surface-raised)] pl-11 pr-5 text-[14.5px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)] sm:w-[280px]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-full bg-[var(--badge)] p-1">
            {(["All", "Active", "Confirmed", "Pending", "Checked Out"] as Filter[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setStatus(option)}
                className={`rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors duration-300 ${
                  status === option
                    ? "bg-[var(--btn-bg)] text-[var(--btn-fg)]"
                    : "text-[var(--muted-2)] hover:text-[var(--ink)]"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="mt-10">
        {registrationsLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-20 animate-pulse rounded-[18px] border border-[var(--line)] bg-[var(--surface-raised)]"
              />
            ))}
          </div>
        ) : registrationsError ? (
          <div className="rounded-[24px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-8 py-12 text-center">
            <p className="text-[18px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
              Unable to load residents
            </p>
            <p className="mx-auto mt-2 max-w-[440px] text-[14.5px] leading-[1.6] text-[var(--muted)]">
              {registrationsError}
            </p>
            <button
              type="button"
              onClick={() => void refreshRegistrations()}
              className="mt-6 inline-flex h-[48px] items-center rounded-full bg-[var(--btn-bg)] px-7 text-[15px] font-semibold text-[var(--btn-fg)] transition duration-200 hover:scale-[1.02]"
            >
              Try again
            </button>
          </div>
        ) : rows.length > 0 ? (
          <div>
            {rows.map((registration) => (
              <Link
                key={registration.id}
                to={`/owner/residents/${registration.id}`}
                className="group flex flex-col gap-4 border-b border-[var(--line)] py-5 transition-colors duration-200 hover:bg-[var(--badge)]/25 sm:flex-row sm:items-center sm:gap-6"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <p className="text-[16px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                      {registration.studentName}
                    </p>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
                        STATUS_TONE[registration.status]
                      }`}
                    >
                      {registration.status === "Pending" && (
                        <Clock3 size={11.5} strokeWidth={2.2} />
                      )}
                      {registration.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13.5px] text-[var(--muted-2)]">
                    {registration.studentId} · {registration.propertyName} ·{" "}
                    {registration.roomName}, bed {registration.bedLabel}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-6 text-[13.5px] text-[var(--muted)]">
                  <span className="hidden sm:block">
                    Joined {new Date(registration.joiningDate).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                  <span className="font-semibold text-[var(--ink)]">
                    ₹{registration.monthlyRent.toLocaleString("en-IN")}
                    <span className="ml-1 font-normal text-[var(--muted-2)]">/mo</span>
                  </span>
                  <span
                    className={`rounded-full px-3 py-1.5 text-[11.5px] font-semibold ${
                      PAYMENT_TONE[overallPaymentStatus(registration)]
                    }`}
                  >
                    {overallPaymentStatus(registration)}
                  </span>
                  <ArrowRight
                    size={17}
                    strokeWidth={2}
                    className="text-[var(--forest-deep)] transition-transform duration-300 group-hover:translate-x-1"
                  />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-[24px] border border-dashed border-[var(--line-strong)] px-8 py-20 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
              <Users size={22} strokeWidth={1.7} />
            </span>
            <p className="mt-6 text-[18px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
              No residents found.
            </p>
            <p className="mx-auto mt-3 max-w-[420px] text-[15px] leading-[1.6] text-[var(--muted)]">
              {status === "All"
                ? "Scan a resident's PGStay ID to register your first resident."
                : "No residents match this filter right now."}
            </p>
            <Link
              to="/owner/scan"
              className="mt-7 inline-flex h-[50px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[15.5px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
            >
              Scan Student ID
              <ArrowRight size={17} strokeWidth={2.2} />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
