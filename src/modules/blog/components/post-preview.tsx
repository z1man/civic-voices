import { Markdown } from "@/components/shared/markdown";
import { tagLabel } from "../service";
import { CoverArt } from "./cover-art";
import { Byline, TopicChips } from "./post-card";

/**
 * How a post reads on the public blog, inside the members/admin shells (studio read-only view, review
 * page). The page's own <h1> is elsewhere, so the title here is an h2.
 */
export function PostPreview({
  title,
  excerpt,
  body,
  coverEmoji,
  tone,
  tags,
  authorName,
  publishedAt,
  readingMinutes,
  label = "Preview",
}: {
  title: string;
  /** The teaser readers see (summary or opening lines). */
  excerpt: string;
  body: string;
  coverEmoji: string;
  tone: string;
  tags: string[];
  authorName: string;
  publishedAt: Date | null;
  readingMinutes: number;
  /** Small caption above the card. */
  label?: string;
}) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-3 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">{label}</figcaption>
      <article className="overflow-hidden rounded-2xl bg-card shadow-xs ring-1 ring-foreground/8">
        <CoverArt emoji={coverEmoji} tone={tone} size="banner" />
        <div className="px-5 py-6 sm:px-8 sm:py-8 lg:px-10">
          <TopicChips labels={tags.map(tagLabel)} tone={tone} max={3} className="mb-4" />
          <h2 className="font-display text-3xl leading-tight font-semibold tracking-tight text-balance break-words sm:text-4xl">{title}</h2>
          {excerpt && <p className="mt-3 text-lg text-pretty break-words text-muted-foreground">{excerpt}</p>}
          <Byline
            authorName={authorName}
            publishedAt={publishedAt}
            readingMinutes={readingMinutes}
            dateLabel="Not published yet"
            className="mt-5 text-sm"
          />
          <div className="mt-6 border-t border-border/70 pt-6">
            {body.trim() ? (
              <Markdown source={body} size="lg" />
            ) : (
              <p className="text-sm text-muted-foreground italic">Nothing written yet.</p>
            )}
          </div>
        </div>
      </article>
    </figure>
  );
}
