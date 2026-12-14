import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import Landing from "./pages/Landing";
import { StudentProvider } from "./components/student/StudentProvider";
import { ResidentProvider } from "./components/residents/ResidentProvider";
import StudentShell from "./components/student/StudentShell";
import { AdminProvider } from "./components/admin/AdminProvider";
import AdminShell from "./components/admin/AdminShell";
import { OwnerProvider } from "./components/owner/OwnerProvider";
import OwnerShell from "./components/owner/OwnerShell";
import { useTheme } from "./lib/useTheme";
import { AuthProvider } from "./components/auth/AuthProvider";
import ProtectedRoute from "./components/auth/ProtectedRoute";

const AdminEnquiries = lazy(() => import("./pages/AdminEnquiries"));
const AdminOverview = lazy(() => import("./pages/AdminOverview"));
const AdminOwnerReview = lazy(() => import("./pages/AdminOwnerReview"));
const AdminOwners = lazy(() => import("./pages/AdminOwners"));
const AdminOwnerVerification = lazy(() => import("./pages/AdminOwnerVerification"));
const AdminProperties = lazy(() => import("./pages/AdminProperties"));
const AdminPropertyReview = lazy(() => import("./pages/AdminPropertyReview"));
const AdminPropertyVerification = lazy(() => import("./pages/AdminPropertyVerification"));
const AdminSettings = lazy(() => import("./pages/AdminSettings"));
const AdminStudents = lazy(() => import("./pages/AdminStudents"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const ComingSoon = lazy(() => import("./pages/ComingSoon"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const Login = lazy(() => import("./pages/Login"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const OwnerEnquiries = lazy(() => import("./pages/OwnerEnquiries"));
const OwnerHome = lazy(() => import("./pages/OwnerHome"));
const OwnerOnboarding = lazy(() => import("./pages/OwnerOnboarding"));
const OwnerProfile = lazy(() => import("./pages/OwnerProfile"));
const OwnerProperties = lazy(() => import("./pages/OwnerProperties"));
const OwnerPropertyManage = lazy(() => import("./pages/OwnerPropertyManage"));
const OwnerPropertyNew = lazy(() => import("./pages/OwnerPropertyNew"));
const OwnerRegister = lazy(() => import("./pages/OwnerRegister"));
const OwnerResidentDetail = lazy(() => import("./pages/OwnerResidentDetail"));
const OwnerResidents = lazy(() => import("./pages/OwnerResidents"));
const OwnerScan = lazy(() => import("./pages/OwnerScan"));
const Register = lazy(() => import("./pages/Register"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const StudentEnquiries = lazy(() => import("./pages/StudentEnquiries"));
const StudentCompare = lazy(() => import("./pages/StudentCompare"));
const StudentExplore = lazy(() => import("./pages/StudentExplore"));
const StudentMyStay = lazy(() => import("./pages/StudentMyStay"));
const StudentProfile = lazy(() => import("./pages/StudentProfile"));
const StudentSaved = lazy(() => import("./pages/StudentSaved"));
const StudentStayDetail = lazy(() => import("./pages/StudentStayDetail"));

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <BrowserRouter>
      <AuthProvider>
        <ResidentProvider>
          <Suspense
            fallback={
              <div className="grid min-h-screen place-items-center bg-[var(--surface)] text-sm font-medium text-[var(--muted)]">
                Loading PGStay…
              </div>
            }
          >
            <Routes>
        <Route path="/" element={<Landing isDark={isDark} onToggleTheme={toggleTheme} />} />
        <Route path="/login" element={<Login />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route
          path="/onboarding"
          element={
            <ProtectedRoute allowedRoles={["student"]}>
              <Onboarding />
            </ProtectedRoute>
          }
        />
        <Route path="/owner/register" element={<OwnerRegister />} />
        <Route
          path="/owner/onboarding"
          element={
            <ProtectedRoute allowedRoles={["owner"]}>
              <OwnerOnboarding />
            </ProtectedRoute>
          }
        />

        {/* Platform administration */}
        <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
          <Route
            element={
              <AdminProvider>
                <AdminShell />
              </AdminProvider>
            }
          >
            <Route path="/admin" element={<AdminOverview />} />
            <Route path="/admin/owner-verification" element={<AdminOwnerVerification />} />
            <Route path="/admin/owner-verification/:id" element={<AdminOwnerReview />} />
            <Route path="/admin/property-verification" element={<AdminPropertyVerification />} />
            <Route path="/admin/property-verification/:id" element={<AdminPropertyReview />} />
            <Route path="/admin/properties" element={<AdminProperties />} />
            <Route path="/admin/students" element={<AdminStudents />} />
            <Route path="/admin/owners" element={<AdminOwners />} />
            <Route path="/admin/enquiries" element={<AdminEnquiries />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
          </Route>
        </Route>

        {/* Logged-in property owner workspace */}
        <Route element={<ProtectedRoute allowedRoles={["owner"]} />}>
          <Route
            element={
              <OwnerProvider>
                <OwnerShell />
              </OwnerProvider>
            }
          >
            <Route path="/owner/home" element={<OwnerHome />} />
            <Route path="/owner/properties" element={<OwnerProperties />} />
            <Route path="/owner/property/new" element={<OwnerPropertyNew />} />
            <Route path="/owner/property/:id" element={<OwnerPropertyManage />} />
            <Route path="/owner/scan" element={<OwnerScan />} />
            <Route path="/owner/residents" element={<OwnerResidents />} />
            <Route path="/owner/residents/:id" element={<OwnerResidentDetail />} />
            <Route path="/owner/enquiries" element={<OwnerEnquiries />} />
            <Route path="/owner/profile" element={<OwnerProfile />} />
          </Route>
        </Route>

        {/* Logged-in student experience */}
        <Route element={<ProtectedRoute allowedRoles={["student"]} />}>
          <Route
            element={
              <StudentProvider>
                <StudentShell />
              </StudentProvider>
            }
          >
            <Route path="/student/explore" element={<StudentExplore />} />
            <Route path="/student/my-stay" element={<StudentMyStay />} />
            <Route path="/student/stay/:id" element={<StudentStayDetail />} />
            <Route path="/student/saved" element={<StudentSaved />} />
            <Route path="/student/compare" element={<StudentCompare />} />
            <Route path="/student/enquiries" element={<StudentEnquiries />} />
            <Route path="/student/profile" element={<StudentProfile />} />
          </Route>
        </Route>
        <Route
          path="/privacy"
          element={
            <ComingSoon
              title="Privacy Policy"
              description="Our privacy policy is being finalised and will be published here ahead of launch."
            />
          }
        />
        <Route
          path="/terms"
          element={
            <ComingSoon
              title="Terms of Service"
              description="Our terms of service are being finalised and will be published here ahead of launch."
            />
          }
        />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ResidentProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
