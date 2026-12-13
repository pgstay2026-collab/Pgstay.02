import { createContext, useContext } from "react";
import type { Enquiry, Stay, StudentProfile } from "../../lib/studentData";

export interface SendEnquiryInput {
  roomInterest?: string;
  preferredMoveInDate: string;
  phoneConsent?: boolean;
  message?: string;
}

export interface StudentContextValue {
  profile: StudentProfile;
  stays: Stay[];
  staysLoading: boolean;
  staysError: string | null;
  refreshStays: () => Promise<void>;
  enquiries: Enquiry[];
  enquiriesLoading: boolean;
  enquiriesError: string | null;
  refreshEnquiries: () => Promise<void>;
  /** Identifiers of the properties the student has bookmarked. */
  savedIds: string[];
  /** Identifiers of the properties currently queued for comparison. */
  compareIds: string[];
  compareLimit: number;
  sendEnquiry: (
    stay: Stay,
    enquiry: SendEnquiryInput
  ) => Promise<{ ok: boolean; error?: string }>;
  updateProfile: (
    patch: Partial<StudentProfile>
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleSaved: (stayId: string) => void;
  toggleCompare: (stayId: string) => boolean;
  clearCompare: () => void;
  logout: () => void;
}

export const StudentContext = createContext<StudentContextValue | null>(null);

export function useStudent(): StudentContextValue {
  const context = useContext(StudentContext);
  if (!context) throw new Error("useStudent must be used inside StudentProvider");
  return context;
}
