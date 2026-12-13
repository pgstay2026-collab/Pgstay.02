import { ArrowRight, Lock } from "lucide-react";
import { Link } from "react-router-dom";

/**
 * A soft, editorial sign-in gate — a natural continuation of the page rather
 * than a hard paywall. Visitors keep browsing the curated stays and are
 * invited to sign in for the full catalogue.
 */
export default function LoginGate() {
  return (
    <div
      className="relative overflow-hidden border-y border-[var(--line)]"
      style={{
        background: "color-mix(in srgb, var(--badge) 46%, var(--surface))",
      }}
    >
      {/* Faint daylight disc echoing the hero composition */}
      <div
        className="pointer-events-none absolute -right-[12%] -top-[42%] h-[520px] w-[520px] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, var(--veil) 0%, rgba(255,255,255,0) 70%)",
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-[1648px] px-[clamp(20px,5.46vw,90px)] py-[76px] text-center lg:py-[104px]">
        <span className="mx-auto grid h-[58px] w-[58px] place-items-center rounded-full bg-[var(--surface-raised)] text-[var(--forest-deep)] shadow-[0_10px_26px_-18px_rgba(18,38,28,0.55)]">
          <Lock size={22} strokeWidth={1.7} />
        </span>

        <h3 className="mx-auto mt-7 max-w-[620px] text-[clamp(28px,3.1vw,46px)] font-extrabold leading-[1.1] tracking-[-0.03em] text-[var(--ink)]">
          There&rsquo;s more waiting for you.
        </h3>

        <p className="mx-auto mt-4 max-w-[540px] text-[17px] leading-[1.6] text-[var(--muted)] lg:text-[18px]">
          Sign in to discover more verified stays, explore available rooms and connect
          with property owners.
        </p>

        <div className="mt-9">
          <Link
            to="/login"
            className="inline-flex h-[56px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[17px] font-semibold text-[var(--btn-fg)] shadow-[0_18px_34px_-18px_rgba(18,38,28,0.85)] transition duration-300 hover:scale-[1.03] hover:shadow-[0_24px_40px_-18px_rgba(18,38,28,0.8)] active:scale-[0.98]"
          >
            Explore All Stays
            <ArrowRight size={18} strokeWidth={2.2} />
          </Link>
        </div>

        <p id="login" className="mt-6 text-[15px] text-[var(--muted-2)]">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-[var(--forest-deep)] underline decoration-[var(--line-strong)] underline-offset-[5px] transition-colors duration-200 hover:decoration-[var(--forest-deep)]"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
