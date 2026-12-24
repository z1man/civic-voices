# Site search (`search`)

One search over everything a member may open: the **Ctrl/⌘ + K** palette in the members area and admin console, and the
results page `/search?q=…&type=…`. No tables of its own.

| File | Role |
| --- | --- |
| `sources.ts` | `SEARCH_SOURCES`: every module's `searchSources`, in the order groups are shown. Integrator-only. |
| `queries.ts` | `searchSite(viewer, query, { limit, type })`: asks every source at once; a source that fails is logged and skipped. |
| `pages.ts` | Menu pages and quick actions the viewer may use (client-safe, from `APP_NAV` / `ADMIN_NAV`). |
| `components/search-palette.tsx` | The dialog: pages and actions right away, content from `GET /api/search` after a short pause. |

## Adding a module

Export `searchSources` from `src/modules/<id>/search.ts` (contract: `src/lib/search/types.ts`; helpers for the SQL filter,
ranking and excerpts: `src/lib/search/match.ts`; example: `src/modules/forum/search.ts`) and register it in `sources.ts`.

- Apply the **same visibility rules as your pages** for `viewer`: no drafts, no pending posts of others, no classes they
  aren't in, no private work. The search module adds no rules of its own, so this is where leaks would happen. Test it.
- Every word of the query must match somewhere in the item. Matching is literal (`%` and `_` are escaped).
- Return plain text only; results are highlighted with `HighlightText`, never with HTML from the database.

`GET /api/search` needs a session, answers `no-store` and is rate-limited per member (120 a minute). Queries are
2–80 characters and use at most six words. The query is never logged or stored.

## Tests

`npx vitest run src/modules/search` — visibility across modules, broken sources, page matching by role.
