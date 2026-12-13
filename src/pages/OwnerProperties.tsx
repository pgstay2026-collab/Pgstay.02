import { ArrowRight, BedDouble, MapPin, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { useOwner } from "../components/owner/ownerContext";
import StatusPill from "../components/owner/StatusPill";

export default function OwnerProperties() {
  const { properties, propertiesLoading, propertiesError } = useOwner();

  return (
    <div className="mx-auto w-full max-w-[1448px] px-[clamp(20px,5.46vw,72px)] pb-24 pt-12 lg:pt-16">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[600px]">
          <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
            My properties
          </span>
          <h1 className="mt-5 text-[clamp(28px,3vw,44px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
            Everything you manage.
          </h1>
          <p className="mt-4 text-[17px] leading-[1.6] text-[var(--muted)]">
            Update details, manage rooms and keep verification current.
          </p>
        </div>

        <Link
          to="/owner/property/new"
          className="inline-flex h-[52px] shrink-0 items-center gap-2.5 self-start rounded-full bg-[var(--btn-bg)] px-7 text-[16px] font-semibold text-[var(--btn-fg)] shadow-[0_16px_30px_-18px_rgba(18,38,28,0.9)] transition duration-300 hover:scale-[1.03] active:scale-[0.98] lg:self-auto"
        >
          <Plus size={18} strokeWidth={2.3} />
          Add New Property
        </Link>
      </div>

      {propertiesError && (
        <p role="alert" className="mt-8 text-[14.5px] font-medium text-[var(--danger)]">
          {propertiesError}
        </p>
      )}

      {propertiesLoading ? (
        <div className="mt-12 rounded-[24px] border border-[var(--line)] px-8 py-16 text-center text-[15px] text-[var(--muted)]">
          Loading your properties…
        </div>
      ) : properties.length > 0 ? (
        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          {properties.map((property) => {
            const availableBeds = property.rooms.reduce(
              (count, room) =>
                count + room.beds.filter((bed) => bed.status === "Available").length,
              0
            );
            const totalBeds = property.rooms.reduce(
              (count, room) => count + room.beds.length,
              0
            );

            return (
              <article
                key={property.id}
                className="group flex flex-col overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--surface-raised)]"
              >
                <div className="relative overflow-hidden bg-[var(--badge)]">
                  <img
                    src={property.image}
                    alt={property.name}
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.04]"
                  />
                  <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                    <StatusPill kind="verification" value={property.verification} />
                    <StatusPill kind="publication" value={property.publication} />
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-7">
                  <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                    {property.name}
                  </h2>

                  <p className="mt-2 flex items-center gap-1.5 text-[14.5px] text-[var(--muted-2)]">
                    <MapPin size={15} strokeWidth={1.9} className="text-[var(--forest-deep)]" />
                    {property.address}, {property.city}
                  </p>

                  <p className="mt-4 text-[14.5px] text-[var(--muted)]">
                    <span className="font-semibold text-[var(--ink)]">{property.category}</span>
                    <span className="text-[var(--line-strong)]">&middot;</span>
                    <span className="inline-flex items-center gap-1.5">
                      <BedDouble size={15} strokeWidth={1.9} className="text-[var(--forest-deep)]" />
                      {availableBeds} of {totalBeds} beds available
                    </span>
                  </p>

                  <div className="mt-7 flex items-center justify-between gap-4 border-t border-[var(--line)] pt-5">
                    <p className="text-[14px] text-[var(--muted-2)]">
                      {property.rooms.length} {property.rooms.length === 1 ? "room" : "rooms"}
                    </p>
                    <Link
                      to={`/owner/property/${property.id}`}
                      className="inline-flex items-center gap-2 text-[15px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
                    >
                      Edit property
                      <ArrowRight
                        size={17}
                        strokeWidth={2.1}
                        className="transition-transform duration-300 group-hover:translate-x-1.5"
                      />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-12 rounded-[24px] border border-dashed border-[var(--line-strong)] px-8 py-16 text-center">
          <p className="text-[18px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
            No properties yet.
          </p>
          <p className="mx-auto mt-3 max-w-[440px] text-[15px] leading-[1.6] text-[var(--muted)]">
            Add your first property to start receiving enquiries from students.
          </p>
          <Link
            to="/owner/property/new"
            className="mt-7 inline-flex h-[50px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[15.5px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
          >
            <Plus size={17} strokeWidth={2.3} />
            Add New Property
          </Link>
        </div>
      )}
    </div>
  );
}
