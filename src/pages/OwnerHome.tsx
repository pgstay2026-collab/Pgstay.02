import { ArrowRight, Building2, Plus, ScanLine } from "lucide-react";
import { Link } from "react-router-dom";
import { useOwner } from "../components/owner/ownerContext";
import StatusPill from "../components/owner/StatusPill";

export default function OwnerHome() {
  const { profile, properties, enquiries } = useOwner();

  const bedCounts = properties.reduce(
    (totals, property) => {
      property.rooms.forEach((room) => {
        room.beds.forEach((bed) => {
          totals.total += 1;
          if (bed.status === "Available") totals.available += 1;
          if (bed.status === "Occupied") totals.occupied += 1;
        });
      });
      return totals;
    },
    { total: 0, available: 0, occupied: 0 }
  );

  const newEnquiries = enquiries.filter((enquiry) => enquiry.status === "New").length;

  const metrics = [
    { label: "Total properties", value: properties.length },
    { label: "Available beds", value: bedCounts.available },
    { label: "Occupied beds", value: bedCounts.occupied },
    { label: "New enquiries", value: newEnquiries },
  ];

  const firstName = profile.name.split(" ")[0];

  return (
    <div className="mx-auto w-full max-w-[1448px] px-[clamp(20px,5.46vw,72px)] pb-24 pt-12 lg:pt-16">
      {/* Welcome */}
      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[620px]">
          <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
            Owner overview
          </span>
          <h1 className="mt-5 text-[clamp(28px,3vw,44px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
            Welcome back, {firstName}.
          </h1>
          <p className="mt-4 text-[17px] leading-[1.6] text-[var(--muted)] lg:text-[19px]">
            Manage your properties and stay connected with potential residents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/owner/scan"
            className="inline-flex h-[52px] shrink-0 items-center gap-2.5 self-start rounded-full border border-[var(--line-strong)] px-6 text-[15.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50 lg:self-auto"
          >
            <ScanLine size={17} strokeWidth={2} />
            Scan Student ID
          </Link>

          <Link
            to="/owner/property/new"
            className="inline-flex h-[52px] shrink-0 items-center gap-2.5 self-start rounded-full bg-[var(--btn-bg)] px-7 text-[16px] font-semibold text-[var(--btn-fg)] shadow-[0_16px_30px_-18px_rgba(18,38,28,0.9)] transition duration-300 hover:scale-[1.03] active:scale-[0.98] lg:self-auto"
          >
            <Plus size={18} strokeWidth={2.3} />
            Add New Property
          </Link>
        </div>
      </div>

      {/* Metrics — one band, not a wall of cards */}
      <dl className="mt-12 grid grid-cols-2 border-y border-[var(--line)] lg:grid-cols-4">
        {metrics.map((metric, index) => (
          <div
            key={metric.label}
            className={`py-8 ${
              index % 2 === 1
                ? "border-l border-[var(--line)] pl-6"
                : "pr-6"
            } ${index >= 2 ? "border-t border-[var(--line)] lg:border-t-0" : ""} ${
              index > 0 ? "lg:border-l lg:border-[var(--line)] lg:pl-10 lg:pr-6" : "lg:pr-6"
            }`}
          >
            <dd className="text-[clamp(30px,3vw,42px)] font-extrabold leading-none tracking-[-0.03em] text-[var(--ink)]">
              {metric.value}
            </dd>
            <dt className="mt-3 text-[13px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-2)]">
              {metric.label}
            </dt>
          </div>
        ))}
      </dl>

      {/* Property overview */}
      <div className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-[clamp(20px,1.9vw,28px)] font-extrabold tracking-[-0.03em] text-[var(--ink)]">
            Your properties
          </h2>
          <Link
            to="/owner/properties"
            className="inline-flex items-center gap-2 text-[14.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
          >
            View all
            <ArrowRight size={16} strokeWidth={2.1} />
          </Link>
        </div>

        {properties.length > 0 ? (
          <div className="mt-8">
            {properties.map((property) => {
              const availableBeds = property.rooms.reduce(
                (count, room) =>
                  count + room.beds.filter((bed) => bed.status === "Available").length,
                0
              );

              return (
                <article
                  key={property.id}
                  className="group flex flex-col gap-5 border-t border-[var(--line)] py-7 sm:flex-row sm:items-center sm:gap-8"
                >
                  <div className="w-full shrink-0 overflow-hidden rounded-[20px] bg-[var(--badge)] sm:w-[168px]">
                    <img
                      src={property.image}
                      alt={property.name}
                      loading="lazy"
                      className="aspect-[4/3] w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.05]"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <h3 className="text-[19px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                        {property.name}
                      </h3>
                      <StatusPill kind="verification" value={property.verification} />
                      <StatusPill kind="publication" value={property.publication} />
                    </div>

                    <p className="mt-2 text-[14.5px] text-[var(--muted-2)]">
                      {property.locality}, {property.city} &middot; {property.category}
                    </p>

                    <p className="mt-3 text-[15px] text-[var(--muted)]">
                      <span className="font-bold text-[var(--ink)]">{availableBeds}</span>{" "}
                      {availableBeds === 1 ? "bed" : "beds"} available across{" "}
                      {property.rooms.length} {property.rooms.length === 1 ? "room" : "rooms"}
                    </p>
                  </div>

                  <Link
                    to={`/owner/property/${property.id}`}
                    className="inline-flex shrink-0 items-center gap-2 self-start text-[15px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)] sm:self-center"
                  >
                    Manage property
                    <ArrowRight
                      size={17}
                      strokeWidth={2.1}
                      className="transition-transform duration-300 group-hover:translate-x-1.5"
                    />
                  </Link>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mt-8 rounded-[24px] border border-dashed border-[var(--line-strong)] px-8 py-16 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
              <Building2 size={24} strokeWidth={1.7} />
            </span>
            <p className="mt-6 text-[18px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
              Add your first property.
            </p>
            <p className="mx-auto mt-3 max-w-[440px] text-[15px] leading-[1.6] text-[var(--muted)]">
              Once a property is added, we will verify the documents and publish it so
              students near your campus can find it.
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
    </div>
  );
}
