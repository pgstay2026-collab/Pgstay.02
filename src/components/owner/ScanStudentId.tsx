import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, ScanLine } from "lucide-react";
import {
  DEMO_IDENTITIES,
  demoTokenFor,
  buildQrPayload,
  type DemoIdentity,
} from "../../lib/identity";

interface ScanStudentIdProps {
  onDetect: (payload: string) => void;
}

type PermissionState = "idle" | "requesting" | "granted" | "denied";

export default function ScanStudentId({ onDetect }: ScanStudentIdProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [permission, setPermission] = useState<PermissionState>("idle");

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frame = 0;
    let stopped = false;
    let decode: typeof import("jsqr").default | null = null;

    // The decoder is only loaded on the scanning screen.
    import("jsqr")
      .then((module) => {
        decode = module.default;
      })
      .catch(() => {
        decode = null;
      });

    const scan = () => {
      if (stopped) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (video && canvas && decode && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (context) {
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          const image = context.getImageData(0, 0, canvas.width, canvas.height);
          const code = decode(image.data, image.width, image.height, {
            inversionAttempts: "dontInvert",
          });
          if (code?.data) {
            stopped = true;
            onDetect(code.data);
            return;
          }
        }
      }

      frame = requestAnimationFrame(scan);
    };

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setPermission("denied");
        return;
      }
      setPermission("requesting");
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (stopped) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        setPermission("granted");
        if (videoRef.current) {
          videoRef.current.srcObject = media;
          await videoRef.current.play();
          frame = requestAnimationFrame(scan);
        }
      } catch {
        setPermission("denied");
      }
    };

    start();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [onDetect]);

  const loadDemo = (demo: DemoIdentity) => {
    const token = demoTokenFor(demo);
    if (!token) return;
    onDetect(buildQrPayload({ token }));
  };

  return (
    <div>
      {/* Camera viewport */}
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[24px] bg-[var(--ink)] sm:aspect-[4/3]">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full object-cover ${
            permission === "granted" ? "opacity-100" : "opacity-0"
          }`}
        />
        <canvas ref={canvasRef} className="hidden" />

        {permission !== "granted" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-[rgba(242,241,234,0.12)] text-[#f2f1ea]">
              {permission === "denied" ? (
                <CameraOff size={24} strokeWidth={1.7} />
              ) : (
                <Camera size={24} strokeWidth={1.7} />
              )}
            </span>
            <p className="text-[15px] font-semibold text-[#f2f1ea]">
              {permission === "denied"
                ? "Camera access is blocked."
                : permission === "requesting"
                  ? "Waiting for camera permission…"
                  : "Camera access is needed to scan an ID."}
            </p>
            <p className="max-w-[320px] text-[13px] leading-[1.6] text-[rgba(242,241,234,0.6)]">
              {permission === "denied"
                ? "Enable the camera for this site in your browser settings, or use a demo identity below."
                : "Allow camera access to scan a resident's PGStay ID. Nothing is uploaded — the code is read on your device."}
            </p>
          </div>
        )}

        {/* Scan frame */}
        {permission === "granted" && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="relative h-[46%] w-[62%] rounded-[22px] border-2 border-[rgba(242,241,234,0.85)]">
              <span className="absolute -left-0.5 -top-0.5 h-6 w-6 rounded-tl-[20px] border-l-2 border-t-2 border-[#f2f1ea]" />
              <span className="absolute -right-0.5 -top-0.5 h-6 w-6 rounded-tr-[20px] border-r-2 border-t-2 border-[#f2f1ea]" />
              <span className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rounded-bl-[20px] border-b-2 border-l-2 border-[#f2f1ea]" />
              <span className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-br-[20px] border-b-2 border-r-2 border-[#f2f1ea]" />
              <span className="absolute inset-x-3 top-1/2 h-[2px] bg-[rgba(242,241,234,0.55)]" />
            </div>
          </div>
        )}

        <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-[rgba(13,23,18,0.55)] px-4 py-1.5 text-[12px] font-medium text-[#f2f1ea]">
          Hold the resident ID inside the frame
        </span>
      </div>

      {/* Demo identities — mock data for design review */}
      <div className="mt-6 rounded-[18px] border border-dashed border-[var(--line-strong)] p-5">
        <p className="flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[var(--forest-deep)]">
          <ScanLine size={14} strokeWidth={2} />
          Demo scan — mock data
        </p>
        <p className="mt-2 text-[13px] leading-[1.55] text-[var(--muted)]">
          No camera in this environment? Load a sample identity to walk through the flow.
          These records are local mock data only.
        </p>

        <div className="mt-4 space-y-2">
          {DEMO_IDENTITIES.map((demo) => (
            <button
              key={demo.studentId}
              type="button"
              onClick={() => loadDemo(demo)}
              className="flex w-full items-center justify-between gap-4 rounded-[14px] border border-[var(--line)] px-4 py-3 text-left transition-colors duration-200 hover:bg-[var(--badge)]/40"
            >
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold text-[var(--ink)]">
                  {demo.label}
                </span>
                <span className="mt-0.5 block truncate text-[12.5px] text-[var(--muted-2)]">
                  {demo.description}
                </span>
              </span>
              <span className="shrink-0 text-[12.5px] font-semibold text-[var(--forest-deep)]">
                Load
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
