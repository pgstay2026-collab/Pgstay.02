import { Loader2 } from "lucide-react";

interface GoogleAuthButtonProps {
  label?: string;
  loading?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

function GoogleGIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function GoogleAuthButton({
  label = "Continue with Google",
  loading = false,
  disabled = false,
  onClick,
}: GoogleAuthButtonProps) {
  return (
    <div className="mt-5">
      <div className="relative flex items-center justify-center py-1">
        <span className="w-full border-t border-[var(--line)]" aria-hidden="true" />
        <span className="bg-[var(--surface)] px-3 text-[12.5px] font-medium uppercase tracking-[0.08em] text-[var(--muted-2)]">
          or
        </span>
        <span className="w-full border-t border-[var(--line)]" aria-hidden="true" />
      </div>

      <button
        type="button"
        onClick={onClick}
        disabled={disabled || loading}
        className="mt-4 inline-flex h-[54px] w-full items-center justify-center gap-3 rounded-full border border-[var(--line-strong)] bg-[var(--surface-raised)] px-6 text-[15.5px] font-semibold text-[var(--ink)] shadow-[0_6px_18px_-14px_rgba(18,38,28,0.35)] transition duration-200 hover:border-[var(--forest-deep)] hover:bg-[color-mix(in_srgb,var(--surface-raised)_92%,var(--badge))] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65"
      >
        {loading ? (
          <Loader2 size={18} strokeWidth={2.2} className="animate-spin text-[var(--forest-deep)]" />
        ) : (
          <GoogleGIcon />
        )}
        <span>{loading ? "Redirecting to Google…" : label}</span>
      </button>
    </div>
  );
}
