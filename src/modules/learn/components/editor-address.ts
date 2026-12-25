import { slugify } from "@/lib/text";

/** A new title. The address of a new course or lesson follows it until someone types their own. */
export function titleChange(current: { title: string; slug: string }, title: string, isNew: boolean): { title: string; slug: string } {
  const follows = isNew && current.slug === slugify(current.title, "");
  return { title, slug: follows ? slugify(title, "") : current.slug };
}
