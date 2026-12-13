import { GraduationCap, MapPin, Phone, Search, User } from "lucide-react";
import { AuthField } from "../auth/AuthField";
import SegmentedChoice from "./SegmentedChoice";
import type { AccommodationType, Preferences, StayIntent } from "./types";

interface PreferencesStepProps {
  intent: StayIntent | null;
  values: Preferences;
  onChange: (patch: Partial<Preferences>) => void;
  errors: {
    fullName?: string;
    phone?: string;
    university?: string;
    locality?: string;
    accommodation?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    currentHostel?: string;
    currentLocality?: string;
  };
}

const ACCOMMODATION_OPTIONS = ["Boys", "Girls", "Co-living"] as const;

export default function PreferencesStep({
  intent,
  values,
  onChange,
  errors,
}: PreferencesStepProps) {
  return (
    <div>
      <h2 className="text-[clamp(26px,2.3vw,36px)] font-extrabold leading-[1.15] tracking-[-0.03em] text-[var(--ink)]">
        Set your preferences.
      </h2>
      <p className="mt-3 max-w-[520px] text-[16px] leading-[1.6] text-[var(--muted)]">
        A little context helps us surface stays that genuinely suit you.
      </p>

      <div className="mt-9 space-y-6">
        <AuthField
          label="Full name"
          icon={User}
          value={values.fullName}
          onChange={(value) => onChange({ fullName: value })}
          placeholder="Aarav Sharma"
          error={errors.fullName}
          autoComplete="name"
        />

        <AuthField
          label="Phone number"
          icon={Phone}
          value={values.phone}
          onChange={(value) => onChange({ phone: value })}
          placeholder="+91 98765 43210"
          error={errors.phone}
          autoComplete="tel"
        />

        <AuthField
          label="University / College"
          icon={GraduationCap}
          value={values.university}
          onChange={(value) => onChange({ university: value })}
          placeholder="VIT Hyderabad"
          error={errors.university}
          autoComplete="organization"
        />

        <AuthField
          label="Preferred locality"
          icon={MapPin}
          value={values.locality}
          onChange={(value) => onChange({ locality: value })}
          placeholder="Gachibowli"
          error={errors.locality}
        />

        <SegmentedChoice<AccommodationType>
          name="accommodation"
          label="Accommodation preference"
          value={values.accommodation}
          options={ACCOMMODATION_OPTIONS}
          onChange={(value) => onChange({ accommodation: value })}
          error={errors.accommodation}
        />

        <div className="space-y-6 border-t border-[var(--line)] pt-6">
          <p className="text-[14px] leading-[1.6] text-[var(--muted-2)]">
            Emergency contact details are kept private and visible only to you and PGStay support.
          </p>

          <AuthField
            label="Emergency contact name"
            icon={User}
            value={values.emergencyContactName}
            onChange={(value) => onChange({ emergencyContactName: value })}
            placeholder="Parent or guardian name"
            error={errors.emergencyContactName}
          />

          <AuthField
            label="Emergency contact phone"
            icon={Phone}
            value={values.emergencyContactPhone}
            onChange={(value) => onChange({ emergencyContactPhone: value })}
            placeholder="+91 98765 43210"
            error={errors.emergencyContactPhone}
          />
        </div>

        {/* Existing residents share the same profile — no separate application */}
        {intent === "existing" && (
          <div className="space-y-6 border-t border-[var(--line)] pt-6">
            <p className="text-[14px] leading-[1.6] text-[var(--muted-2)]">
              Tell us where you stay today so we can suggest a closer alternative later.
            </p>

            <AuthField
              label="Current hostel / PG name"
              icon={Search}
              value={values.currentHostel}
              onChange={(value) => onChange({ currentHostel: value })}
              placeholder="Fernwood Residency"
              error={errors.currentHostel}
            />

            <AuthField
              label="Current locality"
              icon={MapPin}
              value={values.currentLocality}
              onChange={(value) => onChange({ currentLocality: value })}
              placeholder="Kondapur"
              error={errors.currentLocality}
            />
          </div>
        )}
      </div>
    </div>
  );
}
