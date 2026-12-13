import { MapPin } from "lucide-react";
import HeroPhoto from "./HeroPhoto";
import HeroSearch from "./HeroSearch";
import TrustBar from "./TrustBar";

export default function Hero() {
  return (
    <section id="top" className="relative pb-[72px] lg:pb-[240px]">
      <div className="mx-auto w-full max-w-[1648px] px-[clamp(20px,5.46vw,90px)] pt-[50px] lg:pt-[65px]">
        <div className="relative z-10 max-w-[900px]">
          {/* Location badge */}
          <span className="inline-flex items-center gap-2.5 rounded-full bg-[var(--badge)] px-[18px] py-[10px] text-[16px] font-medium leading-none text-[var(--badge-text)] lg:text-[17px]">
            <MapPin size={18} strokeWidth={2} className="shrink-0" />
            Find &middot; Compare &middot; Stay
          </span>

          {/* Headline */}
          <h1 className="mt-[26px] text-[clamp(40px,6.55vw,108px)] font-extrabold leading-[0.94] tracking-[-0.035em] lg:mt-[31px]">
            <span className="block whitespace-nowrap text-[var(--ink)]">Your Perfect</span>
            <span className="block whitespace-nowrap text-[var(--forest)]">
              PG{" "}
              <span className="relative inline-block">
                Awaits
                <svg
                  className="absolute -bottom-[25px] left-0 h-[34px] w-[114%]"
                  viewBox="0 0 260 22"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M 6 17 C 64 4 154 1 256 12"
                    stroke="var(--forest)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
              </span>
            </span>
          </h1>

          {/* Supporting copy */}
          <p className="mt-[22px] max-w-[545px] text-[18px] font-normal leading-[1.5] text-[var(--muted)] lg:mt-[39px] lg:text-[22px] lg:leading-[1.42]">
            Discover the best hostels and PG accommodations
            <br className="hidden lg:block" /> near your college. Live comfortably, stay
            connected.
          </p>

          {/* Search */}
          <HeroSearch />
        </div>
      </div>

      {/* Photograph — flows beneath the copy on small screens, anchors to the right on desktop */}
      <HeroPhoto />

      <TrustBar />
    </section>
  );
}
