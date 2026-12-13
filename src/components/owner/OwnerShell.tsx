import WorkspaceShell from "../workspace/WorkspaceShell";
import { useOwner } from "./ownerContext";
import { useResidents } from "../residents/residentContext";

export default function OwnerShell() {
  const { profile, enquiries, logout } = useOwner();
  const { registrations } = useResidents();

  const newEnquiries = enquiries.filter((enquiry) => enquiry.status === "New").length;
  const pendingResidents = registrations.filter(
    (registration) => registration.status === "Pending"
  ).length;

  const links = [
    { label: "Overview", to: "/owner/home" },
    { label: "My Properties", to: "/owner/properties" },
    { label: "Residents", to: "/owner/residents", badge: pendingResidents },
    { label: "Enquiries", to: "/owner/enquiries", badge: newEnquiries },
  ];

  return (
    <WorkspaceShell
      logoHref="/owner/home"
      navLabel="Owner"
      links={links}
      user={{ name: profile.name, email: profile.email }}
      menuItems={[
        { label: "Overview", to: "/owner/home" },
        { label: "My properties", to: "/owner/properties" },
        { label: "Residents", to: "/owner/residents", badge: pendingResidents },
        { label: "Enquiries", to: "/owner/enquiries", badge: newEnquiries },
        { label: "Scan student ID", to: "/owner/scan" },
        { label: "My profile", to: "/owner/profile" },
      ]}
      onLogout={logout}
    />
  );
}
