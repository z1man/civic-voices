import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Bell, Plus, Sparkles } from "lucide-react";
import { PREVIEW_MEMBER, PREVIEW_PEOPLE, PREVIEW_STATS, previewNotifications } from "@/app/(dev)/_preview/data";
import {
  AvatarPickerDemo,
  CelebrateDemo,
  ConfirmDemo,
  FormDemo,
  GameShellDemo,
  MarkdownEditorDemo,
  ToastDemo,
  TopbarDemo,
} from "@/app/(site)/styleguide/_demos";
import { ChapterLabel } from "@/components/shared/chapter-label";
import { CoinPill } from "@/components/shared/coin-pill";
import { Container } from "@/components/shared/container";
import { DataList, DataListItem } from "@/components/shared/data-list";
import { Emoji } from "@/components/shared/emoji";
import { EmptyState } from "@/components/shared/empty-state";
import { FormMessage } from "@/components/shared/form-message";
import { Highlight } from "@/components/shared/highlight";
import { LevelBadge } from "@/components/shared/level-badge";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationLinks } from "@/components/shared/pagination-links";
import { ProgressRing } from "@/components/shared/progress-ring";
import { RelativeTime } from "@/components/shared/relative-time";
import { ReportButton } from "@/components/shared/report-button";
import { RoleBadge } from "@/components/shared/role-badge";
import { Section } from "@/components/shared/section";
import { Bracketed, SpeechBracket } from "@/components/shared/speech-bracket";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { ThemeSwitcher, ThemeToggle } from "@/components/shared/theme-toggle";
import { ToneTile } from "@/components/shared/tone-tile";
import { UserAvatar, type AvatarSize } from "@/components/shared/user-avatar";
import { UserChip } from "@/components/shared/user-chip";
import { XpBar } from "@/components/shared/xp-bar";
import { Logo, LogoMark } from "@/components/site/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { AVATAR_COLORS, ROLES } from "@/lib/auth/types";
import { EMOJI_GROUPS } from "@/lib/emoji";
import { CONTENT_STATUSES } from "@/lib/moderation/types";
import { TONES, TONE_LABELS, tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { APP_NAV } from "@/modules/registry";

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

const TOC = [
  ["tokens", "Color tokens"],
  ["tones", "Tones"],
  ["type", "Typography"],
  ["motifs", "Motifs"],
  ["controls", "Controls & badges"],
  ["people", "People"],
  ["cards", "Cards & lists"],
  ["progress", "Progress & rewards"],
  ["feedback", "Feedback"],
  ["forms", "Forms"],
  ["markdown", "Markdown"],
  ["emoji", "Emoji"],
  ["shell", "Shells"],
  ["arcade", "Arcade"],
] as const;

const TOKENS: { name: string; className: string; light: string; dark: string; note?: string }[] = [
  { name: "background", className: "bg-background", light: "#F7F5EF", dark: "#10202D", note: "warm paper" },
  { name: "card", className: "bg-card", light: "#FFFFFF", dark: "#1C303D" },
  { name: "foreground", className: "bg-foreground", light: "#10283F", dark: "#EAF2F4", note: "ink" },
  { name: "primary", className: "bg-primary", light: "#146A6D", dark: "#63C7C4", note: "teal" },
  { name: "accent", className: "bg-accent", light: "#E86C55", dark: "#E86C55", note: "coral" },
  { name: "secondary", className: "bg-secondary", light: "#E3EFEC", dark: "#1D3A42" },
  { name: "muted", className: "bg-muted", light: "#EFEBE2", dark: "#182B38" },
  { name: "muted-foreground", className: "bg-muted-foreground", light: "#55657A", dark: "#9FB2BF" },
  { name: "border", className: "bg-border", light: "#E3DDD0", dark: "#2A4152" },
  { name: "destructive", className: "bg-destructive", light: "#C8372D", dark: "#F2766B" },
];

const CONTRAST = [
  ["Ink on paper", "13.8 : 1"],
  ["Muted text on paper", "5.5 : 1"],
  ["White on teal", "6.3 : 1"],
  ["Ink on coral (accent)", "4.8 : 1"],
  ["Ink on sun", "9.7 : 1"],
  ["Dark: text on background", "14.9 : 1"],
  ["Dark: muted on card", "6.2 : 1"],
  ["Tone ink text on soft (all tones)", "≥ 4.5 : 1"],
];

const SAMPLE_MARKDOWN = `## Why local news matters

Local reporters cover **city council**, school boards, and the parks we use every day. Without them, it's _harder_ to know what's changing.

- Read one local article this week
- Note one question you still have
- [ ] Bring it to Tuesday's meeting

> "The only title in our democracy superior to that of President is the title of citizen." — Louis D. Brandeis

| Step | What to do |
| --- | --- |
| 1 | Pick a topic |
| 2 | Find two sources |

Learn more at [the City of Bellevue](https://bellevuewa.gov) or in our [FAQ](/faq). Inline \`code\` works too.`;

function Swatch({ className, label, sub }: { className: string; label: string; sub?: string }) {
  return (
    <div className="space-y-1.5">
      <div className={cn("h-14 rounded-lg ring-1 ring-foreground/10 ring-inset", className)} />
      <p className="text-xs font-semibold">{label}</p>
      {sub && <p className="font-mono text-[0.6875rem] text-muted-foreground">{sub}</p>}
    </div>
  );
}

function Demo({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8", className)}>
      <p className="mb-4 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">{title}</p>
      {children}
    </div>
  );
}

export default function StyleguidePage() {
  if (process.env.NODE_ENV === "production") notFound();
  const notifications = previewNotifications();
  const avatarSizes: AvatarSize[] = ["xs", "sm", "md", "lg", "xl", "2xl"];

  return (
    <Container size="xl" className="py-10 sm:py-14">
      <PageHeader
        size="hero"
        chapter={{ number: 0, label: "Design system" }}
        title={
          <>
            Editorial civic <Highlight animate>studio</Highlight>
          </>
        }
        description="Tokens, type, motifs and the shared components every Civic Voices module is built from. Dev-only page — see docs/DESIGN.md for usage rules."
        emoji="artist-palette"
        tone="coral"
        actions={
          <>
            <ThemeToggle />
            <Button asChild variant="outline">
              <Link href="/shell-preview">
                App shell preview <ArrowRight aria-hidden data-icon="inline-end" />
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-12 lg:grid-cols-[12rem_minmax(0,1fr)]">
        <nav aria-label="Styleguide sections" className="hidden lg:block">
          <ol className="sticky top-24 space-y-1 text-sm">
            {TOC.map(([id, label], i) => (
              <li key={id}>
                <a href={`#${id}`} className="flex items-baseline gap-2.5 rounded-md px-2 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                  <span className="w-5 font-display text-xs text-coral-ink tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  {label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0 space-y-16">
          {/* 01 Tokens */}
          <Section id="tokens" chapter={{ number: 1, label: "Tokens" }} title="Color tokens" description="Semantic shadcn tokens, restyled. Use the token, never a hex value.">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {TOKENS.map((t) => (
                <Swatch key={t.name} className={t.className} label={t.name} sub={`${t.light} · ${t.dark}`} />
              ))}
            </div>
            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              {CONTRAST.map(([pair, ratio]) => (
                <div key={pair} className="flex items-center justify-between rounded-lg bg-card px-4 py-2.5 text-sm ring-1 ring-foreground/8">
                  <span>{pair}</span>
                  <span className="font-semibold text-leaf-ink tabular-nums">{ratio} ✓</span>
                </div>
              ))}
            </div>
          </Section>

          {/* 02 Tones */}
          <Section
            id="tones"
            chapter={{ number: 2, label: "Tones" }}
            title="Brand & game palette"
            description={
              <>
                Every registry/game tone has a fill, soft surface, strong surface and an accessible ink color. Use{" "}
                <code className="font-mono text-xs">tone(name)</code> from <code className="font-mono text-xs">@/lib/tones</code>.
              </>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {TONES.map((name) => {
                const t = tone(name);
                return (
                  <div key={name} className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/8">
                    <div className={cn("flex h-16 items-end justify-between px-4 pb-2", t.fill)}>
                      <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", t.strong)}>{TONE_LABELS[name]}</span>
                    </div>
                    <div className="space-y-2 p-4 text-sm">
                      <p className={cn("rounded-md px-2.5 py-1.5 font-medium", t.soft)}>soft · readable text</p>
                      <p className={cn("rounded-md px-2.5 py-1.5 font-medium", t.strong)}>strong · text-on-{name}</p>
                      <p className={cn("font-semibold", t.text)}>ink text — {name}</p>
                      <code className="block font-mono text-[0.6875rem] text-muted-foreground">bg-{name} · bg-{name}-soft · text-{name === "ink" ? "foreground" : `${name}-ink`}</code>
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>

          {/* 03 Typography */}
          <Section id="type" chapter={{ number: 3, label: "Type" }} title="Typography" description="Fraunces (display, SOFT axis) for headings; Public Sans for UI and reading; Geist Mono for code.">
            <div className="space-y-6 rounded-xl bg-card p-6 shadow-xs ring-1 ring-foreground/8 sm:p-8">
              <p className="font-display text-5xl leading-none font-semibold tracking-[-0.03em] sm:text-6xl">Find your voice.</p>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">h1 · text-4xl font-display</p>
                  <p className="font-display text-4xl font-semibold tracking-tight">Speech Studio</p>
                  <p className="text-xs text-muted-foreground">h2 · text-2xl</p>
                  <p className="font-display text-2xl font-semibold tracking-tight">Practice your opening</p>
                  <p className="text-xs text-muted-foreground">h3 · text-xl</p>
                  <p className="font-display text-xl font-semibold tracking-tight">Three tips for eye contact</p>
                  <p className="font-display text-2xl font-medium tracking-tight italic">Italic for editorial emphasis</p>
                </div>
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">Body · text-base / leading-relaxed</p>
                  <p className="leading-relaxed">
                    Civic Voices helps students build confidence in public speaking, critical thinking, and community engagement.
                  </p>
                  <p className="text-xs text-muted-foreground">Small · text-sm muted</p>
                  <p className="text-sm text-muted-foreground">Posted by Maya R. · 3 replies</p>
                  <p className="text-xs text-muted-foreground">Eyebrow · text-xs uppercase tracking-[0.14em]</p>
                  <p className="text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Learn · Courses</p>
                  <p className="text-xs text-muted-foreground">Mono · font-mono</p>
                  <p className="font-mono text-sm">invite: CV-7Q2-MAPLE</p>
                </div>
              </div>
            </div>
          </Section>

          {/* 04 Motifs */}
          <Section id="motifs" chapter={{ number: 4, label: "Motifs" }} title="Editorial motifs">
            <div className="grid gap-4 md:grid-cols-2">
              <Demo title="Chapter labels">
                <div className="space-y-3">
                  <ChapterLabel number={1} label="Write" tone="berry" />
                  <br />
                  <ChapterLabel number={2} label="Speak" tone="coral" />
                  <br />
                  <ChapterLabel number={3} label="Engage" tone="leaf" />
                </div>
              </Demo>
              <Demo title="Highlights">
                <p className="font-display text-2xl leading-snug font-semibold tracking-tight">
                  Every <Highlight>voice</Highlight> matters. Speak up for your{" "}
                  <Highlight variant="underline">community</Highlight> — and have{" "}
                  <Highlight variant="squiggle" tone="grape">
                    fun
                  </Highlight>
                  .
                </p>
                <p className="mt-3 text-sm text-muted-foreground">
                  Tones work too: <Highlight tone="sky">sky</Highlight>, <Highlight tone="leaf">leaf</Highlight>,{" "}
                  <Highlight tone="coral">coral</Highlight>.
                </p>
              </Demo>
              <Demo title="Speech brackets">
                <div className="flex items-center gap-4">
                  <SpeechBracket className="h-14" />
                  <SpeechBracket className="h-14" tone="teal" side="close" />
                  <p className="font-display text-xl leading-snug font-medium tracking-tight">
                    <Bracketed tone="teal">What would you change in Bellevue?</Bracketed>
                  </p>
                </div>
              </Demo>
              <Demo title="Patterns (pattern-dots · pattern-grid · pattern-lines · pattern-grain)">
                <div className="grid grid-cols-4 gap-2">
                  {["pattern-dots", "pattern-grid", "pattern-lines", "pattern-grain"].map((p) => (
                    <div key={p} className="space-y-1">
                      <div className={cn("h-20 rounded-lg bg-background ring-1 ring-foreground/10", p)} />
                      <p className="truncate font-mono text-[0.625rem] text-muted-foreground">{p}</p>
                    </div>
                  ))}
                </div>
              </Demo>
              <Demo title="Logo" className="md:col-span-2">
                <div className="flex flex-wrap items-center gap-8">
                  <Logo href={null} size="lg" />
                  <Logo href={null} />
                  <Logo href={null} size="sm" />
                  <div className="rounded-xl bg-midnight px-4 py-3">
                    <Logo href={null} variant="paper" className="text-paper" />
                  </div>
                  <LogoMark className="size-16" title="Civic Voices" />
                </div>
              </Demo>
            </div>
          </Section>

          {/* 05 Controls */}
          <Section id="controls" chapter={{ number: 5, label: "Controls" }} title="Buttons, badges & pills">
            <div className="grid gap-4 md:grid-cols-2">
              <Demo title="Buttons (shadcn, restyled by tokens)">
                <div className="flex flex-wrap items-center gap-2">
                  <Button>
                    <Plus aria-hidden data-icon="inline-start" /> Primary
                  </Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="destructive">Destructive</Button>
                  <Button variant="link">Link</Button>
                  <Button size="icon" variant="outline" aria-label="Notifications">
                    <Bell aria-hidden />
                  </Button>
                  <Button className="rounded-full px-5">Pill CTA</Button>
                  <Button disabled>Disabled</Button>
                </div>
              </Demo>
              <Demo title="Status · role · badges">
                <div className="flex flex-wrap gap-2">
                  {CONTENT_STATUSES.map((s) => (
                    <StatusBadge key={s} status={s} />
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {ROLES.map((r) => (
                    <RoleBadge key={r} role={r} />
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge>Default</Badge>
                  <Badge variant="secondary">Secondary</Badge>
                  <Badge variant="outline">Outline</Badge>
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", tone("grape").soft)}>tone soft</span>
                  <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">3 new</span>
                </div>
              </Demo>
              <Demo title="Inputs & keyboard">
                <div className="grid gap-3">
                  <Input placeholder="Search the forum…" />
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    Press <Kbd>Esc</Kbd> to pause, <Kbd>Ctrl</Kbd>+<Kbd>B</Kbd> to toggle the sidebar.
                  </p>
                </div>
              </Demo>
              <Demo title="Theme">
                <div className="flex flex-wrap items-center gap-3">
                  <ThemeToggle align="start" />
                  <ThemeSwitcher />
                </div>
              </Demo>
            </div>
          </Section>

          {/* 06 People */}
          <Section id="people" chapter={{ number: 6, label: "People" }} title="Avatars, chips & the avatar picker">
            <div className="grid gap-4 lg:grid-cols-2">
              <Demo title="UserAvatar sizes · role rings · colors">
                <div className="flex flex-wrap items-end gap-3">
                  {avatarSizes.map((s) => (
                    <UserAvatar key={s} avatar={{ emoji: "fox", color: "teal" }} size={s} />
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <UserAvatar avatar={{ emoji: "owl", color: "grape" }} size="lg" role="admin" name="Ms. Liu" />
                  <UserAvatar avatar={{ emoji: "unicorn", color: "berry" }} size="lg" role="leader" name="Ava T." />
                  {AVATAR_COLORS.map((c, i) => (
                    <UserAvatar key={c} avatar={{ emoji: EMOJI_GROUPS.avatars[i + 2], color: c }} size="md" />
                  ))}
                </div>
                <div className="mt-5 space-y-2.5">
                  {PREVIEW_PEOPLE.map((p) => (
                    <div key={p.username}>
                      <UserChip user={p} showRole>
                        <span aria-hidden>·</span> 2h ago
                      </UserChip>
                    </div>
                  ))}
                  <UserChip user={PREVIEW_PEOPLE[1]} size="md" />
                </div>
              </Demo>
              <AvatarPickerDemo />
            </div>
          </Section>

          {/* 07 Cards */}
          <Section id="cards" chapter={{ number: 7, label: "Cards" }} title="Stat cards, tone tiles & lists">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Lessons done" value={12} emoji="books" tone="teal" hint="3 this week" />
              <StatCard label="Service hours" value="12.5" emoji="handshake" tone="leaf" hint="Approved" />
              <StatCard label="Speeches" value={4} emoji="microphone" tone="coral" href="/speech" hint="Link variant" />
              <StatCard label="Level" value={3} emoji="glowing-star" tone="sun">
                <XpBar xp={PREVIEW_STATS.xp} size="sm" showLabels={false} />
              </StatCard>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {APP_NAV.filter((i) => i.group === "learn").slice(0, 3).map((item, i) => (
                <ToneTile key={item.href} item={item} badge={i === 0 ? "New" : undefined} meta={i === 1 ? "Daily challenge ready" : undefined} />
              ))}
              <ToneTile href="/arcade" title="Arcade" description="Size lg feature tile." emoji="video-game" tone="grape" size="lg" className="sm:col-span-2 lg:col-span-1" />
              <ToneTile href="/farm" title="Farm" emoji="seedling" tone="leaf" size="sm" description="Size sm launcher." />
              <ToneTile href="/kitchen" title="Kitchen" emoji="cooking" tone="sun" size="sm" description="Size sm launcher." />
            </div>
            <DataList aria-label="Example list" className="mt-4">
              <DataListItem
                href="/forum"
                title="Ideas for the Bellevue park cleanup"
                description="Who wants to plan a Saturday morning cleanup? I made a checklist…"
                leading={<UserAvatar avatar={PREVIEW_PEOPLE[0].avatar} />}
                meta={
                  <>
                    <UserChip user={PREVIEW_PEOPLE[0]} size="xs" showUsername={false} />
                    <span aria-hidden>·</span>
                    <RelativeTime date={notifications[0].createdAt} />
                  </>
                }
                trailing={<span className="text-xs text-muted-foreground tabular-nums">4 replies</span>}
                active
              />
              <DataListItem
                href="/writing"
                title="My draft op-ed on bike lanes"
                description="Would love kind feedback on the opening paragraph."
                emoji="memo"
                tone="berry"
                meta={<RelativeTime date={notifications[1].createdAt} />}
                trailing={<StatusBadge status="pending" />}
              />
              <DataListItem title="Row without a link" description="Static rows work too." emoji="pushpin" tone="coral" trailing={<ReportButton targetType="demo" targetId="1" iconOnly />} />
            </DataList>
          </Section>

          {/* 08 Progress */}
          <Section id="progress" chapter={{ number: 8, label: "Progress" }} title="Progress & rewards" description="Encouraging, never punitive. Personal progress is private.">
            <div className="grid gap-4 md:grid-cols-3">
              <Demo title="XpBar (server) · LevelBadge">
                <XpBar xp={PREVIEW_STATS.xp} />
                <div className="mt-5 flex items-end gap-3">
                  <LevelBadge xp={60} size="xs" />
                  <LevelBadge xp={420} size="sm" />
                  <LevelBadge xp={1100} size="md" />
                  <LevelBadge xp={5600} size="lg" />
                </div>
              </Demo>
              <Demo title="ProgressRing">
                <div className="flex flex-wrap items-center gap-4">
                  <ProgressRing value={3} max={5} label="Lessons completed" tone="teal">
                    3/5
                  </ProgressRing>
                  <ProgressRing value={68} size={80} thickness={8} tone="leaf" label="Club goal">
                    <span className="font-display text-lg">68%</span>
                  </ProgressRing>
                  <ProgressRing value={90} size={56} thickness={5} tone="coral" label="Speech time">
                    <Emoji name="stopwatch" size={24} decorative />
                  </ProgressRing>
                </div>
              </Demo>
              <Demo title="CoinPill">
                <div className="flex flex-wrap items-center gap-2">
                  <CoinPill amount={12} size="sm" srPrefix="Price:" />
                  <CoinPill amount={85} />
                  <CoinPill amount={1240} size="lg" delta={15} />
                  <CoinPill amount={154_200} />
                </div>
              </Demo>
            </div>
          </Section>

          {/* 09 Feedback */}
          <Section id="feedback" chapter={{ number: 9, label: "Feedback" }} title="Empty states, messages & confirmations">
            <div className="grid gap-4 lg:grid-cols-2">
              <EmptyState
                emoji="speech-balloon"
                title="No threads yet"
                description="Start the first conversation — kind, curious questions welcome."
                action={
                  <Button>
                    <Plus aria-hidden data-icon="inline-start" /> Start a thread
                  </Button>
                }
                level={3}
              />
              <div className="grid gap-4">
                <EmptyState size="sm" variant="card" emoji="trophy" tone="sun" title="No badges yet" description="Finish a lesson to earn your first." level={3} />
                <EmptyState size="sm" variant="plain" icon={Sparkles} tone="grape" title="Icon variant (admin screens)" level={3} />
              </div>
              <Demo title="FormMessage">
                <div className="space-y-2">
                  <FormMessage result={{ ok: false, error: "Please check the highlighted fields." }} />
                  <FormMessage result={{ ok: true, data: undefined, message: "Your speech was logged. +15 XP" }} />
                </div>
              </Demo>
              <Demo title="Toasts · confirm · report · celebrate">
                <div className="space-y-3">
                  <ToastDemo />
                  <ConfirmDemo />
                  <div className="flex items-center gap-2">
                    <ReportButton targetType="demo" targetId="demo-1" noun="reply" />
                    <span className="text-xs text-muted-foreground">(demo — the stub action may reject)</span>
                  </div>
                  <CelebrateDemo />
                </div>
              </Demo>
            </div>
          </Section>

          {/* 10 Forms */}
          <Section id="forms" chapter={{ number: 10, label: "Forms" }} title="Markdown editor & form helpers">
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <MarkdownEditorDemo />
              <Demo title="SubmitButton + FormMessage (client action demo)">
                <FormDemo />
              </Demo>
            </div>
          </Section>

          {/* 11 Markdown */}
          <Section id="markdown" chapter={{ number: 11, label: "Markdown" }} title="Rendered Markdown (.prose-civic)">
            <div className="grid gap-4 lg:grid-cols-2">
              <Demo title="size base">
                <Markdown source={SAMPLE_MARKDOWN} />
              </Demo>
              <div className="grid gap-4 content-start">
                <Demo title="size sm (comments)">
                  <Markdown size="sm" source={"Great point! I'd add one **statistic** from the city budget.\n\n1. Find the source\n2. Cite it"} />
                </Demo>
                <Demo title="Pagination">
                  <PaginationLinks page={4} totalPages={12} basePath="/styleguide" />
                </Demo>
              </div>
            </div>
          </Section>

          {/* 12 Emoji */}
          <Section
            id="emoji"
            chapter={{ number: 12, label: "Emoji" }}
            title="Fluent Emoji 3D"
            description="280 MIT-licensed 3D emoji in public/emoji/3d. Use <Emoji name=… />; mark decorative when text says the same."
          >
            <div className="rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/8">
              <div className="flex flex-wrap gap-2">
                {["microphone", "memo", "ballot-box", "classical-building", "handshake", "speech-balloon", "trophy", "sports-medal", "glowing-star", "seedling", "carrot", "cooking", "video-game", "brain", "rocket", "party-popper", "light-bulb", "books", "calendar", "megaphone"].map((name) => (
                  <span key={name} className="grid size-16 place-items-center rounded-xl bg-muted/60" title={name}>
                    <Emoji name={name} size={44} />
                  </span>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-6 text-sm">
                {[16, 24, 32, 48, 64, 80].map((s) => (
                  <span key={s} className="flex flex-col items-center gap-1">
                    <Emoji name="sparkles" size={s} decorative />
                    <span className="text-xs text-muted-foreground">{s}px</span>
                  </span>
                ))}
                <span className="flex flex-col items-center gap-1">
                  <Emoji name="not-a-real-key" size={32} label="fallback" />
                  <span className="text-xs text-muted-foreground">unknown key</span>
                </span>
              </div>
            </div>
          </Section>

          {/* 13 Shells */}
          <Section
            id="shell"
            chapter={{ number: 13, label: "Shells" }}
            title="App shell & topbar"
            description="The real topbar with a fake member. Full-page previews render the complete AppShell and AdminShell without signing in."
            actions={
              <>
                <Button asChild variant="outline" size="sm">
                  <Link href="/shell-preview">Members shell</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/shell-preview?pending=1">Consent pending</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/shell-preview/admin">Admin shell</Link>
                </Button>
              </>
            }
          >
            <TopbarDemo user={PREVIEW_MEMBER} stats={PREVIEW_STATS} notifications={notifications} />
          </Section>

          {/* 14 Arcade */}
          <Section
            id="arcade"
            chapter={{ number: 14, label: "Arcade" }}
            title="GameShell"
            description="Every arcade game renders inside <GameShell>. This demo swaps in a 10-second “tap the sun” game and doesn't save scores."
          >
            <GameShellDemo />
          </Section>
        </div>
      </div>
    </Container>
  );
}
