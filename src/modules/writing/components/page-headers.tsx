import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { APP_NAV } from "@/modules/registry";
import { WritingTabs } from "./lists";

// The pages and their loading states show the same header, so nothing moves when the content arrives.

const nav = APP_NAV.find((item) => item.href === "/writing")!;

export function NewDraftButton() {
  return (
    <Button asChild size="lg">
      <Link href="/writing/new">
        <Plus aria-hidden data-icon="inline-start" />
        New draft
      </Link>
    </Button>
  );
}

export function DeskHeader() {
  return (
    <>
      <PageHeader title={nav.label} description={nav.description} emoji={nav.emoji} tone={nav.tone} actions={<NewDraftButton />} />
      <WritingTabs />
    </>
  );
}

export function PromptsHeader() {
  return (
    <>
      <PageHeader title="Writing prompts" description="Something to write about when the page is blank. Pick one that makes you want to argue, explain, or imagine." emoji="light-bulb" tone={nav.tone} />
      <WritingTabs />
    </>
  );
}

export function ReviewListHeader() {
  return (
    <>
      <PageHeader title="Give feedback" description="Members shared these drafts because they want to hear from a reader. Ten minutes of your attention can change a piece." emoji="speech-balloon" tone={nav.tone} />
      <WritingTabs />
    </>
  );
}
