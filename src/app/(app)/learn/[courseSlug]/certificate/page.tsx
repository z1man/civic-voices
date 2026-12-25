import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Award, Printer, ShieldCheck, UserRound } from "lucide-react";
import { CopyButton } from "@/components/shared/copy-button";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PrintButton } from "@/components/shared/print-button";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { typedOrigin } from "@/lib/site-address";
import { plural } from "@/lib/text";
import { qrMatrix } from "@/modules/admin/qr";
import { certificateCheckPath } from "@/modules/learn/certificate-code";
import { getCertificate } from "@/modules/learn/certificates";
import { CertificateSheet } from "@/modules/learn/components/certificate-sheet";
import { CERTIFICATE_PRINT_CSS } from "@/modules/learn/print";
import { siteOrigin } from "@/modules/meetings/origin";

export const metadata: Metadata = { title: "Your certificate" };

const TIP = "flex items-start gap-3 text-sm leading-relaxed text-muted-foreground";
const TIP_ICON = "mt-0.5 size-4 shrink-0 text-primary";

export default async function CertificatePage({ params }: PageProps<"/learn/[courseSlug]/certificate">) {
  const viewer = await requireUser();
  if (!can(viewer, "learn.use")) notFound();
  const { courseSlug } = await params;
  const result = await getCertificate(viewer, courseSlug);
  if (!result) notFound();

  if (result.status === "unfinished") {
    const { course } = result;
    const next = course.lessons.find((lesson) => lesson.status === "published" && !lesson.completedAt);
    const left = course.totalLessons - course.completedLessons;
    return (
      <>
        <PageHeader size="compact" title="Your certificate" icon={Award} tone={course.tone}
          breadcrumb={[{ label: "Courses", href: "/learn" }, { label: course.title, href: `/learn/${course.slug}` }, { label: "Certificate" }]} />
        <EmptyState emoji="scroll" tone={course.tone} size="lg" title={`${plural(left, "lesson")} to go`}
          description={`Finish every lesson of ${course.title} and your certificate will be ready here to print or save. You've done ${course.completedLessons} of ${course.totalLessons}.`}
          action={next && <Button asChild><Link href={`/learn/${course.slug}/${next.slug}`}>{course.completedLessons ? "Continue course" : "Start course"}<ArrowRight aria-hidden /></Link></Button>} />
      </>
    );
  }

  const { certificate } = result;
  const checkPath = certificateCheckPath(certificate.code);
  const origin = await siteOrigin();
  return (
    <>
      <style>{CERTIFICATE_PRINT_CSS}</style>
      <div className="print:hidden">
        <PageHeader size="compact" title="Your certificate" icon={Award} tone="sun"
          description={`You completed ${certificate.courseTitle}. Print it, save it as a PDF, or share the check link.`}
          breadcrumb={[{ label: "Courses", href: "/learn" }, { label: certificate.courseTitle, href: certificate.courseHref ?? undefined }, { label: "Certificate" }]}
          actions={<PrintButton label="Print or save as PDF" size="lg" />} />
      </div>
      <CertificateSheet name={viewer.displayName} courseTitle={certificate.courseTitle} lessonCount={certificate.lessonCount}
        completedAt={certificate.completedAt} code={certificate.code}
        checkAddress={`${typedOrigin(origin)}/certificates`} qr={qrMatrix(`${origin}${checkPath}`)} />
      <ul aria-label="About your certificate" className="mx-auto mt-8 grid max-w-4xl gap-x-8 gap-y-5 md:grid-cols-3 print:hidden">
        <li className={TIP}>
          <Printer aria-hidden className={TIP_ICON} />
          <span>Prints on one landscape page, Letter or A4. Choose “Save as PDF” in the print window to keep a copy.</span>
        </li>
        <li className={TIP}>
          <UserRound aria-hidden className={TIP_ICON} />
          <span>
            It shows your display name. You can change that in{" "}
            <Link href="/hub/settings" className="font-medium text-primary underline-offset-4 hover:underline">Settings</Link>, then print again.
          </span>
        </li>
        <li className={TIP}>
          <ShieldCheck aria-hidden className={TIP_ICON} />
          <div>
            <p>The check page confirms the course and date. It never shows your name.</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <CopyButton value={`${origin}${checkPath}`} label="Copy check link" toastMessage="Check link copied." />
              <Button asChild variant="ghost" size="sm">
                <Link href={checkPath}>View check page<ArrowRight aria-hidden data-icon="inline-end" /></Link>
              </Button>
            </div>
          </div>
        </li>
      </ul>
    </>
  );
}
