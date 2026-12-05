import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { HubDashboardView } from "@/modules/hub/components/dashboard";
import { getHubDashboard } from "@/modules/hub/queries";
import { arrivalFlags } from "@/modules/hub/service";

export const metadata: Metadata = { title: "My Hub" };

export default async function HubPage(props: PageProps<"/hub">) {
  const [user, params] = await Promise.all([requireUser(), props.searchParams]);
  const now = new Date();
  const data = await getHubDashboard(user, { now });
  return <HubDashboardView user={user} data={data} now={now} arrival={arrivalFlags(params)} />;
}
