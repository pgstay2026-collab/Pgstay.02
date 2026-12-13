import { createContext, useContext } from "react";
import type {
  AccountStatus,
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
  decideOwner: (id: string, decision: ReviewDecision, reason?: string) => void;
  decideProperty: (id: string, decision: ReviewDecision, reason?: string) => void;
  setOwnerAccount: (id: string, status: AccountStatus) => void;
  setStudentAccount: (id: string, status: AccountStatus) => void;
  setPublication: (id: string, status: PublicationStatus) => void;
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
