import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogOut, Menu, UserRound, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";
import Logo from "../Logo";
import ThemeToggle from "../ThemeToggle";
import { useTheme } from "../../lib/useTheme";

export interface WorkspaceLink {
  label: string;
  to: string;
  badge?: number;
}

export interface WorkspaceMenuItem {
  label: string;
  to?: string;
  onSelect?: () => void;
  icon?: LucideIcon;
  badge?: number;
}

interface WorkspaceShellProps {
  logoHref: string;
  navLabel: string;
  links: WorkspaceLink[];
  user: { name: string; email: string };
  menuItems: WorkspaceMenuItem[];
  onLogout: () => void;
}

/**
 * The shared workspace chrome used by the logged-in student and owner
 * experiences: brand on the left, primary navigation centred, account on
 * the right.
 */
export default function WorkspaceShell({
  logoHref,
  navLabel,
  links,
  user,
  menuItems,
  onLogout,
}: WorkspaceShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [menuOpen]);

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `relative text-[16px] transition-colors duration-200 ${
      isActive
        ? "font-semibold text-[var(--ink)]"
        : "font-medium text-[var(--muted-2)] hover:text-[var(--ink)]"
    }`;

  return (
    <div className="min-h-screen bg-[var(--surface)]">
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--surface)]/92 backdrop-blur-md">
        <div className="mx-auto grid h-[74px] w-full max-w-[1448px] grid-cols-[1fr_auto_1fr] items-center gap-6 px-[clamp(20px,5.46vw,72px)]">
          {/* LEFT — brand */}
          <div className="justify-self-start">
            <Logo href={logoHref} compact />
          </div>

          {/* CENTER — navigation */}
          <nav className="hidden items-center gap-9 md:flex" aria-label={navLabel}>
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} className={navClass}>
                {({ isActive }) => (
                  <>
                    {link.label}
                    {link.badge !== undefined && link.badge > 0 && (
                      <span className="ml-1.5 text-[13px] font-bold text-[var(--forest-deep)]">
                        {link.badge}
                      </span>
                    )}
                    <span
                      className={`absolute -bottom-[13px] left-0 h-[2px] rounded-full bg-[var(--forest-deep)] transition-all duration-300 ${
                        isActive ? "w-full opacity-100" : "w-0 opacity-0"
                      }`}
                    />
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* RIGHT — theme, account & mobile menu */}
          <div className="flex items-center gap-2 justify-self-end">
            <ThemeToggle isDark={isDark} onToggle={toggleTheme} />
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Account menu"
                className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-colors duration-200 hover:bg-[var(--badge)]/60"
              >
                <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--badge)] text-[14px] font-extrabold text-[var(--badge-text)]">
                  {initials}
                </span>
                <ChevronDown
                  size={16}
                  strokeWidth={2}
                  className={`text-[var(--muted-2)] transition-transform duration-300 ${
                    menuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-[calc(100%+14px)] w-[252px] overflow-hidden rounded-[20px] border border-[var(--line)] bg-[var(--surface-raised)] p-2 shadow-[0_28px_60px_-30px_rgba(20,42,32,0.5)]"
              >
                <div className="flex items-center gap-3 rounded-[14px] bg-[var(--badge)]/60 px-3.5 py-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--badge)] text-[14px] font-extrabold text-[var(--badge-text)]">
                    {initials}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold text-[var(--ink)]">{user.name}</p>
                    <p className="truncate text-[12.5px] text-[var(--muted-2)]">{user.email}</p>
                  </div>
                </div>

                {menuItems.map((item) => {
                  const Icon = item.icon ?? UserRound;
                  const classes =
                    "flex w-full items-center gap-2.5 rounded-[12px] px-3.5 py-2.5 text-[14.5px] font-medium text-[var(--muted)] transition-colors hover:bg-[var(--badge)]/60 hover:text-[var(--ink)]";

                  if (item.to) {
                    return (
                      <Link
                        key={item.label}
                        to={item.to}
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className={classes}
                      >
                        <Icon size={16} strokeWidth={1.8} className="text-[var(--forest-deep)]" />
                        {item.label}
                        {item.badge !== undefined && item.badge > 0 && (
                          <span className="ml-auto text-[13px] font-bold text-[var(--forest-deep)]">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  }

                  return (
                    <button
                      key={item.label}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        item.onSelect?.();
                      }}
                      className={classes}
                    >
                      <Icon size={16} strokeWidth={1.8} className="text-[var(--forest-deep)]" />
                      {item.label}
                    </button>
                  );
                })}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[12px] px-3.5 py-2.5 text-left text-[14.5px] font-medium text-[var(--muted)] transition-colors hover:bg-[var(--badge)]/60 hover:text-[var(--ink)]"
                >
                  <LogOut size={16} strokeWidth={1.8} className="text-[var(--forest-deep)]" />
                  Log out
                </button>
              </div>
            )}
            </div>

            <button
              type="button"
              onClick={() => setMobileNavOpen((open) => !open)}
              aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={mobileNavOpen}
              className="grid h-10 w-10 place-items-center rounded-full text-[var(--forest-deep)] transition hover:bg-[var(--badge)]/60 md:hidden"
            >
              {mobileNavOpen ? <X size={20} strokeWidth={2} /> : <Menu size={20} strokeWidth={2} />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <nav
            aria-label={`${navLabel} mobile`}
            className="border-t border-[var(--line)] bg-[var(--surface)] px-[clamp(20px,5.46vw,72px)] py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileNavOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between rounded-[12px] px-3 py-2.5 text-[15px] transition-colors ${
                      isActive
                        ? "bg-[var(--badge)]/60 font-semibold text-[var(--ink)]"
                        : "font-medium text-[var(--muted-2)] hover:bg-[var(--badge)]/30 hover:text-[var(--ink)]"
                    }`
                  }
                >
                  <span>{link.label}</span>
                  {link.badge !== undefined && link.badge > 0 && (
                    <span className="text-[13px] font-bold text-[var(--forest-deep)]">
                      {link.badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main>
        <Outlet />
      </main>
    </div>
  );
}
