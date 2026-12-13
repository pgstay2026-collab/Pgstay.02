import WorkspaceShell from "../workspace/WorkspaceShell";
import { useStudent } from "./studentContext";

export default function StudentShell() {
  const { profile, enquiries, savedIds, compareIds, logout } = useStudent();

  const links = [
    { label: "Explore", to: "/student/explore" },
    { label: "My Stay", to: "/student/my-stay" },
    { label: "Saved", to: "/student/saved", badge: savedIds.length },
    { label: "Compare", to: "/student/compare", badge: compareIds.length },
    { label: "My Enquiries", to: "/student/enquiries", badge: enquiries.length },
  ];

  return (
    <WorkspaceShell
      logoHref="/student/explore"
      navLabel="Student"
      links={links}
      user={{ name: profile.name, email: profile.email }}
      menuItems={[
        { label: "Explore stays", to: "/student/explore" },
        { label: "My stay", to: "/student/my-stay" },
        { label: "Saved properties", to: "/student/saved", badge: savedIds.length },
        { label: "Compare properties", to: "/student/compare", badge: compareIds.length },
        { label: "My enquiries", to: "/student/enquiries", badge: enquiries.length },
        { label: "My profile", to: "/student/profile" },
      ]}
      onLogout={logout}
    />
  );
}
