import "server-only";
import { agentJson, handleAgent, parseFeedbackNumber, readJson, toAgentDetail } from "@/modules/feedback/agent";
import { AGENT_ACTOR, setFeedbackStatus } from "@/modules/feedback/mutations";
import { getFeedbackForAgent } from "@/modules/feedback/queries";
import { revalidateFeedback } from "@/modules/feedback/revalidate";

export const dynamic = "force-dynamic";

const notFound = () => agentJson({ error: "Feedback not found." }, 404);

/** GET /api/agent/feedback/12 — the item with its whole conversation (internal notes included). */
export async function GET(request: Request, context: RouteContext<"/api/agent/feedback/[number]">) {
  return handleAgent(request, async () => {
    const number = parseFeedbackNumber((await context.params).number);
    const item = number ? await getFeedbackForAgent(number) : null;
    return item ? agentJson({ item: toAgentDetail(item) }) : notFound();
  });
}

/** PATCH /api/agent/feedback/12 { "status": "planned", "note"?: "Visible note to the author" } */
export async function PATCH(request: Request, context: RouteContext<"/api/agent/feedback/[number]">) {
  return handleAgent(request, async () => {
    const number = parseFeedbackNumber((await context.params).number);
    if (!number || !(await getFeedbackForAgent(number))) return notFound();
    const body = await readJson(request);
    await setFeedbackStatus(AGENT_ACTOR, { number, status: body.status, note: body.note ?? "" });
    revalidateFeedback(number);
    const item = await getFeedbackForAgent(number);
    return item ? agentJson({ item: toAgentDetail(item) }) : notFound();
  });
}
