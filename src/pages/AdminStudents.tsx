import { Fragment, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useAdmin } from "../components/admin/adminContext";
import ConfirmDialog from "../components/admin/ConfirmDialog";
import StatusBadge from "../components/admin/StatusBadge";
import { Table, Td, ThCell, Tr } from "../components/admin/Table";
import type { AccountStatus } from "../lib/adminData";

export default function AdminStudents() {
  const { students, enquiries, setStudentAccount } = useAdmin();

  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; next: AccountStatus } | null>(null);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return students.filter((student) => {
      if (!term) return true;
      return [student.name, student.studentId, student.email, student.college].some((value) =>
        value.toLowerCase().includes(term)
      );
    });
  }, [students, query]);

  return (
    <div className="mx-auto w-full max-w-[1320px]">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[clamp(24px,2.4vw,34px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
            Students
          </h1>
          <p className="mt-3 max-w-[560px] text-[15.5px] text-[var(--muted)]">
            Registered student accounts and their enquiry activity.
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
            placeholder="Search students"
            aria-label="Search students"
            className="h-[46px] w-full rounded-full border border-[var(--line)] bg-[var(--surface-raised)] pl-11 pr-5 text-[14.5px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:border-[var(--forest-deep)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)] sm:w-[300px]"
          />
        </div>
      </header>

      <div className="mt-10">
        {rows.length > 0 ? (
          <Table headers={["Student", "Student ID", "College", "Registered", "Enquiries", "Status", ""]}>
            {rows.map((student) => {
              const activity = enquiries.filter(
                (enquiry) => enquiry.studentName === student.name
              );
              const next: AccountStatus =
                student.account === "Active" ? "Suspended" : "Active";

              return (
                <Fragment key={student.id}>
                  <Tr>
                    <ThCell>
                      <span className="block">{student.name}</span>
                      <span className="mt-1 block text-[13px] font-normal text-[var(--muted-2)]">
                        {student.email}
                      </span>
                    </ThCell>
                    <Td>{student.studentId}</Td>
                    <Td>{student.college}</Td>
                    <Td>{student.registeredOn}</Td>
                    <Td>{student.enquiries}</Td>
                    <Td>
                      <StatusBadge kind="account" value={student.account} />
                    </Td>
                    <Td>
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() =>
                            setExpanded(expanded === student.id ? null : student.id)
                          }
                          className="text-[14px] font-semibold text-[var(--forest-deep)] transition-colors hover:text-[var(--forest)]"
                        >
                          {expanded === student.id ? "Hide" : "View"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirm({ id: student.id, next })}
                          className="text-[14px] font-semibold text-[var(--muted-2)] transition-colors hover:text-[var(--danger)]"
                        >
                          {next === "Suspended" ? "Suspend" : "Reactivate"}
                        </button>
                      </div>
                    </Td>
                  </Tr>

                  {expanded === student.id && (
                    <tr className="border-b border-[var(--line)]">
                      <td colSpan={7} className="bg-[var(--badge)]/25 px-2 pb-6 pt-1">
                        <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
                          Enquiry activity
                        </p>
                        {activity.length > 0 ? (
                          <ul className="mt-3 space-y-2">
                            {activity.map((enquiry) => (
                              <li
                                key={enquiry.id}
                                className="flex flex-wrap items-center justify-between gap-4 text-[14px] text-[var(--muted)]"
                              >
                                <span>
                                  {enquiry.propertyName}
                                  <span className="text-[var(--muted-2)]">
                                    {" "}
                                    &middot; {enquiry.locality}
                                  </span>
                                </span>
                                <span className="flex items-center gap-4">
                                  <span className="text-[13px] text-[var(--muted-2)]">
                                    {enquiry.date}
                                  </span>
                                  <StatusBadge kind="enquiry" value={enquiry.status} />
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-3 text-[14px] text-[var(--muted)]">
                            This student has not sent any enquiries yet.
                          </p>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </Table>
        ) : (
          <div className="rounded-[20px] border border-dashed border-[var(--line-strong)] px-8 py-16 text-center">
            <p className="text-[15.5px] font-bold text-[var(--ink)]">No students match.</p>
            <p className="mx-auto mt-2 max-w-[380px] text-[14px] text-[var(--muted)]">
              Try a different name, email or student ID.
            </p>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={
          confirm?.next === "Suspended" ? "Suspend this account?" : "Reactivate this account?"
        }
        body={
          confirm?.next === "Suspended"
            ? "The student will no longer be able to sign in or send enquiries."
            : "The student will regain access to the platform immediately."
        }
        cta={confirm?.next === "Suspended" ? "Suspend account" : "Reactivate account"}
        tone={confirm?.next === "Suspended" ? "danger" : "default"}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          setStudentAccount(confirm.id, confirm.next);
        }}
      />
    </div>
  );
}
