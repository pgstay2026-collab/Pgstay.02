import { useState } from "react";
import { useNavigate } from "react-router-dom";
import OnboardingShell from "../components/onboarding/OnboardingShell";
import OwnerProfileStep from "../components/owner/OwnerProfileStep";
import type { OwnerType } from "../components/owner/OwnerProfileStep";
import PropertyDetailsStep from "../components/owner/PropertyDetailsStep";
import type { PropertyValues } from "../components/owner/PropertyDetailsStep";
import PropertyVerificationStep, {
  type UploadedVerificationDoc,
} from "../components/owner/PropertyVerificationStep";
import SubmissionSuccessStep from "../components/owner/SubmissionSuccessStep";
import { useAuth } from "../components/auth/authContext";
import type { Database } from "../lib/database.types";
import { supabase } from "../lib/supabase";

const STEPS = ["Profile", "Property", "Verification", "Submitted"];

interface OwnerProfile {
  ownerName: string;
  contactNumber: string;
  ownerType: OwnerType | "";
}

interface OwnerErrors {
  ownerName?: string;
  contactNumber?: string;
  ownerType?: string;
  propertyName?: string;
  propertyType?: string;
  category?: string;
  address?: string;
  locality?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  propertyContact?: string;
}

const EMPTY_PROFILE: OwnerProfile = {
  ownerName: "",
  contactNumber: "",
  ownerType: "",
};

const EMPTY_PROPERTY: PropertyValues = {
  propertyName: "",
  propertyType: "",
  category: "",
  address: "",
  locality: "",
  city: "",
  state: "",
  postalCode: "",
  contactNumber: "",
};

const digitsOnly = (value: string) => value.replace(/\D/g, "");
const POSTAL_PATTERN = /^[A-Za-z0-9 -]{3,16}$/;

