/**
 * The architectural photograph of the student accommodation building.
 * It is clipped into an organic arch and melts into the ivory canvas
 * through a soft vertical veil.
 */
export default function HeroPhoto() {
  return (
    <div className="relative mt-10 h-[330px] w-full sm:h-[430px] lg:absolute lg:-top-[140px] lg:bottom-0 lg:right-0 lg:mt-0 lg:h-auto lg:w-[58%]">
      <svg width="0" height="0" className="absolute overflow-hidden" aria-hidden="true">
        <defs>
          <clipPath id="pgstay-photo-blob" clipPathUnits="objectBoundingBox">
            <path d="M 0.427 0 C 0.35 0.13 0.16 0.3 0.082 0.59 C 0.04 0.74 0.14 0.88 0.34 0.95 C 0.58 1 0.82 1 1 1 L 1 0 Z" />
          </clipPath>
          <clipPath id="pgstay-photo-arch" clipPathUnits="objectBoundingBox">
            <path d="M 0.42 0 C 0.3 0.08 0.14 0.26 0.06 0.5 C 0.02 0.68 0.12 0.88 0.34 0.96 C 0.58 1 0.82 1 1 1 L 1 0 Z" />
          </clipPath>
        </defs>
      </svg>

      <div className="absolute inset-0 [clip-path:url(#pgstay-photo-arch)] lg:[clip-path:url(#pgstay-photo-blob)]">
        <img
          src="/images/hero-building-wide.png"
          alt="Modern student accommodation building with warm lit balconies, framed by trees and open sky"
          className="h-full w-full object-cover"
          style={{ objectPosition: "95% center" }}
        />
      </div>

      {/* Warm haze over the upper sky of the photograph */}
      <div
        className="pointer-events-none absolute left-[4%] -top-[18%] h-[32vw] w-[32vw] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--veil) 78%, transparent) 0%, color-mix(in srgb, var(--veil) 34%, transparent) 52%, transparent 72%)",
        }}
      />
      <div
        className="pointer-events-none absolute -right-[10%] -top-[16%] h-[26vw] w-[26vw] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--veil) 55%, transparent) 0%, transparent 70%)",
        }}
      />

      {/* Dissolve the lower left of the photograph into the ivory canvas */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 54% 52% at 4% 78%, var(--surface) 0%, color-mix(in srgb, var(--surface) 72%, transparent) 38%, transparent 74%)",
        }}
      />

      {/* Melt the base of the photograph into the ivory canvas */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%]"
        style={{
          backgroundImage:
            "linear-gradient(to top, var(--surface) 0%, color-mix(in srgb, var(--surface) 88%, transparent) 34%, color-mix(in srgb, var(--surface) 42%, transparent) 68%, transparent 100%)",
        }}
      />
    </div>
  );
}
