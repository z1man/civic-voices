import "server-only";
import { agentJson, handleAgent, readJson, toAgentUpdate } from "@/modules/feedback/agent";
import { AGENT_ACTOR, saveUpdate } from "@/modules/feedback/mutations";
import { listUpdatesForAgent } from "@/modules/feedback/queries";
import { revalidateFeedback } from "@/modules/feedback/revalidate";

export const dynamic = "force-dynamic";

/** GET /api/agent/updates — drafts and published "You said, we did" posts. */
export async function GET(request: Request) {
  return handleAgent(request, async () => agentJson({ updates: (await listUpdatesForAgent()).map(toAgentUpdate) }));
}

/**
 * POST /api/agent/updates { "title", "body" (Markdown), "kind": "new"|"improved"|"fixed", "items"?: [12, 15] }
 * Always creates a draft; an admin reviews and publishes it.
 */
export async function POST(request: Request) {
  return handleAgent(request, async () => {
    const body = await readJson(request);
    const saved = await saveUpdate(AGENT_ACTOR, { title: body.title, body: body.body, kind: body.kind, items: body.items ?? [] });
    revalidateFeedback();
    const update = (await listUpdatesForAgent()).find((row) => row.id === saved.id);
    return agentJson({ update: update ? toAgentUpdate(update) : { id: saved.id, status: saved.status } }, 201);
  });
}
