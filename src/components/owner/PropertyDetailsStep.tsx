import { Building2, MapPin, Phone } from "lucide-react";
import { AuthField } from "../auth/AuthField";
import SegmentedChoice from "../onboarding/SegmentedChoice";
import LocalityPicker from "./LocalityPicker";
import TextAreaField from "./TextAreaField";

export type PropertyCategory = "Boys Hostel" | "Girls Hostel" | "Co-living";
export type PropertyTypeOption = "Hostel" | "PG" | "Co-living";

const CATEGORIES = ["Boys Hostel", "Girls Hostel", "Co-living"] as const;
const PROPERTY_TYPES = ["Hostel", "PG", "Co-living"] as const;

export interface PropertyValues {
  propertyName: string;
  propertyType: PropertyTypeOption | "";
  category: PropertyCategory | "";
  address: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  contactNumber: string;
}

interface PropertyDetailsStepProps {
  values: PropertyValues;
  onChange: (patch: Partial<PropertyValues>) => void;
  errors: Partial<Record<keyof PropertyValues, string>>;
}

export default function PropertyDetailsStep({
  values,
  onChange,
  errors,
}: PropertyDetailsStepProps) {
  return (
    <div>
      <h2 className="text-[clamp(26px,2.3vw,36px)] font-extrabold leading-[1.15] tracking-[-0.03em] text-[var(--ink)]">
        Tell us about your property.
      </h2>
      <p className="mt-3 max-w-[520px] text-[16px] leading-[1.6] text-[var(--muted)]">
        Add your first property to get started on PGStay.
      </p>

      <div className="mt-9 space-y-10">
        {/* Property */}
        <fieldset className="space-y-6">
          <legend className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--forest-deep)]">
            Property
          </legend>

          <AuthField
            label="Property name"
            icon={Building2}
            value={values.propertyName}
            onChange={(value) => onChange({ propertyName: value })}
            placeholder="Fernwood Residency"
            error={errors.propertyName}
          />

          <SegmentedChoice<PropertyTypeOption>
            name="property-type"
            label="Property type"
            value={values.propertyType}
            options={PROPERTY_TYPES}
            onChange={(value) => onChange({ propertyType: value })}
            error={errors.propertyType}
          />

          <SegmentedChoice<PropertyCategory>
            name="property-category"
            label="Property category"
            value={values.category}
            options={CATEGORIES}
            onChange={(value) => onChange({ category: value })}
            error={errors.category}
            stackOnMobile
          />
        </fieldset>

        {/* Location */}
        <fieldset className="space-y-6 border-t border-[var(--line)] pt-8">
          <legend className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--forest-deep)]">
            Location
          </legend>

          <TextAreaField
            label="Complete property address"
            icon={MapPin}
            value={values.address}
            onChange={(value) => onChange({ address: value })}
            placeholder="Plot 42, Survey 118, Road No. 12, Gachibowli"
            error={errors.address}
          />

          <div className="grid gap-6 sm:grid-cols-2">
            <LocalityPicker
              value={values.locality}
              onChange={(value) => onChange({ locality: value })}
              error={errors.locality}
            />

            <AuthField
              label="City"
              icon={MapPin}
              value={values.city}
              onChange={(value) => onChange({ city: value })}
              placeholder="Hyderabad"
              error={errors.city}
              autoComplete="address-level2"
            />
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <AuthField
              label="State"
              icon={MapPin}
              value={values.state}
              onChange={(value) => onChange({ state: value })}
              placeholder="Telangana"
              error={errors.state}
              autoComplete="address-level1"
            />

            <AuthField
              label="Postal code"
              icon={MapPin}
              value={values.postalCode}
              onChange={(value) => onChange({ postalCode: value })}
              placeholder="500032"
              error={errors.postalCode}
              autoComplete="postal-code"
            />
          </div>
        </fieldset>

        {/* Contact */}
        <fieldset className="space-y-6 border-t border-[var(--line)] pt-8">
          <legend className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--forest-deep)]">
            Contact
          </legend>

          <AuthField
            label="Contact number"
            icon={Phone}
            value={values.contactNumber}
            onChange={(value) => onChange({ contactNumber: value })}
            placeholder="+91 98450 00000"
            error={errors.contactNumber}
            autoComplete="tel"
          />
        </fieldset>
      </div>
    </div>
  );
}
