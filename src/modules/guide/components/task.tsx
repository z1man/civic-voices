import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CircleCheck, Lightbulb, Square } from "lucide-react";
import { Markdown } from "@/components/shared/markdown";
import { cn } from "@/lib/utils";
import type { GuidePicture, GuideTask } from "../types";

/** The circles look like the numbers in the screenshots (see scripts/guide-shots.mjs). */
function Steps({ steps }: { steps: readonly string[] }) {
  return (
    <ol role="list" className="space-y-3.5">
      {steps.map((step, index) => (
        <li key={step} className="flex gap-3.5 break-inside-avoid">
          <span aria-hidden className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-coral-ink text-sm font-bold text-background tabular-nums">
            {index + 1}
          </span>
          <Markdown source={step} className="min-w-0 pt-0.5 [&>*]:my-0 [&>*+*]:mt-2" />
        </li>
      ))}
    </ol>
  );
}

function Checklist({ items }: { items: readonly string[] }) {
  return (
    <ul role="list" className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex gap-3 break-inside-avoid">
          <Square aria-hidden className="mt-1 size-5 shrink-0 text-coral-ink" />
          <Markdown source={item} className="min-w-0 [&>*]:my-0" />
        </li>
      ))}
    </ul>
  );
}

function Picture({ picture: { image, alt, phone }, still }: { picture: GuidePicture; still: boolean }) {
  // Dark mode dims the light screenshots a little. Paper needs all of them at once, so there they don't wait for scrolling.
  const shot = <Image src={image} alt={alt} unoptimized loading={still ? "eager" : "lazy"} className={cn("h-auto w-full rounded-xl", !still && "dark:brightness-90")} />;
  return (
    <figure className={cn("break-inside-avoid rounded-2xl bg-muted/60 p-2 ring-1 ring-foreground/10", phone && "mx-auto w-full max-w-64")}>
      {still ? shot : (
        <a href={image.src} target="_blank" rel="noopener" className="block cursor-zoom-in rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          {shot}
          <span className="sr-only"> (opens the picture in a new tab)</span>
        </a>
      )}
    </figure>
  );
}

function Notes({ notes }: { notes: readonly string[] }) {
  return (
    <div className="break-inside-avoid border-l-2 border-sun pl-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Lightbulb aria-hidden className="size-4 text-sun-ink" />
        Good to know
      </p>
      <ul className="mt-1.5 list-disc space-y-1 pl-5 marker:text-muted-foreground">
        {notes.map((note) => (
          <li key={note}>
            <Markdown source={note} size="sm" className="[&>*]:my-0" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One task: what it's for, the steps, a picture whose numbers match them, and what happens next. */
export function Task({ task, heading: Heading = "h2", still = false }: { task: GuideTask; heading?: "h2" | "h3"; still?: boolean }) {
  const { steps, checklist, picture, result, notes, links } = task;
  const picked = picture && <Picture picture={picture} still={still} />;
  return (
    <section id={still ? undefined : task.id} aria-labelledby={still ? undefined : `${task.id}-title`} className="scroll-mt-24">
      <Heading id={still ? undefined : `${task.id}-title`} className="group/title font-display text-2xl leading-tight font-semibold tracking-tight break-after-avoid">
        {task.title}
        {!still && (
          <a href={`#${task.id}`} className="ml-2 font-sans text-xl font-normal text-muted-foreground no-underline opacity-0 transition-opacity group-hover/title:opacity-100 focus-visible:opacity-100">
            <span aria-hidden>#</span>
            <span className="sr-only">Link to “{task.title}”</span>
          </a>
        )}
      </Heading>
      <div className={cn("mt-3", picture?.phone && "grid items-start gap-8 md:grid-cols-[minmax(0,1fr)_16rem]")}>
        <div className="min-w-0 space-y-6">
          {task.intro && <Markdown source={task.intro} className="[&>*]:my-0 [&>*+*]:mt-3" />}
          {steps && <Steps steps={steps} />}
          {checklist && <Checklist items={checklist} />}
          {!picture?.phone && picked}
          {result && (
            <div className="flex gap-3 break-inside-avoid rounded-xl bg-leaf-soft px-4 py-3">
              <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-leaf-ink" />
              <Markdown source={result} size="sm" className="min-w-0 [&>*]:my-0 [&>*+*]:mt-2" />
            </div>
          )}
          {notes && notes.length > 0 && <Notes notes={notes} />}
          {links && links.length > 0 && !still && (
            <p className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
              {links.map((link) => (
                <Link key={link.href} href={link.href} className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline">
                  {link.label}
                  <ArrowRight aria-hidden className="size-3.5" />
                </Link>
              ))}
            </p>
          )}
        </div>
        {picture?.phone && picked}
      </div>
    </section>
  );
}
