import { useRef, useState } from "react";
import { Check, ExternalLink, FileText, ShieldCheck, Trash2, UploadCloud } from "lucide-react";
import { useAuth } from "../auth/authContext";
import {
  createVerificationDocSignedUrl,
  removeVerificationDocument,
  uploadVerificationDocument,
  VERIFICATION_DOC_MAX_BYTES,
  VERIFICATION_DOC_TYPES,
} from "../../lib/ownerStorage";

const MAX_SIZE_MB = 10;

const DOCUMENT_TYPES = ["Ownership proof", "Rental agreement", "Authorisation letter"];

export interface UploadedVerificationDoc {
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

interface PropertyVerificationStepProps {
  documentName: string;
  onDocumentNameChange: (value: string) => void;
  uploadedDoc?: UploadedVerificationDoc | null;
  onUploadedDocChange?: (doc: UploadedVerificationDoc | null) => void;
  error?: string;
}

type UploadStatus = "idle" | "uploading" | "complete";

export default function PropertyVerificationStep({
  documentName,
  onDocumentNameChange,
  uploadedDoc,
  onUploadedDocChange,
  error,
}: PropertyVerificationStepProps) {
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [signedPreviewUrl, setSignedPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<UploadStatus>(() =>
    uploadedDoc ? "complete" : "idle"
  );
  const [progress, setProgress] = useState(0);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = async (selected: File | null) => {
    if (!selected) return;

    if (!VERIFICATION_DOC_TYPES.includes(selected.type)) {
      setFileError("Upload a PDF, JPG or PNG file.");
      return;
    }
    if (selected.size > VERIFICATION_DOC_MAX_BYTES) {
      setFileError(`That file is larger than ${MAX_SIZE_MB} MB.`);
      return;
    }
    if (!user?.id) {
      setFileError("You must be signed in to upload verification documents.");
      return;
    }

    setFileError(null);
    setFile(selected);
    setStatus("uploading");
    setProgress(35);

    const up = await uploadVerificationDocument({ userId: user.id, file: selected });
    if (!up.ok || !up.storagePath) {
      setStatus("idle");
      setFile(null);
      setProgress(0);
      setFileError(up.error ?? "Unable to upload document.");
      return;
    }

    setProgress(85);
    const signed = await createVerificationDocSignedUrl(up.storagePath, 300);
    setSignedPreviewUrl(signed.ok && signed.signedUrl ? signed.signedUrl : null);

    setProgress(100);
    setStatus("complete");
    onUploadedDocChange?.({
      storagePath: up.storagePath,
      fileName: selected.name,
      mimeType: selected.type,
      sizeBytes: selected.size,
    });
  };

  const clearFile = async () => {
    if (uploadedDoc?.storagePath) {
      await removeVerificationDocument(uploadedDoc.storagePath);
    }
    setSignedPreviewUrl(null);
    setFile(null);
    setStatus("idle");
    setProgress(0);
    setFileError(null);
    onUploadedDocChange?.(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const displayFileName = file?.name ?? uploadedDoc?.fileName ?? "Uploaded document";
  const displaySizeMb = ((file?.size ?? uploadedDoc?.sizeBytes ?? 0) / (1024 * 1024)).toFixed(2);
  const isImage = (file?.type ?? uploadedDoc?.mimeType ?? "").startsWith("image/");

  return (
    <div>
      <h2 className="text-[clamp(26px,2.3vw,36px)] font-extrabold leading-[1.15] tracking-[-0.03em] text-[var(--ink)]">
        Let&rsquo;s verify your property.
      </h2>
      <p className="mt-3 max-w-[520px] text-[16px] leading-[1.6] text-[var(--muted)]">
        Verification helps students discover genuine accommodation through PGStay.
      </p>

      {/* Upload area */}
      <div className="mt-9">
        <span className="block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]">
          Supporting document
        </span>

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            handleFile(event.dataTransfer.files?.[0] ?? null);
          }}
          className={`mt-2.5 rounded-[20px] border border-dashed p-8 text-center transition-colors duration-300 ${
            dragging
              ? "border-[var(--forest-deep)] bg-[var(--badge)]/40"
              : "border-[var(--line-strong)] bg-[var(--surface-raised)]"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            className="sr-only"
            onChange={(event) => handleFile(event.target.files?.[0] ?? null)}
          />

          {status === "idle" && (
            <>
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
                <UploadCloud size={21} strokeWidth={1.7} />
              </span>
              <p className="mt-5 text-[15px] font-semibold text-[var(--ink)]">
                Drag a document here, or choose a file
              </p>
              <p className="mt-2 text-[13.5px] text-[var(--muted-2)]">
                PDF, JPG or PNG &middot; up to {MAX_SIZE_MB} MB
              </p>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="mt-5 inline-flex h-[44px] items-center rounded-full border border-[var(--line-strong)] px-6 text-[14px] font-semibold text-[var(--forest-deep)] transition-colors duration-200 hover:border-[var(--forest-deep)] hover:bg-[var(--badge)]/50"
              >
                Choose document
              </button>
            </>
          )}

          {status === "uploading" && (file || uploadedDoc) && (
            <div className="text-left">
              <div className="flex items-center justify-between gap-4">
                <span className="truncate text-[15px] font-semibold text-[var(--ink)]">
                  {displayFileName}
                </span>
                <span className="shrink-0 text-[13px] font-semibold text-[var(--forest-deep)]">
                  {progress}%
                </span>
              </div>
              <div
                className="mt-3 h-[4px] w-full overflow-hidden rounded-full bg-[var(--line)]"
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Document upload progress"
              >
                <span
                  className="block h-full rounded-full bg-[var(--forest-deep)] transition-[width] duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="mt-3 text-[13px] text-[var(--muted-2)]">
                Uploading your document securely&hellip;
              </p>
            </div>
          )}

          {status === "complete" && (file || uploadedDoc) && (
            <div className="flex items-center gap-4 text-left">
              <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-[var(--badge)] text-[var(--forest-deep)]">
                {isImage && signedPreviewUrl ? (
                  <img
                    src={signedPreviewUrl}
                    alt="Uploaded document preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <FileText size={22} strokeWidth={1.7} />
                )}
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-[var(--ink)]">
                  {displayFileName}
                </p>
                <p className="mt-1 text-[13px] text-[var(--muted-2)]">
                  {displaySizeMb} MB &middot; Uploaded privately
                </p>
                {signedPreviewUrl && (
                  <a
                    href={signedPreviewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--forest-deep)] hover:underline"
                  >
                    Preview securely
                    <ExternalLink size={12} strokeWidth={2} />
                  </a>
                )}
              </div>

              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--badge)] text-[var(--forest-deep)]">
                <Check size={15} strokeWidth={2.6} />
              </span>

              <button
                type="button"
                onClick={() => void clearFile()}
                aria-label="Remove document"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[var(--muted-2)] transition-colors duration-200 hover:bg-[var(--badge)] hover:text-[var(--forest-deep)]"
              >
                <Trash2 size={17} strokeWidth={1.8} />
              </button>
            </div>
          )}
        </div>

        {(fileError || error) && (
          <p className="mt-2 text-[13px] font-medium text-[var(--danger)]">{fileError ?? error}</p>
        )}
      </div>

      {/* Document type — optional, requirements vary */}
      <div className="mt-8">
        <span className="block text-[13px] font-semibold tracking-[0.01em] text-[var(--muted-2)]">
          Document type <span className="font-normal text-[var(--placeholder)]">(optional)</span>
        </span>
        <div className="mt-3 flex flex-wrap gap-2">
          {DOCUMENT_TYPES.map((option) => {
            const active = documentName === option;
            return (
              <button
                key={option}
                type="button"
                onClick={() => onDocumentNameChange(active ? "" : option)}
                aria-pressed={active}
                className={`rounded-full border px-4 py-2 text-[13.5px] font-semibold transition-all duration-200 ${
                  active
                    ? "border-[var(--forest-deep)] bg-[var(--btn-bg)] text-[var(--btn-fg)]"
                    : "border-[var(--line-strong)] text-[var(--muted-2)] hover:border-[var(--forest-deep)] hover:text-[var(--ink)]"
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
        <p className="mt-3 max-w-[520px] text-[13px] leading-[1.6] text-[var(--muted-2)]">
          Accepted documents can vary by property type and local requirements. Upload
          whatever evidences ownership of, or your authority to lease, this property.
        </p>
      </div>

      {/* Privacy */}
      <div className="mt-8 flex items-start gap-3 border-t border-[var(--line)] pt-6">
        <ShieldCheck size={19} strokeWidth={1.7} className="mt-[2px] shrink-0 text-[var(--forest-deep)]" />
        <p className="text-[13.5px] leading-[1.6] text-[var(--muted-2)]">
          Your document is reviewed by our verification team only. It is never shown to
          students and is handled according to our{" "}
          <a
            href="/privacy"
            className="font-semibold text-[var(--forest-deep)] underline decoration-[var(--line-strong)] underline-offset-[3px] transition-colors duration-200 hover:text-[var(--forest)]"
          >
            Privacy Policy
          </a>
          .
        </p>
      </div>
    </div>
  );
}
