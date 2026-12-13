import { Link } from "react-router-dom";
import { ArrowLeftRight, ArrowRight, BadgeCheck, Bookmark, Check, MapPin } from "lucide-react";

interface PropertyCardData {
  id?: string;
  name: string;
  locality: string;
  distance: string;
  type: string;
  price: number;
  availability: string;
  availabilityTone: "open" | "limited";
  verified: boolean;
  image: string;
}

interface PropertyCardProps {
  property: PropertyCardData;
  /** Optional room-sharing detail, shown alongside the accommodation type. */
  roomType?: string;
  /** Optional replacement action, used by the discovery experience. */
  action?: { label: string; onSelect?: () => void; to?: string };
  /** Bookmark state and toggle. Omitted on public listings. */
  saved?: boolean;
  onToggleSave?: () => void;
  /** Comparison selection. */
  compareChecked?: boolean;
  onToggleCompare?: () => void;
  compareDisabled?: boolean;
}

export default function PropertyCard({
  property,
  roomType,
  action,
  saved,
  onToggleSave,
  compareChecked,
  onToggleCompare,
  compareDisabled,
}: PropertyCardProps) {
  return (
    <article className="group flex flex-col">
      {/* Photography */}
      <div className="relative overflow-hidden rounded-[28px] bg-[var(--badge)]">
        <img
          src={property.image}
          alt={`${property.name} — ${property.type} accommodation in ${property.locality}, Hyderabad`}
          loading="lazy"
          className="aspect-[4/5] w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.045]"
        />
        {property.verified && (
          <span className="absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-raised)]/95 px-3.5 py-[7px] text-[13px] font-semibold text-[var(--forest-deep)] backdrop-blur-[2px]">
            <BadgeCheck size={15} strokeWidth={2} />
            Verified
          </span>
        )}

        {onToggleSave && (
          <button
            type="button"
            onClick={onToggleSave}
            aria-pressed={saved}
            aria-label={
              saved
                ? `Remove ${property.name} from saved properties`
                : `Save ${property.name}`
            }
            title={saved ? "Saved" : "Save this property"}
            className={`absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full backdrop-blur-[2px] transition-all duration-200 ${
              saved
                ? "bg-[var(--forest-deep)] text-[var(--btn-fg)]"
                : "bg-[var(--surface-raised)]/90 text-[var(--forest-deep)] hover:bg-[var(--surface-raised)]"
            }`}
          >
            <Bookmark size={17} strokeWidth={1.9} fill={saved ? "currentColor" : "none"} />
          </button>
        )}
      </div>

      {/* Details sit directly beneath the photograph — no nested card */}
      <div className="mt-6 flex flex-1 flex-col">
        <h3 className="text-[clamp(20px,1.45vw,24px)] font-extrabold leading-tight tracking-[-0.025em] text-[var(--ink)]">
          {property.name}
        </h3>

        <p className="mt-2.5 flex items-center gap-1.5 text-[15px] text-[var(--muted-2)]">
          <MapPin size={15} strokeWidth={1.9} className="shrink-0 text-[var(--forest-deep)]" />
          {property.locality}
          <span className="text-[var(--line-strong)]">&middot;</span>
          {property.distance}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="rounded-full bg-[var(--badge)] px-3.5 py-[6px] text-[13px] font-semibold text-[var(--badge-text)]">
            {property.type}
          </span>
          {roomType && (
            <span className="text-[13.5px] font-medium text-[var(--muted-2)]">
              {roomType}
            </span>
          )}
          <span className="inline-flex items-center gap-2 text-[14px] text-[var(--muted-2)]">
            <span
              className={`h-[7px] w-[7px] rounded-full ${
                property.availabilityTone === "open"
                  ? "bg-[var(--forest-deep)]"
                  : "bg-[var(--line-strong)]"
              }`}
              aria-hidden="true"
            />
            {property.availability}
          </span>

          {onToggleCompare && (
            <button
              type="button"
              onClick={onToggleCompare}
              aria-pressed={compareChecked}
              disabled={compareDisabled && !compareChecked}
              title={
                compareDisabled && !compareChecked
                  ? "You can compare up to three properties"
                  : compareChecked
                    ? "Remove from comparison"
                    : "Add to comparison"
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-[6px] text-[13px] font-semibold transition-all duration-200 ${
                compareChecked
                  ? "border-[var(--forest-deep)] bg-[var(--forest-deep)] text-[var(--btn-fg)]"
                  : "border-[var(--line-strong)] text-[var(--muted-2)] hover:border-[var(--forest-deep)] hover:text-[var(--ink)]"
              } disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-[var(--line-strong)] disabled:hover:text-[var(--muted-2)]`}
            >
              {compareChecked ? (
                <Check size={13} strokeWidth={2.6} />
              ) : (
                <ArrowLeftRight size={13} strokeWidth={2.1} />
              )}
              {compareChecked ? "Comparing" : "Compare"}
            </button>
          )}
        </div>

        <div className="mt-6 flex items-end justify-between gap-4 border-t border-[var(--line)] pt-5">
          <p className="text-[15px] text-[var(--muted)]">
            <span className="text-[21px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
              ₹{property.price.toLocaleString("en-IN")}
            </span>{" "}
            <span>/ month</span>
          </p>

          {action ? (
            action.to ? (
              <Link
                to={action.to}
                className="inline-flex items-center gap-2 text-[15px] font-semibold text-[var(--forest-deep)] transition-colors duration-200 hover:text-[var(--forest)]"
              >
                {action.label}
                <ArrowRight
                  size={17}
                  strokeWidth={2.1}
                  className="transition-transform duration-300 group-hover:translate-x-1.5"
                />
              </Link>
            ) : (
              <button
                type="button"
                onClick={action.onSelect}
                className="inline-flex items-center gap-2 text-[15px] font-semibold text-[var(--forest-deep)] transition-colors duration-200 hover:text-[var(--forest)]"
              >
                {action.label}
                <ArrowRight
                  size={17}
                  strokeWidth={2.1}
                  className="transition-transform duration-300 group-hover:translate-x-1.5"
                />
              </button>
            )
          ) : (
            <Link
              to={property.id ? `/student/stay/${property.id}` : "/student/explore"}
              className="inline-flex items-center gap-2 text-[15px] font-semibold text-[var(--forest-deep)] transition-colors duration-200 hover:text-[var(--forest)]"
            >
              View Details
              <ArrowRight
                size={17}
                strokeWidth={2.1}
                className="transition-transform duration-300 group-hover:translate-x-1.5"
              />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
