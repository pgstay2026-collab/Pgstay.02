import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import Logo from "../Logo";

interface AuthSplitLayoutProps {
  image: string;
  imageAlt: string;
  heading: string;
  supportingText: string;
  children: ReactNode;
  /** Vertical rhythm of the form column. */
  contentPadding?: string;
}

/**
 * The shared split-screen authentication layout: a full-height visual panel
 * beside a focused form column.
 */
export default function AuthSplitLayout({
  image,
  imageAlt,
  heading,
  supportingText,
  children,
  contentPadding = "py-10 lg:py-4",
}: AuthSplitLayoutProps) {
  return (
    <div className="min-h-screen bg-[var(--surface)] lg:grid lg:h-screen lg:grid-cols-[1.02fr_1fr] lg:overflow-hidden">
      {/* Visual side */}
      <aside className="relative h-[226px] shrink-0 overflow-hidden lg:h-full lg:min-h-0">
        <img
          src={image}
          alt={imageAlt}
          className="absolute inset-0 h-full w-full object-cover"
        />

        {/* Subtle overlay for legibility */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to top, rgba(28,24,17,0.66) 0%, rgba(28,24,17,0.14) 46%, rgba(28,24,17,0.3) 100%)",
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex h-full flex-col justify-between p-6 lg:p-12 xl:p-16">
          <div className="hidden lg:block">
            <Logo variant="light" href="/" />
          </div>

          <div className="mt-auto max-w-[540px]">
            <h2 className="max-w-[420px] text-[clamp(21px,1.85vw,30px)] font-extrabold leading-[1.22] tracking-[-0.03em] text-[#f8f6f0] lg:text-[clamp(26px,2.1vw,34px)]">
              {heading}
            </h2>
            <p className="mt-4 hidden max-w-[450px] text-[15px] leading-[1.65] text-[#f8f6f0]/75 lg:block">
              {supportingText}
            </p>
          </div>
        </div>
      </aside>

      {/* Form side */}
      <main className="flex flex-col bg-[var(--surface)] px-[clamp(20px,5vw,56px)] pb-12 pt-7 lg:h-full lg:overflow-y-auto lg:px-14 lg:py-12 xl:px-20">
        <header className="flex items-center justify-between gap-6">
          <div className="lg:hidden">
            <Logo href="/" />
          </div>
          <div className="hidden lg:block">
            <Logo href="/" />
          </div>

          <Link
            to="/"
            className="group ml-auto inline-flex items-center gap-2 text-[14px] font-medium text-[var(--muted-2)] transition-colors duration-200 hover:text-[var(--ink)]"
          >
            <ArrowLeft
              size={16}
              strokeWidth={2}
              className="transition-transform duration-300 group-hover:-translate-x-1"
            />
            Back to home
          </Link>
        </header>

        <div className={`flex flex-1 items-center ${contentPadding}`}>
          <div className="mx-auto w-full max-w-[430px]">{children}</div>
        </div>
      </main>
    </div>
  );
}
