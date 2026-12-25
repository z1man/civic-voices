# Civic Voices — Design system ("editorial civic studio")

Confident, welcoming and student-led — not childish, not corporate. Think a well-made school newspaper crossed
with a modern product: warm paper, ink type, a teal voice, a coral spark, and playful 3D emoji where play belongs.

- **Live reference:** run the dev server and open **`/styleguide`** (every token and component, light/dark) and
  **`/shell-preview`** (`?pending=1`, `?empty=1`) / **`/shell-preview/admin`** (full shells with a fake user).
  Both are dev-only (`notFound()` in production).
- Tokens live in `src/app/globals.css`. Shared components live in `src/components/shared/` — import each file
  directly (there is no barrel, so server/client boundaries stay clean).

---

## 1. Tokens

Always use tokens (`bg-card`, `text-muted-foreground`, `bg-sun-soft`…). Never hard-code hex values in modules.

### Semantic colors (shadcn names — all shadcn components pick these up)

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `background` | `#F7F5EF` warm paper | `#10202D` | page background |
| `foreground` | `#10283F` ink | `#EAF2F4` | body text |
| `card` / `popover` | `#FFFFFF` | `#1C303D` / `#1F3443` | raised surfaces |
| `primary` (+ `-foreground`) | `#146A6D` teal / white | `#63C7C4` / `#0B2A2E` | main actions, links, focus |
| `accent` (+ `-foreground`) | `#E86C55` coral / ink | `#E86C55` / `#10202D` | small brand highlights: counts, "new", dots |
| `secondary` | `#E3EFEC` | `#1D3A42` | quiet teal-tinted buttons/chips |
| `muted` / `muted-foreground` | `#EFEBE2` / `#55657A` | `#182B38` / `#A7B9C6` | subtle fills / secondary text |
| `border` / `input` | `#E3DDD0` / `#D3CBBB` | `#2A4152` / `#35505F` | hairlines / field outlines |
| `ring` | teal | light teal | focus rings |
| `destructive` | `#C8372D` | `#F2766B` | irreversible actions, errors |
| `sidebar-*` | sand `#EFEBE1` | `#0B1823` | members sidebar (admin uses `.sidebar-ink`) |
| `chart-1…5` | teal, coral, sun, sky, grape | | charts |

> **Accent is coral.** Inside menus (dropdown, select, context menu, combobox) `--accent` is automatically re-mapped
> to a quiet teal wash so highlighted menu items stay calm. Don't use `hover:bg-accent` for list/row hovers — use
> `hover:bg-muted` (or `hover:bg-muted/50`).

### Brand & game palette (tones)

Eight tones: `teal`, `coral`, `sun`, `leaf`, `sky`, `grape`, `berry`, `ink` (the same names as `NavItem.tone`,
`GameMeta.tone` and `AvatarColor`). Each tone has five utilities:

| Utility | Meaning |
| --- | --- |
| `bg-{tone}` | the brand color — decorative fills (bars, dots, rings, swatches). Not a text background. |
| `bg-{tone}-soft` | tinted surface (chips, emoji tiles, banners) |
| `text-{tone}-ink` | accessible text/icon color on background, card and soft surfaces (ink tone: `text-foreground`) |
| `bg-{tone}-strong` + `text-on-{tone}` | solid surface + its readable foreground (counters, solid badges) |

Raw values: sun `#FFC759`, leaf `#3E9B5B`, sky `#5BA4E6`, grape `#6E56CF`, berry `#B34A8C`, coral `#E86C55`,
teal `#146A6D`, ink `#10283F` (lighter tints in dark mode). Opacity modifiers work: `bg-sun/30`, `ring-leaf/40`.
`text-paper` / `bg-midnight` are fixed paper/ink colors that never flip with the theme.

### Contrast (WCAG 2.2 AA, verified)

