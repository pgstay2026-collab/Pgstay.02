import AuthSplitLayout from "../components/auth/AuthSplitLayout";
import OwnerRegisterForm from "../components/owner/OwnerRegisterForm";

export default function OwnerRegister() {
  return (
    <AuthSplitLayout
      image="/images/owner-visual.jpg"
      imageAlt="Professionally managed modern hostel building with a landscaped entrance and warm interior lighting"
      heading="Your property deserves to be discovered."
      supportingText="Connect with students searching for comfortable accommodation and manage your property through PGStay."
      contentPadding="py-10 lg:py-6"
    >
      <OwnerRegisterForm />
    </AuthSplitLayout>
  );
}
