import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  ADMIN_ENQUIRIES,
  ADMIN_OWNERS,
  ADMIN_PROPERTIES,
  ADMIN_STUDENTS,
  type AccountStatus,
  type AdminEnquiry,
  type AdminOwner,
  type AdminProperty,
  type AdminStudent,
  type PublicationStatus,
  type VerificationStatus,
} from "../../lib/adminData";
import { AdminContext } from "./adminContext";
import type { ReviewDecision } from "./adminContext";
import { useAuth } from "../auth/authContext";

export function AdminProvider({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const [owners, setOwners] = useState<AdminOwner[]>(ADMIN_OWNERS);
  const [properties, setProperties] = useState<AdminProperty[]>(ADMIN_PROPERTIES);
  const [students, setStudents] = useState<AdminStudent[]>(ADMIN_STUDENTS);
  const [enquiries] = useState<AdminEnquiry[]>(ADMIN_ENQUIRIES);
  const navigate = useNavigate();

  const decideOwner = useCallback(
    (id: string, decision: ReviewDecision, reason?: string) => {
      const verification: VerificationStatus =
        decision === "Approved"
          ? "Verified"
          : decision === "Rejected"
            ? "Rejected"
            : "Pending Review";

      setOwners((current) =>
        current.map((owner) =>
          owner.id === id
            ? {
                ...owner,
                verification,
                history: [
                  {
                    id: `h-${Date.now()}`,
                    date: new Date().toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }),
                    event:
                      decision === "Approved"
                        ? "Owner verified"
                        : decision === "Rejected"
                          ? "Verification rejected"
                          : "More information requested",
                    note: reason || "Decision recorded by the verification desk.",
                  },
                  ...owner.history,
                ],
              }
            : owner
        )
      );
    },
    []
  );

  const decideProperty = useCallback(
    (id: string, decision: ReviewDecision, reason?: string) => {
      const verification: VerificationStatus =
        decision === "Approved"
          ? "Verified"
          : decision === "Rejected"
            ? "Rejected"
            : "Pending Review";

      setProperties((current) =>
        current.map((property) =>
          property.id === id
            ? {
                ...property,
                verification,
                publication: decision === "Approved" ? "Published" : property.publication,
                history: [
                  {
                    id: `ph-${Date.now()}`,
                    date: new Date().toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }),
                    event:
                      decision === "Approved"
                        ? "Property published"
                        : decision === "Rejected"
                          ? "Verification rejected"
                          : "More information requested",
                    note: reason || "Decision recorded by the verification desk.",
                  },
                  ...property.history,
                ],
              }
            : property
        )
      );
    },
    []
  );

  const setOwnerAccount = useCallback((id: string, status: AccountStatus) => {
    setOwners((current) =>
      current.map((owner) => (owner.id === id ? { ...owner, account: status } : owner))
    );
  }, []);

  const setStudentAccount = useCallback((id: string, status: AccountStatus) => {
    setStudents((current) =>
      current.map((student) => (student.id === id ? { ...student, account: status } : student))
    );
  }, []);

  const setPublication = useCallback((id: string, status: PublicationStatus) => {
    setProperties((current) =>
      current.map((property) => (property.id === id ? { ...property, publication: status } : property))
    );
  }, []);

  const logout = useCallback(async () => {
    await signOut();
    navigate("/");
  }, [navigate, signOut]);

  const value = useMemo(
    () => ({
      owners,
      properties,
      students,
      enquiries,
      decideOwner,
      decideProperty,
      setOwnerAccount,
      setStudentAccount,
      setPublication,
      logout,
    }),
    [
      owners,
      properties,
      students,
      enquiries,
      decideOwner,
      decideProperty,
      setOwnerAccount,
      setStudentAccount,
      setPublication,
      logout,
    ]
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}
