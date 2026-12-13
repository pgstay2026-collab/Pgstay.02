import { useCallback, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Clock3, ScanLine, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import ResidentRegistrationForm, {
  type ValidatedStudentIdentity,
} from "../components/owner/ResidentRegistrationForm";
import ScanStudentId from "../components/owner/ScanStudentId";
import type { ResidentRegistration } from "../lib/residents";
import { supabase } from "../lib/supabase";

type Stage = "scan" | "identify" | "register" | "sent";

interface ValidateQrResponse {
  ok?: boolean;
  status?: string;
  message?: string;
  student?: {
    student_id?: string;
    student_code?: string;
    full_name?: string;
    university?: string;
  };
}

export default function OwnerScan() {
  const [stage, setStage] = useState<Stage>("scan");
  const [identity, setIdentity] = useState<ValidatedStudentIdentity | null>(null);
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState<{ title: string; detail: string } | null>(null);
  const [created, setCreated] = useState<ResidentRegistration | null>(null);

  const handleDetect = useCallback(async (payload: string) => {
    setError(null);
    setValidating(true);

    const { data, error: rpcError } = await supabase.rpc(
      "validate_student_identity_qr",
      { p_raw_qr_payload: payload }
    );

    setValidating(false);

    if (rpcError) {
      setError({
        title: "Verification unavailable",
        detail:
          rpcError.message ||
          "Unable to verify this PGStay ID right now. Ensure your owner and property verifications are approved.",
      });
      return;
    }

    const res = (data && typeof data === "object" && !Array.isArray(data)
      ? data
      : {}) as ValidateQrResponse;

    if (!res.ok || !res.student?.student_id) {
      setError({
        title:
          res.status === "Revoked"
            ? "This PGStay ID has been revoked."
            : "This is not a valid PGStay ID.",
        detail:
          res.message ||
          "Ask the student to open their profile and show their active Digital ID, then scan again.",
      });
      return;
    }

    setIdentity({
      token: payload,
      studentRecordId: res.student.student_id,
      studentId: res.student.student_code ?? "",
      studentName: res.student.full_name ?? "Student",
      college: res.student.university ?? "",
    });
    setStage("identify");
  }, []);

  const reset = () => {
    setStage("scan");
    setIdentity(null);
    setError(null);
    setCreated(null);
  };

  return (
    <div className="mx-auto w-full max-w-[760px] px-[clamp(20px,5.46vw,72px)] pb-28 pt-12 lg:pt-16">
      {stage !== "scan" && (
        <button
          type="button"
          onClick={reset}
          className="group inline-flex items-center gap-2 text-[14px] font-medium text-[var(--muted-2)] transition-colors hover:text-[var(--ink)]"
        >
          <ArrowLeft
            size={16}
            strokeWidth={2}
            className="transition-transform duration-300 group-hover:-translate-x-1"
          />
          {stage === "identify" ? "Scan another code" : "Back to scan"}
        </button>
      )}

      {stage === "scan" && (
        <>
          <header>
            <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
              Resident verification
            </span>
            <h1 className="mt-5 text-[clamp(28px,3vw,44px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
              Scan student ID.
            </h1>
            <p className="mt-4 max-w-[560px] text-[16.5px] leading-[1.6] text-[var(--muted)]">
              Scan a resident&rsquo;s PGStay ID to confirm who they are, then start their
              registration. The code is read on your device — nothing is uploaded.
            </p>
          </header>

          {error && (
            <div className="mt-8 flex items-start gap-3 rounded-[18px] border border-[var(--line)] bg-[var(--badge)]/50 p-5">
              <ShieldAlert
                size={19}
                strokeWidth={1.8}
                className="mt-[2px] shrink-0 text-[var(--danger)]"
              />
              <div>
                <p className="text-[14.5px] font-bold text-[var(--ink)]">{error.title}</p>
                <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[var(--muted)]">
                  {error.detail}
                </p>
              </div>
            </div>
          )}

          {validating && (
            <p className="mt-6 text-[14px] font-semibold text-[var(--forest-deep)]">
              Verifying PGStay ID...
            </p>
          )}

          <div className="mt-8">
            <ScanStudentId onDetect={(payload) => void handleDetect(payload)} />
          </div>
        </>
      )}

      {stage === "identify" && identity && (
        <>
          <header className="mt-6">
            <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
              Identity confirmed
            </span>
            <h1 className="mt-5 text-[clamp(26px,2.8vw,40px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
              Confirm the resident.
            </h1>
          </header>

          <div className="mt-8 rounded-[24px] border border-[var(--line)] bg-[var(--surface-raised)] p-7">
            <div className="flex items-center gap-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[var(--badge)] text-[18px] font-extrabold text-[var(--badge-text)]">
                {identity.studentName
                  .split(" ")
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[19px] font-extrabold tracking-[-0.02em] text-[var(--ink)]">
                  {identity.studentName}
                </p>
                <p className="mt-1 truncate text-[13.5px] text-[var(--muted-2)]">
                  {identity.studentId} · {identity.college}
                </p>
              </div>
              <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--badge)] px-3 py-1.5 text-[12px] font-semibold text-[var(--badge-text)]">
                <Check size={12.5} strokeWidth={2.4} />
                Verified ID
              </span>
            </div>

            <p className="mt-6 border-t border-[var(--line)] pt-5 text-[13.5px] leading-[1.6] text-[var(--muted-2)]">
              Only the details needed for registration are shown. Contact information stays
              with the student unless they choose to share it.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setStage("register")}
            className="mt-8 inline-flex h-[54px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[16px] font-semibold text-[var(--btn-fg)] shadow-[0_16px_30px_-18px_rgba(18,38,28,0.9)] transition duration-300 hover:scale-[1.03]"
          >
            Start resident registration
            <ArrowRight size={17} strokeWidth={2.2} />
          </button>
        </>
      )}

      {stage === "register" && identity && (
        <>
          <header className="mt-6">
            <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--forest-deep)]">
              Resident registration
            </span>
            <h1 className="mt-5 text-[clamp(26px,2.8vw,40px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
              Register {identity.studentName}.
            </h1>
            <p className="mt-4 max-w-[560px] text-[16px] leading-[1.6] text-[var(--muted)]">
              The registration stays pending until the student confirms it. No bed is
              occupied until then.
            </p>
          </header>

          <div className="mt-8">
            <ResidentRegistrationForm
              identity={identity}
              onCreated={(registration) => {
                setCreated(registration);
                setStage("sent");
              }}
            />
          </div>
        </>
      )}

      {stage === "sent" && created && (
        <>
          <div className="mt-10 text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
              <Clock3 size={26} strokeWidth={1.8} />
            </span>
            <h1 className="mt-7 text-[clamp(26px,2.8vw,40px)] font-extrabold leading-[1.1] tracking-[-0.035em] text-[var(--ink)]">
              Registration request sent.
            </h1>
            <p className="mx-auto mt-4 max-w-[520px] text-[16px] leading-[1.6] text-[var(--muted)]">
              {created.studentName} has been asked to confirm their stay at{" "}
              {created.propertyName}. The bed stays held, but it is not occupied until they
              accept.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/owner/residents"
                className="inline-flex h-[52px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-7 text-[15.5px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
              >
                <ScanLine size={17} strokeWidth={2.1} />
                Go to residents
              </Link>
              <button
                type="button"
                onClick={reset}
                className="inline-flex h-[52px] items-center rounded-full border border-[var(--line-strong)] px-7 text-[15.5px] font-semibold text-[var(--forest-deep)] transition-colors hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
              >
                Scan another ID
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
