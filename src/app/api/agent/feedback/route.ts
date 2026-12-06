import "server-only";
import { agentJson, handleAgent, toAgentSummary } from "@/modules/feedback/agent";
import { listFeedbackForAgent, parseInboxView, parseKind } from "@/modules/feedback/queries";

export const dynamic = "force-dynamic";

/** GET /api/agent/feedback?status=open|new|needs-reply|done|closed|all&kind=bug&since=ISO&limit=25 */
export async function GET(request: Request) {
  return handleAgent(request, async () => {
    const params = new URL(request.url).searchParams;
    const sinceParam = params.get("since");
    const since = sinceParam ? new Date(sinceParam) : null;
    if (since && Number.isNaN(since.getTime())) return agentJson({ error: "`since` must be an ISO date." }, 400);
    const limit = Number(params.get("limit") ?? 25);
    const items = await listFeedbackForAgent({
      view: parseInboxView(params.get("status") ?? "open"),
      kind: parseKind(params.get("kind")),
      since,
      limit: Number.isFinite(limit) ? limit : 25,
    });
    return agentJson({ items: items.map(toAgentSummary) });
  });
}
