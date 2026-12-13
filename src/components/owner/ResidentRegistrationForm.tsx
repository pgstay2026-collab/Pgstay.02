import { useMemo, useState } from "react";
import { CalendarDays, Check, ShieldCheck } from "lucide-react";
import { useOwner } from "./ownerContext";
import { useResidents } from "../residents/residentContext";
import { formatOrdinalDay, type ResidentRegistration } from "../../lib/residents";

export interface ValidatedStudentIdentity {
  token: string;
  studentRecordId: string;
  studentId: string;
  studentName: string;
  college: string;
}

interface ResidentRegistrationFormProps {
  identity: ValidatedStudentIdentity;
  onCreated: (registration: ResidentRegistration) => void;
}

const inputClass =
  "h-[52px] w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface-raised)] px-4 text-[15px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]";

const labelClass = "block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]";

export default function ResidentRegistrationForm({
  identity,
  onCreated,
}: ResidentRegistrationFormProps) {
  const { properties, profile: ownerProfile } = useOwner();
  const { createRegistration, registrations } = useResidents();

  const verifiedProperties = useMemo(
    () => properties.filter((property) => property.verification === "Verified"),
    [properties]
  );

  const [propertyId, setPropertyId] = useState(verifiedProperties[0]?.id ?? "");
  const property = verifiedProperties.find((item) => item.id === propertyId);

  const availableBeds = useMemo(() => {
    if (!property) return [];
    return property.rooms.flatMap((room) =>
      room.beds
        .filter((bed) => bed.status === "Available")
        .map((bed) => ({ room, bed }))
    );
  }, [property]);

  const [roomId, setRoomId] = useState("");
  const [bedId, setBedId] = useState("");
  const [joiningDate, setJoiningDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [monthlyRent, setMonthlyRent] = useState(
    () => verifiedProperties[0]?.rooms[0]?.rent ?? 0
  );
  const [securityDeposit, setSecurityDeposit] = useState(
    () => (verifiedProperties[0]?.rooms[0]?.rent ?? 0) * 2
  );
  const [dueDay, setDueDay] = useState(5);

  const selectedRoom = property?.rooms.find((room) => room.id === roomId);
  const selectedBed = availableBeds.find((entry) => entry.bed.id === bedId);

  const handleProperty = (id: string) => {
    setPropertyId(id);
    setRoomId("");
    setBedId("");
    const next = verifiedProperties.find((item) => item.id === id);
    const rent = next?.rooms[0]?.rent ?? 0;
    setMonthlyRent(rent);
    setSecurityDeposit(rent * 2);
  };

  const handleRoom = (id: string) => {
    setRoomId(id);
    setBedId("");
    const room = property?.rooms.find((item) => item.id === id);
    if (room) {
      setMonthlyRent(room.rent);
      setSecurityDeposit(room.rent * 2);
    }
  };

  const alreadyRegistered = registrations.some(
    (registration) =>
      registration.studentId === identity.studentId && registration.status !== "Checked Out"
  );

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const canSubmit = Boolean(
    property && selectedRoom && selectedBed && joiningDate && monthlyRent > 0 && !submitting
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || !property || !selectedRoom || !selectedBed) return;

    setSubmitting(true);
    setSubmitError(null);

    const result = await createRegistration({
      token: identity.token,
      studentRecordId: identity.studentRecordId,
      studentId: identity.studentId,
      studentName: identity.studentName,
      college: identity.college,
      propertyId: property.id,
      propertyName: property.name,
      ownerName: ownerProfile.name,
      ownerPhone: ownerProfile.contactNumber,
      ownerEmail: ownerProfile.email,
      roomId: selectedRoom.id,
      roomName: selectedRoom.name,
      bedId: selectedBed.bed.id,
      bedLabel: selectedBed.bed.label,
      joiningDate,
      monthlyRent,
      securityDeposit,
      dueDay,
    });

    setSubmitting(false);

    if (!result.ok || !result.registration) {
      setSubmitError(result.error || "Unable to send registration request.");
      return;
    }

    onCreated(result.registration);
  };

  if (verifiedProperties.length === 0) {
    return (
      <p className="rounded-[18px] border border-dashed border-[var(--line-strong)] px-6 py-10 text-center text-[14.5px] text-[var(--muted)]">
        You need at least one verified property before you can register a resident.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="space-y-6">
        <div>
          <label htmlFor="reg-property" className={labelClass}>
            Verified property
          </label>
          <select
            id="reg-property"
            value={propertyId}
            onChange={(event) => handleProperty(event.target.value)}
            className={`mt-2.5 ${inputClass}`}
          >
            {verifiedProperties.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} — {item.locality}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-room" className={labelClass}>
              Room
            </label>
            <select
              id="reg-room"
              value={roomId}
              onChange={(event) => handleRoom(event.target.value)}
              className={`mt-2.5 ${inputClass}`}
            >
              <option value="">Select a room</option>
              {property?.rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name} · {room.type} · ₹{room.rent.toLocaleString("en-IN")}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="reg-bed" className={labelClass}>
              Available bed
            </label>
            <select
              id="reg-bed"
              value={bedId}
              onChange={(event) => setBedId(event.target.value)}
              disabled={!roomId}
              className={`mt-2.5 ${inputClass} disabled:opacity-55`}
            >
              <option value="">Select a bed</option>
              {availableBeds
                .filter((entry) => entry.room.id === roomId)
                .map((entry) => (
                  <option key={entry.bed.id} value={entry.bed.id}>
                    Bed {entry.bed.label}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="reg-joining" className={labelClass}>
            Joining date
          </label>
          <input
            id="reg-joining"
            type="date"
            value={joiningDate}
            onChange={(event) => setJoiningDate(event.target.value)}
            className={`mt-2.5 ${inputClass}`}
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <label htmlFor="reg-rent" className={labelClass}>
              Monthly rent
            </label>
            <input
              id="reg-rent"
              type="number"
              min={0}
              value={monthlyRent || ""}
              onChange={(event) => {
                const rent = Number(event.target.value);
                setMonthlyRent(rent);
                setSecurityDeposit(rent * 2);
              }}
              placeholder="7400"
              className={`mt-2.5 ${inputClass}`}
            />
          </div>

          <div>
            <label htmlFor="reg-deposit" className={labelClass}>
              Security deposit
            </label>
            <input
              id="reg-deposit"
              type="number"
              min={0}
              value={securityDeposit || ""}
              onChange={(event) => setSecurityDeposit(Number(event.target.value))}
              placeholder="14800"
              className={`mt-2.5 ${inputClass}`}
            />
          </div>

          <div>
            <label htmlFor="reg-due" className={labelClass}>
              Rent due on
            </label>
            <select
              id="reg-due"
              value={dueDay}
              onChange={(event) => setDueDay(Number(event.target.value))}
              className={`mt-2.5 ${inputClass}`}
            >
              {Array.from({ length: 28 }, (_, index) => index + 1).map((day) => (
                <option key={day} value={day}>
                  {formatOrdinalDay(day)} of each month
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="mt-8 rounded-[18px] border border-[var(--line)] p-5">
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
          Registration summary
        </p>
        <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {[
            { label: "Resident", value: identity.studentName },
            { label: "Student ID", value: identity.studentId },
            { label: "Property", value: property?.name ?? "—" },
            { label: "Room / bed", value: selectedRoom ? `${selectedRoom.name} · Bed ${selectedBed?.bed.label}` : "—" },
            { label: "Joining date", value: joiningDate || "—" },
            { label: "Monthly rent", value: monthlyRent ? `₹${monthlyRent.toLocaleString("en-IN")}` : "—" },
            { label: "Security deposit", value: securityDeposit ? `₹${securityDeposit.toLocaleString("en-IN")}` : "—" },
            { label: "Rent due", value: `${formatOrdinalDay(dueDay)} of each month` },
          ].map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-4 border-b border-[var(--line)] pb-2.5 sm:block">
              <dt className="text-[12.5px] text-[var(--muted-2)]">{row.label}</dt>
              <dd className="text-[14.5px] font-semibold text-[var(--ink)] sm:mt-1">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {alreadyRegistered && (
        <p className="mt-6 flex items-start gap-2.5 rounded-[16px] bg-[var(--badge)]/50 p-4 text-[13.5px] leading-[1.6] text-[var(--muted)]">
          <ShieldCheck size={17} strokeWidth={1.8} className="mt-[2px] shrink-0 text-[var(--forest-deep)]" />
          This student already has an open registration with you. Creating another request
          keeps the earlier one active until it is resolved.
        </p>
      )}

      {submitError && (
        <p
          role="alert"
          className="mt-6 rounded-[14px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-4 py-3 text-[13.5px] font-medium text-[var(--danger)]"
        >
          {submitError}
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-5">
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex h-[52px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[15.5px] font-semibold text-[var(--btn-fg)] shadow-[0_16px_30px_-18px_rgba(18,38,28,0.9)] transition duration-300 hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
        >
          <Check size={17} strokeWidth={2.3} />
          {submitting ? "Sending request..." : "Send registration request"}
        </button>
        <p className="flex items-center gap-2 text-[13px] text-[var(--muted-2)]">
          <CalendarDays size={15} strokeWidth={1.9} />
          The bed is held until the student confirms.
        </p>
      </div>
    </form>
  );
}
