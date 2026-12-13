import { useEffect, useRef, useState } from "react";
import { BedDouble, Plus, Trash2 } from "lucide-react";
import type { Bed, BedStatus } from "../../lib/ownerData";

const MANUAL_STATUSES: BedStatus[] = ["Available", "Reserved", "Maintenance"];

const TILE_TONE: Record<BedStatus, string> = {
  Available: "bg-[var(--surface-raised)] text-[var(--forest-deep)] border-[var(--line-strong)]",
  Occupied: "bg-[var(--forest-deep)] text-[var(--btn-fg)] border-[var(--forest-deep)]",
  Reserved: "bg-[var(--badge)] text-[var(--badge-text)] border-[var(--badge)]",
  Maintenance: "bg-[var(--line)]/60 text-[var(--muted-2)] border-[var(--line)]",
};

interface BedBoardProps {
  beds: Bed[];
  onStatusChange: (bedId: string, status: BedStatus) => void;
  onAddBed?: () => void;
  onRemoveBed?: (bedId: string) => void;
}

/**
 * A calm visual inventory of beds. Each bed is a single tile whose colour
 * carries its status; clicking opens status controls and bed actions.
 */
export default function BedBoard({
  beds,
  onStatusChange,
  onAddBed,
  onRemoveBed,
}: BedBoardProps) {
  const [openBed, setOpenBed] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openBed) return;
    const onPointerDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpenBed(null);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [openBed]);

  return (
    <div className="flex flex-wrap items-start gap-2.5" ref={wrapperRef}>
      {beds.map((bed) => {
        const isOccupied = bed.status === "Occupied";

        return (
          <div key={bed.id} className="relative">
            <button
              type="button"
              onClick={() => setOpenBed(openBed === bed.id ? null : bed.id)}
              aria-label={`Bed ${bed.label} — ${bed.status}`}
              aria-expanded={openBed === bed.id}
              className={`flex h-[54px] w-[54px] flex-col items-center justify-center gap-1 rounded-[16px] border text-[12px] font-bold transition-transform duration-200 hover:-translate-y-[2px] ${
                TILE_TONE[bed.status]
              }`}
            >
              <BedDouble size={17} strokeWidth={1.9} />
              <span className="leading-none">{bed.label}</span>
            </button>

            {bed.resident && isOccupied && (
              <span className="mt-1.5 block max-w-[54px] truncate text-center text-[11.5px] text-[var(--muted-2)]">
                {bed.resident}
              </span>
            )}

            {openBed === bed.id && (
              <div className="absolute left-0 top-[calc(100%+8px)] z-20 w-[184px] overflow-hidden rounded-[16px] border border-[var(--line)] bg-[var(--surface-raised)] p-1.5 shadow-[0_24px_50px_-26px_rgba(20,42,32,0.5)]">
                {isOccupied ? (
                  <p className="px-3 py-2 text-[12.5px] leading-[1.45] text-[var(--muted-2)]">
                    Occupied via active admission. Check out resident to free this bed.
                  </p>
                ) : (
                  <>
                    {MANUAL_STATUSES.map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => {
                          onStatusChange(bed.id, status);
                          setOpenBed(null);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[13.5px] transition-colors ${
                          status === bed.status
                            ? "bg-[var(--badge)] font-semibold text-[var(--ink)]"
                            : "font-medium text-[var(--muted-2)] hover:bg-[var(--badge)]/70"
                        }`}
                      >
                        <span
                          className={`h-[9px] w-[9px] shrink-0 rounded-full ${
                            status === "Available"
                              ? "bg-[var(--forest-deep)]"
                              : status === "Reserved"
                                ? "bg-[var(--line-strong)]"
                                : "bg-[var(--muted-2)]"
                          }`}
                          aria-hidden="true"
                        />
                        {status}
                      </button>
                    ))}
                    {onRemoveBed && (
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveBed(bed.id);
                          setOpenBed(null);
                        }}
                        className="mt-1 flex w-full items-center gap-2 border-t border-[var(--line)] px-3 py-2 text-left text-[13px] font-medium text-[var(--danger)] transition-colors hover:bg-[var(--badge)]/50"
                      >
                        <Trash2 size={13} strokeWidth={2} />
                        Remove bed
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}

      {onAddBed && (
        <button
          type="button"
          onClick={onAddBed}
          aria-label="Add bed"
          title="Add bed"
          className="flex h-[54px] w-[54px] flex-col items-center justify-center gap-1 rounded-[16px] border border-dashed border-[var(--line-strong)] text-[11px] font-semibold text-[var(--muted-2)] transition-colors hover:border-[var(--forest-deep)] hover:text-[var(--forest-deep)]"
        >
          <Plus size={16} strokeWidth={2} />
          <span className="leading-none">Bed</span>
        </button>
      )}
    </div>
  );
}
