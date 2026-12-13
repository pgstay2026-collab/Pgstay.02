import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import Logo from "../components/Logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--surface)] px-6 py-16 text-center text-[var(--ink)]">
      <Logo />
      <p className="mt-10 text-[13px] font-semibold uppercase tracking-[0.22em] text-[var(--forest-deep)]">
        404 — Page not found
      </p>
      <h1 className="mt-4 max-w-[480px] text-[clamp(28px,3.2vw,42px)] font-extrabold leading-[1.1] tracking-[-0.03em]">
        We couldn&rsquo;t find that page.
      </h1>
      <p className="mt-4 max-w-[420px] text-[15.5px] leading-[1.6] text-[var(--muted)]">
        The link may be outdated or the address might have a typo. Head back to PGStay to continue.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex h-[48px] items-center gap-2 rounded-full bg-[var(--btn-bg)] px-7 text-[15px] font-semibold text-[var(--btn-fg)] transition hover:opacity-90"
        >
          <ArrowLeft size={16} strokeWidth={2.1} />
          Back to home
        </Link>
        <Link
          to="/student/explore"
          className="inline-flex h-[48px] items-center rounded-full border border-[var(--line-strong)] px-7 text-[15px] font-semibold text-[var(--forest-deep)] transition hover:border-[var(--forest-deep)]"
        >
          Explore stays
        </Link>
      </div>
    </div>
  );
}
