import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useAdmin } from "../components/admin/adminContext";
import StatusBadge from "../components/admin/StatusBadge";
import { Table, Td, ThCell, Tr } from "../components/admin/Table";

export default function AdminEnquiries() {
  const { enquiries } = useAdmin();

  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return enquiries.filter((enquiry) => {
      if (!term) return true;
      return [enquiry.studentName, enquiry.propertyName, enquiry.ownerName, enquiry.locality].some(
        (value) => value.toLowerCase().includes(term)
      );
    });
  }, [enquiries, query]);

  const open = enquiries.filter((enquiry) => enquiry.status === "New").length;

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[clamp(24px,2.4vw,34px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
            Enquiries
          </h1>
          <p className="mt-3 max-w-[600px] text-[15.5px] text-[var(--muted)]">
            Platform-wide view of student enquiries. Owners manage their own conversations
            from their workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <span className="text-[13.5px] text-[var(--muted-2)]">
            {open} awaiting a first response
          </span>
          <div className="relative">
            <Search
              size={17}
              strokeWidth={1.9}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted-2)]"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search enquiries"
              aria-label="Search enquiries"
              className="h-[46px] w-full rounded-full border border-[var(--line)] bg-[var(--surface-raised)] pl-11 pr-5 text-[14.5px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)] sm:w-[280px]"
            />
          </div>
        </div>
      </header>

      <div className="mt-10">
        {rows.length > 0 ? (
          <Table headers={["Student", "Property", "Owner", "Date", "Status", ""]}>
            {rows.map((enquiry) => (
              <Tr key={enquiry.id}>
                <ThCell>{enquiry.studentName}</ThCell>
                <Td>
                  <span className="block text-[var(--ink)]">{enquiry.propertyName}</span>
                  <span className="mt-1 block text-[13px] text-[var(--muted-2)]">
                    {enquiry.locality}
                    {enquiry.roomInterest ? ` · ${enquiry.roomInterest}` : ""}
                  </span>
                </Td>
                <Td>{enquiry.ownerName}</Td>
                <Td>{enquiry.date}</Td>
                <Td>
                  <StatusBadge kind="enquiry" value={enquiry.status} />
                </Td>
                <Td>
                  <button
                    type="button"
                    onClick={() =>
                      setExpanded(expanded === enquiry.id ? null : enquiry.id)
                    }
                    className="text-[14px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
                  >
                    {expanded === enquiry.id ? "Hide" : "Inspect"}
                  </button>
                </Td>
              </Tr>
            ))}
          </Table>
        ) : (
          <div className="rounded-[20px] border border-dashed border-[var(--line-strong)] px-8 py-16 text-center">
            <p className="text-[15.5px] font-bold text-[var(--ink)]">No enquiries match.</p>
            <p className="mx-auto mt-2 max-w-[380px] text-[14px] text-[var(--muted)]">
              Try a different student, property or owner name.
            </p>
          </div>
        )}
      </div>

      {expanded && (
        <div className="mt-6 rounded-[20px] border border-[var(--line)] bg-[var(--surface-raised)] p-7">
          {(() => {
            const enquiry = enquiries.find((item) => item.id === expanded);
            if (!enquiry) return null;
            return (
              <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
                    Enquiry record
                  </p>
                  <p className="mt-3 text-[15px] font-bold text-[var(--ink)]">
                    {enquiry.studentName} &rarr; {enquiry.propertyName}
                  </p>
                  <p className="mt-1.5 text-[13.5px] text-[var(--muted-2)]">
                    {enquiry.ownerName} &middot; {enquiry.date}
                    {enquiry.roomInterest ? ` · ${enquiry.roomInterest}` : ""}
                  </p>
                </div>
                <StatusBadge kind="enquiry" value={enquiry.status} />
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