Ink on paper 13.8:1 · muted text on paper 5.5:1 · white on teal 6.3:1 · ink on coral 4.8:1 · ink on sun 9.7:1 ·
dark text 14.9:1 · dark muted on card 6.7:1 · muted text and every `text-{tone}-ink` on soft surfaces ≥ 4.5:1 in both themes.
Don't fade text with an opacity (`text-muted-foreground/70`): it drops below 4.5:1. Fade icons only.
Coral, leaf and sky **base** colors are *not* AA for small text on white — use the `-ink` variants for text.

### Shape, spacing, elevation

- 4px rhythm (Tailwind spacing). Generous whitespace: sections `mt-12`, cards `p-5`/`p-6`, grids `gap-4`.
- Radius: `rounded-md` 8px (controls), `rounded-lg` 10px, **`rounded-xl` 12px (cards)**, `rounded-2xl` 16px
  (tiles, hero cards), `rounded-full` pills/avatars.
- Shadows are soft, layered and ink-tinted: `shadow-xs` (resting cards), `shadow-sm`, `shadow-md` (hover),
  `shadow-lg`/`shadow-xl` (overlays, hero art). Pair resting cards with `ring-1 ring-foreground/8` instead of borders.
- Standard card: `rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8` (shadcn `<Card>` is equivalent).

---

## 2. Typography

| Role | Font / utility | Notes |
| --- | --- | --- |
| Display & headings | **Fraunces** · `font-display` (also `font-heading`) | variable, SOFT axis 30, optical sizing, tight tracking. `h1–h3` use it automatically. |
| UI & reading | **Public Sans** · `font-sans` (default) | `text-[0.9375rem]`/`text-base` for reading, `text-sm` for UI |
| Code | Geist Mono · `font-mono` | invite codes, code |

Scale: hero `text-5xl–7xl` · page title `text-3xl sm:text-4xl` (PageHeader does this) · section `text-xl sm:text-2xl` ·
card title `text-lg` · body `text-base` · UI `text-sm` · captions `text-xs`.
Eyebrows: `text-xs font-semibold tracking-[0.14em] uppercase text-muted-foreground`.
Use Fraunces *italic* (`<em>` inside a display heading) for editorial emphasis. Numbers in stats: `tabular-nums`.

---

## 3. Motifs

- **Chapter labels** — `<ChapterLabel number={1} label="Write" />` → "01 — WRITE". Use to give a page or hub rhythm.
- **Highlighter** — `<Highlight>voice</Highlight>` (sun marker), `variant="underline"` (coral rule),
  `variant="squiggle"`; `animate` draws it in. One or two per screen, on key words only.
- **Speech brackets** — `<SpeechBracket />` (decorative mark) and `<Bracketed>…</Bracketed>` (stretchy brackets
  around prompts and pull quotes).
