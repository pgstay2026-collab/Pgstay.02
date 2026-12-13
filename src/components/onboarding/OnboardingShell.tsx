import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Logo from "../Logo";
import ProgressSteps from "./ProgressSteps";

interface OnboardingShellProps {
  step: number;
  labels: string[];
  children: ReactNode;
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  footer?: ReactNode;
  maxWidth?: string;
}

/**
 * The guided-flow shell: brand header, progress markers, animated step
 * content and previous / continue navigation.
 */
export default function OnboardingShell({
  step,
  labels,
  children,
  onBack,
  onNext,
  nextLabel = "Continue",
  footer,
  maxWidth = "max-w-[660px]",
}: OnboardingShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface)]">
      <header className="flex items-center justify-between gap-6 px-[clamp(20px,5.46vw,90px)] py-7">
        <Logo href="/" />
        <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--muted-2)]">
          Step {step + 1} of {labels.length}
        </p>
      </header>

      <main className="flex flex-1 justify-center px-[clamp(20px,5.46vw,90px)] pb-20 pt-2 lg:pt-6">
        <div className={`my-auto w-full ${maxWidth}`}>
          <ProgressSteps current={step} labels={labels} />

          <div key={step} className="pg-step-in mt-12">
            {children}
          </div>

          {footer ?? (
            <div className="mt-12 flex items-center justify-between gap-4">
              {step > 0 && onBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex h-[52px] items-center gap-2 rounded-full px-6 text-[15px] font-semibold text-[var(--muted-2)] transition-colors duration-200 hover:text-[var(--ink)]"
                >
                  <ArrowLeft size={17} strokeWidth={2.1} />
                  Back
                </button>
              ) : (
                <span />
              )}

              {onNext && (
                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex h-[56px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[17px] font-semibold text-[var(--btn-fg)] shadow-[0_18px_34px_-18px_rgba(18,38,28,0.85)] transition duration-300 hover:scale-[1.03] hover:shadow-[0_24px_40px_-18px_rgba(18,38,28,0.8)] active:scale-[0.98]"
                >
                  {nextLabel}
                  <ArrowRight size={18} strokeWidth={2.2} />
                </button>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
