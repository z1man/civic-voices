import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { SignupForm } from "@/components/auth/signup-form";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { getCurrentUser } from "@/lib/auth/session";
import { normalizeInviteCode } from "@/lib/codes";
import { getSetting } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Join with an invite",
  description: "Create your Civic Voices member account with an invite code.",
  robots: { index: false, follow: false },
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const [params, user, registrationOpen] = await Promise.all([searchParams, getCurrentUser(), getSetting("registrationOpen")]);
  if (user) redirect("/hub");

  if (!registrationOpen) {
    return (
      <AuthCard
        emoji="hourglass"
        eyebrow="Join"
        title="Sign-ups are paused"
        description={`New accounts are closed for the moment — usually between terms. Please check back soon, or ask ${CLUB.advisor.name} when sign-ups reopen.`}
      >
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/login">Sign in instead</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Back to the club site</Link>
          </Button>
        </div>
      </AuthCard>
    );
  }

  const code = first(params.code);
  const initialCode = code ? normalizeInviteCode(code).slice(0, 40) : undefined;

  return (
    <AuthCard
      emoji="ticket"
      eyebrow="Join with an invite"
      title="Create your account"
      description="Welcome to Civic Voices! This takes about a minute. We never ask for your email or a photo."
      footer={
        <p>
          Already a member?{" "}
          <Link href="/login" className="font-medium text-primary underline underline-offset-4">
            Sign in
          </Link>
          .
        </p>
      }
    >
      <SignupForm initialCode={initialCode} />
    </AuthCard>
  );
}
