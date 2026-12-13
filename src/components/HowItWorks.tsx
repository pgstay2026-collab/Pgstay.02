import { Bookmark, MessageCircle, Scale, Search } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import Reveal from "./Reveal";

interface Step {
  number: string;
  Icon: LucideIcon;
  title: string;
  body: string;
}

const STEPS: Step[] = [
  {
    number: "01",
    Icon: Search,
    title: "Discover",
    body: "Explore selected hostels and PGs around your college and preferred location.",
  },
  {
    number: "02",
    Icon: Bookmark,
    title: "Save",
    body: "Bookmark the properties that catch your eye and keep them in one shortlist.",
  },
  {
    number: "03",
    Icon: Scale,
    title: "Compare",
    body: "Compare amenities, pricing, locations and accommodation options.",
  },
  {
    number: "04",
    Icon: MessageCircle,
    title: "Connect",
    body: "Connect directly with property owners and arrange your visit.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="relative bg-[var(--surface)]">
      <div className="mx-auto w-full max-w-[1648px] px-[clamp(20px,5.46vw,90px)] pb-[86px] pt-[86px] lg:pb-[124px] lg:pt-[132px]">
        {/* Introduction */}
        <Reveal>
          <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between lg:gap-20">
            <div className="max-w-[760px]">
              <span className="text-[13px] font-semibold uppercase tracking-[0.22em] text-[var(--forest-deep)]">
                How PGStay Works
              </span>
              <h2 className="mt-6 text-balance text-[clamp(32px,3.5vw,54px)] font-extrabold leading-[1.08] tracking-[-0.035em] text-[var(--ink)]">
                Finding your stay, made simple.
              </h2>
            </div>
            <p className="max-w-[420px] text-[17px] leading-[1.55] text-[var(--muted)] lg:pb-2 lg:text-[19px]">
              From discovering the right place to connecting with its owner, everything
              starts here.
            </p>
          </div>
        </Reveal>

        {/* Steps */}
        <ol className="relative mt-16 list-none grid grid-cols-1 gap-x-12 gap-y-14 lg:mt-[104px] lg:grid-cols-4">
          {STEPS.map(({ number, Icon, title, body }, index) => (
            <li key={number} className="relative">
              <Reveal delay={index * 120}>
                {/* Connector trailing to the next step */}
                {index < STEPS.length - 1 && (
                  <span
                    className="pointer-events-none absolute left-[22px] right-[-48px] top-[22px] hidden h-px bg-[var(--line)] lg:block"
                    aria-hidden="true"
                  />
                )}

                <span className="relative z-10 grid h-11 w-11 place-items-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
                  <Icon size={19} strokeWidth={1.7} />
                </span>

                <span
                  className="mt-9 block text-[clamp(46px,4.4vw,72px)] font-extrabold leading-[0.9] tracking-[-0.05em] text-[var(--sage)]"
                  aria-hidden="true"
                >
                  {number}
                </span>

                <h3 className="mt-6 text-[19px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                  {title}
                </h3>
                <p className="mt-3 max-w-[300px] text-[16px] leading-[1.6] text-[var(--muted)]">
                  {body}
                </p>
              </Reveal>
            </li>
          ))}
        </ol>

        <p className="mt-12 text-[15px] text-[var(--muted-2)]">
          Saving favourites and comparing properties are available once you sign in.{" "}
          <Link
            to="/login"
            className="font-semibold text-[var(--forest-deep)] underline decoration-[var(--line-strong)] underline-offset-[4px] transition-colors hover:text-[var(--forest)]"
          >
            Sign in to continue
          </Link>
        </p>
      </div>
    </section>
  );
}
