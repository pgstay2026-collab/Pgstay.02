import { Bookmark } from "lucide-react";
import { Link } from "react-router-dom";
import PropertyCard from "../components/PropertyCard";
import { useStudent } from "../components/student/studentContext";

export default function StudentSaved() {
  const { stays, savedIds, toggleSaved, compareIds, toggleCompare, compareLimit } = useStudent();

  const saved = stays.filter((stay) => savedIds.includes(stay.id));

  return (
    <div className="mx-auto w-full max-w-[1448px] px-[clamp(20px,5.46vw,72px)] pb-28 pt-12 lg:pt-16">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[620px]">
          <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
            Saved properties
          </span>
          <h1 className="mt-5 text-[clamp(28px,3vw,44px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
            The ones you liked.
          </h1>
          <p className="mt-4 text-[17px] leading-[1.6] text-[var(--muted)]">
            Keep a shortlist while you compare, then reach out to the owners you prefer.
          </p>
        </div>

        {saved.length > 0 && (
          <Link
            to="/student/explore"
            className="inline-flex h-[48px] shrink-0 items-center self-start rounded-full border border-[var(--line-strong)] px-6 text-[14.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50 lg:self-auto"
          >
            Find more stays
          </Link>
        )}
      </header>

      {saved.length > 0 ? (
        <>
          <p className="mt-10 text-[13.5px] text-[var(--muted-2)]">
            {saved.length} saved {saved.length === 1 ? "property" : "properties"}
          </p>

          <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {saved.map((stay) => (
              <PropertyCard
                key={stay.id}
                property={stay}
                roomType={`${stay.roomType} room`}
                saved
                onToggleSave={() => toggleSaved(stay.id)}
                compareChecked={compareIds.includes(stay.id)}
                onToggleCompare={() => toggleCompare(stay.id)}
                compareDisabled={compareIds.length >= compareLimit}
                action={{ label: "View Details", to: `/student/stay/${stay.id}` }}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="mt-12 rounded-[24px] border border-dashed border-[var(--line-strong)] px-8 py-20 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
            <Bookmark size={22} strokeWidth={1.7} />
          </span>
          <p className="mt-6 text-[18px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
            Nothing saved yet.
          </p>
          <p className="mx-auto mt-3 max-w-[420px] text-[15px] leading-[1.6] text-[var(--muted)]">
            Tap the bookmark on any property you like and it will wait for you here.
          </p>
          <Link
            to="/student/explore"
            className="mt-7 inline-flex h-[50px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[15.5px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
          >
            Explore stays
          </Link>
        </div>
      )}
    </div>
  );
}
