import { Building2, Repeat } from "lucide-react";
import OptionTile from "./OptionTile";
import type { StayIntent } from "./types";

interface StayIntentStepProps {
  value: StayIntent | null;
  onChange: (value: StayIntent) => void;
  error?: string;
}

export default function StayIntentStep({ value, onChange, error }: StayIntentStepProps) {
  return (
    <div>
      <h2 className="text-[clamp(26px,2.3vw,36px)] font-extrabold leading-[1.15] tracking-[-0.03em] text-[var(--ink)]">
        First, tell us about your stay.
      </h2>
      <p className="mt-3 max-w-[520px] text-[16px] leading-[1.6] text-[var(--muted)]">
        We&rsquo;ll help you discover accommodation that matches your needs.
      </p>

      <fieldset className="mt-9">
        <legend className="sr-only">What brings you to PGStay</legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <OptionTile
            name="stay-intent"
            value="new"
            checked={value === "new"}
            onSelect={() => onChange("new")}
            Icon={Building2}
            title="Looking for a New Hostel"
            description="I'm searching for accommodation for the first time."
          />

          <OptionTile
            name="stay-intent"
            value="existing"
            checked={value === "existing"}
            onSelect={() => onChange("existing")}
            Icon={Repeat}
            title="Already Staying Somewhere"
            description="I'm currently staying in a hostel or PG and looking to shift."
          />
        </div>

        {error && <p className="mt-4 text-[13px] font-medium text-[var(--danger)]">{error}</p>}
      </fieldset>
    </div>
  );
}
