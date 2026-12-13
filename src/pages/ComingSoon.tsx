import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import Logo from "../components/Logo";

interface ComingSoonProps {
  title: string;
  description: string;
}

/**
 * A small, on-brand placeholder for the pages that are still being prepared
 * (legal documents, registration and password recovery).
 */
export default function ComingSoon({ title, description }: ComingSoonProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface)]">
      <header className="flex items-center justify-between gap-6 px-[clamp(20px,5.46vw,90px)] py-7">
        <Logo href="/" />
        <Link
          to="/"
          className="group inline-flex items-center gap-2 text-[14px] font-medium text-[var(--muted-2)] transition-colors duration-200 hover:text-[var(--ink)]"
        >
          <ArrowLeft
            size={16}
            strokeWidth={2}
            className="transition-transform duration-300 group-hover:-translate-x-1"
          />
          Back to home
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-[clamp(20px,5.46vw,90px)] pb-24">
        <div className="max-w-[560px] text-center">
          <span className="text-[13px] font-semibold uppercase tracking-[0.22em] text-[var(--forest-deep)]">
            Coming soon
          </span>

          <h1 className="mt-6 text-[clamp(30px,3.4vw,48px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
            {title}
          </h1>

          <p className="mt-5 text-[17px] leading-[1.6] text-[var(--muted)]">{description}</p>

          <Link
            to="/"
            className="mt-10 inline-flex h-[56px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[17px] font-semibold text-[var(--btn-fg)] shadow-[0_18px_34px_-18px_rgba(18,38,28,0.85)] transition duration-300 hover:scale-[1.03] hover:shadow-[0_24px_40px_-18px_rgba(18,38,28,0.8)] active:scale-[0.98]"
          >
            Back to PGStay
            <ArrowRight size={18} strokeWidth={2.2} />
          </Link>
        </div>
      </main>
    </div>
  );
}
