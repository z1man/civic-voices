"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { celebrate } from "@/components/shared/celebrate";
import { tryAction } from "@/lib/actions";
import type { AvatarConfig } from "@/lib/auth/types";
import { rewardText } from "@/lib/reward-text";
import { claimDailyVisitAction } from "../actions";
import { WelcomeDialog } from "./welcome-dialog";

const ARRIVAL_PARAMS = ["welcome", "denied", "passwordChanged"] as const;

export type HubArrivalProps = {
  welcome: boolean;
  denied: boolean;
  passwordChanged: boolean;
  name: string;
  avatar: AvatarConfig;
  consentPending: boolean;
  guest: boolean;
};

/**
 * One-time flags the auth flows put on /hub: `?welcome=1` (after sign-up → onboarding dialog),
 * `?denied=1` (bounced from a page the member can't open → gentle toast) and `?passwordChanged=1`
 * (success toast). The flags are removed from the URL right away so a refresh doesn't repeat them.
 * Always render this component (not conditionally) so the dialog survives server re-renders.
 */
export function HubArrival({ welcome, denied, passwordChanged, name, avatar, consentPending, guest }: HubArrivalProps) {
  const [welcomeOpen, setWelcomeOpen] = useState(welcome);

  useEffect(() => {
    if (!welcome && !denied && !passwordChanged) return;
    const url = new URL(window.location.href);
    for (const key of ARRIVAL_PARAMS) url.searchParams.delete(key);
    // Native history updates are synced into the Next.js router (no server round trip). Pass `null`
    // state so Next attaches its own router state.
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    // Wait a beat: on a fresh page load the toaster subscribes after this effect runs.
    const timer = window.setTimeout(() => {
      if (denied) {
        toast.info("You don't have access to that page", {
          description: "It's only for club leaders or the advisor — here's your hub instead.",
        });
      }
      if (passwordChanged) {
        toast.success("Your password was updated", { description: "Use your new password the next time you sign in." });
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [welcome, denied, passwordChanged]);

  return (
    <WelcomeDialog open={welcomeOpen} onOpenChange={setWelcomeOpen} name={name} avatar={avatar} consentPending={consentPending} guest={guest} />
  );
}

/**
 * Claims the once-a-day hub check-in reward after the dashboard loads (rendered only while it's
 * still available today). The action revalidates the app, so the stats and topbar update.
 */
export function DailyCheckIn({ quiet = false }: { quiet?: boolean }) {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    startTransition(async () => {
      const result = await tryAction(claimDailyVisitAction());
      if (!result.ok) return;
      const { levelUp, newLevel } = result.data;
      const earned = rewardText(result.data);
      if (levelUp) {
        void celebrate("stars");
        toast.success(`You reached level ${newLevel}!`, { description: "Keep learning, speaking up, and helping out." });
      } else if (!quiet && earned) {
        toast.success("Thanks for checking in today!", { description: `${earned} for your first visit of the day.` });
      }
    });
  }, [quiet]);

  return null;
}
