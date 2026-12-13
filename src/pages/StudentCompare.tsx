import type { ReactNode } from "react";
import { Fragment } from "react";
import { ArrowLeftRight, ArrowRight, Check, Trash2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useStudent } from "../components/student/studentContext";
import type { Stay } from "../lib/studentData";

interface CompareRow {
  label: string;
  value: (stay: Stay) => ReactNode;
}

function availableBeds(stay: Stay) {
  return stay.rooms.reduce((count, room) => count + room.available, 0);
}

function totalBeds(stay: Stay) {
  return stay.rooms.reduce((count, room) => count + room.beds, 0);
}

/** Returns the best value only when it is held by exactly one property. */
function uniqueBest(values: number[]): number | null {
  if (values.length === 0) return null;
  const best = Math.min(...values);
  return values.filter((value) => value === best).length === 1 ? best : null;
}

export default function StudentCompare() {
  const { stays: allStays, compareIds, toggleCompare, clearCompare, compareLimit } = useStudent();

  const stays = allStays.filter((stay) => compareIds.includes(stay.id));

  const lowestRent = uniqueBest(stays.map((stay) => stay.price));
  const mostBeds = uniqueBest(stays.map((stay) => availableBeds(stay)));
  const mostAmenities = uniqueBest(stays.map((stay) => stay.amenities.length));

  const rows: CompareRow[] = [
    {
      label: "Monthly rent",
      value: (stay) => (
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-[17px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
            ₹{stay.price.toLocaleString("en-IN")}
          </span>
          <span className="text-[13.5px] text-[var(--muted-2)]">/ month</span>
          {stay.price === lowestRent && stays.length > 1 && (
            <span className="rounded-full bg-[var(--badge)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--badge-text)]">
              Lowest rent
            </span>
          )}
        </span>
      ),
    },
    {
      label: "Location",
      value: (stay) => (
        <span className="block">
          <span className="block text-[15px] font-semibold text-[var(--ink)]">
            {stay.locality}
          </span>
          <span className="mt-1 block text-[13.5px] text-[var(--muted-2)]">
            {stay.city} · {stay.distance}
          </span>
        </span>
      ),
    },
    {
      label: "Accommodation",
      value: (stay) => (
        <span className="rounded-full bg-[var(--badge)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--badge-text)]">
          {stay.type}
        </span>
      ),
    },
    {
      label: "Rooms & sharing",
      value: (stay) => (
        <span className="block text-[14.5px] leading-[1.6] text-[var(--muted)]">
          {stay.rooms.map((room) => (
            <span key={room.id} className="block">
              {room.type} · {room.capacity} · ₹{room.rent.toLocaleString("en-IN")}
            </span>
          ))}
        </span>
      ),
    },
    {
      label: "Available beds",
      value: (stay) => (
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-[17px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
            {availableBeds(stay)}
          </span>
          <span className="text-[13.5px] text-[var(--muted-2)]">
            of {totalBeds(stay)} beds
          </span>
          {availableBeds(stay) === mostBeds && stays.length > 1 && (
            <span className="rounded-full bg-[var(--badge)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--badge-text)]">
              Most availability
            </span>
          )}
        </span>
      ),
    },
    {
      label: "Amenities",
      value: (stay) => (
        <span className="flex flex-wrap items-center gap-1.5">
          {stay.amenities.length === mostAmenities && stays.length > 1 && (
            <span className="rounded-full bg-[var(--badge)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--badge-text)]">
              Most amenities
            </span>
          )}
          {stay.amenities.map((amenity) => (
            <span
              key={amenity}
              className="rounded-full border border-[var(--line-strong)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--muted)]"
            >
              {amenity}
            </span>
          ))}
        </span>
      ),
    },
    {
      label: "Verification",
      value: (stay) =>
        stay.verified ? (
          <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--forest-deep)]">
            <Check size={15} strokeWidth={2.4} />
            Verified
          </span>
        ) : (
          <span className="text-[14px] text-[var(--muted-2)]">Not verified</span>
        ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1448px] px-[clamp(20px,5.46vw,72px)] pb-28 pt-12 lg:pt-16">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[620px]">
          <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
            Compare
          </span>
          <h1 className="mt-5 text-[clamp(28px,3vw,44px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
            Side by side.
          </h1>
          <p className="mt-4 text-[17px] leading-[1.6] text-[var(--muted)]">
            Compare up to three properties before you reach out to an owner.
          </p>
        </div>

        {stays.length > 0 && (
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-[13.5px] text-[var(--muted-2)]">
              {stays.length} of {compareLimit} selected
            </span>
            <button
              type="button"
              onClick={clearCompare}
              className="text-[14.5px] font-semibold text-[var(--muted-2)] transition-colors hover:text-[var(--danger)]"
            >
              Clear comparison
            </button>
          </div>
        )}
      </header>

      {stays.length === 0 ? (
        <div className="mt-12 rounded-[24px] border border-dashed border-[var(--line-strong)] px-8 py-20 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
            <ArrowLeftRight size={22} strokeWidth={1.7} />
          </span>
          <p className="mt-6 text-[18px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
            Nothing to compare yet.
          </p>
          <p className="mx-auto mt-3 max-w-[440px] text-[15px] leading-[1.6] text-[var(--muted)]">
            Add properties with the compare action and they will line up here for you.
          </p>
          <Link
            to="/student/explore"
            className="mt-7 inline-flex h-[50px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[15.5px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
          >
            Explore stays
            <ArrowRight size={17} strokeWidth={2.2} />
          </Link>
        </div>
      ) : (
        <>
          {stays.length === 1 && (
            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-dashed border-[var(--line-strong)] px-6 py-5">
              <p className="text-[14.5px] text-[var(--muted)]">
                Add at least one more property to see a side-by-side comparison.
              </p>
              <Link
                to="/student/explore"
                className="inline-flex h-[44px] items-center gap-2 rounded-full bg-[var(--btn-bg)] px-5 text-[14px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
              >
                Add a property
                <ArrowRight size={16} strokeWidth={2.2} />
              </Link>
            </div>
          )}

          {/* Desktop comparison table */}
          <div
            className="mt-10 hidden lg:grid"
            style={{ gridTemplateColumns: `180px repeat(${stays.length}, minmax(0, 1fr))` }}
          >
            <div />
            {stays.map((stay) => (
              <div key={stay.id} className="border-b border-[var(--line)] pb-6 pr-6">
                <div className="relative overflow-hidden rounded-[18px] bg-[var(--badge)]">
                  <img
                    src={stay.image}
                    alt={stay.name}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => toggleCompare(stay.id)}
                    aria-label={`Remove ${stay.name} from comparison`}
                    className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-[var(--surface-raised)]/90 text-[var(--muted-2)] backdrop-blur-[2px] transition-colors hover:text-[var(--danger)]"
                  >
                    <X size={16} strokeWidth={2.1} />
                  </button>
                </div>

                <h2 className="mt-4 text-[17px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                  {stay.name}
                </h2>
                <p className="mt-1 text-[13.5px] text-[var(--muted-2)]">
                  {stay.locality}, {stay.city}
                </p>
              </div>
            ))}

            {rows.map((row) => (
              <Fragment key={row.label}>
                <div className="border-b border-[var(--line)] py-6 pr-6 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-2)]">
                  {row.label}
                </div>
                {stays.map((stay) => (
                  <div key={`${stay.id}-${row.label}`} className="border-b border-[var(--line)] py-6 pr-6">
                    {row.value(stay)}
                  </div>
                ))}
              </Fragment>
            ))}
          </div>

          {/* Mobile comparison */}
          <div className="mt-10 space-y-8 lg:hidden">
            {stays.map((stay) => (
              <div key={stay.id} className="border-t border-[var(--line)] pt-6">
                <div className="flex gap-4">
                  <div className="relative w-[124px] shrink-0 overflow-hidden rounded-[16px] bg-[var(--badge)]">
                    <img
                      src={stay.image}
                      alt={stay.name}
                      className="aspect-[4/3] w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[16.5px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                      {stay.name}
                    </h2>
                    <p className="mt-1 text-[13.5px] text-[var(--muted-2)]">
                      {stay.locality}, {stay.city}
                    </p>
                    <button
                      type="button"
                      onClick={() => toggleCompare(stay.id)}
                      className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--muted-2)] transition-colors hover:text-[var(--danger)]"
                    >
                      <Trash2 size={14} strokeWidth={1.9} />
                      Remove from comparison
                    </button>
                  </div>
                </div>

                <dl className="mt-5">
                  {rows.map((row) => (
                    <div
                      key={row.label}
                      className="flex flex-col gap-1.5 border-b border-[var(--line)] py-3.5 last:border-b-0 sm:flex-row sm:items-baseline sm:gap-6"
                    >
                      <dt className="w-[150px] shrink-0 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-2)]">
                        {row.label}
                      </dt>
                      <dd className="min-w-0 flex-1">{row.value(stay)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>

          {stays.length > 1 && (
            <div className="mt-12 flex flex-wrap items-center gap-4 border-t border-[var(--line)] pt-8">
              <Link
                to="/student/explore"
                className="inline-flex h-[48px] items-center gap-2.5 rounded-full border border-[var(--line-strong)] px-6 text-[14.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
              >
                Add another property
                <ArrowRight size={16} strokeWidth={2.2} />
              </Link>
              <p className="text-[13.5px] text-[var(--muted-2)]">
                Differences worth knowing are highlighted for each property.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
