import { MapPin, ShieldCheck, Star, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface TrustItem {
  Icon: LucideIcon;
  label: string;
  narrow?: boolean;
}

const ITEMS: TrustItem[] = [
  { Icon: ShieldCheck, label: "Trusted by Students", narrow: true },
  { Icon: MapPin, label: "Nearby Options" },
  { Icon: Star, label: "Real Reviews" },
  { Icon: Zap, label: "Instant Enquiry" },
];

export default function TrustBar() {
  return (
    <div
      id="faqs"
      className="relative z-20 mx-auto w-full max-w-[1648px] px-[clamp(20px,5.46vw,90px)] pt-4 lg:absolute lg:bottom-[76px] lg:left-0 lg:right-0 lg:pt-0"
    >
      <ul
        id="about"
        className="grid grid-cols-2 gap-x-5 gap-y-6 lg:flex lg:flex-nowrap lg:items-center lg:gap-y-0 lg:pl-[clamp(0px,13.3vw,220px)]"
      >
        {ITEMS.map(({ Icon, label, narrow }, index) => (
          <li key={label} className="flex items-center">
            {index > 0 && (
              <span
                className="mx-7 hidden h-[38px] w-px bg-[var(--line-strong)] lg:block"
                aria-hidden="true"
              />
            )}
            <Icon
              size={34}
              strokeWidth={1.6}
              className="shrink-0 text-[var(--forest-deep)] transition-transform duration-300 hover:-translate-y-[2px]"
            />
            <span
              className={`ml-3.5 text-[16px] font-medium leading-[1.25] text-[var(--muted)] lg:text-[17px] ${
                narrow ? "max-w-[92px]" : "whitespace-nowrap"
              }`}
            >
              {label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
