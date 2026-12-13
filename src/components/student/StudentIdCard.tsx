import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Clock3,
  Maximize2,
  QrCode,
  RefreshCw,
  X,
} from "lucide-react";
import { useResidents } from "../residents/residentContext";
import { supabase } from "../../lib/supabase";
import Logo from "../Logo";

interface StudentIdCardProps {
  studentId: string;
  name: string;
  college: string;
}

interface StoredQrCredential {
  tokenId: string;
  tokenLast4: string;
  qrPayload: string;
  issuedAt: string;
}

interface QrRpcResponse {
  ok?: boolean;
  status?: string;
  token_id?: string;
  token_last4?: string;
  qr_payload?: string;
  issued_at?: string;
}

function readStoredQr(studentId: string): StoredQrCredential | null {
  if (!studentId || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`pgstay:identity-qr:${studentId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredQrCredential>;
    if (parsed.tokenId && parsed.qrPayload && parsed.issuedAt && parsed.tokenLast4) {
      return parsed as StoredQrCredential;
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredQr(studentId: string, credential: StoredQrCredential): void {
  if (!studentId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `pgstay:identity-qr:${studentId}`,
      JSON.stringify(credential)
    );
  } catch {
    /* ignore storage errors */
  }
}

/**
 * The PGStay resident identity — a digital card that presents the opaque
 * server-issued identity token as a scannable QR code. Nothing personal is
 * encoded inside the code itself.
 */
export default function StudentIdCard({
  studentId,
  name,
  college,
}: StudentIdCardProps) {
  const { registrations } = useResidents();

  const [credential, setCredential] = useState<StoredQrCredential | null>(() =>
    readStoredQr(studentId)
  );
  const [qrLoading, setQrLoading] = useState(true);
  const [rotating, setRotating] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [fullScreen, setFullScreen] = useState(false);

  const issueQr = useCallback(
    async (rotate: boolean) => {
      const { data, error } = await supabase.rpc("issue_or_rotate_student_identity_qr", {
        p_rotate: rotate,
      });

      if (error) {
        return {
          ok: false as const,
          error: error.message || "Unable to load your PGStay QR ID.",
        };
      }

      const res = (data && typeof data === "object" && !Array.isArray(data)
        ? data
        : {}) as QrRpcResponse;

      if (!res.ok || !res.token_id) {
        return {
          ok: false as const,
          error: "Unable to issue a PGStay QR ID.",
        };
      }

      if (res.qr_payload) {
        const next: StoredQrCredential = {
          tokenId: res.token_id,
          tokenLast4: res.token_last4 ?? "",
          qrPayload: res.qr_payload,
          issuedAt: res.issued_at ?? new Date().toISOString(),
        };
        writeStoredQr(studentId, next);
        return { ok: true as const, credential: next };
      }

      // Active token exists on server; check if this device holds its raw payload.
      const cached = readStoredQr(studentId);
      if (cached && cached.tokenId === res.token_id) {
        return { ok: true as const, credential: cached };
      }

      // New device/browser: rotate so this device receives a fresh scannable payload.
      const rotated = await supabase.rpc("issue_or_rotate_student_identity_qr", {
        p_rotate: true,
      });
      if (rotated.error) {
        return {
          ok: false as const,
          error: rotated.error.message || "Unable to issue a PGStay QR ID.",
        };
      }
      const rotRes = (rotated.data && typeof rotated.data === "object" && !Array.isArray(rotated.data)
        ? rotated.data
        : {}) as QrRpcResponse;
      if (!rotRes.ok || !rotRes.token_id || !rotRes.qr_payload) {
        return { ok: false as const, error: "Unable to issue a PGStay QR ID." };
      }
      const next: StoredQrCredential = {
        tokenId: rotRes.token_id,
        tokenLast4: rotRes.token_last4 ?? "",
        qrPayload: rotRes.qr_payload,
        issuedAt: rotRes.issued_at ?? new Date().toISOString(),
      };
      writeStoredQr(studentId, next);
      return { ok: true as const, credential: next };
    },
    [studentId]
  );

  useEffect(() => {
    if (!studentId) {
      Promise.resolve().then(() => setQrLoading(false));
      return;
    }
    let active = true;
    issueQr(false).then((res) => {
      if (!active) return;
      if (!res.ok) {
        setQrError(res.error);
      } else {
        setQrError(null);
        setCredential(res.credential);
      }
      setQrLoading(false);
    });
    return () => {
      active = false;
    };
  }, [issueQr, studentId]);

  useEffect(() => {
    if (!credential?.qrPayload) {
      Promise.resolve().then(() => setQrDataUrl(null));
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(credential.qrPayload, {
      width: 320,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#1f3b2c", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [credential]);

  const handleRefreshId = async () => {
    if (rotating) return;
    setRotating(true);
    setQrError(null);
    const res = await issueQr(true);
    setRotating(false);
    if (!res.ok) {
      setQrError(res.error);
      return;
    }
    setCredential(res.credential);
  };

  const mine = registrations.filter((item) => item.studentId === studentId);
  const active = mine.find((item) => item.status === "Active");
  const pending = mine.find((item) => item.status === "Pending");

  const accommodationStatus = active
    ? `Registered at ${active.propertyName} · ${active.roomName}, bed ${active.bedLabel}`
    : pending
      ? `Registration pending at ${pending.propertyName}`
      : "No active accommodation on PGStay";

  const expired = false;

  return (
    <>
      {/* Digital identity card */}
      <section className="relative overflow-hidden rounded-[28px] bg-[var(--owner-bg)] p-7 text-[#f2f1ea] lg:p-8">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[rgba(242,241,234,0.055)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 -left-20 h-60 w-60 rounded-full bg-[rgba(242,241,234,0.035)]"
          aria-hidden="true"
        />

        <div className="relative">
          <div className="flex items-start justify-between gap-4">
            <Logo variant="light" compact href={null} />
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-semibold ${
                expired
                  ? "bg-[rgba(242,241,234,0.14)] text-[rgba(242,241,234,0.82)]"
                  : "bg-[#f2f1ea] text-[#1f3b2c]"
              }`}
            >
              {expired ? (
                <Clock3 size={12} strokeWidth={2.2} />
              ) : (
                <BadgeCheck size={12} strokeWidth={2.4} />
              )}
              {expired ? "Expired" : "ID active"}
            </span>
          </div>

          <div className="mt-10">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[rgba(242,241,234,0.5)]">
              PGStay resident ID
            </p>
            <p className="mt-3 text-[clamp(23px,2.4vw,30px)] font-extrabold leading-[1.1] tracking-[-0.035em]">
              {name}
            </p>
            <p className="mt-3 text-[15px] font-semibold tracking-[0.02em] text-[rgba(242,241,234,0.86)]">
              {studentId}
            </p>
            <p className="mt-1 text-[14px] text-[rgba(242,241,234,0.62)]">{college}</p>
          </div>

          <div className="mt-10 flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[rgba(242,241,234,0.5)]">
                Current accommodation
              </p>
              <p className="mt-2 text-[14.5px] leading-[1.5] text-[#f2f1ea]">
                {accommodationStatus}
              </p>

              {credential && (
                <p className="mt-4 text-[12.5px] text-[rgba(242,241,234,0.55)]">
                  Issued{" "}
                  {new Date(credential.issuedAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                  {credential.tokenLast4 ? ` · ID ····${credential.tokenLast4}` : ""}
                </p>
              )}

              {qrError && (
                <p className="mt-3 text-[12.5px] text-[#ffd6d6]">{qrError}</p>
              )}

              <button
                type="button"
                disabled={rotating || qrLoading}
                onClick={() => void handleRefreshId()}
                className="mt-4 inline-flex items-center gap-2 text-[13px] font-semibold text-[rgba(242,241,234,0.82)] transition-colors duration-200 hover:text-[#f2f1ea] disabled:opacity-50"
              >
                <RefreshCw size={14} strokeWidth={2} className={rotating ? "animate-spin" : ""} />
                {rotating ? "Refreshing ID..." : "Refresh my ID"}
              </button>
            </div>

            <div className="shrink-0">
              <div className="relative w-fit rounded-[20px] bg-white p-2.5">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`PGStay resident ID code for ${name}`}
                    className="h-[112px] w-[112px] object-contain sm:h-[124px] sm:w-[124px]"
                  />
                ) : (
                  <div className="grid h-[112px] w-[112px] place-items-center text-[var(--muted-2)] sm:h-[124px] sm:w-[124px]">
                    <QrCode size={36} strokeWidth={1.4} />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setFullScreen(true)}
                  aria-label="View PGStay ID full screen"
                  className="absolute -right-2 -top-2 grid h-9 w-9 place-items-center rounded-full bg-[var(--forest-deep)] text-[#f2f1ea] transition-transform duration-200 hover:scale-105"
                >
                  <Maximize2 size={15} strokeWidth={2.1} />
                </button>
              </div>
              <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[rgba(242,241,234,0.45)]">
                Scan to verify
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pending registration */}
      {pending && (
        <div className="mt-6 rounded-[20px] border border-[var(--line)] p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
            Registration request
          </p>
          <p className="mt-2.5 text-[15px] font-bold text-[var(--ink)]">
            {pending.propertyName} · {pending.roomName}, bed {pending.bedLabel}
          </p>
          <p className="mt-1.5 text-[13.5px] text-[var(--muted)]">
            Joining{" "}
            {new Date(pending.joiningDate).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}{" "}
            · ₹{pending.monthlyRent.toLocaleString("en-IN")} per month. The bed is held for
            you until you respond.
          </p>

          <Link
            to="/student/my-stay"
            className="mt-5 inline-flex h-[44px] items-center gap-2 rounded-full bg-[var(--btn-bg)] px-5 text-[14px] font-semibold text-[var(--btn-fg)] transition duration-300 hover:scale-[1.03]"
          >
            Review request
            <ArrowRight size={16} strokeWidth={2.2} />
          </Link>
        </div>
      )}

      {/* Full screen view */}
      {fullScreen &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--surface)] px-5 py-10">
            <button
              type="button"
              onClick={() => setFullScreen(false)}
              aria-label="Close full screen view"
              className="absolute right-5 top-5 grid h-11 w-11 place-items-center rounded-full text-[var(--muted-2)] transition-colors hover:bg-[var(--badge)] hover:text-[var(--forest-deep)]"
            >
              <X size={21} strokeWidth={1.9} />
            </button>

            <div className="w-full max-w-[420px] text-center">
              <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-[var(--forest-deep)]">
                PGStay Resident ID
              </p>
              <h2 className="mt-4 text-[26px] font-extrabold tracking-[-0.03em] text-[var(--ink)]">
                {name}
              </h2>
              <p className="mt-2 text-[14px] text-[var(--muted-2)]">
                {studentId} · {college}
              </p>

              <div className="mx-auto mt-8 w-fit rounded-[28px] border border-[var(--line)] bg-white p-5">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`PGStay resident ID code for ${name}`}
                    className="h-[244px] w-[244px] object-contain"
                  />
                ) : (
                  <div className="grid h-[244px] w-[244px] place-items-center text-[var(--muted-2)]">
                    <QrCode size={52} strokeWidth={1.3} />
                  </div>
                )}
              </div>

              <p className="mx-auto mt-8 max-w-[360px] text-[13.5px] leading-[1.6] text-[var(--muted)]">
                Present this code to your property owner so they can confirm your identity
                and start your resident registration.
              </p>

              <p className="mt-6 text-[12.5px] text-[var(--muted-2)]">
                {accommodationStatus}
              </p>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
