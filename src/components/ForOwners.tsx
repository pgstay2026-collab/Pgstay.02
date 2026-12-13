import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import Reveal from "./Reveal";

export default function ForOwners() {
  return (
    <section id="for-owners" className="relative overflow-hidden bg-[var(--owner-bg)]">
      {/* Soft daylight bloom echoing the hero composition */}
      <div
        className="pointer-events-none absolute -left-[16%] -top-[38%] h-[560px] w-[560px] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0) 70%)",
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-[1648px] px-[clamp(20px,5.46vw,90px)] py-[86px] lg:py-[124px]">
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
          {/* Photography */}
          <Reveal>
            <div className="order-2 lg:order-1">
              <img
                src="/images/interior-3.jpg"
                alt="Bright student accommodation room with timber furniture, study desk and garden view"
                loading="lazy"
                className="aspect-[4/5] w-full max-w-[500px] rounded-[28px] object-cover"
              />
            </div>
          </Reveal>

          {/* Copy */}
          <Reveal delay={120}>
            <div className="order-1 lg:order-2 lg:pl-6">
              <span className="text-[13px] font-semibold uppercase tracking-[0.22em] text-[var(--owner-muted)]">
                For Property Owners
              </span>

              <h2 className="mt-6 max-w-[560px] text-balance text-[clamp(30px,3.3vw,50px)] font-extrabold leading-[1.08] tracking-[-0.035em] text-[var(--owner-fg)]">
                Have a property? Let&rsquo;s help students find it.
              </h2>

              <p className="mt-6 max-w-[500px] text-[17px] leading-[1.6] text-[var(--owner-muted)] lg:text-[18px]">
                Bring your accommodation to students looking for a comfortable place to
                stay. Manage your property and connect with potential residents through
                PGStay.
              </p>

              <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-4">
                <Link
                  to="/owner/register"
                  className="inline-flex h-[56px] items-center gap-2.5 rounded-full bg-[var(--owner-fg)] px-8 text-[17px] font-semibold text-[var(--owner-bg)] transition duration-300 hover:scale-[1.03] hover:shadow-[0_20px_36px_-20px_rgba(0,0,0,0.6)] active:scale-[0.98]"
                >
                  List Your Property
                  <ArrowRight size={18} strokeWidth={2.2} />
                </Link>

                <p className="text-[15px] text-[var(--owner-muted)]">
                  Already listed?{" "}
                  <Link
                    to="/login"
                    className="font-semibold text-[var(--owner-fg)] underline decoration-[var(--owner-rule)] underline-offset-[5px] transition-colors duration-200 hover:decoration-[var(--owner-fg)]"
                  >
                    Owner Login
                  </Link>
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
