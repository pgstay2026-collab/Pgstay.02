import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Link } from "react-router-dom";
import { useAdmin } from "../components/admin/adminContext";
import StatusBadge from "../components/admin/StatusBadge";
import { Table, Td, ThCell, Tr } from "../components/admin/Table";

export default function AdminOwners() {
  const { owners, properties } = useAdmin();
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return owners.filter((owner) => {
      if (!term) return true;
      return [owner.name, owner.businessName, owner.email, owner.phone].some((value) =>
        value.toLowerCase().includes(term)
      );
    });
  }, [owners, query]);

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[clamp(24px,2.4vw,34px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
            Owners
          </h1>
          <p className="mt-3 max-w-[560px] text-[15.5px] text-[var(--muted)]">
            Property owners registered on the platform and the listings they manage.
          </p>
        </div>

        <div className="relative">
          <Search
            size={17}
            strokeWidth={1.9}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted-2)]"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search owners"
            aria-label="Search owners"
            className="h-[46px] w-full rounded-full border border-[var(--line)] bg-[var(--surface-raised)] pl-11 pr-5 text-[14.5px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)] sm:w-[300px]"
          />
        </div>
      </header>

      <div className="mt-10">
        {rows.length > 0 ? (
          <Table headers={["Owner", "Contact", "Properties", "Verification", "Registered", "Status", ""]}>
            {rows.map((owner) => {
              const owned = properties.filter((property) => property.ownerId === owner.id);

              return (
                <Tr key={owner.id}>
                  <ThCell>
                    <span className="block">{owner.businessName}</span>
                    <span className="mt-1 block text-[13px] font-normal text-[var(--muted-2)]">
                      {owner.name}
                    </span>
                  </ThCell>
                  <Td>
                    <span className="block">{owner.email}</span>
                    <span className="mt-1 block text-[13px] text-[var(--muted-2)]">
                      {owner.phone}
                    </span>
                  </Td>
                  <Td>
                    <span className="block text-[var(--ink)]">{owned.length}</span>
                    {owned.length > 0 && (
                      <span className="mt-1 block text-[13px] text-[var(--muted-2)]">
                        {owned
                          .slice(0, 2)
                          .map((property) => property.name)
                          .join(", ")}
                        {owned.length > 2 ? " +" : ""}
                      </span>
                    )}
                  </Td>
                  <Td>
                    <StatusBadge kind="verification" value={owner.verification} />
                  </Td>
                  <Td>{owner.registeredOn}</Td>
                  <Td>
                    <StatusBadge kind="account" value={owner.account} />
                  </Td>
                  <Td>
                    <Link
                      to={`/admin/owner-verification/${owner.id}`}
                      className="text-[14px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
                    >
                      Inspect
                    </Link>
                  </Td>
                </Tr>
              );
            })}
          </Table>
        ) : (
          <div className="rounded-[20px] border border-dashed border-[var(--line-strong)] px-8 py-16 text-center">
            <p className="text-[15.5px] font-bold text-[var(--ink)]">No owners match.</p>
            <p className="mx-auto mt-2 max-w-[380px] text-[14px] text-[var(--muted)]">
              Try a different name, business or email address.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
