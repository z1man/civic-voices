/**
 * Print styles for members' pages. The app shell has none, so a printable page renders one of these in a
 * `<style>` element. Selectors match the shell's `data-slot` names (src/components/app/app-shell.tsx).
 */
const WITHOUT_SHELL = `
  .skip-link, [data-slot=sidebar], [data-slot=sidebar-gap], [data-slot=sidebar-container],
  [data-slot=app-inset] > header, [data-slot=app-inset] > [role=region], [data-sonner-toaster] { display: none !important; }
  [data-slot=sidebar-wrapper], [data-slot=app-inset], #main-content {
    display: block !important; min-height: 0 !important; padding: 0 !important; margin: 0 !important;
    max-width: none !important; background: transparent !important;
  }`;

/** One landscape page, A4 or Letter. Without page margins, browsers leave out their own header and footer. */
export const CERTIFICATE_PRINT_CSS = `
@media print {
  @page { size: landscape; margin: 0; }
  html, body { min-height: 0 !important; background: white !important; }${WITHOUT_SHELL}
  .certificate-page { width: 100vw; max-width: none; }
  .certificate {
    --u: min(1vw, 1.294vh); height: calc(100vh - 1px); aspect-ratio: auto; padding: 0.42in;
    box-shadow: none; overflow: hidden; break-inside: avoid;
  }
}`;

/** Dark mode prints like light mode: dark text on white paper. */
const INK_ON_PAPER = `
  html, html.dark {
    color-scheme: light;
    --background: #ffffff; --card: #ffffff; --foreground: #10283f; --card-foreground: #10283f; --muted: #f3f1ea;
    --muted-foreground: #46566b; --border: #cfc9bb; --teal-ink: #146a6d; --coral: #e86c55; --primary: #146a6d; --primary-foreground: #ffffff;
  }
  body { background: white !important; }`;

export const READING_PRINT_CSS = `
@media print {
  @page { margin: 0.7in; }${INK_ON_PAPER}${WITHOUT_SHELL}
  [data-slot=page-header] { margin-bottom: 1.25rem !important; }
  [data-slot=page-header] [data-slot=breadcrumb] { display: none; }
  [data-slot=chapter-label] span { color: inherit; }
  .prose-civic { font-size: 11.5pt !important; line-height: 1.55 !important; }
  .prose-civic :is(h2, h3, h4) { break-after: avoid; }
  .prose-civic :is(li, blockquote, tr) { break-inside: avoid; }
}`;
