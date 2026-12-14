import { createContext, useContext } from "react";
import type {
  AccountStatus,
  ActivityItem,
  AdminEnquiry,
  AdminOwner,
  AdminProperty,
  AdminStudent,
  PublicationStatus,
  VerificationStatus,
} from "../../lib/adminData";

export type ReviewDecision = "Approved" | "Rejected" | "Needs information";

export interface AdminContextValue {
  owners: AdminOwner[];
  properties: AdminProperty[];
  students: AdminStudent[];
  enquiries: AdminEnquiry[];
  recentActivity: ActivityItem[];
  loading: boolean;
  error: string | null;
  actionError: string | null;
  clearActionError: () => void;
  refreshAdminData: () => Promise<void>;
  decideOwner: (id: string, decision: ReviewDecision, reason?: string) => Promise<boolean>;
  decideProperty: (id: string, decision: ReviewDecision, reason?: string) => Promise<boolean>;
  setOwnerAccount: (id: string, status: AccountStatus) => Promise<boolean>;
  setStudentAccount: (id: string, status: AccountStatus) => Promise<boolean>;
  setPublication: (id: string, status: PublicationStatus) => Promise<boolean>;
  getVerificationDocumentUrl: (
    storagePath: string
  ) => Promise<{ ok: boolean; url?: string; error?: string }>;
  logout: () => void;
}

export const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdmin(): AdminContextValue {
  const context = useContext(AdminContext);
  if (!context) throw new Error("useAdmin must be used inside AdminProvider");
  return context;
}

export const VERIFICATION_STATUSES: VerificationStatus[] = [
  "Verified",
  "Pending Review",
  "Rejected",
];

export const PUBLICATION_STATUSES: PublicationStatus[] = ["Published", "Unpublished"];

export const ACCOUNT_STATUSES: AccountStatus[] = ["Active", "Suspended"];
