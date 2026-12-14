import { useEffect, useState } from "react";
import {
  BadgeCheck,
  Building2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
  Store,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import Logo from "../Logo";
import ThemeToggle from "../ThemeToggle";
import { useTheme } from "../../lib/useTheme";
import { useAuth } from "../auth/authContext";
import { useAdmin } from "./adminContext";

interface NavItem {
  label: string;
  to: string;
  Icon: LucideIcon;
}

const NAV: NavItem[] = [
  { label: "Overview", to: "/admin", Icon: LayoutDashboard },
  { label: "Owner Verification", to: "/admin/owner-verification", Icon: BadgeCheck },
  { label: "Property Verification", to: "/admin/property-verification", Icon: Building2 },
  { label: "Properties", to: "/admin/properties", Icon: Building2 },
  { label: "Students", to: "/admin/students", Icon: GraduationCap },
  { label: "Owners", to: "/admin/owners", Icon: Store },
  { label: "Enquiries", to: "/admin/enquiries", Icon: MessageSquare },
  { label: "Settings", to: "/admin/settings", Icon: Settings },
];

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "AD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { logout } = useAdmin();
  const { profile } = useAuth();
  const adminName = profile?.full_name?.trim() || "Platform Admin";
  const adminEmail = profile?.email?.trim() || "—";
  const initials = getInitials(adminName);

  return (
    <div className="flex h-full flex-col">
      <div className="px-6 pb-8 pt-7">
        <Logo variant="light" href="/admin" />
        <p className="mt-2 pl-[42px] text-[11px] font-semibold uppercase tracking-[0.2em] text-[rgba(242,241,234,0.5)]">
          Admin
        </p>
      </div>

      <nav className="flex-1 space-y-1 px-3" aria-label="Admin">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/admin"}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 rounded-[12px] px-3.5 py-[11px] text-[14.5px] transition-colors duration-200 ${
                isActive
                  ? "bg-[rgba(242,241,234,0.12)] font-semibold text-[#f2f1ea]"
                  : "font-medium text-[rgba(242,241,234,0.62)] hover:bg-[rgba(242,241,234,0.07)] hover:text-[#f2f1ea]"
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-[#f2f1ea]" />
                )}
                <item.Icon
                  size={17}
                  strokeWidth={1.8}
                  className="shrink-0 text-[rgba(242,241,234,0.7)] transition-colors group-hover:text-[#f2f1ea]"
                />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-[rgba(242,241,234,0.14)] px-5 py-5">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[rgba(242,241,234,0.14)] text-[13px] font-extrabold text-[#f2f1ea]">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-bold text-[#f2f1ea]">{adminName}</p>
            <p className="truncate text-[12px] text-[rgba(242,241,234,0.55)]">
              {adminEmail}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="mt-4 flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-[13.5px] font-medium text-[rgba(242,241,234,0.62)] transition-colors hover:bg-[rgba(242,241,234,0.08)] hover:text-[#f2f1ea]"
        >
          <LogOut size={16} strokeWidth={1.8} />
          Log out
        </button>
      </div>
    </div>
  );
}

export default function AdminShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { loading, error, actionError, clearActionError, refreshAdminData } = useAdmin();
  const isDark = theme === "dark";

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-[var(--surface)]">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[252px] bg-[var(--owner-bg)] lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile bar */}
      <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-[var(--line)] bg-[var(--surface)]/94 px-[clamp(20px,3.4vw,40px)] backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <Logo href="/admin" compact />
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--muted-2)]">
            Admin
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle isDark={isDark} onToggle={toggleTheme} />
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            className="grid h-10 w-10 place-items-center rounded-full border border-[var(--line-strong)] text-[var(--forest-deep)] transition-colors hover:bg-[var(--badge)]/60"
          >
            <LayoutDashboard size={18} strokeWidth={1.9} />
          </button>
        </div>
      </header>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-[#16241d]/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="absolute inset-y-0 left-0 w-[268px] bg-[var(--owner-bg)]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-5 grid h-9 w-9 place-items-center rounded-full text-[rgba(242,241,234,0.7)] transition-colors hover:bg-[rgba(242,241,234,0.1)]"
            >
              <X size={19} strokeWidth={2} />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-[252px]">
        <div className="hidden items-center justify-end border-b border-[var(--line)] px-[clamp(20px,3.4vw,40px)] py-3 lg:flex">
          <ThemeToggle isDark={isDark} onToggle={toggleTheme} />
        </div>
        <main className="px-[clamp(20px,3.4vw,40px)] py-[clamp(24px,2.6vw,40px)]">
          {actionError && (
            <div
              role="alert"
              className="mx-auto mb-6 flex max-w-[1320px] items-center justify-between gap-4 rounded-[14px] border border-[var(--danger)]/30 bg-[var(--surface-raised)] px-5 py-3.5 text-[14px] font-medium text-[var(--danger)]"
            >
              <span>{actionError}</span>
              <button
                type="button"
                onClick={clearActionError}
                className="text-[13px] font-semibold underline underline-offset-4"
              >
                Dismiss
              </button>
            </div>
          )}

          {loading ? (
            <div className="mx-auto max-w-[1320px] py-20 text-center text-[15px] font-medium text-[var(--muted)]">
              Loading admin workspace…
            </div>
          ) : error ? (
            <div className="mx-auto max-w-[720px] rounded-[20px] border border-[var(--line)] bg-[var(--surface-raised)] p-8 text-center">
              <p className="text-[16px] font-bold text-[var(--danger)]">{error}</p>
              <button
                type="button"
                onClick={() => void refreshAdminData()}
                className="mt-5 inline-flex h-[44px] items-center rounded-full bg-[var(--btn-bg)] px-6 text-[14px] font-semibold text-[var(--btn-fg)]"
              >
                Retry
              </button>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
