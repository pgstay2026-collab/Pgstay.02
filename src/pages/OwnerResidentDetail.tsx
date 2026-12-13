import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Banknote,
  Check,
  Clock3,
  LogOut,
  Pencil,
  Plus,
  Wallet,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import CheckoutDialog from "../components/owner/CheckoutDialog";
import { useOwner } from "../components/owner/ownerContext";
import { useResidents } from "../components/residents/residentContext";
import {
  formatOrdinalDay,
  nextDueDate,
  paymentStatus,
  periodLabel,
  type PaymentCategory,
  type PaymentMethod,
  type PaymentStatus,
  type ResidentRegistration,
} from "../lib/residents";

const inputClass =
  "h-[50px] w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface-raised)] px-4 text-[14.5px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]";

const labelClass = "block text-[12.5px] font-semibold tracking-[0.02em] text-[var(--muted-2)]";

const METHODS: PaymentMethod[] = ["Cash", "Bank transfer", "UPI"];
const CATEGORIES: PaymentCategory[] = ["Rent", "Security Deposit", "Other"];
const PAYMENT_STATUSES: PaymentStatus[] = ["Paid", "Pending", "Overdue"];

const PAYMENT_TONE: Record<string, string> = {
  Paid: "bg-[var(--forest-deep)] text-[var(--btn-fg)]",
  Pending: "bg-[var(--badge)] text-[var(--badge-text)]",
  Overdue: "bg-[var(--danger)] text-white",
};

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function OwnerResidentDetail() {
  const { id } = useParams();
  const { registrations, registrationsLoading } = useResidents();
  const registration = registrations.find((item) => item.id === id);

  if (registrationsLoading && !registration) {
    return (
      <div className="mx-auto max-w-[1180px] px-[clamp(20px,5.46vw,72px)] py-16">
        <div className="h-48 animate-pulse rounded-[24px] border border-[var(--line)] bg-[var(--surface-raised)]" />
      </div>
    );
  }

  if (!registration) {
    return (
      <div className="mx-auto max-w-[720px] px-[clamp(20px,5.46vw,72px)] py-24 text-center">
        <h1 className="text-[clamp(24px,2.6vw,36px)] font-extrabold tracking-[-0.035em] text-[var(--ink)]">
          Resident record not found.
        </h1>
        <Link
          to="/owner/residents"
          className="mt-7 inline-flex h-[52px] items-center rounded-full bg-[var(--btn-bg)] px-8 text-[16px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
        >
          Back to residents
        </Link>
      </div>
    );
  }

  return <OwnerResidentDetailContent key={registration.id} registration={registration} />;
}

