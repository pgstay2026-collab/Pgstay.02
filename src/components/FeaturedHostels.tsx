import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import LoginGate from "./LoginGate";
import PropertyCard from "./PropertyCard";
import { PROPERTIES } from "../data/properties";

export default function FeaturedHostels() {
  return (
    <section id="featured-stays" className="relative bg-[var(--surface)]">
      <div className="mx-auto w-full max-w-[1648px] px-[clamp(20px,5.46vw,90px)] pb-[86px] pt-[64px] lg:pb-[118px] lg:pt-[124px]">
        {/* Section introduction */}
        <div className="flex flex-col gap-9 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
          <div className="max-w-[760px]">
            <span className="text-[13px] font-semibold uppercase tracking-[0.22em] text-[var(--forest-deep)]">
              Explore Selected Stays
            </span>

            <h2 className="mt-6 text-[clamp(32px,3.5vw,54px)] font-extrabold leading-[1.08] tracking-[-0.035em] text-[var(--ink)]">
              Places that feel like home.
            </h2>

            <p className="mt-5 max-w-[640px] text-[17px] leading-[1.55] text-[var(--muted)] lg:text-[19px]">
              Discover a few thoughtfully selected accommodation options around your
              college.
            </p>
          </div>

          <Link
            to="/student/explore"
            className="group inline-flex shrink-0 items-center gap-2 text-[16px] font-semibold text-[var(--forest-deep)] transition-colors duration-200 hover:text-[var(--forest)] lg:text-[17px]"
          >
            View all stays
            <ArrowRight
              size={18}
              strokeWidth={2.1}
              className="transition-transform duration-300 group-hover:translate-x-1.5"
            />
          </Link>
        </div>

        {/* Featured properties */}
        <div className="mt-14 grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2 lg:mt-[76px] lg:grid-cols-3 lg:gap-x-9 lg:gap-y-16">
          {PROPERTIES.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      </div>

      <LoginGate />
    </section>
  );
}
