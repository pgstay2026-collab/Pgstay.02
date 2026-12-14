import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import {
  AuthContext,
  type OwnerRow,
  type ProfileRow,
  type StudentRow,
  type UserRole,
} from "./authContext";

function normalizeRole(role: string | undefined): UserRole | null {
  if (role === "student" || role === "owner" || role === "admin") return role;
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [studentRecord, setStudentRecord] = useState<StudentRow | null>(null);
  const [ownerRecord, setOwnerRecord] = useState<OwnerRow | null>(null);
  const [ownerHasProperties, setOwnerHasProperties] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);
  const loadSeqRef = useRef(0);

  const loadAccountData = useCallback(async (userId: string): Promise<ProfileRow | null> => {
    const seq = ++loadSeqRef.current;

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (seq !== loadSeqRef.current) return null;

    if (profileError || !profileData) {
      setProfile(null);
      setStudentRecord(null);
      setOwnerRecord(null);
      setOwnerHasProperties(null);
      if (profileError) {
        setAuthError("Unable to load your account profile. Please sign in again.");
      }
      return null;
    }

    if (profileData.account_status !== "Active") {
      await supabase.auth.signOut();
      if (seq !== loadSeqRef.current) return null;
      setSession(null);
      setProfile(null);
      setStudentRecord(null);
      setOwnerRecord(null);
      setOwnerHasProperties(null);
      setAuthError(
        profileData.account_status === "Suspended"
          ? "This account has been suspended. Contact PGStay support for assistance."
          : "This account is no longer active."
      );
      return null;
    }

    setProfile(profileData);
    setAuthError(null);

    if (profileData.role === "student") {
      const { data: studentData } = await supabase
        .from("students")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (seq !== loadSeqRef.current) return null;
      setStudentRecord(studentData ?? null);
      setOwnerRecord(null);
      setOwnerHasProperties(null);
    } else if (profileData.role === "owner") {
      const { data: ownerData } = await supabase
        .from("owners")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (seq !== loadSeqRef.current) return null;
      setOwnerRecord(ownerData ?? null);
      setStudentRecord(null);
      if (ownerData?.id) {
        const { count, error: countError } = await supabase
          .from("properties")
          .select("id", { count: "exact", head: true })
          .eq("owner_id", ownerData.id);
        if (seq !== loadSeqRef.current) return null;
        setOwnerHasProperties(countError ? null : (count ?? 0) > 0);
      } else {
        setOwnerHasProperties(false);
      }
    } else {
      setStudentRecord(null);
      setOwnerRecord(null);
      setOwnerHasProperties(null);
    }

    return profileData;
  }, []);

  useEffect(() => {
    let mounted = true;

    const syncSession = async (nextSession: Session | null) => {
      if (!mounted) return;
      setSession(nextSession);

      if (!nextSession?.user) {
        ++loadSeqRef.current;
        activeUserIdRef.current = null;
        setProfile(null);
        setStudentRecord(null);
        setOwnerRecord(null);
        setOwnerHasProperties(null);
        setLoading(false);
        return;
      }

      activeUserIdRef.current = nextSession.user.id;
      await loadAccountData(nextSession.user.id);
      if (mounted) setLoading(false);
    };

    supabase.auth.getSession().then(({ data }) => {
      syncSession(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      syncSession(nextSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadAccountData]);

  const refreshProfile = useCallback(async () => {
    let userId = activeUserIdRef.current;
    if (!userId) {
      const { data } = await supabase.auth.getUser();
      userId = data.user?.id ?? null;
      if (userId) activeUserIdRef.current = userId;
    }
    if (!userId) return null;
    return loadAccountData(userId);
  }, [loadAccountData]);

  const signOut = useCallback(async () => {
    ++loadSeqRef.current;
    await supabase.auth.signOut();
    activeUserIdRef.current = null;
    setSession(null);
    setProfile(null);
    setStudentRecord(null);
    setOwnerRecord(null);
    setOwnerHasProperties(null);
    setAuthError(null);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const role = normalizeRole(profile?.role);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      studentRecord,
      ownerRecord,
      ownerHasProperties,
      role,
      loading,
      authError,
      clearAuthError,
      refreshProfile,
      signOut,
    }),
    [
      session,
      profile,
      studentRecord,
      ownerRecord,
      ownerHasProperties,
      role,
      loading,
      authError,
      clearAuthError,
      refreshProfile,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
