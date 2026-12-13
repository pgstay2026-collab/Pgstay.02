import { Building2, Phone } from "lucide-react";
import { AuthField } from "../auth/AuthField";
import SegmentedChoice from "../onboarding/SegmentedChoice";

export type OwnerType = "Individual Owner" | "Property Management Company";

const OWNER_TYPES = ["Individual Owner", "Property Management Company"] as const;

interface OwnerProfileStepProps {
  values: {
    ownerName: string;
    contactNumber: string;
    ownerType: OwnerType | "";
  };
  onChange: (patch: Partial<OwnerProfileStepProps["values"]>) => void;
  errors: {
    ownerName?: string;
    contactNumber?: string;
    ownerType?: string;
  };
}

export default function OwnerProfileStep({
  values,
  onChange,
  errors,
}: OwnerProfileStepProps) {
  return (
    <div>
      <h2 className="text-[clamp(26px,2.3vw,36px)] font-extrabold leading-[1.15] tracking-[-0.03em] text-[var(--ink)]">
        Let&rsquo;s get to know you.
      </h2>
      <p className="mt-3 max-w-[520px] text-[16px] leading-[1.6] text-[var(--muted)]">
        Tell us a little about yourself and your property business.
      </p>

      <div className="mt-9 space-y-6">
        <AuthField
          label="Owner / Business name"
          icon={Building2}
          value={values.ownerName}
          onChange={(value) => onChange({ ownerName: value })}
          placeholder="Fernwood Hospitality LLP"
          error={errors.ownerName}
          autoComplete="organization"
        />

        <AuthField
          label="Contact number"
          icon={Phone}
          value={values.contactNumber}
          onChange={(value) => onChange({ contactNumber: value })}
          placeholder="+91 98450 00000"
          error={errors.contactNumber}
          autoComplete="tel"
        />

        <SegmentedChoice<OwnerType>
          name="owner-type"
          label="Owner type"
          value={values.ownerType}
          options={OWNER_TYPES}
          onChange={(value) => onChange({ ownerType: value })}
          error={errors.ownerType}
          stackOnMobile
        />
      </div>
    </div>
  );
}
