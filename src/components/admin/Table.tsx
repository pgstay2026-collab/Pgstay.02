import type { ReactNode } from "react";

export function Table({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left">
        <thead>
          <tr className="border-b border-[var(--line)]">
            {headers.map((header) => (
              <th
                key={header}
                className="pb-4 pr-5 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-2)] last:pr-0"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Tr({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <tr
      onClick={onClick}
      className={`border-b border-[var(--line)] transition-colors duration-200 last:border-b-0 ${
        onClick ? "cursor-pointer hover:bg-[var(--badge)]/25" : ""
      }`}
    >
      {children}
    </tr>
  );
}

export function Td({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <td className={`py-4 pr-5 align-middle text-[14.5px] text-[var(--muted)] last:pr-0 ${className}`}>
      {children}
    </td>
  );
}

export function ThCell({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <th scope="row" className={`py-4 pr-5 align-middle text-[14.5px] font-semibold text-[var(--ink)] last:pr-0 ${className}`}>
      {children}
    </th>
  );
}
