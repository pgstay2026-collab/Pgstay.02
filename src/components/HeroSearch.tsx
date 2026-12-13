import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, MapPin, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";

const CITIES = ["Hyderabad", "Bengaluru", "Chennai", "Pune", "Delhi", "Mumbai"];

export default function HeroSearch() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("Hyderabad");
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setSearching(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (city) params.set("city", city);
    const qs = params.toString();
    navigate(qs ? `/student/explore?${qs}` : "/student/explore");
  };

  return (
    <form
      onSubmit={handleSubmit}
      id="explore"
      className="mt-[34px] w-full max-w-[812px] rounded-[32px] bg-[var(--surface-raised)] p-2 shadow-[0_26px_60px_-34px_rgba(20,42,32,0.55)] ring-1 ring-white/60 lg:h-[80px] lg:flex lg:items-center lg:rounded-full"
    >
      {/* Search field */}
      <div className="flex min-w-0 flex-1 items-center gap-[22px] pl-4 lg:h-full lg:max-w-[380px] lg:pl-4 lg:mr-[34px]">
        <Search size={23} strokeWidth={1.7} className="shrink-0 text-[var(--forest-deep)]" />
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search near your college or locality..."
          aria-label="Search near your college or locality"
          className="pg-input w-full min-w-0 bg-transparent py-4 pr-4 text-[15px] font-medium text-[var(--ink)] outline-none lg:py-0 lg:pr-0 lg:text-[18px]"
        />
      </div>

      {/* Divider + location */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-0 lg:mr-[34px]">
        <span className="hidden h-[26px] w-px bg-[var(--line-strong)] lg:block" aria-hidden="true" />
        <div className="relative lg:ml-[36px]" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-haspopup="listbox"
            aria-expanded={open}
            className="flex w-full items-center gap-2.5 rounded-full px-5 py-2.5 text-left transition-colors hover:bg-[var(--badge)]/70 lg:w-auto lg:px-1 lg:py-0"
          >
            <MapPin size={21} strokeWidth={1.9} className="shrink-0 text-[var(--forest-deep)]" />
            <span className="flex-1 text-[17px] font-semibold text-[var(--ink)] lg:text-[18px]">
              {city}
            </span>
            <ChevronDown
              size={18}
              strokeWidth={2}
              className={`shrink-0 text-[var(--forest-deep)] transition-transform duration-300 ${
                open ? "rotate-180" : ""
              }`}
            />
          </button>

          {open && (
            <ul
              role="listbox"
              aria-label="Select city"
              className="absolute left-0 top-[calc(100%+14px)] z-30 w-[220px] overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface-raised)] p-2 shadow-[0_28px_60px_-28px_rgba(20,42,32,0.5)]"
            >
              {CITIES.map((option) => (
                <li key={option}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={option === city}
                    onClick={() => {
                      setCity(option);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-[16px] transition-colors ${
                      option === city
                        ? "bg-[var(--badge)] font-semibold text-[var(--ink)]"
                        : "font-medium text-[var(--muted-2)] hover:bg-[var(--badge)]/70"
                    }`}
                  >
                    <MapPin size={16} strokeWidth={1.9} className="text-[var(--forest-deep)]" />
                    {option}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Submit */}
      <button
        type="submit"
        className="mt-3 inline-flex h-[54px] w-full shrink-0 items-center justify-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[17px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03] hover:shadow-[0_16px_28px_-16px_rgba(18,38,28,0.95)] active:scale-[0.98] lg:mt-0 lg:h-[52px] lg:w-[150px] lg:text-[18px]"
      >
        {searching ? "Searching" : "Search"}
        <ArrowRight size={18} strokeWidth={2.2} />
      </button>
    </form>
  );
}
