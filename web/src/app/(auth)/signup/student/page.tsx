import { AuthShell, SignupSteps } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/signup-form";

export const metadata = { title: "Student sign-up — QistTech" };

export default function StudentSignupPage() {
  return (
    <AuthShell
      wide
      title="Student sign-up"
      subtitle="Students get our lowest markup. Next, you'll verify your phone and university email and upload your documents."
    >
      <SignupSteps current={1} />
      <SignupForm kind="student" />
    </AuthShell>
  );
}
