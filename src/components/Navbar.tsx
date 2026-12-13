import { useEffect, useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { Link } from "react-router-dom";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

interface NavbarProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

const LINKS = [
  { label: "Home", href: "#top" },
  { label: "Explore", href: "#explore" },
  { label: "About", href: "#about" },
  { label: "FAQs", href: "#faqs" },
];

export default function Navbar({ isDark, onToggleTheme }: NavbarProps) {
  const [active, setActive] = useState("Home");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, [menuOpen]);

  const handleNavigate = (label: string, href: string) => {
    setActive(label);
    setMenuOpen(false);
    const target = document.querySelector(href);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <header className="relative z-40">
      <div className="mx-auto w-full max-w-[1648px] px-[clamp(20px,5.46vw,90px)]">
        <div className="grid h-[92px] grid-cols-[1fr_auto_1fr] items-center lg:h-[140px]">
          {/* LEFT — brand */}
          <div className="justify-self-start">
            <Logo />
          </div>

          {/* CENTER — navigation */}
          <nav className="hidden lg:flex items-center gap-[46px]" aria-label="Primary">
            {LINKS.map((link) => {
              const isActive = active === link.label;
              return (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={() => handleNavigate(link.label, link.href)}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative text-[19px] leading-none transition-colors duration-200 hover:text-[var(--ink)] ${
                    isActive
                      ? "font-semibold text-[var(--ink)]"
                      : "font-medium text-[var(--muted-2)]"
                  }`}
                >
                  {link.label}
                  <span
                    className={`absolute -bottom-[13px] left-0 h-[2px] rounded-full bg-[var(--forest-deep)] transition-all duration-300 ${
                      isActive ? "w-full opacity-100" : "w-0 opacity-0"
                    }`}
                  />
                </a>
              );
            })}
          </nav>

          {/* RIGHT — utilities */}
          <div className="justify-self-end flex items-center gap-2 lg:gap-3">
            <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />

            <Link
              to="/login"
              className="inline-flex h-[42px] items-center gap-2 rounded-full bg-[var(--btn-bg)] px-[16px] text-[15px] font-semibold text-[var(--btn-fg)] shadow-[0_10px_24px_-14px_rgba(18,38,28,0.9)] transition duration-300 hover:scale-[1.04] hover:shadow-[0_16px_30px_-14px_rgba(18,38,28,0.85)] active:scale-[0.98] lg:h-[54px] lg:gap-3 lg:px-[26px] lg:text-[18px]"
            >
              Login
              <ArrowRight
                size={18}
                strokeWidth={2.2}
                className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 lg:h-[18px] lg:w-[18px]"
              />
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="ml-1 grid h-9 w-9 place-items-center rounded-full text-[var(--forest-deep)] transition hover:bg-[var(--badge)] lg:hidden"
            >
              {menuOpen ? <X size={22} strokeWidth={2} /> : <Menu size={23} strokeWidth={2} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile navigation panel */}
      <div
        className={`overflow-hidden transition-all duration-300 lg:hidden ${
          menuOpen ? "max-h-[320px] opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <nav
          aria-label="Mobile"
          className="mx-[clamp(20px,5.46vw,90px)] mb-4 flex flex-col rounded-3xl border border-[var(--line)] bg-[var(--surface-raised)] p-3 shadow-[0_24px_60px_-30px_rgba(18,38,28,0.45)]"
        >
          {LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              onClick={() => handleNavigate(link.label, link.href)}
              className={`rounded-2xl px-4 py-3 text-[17px] transition-colors ${
                active === link.label
                  ? "bg-[var(--badge)] font-semibold text-[var(--ink)]"
                  : "font-medium text-[var(--muted-2)] hover:bg-[var(--badge)]/60"
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
