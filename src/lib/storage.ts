/**
 * Small typed wrapper around localStorage.
 *
 * The student workspace keeps saved properties and comparisons locally for now.
 * The same shape can be swapped for a Supabase-backed adapter later without
 * touching the consuming components.
 */
const PREFIX = "pgstay:";

function readList(key: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

function writeList(key: string, values: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(values));
  } catch {
    /* storage unavailable (private mode, quota) — state stays in memory */
  }
}

export const savedPropertiesKey = (studentId: string) => `saved:${studentId}`;
export const comparePropertiesKey = (studentId: string) => `compare:${studentId}`;

export const readSavedIds = (studentId: string) => readList(savedPropertiesKey(studentId));
export const writeSavedIds = (studentId: string, ids: string[]) =>
  writeList(savedPropertiesKey(studentId), ids);

export const readCompareIds = (studentId: string) => readList(comparePropertiesKey(studentId));
export const writeCompareIds = (studentId: string, ids: string[]) =>
  writeList(comparePropertiesKey(studentId), ids);

function readJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

function removeKey(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    /* ignore */
  }
}

export interface StudentProfilePatch {
  name?: string;
  email?: string;
  college?: string;
  locality?: string;
  accommodation?: "Boys" | "Girls" | "Co-living";
}

export interface OwnerProfilePatch {
  name?: string;
  email?: string;
  contactNumber?: string;
  ownerType?: "Individual Owner" | "Property Management Company";
}

export interface OwnerOnboardingPropertyDraft {
  propertyName: string;
  category: "Boys" | "Girls" | "Co-living";
  address: string;
  locality: string;
  city: string;
  contactNumber: string;
  documentName?: string;
}

export const readStudentProfilePatch = () =>
  readJson<StudentProfilePatch>("student:profile");
export const writeStudentProfilePatch = (patch: StudentProfilePatch) =>
  writeJson("student:profile", { ...(readStudentProfilePatch() ?? {}), ...patch });

export const readOwnerProfilePatch = () =>
  readJson<OwnerProfilePatch>("owner:profile");
export const writeOwnerProfilePatch = (patch: OwnerProfilePatch) =>
  writeJson("owner:profile", { ...(readOwnerProfilePatch() ?? {}), ...patch });

export const readOwnerOnboardingProperty = () =>
  readJson<OwnerOnboardingPropertyDraft>("owner:onboarding-property");
export const writeOwnerOnboardingProperty = (draft: OwnerOnboardingPropertyDraft) =>
  writeJson("owner:onboarding-property", draft);
export const clearOwnerOnboardingProperty = () =>
  removeKey("owner:onboarding-property");
