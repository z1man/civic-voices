import type { Metadata } from "next";
import { LockKeyhole } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Bracketed } from "@/components/shared/speech-bracket";
import { requireUser } from "@/lib/auth/session";
import { NewDraftForm } from "@/modules/writing/components/new-draft-form";
import { GenreChip } from "@/modules/writing/components/chips";
import { TipList } from "@/modules/writing/components/workspace-panels";
import { getPrompt } from "@/modules/writing/queries";
import { parsePromptId } from "@/modules/writing/service";

export const metadata: Metadata = { title: "New draft · Writing Lab" };

export default async function NewDraftPage({ searchParams }: PageProps<"/writing/new">) {
  await requireUser();
  const promptId = parsePromptId((await searchParams).prompt);
  const prompt = promptId ? await getPrompt(promptId) : null;

  return (
    <>
      <PageHeader
        size="compact"
        title={prompt ? prompt.title : "Start a new piece"}
        description={prompt ? undefined : "Pick a kind of writing. You can change everything later."}
        emoji="writing-hand"
        tone="berry"
        breadcrumb={[{ label: "Writing Lab", href: "/writing" }, ...(prompt ? [{ label: "Prompts", href: "/writing/prompts" }] : []), { label: "New draft" }]}
      />
      {promptId && !prompt && (
        <p role="status" className="mb-6 rounded-xl bg-sun-soft p-4 text-sm text-sun-ink ring-1 ring-sun/40 ring-inset">
          That prompt isn&apos;t available any more. You can start with your own idea instead.
        </p>
      )}
      <div className={prompt ? "grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start" : "max-w-3xl"}>
        <div className="grid gap-8">
          {prompt && (
            <section aria-label="The prompt" className="rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/8 sm:p-7">
              <div className="mb-3 flex items-center gap-3 text-sm text-muted-foreground">
                <GenreChip genre={prompt.genre} />
                about {prompt.wordTarget} words
              </div>
              <Bracketed tone="berry" className="block w-full">
                <span className="block font-display text-lg leading-relaxed sm:text-xl">{prompt.prompt}</span>
              </Bracketed>
            </section>
          )}
          {/* A stable id from the start: pressing the button twice never makes two drafts. */}
          <NewDraftForm key={prompt?.id ?? "blank"} id={crypto.randomUUID()} prompt={prompt} />
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <LockKeyhole aria-hidden className="mt-0.5 size-4 shrink-0" />
            Your draft is private. Nobody else can open it, not even club leaders, until you ask for feedback on a version.
          </p>
        </div>
        {prompt && (
          <aside aria-label="Tips for this prompt" className="rounded-xl bg-berry-soft/50 p-5 ring-1 ring-berry/20 ring-inset">
            <TipList title="Tips for this prompt" tips={prompt.tips} heading="h2" />
          </aside>
        )}
      </div>
    </>
  );
}
