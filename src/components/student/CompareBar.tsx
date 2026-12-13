import { ArrowRight, X } from "lucide-react";
import { Link } from "react-router-dom";
import { STAYS } from "../../lib/studentData";
import { useStudent } from "./studentContext";

/**
 * A compact indicator of the properties currently queued for comparison.
 * Appears as soon as the student picks a first property.
 */
export default function CompareBar() {
  const { compareIds, toggleCompare, clearCompare } = useStudent();

  const selected = STAYS.filter((stay) => compareIds.includes(stay.id));

  if (selected.length === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-[var(--surface-raised)]/96 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1448px] items-center gap-4 px-[clamp(20px,5.46vw,72px)] py-3.5">
        <div className="flex shrink-0 -space-x-3">
          {selected.map((stay) => (
            <span
              key={stay.id}
              className="relative h-11 w-11 overflow-hidden rounded-[12px] bg-[var(--badge)] ring-2 ring-[var(--surface-raised)]"
            >
              <img
                src={stay.image}
                alt={stay.name}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => toggleCompare(stay.id)}
                aria-label={`Remove ${stay.name} from comparison`}
                className="absolute inset-0 grid place-items-center bg-[rgba(13,23,18,0.55)] text-white opacity-0 transition-opacity duration-200 hover:opacity-100"
              >
                <X size={15} strokeWidth={2.4} />
              </button>
            </span>
          ))}
        </div>

        <p className="min-w-0 flex-1 truncate text-[14px] text-[var(--muted)]">
          <span className="font-semibold text-[var(--ink)]">
            {selected.length} of 3
          </span>{" "}
          {selected.length === 1 ? "property" : "properties"} selected
          {selected.length === 1 && (
            <span className="hidden sm:inline"> — add one more to compare</span>
          )}
        </p>

        <button
          type="button"
          onClick={clearCompare}
          className="hidden text-[14px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)] sm:block"
        >
          Clear
        </button>

        <Link
          to="/student/compare"
          className="inline-flex h-[42px] shrink-0 items-center gap-2 rounded-full bg-[var(--btn-bg)] px-5 text-[14.5px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
        >
          Compare
          <ArrowRight size={16} strokeWidth={2.2} />
        </Link>
      </div>
    </div>
  );
}
