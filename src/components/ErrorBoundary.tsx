import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("PGStay UI error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--surface)] px-6 py-16 text-center text-[var(--ink)]">
          <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
            Something went wrong
          </p>
          <h1 className="mt-4 max-w-[460px] text-[clamp(24px,3vw,34px)] font-extrabold leading-[1.12] tracking-[-0.03em]">
            We hit an unexpected issue.
          </h1>
          <p className="mt-3 max-w-[400px] text-[15px] leading-[1.6] text-[var(--muted)]">
            Reload the page to restore your session. Your saved preferences and records remain safe.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-7 inline-flex h-[48px] items-center rounded-full bg-[var(--btn-bg)] px-7 text-[15px] font-semibold text-[var(--btn-fg)] transition hover:opacity-90"
          >
            Reload page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
