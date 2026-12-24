import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BadgeCheck, ShieldCheck } from "lucide-react";
import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { CLUB } from "@/config/club";
import { rateLimitIp } from "@/lib/rate-limit";
import { plural } from "@/lib/text";
import { formatClub } from "@/lib/time";
import { checkCertificate } from "@/modules/learn/certificates";
import { CertificateSeal } from "@/modules/learn/components/certificate-seal";

export const metadata: Metadata = {
  title: "Certificate check",
  description: `Confirms the course and completion date of a ${CLUB.name} certificate.`,
  // One page per certificate: nothing here belongs in search results.
  robots: { index: false, follow: false },
};

/**
 * Public check of one certificate: valid, the course and the date, never a name. No loading boundary sits above
 * this page, so an unknown code answers with a real 404.
 */
export default async function CertificateCheckPage({ params }: PageProps<"/certificates/[code]">) {
  const { code } = await params;
  const limit = await rateLimitIp("learn:certificate", { limit: 40, windowSec: 600 });
  if (!limit.ok) {
    return (
      <Container className="py-16 sm:py-24">
        <EmptyState level={1} size="lg" variant="plain" emoji="hourglass" tone="sun" title="Please wait a moment"
          description={`There have been many checks from your network. Try again in about ${plural(Math.max(1, Math.ceil(limit.retryAfterSec / 60)), "minute")}.`} />
      </Container>
    );
  }
  const certificate = await checkCertificate(code);
  if (!certificate) notFound();
  const { label, courseTitle, completedAt, courseHref } = certificate;

  return (
    <Container size="sm" className="py-14 sm:py-20">
      <section aria-labelledby="certificate-status" className="relative isolate overflow-hidden rounded-3xl bg-card shadow-md ring-1 ring-foreground/8">
        <div className="flex items-center gap-5 border-b border-leaf/25 bg-leaf-soft px-6 py-6 sm:px-10">
          <CertificateSeal className="size-16 sm:size-20" />
          <div className="min-w-0">
            <h1 id="certificate-status" className="flex items-center gap-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              <BadgeCheck aria-hidden className="size-7 shrink-0 text-leaf-ink" />
              Valid certificate
            </h1>
            <p className="mt-1.5 font-mono text-sm tracking-wider text-muted-foreground">{label}</p>
          </div>
        </div>
        <dl className="grid gap-6 px-6 py-8 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-10 sm:px-10">
          <div>
            <dt className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Course completed</dt>
            <dd className="mt-1.5 font-display text-xl leading-snug font-semibold tracking-tight text-balance wrap-break-word sm:text-2xl">{courseTitle}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Date</dt>
            <dd className="mt-1.5 font-display text-xl leading-snug font-semibold tracking-tight sm:text-2xl">
              <time dateTime={completedAt.toISOString()}>{formatClub(completedAt, "MMMM d, yyyy")}</time>
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Issued by</dt>
            <dd className="mt-1.5 text-base">{CLUB.name}, a student club at {CLUB.school} in {CLUB.city}</dd>
          </div>
        </dl>
        <p className="flex items-start gap-2.5 border-t border-border/70 bg-muted/40 px-6 py-5 text-sm leading-relaxed text-muted-foreground sm:px-10">
          <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
          To protect our members, this page never shows who earned a certificate. Compare the course and date with the printed copy.
        </p>
      </section>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        {courseHref && (
          <Button asChild className="rounded-full px-4">
            <Link href={courseHref}>See what the course covers<ArrowRight aria-hidden data-icon="inline-end" /></Link>
          </Button>
        )}
        <Button asChild variant="outline" className="rounded-full px-4"><Link href="/certificates">Check another code</Link></Button>
      </div>
    </Container>
  );
}
