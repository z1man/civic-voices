/** For `@media print`: dark mode prints like light mode, dark text on white paper. */
export const INK_ON_PAPER = `
  html, html.dark {
    color-scheme: light;
    --background: #ffffff; --card: #ffffff; --foreground: #10283f; --card-foreground: #10283f; --muted: #f3f1ea;
    --muted-foreground: #46566b; --border: #cfc9bb; --teal-ink: #146a6d; --coral: #e86c55; --coral-ink: #b4442e; --leaf-ink: #2b6b3f;
    --primary: #146a6d; --primary-foreground: #ffffff;
  }
  body { background: white !important; }`;