function OwnerResidentDetailContent({
  registration,
}: {
  registration: ResidentRegistration;
}) {
  const {
    updateResident,
    recordPayment,
    checkoutResident,
    finalizeRegistration,
    paymentsLoading,
    paymentsError,
    refreshPayments,
  } = useResidents();
  const { refreshProperties } = useOwner();
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState<string | null>(null);

  const [rent, setRent] = useState(registration.monthlyRent);
  const [dueDay, setDueDay] = useState(registration.dueDay);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  const [recording, setRecording] = useState(false);
  const [recordingSubmitting, setRecordingSubmitting] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState<string | null>(null);
  const [amount, setAmount] = useState(registration.monthlyRent);
  const [paidOn, setPaidOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<PaymentMethod>("Cash");
  const [category, setCategory] = useState<PaymentCategory>("Rent");
  const [period, setPeriod] = useState(() => periodLabel(new Date()));
  const [payStatus, setPayStatus] = useState<PaymentStatus>("Paid");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const isActive = registration.status === "Active";
  const isPending = registration.status === "Pending";
  const isConfirmed = registration.status === "Confirmed";

  const handleFinalize = async () => {
    if (finalizing) return;
    setFinalizing(true);
    setFinalizeError(null);
    const result = await finalizeRegistration(registration.id);
    if (!result.ok) {
      setFinalizing(false);
      setFinalizeError(result.error || "Unable to finalize admission.");
      return;
    }
    await refreshProperties();
    setFinalizing(false);
  };

  const paid = registration.payments
    .filter((payment) => paymentStatus(payment) === "Paid")
    .reduce((total, payment) => total + payment.amount, 0);
  const outstanding = registration.payments
    .filter((payment) => paymentStatus(payment) !== "Paid")
    .reduce((total, payment) => total + payment.amount, 0);

  const handleSave = () => {
    updateResident(registration.id, { monthlyRent: rent, dueDay });
    setEditing(false);
    setSaved(true);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSaved(false), 2400);
  };

  const handlePayment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (recordingSubmitting || amount <= 0) return;
    if (payStatus === "Paid" && !paidOn) {
      setPaymentError("Payment date is required for Paid entries.");
      return;
    }

    setRecordingSubmitting(true);
    setPaymentError(null);
    setPaymentSuccess(null);

    const result = await recordPayment(registration.id, {
      amount,
      date: paidOn || undefined,
      method,
      category,
      period,
      reference,
      notes,
      status: payStatus,
    });

    setRecordingSubmitting(false);

    if (!result.ok) {
      setPaymentError(result.error || "Unable to record payment.");
      return;
    }

    setReference("");
    setNotes("");
    setRecording(false);
    setPaymentSuccess("Payment recorded.");
  };

  const initials = registration.studentName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");

  return (
    <div className="mx-auto w-full max-w-[1180px] px-[clamp(20px,5.46vw,72px)] pb-28 pt-8 lg:pt-10">
      <Link
        to="/owner/residents"
        className="group inline-flex items-center gap-2 text-[14px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
      >
        <ArrowLeft
          size={16}
          strokeWidth={2}
          className="transition-transform duration-300 group-hover:-translate-x-1"
        />
        Residents
      </Link>

      {/* Resident header */}
      <header className="mt-6 flex flex-col gap-6 border-b border-[var(--line)] pb-8 sm:flex-row sm:items-center sm:justify-between sm:gap-10">
        <div className="flex min-w-0 items-center gap-5">
          <span className="grid h-[62px] w-[62px] shrink-0 place-items-center rounded-full bg-[var(--badge)] text-[19px] font-extrabold tracking-[-0.02em] text-[var(--badge-text)]">
            {initials}
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="truncate text-[clamp(23px,2.5vw,34px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
                {registration.studentName}
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--badge)] px-3 py-1.5 text-[12px] font-semibold text-[var(--badge-text)]">
                {isPending && <Clock3 size={12} strokeWidth={2.2} />}
                {registration.status}
              </span>
            </div>
            <p className="mt-2 truncate text-[14px] text-[var(--muted-2)]">
              {registration.studentId}
              <span className="mx-2 text-[var(--line-strong)]">·</span>
              {registration.college}
            </p>
          </div>
        </div>

        {isActive && (
          <button
            type="button"
            onClick={() => setCheckoutOpen(true)}
            className="inline-flex h-[44px] w-fit shrink-0 items-center gap-2 rounded-full border border-[var(--line)] px-5 text-[13.5px] font-semibold text-[var(--muted-2)] transition-colors duration-200 hover:border-[var(--danger)] hover:text-[var(--danger)]"
          >
            <LogOut size={15} strokeWidth={1.9} />
            Process checkout
          </button>
        )}
      </header>

      {registration.status === "Checked Out" && (
        <div className="mt-8 flex items-start gap-3 rounded-[18px] bg-[var(--badge)]/40 px-5 py-4">
          <p className="text-[13.5px] leading-[1.6] text-[var(--muted)]">
            <span className="font-semibold text-[var(--ink)]">Stay closed.</span>{" "}
            {registration.checkoutDate
              ? `Checked out on ${formatDate(registration.checkoutDate)}.`
              : "This resident has left."}
            {registration.checkoutNote ? ` ${registration.checkoutNote}` : ""} The record and
            payment history are kept.
          </p>
        </div>
      )}

      {isPending && (
        <div className="mt-8 flex items-start gap-3 rounded-[18px] bg-[var(--badge)]/50 px-5 py-4">
          <Clock3 size={18} strokeWidth={1.8} className="mt-[2px] shrink-0 text-[var(--forest-deep)]" />
          <p className="text-[13.5px] leading-[1.6] text-[var(--muted)]">
            This registration is awaiting the student&rsquo;s confirmation. The bed is held
            but stays unoccupied, and no rent is due until they accept.
          </p>
        </div>
      )}

      {isConfirmed && (
        <div className="mt-8 rounded-[18px] border border-[var(--forest-deep)]/25 bg-[var(--badge)]/50 px-5 py-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[14.5px] font-bold text-[var(--ink)]">
                Student confirmed — ready to finalize
              </p>
              <p className="mt-1 text-[13.5px] leading-[1.6] text-[var(--muted)]">
                The student has accepted this registration. Finalizing creates their active stay
                and marks Bed {registration.bedLabel} as Occupied.
              </p>
            </div>
            <button
              type="button"
              disabled={finalizing}
              onClick={() => void handleFinalize()}
              className="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-full bg-[var(--btn-bg)] px-6 text-[14px] font-semibold text-[var(--btn-fg)] transition duration-200 hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Check size={16} strokeWidth={2.3} />
              {finalizing ? "Finalizing..." : "Finalize & Occupy Bed"}
            </button>
          </div>
          {finalizeError && (
            <p role="alert" className="mt-3 text-[13px] font-medium text-[var(--danger)]">
              {finalizeError}
            </p>
          )}
        </div>
      )}

      <div className="mt-12 grid gap-14 lg:grid-cols-[minmax(0,1fr)_368px] lg:gap-16">
        {/* Accommodation + payment history */}
        <div>
          <section>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
                Accommodation
              </h2>

              {isActive &&
                (editing ? (
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={handleSave}
                      className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
                    >
                      <Check size={14} strokeWidth={2.6} />
                      Save changes
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="text-[13.5px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--muted-2)] transition-colors duration-200 hover:text-[var(--forest-deep)]"
                  >
                    <Pencil size={13} strokeWidth={2} />
                    Edit rent & due date
                  </button>
                ))}
            </div>

            {saved && (
              <p className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--forest-deep)]">
                <Check size={14} strokeWidth={2.6} />
                Changes saved
              </p>
            )}

            {/* Read-only information */}
            <dl className="mt-6 grid gap-x-10 gap-y-7 sm:grid-cols-2">
              {[
                { label: "Property", value: registration.propertyName },
                {
                  label: "Room & bed",
                  value: `${registration.roomName} · Bed ${registration.bedLabel}`,
                },
                { label: "Joining date", value: formatDate(registration.joiningDate) },
                {
                  label: "Rent due",
                  value: `${formatOrdinalDay(registration.dueDay)} of each month`,
                },
              ].map((row) => (
                <div key={row.label}>
                  <dt className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-2)]">
                    {row.label}
                  </dt>
                  <dd className="mt-2 text-[16px] font-semibold text-[var(--ink)]">{row.value}</dd>
                </div>
              ))}
            </dl>

            {/* Editable information — revealed on request */}
            {editing ? (
              <div className="mt-8 grid gap-5 rounded-[20px] border border-[var(--line)] p-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="resident-rent" className={labelClass}>
                    Monthly rent
                  </label>
                  <input
                    id="resident-rent"
                    type="number"
                    min={0}
                    value={rent || ""}
                    onChange={(event) => setRent(Number(event.target.value))}
                    className={`mt-2 ${inputClass}`}
                  />
                </div>

                <div>
                  <label htmlFor="resident-due" className={labelClass}>
                    Rent due on
                  </label>
                  <select
                    id="resident-due"
                    value={dueDay}
                    onChange={(event) => setDueDay(Number(event.target.value))}
                    className={`mt-2 ${inputClass}`}
                  >
                    {Array.from({ length: 28 }, (_, index) => index + 1).map((day) => (
                      <option key={day} value={day}>
                        {day}th of each month
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="mt-8">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-2)]">
                  Monthly rent
                </p>
                <p className="mt-2 text-[22px] font-extrabold tracking-[-0.025em] text-[var(--ink)]">
                  ₹{registration.monthlyRent.toLocaleString("en-IN")}
                  <span className="ml-1.5 text-[14px] font-medium text-[var(--muted-2)]">
                    per month
                  </span>
                </p>
              </div>
            )}
          </section>

          {/* Payment history */}
          <section className="mt-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
                Payment history
              </h2>
              <p className="text-[13px] text-[var(--muted-2)]">
                {registration.payments.length}{" "}
                {registration.payments.length === 1 ? "record" : "records"}
              </p>
            </div>

            {paymentsLoading ? (
              <div className="mt-6 space-y-3">
                {[1, 2].map((item) => (
                  <div
                    key={item}
                    className="h-16 animate-pulse rounded-[14px] border border-[var(--line)] bg-[var(--surface-raised)]"
                  />
                ))}
              </div>
            ) : paymentsError ? (
              <div className="mt-6 rounded-[18px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 p-5">
                <p className="text-[14px] font-semibold text-[var(--danger)]">
                  {paymentsError}
                </p>
                <button
                  type="button"
                  onClick={() => void refreshPayments()}
                  className="mt-3 text-[13.5px] font-semibold text-[var(--forest-deep)] underline"
                >
                  Try again
                </button>
              </div>
            ) : registration.payments.length > 0 ? (
              <ul className="mt-6">
                {registration.payments.map((payment) => {
                  const status = paymentStatus(payment);
                  return (
                    <li
                      key={payment.id}
                      className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-[var(--line)] py-5 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <p className="text-[15px] font-bold text-[var(--ink)]">
                            {payment.category ? `${payment.category} · ${payment.period}` : payment.period}
                          </p>
                          <p className="text-[15px] font-semibold text-[var(--ink)]">
                            ₹{payment.amount.toLocaleString("en-IN")}
                          </p>
                        </div>
                        <p className="mt-1.5 text-[13px] text-[var(--muted-2)]">
                          {payment.paidDate
                            ? `Received ${formatDate(payment.paidDate)}`
                            : payment.createdAt
                              ? `Recorded ${formatDate(payment.createdAt)}`
                              : `Due ${formatDate(payment.dueDate)}`}
                          {payment.method ? ` · ${payment.method}` : ""}
                        </p>
                        {payment.reference && (
                          <p className="mt-1 text-[13px] text-[var(--muted)]">
                            Ref: {payment.reference}
                          </p>
                        )}
                        {payment.notes && (
                          <p className="mt-1 text-[12.5px] text-[var(--muted-2)]">
                            {payment.notes}
                          </p>
                        )}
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
              <p className="mt-5 flex items-center gap-2 text-[14.5px] text-[var(--muted)]">
                <Wallet size={16} strokeWidth={1.8} className="text-[var(--muted-2)]" />
                No payments recorded yet.
              </p>
            )}
          </section>
        </div>

        {/* Fee overview + recording */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <section>
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
              Fee overview
            </h2>

            <dl className="mt-6">
              {[
                {
                  label: "Monthly rent",
                  value: `₹${registration.monthlyRent.toLocaleString("en-IN")}`,
                  emphasis: true,
                },
                {
                  label: "Security deposit",
                  value: `₹${registration.securityDeposit.toLocaleString("en-IN")}`,
                },
                {
                  label: "Next due",
                  value: new Date(nextDueDate(registration.dueDay)).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  }),
                },
                {
                  label: "Outstanding",
                  value: `₹${outstanding.toLocaleString("en-IN")}`,
                  emphasis: outstanding > 0,
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-baseline justify-between gap-6 border-b border-[var(--line)] py-3.5 last:border-b-0"
                >
                  <dt className="text-[13.5px] text-[var(--muted-2)]">{row.label}</dt>
                  <dd
                    className={`text-[15px] font-semibold ${
                      row.emphasis ? "text-[var(--ink)]" : "text-[var(--muted)]"
                    }`}
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="mt-4 text-[12.5px] leading-[1.55] text-[var(--muted-2)]">
              {paid > 0
                ? `₹${paid.toLocaleString("en-IN")} collected to date. `
                : ""}
              Record-keeping only — payments are collected directly by the resident.
            </p>
          </section>

          {/* Record a payment — expands on demand */}
          {isActive && (
            <section className="mt-10">
              {paymentSuccess && !recording && (
                <p className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--forest-deep)]">
                  <Check size={14} strokeWidth={2.6} />
                  {paymentSuccess}
                </p>
              )}

              {!recording ? (
                <button
                  type="button"
                  onClick={() => {
                    setPaymentError(null);
                    setPaymentSuccess(null);
                    setRecording(true);
                  }}
                  className="inline-flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[15.5px] font-semibold text-[var(--btn-fg)] shadow-[0_16px_30px_-18px_rgba(18,38,28,0.9)] transition duration-300 hover:scale-[1.02]"
                >
                  <Plus size={17} strokeWidth={2.3} />
                  Record a payment
                </button>
              ) : (
                <form
                  onSubmit={(event) => void handlePayment(event)}
                  className="rounded-[20px] border border-[var(--line)] p-5"
                >
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
                      New payment
                    </p>
                    <button
                      type="button"
                      disabled={recordingSubmitting}
                      onClick={() => setRecording(false)}
                      className="text-[13px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)] disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                    <div>
                      <label htmlFor="pay-amount" className={labelClass}>
                        Amount
                      </label>
                      <input
                        id="pay-amount"
                        type="number"
                        min={1}
                        required
                        value={amount || ""}
                        onChange={(event) => setAmount(Number(event.target.value))}
                        className={`mt-2 ${inputClass}`}
                      />
                    </div>

                    <div>
                      <label htmlFor="pay-status" className={labelClass}>
                        Status
                      </label>
                      <select
                        id="pay-status"
                        value={payStatus}
                        onChange={(event) => setPayStatus(event.target.value as PaymentStatus)}
                        className={`mt-2 ${inputClass}`}
                      >
                        {PAYMENT_STATUSES.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="pay-date" className={labelClass}>
                        {payStatus === "Paid" ? "Payment date" : "Payment date (optional)"}
                      </label>
                      <input
                        id="pay-date"
                        type="date"
                        required={payStatus === "Paid"}
                        value={paidOn}
                        onChange={(event) => setPaidOn(event.target.value)}
                        className={`mt-2 ${inputClass}`}
                      />
                    </div>

                    <div>
                      <label htmlFor="pay-method" className={labelClass}>
                        Method
                      </label>
                      <select
                        id="pay-method"
                        value={method}
                        onChange={(event) => setMethod(event.target.value as PaymentMethod)}
                        className={`mt-2 ${inputClass}`}
                      >
                        {METHODS.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="pay-category" className={labelClass}>
                        Category
                      </label>
                      <select
                        id="pay-category"
                        value={category}
                        onChange={(event) => setCategory(event.target.value as PaymentCategory)}
                        className={`mt-2 ${inputClass}`}
                      >
                        {CATEGORIES.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="pay-period" className={labelClass}>
                        Period (optional)
                      </label>
                      <input
                        id="pay-period"
                        value={period}
                        onChange={(event) => setPeriod(event.target.value)}
                        placeholder="e.g. Jan 2027"
                        className={`mt-2 ${inputClass}`}
                      />
                    </div>

                    <div>
                      <label htmlFor="pay-reference" className={labelClass}>
                        Reference (optional)
                      </label>
                      <input
                        id="pay-reference"
                        value={reference}
                        onChange={(event) => setReference(event.target.value)}
                        placeholder="Transaction or receipt ID"
                        className={`mt-2 ${inputClass}`}
                      />
                    </div>

                    <div>
                      <label htmlFor="pay-notes" className={labelClass}>
                        Notes (optional)
                      </label>
                      <input
                        id="pay-notes"
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        placeholder="Internal note"
                        className={`mt-2 ${inputClass}`}
                      />
                    </div>
                  </div>

                  {paymentError && (
                    <p
                      role="alert"
                      className="mt-4 rounded-[12px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-3.5 py-2.5 text-[13px] font-medium text-[var(--danger)]"
                    >
                      {paymentError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={
                      recordingSubmitting || amount <= 0 || (payStatus === "Paid" && !paidOn)
                    }
                    className="mt-5 inline-flex h-[48px] w-full items-center justify-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-6 text-[14.5px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
                  >
                    <Banknote size={16} strokeWidth={2} />
                    {recordingSubmitting ? "Recording..." : "Record payment"}
                  </button>
                </form>
              )}
            </section>
          )}
        </aside>
      </div>

      <CheckoutDialog
        open={checkoutOpen}
        residentName={registration.studentName}
        propertyName={registration.propertyName}
        onClose={() => setCheckoutOpen(false)}
        onConfirm={async (details) => {
          const result = await checkoutResident(registration.id, details);
          if (result.ok) {
            await refreshProperties();
          }
          return result;
        }}
      />
    </div>
  );
}
