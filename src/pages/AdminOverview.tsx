import { ArrowRight, Clock3 } from "lucide-react";
import { Link } from "react-router-dom";
import { useAdmin } from "../components/admin/adminContext";

export default function AdminOverview() {
  const { students, owners, properties, enquiries, recentActivity } = useAdmin();

  const published = properties.filter((property) => property.publication === "Published").length;
  const pendingOwners = owners.filter((owner) => owner.verification === "Pending Review");
  const pendingProperties = properties.filter(
    (property) => property.verification === "Pending Review"
  );
  const pendingCount = pendingOwners.length + pendingProperties.length;

  const metrics = [
    { label: "Total students", value: students.length.toLocaleString("en-IN") },
    { label: "Registered owners", value: owners.length.toLocaleString("en-IN") },
    { label: "Published properties", value: published },
    { label: "Pending verifications", value: pendingCount },
  ];

  const actions = [
    ...pendingOwners.map((owner) => ({
      id: owner.id,
      kind: "Owner verification",
      title: owner.businessName,
      detail: `${owner.name} · registered ${owner.registeredOn}`,
      to: `/admin/owner-verification/${owner.id}`,
    })),
    ...pendingProperties.map((property) => ({
      id: property.id,
      kind: "Property verification",
      title: property.name,
      detail: `${property.ownerName} · ${property.locality} · submitted ${property.submittedOn}`,
      to: `/admin/property-verification/${property.id}`,
    })),
  ];

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <header>
        <h1 className="text-[clamp(26px,2.5vw,36px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
          Platform Overview
        </h1>
        <p className="mt-3 text-[15.5px] text-[var(--muted)]">
          Monitor platform activity and manage PGStay operations.
        </p>
      </header>

      {/* Metrics — a single restrained band */}
      <dl className="mt-10 grid grid-cols-2 border-y border-[var(--line)] lg:grid-cols-4">
        {metrics.map((metric, index) => (
          <div
            key={metric.label}
            className={`py-7 ${
              index % 2 === 1 ? "border-l border-[var(--line)] pl-6" : "pr-6"
            } ${index >= 2 ? "border-t border-[var(--line)] lg:border-t-0" : ""} ${
              index > 0 ? "lg:border-l lg:border-[var(--line)] lg:pl-8" : "lg:pr-8"
            }`}
          >
            <dd className="text-[clamp(24px,2.2vw,32px)] font-extrabold leading-none tracking-[-0.03em] text-[var(--ink)]">
              {metric.value}
            </dd>
            <dt className="mt-3 text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-2)]">
              {metric.label}
            </dt>
          </div>
        ))}
      </dl>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
        {/* Pending actions */}
        <section className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-[19px] font-extrabold tracking-[-0.025em] text-[var(--ink)]">
              Pending actions
            </h2>
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--muted-2)]">
              <Clock3 size={15} strokeWidth={1.9} />
              {actions.length} awaiting review
            </span>
          </div>

          {actions.length > 0 ? (
            <div className="mt-6">
              {actions.map((action) => (
                <Link
                  key={`${action.kind}-${action.id}`}
                  to={action.to}
                  className="group flex items-center justify-between gap-6 border-b border-[var(--line)] py-4 transition-colors duration-200 hover:bg-[var(--badge)]/25"
                >
                  <div className="min-w-0">
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--forest-deep)]">
                      {action.kind}
                    </p>
                    <p className="mt-1.5 truncate text-[15px] font-bold text-[var(--ink)]">
                      {action.title}
                    </p>
                    <p className="mt-1 truncate text-[13.5px] text-[var(--muted-2)]">
                      {action.detail}
                    </p>
                  </div>
                  <ArrowRight
                    size={18}
                    strokeWidth={2}
                    className="shrink-0 text-[var(--forest-deep)] transition-transform duration-300 group-hover:translate-x-1"
                  />
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-[20px] border border-dashed border-[var(--line-strong)] px-8 py-12 text-center">
              <p className="text-[15.5px] font-bold text-[var(--ink)]">Nothing waiting on you.</p>
              <p className="mx-auto mt-2 max-w-[380px] text-[14px] text-[var(--muted)]">
                New verification requests will appear here as soon as they are submitted.
              </p>
            </div>
          )}
        </section>

        {/* Activity feed */}
        <section className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-[19px] font-extrabold tracking-[-0.025em] text-[var(--ink)]">
              Recent activity
            </h2>
            <span className="text-[13px] text-[var(--muted-2)]">
              {enquiries.length} enquiries today
            </span>
          </div>

          {recentActivity.length > 0 ? (
            <ol className="mt-6">
              {recentActivity.map((item) => (
                <li key={item.id} className="relative border-l border-[var(--line)] pb-6 pl-6 last:pb-0">
                  <span
                    className={`absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full ${
                      item.kind === "decision"
                        ? "bg-[var(--forest-deep)]"
                        : "bg-[var(--line-strong)]"
                    }`}
                    aria-hidden="true"
                  />
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-2)]">
                    {item.time}
                  </p>
                  <p className="mt-1.5 text-[14.5px] font-bold text-[var(--ink)]">{item.title}</p>
                  <p className="mt-1 text-[14px] leading-[1.55] text-[var(--muted)]">{item.detail}</p>
                </li>
              ))}
            </ol>
          ) : (
            <div className="mt-6 rounded-[20px] border border-dashed border-[var(--line-strong)] px-8 py-12 text-center">
              <p className="text-[15.5px] font-bold text-[var(--ink)]">No recent activity yet.</p>
              <p className="mx-auto mt-2 max-w-[380px] text-[14px] text-[var(--muted)]">
                Verification updates and student enquiries will appear here.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
