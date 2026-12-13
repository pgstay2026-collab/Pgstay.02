import { useState } from "react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import OnboardingShell from "../components/onboarding/OnboardingShell";
import PreferencesStep from "../components/onboarding/PreferencesStep";
import StayIntentStep from "../components/onboarding/StayIntentStep";
import SummaryStep from "../components/onboarding/SummaryStep";
import type { OnboardingErrors, Preferences, StayIntent } from "../components/onboarding/types";
import { useAuth } from "../components/auth/authContext";
import { supabase } from "../lib/supabase";
import { writeStudentProfilePatch } from "../lib/storage";

const STEP_LABELS = ["Your stay", "Preferences", "Summary"];

export default function Onboarding() {
  const navigate = useNavigate();
  const { profile, studentRecord, refreshProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [intent, setIntent] = useState<StayIntent | null>(() =>
    studentRecord?.onboarding_category === "registering_user"
      ? "existing"
      : studentRecord?.onboarding_category === "looking_for_new_hostel"
        ? "new"
        : null
  );
  const [preferences, setPreferences] = useState<Preferences>(() => ({
    fullName: profile?.full_name ?? "",
    phone: profile?.phone ?? "",
    university: studentRecord?.university ?? "",
    locality: "",
    accommodation: "",
    emergencyContactName: studentRecord?.emergency_contact_name ?? "",
    emergencyContactPhone: studentRecord?.emergency_contact_phone ?? "",
    currentHostel: studentRecord?.current_hostel_name ?? "",
    currentLocality: "",
  }));
  const [errors, setErrors] = useState<OnboardingErrors>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const updatePreferences = (patch: Partial<Preferences>) => {
    setPreferences((current) => ({ ...current, ...patch }));
  };

  const validateStep = (): OnboardingErrors => {
    if (step === 0) {
      return intent ? {} : { intent: "Choose the option that best describes you." };
    }

    if (step === 1) {
      const next: OnboardingErrors = {};
      if (!preferences.fullName.trim()) next.fullName = "Enter your full name.";
      if (!preferences.phone.trim()) next.phone = "Enter your phone number.";
      if (!preferences.university.trim()) next.university = "Enter your university or college.";
      if (!preferences.locality.trim()) next.locality = "Enter your preferred locality.";
      if (!preferences.accommodation) next.accommodation = "Choose an accommodation preference.";
      if (!preferences.emergencyContactName.trim())
        next.emergencyContactName = "Enter an emergency contact name.";
      if (!preferences.emergencyContactPhone.trim())
        next.emergencyContactPhone = "Enter an emergency contact phone number.";
      if (intent === "existing") {
        if (!preferences.currentHostel.trim())
          next.currentHostel = "Enter your current hostel or PG.";
        if (!preferences.currentLocality.trim())
          next.currentLocality = "Enter your current locality.";
      }
      return next;
    }

    return {};
  };

  const handleNext = () => {
    const nextErrors = validateStep();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setStep((current) => Math.min(current + 1, STEP_LABELS.length - 1));
  };

  const handleBack = () => {
    setErrors({});
    setStep((current) => Math.max(current - 1, 0));
  };

  const handleEdit = (target: number) => {
    setErrors({});
    setStep(target);
  };

  return (
    <OnboardingShell
      step={step}
      labels={STEP_LABELS}
      onBack={step > 0 ? handleBack : undefined}
      onNext={step < STEP_LABELS.length - 1 ? handleNext : undefined}
      footer={
        step === STEP_LABELS.length - 1 ? (
          <>
            <div className="mt-12 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex h-[52px] items-center gap-2 rounded-full px-6 text-[15px] font-semibold text-[var(--muted-2)] transition-colors duration-200 hover:text-[var(--ink)]"
              >
                <ArrowLeft size={17} strokeWidth={2.1} />
                Back
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  if (saving) return;
                  setSubmitError(null);
                  setSaving(true);

                  const category =
                    intent === "existing" ? "registering_user" : "looking_for_new_hostel";

                  const { error: rpcError } = await supabase.rpc("save_student_onboarding", {
                    p_full_name: preferences.fullName.trim(),
                    p_phone: preferences.phone.trim(),
                    p_university: preferences.university.trim(),
                    p_emergency_contact_name: preferences.emergencyContactName.trim(),
                    p_emergency_contact_phone: preferences.emergencyContactPhone.trim(),
                    p_onboarding_category: category,
                    p_current_hostel_name:
                      intent === "existing" ? preferences.currentHostel.trim() : undefined,
                    p_complete: true,
                  });

                  if (rpcError) {
                    setSaving(false);
                    setSubmitError(
                      rpcError.message || "Unable to save onboarding details. Please check your entries."
                    );
                    return;
                  }

                  writeStudentProfilePatch({
                    locality: preferences.locality.trim() || undefined,
                    accommodation:
                      preferences.accommodation === "Boys" ||
                      preferences.accommodation === "Girls" ||
                      preferences.accommodation === "Co-living"
                        ? preferences.accommodation
                        : undefined,
                  });

                  await refreshProfile();
                  setSaving(false);
                  navigate("/student/explore", { replace: true });
                }}
                className="inline-flex h-[56px] items-center gap-2.5 rounded-full bg-[var(--btn-bg)] px-8 text-[17px] font-semibold text-[var(--btn-fg)] shadow-[0_18px_34px_-18px_rgba(18,38,28,0.85)] transition duration-300 hover:scale-[1.03] hover:shadow-[0_24px_40px_-18px_rgba(18,38,28,0.8)] active:scale-[0.98] disabled:opacity-70"
              >
                {saving && <Loader2 size={18} strokeWidth={2.2} className="animate-spin" />}
                {saving ? "Saving…" : "Explore Stays"}
                {!saving && <ArrowRight size={18} strokeWidth={2.2} />}
              </button>
            </div>

            {submitError && (
              <p role="alert" className="mt-4 text-center text-[13.5px] font-medium text-[var(--danger)]">
                {submitError}
              </p>
            )}

            <p className="mt-6 text-center text-[14px] text-[var(--muted-2)]">
              You can update these details any time from your profile.{" "}
              <Link
                to="/"
                className="font-semibold text-[var(--forest-deep)] transition-colors duration-200 hover:text-[var(--forest)] hover:underline underline-offset-[4px]"
              >
                Back to home
              </Link>
            </p>
          </>
        ) : undefined
      }
    >
      {step === 0 && (
        <StayIntentStep
          value={intent}
          onChange={(value) => {
            setIntent(value);
            setErrors({});
          }}
          error={errors.intent}
        />
      )}

      {step === 1 && (
        <PreferencesStep
          intent={intent}
          values={preferences}
          onChange={updatePreferences}
          errors={errors}
        />
      )}

      {step === 2 && <SummaryStep intent={intent} values={preferences} onEdit={handleEdit} />}
    </OnboardingShell>
  );
}
