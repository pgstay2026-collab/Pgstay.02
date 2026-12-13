import AuthSplitLayout from "../components/auth/AuthSplitLayout";
import RegisterForm from "../components/register/RegisterForm";

export default function Register() {
  return (
    <AuthSplitLayout
      image="/images/register-visual.jpg"
      imageAlt="Welcoming student accommodation lounge with oak joinery, sage walls and afternoon light"
      heading="A better stay starts here."
      supportingText="Create your account and discover accommodation that fits your lifestyle."
      contentPadding="py-10 lg:py-6"
    >
      <RegisterForm />
    </AuthSplitLayout>
  );
}
