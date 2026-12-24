import { Container } from "@/components/shared/container";
import { EmptyState } from "@/components/shared/empty-state";
import { CertificateLookup } from "@/modules/learn/components/certificate-lookup";

/** Unknown certificate codes (Next.js adds `noindex`). */
export default function CertificateNotFound() {
  return (
    <Container className="py-16 sm:py-24">
      <EmptyState level={1} size="lg" variant="plain" emoji="scroll" tone="sun" title="We couldn't find that certificate"
        description="The code may have a typo, or the account it belonged to was deleted. Codes use letters and the digits 2 to 9: never 0, 1, I, L or O." />
      <CertificateLookup className="mx-auto max-w-xl" />
    </Container>
  );
}
