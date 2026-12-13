import { Navigate, Outlet, useLocation } from "react-router-dom";
import { homeRouteForRole, useAuth, type UserRole } from "./authContext";

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children?: React.ReactNode;
}

export default function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { session, profile, studentRecord, ownerHasProperties, role, loading } = useAuth();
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

  if (
    role === "student" &&
    studentRecord &&
    !studentRecord.onboarding_completed &&
    location.pathname !== "/onboarding"
  ) {
    return <Navigate to="/onboarding" replace />;
  }

  if (role === "owner" && ownerHasProperties === false && location.pathname !== "/owner/onboarding") {
    return <Navigate to="/owner/onboarding" replace />;
  }

  if (role === "owner" && ownerHasProperties === true && location.pathname === "/owner/onboarding") {
    return <Navigate to="/owner/home" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
