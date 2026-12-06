/** Sign-in and sign-up: full-screen, no site header or footer (AuthShell has its own logo and way back). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen flex-1 flex-col">{children}</div>;
}
