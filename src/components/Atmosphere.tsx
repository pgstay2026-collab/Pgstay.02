interface AtmosphereProps {
  className?: string;
}

/**
 * Page-level atmosphere: soft paper-light discs and a fine arc that give the
 * composition depth without ever competing with the copy.
 */
export default function Atmosphere({ className = "" }: AtmosphereProps) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      {/* Large daylight bloom, anchored off the top-right corner */}
      <div
        className="absolute -right-[18%] -top-[26%] h-[52vw] w-[52vw] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, var(--veil) 0%, rgba(255,255,255,0) 70%)",
        }}
      />

      {/* Soft greige disc that peeks out behind the photograph */}
      <div
        className="absolute right-[19vw] -top-[46vw] h-[46vw] w-[46vw] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, var(--disc) 0%, color-mix(in srgb, var(--disc) 92%, transparent) 68%, transparent 86%)",
        }}
      />

      {/* Foreground foliage softening the lower-left corner */}
      <img
        src="/images/foliage.png"
        alt=""
        className="pointer-events-none absolute -bottom-[70px] -left-[70px] w-[320px] opacity-95 select-none lg:-bottom-[90px] lg:-left-[80px] lg:w-[360px]"
        style={{
          maskImage:
            "radial-gradient(ellipse 68% 68% at 34% 72%, #000 38%, transparent 78%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 68% 68% at 34% 72%, #000 38%, transparent 78%)",
        }}
      />

      {/* Fine arc sketching the lower-left of the composition */}
      <svg
        className="absolute bottom-0 left-0 h-full w-[54%]"
        viewBox="0 0 900 941"
        preserveAspectRatio="none"
      >
        <path
          d="M -60 950 C 240 880 520 820 920 720"
          fill="none"
          stroke="var(--line)"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
