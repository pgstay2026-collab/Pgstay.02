import { createContext, useContext } from "react";
import type { Session, User } from "@supabase/supabase-js";
import type { Database } from "../../lib/database.types";

export type UserRole = "student" | "owner" | "admin";

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type StudentRow = Database["public"]["Tables"]["students"]["Row"];
export type OwnerRow = Database["public"]["Tables"]["owners"]["Row"];

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: ProfileRow | null;
  studentRecord: StudentRow | null;
  ownerRecord: OwnerRow | null;
  ownerHasProperties: boolean | null;
  role: UserRole | null;
  loading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  refreshProfile: () => Promise<ProfileRow | null>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return ctx;
}

export function homeRouteForRole(role: UserRole | null): string {
  switch (role) {
    case "owner":
      return "/owner/home";
    case "admin":
      return "/admin";
    case "student":
    default:
      return "/student/explore";
  }
}