export default function OwnerOnboarding() {
  const navigate = useNavigate();
  const { profile: authProfile, ownerRecord, refreshProfile } = useAuth();

  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<OwnerProfile>(() => ({
    ...EMPTY_PROFILE,
    ownerName: authProfile?.full_name ?? "",
    contactNumber: authProfile?.phone ?? "",
  }));
  const [property, setProperty] = useState<PropertyValues>(EMPTY_PROPERTY);
  const [documentName, setDocumentName] = useState("");
  const [uploadedDoc, setUploadedDoc] = useState<UploadedVerificationDoc | null>(null);
  const [errors, setErrors] = useState<OwnerErrors>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdPropertyId, setCreatedPropertyId] = useState<string | null>(null);

  const clearErrors = (keys: string[]) => {
    setErrors((current) => {
      if (!Object.keys(current).some((key) => keys.includes(key))) return current;
      const next = { ...current };
      keys.forEach((key) => delete next[key as keyof OwnerErrors]);
      return next;
    });
  };

  const updateProfile = (patch: Partial<OwnerProfile>) => {
    setProfile((current) => ({ ...current, ...patch }));
    clearErrors(Object.keys(patch));
  };

  const updateProperty = (patch: Partial<PropertyValues>) => {
    setProperty((current) => ({ ...current, ...patch }));
    clearErrors(
      Object.keys(patch).map((key) => (key === "contactNumber" ? "propertyContact" : key))
    );
  };

  const validate = (): OwnerErrors => {
    if (step === 0) {
      const next: OwnerErrors = {};
      if (!profile.ownerName.trim()) next.ownerName = "Enter your name or business name.";
      if (digitsOnly(profile.contactNumber).length < 10)
        next.contactNumber = "Enter a valid contact number.";
      if (!profile.ownerType) next.ownerType = "Choose an owner type.";
      return next;
    }

    if (step === 1) {
      const next: OwnerErrors = {};
      if (!property.propertyName.trim()) next.propertyName = "Enter the property name.";
      if (!property.propertyType) next.propertyType = "Choose a property type.";
      if (!property.category) next.category = "Choose a property category.";
      if (!property.address.trim()) next.address = "Enter the complete property address.";
      if (!property.locality.trim()) next.locality = "Select or enter a locality.";
      if (!property.city.trim()) next.city = "Enter the city.";
      if (!property.state.trim()) next.state = "Enter the state.";
      if (!POSTAL_PATTERN.test(property.postalCode.trim()))
        next.postalCode = "Enter a valid postal code.";
      if (digitsOnly(property.contactNumber).length < 10)
        next.propertyContact = "Enter a valid contact number.";
      return next;
    }

    return {};
  };

  const handleNext = async () => {
    if (saving) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0) return;

    if (step === 2 && !createdPropertyId) {
      if (!authProfile?.id || !ownerRecord?.id) {
        setSubmitError("Authenticated owner profile not found. Please sign in again.");
        return;
      }

      setSaving(true);
      const { error: profileErr } = await supabase
        .from("profiles")
        .update({
          full_name: profile.ownerName.trim(),
          phone: profile.contactNumber.trim() || null,
        })
        .eq("id", authProfile.id);

      if (profileErr) {
        setSaving(false);
        setSubmitError(profileErr.message || "Unable to save owner profile details.");
        return;
      }

      const baseSlug = property.propertyName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      const slug = baseSlug
        ? `${baseSlug}-${Date.now().toString(36)}`
        : `property-${Date.now().toString(36)}`;
      const genderPolicy: "Boys" | "Girls" | "Co-ed" =
        property.category === "Boys Hostel"
          ? "Boys"
          : property.category === "Girls Hostel"
            ? "Girls"
            : "Co-ed";

      const insertPayload = {
        owner_id: ownerRecord.id,
        name: property.propertyName.trim(),
        slug,
        property_type: property.propertyType || "PG",
        gender_policy: genderPolicy,
        address_line1: property.address.trim(),
        locality: property.locality.trim(),
        city: property.city.trim(),
        state: property.state.trim(),
        postal_code: property.postalCode.trim(),
        contact_phone: property.contactNumber.trim() || null,
      } as Database["public"]["Tables"]["properties"]["Insert"];

      const { data: created, error: propErr } = await supabase
        .from("properties")
        .insert(insertPayload)
        .select("id")
        .single();

      if (propErr || !created) {
        setSaving(false);
        setSubmitError(propErr?.message || "Unable to create property. Please check your entries.");
        return;
      }

      const evidenceMeta = uploadedDoc
        ? {
            storage_path: uploadedDoc.storagePath,
            file_name: uploadedDoc.fileName,
            mime_type: uploadedDoc.mimeType,
            size_bytes: uploadedDoc.sizeBytes,
            document_type: documentName || "Ownership proof",
          }
        : { document_type: documentName || "Ownership proof" };

      if (ownerRecord.verification_status !== "Verified") {
        const { data: existingOwnerSub } = await supabase
          .from("owner_verification_submissions")
          .select("id, status")
          .eq("owner_id", ownerRecord.id)
          .in("status", ["Pending Review", "Unsubmitted", "Additional Information Required"])
          .limit(1)
          .maybeSingle();

        if (!existingOwnerSub) {
          const ownerSubPayload = {
            owner_id: ownerRecord.id,
            legal_name: profile.ownerName.trim(),
            business_name: profile.ownerName.trim(),
            id_document_type: documentName || "Ownership proof",
            evidence_metadata: evidenceMeta,
            status: "Pending Review",
          } as unknown as Database["public"]["Tables"]["owner_verification_submissions"]["Insert"];

          const { error: ownerSubErr } = await supabase
            .from("owner_verification_submissions")
            .insert(ownerSubPayload);

          if (ownerSubErr) {
            setSaving(false);
            setSubmitError(ownerSubErr.message || "Unable to submit owner verification.");
            return;
          }
        } else if (
          existingOwnerSub.status === "Unsubmitted" ||
          existingOwnerSub.status === "Additional Information Required"
        ) {
          const { error: ownerSubUpdateErr } = await supabase
            .from("owner_verification_submissions")
            .update({
              legal_name: profile.ownerName.trim(),
              business_name: profile.ownerName.trim(),
              id_document_type: documentName || "Ownership proof",
              evidence_metadata: evidenceMeta,
              status: "Pending Review",
            })
            .eq("id", existingOwnerSub.id);

          if (ownerSubUpdateErr) {
            setSaving(false);
            setSubmitError(ownerSubUpdateErr.message || "Unable to submit owner verification.");
            return;
          }
        }
      }

      const propSubPayload = {
        property_id: created.id,
        owner_id: ownerRecord.id,
        evidence_metadata: evidenceMeta,
        property_snapshot: {
          name: property.propertyName.trim(),
          property_type: property.propertyType || "PG",
          gender_policy: genderPolicy,
          address_line1: property.address.trim(),
          locality: property.locality.trim(),
          city: property.city.trim(),
          state: property.state.trim(),
          postal_code: property.postalCode.trim(),
        },
        status: "Pending Review",
      } as unknown as Database["public"]["Tables"]["property_verification_submissions"]["Insert"];

      const { error: propSubErr } = await supabase
        .from("property_verification_submissions")
        .insert(propSubPayload);

      setSaving(false);

      if (propSubErr) {
        setSubmitError(propSubErr.message || "Unable to submit property verification.");
        return;
      }

      setCreatedPropertyId(created.id);
    }

    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  };

  const handleBack = () => {
    setErrors({});
    setStep((current) => Math.max(current - 1, 0));
  };

  return (
    <OnboardingShell
      step={step}
      labels={STEPS}
      maxWidth="max-w-[720px]"
      onBack={step > 0 ? handleBack : undefined}
      onNext={step < STEPS.length - 1 ? handleNext : undefined}
      footer={step === STEPS.length - 1 ? <></> : undefined}
    >
      {step === 0 && (
        <OwnerProfileStep
          values={profile}
          onChange={updateProfile}
          errors={{
            ownerName: errors.ownerName,
            contactNumber: errors.contactNumber,
            ownerType: errors.ownerType,
          }}
        />
      )}

      {step === 1 && (
        <PropertyDetailsStep
          values={property}
          onChange={updateProperty}
          errors={{
            propertyName: errors.propertyName,
            propertyType: errors.propertyType,
            category: errors.category,
            address: errors.address,
            locality: errors.locality,
            city: errors.city,
            state: errors.state,
            postalCode: errors.postalCode,
            contactNumber: errors.propertyContact,
          }}
        />
      )}

      {step === 2 && (
        <>
          <PropertyVerificationStep
            documentName={documentName}
            onDocumentNameChange={setDocumentName}
            uploadedDoc={uploadedDoc}
            onUploadedDocChange={setUploadedDoc}
          />
          {submitError && (
            <p role="alert" className="mt-4 text-[13.5px] font-medium text-[var(--danger)]">
              {submitError}
            </p>
          )}
        </>
      )}

      {step === 3 && (
        <SubmissionSuccessStep
          ownerName={profile.ownerName}
          propertyName={property.propertyName}
          onContinue={async () => {
            await refreshProfile();
            navigate("/owner/home", { replace: true });
          }}
        />
      )}
    </OnboardingShell>
  );
}
