import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, MapPin, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import PropertyCard from "../components/PropertyCard";
import CompareBar from "../components/student/CompareBar";
import FilterChips from "../components/student/FilterChips";
import { useStudent } from "../components/student/studentContext";
import type { Stay, StayType } from "../lib/studentData";

const DEFAULT_CITIES = ["All cities", "Hyderabad", "Bengaluru", "Chennai", "Pune", "Delhi", "Mumbai"];

const TYPE_OPTIONS = ["Any", "Boys", "Girls", "Co-living"] as const;
const BUDGET_OPTIONS = ["Any", "Under ₹8k", "₹8k – ₹12k", "Above ₹12k"] as const;
const ROOM_OPTIONS = ["Any", "Shared", "Private"] as const;
const AVAILABILITY_OPTIONS = ["Any", "Available now", "Limited"] as const;

const SORT_OPTIONS = [
  { value: "recommended", label: "Recommended" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "nearest", label: "Nearest first" },
];

const PAGE_SIZE = 6;

export default function StudentExplore() {
  const {
    profile,
    stays,
    staysLoading,
    staysError,
    refreshStays,
    savedIds,
    toggleSaved,
    compareIds,
    toggleCompare,
    compareLimit,
  } = useStudent();
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const paramCity = searchParams.get("city");
  const cityOptions = Array.from(
    new Set([
      ...DEFAULT_CITIES,
      ...stays.map((item) => item.city).filter((value) => value.trim().length > 0),
    ])
  );
  const initialCity = paramCity && cityOptions.includes(paramCity) ? paramCity : "All cities";

  const [search, setSearch] = useState(initialQuery);
  const [appliedSearch, setAppliedSearch] = useState(initialQuery);
  const [city, setCity] = useState(initialCity);
  const [cityOpen, setCityOpen] = useState(false);
  const [type, setType] = useState<string>("Any");
  const [budget, setBudget] = useState<string>("Any");
  const [room, setRoom] = useState<string>("Any");
  const [availability, setAvailability] = useState<string>("Any");
  const [sort, setSort] = useState("recommended");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [sortOpen, setSortOpen] = useState(false);

  const resultsRef = useRef<HTMLDivElement>(null);
  const cityRef = useRef<HTMLDivElement>(null);
  const sortRef = useRef<HTMLDivElement>(null);
  const scrollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (cityRef.current && !cityRef.current.contains(target)) setCityOpen(false);
      if (sortRef.current && !sortRef.current.contains(target)) setSortOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    };
  }, []);

  const matches = (stay: Stay) => {
    if (city !== "All cities" && stay.city.toLowerCase() !== city.toLowerCase()) return false;
    if (type !== "Any" && stay.type !== type) return false;
    if (room !== "Any") {
      const hasRoomType =
        stay.rooms.length > 0
          ? stay.rooms.some((option) => option.type === room)
          : stay.roomType === room;
      if (!hasRoomType) return false;
    }
    if (availability === "Available now" && stay.availabilityTone !== "open") return false;
    if (availability === "Limited" && stay.availabilityTone !== "limited") return false;
    if (budget === "Under ₹8k" && stay.price >= 8000) return false;
    if (budget === "₹8k – ₹12k" && (stay.price < 8000 || stay.price > 12000)) return false;
    if (budget === "Above ₹12k" && stay.price <= 12000) return false;
    if (appliedSearch) {
      const query = appliedSearch.trim().toLowerCase();
      const haystack = [stay.name, stay.locality, stay.city, stay.type].map((value) =>
        value.toLowerCase()
      );
      if (!haystack.some((value) => value.includes(query))) return false;
    }
    return true;
  };

  const matched = stays.filter(matches);

  const results = [...matched].sort((a, b) => {
    if (sort === "price-asc") return a.price - b.price;
    if (sort === "price-desc") return b.price - a.price;
    if (sort === "nearest") {
      const toNumber = (value: string) => parseFloat(value) || 0;
      return toNumber(a.distance) - toNumber(b.distance);
    }
    return 0;
  });

  const visibleResults = results.slice(0, visible);
  const hasFilters =
    city !== "All cities" ||
    type !== "Any" ||
    budget !== "Any" ||
    room !== "Any" ||
    availability !== "Any" ||
    !!appliedSearch;

  const resetFilters = () => {
    setCity("All cities");
    setType("Any");
    setBudget("Any");
    setRoom("Any");
    setAvailability("Any");
    setAppliedSearch("");
    setSearch("");
    setVisible(PAGE_SIZE);
  };

  const applyFilter = (setter: (value: string) => void, value: string) => {
    setter(value);
    setVisible(PAGE_SIZE);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setAppliedSearch(search);
    setVisible(PAGE_SIZE);
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const firstName = profile.name.split(" ")[0];

  return (
    <div className="mx-auto w-full max-w-[1448px] px-[clamp(20px,5.46vw,72px)] pb-24 pt-12 lg:pt-16">
      {/* Welcome */}
      <div className="max-w-[640px]">
        <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
          Welcome back, {firstName}
        </span>
        <h1 className="mt-5 text-[clamp(30px,3.2vw,48px)] font-extrabold leading-[1.08] tracking-[-0.035em] text-[var(--ink)]">
          Find your place to feel at home.
        </h1>
        <p className="mt-4 text-[17px] leading-[1.6] text-[var(--muted)] lg:text-[19px]">
          Explore comfortable accommodation around your college and preferred location.
        </p>
      </div>

      {/* Search */}
      <form
        onSubmit={handleSubmit}
        className="mt-9 flex w-full max-w-[820px] flex-col gap-3 rounded-[26px] bg-[var(--surface-raised)] p-2.5 shadow-[0_22px_50px_-32px_rgba(20,42,32,0.5)] ring-1 ring-white/60 sm:flex-row sm:items-center"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3 pl-4">
          <Search size={21} strokeWidth={1.8} className="shrink-0 text-[var(--forest-deep)]" />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by locality or college"
            aria-label="Search by locality or college"
            className="w-full min-w-0 bg-transparent py-3 text-[15px] font-medium text-[var(--ink)] outline-none placeholder:font-normal placeholder:text-[var(--placeholder)] sm:py-0 sm:text-[16px]"
          />
        </div>

        <span className="hidden h-7 w-px bg-[var(--line-strong)] sm:block" aria-hidden="true" />

        <div className="relative" ref={cityRef}>
          <button
            type="button"
            onClick={() => setCityOpen((open) => !open)}
            aria-haspopup="listbox"
            aria-expanded={cityOpen}
            className="flex w-full items-center gap-2.5 rounded-full px-4 py-2 text-left transition-colors hover:bg-[var(--badge)]/60 sm:w-auto"
          >
            <MapPin size={19} strokeWidth={1.9} className="shrink-0 text-[var(--forest-deep)]" />
            <span className="flex-1 text-[15px] font-semibold text-[var(--ink)] sm:text-[16px]">
              {city}
            </span>
            <ChevronDown
              size={17}
              strokeWidth={2}
              className={`shrink-0 text-[var(--forest-deep)] transition-transform duration-300 ${
                cityOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {cityOpen && (
            <ul
              role="listbox"
              aria-label="Select city"
              className="absolute left-0 top-[calc(100%+12px)] z-30 w-[210px] overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--surface-raised)] p-1.5 shadow-[0_28px_60px_-28px_rgba(20,42,32,0.5)]"
            >
              {cityOptions.map((option) => (
                <li key={option}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={option === city}
                    onClick={() => {
                      setCity(option);
                      setCityOpen(false);
                      setVisible(PAGE_SIZE);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-[12px] px-3.5 py-2.5 text-left text-[15px] transition-colors ${
                      option === city
                        ? "bg-[var(--badge)] font-semibold text-[var(--ink)]"
                        : "font-medium text-[var(--muted-2)] hover:bg-[var(--badge)]/70"
                    }`}
                  >
                    <MapPin size={15} strokeWidth={1.9} className="text-[var(--forest-deep)]" />
                    {option}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="submit"
          className="inline-flex h-[52px] w-full shrink-0 items-center justify-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[16px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03] hover:shadow-[0_16px_28px_-16px_rgba(18,38,28,0.95)] active:scale-[0.98] sm:w-auto"
        >
          Search
          <ArrowRight size={17} strokeWidth={2.2} />
        </button>
      </form>

      {/* Filters */}
      <div className="mt-12 grid gap-8 border-y border-[var(--line)] py-9 sm:grid-cols-2 lg:grid-cols-4">
        <FilterChips
          label="Accommodation"
          value={type}
          options={TYPE_OPTIONS}
          onChange={(value) => applyFilter(setType, value as string | StayType)}
        />
        <FilterChips
          label="Monthly budget"
          value={budget}
          options={BUDGET_OPTIONS}
          onChange={(value) => applyFilter(setBudget, value)}
        />
        <FilterChips
          label="Room sharing"
          value={room}
          options={ROOM_OPTIONS}
          onChange={(value) => applyFilter(setRoom, value)}
        />
        <FilterChips
          label="Availability"
          value={availability}
          options={AVAILABILITY_OPTIONS}
          onChange={(value) => applyFilter(setAvailability, value)}
        />
      </div>

      {/* Results */}
      <div ref={resultsRef} className="mt-12 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 className="text-[clamp(22px,2vw,30px)] font-extrabold tracking-[-0.03em] text-[var(--ink)]">
              {staysLoading
                ? "Loading stays..."
                : `${results.length} ${results.length === 1 ? "stay" : "stays"}${
                    city !== "All cities" ? ` in ${city}` : ""
                  }`}
            </h2>
            <p className="mt-2 text-[15px] text-[var(--muted-2)]">
              {appliedSearch
                ? `Results for “${appliedSearch}”`
                : "Verified properties with direct owner contact."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[14.5px] font-semibold text-[var(--forest-deep)] underline decoration-[var(--line-strong)] underline-offset-[4px] transition-colors hover:text-[var(--forest)]"
              >
                Clear filters
              </button>
            )}

            {/* Sorting */}
            <div className="relative" ref={sortRef}>
              <button
                type="button"
                onClick={() => setSortOpen((open) => !open)}
                aria-haspopup="listbox"
                aria-expanded={sortOpen}
                className="inline-flex items-center gap-2.5 rounded-full border border-[var(--line-strong)] px-5 py-2.5 text-[14.5px] font-semibold text-[var(--muted)] transition-colors hover:border-[var(--forest-deep)] hover:text-[var(--ink)]"
              >
                Sort: {SORT_OPTIONS.find((option) => option.value === sort)?.label}
                <ChevronDown
                  size={15}
                  strokeWidth={2}
                  className={`text-[var(--forest-deep)] transition-transform duration-300 ${
                    sortOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {sortOpen && (
                <ul
                  role="listbox"
                  aria-label="Sort results"
                  className="absolute right-0 top-[calc(100%+10px)] z-30 w-[210px] overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--surface-raised)] p-1.5 shadow-[0_28px_60px_-28px_rgba(20,42,32,0.5)]"
                >
                  {SORT_OPTIONS.map((option) => (
                    <li key={option.value}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={option.value === sort}
                        onClick={() => {
                          setSort(option.value);
                          setSortOpen(false);
                          setVisible(PAGE_SIZE);
                        }}
                        className={`flex w-full items-center rounded-[12px] px-3.5 py-2.5 text-left text-[14.5px] transition-colors ${
                          option.value === sort
                            ? "bg-[var(--badge)] font-semibold text-[var(--ink)]"
                            : "font-medium text-[var(--muted-2)] hover:bg-[var(--badge)]/70"
                        }`}
                      >
                        {option.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {staysLoading ? (
          <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="aspect-[4/5] animate-pulse rounded-[28px] border border-[var(--line)] bg-[var(--surface-raised)]"
              />
            ))}
          </div>
        ) : staysError ? (
          <div className="mt-10 rounded-[24px] border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-8 py-12 text-center">
            <p className="text-[17px] font-bold text-[var(--ink)]">
              Unable to load stays right now
            </p>
            <p className="mx-auto mt-2 max-w-[440px] text-[14.5px] leading-[1.6] text-[var(--muted)]">
              {staysError}
            </p>
            <button
              type="button"
              onClick={() => void refreshStays()}
              className="mt-6 inline-flex h-[48px] items-center rounded-full bg-[var(--btn-bg)] px-7 text-[15px] font-semibold text-[var(--btn-fg)] transition duration-200 hover:scale-[1.02]"
            >
              Try again
            </button>
          </div>
        ) : results.length > 0 ? (
          <>
            <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
              {visibleResults.map((stay) => (
                <PropertyCard
                  key={stay.id}
                  property={stay}
                  roomType={`${stay.roomType} room`}
                  saved={savedIds.includes(stay.id)}
                  onToggleSave={() => toggleSaved(stay.id)}
                  compareChecked={compareIds.includes(stay.id)}
                  onToggleCompare={() => toggleCompare(stay.id)}
                  compareDisabled={compareIds.length >= compareLimit}
                  action={{ label: "View Details", to: `/student/stay/${stay.id}` }}
                />
              ))}
            </div>

            {visible < results.length && (
              <div className="mt-14 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisible((count) => count + PAGE_SIZE)}
                  className="inline-flex h-[52px] items-center gap-2.5 rounded-full border border-[var(--line-strong)] px-8 text-[15px] font-semibold text-[var(--forest-deep)] transition-all duration-300 hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
                >
                  Load more stays
                  <ArrowRight size={17} strokeWidth={2.1} />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="mt-10 rounded-[24px] border border-dashed border-[var(--line-strong)] px-8 py-16 text-center">
            <p className="text-[17px] font-bold text-[var(--ink)]">
              No stays match these filters yet.
            </p>
            <p className="mx-auto mt-3 max-w-[420px] text-[15px] leading-[1.6] text-[var(--muted)]">
              We are adding new properties around {profile.college} every week. Widen your
              filters or check back soon.
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-7 inline-flex h-[48px] items-center rounded-full border border-[var(--line-strong)] px-7 text-[15px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
              >
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>

      <CompareBar />
    </div>
  );
}