- **Patterns (CSS only)** — `pattern-dots`, `pattern-grid`, `pattern-lines`, `pattern-grain`, faded with
  `pattern-fade` / `pattern-fade-b`. Put them on an absolutely positioned decorative layer:
  `<div aria-hidden className="pattern-dots pattern-fade absolute inset-0" />`. Tint with `[--pattern-color:…]`.
  (They're named `pattern-*`, not `bg-*`, so `cn()` never drops them as a background color.)
- `surface-glass` — translucent blurred surface used by sticky headers.

---

## 4. Shells & page layout

| Area | Route group | Shell | Content width |
| --- | --- | --- | --- |
| Public site | `src/app/(site)` | `SiteHeader` (sticky glass, nav, sign-in / "Open My Hub") + `SiteFooter` | use `<Container>` yourself |
| Auth | `src/app/(auth)` | split layout: brand panel + centered slot (`max-w-lg`) | — |
| Members | `src/app/(app)` | `AppShell` (sidebar, topbar with search (Ctrl/⌘ K), level/XP, notifications, account menu; site banner + consent banner) | **provided**: `max-w-6xl` + padding |
| Admin | `src/app/admin` | `AdminShell` (ink sidebar from `ADMIN_NAV` filtered by `can()`, "Back to My Hub") | **provided** |

- `(app)/layout.tsx` calls `requireUser()`; `admin/layout.tsx` calls `requireRole("admin","leader")`. Pages must still
  authorize their own data/actions with `can()`.
- Inside `(app)` and `admin`, **don't wrap pages in `<Container>`** — the shell already centers content.
- Every page starts with `<PageHeader>` (one `<h1>`), then `<Section>`s. `loading.tsx`/`error.tsx` exist at the
  group level (`PageSkeleton`, `RouteError` in `src/components/app/`) — add your own for finer-grained states.
- The skip link targets `#main-content`; every shell renders `<main id="main-content">`.
- Both shells render `StartAtTop`: a new page opens at its beginning, also when its loading placeholder is shorter than the
  scrolled page before. Back and links to a spot on a page still go where they should.
- Nav comes from `src/modules/registry.ts` (`APP_NAV`, `ADMIN_NAV`, `NAV_GROUPS`) — the shells filter by
  `permission` with `can()`. The topbar shows "Group / Page" for the active registry item.
- **Widths.** From 1152 pixels on, the menu stands next to the page (`min-[72rem]:`, `hooks/use-mobile.ts`) and leaves at least
  816 pixels for it. In a smaller window, on tablets and on phones, it opens over the page, so the page has the whole width.
  `PageHeader` moves its actions below the title when there isn't enough room next to it.
- **A word never breaks in its middle.** `body` has `overflow-wrap: break-word`, so a word or a code that is wider than its place
  is cut in two instead of making the page wider. Codes and clocks have `whitespace-nowrap` and letters that fit
  (`text-[min(22cqi,10rem)]` in a `@container`). `captureLayouts` in `e2e/support.ts` checks this on a desktop, an upright
  tablet and a phone.

Typical members page:

```tsx
// src/app/(app)/forum/page.tsx
import { APP_NAV } from "@/modules/registry";
const nav = APP_NAV.find((i) => i.href === "/forum")!;

export default async function ForumPage() {
  const user = await requireUser();
  const threads = await listThreads(user);
  return (
    <>
      <PageHeader title={nav.label} description={nav.description} emoji={nav.emoji} tone={nav.tone}
        actions={can(user, "content.post") && <Button asChild><Link href="/forum/new">New thread</Link></Button>} />
      <Section id="recent" title="Recent threads">
        {threads.length ? <DataList>…</DataList> : <EmptyState emoji="speech-balloon" title="No threads yet" … />}
      </Section>
    </>
  );
}
```

---

## 5. Component catalog (`@/components/shared/*`)

Server = usable in Server Components (no hooks). Client = `"use client"` (usable anywhere, adds JS).

### Page structure
| Component | Kind | API |
| --- | --- | --- |
| `page-header` → `PageHeader` | Server | `title, description?, eyebrow?, chapter?: {number,label}, emoji?, icon?, tone?, actions?, breadcrumb?: {label,href?}[], size?: "compact"\|"default"\|"hero", rule? = true, children?` |
| `section` → `Section` | Server | `<section>` with `title?, description?, eyebrow?, chapter?, actions?, level? 2\|3, id?, contentClassName?` |
| `container` → `Container` | Server | `size?: "sm"\|"md"\|"lg"\|"xl"\|"full", as?` — public pages only |
| `tab-nav` → `TabNav` | Client | `label, items: {label, href, count?, attention?}[]` — tabs for a page with sub-pages (a class, an event); every tab is a real URL |
| `filter-chips` → `FilterChips` | Server | `label, chips: {label, href, active, count?, attention?}[]` — link-based filters that keep state in the URL |
| `search-form` → `SearchForm` | Server | `action, label, defaultValue?, keep? (other params), maxLength?` — GET form with `?q=` and a clear button |
| `date-tile` → `DateTile` | Server | `date, size? sm\|md\|lg, tone?, muted?` — decorative calendar page; put the readable date next to it |
| `empty-state` → `EmptyState` | Server | `title, description?, emoji?\|icon?, tone?, action?, secondaryAction?, size? sm\|md\|lg, variant? dashed\|card\|plain, level? 1\|2\|3` |

### People
| Component | Kind | API |
| --- | --- | --- |
| `user-avatar` → `UserAvatar` | Server | `avatar?: AvatarConfig, size? xs\|sm\|md\|lg\|xl\|2xl, name? (announces it), role? (teal ring advisor, sun ring leader)` |
| `user-chip` → `UserChip` | Server | `user: {username, displayName, avatar?, role?}, size? xs\|sm\|md, showUsername?, showRole?, link? = true (/u/<username>), children (meta)` |
| `role-badge` → `RoleBadge` | Server | `role, label?` |
| `avatar-picker` → `AvatarPicker` | Client | `value?/defaultValue?/onValueChange?, emojiName? = "avatarEmoji", colorName? = "avatarColor" (hidden inputs; null = none), emojis?, previewName?` |

### Content & safety
| Component | Kind | API |
| --- | --- | --- |
| `markdown` → `Markdown` | Server/Client | `source, size? sm\|base\|lg, shiftHeadings? = true` — GFM, sanitized, no raw HTML, external links `target=_blank rel="noopener noreferrer nofollow"`, remote images not loaded |
| `markdown-editor` → `MarkdownEditor` | Client | `name, label?, defaultValue?/value?+onValueChange?, maxLength? = 5000, rows?, required?, error?, helperText? (false hides the kindness/privacy note)` — Write/Preview tabs, toolbar, Ctrl+B/I/K, counter |
| `report-button` → `ReportButton` | Client | `targetType (= ModerationSource.type), targetId, noun? = "post", label?, iconOnly?` → `createReportAction` |
| `status-badge` → `StatusBadge` | Server | `status: ContentStatus, label?` — icon + text |
| `relative-time` → `RelativeTime` | Client | `date` — live "5 minutes ago", exact club-time date in `title` |
| `data-list` → `DataList`, `DataListItem` | Server | item: `title, href? (whole row clickable), description?, meta?, leading? \| emoji?+tone?, trailing?, active?` |
| `pagination-links` → `PaginationLinks` | Server | `page, totalPages, basePath + query? (or href(page)), param? = "page"` |
| `highlight-text` → `HighlightText` | Server | `text, query` — marks the matching words in plain text |
| `copy-button` → `CopyButton` | Client | `value, label?, srLabel?, iconOnly?, toastMessage?` |
| `share-button` → `ShareButton` | Client | `title, path?, label?` — copy link, email, device share sheet; public pages only, no third-party widgets |

### Forms & feedback
| Component | Kind | API |
| --- | --- | --- |
| `submit-button` → `SubmitButton` | Client | Button props + `pendingLabel?` (uses `useFormStatus`; place inside the form) |
| `form-message` → `FormMessage`, `getFieldError` | Server | `result?: ActionResult \| null, success?` · `getFieldError(result, "field")` |
| `confirm-dialog` → `ConfirmDialog` | Client | `trigger, title, description?, confirmLabel?, destructive?, emoji?, onConfirm (may be a Server Action; ActionResult errors are toasted), successMessage?`. While something fills the screen (`requestFullscreen`), it opens inside, because nothing else is visible then |
| `unsaved-guard` → `UnsavedDialog`, `useUnsavedChanges(dirty)`, `useUnsavedText(form, saved)`, `askBeforeLeaving(leave)` | Client | Asks before links, Back and closing the tab lose unsaved text. The dialog is in both shells; `useActionForm` uses it by itself. Code that navigates without a link calls `askBeforeLeaving` first |
| `refresh-on-tab-change` → `RefreshOnTabChange` | Client | In a layout whose header has numbers that others change: loads them again when someone switches tabs |
| `code-slots` → `CodeSlots` | Client | `length`: the big boxes of an `<InputOTP>` for a class or check-in code. Six fit on a phone 320 pixels wide; `CODE_SLOT_SIZE` is for their skeletons |
| `refresh-every` → `RefreshEvery` | Client | `seconds, start?, end?`: loads the page's data again while people wait for each other, for example until check-in opens. From an hour before `start` until `end`; without `end`, for half an hour |
| `refresh-at` → `RefreshAt` | Client | `at`: loads the page's data again at a moment that changes it, for example when the online room opens |
| `web-address` → `WebAddress` | Server | `children`: an address to read and type; breaks after a slash or a dot, never inside a word |
| `celebrate` → `celebrate(kind?, opts?)` | Client fn | `"burst"\|"stars"\|"cannons"\|"rain"`; no-op with reduced motion; CSP-safe (no worker) |
| `theme-toggle` → `ThemeToggle`, `ThemeSwitcher` | Client | icon menu / segmented Light-Dark-System |
| Toasts | Client | `import { toast } from "sonner"` — `toast.success/error/info/warning` (brand-toned) |

### Progress & rewards
| Component | Kind | API |
| --- | --- | --- |
| `xp-bar` → `XpBar` | **Server only** | `xp, size? sm\|md, showLabels?` (computes with `levelForXp`) |
| `level-badge` → `LevelBadge` | **Server only** | `xp? \| level?, size? xs\|sm\|md\|lg, withLabel?` |
| `xp-progress` → `XpProgress`, `LevelMedallion` | Server/Client | presentational versions taking `level, xpIntoLevel, xpForNextLevel` — use these in client components |
| `progress-ring` → `ProgressRing` | Server/Client | `value, max? = 100, size?, thickness?, tone?, label (a11y), decorative?, animate?, children (center)` |
| `coin-pill` → `CoinPill` | Server/Client | `amount, delta?, size? sm\|md\|lg, compact?, srPrefix?` — only for the games; coins stay hidden while `SHOW_COINS` is off. Write reward text with `rewardText()` |
| `stat-card` → `StatCard` | Server | `label, value, emoji?\|icon?, tone?, hint?, href?, children?` |
| `bar-chart` → `BarChart` | Server | `points: {label, value, title?, compare?}[], caption, unit, compareLabel?, tone?` — no chart library; the numbers are also in a table for screen readers |

### Editorial & launchers
| Component | Kind | API |
| --- | --- | --- |
| `chapter-label` → `ChapterLabel` | Server | `number, label, tone? = "coral"` |
| `highlight` → `Highlight` | Server | `tone?, variant? marker\|underline\|squiggle, animate?` |
| `speech-bracket` → `SpeechBracket`, `Bracketed` | Server | `side? open\|close, tone?` / `tone?` |
| `tone-tile` → `ToneTile` | Server | `item?: NavItem` or `href, title, description?, emoji?, tone?` + `badge?, meta?, size? sm\|md\|lg` |
| `emoji` → `Emoji` | Server/Client | `name, size? = 32, decorative?, label?, priority?` |

Also available: `@/components/site/logo` (`Logo`, `LogoMark`), every shadcn primitive in `@/components/ui`.

### Arcade
`@/modules/arcade/components/game-shell` → `GameShell` (Client):
`gameId, initialBest?, submit? = true, component?, onSubmitted?, backHref?, headingLevel? 1|2, autoFocusStart?`.
It owns the header + how-to-play popover, live score (throttled `aria-live`), personal best, start/pause overlay
(**Esc** pause/resume, **Space/Enter** start/resume, **R** restart while paused, auto-pause when the tab is hidden),
arrow/space scroll prevention while the game has focus, and the game-over dialog that calls
`submitScoreAction(gameId, result)` and celebrates personal bests. Game components implement `GameProps`
(`src/modules/arcade/types.ts`): call `onGameOver` once per run, `onScoreChange` for live score, reset on
`resetSignal`, freeze while `paused`; mark an element with `data-autofocus` to receive focus on start.

---

## 6. Tone helper

```ts
import { tone, toneAt, TONES, isTone } from "@/lib/tones";
const t = tone(item.tone);          // unknown names fall back to teal
<span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", t.soft)}>New</span>
<div className={cn("rounded-xl p-5", t.gradient)}>…</div>
<Icon className={t.text} />  <div className={cn("h-2 rounded-full", t.fill)} />
```

`ToneClasses`: `soft` (bg + text), `softBg`, `tint` (opaque mid tint — avatars/swatches), `strong` (solid + text),
`text`, `fill`, `stroke` (sets `color` for SVG `currentColor`), `border`, `ring`, `gradient`, `hover`, `cssVar`.
Never build classes like `` `bg-${tone}` `` — Tailwind can't see them. Use the helper or literal strings.

---

## 7. Emoji

- 280 Microsoft Fluent Emoji 3D WebP assets (MIT; credited in the site footer) in `public/emoji/3d`. Keys and groups
  (`EMOJI_GROUPS.avatars`, food, …) are in `@/lib/emoji` (`EMOJI`, `EMOJI_GROUPS`, `isEmojiName`, `getEmoji`).
- `<Emoji name="carrot" size={40} />` renders a lazy, unoptimized `next/image` (assets are already tiny). Add
  `decorative` when visible text says the same thing; otherwise it's announced with its label. `priority` for
  above-the-fold art. Unknown keys render a ✨ and warn in development.
- Sizes: 16–24 inline, 28–44 tiles/lists, 56–96 heroes and empty states (assets are 160px — stay ≤ 80px when crisp
  matters).
- Playful areas (farm, kitchen, arcade, achievements) can use emoji generously; serious areas (admin, moderation,
  reports) prefer lucide icons and at most one emoji in the header.

---

## 8. Motion & accessibility

- `prefers-reduced-motion` is honored globally (CSS animations/transitions collapse; `motion/react` runs inside
  `<MotionConfig reducedMotion="user">`; `celebrate()` no-ops). Keep motion short (150–300ms UI, ≤1s celebrations),
  use `animate-rise`, `animate-pop`, `animate-float`, `animate-wiggle`, and never animate essential information.
- Focus: every interactive element needs a visible focus style (`focus-visible:ring-3 ring-ring/50` — shadcn
  components already have it). Keyboard support for everything; dialogs/menus come from shadcn (Radix).
- Never rely on color alone: status badges have icons + text; timers show text; tone pills have labels.
- One `<h1>` per page (PageHeader). Markdown headings are demoted automatically.
- Labels for every field (`<Label>`/`<Field>`), `aria-live` for scores/timers (`GameShell` throttles it),
  `aria-describedby` for helper text and errors (`MarkdownEditor` does this).
- Touch targets ≥ 40px on mobile; test at 390px wide.

---

## 9. Do / Don't

| Do | Don't |
| --- | --- |
| `bg-card ring-1 ring-foreground/8 shadow-xs rounded-xl` cards | heavy borders, `shadow-2xl`, square corners |
| `text-muted-foreground` for secondary text | gray hex values or `text-gray-500` |
| `tone(item.tone).soft` for module accents | `bg-${tone}` string templates |
| `text-leaf-ink` for green text | `text-leaf` for small text (fails contrast) |
| `hover:bg-muted` row hovers | `hover:bg-accent` (accent is coral) |
| `<EmptyState>` with a sentence and an action | blank panels or "No data." |
| `<StatusBadge>` + `<ReportButton>` on every UGC item | showing hidden/pending content to other members |
| `<UserChip>` (display name + @username) | real names, emails, photos |
| `<Markdown source>` for any user/staff text | `dangerouslySetInnerHTML` |
| one or two `<Highlight>`s per screen | highlighting whole sentences |
| `font-display` for headings, Public Sans for UI | Fraunces for buttons/labels/body |
| `PageHeader` → `Section`s inside the shell | wrapping `(app)`/`admin` pages in `<Container>` |
| emoji `decorative` next to the same text | emoji as the only label of a control |
