import "server-only";
import { getCurrentUser } from "@/lib/auth/session";
import { getShell } from "@/modules/hub/shell";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie" };

/** Is the frame around the members' pages still right? See `KeepFresh`. */
export async function GET() {
  const viewer = await getCurrentUser();
  if (!viewer) return Response.json({ error: "Signed out." }, { status: 401, headers });
  const { pulse } = await getShell(viewer);
  return Response.json(pulse, { headers });
}
