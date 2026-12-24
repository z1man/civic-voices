# Insights (`insights`)

`/admin/insights`: how the club is doing, for the advisor (`insights.view`, admin only): participation (active members and
meeting attendance per week), learning, classes, events and community. No tables of its own; it reads the ledger,
attendance and content tables.

- Ranges: 4 weeks, 12 weeks or 6 months, always whole club weeks. Charts are HTML/CSS (`BarChart` in
  `@/components/shared`) with a table for screen readers.
- The page only gets counts and averages, never a named student. Don't add member rankings here.
- `/admin/insights/members.csv` is a separate download with one row per active member and all-time totals for school
  records (never emails, quiz scores or private writing). It is rate-limited and audited as `insights.report_exported`.
- "Active" means the member did something that is recorded in the ledger that week.

| File | Role |
| --- | --- |
| `queries.ts` | `getInsights(viewer, period)` and `getMemberReport(viewer)`; both check the permission themselves. |
| `service.ts` | Pure helpers: ranges, club weeks, averages. |

Tests: `npx vitest run src/modules/insights`.
