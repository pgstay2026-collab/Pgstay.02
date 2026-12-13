import { Link } from "react-router-dom";

interface LogoProps {
  className?: string;
  variant?: "default" | "light";
  href?: string | null;
  compact?: boolean;
}

export default function Logo({
  className = "",
  variant = "default",
  href = "#top",
  compact = false,
}: LogoProps) {
  const isLight = variant === "light";

  const mark = (
    <>
      <span
        className={`transition-transform duration-300 ease-out group-hover:-translate-y-[2px] ${
          isLight ? "text-[var(--footer-fg)]" : "text-[var(--forest-deep)]"
        }`}
      >
        <svg
          width="68"
          height="51"
          viewBox="0 0 64 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className={
            compact
              ? "h-[30px] w-[40px]"
              : "h-[26px] w-[34px] lg:h-[51px] lg:w-[68px]"
          }
        >
          <path
            d="M6 44 L6 30 L32 5 L58 30 L58 44"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M21 34 L43 34"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M21 43 L43 43"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span
        className={`font-extrabold leading-none tracking-[-0.03em] ${
          compact
            ? "text-[25px]"
            : "text-[clamp(22px,2.45vw,37px)]"
        } ${isLight ? "text-[var(--footer-fg)]" : "text-[var(--ink)]"}`}
      >
        PGStay
      </span>
    </>
  );

  const classNames = `group inline-flex items-center gap-[10px] lg:gap-[22px] ${className}`;

  if (href === null) {
    return <span className={classNames}>{mark}</span>;
  }

  if (href.startsWith("/")) {
    return (
      <Link to={href} aria-label="PGStay — home" className={classNames}>
        {mark}
      </Link>
    );
  }

  return (
    <a href={href} aria-label="PGStay — home" className={classNames}>
      {mark}
    </a>
  );
}
