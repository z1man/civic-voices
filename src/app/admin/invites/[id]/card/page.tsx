import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { can } from "@/lib/auth/permissions";
import { requireUser } from "@/lib/auth/session";
import { typedOrigin } from "@/lib/site-address";
import { cn } from "@/lib/utils";
import { FilterChips } from "@/modules/admin/components/filter-chips";
import { InviteCard, type InviteCardSize } from "@/modules/admin/components/invites/invite-card";
import { InviteStatusPill } from "@/modules/admin/components/invites/invite-list";
import { PrintButton } from "@/modules/admin/components/invites/print-button";
import { NoAccess } from "@/modules/admin/components/no-access";
import { getInviteById, getSiteOrigin } from "@/modules/admin/queries";
import { qrMatrix } from "@/modules/admin/qr";
import { CARD_COPIES, maskInviteCode, parseCardCopies, signupUrl, type CardCopies } from "@/modules/admin/service";
import { ADMIN_NAV } from "@/modules/registry";

export const metadata: Metadata = { title: "Invite card" };

const nav = ADMIN_NAV.find((item) => item.href === "/admin/invites")!;

// The admin shell has no print styles, so this page hides the console chrome when printing.
const PRINT_CSS = `
@media print {
  @page { size: letter portrait; margin: 0.5in; }
  html, body { background: white !important; }
  .skip-link, [data-slot=sidebar], [data-slot=admin-inset] header, [data-sonner-toaster] { display: none !important; }
  [data-slot=sidebar-wrapper], [data-slot=admin-inset], #main-content {
    display: block !important; min-height: 0 !important; padding: 0 !important; margin: 0 !important;
    max-width: none !important; background: white !important;
  }
}`;

const COPY_LABELS: Record<CardCopies, string> = { 1: "1 large card", 4: "4 per page", 8: "8 per page" };
const SIZE_FOR: Record<CardCopies, InviteCardSize> = { 1: "lg", 4: "md", 8: "sm" };

export default async function InviteCardPage({ params, searchParams }: PageProps<"/admin/invites/[id]/card">) {
  const viewer = await requireUser();
  if (!can(viewer, "invites.manage")) return <NoAccess item={nav} />;

  const [{ id }, query] = await Promise.all([params, searchParams]);
  const invite = await getInviteById(viewer, id);
  if (!invite) notFound();

  const copies = parseCardCopies(query);
  const origin = await getSiteOrigin();
  const data = {
    code: invite.code,
    typedUrl: `${typedOrigin(origin)}/signup`,
    role: invite.role,
    expiresAt: invite.expiresAt,
    qr: qrMatrix(signupUrl(origin, invite.code)),
  };
  const base = `/admin/invites/${encodeURIComponent(invite.id)}/card`;

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="print:hidden">
        <PageHeader
          size="compact"
          title="Invite card"
          description="Print it, cut along the edges, and hand it out. Scanning the QR code opens sign-up with the code filled in."
          emoji={nav.emoji}
          tone={nav.tone}
          breadcrumb={[{ label: "Invites", href: "/admin/invites" }, { label: "Invite card" }]}
          actions={<PrintButton label={copies === 1 ? "Print card" : "Print sheet"} />}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FilterChips
              label="Cards per page"
              chips={CARD_COPIES.map((option) => ({
                label: COPY_LABELS[option],
                href: option === 1 ? base : `${base}?copies=${option}`,
                active: copies === option,
              }))}
            />
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <code translate="no" className="font-mono font-semibold text-foreground">
                {maskInviteCode(invite.code)}
              </code>
              <InviteStatusPill status={invite.status} />
            </p>
          </div>
        </PageHeader>

        {invite.status !== "active" && (
          <div role="alert" className="mb-6 flex items-start gap-2.5 rounded-xl bg-coral-soft px-4 py-3.5 text-sm ring-1 ring-coral/35">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-coral-ink" />
            <p>
              <strong className="font-semibold">This invite can&apos;t be used anymore</strong> — printed cards won&apos;t work. Create a new invite
              instead.
            </p>
          </div>
        )}
      </div>

      <div className={cn(copies > 1 && "grid gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-[0.2in]")}>
        {Array.from({ length: copies }, (_, index) => (
          <div key={index} aria-hidden={index > 0 || undefined} className="break-inside-avoid">
            <InviteCard data={data} size={SIZE_FOR[copies]} />
          </div>
        ))}
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground print:hidden">
        Prints well in black and white. For a sturdier card, use card stock.
      </p>
    </>
  );
}
