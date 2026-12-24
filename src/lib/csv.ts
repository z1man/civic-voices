/** CSV export helpers (client-safe). Never export emails — see docs/ARCHITECTURE.md § Safety. */

type CsvValue = string | number | null | undefined;

/**
 * One CSV cell: quoted when needed, and cells that a spreadsheet would run as a formula (= + - @, tab,
 * carriage return) are prefixed with an apostrophe.
 */
export function csvCell(value: CsvValue): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Rows → CSV text (CRLF line endings, as spreadsheets expect). */
export function toCsv(rows: readonly (readonly CsvValue[])[]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** A private, never-cached CSV download. The byte-order mark makes Excel read UTF-8 names correctly. */
export function csvResponse(csv: string, filename: string): Response {
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename.replace(/[^\w.-]+/g, "-")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
