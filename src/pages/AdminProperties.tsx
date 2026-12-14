import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Link } from "react-router-dom";
import { useAdmin } from "../components/admin/adminContext";
import ConfirmDialog from "../components/admin/ConfirmDialog";
import StatusBadge from "../components/admin/StatusBadge";
import { Table, Td, ThCell, Tr } from "../components/admin/Table";
import type { PublicationStatus, VerificationStatus } from "../lib/adminData";

export default function AdminProperties() {
  const { properties, owners, setPublication } = useAdmin();

  const [query, setQuery] = useState("");
  const [verification, setVerification] = useState<VerificationStatus | "All">("All");
  const [publication, setPublicationFilter] = useState<PublicationStatus | "All">("All");
  const [confirm, setConfirm] = useState<{ id: string; next: PublicationStatus } | null>(null);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return properties.filter((property) => {
      if (verification !== "All" && property.verification !== verification) return false;
      if (publication !== "All" && property.publication !== publication) return false;
      if (!term) return true;
      return [property.name, property.ownerName, property.locality, property.category].some(
        (value) => value.toLowerCase().includes(term)
      );
    });
  }, [properties, query, verification, publication]);

  const filterClass =
    "h-[46px] rounded-full border border-[var(--line)] bg-[var(--surface-raised)] px-5 pr-9 text-[14px] font-medium text-[var(--ink)] outline-none transition-all duration-200 focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]";

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <header>
        <h1 className="text-[clamp(24px,2.4vw,34px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
          Properties
        </h1>
        <p className="mt-3 max-w-[600px] text-[15.5px] text-[var(--muted)]">
          Every listing on the platform, with its verification and publication state.
        </p>
      </header>

      {/* Toolbar */}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search
            size={17}
            strokeWidth={1.9}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted-2)]"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, owner or locality"
            aria-label="Search properties"
            className="h-[46px] w-full rounded-full border border-[var(--line)] bg-[var(--surface-raised)] pl-11 pr-5 text-[14.5px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)] sm:w-[320px]"
          />
        </div>

        <select
          value={verification}
          onChange={(event) => setVerification(event.target.value as VerificationStatus | "All")}
          aria-label="Filter by verification status"
          className={filterClass}
        >
          <option value="All">All verifications</option>
          <option value="Verified">Verified</option>
          <option value="Pending Review">Pending review</option>
          <option value="Rejected">Rejected</option>
        </select>

        <select
          value={publication}
          onChange={(event) =>
            setPublicationFilter(event.target.value as PublicationStatus | "All")
          }
          aria-label="Filter by publication status"
          className={filterClass}
        >
          <option value="All">All publications</option>
          <option value="Published">Published</option>
          <option value="Unpublished">Unpublished</option>
        </select>

        <span className="ml-auto text-[13.5px] text-[var(--muted-2)]">
          {rows.length} of {properties.length} properties
        </span>
      </div>

      <div className="mt-8">
        {rows.length > 0 ? (
          <Table
            headers={["Property", "Owner", "Location", "Verification", "Publication", "Beds", ""]}
          >
            {rows.map((property) => {
              const owner = owners.find((item) => item.id === property.ownerId);
              const next: PublicationStatus =
                property.publication === "Published" ? "Unpublished" : "Published";

              return (
                <Tr key={property.id}>
                  <ThCell>
                    <span className="flex items-center gap-3.5">
                      <span className="h-12 w-14 shrink-0 overflow-hidden rounded-[10px] bg-[var(--badge)]">
                        <img
                          src={property.image}
                          alt={property.name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </span>
                      <span>
                        <span className="block">{property.name}</span>
                        <span className="mt-1 block text-[13px] font-normal text-[var(--muted-2)]">
                          {property.category}
                        </span>
                      </span>
                    </span>
                  </ThCell>
                  <Td>
                    {owner ? (
                      <Link
                        to={`/admin/owner-verification/${owner.id}`}
                        className="text-[14.5px] font-medium text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
                      >
                        {owner.businessName}
                      </Link>
                    ) : (
                      property.ownerName
                    )}
                  </Td>
                  <Td>
                    {property.locality}, {property.city}
                  </Td>
                  <Td>
                    <StatusBadge kind="verification" value={property.verification} />
                  </Td>
                  <Td>
                    <StatusBadge kind="publication" value={property.publication} />
                  </Td>
                  <Td>
                    {property.availableBeds}/{property.totalBeds}
                  </Td>
                  <Td>
                    {property.publication === "Published" ? (
                      <button
                        type="button"
                        onClick={() => setConfirm({ id: property.id, next })}
                        className="text-[14px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
                      >
                        Unpublish
                      </button>
                    ) : property.verification !== "Verified" ? (
                      <span className="text-[13px] text-[var(--muted-2)]">Verify first</span>
                    ) : property.totalBeds <= 0 ? (
                      <span className="text-[13px] text-[var(--muted-2)]">Add beds first</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirm({ id: property.id, next })}
                        className="text-[14px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
                      >
                        Publish
                      </button>
                    )}
                  </Td>
                </Tr>
              );
            })}
          </Table>
        ) : (
          <div className="rounded-[20px] border border-dashed border-[var(--line-strong)] px-8 py-16 text-center">
            <p className="text-[15.5px] font-bold text-[var(--ink)]">No properties match.</p>
            <p className="mx-auto mt-2 max-w-[380px] text-[14px] text-[var(--muted)]">
              Adjust the search term or clear the filters to see the full directory.
            </p>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.next === "Published" ? "Publish this property?" : "Unpublish this property?"}
        body={
          confirm?.next === "Published"
            ? "Students will be able to discover and enquire about this property."
            : "The property will be hidden from students. Existing enquiries are kept."
        }
        cta={confirm?.next === "Published" ? "Publish property" : "Unpublish property"}
        tone={confirm?.next === "Unpublished" ? "danger" : "default"}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          void setPublication(confirm.id, confirm.next);
        }}
      />
    </div>
  );
}
