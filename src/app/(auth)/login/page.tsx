import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/auth/validation";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to the members-only Civic Voices hub.",
  robots: { index: false, follow: false },
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(first(params.next)) ?? undefined;
  const user = await getCurrentUser();
  if (user) redirect(user.mustChangePassword ? "/change-password" : (next ?? "/hub"));

  const created = first(params.created) === "1";

  return (
    <AuthCard
      emoji="waving-hand"
      eyebrow="Members"
      title="Welcome back"
      description="Sign in with the username and password you chose when you joined."
      footer={
        <>
          <p>
            New here? Joining is by invite —{" "}
            <Link href="/signup" className="font-medium text-primary underline underline-offset-4">
              create your account with a code
            </Link>
            .
          </p>
          <p>
            Need help? The{" "}
            <Link href="/guide" className="font-medium text-primary underline underline-offset-4">
              user guide
            </Link>{" "}
            shows every step.
          </p>
        </>
      }
    >
      {created ? (
        <div role="status" className="mb-6 flex items-start gap-2.5 rounded-lg border border-leaf/30 bg-leaf-soft px-3.5 py-3 text-sm text-leaf-ink">
          <CircleCheck aria-hidden className="mt-px size-4 shrink-0" />
          <p className="font-medium">Your account is ready — sign in to get started.</p>
        </div>
      ) : null}
      <LoginForm next={next} />
    </AuthCard>
  );
}
