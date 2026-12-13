import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  INITIAL_PROFILE,
  type Enquiry,
  type EnquiryStatus,
  type Stay,
  type StudentProfile,
} from "../../lib/studentData";
import {
  readCompareIds,
  readSavedIds,
  readStudentProfilePatch,
  writeCompareIds,
  writeSavedIds,
  writeStudentProfilePatch,
} from "../../lib/storage";
import { StudentContext, type SendEnquiryInput } from "./studentContext";
import { useAuth } from "../auth/authContext";
import { supabase } from "../../lib/supabase";
import { mapDiscoveryPropertyToStay } from "../../lib/discoveryMapper";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_ENQUIRY_STATUSES: ReadonlySet<string> = new Set([
  "New",
  "Awaiting Response",
  "Contacted",
  "Visit Scheduled",
  "Converted",
  "Closed",
]);

function toEnquiryStatus(value: string | null | undefined): EnquiryStatus {
  if (value && VALID_ENQUIRY_STATUSES.has(value)) {
    return value as EnquiryStatus;
  }
  return "New";
}

function formatShortDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export const COMPARE_LIMIT = 3;

export function StudentProvider({ children }: { children: ReactNode }) {
  const { profile: authProfile, studentRecord, refreshProfile, signOut } = useAuth();
  const [profileOverride, setProfileOverride] = useState<StudentProfile>(() => {
    const patch = readStudentProfilePatch();
    return patch ? { ...INITIAL_PROFILE, ...patch } : INITIAL_PROFILE;
  });
  const profile = useMemo<StudentProfile>(
    () => ({
      ...profileOverride,
      name: authProfile?.full_name ?? "",
      email: authProfile?.email ?? "",
      phone: authProfile?.phone ?? "",
      studentId: studentRecord?.student_code ?? "",
      college: studentRecord?.university ?? "",
      emergencyContactName: studentRecord?.emergency_contact_name ?? "",
      emergencyContactPhone: studentRecord?.emergency_contact_phone ?? "",
    }),
    [profileOverride, authProfile, studentRecord]
  );
  const [stays, setStays] = useState<Stay[]>([]);
  const [staysLoading, setStaysLoading] = useState(true);
  const [staysError, setStaysError] = useState<string | null>(null);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [enquiriesLoading, setEnquiriesLoading] = useState(true);
  const [enquiriesError, setEnquiriesError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>(() => readSavedIds(profile.studentId));
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    readCompareIds(profile.studentId)
  );
  const navigate = useNavigate();

  const loadStays = useCallback(async () => {
    const { data, error } = await supabase.rpc("get_public_property_discovery");
    if (error) {
      return {
        ok: false as const,
        error: error.message || "Unable to load available properties.",
      };
    }

    const mapped = (data ?? [])
      .filter((row) => Boolean(row.id))
      .map(mapDiscoveryPropertyToStay);

    return { ok: true as const, data: mapped };
  }, []);

  const refreshStays = useCallback(async () => {
    setStaysLoading(true);
    setStaysError(null);
    const res = await loadStays();
    if (!res.ok) {
      setStaysError(res.error);
    } else {
      setStays(res.data);
    }
    setStaysLoading(false);
  }, [loadStays]);

  useEffect(() => {
    let active = true;
    loadStays().then((res) => {
      if (!active) return;
      if (!res.ok) {
        setStaysError(res.error);
      } else {
        setStaysError(null);
        setStays(res.data);
      }
      setStaysLoading(false);
    });

    return () => {
      active = false;
    };
  }, [loadStays]);

  const loadEnquiries = useCallback(async (studentId: string) => {
    const { data, error } = await supabase
      .from("enquiries")
      .select(
        "id, enquiry_code, property_id, preferred_room_type, preferred_move_in_date, message, status, created_at"
      )
      .eq("student_id", studentId)
      .order("created_at", { ascending: false });

    if (error) {
      return {
        ok: false as const,
        error: error.message || "Unable to load your enquiries.",
      };
    }

    const rows = data ?? [];
    const propertyIds = Array.from(new Set(rows.map((row) => row.property_id)));
    const propertyMap = new Map<
      string,
      { name: string; locality: string; image: string }
    >();

    if (propertyIds.length > 0) {
      const { data: propRows } = await supabase
        .from("public_discoverable_properties")
        .select("id, name, locality, images")
        .in("id", propertyIds);

      for (const prop of propRows ?? []) {
        if (!prop.id) continue;
        const firstImage =
          Array.isArray(prop.images) &&
          prop.images.length > 0 &&
          typeof prop.images[0] === "string" &&
          prop.images[0]
            ? prop.images[0]
            : "/images/property-1.jpg";
        propertyMap.set(prop.id, {
          name: prop.name ?? "PGStay Property",
          locality: prop.locality ?? "",
          image: firstImage,
        });
      }
    }

    const mapped: Enquiry[] = rows.map((row) => {
      const prop = propertyMap.get(row.property_id);
      return {
        id: row.id,
        enquiryCode: row.enquiry_code,
        stayId: row.property_id,
        stayName: prop?.name ?? "PGStay Property",
        locality: prop?.locality ?? "Listed property",
        image: prop?.image ?? "/images/property-1.jpg",
        status: toEnquiryStatus(row.status),
        sentOn: formatShortDate(row.created_at),
        note: row.message?.trim() || "Enquiry submitted via PGStay.",
        roomInterest: row.preferred_room_type || undefined,
        preferredMoveInDate: row.preferred_move_in_date,
      };
    });

    return { ok: true as const, data: mapped };
  }, []);

  const refreshEnquiries = useCallback(async () => {
    const studentId = studentRecord?.id;
    if (!studentId) {
      setEnquiries([]);
      setEnquiriesError(null);
      setEnquiriesLoading(false);
      return;
    }

    setEnquiriesLoading(true);
    setEnquiriesError(null);
    const res = await loadEnquiries(studentId);
    if (!res.ok) {
      setEnquiriesError(res.error);
    } else {
      setEnquiries(res.data);
    }
    setEnquiriesLoading(false);
  }, [loadEnquiries, studentRecord?.id]);

  useEffect(() => {
    let active = true;
    const studentId = studentRecord?.id;
    if (!studentId) {
      Promise.resolve().then(() => {
        if (!active) return;
        setEnquiries([]);
        setEnquiriesError(null);
        setEnquiriesLoading(false);
      });
      return () => {
        active = false;
      };
    }

    loadEnquiries(studentId).then((res) => {
      if (!active) return;
      if (!res.ok) {
        setEnquiriesError(res.error);
      } else {
        setEnquiriesError(null);
        setEnquiries(res.data);
      }
      setEnquiriesLoading(false);
    });

    return () => {
      active = false;
    };
  }, [loadEnquiries, studentRecord?.id]);

  const sendEnquiry = useCallback(
    async (
      stay: Stay,
      enquiry: SendEnquiryInput
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!authProfile?.id || !studentRecord?.id) {
        return { ok: false, error: "You must be signed in as a student to send an enquiry." };
      }

      if (!UUID_REGEX.test(stay.id)) {
        return {
          ok: false,
          error:
            "This preview listing is not connected to a live property record yet.",
        };
      }

      if (!enquiry.preferredMoveInDate) {
        return { ok: false, error: "Please select a preferred move-in date." };
      }

      const roomType = enquiry.roomInterest?.trim() || "Any room type";
      const message = enquiry.message?.trim() || undefined;
      const phoneConsent = Boolean(enquiry.phoneConsent && authProfile.phone?.trim());

      const { error } = await supabase.rpc("submit_student_enquiry", {
        p_property_id: stay.id,
        p_preferred_room_type: roomType,
        p_preferred_move_in_date: enquiry.preferredMoveInDate,
        p_phone_consent: phoneConsent,
        p_student_phone: phoneConsent ? (authProfile.phone?.trim() ?? undefined) : undefined,
        p_message: message,
      });

      if (error) {
        return {
          ok: false,
          error: error.message || "Unable to send your enquiry. Please try again.",
        };
      }

      await refreshEnquiries();
      return { ok: true };
    },
    [authProfile, refreshEnquiries, studentRecord]
  );

  const updateProfile = useCallback(
    async (patch: Partial<StudentProfile>): Promise<{ ok: boolean; error?: string }> => {
      if (!authProfile?.id) {
        return { ok: false, error: "You must be signed in to update your profile." };
      }

      if (patch.name !== undefined || patch.phone !== undefined) {
        const profileUpdate: { full_name?: string; phone?: string | null } = {};
        if (patch.name !== undefined) {
          const trimmed = patch.name.trim();
          if (!trimmed) return { ok: false, error: "Full name cannot be empty." };
          profileUpdate.full_name = trimmed;
        }
        if (patch.phone !== undefined) {
          profileUpdate.phone = patch.phone.trim() || null;
        }

        const { error } = await supabase
          .from("profiles")
          .update(profileUpdate)
          .eq("id", authProfile.id);

        if (error) {
          return { ok: false, error: error.message || "Unable to update profile." };
        }
      }

      if (
        patch.college !== undefined ||
        patch.emergencyContactName !== undefined ||
        patch.emergencyContactPhone !== undefined
      ) {
        const studentUpdate: {
          university?: string;
          emergency_contact_name?: string | null;
          emergency_contact_phone?: string | null;
        } = {};
        if (patch.college !== undefined) {
          const trimmed = patch.college.trim();
          if (!trimmed) return { ok: false, error: "University cannot be empty." };
          studentUpdate.university = trimmed;
        }
        if (patch.emergencyContactName !== undefined) {
          const trimmed = patch.emergencyContactName.trim();
          if (!trimmed) return { ok: false, error: "Emergency contact name cannot be empty." };
          studentUpdate.emergency_contact_name = trimmed;
        }
        if (patch.emergencyContactPhone !== undefined) {
          const trimmed = patch.emergencyContactPhone.trim();
          if (!trimmed) return { ok: false, error: "Emergency contact phone cannot be empty." };
          studentUpdate.emergency_contact_phone = trimmed;
        }

        const { error } = await supabase
          .from("students")
          .update(studentUpdate)
          .eq("user_id", authProfile.id);

        if (error) {
          return { ok: false, error: error.message || "Unable to update student details." };
        }
      }

      if (patch.locality !== undefined || patch.accommodation !== undefined) {
        writeStudentProfilePatch({
          locality: patch.locality ?? profileOverride.locality,
          accommodation: patch.accommodation ?? profileOverride.accommodation,
        });
        setProfileOverride((current) => ({ ...current, ...patch }));
      }

      await refreshProfile();
      return { ok: true };
    },
    [authProfile, profileOverride.accommodation, profileOverride.locality, refreshProfile]
  );

  const logout = useCallback(async () => {
    await signOut();
    navigate("/");
  }, [navigate, signOut]);

  /* Saved properties — persisted per student, ready for a remote adapter */
  const toggleSaved = useCallback(
    (stayId: string) => {
      setSavedIds((current) => {
        const next = current.includes(stayId)
          ? current.filter((id) => id !== stayId)
          : [...current, stayId];
        writeSavedIds(profile.studentId, next);
        return next;
      });
    },
    [profile.studentId]
  );

  /* Comparison — capped at three properties */
  const toggleCompare = useCallback(
    (stayId: string) => {
      if (!compareIds.includes(stayId) && compareIds.length >= COMPARE_LIMIT) {
        return false;
      }
      setCompareIds((current) => {
        if (current.includes(stayId)) {
          const next = current.filter((id) => id !== stayId);
          writeCompareIds(profile.studentId, next);
          return next;
        }
        if (current.length >= COMPARE_LIMIT) {
          return current;
        }
        const next = [...current, stayId];
        writeCompareIds(profile.studentId, next);
        return next;
      });
      return true;
    },
    [compareIds, profile.studentId]
  );

  const clearCompare = useCallback(() => {
    setCompareIds([]);
    writeCompareIds(profile.studentId, []);
  }, [profile.studentId]);

  const value = useMemo(
    () => ({
      profile,
      stays,
      staysLoading,
      staysError,
      refreshStays,
      enquiries,
      enquiriesLoading,
      enquiriesError,
      refreshEnquiries,
      savedIds,
      compareIds,
      compareLimit: COMPARE_LIMIT,
      sendEnquiry,
      updateProfile,
      toggleSaved,
      toggleCompare,
      clearCompare,
      logout,
    }),
    [
      profile,
      stays,
      staysLoading,
      staysError,
      refreshStays,
      enquiries,
      enquiriesLoading,
      enquiriesError,
      refreshEnquiries,
      savedIds,
      compareIds,
      sendEnquiry,
      updateProfile,
      toggleSaved,
      toggleCompare,
      clearCompare,
      logout,
    ]
  );

  return <StudentContext.Provider value={value}>{children}</StudentContext.Provider>;
}
