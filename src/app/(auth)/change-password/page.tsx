import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/lib/auth/actions";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Change password",
  robots: { index: false, follow: false },
};

export default async function ChangePasswordPage() {
  const user = await requireUser({ allowPasswordChange: true });
  const forced = user.mustChangePassword;

  return (
    <AuthCard
      emoji="key"
      eyebrow={forced ? "One more step" : "Account"}
      title={forced ? "Choose a new password" : "Change your password"}
      description={
        forced
          ? `Hi ${user.displayName}! Your advisor reset your password. Enter the temporary password, then pick a new one only you know.`
          : "Pick a new password. You'll stay signed in here and be signed out on other devices."
      }
      footer={
        forced ? (
          <form action={signOutAction} className="flex w-full items-center justify-between gap-3">
            <span>Not you?</span>
            <Button type="submit" variant="ghost" size="sm">
              Sign out
            </Button>
          </form>
        ) : (
          <Link href="/hub" className="font-medium text-primary underline underline-offset-4">
            Back to my hub
          </Link>
        )
      }
    >
      {forced ? (
        <div className="mb-6 flex items-start gap-2.5 rounded-lg bg-sun-soft px-3.5 py-3 text-sm text-sun-ink">
          <KeyRound aria-hidden className="mt-px size-4 shrink-0" />
          <p>Your temporary password stops working once you choose a new one. Keep your new password to yourself — even from friends in the club.</p>
        </div>
      ) : null}
      <ChangePasswordForm forced={forced} />
    </AuthCard>
  );
}
