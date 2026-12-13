import { useEffect, useRef, useState } from "react";
import { ChevronDown, MapPin } from "lucide-react";

const SUGGESTIONS = [
  "Gachibowli",
  "Kondapur",
  "Madhapur",
  "HITEC City",
  "Kukatpally",
  "Miyapur",
  "Nizampet",
  "Jubilee Hills",
  "Himayatnagar",
  "Begumpet",
  "Serilingampally",
  "Uppal",
];

interface LocalityPickerProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

/** A lightweight locality suggestion field with keyboard-friendly selection. */
export default function LocalityPicker({ value, onChange, error }: LocalityPickerProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const matches = SUGGESTIONS.filter((item) =>
    item.toLowerCase().includes(value.trim().toLowerCase())
  ).slice(0, 6);

  return (
    <div ref={wrapperRef}>
      <label
        htmlFor="pgstay-locality"
        className="block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]"
      >
        Locality
      </label>

      <div className="relative mt-2.5">
        <MapPin
          size={18}
          strokeWidth={1.8}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted-2)] transition-colors duration-200 peer-focus:text-[var(--forest-deep)]"
          aria-hidden="true"
        />
        <input
          id="pgstay-locality"
          type="text"
          value={value}
          autoComplete="address-level3"
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
          }}
          placeholder="Gachibowli"
          aria-invalid={Boolean(error)}
          className={`peer h-[56px] w-full rounded-[16px] border bg-[var(--surface-raised)] pl-11 pr-11 text-[15px] font-medium text-[var(--ink)] outline-none transition-all duration-200 placeholder:font-normal placeholder:text-[var(--placeholder)] focus:ring-4 ${
            error
              ? "border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[color-mix(in_srgb,var(--danger)_14%,transparent)]"
              : "border-[var(--line)] focus:border-[var(--forest-deep)] focus:ring-[color-mix(in_srgb,var(--forest-deep)_12%,transparent)]"
          }`}
        />
        <ChevronDown
          size={18}
          strokeWidth={2}
          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[var(--muted-2)]"
          aria-hidden="true"
        />

        {open && matches.length > 0 && (
          <ul className="absolute left-0 top-[calc(100%+8px)] z-20 w-full overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--surface-raised)] p-1.5 shadow-[0_24px_50px_-28px_rgba(20,42,32,0.5)]">
            {matches.map((item) => (
              <li key={item}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(item);
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[12px] px-3.5 py-2.5 text-left text-[15px] font-medium text-[var(--muted)] transition-colors hover:bg-[var(--badge)]/70 hover:text-[var(--ink)]"
                >
                  <MapPin size={15} strokeWidth={1.9} className="text-[var(--forest-deep)]" />
                  {item}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && <p className="mt-2 text-[13px] font-medium text-[var(--danger)]">{error}</p>}
    </div>
  );
}
