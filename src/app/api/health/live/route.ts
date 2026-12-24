export const dynamic = "force-dynamic";

/**
 * Liveness probe: is the server process answering? It deliberately skips the database, so a short database
 * outage takes the app out of rotation (readiness, `/api/health`) instead of restarting it.
 */
export function GET(): Response {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
