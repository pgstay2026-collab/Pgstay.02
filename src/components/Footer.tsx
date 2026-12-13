import { Facebook, Instagram, Linkedin, Twitter } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import Logo from "./Logo";
import Reveal from "./Reveal";

interface FooterLink {
  label: string;
  href: string;
}

const EXPLORE_LINKS: FooterLink[] = [
  { label: "Home", href: "#top" },
  { label: "Explore Stays", href: "#featured-stays" },
  { label: "About PGStay", href: "#why-pgstay" },
  { label: "How It Works", href: "#how-it-works" },
];

const OWNER_LINKS: FooterLink[] = [
  { label: "List Your Property", href: "/owner/register" },
  { label: "Owner Login", href: "/login" },
  { label: "Contact Us", href: "mailto:hello@pgstay.com" },
];

const SOCIALS: { Icon: LucideIcon; label: string; href: string }[] = [
  { Icon: Instagram, label: "Instagram", href: "https://www.instagram.com" },
  { Icon: Twitter, label: "Twitter", href: "https://twitter.com" },
  { Icon: Linkedin, label: "LinkedIn", href: "https://www.linkedin.com" },
  { Icon: Facebook, label: "Facebook", href: "https://www.facebook.com" },
];

function FooterColumn({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <div>
      <h3 className="text-[13px] font-semibold uppercase tracking-[0.22em] text-[var(--footer-sage)]">
        {title}
      </h3>
      <ul className="mt-7 space-y-4">
        {links.map((link) => (
          <li key={link.label}>
            {link.href.startsWith("/") ? (
              <Link
                to={link.href}
                className="text-[16px] text-[var(--footer-muted)] transition-colors duration-200 hover:text-[var(--footer-fg)]"
              >
                {link.label}
              </Link>
            ) : (
              <a
                href={link.href}
                className="text-[16px] text-[var(--footer-muted)] transition-colors duration-200 hover:text-[var(--footer-fg)]"
              >
                {link.label}
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-[var(--footer-rule)] bg-[var(--footer-bg)]">
      {/* Faint daylight bloom echoing the hero composition */}
      <div
        className="pointer-events-none absolute -right-[14%] -top-[58%] h-[520px] w-[520px] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 70%)",
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto w-full max-w-[1648px] px-[clamp(20px,5.46vw,90px)] pb-[38px] pt-[72px] lg:pb-[46px] lg:pt-[92px]">
        <div className="grid grid-cols-2 gap-x-8 gap-y-14 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,0.72fr)_minmax(0,0.72fr)] lg:gap-x-16">
          {/* Brand */}
          <Reveal className="col-span-2 lg:col-span-1">
            <div className="lg:pr-10">
              <Logo variant="light" />

              <p className="mt-7 max-w-[360px] text-[15px] leading-[1.65] text-[var(--footer-muted)]">
                Making student accommodation discovery simpler, smarter and more
                comfortable.
              </p>

              <ul className="mt-8 flex items-center gap-3">
                {SOCIALS.map(({ Icon, label, href }) => (
                  <li key={label}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={label}
                      className="grid h-10 w-10 place-items-center rounded-full border border-[var(--footer-rule)] text-[var(--footer-muted)] transition duration-300 hover:-translate-y-[2px] hover:border-[var(--footer-sage)] hover:text-[var(--footer-fg)]"
                    >
                      <Icon size={17} strokeWidth={1.7} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>

          {/* Explore */}
          <Reveal delay={90}>
            <div>
              <FooterColumn title="Explore" links={EXPLORE_LINKS} />
            </div>
          </Reveal>

          {/* For property owners */}
          <Reveal delay={160}>
            <div>
              <FooterColumn title="For Property Owners" links={OWNER_LINKS} />
            </div>
          </Reveal>
        </div>

        {/* Bottom bar */}
        <div className="mt-16 flex flex-col gap-5 border-t border-[var(--footer-rule)] pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[14px] text-[var(--footer-muted)]">
            &copy; 2026 PGStay. All rights reserved.
          </p>

          <div className="flex items-center gap-8">
            <Link
              to="/privacy"
              className="text-[14px] text-[var(--footer-muted)] transition-colors duration-200 hover:text-[var(--footer-fg)]"
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              className="text-[14px] text-[var(--footer-muted)] transition-colors duration-200 hover:text-[var(--footer-fg)]"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
