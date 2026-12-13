import { BadgeCheck, Handshake, ListChecks, MapPin } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Reveal from "./Reveal";

interface Benefit {
  Icon: LucideIcon;
  title: string;
  body: string;
}

const BENEFITS: Benefit[] = [
  {
    Icon: BadgeCheck,
    title: "Verified Properties",
    body: "Discover properties reviewed through our verification process.",
  },
  {
    Icon: MapPin,
    title: "Nearby Accommodation",
    body: "Explore stays around your college and preferred locality.",
  },
  {
    Icon: ListChecks,
    title: "Transparent Information",
    body: "Understand pricing, amenities and accommodation details before enquiring.",
  },
  {
    Icon: Handshake,
    title: "Direct Owner Connection",
    body: "Connect with property owners without unnecessary intermediaries.",
  },
];

export default function WhyPGStay() {
  return (
    <section id="why-pgstay" className="relative bg-[var(--surface)]">
      <div className="mx-auto w-full max-w-[1648px] px-[clamp(20px,5.46vw,90px)] pb-[86px] pt-[86px] lg:pb-[124px] lg:pt-[132px]">
        <div className="grid grid-cols-1 items-start gap-14 lg:grid-cols-12 lg:gap-16">
          {/* Copy + benefits */}
          <div className="lg:col-span-7">
            <Reveal>
              <span className="text-[13px] font-semibold uppercase tracking-[0.22em] text-[var(--forest-deep)]">
                Why Students Choose PGStay
              </span>

              <h2 className="mt-6 max-w-[640px] text-[clamp(32px,3.4vw,52px)] font-extrabold leading-[1.08] tracking-[-0.035em] text-[var(--ink)]">
                More than finding a room. Finding the right place.
              </h2>

              <p className="mt-6 max-w-[540px] text-[17px] leading-[1.6] text-[var(--muted)] lg:text-[19px]">
                Choosing where you stay matters. PGStay makes discovering your next
                accommodation easier and more transparent.
              </p>
            </Reveal>

            {/* Benefits — separated by hairlines, never boxed */}
            <ul className="mt-14 list-none grid grid-cols-1 gap-x-14 gap-y-10 sm:grid-cols-2 lg:mt-[76px]">
              {BENEFITS.map(({ Icon, title, body }, index) => (
                <Reveal key={title} delay={index * 90}>
                  <li className="border-t border-[var(--line)] pt-6">
                    <Icon size={21} strokeWidth={1.7} className="text-[var(--forest-deep)]" />
                    <h3 className="mt-4 text-[17px] font-extrabold tracking-[-0.015em] text-[var(--ink)]">
                      {title}
                    </h3>
                    <p className="mt-2.5 max-w-[300px] text-[15px] leading-[1.6] text-[var(--muted)]">
                      {body}
                    </p>
                  </li>
                </Reveal>
              ))}
            </ul>
          </div>

          {/* Photography */}
          <div className="lg:col-span-5">
            <Reveal delay={120}>
              <div className="relative mx-auto w-full max-w-[480px] lg:ml-auto lg:max-w-none">
                <img
                  src="/images/interior-1.jpg"
                  alt="Sunlit common lounge in a student residence with timber joinery and indoor plants"
                  loading="lazy"
                  className="aspect-[4/5] w-full rounded-[28px] object-cover"
                />

                {/* Overlapping architectural detail */}
                <img
                  src="/images/interior-2.jpg"
                  alt="Warm timber slat corridor detail in a student residence"
                  loading="lazy"
                  className="absolute -bottom-10 -left-8 hidden w-[210px] rounded-[20px] border-[6px] border-[var(--surface)] object-cover shadow-[0_18px_40px_-24px_rgba(20,42,32,0.5)] lg:block"
                />
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
