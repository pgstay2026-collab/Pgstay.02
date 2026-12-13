import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Bookmark,
  Check,
  ChevronRight,
  MapPin,
  Navigation,
  Phone,
  Send,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import EnquiryDialog from "../components/student/EnquiryDialog";
import CompareBar from "../components/student/CompareBar";
import { useStudent } from "../components/student/studentContext";
import { mapDiscoveryPropertyToStay } from "../lib/discoveryMapper";
import type { Stay } from "../lib/studentData";
import { supabase } from "../lib/supabase";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function StudentStayDetail() {
  const { id } = useParams();
  const {
    profile,
    stays,
    staysLoading,
    sendEnquiry,
    savedIds,
    toggleSaved,
    compareIds,
    toggleCompare,
    compareLimit,
  } = useStudent();

  const cachedStay = stays.find((item) => item.id === id);
  const [fetchedStay, setFetchedStay] = useState<Stay | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    if (!id || cachedStay || staysLoading || !UUID_REGEX.test(id)) {
      return;
    }

    let active = true;
    Promise.resolve().then(() => {
      if (active) setDetailLoading(true);
    });

    supabase
      .rpc("get_public_property_detail", { p_property_id: id })
      .then(({ data }) => {
        if (!active) return;
        const row = data?.[0];
        setFetchedStay(row ? mapDiscoveryPropertyToStay(row) : null);
        setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cachedStay, id, staysLoading]);

  const stay = cachedStay ?? fetchedStay;

  const [activeImage, setActiveImage] = useState(0);
  const [enquiryOpen, setEnquiryOpen] = useState(false);

  if (staysLoading || detailLoading) {
    return (
      <div className="mx-auto w-full max-w-[1448px] px-[clamp(20px,5.46vw,72px)] pb-24 pt-12">
        <div className="h-10 w-40 animate-pulse rounded-full bg-[var(--surface-raised)]" />
        <div className="mt-8 h-[420px] animate-pulse rounded-[28px] border border-[var(--line)] bg-[var(--surface-raised)]" />
      </div>
    );
  }

  if (!stay) {
    return (
      <div className="mx-auto w-full max-w-[720px] px-[clamp(20px,5.46vw,72px)] py-28 text-center">
        <h1 className="text-[clamp(26px,3vw,40px)] font-extrabold tracking-[-0.035em] text-[var(--ink)]">
          This stay is no longer listed.
        </h1>
        <p className="mt-4 text-[16px] text-[var(--muted)]">
          It may have been taken by another student. Have a look at what else is available.
        </p>
        <Link
          to="/student/explore"
          className="mt-8 inline-flex h-[52px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[16px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
        >
          Back to explore
        </Link>
      </div>
    );
  }

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${stay.name}, ${stay.address}, ${stay.city}`
  )}`;

  const handleSend = (input: Parameters<typeof sendEnquiry>[1]) => {
    return sendEnquiry(stay, input);
  };

  return (
    <div className="mx-auto w-full max-w-[1448px] px-[clamp(20px,5.46vw,72px)] pb-24 pt-8 lg:pt-10">
      {/* Back */}
      <Link
        to="/student/explore"
        className="group inline-flex items-center gap-2 text-[14.5px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
      >
        <ArrowLeft
          size={16}
          strokeWidth={2}
          className="transition-transform duration-300 group-hover:-translate-x-1"
        />
        All stays
      </Link>

      {/* Header */}
      <div className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[clamp(28px,3vw,44px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
              {stay.name}
            </h1>
            {stay.verified && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--badge)] px-3.5 py-1.5 text-[13px] font-semibold text-[var(--badge-text)]">
                <BadgeCheck size={15} strokeWidth={2} />
                Verified
              </span>
            )}
          </div>

          <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] text-[var(--muted-2)]">
            <MapPin size={15} strokeWidth={1.9} className="text-[var(--forest-deep)]" />
            {stay.address}, {stay.city}
            {stay.distance && (
              <>
                <span className="text-[var(--line-strong)]">&middot;</span>
                {stay.distance}
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-full bg-[var(--badge)] px-4 py-2 text-[13.5px] font-semibold text-[var(--badge-text)]">
            {stay.type}
          </span>
          <span className="inline-flex items-center gap-2 text-[14.5px] text-[var(--muted-2)]">
            <span
              className={`h-[7px] w-[7px] rounded-full ${
                stay.availabilityTone === "open"
                  ? "bg-[var(--forest-deep)]"
                  : "bg-[var(--line-strong)]"
              }`}
              aria-hidden="true"
            />
            {stay.availability}
          </span>

          <button
            type="button"
            onClick={() => toggleSaved(stay.id)}
            aria-pressed={savedIds.includes(stay.id)}
            className={`inline-flex h-[40px] items-center gap-2 rounded-full border px-4 text-[13.5px] font-semibold transition-all duration-200 ${
              savedIds.includes(stay.id)
                ? "border-[var(--forest-deep)] bg-[var(--forest-deep)] text-[var(--btn-fg)]"
                : "border-[var(--line-strong)] text-[var(--muted-2)] hover:border-[var(--forest-deep)] hover:text-[var(--ink)]"
            }`}
          >
            <Bookmark
              size={15}
              strokeWidth={1.9}
              fill={savedIds.includes(stay.id) ? "currentColor" : "none"}
            />
            {savedIds.includes(stay.id) ? "Saved" : "Save"}
          </button>
        </div>
      </div>

      {/* Gallery */}
      <div className="mt-9 grid gap-4 lg:grid-cols-[1.65fr_1fr]">
        <div className="relative aspect-[16/11] overflow-hidden rounded-[28px] bg-[var(--badge)] lg:aspect-auto lg:h-full">
          <img
            src={stay.gallery[activeImage]}
            alt={`${stay.name} — photograph ${activeImage + 1}`}
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>

        <div className="grid grid-cols-4 gap-3 lg:grid-cols-2 lg:gap-4">
          {stay.gallery.map((image, index) => (
            <button
              key={image}
              type="button"
              onClick={() => setActiveImage(index)}
              aria-label={`Show photograph ${index + 1}`}
              className={`overflow-hidden rounded-[20px] bg-[var(--badge)] transition-opacity duration-200 ${
                activeImage === index
                  ? "opacity-100 ring-2 ring-[var(--forest-deep)]"
                  : "opacity-70 hover:opacity-100"
              }`}
            >
              <img
                src={image}
                alt={`${stay.name} — photograph ${index + 1}`}
                loading="lazy"
                className="aspect-[16/11] w-full object-cover lg:aspect-[16/9]"
              />
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div className="mt-14 grid gap-14 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
        {/* Information */}
        <div>
          <section className="border-t border-[var(--line)] pt-8">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--forest-deep)]">
              About the property
            </h2>
            <p className="mt-5 max-w-[640px] text-[16.5px] leading-[1.7] text-[var(--muted)]">
              {stay.about}
            </p>
          </section>

          {stay.rooms.length > 0 && (
            <>
              <section className="mt-12 border-t border-[var(--line)] pt-8">
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--forest-deep)]">
                  Available room types
                </h2>
                <ul className="mt-5 grid gap-6 sm:grid-cols-2">
                  {stay.rooms.map((room) => (
                    <li key={room.id}>
                      <div className="flex items-baseline justify-between gap-4">
                        <p className="text-[17px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                          {room.capacity} room
                        </p>
                        <p className="text-[13.5px] font-medium text-[var(--muted-2)]">
                          {room.available} available
                        </p>
                      </div>
                      <p className="mt-2 text-[14.5px] text-[var(--muted)]">{room.note}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="mt-12 border-t border-[var(--line)] pt-8">
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--forest-deep)]">
                  Monthly pricing
                </h2>
                <div className="mt-5">
                  {stay.rooms.map((room) => (
                    <div
                      key={room.id}
                      className="flex items-center justify-between gap-6 border-b border-[var(--line)] py-4 last:border-b-0"
                    >
                      <div>
                        <p className="text-[16px] font-bold text-[var(--ink)]">
                          {room.type} &middot; {room.capacity}
                        </p>
                        <p className="mt-1 text-[13.5px] text-[var(--muted-2)]">{room.note}</p>
                      </div>
                      <p className="shrink-0 text-[18px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                        ₹{room.rent.toLocaleString("en-IN")}
                        <span className="ml-1 text-[13px] font-medium text-[var(--muted-2)]">
                          /mo
                        </span>
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {stay.amenities.length > 0 && (
            <section className="mt-12 border-t border-[var(--line)] pt-8">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--forest-deep)]">
                Amenities
              </h2>
              <ul className="mt-5 grid gap-x-10 gap-y-3.5 sm:grid-cols-2">
                {stay.amenities.map((amenity) => (
                  <li key={amenity} className="flex items-center gap-3">
                    <Check size={16} strokeWidth={2.2} className="shrink-0 text-[var(--forest-deep)]" />
                    <span className="text-[15.5px] text-[var(--muted)]">{amenity}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {stay.houseRules.length > 0 && (
            <section className="mt-12 border-t border-[var(--line)] pt-8">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--forest-deep)]">
                House rules
              </h2>
              <ul className="mt-5 space-y-3">
                {stay.houseRules.map((rule) => (
                  <li key={rule} className="flex items-start gap-3">
                    <span
                      className="mt-[9px] h-[5px] w-[5px] shrink-0 rounded-full bg-[var(--line-strong)]"
                      aria-hidden="true"
                    />
                    <span className="text-[15.5px] leading-[1.6] text-[var(--muted)]">{rule}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-12 border-t border-[var(--line)] pt-8">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--forest-deep)]">
              Location
            </h2>
            <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[16px] font-bold text-[var(--ink)]">{stay.name}</p>
                <p className="mt-1.5 text-[15px] text-[var(--muted)]">
                  {stay.address}, {stay.city}
                </p>
                {stay.distance && (
                  <p className="mt-1 text-[14px] text-[var(--muted-2)]">{stay.distance}</p>
                )}
              </div>

              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-full border border-[var(--line-strong)] px-5 text-[14.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
              >
                <Navigation size={16} strokeWidth={2} />
                Open in Maps
                <ChevronRight size={15} strokeWidth={2.2} />
              </a>
            </div>
          </section>
        </div>

        {/* Actions */}
        <aside className="lg:sticky lg:top-[98px] lg:self-start">
          <div className="rounded-[28px] border border-[var(--line)] bg-[var(--surface-raised)] p-8">
            <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-2)]">
              Starting from
            </p>
            <p className="mt-2 text-[30px] font-extrabold leading-none tracking-[-0.03em] text-[var(--ink)]">
              ₹{stay.price.toLocaleString("en-IN")}
              <span className="ml-1.5 text-[14px] font-medium text-[var(--muted-2)]">
                / month
              </span>
            </p>

            <div className="mt-7 space-y-2.5">
              {stay.ownerPhone && (
                <a
                  href={`tel:${stay.ownerPhone}`}
                  className="flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-6 text-[15.5px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.02] hover:shadow-[0_16px_28px_-16px_rgba(18,38,28,0.9)] active:scale-[0.99]"
                >
                  <Phone size={17} strokeWidth={2.1} />
                  Call owner
                </a>
              )}

              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full border border-[var(--line-strong)] px-6 text-[15.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
              >
                <Navigation size={17} strokeWidth={2.1} />
                Get directions
              </a>

              <button
                type="button"
                onClick={() => setEnquiryOpen(true)}
                className="flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full border border-[var(--line-strong)] px-6 text-[15.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
              >
                <Send size={17} strokeWidth={2.1} />
                Send enquiry
              </button>

              <button
                type="button"
                onClick={() => toggleCompare(stay.id)}
                aria-pressed={compareIds.includes(stay.id)}
                disabled={!compareIds.includes(stay.id) && compareIds.length >= compareLimit}
                title={
                  !compareIds.includes(stay.id) && compareIds.length >= compareLimit
                    ? "You can compare up to three properties"
                    : undefined
                }
                className="flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full border border-[var(--line-strong)] px-6 text-[15.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {compareIds.includes(stay.id) ? (
                  <Check size={17} strokeWidth={2.4} />
                ) : (
                  <ArrowLeftRight size={17} strokeWidth={2.1} />
                )}
                {compareIds.includes(stay.id) ? "In comparison" : "Add to compare"}
              </button>
            </div>

            <p className="mt-7 border-t border-[var(--line)] pt-6 text-[13.5px] leading-[1.6] text-[var(--muted-2)]">
              Managed by {stay.ownerName}. Verified by PGStay before listing.
            </p>
          </div>
        </aside>
      </div>

      <EnquiryDialog
        stay={stay}
        open={enquiryOpen}
        hasPhone={Boolean(profile.phone?.trim())}
        onClose={() => setEnquiryOpen(false)}
        onSend={handleSend}
      />

      <CompareBar />
    </div>
  );
}
