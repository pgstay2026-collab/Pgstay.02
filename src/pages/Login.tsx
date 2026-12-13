import AuthSplitLayout from "../components/auth/AuthSplitLayout";
import AuthPanel from "../components/login/AuthPanel";

export default function Login() {
  return (
    <AuthSplitLayout
      image="/images/login-visual.jpg"
      imageAlt="Sunlit student accommodation room with oak joinery, sage chair and morning light"
      heading="Your next chapter starts with the right place."
      supportingText="Discover comfortable stays, connect with property owners and find a place that feels like home."
    >
      <AuthPanel />
    </AuthSplitLayout>
  );
}
