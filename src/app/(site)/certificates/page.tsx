import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Container } from "@/components/shared/container";
import { CLUB } from "@/config/club";
import { CERTIFICATE_CODE_EXAMPLE, certificateCheckPath, parseCertificateCode } from "@/modules/learn/certificate-code";
import { CertificateLookup } from "@/modules/learn/components/certificate-lookup";
import { SitePageHeader } from "@/modules/site/components/site-page-header";
import { pageMetadata } from "@/modules/site/seo";

export const metadata: Metadata = pageMetadata({
  title: "Check a certificate",
  description: `Confirm that a ${CLUB.name} course certificate is real. Enter the code printed on it to see the course and the date.`,
  path: "/certificates",
});

export default async function CertificatesPage({ searchParams }: PageProps<"/certificates">) {
  const { code: raw } = await searchParams;
  const typed = typeof raw === "string" ? raw.trim().slice(0, 40) : "";
  const code = parseCertificateCode(typed);
  if (code) redirect(certificateCheckPath(code));

  return (
    <>
      <SitePageHeader eyebrow="Certificates" title="Check a certificate" emoji="scroll" tone="sun"
        description={`Every ${CLUB.name} course certificate carries a code. Enter it to confirm the course and the date it was completed.`} />
      <Container size="sm" className="py-12 sm:py-16">
        <CertificateLookup defaultValue={typed}
          error={typed ? `That doesn't look like a certificate code. Codes look like ${CERTIFICATE_CODE_EXAMPLE}.` : undefined} />
        <p className="mt-10 border-t border-border/70 pt-6 text-sm leading-relaxed text-muted-foreground">
          To protect our members, this page never shows who earned a certificate. Compare the course and date with the printed copy.{" "}
          <Link href="/courses" className="font-medium text-primary underline-offset-4 hover:underline">See the courses</Link>
        </p>
      </Container>
    </>
  );
}
