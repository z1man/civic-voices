import "server-only";
import { agentJson, handleAgent, parseFeedbackNumber, readJson, toAgentDetail } from "@/modules/feedback/agent";
import { addTeamReply, AGENT_ACTOR } from "@/modules/feedback/mutations";
import { getFeedbackForAgent } from "@/modules/feedback/queries";
import { revalidateFeedback } from "@/modules/feedback/revalidate";

export const dynamic = "force-dynamic";

/**
 * POST /api/agent/feedback/12/replies { "body": "…", "internal"?: false, "status"?: "in_progress" }
 * Visible replies are labeled as written by the AI dev assistant and notify the author.
 */
export async function POST(request: Request, context: RouteContext<"/api/agent/feedback/[number]/replies">) {
  return handleAgent(request, async () => {
    const number = parseFeedbackNumber((await context.params).number);
    if (!number || !(await getFeedbackForAgent(number))) return agentJson({ error: "Feedback not found." }, 404);
    const body = await readJson(request);
    const reply = await addTeamReply(AGENT_ACTOR, { number, body: body.body, internal: body.internal ?? false, status: body.status });
    revalidateFeedback(number);
    const item = await getFeedbackForAgent(number);
    return agentJson({ reply: { id: reply.id, status: reply.status }, item: item ? toAgentDetail(item) : null }, 201);
  });
}
