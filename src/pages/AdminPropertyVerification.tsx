import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Link } from "react-router-dom";
import { useAdmin } from "../components/admin/adminContext";
import StatusBadge from "../components/admin/StatusBadge";
import { Table, Td, ThCell, Tr } from "../components/admin/Table";

export default function AdminPropertyVerification() {
  const { properties } = useAdmin();
  const [query, setQuery] = useState("");
  const [onlyPending, setOnlyPending] = useState(true);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return properties.filter((property) => {
      if (
        onlyPending &&
        property.verification !== "Pending Review" &&
        property.verification !== "Additional Information Required"
      ) {
        return false;
      }
      if (!term) return true;
      return [property.name, property.ownerName, property.locality, property.category].some(
        (value) => value.toLowerCase().includes(term)
      );
    });
  }, [properties, query, onlyPending]);

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[clamp(24px,2.4vw,34px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
            Property Verification
          </h1>
          <p className="mt-3 max-w-[560px] text-[15.5px] text-[var(--muted)]">
            Check submitted properties before they are published to students.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              size={17}
              strokeWidth={1.9}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted-2)]"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search properties"
              aria-label="Search properties"
              className="h-[46px] w-full rounded-full border border-[var(--line)] bg-[var(--surface-raised)] pl-11 pr-5 text-[14.5px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)] sm:w-[280px]"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyPending((value) => !value)}
            className={`h-[46px] rounded-full border px-5 text-[14px] font-semibold transition-colors duration-200 ${
              onlyPending
                ? "border-[var(--forest-deep)] bg-[var(--btn-bg)] text-[var(--btn-fg)]"
                : "border-[var(--line-strong)] text-[var(--muted-2)] hover:border-[var(--forest-deep)]"
            }`}
          >
            Pending only
          </button>
        </div>
      </header>

      <div className="mt-10">
        {rows.length > 0 ? (
          <Table
            headers={["Property", "Owner", "Location", "Category", "Submitted", "Status", ""]}
          >
            {rows.map((property) => (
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
                    <span className="block">{property.name}</span>
                  </span>
                </ThCell>
                <Td>{property.ownerName}</Td>
                <Td>
                  {property.locality}, {property.city}
                </Td>
                <Td>{property.category}</Td>
                <Td>{property.submittedOn}</Td>
                <Td>
                  <StatusBadge kind="verification" value={property.verification} />
                </Td>
                <Td>
                  <Link
                    to={`/admin/property-verification/${property.id}`}
                    className="text-[14px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
                  >
                    Review
                  </Link>
                </Td>
              </Tr>
            ))}
          </Table>
        ) : (
          <div className="rounded-[20px] border border-dashed border-[var(--line-strong)] px-8 py-16 text-center">
            <p className="text-[15.5px] font-bold text-[var(--ink)]">No properties to review.</p>
            <p className="mx-auto mt-2 max-w-[380px] text-[14px] text-[var(--muted)]">
              Submitted properties will appear here as soon as owners send them for
              verification.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
