import { Navigate, Outlet, useLocation } from "react-router-dom";
import { homeRouteForRole, useAuth, type UserRole } from "./authContext";

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children?: React.ReactNode;
}

export default function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const {
    session,
    profile,
    studentRecord,
    ownerHasProperties,
    role,
    loading,
    refreshProfile,
    signOut,
  } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--surface)] text-sm font-medium text-[var(--muted)]">
        Checking session…
      </div>
    );
  }

  if (!session || !profile || !role) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!allowedRoles.includes(role)) {
    return <Navigate to={homeRouteForRole(role)} replace />;
  }

  if (role === "student" && !studentRecord) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--surface)] px-6 text-center">
        <div className="max-w-md space-y-4">
          <h1 className="text-lg font-bold text-[var(--ink)]">Student profile unavailable</h1>
          <p className="text-sm text-[var(--muted)]">
            We couldn&apos;t load your student record. Retry loading your account or sign in again.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="rounded-full bg-[var(--btn-bg)] px-5 py-2.5 text-sm font-semibold text-[var(--btn-fg)]"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-full border border-[var(--line)] px-5 py-2.5 text-sm font-semibold text-[var(--ink)]"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (
    role === "student" &&
    studentRecord &&
    !studentRecord.onboarding_completed &&
    location.pathname !== "/onboarding"
  ) {
    return <Navigate to="/onboarding" replace />;
  }

  if (
    role === "student" &&
    studentRecord?.onboarding_completed &&
    location.pathname === "/onboarding"
  ) {
    return <Navigate to="/student/explore" replace />;
  }

  if (role === "owner" && ownerHasProperties === false && location.pathname !== "/owner/onboarding") {
    return <Navigate to="/owner/onboarding" replace />;
  }

  if (role === "owner" && ownerHasProperties === true && location.pathname === "/owner/onboarding") {
    return <Navigate to="/owner/home" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
