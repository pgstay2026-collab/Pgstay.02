import { useState } from "react";
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  Clock3,
  Mail,
  MapPin,
  Phone,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useResidents } from "../components/residents/residentContext";
import { useStudent } from "../components/student/studentContext";
import { formatOrdinalDay, nextDueDate, paymentStatus } from "../lib/residents";

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const PAYMENT_TONE: Record<string, string> = {
  Paid: "bg-[var(--forest-deep)] text-[var(--btn-fg)]",
  Pending: "bg-[var(--badge)] text-[var(--badge-text)]",
  Overdue: "bg-[var(--danger)] text-white",
};

export default function StudentMyStay() {
  const { profile, stays } = useStudent();
  const {
    registrations,
    registrationsLoading,
    registrationsError,
    paymentsLoading,
    paymentsError,
    refreshRegistrations,
    refreshPayments,
    confirmRegistration,
    declineRegistration,
  } = useResidents();
  const [notice, setNotice] = useState<"confirmed" | "declined" | null>(null);
  const [responding, setResponding] = useState<"confirm" | "decline" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const mine = registrations.filter((item) => item.studentId === profile.studentId);
  const pending = mine.find((item) => item.status === "Pending");
  const confirmed = mine.find((item) => item.status === "Confirmed");
  const active = mine.find((item) => item.status === "Active");
  const stay = active ?? mine.find((item) => item.status === "Checked Out");

  const image = stay
    ? stays.find((item) => item.id === stay.propertyId)?.image ?? "/images/property-1.jpg"
    : null;

  const handleRespond = async (decision: "confirm" | "decline", id: string) => {
    if (responding) return;
    setResponding(decision);
    setActionError(null);
    const result =
      decision === "confirm"
        ? await confirmRegistration(id)
        : await declineRegistration(id);
    setResponding(null);
    if (!result.ok) {
      setActionError(result.error || "Unable to submit your response.");
      return;
    }
    setNotice(decision === "confirm" ? "confirmed" : "declined");
  };

  const paid = (stay?.payments ?? [])
    .filter((payment) => paymentStatus(payment) === "Paid")
    .reduce((total, payment) => total + payment.amount, 0);
  const due = (stay?.payments ?? [])
    .filter((payment) => paymentStatus(payment) !== "Paid")
    .reduce((total, payment) => total + payment.amount, 0);

  return (
    <div className="mx-auto w-full max-w-[1180px] px-[clamp(20px,5.46vw,72px)] pb-28 pt-12 lg:pt-16">
      <header>
        <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
          My Stay
        </span>
        <h1 className="mt-5 text-[clamp(28px,3vw,44px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
          Where you live.
        </h1>
        <p className="mt-4 max-w-[560px] text-[16.5px] leading-[1.6] text-[var(--muted)]">
          Your accommodation details and rent record, kept together.
        </p>
      </header>

      {registrationsLoading ? (
        <div className="mt-10 h-64 animate-pulse rounded-[26px] border border-[var(--line)] bg-[var(--surface-raised)]" />
      ) : registrationsError ? (
        <div className="mt-10 rounded-[24px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-8 py-12 text-center">
          <p className="text-[17px] font-bold text-[var(--ink)]">
            Unable to load your stay details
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
      ) : (
        <>
          {notice && (
            <div className="mt-8 flex items-start gap-3 rounded-[18px] bg-[var(--badge)]/60 p-5">
              {notice === "confirmed" ? (
                <Check size={19} strokeWidth={2.2} className="mt-[2px] shrink-0 text-[var(--forest-deep)]" />
              ) : (
                <Clock3 size={19} strokeWidth={2} className="mt-[2px] shrink-0 text-[var(--muted-2)]" />
              )}
              <p className="text-[14.5px] leading-[1.6] text-[var(--muted)]">
                {notice === "confirmed"
                  ? "Registration confirmed. Your property owner can now finalize your admission and assign the bed."
                  : "Registration declined. The property owner has been notified and the bed remains available."}
              </p>
            </div>
          )}

          {actionError && (
            <p
              role="alert"
              className="mt-6 rounded-[14px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-4 py-3 text-[13.5px] font-medium text-[var(--danger)]"
            >
              {actionError}
            </p>
          )}

      {/* Pending registration request */}
      {pending && (
        <section className="mt-10 rounded-[26px] border border-[var(--line)] bg-[var(--surface-raised)] p-7 lg:p-9">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--badge)] px-3 py-1.5 text-[12px] font-semibold text-[var(--badge-text)]">
              <Clock3 size={12.5} strokeWidth={2.1} />
              Awaiting your confirmation
            </span>
            <span className="text-[12.5px] text-[var(--muted-2)]">
              Sent {formatDate(pending.createdAt)}
            </span>
          </div>

          <h2 className="mt-5 text-[22px] font-extrabold tracking-[-0.03em] text-[var(--ink)]">
            {pending.propertyName}
          </h2>
          <p className="mt-2 flex items-center gap-1.5 text-[14.5px] text-[var(--muted-2)]">
            <MapPin size={15} strokeWidth={1.9} className="text-[var(--forest-deep)]" />
            {pending.propertyName} is managed by {pending.ownerName}
          </p>

          <dl className="mt-7 grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "Room / bed", value: `${pending.roomName} · Bed ${pending.bedLabel}` },
              { label: "Joining date", value: formatDate(pending.joiningDate) },
              { label: "Monthly rent", value: `₹${pending.monthlyRent.toLocaleString("en-IN")}` },
              {
                label: "Security deposit",
                value: `₹${pending.securityDeposit.toLocaleString("en-IN")}`,
              },
              { label: "Payment due", value: `${formatOrdinalDay(pending.dueDay)} of each month` },
              { label: "Owner", value: pending.ownerName },
            ].map((row) => (
              <div key={row.label}>
                <dt className="text-[12.5px] text-[var(--muted-2)]">{row.label}</dt>
                <dd className="mt-1 text-[15px] font-semibold text-[var(--ink)]">{row.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              disabled={responding !== null}
              onClick={() => void handleRespond("confirm", pending.id)}
              className="inline-flex h-[52px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[15.5px] font-semibold text-[var(--btn-fg)] shadow-[0_16px_30px_-18px_rgba(18,38,28,0.9)] transition duration-300 hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Check size={17} strokeWidth={2.4} />
              {responding === "confirm" ? "Confirming..." : "Confirm Registration"}
            </button>
            <button
              type="button"
              disabled={responding !== null}
              onClick={() => void handleRespond("decline", pending.id)}
              className="inline-flex h-[52px] items-center rounded-full border border-[var(--line-strong)] px-7 text-[15.5px] font-semibold text-[var(--muted)] transition-colors duration-200 hover:border-[var(--danger)] hover:text-[var(--danger)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {responding === "decline" ? "Declining..." : "Decline"}
            </button>
          </div>

          <p className="mt-5 text-[13px] leading-[1.6] text-[var(--muted-2)]">
            The bed is held for you until you respond. Declining releases it for another
            student.
          </p>
        </section>
      )}

      {/* Student-confirmed proposal awaiting owner finalization */}
      {confirmed && !pending && !stay && (
        <section className="mt-10 rounded-[26px] border border-[var(--line)] bg-[var(--surface-raised)] p-7 lg:p-9">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--forest-deep)] px-3 py-1.5 text-[12px] font-semibold text-[var(--btn-fg)]">
              <Check size={12.5} strokeWidth={2.4} />
              Confirmed — awaiting owner finalization
            </span>
            {confirmed.referenceCode && (
              <span className="text-[12.5px] text-[var(--muted-2)]">
                {confirmed.referenceCode}
              </span>
            )}
          </div>
          <h2 className="mt-5 text-[22px] font-extrabold tracking-[-0.03em] text-[var(--ink)]">
            {confirmed.propertyName}
          </h2>
          <dl className="mt-6 grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "Room / bed", value: `${confirmed.roomName} · Bed ${confirmed.bedLabel}` },
              { label: "Joining date", value: formatDate(confirmed.joiningDate) },
              { label: "Monthly rent", value: `₹${confirmed.monthlyRent.toLocaleString("en-IN")}` },
              { label: "Security deposit", value: `₹${confirmed.securityDeposit.toLocaleString("en-IN")}` },
            ].map((row) => (
              <div key={row.label}>
                <dt className="text-[12.5px] text-[var(--muted-2)]">{row.label}</dt>
                <dd className="mt-1 text-[15px] font-semibold text-[var(--ink)]">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* Active stay */}
      {stay && !pending && (
        <div className="mt-10 grid gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
          <section>
            <div className="overflow-hidden rounded-[24px] bg-[var(--badge)]">
              <img
                src={image ?? "/images/property-1.jpg"}
                alt={stay.propertyName}
                className="aspect-[16/10] w-full object-cover"
              />
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <h2 className="text-[22px] font-extrabold tracking-[-0.03em] text-[var(--ink)]">
                {stay.propertyName}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold ${
                  stay.status === "Active"
                    ? "bg-[var(--forest-deep)] text-[var(--btn-fg)]"
                    : "bg-[var(--line)] text-[var(--muted-2)]"
                }`}
              >
                {stay.status === "Active" ? "Active stay" : "Checked out"}
              </span>
            </div>

            <dl className="mt-6">
              {[
                { label: "Room / bed", value: `${stay.roomName} · Bed ${stay.bedLabel}` },
                { label: "Joining date", value: formatDate(stay.joiningDate) },
                ...(stay.status === "Checked Out" && stay.checkoutDate
                  ? [{ label: "Checked out", value: formatDate(stay.checkoutDate) }]
                  : []),
                { label: "Monthly rent", value: `₹${stay.monthlyRent.toLocaleString("en-IN")}` },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-baseline justify-between gap-6 border-b border-[var(--line)] py-4"
                >
                  <dt className="text-[13.5px] text-[var(--muted-2)]">{row.label}</dt>
                  <dd className="text-[14.5px] font-semibold text-[var(--ink)]">{row.value}</dd>
                </div>
              ))}
            </dl>

            {/* Owner contact */}
            {(stay.ownerPhone || stay.ownerEmail) && (
              <div className="mt-7">
                <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-[var(--forest-deep)]">
                  Property owner
                </p>
                <p className="mt-2.5 text-[15px] font-semibold text-[var(--ink)]">
                  {stay.ownerName}
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {stay.ownerPhone && (
                    <a
                      href={`tel:${stay.ownerPhone.replace(/\s/g, "")}`}
                      className="inline-flex h-[42px] items-center gap-2 rounded-full border border-[var(--line-strong)] px-5 text-[13.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                    >
                      <Phone size={15} strokeWidth={1.9} />
                      {stay.ownerPhone}
                    </a>
                  )}
                  {stay.ownerEmail && (
                    <a
                      href={`mailto:${stay.ownerEmail}`}
                      className="inline-flex h-[42px] items-center gap-2 rounded-full border border-[var(--line-strong)] px-5 text-[13.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                    >
                      <Mail size={15} strokeWidth={1.9} />
                      Email
                    </a>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Fees */}
          <section>
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
              Fees
            </h2>

            <div className="mt-6 grid grid-cols-2 gap-6">
              {[
                { label: "Monthly rent", value: `₹${stay.monthlyRent.toLocaleString("en-IN")}` },
                {
                  label: "Next due",
                  value: new Date(nextDueDate(stay.dueDay)).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                  }),
                },
                { label: "Paid", value: `₹${paid.toLocaleString("en-IN")}` },
                { label: "Pending", value: `₹${due.toLocaleString("en-IN")}` },
              ].map((row) => (
                <div key={row.label}>
                  <p className="text-[12.5px] text-[var(--muted-2)]">{row.label}</p>
                  <p className="mt-1 text-[19px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                    {row.value}
                  </p>
                </div>
              ))}
            </div>

            <p className="mt-5 flex items-start gap-2.5 text-[13px] leading-[1.6] text-[var(--muted-2)]">
              <Wallet size={15} strokeWidth={1.8} className="mt-[2px] shrink-0" />
              This is a record of your rent only. Payments are made directly to the
              property owner.
            </p>

            <div className="mt-8">
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
                Payment history
              </p>

              {paymentsLoading ? (
                <div className="mt-4 space-y-3">
                  {[1, 2].map((item) => (
                    <div
                      key={item}
                      className="h-14 animate-pulse rounded-[12px] border border-[var(--line)] bg-[var(--surface-raised)]"
                    />
                  ))}
                </div>
              ) : paymentsError ? (
                <div className="mt-4 rounded-[14px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 p-4">
                  <p className="text-[13.5px] font-medium text-[var(--danger)]">
                    {paymentsError}
                  </p>
                  <button
                    type="button"
                    onClick={() => void refreshPayments()}
                    className="mt-2 text-[13px] font-semibold text-[var(--forest-deep)] underline"
                  >
                    Try again
                  </button>
                </div>
              ) : stay.payments.length > 0 ? (
                <ul className="mt-4">
                  {stay.payments.map((payment) => {
                    const status = paymentStatus(payment);
                    return (
                      <li
                        key={payment.id}
                        className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] py-4 last:border-b-0"
                      >
                        <div>
                          <p className="text-[14.5px] font-semibold text-[var(--ink)]">
                            {payment.category ? `${payment.category} · ${payment.period}` : payment.period}
                          </p>
                          <p className="mt-1 text-[13px] text-[var(--muted-2)]">
                            ₹{payment.amount.toLocaleString("en-IN")} &middot;{" "}
                            {payment.paidDate
                              ? `received ${formatDate(payment.paidDate)}`
                              : payment.createdAt
                                ? `recorded ${formatDate(payment.createdAt)}`
                                : `due ${formatDate(payment.dueDate)}`}
                            {payment.method ? ` · ${payment.method}` : ""}
                            {payment.reference ? ` · Ref ${payment.reference}` : ""}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-semibold ${
                            PAYMENT_TONE[status]
                          }`}
                        >
                          {status}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-4 text-[14px] text-[var(--muted)]">
                  No payments recorded yet.
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* No stay at all */}
      {!stay && !pending && !confirmed && (
        <div className="mt-12 rounded-[24px] border border-dashed border-[var(--line-strong)] px-8 py-20 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
            <BedDouble size={22} strokeWidth={1.7} />
          </span>
          <p className="mt-6 text-[18px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
            No accommodation registered.
          </p>
          <p className="mx-auto mt-3 max-w-[430px] text-[15px] leading-[1.6] text-[var(--muted)]">
            Once a property owner registers you, your stay, room and rent record will
            appear here.
          </p>
          <Link
            to="/student/explore"
            className="mt-7 inline-flex h-[50px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[15.5px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
          >
            Explore stays
            <ArrowRight size={17} strokeWidth={2.2} />
          </Link>
        </div>
      )}

      {!stay && pending && (
        <p className="mt-8 flex items-center gap-2 text-[13.5px] text-[var(--muted-2)]">
          <CalendarDays size={15} strokeWidth={1.9} />
          Your stay details will appear here once the registration is confirmed.
        </p>
      )}
        </>
      )}
    </div>
  );
}
